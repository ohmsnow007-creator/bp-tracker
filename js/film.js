/* หนังสั้น 3 มิติ (ปั้นและเรนเดอร์ด้วย Blender) เล่นทับหน้าโลโก้: บอลลูน = หน้าต้อนรับผู้ใช้ใหม่ (js/intro.js) · ต้นไม้ = หน้าอัปเดต (js/update.js)
   หนังจบตรงภาพโลโก้พอดี แล้วโลโก้ตัวจริง (SVG) รับช่วงต่อจากตำแหน่งเดียวกัน จึงคมและไม่ผิดสัดส่วน
   ระหว่างรอไฟล์เห็นโลโก้ตามปกติ · เล่นไม่ได้ (เน็ตช้า ประหยัดแบต จอกว้าง ลดการเคลื่อนไหว ปิดลูกเล่น) → คืน false */
const Film = (() => {
  const W = 720, H = 1560, WAIT = 7000; // รอภาพแรกนานสุด (ms)
  const END = { balloon: { x: 355.5, y: 720.5, w: 1292.3 }, tree: { x: 360, y: 720.7, w: 411.5 } }; // โลโก้บนภาพสุดท้ายของหนัง: กลาง x, กลาง y, กว้าง (หน่วยเดียวกับหนัง)

  /** จับความลื่นระหว่างเล่นอนิเมชั่น · ค้างเกิน 70 ms ตั้งแต่ 4 ครั้ง = เครื่องช้า → ครั้งหน้าใช้ชุดเบา (window.slowPhone ใน index.html) · คืนฟังก์ชันหยุดจับ */
  function watch() {
    let last = 0, bad = 0, on = true;
    const tick = t => { if (!on) return; if (last && t - last > 70) bad++; last = t; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    return () => { if (!on) return; on = false; if (bad < 4 || document.hidden) return; window.slowPhone = true; try { localStorage.setItem('bplog.slow', Date.now()); } catch { /* เก็บไม่ได้ ก็ใช้ชุดเต็มต่อ */ } };
  }
  /** โหลดหนังทั้งไฟล์ก่อนเล่น จึงไม่สะดุดกลางเรื่อง · คืนที่อยู่ของไฟล์ในเครื่อง (ใช้เสร็จแล้ว revoke) */
  const load = (name, signal) => fetch(`img/film-${name}.mp4`, { signal }).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => URL.createObjectURL(b));
  const element = () => { const v = document.createElement('video'); v.className = 'lz-film'; v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); return v; };
  /** โลโก้ตัวจริงเริ่มทับโลโก้ในหนังพอดี แล้วเด้งไปที่ของมัน · whole = หนังแสดงเต็มความสูงจอ (จอกว้าง) */
  function land(z, name, whole) {
    const c = END[name], group = z.querySelector('.lz-group'), o = z.getBoundingClientRect(), g = group.getBoundingClientRect(), l = z.querySelector('.lz-logo').getBoundingClientRect(), s = whole ? o.height / H : Math.max(o.width / W, o.height / H);
    const cx = l.left + l.width / 2, cy = l.top + l.height / 2, x = o.left + o.width / 2 + (c.x - W / 2) * s, y = o.top + o.height / 2 + (c.y - H / 2) * s;
    group.style.transformOrigin = `${cx - g.left}px ${cy - g.top}px`;
    group.animate([{ transform: `translate(${x - cx}px, ${y - cy}px) scale(${c.w * s / l.width})` }, { transform: 'none' }], { duration: 720, delay: 100, fill: 'backwards', easing: 'cubic-bezier(.3, 1.16, .4, 1)' });
    z.querySelector('.lz-name').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, delay: 460, fill: 'backwards', easing: 'ease-out' });
  }

  /** z = หน้าโลโก้ (#splash) · คืน 'end' เล่นจบ · 'skip' ผู้ใช้แตะข้าม · false เล่นไม่ได้ */
  function play(z, name) {
    if (!Wow.ok() || innerWidth > innerHeight * 0.72) return Promise.resolve(false);
    return new Promise(res => {
      const v = element(), stop = new AbortController();
      let url = '', live = false, over = false, dog = 0;
      const finish = how => {
        if (over) return; over = true; clearTimeout(dog); z.removeEventListener('click', tap); document.removeEventListener('visibilitychange', hide);
        if (!live) stop.abort();
        v.pause();
        const clean = () => { v.remove(); if (url) URL.revokeObjectURL(url); };
        if (live) v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: how === 'end' ? 100 : 260, fill: 'forwards' }).onfinish = clean; else clean();
        if (how === 'end') land(z, name);
        res(how);
      };
      const tap = () => { if (live) finish('skip'); }, hide = () => { if (document.hidden) finish(live ? 'skip' : false); };
      z.addEventListener('click', tap); document.addEventListener('visibilitychange', hide);
      dog = setTimeout(() => finish(false), WAIT);
      v.addEventListener('ended', () => finish('end')); v.addEventListener('error', () => finish(false));
      v.addEventListener('timeupdate', () => {
        if (live || over || !v.currentTime) return;
        live = true; clearTimeout(dog); dog = setTimeout(() => finish('end'), (v.duration - v.currentTime) * 1000 + 2500); // เผื่อเครื่องสะดุดกลางเรื่อง
        v.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out', fill: 'forwards' });
      });
      load(name, stop.signal).then(u => {
        if (over) { URL.revokeObjectURL(u); return; }
        url = u; v.src = url; z.append(v);
        return v.play();
      }).catch(() => finish(false));
    });
  }
  /* ---------- เปิดแอป และแตะโลโก้: หยดมุกขาวกับเขียววาดตัวเป็นโลโก้ (img/logo-open.webp ปั้นใน Blender · -s = เงาบนพื้น) ----------
     เป็นภาพเคลื่อนไหวพื้นใส ไม่ใช่วิดีโอ → เล่นได้แม้ iPhone เปิดโหมดประหยัดแบต · ภาพสุดท้ายตรงกับโลโก้ตัวจริงพอดี
     โหลดไม่ทัน / ปิดลูกเล่น → โลโก้ขึ้นตามปกติ คืน null · เล่นได้ → คืน { end: เล่นจบ, stop: แตะข้าม } */
  const DRAW = 2520; // ความยาวภาพ (ms)
  /** ไฟล์โลโก้ (เงา · โลโก้) · ตอนเปิดแอป index.html โหลดไว้ให้แล้ว โหลดไม่ได้ = ลองใหม่ครั้งหน้า */
  const files = () => window.logoFilm || (window.logoFilm = Promise.all(['-s', window.slowPhone ? '-lite' : ''].map(k => fetch(`img/logo-open${k}.webp`).then(r => { if (!r.ok) throw 0; return r.blob(); }))).catch(() => null));
  async function draw(z) {
    const root = document.documentElement, logo = z.querySelector('.lz-logo'), name = z.querySelector('.lz-name'), show = () => root.classList.remove('draw');
    if (!root.classList.contains('draw') || !Wow.ok()) { show(); return null; }
    const late = new Promise(r => setTimeout(r, window.slowPhone ? 2600 : 1500, null)), blobs = await Promise.race([files(), late]);
    if (!blobs) { window.logoFilm = null; show(); return null; }
    const urls = blobs.map(b => URL.createObjectURL(b)), free = () => urls.forEach(u => URL.revokeObjectURL(u));
    const imgs = urls.map(() => { const i = new Image(); i.className = 'lz-draw'; i.alt = ''; return i; });
    const ready = await Promise.race([Promise.all(imgs.map((i, n) => new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = urls[n]; }))).catch(() => null), late]);
    if (!ready) { free(); show(); return null; }
    logo.prepend(imgs[0]); logo.append(imgs[1]);
    const SOFT = 'cubic-bezier(.16, .84, .28, 1)', glow = z.querySelector('.lz-bg');
    const runs = [
      name.animate([{ opacity: 0, transform: 'translate3d(0, 26px, 0)' }, { opacity: 1, transform: 'none' }], { duration: 760, delay: 1500, easing: SOFT, fill: 'backwards' }),
      glow.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 1100, delay: 900, easing: 'ease-out', fill: 'backwards', pseudoElement: '::after' }),
    ];
    const seen = watch(); let over = false, done; const end = new Promise(r => { done = r; });
    const stop = (ms = 200) => {
      if (over) return; over = true; seen(); show(); runs.forEach(a => a.finish());
      imgs.forEach(i => { i.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).onfinish = () => { i.remove(); free(); }; });
      done();
    };
    setTimeout(stop, DRAW + 60, 120);
    return { end, stop };
  }
  return { play, load, element, land, draw, watch, files };
})();
