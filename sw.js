// build.js üretir, elle düzenlemeyin.
const CACHE = 'defterim-62d8a9673e';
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
  // Yalnızca sayfanın kendisi (APK gibi indirmeler değil)
  if (req.mode === 'navigate' && /\/(index\.html)?$/.test(new URL(req.url).pathname)) {
    // Önce ağ: internet varken her zaman en yeni sürüm gelir.
    // Ağ hata sayfası döndürürse (sunucu hatası gibi) yine kayıtlı kopya açılır.
    e.respondWith(fetch(req).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put('./', copy)); return r; }
      return caches.match('./').then(hit => hit || r);
    }).catch(() => caches.match('./')));
    return;
  }
  if (new URL(req.url).pathname.endsWith('/gunluk.json')) return;
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
});

/* Android: günde bir kez bugünün 5 kelimesini bildirim olarak gösterir (kilit ekranında da görünür).
   Seviyeyi sayfa 'gunluk-ayar' önbelleğine yazar; bu önbellek sürüm değişince silinmez. */
/* Bugünün 5 kelimesi: seviyenin listesi seviye adına bağlı sabit bir karıştırmayla dizilir, her gün sıradaki 5 kelime alınır.
   İlerlemeye bakmaz; böylece site, Android bildirimi ve iPhone widget'ı aynı gün aynı kelimeleri gösterir.
   build.js bu dosyayı sayfaya ve service worker'a koyar; widget betiği işlevin metnini kendine kopyalar. */
function pick5(list, level, date) {
  let h = 2166136261;
  for (let i = 0; i < level.length; i++) { h ^= level.charCodeAt(i); h = Math.imul(h, 16777619); }
  let s = h >>> 0;
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const idx = list.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const x = idx[i]; idx[i] = idx[j]; idx[j] = x; }
  const n = Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(2026, 0, 1)) / 864e5);
  const out = [], len = list.length;
  for (let k = 0; k < Math.min(5, len); k++) out.push(list[idx[(((n * 5 + k) % len) + len) % len]]);
  return out;
}

const dayOf = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
async function dailyNote(force) {
  const c = await caches.open('gunluk-ayar');
  const a = await c.match('./ayar'); if (!a) return;
  const level = (await a.json()).level;
  let r = null;
  try { r = await fetch('./gunluk.json', { cache: 'no-cache' }); if (r.ok) await c.put('./gunluk.json', r.clone()); else r = null; } catch (e) {}
  if (!r) r = await c.match('./gunluk.json');
  if (!r) return;
  const list = (await r.json()).levels[level]; if (!list || !list.length) return;
  const d = dayOf(new Date()), last = await c.match('./son');
  if (!force && last && await last.text() === d) return;
  const w = pick5(list, level, new Date());
  await self.registration.showNotification('Bugünün 5 kelimesi (' + level + ')', {
    body: w.map(x => x[0] + ' – ' + x[1]).join('\n'), icon: 'pwa/icon-192.png', badge: 'pwa/icon-192.png', tag: 'gunluk', data: { url: './#kelime' }
  });
  await c.put('./son', new Response(d));
}
self.addEventListener('periodicsync', e => { if (e.tag === 'gunun-kelimeleri') e.waitUntil(dailyNote(false)); });
self.addEventListener('message', e => { if (e.data === 'gunluk-goster') e.waitUntil(dailyNote(true)); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(x => 'focus' in x);
    return w ? w.focus() : self.clients.openWindow('./#kelime');
  }));
});
