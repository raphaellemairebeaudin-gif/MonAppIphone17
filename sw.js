
const CACHE = 'mon-app-safearea-v301';
const SHELL = [
 'assets/dark-ascension/gym/ambient.svg',
 'assets/dark-ascension/gym/hero.webp',
 'assets/dark-ascension/gym/tile.svg',
 'assets/dark-ascension/gym/session.svg',
 'assets/dark-ascension/gym/history.svg',
 'assets/dark-ascension/gym/progress.svg',
 'assets/dark-ascension/gym/supplements.svg',
 'assets/dark-ascension/navigation/stone.svg', 'assets/dark-ascension/navigation/brush.svg',
 'assets/dark-ascension/home/background.webp',
 'assets/dark-ascension/home/tasks.webp',
 'assets/dark-ascension/home/training.webp',
 'assets/dark-ascension/home/supplements.webp',
 'src/features/tasks/view.js?v=273',
  './', 'index.html', 'manifest.json', 'styles/tokens.css?v=273', 'styles/base.css', 'styles/base.css?v=273', 'src/core/config.js?v=246', 'src/core/db.js?v=246', 'src/core/ui.js?v=246', 'src/app.js?v=301',
  'src/features/training/view.js?v=281', 'src/features/notes/view.js?v=276', 'src/features/budget/view.js?v=281', 'src/features/budget/investments-salary.js?v=246', 'src/features/budget/banks.js?v=246', 'src/features/supplements/view.js?v=252', 'src/features/home/view.js?v=285', 'src/features/home/widgets.js?v=246', 'src/features/home/layout.js?v=246', 'src/features/home/widget-face.js?v=246', 'src/features/home/drag.js?v=246', 'src/features/home/gallery.js?v=246', 'styles/home.css', 'styles/home.css?v=276', 'styles/forge.css?v=301', 'src/features/settings/view.js?v=301',
  'assets/dark-ascension/home-clean.svg', 'assets/dark-ascension/gym-clean.svg', 'assets/dark-ascension/organisation-clean.svg', 'assets/dark-ascension/budget-clean.svg', 'assets/dark-ascension/stone.svg', 'assets/dark-ascension/landscape.svg', 'assets/dark-ascension/temple.svg', 'assets/dark-ascension/supplement.svg', 'assets/dark-ascension/reference-home.webp', 'assets/dark-ascension/reference-gym.webp', 'assets/dark-ascension/reference-organisation.webp', 'assets/dark-ascension/reference-budget.webp', 'assets/dark-ascension/reference-landscape.webp', 'assets/dark-ascension/reference-temple.webp', 'assets/dark-ascension/reference-training.webp', 'assets/dark-ascension/reference-supplement.webp', 'assets/dark-ascension/nav-home.svg', 'assets/dark-ascension/nav-gym.svg', 'assets/dark-ascension/nav-organisation.svg', 'assets/dark-ascension/nav-budget.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      await Promise.all(
        SHELL.map(async (url) => {
          const res = await fetch(url, { cache: 'no-store' });
          if (!res || !res.ok) throw new Error('Ressource manquante : '+url);
          await cache.put(url, res);
        })
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('mon-app-') && k !== CACHE).map((k) => caches.delete(k))))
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
      if(!res.ok && sameOrigin){const cached=await cache.match(req);if(cached)return cached;}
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

self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.openWindow(new URL('./#/tasks',self.registration.scope).href));});
