/* Service worker: เก็บไฟล์แอปไว้ในเครื่อง (ใช้ออฟไลน์ได้)
   เวอร์ชันใหม่จะดาวน์โหลดรอไว้ และ "ยังไม่ใช้" จนกว่าผู้ใช้กดปุ่มอัปเดตในป๊อปอัป
   ออกเวอร์ชันใหม่ → ดูขั้นตอนใน release.md */
const VERSION = '1.4.2';
const CACHE = `bplog-${VERSION}`;
const FONT_CACHE = 'bplog-fonts';
const SHELL = [
  './', 'index.html', 'css/style.css', 'js/store.js', 'js/charts.js', 'js/app.js', 'js/install.js', 'js/update.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
];

self.addEventListener('install', e => {
  // โหลดไฟล์ใหม่จากเซิร์ฟเวอร์จริง (ไม่ใช้ HTTP cache) แล้วรอผู้ใช้กดอัปเดต
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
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

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONT_CACHE).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  if (url.pathname.endsWith('/version.json')) return; // ข้อมูลอัปเดต: ดึงจากเน็ตเสมอ

  // ไฟล์แอป: ใช้ชุดของเวอร์ชันนี้จากในเครื่อง (เร็ว + ออฟไลน์ได้)
  const key = req.mode === 'navigate' ? 'index.html' : req;
  e.respondWith(
    caches.open(CACHE)
      .then(c => c.match(key, { ignoreSearch: true }))
      .then(hit => hit || fetch(req))
  );
});
