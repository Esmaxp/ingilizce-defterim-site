// build.js üretir, elle düzenlemeyin.
const CACHE = 'defterim-d8f86d641f';
const FILES = ["./","./pwa/apple-touch-icon.png","./pwa/icon-192.png","./pwa/icon-512.png","./pwa/manifest.webmanifest"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('defterim-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // Önce ağ: internet varken her zaman en yeni sürüm gelir.
    // Ağ hata sayfası döndürürse (sunucu hatası gibi) yine kayıtlı kopya açılır.
    e.respondWith(fetch(req).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put('./', copy)); return r; }
      return caches.match('./').then(hit => hit || r);
    }).catch(() => caches.match('./')));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
});
