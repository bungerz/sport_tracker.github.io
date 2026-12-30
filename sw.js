// Cairn, service worker
// Réseau d'abord pour les fichiers de l'app (mises à jour immédiates),
// cache en secours (fonctionnement 100 % hors-ligne).
const CACHE = 'cairn-v2';
// La page n'est gardée que sous './' : certains hébergeurs redirigent index.html,
// et une réponse redirigée ne peut pas ouvrir l'app.
const ASSETS = [
  './',
  './styles.css',
  './manifest.json',
  './icon.svg',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png',
  './fonts/barlow-500.woff2',
  './fonts/barlow-700.woff2',
  './fonts/barlow-condensed-600.woff2',
  './js/app.js',
  './js/calendar.js',
  './js/engine.js',
  './js/figures.js',
  './js/guides.js',
  './js/i18n.js',
  './js/lib.js',
  './js/map.js',
  './js/moves.js',
  './js/route.js',
  './js/session.js',
  './js/store.js',
  './js/views.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // Uniquement nos propres fichiers en GET
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && !res.redirected) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./') : undefined))
      )
  );
});
