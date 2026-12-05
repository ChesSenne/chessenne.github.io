// ChesSenne: eenvoudige service worker. Na het eerste bezoek werkt alles offline.
// Verhoog VERSIE bij elke nieuwe oplevering, dan haalt de app de nieuwe bestanden op.
const VERSIE = 'chessenne-v10';
const KERN = [
  './', 'index.html', 'missie.html', 'instellingen.html', 'css/app.css',
  'js/algemeen.js', 'js/instellingen.js', 'js/bord.js', 'js/feest.js', 'js/generatoren.js', 'js/analyse.js', 'js/missie.js', 'js/regels.js', 'js/start.js', 'js/storm.js', 'js/tegenstander.js', 'js/voortgang.js',
  'vendor/chess.js', 'content/index.json', 'content/storm.json', 'content/level1/m01-bord.json', 'content/level1/m02-toren-loper.json', 'content/level1/m03-dame-koning-paard.json', 'content/level1/m04-aanvallen.json', 'content/level1/m05-pion.json', 'content/level1/m06-verdedigen.json', 'content/level1/m07-ongedekt.json', 'content/level1/m08-schaak.json',
  'assets/logo/logo.png', 'assets/iconen.svg',
  'assets/fonts/figtree-latin-400-normal.woff2', 'assets/fonts/figtree-latin-500-normal.woff2', 'assets/fonts/figtree-latin-600-normal.woff2', 'assets/fonts/figtree-latin-700-normal.woff2', 'assets/fonts/figtree-latin-800-normal.woff2', 'assets/logo/storm.png', 'assets/logo/icoon-96.png', 'assets/logo/icoon-192.png',
  'assets/fonts/OpenDyslexic-Regular.woff', 'assets/fonts/OpenDyslexic-Bold.woff',
  'assets/fonts/atkinson-hyperlegible-latin-400-normal.woff2', 'assets/fonts/atkinson-hyperlegible-latin-700-normal.woff2',
  ...['w', 'b'].flatMap((k) => ['P', 'N', 'B', 'R', 'Q', 'K'].map((s) => `assets/stukken/${k}${s}.svg`)),
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSIE).then((c) => c.addAll(KERN)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSIE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Inhoud (JSON) eerst van het net, zodat nieuwe oefeningen meteen zichtbaar zijn. De rest eerst uit de cache.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/content/')) {
    e.respondWith(fetch(e.request).then((r) => { const k = r.clone(); caches.open(VERSIE).then((c) => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((r) => {
    const k = r.clone(); caches.open(VERSIE).then((c) => c.put(e.request, k)); return r;
  })));
});
