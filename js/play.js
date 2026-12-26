/* play.js: choosing an opponent, playing with the coach at your side, counting, and looking back. */
(function (root) {
  'use strict';
  const { el, raw, icon, stone, mark, say, words, toast, lid, sheet } = UI, { PASS, opp } = Go, wait = ms => new Promise(r => setTimeout(r, ms)), add = (n, ...k) => n.append(...k.flat().filter(x => x !== null && x !== undefined && x !== false && x !== ''));
  const FOES = [
    ['teacher', 'Sensei', "Plays just well enough to keep the game close. A good one to start with."],
    ['pebble', 'Pebble', "Pretty careless. Leaves its own stones in atari and often misses yours."],
    ['moss', 'Moss', 'Grabs every stone it can reach and forgets about the rest of the board.'],
    ['fence', 'Fence', 'Builds walls along the edges and sits behind them.'],
    ['heron', 'Heron', "Loves the middle and doesn't care much about the sides."],
    ['badger', 'Badger', 'Picks a fight on nearly every move.'],
    ['tide', 'Tide', "Has no bad habits and doesn't make many big mistakes."],
    ['slate', 'Slate', "Solid everywhere. You'll need a plan."],
    ['kata', 'Kata', 'The engine at full strength. Take as many stones as you can get.']
  ].map(([id, name, line], k) => ({ id, level: k, get name() { return T(name); }, get line() { return T(line); } }));
  const foe = id => FOES.find(f => f.id === id) || FOES[0];
  /* ink drawings for the opponents */
  const ART = {
    teacher: '<path d="M26 41 7 21a27 27 0 0 1 38 0z" class="w"/><path d="M26 41 13 16M26 41 20 13.6M26 41 26 13M26 41 32 13.6M26 41 39 16M13.500 27.500a18 18 0 0 1 25 0"/><circle cx="26" cy="41" r="2.200" class="f"/>',
    pebble: '<ellipse cx="25" cy="35" rx="17" ry="8.500" class="w"/><ellipse cx="29" cy="22" rx="11" ry="6" class="w"/><path d="M15 34c3-3 8-3.600 11-3"/>',
    moss: '<path d="M6 40c2-11 10-17 20-17s18 6 20 17z" class="w"/><path d="M15 27c-1-4 0-6-2-9M20 24c0-5 2-6 2-11M27 23c0-4-1-6 1-10M33 25c1-4 3-5 3-9M38 29c2-2 4-3 6-6M13 34h.1M21 32h.1M29 33h.1M36 35h.1M25 37h.1"/>',
    fence: '<path d="M12 42V13M21 42V10M31 42V10M40 42V13"/><path d="M6 20h40M6 32h40"/><path d="M10 18l4 4M19 18l4 4M29 18l4 4M38 18l4 4M10 30l4 4M19 30l4 4M29 30l4 4M38 30l4 4" class="t"/>',
    heron: '<path d="M17 30c4-7 15-9 25-3-6 6-18 9-25 3z" class="w"/><path d="M18 29c-5-3-2-8 1-11s3-7-2-8L6 13l9 1M27 34v11M32 33v12M27 45h-4M32 45h-4"/><circle cx="16" cy="11.700" r=".9" class="f"/>',
    badger: '<path d="M9 17c2-5 6-6 9-4 5-2 11-2 16 0 3-2 7-1 9 4-1 4-2 5-2 9 0 9-7 16-15 16S11 35 11 26c0-4-1-5-2-9z" class="w"/><path d="M20 13c-3 8-3 15-1 22M32 13c3 8 3 15 1 22" class="b"/><path d="M23.500 36h5M26 36v3"/>',
    tide: '<path d="M3 40a11.500 11.500 0 0 1 23 0M26 40a11.500 11.500 0 0 1 23 0M8 40a6.500 6.500 0 0 1 13 0M31 40a6.500 6.500 0 0 1 13 0M14.500 28.500a11.500 11.500 0 0 1 23 0M19.500 27.500a6.500 6.500 0 0 1 13 0"/>',
    slate: '<path d="M7 38l6-6h29l4 6zM11 32l5-7h23l3 7zM17 25l4-8h13l5 8z" class="w"/><path d="M19 35h9M22 28.500h11M25 21h5" class="t"/>',
    kata: '<path d="M4 42l16-26c3-3 9-3 12 0l16 26z" class="w"/><path d="M15 24.500l4 4 4-4 4 5 4-5 3 3.500 3-3"/><circle cx="40" cy="12" r="4.200" class="r"/>'
  };
  const face = id => { const d = el('span', { 'aria-hidden': 'true' }); d.innerHTML = `<svg class="face" viewBox="0 0 52 52">${ART[id]}</svg>`; return d.firstChild; };
  const css = document.createElement('style'); css.textContent = '.face{fill:none;stroke:var(--ink);stroke-width:1.900;stroke-linecap:round;stroke-linejoin:round}.face .w{fill:var(--paper-2)}.face .f{fill:var(--ink);stroke:none}.face .t{stroke-width:1.300}.face .b{stroke-width:5}.face .r{fill:var(--red-ink);stroke:none}.seat .face{width:44px;height:44px;stroke:var(--on-tatami)}.seat .face .w{fill:none}'; document.head.append(css);
  const enc = (b, ms) => ms.map(m => m.p === PASS ? 'zz' : String.fromCharCode(97 + b.x(m.p), 97 + b.y(m.p))).join(''), dec = (b, s, c) => { const o = []; for (let i = 0; i < s.length; i += 2) { const k = s.slice(i, i + 2); o.push({ p: k === 'zz' ? PASS : b.p(k.charCodeAt(0) - 97, k.charCodeAt(1) - 97), c }); c = 3 - c; } return o; };
  const HC = { 7: [[2, 4], [4, 2], [4, 4], [2, 2]], 9: [[2, 6], [6, 2], [6, 6], [2, 2], [4, 4]], 13: [[3, 9], [9, 3], [9, 9], [3, 3], [6, 6], [3, 6], [9, 6], [6, 3], [6, 9]], 19: [[3, 15], [15, 3], [15, 15], [3, 3], [9, 9], [3, 9], [15, 9], [9, 3], [9, 15]] };

  const seg = (name, legend, opts, st, key, redraw) => el('fieldset', null, el('legend', null, legend), el('div.seg', null, opts.map(([v, t]) => el('label', null, el('input', { type: 'radio', name, id: name + v, checked: st[key] === v, onchange: () => { st[key] = v; redraw(); const f = document.getElementById(name + v); if (f) f.focus(); } }), el('span', null, t)))));
  /* how a game ended, in words. Kept as data so an old game reads well in either language. */
  const pts = x => T.n(x, '{0} point', '{0} points').replace(String(x), Lang.num(x)), ending = g => { const r = g.res || {}, who = g.bot ? foe(g.bot).name : g.vs || ''; return r.k === 'by' ? T(g.w ? 'Won by {0}' : 'Lost by {0}', Lang.num(r.x)) : r.k === 'draw' ? T('Draw') : r.k === 'quit' ? (g.w ? T('{0} resigned', who) : T('You resigned')) : r.k === 'took' ? (g.w ? T('You took {0} stones', r.x) : T('{0} took {1} stones', who, r.x)) : ''; };
  root.GoPlay = { enc, dec, HC, seg, pts, ending };

  App.views.play = (m, arg) => { const p = Store.my(); arg = arg || {}; if (arg.resume && p.cur) return table(m, load(p.cur)); if (arg.review) return look(m, arg.review); if (arg.item) { const it = GoPath.FLAT.find(i => i.id === arg.item); return table(m, make(it)); } return choose(m); };

  function make(o) { const n = o.n || 9, b = new Go.Board(n), hc = o.hc || 0, setup = hc > 1 ? HC[n].slice(0, hc).map(([x, y]) => ({ p: b.p(x, y), c: 1 })) : []; return { id: 'g' + Date.now().toString(36), n, hc, me: o.me || 1, bot: o.bot || 'teacher', mode: o.mode || 'game', target: 3, item: o.id || '', win: !!o.win, komi: o.mode === 'race' ? 0 : hc ? 0.5 : n === 19 ? 7.5 : 7, setup, moves: [], first: hc > 1 ? 2 : 1, coach: o.coach !== false }; }
  const pack = G => ({ id: G.id, n: G.n, hc: G.hc, me: G.me, bot: G.bot, mode: G.mode, item: G.item, win: G.win, coach: G.coach, first: G.first, moves: enc(new Go.Board(G.n), G.moves) });
  function load(c) { const G = make(Object.assign({}, c, { id: c.item })); G.id = c.id; G.item = c.item; G.first = c.first; G.moves = dec(new Go.Board(G.n), c.moves, c.first); return G; }
  const boardOf = (G, k) => { const b = new Go.Board(G.n); for (const s of G.setup) b.c[s.p] = s.c; for (const v of G.moves.slice(0, k)) b.play(v.p, v.c); return b; };
  const rec = G => ({ N: G.n, komi: G.komi, setup: G.setup, moves: G.moves, toMove: G.first });

  /* ---- choosing ---- */
  function choose(m) {
    const p = Store.my(), st = { bot: 'teacher', n: 9, me: 1, hc: 3, coach: true }; const nx = GoPath.next(p); if (nx && nx.kind === 'game') { st.bot = nx.bot; st.n = nx.n === 7 ? 9 : nx.n; st.hc = nx.hc || 0; }
    const open = v => { off(); m.textContent = ''; App.swap(v()); scrollTo(0, 0); };
    const cards = el('div.foes'), form = el('div.paper.form'); const draw = () => { cards.textContent = ''; for (const f of FOES) { const r = p.bots[f.id]; cards.append(el('button.foe', { type: 'button', 'aria-pressed': String(st.bot === f.id), onclick: () => { st.bot = f.id; draw(); if (innerWidth < 941) form.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }, face(f.id), el('span', null, el('b', null, f.name), el('small', null, f.level ? T('Level {0}.', f.level) + ' ' + f.line : f.line), r && r.w + r.l ? el('small.rec', null, T('Won {0}, lost {1}', r.w, r.l)) : null))); }
      form.textContent = ''; if (st.hc > HC[st.n].length) st.hc = HC[st.n].length; form.append(...[el('h2', { style: 'margin-bottom:16px' }, T('Against {0}', foe(st.bot).name)), seg('size', 'Board', [[9, '9 × 9'], [13, '13 × 13'], [19, '19 × 19']], st, 'n', draw), seg('head', 'Stones you start with', [[0, 'None'], [2, '2'], [3, '3'], [4, '4'], [5, '5']].concat(st.n > 9 ? [[9, '9']] : []), st, 'hc', draw), st.hc ? null : seg('col', 'You play', [[1, 'Black, first'], [2, 'White']], st, 'me', draw), seg('coach', 'Coach', [[true, 'Explains every move'], [false, 'Quiet']], st, 'coach', draw), el('button.btn.red', { type: 'button', style: 'width:100%', onclick: () => open(() => table(m, make(st))) }, 'Play')].filter(Boolean)); }; draw();
    const duo = el('div', null, GoDuo.rows()), sign = () => GoDuo.live().map(M => M.id + M.moves.length).join() + Store.shared + Store.list().length; let was = sign(); const off = Store.on(() => { const now = sign(); if (now !== was) { was = now; duo.textContent = ''; duo.append(GoDuo.rows()); } });
    const old = (p.games || []).slice(0, 8), wrap = el('div', null, el('h1', null, 'Play'), el('p', null, "They all have their own habits. While you play, you're told why they went where they went, and what was wrong with your own moves."), p.cur && p.cur.moves && p.cur.moves.length > 3 ? el('div.acts.first', { style: 'margin:0 0 22px' }, el('button.btn', { type: 'button', onclick: () => open(() => table(m, load(p.cur))) }, T('Back to your game against {0}', foe(p.cur.bot).name))) : null, cards), more = el('div', null, el('h2', null, 'Play each other'), duo);
    if (old.length) more.append(el('h2', null, 'Your last games'), el('div.paper.toc', { style: 'padding-bottom:8px' }, old.map(g => el('button.row', { type: 'button', onclick: () => open(() => look(m, g)) }, mark(g.w ? 'good' : 'mistake', 26), el('span.t', null, el('b', null, raw(`${g.vs || foe(g.bot).name}, ${g.n} × ${g.n}`)), el('small', null, raw(ending(g))))))));
    m.className = 'choose'; m.append(el('div.pick', null, wrap, form, more)); return { leave() { off(); } };
  }

  /* ---- the table ---- */
  function table(m, G) {
    const me = G.me, ai = opp(me), F = foe(G.bot), race = G.mode === 'race'; m.className = 'game vs'; let dead = false, busy = false, A0 = null, pic = null, turns = [], demo = null, owned = false, over = null, asked = null, held = null;
    const board = el('div.board'), talk = el('div.talk'), status = el('div.status'), tools = el('div.tools'), tray = el('div.tray'), note = el('div.paper.note', null, status, talk), desk = el('div.desk' + (G.coach ? '' : '.quiet'), null, Pocket.exit('play'), el('div.left', null, tray, el('div.slab', null, board), tools), el('div.right', null, note)); m.append(desk);
    const bv = new GoBoard.BoardView(board, { n: G.n, zoom: true, onPlay: p => mine(p) }), lens = Pocket.aim(bv, desk), flow = Pocket.flow(talk); let b = boardOf(G); bv.sync(b, { instant: true, last: G.moves.length ? G.moves[G.moves.length - 1].p : 0 }); const turnC = () => G.moves.length ? opp(G.moves[G.moves.length - 1].c) : G.first;
    const seen = () => { const s = new Set(); let x = new Go.Board(G.n); for (const q of G.setup) x.c[q.p] = q.c; s.add(x.key()); for (const v of G.moves) { x = x.after(v.p, v.c); s.add(x.key()); } return s; };
    const point = n => { const p = bv.b.parse(n); if (bv.b.c[p] === undefined || bv.b.c[p] === 3) return; const k = new Map(bv.marks); k.set(p, { t: 'ring' }); bv.set({ marks: k }); clearTimeout(point.t); point.t = setTimeout(() => showMarks(), 1300); };
    const save = () => { const q = Store.my(); if (!q || over) return; q.cur = pack(G); q.curAt = Date.now(); Store.save(); };
    let shown = []; const showMarks = l => { if (l) shown = l; bv.set({ marks: new Map(shown.map(x => [x.p, { t: x.t, c: x.c || me }])) }); };

    function seats() {
      tray.textContent = ''; const cap = c => bv.b.caps ? b.caps[c] : 0, you = Store.my().name; add(tray, el('div.seat', null, face(F.id), el('span', null, raw(F.name), el('small', null, ai === 1 ? 'black' : 'white'))), lid(cap(ai), me), el('span.gap'), lid(cap(me), ai), el('div.seat.you', null, el('span', null, raw(you), el('small', null, me === 1 ? 'black' : 'white')), stone(me, UI.initial(you), 38)));
    }
    function bar() {
      status.textContent = ''; if (race) { add(status, el('div.top', null, el('span', null, T('First to take {0}', G.target)), el('b', null, T('You {0}, {1} {2}', b.caps[me], F.name, b.caps[ai]))), el('b.short.slim', null, `${b.caps[me]} : ${b.caps[ai]}`)); return; }
      if (!Brain.ready) { add(status, el('p.wait', null, Brain.failed ? T("The engine couldn't start. Reload the page to try again.") + ' ' + Brain.failed : T('{0} is sitting down.', F.name)), Brain.failed ? null : el('div.load', null, el('i', { style: `width:${Math.round(Brain.progress * 100)}%` }))); return; }
      if (!pic || !Store.prefs.bar) { add(status, el('div.balrow', null, el('span', null, G.hc > 1 ? T('You started with {0} stones', G.hc) : T('White gets {0} points for going second', Lang.num(G.komi))), el('button.link', { type: 'button', style: 'padding:0;min-height:0', onclick: () => { Store.pref('bar', true); bar(); } }, pic ? 'Show the score' : ''))); return; }
      const N = G.n * G.n, L = pic.lead * (me === 1 ? 1 : -1), W = x => x / N * 100 + '%', txt = Math.abs(L) < 1.5 ? T('Too close to call') : L > 0 ? T("You're ahead by about {0}", Math.round(L)) : T("You're behind by about {0}", Math.round(-L)); add(status, el('div.balrow', null, el('b', { style: 'color:var(--ink)' }, txt), el('button.link', { type: 'button', style: 'padding:0;min-height:0', onclick: () => { Store.pref('bar', false); bar(); } }, 'Hide')), el('b.short' + (Math.abs(L) >= 99.5 ? '.slim' : ''), { 'aria-label': txt }, Math.abs(L) < 1.5 ? '=' : (L > 0 ? '+' : '−') + Math.round(Math.abs(L))), el('div.bal', { role: 'img', 'aria-label': T('Black holds {0}, White holds {1}, {2} open', pic.black, pic.white, pic.open) }, el('i.b', { style: `width:${W(pic.black)}` }), el('i.w', { style: `width:${W(pic.white)}` })), el('div.balrow', null, el('span', null, T('Black {0}', pic.black)), el('span', null, T('{0} still open', pic.open)), el('span', null, T('White {0}', pic.white))));
    }
    const tool = (ic, t, on, o) => el('button.tool', Object.assign({ type: 'button', onclick: on }, o), icon(ic), UI.short[t] ? UI.label(t) : el('span', null, t));
    function buttons() {
      tools.textContent = ''; desk.classList.toggle('held', !!held && !demo); desk.classList.toggle('demo', !!demo); if (demo) { add(tools, el('span.telling', { role: 'status' }, demo.text), tool('undo', over ? 'Back to the result' : 'Back to the game', () => { stopDemo(); if (over) over.back(); })); return; } if (over) return;
      const my = turnC() === me && !busy; add(tools, race ? null : tool('pass', 'Pass', () => mine(PASS), { disabled: !my }), tool('undo', 'Take back', takeBack, { disabled: busy || !G.moves.some(v => v.c === me) }), race ? null : tool('bulb', 'Hint', hint, { disabled: !my || !A0 }), race ? null : tool('eye', 'Territory', () => { owned = !owned; paintOwn(); buttons(); }, { 'aria-pressed': String(owned), disabled: !A0 }), tool('flag', race ? 'Stop' : 'Resign', resign, { disabled: busy && !held }));
    }
    const paintOwn = () => bv.set({ own: owned && A0 ? A0.own : null });
    const dots = () => el('p.think', { 'aria-label': 'Thinking' }, el('i'), el('i'), el('i'));
    function ready() { b = boardOf(G); bv.setTurn(me, turnC() === me && !busy && !over && !demo && !held); tray.classList.toggle('busy', busy && !held && !over); seats(); bar(); buttons(); }

    /* ---- what the coach says. A card knows how to write itself again, for when the language changes. ---- */
    const refill = t => { t.textContent = ''; add(t, t.build()); };
    const reading = () => Pocket.on && flow.roll([...talk.querySelectorAll('.turn:not(.old)')].reduce((n, t) => n + t.textContent.split(' ').length * 290 + 500, 0));
    const card = (build, half) => {
      [...talk.children].forEach((c, i) => { if (!(half && i === 0)) c.classList.add('old'); }); while (talk.children.length > 9) talk.lastChild.remove(); const t = el('section.turn', { onclick: e => { if (t.classList.contains('old') && !e.target.closest('button')) t.classList.remove('old'); } }); t.build = build; refill(t);
      if (half && Pocket.on && talk.firstChild && !talk.firstChild.classList.contains('old')) { talk.firstChild.after(t); if (talk.firstChild.dataset.bad) flow.show(t); } else { talk.prepend(t); flow.first(); } if (!t.querySelector('.think')) reading(); return t;
    };
    const P = t => el('p', null, say(t, point)), box = l => el('div.words', null, l), btn = (t, on, cls) => el('button.btn' + (cls || '.plain') + '.small', { type: 'button', onclick: on }, UI.label(t)), acts = (...k) => { k = k.flat().filter(Boolean); return k.length ? el('div.acts', null, k) : null; };
    function userCard(J, ply) {
      if (!G.coach) return; const big = J.grade === 'mistake' || J.grade === 'blunder', at = held => held && G.moves.length === ply + 1;
      const c = card(() => { const x = Math.round(J.loss), d = J.loss >= 0.8 && !race ? (J.loss >= 25 ? T('costs the game') : T.n(x, 'about 1 point', 'about {0} points')) : '';
        return [el('h3', null, mark(J.grade, 28), J.p === PASS ? T('You passed') : say(J.name, point), el('small', null, T(J.label) + (d ? ', ' + d : ''))), box(J.lines.map(P)), acts(J.why && J.why.length ? btn('Show me why', () => play(J.why, ply + 1, 'What could happen')) : null, J.better && J.better.length && (big || J.grade === 'slow') ? btn('Show the better move', () => play(J.better, ply, 'The better way')) : null),
          at(held) ? el('div.acts.hold', null, btn('Take it back', () => held('back'), '.red'), el('button.link', { type: 'button', onclick: () => held('keep') }, UI.label('Leave it and play on'))) : null]; });
      if (big) c.dataset.bad = 1; if (Store.prefs.voice && big) Voice.say(words(J.lines[0]));
    }
    function aiCard(X, ply) {
      if (!G.coach) return; const th = X.threat;
      card(() => [el('h3', null, stone(ai, '', 28), X.p === PASS ? raw(T('{0} passes', F.name)) : say(X.name, point), X.p === PASS ? null : el('small', null, raw(F.name))), box([X.lines.map(P), th ? P(th.text) : null, X.plan ? el('p.plan', null, el('b', null, T('Plan.')), ' ', say(X.plan, point)) : null, X.slip && X.slipText ? P(X.slipText) : null]), acts(th && th.seq && th.seq.length ? btn('Show me', () => play([{ p: PASS, c: me }].concat(th.seq), ply + 1, 'If you play elsewhere')) : null)], true);
      if (Store.prefs.voice) Voice.say(X.lines.map(l => words(l)).join(' ') + (th ? ' ' + words(th.text) : ''));
    }

    /* ---- moves ---- */
    async function mine(p) {
      if (busy || over || demo || held || turnC() !== me) return; const why = b.illegal(p, me); if (p !== PASS) { if (why) { const t = { ko: "That's the ko. Play somewhere else first, and then you can take it back.", suicide: "That stone wouldn't have any liberties, so the rules don't allow it." }[why]; if (t) toast(t); return; } if (seen().has(b.after(p, me).key())) { toast('That would bring back an earlier position. Play somewhere else first.'); return; } }
      if (!race && !Brain.ready) { toast(T("{0} isn't ready yet. A few more seconds.", F.name)); return; }
      const before = Object.assign(rec(G), { moves: G.moves.slice() }), ply = G.moves.length; G.moves.push({ p, c: me }); b = boardOf(G); shown = []; bv.set({ own: null, marks: new Map() }); if (p === PASS) { toast('You pass'); bv.set({ last: 0 }); } else bv.sync(b, { last: p }); busy = true; ready(); save(); const my = G.moves.length; const wait3 = G.coach ? card(() => [dots()]) : null;
      try {
        const J = (await Brain.call(race ? 'raceJudge' : 'judge', { game: before, p, A0 })).J; if (dead || G.moves.length !== my) return; if (wait3) wait3.remove(); turns.push({ ply, J, A0 }); const bad = J.grade === 'mistake' || J.grade === 'blunder'; userCard(J, ply); if (bad && G.coach) showMarks(J.marks);
        if (race && b.caps[me] >= G.target) return raceOver(true);
        const grave = J.grade === 'blunder' || J.loss > 6.5 || race || ['selfatari', 'leftatari', 'caught', 'weak', 'escaped', 'eye'].includes(J.reason); if (bad && grave && G.coach && Store.prefs.stop) {
          const mineCard = talk.firstChild, go = await new Promise(r => { held = r; refill(mineCard); busy = false; ready(); const f = mineCard.querySelector('.hold .btn'); if (f) f.focus({ preventScroll: true }); }); held = null; if (dead || go === 'gone') return; refill(mineCard);
          if (go === 'back') { G.moves.length = ply; turns.pop(); b = boardOf(G); bv.sync(b, { last: ply ? G.moves[ply - 1].p : 0 }); showMarks([]); busy = false; ready(); save(); return; } busy = true; }
        await reply();
      } catch (e) { oops(e); }
    }
    async function reply() {
      showMarks([]); if (p2()) return finish(); busy = true; ready(); const w = G.coach && !Pocket.on ? card(() => [dots()], true) : null, k = G.moves.length, t0 = performance.now(), w2 = (Store.my().bots.teacher || {}).w || 0; const r = await Brain.call(race ? 'raceReply' : 'reply', { game: rec(G), bot: G.bot, care: 0.5, ctx: { target: Math.min(6, w2 * 1.5) - 3 } }); if (dead || G.moves.length !== k) return; const left = 480 - (performance.now() - t0); if (left > 0) await wait(left); if (dead || G.moves.length !== k) return; if (w) w.remove();
      const ply = G.moves.length; G.moves.push({ p: r.p, c: ai }); b = boardOf(G); if (r.p === PASS) { toast(T('{0} passes', F.name)); bv.set({ last: 0 }); } else { bv.sync(b, { last: r.p }); bv.say(T('{0} plays {1}', F.name, b.name(r.p))); } if (r.A) { A0 = r.A; pic = r.picture; } if (r.X) aiCard(r.X, ply); busy = false; if (owned) paintOwn(); save();
      if (race && b.caps[ai] >= G.target) return raceOver(false); if (p2()) return finish(); ready(); if (!race && pic && !offered && G.moves.length > G.n * 2.4 && pic.lead * (me === 1 ? 1 : -1) > ({ 9: 38, 13: 60 }[G.n] || 95)) giveUp();
    }
    /* far behind, the opponent offers to stop, but you may want to see it through to the counting */
    let offered = false; function giveUp() { offered = true; const c = card(() => [el('h3', null, stone(ai, '', 28), raw(F.name)), box([P("I'm too far behind to catch up, so I'd resign here. You can take the win, or play it out if you'd like to practise finishing a game.")]), acts(btn('Take the win', () => done(true, { k: 'quit' }), '.red'), el('button.link', { type: 'button', onclick: () => c.remove() }, 'Play it out'))], true); if (Pocket.on) flow.show(c); }
    const p2 = () => { const n = G.moves.length; return n > 1 && G.moves[n - 1].p === PASS && G.moves[n - 2].p === PASS; };
    function takeBack() { if (held) { held('back'); return; } if (busy || over) return; let k = G.moves.length; while (k > 0 && G.moves[k - 1].c !== me) k--; if (!k) return; k--; G.moves.length = k; const t = turns.filter(x => x.ply >= k)[0]; turns = turns.filter(x => x.ply < k); b = boardOf(G); bv.sync(b, { last: k ? G.moves[k - 1].p : 0 }); showMarks([]); A0 = t && t.A0 || null; [...talk.children].slice(0, 2).forEach(c => c.remove()); if (talk.firstChild) talk.firstChild.classList.remove('old'); save(); ready(); if (!race && !A0) prepare(); }
    async function prepare() { if (race) return ready(); busy = true; ready(); try { const r = await Brain.call('analyze', { game: rec(G) }); if (dead) return; A0 = r.A; pic = r.picture; } catch (e) { oops(e); return; } busy = false; ready(); }
    const oops = e => { if (dead || /dropped/.test(e.message)) return; busy = false; held = null; console.error(e); toast('The engine tripped over that one. Take the move back and try again.'); ready(); };

    /* ---- hints ---- */
    async function hint() {
      if (busy || !A0) return; const k = G.moves.length; const H = (await Brain.call('hint', { game: rec(G), A0 })).H; if (dead || G.moves.length !== k) return; let i = 0;
      const c = card(() => [el('h3', null, Pocket.on ? icon('bulb') : null, 'Hint'), box(H.steps.slice(0, i + 1).map(P)), acts(i < H.steps.length - 1 ? btn('Tell me more', next) : null)]);
      function next() { i++; refill(c); flow.show(c.querySelector('.words').lastChild); if (i === 1 && H.mark) showMarks(H.mark.map(p => ({ p, t: 'note' }))); if (i === 2 && H.p) showMarks([{ p: H.p, t: 'better' }]); }
    }

    /* ---- showing a line on the board ---- */
    async function play(seq, ply, label) {
      stopDemo(true); const id = demo = { text: T(label) }; bv.setTurn(me, false); let x = boardOf(G, ply); bv.set({ marks: new Map(), nums: new Map(), own: null }); bv.sync(x, { last: 0, sound: false }); buttons(); await wait(450); const nums = new Map(); let k = 0;
      for (const s of seq) { if (demo !== id || dead) return; const mine = s.c === me; if (s.p !== PASS) { x = x.after(s.p, s.c); k++; nums.set(s.p, k); for (const p of [...nums.keys()]) if (x.c[p] === 0) nums.delete(p); bv.set({ nums: new Map(nums) }); bv.sync(x, { last: 0 }); id.text = T(mine ? '{0}: you at {1}' : '{0}: {2} at {1}', T(label), x.name(s.p), F.name) + (s.cap ? ', ' + T.n(s.cap, '1 off', '{0} off') : ''); } else id.text = T(mine ? '{0}: you play elsewhere' : '{0}: {2} plays elsewhere', T(label), '', F.name); buttons(); await wait(980); }
      await wait(2600); if (demo === id) stopDemo();
    }
    function stopDemo(quiet) { if (!demo) return; demo = null; if (quiet) return; bv.set({ nums: null }); if (over) { over.again(); return; } b = boardOf(G); bv.sync(b, { last: G.moves.length ? G.moves[G.moves.length - 1].p : 0, sound: false }); showMarks(); if (owned) paintOwn(); ready(); }

    /* ---- the end ---- */
    async function finish() {
      busy = true; ready(); const w = card(() => [dots()]); let r; try { r = await Brain.call('final', { game: rec(G) }); } catch (e) { return oops(e); } if (dead) return; w.remove(); const gone = new Set(r.dead); talk.textContent = ''; let d = 0, S = null;
      const count = () => { S = Go.score(b, gone, 0); const own = new Float32Array(b.c.length); for (const p of b.points()) own[p] = S.owner[p] === 1 ? 1 : S.owner[p] === 2 ? -1 : 0; bv.set({ own }); d = (S.black - S.white - G.komi) * (me === 1 ? 1 : -1); if (c) refill(c); }; let c = null; count();
      bv.o.onTap = p => { if (!b.c[p]) return true; const g = b.chain(p).stones, on = gone.has(p); g.forEach(q => on ? gone.delete(q) : gone.add(q)); count(); return true; }; bv.enabled = true;
      c = card(() => [el('h3', null, 'Counting'), box([el('p', null, T('Black has {0}. White has {1}, plus {2} for going second: {3}.', S.black, S.white, Lang.num(G.komi), Lang.num(S.white + G.komi))), el('p', null, el('b', null, d > 0 ? T('You win by {0}.', Lang.num(d)) : d < 0 ? T('{0} wins by {1}.', F.name, Lang.num(-d)) : T('A draw.'))), gone.size ? el('p.soft', null, 'Faded stones are dead and come off. If one is marked wrong, tap it.') : null]),
        acts(btn("That's right", () => { bv.o.onTap = null; done(d > 0, d ? { k: 'by', x: Math.abs(d) } : { k: 'draw' }); }, '.red'), el('button.link', { type: 'button', onclick: () => { bv.o.onTap = null; bv.set({ own: null }); G.moves.length -= 2; b = boardOf(G); talk.textContent = ''; busy = false; if (turnC() === me) prepare(); else reply().catch(oops); } }, UI.label("We're not done yet")))]); tools.textContent = '';
    }
    async function raceOver(won) { await wait(Pocket.on ? 1600 : 700); if (!dead) done(won, { k: 'took', x: won ? b.caps[me] : b.caps[ai] }); }
    function resign() { const c = sheet(race ? 'Stop this game?' : 'Resign this game?', el('div', null, el('p', null, race ? 'You can start another one straight away.' : "If you can't see a way back, resigning is perfectly normal."), el('div.acts', null, el('button.btn', { type: 'button', onclick: () => { c(); if (held) held('gone'); done(false, { k: 'quit' }); } }, race ? 'Stop' : 'Resign'), el('button.link', { type: 'button', onclick: () => c() }, 'Keep playing')))); }

    function done(won, res) {
      busy = false; demo = null; held = null; const q = Store.my(), k = G.bot, r = q.bots[k] || { w: 0, l: 0 }; if (won) r.w++; else r.l++; q.bots[k] = r; const fits = !G.win || won; if (G.item && fits) App.finish(G.item, 0);
      const errs = turns.filter(t => t.J.best && t.J.best !== PASS && t.J.loss >= 3.5 && !race).sort((x, y) => y.J.loss - x.J.loss).slice(0, 3); for (const t of errs) { const x = boardOf(G, t.ply), rows = []; for (let y = 0; y < G.n; y++) { let s = ''; for (let i = 0; i < G.n; i++) { const v = x.c[x.p(i, y)]; s += v ? (v === me ? 'X' : 'O') : '.'; } rows.push(s); } q.mine.unshift({ id: G.id + '-' + t.ply, t: Date.now(), n: G.n, rows, komi: me === 1 ? G.komi : -G.komi, ko: x.ko > 0 ? x.name(x.ko) : '', ok: [x.name(t.J.best)], k: t.J.bestKind || '', bot: G.bot }); } q.mine = q.mine.slice(0, 30);
      const g = { id: G.id, t: Date.now(), n: G.n, hc: G.hc, me, bot: G.bot, w: won ? 1 : 0, res, first: G.first, mode: G.mode, moves: enc(b, G.moves), notes: turns.filter(t => t.J.loss >= 3.4).sort((x, y) => y.J.loss - x.J.loss).slice(0, 12).sort((x, y) => x.ply - y.ply).map(t => [t.ply, t.J.grade, Math.round(t.J.loss * 10) / 10, t.J.lines.slice(0, 3), t.J.best || 0]), lead: turns.map(t => [t.ply, Math.round((t.J.lead || 0) * (me === 1 ? 1 : -1))]) }; if (G.moves.length > 5) q.games = [g].concat(q.games || []).slice(0, 16); q.cur = null; q.curAt = Date.now();
      const it = G.item && GoPath.FLAT.find(i => i.id === G.item), nx = GoPath.next(q), swap = v => { leave(); m.textContent = ''; App.swap(v()); scrollTo(0, 0); }; let at = null;
      bv.whole(); over = { again() { if (at) goto(at.ply, at.J); else over.back(); }, back() { at = null; draw(); bv.set({ own: null, nums: null, marks: new Map() }); bv.sync(boardOf(G), { last: 0, sound: false }); }, draw }; Store.save(); bv.setTurn(me, false); tray.classList.remove('busy'); desk.classList.remove('held', 'demo'); tools.textContent = ''; draw();
      function draw() {
        m.classList.toggle('done', !at); talk.textContent = ''; status.textContent = ''; tools.textContent = ''; desk.classList.remove('demo');
        if (at) { const { J, ply } = at; talk.append(el('section.turn.cur', null, el('h3', null, mark(J.grade, 28), J.name), box(J.lines.map(P)), acts(J.why ? btn('Show me why', () => play(J.why, ply + 1, 'What happened next')) : null, btn('Back to the result', () => over.back())))); return; }
        const how = res.k === 'quit' && !won ? (errs.length ? T('Have a look at where it turned.') : '') : res.k === 'by' ? T('By {0}.', pts(res.x)) : GoPlay.ending(g) + '.';
        add(talk, el('section', null, el('h1', null, res.k === 'quit' && !won ? T('You resigned') : won ? T('You won') : res.k === 'draw' ? T('A draw') : T('{0} won', F.name)), how ? el('p', null, how) : null, race || g.lead.length < 4 ? null : graph(g, ply => goto(ply)), errs.length ? el('div', null, el('p', { style: 'margin-top:14px' }, el('b', null, errs.length === 1 ? 'The move that cost you most:' : 'The moves that cost you most:')), errs.map(t => el('button.row', { type: 'button', onclick: () => goto(t.ply, t.J) }, mark(t.J.grade, 26), el('span.t', null, el('b', null, T.n(Math.round(t.J.loss), '{1}, about 1 point', '{1}, about {0} points', t.J.name)), el('small', null, say(t.J.lines[0])))))) : race ? null : el('p', { style: 'margin-top:12px' }, 'No big mistakes that game.'),
          el('div.acts', null, it && fits && nx ? el('button.btn.red', { type: 'button', onclick: () => App.go('path') }, 'Back to the path') : null, el('button.btn' + (it && fits ? '.plain' : ''), { type: 'button', onclick: () => swap(() => table(m, make(Object.assign({}, G, { id: G.item })))) }, 'Play again'), errs.length ? el('button.link', { type: 'button', onclick: () => App.go('practice', { set: 'mine' }) }, 'Practise these') : null, el('button.link', { type: 'button', onclick: () => swap(() => look(m, g)) }, 'Step through it'))));
      }
      function goto(ply, J) { stopDemo(true); demo = null; const x = boardOf(G, ply); bv.set({ own: null, nums: null, marks: new Map(J ? [[J.p, { t: 'x' }], [J.best, { t: 'better', c: me }]] : []) }); bv.sync(x, { last: ply ? G.moves[ply - 1].p : 0, sound: false }); if (J) { at = { J, ply }; draw(); scrollTo(0, 0); } }
    }

    /* ---- asking in your own words, where Claude is around to answer ---- */
    async function askBox() {
      if (race || !G.coach) return; let sample = null; try { sample = root.claude && root.claude.use ? await root.claude.use('sample') : null; } catch (e) { sample = null; } if (!sample || dead) return; const en = l => { const was = Lang.cur; Lang.cur = 'en'; try { return words(l); } finally { Lang.cur = was; } };
      const inp = el('input', { id: 'ask-coach', placeholder: 'Ask about this position', 'aria-label': 'Ask about this position', autocomplete: 'off', maxLength: 300 }); note.append(el('form.askbox', { onsubmit: async e => {
        e.preventDefault(); const q = inp.value.trim(); if (!q || !Brain.ready || asked) return; inp.value = ''; const ctl = asked = new AbortController(), out = el('p', { 'aria-live': 'polite' }, dots()); card(() => [el('h3', null, 'You asked'), el('p', null, raw(q)), out]); try {
          const f = (await Brain.call('brief', { game: rec(G) })).text; let extra = ''; const mm = /\b([A-HJ-T](?:1[0-9]|[1-9]))\b/i.exec(q); if (mm && turnC() === me) { const p = b.parse(mm[1].toUpperCase()); if (b.c[p] === 0) { const w = await Brain.call('whatif', { game: rec(G), p, A0 }); if (w.J) extra = `\nIf the learner plays ${w.J.name}: ${w.J.label}, costs ${w.J.loss.toFixed(1)} points. ${w.J.lines.map(en).join(' ')}`; } }
          const last = turns.length ? turns[turns.length - 1].J : null, r = await sample([{ role: 'user', content: `You are the coach in an app that teaches Go to adult beginners. Answer the learner's question about the position below in at most 80 words of plain, everyday ${Lang.cur === 'fr' ? 'French, using "tu" and the words French players use (liberté, atari, œil, chaîne, frontière)' : 'English, with contractions'}, the way a friend who plays Go would across the board. Use whole sentences, name board points, and explain any Go term you use in a few words. No praise, no filler, no lists, no headings, no dashes. Use only the facts given here; the engine's numbers are right, so never contradict them, and say so plainly if they don't answer the question.\n\nThe learner plays ${me === 1 ? 'Black (X)' : 'White (O)'}. Rows run from ${G.n} at the top to 1, columns from A (no I).\n${f}${extra}${last ? `\nLast move by the learner: ${last.name}, judged "${last.label}". ${last.lines.map(en).join(' ')}` : ''}\n\nQuestion: ${q}` }], { signal: ctl.signal, cache: false, onText: ({ text }) => { if (!/^Thinking/.test(text)) { out.textContent = ''; out.append(say(text, point)); } } }); out.textContent = ''; out.append(say(r.text, point));
        } catch (err) { out.textContent = T(err && err.code === 'rate_limited' ? 'That was a lot of questions. Give it a minute.' : err && err.code === 'not_granted' ? 'Questions are switched off for this page.' : "That didn't go through. Try again."); } asked = null; } }, inp, el('button.btn.small', { type: 'submit' }, 'Ask')));
    }

    const offB = Brain.on(() => { if (!pic && !over) bar(); }); seats(); bar(); buttons(); if (!race) askBox();
    if (G.coach && !G.moves.length) card(() => [el('h3', null, stone(ai, '', 28), raw(F.name)), box([P(race ? "Whoever takes three stones first wins. You're black, so you start. Keep an eye on the liberties, yours and mine." : G.hc > 1 ? T('You have {0} stones on the board already, so I go first.', G.hc) : me === 1 ? "You're black, so you go first." : T("You're white, so I start. You get {0} points for that.", Lang.num(G.komi))), race || F.id !== 'teacher' ? null : G.hc > 1 ? P("I'll tell you why I play what I play, and I'll stop you when you're about to lose something.") : me === 1 ? P('Somewhere near the middle is a good place to start.') : null])]);
    (async () => { try { if (!race) await Brain.boot(); if (dead) return; if (p2()) return finish(); if (turnC() === me) { if (race) { busy = false; ready(); } else await prepare(); } else { busy = true; await reply(); } } catch (e) { bar(); oops(e); } })(); busy = !race; ready();
    function leave() { if (dead) return; dead = true; Voice.stop(); offB(); flow.stop(); lens.close(); if (held) held('gone'); if (asked) asked.abort(); bv.destroy(); if (!over) save(); }
    return { busy: () => !over, leave, relang() { if (over) return over.draw(); for (const t of talk.children) if (t.build) refill(t); seats(); bar(); buttons(); const a = desk.querySelector('.exit'); if (a) a.setAttribute('aria-label', T('Leave')); const inp = document.getElementById('ask-coach'); if (inp) { inp.placeholder = T('Ask about this position'); inp.nextSibling.textContent = T('Ask'); } } };
  }

  /* ---- how the game went, as a line ---- */
  function graph(g, on) {
    const W = 380, H = 140, L = g.lead, mx = Math.max(12, ...L.map(x => Math.abs(x[1]))) * 1.1, n = Math.max(...L.map(x => x[0]), 1), X = i => 8 + i / n * (W - 16), Y = v => H / 2 - Math.max(-mx, Math.min(mx, v)) / mx * (H / 2 - 10), ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('class', 'graph'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', T('Who was ahead during the game'));
    const add = (t, a, tx) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); if (tx) e.textContent = tx; s.append(e); return e; }; add('line', { x1: 0, x2: W, y1: H / 2, y2: H / 2, stroke: 'var(--ink-2)', 'stroke-width': 1, 'stroke-dasharray': '2 5' }); const lab = { x: 4, 'font-size': 12.5, fill: 'var(--ink-2)', stroke: 'var(--paper)', 'stroke-width': 4, 'paint-order': 'stroke' };
    add('path', { d: L.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(''), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }); add('text', Object.assign({ y: 12 }, lab), T('you ahead')); add('text', Object.assign({ y: H - 4 }, lab), T('you behind'));
    for (const [ply, gr] of g.notes) if (gr === 'mistake' || gr === 'blunder') { const p = L.find(x => x[0] === ply); if (!p) continue; const e = add('g', { style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': T('Mistake at move {0}', ply + 1) }), u = X(p[0]), v = Y(p[1]); for (const d of [`M${u - 5} ${v - 5}L${u + 5} ${v + 5}`, `M${u + 5} ${v - 5}L${u - 5} ${v + 5}`]) { const q = document.createElementNS(ns, 'path'); q.setAttribute('d', d); q.setAttribute('stroke', 'var(--red-ink)'); q.setAttribute('stroke-width', 3); q.setAttribute('stroke-linecap', 'round'); e.append(q); } const h = document.createElementNS(ns, 'circle'); h.setAttribute('cx', u); h.setAttribute('cy', v); h.setAttribute('r', 13); h.setAttribute('fill', 'transparent'); e.append(h); e.onclick = () => on(ply); e.onkeydown = k => { if (k.key === 'Enter') on(ply); }; } return s;
  }

  /* ---- stepping through a finished game ---- */
  function look(m, g) {
    const G = load(Object.assign({ item: '' }, g)), who = () => g.vs || foe(g.bot).name, race = g.mode === 'race', said = new Map(); if (g.komi !== undefined) G.komi = g.komi; G.moves = dec(new Go.Board(g.n), g.moves, g.first); m.className = 'game look'; let k = 0, dead = false, wait4 = 0; const board = el('div.board'), note = el('div.paper.note'), txt = el('div.words'), side = el('div.acts'), desk = el('div.desk', null, Pocket.exit('play'), el('div.left', null, el('div.slab', null, board)), el('div.right', null, note)); m.append(desk); const bv = new GoBoard.BoardView(board, { n: g.n, zoom: true }), loupe = Pocket.loupe(bv, desk), flow = Pocket.flow(txt, { end: () => to(k + 1) }), point = n => { const p = bv.b.parse(n); if (bv.b.c[p] === undefined || bv.b.c[p] === 3) return; bv.set({ marks: new Map([[p, { t: 'ring' }]]) }); };
    const errs = g.notes.filter(x => x[1] === 'mistake' || x[1] === 'blunder').map(x => x[0] + 1);
    const headline = v => { const c = v.c, you = !g.vs && c === g.me, n = bv.b.name(v.p); if (v.p === PASS) return you ? T('Move {0}. You passed.', k) : T('Move {0}. {1} passed.', k, g.vs ? T(c === 1 ? 'Black' : 'White') : who()); return you ? T('Move {0}. You played {1}.', k, n) : T('Move {0}. {2} played {1}.', k, n, g.vs ? T(c === 1 ? 'Black' : 'White') : who()); };
    const to = i => {
      k = Math.max(0, Math.min(G.moves.length, i)); const v = G.moves[k - 1], q = k, N = said.get(k) || g.notes.find(x => x[0] === k - 1), better = N && N[4] ? new Map([[N[4], { t: 'better', c: v.c }]]) : new Map(); bv.set({ marks: better }); bv.sync(boardOf(G, k), { last: v ? v.p : 0, sound: false }); txt.textContent = ''; side.textContent = '';
      txt.append(el('p', null, el('b', null, k ? headline(v) : T(race ? 'The start. Step through with the arrows.' : 'The start. Step through with the arrows, and ask the coach wherever you like.'))));
      if (N) txt.append(el('div.said', null, mark(N[1]), el('div', null, [].concat(N[3]).map(t => el('p', null, say(t, point, g.vs ? { c: v.c } : undefined)))))); else if (k && !race && (g.vs || v.c === g.me)) side.append(wait4 === q ? el('p.think', null, el('i'), el('i'), el('i')) : el('button.btn.plain.small', { type: 'button', onclick: async () => {
        wait4 = q; to(q); try { const J = (await Brain.call('judge', { game: Object.assign(rec(G), { moves: G.moves.slice(0, q - 1) }), p: v.p, memo: {} })).J; said.set(q, [q - 1, J.grade, J.loss, J.lines, J.grade === 'best' || J.grade === 'good' ? 0 : J.best || 0]); wait4 = 0; if (!dead && k === q) to(q); } catch (err) { wait4 = 0; if (!dead) { to(q); toast("The coach isn't available just now."); } }
      } }, UI.label('What does the coach think?'))); flow.first(); if (N) flow.roll(txt.textContent.split(' ').length * 290 + 900);
    };
    const btn = (ic, l, f) => el('button.icon', { type: 'button', 'aria-label': l, onclick: f }, icon(ic)), nextBad = () => { const t = errs.find(x => x > k) || errs[0]; to(t); };
    const draw = () => { note.textContent = ''; add(note, el('div.top', null, el('span', null, raw(T('Against {0}', who()) + (g.res ? '. ' + ending(g) + '.' : '')))), g.lead.length > 3 && !race ? graph(g, p => to(p + 1)) : '', txt, side, el('div.ctl', null, btn('back', 'One move back', () => to(k - 1)), btn('next', 'One move on', () => to(k + 1)), el('span.gap'), errs.length ? el('button.btn.plain.small', { type: 'button', onclick: nextBad }, 'Next mistake') : null), el('div.acts.away', null, el('button.link', { type: 'button', onclick: () => { App.go('play'); App.refresh(); } }, 'Back to the list'))); to(k); }; draw();
    const key = e => { if (e.key === 'ArrowLeft') to(k - 1); else if (e.key === 'ArrowRight') to(k + 1); else return; e.preventDefault(); }; addEventListener('keydown', key); return { relang: draw, leave() { dead = true; flow.stop(); removeEventListener('keydown', key); bv.destroy(); } };
  }
  root.GoFoes = { foe, face, boardOf };
})(self);
