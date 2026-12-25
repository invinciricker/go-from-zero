/* board.js: the wooden board. Draws wood, lines, slate and shell stones, the teacher's ink, and handles taps and keys. */
(function (root) {
  'use strict';
  const Go = root.Go;
  const hash = n => { let t = (n + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const INK = '#c8321f', BLUE = '#27507f';

  /* straight-grained kaya: a one-pixel strip of grain, pulled down the board with a slow sideways drift */
  function wood(w, h, seed, night) {
    const c = mk(w, h), x = c.getContext('2d'), W = c.width, H = c.height, pad = 60, s = mk(W + pad * 2, 1), sx = s.getContext('2d'), im = sx.createImageData(s.width, 1);
    const base = night ? [190, 143, 80] : [228, 186, 114], dark = night ? [128, 88, 42] : [186, 134, 66]; let a = 0, b = 0, ring = 0, next = 0;
    for (let i = 0; i < s.width; i++) {
      a += (hash(seed + i * 3) - 0.5) * 0.35; a *= 0.93; b += (hash(seed + 77 + i) - 0.5) * 0.09; b *= 0.992;
      if (i > next) { ring = 0.3 + hash(seed + i * 7) * 0.5; next = i + (5 + hash(seed + i * 11) * 15) * (W / 700); } ring *= 0.8;
      const k = Math.max(0, Math.min(1, 0.2 + a * 0.35 + b * 0.8 + ring * 0.5 + (hash(seed + i * 13) - 0.5) * 0.1)), o = i * 4;
      for (let j = 0; j < 3; j++) im.data[o + j] = base[j] + (dark[j] - base[j]) * k; im.data[o + 3] = 255;
    }
    sx.putImageData(im, 0, 0); x.imageSmoothingEnabled = true; const p1 = hash(seed) * 6, p2 = hash(seed + 1) * 6;
    for (let y = 0; y < H; y += 2) { const d = Math.sin(y / H * 2.1 + p1) * 11 + Math.sin(y / H * 5.3 + p2) * 3; x.drawImage(s, 0, 0, s.width, 1, -pad + d, y, s.width, 2.5); }
    x.globalAlpha = night ? 0.12 : 0.16; x.strokeStyle = night ? '#4a2f10' : '#8a5a20'; x.lineWidth = Math.max(0.6, W / 1100);
    for (let i = 0; i < W * H / 1500; i++) { const u = hash(seed + 500 + i) * W, v = hash(seed + 900 + i) * H, l = (4 + hash(seed + 1300 + i) * 16) * W / 700; x.beginPath(); x.moveTo(u, v); x.lineTo(u + 0.3, v + l); x.stroke(); }
    x.globalAlpha = 1; const g = x.createLinearGradient(0, 0, W * 0.8, H); g.addColorStop(0, night ? 'rgba(255,226,170,.16)' : 'rgba(255,246,220,.34)'); g.addColorStop(0.5, 'rgba(255,240,210,0)'); g.addColorStop(1, night ? 'rgba(20,10,0,.34)' : 'rgba(110,66,16,.16)'); x.fillStyle = g; x.fillRect(0, 0, W, H); return c;
  }

  const sprites = new Map();
  function stone(c, r, v, night) {
    const key = [c, Math.round(r * 4), v, night].join(); if (sprites.has(key)) return sprites.get(key); if (sprites.size > 160) sprites.clear();
    const R = Math.ceil(r + 2), cv = mk(R * 2, R * 2), x = cv.getContext('2d'); x.translate(R, R); x.beginPath(); x.arc(0, 0, r, 0, 7); x.closePath();
    const g = x.createRadialGradient(-r * 0.38, -r * 0.45, r * 0.05, -r * 0.1, -r * 0.12, r * 1.12);
    if (c === 1) { g.addColorStop(0, '#76797b'); g.addColorStop(0.18, '#4d5052'); g.addColorStop(0.5, '#2b2d2f'); g.addColorStop(0.85, '#1a1b1c'); g.addColorStop(1, '#101112'); }
    else { g.addColorStop(0, night ? '#fbf6ea' : '#ffffff'); g.addColorStop(0.45, night ? '#efe8d8' : '#f8f5ee'); g.addColorStop(0.8, night ? '#d3cab6' : '#e6e0d3'); g.addColorStop(1, night ? '#a99f8a' : '#c4bba8'); }
    x.fillStyle = g; x.fill(); x.save(); x.clip();
    if (c === 2) { x.rotate(hash(v * 31) * 3.1); x.lineWidth = Math.max(0.5, r * 0.028); const n = 7 + Math.floor(hash(v * 17) * 5), bend = (hash(v * 7) - 0.3) * r * 0.9; for (let i = 0; i < n; i++) { const y = -r + (i + 0.6 + hash(v * 97 + i) * 0.4) * 2 * r / n; x.strokeStyle = `rgba(150,132,96,${0.12 + hash(v * 53 + i) * 0.16})`; x.beginPath(); x.moveTo(-r, y); x.quadraticCurveTo(0, y + bend, r, y); x.stroke(); } }
    else { for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(255,255,255,${0.015 + hash(v * 41 + i) * 0.03})`; x.beginPath(); x.arc((hash(v * 3 + i) - 0.5) * 2 * r, (hash(v * 5 + i * 2) - 0.5) * 2 * r, r * 0.05, 0, 7); x.fill(); } }
    x.restore(); const o = { cv, R }; sprites.set(key, o); return o;
  }
  function shade(r, night) {
    const key = 's' + Math.round(r * 4) + night; if (sprites.has(key)) return sprites.get(key); const R = Math.ceil(r * 1.6), cv = mk(R * 2, R * 2), x = cv.getContext('2d'), g = x.createRadialGradient(R, R, r * 0.55, R, R, r * 1.22);
    g.addColorStop(0, `rgba(48,26,4,${night ? 0.75 : 0.62})`); g.addColorStop(0.6, `rgba(48,26,4,${night ? 0.4 : 0.3})`); g.addColorStop(1, 'rgba(48,26,4,0)'); x.fillStyle = g; x.fillRect(0, 0, R * 2, R * 2); const o = { cv, R }; sprites.set(key, o); return o;
  }

  /* strokes that look drawn by hand: a little wobble, uneven weight */
  function inkRing(x, cx, cy, r, w, color, seed) {
    x.strokeStyle = color; x.lineCap = 'round'; x.lineJoin = 'round'; const st = -1.9 + hash(seed) * 0.8, n = 64, turn = 6.283 + 0.4, f1 = hash(seed + 1) * 6, f2 = hash(seed + 2) * 6;
    let px, py; for (let i = 0; i <= n; i++) { const t = i / n, a = st + turn * t, k = r * (1 + Math.sin(a * 2 + f1) * 0.022 + Math.sin(a * 3 + f2) * 0.012 + (t - 0.5) * 0.075), qx = cx + Math.cos(a) * k, qy = cy + Math.sin(a) * k; if (i) { x.lineWidth = w * (0.62 + 0.55 * Math.sin(t * 2.7 + 0.25)); x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke(); } px = qx; py = qy; }
  }
  function inkX(x, cx, cy, r, w, color, seed) {
    x.strokeStyle = color; x.lineCap = 'round'; const j = i => (hash(seed + i) - 0.5) * r * 0.22; x.lineWidth = w;
    x.beginPath(); x.moveTo(cx - r + j(1), cy - r + j(2)); x.quadraticCurveTo(cx + j(3), cy + j(4), cx + r + j(5), cy + r + j(6)); x.stroke(); x.beginPath(); x.moveTo(cx + r + j(7), cy - r + j(8)); x.quadraticCurveTo(cx + j(9), cy + j(10), cx - r + j(11), cy + r + j(12)); x.stroke();
  }

  class BoardView {
    /* o: {n, crop:[x0,y0,x1,y1], coords, onPlay(p), label, turn} */
    constructor(host, o) {
      this.host = host; host.__view = this; this.o = o || {}; this.cv = document.createElement('canvas'); this.cv.className = 'board-cv'; if (this.o.still) { this.cv.tabIndex = -1; this.cv.setAttribute('aria-hidden', 'true'); } else { this.cv.tabIndex = 0; this.cv.setAttribute('role', 'application'); this.cv.setAttribute('aria-label', T('Go board')); } host.appendChild(this.cv);
      this.live = document.createElement('div'); this.live.className = 'sr'; this.live.setAttribute('aria-live', 'polite'); host.appendChild(this.live);
      this.st = new Map(); this.marks = new Map(); this.zones = null; this.own = null; this.labels = new Map(); this.nums = null; this.ghost = null; this.last = 0; this.turn = 1; this.enabled = false; this.anims = []; this.arrow = null; this.aim = 0; this.cross = 0;
      this.resetN(this.o.n || 9, this.o.crop);
      this.ro = new ResizeObserver(() => this.layout()); this.ro.observe(host); this.bind();
      this.mo = new MutationObserver(() => { this.base = null; this.draw(); }); this.mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      this.mq = matchMedia('(prefers-color-scheme: dark)'); this.onmq = () => { this.base = null; this.draw(); }; this.mq.addEventListener('change', this.onmq);
    }
    destroy() { this.ro.disconnect(); this.mo.disconnect(); this.mq.removeEventListener('change', this.onmq); this.dead = true; this.host.textContent = ''; }
    get night() { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : this.mq.matches; }
    resetN(n, crop) { this.n = n; this.b = new Go.Board(n); this.crop = crop || [0, 0, n - 1, n - 1]; this.st.clear(); this.anims = []; this.cur = this.b.p(n >> 1, n >> 1); this.base = null; this.layout(); }
    layout() {
      const w = this.host.clientWidth; if (!w) return; const [x0, y0, x1, y1] = this.crop, cols = x1 - x0, rows = y1 - y0, m = this.o.coords === false ? 0.74 : 0.9;
      const cell = w / (cols + m * 2), h = Math.round(cell * (rows + m * 2)), d = Math.min(3, Math.max(1, root.devicePixelRatio || 1));
      if (this.w === w && this.h === h && this.dpr === d && this.base && this.cell === cell) return; this.w = w; this.h = h; this.dpr = d; this.cell = cell; this.m = m;
      this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); this.cv.style.height = h + 'px'; this.base = null; this.draw();
    }
    xy(p) { return [(this.b.x(p) - this.crop[0] + this.m) * this.cell, (this.b.y(p) - this.crop[1] + this.m) * this.cell]; }
    at(ev) { const r = this.cv.getBoundingClientRect(), x = Math.round((ev.clientX - r.left) / this.cell - this.m) + this.crop[0], y = Math.round((ev.clientY - r.top) / this.cell - this.m) + this.crop[1]; const [x0, y0, x1, y1] = this.crop; return x < x0 || y < y0 || x > x1 || y > y1 ? 0 : this.b.p(x, y); }
    /* the nearest point, even when the finger is a little off the board */
    near(ev) { const r = this.cv.getBoundingClientRect(), [x0, y0, x1, y1] = this.crop, f = (v, a, b) => Math.max(a, Math.min(b, v)); return this.b.p(f(Math.round((ev.clientX - r.left) / this.cell - this.m) + x0, x0, x1), f(Math.round((ev.clientY - r.top) / this.cell - this.m) + y0, y0, y1)); }
    setAim(p) { if (p === this.aim) return; this.aim = p; if (this.o.onAim) this.o.onAim(p); this.draw(); }
    /* another cut-out of the same position, for the magnifier */
    frame(crop, b) { this.n = b.N; this.crop = crop; this.b = b.clone(); this.st.clear(); for (const p of b.points()) if (b.c[p]) this.st.set(p, { c: b.c[p] }); this.anims = []; this.base = null; this.layout(); }
    bind() {
      const c = this.cv; let touch = false, held = false, was = 0; const aims = () => this.enabled && !this.o.onTap && this.o.aiming && this.o.aiming();
      /* tiny screens: press and slide to aim, let go, then confirm; tapping the same point again confirms too */
      c.addEventListener('pointerdown', e => { if (!aims()) return; held = true; was = this.aim; this.setAim(this.near(e)); try { c.setPointerCapture(e.pointerId); } catch (err) { /* the finger is gone already */ } });
      c.addEventListener('pointermove', e => { if (held) this.setAim(this.near(e)); });
      c.addEventListener('pointercancel', () => { held = false; });
      c.addEventListener('pointerup', e => { if (!held) return; held = false; this.down = null; e.stopImmediatePropagation(); const p = this.aim; if (p && p === was && !this.b.c[p]) { this.setAim(0); if (this.o.onPlay) this.o.onPlay(p); } });
      c.addEventListener('pointermove', e => { if (!this.enabled || e.pointerType === 'touch' || held || aims()) return; const p = this.at(e); if (p !== this.hover) { this.hover = p; this.draw(); } });
      c.addEventListener('pointerleave', () => { this.hover = 0; this.draw(); });
      c.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; this.down = [e.clientX, e.clientY]; });
      c.addEventListener('pointerup', e => {
        if (!this.down || Math.hypot(e.clientX - this.down[0], e.clientY - this.down[1]) > 14) return; const p = this.at(e); this.down = null; if (!p || !this.enabled) { if (p && this.o.onTap) this.o.onTap(p); return; }
        if (this.o.onTap && this.o.onTap(p) === true) return;
        if (touch && this.cell < 30 && this.aim !== p) { this.setAim(p); return; } this.setAim(0); if (this.o.onPlay) this.o.onPlay(p);
      });
      c.addEventListener('keydown', e => {
        const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; const [x0, y0, x1, y1] = this.crop;
        if (k && this.enabled) { e.preventDefault(); e.stopPropagation(); const x = Math.max(x0, Math.min(x1, this.b.x(this.cur) + k[0])), y = Math.max(y0, Math.min(y1, this.b.y(this.cur) + k[1])); this.cur = this.b.p(x, y); this.keys = true; this.say(T(['{0}, empty', '{0}, black', '{0}, white'][this.b.c[this.cur]], this.b.name(this.cur))); this.draw(); }
        else if ((e.key === 'Enter' || e.key === ' ') && this.enabled) { e.preventDefault(); e.stopPropagation(); if (this.o.onTap && this.o.onTap(this.cur) === true) return; if (this.o.onPlay) this.o.onPlay(this.cur); }
      });
      c.addEventListener('blur', () => { this.keys = false; this.draw(); });
    }
    say(t) { this.live.textContent = t; }
    setTurn(c, enabled) { this.turn = c; this.enabled = enabled; this.setAim(0); this.cv.style.cursor = enabled ? 'pointer' : 'default'; this.draw(); }
    /* bring the stones in line with a position, dropping and lifting whatever changed */
    sync(b, o) {
      o = o || {}; const now = performance.now(); let placed = 0, lifted = 0; const quiet = o.instant || (root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
      for (const p of b.points()) { const v = b.c[p], s = this.st.get(p); if (s && s.c !== v) { this.st.delete(p); if (!quiet) this.anims.push({ k: 'lift', p, c: s.c, t: now + (o.liftDelay === undefined ? 90 : o.liftDelay) + lifted * 22, d: 260 }); lifted++; } if (v && (!s || s.c !== v)) { this.st.set(p, { c: v }); if (!quiet) this.anims.push({ k: 'drop', p, c: v, t: now + placed * (o.stagger || 0), d: 150 }); placed++; } }
      this.b = b.clone(); if (o.last !== undefined) this.last = o.last; if (o.sound !== false && !o.instant && root.GoSound) { if (placed) root.GoSound.stone(); if (lifted && placed) root.GoSound.take(lifted); } this.draw(); return { placed, lifted };
    }
    set(o) { for (const k of ['marks', 'zones', 'own', 'labels', 'nums', 'last', 'ghost', 'arrow', 'cross']) if (o[k] !== undefined) this[k] = o[k]; this.draw(); }
    draw() { if (this.raf || this.dead) return; this.raf = requestAnimationFrame(() => { this.raf = 0; this.paint(); }); }
    paintBase() {
      const d = this.dpr, c = this.cell * d, w = this.cv.width, h = this.cv.height, night = this.night, base = wood(w, h, 7 + this.n * 31, night), x = base.getContext('2d'), [x0, y0, x1, y1] = this.crop, n = this.n, m = this.m * c;
      const X = i => Math.round(m + (i - x0) * c) + 0.5, Y = i => Math.round(m + (i - y0) * c) + 0.5, lw = Math.max(1, c * 0.026), ink = night ? 'rgba(28,16,4,.92)' : 'rgba(44,27,8,.88)';
      const l = x0 > 0 ? 0 : X(0), r = x1 < n - 1 ? w : X(n - 1), t = y0 > 0 ? 0 : Y(0), u = y1 < n - 1 ? h : Y(n - 1); x.strokeStyle = ink; x.lineCap = 'butt';
      for (let i = x0; i <= x1; i++) { x.lineWidth = i === 0 || i === n - 1 ? lw * 1.9 : lw; x.beginPath(); x.moveTo(X(i), t - (y0 > 0 ? 0 : lw)); x.lineTo(X(i), u + (y1 < n - 1 ? 0 : lw)); x.stroke(); }
      for (let i = y0; i <= y1; i++) { x.lineWidth = i === 0 || i === n - 1 ? lw * 1.9 : lw; x.beginPath(); x.moveTo(l - (x0 > 0 ? 0 : lw), Y(i)); x.lineTo(r + (x1 < n - 1 ? 0 : lw), Y(i)); x.stroke(); }
      const hs = n === 9 ? [2, 4, 6] : n === 13 ? [3, 6, 9] : n === 19 ? [3, 9, 15] : n === 7 ? [3] : []; x.fillStyle = ink;
      for (const i of hs) for (const j of hs) { if (n === 9 && (i === 4) !== (j === 4)) continue; if (n === 13 && (i === 6) !== (j === 6)) continue; if (i >= x0 && i <= x1 && j >= y0 && j <= y1) { x.beginPath(); x.arc(X(i), Y(j), Math.max(2 * d, c * 0.095), 0, 7); x.fill(); } }
      if (this.o.coords !== false) { x.fillStyle = night ? 'rgba(28,16,4,.8)' : 'rgba(74,46,14,.82)'; x.font = `700 ${Math.max(9.5 * d, Math.min(13 * d, c * 0.3))}px "Zen Maru Gothic", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = x0; i <= x1; i++) x.fillText(Go.COLS[i], X(i), h - m * 0.3); for (let j = y0; j <= y1; j++) x.fillText(String(n - j), m * 0.3, Y(j)); }
      this.base = base;
    }
    paint() {
      if (!this.w) return; if (!this.base) this.paintBase(); const x = this.cv.getContext('2d'), d = this.dpr, c = this.cell * d, now = performance.now(), night = this.night, R = c * 0.476, sc = p => { const [a, b] = this.xy(p); return [a * d, b * d]; };
      const jig = p => [(hash(p * 13 + this.n) - 0.5) * c * 0.05, (hash(p * 29 + this.n) - 0.5) * c * 0.05]; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(this.base, 0, 0);
      const [x0, y0, x1, y1] = this.crop, vis = p => { const a = this.b.x(p), b = this.b.y(p); return a >= x0 && a <= x1 && b >= y0 && b <= y1; }; this.anims = this.anims.filter(a => now < a.t + a.d); const drops = new Map(this.anims.filter(a => a.k === 'drop').map(a => [a.p, a]));
      const mini = (p, col, k, al) => { const [a, b] = sc(p), s = stone(col, R * k, p % 8, night), sh = shade(R * k, night); x.globalAlpha = al * 0.6; x.drawImage(sh.cv, a - sh.R + R * k * 0.1, b - sh.R + R * k * 0.16); x.globalAlpha = al; x.drawImage(s.cv, a - s.R, b - s.R); x.globalAlpha = 1; };
      if (this.zones) for (const [p, z] of this.zones) if (vis(p) && !this.st.has(p)) mini(p, z, 0.42, 0.92);
      if (this.own) for (const p of this.b.points()) { const o = this.own[p]; if (Math.abs(o) < 0.12 || !vis(p)) continue; const s = this.st.get(p); if (s && (s.c === 1) === (o > 0)) continue; if (!s) mini(p, o > 0 ? 1 : 2, 0.16 + 0.26 * Math.abs(o), 0.35 + 0.55 * Math.abs(o)); }
      if (this.labels) for (const [p, t] of this.labels) if (vis(p) && !this.st.has(p)) { const [a, b] = sc(p), g = x.createRadialGradient(a, b, c * 0.2, a, b, c * 0.42), w = night ? '190,143,80' : '228,186,114'; g.addColorStop(0, `rgba(${w},1)`); g.addColorStop(0.7, `rgba(${w},.96)`); g.addColorStop(1, `rgba(${w},0)`); x.fillStyle = g; x.fillRect(a - c / 2, b - c / 2, c, c); x.fillStyle = '#2a1a08'; x.font = `900 ${c * 0.5}px "Zen Maru Gothic", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, a, b + c * 0.03); }
      const sh = shade(R, night), order = [...this.st.keys()].filter(vis);
      for (const p of order) { const a = drops.get(p), k = a ? Math.max(0, Math.min(1, (now - a.t) / a.d)) : 1; if (a && now < a.t) continue; const [u, v] = sc(p), [i, j] = jig(p), lift = (1 - k) * c * 0.3; x.globalAlpha = 0.35 + 0.65 * k; x.drawImage(sh.cv, u + i - sh.R + R * 0.1 + lift * 0.7, v + j - sh.R + R * 0.17 + lift); }
      x.globalAlpha = 1;
      for (const p of order) { const s = this.st.get(p), a = drops.get(p), k = a ? Math.max(0, Math.min(1, (now - a.t) / a.d)) : 1; if (a && now < a.t) continue; const [u, v] = sc(p), [i, j] = jig(p), e = 1 - Math.pow(1 - k, 3), r = s.c === 1 ? R : R * 0.985, q = stone(s.c, r, p % 11, night), z = 1 + (1 - e) * 0.16, D = q.R * 2 * z; const dead = this.own && Math.abs(this.own[p]) > 0.3 && (s.c === 1) !== (this.own[p] > 0); x.globalAlpha = (a ? Math.min(1, k * 2.4) : 1) * (dead ? 0.5 : 1); x.drawImage(q.cv, u + i - D / 2, v + j - D / 2, D, D); x.globalAlpha = 1; if (dead) mini(p, s.c === 1 ? 2 : 1, 0.34, 0.95); }
      for (const a of this.anims) if (a.k === 'lift' && vis(a.p)) { const k = Math.max(0, Math.min(1, (now - a.t) / a.d)), [u, v] = sc(a.p), q = stone(a.c, R, a.p % 11, night), D = q.R * 2 * (1 + k * 0.22); x.globalAlpha = 1 - k; x.drawImage(q.cv, u - D / 2, v - D / 2 - k * c * 0.5, D, D); x.globalAlpha = 1; }
      const g = this.ghost || (this.enabled && (this.aim || this.hover) && !this.st.has(this.aim || this.hover) ? { p: this.aim || this.hover, c: this.turn } : null);
      if (g && g.p && vis(g.p)) { const [u, v] = sc(g.p), q = stone(g.c, R, 3, night); x.globalAlpha = this.aim || this.cross ? 0.8 : 0.5; x.drawImage(q.cv, u - q.R, v - q.R); x.globalAlpha = 1; }
      if ((this.aim || this.cross) && vis(this.aim || this.cross)) { const [u, v] = sc(this.aim || this.cross), k = R * 1.15; x.strokeStyle = INK; x.globalAlpha = 0.7; x.lineWidth = d * 1.4; x.beginPath(); x.moveTo(0, v); x.lineTo(u - k, v); x.moveTo(u + k, v); x.lineTo(this.cv.width, v); x.moveTo(u, 0); x.lineTo(u, v - k); x.moveTo(u, v + k); x.lineTo(u, this.cv.height); x.stroke(); x.globalAlpha = 1; }
      if (this.last && this.st.has(this.last) && vis(this.last) && !(this.nums && this.nums.has(this.last)) && !this.marks.has(this.last)) { const [u, v] = sc(this.last), [i, j] = jig(this.last); x.beginPath(); x.arc(u + i, v + j, R * 0.3, 0, 7); x.fillStyle = INK; x.globalAlpha = 0.92; x.fill(); x.globalAlpha = 1; }
      if (this.nums) { x.textAlign = 'center'; x.textBaseline = 'middle'; for (const [p, t] of this.nums) if (this.st.has(p) && vis(p)) { const [u, v] = sc(p), [i, j] = jig(p); x.font = `700 ${c * (String(t).length > 1 ? 0.42 : 0.5)}px "Zen Maru Gothic", sans-serif`; x.fillStyle = this.st.get(p).c === 1 ? '#fff' : '#1c1a17'; x.fillText(t, u + i, v + j + c * 0.02); } }
      if (this.arrow) { const [p, q] = this.arrow, [a, b] = sc(p), [e, f] = sc(q), L = Math.hypot(e - a, f - b), ux = (e - a) / L, uy = (f - b) / L; x.strokeStyle = x.fillStyle = INK; x.lineWidth = c * 0.09; x.lineCap = 'round'; x.beginPath(); x.moveTo(a + ux * c * 0.5, b + uy * c * 0.5); x.lineTo(e - ux * c * 0.35, f - uy * c * 0.35); x.stroke(); x.beginPath(); x.moveTo(e, f); x.lineTo(e - ux * c * 0.4 + uy * c * 0.2, f - uy * c * 0.4 - ux * c * 0.2); x.lineTo(e - ux * c * 0.4 - uy * c * 0.2, f - uy * c * 0.4 + ux * c * 0.2); x.fill(); }
      for (const [p, m] of this.marks) {
        if (!vis(p)) continue; const [u0, v0] = sc(p), on = this.st.has(p), [i, j] = on ? jig(p) : [0, 0], u = u0 + i, v = v0 + j, w = Math.max(1.6 * d, c * 0.068), t = m.t;
        if (t === 'lib') { x.beginPath(); x.arc(u, v, c * 0.2, 0, 7); x.fillStyle = 'rgba(255,255,255,.78)'; x.fill(); x.lineWidth = Math.max(1.2 * d, c * 0.045); x.strokeStyle = m.c === 1 ? '#1d1e1f' : '#a4722e'; x.stroke(); }
        else if (t === 'dot') { x.beginPath(); x.arc(u, v, c * 0.15, 0, 7); x.fillStyle = INK; x.fill(); }
        else if (t === 'x') inkX(x, u, v, c * 0.22, w * 1.25, INK, p);
        else if (t === 'ring' || t === 'danger') inkRing(x, u, v, c * 0.55, w * 1.1, INK, p);
        else if (t === 'note') inkRing(x, u, v, c * 0.55, w, night ? '#9cc4ee' : BLUE, p);
        else if (t === 'better') { if (!on) { const q = stone(m.c || this.turn, R, 3, night); x.globalAlpha = 0.45; x.drawImage(q.cv, u - q.R, v - q.R); x.globalAlpha = 1; } inkRing(x, u, v, c * 0.36, w * 1.2, INK, p + 5); }
        else if (t === 'sq') { x.strokeStyle = on && this.st.get(p).c === 1 ? '#fff' : '#1c1a17'; x.lineWidth = w; x.strokeRect(u - c * 0.17, v - c * 0.17, c * 0.34, c * 0.34); }
      }
      if (this.keys && this.enabled) { const [u, v] = sc(this.cur); x.strokeStyle = INK; x.lineWidth = 2.5 * d; x.strokeRect(u - c * 0.5, v - c * 0.5, c, c); }
      if (this.anims.length) this.draw();
    }
  }
  root.GoBoard = { BoardView, stone, shade, wood, inkRing, inkX, hash, INK, BLUE };
})(self);
