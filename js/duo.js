/* duo.js: two people at one board, taking turns on the same screen or each on their own device.
   The coach keeps quiet until somebody asks. */
(function (root) {
  'use strict';
  const { el, raw, icon, stone, initial, mark, say, toast, lid, sheet } = UI, { PASS, opp } = Go, { enc, dec, HC, seg, pts } = GoPlay;
  const nameOf = id => (Store.people[id] || {}).name || '', plain = o => JSON.parse(JSON.stringify(o)), colour = c => T(c === 1 ? 'Black' : 'White');
  const count = M => M.moves.length / 2, turnOf = M => 1 + (M.first - 1 + count(M)) % 2, sideOf = M => M.id === 'here' ? 0 : M.b === Store.me ? 1 : M.w === Store.me ? 2 : 0;
  const live = () => Object.values(Store.matches).filter(M => !M.over && sideOf(M)).sort((a, b) => b.t - a.t), yours = () => live().filter(M => turnOf(M) === sideOf(M));
  const setupOf = M => { const b = new Go.Board(M.n); return M.hc > 1 ? HC[M.n].slice(0, M.hc).map(([x, y]) => ({ p: b.p(x, y), c: 1 })) : []; };
  const movesOf = M => dec(new Go.Board(M.n), M.moves, M.first), rec = (M, k) => ({ N: M.n, komi: M.komi, setup: setupOf(M), moves: movesOf(M).slice(0, k), toMove: M.first });
  const boardOf = (M, k) => { const b = new Go.Board(M.n); for (const s of setupOf(M)) b.c[s.p] = s.c; for (const v of movesOf(M).slice(0, k)) b.play(v.p, v.c); return b; };

  /* the rows on the Play page */
  function rows() {
    const box = el('div.paper.toc', { style: 'padding-bottom:8px' }), online = Store.shared && !Store.readOnly, mine = live(), others = online ? Store.list().filter(q => q.id !== Store.me) : [], row = (face, t, s, on, hot) => box.append(el('button.row' + (hot ? '.now' : ''), { type: 'button', onclick: on }, face, el('span.t', null, el('b', null, t), el('small', null, s))));
    for (const p of others) { const M = mine.find(x => x.b === p.id || x.w === p.id), my = M && turnOf(M) === sideOf(M); row(stone(M && M.b === Store.me ? 2 : 1, initial(p.name)), raw(p.name), M ? (my ? T('Your move.') : T('{0} is thinking.', p.name)) + ' ' + T.n(count(M), '{1} × {1}, 1 move so far.', '{1} × {1}, {0} moves so far.', M.n) : 'Start a game. You can each play from your own phone or computer.', () => M ? App.go('duo', { id: M.id }) : fresh(p.id), my); }
    if (!others.length && Store.canShare) row(el('span.stone.todo', { 'aria-hidden': 'true' }, '+'), 'Someone on another phone', online ? 'Send them the link to this table, and they turn up here.' : 'Open a shared table and send them the link.', () => App.table());
    const H = Store.prefs.duo; row(el('span.pair', { 'aria-hidden': 'true' }, stone(2, ''), stone(1, '')), 'Both of you at this screen', H && !H.over && H.moves ? T.n(count(H), 'Carry on with the game you have going, 1 move in.', 'Carry on with the game you have going, {0} moves in.') : 'Take turns on one board.', () => H && !H.over && H.moves ? App.go('duo', { id: 'here' }) : fresh(null));
    return box;
  }

  function fresh(other) {
    const st = { n: 9, hc: 0, me: 1 }, form = el('div'), them = nameOf(other); let close;
    const draw = () => { form.textContent = ''; form.append(...[seg('dsize', 'Board', [[9, '9 × 9'], [13, '13 × 13'], [19, '19 × 19']], st, 'n', draw), other ? seg('dcol', 'Who is black', [[1, 'You'], [2, raw(them)]], st, 'me', draw) : null, seg('dhc', 'Extra stones for Black', [[0, 'None'], [2, '2'], [3, '3'], [4, '4'], [5, '5']], st, 'hc', draw), el('p.soft', { style: 'font-size:15.5px' }, 'If one of you is stronger, let the other one take black with a few extra stones.'), el('div.acts', null, el('button.btn.red', { type: 'button', onclick: () => { close(); begin(st, other); } }, 'Start'), el('button.link', { type: 'button', onclick: () => close() }, 'Cancel'))].filter(Boolean)); };
    draw(); close = sheet(other ? raw(T('A game with {0}', them)) : T('A game on this screen'), form);
  }
  function begin(st, other) {
    const M = { id: other ? 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) : 'here', n: st.n, hc: st.hc, komi: st.hc ? 0.5 : st.n === 19 ? 7.5 : 7, first: st.hc > 1 ? 2 : 1, b: other ? (st.me === 1 ? Store.me : other) : '', w: other ? (st.me === 1 ? other : Store.me) : '', moves: '', t: Date.now(), over: 0, res: null, dead: '' };
    keep(M); App.go('duo', { id: M.id });
  }
  const keep = M => { M.t = Date.now(); if (M.id === 'here') Store.pref('duo', plain(M)); else Store.saveMatch(plain(M)); };
  const find = id => id === 'here' ? Store.prefs.duo : Store.matches[id];

  App.views.duo = (m, arg) => {
    let M = arg && arg.id && find(arg.id) || yours()[0] || live()[0] || Store.prefs.duo; if (!M) { App.go('play'); return null; } M = plain(M);
    const here = M.id === 'here', me = sideOf(M), who = { get 1() { return nameOf(M.b) || colour(1); }, get 2() { return nameOf(M.w) || colour(2); } }; let dead = false, busy = false, pic = null, picAt = -1, owned = false, gone = null; m.className = 'game duo';
    const board = el('div.board'), status = el('div.status'), talk = el('div.talk'), tools = el('div.tools'), tray = el('div.tray'), desk = el('div.desk', null, Pocket.exit('play'), el('div.left', null, tray, el('div.slab', null, board), tools), el('div.right', null, el('div.paper.note', null, status, talk))); m.append(desk);
    const bv = new GoBoard.BoardView(board, { n: M.n, zoom: true, onPlay: p => play(p) }), lens = Pocket.aim(bv, desk), flow = Pocket.flow(talk); let b = boardOf(M); const last = () => { const v = movesOf(M).pop(); return v ? v.p : 0; }; bv.sync(b, { instant: true, last: last() });
    const point = n => { const p = bv.b.parse(n); if (bv.b.c[p] === undefined || bv.b.c[p] === 3) return; bv.set({ marks: new Map([[p, { t: 'ring' }]]) }); }, P = (t, v) => el('p', null, say(t, point, v));
    const refill = t => { t.textContent = ''; t.append(...t.build().flat().filter(Boolean)); }, box = (...k) => el('div.words', null, k), acts = (...k) => el('div.acts', null, k), btn = (t, on, cls) => el('button.btn' + (cls || '.plain') + '.small', { type: 'button', onclick: on }, UI.label(t));
    const card = build => { [...talk.children].forEach(c => c.classList.add('old')); while (talk.children.length > 5) talk.lastChild.remove(); const t = el('section.turn', { onclick: e => { if (!e.target.closest('button')) t.classList.remove('old'); } }); t.build = build; refill(t); talk.prepend(t); flow.first(); if (!t.querySelector('.think')) flow.roll(t.textContent.split(' ').length * 300 + 600); return t; }, dots = () => [el('p.think', { 'aria-label': 'Thinking' }, el('i'), el('i'), el('i'))];
    const passed = () => /zzzz$/.test(M.moves), tool = (ic, t, on, o) => el('button.tool', Object.assign({ type: 'button', onclick: on }, o), icon(ic), UI.short[t] ? UI.label(t) : el('span', null, t));
    const seenKeys = () => { const s = new Set(); for (let i = 0; i <= count(M); i++) s.add(boardOf(M, i).key()); return s; };

    function draw() {
      const t = turnOf(M), my = !M.over && !gone && (here || t === me); b = boardOf(M); tray.textContent = ''; const seat = (c, right) => { const s = stone(c, initial(who[c]), 38), n = el('span', null, raw(who[c]), el('small', null, c === 1 ? 'black' : 'white')); return el('div.seat' + (right ? '.you' : '') + (!M.over && !gone && t === c ? '.turnof' : ''), null, right ? [n, s] : [s, n]); }; tray.append(seat(1), lid(b.caps[1], 2), el('span.gap'), lid(b.caps[2], 1), seat(2, true));
      const state = M.over ? T('Finished') : gone ? T('Counting') : here ? T('{0} to play', who[t]) : my ? T('Your move') : T('Waiting for {0}', who[t]); status.textContent = ''; status.append(el('div.top', null, el('span', null, `${M.n} × ${M.n}${M.hc ? ', ' + T('{0} extra stones', M.hc) : ''}`), el('b', null, raw(state)))); desk.dataset.state = state;
      if (owned && pic && picAt === count(M)) { const L = pic.lead; status.append(el('p', null, Math.abs(L) < 1.5 ? T("It's too close to call.") : T('{0} is ahead by about {1}.', who[L > 0 ? 1 : 2], Math.round(Math.abs(L))))); }
      tools.textContent = ''; if (!M.over && !gone) tools.append(tool('pass', 'Pass', () => play(PASS), { disabled: !my || busy }), tool('undo', 'Take back', back, { disabled: busy || !M.moves || !(here || opp(t) === me) }), tool('bulb', 'Hint', hint, { disabled: !my || busy }), tool('eye', 'Territory', territory, { 'aria-pressed': String(owned), disabled: busy }), tool('flag', here ? 'New game' : 'Resign', quit, { disabled: busy }));
      bv.setTurn(t, my && !busy); if (!gone) bv.set({ own: owned && pic && picAt === count(M) ? pic.own : null });
    }
    function play(p) {
      const t = turnOf(M); if (busy || M.over || gone || !(here || t === me)) return; if (p !== PASS) { const why = b.illegal(p, t); if (why) { const x = { ko: "That's the ko. Play somewhere else first, and then you can take it back.", suicide: "That stone wouldn't have any liberties, so the rules don't allow it." }[why]; if (x) toast(x); return; } if (seenKeys().has(b.after(p, t).key())) { toast('That would bring back an earlier position. Play somewhere else first.'); return; } }
      M.moves += enc(b, [{ p }]); b = boardOf(M); bv.set({ marks: new Map(), own: null }); if (p === PASS) { toast(T('{0} passes', who[t])); bv.set({ last: 0 }); } else bv.sync(b, { last: p }); keep(M); if (passed()) return finish(); draw(); if (owned) look(); else asked();
    }
    function back() { M.moves = M.moves.slice(0, -2); b = boardOf(M); bv.set({ marks: new Map() }); bv.sync(b, { last: last() }); keep(M); draw(); asked(); }
    function quit() { const c = sheet(here ? 'Start a new game?' : 'Resign this game?', el('div', null, el('p', null, here ? 'The board is cleared for a new one.' : "If you can't see a way back, resigning is perfectly normal."), el('div.acts', null, el('button.btn', { type: 'button', onclick: () => { c(); if (here) { Store.pref('duo', null); App.go('play'); setTimeout(() => fresh(null), 60); } else end(opp(me), { k: 'quit' }, ''); } }, here ? 'New game' : 'Resign'), el('button.link', { type: 'button', onclick: () => c() }, 'Keep playing')))); }

    /* asking the coach */
    async function ask(job) { if (busy) return; busy = true; draw(); const w = card(dots), k = count(M); try { await Brain.boot(); const r = await job(); w.remove(); if (dead || count(M) !== k) return; return r; } catch (e) { w.remove(); if (!dead) toast("The coach isn't available just now. Try again in a moment."); } finally { busy = false; if (!dead) draw(); } }
    async function hint() {
      const t = turnOf(M), H = await ask(async () => (await Brain.call('hint', { game: rec(M) })).H); if (!H || dead) return; let i = 0; const next = () => { i++; refill(c); flow.show(c.querySelector('.words').lastChild); if (i === 2 && H.p) bv.set({ marks: new Map([[H.p, { t: 'better', c: t }]]) }); };
      const c = card(() => [el('h3', null, T('Hint for {0}', who[t])), box(H.steps.slice(0, i + 1).map(x => P(x, { W: opp(t) }))), i < H.steps.length - 1 ? acts(btn('Tell me more', next)) : null]);
    }
    async function judge() {
      const k = count(M), v = movesOf(M)[k - 1]; if (!v) return; const J = await ask(async () => (await Brain.call('judge', { game: rec(M, k - 1), p: v.p, memo: {} })).J); if (!J || dead) return; talk.querySelectorAll('.offer').forEach(x => x.remove());
      card(() => [el('h3', null, mark(J.grade, 28), v.p === PASS ? T('The pass') : say(J.name, point), el('small', null, J.label)), box(J.lines.map(x => P(x, { c: v.c })))]); bv.set({ marks: new Map(J.marks.filter(x => x.t === 'better' || x.t === 'danger').map(x => [x.p, { t: x.t, c: v.c }])) });
    }
    async function look() { const k = count(M), r = await ask(async () => Brain.call('analyze', { game: rec(M) })); if (!r || dead) return; pic = { own: r.A.own, lead: r.A.lead }; picAt = k; draw(); }
    function territory() { owned = !owned; if (owned && picAt !== count(M)) look(); else draw(); }
    function asked() { [...talk.querySelectorAll('.offer')].forEach(x => x.remove()); [...talk.querySelectorAll('.turn')].forEach(c => c.classList.add('old')); if (count(M) && !M.over && !gone) talk.prepend(el('div.offer', null, el('p.now', null, raw(desk.dataset.state)), el('div.acts', null, btn('How was that last move?', judge)))); flow.first(); }

    /* the end */
    async function finish() {
      gone = new Set(); bv.set({ marks: new Map() }); draw(); const w = card(dots); try { await Brain.boot(); const r = await Brain.call('final', { game: rec(M) }); r.dead.forEach(p => gone.add(p)); } catch (e) { /* count without help */ } if (dead) return; w.remove(); talk.textContent = ''; let d = 0, S = null, c = null;
      const sum = () => { S = Go.score(b, gone, 0); const own = new Float32Array(b.c.length); for (const p of b.points()) own[p] = S.owner[p] === 1 ? 1 : S.owner[p] === 2 ? -1 : 0; bv.set({ own }); d = S.black - S.white - M.komi; if (c) refill(c); }; sum();
      bv.o.onTap = p => { if (!b.c[p]) return true; const g = b.chain(p).stones, on = gone.has(p); g.forEach(q => on ? gone.delete(q) : gone.add(q)); sum(); return true; }; bv.enabled = true;
      c = card(() => [el('h3', null, 'Counting'), box(P(T('Black has {0}. White has {1}, plus {2} for going second: {3}.', S.black, S.white, Lang.num(M.komi), Lang.num(S.white + M.komi))), el('p', null, el('b', null, d === 0 ? T('A draw.') : T('{0} wins by {1}.', who[d > 0 ? 1 : 2], Lang.num(Math.abs(d))))), P('Faded stones are dead and come off. If one is marked wrong, tap it.')),
        acts(btn("That's right", () => { bv.o.onTap = null; end(d > 0 ? 1 : d < 0 ? 2 : 0, d === 0 ? { k: 'draw' } : { k: 'by', x: Math.abs(d) }, enc(b, [...gone].map(p => ({ p })))); }, '.red'), el('button.link', { type: 'button', onclick: () => { bv.o.onTap = null; gone = null; M.moves = M.moves.slice(0, -4); keep(M); talk.textContent = ''; draw(); asked(); } }, UI.label("We're not done yet")))]);
    }
    function end(win, res, ds) {
      M.over = 1; M.win = win; M.res = res; M.dead = ds; gone = null; keep(M); for (const c of [1, 2]) { const id = c === 1 ? M.b : M.w, q = Store.people[id]; if (!q || count(M) < 6) continue; const g = { id: M.id, t: Date.now(), n: M.n, hc: M.hc, me: c, bot: '', vs: who[opp(c)], w: win === c ? 1 : 0, res, first: M.first, mode: 'game', komi: M.komi, moves: M.moves, notes: [], lead: [] }; q.games = [g].concat((q.games || []).filter(x => x.id !== g.id)).slice(0, 16); Store.save(id); } over();
    }
    function over() {
      bv.o.onTap = null; bv.whole(); draw(); m.classList.add('done'); talk.textContent = ''; const r = M.res || {}, s = el('section', null, el('h1', null, M.win ? T('{0} won', who[M.win]) : T('A draw')), r.k === 'quit' ? P(T('{0} resigned', who[opp(M.win)]) + '.') : r.k === 'by' ? P(T('By {0}.', pts(r.x))) : null, el('div.acts', null, el('button.btn', { type: 'button', onclick: () => { const o = here ? null : me === 1 ? M.w : M.b; App.go('play'); setTimeout(() => fresh(o), 60); } }, 'Another one'), el('button.link', { type: 'button', onclick: () => { const g = { id: M.id, n: M.n, hc: M.hc, me: me || 1, vs: who[opp(me || 1)], first: M.first, komi: M.komi, moves: M.moves, notes: [], lead: [] }; App.go('play', { review: g }); } }, 'Go through it with the coach'))); talk.append(s);
    }

    /* the other player's moves arriving from their device */
    const off = Store.on(() => { if (here || dead) return; const X = Store.matches[M.id]; if (!X) return; if (X.moves === M.moves && X.over === M.over) return; const grew = X.moves.length > M.moves.length; M = plain(X); b = boardOf(M); const v = movesOf(M).pop(); bv.o.onTap = null; gone = null; bv.set({ marks: new Map(), own: null }); bv.sync(b, { last: v ? v.p : 0, sound: grew }); if (M.over) return over(); talk.textContent = ''; if (v && v.p === PASS && grew) toast(T('{0} passes', who[v.c])); if (passed()) return finish(); draw(); if (owned) look(); else asked(); });
    const start = () => { draw(); if (M.over) over(); else if (passed()) finish(); else { if (!M.moves) card(() => [el('h3', null, here ? T('Take turns') : T(me === 1 ? "You're black" : "You're white")), box(here ? P("Pass the screen back and forth, or sit on both sides of it. If you'd like to know what the coach thinks, just ask.") : [P(turnOf(M) === me ? T('You start.') : T('{0} starts.', who[turnOf(M)])), P('You can close this page whenever you like. The game stays where it is until one of you moves.')])]); else asked(); } }; start();
    if (!here) Store.watch(true);
    return { busy: () => !M.over, relang() { talk.textContent = ''; start(); }, leave() { if (dead) return; dead = true; off(); flow.stop(); lens.close(); if (!here) Store.watch(false); bv.destroy(); } };
  };
  root.GoDuo = { rows, yours, live, turnOf, sideOf };
})(self);
