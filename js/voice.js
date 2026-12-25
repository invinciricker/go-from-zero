/* voice.js: reads captions aloud when asked, in the language of the moment. Uses the voice of the Android app or of the page around it if there is one, else the browser's. */
(function (root) {
  'use strict';
  let t = null, tried = null; const V = {};
  /* points are spelt out ("D 4"), and in French a dash or a colon is only a pause */
  const clean = s => s.replace(/…/g, ',').replace(/[«»“”]/g, '').replace(/\u00a0/g, ' ').replace(/\b([A-HJ-T])(\d{1,2})\b/g, '$1 $2');
  V.prepare = () => tried || (tried = (async () => { try { t = root.Phone ? Phone.voice : root.claude && root.claude.use ? await Promise.race([root.claude.use('tts'), new Promise(r => setTimeout(() => r(null), 2500))]) : null; } catch (e) { t = null; } return !!t || 'speechSynthesis' in root; })());
  const best = lang => { const vs = speechSynthesis.getVoices().filter(v => v.lang.slice(0, 2).toLowerCase() === lang); return vs.find(v => /natural|premium|enhanced|siri/i.test(v.name)) || vs.find(v => /google/i.test(v.name)) || vs.find(v => v.default) || vs[0] || null; };
  V.say = async text => {
    V.stop(); const my = V.turn = {}, lang = Lang.cur; await V.prepare(); if (V.turn !== my) return false;
    if (t) { try { await t.speak(clean(text), { language: lang }); return true; } catch (e) { if (e && e.code !== 'not_granted' && e.code !== 'rate_limited') return false; t = null; } }
    if (!('speechSynthesis' in root)) return false;
    return new Promise(ok => { const u = new SpeechSynthesisUtterance(clean(text)); u.voice = best(lang); u.lang = u.voice ? u.voice.lang : lang === 'fr' ? 'fr-FR' : 'en-GB'; u.rate = 0.98; const end = v => { clearTimeout(g); ok(v); }, g = setTimeout(() => end(false), 1500 + text.length * 110); u.onend = () => end(true); u.onerror = () => end(false); speechSynthesis.speak(u); });
  };
  V.stop = () => { V.turn = null; try { if (t) t.stop(); } catch (e) { /* nothing was playing */ } if ('speechSynthesis' in root) speechSynthesis.cancel(); };
  if ('speechSynthesis' in root) speechSynthesis.getVoices();   // some browsers only load the list when asked
  root.Voice = V;
})(self);
