// Keeps the app opening without a connection. Always asks for the newest files when online.
const C = 'intake-16', FILES = ['./', 'app.js', 'engine.js', 'foods.js', 'program.js', 'zxing.min.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => /^intake-\d+$/.test(k) && k !== C);
  await Promise.all(old.map(k => caches.delete(k)));
  await self.clients.claim();
  // Versions up to 14 can't reload themselves, so do it for them once
  if (old.some(k => +k.slice(7) < 15)) (await self.clients.matchAll({ type: 'window' })).forEach(c => { c.navigate(self.registration.scope).catch(() => {}); });
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
