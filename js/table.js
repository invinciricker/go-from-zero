/* table.js: a table shared online. Whoever has the link sits at the same table: same players, everyone's progress on every
   device, and games against each other. No accounts and no passwords; the link is the key. Everything works offline as well,
   and what changed is handed in when the connection is back. */
(function (root) {
  'use strict';
  const API = 'https://lowazqfccvzciuennado.supabase.co/rest/v1/rpc/gz_sync', KEY = 'sb_publishable_C-m7k_iE0tK_LZTv1zzJLw_TrJztbU3', LS = 'gofromzero.table', WANT = 'gofromzero.want', CODE = /^[A-Za-z0-9_-]{20,64}$/;
  const G = root.GoTable = { gone: false }; let S = null, st = null, want = null, running = false, again = false, timer = 0, fails = 0, watching = 0, sentAt = 0;
  const save = () => S.wr(LS, st || undefined), dirty = () => st && Object.keys(st.dirty).length > 0;
  const rpc = G.rpc = async body => { const s = JSON.stringify(body), stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000); try { const r = await fetch(API, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: s, signal: stop.signal, keepalive: s.length < 50000 }); if (!r.ok) throw new Error('server said ' + r.status); return await r.json(); } finally { clearTimeout(t); } };
  const fresh = code => ({ code, rev: 0, base: {}, dirty: {} });

  function apply(d) {
    const key = d.kind + '/' + d.id; st.base[key] = d.rev;
    if (d.kind === 'person') {
      if (!d.data) { delete st.dirty[key]; S.drop(d.id); return; } const r = S.whole(d.id, d.data); if (!r) return; const m = S.people[d.id] = S.merge(r, S.people[d.id]); if (S.stable(m) === S.stable(r)) delete st.dirty[key]; else st.dirty[key] = (st.dirty[key] || 0) + 1;
    } else { delete st.dirty[key]; if (!d.data || typeof d.data.moves !== 'string') delete S.matches[d.id]; else S.matches[d.id] = Object.assign({}, d.data, { id: d.id }); }   // somebody moved before us: their board counts
  }
  async function sync() {
    if (!st) return; if (running) { again = true; return; } running = true; clearTimeout(timer); const mine = st, sent = {}, put = []; let size = 0;
    for (const key of Object.keys(st.dirty)) { if (put.length > 15 || size > 6e5) break; const [kind, id] = key.split('/'), cur = kind === 'person' ? S.people[id] : S.matches[id], data = cur ? (kind === 'person' ? S.trim(cur) : cur) : null; size += JSON.stringify(data).length; put.push({ kind, id, base: st.base[key] || 0, data }); sent[key] = st.dirty[key]; }
    try {
      const r = await rpc({ p_code: st.code, p_since: st.rev, p_put: put, p_make: !!st.make }); if (st !== mine) { running = false; return sync(); }
      if (r.none || r.full) { G.gone = true; S.shared = false; S.ready = true; running = false; S.tell(); return; }
      G.gone = false; delete st.make; for (const [key, rev] of Object.entries(r.done || {})) { st.base[key] = rev; if (st.dirty[key] === sent[key]) delete st.dirty[key]; } for (const key of r.refused || []) { console.warn('the shared table did not take', key); if (st.dirty[key] === sent[key]) delete st.dirty[key]; }
      for (const d of r.docs || []) apply(d); st.rev = r.rev; if (put.length) sentAt = Date.now(); const news = !S.shared || !S.ready || (r.docs || []).length; S.shared = S.ready = true; fails = 0; S.keep(); save(); if (news) S.tell();
    } catch (e) { fails++; S.shared = true; if (!S.ready) { S.ready = true; S.tell(); } }
    running = false; plan();
  }
  /* soon after a change, every few seconds while somebody waits for a move, otherwise now and then, and never in the background */
  function plan(ms) {
    clearTimeout(timer); if (!st || G.gone) return; if (again) { again = false; ms = 50; } if (root.document && document.hidden && !dirty()) return;
    timer = setTimeout(sync, fails ? Math.min(60000, 2000 * 2 ** fails) : ms !== undefined ? ms : dirty() ? Math.max(900, sentAt + 7000 - Date.now()) : watching ? 4000 : 45000);
  }
  /* only the page that is being looked at asks for news, and it hands everything in when it is put away */
  if (root.document) { document.addEventListener('visibilitychange', () => { if (!st) return; if (document.hidden) { if (dirty()) sync(); } else { fails = 0; plan(30); } }); addEventListener('online', () => { fails = 0; plan(30); }); }

  const handle = { touch(kind, id) { const key = kind + '/' + id; if (!st) return; st.dirty[key] = (st.dirty[key] || 0) + 1; save(); if (running) again = true; else plan(kind === 'match' ? 60 : undefined); }, watch(on) { watching = Math.max(0, watching + (on ? 1 : -1)); if (st && !running) plan(on ? 30 : undefined); } };
  const code = () => { const a = new Uint8Array(16); crypto.getRandomValues(a); return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const read = t => { const s = String(t || '').trim(), m = /#table-([A-Za-z0-9_-]{20,64})(?![A-Za-z0-9_-])/.exec(s); return m ? m[1] : CODE.test(s) ? s : ''; };   // the link, a message with the link in it, or the bare key
  const active = p => Object.keys(p.done || {}).length || (p.games || []).length || Object.keys(p.puz || {}).length || p.cur;

  Object.defineProperty(G, 'on', { get: () => !!st && !G.gone }); Object.defineProperty(G, 'waiting', { get: () => fails > 0 && dirty() });
  G.read = read; G.link = () => st ? location.origin + location.pathname + '#table-' + st.code : '';
  /* open a table and bring everybody who is on this device */
  G.open = async () => { st = Object.assign(fresh(code()), { make: true }); for (const id of Object.keys(S.people)) st.dirty['person/' + id] = 1; for (const id of Object.keys(S.matches)) st.dirty['match/' + id] = 1; S.table(handle); await sync(); if (G.gone || fails) { st = null; save(); G.gone = false; fails = 0; S.table(null); S.shared = false; S.tell(); return false; } return true; };
  /* What a link asks for stays noted down until it's done, so neither a lost connection nor a reload can lose it.
     '#table-…' is a table. '#take-…' is a player on the way from the copy inside Claude, which can't reach a table itself (packed in store.js). */
  const note = w => { want = w || null; S.wr(WANT, want || undefined); };
  G.take = h => { if (!/^#(table|take)-/.test(h)) return false; const m = /^#(table|take)-([A-Za-z0-9_-]+)$/.exec(h); if (m && m[1] === 'take') note({ parcel: m[2] }); else if (m && CODE.test(m[2])) note({ code: m[2] }); return true; };
  G.wanted = async () => { const w = want; if (!w) return null; const o = w.parcel ? await S.unpack(w.parcel) : { code: w.code }; if (!o || (o.code && !CODE.test(o.code))) { if (want === w) note(); return null; } return Object.assign(o, { note: w }); };
  G.settled = o => { if (want === o.note) note(); };
  Object.defineProperty(G, 'offer', { get: () => !!want }); G.at = c => G.on && st.code === c;

  /* somebody comes along. The same name means the same person, and of two copies the most of both counts */
  const twin = p => S.list().find(q => q.name.trim().toLowerCase() === p.name.trim().toLowerCase());
  const along = p => { const t = twin(p), id = t ? t.id : p.id; S.people[id] = t ? S.merge(t, Object.assign({}, p, { id, name: t.name })) : p; if (st) st.dirty['person/' + id] = 1; return id; };
  const settle = me => { S.sit(me); S.keep(); if (st) { save(); plan(30); } S.tell(); return 'ok'; };
  G.bring = p => settle(along(p));
  /* Sit down at a table. Whoever has already played on this device comes along; an empty namesake simply sits down as the one who has been here before.
     Somebody nobody knows here may be one of them under another name, so the app asks (stranger), until it gets an answer. */
  Object.defineProperty(G, 'stranger', { get: () => G.on && st.ask && S.people[st.ask] ? st.ask : null }); G.told = () => { if (st) { delete st.ask; save(); } };
  G.join = async (c, guest, still) => {
    if (G.at(c)) return guest ? G.bring(guest) : 'ok';
    let r; for (let i = 0; !r; i++) try { r = await rpc({ p_code: c, p_since: 0, p_put: [] }); } catch (e) { if (i > 1 || navigator.onLine === false) return 'offline'; await new Promise(f => setTimeout(f, 900 * (i + 1))); } if (r.none) return 'none'; if (still && !still()) return 'later';
    const old = st && !G.gone ? [] : Object.values(S.people), was = S.me; let me = null; st = fresh(c); S.people = {}; S.matches = {}; for (const d of r.docs) apply(d); st.rev = r.rev; const known = new Set(Object.keys(S.people));
    for (const p of old) { const t = twin(p), id = active(p) ? along(p) : t && t.id; if (p.id === was && id) me = id; } if (guest) me = along(guest); if (me && known.size && !known.has(me)) st.ask = me;
    G.gone = false; fails = 0; S.shared = S.ready = true; S.table(handle); return settle(me);
  };
  /* two names, one person */
  G.same = (a, b) => { const p = S.people[a], q = S.people[b]; if (!p || !q || a === b) return; S.people[b] = S.merge(q, Object.assign({}, p, { id: b, name: q.name })); S.sit(b); S.save(b); S.remove(a); };
  /* leave it on this device: whoever was playing stays, the others go back to being online only */
  G.leave = async () => { note(); if (dirty()) await sync(); const me = S.my(); st = null; clearTimeout(timer); save(); S.table(null); S.people = me ? { [me.id]: me } : {}; S.matches = {}; S.shared = false; S.keep(); S.tell(); };
  G.now = sync;

  G.start = store => {
    S = store; want = S.rd(WANT, null); if (want && typeof want.parcel !== 'string' && !CODE.test(want.code || '')) want = null; if (root.location && G.take(location.hash)) history.replaceState(null, '', location.pathname + location.search);   // the key doesn't stay in the address bar
    st = S.rd(LS, null); if (st && !CODE.test(st.code || '')) st = null; if (!st) return null; S.shared = true; if (S.list().length) S.ready = true; else setTimeout(() => { if (!S.ready) { S.ready = true; S.tell(); } }, 6000); sync(); return handle;
  };
})(self);
