/* pocket.js: the outside screen of a flip phone, a tiny and nearly square window (about 352 by 308 points on a Galaxy Z Flip 6).
   The board fills the height, the buttons stand beside it, and the words run underneath like subtitles, a few lines at a time:
   they turn by themselves, a tap turns the page sooner. A phone held sideways gets the same. Stones are placed by aiming: press, slide, look at the magnifier, say yes.
   Two fingers on the board bring it closer; two fingers anywhere else make everything smaller or bigger, and it stays that way on this phone. */
(function (root) {
  'use strict';
  const { el, icon, raw } = UI, { BoardView } = GoBoard, mq = matchMedia('(max-width: 500px) and (max-height: 460px), (max-width: 960px) and (max-height: 460px) and (pointer: coarse)'), html = document.documentElement, P = root.Pocket = { on: false, z: 1 }, subs = new Set();

  /* ---- how big everything is. The whole page is scaled at once (--z), and what a finger has to hit keeps its size (see --k in pocket.css) ---- */
  const LO = 0.7, HI = 1.2, able = 'currentCSSZoom' in Element.prototype, tiny = () => innerWidth <= 500, key = () => tiny() ? 'size' : 'sizeWide', usual = () => tiny() ? 0.8 : 1, inside = z => Math.round(Math.max(LO, Math.min(HI, z)) * 100) / 100;
  /* All of the outside screen of a Flip 5 or 6 is 748 by 720, and nothing else has that shape. The last 66 of it are cameras, on the right half, unless the phone stands on its head */
  const cams = (W, H) => P.on && W < 500 && Math.abs(W / H - 748 / 720) < 0.012 && !!(root.GoPhone || !(screen.orientation || {}).angle);
  function fit(z) {
    const s = html.style, W = innerWidth, all = innerHeight, whole = cams(W, all), H = whole ? all * 654 / 720 : all; P.z = P.on && able ? inside(z || +Store.prefs[key()] || usual()) : 1; UI.sharp(P.z);
    html.classList.toggle('cams', whole);
    if (!P.on) { for (const k of ['--z', '--ll', '--gl', '--ch']) s.removeProperty(k); html.classList.remove('low', 'three'); return; }
    const L = whole ? 18 : 20, a = Math.max(3, Math.round((whole ? 43 : 54) / (L * P.z))), b = whole ? a : Math.max(2, Math.round(48 / (L * P.z)));   // lines of text under a lesson and under a game
    if (whole) s.setProperty('--ch', (all - H) / P.z + 'px'); else s.removeProperty('--ch');
    s.setProperty('--z', P.z); s.setProperty('--ll', a); s.setProperty('--gl', b);
    html.classList.toggle('low', Math.min(W - Math.max(90, 108 * P.z), H - (a * L + 7) * P.z) < 212 + 17 * P.z);   // too little height for the lesson's buttons in two columns
    html.classList.toggle('three', W - Math.min(W - 90, H - (b * L + 6) * P.z) >= 132);                          // enough width for the game's buttons in three
  }
  const settle = () => { BoardView.hold = false; for (const v of BoardView.all) v.layout(); };
  P.size = z => { z = inside(z); Store.pref(key(), z); fit(z); settle(); };
  P.step = by => P.size(P.z * (by > 0 ? 1.08 : 1 / 1.08));
  const set = () => { const v = mq.matches, same = v === P.on; P.on = v; html.classList.toggle('pocket', v); fit(); if (same) return; for (const b of BoardView.all) b.whole(0); subs.forEach(f => f(v)); };   // opened or folded: the whole board first
  P.watch = f => { subs.add(f); return () => subs.delete(f); }; mq.addEventListener('change', set); addEventListener('resize', set); set();

  /* ---- two fingers ---- */
  const mid = e => { const [a, b] = e.touches; return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1 }; }; let hands = null, lately = -1e4;
  const closer = v => ({ move: e => v.pull(...e.touches), end: () => v.release(), start: e => v.grab(...e.touches) });
  /* what was between the fingers stays there while the page grows or shrinks around it */
  const resize = q => {
    const z = P.z, n = document.elementFromPoint(q.x, q.y), box = n && n.closest('.sheet') || root, r = n && n.getBoundingClientRect(), part = r && r.height ? (q.y - r.top) / r.height : 0;
    return { start() { BoardView.hold = true; }, move(e) { const m = mid(e), t = inside(z * m.d / q.d); if (t === P.z) return; fit(t); if (n) { const s = n.getBoundingClientRect(); box.scrollBy(0, (s.top + s.height * part - m.y) / P.z); } }, end() { P.size(P.z); } };
  };
  const move = e => { if (!hands || e.touches.length < 2) return; if (e.cancelable) e.preventDefault(); hands.move(e); };
  const end = () => { if (!hands) return; const h = hands; hands = null; lately = performance.now(); removeEventListener('touchmove', move); h.end(); };
  const begin = e => {
    if (e.touches.length !== 2 || hands) return; const q = mid(e), n = document.elementFromPoint(q.x, q.y), b = n && n.closest('.board'), v = b && b.__view;
    if (v && v.o.zoom) hands = closer(v); else if (P.on) hands = resize(q); else return;   // on an ordinary screen the browser enlarges the page itself
    if (e.cancelable) e.preventDefault(); hands.start(e); addEventListener('touchmove', move, { passive: false });
  };
  addEventListener('touchend', end); addEventListener('touchcancel', end); const both = () => !!hands || performance.now() - lately < 350;
  const listen = v => document[v ? 'addEventListener' : 'removeEventListener']('touchstart', begin, { passive: false }); P.watch(listen); if (P.on) listen(true);
  addEventListener('click', e => { if (both()) { e.stopPropagation(); e.preventDefault(); } }, true);

  /* the same with one thumb: a button beside the board */
  P.loupe = (bv, desk) => {
    const b = el('button.icon.loupe', { type: 'button', onclick: () => bv.zoomed ? bv.whole() : bv.closer() }), face = on => { b.textContent = ''; b.append(icon(on ? 'farther' : 'closer')); b.setAttribute('aria-label', T(on ? 'Show the whole board' : 'Zoom in on the board')); b.setAttribute('aria-pressed', String(!!on)); };
    bv.o.onZoom = face; face(false); desk.append(b); bv.host.addEventListener('touchstart', begin, { passive: false }); return b;
  };

  /* ---- without the browser's bars, or the phone's own buttons in the Android app, there is a good deal more room. In a browser it comes back with the first tap, the app remembers it by itself ---- */
  const alone = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches, full = () => { try { const r = html.requestFullscreen({ navigationUI: 'hide' }); if (r && r.catch) r.catch(() => { }); } catch (e) { /* not here */ } }; let mine = false;
  P.filled = () => root.Phone ? Phone.filled() : !!document.fullscreenElement;
  P.canFill = () => P.on && !root.claude && (root.Phone ? Phone.canFill && tiny() : document.fullscreenEnabled && (P.filled() || !alone()));
  P.fill = () => { const on = !P.filled(); if (root.Phone) { Phone.fill(on); return; } Store.pref('full', on); if (on) full(); else { mine = true; document.exitFullscreen().catch(() => { }); } };
  addEventListener('click', () => { if (!root.Phone && Store.prefs.full && P.canFill() && !P.filled()) full(); });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && P.on && !mine && !document.hidden) Store.pref('full', false); mine = false; });   // left with a swipe: then it stays off

  /* ---- subtitles: the text runs on in columns as wide as the strip, one column is one page ---- */
  P.flow = (box, o) => {
    o = o || {}; box.classList.add('flow'); const dots = el('div.leaf', { 'aria-hidden': 'true' }); let page = 0, dead = false, timer = 0, sx = null, slid = false; const F = { get page() { return page; } };
    const size = () => { const s = getComputedStyle(box), n = k => parseFloat(s[k]) || 0, pad = n('paddingLeft'); return { pad, step: box.clientWidth - pad - n('paddingRight') + n('columnGap'), gap: n('columnGap') }; };
    const at = n => { const z = size(), q = box.getBoundingClientRect(), k = q.width / box.offsetWidth || 1; return Math.max(0, Math.round(((n.getBoundingClientRect().left - q.left) / k + box.scrollLeft - z.pad) / z.step)); };
    F.count = () => { if (!P.on || !box.clientWidth) return 1; const z = size(); return Math.max(1, Math.round((box.scrollWidth - z.pad + z.gap) / z.step)); };
    const draw = () => {
      if (dead || !box.isConnected) return; if (dots.previousSibling !== box) box.after(dots); const n = F.count(); if (page >= n) page = n - 1; dots.textContent = ''; dots.hidden = !P.on || n < 2; for (let i = 0; i < Math.min(n, 9); i++) dots.append(el('i' + (i === page ? '.on' : '')));
      if (!P.on) return; let cur = null; for (const t of box.querySelectorAll('.turn')) { t.classList.remove('cur'); if (!t.classList.contains('old') && at(t) <= page) cur = t; } if (cur) cur.classList.add('cur'); box.scrollLeft = page * size().step;
    };
    F.draw = draw; F.to = i => { clearTimeout(timer); page = Math.max(0, i); draw(); }; F.first = () => F.to(0); F.show = n => { if (P.on && n && box.contains(n)) F.to(at(n)); };
    /* turns the pages by itself, ms milliseconds for the whole text */
    F.roll = ms => { clearTimeout(timer); const n = F.count(); if (n < 2) return; const go = () => { if (dead || page >= F.count() - 1) return; page++; draw(); timer = setTimeout(go, ms / n); }; timer = setTimeout(go, ms / n); };
    box.addEventListener('pointerdown', e => { if (!e.isPrimary) return; sx = e.clientX; slid = false; }); box.addEventListener('pointerup', e => { if (P.on && sx !== null && e.isPrimary && !both() && Math.abs(e.clientX - sx) > 34) { slid = true; F.to(Math.min(F.count() - 1, page + (e.clientX < sx ? 1 : -1))); } sx = null; });
    box.addEventListener('click', e => { if (slid) { slid = false; return; } if (!P.on || e.target.closest('button,a,input')) return; if (page < F.count() - 1) F.to(page + 1); else if (o.end) o.end(); else if (page) F.to(0); });
    const mo = new MutationObserver(draw), ro = new ResizeObserver(draw); mo.observe(box, { childList: true, subtree: true, characterData: true }); ro.observe(box); const off = P.watch(() => { page = 0; setTimeout(draw, 30); });
    F.stop = () => { dead = true; clearTimeout(timer); mo.disconnect(); ro.disconnect(); off(); }; return F;
  };

  /* ---- aiming: a magnifier beside the board shows what the finger hides, and one big button plays the stone ---- */
  P.aim = (bv, desk) => {
    let box = null, eye = null, name = null, yes = null; const buzz = ms => { if (Store.prefs.sound && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* not every phone lets a page do this */ } };
    const close = () => { if (!box) return; eye.destroy(); box.remove(); box = eye = null; };
    bv.o.aiming = () => P.on; P.loupe(bv, desk);
    bv.o.onAim = p => {
      if (!p || !P.on || !bv.enabled) return close();
      if (!box) {
        const host = el('div.board'); name = el('b'); yes = el('button.btn.red', { type: 'button', onclick: () => { const q = bv.aim; bv.setAim(0); if (q && bv.o.onPlay) { buzz(14); bv.o.onPlay(q); } } }, 'Play here');
        box = el('div.lens', null, el('div.eye', null, host), el('div.lens-row', null, name, el('button.icon', { type: 'button', 'aria-label': 'Never mind', onclick: () => bv.setAim(0) }, icon('close'))), yes); desk.append(box); eye = new BoardView(host, { n: bv.n, coords: false, still: true }); eye.enabled = true; eye.o.onTap = q => { bv.setAim(q); return true; };   // a tap in the magnifier moves the stone by a point
      }
      const b = bv.b, [x0, y0, x1, y1] = bv.crop, w = 2, X = Math.max(x0, Math.min(x1 - w, b.x(p) - 1)), Y = Math.max(y0, Math.min(y1 - w, b.y(p) - 1)); eye.frame([X, Y, X + w, Y + w], b); eye.set({ last: bv.last, marks: new Map(bv.marks), ghost: b.c[p] ? { p: 0, c: 1 } : { p, c: bv.turn }, cross: p });
      name.textContent = b.name(p); yes.disabled = !!b.c[p]; buzz(5);
    };
    return { close };
  };

  /* a way out, for the screens that hide the top bar */
  P.exit = to => el('button.icon.exit', { type: 'button', 'aria-label': 'Leave', onclick: () => App.go(to) }, icon('close'));

  /* the size of everything and the full screen, for the settings */
  P.settings = () => P.on ? [!able ? null : el('div.lang.sizes', { role: 'group', 'aria-label': 'Text size' }, el('button', { type: 'button', 'aria-label': 'Smaller', onclick: () => P.step(-1) }, raw('A')), el('button', { type: 'button', 'aria-label': 'Bigger', onclick: () => P.step(1) }, raw('A'))),
    P.canFill() ? P.arrows(el('button.icon', { type: 'button', onclick: P.fill })) : null] : null;
  /* the arrows: outwards to take the whole screen, inwards to give it back */
  P.arrows = b => { const on = P.filled(); b.textContent = ''; b.append(icon(on ? 'unfill' : 'fill')); b.setAttribute('aria-label', T(on ? 'Leave full screen' : 'Full screen')); return b; };
})(self);
