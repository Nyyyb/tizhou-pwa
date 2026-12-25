const VERSION = 'tizhou-web-2.1.3-import-scheme';
const APP_SHELL = ['./', './index.html', './app.js', './app.css', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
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
  // Never cache a user-supplied file, a POST or a third-party AI conversation.
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then(response => {
      if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
        const copy = response.clone(); caches.open(VERSION).then(cache => cache.put('./index.html', copy));
      }
      return response;
    }).catch(() => caches.match('./index.html')));
  } else {
    event.respondWith(caches.match(req).then(hit => hit || fetch(req).then(response => {
      if (response.ok) {
        const copy = response.clone(); caches.open(VERSION).then(cache => cache.put(req, copy));
      }
      return response;
    })));
  }
});
