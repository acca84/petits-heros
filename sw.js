const CACHE = 'petits-heros-v34';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './parental.js',
  './sorting.js',
  './sorting.css',
  './questions.js',
  './questions.css',
  './montessori.js',
  './montessori.css',
  './game2248.js',
  './gamebriques.js',
  './gamefrog.js',
  './gamemaps.js',
  './gamemaps.css',
  './tablette.js',
  './manifest.webmanifest',
  './icones/icon-192.png',
  './icones/icon-512.png',
  './icones/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // les réglages et le contenu du serveur passent toujours par le réseau
  const chemin = new URL(event.request.url).pathname;
  if (chemin.startsWith('/api/') || chemin === '/content.json') return;
  // page : le réseau d'abord, pour recevoir les mises à jour
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(event.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(event.request).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then((hit) => hit || fetch(event.request).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(event.request, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
