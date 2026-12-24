importScripts('./famous.js', './folk.js');
const namePrefix = `maoxuan:${self.registration.scope}:`;
const cacheName = `${namePrefix}20`;
const illustrations = new Set([...famousQuotes, ...folkQuotes].map((quote) => quote[5]));
const files = [
  './',
  'index.html',
  'style.css',
  'poster.css',
  'calendar.js',
  'app.js',
  'quotes.js',
  'famous.js',
  'folk.js',
  'manifest.webmanifest',
  'folk-192.png',
  'folk-512.png',
  'brush.woff2',
  'serif.woff2',
  'paper.webp',
  'yanan.webp',
  ...Object.keys(folkWaves).map((wave) => `art/${wave}.webp`),
  ...Array.from(illustrations, (art) => [`art/${art}.webp`, `art/${art}-tall.webp`]).flat(),
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(files)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(namePrefix) && key !== cacheName)
            .map((key) => caches.delete(key)),
        ),
      ),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.url.startsWith(`${self.registration.scope}art/`)) {
    event.respondWith(
      caches.match(request, { cacheName }).then((image) => image || fetch(request)),
    );
    return;
  }
  event.respondWith(
    fetch(request).catch(() => caches.match(request, { cacheName, ignoreSearch: true })),
  );
});
