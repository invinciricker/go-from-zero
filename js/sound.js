/* sound.js: stone on wood, made on the spot. Nothing is loaded. */
(function (root) {
  'use strict';
  let ctx = null, noise = null; const S = { on: true };
  function ac() { if (!S.on) return null; try { ctx = ctx || new (root.AudioContext || root.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return ctx.state === 'running' ? ctx : null; } catch (e) { return null; } }
  function hit(t, vol, pitch) {
    const c = ctx, out = c.createGain(); out.gain.value = vol; out.connect(c.destination);
    const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = noise; f.type = 'bandpass'; f.frequency.value = 2600 * pitch; f.Q.value = 0.9; g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.035); n.connect(f); f.connect(g); g.connect(out); n.start(t); n.stop(t + 0.05);
    for (const [hz, v, d] of [[410, 0.5, 0.075], [905, 0.26, 0.045], [1720, 0.12, 0.028]]) { const o = c.createOscillator(), k = c.createGain(); o.frequency.setValueAtTime(hz * pitch * 1.03, t); o.frequency.exponentialRampToValueAtTime(hz * pitch, t + 0.02); k.gain.setValueAtTime(v, t); k.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(k); k.connect(out); o.start(t); o.stop(t + d + 0.02); }
  }
  S.stone = () => { const c = ac(); if (c) hit(c.currentTime, 0.55, 0.96 + Math.random() * 0.08); };
  S.take = n => { const c = ac(); if (c) for (let i = 0; i < Math.min(n, 7); i++) hit(c.currentTime + 0.13 + i * 0.055 + Math.random() * 0.02, 0.16, 1.5 + Math.random() * 0.4); };
  S.wake = () => { ac(); };
  root.GoSound = S;
})(self);
