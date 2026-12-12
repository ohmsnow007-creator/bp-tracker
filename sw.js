/* Service worker: เก็บไฟล์แอปไว้ในเครื่อง เปิดได้แม้ไม่มีอินเทอร์เน็ต
   แก้ไฟล์แอปแล้วให้เปลี่ยน VERSION เพื่อให้เครื่องผู้ใช้อัปเดต */
const VERSION = 'v5';
const CACHE = `bplog-${VERSION}`;
const FONT_CACHE = 'bplog-fonts';
const SHELL = [
  './', 'index.html', 'css/style.css', 'js/store.js', 'js/charts.js', 'js/app.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('bplog-') && k !== CACHE && k !== FONT_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // ฟอนต์จาก Google: ใช้ของในเครื่องก่อน แล้วอัปเดตเบื้องหลัง
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONT_CACHE).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  if (url.origin !== location.origin) return;

  // ไฟล์แอป: ลองโหลดของใหม่จากเน็ตก่อน (อัปเดตทันที) ถ้าไม่มีเน็ต/ช้าเกิน 4 วิ ใช้ของในเครื่อง
  const key = req.mode === 'navigate' ? 'index.html' : req;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(key, { ignoreSearch: true });
    const net = fetch(req).then(r => { if (r.ok) cache.put(key, r.clone()); return r; });
    if (!cached) return net;
    const timeout = new Promise(res => setTimeout(() => res(cached), 4000));
    return Promise.race([net.catch(() => cached), timeout]);
  })());
});
