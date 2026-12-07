// ChesSenne: eenvoudige service worker. Na het eerste bezoek werkt alles offline.
// Verhoog VERSIE bij elke nieuwe oplevering, dan haalt de app de nieuwe bestanden op.
const VERSIE = 'chessenne-v21';
const KERN = [
  './', 'index.html', 'kamp.html', 'potje.html', 'spel.html', 'js/minispel.js', 'content/spellen.json', 'css/hal.css', 'css/kamp.css', 'js/speelhal.js', 'js/potje.js', 'js/ladder.js', 'js/motor.js', 'js/motor-worker.js', 'missie.html', 'instellingen.html', 'css/app.css',
  'js/algemeen.js', 'js/instellingen.js', 'js/bord.js', 'js/feest.js', 'js/generatoren.js', 'js/analyse.js', 'js/missie.js', 'js/promotie.js', 'js/hulp.js', 'js/regels.js', 'js/start.js', 'js/storm.js', 'js/tegenstander.js', 'js/voortgang.js',
  'vendor/chess.js', 'content/index.json', 'content/storm.json', 'content/level1/m01-bord.json', 'content/level1/m02-toren-loper.json', 'content/level1/m03-dame-koning-paard.json', 'content/level1/m04-aanvallen.json', 'content/level1/m05-pion.json', 'content/level1/m06-verdedigen.json', 'content/level1/m07-ongedekt.json', 'content/level1/m08-schaak.json', 'content/level1/m09-mat.json', 'content/level1/m10-mat-in-een.json', 'content/level1/m11-rokade.json', 'content/level1/m12-ruilen.json', 'content/level1/m13-tweevoudige-aanval.json', 'content/level1/m14-remise-pat.json', 'content/level1/m15-mat-met-dame.json', 'content/level1/m16-en-passant-notatie.json', 'content/level1/m17-kampioenstoets.json',
  'assets/logo/storm-logo.webp', 'assets/logo/favicon-32.png', 'assets/iconen.svg',
  'assets/fonts/figtree-latin-400-normal.woff2', 'assets/fonts/figtree-latin-500-normal.woff2', 'assets/fonts/figtree-latin-600-normal.woff2', 'assets/fonts/figtree-latin-700-normal.woff2', 'assets/fonts/figtree-latin-800-normal.woff2', 'assets/logo/storm.png', 'assets/logo/icoon-96-v2.png', 'assets/logo/icoon-192-v2.png',
  'assets/fonts/OpenDyslexic-Regular.woff', 'assets/fonts/OpenDyslexic-Bold.woff',
  'assets/fonts/atkinson-hyperlegible-latin-400-normal.woff2', 'assets/fonts/atkinson-hyperlegible-latin-700-normal.woff2',
  'assets/spel/bot-dame.webp', 'assets/spel/bot-grootmeester.webp', 'assets/spel/bot-koning.webp', 'assets/spel/bot-loper.webp', 'assets/spel/bot-paard.webp', 'assets/spel/bot-pion.webp', 'assets/spel/bot-toren.webp', 'assets/spel/rang-dame.webp', 'assets/spel/rang-grootmeester.webp', 'assets/spel/rang-koning.webp', 'assets/spel/rang-loper.webp', 'assets/spel/rang-paard.webp', 'assets/spel/rang-pion.webp', 'assets/spel/rang-toren.webp', 'assets/spel/speelhal-1100.webp', 'assets/spel/spel-koningsheuvel.webp', 'assets/spel/spel-damevangtpaard.webp', 'assets/spel/spel-jagenbewaken.webp', 'assets/spel/spel-koningsjacht.webp', 'assets/spel/spel-veldenbingo.webp', 'assets/spel/spel-pionnenoorlog.webp', 'assets/spel/spel-ridderjacht.webp', 'assets/spel/spel-vraatzucht.webp', 'assets/spel/storm-denkt.webp', 'assets/spel/storm-juicht.webp', 'assets/spel/storm-mascotte.webp', 'assets/spel/storm-troost.webp', 'assets/spel/storm-wijst.webp', 'assets/spel/trofee-brons.webp', 'assets/spel/trofee-goud.webp', 'assets/spel/trofee-zilver.webp',
  ...['w', 'b'].flatMap((k) => ['P', 'N', 'B', 'R', 'Q', 'K'].map((s) => `assets/stukken/${k}${s}.svg`)),
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSIE).then((c) => c.addAll(KERN)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSIE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Met internet altijd eerst de nieuwste versie (pagina's, stijl, code en oefeningen).
// Zonder internet de bewaarde versie. Afbeeldingen en lettertypes komen uit de cache: die veranderen zelden.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const bewaar = (r) => { if (r && r.ok) { const k = r.clone(); caches.open(VERSIE).then((c) => c.put(e.request, k)); } return r; };
  if (url.pathname.includes('/assets/')) {
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then(bewaar)));
    return;
  }
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(bewaar).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
