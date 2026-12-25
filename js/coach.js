/* coach.js: works out what there is to say about a move, from engine numbers and board facts.
   Claims about captures are read out on the board (tactics.js); claims about safety and territory
   come from the network's ownership map. Nothing is guessed from the text side. */
(function (root) {
  'use strict';
  const Go = root.Go || require('./go-core.js');
  const Eng = root.GoEngine || require('./engine.js');
  const Tac = root.GoTactics || require('./tactics.js');
  const { PASS, opp, place } = Go, { step } = Eng;

  /* the coach only says what it means; coach-en.js and coach-fr.js have the words */
  const M = (k, a) => ({ k, a: a || {} });
  function anchor(b, st) { let x = 0, y = 0; for (const p of st) { x += b.x(p); y += b.y(p); } x /= st.length; y /= st.length; return st.slice().sort((p, q) => (Math.abs(b.x(p) - x) + Math.abs(b.y(p) - y)) - (Math.abs(b.x(q) - x) + Math.abs(b.y(q) - y)) || p - q)[0]; }
  const spot = (b, st) => ({ n: st.length, p: b.name(anchor(b, st)) });   // "three stones around D4"
  const r1 = x => Math.round(x * 100) / 100;
  const dist = (b, p, q) => Math.max(Math.abs(b.x(p) - b.x(q)), Math.abs(b.y(p) - b.y(q)));

  /* moves on to the next wording, so the same thing isn't said the same way twice in a row */
  function pick(memo, key, m) { if (!memo) return m; const n = memo[key] || 0; memo[key] = n + 1; return n ? Object.assign({ v: n }, m) : m; }

  /* chains that belong together: diagonal or one-space links that cannot simply be cut */
  function groups(b) {
    const cs = b.chains(), id = new Map(); cs.forEach((c, i) => c.stones.forEach(s => id.set(s, i)));
    const up = cs.map((_, i) => i), find = i => up[i] === i ? i : (up[i] = find(up[i])), join = (i, j) => { up[find(i)] = find(j); };
    cs.forEach((c, i) => {
      const e = opp(c.color);
      for (const s of c.stones) {
        for (const o of b.dg) { const q = s + o; if (b.c[q] === c.color && id.get(q) !== i) { const y = o > 0 ? b.S : -b.S, x = o - y, m = [s + y, s + x]; const free = m.filter(z => b.c[z] === 0).length; if (free === 2 || (free === 1 && b.c[m[0]] !== e && b.c[m[1]] !== e)) join(i, id.get(q)); } }
        for (const o of b.d) { const m = s + o, q = m + o; if (b.c[m] === 0 && b.c[q] === c.color && id.get(q) !== i) { const side = Math.abs(o) === 1 ? b.S : 1; if (b.c[m + side] !== e && b.c[m - side] !== e) join(i, id.get(q)); } }
      }
    });
    const m = new Map(); cs.forEach((c, i) => { const r = find(i); if (!m.has(r)) m.set(r, { color: c.color, stones: [], chains: [] }); const g = m.get(r); g.stones.push(...c.stones); g.chains.push(c); });
    return [...m.values()];
  }
  const status = (own, st, color) => st.reduce((s, p) => s + own[p], 0) / st.length * (color === 1 ? 1 : -1);
  const touches = (b, g, p) => g.stones.some(s => dist(b, s, p) <= 2);

  /* what a move does on the board, by rule and by reading */
  function facts(pos, p) {
    const b = pos.board, me = pos.toMove, e = opp(me), f = { p, me, name: b.name(p), captured: [], rescued: [], guarded: [], atari: [], trapped: [], joined: null, cut: null, eyefill: false };
    if (p === PASS) { f.pass = true; return f; }
    const own = [], his = [], add = (arr, q) => { if (!arr.some(g => g.stones.includes(q))) arr.push(b.chain(q)); };
    for (const o of b.d) { const q = p + o; if (b.c[q] === me) add(own, q); else if (b.c[q] === e) add(his, q); }
    const a = b.clone(); f.captured = a.play(p, me); f.after = a; const mine = a.chain(p); f.libs = mine.libs.length; f.chain = mine; f.line = b.line(p);
    f.own = own; f.his = his.filter(g => !f.captured.includes(g.stones[0]));
    f.koTake = a.ko >= 0;
    f.selfAtari = mine.libs.length === 1 && a.ko !== mine.libs[0] ? mine : null;
    // own chains that could have been taken and now cannot
    for (const g of b.chains(me)) {
      const n = g.libs.length; if (n > 3 || !(touches(b, g, p) || f.captured.length)) continue; const t = g.stones[0]; if (a.c[t] !== me) continue;
      if (n === 1 ? a.libs(t) >= 2 && !Tac.capture(a, t, e, { nodes: 900 }).ok : Tac.capture(b, t, e, { nodes: 900 }).ok && !Tac.capture(a, t, e, { nodes: 900 }).ok) (n === 1 ? f.rescued : f.guarded).push({ stones: g.stones, byCapture: f.captured.length > 0 });
    }
    for (const g of a.chains(e)) {
      const n = g.libs.length, t = g.stones[0]; if (n > 3 || !touches(a, g, p)) continue; const was = b.chain(t).libs.length;
      const r = Tac.capture(a, t, e, { nodes: 900 }), before = r.ok ? Tac.capture(b, t, e, { nodes: 900 }).ok : false;
      if (n === 1 && was > 1) f.atari.push({ stones: g.stones, lib: g.libs[0], stuck: r.ok, line: r.line, was });
      else if (n > 1 && r.ok && !before) f.trapped.push({ stones: g.stones, libs: g.libs, line: r.line });
    }
    const common = (bd, g, h) => { const G = bd.chain(g.stones[0]).libs, H = bd.chain(h.stones[0]).libs; return G.filter(l => l !== p && H.includes(l)).length; };
    if (own.length > 1) { const pairs = []; for (let i = 0; i < own.length; i++) for (let j = i + 1; j < own.length; j++) if (!common(b, own[i], own[j])) pairs.push([own[i], own[j]]); if (pairs.length && f.libs > 1) f.joined = pairs[0]; }
    if (f.his.length > 1 && f.libs > 1) { const pairs = []; for (let i = 0; i < f.his.length; i++) for (let j = i + 1; j < f.his.length; j++) if (!common(a, f.his[i], f.his[j])) pairs.push([f.his[i], f.his[j]]); if (pairs.length && !Tac.capture(a, p, e, { nodes: 900 }).ok) f.cut = pairs[0]; }
    let solid = 0; for (const o of b.d) if (b.c[p + o] === me || b.c[p + o] === 3) solid++; f.eyefill = solid === 4 && !f.captured.length && !f.rescued.length;
    const O = o => b.c[p + o], S = b.S; f.shape = '';
    if (!own.length) {
      const jump = b.d.some(o => O(o) === 0 && O(2 * o) === me), dia = b.dg.some(o => O(o) === me);
      const kn = [[S, 1], [1, S]].some(([u, v]) => [1, -1].some(i => [1, -1].some(j => O(2 * i * u + j * v) === me)));
      const two = b.d.some(o => O(o) === 0 && O(2 * o) === 0 && b.c[p + 3 * o] === me);
      if (f.his.length && dia) f.shape = 'hane'; else if (dia) f.shape = 'diagonal move'; else if (jump) f.shape = 'one-space jump'; else if (kn) f.shape = "knight's move"; else if (two) f.shape = 'two-space jump'; else if (f.his.length) f.shape = 'contact';
    } else if (own.length === 1 && !f.captured.length) f.shape = f.his.length ? 'push' : 'stretch';
    if (own.length && !f.captured.length) for (const [i, j] of [[S, 1], [S, -1], [-S, 1], [-S, -1]]) if (O(i) === me && O(j) === me && O(i + j) === 0) f.emptyTri = [p, p + i, p + j];
    return f;
  }

  /* what the move changes compared with passing, read from the network */
  function effect(engine, pos, p) {
    const sg = pos.toMove === 1 ? 1 : -1, r1 = engine.nnAvg(step(pos, p), 3), r0 = engine.nnAvg(step(pos, PASS), 3); let w = PASS, v = 0;
    for (const q of r0.legal) if (r0.policy[q] > v) { v = r0.policy[q]; w = q; }
    return { with: r1, without: r0, gain: sg * (r1.lead - r0.lead), wanted: w, wantedP: v };
  }
  function zoneShift(b, a, c, color) {
    const sg = color === 1 ? 1 : -1, z = {};
    for (const p of b.points()) { const k = place(b, p), d = sg * (c[p] - a[p]); const q = z[k] || (z[k] = { zone: k, sum: 0, n: 0, before: 0, after: 0 }); q.sum += d; q.n++; q.before += sg * a[p]; q.after += sg * c[p]; }
    return Object.values(z).map(q => (q.before /= q.n, q.after /= q.n, q)).sort((x, y) => y.sum - x.sum);
  }

  /* Reasons for a move, strongest first, in three voices: me (the AI on its own move), you (on the learner's move)
     and sug (finishes "D4 ..."). */
  function reasons(engine, pos, p, eff) {
    const b = pos.board, me = pos.toMove, e = opp(me), f = facts(pos, p), out = []; if (f.pass) return { f, out };
    const N = b.N, add = (k, w, K, a, mark, line) => out.push({ k, w, me: M(K + '.me', a), you: M(K + '.you', a), sug: M(K + '.sug', a), mark: mark || [], line });
    if (f.captured.length) add('capture', 100 + f.captured.length * 6, 'capture', spot(b, f.captured), f.captured);
    for (const r of f.rescued) { const n = r.stones.length; add('rescue', r.byCapture ? 82 + n * 3 : 86 + n * 4, r.byCapture ? 'also' : 'rescue', spot(b, r.stones), r.stones); }
    const at2 = f.atari;
    if (at2.length > 1) { const u = spot(b, at2[0].stones), v = spot(b, at2[1].stones); add('double', 92, 'double', { n: u.n, p: u.p, n2: v.n, p2: v.p }, at2.flatMap(x => x.stones)); }
    else if (at2.length) { const x = at2[0], n = x.stones.length;
      if (x.stuck) add('trap', 84 + n * 5, 'stuck', spot(b, x.stones), x.stones, x.line);
      else add('atari', 44 + n * 3, 'atari', Object.assign(spot(b, x.stones), { l: b.name(x.lib) }), x.stones); }
    for (const x of f.trapped) add('trap', 80 + x.stones.length * 5, 'trap', spot(b, x.stones), x.stones, x.line);
    for (const r of f.guarded) add('guard', 66 + r.stones.length * 4, 'guard', spot(b, r.stones), r.stones);
    let live = 0;
    if (eff) for (const g of groups(b)) {   // groups whose fate hangs on this move
      const has = L => L.some(x => g.stones.includes(x.stones[0])); if (g.stones.some(s => f.captured.includes(s)) || has(f.trapped) || has(f.atari.filter(x => x.stuck))) continue;
      const s1 = status(eff.with.own, g.stones, g.color), s0 = status(eff.without.own, g.stones, g.color), n = g.stones.length; if (n < 2) continue;
      if (g.color === e && s0 > 0.25 && s1 < -0.35) add('kill', 78 + n * 3, 'kill', spot(b, g.stones), g.stones);
      else if (g.color === e && s0 - s1 > 0.5 && s1 > -0.35) add('press', 50 + n * 2, 'press', spot(b, g.stones), g.stones);
      else if (g.color === me && s0 < 0.1 && s1 > 0.35 && !has(f.rescued) && !has(f.guarded)) { live++; add('live', 76 + n * 3, 'live', spot(b, g.stones), g.stones); }
    }
    const two = ([g, h]) => ({ g: b.name(anchor(b, g.stones)), h: b.name(anchor(b, h.stones)) });
    if (f.joined && !live) { const [g, h] = f.joined, weak = Math.min(g.libs.length, h.libs.length) < 5; add('join', weak ? 46 : 26, 'join', two(f.joined), g.stones.concat(h.stones)); }
    if (f.cut) add('cut', 48, 'cut', two(f.cut), f.cut[0].stones.concat(f.cut[1].stones));
    if (eff) {
      const count = b.points().filter(q => b.c[q]).length, open = b.points().filter(q => Math.abs(eff.with.own[q]) < 0.55 && !b.c[q]).length, z = zoneShift(b, eff.without.own, eff.with.own, me), t = z[0], here = place(b, p);
      const top = z.find(q => q.zone === here && q.sum > t.sum * 0.55) || t, bf = top.before, Z = { z: top.zone }, nearOwn = f.shape && f.shape !== 'contact', touch = f.his.length ? f.his[0] : null, wanted = eff.wanted === p && eff.wantedP > 0.18;
      const foeAt = b.points().filter(q => b.c[q] === e), early = count > 0 && count <= (N === 9 ? 5 : 4) && !f.his.length && foeAt.length;
      if (early) {   // the first few stones: who takes which part of the board
        const cx = (N - 1) / 2, mean = k => foeAt.reduce((s, q) => s + k(q), 0) / foeAt.length - cx, hx = mean(q => b.x(q)), hy = mean(q => b.y(q)), px = b.x(p) - cx, py = b.y(p) - cx, across = Math.abs(hx) + Math.abs(hy) > 1 && px * hx + py * hy <= 0, sideOf = (x, y) => Math.abs(x) >= Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'top' : 'bottom', H = sideOf(hx, hy), S = sideOf(px, py);
        if (/corner/.test(here) && N > 9 && !nearOwn) add('open', 40, 'corner', { z: here });
        else if (across && H !== S) add('open', 39, 'side', { h: H, m: S });
        else add('open', 36, 'near');
      } else if (count < N * 0.9 && !f.his.length) {
        if (!count && N === 9) add('open', 30, 'nine', { l: f.line, z: here });
        else if (/corner/.test(here) && !nearOwn) add('open', 40, 'corner', { z: here });
      }
      if (open < N * 0.9 && count > N * 2 && eff.gain > 0.6 && eff.gain < 7.5 && !f.captured.length) add('border', 30 + Math.min(12, eff.gain), 'border', { x: r1(eff.gain) });
      else if (top.sum > 1.2 && !early && count) {
        const line = f.line >= 2 && f.line <= 4 && ['one-space jump', 'two-space jump', "knight's move", 'stretch'].includes(f.shape);
        if (touch) add('block', 35 + Math.min(20, top.sum), 'block', Object.assign(spot(b, touch.stones), Z));
        else if (bf < -0.3) add('invade', 36 + Math.min(20, top.sum), 'invade', Z);
        else if (bf < 0.35) add('claim', 34 + Math.min(20, top.sum), line ? 'reach' : 'claim', Z);
        else add('secure', 24 + Math.min(16, top.sum), 'secure', Z);
      }
      if (wanted && f.libs > 1) add('wanted', 34.5, 'wanted');
    }
    if (f.koTake) add('ko', 60, 'ko');
    out.sort((x, y) => y.w - x.w); return { f, out };
  }

  /* follows a line of play and reports what gets captured on the way */
  function follow(pos, line, max) {
    let q = pos; const seq = [], taken = [];
    for (const p of line.slice(0, max || 10)) { if (p !== PASS && !q.board.legal(p, q.toMove)) break; const c = q.toMove, nx = step(q, p), cap = p === PASS ? [] : q.board.after(p, c).captured; seq.push({ p, c, cap: cap.length }); if (cap.length) taken.push({ by: c, stones: cap, ply: seq.length }); q = nx; }
    return { seq, taken, end: q };
  }

  const LABEL = { best: 'Best move', good: 'Good', slow: 'A bit slow', mistake: 'Mistake', blunder: 'Big mistake' };
  function grade(loss, N, isTop) { const k = N <= 9 ? 1 : N <= 13 ? 1.15 : 1.35; if (isTop || loss < 0.5 * k) return 'best'; if (loss < 1.7 * k) return 'good'; if (loss < 3.6 * k) return 'slow'; if (loss < 9 * k) return 'mistake'; return 'blunder'; }

  /* The learner's move: how good, why, and what was better. A0 = analysis before the move, A1 = after it. */
  function judge(engine, pos, p, A0, A1, memo) {
    const b = pos.board, me = pos.toMove, e = opp(me), sg = me === 1 ? 1 : -1, N = b.N, best = A0.moves[0], played = A0.moves.find(m => m.p === p);
    let after = A1.lead; if (played && played.visits > 15) after = (after * A1.visits + played.lead * played.visits) / (A1.visits + played.visits);
    let loss = Math.max(0, sg * (best.lead - after)); const isTop = p === best.p; if (isTop) loss = 0;
    const g = grade(loss, N, isTop), pos1 = step(pos, p), lines = [], marks = [];
    const out = { p, loss, grade: g, label: LABEL[g], name: b.name(p), best: best.p, bestName: b.name(best.p), lines, marks, lead: after };
    const good = g === 'best' || g === 'good', say = (k, a) => pick(memo, k, M(k, a)), mark = (st, t) => marks.push(...st.map(q => ({ p: q, t }))), x = r1(loss);
    const why = () => reasons(engine, pos, best.p, best.p === PASS ? null : effect(engine, pos, best.p));
    if (p === PASS) {
      if (good) lines.push(M('pass.ok'));
      else { const br = why().out[0]; lines.push(M('pass.bad', { x }), M('pass.q', { q: b.name(best.p), s: br ? br.sug : null })); out.better = follow(pos, best.pv, 3).seq; marks.push({ p: best.p, t: 'better' }); }
      return out;
    }
    const eff = effect(engine, pos, p), R = reasons(engine, pos, p, eff), f = R.f;
    if (good) {
      const r = R.out.filter(x => x.w > 20 && x.k !== 'wanted').slice(0, R.out[0] && R.out[0].w > 60 ? 1 : 2); for (const x of r) lines.push(x.you); if (r[0]) mark(r[0].mark, 'note');
      if (!r.length) lines.push(f.shape && !['contact', 'push', 'stretch'].includes(f.shape) ? say('shape.ok', { s: f.shape }) : say('ok'));
      if (!isTop && loss >= 0.8) { const br = why().out[0]; lines.push(M('bigger', { q: b.name(best.p), s: br ? br.sug : null })); out.better = follow(pos, best.pv, 3).seq; }
      return out;
    }
    // --- what went wrong
    const reply = A1.moves[0], a = pos1.board, bestB = best.p === PASS ? b : b.after(best.p, me), rb = engine.nnAvg(step(pos, best.p), 3).own, ra = eff.with.own; let said = '';
    // 1. stones that can now be taken, by exact reading, and that the better move would have kept
    const lost = [];
    for (const g1 of a.chains(me)) {
      const t = g1.stones[0]; if (g1.libs.length > 3) continue; const r = Tac.capture(a, t, e, { nodes: 1500 }); if (!r.ok) continue;
      const old = g1.stones.filter(s => s !== p), isNew = !old.length; let kept = true;
      if (!isNew && bestB.c[old[0]] === me) kept = !Tac.capture(bestB, old[0], e, { nodes: 1500 }).ok;
      const drop = isNew ? 1 : status(rb, old, me) - status(ra, old, me), n = g1.stones.length;
      if ((kept || isNew) && (drop > 0.35 || isNew && status(ra, [p], me) < -0.2)) lost.push({ g: g1, line: r.line, n, isNew, wasAtari: !isNew && b.libs(old[0]) === 1 });
    }
    lost.sort((x, y) => y.n - x.n);
    if (lost.length) {
      const L = lost[0], q = b.name(L.line[0]), now = L.g.libs.length === 1, S = Object.assign(spot(b, L.g.stones), { q });
      if (L.isNew) { said = 'selfatari'; lines.push(M(now ? 'lost.new1' : 'lost.new2', { q })); }
      else if (now && L.wasAtari) { said = 'leftatari'; lines.push(M('lost.left', S)); }
      else if (now) { said = 'selfatari'; lines.push(M('lost.now', S)); }
      else { said = 'caught'; lines.push(say('lost.caught', S)); }
      mark(L.g.stones, 'danger'); out.why = follow(pos1, L.line, 9).seq;
    }
    // 2. a whole group that became weak, or one of the AI's that got away
    if (!said) {
      let w = null; for (const g2 of groups(b)) { if (g2.stones.length < 2) continue; const d = status(rb, g2.stones, me) - status(ra, g2.stones, me); if (d > 0.45 && (!w || d * g2.stones.length > w.d * w.g.stones.length)) w = { g: g2, d, s: status(ra, g2.stones, g2.color) }; }
      if (w && w.g.color === me) { said = 'weak'; lines.push(M(w.s < -0.35 ? 'weak.bad' : 'weak.open', spot(b, w.g.stones))); mark(w.g.stones, 'danger'); out.why = follow(pos1, reply.pv, 5).seq; }
      else if (w) { said = 'escaped'; lines.push(M('escaped', spot(b, w.g.stones))); mark(w.g.stones, 'note'); out.why = follow(pos1, reply.pv, 3).seq; }
    }
    const own0 = A0.own[p] * sg, myStone = ra[p] * sg, few = b.points().filter(q => b.c[q]).length;
    if (!said && f.eyefill) { said = 'eye'; lines.push(M('eye')); }
    if (!said && own0 > 0.8 && !f.atari.length) { said = 'inside'; lines.push(say('inside')); }
    if (!said && myStone < -0.55) { said = 'hopeless'; lines.push(say('hopeless')); out.why = follow(pos1, reply.pv, 5).seq; }
    if (!said && f.line === 1 && few < N * 2) { said = 'edge'; lines.push(M('edge')); }
    if (!said && f.emptyTri && g !== 'slow') { said = 'tri'; lines.push(M('tri')); mark(f.emptyTri, 'note'); }
    const br = why(), top = br.out[0], z = zoneShift(b, ra, rb, me)[0];
    if (!said) { said = 'smaller'; lines.push(z && z.sum > 1.5 && z.zone !== place(b, p) ? say('smaller', { z: z.zone, x }) : say('off', { x })); out.why = follow(pos1, reply.pv, 3).seq; }
    lines.push(best.p === PASS ? M('better.pass') : top ? M('better', { q: b.name(best.p), s: top.sug }) : M('better.zone', { q: b.name(best.p), z: z ? z.zone : place(b, best.p) }));
    marks.push({ p: best.p, t: 'better' }); out.better = follow(pos, best.pv, top && top.k === 'capture' ? 1 : 5).seq; if (top && top.line && top.line.length) out.better = follow(pos, [best.p].concat(top.line), 7).seq;
    out.reason = said; out.bestKind = top ? top.k : ''; return out;
  }

  /* the big picture */
  function picture(pos, A) {
    const b = pos.board, N = b.N, open = {}; let bl = 0, wh = 0, un = 0;
    for (const p of b.points()) { const o = A.own[p]; if (o > 0.55) bl++; else if (o < -0.55) wh++; else { un++; const k = place(b, p); (open[k] = open[k] || { zone: k, n: 0 }).n++; } }
    const op = Object.values(open).filter(o => o.n >= Math.max(4, N * 0.45)).sort((x, y) => y.n - x.n);
    return { black: bl, white: wh, open: un, lead: A.lead, zones: op.map(o => o.zone), groups: groups(b).map(g => ({ color: g.color, stones: g.stones, s: status(A.own, g.stones, g.color), n: g.stones.length })) };
  }

  /* the AI's own move: why it went there, what it threatens, what it wants next */
  function explain(engine, pos, p, choice, A2, learner, memo) {
    memo = memo || {}; const b = pos.board, me = pos.toMove, sg = me === 1 ? 1 : -1, out = { p, name: b.name(p), lines: [], marks: [], plan: null, threat: null }, say = (k, a) => pick(memo, k, M(k, a)), way = r => pick(memo, r.k, r.me);
    if (p === PASS) { out.lines.push(M('me.pass')); out.plan = M('plan.pass'); return out; }
    const eff = effect(engine, pos, p), R = reasons(engine, pos, p, eff), pos2 = step(pos, p), nb = pos2.board, rs = R.out.filter(x => x.w > 18), f = R.f, main = rs.find(x => x.k !== 'wanted');
    if (main) { out.lines.push(way(main)); const soft = ['claim', 'secure', 'invade', 'open', 'block', 'border'], s = rs.find(x => x !== main && x.w > 33 && !(main.w > 70 && soft.concat('wanted').includes(x.k)) && !(soft.includes(main.k) && soft.includes(x.k))); if (s && !(s.k === 'wanted' && (memo.wanted || 0) > (memo.turn || 0) / 4)) out.lines.push(way(s)); }
    else out.lines.push(f.shape && !['contact', 'push', 'stretch', ''].includes(f.shape) ? say('me.shape', { s: f.shape }) : say('me.none'));
    memo.turn = (memo.turn || 0) + 1; out.marks = main ? main.mark.map(q => ({ p: q, t: 'note' })) : []; out.kind = main ? main.k : '';
    // what happens if the learner plays elsewhere
    const q = step(pos2, PASS); let best = null;
    for (const g of nb.chains(learner)) { if (g.libs.length > 3) continue; const r = Tac.capture(nb, g.stones[0], me, { nodes: 1500 }); if (r.ok && (!best || g.stones.length > best.n)) best = { n: g.stones.length, st: g.stones, line: r.line, libs: g.libs.length, still: Tac.capture(nb, g.stones[0], learner, { nodes: 1500 }).ok }; }
    const warned = memo.warned || (memo.warned = {}), key = best ? nb.name(anchor(nb, best.st)) : '';   // the same warning isn't repeated move after move
    if (best && !best.still && !(best.libs > 1 && memo.turn - (warned[key] || -9) < 5) && !(main && ['atari', 'trap'].includes(main.k) && main.mark.includes(best.st[0]))) { warned[key] = memo.turn; const S = Object.assign(spot(nb, best.st), { q: nb.name(best.line[0]) }); out.threat = { p: best.line[0], n: best.n, text: best.libs === 1 ? M('threat.1', S) : say('threat.2', S), marks: best.st, seq: follow(q, best.line, 7).seq }; }
    // the plan, without repeating itself
    const P = picture(pos2, A2), lead = sg * A2.lead, mine = P.groups.filter(g => g.color === me && g.n > 1 && g.s < 0.45).sort((x, y) => x.s - y.s)[0], his = P.groups.filter(g => g.color === learner && g.s < 0.5 && g.s > -0.6 && g.n > 1).sort((x, y) => y.n - x.n)[0], c = [];
    if (his && !(main && ['kill', 'trap', 'press'].includes(main.k))) { const S = spot(nb, his.stones); c.push(['his' + anchor(nb, his.stones), M(his.s < 0 ? 'plan.hisdead' : 'plan.his', S), M('do.chase', S)]); }
    if (mine) { const S = spot(nb, mine.stones); c.push(['mine' + anchor(nb, mine.stones), M(mine.s < -0.5 ? 'plan.minedead' : 'plan.mine', S), M('do.guard', S)]); }
    P.zones.filter(z => z !== place(b, p)).slice(0, 2).forEach((z, i) => c.push(['zone' + z, i ? M('plan.zone2', { z }) : say('plan.zone', { z }), M('do.zone', { z })]));
    if (nb.points().filter(q => nb.c[q]).length > b.N * 1.8) c.push(['lead', M(lead > 12 ? 'plan.lead3' : lead > 3 ? 'plan.lead1' : lead > -3 ? 'plan.even' : 'plan.behind'), M(lead > 3 ? 'do.simple' : lead > -3 ? 'do.borders' : 'do.find')]);
    else c.push(['wait', say('plan.wait'), M('do.wait')]);
    const recent = memo.plans || [], fresh = c.find(x => !recent.includes(x[0]) && !(x[0] === 'lead' && c.length > 1 && !recent.length)); let ch = fresh;
    if (ch) out.plan = ch[1]; else { ch = c[0]; out.plan = say('plan.same', { d: ch[2] }); }
    memo.plans = [ch[0]].concat(recent.filter(k => k !== ch[0])).slice(0, 3);
    if (choice && choice.loss > 3.5 && A2.moves[0] && A2.moves[0].p && (memo.turn - (memo.slipAt || -9)) > 3) {   // only when there is something concrete to find, and not every other move
      const k = (reasons(engine, pos2, A2.moves[0].p, effect(engine, pos2, A2.moves[0].p)).out[0] || {}).k; if (['capture', 'trap', 'double', 'kill', 'cut', 'atari'].includes(k)) { memo.slipAt = memo.turn; out.slip = Math.round(choice.loss); out.slipText = say(k === 'capture' ? 'slip.hang' : 'slip'); }
    }
    out.line = A2.moves[0] ? follow(pos2, A2.moves[0].pv, 4).seq : []; out.gain = eff.gain; return out;
  }

  /* three-step hint for the side to move */
  const HINTS = ['capture', 'rescue', 'guard', 'double', 'trap', 'kill', 'live', 'press', 'join', 'cut', 'atari', 'block', 'invade', 'claim', 'secure', 'border', 'open', 'ko'];
  function hint(engine, pos, A0) {
    const b = pos.board, m = A0.moves[0]; if (!m || m.p === PASS) return { steps: [M('hint.end1'), M('hint.end2')], p: PASS };
    const R = reasons(engine, pos, m.p, effect(engine, pos, m.p)), r = R.out.find(x => x.k !== 'wanted'), k = r ? r.k : '';
    return { steps: [M(HINTS.includes(k) ? 'hint.' + k : 'hint.none'), M('hint.look', { z: place(b, m.p) }), M('hint.play', { q: b.name(m.p), s: r ? r.sug : null })], p: m.p, k, mark: r ? r.mark : [] };
  }
  const leadWords = lead => Math.abs(lead) < 1.5 ? 'Too close to call' : `${lead > 0 ? 'Black' : 'White'} is ahead by about ${Math.round(Math.abs(lead))}`;
  const api = { facts, groups, status, effect, reasons, judge, explain, hint, picture, follow, grade, LABEL, leadWords, spot, M, zoneShift, pick };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; root.GoCoach = api;
})(typeof self !== 'undefined' ? self : globalThis);
