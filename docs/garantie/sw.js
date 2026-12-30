// Offline nutzbar. Texterkennung und PDF-Leser bleiben gespeichert, der Rest wird bei Internet aktualisiert.
const APP = 'garantie-app-2', FEST = 'garantie-fest-1';
const DATEIEN = ['./', 'style.css', 'manifest.webmanifest', 'icon-180.png', 'js/app.js', 'js/erkennung.js', 'js/beleg.js', 'js/speicher.js'];

self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(n => n.startsWith('garantie-') && n !== APP && n !== FEST).map(n => caches.delete(n)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const fest = u.pathname.includes('/vendor/');
  e.respondWith((async () => {
    const c = await caches.open(fest ? FEST : APP);
    if (fest) {
      const da = await c.match(e.request);
      if (da) return da;
    }
    try {
      const a = await fetch(e.request, fest ? {} : { cache: 'no-cache' });
      if (a.ok) e.waitUntil(c.put(e.request, a.clone()).catch(() => {}));
      return a;
    } catch (f) {
      const da = await c.match(e.request, { ignoreSearch: true });
      if (da) return da;
      throw f;
    }
  })());
});
