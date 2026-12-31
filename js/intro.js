/* หน้าต้อนรับผู้ใช้ใหม่ (ยังไม่เคยกรอกข้อมูล): หนังบอลลูน (js/film.js) → โลโก้ → บอลลูนลอยเหนือเมฆ → ปุ่มเริ่ม
   ใช้เฉพาะ transform/opacity · แตะจอ = ข้าม · เล่นหนังไม่ได้ = เริ่มจากโลโก้แล้วเปิดเป็นท้องฟ้าเลย
   เครื่องตั้ง "ลดการเคลื่อนไหว" = เห็นภาพตอนจบเลย */
const Intro = (() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const SPRING = 'cubic-bezier(.22, 1.36, .36, 1)', SOFT = 'cubic-bezier(.16, .84, .28, 1)';

  /** done = เรียกตอนเมฆปิดจอมิดแล้ว (หน้ากรอกข้อมูลรออยู่ข้างหลัง) */
  function open(done) {
    const root = document.documentElement, splash = document.getElementById('splash'), still = !Wow.ok();
    const behind = ['#app', '#hero', '.app-header', '.app-nav'].map(s => document.querySelector(s));
    const el = document.createElement('section');
    el.id = 'intro'; el.className = 'intro no-print'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'inName');
    el.innerHTML = `<img class="in-bg" src="img/welcome.webp" alt=""><i class="in-shade"></i>
      <i class="in-cover"></i>
      <div class="in-top">
        <span class="in-logo">${document.querySelector('#brandBtn svg').outerHTML}</span>
        <p class="in-hi">ยินดีต้อนรับสู่</p>
        <h1 id="inName" tabindex="-1"><span>LEK Health</span></h1>
        <p class="in-sub">ดูแลสุขภาพง่ายๆ ทุกวัน</p>
      </div>
      <div class="in-act"><button type="button" class="btn primary big">เริ่มกันเลย</button></div>`;
    root.classList.remove('draw'); // ผู้ใช้ใหม่มีหนังบอลลูนของตัวเอง
    document.body.append(el); root.classList.add('intro-on'); behind.forEach(b => { if (b) b.inert = true; });
    const q = s => el.querySelector(s), btn = q('button');

    let anims = [], playing = false, skipAt = -1e4, gone = false;
    const run = (node, frames, delay, duration, easing = SOFT, fill = 'backwards') => { const a = node.animate(frames, { delay, duration, easing, fill }); anims.push(a); return a; };
    const timers = [], at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const settle = () => { if (!playing) return; playing = false; timers.forEach(clearTimeout); anims.forEach(a => a.finish()); anims = []; el.classList.add('idle'); setTimeout(() => { if (!gone) Wow.prep('day'); }, 500); };

    /** C = โลโก้ค้างกลางจอนานเท่าไรก่อนเปิดเป็นท้องฟ้า */
    function play(C) {
      playing = true;
      // โลโก้กับชื่อเริ่มจากตำแหน่งเดียวกับหน้าโลโก้ แล้วลอยไปที่ของมัน
      const from = (node, src) => { const a = node.getBoundingClientRect(), b = src.getBoundingClientRect(); return `translate3d(${b.left + b.width / 2 - a.left - a.width / 2}px, ${b.top + b.height / 2 - a.top - a.height / 2}px, 0) scale(${b.width / a.width})`; };
      const logo = q('.in-logo'), name = q('h1 span'), L = from(logo, splash.querySelector('.lz-logo')), N = from(name, splash.querySelector('.lz-name'));
      const FLY = 1250, ease = 'cubic-bezier(.62, 0, .14, 1)', up = [{ opacity: 0, transform: 'translate3d(0, 22px, 0)' }, { opacity: 1, transform: 'none' }];
      run(q('.in-logo svg > g > g'), Wow.HUG.big, 120, 950, 'ease-in-out');
      run(q('.in-logo svg > g > path'), Wow.HUG.small, 160, 860, 'ease-in-out');
      run(q('.in-cover'), [{ opacity: 1 }, { opacity: 0 }], C + 60, 1200, 'ease-in-out');
      run(q('.in-bg'), [{ transform: 'scale(1.16)' }, { transform: 'none' }], C, 2300);
      run(logo, [{ transform: L }, { transform: 'none' }], C, FLY, ease); run(name, [{ transform: N }, { transform: 'none' }], C, FLY, ease);
      run(q('.in-hi'), up, C + 1000, 620); run(q('.in-sub'), up, C + 1180, 620);
      run(q('.in-act'), [{ opacity: 0, transform: 'translate3d(0, 90px, 0) scale(.9)' }, { opacity: 1, offset: 0.4 }, { opacity: 1, transform: 'none' }], C + 1500, 720, SPRING);
      at(C + FLY - 40, () => { const [x, y] = Wow.mid(logo); Wow.burst(x, y, 'day', { n: 20, v: 420, up: 60, life: 1.5, g: 380 }); });
      at(C + 2350, settle);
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

    const pic = q('.in-bg').decode().catch(() => {});
    Film.play(splash, 'balloon').then(async how => {
      // หนังจบ: รอโลโก้เด้งเข้าที่ก่อนวัดตำแหน่ง · ไม่มีหนัง: รอฟอนต์กับภาพพื้นหลังพร้อม
      if (how) await Promise.race([Promise.all([pic, wait(how === 'end' ? 780 : 280)]), wait(2000)]);
      else await Promise.race([Promise.all([document.fonts.ready, wait(650), pic]), wait(2500)]).catch(() => {});
      if (still || !Wow.ok()) { splash.remove(); el.classList.add('idle'); } else play(how ? 350 : 1000); // วัดตำแหน่งโลโก้ก่อนเอาคลาส boot ออก
      root.classList.remove('boot');
      q('h1').focus({ preventScroll: true });
    });
  }
  return { open };
})();
