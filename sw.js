const CACHE_PREFIX = 'audionmix-';
const CACHE_NAME = 'audionmix-v2026-12-31-red-purple-v114';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json?v=114',
  './icons/icon-192.png?v=114',
  './icons/icon-512.png?v=114',
  './icons/icon-512-maskable.png?v=114',
  './icons/favicon-32.png?v=114'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL.map(path => new Request(path, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  // Purge only older AUDIONMIX app-shell caches; leave other apps and user data untouched.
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
  // This worker is confined to AUDIONMIX's own origin and install path.
  if (requestUrl.origin !== appScope.origin || !requestUrl.pathname.startsWith(appScope.pathname)) return;

  const isAppDocument = request.mode === 'navigate' ||
    requestUrl.pathname.endsWith('/index.html') ||
    requestUrl.pathname.endsWith('/manifest.json');

  if (isAppDocument) {
    // Network-first prevents a previous app interface from reappearing on later launches.
    // The just-installed app shell remains the offline fallback.
    event.respondWith((async () => {
      const appCache = await caches.open(CACHE_NAME);
      try {
        const freshResponse = await fetch(new Request(request, { cache: 'no-store' }));
        if (freshResponse && freshResponse.ok) {
          await appCache.put(request, freshResponse.clone());
        }
        return freshResponse;
      } catch (error) {
        const cached = await appCache.match(request) ||
          await appCache.match(new URL('./index.html', appScope).href) ||
          await appCache.match(new URL('./', appScope).href);
        if (cached) return cached;
        throw error;
      }
    })());
    return;
  }

  // Static local assets may use the current versioned cache.
  event.respondWith((async () => {
    const appCache = await caches.open(CACHE_NAME);
    const cached = await appCache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response && response.ok) await appCache.put(request, response.clone());
    return response;
  })());
});
