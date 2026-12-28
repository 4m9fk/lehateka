const root = new URL(self.registration.scope).pathname;
const prefix = root === '/' ? 'lehoteka-' : 'lehoteka:' + root + ':';
const cacheName = prefix + version;
const paths = assets.map((path) => (path === '/index.html' ? root : root + path.slice(1)));

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll(paths.map((path) => new Request(path, { cache: 'reload' })))),
  );
});

// Дожидаемся закрытия старых вкладок, чтобы не менять версию во время партии.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const path = url.pathname === root + 'index.html' ? root : url.pathname;
  if (!paths.includes(path)) return;
  event.respondWith(caches.match(path, { cacheName }).then((hit) => hit ?? fetch(request)));
});
