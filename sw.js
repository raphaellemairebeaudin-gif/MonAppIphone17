
const CACHE = 'mon-app-safearea-v209';
const SHELL = [
  './', 'index.html', 'manifest.json', 'styles/base.css', 'styles/base.css?v=209', 'src/core/config.js', 'src/core/db.js', 'src/core/ui.js', 'src/app.js', 'src/app.js?v=209',
  'src/features/training/view.js', 'src/features/notes/view.js', 'src/features/budget/view.js', 'src/features/budget/investments-salary.js', 'src/features/budget/banks.js', 'src/features/supplements/view.js', 'src/features/home/view.js', 'src/features/home/widgets.js', 'src/features/home/layout.js', 'src/features/home/widget-face.js', 'src/features/home/drag.js', 'src/features/home/gallery.js', 'styles/home.css', 'styles/home.css?v=209', 'src/features/settings/view.js',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      await Promise.all(
        SHELL.map(async (url) => {
          const res = await fetch(url, { cache: 'no-store' });
          if (res && res.status === 200) await cache.put(url, res);
        })
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Les fichiers statiques sont préchargés à l'installation et servis localement.
// Les pages de navigation restent réseau d'abord pour récupérer les nouvelles versions.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  // Explicit refresh requests bypass the service worker and its cache.
  if (sameOrigin && url.searchParams.has('_refresh')) return;
  const cdn = url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'esm.sh';
  if (!sameOrigin && !cdn) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (sameOrigin && req.mode !== 'navigate' && !/\.(?:js|css|html)$/.test(url.pathname)) {
      const cached = await cache.match(req);
      if (cached) return cached;
    }
    try {
      const res = await fetch(req, sameOrigin ? {cache:'no-store'} : undefined);
      if (res.ok && (sameOrigin || cdn)) {
        e.waitUntil(cache.put(req, res.clone()).catch(() => {}));
      }
      return res;
    } catch (_) {
      const cached = await cache.match(req);
      if (cached) return cached;
      if (sameOrigin && req.mode === 'navigate') {
        const fallback = await cache.match('index.html');
        if (fallback) return fallback;
      }
      return new Response('Ressource indisponible', { status: 503 });
    }
  })());
});
