const CACHE = 'rubrica-cache-v12';
const PRECACHE = [
  './',
  './index.html',
  './viewer.html',
  './manifest.webmanifest',
  './offline.html',
  './icons/icon-192.png',
  './icons/icon-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.1/jspdf.plugin.autotable.min.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const url of PRECACHE) { try { await cache.add(url); } catch(e) {} }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map(k => (k!==CACHE?caches.delete(k):null)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const cache = await caches.open(CACHE);
        const cached = await cache.match('./index.html');
        const net = fetch(req).then(async (res)=>{ if (res && res.ok) cache.put('./index.html', res.clone()); return res; }).catch(()=>null);
        return cached || await net || await cache.match('./offline.html');
      } catch (e) {
        const cache = await caches.open(CACHE);
        return await cache.match('./offline.html');
      }
    })());
    return;
  }

  const url = new URL(req.url);
  const same = url.origin === location.origin;

  if (same) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(req);
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      } catch (e) {
        return cached || Response.error();
      }
    })());
  } else {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(req);
      const net = fetch(req).then((res)=>{ try { cache.put(req, res.clone()); } catch(e) {} return res; }).catch(()=>null);
      return cached || await net || Response.error();
    })());
  }
});
