/* ระบบอัปเดต (ไม่ต้องปิดแอป)
   1) มีเวอร์ชันใหม่ → ป๊อปอัปบอกเลขเวอร์ชัน + รายละเอียด → กด "เริ่มอัปเดต"
      → ฉากปลูกต้นไม้ 3 มิติเล่นระหว่างโหลดไฟล์จริง (ราว 9 วินาที เน็ตช้าก็รอจนเสร็จ)
   2) โหลดเวอร์ชันใหม่ในหน้าเดิม → แถบแจ้งด้านบน "อัปเดตเสร็จแล้ว" หายเอง ใช้แอปต่อได้เลยไม่ต้องกด */
(() => {
  const APP_VERSION = '1.55.1';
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

  /* ---------- ฉากปลูกต้นไม้ 3 มิติระหว่างอัปเดต (img/film-tree.mp4): รดน้ำ → โต → ออกดอก → กลีบรวมเป็นโลโก้
     โหลดยังไม่เสร็จ หนังหยุดรอที่ต้นไม้ออกดอกเต็มต้น (HOLD) · เล่นหนังไม่ได้ = ภาพนิ่งต้นไม้ที่โตแล้ว */
  const FLY_MS = 5600, HOLD = 5.6;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let film = null; // หนังโหลดรอไว้ตั้งแต่ป๊อปอัปเด้ง (Promise ของที่อยู่ไฟล์ · null = โหลดไม่ได้)
  const readyFilm = () => film || (film = Film.load('tree').catch(() => { film = null; return null; }));
  /** เก็บหนังไว้ในเครื่องล่วงหน้าตอนแอปว่าง (ครั้งเดียว) → อัปเดตรอบหน้าหนังเล่นทันที ไม่ต้องแย่งเน็ตกับไฟล์แอป · ชื่อที่เก็บตรงกับ FILMS ใน sw.js */
  const keepFilm = async () => {
    if (open || !navigator.onLine || navigator.connection?.saveData) return;
    try { const c = await caches.open('lek-film-1'), f = 'img/film-tree.mp4'; if (!await c.match(f)) await c.add(f); } catch { /* ไว้รอบหน้า */ }
  };
  const clamp = x => Math.min(1, Math.max(0, x)), ramp = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  function fly(box, from) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.className = 'modal-back up-fly no-print';
    if (from) { box.style.setProperty('--x', `${from.left + from.width / 2}px`); box.style.setProperty('--y', `${from.top + from.height / 2}px`); }
    box.innerHTML = `<div class="u3-sky" aria-hidden="true"><canvas class="u3-side" width="48" height="30"></canvas><img class="u3-pic" src="img/tree-${still ? 'full' : 'start'}.webp" alt=""></div>
      <div class="u3-txt"><b role="status">กำลังอัปเดต</b><span class="u3-bar" aria-hidden="true"><i></i></span><span class="u3-pct" aria-hidden="true"></span></div>
      <div class="logo-zoom u3-logo" aria-hidden="true"><i class="lz-bg"></i><span class="lz-group"><span class="lz-logo">${document.querySelector('#brandBtn svg').outerHTML}</span><b class="lz-name">LEK Health</b></span></div>`;
    const sky = box.querySelector('.u3-sky'), pic = box.querySelector('.u3-pic'), side = box.querySelector('.u3-side'), sg = side.getContext('2d');
    // จอกว้าง (แท็บเล็ต คอม): หนังเต็มความสูงอยู่กลางจอ สองข้างเป็นสีเดียวกับหนังแบบเบลอ
    const wide = box.clientWidth > box.clientHeight * 0.62; box.classList.toggle('wide', wide);
    const v = still ? null : Film.element();
    let url = '', live = false, freed = false;
    const started = new Promise(res => {
      if (!v) { res(false); return; }
      setTimeout(() => res(live), 9000); v.addEventListener('error', () => res(false));
      v.addEventListener('timeupdate', () => { if (!live && v.currentTime) { live = true; v.style.opacity = 1; setTimeout(() => { pic.style.opacity = 0; }, 350); res(true); } });
      readyFilm().then(u => { film = null; if (!u) { res(false); return; } url = u; if (freed || !box.isConnected) { URL.revokeObjectURL(u); return; } v.src = u; sky.append(v); return v.play(); }).catch(() => res(false));
    });
    started.then(ok => { if (!ok) { v?.remove(); pic.src = 'img/tree-full.webp'; } });
    const free = () => { if (!freed) { freed = true; if (url) URL.revokeObjectURL(url); } };

    // หลอดยาว: เต็ม = เสร็จ
    const bar = box.querySelector('.u3-bar i'), pct = box.querySelector('.u3-pct');
    let shown = 0, last = -1;
    /** t = วินาทีตั้งแต่เริ่ม · f = หนังเล่นถึงวินาทีไหน (ติดลบ = ยังรอหนัง · เล่นไม่ได้ = นับเวลาแทน) · d = วินาทีตั้งแต่ไฟล์พร้อม (ติดลบ = ยังโหลดอยู่) · หลอดวิ่งไปพร้อมหนัง เน็ตช้า = ค่อยๆ ขยับ ไม่หยุดนิ่ง */
    let from0 = 0;
    const fill = (t, f, d) => {
      const T = FLY_MS / 1000;
      if (f < 0) from0 = 0.3 * (1 - Math.exp(-t / 5));
      const base = f < 0 ? from0 : f < T ? from0 + (0.92 - from0) * (1 - (1 - f / T) ** 1.7) : 0.92 + 0.07 * (1 - Math.exp((T - f) / 9));
      if (d < 0) shown = base;
      const p = d < 0 ? base : shown + (1 - shown) * ramp(0, 0.4, d), n = Math.floor(p * 100);
      bar.style.transform = `translateX(${(p - 1) * 100}%)`;
      if (n !== last) { last = n; pct.textContent = `${n}%`; }
    };
    const t0 = performance.now();
    let go = false, okAt = 0, filmAt = 0, got = false; // got = ไฟล์ใหม่ลงเครื่องครบแล้ว
    started.then(() => { filmAt = performance.now(); });
    const tick = now => {
      if (!box.isConnected) { free(); return; }
      if (live && !go && !v.paused) { // ไฟล์ยังไม่ครบ → หนังค่อยๆ ผ่อนความเร็วรอ ไม่หยุดนิ่ง · ครบแล้ว = ความเร็วปกติ
        const left = HOLD - v.currentTime, r = got ? 1 : Math.min(1, Math.max(0.2, Math.ceil(left / 4 * 10) / 10));
        if (left <= 0) v.pause(); else if (v.playbackRate !== r) v.playbackRate = r;
      }
      if (wide) { const m = live ? v : pic, w = m.videoWidth || m.naturalWidth, h = m.videoHeight || m.naturalHeight; if (w) for (const i of [0, 1]) sg.drawImage(m, i * w * 0.84, h * 0.1, w * 0.16, h * 0.8, i * 24, 0, 24, 30); } // สองข้างใช้สีจากขอบซ้าย-ขวาของหนัง
      fill(Math.max(0, now - t0) / 1000, live ? v.currentTime : filmAt ? Math.max(0, now - filmAt) / 1000 : -1, okAt ? Math.max(0, now - okAt) / 1000 : -1);
      requestAnimationFrame(tick);
    };
    tick(t0);
    /** ไฟล์พร้อมแล้ว → เล่นจนต้นไม้โตเต็มที่ → กลีบดอกรวมเป็นโลโก้ · เน็ตหลุด = false */
    return async () => {
      got = true;
      const ok = await started;
      if (ok) for (let i = 0; i < 200 && v.currentTime < HOLD - 1; i++) await wait(50);
      else await wait(Math.max(0, FLY_MS - (performance.now() - t0)));
      if (!await Promise.race([fetchInfo(), wait(8000)])) return false;
      okAt = performance.now(); box.querySelector('.u3-txt b').textContent = 'เสร็จแล้ว';
      await wait(750);
      go = true; box.classList.add('go');
      if (ok) {
        v.playbackRate = 1;
        if (v.paused) v.play().catch(() => {});
        await Promise.race([new Promise(r => v.addEventListener('ended', r, { once: true })), wait((v.duration - v.currentTime) * 1000 + 1500)]);
        Film.land(box, 'tree', wide);
      }
      box.classList.add('end');
      await wait(ok ? 1250 : 1500);
      return true;
    };
  }

  /** ป๊อปอัปมีปุ่มเริ่มอัปเดต · ready = เปิดแอปมาได้ไฟล์ใหม่แล้ว ยังต้องกดเริ่มเองเหมือนกัน */
  function showUpdate(info, ready) {
    open = true;
    readyFilm(); // โหลดหนังรอไว้ตั้งแต่ตอนเด้งบอก
    const tries = Number(sessionStorage.getItem('bplog.upTry.' + info.version) || 0);
    const box = modal(`<div class="sr-pal up-pal">${Mascot('gift')}</div>
      <h2>มีเวอร์ชันใหม่</h2>
      <p class="up-ver">เวอร์ชัน <b>${esc(info.version)}</b> <span>(ตอนนี้ ${esc(ready ? localStorage.getItem(SEEN) || APP_VERSION : APP_VERSION)})</span></p>
      ${notesHTML(info)}
      <button class="btn primary big" data-go>เริ่มอัปเดต</button>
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
      const land = fly(box, from);
      try {
        if (reg && !ready) {
          await Promise.race([reg.update(), new Promise(r => setTimeout(r, 4000))]);
          if (reg.waiting) reg.waiting.postMessage('SKIP_WAITING');
        }
        // รอให้ไฟล์ชุดใหม่ลงเครื่องครบ (ไม่ลบชุดเดิมเอง ถ้าเน็ตหลุดกลางทางแอปต้องยังเปิดได้)
        for (let i = 0; reg && !ready && i < 30 && !(await caches.has('bplog-' + info.version) && !reg.installing && !reg.waiting); i++) await new Promise(r => setTimeout(r, 400));
      } catch { /* ignore */ }
      if (!await land()) { noNet(); return; } // เน็ตหลุดกลางทาง → กลับเข้าแอป ไม่ค้างอยู่ที่ฉากนี้
      setTimeout(noNet, 15000); // เปิดหน้าใหม่ไม่สำเร็จ → ใช้ของเดิมต่อ
      // เปิดหน้าใหม่ด้วยที่อยู่ใหม่ → ได้ไฟล์ล่าสุดจากเว็บแน่นอน (ไม่ติดของเก่าที่เก็บไว้)
      location.replace(`./?u=${encodeURIComponent(info.version)}-${Date.now()}${location.hash}`);
    });
  }

  /** เปิดครั้งแรกหลังกดอัปเดต → แจ้งเฉยๆ ไม่บังจอ หายเอง (อ่านว่ามีอะไรใหม่ในป๊อปอัปแล้ว) */
  async function announce() {
    const seen = localStorage.getItem(SEEN);
    localStorage.setItem(SEEN, APP_VERSION);
    if (!seen || seen === APP_VERSION) return;
    while (document.querySelector('#splash, .logo-zoom')) await new Promise(r => setTimeout(r, 300)); // รอโลโก้เปิดแอปจบก่อน
    const bar = document.createElement('div');
    bar.className = 'up-done no-print';
    bar.setAttribute('role', 'status');
    bar.innerHTML = `${Mascot('yay')}<p><b>อัปเดตเสร็จแล้ว</b><span>เวอร์ชัน ${APP_VERSION}</span></p>
      <button class="btn primary" type="button" data-ok>ตกลง</button>`;
    document.body.appendChild(bar);
    const close = () => bar.remove();
    bar.querySelector('[data-ok]').addEventListener('click', close);
    setTimeout(close, 8000);
  }

  /* ปิดแล้วเปิดแอปใหม่ = ได้ไฟล์เวอร์ชันใหม่จากเว็บมาแล้ว → ขึ้นป๊อปอัปให้กดเริ่มเอง ไม่เล่นฉากเอง
     ยังไม่กด (ปิดแอปไปก่อน / ไม่มีเน็ต) = รอบหน้าถามใหม่ · เปิดดูเมื่อไรก็ได้ที่ ?fly */
  const pressed = /[?&]u=/.test(location.search);
  const isNew = (() => {
    try {
      if (!supported || pressed) return false;
      const seen = localStorage.getItem(SEEN);
      return /[?&]fly\b/.test(location.search) || (!!seen && seen !== APP_VERSION);
    } catch { return false; }
  })();
  async function askStart() {
    open = true;
    const info = await fetchInfo();
    if (!info) { open = false; return; }
    while (document.querySelector('#splash, .logo-zoom, .modal-back')) await wait(300); // รอโลโก้เปิดแอปและป๊อปอัปอื่นจบก่อน
    showUpdate(info.version === APP_VERSION ? info : { version: APP_VERSION }, true);
  }

  window.BPUpdate = { version: APP_VERSION, check };

  window.addEventListener('load', async () => {
    // ลบ ?u=… ออกจากที่อยู่หลังอัปเดต
    if (pressed || /[?&]fly\b/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);
    if (supported) {
      try { reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); } catch { /* ignore */ }
    }
    if (isNew) { askStart(); return; }
    announce();
    check();
    if (supported) setTimeout(keepFilm, 20000);
  });
  // กลับมาเปิดแอป / ทุก 15 นาที → ตรวจอีกครั้ง
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  setInterval(check, 15 * 60 * 1000);
})();
