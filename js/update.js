/* ระบบอัปเดต (ไม่ต้องปิดแอป)
   1) มีเวอร์ชันใหม่ → ป๊อปอัปบอกเลขเวอร์ชัน + รายละเอียด → กด "อัปเดตตอนนี้"
      → ฉากจรวดเล่นระหว่างโหลดไฟล์จริง (อย่างน้อยราว 7 วินาที เน็ตช้าก็บินรอจนเสร็จ)
   2) โหลดเวอร์ชันใหม่ในหน้าเดิม → แถบแจ้งด้านบน "อัปเดตเสร็จแล้ว" หายเอง ใช้แอปต่อได้เลยไม่ต้องกด */
(() => {
  const APP_VERSION = '1.36.1';
  window.APP_VERSION = APP_VERSION;
  const SEEN = 'bplog.seenVersion';

  const supported = 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost');
  let reg = null, open = false;

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function fetchInfo() {
    try {
      const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
      return r.ok ? await r.json() : null;
    } catch { return null; }
  }
  const notesHTML = info => (info?.notes?.length ? `<ul class="up-notes">${info.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '');

  function modal(html) {
    const box = document.createElement('div');
    box.className = 'modal-back';
    box.innerHTML = `<div class="modal" role="alertdialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(box);
    return box;
  }

  /** ตรวจว่าบนเว็บมีเวอร์ชันใหม่กว่าที่เปิดอยู่หรือไม่ */
  async function check() {
    if (open || !navigator.onLine) return false;
    const info = await fetchInfo();
    if (open || !info || !info.version || info.version === APP_VERSION) return false;
    // กำลังกรอกข้อมูลหรือมีป๊อปอัปเปิดอยู่ → รอก่อน ไม่เด้งทับให้ค่าที่กรอกหาย
    if (window.BPBusy && window.BPBusy()) { clearTimeout(check._t); check._t = setTimeout(check, document.querySelector('.logo-zoom') ? 1000 : 30000); return false; } // โลโก้เปิดแอปเล่นไม่กี่วินาที ไม่ต้องรอนาน
    if (reg) reg.update().catch(() => {}); // เริ่มโหลดไฟล์ใหม่รอไว้เลย
    showUpdate(info);
    return true;
  }

  /* ---------- ฉากจรวดระหว่างอัปเดต: ออกตัว → ขึ้นฟ้า → หมุนกลางอวกาศ → พุ่งออกจอเมื่อโหลดเสร็จ ---------- */
  const FLY_MS = 6200;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const CLOUD = '<svg viewBox="0 0 94 42"><path d="M14 40a14 14 0 0 1 2-28 20 20 0 0 1 37-5 16 16 0 0 1 25 9 12 12 0 0 1 2 24z"/></svg>';
  const ROCKET = `<svg viewBox="0 0 160 250" aria-hidden="true"><g stroke="#12404d" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
      <g class="fly-fire"><path d="M52 196q-6 30 28 52 34-22 28-52z" fill="#ff9f1c"/><path d="M66 196q-2 18 14 30 16-12 14-30z" fill="#ffe066" stroke="none"/></g>
      <path d="M42 122Q8 146 12 196q18-14 36-16zM118 122q34 24 30 74-18-14-36-16z" fill="#ff6b81"/>
      <path d="M56 180h48l6 18H50z" fill="#5b7f8c"/>
      <path d="M80 6C48 34 36 74 38 116q1 38 14 66h56q13-28 14-66C124 74 112 34 80 6z" fill="#fff"/>
      <path d="M80 6C62 22 50 41 44 62h72C110 41 98 22 80 6z" fill="#0279b8"/>
      <path d="M52 76q-5 20-4 42" fill="none" stroke="#d5e6ee" stroke-width="6"/>
      <path d="M69 158h22M80 147v22" stroke="#0e9aa7" stroke-width="7"/></g></svg>`;
  function fly(box, version) {
    box.className = 'modal-back up-fly no-print';
    box.innerHTML = `<div class="fly-space"><i class="fly-stars"></i><i class="fly-stars two"></i><span class="fly-moon">${Mascot('moonGood')}</span></div>
      <div class="fly-clouds">${[0, 1, 2, 3, 4].map(i => `<i class="c${i}">${CLOUD}</i>`).join('')}</div>
      <div class="fly-land"></div>
      <div class="fly-up"><div class="fly-rise"><div class="fly-spin">${ROCKET}<span class="fly-face">${Mascot('yay')}</span></div></div></div>
      <div class="fly-txt" role="status"><b>กำลังอัปเดต</b><span>เวอร์ชัน ${esc(version)}</span><div class="fly-bar"><i></i></div><small>รอสักครู่ ข้อมูลของคุณไม่หาย</small></div>`;
    const t0 = performance.now(), spin = box.querySelector('.fly-spin');
    /** ไฟล์พร้อมแล้ว → เล่นให้ครบเวลา รอจรวดหมุนกลับมาตั้งตรง แล้วพุ่งออกจอ · เน็ตหลุด = false */
    return async () => {
      await wait(Math.max(0, FLY_MS - (performance.now() - t0)));
      if (!await Promise.race([fetchInfo(), wait(8000)])) return false;
      await Promise.race([new Promise(r => spin.addEventListener('animationiteration', r, { once: true })), wait(2100)]);
      box.classList.add('go');
      box.querySelector('.fly-txt b').textContent = 'เสร็จแล้ว';
      await wait(900);
      return true;
    };
  }

  function showUpdate(info) {
    open = true;
    const tries = Number(sessionStorage.getItem('bplog.upTry.' + info.version) || 0);
    const box = modal(`<div class="sr-pal up-pal">${Mascot('gift')}</div>
      <h2>มีเวอร์ชันใหม่</h2>
      <p class="up-ver">เวอร์ชัน <b>${esc(info.version)}</b> <span>(ตอนนี้ ${APP_VERSION})</span></p>
      ${notesHTML(info)}
      <button class="btn primary big" data-go>อัปเดตตอนนี้</button>
      ${tries >= 2 ? '<button class="btn ghost big up-later" data-later>ใช้ต่อก่อน แล้วลองใหม่ภายหลัง</button>' : ''}
      <p class="up-safe">ข้อมูลที่บันทึกไว้จะไม่หาย</p>`);
    box.querySelector('[data-later]')?.addEventListener('click', () => { box.remove(); });
    box.querySelector('[data-go]').addEventListener('click', async e => {
      const b = e.currentTarget;
      b.disabled = true; b.textContent = 'กำลังอัปเดต…';
      const noNet = () => { // เน็ตหลุดระหว่างรอ → ใช้ของเดิมต่อได้ ไม่โหลดหน้าใหม่
        box.remove(); open = false;
        const t = document.getElementById('toast');
        if (t) { t.textContent = 'ไม่มีอินเทอร์เน็ต ใช้งานต่อได้ตามปกติ จะเตือนให้อัปเดตใหม่ภายหลัง'; t.className = 'toast show warn'; setTimeout(() => { t.className = 'toast'; }, 5000); }
      };
      if (!await fetchInfo()) { noNet(); return; }
      sessionStorage.setItem('bplog.upTry.' + info.version, tries + 1);
      const land = fly(box, info.version);
      try {
        if (reg) {
          await Promise.race([reg.update(), new Promise(r => setTimeout(r, 4000))]);
          if (reg.waiting) reg.waiting.postMessage('SKIP_WAITING');
        }
        // รอให้ไฟล์ชุดใหม่ลงเครื่องครบ (ไม่ลบชุดเดิมเอง ถ้าเน็ตหลุดกลางทางแอปต้องยังเปิดได้)
        for (let i = 0; reg && i < 30 && !(await caches.has('bplog-' + info.version) && !reg.installing && !reg.waiting); i++) await new Promise(r => setTimeout(r, 400));
      } catch { /* ignore */ }
      if (!await land()) { noNet(); return; } // เน็ตหลุดกลางทาง → กลับเข้าแอป ไม่ค้างอยู่กับจรวด
      setTimeout(noNet, 15000); // เปิดหน้าใหม่ไม่สำเร็จ → ใช้ของเดิมต่อ
      // เปิดหน้าใหม่ด้วยที่อยู่ใหม่ → ได้ไฟล์ล่าสุดจากเว็บแน่นอน (ไม่ติดของเก่าที่เก็บไว้)
      location.replace(`./?u=${encodeURIComponent(info.version)}-${Date.now()}${location.hash}`);
    });
  }

  /** เปิดครั้งแรกหลังอัปเดต → แจ้งเฉยๆ ไม่บังจอ ไม่ต้องกด · ปุ่มตกลงแค่ปิดแถบ ไม่โหลดหน้าใหม่
      กดอัปเดตมาเอง = อ่านแล้วว่ามีอะไรใหม่ · ได้เวอร์ชันใหม่ตอนเปิดแอป = บอกด้วยว่ามีอะไรใหม่ */
  async function announce(pressed) {
    const seen = localStorage.getItem(SEEN);
    localStorage.setItem(SEEN, APP_VERSION);
    if (!seen || seen === APP_VERSION) return;
    const info = pressed ? null : await fetchInfo();
    const notes = info && info.version === APP_VERSION ? notesHTML(info) : '';
    while (document.querySelector('#splash, .logo-zoom')) await new Promise(r => setTimeout(r, 300)); // รอโลโก้เปิดแอปจบก่อน
    const bar = document.createElement('div');
    bar.className = 'up-done no-print';
    bar.setAttribute('role', 'status');
    bar.innerHTML = `${Mascot('yay')}<p><b>อัปเดตเสร็จแล้ว</b><span>เวอร์ชัน ${APP_VERSION}</span></p>
      <button class="btn primary" type="button" data-ok>ตกลง</button>${notes}`;
    document.body.appendChild(bar);
    const close = () => bar.remove();
    bar.querySelector('[data-ok]').addEventListener('click', close);
    setTimeout(close, notes ? 20000 : 8000);
  }

  window.BPUpdate = { version: APP_VERSION, check };

  window.addEventListener('load', async () => {
    // ลบ ?u=… ออกจากที่อยู่หลังอัปเดต
    const pressed = /[?&]u=/.test(location.search);
    if (pressed) history.replaceState(null, '', location.pathname + location.hash);
    if (supported) {
      try { reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); } catch { /* ignore */ }
    }
    announce(pressed);
    check();
  });
  // กลับมาเปิดแอป / ทุก 15 นาที → ตรวจอีกครั้ง
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  setInterval(check, 15 * 60 * 1000);
})();
