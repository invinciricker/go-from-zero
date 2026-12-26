/* worker.js: the engine and the coach, off the main thread so the board stays smooth.
   Messages in: {id, op, ...}. Messages out: {id, ok, ...} or {id, err}, plus {load: 0..1} while starting. */
/* on a bad connection a piece may take a second try */
for (const f of ['lang.js', 'coach-en.js', 'go-core.js', 'tactics.js', 'net.js', 'nn-wasm.js', 'engine.js', 'coach.js', 'race.js']) for (let i = 0; ; i++) try { importScripts(f); break; } catch (e) { if (i > 2) throw e; }
let engine = null, memo = {}, stopId = 0;
const { PASS } = Go;

async function boot(total) {
  let r; for (let i = 0; ; i++) try { r = await fetch('../engine/net.json'); if (!r.ok) throw new Error('network file ' + r.status); break; } catch (e) { if (i > 2) throw e; await new Promise(f => setTimeout(f, 700 * (i + 1))); }
  let text = ''; const rd = r.body && r.body.getReader ? r.body.getReader() : null;
  if (rd) { const dec = new TextDecoder(); let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; text += dec.decode(value, { stream: true }); postMessage({ load: Math.min(0.97, n / (total || 4.1e6)) }); } }
  else text = await r.text();
  engine = new GoEngine.Engine(await GoNet.Net.open(JSON.parse(text), NN_WASM)); postMessage({ load: 1 });
}

/* positions cross over as game records and are rebuilt here */
const posOf = g => GoEngine.fromGame({ N: g.N, komi: g.komi, setup: g.setup, moves: g.moves, toMove: g.toMove });
const seenOf = g => { const s = new Set(); let b = new Go.Board(g.N); for (const x of g.setup || []) b.c[x.p] = x.c; s.add(b.key()); for (const m of g.moves) { b = b.after(m.p, m.c); s.add(b.key()); } return s; };
const visits = (N, k) => Math.round((N <= 9 ? 110 : N <= 13 ? 60 : 32) * (k || 1));
const slim = A => ({ toMove: A.toMove, win: A.win, lead: A.lead, own: A.own, visits: A.visits, moves: A.moves.slice(0, 12).map(m => ({ p: m.p, visits: m.visits, lead: m.lead, win: m.win, prior: m.prior, pv: m.pv.slice(0, 8) })) });

const ops = {
  /* what the side to move should do; kept so the next judgement is instant */
  analyze(m) { const pos = posOf(m.game), A = engine.analyze(pos, { visits: visits(m.game.N, m.k), wide: m.game.N <= 9 ? 8 : 5, syms: 4 }); return { A: slim(A), picture: GoCoach.picture(pos, A) }; },
  /* the learner's move */
  judge(m) {
    const pos = posOf(m.game), A0 = m.A0 || engine.analyze(pos, { visits: visits(m.game.N), wide: 8, syms: 4 }), p1 = GoEngine.step(pos, m.p), A1 = engine.analyze(p1, { visits: visits(m.game.N), wide: 5, syms: 2 });
    return { J: GoCoach.judge(engine, pos, m.p, A0, A1, m.memo || memo), A: slim(A1) };
  },
  /* the opponent's move, its reasons, and a fresh look at the position afterwards */
  reply(m) {
    const pos = posOf(m.game), bot = GoEngine.BOTS.concat(GoEngine.TEACHER).find(b => b.id === m.bot), seen = seenOf(m.game); let c = GoEngine.choose(engine, pos, bot, Math.random, m.ctx);
    if (c.p !== PASS && (!pos.board.legal(c.p, pos.toMove) || seen.has(pos.board.after(c.p, pos.toMove).key()))) { const s = c.survey.list.filter(x => x.p !== c.p && (x.p === PASS || pos.board.legal(x.p, pos.toMove) && !seen.has(pos.board.after(x.p, pos.toMove).key()))).sort((a, b) => a.loss - b.loss)[0]; c = { p: s ? s.p : PASS, loss: s ? s.loss : 0, survey: c.survey }; }
    const p2 = GoEngine.step(pos, c.p), A2 = engine.analyze(p2, { visits: visits(m.game.N), wide: m.game.N <= 9 ? 8 : 5, syms: 4 });
    return { p: c.p, X: m.explain === false ? null : GoCoach.explain(engine, pos, c.p, c, A2, p2.toMove, memo), A: slim(A2), picture: GoCoach.picture(p2, A2) };
  },
  hint(m) { const pos = posOf(m.game), A = m.A0 || engine.analyze(pos, { visits: visits(m.game.N), wide: 8, syms: 4 }); return { H: GoCoach.hint(engine, pos, A) }; },
  /* who owns what at the end: dead stones and the final map */
  final(m) {
    const pos = posOf(m.game), A = engine.analyze(pos, { visits: visits(m.game.N), syms: 8 }), dead = [];
    for (const g of pos.board.chains()) if (GoCoach.status(A.own, g.stones, g.color) < -0.1) dead.push(...g.stones);
    return { dead, own: A.own, lead: A.lead };
  },
  /* plain facts for the question box */
  brief(m) {
    const pos = posOf(m.game), A = m.A0 || engine.analyze(pos, { visits: visits(m.game.N), wide: 8, syms: 4 }), b = pos.board, P = GoCoach.picture(pos, A), sg = pos.toMove === 1 ? 1 : -1;
    return { text: [b.toString(), 'To move: ' + (pos.toMove === 1 ? 'Black' : 'White'), 'Score estimate: ' + GoCoach.leadWords(A.lead),
      'Best moves: ' + A.moves.slice(0, 5).map(x => { const r = x.p === PASS ? null : GoCoach.reasons(engine, pos, x.p, GoCoach.effect(engine, pos, x.p)).out[0]; return b.name(x.p) + ' (' + (sg * (x.lead - A.moves[0].lead)).toFixed(1) + ' points against the best' + (r ? ', ' + Lang.coach(r.sug) : '') + '; expected line ' + x.pv.slice(0, 6).map(p => b.name(p)).join(' ') + ')'; }).join('; '),
      'Groups: ' + P.groups.filter(g => g.n > 1).map(g => (g.color === 1 ? 'Black ' : 'White ') + g.stones.map(p => b.name(p)).join(',') + ' safety ' + Math.round((g.s + 1) * 50) + '%').join('; ')].join('\n') };
  },
  /* tries out one move the learner asks about */
  whatif(m) { const pos = posOf(m.game); if (!pos.board.legal(m.p, pos.toMove)) return { illegal: pos.board.illegal(m.p, pos.toMove) }; return ops.judge(m); },
  raceJudge(m) { return { J: GoRace.judge(posOf(m.game), m.p) }; },
  raceReply(m) { const pos = posOf(m.game), p = GoRace.choose(pos, m.care); return { p, X: GoRace.explain(pos, p) }; },
  forget() { memo = {}; engine.cache.clear(); return {}; }
};
let queue = Promise.resolve();
onmessage = e => {
  const m = e.data;
  if (m.op === 'boot') { boot(m.total).then(() => postMessage({ id: m.id, ok: true }), err => postMessage({ id: m.id, err: String(err && err.message || err) })); return; }
  queue = queue.then(() => new Promise(done => setTimeout(() => {
    if (m.id <= stopId) { postMessage({ id: m.id, err: 'dropped' }); return done(); }
    try { if (!engine && !/^race/.test(m.op)) throw new Error('not ready'); postMessage(Object.assign({ id: m.id, ok: true }, ops[m.op](m))); } catch (err) { postMessage({ id: m.id, err: String(err && err.stack || err) }); }
    done();
  }, 0)));
};
