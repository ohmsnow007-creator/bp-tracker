/* Service worker: เปิดแอปจากไฟล์ในเครื่องทันที ไม่รอเน็ต (เน็ตช้าต้องไม่เห็นจอขาว)
   - ไฟล์ทั้งชุดของแต่ละเวอร์ชันลงเครื่องพร้อมกันตอนติดตั้ง จึงไม่ปนคนละเวอร์ชัน
   - ไฟล์ใหม่ลงเครื่องแล้วยังไม่ใช้ จนกว่าผู้ใช้กดอัปเดตและหนังเล่นจบ (?u=เวอร์ชัน-…) ปิดแอปกลางทาง = เปิดมายังเป็นชุดเดิม
   - มีเวอร์ชันใหม่ไหม: หน้าแอปถาม version.json จากเน็ต แล้วผู้ใช้กดปุ่มในป๊อปอัป (js/update.js)
   ออกเวอร์ชันใหม่ → ดูขั้นตอนใน release.md */
const VERSION = '1.57.0';
const CACHE = `bplog-${VERSION}`;
const FILM = 'img/film-tree.mp4', FILMS = 'lek-film-1'; // หนังหน้าอัปเดต เก็บข้ามเวอร์ชัน · เปลี่ยนหนัง → เปลี่ยนเลขที่นี่และใน js/update.js
const LIVE = 'lek-live'; // จดว่าเครื่องนี้ใช้เวอร์ชันไหนอยู่ (js/update.js เขียนด้วย)
let live = null;
const readLive = async () => { const r = (await caches.has(LIVE)) && await (await caches.open(LIVE)).match('version'); return r ? r.text() : ''; };
const liveNow = () => live || (live = readLive().then(v => v || VERSION, () => VERSION));
const setLive = async v => { live = Promise.resolve(v); await (await caches.open(LIVE)).put('version', new Response(v)); };
/** ลงเครื่องครบแล้ว: จดชุดที่ใช้อยู่ก่อนหน้าไว้ ให้ใช้ต่อจนกว่าจะอัปเดตเสร็จ · รุ่นก่อน 1.5.1 ไม่มี ?u= จึงเปลี่ยนให้เลย */
async function keepOld() {
  if (!self.registration.active || await readLive()) return;
  const old = (await caches.keys()).filter(k => k.startsWith('bplog-') && k !== CACHE).pop();
  if (old && !/^bplog-1\.([0-4]\.|5\.0$)/.test(old)) await setLive(old.slice(6));
}
const SHELL = [
  './', 'index.html', 'css/style.css', 'js/store.js', 'js/charts.js', 'js/foods.js', 'js/photos.js', 'js/demo.js', 'js/mascots.js', 'js/card.js', 'js/sky.js', 'js/wow.js', 'js/film.js', 'js/intro.js', 'js/sign.js', 'js/pdf.js', 'js/app.js', 'js/install.js', 'js/update.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png', 'icons/logo-lek-health.png', 'img/card-penguin.webp', 'img/card-bear.webp',
  ...['day', 'dawn', 'dusk', 'night'].flatMap(k => [`img/sky-${k}.webp`, `img/sky-${k}-w.webp`, `img/sky-${k}-c.webp`]), 'img/sky-moon.webp', 'img/gate.webp', 'img/film-gate.mp4', 'img/film-gate-wide.mp4', 'img/film-gate-lite.mp4', 'img/logo-open.webp', 'img/logo-open-lite.webp', 'img/logo-open-s.webp', 'img/tree-start.webp', 'img/tree-full.webp',
  ...'apple apple-w board board-w bpCrisis bpCrisis-w bpGood bpHigh bpLow bpRaised bpRaised-w boy boy-w clock clock-w danger drop drop-w dropHigh dropLow gift girl girl-w heart heart-w heartHigh heartLow heartMid milk milk-w moon moonGood moonOk moonPoor pill pill-w plaster plaster-w s-evening s-morning s-noon s-snack salt salt-w scale scale-w yay'.split(' ').map(k => `img/m/${k}.webp`),
  ...[400, 500, 600, 700].flatMap(w => [`fonts/plex-thai-thai-${w}.woff2`, `fonts/plex-thai-latin-${w}.woff2`]),
  ...[500, 600].flatMap(w => [`fonts/mitr-thai-${w}.woff2`, `fonts/mitr-latin-${w}.woff2`]),
];

/** กำลังอัปเดตและยังไม่มีหนังในเครื่อง → โหลดหนังให้จบก่อนไฟล์อื่น ไม่แย่งเน็ตกันจนหนังค้าง · ช้าเกิน 10 วินาทีหรือพลาด = ข้าม */
async function filmFirst() {
  if (!self.registration.active) return; // ติดตั้งครั้งแรก: ไฟล์แอปสำคัญกว่า
  const stop = new AbortController(), dog = setTimeout(() => stop.abort(), 10000);
  try {
    const c = await caches.open(FILMS);
    if (await c.match(FILM)) return;
    const r = await fetch(FILM, { signal: stop.signal });
    if (r.status === 200) await c.put(FILM, r);
  } catch { /* ไม่มีหนังก็อัปเดตได้ */ } finally { clearTimeout(dog); }
}

self.addEventListener('install', e => {
  e.waitUntil(
    filmFirst().then(() => caches.open(CACHE))
      .then(c => c.addAll(SHELL.map(u => new Request(`${u}?i=${VERSION}`, { cache: 'reload' }))))
      .then(keepOld).then(() => self.skipWaiting())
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
    const keys = await caches.keys(), now = `bplog-${await liveNow()}`;
    await Promise.all(keys.filter(k => (k.startsWith('bplog-') && k !== CACHE && k !== now) || (k.startsWith('lek-film-') && k !== FILMS)).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

/** เพิ่งกดอัปเดต (?u=เวอร์ชัน-…) แต่ชุดใหม่ยังลงเครื่องไม่ครบ → หน้านั้นใช้ไฟล์จากเว็บทั้งหน้า */
const wantsNet = from => {
  const u = from && new URL(from).searchParams.get('u');
  return !!u && !u.startsWith(VERSION + '-');
};

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin !== location.origin) return;
  if (url.pathname.endsWith('/version.json')) return; // ดึงจากเน็ตเสมอ

  const nav = req.mode === 'navigate';
  const key = nav ? 'index.html' : url.pathname.replace(/^.*\/bp-tracker\//, '').replace(/^\//, '') || 'index.html';
  const done = nav && (url.searchParams.get('u') || '').startsWith(`${VERSION}-`); // หนังเล่นจบแล้ว → เปลี่ยนมาใช้ชุดนี้
  if (done) e.waitUntil(setLive(VERSION).then(() => caches.keys()).then(ks => Promise.all(ks.filter(k => k.startsWith('bplog-') && k !== CACHE).map(k => caches.delete(k))))); else if (nav) live = null;
  e.respondWith((async () => {
    const from = async name => (await caches.has(name)) && (await caches.open(name)).match(key, { ignoreSearch: true });
    const cached = async () => { if (key === FILM) return from(FILMS); const v = await liveNow(); return (v !== VERSION && await from(`bplog-${v}`)) || from(CACHE); };
    if (key === FILM) return (await cached()) || fetch(req);
    const net = wantsNet(nav ? req.url : req.referrer);
    if (!net) return (await cached()) || fetch(req);
    try {
      const res = await Promise.race([
        fetch(req, { cache: 'no-store' }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), nav ? 5000 : 20000)),
      ]);
      if (res.status >= 500) throw new Error('server');
      return res;
    } catch {
      if (nav) return Response.redirect('./'); // เน็ตไม่ไหว → เปิดชุดเดิมในเครื่องทั้งหน้า
      return (await cached()) || fetch(req);
    }
  })());
});
