/* ui.js: small helpers shared by every screen. */
(function (root) {
  'use strict';
  const GB = root.GoBoard, dots = Math.min(3, Math.max(1, root.devicePixelRatio || 1)); let dpr = dots;
  /* the ring around the current button is for people who use a keyboard, so on a touch screen it waits for the first key */
  addEventListener('keydown', () => document.documentElement.classList.add('keys'), true); addEventListener('pointerdown', () => document.documentElement.classList.remove('keys'), true);
  /* typewriter quotes in the source, proper ones on the page */
  const curly = t => Lang.curly(t), SAID = new Set(['aria-label', 'title', 'placeholder']);
  /* builds an element. Fixed English words are looked up in the current language on the way; names of people go in through raw() */
  const raw = t => document.createTextNode(String(t));
  function el(tag, a, ...kids) {
    const [t, ...cls] = tag.split('.'), n = document.createElement(t || 'div'); if (cls.length) n.className = cls.join(' ');
    if (a) for (let [k, v] of Object.entries(a)) { if (v === undefined || v === null || v === false) continue; if (SAID.has(k)) v = curly(Lang.maybe(String(v))); if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'style') n.style.cssText = v; else if (k in n && k !== 'list' && k !== 'form') n[k] = v; else n.setAttribute(k, v === true ? '' : v); }
    for (const c of kids.flat(9)) if (c !== null && c !== undefined && c !== false) n.append(c.nodeType ? c : curly(Lang.maybe(String(c)))); return n;
  }
  const NS = 'http://www.w3.org/2000/svg', ICON = {
    play: 'M8 5.2v13.6L19 12z', pause: 'M7.5 5h3.4v14H7.5zM13.6 5H17v14h-3.4z', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', again: 'M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4.5 4v4.4h4.4',
    voice: 'M5 9.8v4.4h3l4 3.4V6.4l-4 3.4zM15.4 9.2a4 4 0 0 1 0 5.6M17.8 6.8a7.4 7.4 0 0 1 0 10.4', mute: 'M5 9.8v4.4h3l4 3.4V6.4l-4 3.4zM16 9.8l4.4 4.4M20.4 9.8L16 14.2', bulb: 'M9.2 17.2h5.6M10 20h4M12 4a5.6 5.6 0 0 0-3.3 10.1c.6.5.8 1.2.9 1.9h4.8c.1-.7.3-1.4.9-1.9A5.6 5.6 0 0 0 12 4z',
    undo: 'M8.5 6L4.5 10l4 4M5 10h9.2a4.8 4.8 0 0 1 0 9.6H11', pass: 'M4.5 12h11M11.5 7.5L16 12l-4.5 4.5M19.5 6v12', eye: 'M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12zM12 9.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z', flag: 'M6 20.5V4.2M6 5c4-2 7 2 12 0v8.4c-5 2-8-2-12 0', more: 'M12 6.2v.1M12 12v.1M12 17.8v.1', plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.6 4.6L19 7.4',
    close: 'M6 6l12 12M18 6L6 18', ask: 'M12 4.5c-4.7 0-8.5 3-8.5 6.800 0 2.200 1.300 4.100 3.300 5.300l-.8 3.200 3.600-2c.8.2 1.600.3 2.400.3 4.700 0 8.500-3 8.500-6.800S16.700 4.500 12 4.500z', link: 'M10 13.800a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10.200a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.900l1-1', closer: 'M10.500 4.500a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l5 5M10.500 8v5M8 10.500h5', farther: 'M10.500 4.500a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l5 5M8 10.500h5', fill: 'M13.500 4.500h6v6M19.500 4.500l-6.500 6.500M10.500 19.500h-6v-6M4.500 19.500l6.500-6.500', unfill: 'M13.500 5v5.500H19M20 4l-6.500 6.500M10.500 19v-5.500H5M4 20l6.500-6.500', phone: 'M8 3.500h8a1.500 1.500 0 0 1 1.500 1.500v14a1.500 1.500 0 0 1-1.500 1.500H8A1.500 1.500 0 0 1 6.500 19V5A1.500 1.500 0 0 1 8 3.500zM11 17.800h2'
  };
  function icon(name) { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(NS, 'path'); p.setAttribute('d', ICON[name]); s.append(p); return s; }
  const stone = (c, t, size) => el('span.stone' + (c === 2 ? '.w' : ''), { style: size ? `--s:${size}px` : '', 'aria-hidden': 'true' }, t === undefined ? '' : String(t));
  const initial = n => (n || '?').trim()[0].toUpperCase();
  const canvas = (w, h, draw, cls) => { const c = el('canvas' + (cls ? '.' + cls : ''), { width: Math.round(w * dpr), height: Math.round(h * dpr), 'aria-hidden': 'true' }); c.style.width = w + 'px'; c.style.height = h + 'px'; const x = c.getContext('2d'); x.scale(dpr, dpr); draw(x, w, h); return c; };
  const red = () => getComputedStyle(document.documentElement).getPropertyValue('--red-ink').trim() || GB.INK;

  /* the marks a Japanese teacher writes on homework: double circle, circle, triangle, cross */
  const MARKNAME = { best: 'double circle: best', good: 'circle: fine', slow: 'triangle: slow', mistake: 'cross: mistake', blunder: 'two crosses: big mistake' };
  function mark(kind, size) {
    const s = size || 30, c = canvas(s, s, x => {
      const m = s / 2, col = red(), w = s * 0.085;
      if (kind === 'best' || kind === 'good') { GB.inkRing(x, m, m, s * 0.39, w, col, 11); if (kind === 'best') GB.inkRing(x, m, m, s * 0.21, w * 0.9, col, 4); }
      else if (kind === 'slow') { x.strokeStyle = col; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(m + s * .02, s * .13); x.quadraticCurveTo(s * .3, s * .48, s * .11, s * .83); x.quadraticCurveTo(s * .5, s * .8, s * .9, s * .84); x.quadraticCurveTo(s * .68, s * .5, m - s * .02, s * .12); x.stroke(); }
      else if (kind === 'mistake') GB.inkX(x, m, m, s * 0.31, w * 1.1, col, 21);
      else { GB.inkX(x, m - s * .17, m, s * 0.2, w, col, 21); GB.inkX(x, m + s * .23, m, s * 0.2, w, col, 33); }
    }, 'ink'); c.removeAttribute('aria-hidden'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', T(MARKNAME[kind])); return c;
  }
  /* turns "D4" in a sentence into something you can point at. The coach's sentences arrive as data and are worded here. */
  const words = (t, voice) => typeof t === 'string' ? Lang.maybe(t) : Lang.coach(t, voice);
  function say(t, onPoint, voice) {
    const text = curly(words(t, voice)), f = document.createDocumentFragment(); let i = 0, m; const re = /\b([A-HJ-T](?:1[0-9]|[1-9]))\b([.,;:!?)]*)/g;
    while ((m = re.exec(text))) { f.append(text.slice(i, m.index)); const n = m[1], x = onPoint ? el('button.pt', { type: 'button', onclick: () => onPoint(n), onpointerenter: e => e.pointerType === 'mouse' && onPoint(n), title: T('Show {0}', n) }, n) : n; f.append(m[2] ? el('span', { style: 'white-space:nowrap' }, x, m[2]) : x); i = m.index + m[0].length; }
    f.append(text.slice(i)); return f;
  }
  /* woven rush for the mat, dotted cloth for its edge, a brush stroke for underlines */
  function textures() {
    const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches, r = document.documentElement.style, h = GB.hash;
    const w = document.createElement('canvas'); w.width = 240; w.height = 180; const x = w.getContext('2d'), base = dark ? [44, 47, 32] : [196, 201, 156]; x.fillStyle = `rgb(${base})`; x.fillRect(0, 0, 240, 180);
    for (let c = 0; c < 12; c++) for (let j = 0; j < 60; j++) { const k = (h(c * 71 + j) - 0.5) * (dark ? 6 : 8) + (h(j * 5) - 0.5) * (dark ? 4 : 5), g = x.createLinearGradient(c * 20, 0, c * 20 + 20, 0), a = v => `rgb(${base.map(b => Math.round(b + v))})`, e = dark ? -5 : -7; g.addColorStop(0, a(k + e)); g.addColorStop(0.22, a(k)); g.addColorStop(0.55, a(k + (dark ? 2 : 3))); g.addColorStop(1, a(k + e * 0.8)); x.fillStyle = g; x.fillRect(c * 20, j * 3 + (c % 2 ? 1.5 : 0), 20, 2.6); }
    r.setProperty('--weave', `url(${w.toDataURL()})`);
    const q = document.createElement('canvas'); q.width = q.height = 36; const y = q.getContext('2d'); y.scale(2, 2); y.fillStyle = dark ? 'rgba(170,200,214,.10)' : 'rgba(190,220,232,.13)'; for (const [a, b] of [[4.5, 4.5], [13.5, 13.5]]) { y.beginPath(); y.arc(a, b, 2.1, 0, 7); y.fill(); } r.setProperty('--cloth', `url(${q.toDataURL()}) 0 0/18px 18px`);
    r.setProperty('--stroke', `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 8' preserveAspectRatio='none'%3E%3Cpath d='M1 5.2C14 2.6 30 2.2 48 3 66 3.7 82 2.5 99 1.6 98 3.6 97 4.6 95 5 80 6.3 64 6.6 47 6 30 5.4 15 6 2 7.4 1.2 6.8.8 6 1 5.2z'/%3E%3C/svg%3E")`);
  }
  let tt; function toast(msg) { if (!msg) return; const o = document.querySelector('.toast'); if (o) o.remove(); const t = el('div.toast', { role: 'status' }, msg); document.body.append(t); clearTimeout(tt); tt = setTimeout(() => t.remove(), 3600); }
  /* a round wooden bowl of stones, seen from above */
  const bowl = (size, col, full) => canvas(size, size, (x, s) => {
    const m = s / 2, R = s * 0.43; let g = x.createRadialGradient(m, m + s * .05, R * .8, m, m + s * .05, R * 1.16); g.addColorStop(0, 'rgba(30,22,6,.5)'); g.addColorStop(1, 'rgba(30,22,6,0)'); x.fillStyle = g; x.beginPath(); x.arc(m, m + s * .04, R * 1.16, 0, 7); x.fill();
    g = x.createRadialGradient(m - R * .4, m - R * .5, R * .1, m, m, R); g.addColorStop(0, '#b0713a'); g.addColorStop(.6, '#874d22'); g.addColorStop(1, '#5a2f12'); x.fillStyle = g; x.beginPath(); x.arc(m, m, R, 0, 7); x.fill(); x.save(); x.beginPath(); x.arc(m, m, R, 0, 7); x.clip(); x.strokeStyle = 'rgba(48,22,6,.2)'; for (let i = 0; i < 13; i++) { x.lineWidth = 0.7 + GB.hash(i) * 1.3; x.beginPath(); x.ellipse(m - s * .1, m + s * .12, R * (0.25 + i * 0.12), R * (0.2 + i * 0.1), .5, 0, 7); x.stroke(); } x.restore();
    g = x.createRadialGradient(m + R * .15, m + R * .2, R * .1, m, m, R * .78); g.addColorStop(0, '#4a2811'); g.addColorStop(1, '#2a1406'); x.fillStyle = g; x.beginPath(); x.arc(m, m, R * .78, 0, 7); x.fill(); x.save(); x.beginPath(); x.arc(m, m, R * .765, 0, 7); x.clip();
    if (full) { const r = s * 0.082; for (let i = 0; i < 44; i++) { const a = GB.hash(i * 3 + 2) * 6.28, d = Math.sqrt(GB.hash(i * 7 + 5)) * R * .74, q = GB.stone(col, r * dpr, i % 9, false), sh = GB.shade(r * dpr, false), u = m + Math.cos(a) * d, v = m + Math.sin(a) * d; x.drawImage(sh.cv, u - sh.R / dpr + 1, v - sh.R / dpr + 2, sh.R * 2 / dpr, sh.R * 2 / dpr); x.drawImage(q.cv, u - q.R / dpr, v - q.R / dpr, q.R * 2 / dpr, q.R * 2 / dpr); } }
    g = x.createLinearGradient(0, m - R * .8, 0, m); g.addColorStop(0, 'rgba(20,8,0,.6)'); g.addColorStop(1, 'rgba(20,8,0,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); x.restore(); x.lineWidth = 1.4; x.strokeStyle = 'rgba(255,214,160,.34)'; x.beginPath(); x.arc(m, m, R * .79, 3.5, 5.6); x.stroke();
  });
  /* the bowl's lid, where captured stones are kept */
  const lid = (n, col) => canvas(92, 46, (x, w, h) => {
    let g = x.createRadialGradient(46, 26, 10, 46, 26, 44); g.addColorStop(0, '#7b461d'); g.addColorStop(.75, '#8f5526'); g.addColorStop(1, '#5a2f12'); x.save(); x.shadowColor = 'rgba(30,22,6,.5)'; x.shadowBlur = 5 * dpr; x.shadowOffsetY = 2 * dpr; x.fillStyle = g; x.beginPath(); x.ellipse(46, 23, 44, 20.5, 0, 0, 7); x.fill(); x.restore(); g = x.createLinearGradient(0, 4, 0, 42); g.addColorStop(0, '#4d2810'); g.addColorStop(1, '#79451e'); x.fillStyle = g; x.beginPath(); x.ellipse(46, 22.5, 38, 16, 0, 0, 7); x.fill();
    const k = Math.min(n, 14), r = 7.6; for (let i = 0; i < k; i++) { const row = i % 2, u = 46 + ((i >> 1) - (Math.ceil(k / 2) - 1) / 2) * 10.4 + row * 4 + (GB.hash(i) - .5) * 2.4, v = 18.5 + row * 7 + (GB.hash(i + 9) - .5) * 2.4, q = GB.stone(col, r * dpr, i % 9, false); x.drawImage(q.cv, u - q.R / dpr, v - q.R / dpr, q.R * 2 / dpr, q.R * 2 / dpr); }
    if (n > 14) { x.font = '700 14px "Zen Maru Gothic"'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.strokeStyle = '#3a1c08'; x.lineWidth = 3; x.strokeText('×' + n, 46, 28); x.fillText('×' + n, 46, 28); }
  }, 'lid');
  /* a small still picture of a position */
  const mini = (rows, size) => canvas(size, size, (x, s) => { const n = rows.length, c = s / (n + 0.6), m = c * 0.8; x.drawImage(GB.wood(s * dpr, s * dpr, 5 + n, false), 0, 0, s, s); x.strokeStyle = 'rgba(44,27,8,.75)'; x.lineWidth = 0.7; for (let i = 0; i < n; i++) { x.beginPath(); x.moveTo(m + i * c, m); x.lineTo(m + i * c, m + (n - 1) * c); x.moveTo(m, m + i * c); x.lineTo(m + (n - 1) * c, m + i * c); x.stroke(); } rows.forEach((r, y) => [...r].forEach((ch, i) => { if (ch === '.') return; const q = GB.stone(ch === 'X' ? 1 : 2, c * 0.47 * dpr, (i + y) % 9, false); x.drawImage(q.cv, m + i * c - q.R / dpr, m + y * c - q.R / dpr, q.R * 2 / dpr, q.R * 2 / dpr); })); });
  function sheet(title, body, onClose) {
    const last = document.activeElement, s = el('div.sheet', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title.nodeType ? title.textContent : title, onclick: e => { if (e.target === s) close(); } }, el('div.paper', null, el('h2', null, title), body)); const key = e => { if (e.key === 'Escape') close(); }; function close() { s.remove(); removeEventListener('keydown', key); if (last && last.focus) last.focus(); if (onClose) onClose(); }
    s.close = close; addEventListener('keydown', key); document.body.append(s); const f = s.querySelector('input,button'); if (f) f.focus(); return close;
  }
  /* shorter names for the buttons on a tiny screen */
  const short = { 'Take back': 'Undo', 'Territory': 'Area', 'Resign': 'Give up', 'New game': 'New', 'Show me why': 'Why?', 'Show the better move': 'Better move', 'Leave it and play on': 'Keep it', 'What does the coach think?': 'Ask the coach', 'How was that last move?': 'Good move?', "We're not done yet": 'Not yet' };
  const label = t => short[t] ? [el('span.long', null, t), el('span.tiny', null, short[t])] : t;
  root.UI = { get dpr() { return dpr; }, sharp(z) { dpr = dots * z; }, short, label, el, raw, curly, words, icon, stone, initial, canvas, mark, say, textures, toast, bowl, lid, mini, sheet, MARKNAME };
})(self);
