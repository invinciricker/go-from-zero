/* go-core.js: the rules of Go, plus the tactical helpers used by the lessons, the engine and the coach.
   Runs in the page, in a worker and in Node. Colours: 0 empty, 1 black, 2 white, 3 off the board. */
(function (root) {
  'use strict';
  const EMPTY = 0, BLACK = 1, WHITE = 2, WALL = 3, PASS = 0;
  const opp = c => 3 - c;
  const COLS = 'ABCDEFGHJKLMNOPQRST';

  class Board {
    constructor(N) {
      this.N = N; const S = this.S = N + 2;
      this.c = new Uint8Array(S * S).fill(WALL);
      for (let y = 1; y <= N; y++) for (let x = 1; x <= N; x++) this.c[y * S + x] = EMPTY;
      this.ko = -1;                 // point the side to move may not take back at once
      this.caps = [0, 0, 0];        // caps[c] = stones of the other colour captured by c
      this.d = [-S, -1, 1, S];
      this.dg = [-S - 1, -S + 1, S - 1, S + 1];
    }
    clone() {
      const b = Object.create(Board.prototype);
      b.N = this.N; b.S = this.S; b.c = this.c.slice(); b.ko = this.ko; b.caps = this.caps.slice(); b.d = this.d; b.dg = this.dg;
      return b;
    }
    p(x, y) { return (y + 1) * this.S + x + 1; }          // x,y from 0, y=0 is the top row
    x(p) { return p % this.S - 1; }
    y(p) { return (p / this.S | 0) - 1; }
    points() { const r = []; for (let y = 0; y < this.N; y++) for (let x = 0; x < this.N; x++) r.push(this.p(x, y)); return r; }
    name(p) { return p === PASS ? 'pass' : COLS[this.x(p)] + (this.N - this.y(p)); }
    parse(s) { if (/^pass$/i.test(s)) return PASS; return this.p(COLS.indexOf(s[0].toUpperCase()), this.N - +s.slice(1)); }
    line(p) { const x = this.x(p), y = this.y(p), n = this.N - 1; return Math.min(x, y, n - x, n - y) + 1; }
    key() { let s = ''; for (let i = 0; i < this.c.length; i++) if (this.c[i] !== WALL) s += this.c[i]; return s; }

    /* chain at p: its stones and its liberties */
    chain(p) {
      const c = this.c, col = c[p], st = [p], libs = [], seen = new Uint8Array(c.length); seen[p] = 1;
      for (let i = 0; i < st.length; i++) for (const o of this.d) {
        const q = st[i] + o; if (seen[q]) continue;
        if (c[q] === col) { seen[q] = 1; st.push(q); } else if (c[q] === EMPTY) { seen[q] = 1; libs.push(q); }
      }
      return { color: col, stones: st, libs };
    }
    libs(p) { return this.chain(p).libs.length; }
    chains(color) {
      const seen = new Set(), out = [];
      for (const p of this.points()) { const v = this.c[p]; if ((v === 1 || v === 2) && (!color || v === color) && !seen.has(p)) { const g = this.chain(p); g.stones.forEach(s => seen.add(s)); g.id = Math.min(...g.stones); out.push(g); } }
      return out;
    }
    /* why a move is illegal, or '' when it is fine */
    illegal(p, col) {
      if (p === PASS) return '';
      if (this.c[p] !== EMPTY) return 'occupied';
      if (p === this.ko) return 'ko';
      const e = opp(col);
      for (const o of this.d) if (this.c[p + o] === EMPTY) return '';
      for (const o of this.d) { const q = p + o; if (this.c[q] === e && this.libs(q) === 1) return ''; if (this.c[q] === col && this.libs(q) > 1) return ''; }
      return 'suicide';
    }
    legal(p, col) { return !this.illegal(p, col); }
    /* plays without checking; returns the captured stones */
    play(p, col) {
      if (p === PASS) { this.ko = -1; return []; }
      const c = this.c, e = opp(col), cap = []; c[p] = col;
      for (const o of this.d) { const q = p + o; if (c[q] === e) { const g = this.chain(q); if (!g.libs.length) for (const s of g.stones) { c[s] = EMPTY; cap.push(s); } } }
      this.ko = -1;
      if (cap.length === 1) { const g = this.chain(p); if (g.stones.length === 1 && g.libs.length === 1) this.ko = cap[0]; }
      this.caps[col] += cap.length;
      return cap;
    }
    after(p, col) { const b = this.clone(); b.captured = b.play(p, col); return b; }
    set(list, col) { for (const s of list) this.c[typeof s === 'string' ? this.parse(s) : s] = col; return this; }

    /* true when the chain at p can be caught in a ladder (attacker to move, or defender to move) */
    ladder(p, defenderFirst, working) {
      const col = this.c[p]; if (col !== 1 && col !== 2) return false;
      const g = this.chain(p), n = g.libs.length;
      if (defenderFirst) { if (n > 1) return false; const b = this.clone(); b.ko = -1; return ladderDef(b, p, col, { n: 0 }, 0); }
      if (n === 1) return true; if (n !== 2) return false;
      let ok = false;
      for (const m of g.libs) if (this.legal(m, opp(col))) {
        const b = this.after(m, opp(col));
        const r = b.ladder(p, true); if (r) { ok = true; if (working) working.push(m); }
      }
      return ok;
    }
    static from(rows) {   // rows of . X O  (X black, O white)
      if (typeof rows === 'string') rows = rows.trim().split(/\s*\n\s*/).map(r => r.replace(/\s+/g, ''));
      const b = new Board(rows.length);
      rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === 'X') b.c[b.p(x, y)] = 1; else if (ch === 'O') b.c[b.p(x, y)] = 2; }));
      return b;
    }
    toString() { let s = ''; for (let y = 0; y < this.N; y++) { for (let x = 0; x < this.N; x++) s += '.XO'[this.c[this.p(x, y)]] + ' '; s += '\n'; } return s; }
  }

  /* ladder search. budget.n counts nodes; past the limit the ladder is taken as not working */
  function ladderDef(b, p, col, budget, depth) {
    if (++budget.n > 4000) return false; if (depth > b.N * b.N * 1.5) return true;
    const g = b.chain(p); if (g.libs.length >= 2) return false; if (b.ko >= 0) return false;
    const moves = [], e = opp(col), seen = new Set();
    for (const s of g.stones) for (const o of b.d) { const q = s + o; if (b.c[q] === e && !seen.has(q)) { const h = b.chain(q); h.stones.forEach(z => seen.add(z)); if (h.libs.length === 1 && !moves.includes(h.libs[0])) moves.push(h.libs[0]); } }
    for (const l of g.libs) if (!moves.includes(l)) moves.push(l);
    for (const m of moves) if (b.legal(m, col)) { if (!ladderAtt(b.after(m, col), p, col, budget, depth + 1)) return false; }
    return true;
  }
  function ladderAtt(b, p, col, budget, depth) {
    if (++budget.n > 4000) return false;
    const g = b.chain(p), n = g.libs.length; if (n <= 1) return true; if (n >= 3) return false;
    let ms = g.libs; const e = opp(col);
    const im = m => { let k = 0; for (const o of b.d) if (b.c[m + o] === EMPTY) k++; return k; };
    const [a, z] = ms, ia = im(a), iz = im(z);
    if (!b.d.includes(a - z)) { if (ia >= 3 && iz >= 3) return false; if (ia >= 3) ms = [a]; else if (iz >= 3) ms = [z]; }
    if (ms.length > 1 && iz > ia) ms = [z, a];
    for (const m of ms) if (b.legal(m, e)) { if (ladderDef(b.after(m, e), p, col, budget, depth + 1)) return true; }
    return false;
  }

  /* Benson pass-alive stones and enclosed territory, as KataGo's area feature. Writes 0/1/2 into res. */
  function areaFor(b, pla, res) {
    const c = b.c, S = b.S, L = c.length, pts = b._pts || (b._pts = b.points());
    const head = new Int16Array(L).fill(-1), reg = new Int16Array(L).fill(-1); const chains = [], regions = []; let any = false;
    for (const p of pts) if (c[p] === pla && head[p] < 0) { any = true; const g = b.chain(p); g.stones.forEach(s => head[s] = chains.length); g.alive = true; chains.push(g); }
    for (const p of pts) if (c[p] === EMPTY && reg[p] < 0) {
      const r = { pts: [p], internal: 0, hasOpp: false, vital: null, border: new Set(), ok: true }; reg[p] = regions.length;
      for (let i = 0; i < r.pts.length; i++) {
        const q = r.pts[i]; const near = [];
        for (const o of b.d) { const z = q + o; if (c[z] === pla) { if (!near.includes(head[z])) near.push(head[z]); r.border.add(head[z]); } else if (c[z] !== WALL && reg[z] < 0) { reg[z] = regions.length; r.pts.push(z); } }
        if (c[q] === EMPTY) r.vital = r.vital === null ? near.slice() : r.vital.filter(h => near.includes(h));
        if (!near.length) r.internal++; if (c[q] !== EMPTY) r.hasOpp = true;
      }
      regions.push(r);
    }
    for (;;) {
      let ch = false;
      chains.forEach((g, i) => { if (!g.alive) return; let v = 0; for (const r of regions) if (r.ok && r.vital && r.vital.includes(i)) v++; if (v < 2) { g.alive = false; ch = true; for (const r of regions) if (r.border.has(i)) r.ok = false; } });
      if (!ch) break;
    }
    for (const g of chains) if (g.alive) for (const s of g.stones) res[s] = pla;
    for (const r of regions) {
      if (!any) continue;
      if ((r.internal <= 1 && r.ok) || (!r.hasOpp && r.ok)) { for (const q of r.pts) res[q] = pla; }
      else if (!r.hasOpp) for (const q of r.pts) if (!res[q]) res[q] = pla;
    }
    return chains;
  }
  function area(b) {
    const res = new Uint8Array(b.c.length); areaFor(b, 1, res); areaFor(b, 2, res);
    for (const p of b._pts) if (!res[p]) res[p] = b.c[p];
    return res;
  }

  /* area score of a finished board; dead = set of dead stones to lift first */
  function score(b, dead, komi) {
    const t = b.clone(); if (dead) for (const p of dead) t.c[p] = EMPTY;
    const own = new Uint8Array(t.c.length), seen = new Uint8Array(t.c.length); let B = 0, W = 0;
    for (const p of t.points()) {
      if (t.c[p]) { own[p] = t.c[p]; t.c[p] === 1 ? B++ : W++; continue; }
      if (seen[p]) continue; const r = [p]; seen[p] = 1; let tb = false, tw = false;
      for (let i = 0; i < r.length; i++) for (const o of t.d) { const q = r[i] + o; if (t.c[q] === 1) tb = true; else if (t.c[q] === 2) tw = true; else if (t.c[q] === 0 && !seen[q]) { seen[q] = 1; r.push(q); } }
      const w = tb && !tw ? 1 : tw && !tb ? 2 : 0; if (w === 1) B += r.length; if (w === 2) W += r.length; for (const q of r) own[q] = w;
    }
    return { black: B, white: W + (komi || 0), owner: own, lead: B - W - (komi || 0) };
  }

  /* where in words */
  function place(b, p) {
    const n = b.N, x = b.x(p), y = b.y(p), t = n / 3;
    const v = y < t ? 'upper' : y >= n - t ? 'lower' : '', h = x < t ? 'left' : x >= n - t ? 'right' : '';
    if (v && h) return `${v}-${h} corner`; if (v) return `${v} side`; if (h) return `${h} side`; return 'middle';
  }
  const api = { Board, EMPTY, BLACK, WHITE, WALL, PASS, opp, COLS, area, areaFor, score, place };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; root.Go = api;
})(typeof self !== 'undefined' ? self : globalThis);
