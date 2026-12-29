/* Service worker: บังคับใช้เวอร์ชันล่าสุดเสมอ
   - เปิดตอนมีเน็ต: ดึงไฟล์ใหม่จากเว็บก่อน (ได้ของล่าสุดทุกครั้ง)
   - ไม่มีเน็ต: ใช้ไฟล์ที่เก็บไว้ในเครื่อง
   - เปลี่ยนเวอร์ชัน: ผู้ใช้กดปุ่มในป๊อปอัป (js/update.js)
   ออกเวอร์ชันใหม่ → ดูขั้นตอนใน release.md */
const VERSION = '1.40.1';
const CACHE = `bplog-${VERSION}`;
const SHELL = [
  './', 'index.html', 'css/style.css', 'js/store.js', 'js/charts.js', 'js/foods.js', 'js/photos.js', 'js/demo.js', 'js/mascots.js', 'js/card.js', 'js/sky.js', 'js/wow.js', 'js/pdf.js', 'js/app.js', 'js/install.js', 'js/update.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png', 'icons/logo-lek-health.png', 'img/card-penguin.webp', 'img/card-bear.webp',
  ...['rocket', 'hill', 'cloud1', 'cloud2', 'smoke', 'moon', 'planet', 'heart'].map(k => `img/up-${k}.webp`),
  ...'apple apple-w board board-w bpCrisis bpCrisis-w bpGood bpHigh bpLow bpRaised bpRaised-w clock clock-w danger drop drop-w dropHigh dropLow gift heart heart-w heartHigh heartLow heartMid milk milk-w moon moonGood moonOk moonPoor pill pill-w plaster plaster-w s-evening s-morning s-noon s-snack salt salt-w scale scale-w yay'.split(' ').map(k => `img/m/${k}.webp`),
  ...[400, 500, 600, 700].flatMap(w => [`fonts/plex-thai-thai-${w}.woff2`, `fonts/plex-thai-latin-${w}.woff2`]),
  ...[500, 600].flatMap(w => [`fonts/mitr-thai-${w}.woff2`, `fonts/mitr-latin-${w}.woff2`]),
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

// แตะการแจ้งเตือน → กลับมาที่แอป
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const c = all.find(w => w.url.startsWith(self.registration.scope));
    return c ? c.focus() : self.clients.openWindow('./#/bp');
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('bplog-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// หน้าที่เปิดจากไฟล์ในเครื่อง (ไม่มีเน็ต/เน็ตช้า) → ไฟล์ที่เหลือใช้ชุดในเครื่องด้วย ไม่ปนคนละเวอร์ชัน
const localPages = new Set();

const fromNet = async (req, key) => {
  const res = await fetch(req, { cache: 'no-store' });
  if (res.ok) { const c = await caches.open(CACHE); c.put(key, res.clone()); }
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin !== location.origin) return;
  if (url.pathname.endsWith('/version.json')) return; // ดึงจากเน็ตเสมอ

  // ไฟล์แอป: เน็ตก่อน (ของใหม่เสมอ) → ไม่มีเน็ต/ช้าเกิน 5 วิ ใช้ของในเครื่อง
  const key = req.mode === 'navigate' ? 'index.html' : url.pathname.replace(/^.*\/bp-tracker\//, '').replace(/^\//, '') || 'index.html';
  e.respondWith((async () => {
    const cached = () => caches.match(key, { ignoreSearch: true }).then(h => h || caches.match(req, { ignoreSearch: true }));
    const nav = req.mode === 'navigate';
    if (key.startsWith('img/m/')) { const hit = await cached(); if (hit) return hit; } // รูปตัวการ์ตูนมากับเวอร์ชันแล้ว ไม่ต้องโหลดซ้ำทุกครั้งที่เปิด
    if (!nav && localPages.has(e.clientId)) { const hit = await cached(); if (hit) return hit; }
    try {
      const res = await Promise.race([
        fromNet(req, key),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), nav ? 5000 : 20000)),
      ]);
      if (!res.ok && res.status >= 500) throw new Error('server');
      return res;
    } catch {
      const hit = await cached();
      if (hit && nav && e.resultingClientId) localPages.add(e.resultingClientId);
      return hit || fetch(req);
    }
  })());
});
