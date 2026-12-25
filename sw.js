// Keeps the app on the phone, so it opens at once and without a connection, and updates in one piece.
// VERSION and FILES are filled in by tools/build.mjs. A new version is what tells every phone that there is something new.
const VERSION = 'e3e0b537da', BOX = 'gofromzero-' + VERSION, FILES = ["css/fonts.css","css/pocket.css","css/site.css","data/puzzles.json","engine/net.json","icons/icon-192.png","./","js/app.js","js/board.js","js/brain.js","js/coach-en.js","js/coach-fr.js","js/coach.js","js/duo.js","js/engine.js","js/go-core.js","js/lang.js","js/lesson.js","js/lessons-fr.js","js/lessons.js","js/net.js","js/nn-wasm.js","js/path.js","js/phone.js","js/play.js","js/pocket.js","js/practice.js","js/race.js","js/scene.js","js/sound.js","js/start.js","js/store.js","js/table.js","js/tactics.js","js/ui.js","js/voice.js","js/words-fr.js","js/worker.js","manifest.webmanifest"], HOME = new URL('./', location).pathname;

addEventListener('install', e => e.waitUntil((async () => {
  const box = await caches.open(BOX); await box.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))); await skipWaiting();
})()));
/* other apps live at the same address, so only this app's own old copies are cleared */
addEventListener('activate', e => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('gofromzero-') && name !== BOX) await caches.delete(name); await clients.claim();
})()));
addEventListener('fetch', e => {
  const u = new URL(e.request.url), page = e.request.mode === 'navigate'; if (e.request.method !== 'GET' || u.origin !== location.origin || (page && u.pathname !== HOME && u.pathname !== HOME + 'index.html')) return;   // the download of the Android app has to come from the network
  e.respondWith((async () => { const box = await caches.open(BOX); return (page ? await box.match('./') : await box.match(e.request, { ignoreSearch: true })) || fetch(e.request); })());
});
