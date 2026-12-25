const VERSION = 'tizhou-web-2.1.8-skip-mastered';
const APP_SHELL = ['./', './index.html', './app.js', './app.css', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png'];
const INDEX_URL = new URL('./index.html', self.location.href).href;

function serveAppShell() {
  return caches.match(INDEX_URL).then(cached => {
    if (cached) return cached;
    return fetch(INDEX_URL).then(response => {
      if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
        const copy = response.clone();
        caches.open(VERSION).then(cache => cache.put(INDEX_URL, copy));
      }
      return response;
    });
  });
}

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => Promise.all(APP_SHELL.map(path =>
        fetch(new Request(path, { cache: 'reload' }))
          .catch(() => fetch(path))
          .then(res => { if (res && res.ok) return cache.put(path, res); })
      )))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('tizhou-web-') && key !== VERSION).map(key => caches.delete(key)))),
    self.clients.claim(),
  ]));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('.shortcut')) return;
  // Network-first for app shell so online refreshes immediately pick up updates,
  // while falling back to the cached copy when offline.
  if (req.mode === 'navigate' || req.destination === 'document') {
    // AI shortcut x-callback-url responses carry long `result` payloads in the query string,
    // which exceed GitHub Pages' ~8KB Request-URI limit (HTTP 414 Error: URI Too Long).
    // Serve the clean app shell locally so window.location.search stays intact for app.js
    // without ever sending the long query string to the remote server.
    if (url.searchParams.has('aiCallback') || req.url.length > 2048) {
      event.respondWith(serveAppShell());
      return;
    }
    event.respondWith(fetch(req).then(response => {
      if (response.status === 414) return serveAppShell();
      if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
        const copy = response.clone(); caches.open(VERSION).then(cache => cache.put(INDEX_URL, copy));
      }
      return response;
    }).catch(() => serveAppShell()));
  } else {
    event.respondWith(fetch(req).then(response => {
      if (response.ok) {
        const copy = response.clone(); caches.open(VERSION).then(cache => cache.put(req, copy));
      }
      return response;
    }).catch(() => caches.match(req)));
  }
});
