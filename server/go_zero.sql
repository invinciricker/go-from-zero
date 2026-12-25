-- Go from zero: tables that people share by a secret link. Everything sits in its own schema, which the web can't reach;
-- the only way in is public.gz_sync, and it needs the code from the link. Only a fingerprint of the code is kept.
create schema go_zero;
revoke all on schema go_zero from public, anon, authenticated;

create table go_zero.tables (
  id bigint generated always as identity primary key,
  code_hash bytea not null unique,
  rev bigint not null default 0,            -- goes up by one with every change at this table
  bytes bigint not null default 0,
  made_at timestamptz not null default now(),
  used_on date not null default current_date
);
create table go_zero.docs (
  table_id bigint not null references go_zero.tables (id) on delete cascade,
  kind text not null check (kind in ('person', 'match')),
  id text not null check (id ~ '^[a-z0-9]{2,40}$'),
  rev bigint not null,
  data jsonb,                               -- null once it has been removed
  primary key (table_id, kind, id)
);
create index docs_by_rev on go_zero.docs (table_id, rev);
alter table go_zero.tables enable row level security;
alter table go_zero.docs enable row level security;
revoke all on all tables in schema go_zero from public, anon, authenticated;

-- One call does it all: hand in what changed here, get back what changed elsewhere.
--   p_since  the last revision this device has seen
--   p_put    [{kind, id, base, data}]; base = the revision this change was made on. If somebody else was quicker, nothing is
--            overwritten and the newer copy comes back instead. data null removes it.
--   p_make   true once, to open a new table under a code the device has made up
create function public.gz_sync(p_code text, p_since bigint default 0, p_put jsonb default '[]'::jsonb, p_make boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  t go_zero.tables; o go_zero.docs; h bytea; d jsonb; v jsonb; k text; i text; sz int; was int; got bigint; b text;
  since bigint := greatest(coalesce(p_since, 0), 0); done jsonb := '{}'; refused jsonb := '[]'; clash text[] := '{}';
begin
  if p_code is null or p_code !~ '^[A-Za-z0-9_-]{20,64}$' then return jsonb_build_object('none', true); end if;
  if jsonb_typeof(p_put) is distinct from 'array' or jsonb_array_length(p_put) > 40 then raise exception 'bad request'; end if;
  h := sha256(convert_to(p_code, 'UTF8'));

  if p_make and not exists (select 1 from go_zero.tables x where x.code_hash = h) then
    if (select count(*) from go_zero.tables) >= 400 or (select count(*) from go_zero.tables x where x.made_at > now() - interval '1 hour') >= 20 then
      return jsonb_build_object('full', true);
    end if;
    insert into go_zero.tables (code_hash) values (h) on conflict (code_hash) do nothing;
  end if;

  if jsonb_array_length(p_put) > 0 then select * into t from go_zero.tables x where x.code_hash = h for update;
  else select * into t from go_zero.tables x where x.code_hash = h; end if;
  if t.id is null then return jsonb_build_object('none', true); end if;
  if since > t.rev then since := 0; end if;
  got := t.rev;

  for d in select value from jsonb_array_elements(p_put) loop
    k := d ->> 'kind'; i := d ->> 'id'; v := nullif(d -> 'data', 'null'::jsonb); b := coalesce(d ->> 'base', '0');
    if k is null or k not in ('person', 'match') or i is null or i !~ '^[a-z0-9]{2,40}$' or b !~ '^[0-9]{1,15}$' or (v is not null and jsonb_typeof(v) <> 'object') then
      refused := refused || to_jsonb(coalesce(k, '') || '/' || left(coalesce(i, ''), 40)); continue;
    end if;
    select * into o from go_zero.docs x where x.table_id = t.id and x.kind = k and x.id = i;
    if o.id is not null and o.rev <> b::bigint then clash := clash || (k || '/' || i); continue; end if;
    if o.id is null and v is null then continue; end if;
    sz := coalesce(octet_length(v::text), 0); was := coalesce(octet_length(o.data::text), 0);
    if sz > 262144 or (o.id is null and (select count(*) from go_zero.docs x where x.table_id = t.id) >= 400)
       or (sz > was and (t.bytes + sz - was > 6000000 or (select sum(x.bytes) from go_zero.tables x) + sz - was > 80000000)) then
      refused := refused || to_jsonb(k || '/' || i); continue;
    end if;
    got := got + 1; t.bytes := t.bytes + sz - was;
    insert into go_zero.docs (table_id, kind, id, rev, data) values (t.id, k, i, got, v)
      on conflict (table_id, kind, id) do update set rev = excluded.rev, data = excluded.data;
    done := done || jsonb_build_object(k || '/' || i, got);
  end loop;

  if got <> t.rev or t.used_on <> current_date then
    update go_zero.tables x set rev = got, bytes = t.bytes, used_on = current_date where x.id = t.id;
  end if;
  return jsonb_build_object('rev', got, 'done', done, 'refused', refused, 'docs', (
    select coalesce(jsonb_agg(jsonb_build_object('kind', x.kind, 'id', x.id, 'rev', x.rev, 'data', x.data) order by x.rev), '[]'::jsonb)
    from go_zero.docs x where x.table_id = t.id and (x.rev > since or (x.kind || '/' || x.id) = any (clash)) and not (done ? (x.kind || '/' || x.id))));
end $$;
revoke all on function public.gz_sync(text, bigint, jsonb, boolean) from public, authenticated;
grant execute on function public.gz_sync(text, bigint, jsonb, boolean) to anon;
