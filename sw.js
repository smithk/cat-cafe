// Lets the game open without internet.
// Each version is stored whole under its own name, so versions never get mixed.
// Raise VERSION with every release (same number as src/version.js).
const VERSION = '0.4.0';
const CACHE = `cat-cafe-${VERSION}`;
const FILES = [
  './', 'style.css', 'manifest.webmanifest',
  'src/main.js', 'src/version.js', 'src/draw.js', 'src/draw-cat.js', 'src/light.js', 'src/sound.js', 'src/storage.js',
  'src/sim/cafe.js', 'src/sim/cats.js', 'src/sim/content.js', 'src/sim/tail.js',
  'data/cats.json', 'data/objects.json',
  'assets/room/room.webp', 'assets/room/day.webp', 'assets/room/night.webp', 'assets/room/pendant.png',
  'assets/icons/icon-180.png', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
    const { objects } = await (await cache.match('data/objects.json')).json();
    await cache.addAll(objects.map((o) => new Request(`assets/objects/${o.picture}`, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('cat-cafe-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // The files the kids edit are checked for changes first; the stored copy is the backup.
    if (/\/(data|assets)\//.test(url.pathname)) {
      try {
        const fresh = await fetch(event.request, { cache: 'no-cache', signal: AbortSignal.timeout(4000) });
        if (fresh.ok) { await cache.put(event.request, fresh.clone()); return fresh; }
      } catch { /* offline or slow */ }
    }
    return (await cache.match(event.request, { ignoreSearch: true })) ?? fetch(event.request);
  })());
});
