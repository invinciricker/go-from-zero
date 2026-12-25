/* race.js: the capture game ("first to three"). No network needed: a careless opponent and exact advice. */
(function (root) {
  'use strict';
  const Go = root.Go || require('./go-core.js'), Coach = root.GoCoach || require('./coach.js'); const { opp, PASS } = Go;
  function choose(pos, care, R) {
    const b = pos.board, me = pos.toMove, e = opp(me), mid = (b.N - 1) / 2; let best = null; care = care === undefined ? 0.6 : care; R = R || Math.random;
    for (const p of b.points()) {
      if (!b.legal(p, me)) continue; const own = b.d.every(o => b.c[p + o] === me || b.c[p + o] === 3), a = b.after(p, me), cap = a.captured.length, L = a.libs(p); let v = R() * 9 - 0.7 * (Math.abs(b.x(p) - mid) + Math.abs(b.y(p) - mid)); if (own) v -= 60;
      if (cap && R() < care + 0.15) v += 60 + 20 * cap; if (L === 1 && !cap && R() < care + 0.2) v -= 70; v += 2 * Math.min(4, L);
      const seen = new Set(); for (const o of b.d) { const q = p + o; if (b.c[q] === me && b.libs(q) === 1 && L > 1 && R() < care) v += 34; if (b.c[q] === e && a.c[q] === e && !seen.has(a.chain(q).stones.slice().sort()[0])) { seen.add(a.chain(q).stones.slice().sort()[0]); const n = a.libs(q); v += n === 1 ? 14 : (4 - Math.min(4, n)) * 4; } }
      if (!best || v > best.v) best = { p, v };
    }
    return best ? best.p : PASS;
  }
  const canTake = (b, me) => b.chains(opp(me)).filter(g => g.libs.length === 1 && b.legal(g.libs[0], me)).sort((x, y) => y.stones.length - x.stones.length)[0], M = Coach.M, S = (b, g) => Coach.spot(b, g.stones);
  function judge(pos, p) {
    const b = pos.board, me = pos.toMove, e = opp(me), R = Coach.reasons(null, pos, p, null), f = R.f, miss = canTake(b, me), a = f.after, risk = canTake(a, e), lines = [], marks = [], out = { p, name: b.name(p), lines, marks, loss: 0, best: 0 };
    if (f.captured.length) { out.grade = 'best'; lines.push(R.out[0].you); } else out.grade = 'good';
    if (risk && !(f.captured.length >= risk.stones.length)) { const was = b.c[risk.stones[0]] === me && b.libs(risk.stones[0]) === 1, q = risk.libs[0]; out.grade = 'mistake'; lines.push(M('race.risk', Object.assign(S(a, risk), { q: b.name(q), was: was ? 1 : 0 }))); marks.push(...risk.stones.map(x => ({ p: x, t: 'danger' }))); out.why = [{ p: q, c: e, cap: risk.stones.length }]; }
    if (miss && !f.captured.length) { const q = miss.libs[0]; out.grade = 'mistake'; lines.push(M('race.miss', Object.assign(S(b, miss), { q: b.name(q) }))); marks.push({ p: q, t: 'better' }); out.better = [{ p: q, c: me, cap: miss.stones.length }]; out.best = q; }
    if (!lines.length) { const r = R.out[0]; lines.push(r ? r.you : f.his.length ? M('race.lib', S(b, f.his[0])) : f.own.length ? M('race.more') : M('race.room')); }
    out.label = Coach.LABEL[out.grade]; return out;
  }
  function explain(pos, p) {
    const b = pos.board, me = pos.toMove, R = Coach.reasons(null, pos, p, null), f = R.f, lines = []; if (p === PASS) return { p, name: 'pass', lines: [M('race.me.pass')], marks: [], plan: null };
    const h = f.his[0]; lines.push(R.out[0] ? R.out[0].me : h ? M('race.me.lib', Object.assign(S(b, h), { l: f.after.libs(h.stones[0]) })) : f.own.length ? M('race.me.more', { p: b.name(f.own[0].stones[0]) }) : M('race.me.room'));
    const t = canTake(f.after, opp(me)); const give = t && !f.captured.length; return { p, name: b.name(p), lines, marks: [], plan: null, slip: give ? 3 : 0, slipText: give ? M('race.slip') : null, kind: R.out[0] ? R.out[0].k : '' };
  }
  const api = { choose, judge, explain }; if (typeof module !== 'undefined' && module.exports) module.exports = api; root.GoRace = api;
})(typeof self !== 'undefined' ? self : globalThis);
