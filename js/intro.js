/* ฉากเปิดตัวสำหรับผู้ใช้ใหม่ (ยังไม่เคยกรอกข้อมูล): โลโก้กอดกัน → ลอยขึ้นทะลุเมฆ → พระอาทิตย์ขึ้น → ปุ่มเริ่ม
   ต่อจากหน้าโลโก้ตอนเปิดแอปพอดีตำแหน่ง · ใช้เฉพาะ transform/opacity · แตะจอ = ข้ามไปตอนจบ
   เครื่องตั้ง "ลดการเคลื่อนไหว" = เห็นภาพตอนจบเลย */
const Intro = (() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const SPRING = 'cubic-bezier(.22, 1.36, .36, 1)', SOFT = 'cubic-bezier(.16, .84, .28, 1)';
  // เมฆ [ซ้าย, กว้าง (% ของจอแนวตั้ง), ล่าง (ส่วนของทะเลเมฆ %), รูป, ลอยช้าเร็ว (วินาที)]
  const BACK = [[-26, 74, 62, 1, 11], [22, 62, 70, 2, 9], [58, 76, 58, 1, 13]];
  const FRONT = [[-38, 88, 17, 1, 12], [14, 90, 13, 2, 10], [54, 88, 14, 1, 14]];
  // เมฆที่บินผ่านตอนลอยขึ้น [ซ้าย, กว้าง, รูป, เริ่ม (ms), นาน (ms), อยู่หน้าโลโก้]
  const RUSH = [[-30, 90, 1, 0, 1150, 0], [46, 84, 2, 120, 1050, 0], [-44, 130, 1, 330, 950, 1], [30, 124, 1, 460, 900, 1], [-10, 96, 2, 760, 1000, 0], [52, 90, 1, 900, 950, 0]];
  const PALS = ['apple', 'plaster', 'moonGood'];
  const img = n => `img/up-cloud${n}.webp`;
  // ขนาดเมฆอิงจอแนวตั้งเสมอ จอกว้าง (แท็บเล็ต คอม) ใช้เมฆหลายก้อนแทนการขยาย
  const spot = (u, x, w) => `left:calc(50% + ${((x - 50) * u).toFixed(1)}px);width:${(w * u).toFixed(1)}px`;
  const bank = (list, u) => { const n = Math.ceil(Math.max(0, Math.max(innerWidth, innerHeight) / u - 100) / 192); return Array.from({ length: n * 2 + 1 }, (_, i) => (i - n) * 96).flatMap(dx => list.map(([x, w, b, k, s]) => `<img src="${img(k)}" alt="" style="${spot(u, x + dx, w)};bottom:${b}%;--s:${s}s">`)).join(''); };

  /** done = เรียกตอนเมฆปิดจอมิดแล้ว (หน้ากรอกข้อมูลรออยู่ข้างหลัง) */
  function open(done) {
    const root = document.documentElement, splash = document.getElementById('splash'), still = !Wow.ok(), u = Math.min(innerWidth, innerHeight * 0.56) / 100;
    const behind = ['#app', '#hero', '.app-header', '.app-nav'].map(s => document.querySelector(s));
    const el = document.createElement('section');
    el.id = 'intro'; el.className = 'intro no-print'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'inName');
    el.innerHTML = `<i class="in-sky"></i><i class="in-dawn"></i>
      <div class="in-sun"><i class="in-rays"></i><i class="in-glow"></i><i class="in-disc"></i></div>
      <div class="in-sea back">${bank(BACK, u)}</div>
      <i class="in-cover"></i>
      <div class="in-rush">${RUSH.filter(r => !r[5]).map(r => `<img src="${img(r[2])}" alt="">`).join('')}</div>
      <div class="in-top">
        <span class="in-logo">${document.querySelector('#brandBtn svg').outerHTML}</span>
        <p class="in-hi">ยินดีต้อนรับสู่</p>
        <h1 id="inName" tabindex="-1"><span>LEK Health</span></h1>
        <p class="in-sub">ดูแลสุขภาพง่ายๆ ทุกวัน</p>
      </div>
      <div class="in-pals" aria-hidden="true">${PALS.map(k => `<span><i>${Mascot(k)}</i></span>`).join('')}</div>
      <div class="in-sea front">${bank(FRONT, u)}</div>
      <div class="in-rush top">${RUSH.filter(r => r[5]).map(r => `<img src="${img(r[2])}" alt="">`).join('')}</div>
      <div class="in-act"><button type="button" class="btn primary big">เริ่มกันเลย</button></div>`;
    document.body.append(el); root.classList.add('intro-on'); behind.forEach(b => { if (b) b.inert = true; });
    const q = s => el.querySelector(s), all = s => [...el.querySelectorAll(s)], btn = q('button');

    let anims = [], playing = false, skipAt = -1e4, gone = false;
    const run = (node, frames, delay, duration, easing = SOFT, fill = 'backwards') => { const a = node.animate(frames, { delay, duration, easing, fill }); anims.push(a); return a; };
    const timers = [], at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const settle = () => { if (!playing) return; playing = false; timers.forEach(clearTimeout); anims.forEach(a => a.finish()); anims = []; el.classList.add('idle'); setTimeout(() => { if (!gone) Wow.prep('day'); }, 500); };

    function play() {
      playing = true;
      // โลโก้กับชื่อเริ่มจากตำแหน่งเดียวกับหน้าโลโก้ แล้วลอยไปที่ของมัน
      const from = (node, src) => { const a = node.getBoundingClientRect(), b = src.getBoundingClientRect(); return `translate3d(${b.left + b.width / 2 - a.left - a.width / 2}px, ${b.top + b.height / 2 - a.top - a.height / 2}px, 0) scale(${b.width / a.width})`; };
      const logo = q('.in-logo'), name = q('h1 span'), L = from(logo, splash.querySelector('.lz-logo')), N = from(name, splash.querySelector('.lz-name'));
      const [lx, ly] = Wow.mid(splash.querySelector('.lz-logo')), C = 1000, FLY = 1250, ease = 'cubic-bezier(.62, 0, .14, 1)';
      // 1) ตัวเล็กกระโดดเข้ามากอด ตัวใหญ่โยกรับ
      run(q('.in-logo svg > g > g'), Wow.HUG.big, 120, 950, 'ease-in-out');
      run(q('.in-logo svg > g > path'), Wow.HUG.small, 160, 860, 'ease-in-out');
      at(780, () => Wow.burst(lx + 20, ly, 'sun', { n: 16, v: 360, up: 120, life: 1 }));
      // 2) ลอยขึ้น: พื้นฟ้าเปิดเป็นท้องฟ้า เมฆวิ่งผ่านลงข้างล่าง
      run(q('.in-cover'), [{ opacity: 1 }, { opacity: 0 }], C + 60, 900, 'ease-in-out');
      const order = [...RUSH.filter(r => !r[5]), ...RUSH.filter(r => r[5])];
      all('.in-rush img').forEach((im, i) => { const [x, w, , d, ms] = order[i]; im.style.cssText = spot(u, x, w); run(im, [{ transform: 'translate3d(0, -75vh, 0) scale(.9)', opacity: 1 }, { opacity: 1, offset: 0.85 }, { transform: 'translate3d(0, 135vh, 0) scale(1.5)', opacity: 0.9 }], C + d, ms, 'cubic-bezier(.4, 0, .7, .8)'); });
      run(logo, [{ transform: L }, { transform: 'none' }], C, FLY, ease); run(name, [{ transform: N }, { transform: 'none' }], C, FLY, ease);
      // 3) ทะเลเมฆกับพระอาทิตย์ขึ้นมารับ
      run(q('.in-sea.back'), [{ transform: 'translate3d(0, 100%, 0)' }, { transform: 'none' }], C + 620, 1300);
      run(q('.in-sea.front'), [{ transform: 'translate3d(0, 110%, 0)' }, { transform: 'none' }], C + 780, 1300);
      run(q('.in-sun'), [{ transform: 'translate3d(0, 46vh, 0) scale(.7)' }, { transform: 'none' }], C + 900, 1700, 'cubic-bezier(.2, .8, .25, 1)');
      run(q('.in-dawn'), [{ opacity: 0 }, { opacity: 1 }], C + 700, 1200, 'ease-in-out'); // สีส้มมาทีหลัง ไม่งั้นปนกับพื้นฟ้าเป็นสีเทา
      run(q('.in-rays'), [{ opacity: 0 }, { opacity: 1 }], C + 1700, 1100, 'ease-out');
      // 4) คำต้อนรับ เพื่อนๆ โผล่จากเมฆ แล้วปุ่มเด้งขึ้นมา
      const up = [{ opacity: 0, transform: 'translate3d(0, 22px, 0)' }, { opacity: 1, transform: 'none' }];
      run(q('.in-hi'), up, C + 1080, 620); run(q('.in-sub'), up, C + 1260, 620);
      all('.in-pals > span').forEach((p, i) => run(p, [{ opacity: 0, transform: 'translate3d(0, 130%, 0) rotate(-10deg)' }, { opacity: 1, offset: 0.12 }, { opacity: 1, transform: 'none' }], C + 1560 + [140, 0, 280][i], 780, SPRING));
      run(q('.in-act'), [{ opacity: 0, transform: 'translate3d(0, 90px, 0) scale(.9)' }, { opacity: 1, offset: 0.4 }, { opacity: 1, transform: 'none' }], C + 2100, 720, SPRING);
      at(C + FLY - 40, () => { const [x, y] = Wow.mid(logo); Wow.burst(x, y, 'day', { n: 20, v: 420, up: 60, life: 1.5, g: 380 }); });
      at(C + 2900, settle);
      splash.remove();
    }

    const leave = () => {
      if (gone) return; gone = true; timers.forEach(clearTimeout);
      const end = () => { el.remove(); root.classList.remove('intro-on'); behind.forEach(b => { if (b) b.inert = false; }); done(); };
      if (!Wow.ok()) { end(); return; }
      const [x, y] = Wow.mid(btn); Wow.burst(x, y - 20, 'day', { n: 22, v: 460, up: 260 });
      el.style.zIndex = 58; el.style.pointerEvents = 'none'; // เมฆปิดทับฉากนี้ แล้วแหวกออกเป็นหน้ากรอกข้อมูล
      setTimeout(() => Wow.clouds('day', end), 160);
    };
    el.addEventListener('pointerdown', () => { if (playing) { skipAt = performance.now(); settle(); } });
    btn.addEventListener('click', e => { if (e.isTrusted && performance.now() - skipAt < 450) return; settle(); leave(); }); // แตะเพื่อข้าม ไม่นับเป็นกดปุ่ม

    const pics = all('.in-sea img, .in-rush img').map(i => i.decode().catch(() => {}));
    Promise.race([Promise.all([document.fonts.ready, wait(650), ...pics]), wait(2000)]).catch(() => {}).then(() => {
      if (still || !Wow.ok()) { splash.remove(); el.classList.add('idle'); } else play(); // วัดตำแหน่งโลโก้ก่อนเอาคลาส boot ออก
      root.classList.remove('boot');
      q('h1').focus({ preventScroll: true });
    });
  }
  return { open };
})();
