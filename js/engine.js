/* engine.js: tree search on top of the network, and the opponents built from it.
   Everything is reported from Black's side: win 0..1, lead in points (positive = Black ahead). */
(function (root) {
  'use strict';
  const Go = root.Go || require('./go-core.js');
  const { PASS, opp } = Go;

  /* a position as the search sees it */
  function position(board, toMove, komi, moves, prev) { return { board, toMove, komi, moves: moves || [], prev: prev || [] }; }
  function step(pos, p) {
    const b = pos.board.after(p, pos.toMove);
    return { board: b, toMove: opp(pos.toMove), komi: pos.komi, moves: pos.moves.slice(-6).concat({ p, c: pos.toMove }), prev: [pos.board, pos.prev[0] || pos.board] };
  }
  /* rebuild a position from a game record {N, komi, setup:[{p,c}], moves:[{p,c}], toMove} */
  function fromGame(g, upto) {
    let b = new Go.Board(g.N); for (const s of g.setup || []) b.c[s.p] = s.c;
    const ms = upto === undefined ? g.moves : g.moves.slice(0, upto);
    let pos = position(b, ms.length ? ms[0].c : (g.toMove || 1), g.komi);
    for (const m of ms) { pos.toMove = m.c; pos = step(pos, m.p); }
    return pos;
  }

  class Engine {
    constructor(net) { this.net = net; this.cache = new Map(); this.sym = 0; this.evals = 0; }
    nn(pos) {
      const b = pos.board, m = pos.moves, L = m.length; let k = String.fromCharCode(pos.toMove, b.ko + 2, L ? m[L - 1].p + 1 : 0, L > 1 ? m[L - 2].p + 1 : 0, pos.komi * 2 + 200) + String.fromCharCode.apply(null, b.c);
      let r = this.cache.get(k); if (r) return r;
      this.sym = (this.sym * 5 + 3) % 8; r = this.net.evaluate(pos, this.sym); this.evals++;
      if (this.cache.size > 6000) { let i = 0; for (const q of this.cache.keys()) { this.cache.delete(q); if (++i > 1500) break; } }
      this.cache.set(k, r); return r;
    }
    /* the same position seen through several board symmetries, averaged: steadier numbers for the root */
    nnAvg(pos, n) {
      const syms = [0, 7, 3, 4, 1, 6, 2, 5].slice(0, n), rs = syms.map(s => this.net.evaluate(pos, s)); this.evals += n;
      const o = rs[0], a = { policy: new Float32Array(o.policy.length), own: new Float32Array(o.own.length), legal: o.legal, win: 0, lead: 0, scoreMean: 0, stdev: 0, nr: 0 };
      for (const r of rs) { for (let i = 0; i < o.policy.length; i++) { a.policy[i] += r.policy[i] / n; a.own[i] += r.own[i] / n; } a.win += r.win / n; a.lead += r.lead / n; a.scoreMean += r.scoreMean / n; a.stdev += r.stdev / n; }
      return a;
    }
    util(r) { const d = r.lead - this.center; return (2 * r.win - 1) * 0.75 + 0.55 * (2 / Math.PI) * Math.atan(d / this.scale); }

    /* Search. Returns {win, lead, own, moves:[{p, visits, win, lead, prior, pv}], visits}. Moves are sorted best first. */
    analyze(pos, o) {
      o = o || {}; const N = pos.board.N, visits = o.visits || 60, deadline = o.ms ? Date.now() + o.ms : Infinity;
      const r0 = this.nnAvg(pos, o.syms || 2);
      this.center = r0.lead; this.scale = N * 0.9;
      const mk = (ps, r) => ({ pos: ps, r, n: 1, w: this.util(r), sw: r.win, sl: r.lead, ch: null });
      const rootNode = mk(pos, r0); const own = new Float32Array(r0.own); let ownN = 1;
      const avoid = o.avoid ? new Set(o.avoid) : null, only = o.only ? new Set(o.only) : null;
      const expand = (nd, isRoot) => {
        const r = nd.r, ms = []; const own1 = r.own;
        for (const p of r.legal) {
          if (isRoot && avoid && avoid.has(p)) continue; if (isRoot && only && !only.has(p)) continue;
          if (r.policy[p] < 0.0005 && !(isRoot && only)) continue; ms.push({ p, pr: r.policy[p], n: 0, w: 0, nd: null });
        }
        if (!(isRoot && only) && !(isRoot && avoid && avoid.has(PASS))) ms.push({ p: PASS, pr: r.policy[0], n: 0, w: 0, nd: null });
        if (!ms.length) ms.push({ p: PASS, pr: 1, n: 0, w: 0, nd: null });
        ms.sort((a, b) => b.pr - a.pr); nd.ch = ms; void own1;
      };
      expand(rootNode, true);
      const force = Math.min(o.wide || 0, rootNode.ch.length);
      let done = 1;
      while (done < visits && Date.now() < deadline) {
        if (o.stop && o.stop()) break;
        let nd = rootNode; const path = [rootNode], edges = [];
        for (;;) {
          if (nd.over) break;
          if (!nd.ch) expand(nd, false);
          const s = nd.pos.toMove === 1 ? 1 : -1, sq = Math.sqrt(nd.n); let best = null, bv = -1e9, vis = 0;
          if (nd === rootNode && force) { for (let i = 0; i < force; i++) if (!nd.ch[i].n) { best = nd.ch[i]; break; } }
          if (!best) {
            for (const e of nd.ch) if (e.n) vis += e.pr;
            const fpu = s * nd.w / nd.n - 0.22 * Math.sqrt(vis) * (nd === rootNode ? 0.5 : 1);
            const c = 1.05 + 0.3 * Math.log((nd.n + 300) / 300);
            for (const e of nd.ch) { const q = e.n ? s * e.w / e.n : fpu, u = q + c * e.pr * sq / (1 + e.n); if (u > bv) { bv = u; best = e; } }
          }
          edges.push(best);
          if (best.nd) { nd = best.nd; path.push(nd); continue; }
          const np = step(nd.pos, best.p), r = this.nn(np); const ch = best.nd = mk(np, r); ch.n = 0; ch.w = ch.sw = ch.sl = 0;
          const h = np.moves; if (h.length > 1 && h[h.length - 1].p === PASS && h[h.length - 2].p === PASS) ch.over = true;
          nd = ch; path.push(ch); break;
        }
        const r = nd.r, u = this.util(r); for (const q of path) { q.n++; q.w += u; q.sw += r.win; q.sl += r.lead; } for (const e of edges) { e.n++; e.w += u; }
        for (let i = 0; i < own.length; i++) own[i] += r.own[i]; ownN++; done++;
      }
      for (let i = 0; i < own.length; i++) own[i] /= ownN;
      const sg = pos.toMove === 1 ? 1 : -1;
      const pv = e => { const out = [e.p]; let n = e.nd; while (n && n.ch && out.length < 14) { let b = null; for (const x of n.ch) if (x.n && (!b || x.n > b.n)) b = x; if (!b || b.n < 1) break; out.push(b.p); n = b.nd; } return out; };
      const moves = rootNode.ch.filter(e => e.n).map(e => ({ p: e.p, visits: e.n, prior: e.pr, win: e.nd.sw / e.nd.n, lead: e.nd.sl / e.nd.n, u: sg * e.w / e.n, pv: pv(e) }));
      // most visited first, but a clearly better value with a fair number of visits wins
      moves.sort((a, b) => (b.visits - a.visits) || (b.u - a.u)); const top = moves[0];
      if (top) { const alt = moves.filter(m => m.visits >= top.visits * 0.35 && m.u > top.u + 0.02).sort((a, b) => b.u - a.u)[0]; if (alt) { moves.splice(moves.indexOf(alt), 1); moves.unshift(alt); } }
      const bm = moves[0];
      return { toMove: pos.toMove, win: bm ? bm.win : r0.win, lead: bm ? bm.lead : r0.lead, rawLead: r0.lead, stdev: r0.stdev, own, moves, visits: done, policy: r0.policy };
    }

    /* cheap look at every sensible move: network value of the position right after it */
    survey(pos, k, extra, rand) {
      const r = this.nnAvg(pos, 2), sg = pos.toMove === 1 ? 1 : -1;
      const ms = r.legal.map(p => ({ p, prior: r.policy[p] })); ms.sort((a, b) => b.prior - a.prior);
      const list = ms.slice(0, k); if (extra) { const rest = ms.slice(k).filter(m => pos.board.line(m.p) > 1); for (let i = 0; i < extra && rest.length; i++) list.push(rest.splice(Math.floor(rand() * rest.length), 1)[0]); }
      list.push({ p: PASS, prior: r.policy[0] });
      for (const m of list) { const q = this.nn(step(pos, m.p)); m.lead = q.lead; m.win = q.win; m.val = sg * q.lead; }
      const best = Math.max(...list.map(m => m.val)); for (const m of list) m.loss = best - m.val;
      return { r, list, best };
    }

    /* Is anything left to play for? True when a pass costs (almost) nothing. */
    settled(pos) {
      const s = this.survey(pos, 60), ps = s.list.find(m => m.p === PASS); return ps.loss < 0.6;
    }
  }

  /* ---------- opponents ----------
     sigma  : how careless it is, in points. It weighs natural moves by exp(-loss/sigma)
     blind  : chance that it does not notice an atari (its own stones or yours)
     style  : what it likes: 'area', 'fight', 'center', 'copy' ...
     target : for the teacher only, keeps the game close */
  const BOTS = [
    { id: 'pebble', name: 'Pebble', level: 1, sigma: 8.9, flat: 0.3, blind: 0.62, style: 'loose', k: 60 },
    { id: 'moss', name: 'Moss', level: 2, sigma: 8.1, flat: 0.34, blind: 0.52, style: 'grab', k: 55 },
    { id: 'fence', name: 'Fence', level: 3, sigma: 6.2, flat: 0.4, blind: 0.42, style: 'area', k: 48 },
    { id: 'heron', name: 'Heron', level: 4, sigma: 5.5, flat: 0.46, blind: 0.32, style: 'center', k: 42 },
    { id: 'badger', name: 'Badger', level: 5, sigma: 5.0, flat: 0.55, blind: 0.2, style: 'fight', k: 36 },
    { id: 'tide', name: 'Tide', level: 6, sigma: 3.9, flat: 0.66, blind: 0.08, style: 'even', k: 30 },
    { id: 'slate', name: 'Slate', level: 7, sigma: 2.5, flat: 0.85, blind: 0, style: 'even', k: 25 },
    { id: 'kata', name: 'Kata', level: 8, sigma: 0, blind: 0, style: 'even', k: 20, visits: 150 }
  ];
  const TEACHER = { id: 'teacher', name: 'Sensei', level: 0, sigma: 1.6, flat: 0.7, blind: 0, style: 'teach', k: 60 };

  /* how much a style likes a move, as a factor */
  function taste(style, pos, p, r) {
    if (p === PASS) return 1; const b = pos.board, L = b.line(p), me = pos.toMove, e = opp(me); let near = 0, touch = 0;
    for (const o of b.d) if (b.c[p + o] === e) touch++; for (const o of b.d.concat(b.dg)) if (b.c[p + o] === e) near++;
    const mid = Math.abs(b.x(p) - (b.N - 1) / 2) + Math.abs(b.y(p) - (b.N - 1) / 2);
    if (style === 'grab') return touch ? 2.2 : near ? 1.3 : 0.8;
    if (style === 'area') return L === 3 || (b.N < 13 && L === 2) ? 1.8 : L === 1 ? 0.9 : near ? 0.7 : 1;
    if (style === 'center') return 1 + Math.max(0, 1.4 - mid / b.N * 2.2);
    if (style === 'fight') return near ? 1.9 : 0.7;
    return 1;
  }

  /* how likely an opponent is to play each move it can see */
  function weigh(pos, s, bot, rand, ctx) {
    const me = pos.toMove, b = pos.board, sg = me === 1 ? 1 : -1, N = b.N, list = s.list;
    // stones it fails to notice are in atari
    const unseen = new Set(); if (bot.blind) for (const g of b.chains()) if (g.libs.length === 1 && g.stones.length < 5 && rand() < bot.blind) unseen.add(g.libs[0]);
    let cand = list.filter(m => m.p !== PASS && !unseen.has(m.p));
    // never fill its own eyes, never play where the board is already decided unless nothing else
    cand = cand.filter(m => { const own = s.r.own[m.p] * sg; let mine = 0; for (const o of b.d) { const v = b.c[m.p + o]; if (v === me || v === 3) mine++; } return !(mine === 4 && own > 0.5); });
    if (!cand.length) cand = [list.filter(m => m.p !== PASS)[0] || list.find(m => m.p === PASS)];
    let w;
    if (bot.style === 'teach') {           // stay near an even game: give points back when ahead, tighten when behind
      const want = ctx && ctx.target !== undefined ? ctx.target : -2, give = Math.max(0, sg * s.r.lead - want), D = Math.min(give * 0.8, N * 2.4);
      const sane = m => { const o = s.r.own[m.p] * sg; if (Math.abs(o) > 0.93 && m.prior < 0.01) return false; return give > 4 ? true : m.prior > 0.004; };
      const ok = cand.filter(m => m.loss <= D + 1.5 && sane(m)); cand = ok.length ? ok : [cand.slice().sort((x, y) => x.loss - y.loss)[0]];
      w = cand.map(m => (0.06 + Math.sqrt(m.prior)) * Math.exp(-Math.abs(m.loss - D) / (1 + 0.22 * D)));
    } else w = cand.map(m => Math.pow(m.prior + 0.003, bot.flat) * Math.exp(-m.loss / bot.sigma) * taste(bot.style, pos, m.p, s.r));
    // moves that would look silly even from a beginner: far out on the first line, or deep in a decided area
    w = w.map((v, i) => { const q = cand[i], L = b.line(q.p); if (L > 2 || q.prior > 0.03) return v; const near = b.d.concat(b.dg).some(o => b.c[q.p + o] === 1 || b.c[q.p + o] === 2); return near ? (L === 1 ? v * 0.35 : v) : v * (L === 1 ? 0.01 : 0.2); });
    w = w.map((v, i) => { const q = cand[i]; const own = s.r.own[q.p] * sg; return own < -0.93 && q.loss < 0.6 && q.prior < 0.02 ? v * 0.05 : own > 0.95 && q.prior < 0.02 ? v * 0.08 : v; });
    return { cand, w, unseen };
  }

  function choose(engine, pos, bot, rand, ctx) {
    rand = rand || Math.random; const b = pos.board, N = b.N, last = pos.moves[pos.moves.length - 1], userPassed = last && last.p === PASS;
    // on big boards it looks at fewer moves, or a phone would take too long; the weaker ones also consider a few at random
    const s = engine.survey(pos, N <= 9 ? bot.k : Math.min(bot.k, N <= 13 ? 26 : 18), N <= 9 || bot.level > 5 ? 0 : N <= 13 ? 14 : 12, rand), ps = s.list.find(m => m.p === PASS), open = b.points().filter(p => Math.abs(s.r.own[p]) < 0.6).length;
    if (ps.loss < (userPassed ? 0.9 : 0.5) && (open < N * 0.7 || userPassed)) return { p: PASS, loss: ps.loss, survey: s, why: 'done' };
    if (bot.sigma === 0) { const a = engine.analyze(pos, { visits: bot.visits, wide: 0 }); return { p: a.moves[0].p, loss: 0, survey: s, analysis: a }; }
    const { cand, w, unseen } = weigh(pos, s, bot, rand, ctx);
    let t = w.reduce((a, x) => a + x, 0) * rand(), i = 0; while (i < w.length - 1 && (t -= w[i]) > 0) i++;
    const m = cand[i]; return { p: m.p, loss: Math.max(0, m.loss), survey: s, unseen: unseen.size ? [...unseen] : null };
  }

  const api = { Engine, position, step, fromGame, BOTS, TEACHER, choose, weigh };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; root.GoEngine = api;
})(typeof self !== 'undefined' ? self : globalThis);
