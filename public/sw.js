// Public Piano Map — Offline-First PWA Service Worker
// Caches the app shell + 9,377-piano baseline dataset so pianists can search
// and read exact station/exit directions even underground in subways or MRT.

const CACHE_VERSION = 'ppm-v3';
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const DATA_CACHE = `${CACHE_VERSION}-data`;

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icon-192.png',
  './data/pianos-base.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_ASSETS).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => !k.startsWith(CACHE_VERSION))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never intercept cross-origin map tile streams or Photon geocoding
  const isSameOrigin = url.origin === self.location.origin;
  const isApiDelta = url.pathname.endsWith('/api/pianos/delta');
  const isApiPhoto = url.pathname.includes('/api/photos/');

  // 1. Uploaded piano photos: Cache-First (immutable 1-year)
  if (isApiPhoto) {
    event.respondWith(
      caches.open(DATA_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const fresh = await fetch(req);
        if (fresh.ok) cache.put(req, fresh.clone());
        return fresh;
      })
    );
    return;
  }

  // 2. Live D1 delta API: Network-First with offline fallback to last synced delta
  if (isApiDelta) {
    event.respondWith(
      caches.open(DATA_CACHE).then(async (cache) => {
        try {
          const fresh = await fetch(req);
          if (fresh.ok) cache.put(req, fresh.clone());
          return fresh;
        } catch {
          const hit = await cache.match(req);
          return (
            hit ||
            new Response(JSON.stringify({ version: 'offline', count: 0, pianos: [] }), {
              headers: { 'Content-Type': 'application/json' },
            })
          );
        }
      })
    );
    return;
  }

  if (!isSameOrigin) return;

  // 3. HTML navigation: Network-First with ETag revalidation (avoids 10-min stale GitHub Pages cache)
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((fresh) => {
          if (fresh.ok) {
            const copy = fresh.clone();
            caches.open(SHELL_CACHE).then((c) => c.put('./index.html', copy));
          }
          return fresh;
        })
        .catch(async () => {
          const cache = await caches.open(SHELL_CACHE);
          return (await cache.match('./index.html')) || (await cache.match('./'));
        })
    );
    return;
  }

  // 4. Static assets & 9,377-piano baseline JSON: Stale-While-Revalidate
  event.respondWith(
    caches.open(SHELL_CACHE).then(async (cache) => {
      const cached = await cache.match(req);
      const networkPromise = fetch(req)
        .then((fresh) => {
          if (fresh.ok) cache.put(req, fresh.clone());
          return fresh;
        })
        .catch(() => cached);

      return cached || networkPromise;
    })
  );
});
