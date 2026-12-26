/* start.js: the last script. On a bad connection a piece can get lost on the way; then the page fetches itself again, a few times at most. */
(function (root) {
  'use strict';
  const whole = root.App && root.Lang && !root.lost && [...document.querySelectorAll('link[rel=stylesheet]')].every(l => { try { return l.sheet.cssRules.length > 2; } catch (e) { return false; } }), KEY = 'gofromzero.again'; let n = 9;
  if (whole || root.claude) { try { sessionStorage.removeItem(KEY); } catch (e) { /* nothing was kept */ } App.start(); return; }
  try { n = +sessionStorage.getItem(KEY) || 0; sessionStorage.setItem(KEY, n + 1); } catch (e) { /* can't count, so don't start going round in circles */ }
  if (n < 3) { setTimeout(() => location.reload(), 500 + n * 1200); return; }
  try { sessionStorage.removeItem(KEY); } catch (e) { /* nothing was kept */ }
  const fr = /^fr/i.test(navigator.language || ''), p = document.createElement('p'); p.textContent = fr ? "Il manque un morceau de l'appli, sans doute \u00e0 cause de la connexion. Recharge la page dans un moment." : "Part of the app didn't arrive, probably because of the connection. Reload the page in a moment."; const m = document.getElementById('app'); m.textContent = ''; m.append(p);
})(self);
