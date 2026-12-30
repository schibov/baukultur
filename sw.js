// Speichert App, Daten und angesehene Fotos im Gerät, damit sie beim nächsten Mal sofort da sind.
const V = 'wsd-v13', APP = V + '-app', IMG = V + '-img', IMG_MAX = 400;
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => !k.startsWith(V)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
async function trim() { const c = await caches.open(IMG), ks = await c.keys(); for (let i = 0; i < ks.length - IMG_MAX; i++) await c.delete(ks[i]); }
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  // Fotos und Pläne der Denkmalpflege: zuerst aus dem Gerät
  if (u.hostname === 'www.geo.lu.ch' && u.pathname.includes('getimage')) {
    e.respondWith(caches.open(IMG).then(async c => {
      const hit = await c.match(r, { ignoreVary: true }); if (hit) return hit;
      const res = await fetch(r);
      if (res.ok || res.type === 'opaque') { c.put(r, res.clone()).then(trim); }
      return res;
    }));
    return;
  }
  if (u.origin !== location.origin) return;
  // Eigene Dateien: Netz zuerst (immer aktuell), sonst aus dem Gerät (offline)
  // Seite und Programm immer frisch vom Server (kein veralteter Browser-Cache), offline aus dem Gerät
  e.respondWith(fetch(r, { cache: r.mode === 'navigate' || /\.(js|css|html)$/.test(u.pathname) ? 'no-cache' : 'default' }).then(res => { if (res.ok) { const cl = res.clone(); caches.open(APP).then(c => c.put(r, cl)); } return res; })
    .catch(() => caches.match(r, { ignoreSearch: u.pathname.endsWith('/') || u.pathname.endsWith('.html') })));
});
