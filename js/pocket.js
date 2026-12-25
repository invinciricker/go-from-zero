/* pocket.js: the outside screen of a flip phone, a tiny and nearly square window (about 352 by 308 points on a Galaxy Z Flip 6).
   The board fills the height, the buttons stand beside it, and the words run underneath like subtitles, a few lines at a time:
   they turn by themselves, a tap turns the page sooner. A phone held sideways gets the same. Stones are placed by aiming: press, slide, look at the magnifier, say yes. */
(function (root) {
  'use strict';
  const { el, icon } = UI, mq = matchMedia('(max-width: 500px) and (max-height: 460px), (max-width: 960px) and (max-height: 460px) and (pointer: coarse)'), html = document.documentElement, P = root.Pocket = { on: false }, subs = new Set();
  const set = () => { const v = mq.matches; if (v === P.on && html.classList.contains('pocket') === v) return; P.on = v; html.classList.toggle('pocket', v); subs.forEach(f => f(v)); };
  P.watch = f => { subs.add(f); return () => subs.delete(f); }; mq.addEventListener('change', set); set();

  /* ---- subtitles: the text runs on in columns as wide as the strip, one column is one page ---- */
  P.flow = (box, o) => {
    o = o || {}; box.classList.add('flow'); const dots = el('div.leaf', { 'aria-hidden': 'true' }); let page = 0, dead = false, timer = 0, sx = null, slid = false; const F = { get page() { return page; } };
    const size = () => { const s = getComputedStyle(box), n = k => parseFloat(s[k]) || 0, pad = n('paddingLeft'); return { pad, step: box.clientWidth - pad - n('paddingRight') + n('columnGap'), gap: n('columnGap') }; };
    const at = n => { const z = size(); return Math.max(0, Math.round((n.getBoundingClientRect().left - box.getBoundingClientRect().left + box.scrollLeft - z.pad) / z.step)); };
    F.count = () => { if (!P.on || !box.clientWidth) return 1; const z = size(); return Math.max(1, Math.round((box.scrollWidth - z.pad + z.gap) / z.step)); };
    const draw = () => {
      if (dead || !box.isConnected) return; if (dots.previousSibling !== box) box.after(dots); const n = F.count(); if (page >= n) page = n - 1; dots.textContent = ''; dots.hidden = !P.on || n < 2; for (let i = 0; i < Math.min(n, 9); i++) dots.append(el('i' + (i === page ? '.on' : '')));
      if (!P.on) return; let cur = null; for (const t of box.querySelectorAll('.turn')) { t.classList.remove('cur'); if (!t.classList.contains('old') && at(t) <= page) cur = t; } if (cur) cur.classList.add('cur'); box.scrollLeft = page * size().step;
    };
    F.draw = draw; F.to = i => { clearTimeout(timer); page = Math.max(0, i); draw(); }; F.first = () => F.to(0); F.show = n => { if (P.on && n && box.contains(n)) F.to(at(n)); };
    /* turns the pages by itself, ms milliseconds for the whole text */
    F.roll = ms => { clearTimeout(timer); const n = F.count(); if (n < 2) return; const go = () => { if (dead || page >= F.count() - 1) return; page++; draw(); timer = setTimeout(go, ms / n); }; timer = setTimeout(go, ms / n); };
    box.addEventListener('pointerdown', e => { sx = e.clientX; slid = false; }); box.addEventListener('pointerup', e => { if (P.on && sx !== null && Math.abs(e.clientX - sx) > 34) { slid = true; F.to(Math.min(F.count() - 1, page + (e.clientX < sx ? 1 : -1))); } sx = null; });
    box.addEventListener('click', e => { if (slid) { slid = false; return; } if (!P.on || e.target.closest('button,a,input')) return; if (page < F.count() - 1) F.to(page + 1); else if (o.end) o.end(); else if (page) F.to(0); });
    const mo = new MutationObserver(draw), ro = new ResizeObserver(draw); mo.observe(box, { childList: true, subtree: true, characterData: true }); ro.observe(box); const off = P.watch(() => { page = 0; setTimeout(draw, 30); });
    F.stop = () => { dead = true; clearTimeout(timer); mo.disconnect(); ro.disconnect(); off(); }; return F;
  };

  /* ---- aiming: a magnifier beside the board shows what the finger hides, and one big button plays the stone ---- */
  P.aim = (bv, desk) => {
    let box = null, eye = null, name = null, yes = null; const buzz = ms => { if (Store.prefs.sound && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* not every phone lets a page do this */ } };
    const close = () => { if (!box) return; eye.destroy(); box.remove(); box = eye = null; };
    bv.o.aiming = () => P.on;
    bv.o.onAim = p => {
      if (!p || !P.on || !bv.enabled) return close();
      if (!box) {
        const host = el('div.board'); name = el('b'); yes = el('button.btn.red', { type: 'button', onclick: () => { const q = bv.aim; bv.setAim(0); if (q && bv.o.onPlay) { buzz(14); bv.o.onPlay(q); } } }, 'Play here');
        box = el('div.lens', null, el('div.eye', null, host), el('div.lens-row', null, name, el('button.icon', { type: 'button', 'aria-label': 'Never mind', onclick: () => bv.setAim(0) }, icon('close'))), yes); desk.append(box); eye = new GoBoard.BoardView(host, { n: bv.n, coords: false, still: true }); eye.enabled = true; eye.o.onTap = q => { bv.setAim(q); return true; };   // a tap in the magnifier moves the stone by a point
      }
      const b = bv.b, [x0, y0, x1, y1] = bv.crop, w = 2, X = Math.max(x0, Math.min(x1 - w, b.x(p) - 1)), Y = Math.max(y0, Math.min(y1 - w, b.y(p) - 1)); eye.frame([X, Y, X + w, Y + w], b); eye.set({ last: bv.last, marks: new Map(bv.marks), ghost: b.c[p] ? { p: 0, c: 1 } : { p, c: bv.turn }, cross: p });
      name.textContent = b.name(p); yes.disabled = !!b.c[p]; buzz(5);
    };
    return { close };
  };

  /* a way out, for the screens that hide the top bar */
  P.exit = to => el('button.icon.exit', { type: 'button', 'aria-label': 'Leave', onclick: () => App.go(to) }, icon('close'));
})(self);
