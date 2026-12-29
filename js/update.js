/* ระบบอัปเดต (ไม่ต้องปิดแอป)
   1) มีเวอร์ชันใหม่ → ป๊อปอัปบอกเลขเวอร์ชัน + รายละเอียด → กด "อัปเดตตอนนี้"
      → ฉากหมอหัวใจ 3 มิติเล่นระหว่างโหลดไฟล์จริง (ราว 7–8 วินาที เน็ตช้าก็หมุนรอจนเสร็จ)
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

  /* ---------- ฉากหมอหัวใจ 3 มิติระหว่างอัปเดต: หมุนกลางแสง → โหลดเสร็จแล้วกลายเป็นโลโก้ ตรงกับหน้าโลโก้ของหน้าใหม่พอดี ----------
     ภาพ img/up-heart.webp = 64 เฟรม (8×8): 0–47 หมุนวน · 48–63 กลายเป็นโลโก้ · กรอบเฟรมกว้าง 84 หน่วยของโลโก้ที่กว้าง 64 */
  const FLY_MS = 5000, TURN = 1900, LOOP = 48, CELL = 440, BASE = 0.8;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let sheet = null;
  const ITEMS = [['pill', 0, 1], ['star', 0.2, 0.8], ['plus', 0.4, 0.9], ['pill', 0.6, 0.72], ['star', 0.74, 0.62], ['plus', 0.88, 0.7]];
  function fly(box, version, from) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.className = 'modal-back up-fly no-print';
    box.innerHTML = `<i class="u3-open"></i><div class="u3-light"><i class="u3-rays"></i><i class="u3-glow"></i></div>
      <div class="u3-stage"><img class="u3-stand" src="img/up-stand.webp" alt=""><i class="u3-shade"></i>
        ${ITEMS.map(([k]) => `<img class="u3-item" src="img/up-${k}.webp" alt="">`).join('')}
        <div class="u3-hero"><canvas width="${CELL}" height="${CELL}"></canvas><span class="u3-flat">${Mascot('yay')}</span></div></div>
      <div class="u3-txt" role="status"><b>กำลังอัปเดต</b><span>เวอร์ชัน ${esc(version)}</span><div class="u3-bar"><i></i></div><small>รอสักครู่ ข้อมูลของคุณไม่หาย</small></div>
      <div class="logo-zoom u3-logo" aria-hidden="true"><i class="lz-bg"></i>${document.querySelector('#brandBtn') ? `<span class="lz-group"><span class="lz-logo">${document.querySelector('#brandBtn svg').outerHTML}</span><b class="lz-name">LEK Health</b></span>` : ''}</div>`;
    const $ = s => box.querySelector(s), hero = $('.u3-hero'), g = $('canvas').getContext('2d'), stage = $('.u3-stage'), shade = $('.u3-shade'), items = [...box.querySelectorAll('.u3-item')];
    // วงกลมสีฟ้าขยายจากปุ่มที่กด
    if (from) { const o = $('.u3-open'); o.style.left = `${from.left + from.width / 2}px`; o.style.top = `${from.top + from.height / 2}px`; }
    // เวทีอยู่กึ่งกลางโลโก้ตัวจริงเสมอ ตอนจบจะได้ทับกันพอดี
    let size = 0;
    const place = () => { const l = $('.lz-logo').getBoundingClientRect(); size = l.width * 84 / 64; stage.style.cssText = `left:${l.left + l.width / 2}px;top:${l.top + l.height / 2}px;--f:${size}px`; };
    place(); window.addEventListener('resize', place);
    let shown = -1;
    const draw = i => {
      if (!sheet || !sheet.naturalWidth || !sheet.complete || i === shown) return;
      if (shown < 0) box.classList.add('has3d'); // ภาพยังไม่มา → ใช้ตัวการ์ตูนเดิมไปก่อน
      shown = i; g.clearRect(0, 0, CELL, CELL); g.drawImage(sheet, i % 8 * CELL, Math.floor(i / 8) * CELL, CELL, CELL, 0, 0, CELL, CELL);
    };
    const t0 = performance.now(), inOut = x => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
    let endAt = 0, wantEnd = false, onEnd = null, turn = 0;
    const tick = now => {
      if (!box.isConnected) { window.removeEventListener('resize', place); return; }
      const T = (now - t0) / TURN;
      if (wantEnd && !endAt && (still || Math.floor(T) > turn)) { endAt = now; box.classList.add('go'); onEnd(); } // หมุนกลับมาหน้าตรงก่อนค่อยเปลี่ยนเป็นโลโก้
      if (!wantEnd) turn = Math.floor(T);
      const e = endAt ? Math.min(1, (now - endAt) / 760) : 0, k = inOut(e), p = still ? 0 : T % 1, hop = endAt || still ? 0 : Math.sin(Math.PI * p) ** 2;
      draw(endAt ? (still ? LOOP + 15 : LOOP + Math.min(15, Math.floor(e * 16))) : Math.floor(p * LOOP));
      const lift = -0.05 * window.innerHeight * (1 - k) - size * 0.075 * hop;
      hero.style.transform = `translate3d(0, ${lift}px, 0) scale(${BASE + (1 - BASE) * k})`;
      if (endAt) hero.style.opacity = Math.min(1, Math.max(0, 1 - (now - endAt - 1000) / 200));
      shade.style.transform = `scale(${1 - 0.28 * hop})`; shade.style.opacity = 0.42 - 0.2 * hop;
      items.forEach((el, i) => {
        const a = (ITEMS[i][1] + (still ? 0.06 : (now - t0) / 9000)) * Math.PI * 2, far = 1 + 1.3 * k, d = Math.sin(a), z = ITEMS[i][2] * (0.8 + 0.28 * d);
        el.style.transform = `translate3d(${Math.cos(a) * size * 0.45 * far}px, ${(-0.05 * window.innerHeight) + (d * 0.17 - 0.05) * size * far + Math.sin(a * 3) * size * 0.02}px, 0) rotate(${Math.sin(a * 2) * 16}deg) scale(${z})`;
        el.style.zIndex = d > 0 ? 3 : 1; el.style.opacity = 1 - k;
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    /** ไฟล์พร้อมแล้ว → เล่นให้ครบเวลา แล้วหมุนรอบสุดท้ายกลายเป็นโลโก้ · เน็ตหลุด = false */
    return async () => {
      await wait(Math.max(0, FLY_MS - (performance.now() - t0)));
      if (!await Promise.race([fetchInfo(), wait(8000)])) return false;
      box.classList.add('ok'); $('.u3-txt b').textContent = 'เสร็จแล้ว';
      await Promise.race([new Promise(r => { onEnd = r; wantEnd = true; }), wait(TURN + 600)]);
      box.classList.add('go');
      await wait(1450);
      return true;
    };
  }

  function showUpdate(info) {
    open = true;
    if (!sheet) { sheet = new Image(); sheet.src = 'img/up-heart.webp'; ITEMS.concat([['stand']]).forEach(([k]) => { new Image().src = `img/up-${k}.webp`; }); } // โหลดภาพรอไว้ตั้งแต่ตอนเด้งบอก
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
      const b = e.currentTarget, from = b.getBoundingClientRect();
      b.disabled = true; b.textContent = 'กำลังอัปเดต…';
      const noNet = () => { // เน็ตหลุดระหว่างรอ → ใช้ของเดิมต่อได้ ไม่โหลดหน้าใหม่
        box.remove(); open = false;
        const t = document.getElementById('toast');
        if (t) { t.textContent = 'ไม่มีอินเทอร์เน็ต ใช้งานต่อได้ตามปกติ จะเตือนให้อัปเดตใหม่ภายหลัง'; t.className = 'toast show warn'; setTimeout(() => { t.className = 'toast'; }, 5000); }
      };
      if (!await fetchInfo()) { noNet(); return; }
      sessionStorage.setItem('bplog.upTry.' + info.version, tries + 1);
      const land = fly(box, info.version, from);
      try {
        if (reg) {
          await Promise.race([reg.update(), new Promise(r => setTimeout(r, 4000))]);
          if (reg.waiting) reg.waiting.postMessage('SKIP_WAITING');
        }
        // รอให้ไฟล์ชุดใหม่ลงเครื่องครบ (ไม่ลบชุดเดิมเอง ถ้าเน็ตหลุดกลางทางแอปต้องยังเปิดได้)
        for (let i = 0; reg && i < 30 && !(await caches.has('bplog-' + info.version) && !reg.installing && !reg.waiting); i++) await new Promise(r => setTimeout(r, 400));
      } catch { /* ignore */ }
      if (!await land()) { noNet(); return; } // เน็ตหลุดกลางทาง → กลับเข้าแอป ไม่ค้างอยู่ที่ฉากนี้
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
