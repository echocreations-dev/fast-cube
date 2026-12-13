/**
 * Service worker for offline use.
 * Network first, cache as fallback, so a new deploy shows up at once when online.
 */
const CACHE_VERSION = 'fastcube-v38';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon-180.png',
  './screenshots/home-wide.png',
  './screenshots/trainer-narrow.png',
  './css/tokens.css',
  './css/layout.css',
  './css/navbar.css',
  './css/sidebar.css',
  './css/stage.css',
  './css/hud.css',
  './css/panel.css',
  './css/controls.css',
  './css/trainer.css',
  './css/responsive.css',
  './css/pwa.css',
  './css/theme.css',
  './js/main.js',
  './js/core/bus.js',
  './js/core/dom.js',
  './js/core/state.js',
  './js/core/storage.js',
  './js/core/notation.js',
  './js/core/solver.js',
  './js/core/cfopSolver.js',
  './js/core/solvePlan.js',
  './js/core/turns.js',
  './js/core/timer.js',
  './js/core/sound.js',
  './js/core/pwa.js',
  './js/actions/actions.js',
  './js/core/wcaRandomState.js',
  './js/workers/cubeSolver.worker.js',
  './js/vendor/cube-solver/cube-solver.js',
  './js/config/algorithms.js',
  './js/config/curricula.js',
  './js/config/faces.js',
  './js/config/speed.js',
  './js/config/lastLayer.js',
  './js/config/lessons.js',
  './js/vendor/freecube/consts.js',
  './js/vendor/freecube/cube.js',
  './js/vendor/freecube/rules.js',
  './js/vendor/freecube/solver.js',
  './js/interaction/pointer.js',
  './js/scene/cube.js',
  './js/scene/guide.js',
  './js/scene/loop.js',
  './js/scene/stage.js',
  './js/ui/algorithms.js',
  './js/ui/autorotate.js',
  './js/ui/hud.js',
  './js/ui/logs.js',
  './js/ui/sidebar.js',
  './js/ui/render.js',
  './js/ui/trainer.js',
  './js/ui/lessons.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((cached) => {
          if (cached) return cached;
          // A page navigation offline: answer with the cached app shell.
          if (request.mode === 'navigate') return caches.match('./index.html');
          return new Response('', { status: 504, statusText: 'Offline' });
        })
      )
  );
});
