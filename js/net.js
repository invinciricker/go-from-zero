/* net.js: feeds a Go position to the neural network (KataGo g170, run by nn.wasm) and reads the answer.
   Input encoding follows KataGo's version-7 features: area scoring, simple ko, no suicide. */
(function (root) {
  'use strict';
  const Go = root.Go || require('./go-core.js');
  const { EMPTY, PASS, opp, area } = Go;
  const NIN = 22, NGL = 19;

  function halfToFloat(u16) {
    const n = u16.length, out = new Float32Array(n), t = new Uint32Array(out.buffer);
    for (let i = 0; i < n; i++) {
      const h = u16[i], s = (h & 0x8000) << 16; let e = (h >> 10) & 31, m = h & 1023;
      if (e === 0) { if (m === 0) { t[i] = s; continue; } e = 1; while (!(m & 1024)) { m <<= 1; e--; } m &= 1023; t[i] = s | ((e + 112) << 23) | (m << 13); }
      else t[i] = s | ((e + 112) << 23) | (m << 13);
    }
    return out;
  }

  const bytes = b64 => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  /* unpacks engine/net.json: rows[0] describes the layers, the rest is the weights in base64.
     'h' layers are half floats, 'q' layers are one scale per output channel followed by 8-bit values */
  function unpack(rows) {
    const m = rows[0], all = new Uint8Array(m.bytes); let o = 0; for (let i = 1; i < rows.length; i++) { const u = bytes(rows[i]); all.set(u, o); o += u.length; }
    const parts = []; let p = 0, n = 0;
    for (const L of m.layout) {
      if (L[0] === 'h') { const f = halfToFloat(new Uint16Array(all.slice(p, p + L[1] * 2).buffer)); p += L[1] * 2; parts.push(f); n += f.length; }
      else { const [, r, c] = L, sc = new Float32Array(all.slice(p, p + c * 4).buffer); p += c * 4; const q = new Int8Array(all.buffer, p, r * c), f = new Float32Array(r * c); p += r * c; for (let i = 0, k = 0; i < r; i++) for (let j = 0; j < c; j++, k++) f[k] = q[k] * sc[j]; parts.push(f); n += f.length; }
    }
    const f = new Float32Array(n); let k = 0; for (const x of parts) { f.set(x, k); k += x.length; } return { meta: m, weights: f };
  }

  class Net {
    static async open(rows, wasm) {
      const { meta, weights } = unpack(rows);
      try { return await Net.load(bytes(wasm.relaxed), meta, weights); } catch (e) { return Net.load(bytes(wasm.plain), meta, weights); }
    }
    static async load(wasmBytes, meta, weights) {   // weights: Float32Array or Uint16Array (half floats)
      const { instance } = await WebAssembly.instantiate(wasmBytes, {});
      const n = new Net(); n.x = instance.exports; const f = weights instanceof Float32Array ? weights : halfToFloat(weights);
      const p = n.x.alloc_bytes(f.length * 4); new Float32Array(n.x.memory.buffer, p, f.length).set(f);
      const k = n.x.alloc_bytes(meta.kinds.length * 4); new Int32Array(n.x.memory.buffer, k, meta.kinds.length).set(meta.kinds);
      const used = n.x.load_model(p, meta.kinds.length, meta.C, k, meta.v2n);
      if (used !== f.length) throw new Error('model size mismatch ' + used + ' ' + f.length);
      return n;
    }
    /* pos: {board, toMove, komi, moves:[{p,c}], prev:[board one move ago, board two moves ago]} */
    evaluate(pos, sym) {
      const b = pos.board, N = b.N, A = N * N, S = b.S, pla = pos.toMove, op = opp(pla), mem = this.x.memory.buffer;
      const f = new Float32Array(mem, this.x.p_in(), A * NIN), g = new Float32Array(mem, this.x.p_gl(), NGL); f.fill(0); g.fill(0);
      sym = sym || 0; const map = symMap(N, sym);         // map[i] = where point i goes in the network's view
      const at = p => map[(((p / S | 0) - 1) * N + p % S - 1)] * NIN;
      const c = b.c, done = new Uint8Array(c.length);
      const ladders = (bd, plane, moves) => {
        const seen = new Uint8Array(bd.c.length);
        for (let y = 1; y <= N; y++) for (let x = 1; x <= N; x++) {
          const p = y * S + x, v = bd.c[p]; if (v === EMPTY || seen[p]) continue;
          const ch = bd.chain(p); for (const s of ch.stones) seen[s] = 1;
          const L = ch.libs.length; if (L > 2) continue;
          const wm = []; const cap = L === 1 ? bd.ladder(p, true) : bd.ladder(p, false, wm);
          if (cap) { for (const s of ch.stones) f[at(s) + plane] = 1; if (moves && v === op && L > 1) for (const m of wm) f[at(m) + 17] = 1; }
        }
      };
      const ar = area(b);
      for (let y = 1; y <= N; y++) for (let x = 1; x <= N; x++) {
        const p = y * S + x, i = at(p), v = c[p]; f[i] = 1;
        if (v !== EMPTY && !done[p]) { const ch = b.chain(p), L = ch.libs.length; for (const s of ch.stones) { done[s] = 1; const j = at(s); f[j + (v === pla ? 1 : 2)] = 1; if (L <= 3) f[j + 2 + L] = 1; } }
        if (ar[p] === pla) f[i + 18] = 1; else if (ar[p] === op) f[i + 19] = 1;
      }
      if (b.ko > 0) f[at(b.ko) + 6] = 1;
      const mv = pos.moves || []; let used = 0;
      for (let k = 0; k < 5 && k < mv.length; k++) { const m = mv[mv.length - 1 - k]; if (m.c !== (k % 2 ? pla : op)) break; used++; if (m.p === PASS) g[k] = 1; else f[at(m.p) + 9 + k] = 1; }
      const p1 = used >= 1 && pos.prev && pos.prev[0] || b, p2 = used >= 2 && pos.prev && pos.prev[1] || p1;
      ladders(b, 14, true); ladders(p1, 15); ladders(p2, 16);
      const sk = pla === 2 ? pos.komi : -pos.komi; g[5] = sk / 20;
      g[14] = mv.length && mv[mv.length - 1].p === PASS ? 1 : 0;
      const even = A % 2 === 0, fl = even ? Math.floor(sk / 2) * 2 : Math.floor((sk - 1) / 2) * 2 + 1; let d = Math.min(2, Math.max(0, sk - fl));
      g[18] = d < 0.5 ? d : d < 1.5 ? 1 - d : d - 2;
      this.x.evaluate(N);
      const pol = new Float32Array(mem, this.x.p_pol(), A + 1), val = new Float32Array(mem, this.x.p_val(), 7), ow = new Float32Array(mem, this.x.p_own(), A);
      const policy = new Float32Array(c.length), own = new Float32Array(c.length); let mx = pol[A];
      const legal = []; for (let y = 1; y <= N; y++) for (let x = 1; x <= N; x++) { const p = y * S + x; const i = map[(y - 1) * N + x - 1]; own[p] = Math.tanh(ow[i]) * (pla === 1 ? 1 : -1); if (b.legal(p, pla)) { legal.push(p); if (pol[i] > mx) mx = pol[i]; } }
      let sum = policy[0] = Math.exp(pol[A] - mx); for (const p of legal) sum += policy[p] = Math.exp(pol[map[((p / S | 0) - 1) * N + p % S - 1]] - mx);
      policy[0] /= sum; for (const p of legal) policy[p] /= sum;
      const m = Math.max(val[0], val[1], val[2]), w = Math.exp(val[0] - m), l = Math.exp(val[1] - m), nr = Math.exp(val[2] - m), t = w + l + nr;
      const nrp = nr / t, sg = pla === 1 ? 1 : -1;
      // everything from Black's side: win chance, expected score, score lead
      return { policy, legal, own, win: pla === 1 ? (w + nr / 2) / t : (l + nr / 2) / t, lead: sg * val[5] * 20 * (1 - nrp), scoreMean: sg * val[3] * 20 * (1 - nrp), stdev: Math.log1p(Math.exp(val[4])) * 20, nr: nrp };
    }
  }
  const maps = {};
  function symMap(N, s) {
    const k = N * 8 + s; if (maps[k]) return maps[k]; const m = new Int16Array(N * N), n = N - 1;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = x, b = y; if (s & 1) a = n - a; if (s & 2) b = n - b; if (s & 4) { const t = a; a = b; b = t; } m[y * N + x] = b * N + a; }
    return maps[k] = m;
  }
  const api = { Net, symMap, halfToFloat, unpack };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; root.GoNet = api;
})(typeof self !== 'undefined' ? self : globalThis);
