// Macht die App offline nutzbar. Modell und Laufzeit bleiben gespeichert, der Rest wird bei Internet aktualisiert.
const APP = 'app-1', FEST = 'fest-1';
const DATEIEN = ['./', 'style.css', 'manifest.webmanifest', 'icon-180.png',
  ...['app', 'logik', 'grafik', 'bild', 'speicher', 'wetter', 'freistellen.worker'].map(n => `js/${n}.js`)];

self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(n => /^(app|fest)-/.test(n) && n !== APP && n !== FEST).map(n => caches.delete(n)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || /\/(garantie|training)\//.test(u.pathname)) return;
  const fest = /\/(vendor|modell)\//.test(u.pathname);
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
