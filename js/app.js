/* app.js: the frame around every screen: top bar, language, who is playing, the shared table, the learning path. */
(function (root) {
  'use strict';
  const { el, raw, icon, stone, initial, canvas, mark, textures, toast, bowl, sheet } = UI, { PATH, FLAT, GAME, next, count } = GoPath, $ = id => document.getElementById(id);
  const main = $('app'), views = {}; let cur = null, fresh = null, view = 'path', stale = false, joining = false, install = null;
  const App = root.App = { views, main };

  /* screens are named in the address so they can be linked: #path, #lesson-eyes, #play, #practice, #people. #puzzle-z1daef4de5 is practice with that one first: the widget's arrows open it */
  App.go = (hash, arg) => { App.arg = arg; if (location.hash.slice(1) === hash) show(); else location.hash = hash; };
  function show() {
    const h = location.hash.slice(1) || 'path'; if (stale && !App.arg && /^(path|play|practice)$/.test(h)) { stale = false; location.reload(); return; }   // a newer version is waiting, and nothing is going on
    if (cur && cur.leave) cur.leave(); cur = null; Voice.stop(); main.className = ''; main.textContent = '';
    if ((!Store.my() && h !== 'widget') || joining) { nav(); document.documentElement.dataset.view = 'gate'; return gate(); }
    const z = /^puzzle-(\w+)$/.exec(h); if (z) { history.replaceState(null, '', location.pathname + location.search + '#practice'); App.arg = { set: 'mixed', first: z[1] }; }
    const m = /^lesson-(\w+)$/.exec(h); let v = m ? 'lesson' : z ? 'practice' : h; if (!views[v]) v = 'path'; view = v; document.documentElement.dataset.view = v; nav(v); cur = views[v](main, m ? m[1] : App.arg, App.arg) || null; App.arg = undefined; scrollTo(0, 0);
  }
  App.swap = v => { cur = v; }; App.refresh = show; App.finish = (id, misses) => { const p = Store.my(); if (!p) return; const was = p.done[id]; if (!was) fresh = id; p.done[id] = { t: was ? was.t : Date.now(), m: was ? Math.min(was.m, misses || 0) : misses || 0 }; Store.save(); };

  /* ---- top bar ---- */
  const head = $('nav'), who = $('who'), tongue = $('lang'), snd = $('sound');
  function nav(v) {
    head.textContent = ''; head.setAttribute('aria-label', T('Main')); if (Store.my() && !joining) for (const [k, t] of [['path', 'Path'], ['play', 'Play'], ['practice', 'Practice']]) head.append(el('button', { type: 'button', 'aria-current': v === k || (k === 'path' && (v === 'lesson' || v === 'people')) || (k === 'play' && v === 'duo') ? 'page' : null, onclick: () => App.go(k) }, t, k === 'play' && GoDuo.yours().length ? el('i.dot', { title: 'Your move' }) : null)); face(); drawFill(); head.dataset.dot = GoDuo.yours().length ? 1 : '';
  }
  function face() { const p = Store.my(); who.textContent = ''; who.hidden = !p || joining; who.setAttribute('aria-label', T('Players and settings')); if (p) who.append(stone(1, initial(p.name), 34), el('span', null, raw(p.name))); }
  const switcher = () => Lang.codes.map(c => el('button', { type: 'button', lang: c, 'aria-pressed': String(Lang.cur === c), title: Lang.packs[c].name, onclick: () => Store.lang(c) }, raw(c.toUpperCase())));
  function frame() { tongue.textContent = ''; tongue.setAttribute('aria-label', T('Language')); tongue.append(...switcher()); $('foot').textContent = Lang.curly(T('The opponent and the coach run on KataGo, an open-source Go engine, inside this page.')); drawSound(); }
  /* the arrows in the top bar of a tiny screen. The size changes a moment after they are pressed, so they are drawn again whenever it does */
  const arrows = $('fill'); function drawFill() { arrows.hidden = !Pocket.canFill() || !Store.my(); if (!arrows.hidden) Pocket.arrows(arrows); }
  arrows.onclick = () => { Pocket.fill(); setTimeout(drawFill, 600); }; addEventListener('resize', () => setTimeout(drawFill, 60)); document.addEventListener('fullscreenchange', drawFill); Pocket.watch(drawFill);
  function drawSound() { snd.textContent = ''; snd.append(icon(Store.prefs.sound ? 'voice' : 'mute')); snd.setAttribute('aria-pressed', Store.prefs.sound); snd.setAttribute('aria-label', T(Store.prefs.sound ? 'Sound is on' : 'Sound is off')); GoSound.on = Store.prefs.sound; }
  const flipSound = () => { Store.pref('sound', !Store.prefs.sound); drawSound(); GoSound.stone(); };
  snd.onclick = flipSound; who.onclick = () => accounts(); $('brand').onclick = () => App.go('path'); addEventListener('pointerdown', () => GoSound.wake(), { once: true });

  /* ---- choosing or adding a player ---- */
  const VISIT = "You're here as a visitor, so whatever you do stays in this browser. To save it to your account, ask whoever sent you the link to invite you by email as an editor.";
  const busy = () => el('p.think', { 'aria-label': 'Loading' }, el('i'), el('i'), el('i'));
  function gate() {
    const wait = joining || !Store.ready, list = Store.list();
    main.append(el('div.gate', null, el('h1', null, joining ? 'Sitting down at the table' : "Who's playing?"), joining ? null : el('p', null, list.length ? "Pick your bowl. Everyone's lessons, games and puzzles are kept apart." : "Pick a bowl and add your name. That's all it takes."), wait ? busy() : bowls(id => { Store.pick(id); App.go('path'); }), Store.readOnly ? el('p.under', null, VISIT) : wait ? null : elsewhere()));
  }
  /* for whoever wonders where everything went: this device doesn't know their table yet */
  const elsewhere = () => !Store.canShare || Store.shared ? null : GoTable.offer
    ? el('div.paper.slip', null, el('p', null, "Your table isn't here yet, because there's no connection. It opens by itself as soon as there is one."), el('div.acts', null, el('button.btn.plain', { type: 'button', onclick: () => offered() }, 'Try again')))
    : el('div.paper.slip', null, el('button.row', { type: 'button', onclick: pasteLink }, icon('link'), el('span.t', null, el('b', null, 'I already play on another device'), el('small', null, "Your table's link brings everything over."))));
  /* the copy inside Claude can't reach the shared table. A plain link can, and it takes the player along */
  const SITE = 'https://invinciricker.github.io/go-from-zero/';
  function handover() {
    const a = el('a.btn.plain', { href: SITE, target: '_blank', rel: 'noopener' }, 'Carry on in the web version'), small = el('small', null, "Everything you've done here comes along.");
    const n = el('div.paper.slip', null, el('b', null, 'Playing on your phone too?'), el('p', null, "This page lives inside Claude and can't reach your phone. The web version, the app and the widget all share one table."), el('div.acts', null, a, small));
    n.fill = async () => { const p = Store.my(); if (!p) return; const at = Store.home ? '#table-' + Store.home : ''; try { const k = await Store.pack(p, Store.home, 1900); a.href = SITE + '#take-' + k.s; small.textContent = Lang.curly(T(k.all ? "Everything you've done here comes along." : 'Your lessons and puzzles come along, older games stay here.')); } catch (e) { a.href = SITE + at; small.textContent = ''; } };
    n.fill(); return n;
  }
  function bowls(onPick) {
    const box = el('div.bowls'); for (const p of Store.list()) box.append(el('button.bowl', { type: 'button', onclick: () => onPick(p.id) }, bowl(168, 1, true), raw(p.name), el('small', null, count(p) ? T('{0} of {1} done', count(p), FLAT.length) : 'not started')));
    box.append(el('button.bowl', { type: 'button', onclick: () => ask('Add a player', '', n => { const id = Store.add(n); Store.my() || Store.sit(id); if (!Store.people[id].lang) Store.people[id].lang = Lang.cur; onPick(id); }, 'Add') }, bowl(168, 1, false), T('Someone new'), el('small', null, 'add a player'))); return box;
  }
  function ask(title, value, done, label, field) {
    const i = el('input.field', Object.assign({ id: 'person-name', maxLength: 24, value, autocomplete: 'off' }, field && field.input)), f = el('form', { onsubmit: e => { e.preventDefault(); if (i.value.trim()) { close(); done(i.value); } } }, field && field.help ? el('p', null, field.help) : null, el('label', { htmlFor: 'person-name' }, field ? field.label : 'Name'), i, el('div.acts', null, el('button.btn', { type: 'submit' }, label), el('button.link', { type: 'button', onclick: () => close() }, 'Cancel'))), close = sheet(title, f); i.focus();
  }
  function accounts() {
    const list = el('div'), open = f => () => { close(); f(); }, web = Store.canShare, close = sheet('Players', el('div', null, list, el('div.acts', null, el('button.btn', { type: 'button', onclick: open(() => ask('Add a player', '', n => { Store.pick(Store.add(n)); App.go('path'); }, 'Add')) }, 'Add a player'), el('button.link', { type: 'button', onclick: () => close() }, 'Close')),
      el('div.settings', null, el('div.lang', { role: 'group', 'aria-label': 'Language' }, switcher()), el('button.icon', { type: 'button', 'aria-label': Store.prefs.sound ? 'Sound is on' : 'Sound is off', onclick: open(flipSound) }, icon(Store.prefs.sound ? 'voice' : 'mute')), Pocket.settings()), Pocket.on ? el('p.soft.pinch', null, 'You can also pinch with two fingers: the text to resize everything, the board to get closer.') : null,
      web ? el('div.extra', null, el('button.row', { type: 'button', onclick: open(() => App.table()) }, icon('link'), el('span.t', null, el('b', null, Store.shared ? 'The link to this table' : 'Play from several phones'), el('small', null, Store.shared ? (GoTable.waiting ? 'No connection right now. Everything is kept here and handed in later.' : 'For everyone who plays here, on whatever phone they like.') : 'Right now everything stays on this device.'))), canInstall() ? el('button.row', { type: 'button', onclick: open(putOnPhone) }, icon('phone'), el('span.t', null, el('b', null, 'Put it on your home screen'), el('small', null, 'It then opens like any other app, even without a connection.'))) : null,
        /Android/.test(navigator.userAgent) && !root.Phone ? el('button.row', { type: 'button', onclick: open(() => App.go('widget')) }, icon('phone'), el('span.t', null, el('b', null, 'On the outside screen of a Galaxy Flip'), el('small', null, 'A widget with your next lesson, puzzles and your games.'))) : null)
        : Store.readOnly ? el('p.soft', { style: 'margin-top:14px;font-size:15px' }, VISIT) : root.claude && Store.my() ? handover() : el('p.soft', { style: 'margin-top:14px;font-size:15px' }, Store.shared ? "Saved online, so it's the same account on whatever device you open this page." : 'Saved in this browser only.')));
    for (const p of Store.list()) list.append(el('div.row', null, stone(1, initial(p.name)), el('span.t', null, el('b', null, raw(p.name)), el('small', null, T('{0} of {1} done', count(p), FLAT.length))), p.id === Store.me ? el('small', null, 'playing now') : el('button.btn.plain.small', { type: 'button', onclick: open(() => { Store.pick(p.id); App.go('path'); }) }, 'Switch'),
      el('button.icon', { type: 'button', 'aria-label': T('Rename or remove {0}', p.name), onclick: open(() => edit(p)) }, icon('more'))));
  }
  function edit(p) {
    const i = el('input.field', { id: 'person-name', maxLength: 24, value: p.name, autocomplete: 'off' }); let sure = false;
    const close = sheet('Player', el('form', { onsubmit: e => { e.preventDefault(); Store.rename(p.id, i.value); close(); face(); } }, el('label', { htmlFor: 'person-name' }, 'Name'), i, el('div.acts', null, el('button.btn', { type: 'submit' }, 'Save'), el('button.link.red', { type: 'button', onclick: e => { if (!sure) { sure = true; e.target.textContent = T('Really remove, with all progress?'); return; } Store.remove(p.id); close(); show(); } }, 'Remove this player'))));
  }

  /* ---- a table shared by link ---- */
  async function send() {
    const url = GoTable.link(); if (navigator.share) { try { await navigator.share({ title: 'Go from zero', text: Lang.curly(T('Learn Go with me. This link takes you to our table:')), url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); toast('The link is copied. Paste it into a message.'); } catch (e) { sheet('The link to this table', el('div', null, el('p', null, 'Copy it and send it to the others:'), el('p.linkbox', null, raw(url)))); }
  }
  App.table = () => {
    if (Store.shared) { const close = sheet('The link to this table', el('div', null, el('p', null, 'Whoever opens it finds the same players here, picks their own bowl and carries on from any phone or computer. You can also play each other that way.'), el('p.soft', { style: 'margin-top:10px' }, 'The link is the only key there is, so only send it to people you want at the table.'), el('div.acts', null, el('button.btn.red', { type: 'button', onclick: () => { close(); send(); } }, 'Send the link'), el('button.link', { type: 'button', onclick: () => { close(); leaveTable(); } }, 'Leave this table')))); return; }
    const go = el('button.btn.red', { type: 'button', onclick: async () => { go.disabled = true; const ok = await GoTable.open(); close(); if (!ok) { toast("That didn't work. Check the connection and try again."); return; } nav(view); App.table(); } }, 'Open a shared table'), close = sheet('Play from several phones', el('div', null, el('p', null, 'Open a shared table and you get a link. Everybody who opens it can play from their own phone or computer, and you can play each other. No sign-up, no password.'), el('div.acts', null, go, el('button.link', { type: 'button', onclick: () => { close(); pasteLink(); } }, 'Somebody sent me a link'))));
  };
  function leaveTable() { const close = sheet('Leave this table?', el('div', null, el('p', null, 'You stay on this device with your own progress. The table goes on without it, and its link brings you back.'), el('div.acts', null, el('button.btn', { type: 'button', onclick: async () => { close(); await GoTable.leave(); App.go('path'); } }, 'Leave'), el('button.link', { type: 'button', onclick: () => close() }, 'Stay')))); }
  function pasteLink() { ask('Bring your table here', '', v => { const c = GoTable.read(v), t = /#take-[A-Za-z0-9_-]+/.exec(v); if (!c && !t) { toast("That doesn't look like a link to a table."); return; } GoTable.take(t ? t[0] : '#table-' + c); offered(); }, 'Sit down', { label: 'The link', help: 'On the other device, tap your initial at the top right, then "The link to this table". Send it to yourself and open it here, or paste it below.', input: { id: 'person-name', maxLength: 2000, inputMode: 'url' } }); }
  /* What a link asked for: a table, or a player on the way from the copy inside Claude. It stays noted down in table.js until it's done,
     so if the connection is gone it's tried again, but only while nothing is going on that this would disturb. */
  let trying = 0, asking = false; const free = () => !document.hidden && !document.querySelector('.sheet') && (!Store.my() || /^(path|people|widget)$/.test(view));
  const later = () => { clearTimeout(trying); trying = setTimeout(() => offered(true), 15000); };
  async function offered(quiet) {
    clearTimeout(trying); if (asking || !root.GoTable || !GoTable.offer) return; if (quiet && !free()) { later(); return; } asking = true; const sits = GoTable.on; let r = 'cut', o = null;
    try {
      if (!quiet && !sits) { joining = true; show(); } o = await GoTable.wanted();
      if (o && o.code && sits && !GoTable.at(o.code)) { if (quiet) return; if (!(await change())) { GoTable.settled(o); return; } joining = true; show(); }
      if (o) r = o.code ? await GoTable.join(o.code, o.person, quiet ? free : null) : GoTable.bring(o.person);
    } catch (e) { console.error(e); r = 'offline'; } finally { asking = joining = false; }
    const done = r !== 'offline' && r !== 'later'; if (done && o) GoTable.settled(o); if (GoTable.offer) later(); if (!quiet) history.replaceState(null, '', location.pathname + '#path'); else if (!done) return;
    const missed = { cut: 'That link came through incomplete. Open it or copy it once more.', none: "There's no table behind that link any more." }[r];   // when there's no connection the slip on the page says so (elsewhere)
    toast(missed || (r === 'ok' ? o.person ? 'Everything you did in Claude is here now.' : quiet ? 'Your table is here.' : '' : Store.shared ? 'No connection right now. Your table opens by itself as soon as there is one.' : '')); show(); if (r === 'ok') known();
  }
  const change = () => new Promise(ok => { let v = false; const close = sheet('Change tables?', el('div', null, el('p', null, "This device already sits at another table. If you change, you'll need that table's link to go back."), el('div.acts', null, el('button.btn', { type: 'button', onclick: () => { v = true; close(); } }, 'Change'), el('button.link', { type: 'button', onclick: () => close() }, 'Stay here'))), () => ok(v)); });
  /* somebody comes along whom nobody knows at this table; perhaps it's one of them under another name */
  function known() {
    const id = root.GoTable && !asking && GoTable.stranger; if (!id || document.querySelector('.sheet')) return; const close = sheet(T('{0} is new at this table', Store.people[id].name), el('div', null, el('p', null, 'Are you one of these? Then what you did here is added to what you already have.'), el('div.who-else', null, Store.list().filter(q => q.id !== id).map(q => el('button.row', { type: 'button', onclick: () => { close(); GoTable.same(id, q.id); App.go('path'); } }, stone(1, initial(q.name)), el('span.t', null, el('b', null, raw(q.name)), el('small', null, count(q) ? T('{0} of {1} done', count(q), FLAT.length) : 'not started'))))), el('div.acts', null, el('button.btn.plain', { type: 'button', onclick: () => close() }, "No, I'm somebody else"))), GoTable.told);
  }
  if (root.GoTable) { addEventListener('online', () => offered(true)); document.addEventListener('visibilitychange', () => { if (!document.hidden) offered(true); }); }

  /* ---- on the home screen of a phone ---- */
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, apple = /iPhone|iPad|iPod/.test(navigator.userAgent), canInstall = () => !standalone() && !!(install || apple);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; });
  async function putOnPhone() { if (install) { const p = install; install = null; p.prompt(); return; } sheet('Put it on your home screen', el('p', null, 'In Safari, tap the share button at the bottom, then "Add to Home Screen".')); }
  function worker() {
    if (root.claude || !('serviceWorker' in navigator) || !(location.protocol === 'https:' || location.hostname === 'localhost')) return; const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(r => { document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => { }); }); }, () => { /* private windows don't allow it; the app works without */ });
    let touched = false; addEventListener('pointerdown', () => { touched = true; }, { once: true, capture: true });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) return; stale = true; if (!touched && !asking && !/^(lesson|duo)$/.test(view)) location.reload(); });   // just opened and nothing going on: show the new version at once
  }

  /* inside an older version of the Android app */
  function newer() {
    if (!root.Phone || !Phone.old || Store.prefs.app === Phone.NEW) return null;
    const n = el('div.paper.slip', null, el('b', null, "There's a newer app"), el('p', null, 'It takes the whole outside screen, and its widget has a bigger board. It installs over this one and keeps everything.'), el('div.acts', null, el('a.btn', { href: 'https://github.com/invinciricker/go-from-zero/raw/main/go-from-zero.apk' }, 'Get it'), el('button.link', { type: 'button', onclick: () => { Store.pref('app', Phone.NEW); n.remove(); } }, 'Not now')));
    return n;
  }

  /* ---- the path ---- */
  views.path = m => {
    const p = Store.my(), n = count(p), nx = next(p), board = el('div.board'), others = Store.list().filter(q => q.id !== p.id);
    const cap = el('p'), start = i => i.kind === 'lesson' ? App.go('lesson-' + i.id) : i.kind === 'page' ? App.go(i.id) : App.go('play', { item: i.id });
    const started = p.cur && p.cur.moves && p.cur.moves.length > 3, slip = root.claude ? Store.readOnly ? null : handover() : n && newer() || (n > 3 && !(root.GoTable && GoTable.offer) ? null : elsewhere()), off = slip && slip.fill ? Store.on(slip.fill) : null;
    const list = el('div.paper.toc'); for (const s of PATH) {
      const st = GoLessons.stage(s.stage), ol = el('ol'); list.append(el('h2', null, st.name), el('p', null, st.line), ol);
      for (const i of s.items) { const d = p.done[i.id], here = others.filter(q => { const k = next(q); return count(q) && k && k.id === i.id; }), c = i.kind === 'game' ? 2 : 1;
        ol.append(el('li', null, el('button.row' + (nx && i.id === nx.id ? '.now' : ''), { type: 'button', onclick: () => start(i) }, d ? stone(c, i.no) : el('span.stone.todo' + (c === 2 ? '.w' : ''), { 'aria-hidden': 'true' }, i.no), el('span.t', null, el('b', null, i.title), el('small', null, i.line)),
          here.length ? el('span.friends', { title: T('{0} is here', here.map(q => q.name).join(', ')) }, here.map(q => stone(1, initial(q.name)))) : null, d ? (i.kind === 'lesson' ? mark(d.m === 0 ? 'best' : d.m < 3 ? 'good' : 'slow', 26) : mark('good', 26)) : null))); }
    }
    m.append(el('div.home', null,
      el('div.home-board', null, el('figure', null, el('div.slab', null, board), el('figcaption', null, cap))),
      el('div.home-main', null, el('div.next', null, el('div', null, el('p.soft', null, raw(n ? T('{0} of {1} done, {2}. Next up:', n, FLAT.length, p.name) : T('Start here, {0}:', p.name))), el('h1', null, nx ? nx.title : 'You finished the path'), el('p', null, nx ? nx.line : "You've done everything here. Go and find some real opponents.")), nx ? el('button.btn.red', { type: 'button', onclick: () => start(nx) }, nx.kind === 'lesson' ? 'Start the lesson' : nx.kind === 'page' ? 'Read it' : 'Play') : null, started ? el('button.btn.plain', { type: 'button', onclick: () => App.go('play', { resume: true }) }, 'Back to your game') : null, GoDuo.yours().slice(0, 2).map(M => el('button.btn.plain', { type: 'button', onclick: () => App.go('duo', { id: M.id }) }, raw(T('Your move against {0}', (Store.people[M.b === Store.me ? M.w : M.b] || {}).name || T('someone')))))), slip, list)));
    const bv = new GoBoard.BoardView(board, { n: 19, coords: false }), at = k => { const b = new Go.Board(19); let last = 0; for (let i = 0; i < k; i++) { last = b.p(GAME[i].charCodeAt(0) - 97, GAME[i].charCodeAt(1) - 97); b.play(last, 1 + i % 2); } return [b, last]; };
    const upto = Math.min(n, GAME.length), newOne = fresh && p.done[fresh]; fresh = null; const [b, last] = at(newOne ? upto - 1 : upto); bv.sync(b, { instant: true, last }); bv.cv.setAttribute('aria-label', T('A board from 1842')); bv.cv.tabIndex = -1;
    if (newOne) setTimeout(() => { const [b2, l2] = at(upto); bv.sync(b2, { last: l2 }); }, 650);
    cap.textContent = Lang.curly(n === 0 ? T('In May 1842 two masters, Shuwa and Gennan Inseki, sat down for a game that took three days. Finish a lesson and their first move goes on the board.') : n === 1 ? T('That is the first move of a game from May 1842. Shuwa had black, Gennan Inseki white. Each thing you finish plays the next one.') : T('{0} moves into the 1842 game between Shuwa (black) and Gennan Inseki (white). Each thing you finish plays the next one.', n));
    if (!Brain.ready && !Brain.failed) setTimeout(() => { if (cur && cur.home) Brain.boot().catch(() => { }); }, 1800);
    return { home: true, leave() { bv.destroy(); if (off) off(); } };
  };

  views.people = m => {
    const block = (t, ...k) => el('section.paper', null, el('h2', null, t), ...k), P = t => el('p', null, t), A = (h, t) => el('a', { href: h, target: '_blank', rel: 'noopener' }, t);
    m.append(el('div.page', null, el('h1', null, 'Playing real people'), el('p', null, "You can beat a few of the opponents here by now, so it's time to go and lose to humans for a while. Everybody who's any good at this has done that."),
      block('Where to play', el('p', null, 'The closest thing Go has to chess.com is ', A('https://online-go.com', 'OGS, at online-go.com'), ". It's free, it runs in the browser, and you can pick any board size. If nobody's around there are bots."), P("Start with 9 by 9. A game takes about ten minutes, so you get to see it through from the first stone to the counting.")),
      block('What the ranks mean', P('Beginners start somewhere around 30 kyu and count down, so 10 kyu is better than 20 kyu. After 1 kyu come the dan ranks, and those count up. On OGS everyone below 25 kyu is simply shown as 25k.'), P("A new account usually starts with a rank that's too high, so don't be surprised if you get crushed in your first few games there. It settles down after that.")),
      block('Extra stones', P("The weaker player takes black and puts a few stones on the board before the game starts, about one for every rank of difference on the big board. That way two friends who improve at different speeds can still have a close game. You can do that here too, when you play each other.")),
      block('Manners', el('ul', null, ['Say hi at the start and thanks at the end.', "When you can't see a way back, resign. Nobody minds, and it saves you both twenty minutes.", "When you both think it's over, pass, and check the dead stones together before you accept the score.", 'Ask stronger players if they would look over your game with you. Most of them enjoy it.'].map(t => el('li', null, t)))),
      block('Lose your first fifty games quickly', P("That's an old saying among Go players. Don't agonise over every move. Play a lot, and after each game find one mistake you'd like to stop making.")),
      block('Over a real board', el('p', null, 'The French federation keeps ', A('https://ffg.jeudego.org/php/listeClubs.php', 'a list of clubs'), ". They're used to beginners walking in, and playing across a real board is a different thing altogether.")),
      el('div.acts', null, el('button.btn.red', { type: 'button', onclick: () => { App.finish('people', 0); App.go('path'); } }, 'Done, back to the path'))));
  };

  /* the widget for the outside screen of a Galaxy Flip, and how it gets there */
  if (root.GoTable) views.widget = m => {
    const P = t => el('p', null, t), step = (n, t, ...k) => el('section.paper', null, el('h2.step', null, stone(1, n, 34), el('span', null, t)), ...k), code = GoTable.read(GoTable.link()), home = location.origin + location.pathname;
    const there = `intent://${code ? 'table/' + code : 'go/path'}#Intent;scheme=gofromzero;package=io.github.invinciricker.gofromzero;S.browser_fallback_url=${encodeURIComponent(home + '#widget')};end`;   // opens the app if it is installed, and stays here if it isn't
    m.append(el('div.page', null, el('h1', null, 'Go on the outside screen'), P('A widget for the Galaxy Z Flip 5 and 6. It shows your next lesson, or a puzzle you can solve right there. When somebody has moved in one of your games, the board comes up and you can answer.'),
      code ? el('section.paper', null, el('h2', null, 'Already have the app?'), P('This button takes your table along, so the same players and games are there. If it asks who is playing, tap your name.'), el('div.acts', null, el('a.btn.red', { href: there }, 'Open my table in the app'))) : null,
      el('img.shot', { src: `icons/widget-${Lang.cur}.jpg`, width: 748, height: 720, alt: T('The widget: a board with a puzzle, buttons beside it and the words underneath') }),
      step('1', 'Get the app', P("The widget comes with a small Android app: this same Go from zero in a window of its own, which opens on the outside screen too."), el('div.acts', null, el('a.btn.red', { href: home + 'go-from-zero.apk', download: 'go-from-zero.apk' }, 'Download the app')), P("It isn't in the Play Store, so the phone asks whether your browser may install apps. Allow it for this once. If it offers to scan the app first, let it."), P("If the phone says the app is blocked, that's Samsung's Auto Blocker. You find it in Settings under Security and privacy. Switch it off, install the app, and switch it back on."), P('The app can use the internet and make the phone vibrate, and nothing else.'), P("If you already have it, download it again to get the latest version. It installs over the old one and keeps everything.")),
      step('2', 'Open it once', P(code ? 'This button takes your table along, so the same players and games are there. Then pick your bowl.' : 'Then pick your bowl, or paste the link to your table.'), el('div.acts', null, el('a.btn', { href: there }, code ? 'Open my table in the app' : 'Open the app'))),
      step('3', 'Put the widget there', P('Open Settings, then Cover screen, then Widgets, and add Go from zero.'), P('It also works on the outside screen itself: swipe left to your widgets, hold one down, swipe left until you see a plus, and tap it.')),
      step('4', 'Play', P("The arrows at the top open the same thing on the whole screen, without a frame and without the phone's own buttons. The arrows in the app bring the buttons back."), P('Tap a point and you see your stone there, half transparent. Tap it again, or tap "Play here", and it stays.'), P('Small boards are played on the widget itself, bigger ones open in the app. Without a connection everything waits on the phone and is handed in later.')),
      el('div.acts', null, el('button.btn.plain', { type: 'button', onclick: () => App.go('path') }, 'Back to the path'))));
  };

  App.start = () => {
    Lang.set(Store.prefs.lang || (Store.my() || {}).lang || Lang.guess()); textures(); new MutationObserver(textures).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', textures);
    const bc = $('brand-stones'); if (bc) bc.replaceWith(canvas(38, 26, x => { for (const [c, u] of [[2, 25], [1, 13]]) { const s = GoBoard.shade(11.4 * UI.dpr, false), q = GoBoard.stone(c, 11.4 * UI.dpr, 3, false); x.globalAlpha = .7; x.drawImage(s.cv, u - s.R / UI.dpr + 1, 13 - s.R / UI.dpr + 1.4, s.R * 2 / UI.dpr, s.R * 2 / UI.dpr); x.globalAlpha = 1; x.drawImage(q.cv, u - q.R / UI.dpr, 13 - q.R / UI.dpr, q.R * 2 / UI.dpr, q.R * 2 / UI.dpr); } }));
    frame(); Lang.on(() => { const open = document.querySelector('.sheet'); if (open) open.close(); frame(); if (cur && cur.relang) { nav(view); cur.relang(); } else show(); });
    addEventListener('hashchange', () => { if (root.GoTable && GoTable.take(location.hash)) { history.replaceState(null, '', location.pathname + '#path'); offered(); return; } show(); });
    let had = !!Store.my(), rdy = Store.ready, len = Store.list().length, ro = Store.readOnly, sh = Store.shared; Store.on(() => { const h = !!Store.my(), l = Store.list().length, changed = rdy !== Store.ready || l !== len || ro !== Store.readOnly || sh !== Store.shared; if (h !== had || (!h && changed)) { had = h; rdy = Store.ready; len = l; ro = Store.readOnly; sh = Store.shared; if (!joining) show(); } else if (!!head.dataset.dot !== !!GoDuo.yours().length) view === 'path' && cur && cur.home ? show() : nav(view); face(); });
    Store.connect(); worker(); if (root.Phone) Phone.start(); offered(); if (!joining) show(); known();
  };
})(self);
