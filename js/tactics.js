/* tactics.js: exact reading for small capture problems (ladders, nets, snapbacks, simple races). */
(function (root) {
  'use strict';
  const Go = root.Go || require('./go-core.js'); const { opp, PASS } = Go;

  /* the moves of a working ladder, for showing on the board */
  function ladderLine(b, t, defFirst, limit) {
    const def = b.c[t], att = opp(def), line = []; let bd = b, turn = defFirst ? def : att;
    for (let i = 0; i < (limit || 40) && bd.c[t] === def; i++) {
      const g = bd.chain(t);
      if (turn === att) { if (g.libs.length === 1) { line.push(g.libs[0]); break; } const w = []; bd.ladder(t, false, w); if (!w.length) break; const m = w[0]; line.push(m); bd = bd.after(m, att); }
      else { if (g.libs.length !== 1) break; const m = g.libs[0]; if (!bd.legal(m, def)) { turn = att; continue; } const a = bd.after(m, def); if (a.libs(t) <= 1 && a.chain(t).stones.length > g.stones.length && line.length > 1) { line.push(m); bd = a; turn = att; continue; } line.push(m); bd = a; }
      turn = opp(turn);
    }
    return line;
  }

  /* Can the chain at `t` be captured? turn = who moves now. Returns {ok, line}.
     When ok, the attacker wins against running, capturing and counter-atari. */
  function capture(b, t, turn, o) {
    o = o || {}; const def = b.c[t], att = opp(def), max = o.nodes || 2500, tt = new Map(); let nodes = 0; const top = o.depth || 9;
    function defMoves(bd, g) {
      const out = [], add = m => { if (!out.includes(m)) out.push(m); }, seen = new Set(), late = [];
      for (const s of g.stones) for (const d of bd.d) { const q = s + d; if (bd.c[q] === att && !seen.has(q)) { const h = bd.chain(q); h.stones.forEach(z => seen.add(z)); if (h.libs.length === 1) add(h.libs[0]); else if (h.libs.length === 2) late.push(...h.libs); } }
      g.libs.forEach(add); if (g.libs.length > 1) for (const l of g.libs) for (const d of bd.d) if (bd.c[l + d] === 0) add(l + d);
      late.forEach(add); return out;
    }
    function attMoves(bd, g) {
      const free = l => bd.d.reduce((n, d) => n + (bd.c[l + d] === 0 ? 1 : 0), 0), out = g.libs.slice().sort((x, y) => free(y) - free(x));
      if (g.libs.length > 1) for (const l of g.libs) for (const d of bd.d.concat(bd.dg)) if (bd.c[l + d] === 0 && !out.includes(l + d)) out.push(l + d);
      return out;
    }
    const NO = { ok: false, line: [] };
    function go(bd, who, depth) {
      if (++nodes > max) return NO;
      if (bd.c[t] !== def) return { ok: true, line: [] };
      const g = bd.chain(t), n = g.libs.length;
      if (who === att) { if (n === 1 && bd.legal(g.libs[0], att)) return { ok: true, line: [g.libs[0]] }; if (n > 3) return NO; if (n === 2 && bd.ladder(t, false)) return { ok: true, line: ladderLine(bd, t, false) }; }
      else { if (n > 3) return NO; if (n === 1 && bd.ladder(t, true)) return { ok: true, line: ladderLine(bd, t, true) }; }
      if (depth <= 0) return NO;
      const k = bd.key() + who + (bd.ko > 0 ? bd.ko : '') + ':' + depth; if (tt.has(k)) return tt.get(k);
      let r = NO;
      if (who === att) {
        for (const m of attMoves(bd, g)) { if (!bd.legal(m, att)) continue; const a = bd.after(m, att); const q = go(a, def, depth - 1); if (q.ok) { r = { ok: true, line: [m].concat(q.line) }; break; } if (nodes > max) break; }
      } else {
        let best = null, ok = true;
        const q0 = go(Object.assign(bd.clone(), { ko: -1 }), att, depth - 1); if (!q0.ok) ok = false; else best = [PASS].concat(q0.line);
        if (ok) for (const m of defMoves(bd, g)) { if (!bd.legal(m, def)) continue; const q = go(bd.after(m, def), att, depth - 1); if (!q.ok) { ok = false; best = [m].concat(q.line); break; } if (!best || best[0] === PASS || q.line.length + 1 > best.length) best = [m].concat(q.line); if (nodes > max) { ok = false; break; } }
        r = { ok, line: best || [] };
      }
      tt.set(k, r); return r;
    }
    for (let d = turn === att ? 1 : 0; d <= top; d += 2) { tt.clear(); const r = go(b, turn, d); if (r.ok) return { ok: true, line: r.line, nodes }; if (nodes > max) break; }
    return { ok: false, line: [], nodes, cut: nodes > max };
  }
  /* every move after which the chain at t can no longer be captured */
  function save(b, t, o) {
    const def = b.c[t], att = opp(def), g = b.chain(t), tries = new Set(g.libs), seen = new Set();
    for (const s of g.stones) for (const d of b.d) { const q = s + d; if (b.c[q] === att && !seen.has(q)) { const h = b.chain(q); h.stones.forEach(z => seen.add(z)); if (h.libs.length <= 2) h.libs.forEach(l => tries.add(l)); } }
    for (const l of g.libs) for (const d of b.d.concat(b.dg)) if (b.c[l + d] === 0) tries.add(l + d);
    const ok = []; for (const m of tries) if (b.legal(m, def)) { const a = b.after(m, def); if (a.c[t] !== def) continue; if (!capture(a, t, att, o).ok) ok.push(m); } return ok;
  }
  const api = { capture, save, ladderLine };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; root.GoTactics = api;
})(typeof self !== 'undefined' ? self : globalThis);
