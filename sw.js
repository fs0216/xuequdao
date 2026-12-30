const CACHE_NAME = 'math-adventure-v19';
const ASSETS = [
  './', './index.html', './practice.html',
  './css/game.css', './css/style.css', './css/visuals.css', './css/readability.css',
  './js/curriculum.js', './js/generators.js', './js/visuals.js', './js/game.js', './js/moregames.js', './js/altgames.js', './js/app.js',
  './assets/favicon.svg', './manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      return response;
    }).catch(() => caches.match('./index.html'))),
  );
});
