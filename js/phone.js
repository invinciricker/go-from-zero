/* phone.js: inside the Android app (android/ in the repository) the page finds window.GoPhone. It tells the widget on the outside
   screen how things stand, counts what was done there, and borrows the phone's own voice and share menu. Anywhere else this file does nothing. */
(function (root) {
  'use strict';
  const G = root.GoPhone; if (!G) return;
  const code = () => GoTable.read(GoTable.link()), waits = new Map(); let last = '', timer = 0, ids = 0;

  /* puzzles solved and moves made on the widget. Of two results for the same puzzle the later one counts, as between two devices. */
  function take() {
    let r; try { r = JSON.parse(G.results()); } catch (e) { return; } const p = Store.people[r.me]; if (!p || r.code !== code()) return;
    const news = Object.entries(r.puz || {}).filter(([id, v]) => v && v.t > ((p.puz[id] || {}).t || 0)); for (const [id, v] of news) p.puz[id] = v; if (news.length) Store.save(p.id);
    for (const M of Object.values(r.match || {})) { const u = Store.matches[M.id]; if (u && !u.over && M.moves.length > u.moves.length && M.moves.startsWith(u.moves)) Store.saveMatch(M); }
  }
  function tell() {
    clearTimeout(timer); const me = Store.my(), names = {}, games = {}; for (const p of Store.list()) names[p.id] = p.name;
    if (me) for (const M of Object.values(Store.matches).filter(M => M.b === me.id || M.w === me.id).sort((a, b) => b.t - a.t).slice(0, 12)) games[M.id] = M;
    const s = JSON.stringify({ code: code(), me: me ? me.id : '', lang: Lang.cur, names, games, person: me ? { id: me.id, name: me.name, lang: me.lang || '', at: me.at, done: me.done, puz: me.puz } : {} }); if (s !== last) { last = s; G.state(s); }
  }

  const P = root.Phone = {
    start() { take(); tell(); Store.on(() => { clearTimeout(timer); timer = setTimeout(tell, 300); }); Lang.on(tell); document.addEventListener('visibilitychange', () => { if (document.hidden) tell(); else take(); }); },
    /* the app is installed by hand, so nothing but this page can tell that there is a newer one. NEW is its number, CODE in android/build.sh */
    NEW: 3, get old() { return !(typeof G.version === 'function' && G.version() >= P.NEW); },
    /* taking the whole outside screen, without the phone's own buttons. Older versions of the app can't */
    canFill: typeof G.full === 'function', filled: () => typeof G.filled === 'function' && !!G.filled(), fill: on => G.full(!!on),
    said(id, ok) { const f = waits.get(id); waits.delete(id); if (f) f(ok); },
    voice: { speak: (text, o) => new Promise((ok, no) => { const id = ++ids; waits.set(id, v => v ? ok() : no(new Error('not spoken'))); G.say(text, o.language, String(id)); }), stop() { G.hush(); for (const id of [...waits.keys()]) P.said(id, false); } }
  };
  if (!navigator.share) navigator.share = async d => { G.share([d.text, d.url].filter(Boolean).join(' ')); };
})(self);
