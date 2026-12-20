const CACHE_NAME = 'old-hickory-v5';
const TILE_CACHE = 'old-hickory-tiles-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== TILE_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);

  // Cache viewed Esri satellite tiles & USGS NHD shoreline water masks for offline coves
  if (url.hostname === 'server.arcgisonline.com' || url.hostname === 'hydro.nationalmap.gov') {
    e.respondWith(
      caches.open(TILE_CACHE).then((cache) =>
        cache.match(e.request).then((cached) => {
          const net = fetch(e.request)
            .then((resp) => {
              if (resp && (resp.status === 200 || resp.type === 'opaque')) {
                cache.put(e.request, resp.clone()).catch(() => {});
              }
              return resp;
            })
            .catch(() => cached);
          return cached || net;
        })
      )
    );
    return;
  }

  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request).then((cached) =>
      fetch(e.request)
        .then((resp) => {
          if (resp && resp.status === 200) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(e.request, copy));
          }
          return resp;
        })
        .catch(() => cached || caches.match('./index.html'))
    )
  );
});
