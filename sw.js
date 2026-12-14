const CACHE = 'fruit-pop-v23';
const PREFIX = 'fruit-pop-';
const ASSETS = ['./','index.html','expedition.html','expedition.css?v=23','expedition-engine.js?v=23','expedition-fx.js?v=23','expedition.js?v=23','style.css?v=23','game.js?v=23','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','assets/music/orchard.mp3','assets/music/tropic.mp3','assets/music/sunset.mp3','assets/music/ice.mp3','assets/music/space.mp3'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  const update = fetch(event.request).then(response => {
    if (!response.ok || response.status !== 200) return {response};
    const copy = response.clone();
    return {response, saved: caches.open(CACHE).then(cache => cache.put(event.request, copy)).catch(() => {})};
  });
  event.waitUntil(update.then(result => result.saved).catch(() => {}));
  event.respondWith(update.then(result => result.response).catch(async () => {
    const cache = await caches.open(CACHE);
    return await cache.match(event.request) ||
      (event.request.mode === 'navigate' && await cache.match(new URL(event.request.url).pathname.endsWith('/expedition.html') ? 'expedition.html' : 'index.html')) || Response.error();
  }));
});
