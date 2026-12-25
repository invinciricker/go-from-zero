/* store.js: the accounts. Each person is one record. It lives in this browser and, when the players share a table online
   (table.js) or the page sits in Claude with a database of its own, there as well, so the same account opens on any device. */
(function (root) {
  'use strict';
  const KEY = 'gofromzero.people', MEKEY = 'gofromzero.me', PREF = 'gofromzero.prefs', MATCH = 'gofromzero.matches';
  const rd = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, wr = (k, v) => { try { v === undefined ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode: keep going in memory */ } };
  const subs = new Set(), timer = {}; let db = null, seen = {}, answered = false, busy = {}, table = null;
  const S = { people: rd(KEY, {}), me: rd(MEKEY, null), prefs: Object.assign({ sound: true, voice: false, stop: true, bar: true }, rd(PREF, {})), shared: false, readOnly: false, ready: false, canShare: false, matches: rd(MATCH, {}), rd, wr };
  const blank = (id, name) => ({ id, name, at: Date.now(), born: Date.now(), done: {}, puz: {}, bots: {}, mine: [], gone: [], games: [], cur: null, curAt: 0 });
  /* whatever arrives from outside is brought into shape first, so a damaged record can't stop the page */
  const whole = (id, v) => { if (!v || typeof v !== 'object' || typeof v.name !== 'string' || !v.name.trim()) return null; const o = Object.assign(blank(id, v.name), v, { id, name: v.name.slice(0, 24) }); for (const k of ['done', 'puz', 'bots']) if (!o[k] || typeof o[k] !== 'object') o[k] = {}; for (const k of ['mine', 'gone', 'games']) if (!Array.isArray(o[k])) o[k] = []; return o; };

  /* Two copies of one account, from two devices: keep the most of both. The result must not depend on who merges first,
     or two devices would go on correcting each other for ever, so every tie is settled the same way everywhere. */
  const stable = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((r, i) => (r[i] = v[i], r), {}) : v);
  const newer = (u, v, k) => (v[k] || 0) !== (u[k] || 0) ? (v[k] || 0) > (u[k] || 0) : stable(v) > stable(u);
  function merge(a, b) {
    if (!a) return b; if (!b) return a; const late = newer({ at: a.at, n: a.name, l: a.lang }, { at: b.at, n: b.name, l: b.lang }, 'at') ? b : a, o = Object.assign({}, a, b, { name: late.name, lang: late.lang || (late === a ? b : a).lang, at: Math.max(a.at || 0, b.at || 0), born: Math.min(a.born || 9e15, b.born || 9e15) }); if (!o.lang) delete o.lang;
    o.done = Object.assign({}, a.done); for (const [k, v] of Object.entries(b.done || {})) { const u = o.done[k]; o.done[k] = u ? { t: Math.min(u.t, v.t), m: Math.min(u.m, v.m) } : v; }
    o.puz = Object.assign({}, a.puz); for (const [k, v] of Object.entries(b.puz || {})) { const u = o.puz[k]; if (!u || newer(u, v, 't')) o.puz[k] = v; }
    o.bots = Object.assign({}, a.bots); for (const [k, v] of Object.entries(b.bots || {})) { const u = o.bots[k]; o.bots[k] = u ? { w: Math.max(u.w, v.w), l: Math.max(u.l, v.l) } : v; }
    o.gone = [...new Set((a.gone || []).concat(b.gone || []))].sort().slice(-200); const by = (x, y) => { const m = new Map(); for (const i of (x || []).concat(y || [])) if (!m.has(i.id) || newer(m.get(i.id), i, 't')) m.set(i.id, i); return [...m.values()].sort((p, q) => q.t - p.t || (p.id < q.id ? 1 : -1)); };
    o.mine = by(a.mine, b.mine).filter(i => !o.gone.includes(i.id)).slice(0, 30); o.games = by(a.games, b.games).slice(0, 16);
    const n = newer({ curAt: a.curAt, c: a.cur || null }, { curAt: b.curAt, c: b.cur || null }, 'curAt') ? b : a; o.cur = n.cur || null; o.curAt = n.curAt || 0; return o;
  }
  const copy = o => JSON.parse(JSON.stringify(o));   // what the server is known to hold must never share objects with the live record
  const tell = () => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  const trim = o => { const c = copy(o); while (JSON.stringify(c).length > 200000 && c.games.length) c.games.pop(); return c; };   // one record may hold 256 KB
  Object.assign(S, { blank, whole, merge, copy, stable, tell, trim, keep() { wr(KEY, S.people); wr(MATCH, S.matches); }, drop(id) { delete S.people[id]; if (S.me === id) { S.me = null; wr(MEKEY, null); } } });

  S.list = () => Object.values(S.people).filter(p => p && p.name).sort((a, b) => a.born - b.born);
  S.my = () => S.people[S.me] || null;
  S.on = f => { subs.add(f); return () => subs.delete(f); };
  S.pick = id => { S.me = id; wr(MEKEY, id); const p = S.my(); if (p && p.lang) S.lang(p.lang, true); tell(); };
  S.add = name => { const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); S.people[id] = blank(id, name.trim().slice(0, 24)); S.save(id); return id; };
  S.rename = (id, name) => { const p = S.people[id]; if (p && name.trim()) { p.name = name.trim().slice(0, 24); p.at = Date.now(); S.save(id); } };
  S.remove = async id => { S.drop(id); const dead = rd(KEY + '.gone', []); dead.push(id); wr(KEY + '.gone', dead); wr(KEY, S.people); if (table) table.touch('person', id); tell(); if (db) try { await db.doc('people/' + id).delete(); } catch (e) { /* shown again on next load if it could not go */ } };
  S.save = id => { id = id || S.me; if (!S.people[id]) return; wr(KEY, S.people); if (table) table.touch('person', id); tell(); if (!table) { clearTimeout(timer[id]); timer[id] = setTimeout(() => push(id), 900); } };
  S.pref = (k, v) => { S.prefs[k] = v; wr(PREF, S.prefs); tell(); };
  /* the language belongs to the player, and this device remembers the last one used */
  S.lang = (code, quiet) => { S.prefs.lang = code; wr(PREF, S.prefs); const p = S.my(); if (!quiet && p && p.lang !== code) { p.lang = code; p.at = Date.now(); S.save(); } Lang.set(code); };
  /* somebody is waiting for the other player's move, so look more often */
  S.watch = on => { if (table) table.watch(on); };
  S.table = h => { table = h; }; S.sit = id => { S.me = id; wr(MEKEY, id); };

  /* games between two accounts: whoever moves writes the whole record, the other side hears about it */
  S.saveMatch = async M => { S.matches[M.id] = M; wr(MATCH, S.matches); tell(); if (table) { table.touch('match', M.id); return true; } if (!db || S.readOnly) return false; for (let i = 0; i < 4; i++) { try { await db.doc('matches/' + M.id).set(M); return true; } catch (e) { if (e && e.code === 'invalid_argument') break; await new Promise(r => setTimeout(r, 1500 * (i + 1))); if (S.matches[M.id] !== M) return true; } } return false; };

  async function push(id) {
    if (!db || !answered || S.readOnly || !S.people[id]) return; if (busy[id]) { busy[id] = 2; return; }
    const m = merge(seen[id], S.people[id]); if (seen[id] && stable(m) === stable(seen[id])) return; busy[id] = 1; const sent = trim(m);
    try { await db.doc('people/' + id).set(sent); seen[id] = copy(sent); } catch (e) { if (e && e.code === 'invalid_argument') { S.readOnly = true; tell(); } else if (busy[id] === 1) setTimeout(() => push(id), 4000); }
    const again = busy[id] === 2; busy[id] = 0; if (again) push(id);
  }
  S.connect = async () => {
    if (!(root.claude && root.claude.use)) { S.canShare = !!root.GoTable; table = root.GoTable ? GoTable.start(S) : null; if (!table) S.ready = true; tell(); return; }
    const t = setTimeout(() => { S.ready = true; tell(); }, 7000);   // never leave anyone waiting at the door
    try { db = await root.claude.use('db'); } catch (e) { db = null; }
    if (!db) { clearTimeout(t); S.ready = true; tell(); return; }
    root.claude.use('user').then(u => u && u.can ? u.can('data.write') : null).then(ok => { if (ok === false) { S.readOnly = true; tell(); } }, () => { /* not told: the first refused save settles it */ });
    db.collection('people').onSnapshot(snap => {
      const dead = rd(KEY + '.gone', []); for (const d of snap.docs) { if (dead.includes(d.id)) continue; const r = whole(d.id, JSON.parse(JSON.stringify(d.data() || null))); if (!r) continue; if (!snap.metadata.fromCache && !(d.metadata && d.metadata.hasPendingWrites)) seen[d.id] = copy(r); S.people[d.id] = merge(r, S.people[d.id]); }
      if (!snap.metadata.fromCache) {
        const had = rd(KEY + '.synced', []), ids = snap.docs.map(d => d.id); for (const id of had) if (!ids.includes(id) && S.people[id]) S.drop(id);
        wr(KEY + '.synced', ids); S.shared = true; if (!answered) { answered = true; for (const id of Object.keys(S.people)) push(id); } clearTimeout(t); S.ready = true;
      }
      wr(KEY, S.people); tell();
    }, () => { clearTimeout(t); db = null; S.ready = true; tell(); });
    db.collection('matches').onSnapshot(snap => {
      const ids = []; for (const d of snap.docs) { const v = d.data(); if (!v || typeof v.moves !== 'string') continue; ids.push(d.id); const r = Object.assign(JSON.parse(JSON.stringify(v)), { id: d.id }), u = S.matches[d.id]; if (!u || r.t >= u.t) S.matches[d.id] = r; }
      if (!snap.metadata.fromCache) for (const id of Object.keys(S.matches)) if (!ids.includes(id) && Date.now() - S.matches[id].t > 60000) delete S.matches[id];
      wr(MATCH, S.matches); tell();
    }, () => { /* games against each other need the shared database; everything else goes on without it */ });
  };
  root.Store = S;
})(self);
