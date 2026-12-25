/* scene.js: runs the little action language used by the lessons. Shared by the page and the lesson checker. */
(function (root) {
  'use strict';
  const Go = root.Go || require('./go-core.js'); const Tac = root.GoTactics || require('./tactics.js');
  const col = c => c === 'b' ? 1 : 2;
  class Scene {
    constructor(o) { this.o = o; this.n = o.n || 9; this.problems = []; this.load(o); }
    load(o) {
      const b = this.b = new Go.Board(o.n || this.n); const put = (s, c) => { if (s) for (const k of s.trim().split(/\s+/)) { const p = b.parse(k); if (b.c[p] === undefined || b.c[p] === 3) this.problems.push('off board ' + k); else if (b.c[p]) this.problems.push('stone twice ' + k); b.c[p] = c; } };
      put(o.b, 1); put(o.w, 2); this.last = o.last ? b.parse(o.last) : 0; this.clear(); this.moves = [];
      for (const g of b.chains()) if (!g.libs.length) this.problems.push('no liberties ' + b.name(g.stones[0]));
    }
    clear() { this.marks = new Map(); this.zones = new Map(); this.info = null; }
    pts(a) { return a.map(k => { const p = this.b.parse(k); if (this.b.c[p] === undefined || this.b.c[p] === 3) this.problems.push('bad point ' + k); return p; }); }
    mark(ps, t, c) { for (const p of ps) this.marks.set(p, { t, c }); }
    play(p, c, ev, extra) {
      const why = this.b.illegal(p, c); if (why) this.problems.push(`illegal ${c === 1 ? 'b' : 'w'} ${this.b.name(p)} (${why})`);
      const cap = this.b.play(p, c); this.last = p; this.moves.push({ p, c }); ev.push(Object.assign({ e: 'play', p, c, cap, marks: null }, extra)); return cap;
    }
    /* returns events: play / place / lift / load / marks, in order */
    run(str) {
      const ev = [], push = ev.push; ev.push = e => { e.snap = { b: this.b.clone(), marks: new Map(this.marks), zones: new Map(this.zones), last: this.last }; return push.call(ev, e); };
      for (const part of (str || '').split(';').map(s => s.trim()).filter(Boolean)) {
        const a = part.split(/\s+/), k = a.shift(), b = this.b;
        if (k === 'b' || k === 'w') { if (a[0] === 'pass') ev.push({ e: 'pass', c: col(k) }); else for (const q of this.pts(a)) { this.marks.clear(); this.play(q, col(k), ev); } }
        else if (k === 'pass') { ev.push({ e: 'pass', c: col(a[0]) }); this.last = 0; }
        else if (k === '+b' || k === '+w') { const ps = this.pts(a); for (const p of ps) { if (b.c[p]) this.problems.push('occupied ' + b.name(p)); b.c[p] = col(k[1]); } for (const g of b.chains()) if (!g.libs.length) this.problems.push('no liberties after ' + part); ev.push({ e: 'place', ps, c: col(k[1]) }); }
        else if (k === '-') { const ps = this.pts(a); for (const p of ps) { if (!b.c[p]) this.problems.push('nothing at ' + b.name(p)); b.c[p] = 0; } ev.push({ e: 'lift', ps }); }
        else if (k === 'load' || k === 'reset') { const o = k === 'reset' ? this.o : (this.o.alts || {})[a[0]]; if (!o) this.problems.push('no alt ' + a[0]); else this.load(Object.assign({ n: this.n }, o)); ev.push({ e: 'load' }); }
        else if (k === 'libs') { for (const p of this.pts(a)) { if (!b.c[p]) this.problems.push('libs of empty ' + b.name(p)); else { const g = b.chain(p); this.mark(g.libs, 'lib', b.c[p]); } } ev.push({ e: 'marks' }); }
        else if (k === 'dot' || k === 'x' || k === 'ring' || k === 'sq') { const ps = this.pts(a); if ((k === 'ring' || k === 'sq') && ps.some(p => !b.c[p])) this.problems.push(k + ' on empty: ' + part); if ((k === 'dot' || k === 'x') && ps.some(p => b.c[p])) this.problems.push(k + ' on a stone: ' + part); this.mark(ps, k); ev.push({ e: 'marks' }); }
        else if (k === 'zone' || k === 'score') { const s = Go.score(b, null, 0), w = k === 'score' ? 0 : col(a[0]); for (const p of b.points()) if (s.owner[p] && (!w || s.owner[p] === w)) this.zones.set(p, s.owner[p]); this.info = k === 'score' ? { black: s.black, white: s.white } : null; ev.push({ e: 'marks', score: this.info }); }
        else if (k === 'flood') { const st = [this.pts([a[0]])[0]], seen = new Set(st), c = col(a[1]); for (let i = 0; i < st.length; i++) for (const o of b.d) { const q = st[i] + o; if (b.c[q] === 0 && !seen.has(q)) { seen.add(q); st.push(q); } } st.forEach(p => this.zones.set(p, c)); ev.push({ e: 'marks', count: st.length }); }
        else if (k === 'flood2') { const c = col(a.pop()); this.pts(a).forEach(p => this.zones.set(p, c)); ev.push({ e: 'marks' }); }
        else if (k === 'ladder') { const t = this.pts(a)[0], def = b.c[t], att = 3 - def; let turn = this.moves.length ? 3 - this.moves[this.moves.length - 1].c : att; const line = Tac.ladderLine(b, t, turn === def, 60); if (!line.length) this.problems.push('ladder does not work ' + part); for (const p of line) { this.play(p, turn, ev, { fast: true }); turn = 3 - turn; } if (b.c[t] === def) this.problems.push('ladder left the chain on the board'); }
        else if (k === 'clear') { this.clear(); ev.push({ e: 'marks' }); }
        else this.problems.push('unknown action ' + part);
      }
      return ev;
    }
  }
  const api = { Scene };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; root.GoScene = api;
})(typeof self !== 'undefined' ? self : globalThis);
