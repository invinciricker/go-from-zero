/* lesson.js: plays a lesson. Animated clips with captions, then things to do on the board. */
(function (root) {
  'use strict';
  const { el, icon, mark, say, words, toast } = UI, { Scene } = GoScene, Tac = GoTactics; const wait = ms => new Promise(r => setTimeout(r, ms));
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, count = t => t.split(' ').length;

  App.views.lesson = (m, id, arg) => {
    let L = GoLessons.get(id); if (!L) { App.go('path'); return null; }
    const item = GoPath.FLAT.find(i => i.id === id); let i = arg && arg.step || 0, misses = 0, run = 0, dead = false, kill = null, flow = null, over = false, at = 0;
    const board = el('div.board'), panel = el('div.paper.note'), desk = el('div.desk', null, Pocket.exit('path'), el('div.left', null, el('div.slab', null, board)), el('div.right', null, panel)); m.className = 'lesson'; m.append(desk);
    const bv = new GoBoard.BoardView(board, { n: L.steps[0].n || 9, coords: true, zoom: true }); Pocket.aim(bv, desk);
    const point = n => { const p = bv.b.parse(n); if (bv.b.c[p] === undefined || bv.b.c[p] === 3) return; const k = new Map(bv.marks); k.set(p, { t: 'ring' }); bv.set({ marks: k }); clearTimeout(point.t); const was = run; point.t = setTimeout(() => { if (was === run) { const q = new Map(bv.marks); if (keep.has(p)) q.set(p, keep.get(p)); else q.delete(p); bv.set({ marks: q }); } }, 1300); }; let keep = new Map();
    const put = (snap, o) => { keep = snap.marks; bv.set({ marks: new Map(snap.marks), zones: snap.zones.size ? snap.zones : null }); bv.sync(snap.b, Object.assign({ last: snap.last }, o)); };
    const top = () => el('div.top', null, el('span', null, L.title), el('span.steps', { role: 'img', 'aria-label': T('Part {0} of {1}', i + 1, L.steps.length) }, L.steps.map((_, k) => el('i' + (k < i ? '.done' : k === i ? '.on' : '')))));
    const head = () => { panel.textContent = ''; panel.append(top()); };
    let seen = null; const strip = (box, o) => { if (flow) flow.stop(); return flow = Pocket.flow(box, o); };
    const fresh = s => { run++; Voice.stop(); const sc = new Scene(s); if (bv.n !== sc.b.N || String(bv.crop) !== String(s.crop || [0, 0, sc.b.N - 1, sc.b.N - 1])) bv.resetN(sc.b.N, s.crop); if (seen !== s) bv.whole(0); seen = s; bv.o.onPlay = bv.o.onTap = null; bv.set({ labels: new Map(), nums: null, own: null }); return sc; };
    const onward = () => { if (i < L.steps.length - 1) { i++; step(); } else finish(); };

    function step(from) { if (kill) kill(); kill = null; over = false; m.classList.remove('done'); const s = L.steps[i]; desk.classList.toggle('wide', s.t === 'choice'); if (s.t === 'clip') clip(s, typeof from === 'number' ? from : 0); else task(s); if (innerWidth < 700) scrollTo({ top: 0, behavior: 'auto' }); }

    /* ---- clips ---- */
    function clip(s, from) {
      const sc = fresh(s), shots = []; for (const [cap, act] of s.frames) { sc.clear(); const before = { b: sc.b.clone(), marks: new Map(), zones: new Map(), last: sc.last }, ev = sc.run(act); shots.push({ cap, before, ev, end: { b: sc.b.clone(), marks: new Map(sc.marks), zones: new Map(sc.zones), last: sc.last }, info: sc.info }); }
      head(); let f = -1, playing = false; const text = el('p.say', { 'aria-live': 'polite' }), film = el('div.film'), segs = shots.map((_, k) => el('button', { type: 'button', 'aria-label': T('Go to {0} of {1}', k + 1, shots.length), onclick: () => jump(k) })), btn = el('button.icon.play', { type: 'button' }), nextB = el('button.btn', { type: 'button', onclick: onward }, i < L.steps.length - 1 ? (L.steps[i + 1].t === 'clip' ? 'Next' : 'Your turn') : 'Finish'), vb = el('button.icon', { type: 'button', 'aria-label': 'Read aloud', onclick: () => { Store.pref('voice', !Store.prefs.voice); vb.classList.toggle('lit', Store.prefs.voice); if (Store.prefs.voice) { Voice.prepare(); jump(Math.max(0, f)); } else Voice.stop(); } }, icon('voice')); vb.classList.toggle('lit', Store.prefs.voice);
      const forth = () => f < shots.length - 1 ? jump(f + 1) : onward();
      film.append(...segs); panel.append(text, film, el('div.ctl', null, el('button.icon', { type: 'button', 'aria-label': 'Back', onclick: () => f > 0 ? jump(f - 1) : i > 0 ? (i--, step()) : jump(0) }, icon('back')), btn, el('button.icon', { type: 'button', 'aria-label': 'Forward', onclick: forth }, icon('next')), vb, el('span.gap'), nextB)); const F = strip(text, { end: forth });
      const face = () => { btn.textContent = ''; btn.append(icon(playing ? 'pause' : f >= shots.length - 1 ? 'again' : 'play')); btn.setAttribute('aria-label', T(playing ? 'Pause' : 'Play the clip')); segs.forEach((x, k) => { x.className = k < f || (k === f && !playing) ? 'past' : k === f ? 'on' : ''; }); nextB.classList.toggle('plain', f < shots.length - 1); };
      btn.onclick = () => { if (playing) { playing = false; run++; Voice.stop(); F.to(F.page); face(); } else jump(f >= shots.length - 1 ? 0 : Math.max(0, f)); }; bv.o.onTap = () => btn.onclick();
      async function jump(k) {
        const my = ++run; Voice.stop(); playing = true;
        for (; k < shots.length; k++) {
          f = at = k; const S = shots[k], sg = segs[k], n = count(S.cap); face(); text.textContent = ''; text.append(say(S.cap, point)); const spoke = Store.prefs.voice ? Voice.say(S.cap) : null, t0 = performance.now(), read = calm() ? 1500 : Math.max(1700, 420 + n * 285); F.first(); F.roll(spoke ? n * 400 : read + 300);
          const tick = () => { if (my !== run || dead) return; const p = Math.min(1, (performance.now() - t0) / (read + S.ev.length * 200)); sg.style.setProperty('--p', p * 100 + '%'); if (p < 1) requestAnimationFrame(tick); }; tick();
          put(S.before, { instant: k > 0, stagger: 60, sound: false }); await wait(S.ev.length && k ? 260 : 120); if (my !== run || dead) return;
          for (const e of S.ev) { put(e.snap, e.e === 'load' ? { instant: true } : { stagger: e.e === 'place' ? 80 : 0 }); if (e.e === 'pass') toast(e.c === 1 ? 'Black passes' : 'White passes'); await wait(e.fast ? 230 : e.e === 'play' ? 620 : e.e === 'place' ? 280 + e.ps.length * 80 : e.e === 'load' ? 300 : 330); if (my !== run || dead) return; }
          put(S.end, { sound: false }); if (S.info) { bv.say(T('Black {0}, White {1}', S.info.black, S.info.white)); }
          if (spoke) await spoke; const left = read - (performance.now() - t0); if (left > 0 && !spoke) await wait(left); else await wait(380); if (my !== run || dead) return;
        }
        playing = false; face(); nextB.focus({ preventScroll: true });
      }
      bv.setTurn(1, false); jump(from || 0);
      kill = () => { playing = false; at = 0; };
    }

    /* ---- things to do ---- */
    function task(s) {
      const sc = fresh(s), b0 = sc.b; head(); const said = el('div.said', { 'aria-live': 'polite' }), acts = el('div.acts'), opts = el('div'), box = el('div.words', null, el('p.ask', null, say(s.ask, point)), said); panel.append(box, opts, acts); const F = strip(box); put({ b: b0, marks: new Map(), zones: new Map(), last: sc.last }, { instant: true });
      const speak = (kind, t) => { said.textContent = ''; if (kind) said.append(mark(kind)); said.append(el('p', null, say(t, point))); F.show(said); if (Store.prefs.voice) Voice.say(words(t)); };
      const nextB = () => { acts.textContent = ''; const b = el('button.btn', { type: 'button', onclick: onward }, i < L.steps.length - 1 ? 'Next' : 'Finish'); acts.append(b, el('button.link', { type: 'button', onclick: step }, 'Again')); b.focus({ preventScroll: true }); };
      const retry = () => { acts.textContent = ''; const b = el('button.btn', { type: 'button', onclick: step }, 'Try again'); acts.append(b); if (s.answerText || s.ok) acts.append(el('button.link', { type: 'button', onclick: show }, 'Show me')); b.focus({ preventScroll: true }); };
      const hints = () => { acts.textContent = ''; if (s.hint) acts.append(el('button.btn.plain.small', { type: 'button', onclick: e => { e.currentTarget.remove(); speak(null, s.hint); } }, icon('bulb'), 'Hint')); }; hints();
      if (Store.prefs.voice) Voice.say(s.ask);
      const right = async (t, more) => { bv.setTurn(1, false); speak('best', t); if (more) await more(); if (!dead) nextB(); };
      const wrong = () => { misses++; bv.setTurn(1, false); };
      const illegal = p => { const why = { occupied: '', ko: "That's the ko. You can't take it back right away.", suicide: "A stone there wouldn't have any liberties, so the rules don't allow it." }[bv.b.illegal(p, 1)]; if (why) speak(null, why); return true; };
      const playOut = async (scene, str, gap) => { const my = run; for (const e of scene.run(str)) { await wait(gap || 620); if (my !== run || dead) return false; put(e.snap); } return true; };
      function show() { step(); const k = s.t === 'seq' ? s.line[0] : s.ok ? Object.keys(s.ok)[0] : ''; setTimeout(() => { if (k && !dead) { const p = bv.b.parse(k); bv.set({ marks: new Map([[p, { t: 'better', c: 1 }]]) }); panel.querySelector('.said').append(el('p', null, say(T("It's {0}. Go ahead and play it.", k), point))); flow.show(panel.querySelector('.said')); } }, 60); }

      if (s.t === 'count' || s.t === 'choice') {
        const box = el('div.opts' + (s.t === 'count' ? '.nums' : '')); opts.append(box); if (s.ring) bv.set({ marks: new Map(s.ring.split(' ').map(k => [bv.b.parse(k), { t: 'ring' }])) });
        s.opts.forEach((o, k) => box.append(el('button.opt', { type: 'button', onclick: e => { const ok = s.t === 'count' ? o === s.answer : k === s.answer; e.currentTarget.classList.add(ok ? 'good' : 'bad'); if (ok) { [...box.children].forEach(x => { x.disabled = true; }); if (s.show) { sc.clear(); sc.run(s.show); put({ b: sc.b, marks: new Map([...bv.marks, ...sc.marks]), zones: sc.zones, last: sc.last }, { sound: false }); } right(s.why); } else { misses++; e.currentTarget.disabled = true; speak('mistake', s.t === 'count' ? (o > s.answer ? 'A few too many. Count again.' : 'You missed some. Count again.') : 'Not quite. Have another look at the board.'); } } }, String(o)))); bv.setTurn(1, false); return;
      }
      if (s.t === 'point') {
        const where = {}; if (s.labels) { bv.set({ labels: new Map(Object.entries(s.labels).map(([k, v]) => [b0.parse(v), k])) }); for (const [k, v] of Object.entries(s.labels)) where[k] = new Set([b0.parse(v)]); } else for (const [k, v] of Object.entries(s.groups)) { const g = GoCoach0.groupAt(b0, b0.parse(v)); where[k] = new Set(g); }
        /* small boards: a tap close to one of the choices counts as that one */
        const near = p => { const far = q => Math.hypot(b0.x(p) - b0.x(q), b0.y(p) - b0.y(q)); let best = null, d = bv.finger < 30 ? 1.6 : 0.1; for (const k of Object.keys(where)) for (const q of where[k]) if (far(q) <= d) { d = far(q); best = k; } return best; };
        bv.setTurn(1, true); bv.enabled = true; bv.o.onTap = p => { const k = near(p); if (!k) return true; if (k === s.answer) { if (s.after) { sc.run(s.after); put({ b: sc.b, marks: sc.marks, zones: sc.zones, last: 0 }); } if (s.labels) GoSound.stone(); right(s.why); } else { misses++; speak('mistake', s.labels ? T('Not {0}. Have another look.', k) : 'Not that one. Have another look.'); } return true; }; bv.cv.style.cursor = 'pointer'; return;
      }
      bv.setTurn(1, true);
      if (s.t === 'tap') bv.o.onPlay = async p => {
        const my = run, name = b0.name(p); if (bv.b.illegal(p, 1)) return illegal(p); const a = new Scene(s); a.run('b ' + name); const snap = { b: a.b.clone(), marks: new Map(), zones: new Map(), last: p }; const okText = s.ok && s.ok[name] || s.also && s.also.split(' ').includes(name) && s.alsoText || s.rule && RULES[s.rule](b0, p);
        if (okText) { put(snap); if (s.after) { await wait(420); if (my !== run) return; a.clear(); a.run(s.after); put({ b: a.b, marks: a.marks, zones: a.zones, last: p }); } return right(okText, s.then ? async () => { if (await playOut(a, s.then)) speak('best', s.thenText); } : null); }
        const bad = s.bad && (s.bad[name] || s.bad['*']), low = s.rule === 'open9' ? "That's very close to the edge, so there's hardly anything underneath it to surround. Try further in." : s.rule ? OPENMISS(b0, p) : s.low && b0.line(p) < 3 ? "That's too close to the edge. There's hardly anything underneath it to surround." : ''; wrong(); put(snap); speak('mistake', bad ? bad[1] : low || s.miss || 'Not there. Have another look.');
        if (bad && bad[0]) { const t = bad[0].split(';')[0].trim().split(' ')[1]; if (!s.bad[name] && a.b.illegal(a.b.parse(t), 2)) { await wait(700); } else await playOut(a, bad[0]); } if (my === run && !dead) retry();
      };
      if (s.t === 'seq') { let k = 0; const a = new Scene(s); bv.o.onPlay = async p => {
        const my = run, name = a.b.name(p); if (a.b.illegal(p, 1)) return illegal(p); if (name !== s.line[k] && !(s.same && s.same[k] && s.same[k].includes(name))) { const bad = k === 0 && s.bad && s.bad[name]; wrong(); a.run('b ' + name); put({ b: a.b, marks: new Map(), zones: new Map(), last: p }); speak('mistake', bad ? bad[1] : 'That lets White off the hook.'); if (bad) await playOut(a, bad[0]); if (my === run) retry(); return; }
        bv.setTurn(1, false); a.run('b ' + name); put({ b: a.b.clone(), marks: new Map(), zones: new Map(), last: p }); k++; if (k >= s.line.length) return right(s.done); await wait(700); if (my !== run || dead) return; a.run('w ' + s.line[k]); put({ b: a.b.clone(), marks: new Map(), zones: new Map(), last: a.last }); if (s.notes && s.notes[k]) speak(null, s.notes[k]); k++; if (k >= s.line.length) { await wait(500); if (my === run && !dead) right(s.done); return; } bv.setTurn(1, true); }; }
      if (s.t === 'catch') { const t = b0.parse(s.target); let b = b0.clone(); bv.o.onPlay = async p => {
        const my = run; if (b.illegal(p, 1)) return illegal(p); b.play(p, 1); bv.sync(b, { last: p }); bv.setTurn(1, false); if (b.c[t] !== 2) return right(s.done);
        const r = Tac.capture(b, t, 2, { nodes: 6000 }); if (r.ok) { const mv = r.line[0]; await wait(560); if (my !== run || dead) return; if (mv === undefined || mv === Go.PASS || b.illegal(mv, 2)) { speak('good', 'White has no good answer. Finish it.'); bv.setTurn(1, true); return; } b.play(mv, 2); bv.sync(b, { last: mv }); if (b.c[t] !== 2) return right(s.done); bv.setTurn(1, true); return; }
        wrong(); speak('mistake', s.fail); const out = Tac.save(b, t, { nodes: 3000 }).sort((x, y) => (b.after(y, 2).libs(t)) - (b.after(x, 2).libs(t)))[0]; await wait(700); if (my !== run || dead) return; if (out) { b.play(out, 2); bv.sync(b, { last: out }); bv.set({ marks: new Map(b.chain(t).libs.map(q => [q, { t: 'lib', c: 2 }])) }); } retry(); }; }
    }

    function finish() {
      if (kill) kill(); kill = null; run++; Voice.stop(); if (!over) App.finish(id, misses); over = true; if (flow) flow.stop(); flow = null; m.classList.add('done'); const nx = GoPath.next(Store.my()), after = GoPath.FLAT[GoPath.FLAT.indexOf(item) + 1], go = nx && after && !Store.my().done[after.id] ? after : nx; panel.textContent = ''; bv.setTurn(1, false);
      panel.append(el('div.top', null, el('span', null, 'Lesson done')), el('h1', null, L.title), el('div.said', null, mark(misses === 0 ? 'best' : misses < 3 ? 'good' : 'slow', 34), el('p', null, misses === 0 ? 'You got everything right the first time.' : misses === 1 ? 'You only slipped once.' : T('You slipped {0} times. Go over it again in a day or two and see if it has settled.', misses))),
        go ? el('p', { style: 'margin-top:16px' }, T('Next up:'), ' ', el('b', null, go.title), '. ', go.line) : '', el('div.acts', null, go ? el('button.btn.red', { type: 'button', onclick: () => go.kind === 'lesson' ? App.go('lesson-' + go.id) : go.kind === 'page' ? App.go(go.id) : App.go('play', { item: go.id }) }, go.kind === 'game' ? 'Play' : 'Go on') : null, el('button.btn.plain', { type: 'button', onclick: () => App.go('path') }, 'See your board'), el('button.link', { type: 'button', onclick: () => { i = 0; misses = 0; step(); } }, 'Once more')));
      const b = panel.querySelector('.btn'); if (b) b.focus({ preventScroll: true });
    }
    const key = e => { if (e.target.closest('input,textarea,.sheet') || e.metaKey || e.ctrlKey || over) return; if (L.steps[i].t !== 'clip') return; if (e.key === 'ArrowRight') { panel.querySelectorAll('.ctl .icon')[2].click(); e.preventDefault(); } if (e.key === 'ArrowLeft') { panel.querySelector('.ctl .icon').click(); e.preventDefault(); } if (e.key === ' ' && e.target.tagName !== 'BUTTON') { panel.querySelector('.play').click(); e.preventDefault(); } }; addEventListener('keydown', key);
    step(); if (Store.prefs.voice) Voice.prepare();
    return { relang() { const k = at; L = GoLessons.get(id); if (over) finish(); else step(L.steps[i].t === 'clip' ? k : 0); }, leave() { dead = true; run++; Voice.stop(); if (flow) flow.stop(); removeEventListener('keydown', key); bv.destroy(); }, bv };
  };

  /* open questions about where to start on an empty board */
  const corner = (b, p) => { const n = b.N - 1, x = b.x(p), y = b.y(p), u = Math.min(x, n - x) + 1, v = Math.min(y, n - y) + 1; return [Math.min(u, v), Math.max(u, v)]; };
  const RULES = {
    opening(b, p) {
      const [u, v] = corner(b, p); if (u === 4 && v === 4) return "The four-four point. It's quick, it faces the middle, and it's the most popular first move there is."; if (u === 3 && v === 4) return 'The three-four point. It leans towards one side and holds the corner firmly.'; if (u === 3 && v === 3) return 'The three-three point. That takes the corner in a single move, but it sits low.';
      return v === 5 && (u === 3 || u === 4) ? "It's a little further out, but it still claims the corner, and people do play it." : '';
    },
    open9(b, p) {
      const [u, v] = corner(b, p); if (u === 5) return 'Right in the middle. From there it can help in every direction.'; if (u === 4) return "Near the middle is just right. The engine doesn't have anything better to suggest either."; if (u === 3 && v > 3) return 'Good. A little to one side, which already hints at where your territory is going to be.';
      return u === 3 ? "That holds the corner well. It's a bit low for such a small board, but you can play it." : '';
    }
  };
  const OPENMISS = (b, p) => { const L = b.line(p), [u, v] = corner(b, p); if (L <= 2) return "That's too close to the edge. There's hardly anything underneath it to surround."; if (v > 5 && u <= 4) return "That's a side. It's a fine place later on, but the corners are cheaper to fence off."; return 'The middle can wait. It takes the most stones to turn that into territory.'; };
  root.GoCoach0 = { groupAt(b, p) { return b.chain(p).stones; } };
})(self);
