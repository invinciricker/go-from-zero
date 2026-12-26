/* lang.js: which language the app speaks, and how a sentence gets from the code to the screen.
   Fixed words: the English text is its own key, T('Take back') looks it up in the current language.
   The coach sends what it means, not the words: {k: 'capture.you', a: {n: 2, p: 'D4'}}. coach-en.js and coach-fr.js turn that
   into a sentence, so a game can be read back later in the other language. */
(function (root) {
  'use strict';
  /* this is the first script on the page, so it can notice when one of the others doesn't arrive. start.js, the last one, then deals with it, and is asked for again if it is the one that's missing */
  let asked = 0; if (root.document) addEventListener('error', e => { const s = e.target; if (!s || s.tagName !== 'SCRIPT') return; if (!/start\.js/.test(s.src)) { root.lost = s.src; return; } if (asked++ < 3) setTimeout(() => { const n = document.createElement('script'); n.src = s.src; document.body.append(n); }, 700 * asked); }, true);
  const packs = {}, subs = new Set(), missing = new Set(), made = new Set();   // made: finished sentences, so the checks don't take them for untranslated ones
  const L = { cur: 'en', packs, missing, codes: ['en', 'fr'] };
  L.add = (code, part, o) => { const p = packs[code] = packs[code] || { ui: {}, coach: {} }; p[part] = Object.assign(p[part] || {}, o); };
  L.set = code => { if (!packs[code] || code === L.cur) return; L.cur = code; if (root.document) root.document.documentElement.lang = code; subs.forEach(f => f(code)); };
  L.on = f => { subs.add(f); return () => subs.delete(f); };
  /* what to start with, before anybody has chosen */
  L.guess = () => { const n = root.navigator; return n && /^fr/i.test((n.languages && n.languages[0]) || n.language || '') ? 'fr' : 'en'; };
  const known = k => { const u = packs[L.cur] && packs[L.cur].ui; return u && Object.prototype.hasOwnProperty.call(u, k) ? u[k] : undefined; };
  const fill = (s, a) => s.replace(/\{(\d)\}/g, (m, i) => a[i] === undefined ? m : a[i]);
  /* T('Take back'), T('{0} of {1} done', 3, 35) */
  const T = L.t = (k, ...a) => { let v = known(k); if (v === undefined) { if (L.debug && L.cur !== 'en' && /[a-z]{2}/i.test(k)) missing.add(k); v = k; } const s = typeof v === 'function' ? v(...a) : a.length ? fill(v, a) : v; if (L.debug) made.add(s); return s; };   // a function where a plural needs one
  /* one thing or several: T.n(3, '1 point', '{0} points') */
  T.n = (n, one, many, ...a) => Math.abs(n) === 1 || (n === 0 && L.cur === 'fr') ? T(one, n, ...a) : T(many, n, ...a);
  /* the same for text that may or may not be one of ours */
  L.maybe = s => { const v = known(s); if (v === undefined && L.debug && L.cur !== 'en' && /[a-z]{2}/i.test(s) && !made.has(s)) missing.add(s); return typeof v === 'string' ? v : s; };
  /* a sentence of the coach. voice: nothing = the opponent talks to the learner ("my stone", "your stone");
     {W: 2} = there is no opponent, only a colour ("White's stone", "your stone"); {c: 1} = about two people, Black having just moved. */
  L.coach = (m, voice) => { if (m === null || m === undefined) return ''; if (typeof m === 'string') return m; const p = packs[L.cur] || packs.en, f = p.coach[m.k] || packs.en.coach[m.k]; if (!f) return m.k; const v = Array.isArray(f) ? f[(m.v || 0) % f.length] : f, s = typeof v === 'function' ? v(m.a || {}, x => L.coach(x)) : v; return p.voice ? p.voice(s, voice) : s; };
  /* quotation marks, apostrophes and the spaces French wants */
  L.curly = t => { const f = (packs[L.cur] || {}).curly || packs.en.curly; return f(t); };
  L.num = x => L.cur === 'fr' ? String(x).replace('.', ',') : String(x);
  L.add('en', 'ui', {}); L.add('en', 'coach', {}); packs.en.name = 'English'; packs.en.curly = t => t.replace(/(^|[\s(\[“])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s(\[“])'/g, '$1‘').replace(/'/g, '’');
  root.Lang = L; root.T = T; if (typeof module !== 'undefined' && module.exports) module.exports = L;
})(typeof self !== 'undefined' ? self : globalThis);
