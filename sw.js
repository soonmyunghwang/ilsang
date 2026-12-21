/* Keeps the app page, icons and fonts on the device so Ilsang opens at once, even offline.
   A newer page is fetched in the background and used the next time the app comes up. Never touches the data service. */
const C = 'ilsang-v1', PAGE = new URL('./', self.location).href;
const FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'manifest.json', 'icon-180.png'].map(u => new Request(u, { cache: 'no-cache' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('ilsang-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));

async function freshPage(old) {
  const c = await caches.open(C), r = await fetch(PAGE, { cache: 'no-cache' });
  if (!r.ok) return r;
  const text = await r.clone().text();
  if (!old || text !== await old.text()) { await c.put(PAGE, r.clone()); if (old) (await self.clients.matchAll()).forEach(x => x.postMessage('updated')); }
  return r;
}
async function keep(req, init) {
  const c = await caches.open(C), hit = await c.match(req.url);
  if (hit) return hit;
  const r = await fetch(req.url, init); if (r.ok) await c.put(req.url, r.clone());
  return r;
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate' && u.href.split(/[?#]/)[0] === PAGE) {
    e.respondWith(caches.open(C).then(c => c.match(PAGE)).then(hit => {
      if (!hit) return freshPage(null);
      e.waitUntil(freshPage(hit.clone()).catch(() => {}));
      return hit;
    }));
  } else if (FONTS.includes(u.hostname)) e.respondWith(keep(e.request, { mode: 'cors', credentials: 'omit' }));
  else if (u.origin === self.location.origin && /\/(manifest\.json|icon-\d+\.png)$/.test(u.pathname)) e.respondWith(keep(e.request));
});
