/* Bar do Matias - Service Worker (PWA shell)
 * Cacheia apenas assets estáticos do app. NÃO intercepta chamadas de API.
 * Update: novo SW entra em espera; ativação quando o cliente envia SKIP_WAITING.
 */
const CACHE_NAME = 'bar-matias-shell-v5';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/icons/icon.svg',
  './assets/css/base.css',
  './assets/css/game.css',
  './assets/css/landing.css',
  './assets/js/config/constants.js',
  './assets/js/config/catalog.js',
  './assets/js/config/defaults.js',
  './assets/js/utils/color.js',
  './assets/js/utils/random.js',
  './assets/js/utils/text.js',
  './assets/js/storage.js',
  './assets/js/state.js',
  './assets/js/keystore.js',
  './assets/js/drinks.js',
  './assets/js/scene/sceneryLayout.js',
  './assets/js/scene/scenery.js',
  './assets/js/scene/characters.js',
  './assets/js/scene/overlays.js',
  './assets/js/scene/renderer.js',
  './assets/js/ui/lobby.js',
  './assets/js/ui/configScreen.js',
  './assets/js/ui/chatView.js',
  './assets/js/chat/api.js',
  './assets/js/chat/direct.js',
  './assets/js/chat/history.js',
  './assets/js/chat/prompts.js',
  './assets/js/chat/controller.js',
  './assets/js/chat/turnQueue.js',
  './assets/js/chat/group.js',
  './assets/js/chat/auto.js',
  './assets/js/main.js',
  './assets/scene/bar-back.svg',
  './assets/scene/body.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Só trata mesma origem (assets do app). Nunca cacheia/intercepta APIs externas.
  if (url.origin !== self.location.origin) return;

  // Navegação: network-first para não servir index.html antigo (CSP/SW desatualizados).
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (!res || res.status !== 200 || res.type !== 'basic') return res;
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => cached);
    })
  );
});
