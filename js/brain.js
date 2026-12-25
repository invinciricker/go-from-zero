/* brain.js: the page's side of the worker that runs the engine and the coach. */
(function (root) {
  'use strict';
  let w = null, id = 0, boot = null; const wait = new Map(), B = { progress: 0, ready: false, failed: '' }, subs = new Set();
  B.on = f => { subs.add(f); return () => subs.delete(f); };
  function start() {
    if (w) return; w = new Worker('js/worker.js');
    w.onmessage = e => { const m = e.data; if (m.load !== undefined) { B.progress = m.load; subs.forEach(f => f()); return; } const p = wait.get(m.id); if (!p) return; wait.delete(m.id); m.err ? p[1](new Error(m.err)) : p[0](m); };
    w.onerror = e => { B.failed = e.message || 'worker failed'; for (const p of wait.values()) p[1](new Error(B.failed)); wait.clear(); subs.forEach(f => f()); };
  }
  const send = (op, d) => new Promise((ok, no) => { start(); const i = ++id; wait.set(i, [ok, no]); w.postMessage(Object.assign({ id: i, op }, d)); });
  B.boot = () => boot || (boot = send('boot', {}).then(() => { B.ready = true; subs.forEach(f => f()); }, e => { B.failed = e.message; boot = null; subs.forEach(f => f()); throw e; }));
  B.call = async (op, d) => { if (!/^race/.test(op)) await B.boot(); return send(op, d); };
  root.Brain = B;
})(self);
