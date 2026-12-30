const CACHE_PREFIX = 'audionmix-v2026-12-30-text-layers-3-en';
const CACHE_NAME = `${CACHE_PREFIX}v87`;
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json?v=87',
  './sw.js',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  // Delete only older AUDIONMIX caches. Never delete MUSIC NM or other app caches.
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys
        .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map(key => caches.delete(key))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const requestUrl = new URL(request.url);
  const appScope = new URL(self.registration.scope);
  // Do not handle requests outside this installed app's own path/origin.
  if (requestUrl.origin !== appScope.origin || !requestUrl.pathname.startsWith(appScope.pathname)) return;

  event.respondWith((async () => {
    // Important: look only in AUDIONMIX's cache, never in CacheStorage globally.
    const appCache = await caches.open(CACHE_NAME);
    const cached = await appCache.match(request);
    if (cached) return cached;

    try {
      return await fetch(request);
    } catch (error) {
      if (request.mode === 'navigate') {
        const appIndex = new URL('./index.html', appScope).href;
        const fallback = await appCache.match(appIndex);
        if (fallback) return fallback;
      }
      throw error;
    }
  })());
});
