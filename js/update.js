/* ระบบอัปเดต (ไม่ต้องปิดแอป)
   1) มีเวอร์ชันใหม่ → ป๊อปอัปบอกเลขเวอร์ชัน + รายละเอียด → กด "เริ่มอัปเดต"
      → ฉากจรวด 3 มิติเล่นระหว่างโหลดไฟล์จริง (ราว 8 วินาที เน็ตช้าก็บินรอจนเสร็จ)
   2) โหลดเวอร์ชันใหม่ในหน้าเดิม → แถบแจ้งด้านบน "อัปเดตเสร็จแล้ว" หายเอง ใช้แอปต่อได้เลยไม่ต้องกด */
(() => {
  const APP_VERSION = '1.46.2';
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

  /* ---------- ฉากจรวด 3 มิติระหว่างอัปเดต: ออกจากฐานหน้าโรงพยาบาล → ทะลุเมฆ → อวกาศ → โหลดเสร็จแล้วพุ่งออกจอ เหลือโลโก้ตรงกับหน้าใหม่พอดี ----------
     ภาพ 3 มิติทำไว้ล่วงหน้า (img/up-*.webp) วาดลง canvas ทุกอย่างคำนวณจากเวลา t จึงบินรอในอวกาศได้นานเท่าที่โหลด */
  const FLY_MS = 5600, ART = {}, NAMES = ['rocket', 'hill', 'cloud1', 'cloud2', 'smoke', 'moon', 'planet', 'logo'];
  const RW = 322, RH = 511; // ขนาดเฟรมจรวด (21 เฟรม 7×3 เอียงซ้ายถึงขวา)
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const preload = () => NAMES.forEach(n => { if (!ART[n]) { ART[n] = new Image(); ART[n].src = `img/up-${n}.webp`; } });
  const clamp = x => Math.min(1, Math.max(0, x)), ramp = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const SKY = [[0, [31, 146, 218], [112, 199, 244], [214, 241, 255]], [1.5, [20, 96, 182], [58, 152, 222], [158, 214, 246]], [2.9, [28, 40, 118], [82, 68, 172], [214, 134, 188]], [4.4, [9, 12, 46], [26, 27, 92], [66, 48, 146]]];
  // [ความสูง, ซ้าย-ขวา 0–1, ขนาด, ความลึก, รูป] ความลึก > 1 = ลอยผ่านหน้าจรวด
  const CLOUDS = [[0.32, 0.14, 0.9, 0.5, 2], [0.2, 0.9, 0.7, 0.4, 1], [0.75, 0.82, 1.1, 0.7, 1], [0.95, 0.1, 1.2, 0.8, 1], [1.1, 0.62, 0.8, 0.55, 2], [1.25, 0.02, 2.1, 1.5, 1], [1.5, 0.95, 1.2, 0.8, 2], [1.7, 1, 2.3, 1.6, 1], [1.9, 0.3, 1.2, 0.75, 1], [2.15, 0.12, 1.9, 1.45, 2], [2.3, 0.75, 1.3, 0.8, 1], [2.6, 0.2, 1, 0.7, 2]];
  // ชั้นหมอก [ความสูง, ความลึก, กว้าง (เท่าของจอ), สูง (ส่วนของจอ), ความทึบ, ความเร็วลม] · ความลึก > 1 = คลุมหน้าจรวดบางๆ
  const FOG = [[0.02, 0.3, 1.9, 0.2, 0.75, 9], [0.55, 0.45, 2.2, 0.34, 0.6, -12], [0.95, 0.6, 2, 0.34, 0.75, 14], [1.3, 0.72, 2.4, 0.38, 0.85, -10], [1.62, 0.62, 2, 0.4, 0.9, 12], [1.95, 0.5, 2.6, 0.46, 0.95, -8], [2.1, 0.36, 2.1, 0.34, 0.9, 7],
    [0.85, 1.3, 2.4, 0.4, 0.42, -26], [1.35, 1.45, 2.2, 0.56, 0.6, 30], [1.8, 1.35, 2.6, 0.5, 0.55, -24]];
  /** แถบหมอกนุ่มต่อกันได้ซ้าย-ขวา วาดครั้งเดียวแล้วใช้ซ้ำทุกชั้น */
  const makeFog = (rgb, low) => {
    const c = document.createElement('canvas'), w = c.width = 640, h = c.height = 256, g = c.getContext('2d');
    for (let i = 0; i < 150; i++) {
      const r = 26 + rnd(i + 900) * 62, x = rnd(i + 1200) * w, y = h / 2 + (rnd(i + 1500) + rnd(i + 1800) - 1) * (h / 2 - r), a = 0.1 + rnd(i + 2100) * 0.16;
      for (const d of [-w, 0, w]) {
        if (x + d + r < 0 || x + d - r > w) continue;
        const q = g.createRadialGradient(x + d, y, 0, x + d, y, r), k = y > h * 0.56 ? low : rgb; q.addColorStop(0, `rgba(${k},${a})`); q.addColorStop(0.5, `rgba(${k},${a * 0.55})`); q.addColorStop(1, `rgba(${k},0)`); g.fillStyle = q; g.fillRect(x + d - r, y - r, r * 2, r * 2);
      }
    }
    return c;
  };
  function fly(box, version, from) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.className = 'modal-back up-fly no-print';
    if (from) { box.style.setProperty('--x', `${from.left + from.width / 2}px`); box.style.setProperty('--y', `${from.top + from.height / 2}px`); }
    box.innerHTML = `<canvas class="u3-sky" aria-hidden="true"></canvas>
      <div class="u3-txt" role="status"><canvas class="u3-orb" aria-hidden="true"></canvas><p><b>กำลังอัปเดต</b> <i aria-hidden="true"></i></p><small><em>เวอร์ชัน ${esc(version)}</em> <em>ข้อมูลของคุณไม่หาย</em></small></div>
      <div class="logo-zoom u3-logo" aria-hidden="true"><i class="lz-bg"></i><span class="lz-group"><span class="lz-logo">${document.querySelector('#brandBtn svg').outerHTML}</span><b class="lz-name">LEK Health</b></span></div>`;
    const cv = box.querySelector('canvas'), g = cv.getContext('2d');
    const fogDay = makeFog('255,255,255', '186,216,244'), fogDusk = makeFog('255,232,244', '176,152,226');
    let W, H, u, hs, pad, logo;
    const size = () => {
      const d = Math.min(2, window.devicePixelRatio || 1), l = box.querySelector('.lz-logo').getBoundingClientRect();
      W = box.clientWidth; H = box.clientHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
      u = Math.min(H * 0.42, W * 0.98) / 146; hs = Math.max(0.68 * u, W * 1.04 / 300); pad = H * 0.65; logo = { x: l.left + l.width / 2, y: l.top + l.height / 2, w: l.width };
    };
    size(); window.addEventListener('resize', size);
    const LIFT = 1.15, alt = t => { const v = Math.max(0, t - LIFT); return v < 2 ? 0.5 * v * v : 2 + 2 * (v - 2); };
    const homeY = t => { const k = ramp(LIFT, LIFT + 2.4, t); return (pad - 64.5 * u) * (1 - k) + H * 0.36 * k; };
    const put = (img, x, y, w, a = 1, r = 0) => { if (a <= 0 || !img.naturalWidth) return; const h = w * img.naturalHeight / img.naturalWidth; if (y > H + h || y < -h) return; g.globalAlpha = a; if (r) { g.save(); g.translate(x, y); g.rotate(r); g.drawImage(img, -w / 2, -h / 2, w, h); g.restore(); } else g.drawImage(img, x - w / 2, y - h / 2, w, h); g.globalAlpha = 1; };
    const glow = (x, y, r, rgb, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
    const flame = (w, l, stops) => { const q = g.createLinearGradient(0, 0, 0, l); stops.forEach(([p, k]) => q.addColorStop(p, k)); g.fillStyle = q; g.beginPath(); g.moveTo(-w, 0); g.bezierCurveTo(-w * 1.45, l * 0.3, -w * 0.5, l * 0.66, 0, l); g.bezierCurveTo(w * 0.5, l * 0.66, w * 1.45, l * 0.3, w, 0); g.closePath(); g.fill(); };

    /** วาดหนึ่งภาพ · t = วินาทีตั้งแต่เริ่ม · f = วินาทีตั้งแต่เริ่มฉากจบ (ติดลบ = ยังไม่จบ) */
    const paint = (t, f) => {
      const h = alt(t), cx = W / 2, fire = ramp(0.4, 0.75, t), space = ramp(2.6, 4.2, h), speed = clamp((t - LIFT) / 2), shake = fire * (1 - ramp(1.5, 3.2, h)) * 2.2 + (f > 0.25 ? 2 : 0);
      const sx = Math.sin(t * 71) * shake, sy = Math.cos(t * 83) * shake;
      // ท้องฟ้าไล่สีตามความสูง
      let i = 0; while (i < SKY.length - 2 && h > SKY[i + 1][0]) i++;
      const k = clamp((h - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0])), q = g.createLinearGradient(0, 0, 0, H);
      [0, 0.52, 1].forEach((p, n) => q.addColorStop(p, `rgb(${SKY[i][n + 1].map((v, m) => Math.round(v + (SKY[i + 1][n + 1][m] - v) * k)).join()})`));
      g.fillStyle = q; g.fillRect(0, 0, W, H);
      if (h < 2.4) glow(W * 0.8, H * (0.1 + h * 0.12), H * 0.42, '255,250,225', 0.75 * (1 - h / 2.4));
      if (space > 0) {
        glow(W * 0.15, H * 0.3, W * 0.9, '150,90,220', 0.24 * space); glow(W * 0.95, H * 0.72, W * 0.9, '40,130,230', 0.22 * space);
        g.lineCap = 'round';
        for (let n = 0; n < 84; n++) {
          const z = 0.25 + rnd(n) * 0.9, y = ((rnd(n + 200) + h * z * 0.42) % 1.06 - 0.03) * H, x = rnd(n + 400) * W, a = space * (0.45 + 0.55 * Math.abs(Math.sin(t * 2 + n)));
          g.strokeStyle = `rgba(${n % 5 ? '255,255,255' : '255,226,150'},${a})`; g.lineWidth = 0.9 + z * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 0.01 - z * z * 15 * speed); g.stroke();
        }
        const pass = (s, v, gap) => -0.2 + (Math.max(0, h - s) * v) % gap;
        if (h > 3) put(ART.moon, W * 0.83, pass(3, 0.17, 2.1) * H, u * 46, space); if (h > 5.2) put(ART.planet, W * 0.15, pass(5.2, 0.24, 2.4) * H, u * 56, space, -0.1);
      }
      const cloud = front => CLOUDS.forEach(([a, x, s, z, n]) => { if ((z > 1) === front) put(ART['cloud' + n], x * W + Math.sin(t * 0.5 + a * 9) * 5, H * 0.34 + (h - a) * H * z, u * 58 * s, 0.96); });
      // หมอก: กลางวันขาว สูงขึ้นอมชมพูม่วง
      const dusk = ramp(1.5, 2.6, h), fog = front => FOG.forEach(([a, z, s, th, al, v]) => {
        if ((z > 1) !== front) return;
        const y = H * 0.4 + (h - a) * H * z, fh = H * th, fw = Math.round(W * s); if (y - fh / 2 > H || y + fh / 2 < 0) return;
        const x = Math.round(-(((t * v + a * 977) % fw) + fw) % fw);
        for (const [m, k] of [[fogDay, 1 - dusk], [fogDusk, dusk]]) if (k > 0.01) { g.globalAlpha = al * k; for (let i = 0; i < 2; i++) g.drawImage(m, x + i * fw, y - fh / 2, fw, fh); }
        g.globalAlpha = 1;
      });
      // ม่านหมอกทั้งจอ หนาสุดตอนอยู่กลางชั้นเมฆ
      const veil = a => { const k = ramp(0.35, 1.35, h) * (1 - ramp(1.7, 2.5, h)) * a; if (k < 0.01) return; const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, `rgba(255,255,255,${k * 0.35})`); q.addColorStop(0.55, `rgba(255,255,255,${k})`); q.addColorStop(1, `rgba(236,244,255,${k})`); g.fillStyle = q; g.fillRect(0, 0, W, H); };
      // ขอบบรรยากาศโลกเรืองแสงด้านล่างเมื่อพ้นเมฆ
      const rim = ramp(2, 3, h) * (1 - ramp(4.5, 8, h) * 0.6);
      if (rim > 0) { const q = g.createLinearGradient(0, H * 0.55, 0, H); q.addColorStop(0, 'rgba(120,190,255,0)'); q.addColorStop(0.6, `rgba(130,170,255,${0.22 * rim})`); q.addColorStop(1, `rgba(255,190,225,${0.5 * rim})`); g.fillStyle = q; g.fillRect(0, H * 0.55, W, H * 0.45); }
      veil(0.26); fog(false); cloud(false);
      // เนินหน้าโรงพยาบาล
      const gy = pad + h * H + sy * 0.6, hw = 300 * hs, hh = 150 * hs, top = gy - hh * 0.487;
      if (top < H) { put(ART.hill, cx + sx * 0.6, top + hh / 2, hw); const e = g.createLinearGradient(0, top + hh * 0.62, 0, top + hh * 1.7); e.addColorStop(0, 'rgba(70,196,104,0)'); e.addColorStop(0.35, '#46c468'); e.addColorStop(1, '#2a9150'); g.fillStyle = e; g.fillRect(0, top + hh * 0.62, W, H * 2); }
      // จรวด
      const dip = f > 0 ? 0.045 * H * Math.sin(Math.PI * clamp(f / 0.34)) - 1.25 * H * clamp((f - 0.28) / 0.55) ** 2.4 : 0, fl = ramp(LIFT, LIFT + 1.6, t);
      const rx = cx + sx + Math.sin(t * 1.1) * W * 0.022 * fl, ry = homeY(t) + sy + dip + Math.sin(t * 2.1) * H * 0.007 * fl, tilt = Math.sin(t * 1.1 + 0.9) * 0.045 * fl;
      // ควัน: ช่วงติดเครื่องฟุ้งออกข้างตามพื้น · ช่วงบินเป็นทางยาวด้านล่าง
      const puffs = front => { for (let n = Math.max(12, Math.floor((t - 2.6) / 0.036)); n * 0.036 < t; n++) {
        const s = n * 0.036, age = t - s, low = s < LIFT + 0.45, life = low ? 2.5 : 1.05, r = rnd(n), v = rnd(n + 77);
        if (age > life || (low ? v > 0.62 : false) !== front) continue;
        const p = age / life, d = (h - alt(s)) * H, side = r * 2 - 1;
        if (low) put(ART.smoke, cx + Math.sign(side) * (0.12 + Math.abs(side)) * W * 0.62 * (1 - (1 - p) ** 2.4), pad + (h * H) + u * 3 - v * 16 * u * p, u * (17 + 40 * p ** 0.6) * (0.7 + v * 0.5), 0.97 * (1 - p ** 2.2), r * 5 + age * 0.4 * side);
        else put(ART.smoke, cx + side * u * (3 + 26 * p), homeY(s) + 70 * u + d + 40 * age, u * (13 + 34 * p), 0.8 * (1 - p) ** 1.3 * (1 - 0.92 * ramp(2.2, 4, h)), r * 6);
      } };
      puffs(false);
      g.save(); g.translate(rx, ry); g.rotate(tilt);
      if (fire > 0) {
        const pw = fire * (0.55 + 0.45 * speed) * (f > 0.25 ? 1.7 : 1), fk = 1 + 0.09 * Math.sin(t * 47) + 0.06 * Math.sin(t * 91), l = Math.min(u * 66 * pw * fk, Math.max(9 * u, pad + h * H - ry - 52 * u)), w = u * 12.2;
        glow(0, 72 * u, u * 74 * pw, '255,170,70', 0.55); g.translate(0, 63 * u);
        flame(w * 1.12, l * 1.18, [[0, 'rgba(255,122,40,.95)'], [0.45, 'rgba(255,84,48,.75)'], [1, 'rgba(255,70,60,0)']]); flame(w * 0.84, l * 0.86, [[0, '#ffd45e'], [0.5, 'rgba(255,176,46,.95)'], [1, 'rgba(255,140,40,0)']]); flame(w * 0.5, l * 0.54, [[0, '#ffffff'], [0.55, 'rgba(255,248,205,.95)'], [1, 'rgba(255,230,130,0)']]);
        g.translate(0, -63 * u);
      }
      const fr = Math.round(10 + 10 * Math.sin(t * 1.25) * fl);
      if (ART.rocket.naturalWidth) g.drawImage(ART.rocket, fr % 7 * RW, Math.floor(fr / 7) * RH, RW, RH, -46 * u, -73 * u, 92 * u, 146 * u);
      g.restore();
      puffs(true); fog(true); cloud(true); veil(0.12);
      // ฉากจบ: วงสีฟ้าของหน้าโลโก้ขยายจากกลางจอ แล้วโลโก้เด้งขึ้นมา
      if (f > 0.55) {
        const p = ramp(0.55, 1.15, f), r = Math.hypot(W, H) * 0.75 * p; glow(logo.x, logo.y, r * 1.35 + 60, '255,255,255', 0.75 * (1 - p));
        g.fillStyle = '#0279b8'; g.beginPath(); g.arc(logo.x, logo.y, r, 0, 7); g.fill();
        const b = clamp((f - 0.78) / 0.55) - 1, s = b > -1 ? 1 + 2.4 * b ** 3 + 1.4 * b * b : 0;
        if (s > 0) { glow(logo.x, logo.y, logo.w * 0.62 * s, '255,255,255', 0.3 * (1 - ramp(1.1, 1.5, f))); put(ART.logo, logo.x, logo.y, logo.w * s); }
      }
    };
    // วงโคจร: ดาวหางวิ่งรอบโลโก้ ทิ้งเส้นแสงฟ้า→เขียว ครบวง = เสร็จ · ขนาดวาด 160 หน่วย
    const orb = box.querySelector('.u3-orb'), o = orb.getContext('2d'), pct = box.querySelector('.u3-txt i'), TAU = Math.PI * 2;
    orb.width = orb.height = 160 * Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    let shown = 0, last = -1;
    const mix = q => (q < 0.6 ? [63 + 103 * q / 0.6, 189 + 38 * q / 0.6, 248 - 138 * q / 0.6] : [166 + 89 * (q - 0.6) / 0.4, 227 + 28 * (q - 0.6) / 0.4, 110 + 120 * (q - 0.6) / 0.4]).map(Math.round).join();
    const spark = (x, y, r, a, turn = 0) => { o.save(); o.translate(x, y); o.rotate(turn); o.fillStyle = `rgba(255,255,255,${a})`; o.beginPath(); for (let n = 0; n < 8; n++) { const d = n % 2 ? r * 0.28 : r, w = n * Math.PI / 4; o.lineTo(Math.cos(w) * d, Math.sin(w) * d); } o.closePath(); o.fill(); o.restore(); };
    const halo = (x, y, r, rgb, a) => { const q = o.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); o.fillStyle = q; o.fillRect(x - r, y - r, r * 2, r * 2); };
    /** t = วินาทีตั้งแต่เริ่ม · d = วินาทีตั้งแต่ไฟล์พร้อม (ติดลบ = ยังโหลดอยู่) · เน็ตช้า = ค่อยๆ ขยับ ไม่หยุดนิ่ง */
    const ring = (t, d) => {
      const T = FLY_MS / 1000, base = t < T ? 0.92 * (1 - (1 - t / T) ** 1.7) : 0.92 + 0.07 * (1 - Math.exp((T - t) / 9));
      if (d < 0) shown = base;
      const p = d < 0 ? base : shown + (1 - shown) * ramp(0, 0.4, d), R = 60, tip = p * TAU, c = 80, at = w => [c + Math.sin(w) * R, c - Math.cos(w) * R];
      if (Math.floor(p * 100) !== last) { last = Math.floor(p * 100); pct.textContent = `${last}%`; }
      o.setTransform(orb.width / 160, 0, 0, orb.width / 160, 0, 0); o.clearRect(0, 0, 160, 160);
      const disc = o.createRadialGradient(c, c - 18, 6, c, c, 54); disc.addColorStop(0, 'rgba(40,140,222,.95)'); disc.addColorStop(1, 'rgba(5,70,146,.92)');
      o.fillStyle = disc; o.beginPath(); o.arc(c, c, 48, 0, TAU); o.fill();
      for (let n = Math.ceil(p * 36); n < 36; n++) { const [x, y] = at(n / 36 * TAU); o.fillStyle = 'rgba(255,255,255,.5)'; o.beginPath(); o.arc(x, y, 1.5, 0, TAU); o.fill(); } // ทางโคจรเป็นจุดดาว
      const seg = 200, n1 = Math.ceil(p * seg), run = (t * 0.55) % 1.35;
      o.lineCap = 'round'; o.lineWidth = 13; o.strokeStyle = 'rgba(190,240,255,.14)'; o.beginPath(); o.arc(c, c, R, -TAU / 4, tip - TAU / 4); o.stroke();
      o.lineWidth = 6.5;
      for (let n = 0; n < n1; n++) {
        const q = n / n1, shine = still ? 0 : Math.exp(-(((q - run) * 9) ** 2)); // แสงวิ่งไปตามเส้นตลอดเวลา
        o.lineCap = n ? 'butt' : 'round'; o.strokeStyle = `rgb(${mix(Math.min(1, q + shine * 0.45))})`; o.beginPath(); o.arc(c, c, R, n / seg * TAU - TAU / 4, Math.min(tip, (n + 1.6) / seg * TAU) - TAU / 4); o.stroke();
      }
      const [hx, hy] = at(tip), done = d < 0 ? 0 : ramp(0.3, 0.75, d), head = 1 - done;
      if (!still) for (let n = 1; n < 9; n++) { const k = (t * 1.3 + n / 8) % 1, [x, y] = at(tip - k * 0.75), j = (rnd(n) - 0.5) * 20 * k; spark(x + Math.sin(tip) * j, y - Math.cos(tip) * j, 2.8 * (1 - k), 0.85 * (1 - k) * head, n); } // ละอองดาวตามหลัง
      halo(hx, hy, 19, '255,255,255', 0.85 * head); spark(hx, hy, 11 + (still ? 0 : Math.sin(t * 5)), head, t * 0.9);
      if (d > 0.3) { // ครบวง → แสงแผ่ออกหนึ่งครั้งพร้อมดาวกระจาย
        o.strokeStyle = `rgba(255,255,255,${0.9 * (1 - done)})`; o.lineWidth = 3; o.beginPath(); o.arc(c, c, R + 16 * done, 0, TAU); o.stroke();
        for (let n = 0; n < 10; n++) { const w = n / 10 * TAU + 0.3, r = R - 4 + 20 * done; spark(c + Math.sin(w) * r, c - Math.cos(w) * r, 6 * Math.sin(Math.PI * done), 1, w); }
      }
      if (ART.logo.naturalWidth) o.drawImage(ART.logo, c - 31, c - 31, 62, 62);
    };
    const t0 = performance.now();
    let endAt = 0, okAt = 0;
    const tick = now => {
      if (!box.isConnected) { window.removeEventListener('resize', size); return; }
      if (still) paint(5, -1); else paint((now - t0) / 1000, endAt ? (now - endAt) / 1000 : -1);
      ring(Math.max(0, now - t0) / 1000, okAt ? Math.max(0, now - okAt) / 1000 : -1);
      requestAnimationFrame(tick);
    };
    tick(t0);
    /** ไฟล์พร้อมแล้ว → เล่นให้ครบเวลา แล้วพุ่งออกจอ เหลือโลโก้ · เน็ตหลุด = false */
    return async () => {
      await wait(Math.max(0, FLY_MS - (performance.now() - t0)));
      if (!await Promise.race([fetchInfo(), wait(8000)])) return false;
      okAt = performance.now(); box.querySelector('.u3-txt b').textContent = 'เสร็จแล้ว';
      await wait(750);
      endAt = performance.now(); box.classList.add('go');
      await wait(2050);
      return true;
    };
  }

  /** ป๊อปอัปมีปุ่มเริ่มอัปเดต · ready = เปิดแอปมาได้ไฟล์ใหม่แล้ว ยังต้องกดเริ่มเองเหมือนกัน */
  function showUpdate(info, ready) {
    open = true;
    preload(); // โหลดภาพรอไว้ตั้งแต่ตอนเด้งบอก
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
      const land = fly(box, info.version, from);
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
  });
  // กลับมาเปิดแอป / ทุก 15 นาที → ตรวจอีกครั้ง
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  setInterval(check, 15 * 60 * 1000);
})();
