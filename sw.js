/* Train Simulator Bangladesh — offline SW v13.
   Exact Space client build: atomic shell cache, no CDN runtime.
   Open once online, then the full game (3D included) plays offline. */
const VERSION = 'v13';
const SHELL_CACHE = 'train-shell-' + VERSION;
const SHELL = [
  './',
  './index.html',
  /* Exact Space bundle, split for upload limits; joined by space-shim.js. */
  './assets/bundle.1.txt?v=13',
  './assets/bundle.2.txt?v=13',
  './assets/bundle.3.txt?v=13',
  './assets/bundle.4.txt?v=13',
  './assets/bundle.5.txt?v=13',
  './assets/bundle.6.txt?v=13',
  './assets/index-c016tf6p.css',
  './js/space-shim.js?v=13',
  './manifest.webmanifest?v=13',
  './assets/logo.svg?v=13',
  /* PNGs are Vercel-only (text-only GitHub push cannot carry them), so
     they are optional: install must still succeed on GitHub Pages,
     where the logo falls back to logo.svg. */
  './assets/logo-eaamp13p.png',
  './assets/icon-192.png?v=13',
  './assets/icon-512.png?v=13',
  './assets/icon-maskable-512.png?v=13'
];
const OPTIONAL = SHELL.filter((u) => u.endsWith('.png') || u.includes('.png?'));
const CORE = SHELL.filter((u) => !OPTIONAL.includes(u));

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(SHELL_CACHE)
      .then((c) => c.addAll(CORE).then(() => Promise.allSettled(OPTIONAL.map((u) => c.add(u)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put('./index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html', { ignoreSearch: true }))
    );
    return;
  }

  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }))
  );
});
