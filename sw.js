const version = "450522b5693a7f1e", shell = ["index.html","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png","vendor/title.woff2","vendor/ui.woff2","js/EngineWorklet.js","js/ForceWorker.js","style.css?v=55","js/main.js?v=65"];
// Build injects version and shell. Scope the cache even when both editions
// are installed under different paths on the same origin.
const base = self.registration.scope;
const prefix = 'golden-era:' + base + ':';
const current = prefix + version;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(current).then(cache => cache.addAll(
    shell.map(file => new Request(new URL(file, base), { cache: 'reload' }))
  )));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== current).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(base) || request.headers.has('range')) return;
  const path = request.url.slice(base.length).split('?')[0];
  const home = request.mode === 'navigate' && (path === '' || path === 'index.html');
  // Never intercept LAN, leaderboards, credentials, streaming video or music.
  const asset = /^(assets|local-1967|editions)\/[\w./-]+\.(glb|webp|jpg|json|wav)$/.test(path);
  if (!home && !asset && !shell.includes(request.url.slice(base.length))) return;
  event.respondWith((async () => {
    const cache = await caches.open(current).catch(() => null);
    const saved = await cache?.match(home ? base + 'index.html' : request);
    if (saved) return saved;
    const response = await fetch(request);
    if (cache && asset && response.status === 200 && !response.redirected) {
      // Racing must still work when storage is full.
      event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
    }
    return response;
  })());
});
