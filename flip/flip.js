/* The way into the Android app. A link opens in the browser, but the app has a memory of its own, so this page hands the table over to it.
   It isn't among the files that are kept offline, so whoever opens it always gets the current one. */
(() => {
  'use strict';
  const code = (/^#table-([A-Za-z0-9_-]{20,64})$/.exec(location.hash) || [])[1] || '', home = new URL('../', location).href, play = home + (code ? '#table-' + code : '');
  if (!/Android/.test(navigator.userAgent)) { location.replace(play); return; }                      // the app is for Android; everywhere else you play on the page itself
  let lang = navigator.language || ''; try { lang = JSON.parse(localStorage.getItem('gofromzero.prefs')).lang || lang; } catch (e) { /* never played in this browser */ }
  const fr = /^fr/i.test(lang), missing = /[?&]get\b/.test(location.search), again = home + 'flip/?get' + location.hash;       // the phone comes back to this address when it doesn't find the app
  const app = `intent://${code ? 'table/' + code : 'go/path'}#Intent;scheme=gofromzero;package=io.github.invinciricker.gofromzero;S.browser_fallback_url=${encodeURIComponent(again)};end`;
  const W = fr ? { h: "Continuer dans l'appli", p: "L'appli et le widget connaîtront ta table, avec tout ce que tu as déjà fait. Si on te demande qui joue, touche ton nom.", open: "Ouvrir l'appli", none: "Je n'ai pas encore l'appli", web: 'Jouer dans le navigateur', h2: "L'appli n'est pas encore sur ce téléphone", p2: 'Télécharge-la et ouvre le fichier. Reviens ensuite ici pour ouvrir l\'appli avec ta table.', get: "Télécharger l'appli", help: "Aide pour l'installation" }
    : { h: 'Carry on in the app', p: "The app and the widget get your table, with everything you've done so far. If you're asked who's playing, tap your name.", open: 'Open the app', none: "I don't have the app yet", web: 'Play in the browser', h2: "The app isn't on this phone yet", p2: 'Download it and open the file. Then come back here to open the app with your table.', get: 'Download the app', help: 'Help with installing' };
  const el = (t, a, ...k) => { const n = Object.assign(document.createElement(t), a); n.append(...k.map(x => typeof x === 'string' ? x.replace(/'/g, '\u2019') : x)); return n; }, link = (href, text, cls, more) => el('a', Object.assign({ href, className: cls || '' }, more), text), apk = { download: 'go-from-zero.apk' };
  document.documentElement.lang = fr ? 'fr' : 'en'; const m = document.querySelector('main'); m.textContent = '';
  if (missing) m.append(el('h1', null, W.h2), el('p', null, W.p2), link(home + 'go-from-zero.apk', W.get, 'btn red', apk), link(app, W.open, 'btn plain'), el('div', { className: 'ways' }, link(home + '#widget', W.help), link(play, W.web)));
  else m.append(el('h1', null, W.h), el('p', null, W.p), link(app, W.open, 'btn red'), el('div', { className: 'ways' }, link(again, W.none), link(play, W.web)));
})();
