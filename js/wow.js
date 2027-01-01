/* ลูกเล่นและอนิเมชันของแอป: โลโก้กอดกันตอนเปิด · บินทะลุเมฆตอนเข้าหน้าหลัก · พลิกหน้าสมุดตอนเปลี่ยนหน้า · แตะแล้วมีของเด้ง
   ใช้เฉพาะ transform/opacity กับผืนวาดเดียว จบแล้วลบทิ้ง ไม่กินแบต
   ปิดเองเมื่อเครื่องตั้ง "ลดการเคลื่อนไหว" หรือผู้ใช้ปิด "ลูกเล่น" ในตั้งค่า (Wow.off กำหนดจาก app.js) */
const Wow = (() => {
  const api = { off: () => false }, ok = () => !!document.body.animate && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches && !api.off();
  const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2 || !!window.slowPhone; // เครื่องเล็ก: ของน้อยลงครึ่งหนึ่ง
  const SOFT = 'cubic-bezier(.16, .84, .28, 1)', SPRING = 'cubic-bezier(.22, 1.36, .36, 1)', rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];

  /* ---------- ของที่เด้งออกมา: หัวใจ ดาว ใบไม้ … วาดบนผืนเดียว ---------- */
  const P = s => new Path2D(s);
  const SHAPE = {
    heart: P('M0 9C-10 2-12-3-12-6a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 3-2 8-12 15z'), star: P('M0-11l3.300 7.200 7.700 3.800-7.700 3.300L0 11l-3.300-7.700L-11 0l7.700-3.800z'),
    petal: P('M0-10c6 4 8 12 0 20-8-8-6-16 0-20z'), dot: P('M7 0A7 7 0 1 1-7 0 7 7 0 0 1 7 0z'), drop: P('M0-11c5 7 8 10 8 14a8 8 0 0 1-16 0c0-4 3-7 8-14z'), paper: P('M-5-8h10v16h-10z'), note: P('M-9-3h18v6h-18z'),
  };
  const KIND = {
    love: [['heart', '#ff5d7a'], ['heart', '#ff9db0'], ['star', '#ffc93a']], sun: [['star', '#ffb52e'], ['star', '#ffd968'], ['petal', '#ff9a62']], day: [['petal', '#ffffff'], ['petal', '#ff9fc0'], ['dot', '#ffd23f'], ['petal', '#7fd08a']],
    night: [['star', '#ffe27a'], ['star', '#c3b5ff'], ['dot', '#8f7bea']], food: [['petal', '#5cc46b'], ['petal', '#93dc7e'], ['heart', '#ff6b6b']], blood: [['drop', '#ff6177'], ['drop', '#ff9aa8'], ['heart', '#ff5d7a']],
    milk: [['drop', '#8fd3ff'], ['dot', '#ffffff'], ['star', '#5ab8f5']], party: [['paper', '#ff6b81'], ['paper', '#ffc93a'], ['note', '#37bfd0'], ['note', '#8b7bea'], ['paper', '#4cc38a'], ['star', '#ffd968'], ['heart', '#ff8fa3']],
  };
  let cv = null, cx = null, bits = [], last = 0;
  function tick(t) {
    const dt = Math.min(0.08, last ? (t - last) / 1000 : 0.016); last = t;
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height);
    const k = cv.k; bits = bits.filter(b => b.age < b.life && b.y < innerHeight + 40);
    bits.forEach(b => {
      b.age += dt; if (b.age < 0) return;
      const drag = Math.exp(-b.drag * dt); b.vx *= drag; b.vy = b.vy * drag + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; b.f += b.vf * dt;
      const p = b.age / b.life, s = b.s * Math.min(1, b.age * 9) * (p > 0.8 ? (1 - p) * 5 : 1), flip = b.vf ? Math.cos(b.f) : 1, c = Math.cos(b.r) * s * k, n = Math.sin(b.r) * s * k;
      cx.setTransform(c, n, -n * flip, c * flip, b.x * k, b.y * k); cx.globalAlpha = p > 0.75 ? (1 - p) * 4 : 1; cx.fillStyle = b.c; cx.fill(SHAPE[b.k]);
    });
    if (bits.length) requestAnimationFrame(tick); else { cv.remove(); cv = null; last = 0; }
  }
  /** x,y = จุดที่เด้งออกมา · n = จำนวน · v = ความแรง · up = พุ่งขึ้นเป็นหลัก */
  function burst(x, y, kind = 'love', { n = 14, v = 330, up = 120, size = 1, life = 1.1, g = 620, wide = 6.283, aim = 0 } = {}) {
    if (!ok()) return;
    if (weak) n = Math.ceil(n / 2);
    if (!cv) {
      cv = document.createElement('canvas'); cv.className = 'wow-cv no-print'; cv.setAttribute('aria-hidden', 'true'); cv.k = Math.min(devicePixelRatio || 1, weak ? 1 : 1.5);
      cv.width = innerWidth * cv.k; cv.height = innerHeight * cv.k; cx = cv.getContext('2d'); document.body.append(cv); requestAnimationFrame(tick);
    }
    const set = KIND[kind] || KIND.love;
    for (let i = 0; i < n && bits.length < 160; i++) {
      const a = aim + (i / n - 0.5) * wide + rnd(-0.2, 0.2), w = v * rnd(0.45, 1), [k, c] = pick(set), flat = k === 'paper' || k === 'note';
      bits.push({ k, c, x, y, vx: Math.cos(a) * w, vy: Math.sin(a) * w - up, g, drag: flat ? 1.9 : 1.3, r: rnd(0, 6), vr: rnd(-5, 5), f: rnd(0, 6), vf: flat ? rnd(6, 12) : 0, s: size * rnd(0.6, 1.15), age: -rnd(0, 0.05), life: life * rnd(0.75, 1.1) });
    }
  }
  const mid = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; };
  /** ฉลองเต็มจอ: พลุกระดาษจากสองมุมล่าง */
  function party() { [[-0.95, 0], [-2.19, innerWidth]].forEach(([aim, x]) => burst(x, innerHeight * 0.78, 'party', { n: 46, v: 1050, up: 160, life: 2.6, g: 560, wide: 0.75, aim, size: 1.15 })); }

  /* ---------- หน้าโลโก้: ตัวเล็กกระโดดเข้ามากอด แล้วโยกตัวเบาๆ เหมือนกล่อม (ไม่พองๆ ยุบๆ แบบหัวใจเต้น) ---------- */
  const HUG = {
    big: [{ transform: 'rotate(0)' }, { transform: 'rotate(-9deg)', offset: 0.3 }, { transform: 'rotate(6deg)', offset: 0.62 }, { transform: 'rotate(-2deg)', offset: 0.82 }, { transform: 'rotate(0)' }],
    small: [{ transform: 'none' }, { transform: 'scale(1.12, .86)', offset: 0.16 }, { transform: 'translate(5px, -21px) scale(.95, 1.08) rotate(14deg)', offset: 0.46 }, { transform: 'scale(1.13, .86)', offset: 0.72 }, { transform: 'scale(.97, 1.04)', offset: 0.86 }, { transform: 'none' }],
  };
  const pair = logo => [logo.querySelector('svg > g > g'), logo.querySelector('svg > g > path')];
  /** sway = โยกต่อไปเรื่อยๆ จนกว่าจะปิด (hugged = เพิ่งกอดกันในหนังแล้ว โยกอย่างเดียว) · คืนฟังก์ชันหยุด (ค่อยๆ กลับมาตั้งตรง) */
  function hug(z, sway, hugged) {
    if (!ok()) return null;
    const logo = z.querySelector('.lz-logo'), els = pair(logo), run = [];
    if (!hugged) run.push(els[0].animate(HUG.big, { duration: 860, delay: 40, easing: 'ease-in-out' }), els[1].animate(HUG.small, { duration: 800, delay: 60, easing: 'ease-in-out' }));
    if (sway) [5, -7].forEach((d, i) => run.push(els[i].animate([0, d, 0, -d, 0].map(a => ({ transform: `rotate(${a}deg)`, easing: 'ease-in-out' })), { duration: 4200, delay: (hugged ? 0 : 1000) + i * 160, iterations: Infinity })));
    return () => { const now = els.map(e => getComputedStyle(e).transform); run.forEach(a => a.cancel()); els.forEach((e, i) => e.animate([{ transform: now[i] }, { transform: 'none' }], { duration: 260, easing: 'ease-out' })); };
  }

  /* ---------- เข้าหน้าหลัก: บินทะลุก้อนเมฆ 3 มิติ ----------
     หนังสั้นเรนเดอร์ไว้แล้ว (img/film-gate*.mp4): ครึ่งซ้าย = แสงเงาเมฆ ครึ่งขวา = ความทึบ → WebGL ย้อมสีตามเวลาแล้ววางทับหน้าจอ
     เล่นหนังไม่ได้ (ประหยัดแบต เครื่องเก่า) → ใช้ภาพเมฆนิ่ง img/gate.webp จางเข้า แล้วขยายจางออก */
  const TINT = { day: ['84aad8', 'daeaf8', 'ffffff'], dawn: ['ac8cb4', 'ffd8c6', 'fff8ea'], dusk: ['785a9e', 'f0a69c', 'ffe8ca'], night: ['2f3d80', '7486cc', 'd6dffb'] }; // เงา · กลาง · แสง
  const FRAG = 'precision mediump float;varying vec2 v;uniform sampler2D s;uniform vec3 a,b,c;void main(){float l=texture2D(s,vec2(v.x*.5-.002*v.x+.0005,v.y)).r,k=smoothstep(.02,.97,texture2D(s,vec2(v.x*.5+.5005-.001*v.x,v.y)).r);vec3 q=mix(mix(a,b,clamp((l-.38)/.34,0.,1.)),c,clamp((l-.72)/.24,0.,1.));gl_FragColor=vec4(q*k,k);}';
  const SWAP = 0.6, CLOSE = 420; // วินาทีในหนังที่เมฆปิดจอมิดและเคลื่อนช้าที่สุด · เวลาจางเข้าของภาพนิ่ง (ms)
  let gate = null;
  function paint(tint, wide, lite) {
    const c = document.createElement('canvas'); c.width = lite ? 320 : wide ? 960 : 480; c.height = lite ? 694 : wide ? 600 : 1040; // ตั้งขนาดก่อนขอ WebGL ไม่งั้นวาดแค่มุมเดียว
    const g = c.getContext('webgl', { alpha: true, antialias: false, depth: false }); if (!g) return null;
    const p = g.createProgram(); [[g.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}'], [g.FRAGMENT_SHADER, FRAG]].forEach(([t, src]) => { const h = g.createShader(t); g.shaderSource(h, src); g.compileShader(h); g.attachShader(p, h); });
    g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return null; g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const i = g.getAttribLocation(p, 'p'); g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 2, g.FLOAT, false, 0, 0);
    g.bindTexture(g.TEXTURE_2D, g.createTexture()); [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]].forEach(([k, x]) => g.texParameteri(g.TEXTURE_2D, k, x));
    (TINT[tint] || TINT.day).forEach((h, n) => g.uniform3fv(g.getUniformLocation(p, 'abc'[n]), [0, 2, 4].map(o => parseInt(h.slice(o, o + 2), 16) / 255)));
    return { c, draw: v => { g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, v); g.drawArrays(g.TRIANGLES, 0, 3); }, end: () => { const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } };
  }
  function drop(k) { if (!k) return; k.v.pause(); k.v.remove(); if (k.url) URL.revokeObjectURL(k.url); if (k.pen) k.pen.end(); k.dead = true; }
  /** เตรียมหนังเมฆไว้ตอนหน้าบัตรว่าง พอเลื่อนเข้าแอปจะได้เล่นทันที */
  function prep(tint) {
    if (!ok()) return; const wide = innerWidth > innerHeight * 0.8, lite = !wide && !!window.slowPhone, key = `${tint}|${wide}|${lite}`; if (gate && gate.key === key) return; drop(gate);
    const k = gate = { key, fps: lite ? 30 : 60, v: Film.element(), url: '', pen: null, ready: false, dead: false, still: new Image() }; k.still.src = 'img/gate.webp'; k.v.className = 'wow-gate-v';
    Film.load(wide ? 'gate-wide' : lite ? 'gate-lite' : 'gate').then(u => {
      if (k.dead) { URL.revokeObjectURL(u); return; }
      k.url = u; k.v.addEventListener('loadeddata', () => { if (k.dead) return; try { k.pen = paint(tint, wide, lite); if (k.pen) { k.pen.draw(k.v); k.ready = true; } } catch { k.ready = false; } }, { once: true });
      k.v.src = u; document.body.append(k.v); k.v.load();
    }).catch(() => {});
  }
  /** covered = เมฆปิดจอมิดแล้ว (สลับหน้าข้างหลังตอนนี้) · เรียกครั้งเดียวแน่นอน ไม่ว่าหนังจะเล่นได้หรือไม่ */
  function clouds(tint, covered) {
    prep(tint); const k = gate, w = document.createElement('div'); gate = null; w.className = 'wow-clouds no-print'; w.setAttribute('aria-hidden', 'true'); document.body.append(w);
    const seen = Film.watch(); let swapped = false, over = false, dog = 0;
    const twice = f => requestAnimationFrame(() => requestAnimationFrame(f)), close = () => { if (over) return; over = true; seen(); clearTimeout(dog); drop(k); w.remove(); };
    const swap = next => { if (swapped) return; swapped = true; covered(); twice(next); };
    const plain = () => { // ภาพเมฆนิ่ง
      const i = k && k.still; w.style.setProperty('--gate', `#${(TINT[tint] || TINT.day)[1]}`); if (i) { i.className = 'wow-gate'; w.append(i); } w.classList.add('plain');
      w.animate([{ opacity: 0 }, { opacity: 1 }], { duration: CLOSE, easing: 'ease-out', fill: 'both' });
      setTimeout(() => swap(() => { w.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.9)' }], { duration: 760, easing: 'cubic-bezier(.5, 0, .4, 1)', fill: 'both' }); setTimeout(close, 800); }), CLOSE + 30);
    };
    if (!k || !k.ready) { plain(); return; }
    const { v, pen } = k; pen.c.className = 'wow-gate'; w.append(pen.c);
    let last = -1, drawn = 0, moving = false, film = true; // วาดเฉพาะตอนหนังขึ้นภาพใหม่
    const loop = () => {
      if (over || !film) return;
      if (v.currentTime !== last) { last = v.currentTime; if (last > 0) moving = true; const n = Math.floor(last * k.fps + 0.01); if (n !== drawn) { drawn = n; pen.draw(v); } }
      if (!swapped && last >= SWAP) { v.pause(); swap(() => { v.play().catch(close); setTimeout(() => { if (!over) fly(w); }, 240); }); }
      if (v.ended) { setTimeout(close, 420); return; } // รอการ์ตูนบินพ้นจอ
      requestAnimationFrame(loop);
    };
    const bail = () => { if (over || moving || swapped) return; v.pause(); film = false; pen.c.remove(); plain(); };
    dog = setTimeout(() => { bail(); dog = setTimeout(() => { if (!swapped) swap(close); else close(); }, 4200); }, window.slowPhone ? 700 : 380); // หนังไม่ขยับ → ภาพนิ่ง · ค้างกลางทาง → เปิดหน้าหลักให้เลย
    v.play().then(() => requestAnimationFrame(loop)).catch(bail);
  }
  /** การ์ตูนพุ่งออกมาจากกลางเมฆ ผ่านหน้าจอไป */
  function fly(w) {
    ['yay', 'apple', 'moonGood', 'drop', 'milk'].slice(0, weak ? 3 : 5).forEach((k, i) => {
      const a = (-90 + (i - 2) * 58) * Math.PI / 180, el = document.createElement('span'), far = Math.max(innerWidth, innerHeight * 0.7); el.innerHTML = Mascot(k); w.append(el);
      el.animate([{ transform: 'translate3d(0, 40px, 0) scale(.2)', opacity: 0 }, { opacity: 1, offset: 0.16 }, { transform: `translate3d(${Math.cos(a) * far * 0.3}px, ${Math.sin(a) * far * 0.3}px, 0) scale(1.1) rotate(${(i - 2) * 9}deg)`, opacity: 1, offset: 0.5 }, { transform: `translate3d(${Math.cos(a) * far}px, ${Math.sin(a) * far}px, 0) scale(2.5) rotate(${(i - 2) * 26}deg)`, opacity: 0 }], { duration: 980, delay: i * 34, easing: 'cubic-bezier(.3, .2, .6, 1)', fill: 'both' });
    });
    burst(innerWidth / 2, innerHeight / 2, 'party', { n: 34, v: 760, up: 180, life: 1.7, g: 520 });
  }
  /** การ์ดยาวเกินจอ: หมุนรอบส่วนที่เห็น ไม่ใช่กลางการ์ด */
  const pivot = el => { const r = el.getBoundingClientRect(); return `50% ${Math.max(0, Math.min(r.height, innerHeight - r.top) / 2).toFixed(0)}px`; };
  /** ชิ้นส่วนของหน้าเด้งขึ้นมาทีละใบ */
  const rise = (els, wait = 0) => els.map(el => [el, pivot(el)]).forEach(([el, o], i) => el.animate([{ opacity: 0, transformOrigin: o, transform: 'perspective(1000px) translate3d(0, 110px, 0) rotateX(-24deg) scale(.9)' }, { opacity: 1, offset: 0.4 }, { opacity: 1, transformOrigin: o, transform: 'perspective(1000px) translate3d(0, 0, 0) rotateX(0deg) scale(1)' }], { duration: 820, delay: wait + i * 85, easing: 'cubic-bezier(.2, 1.18, .36, 1)', fill: 'backwards' }));

  /* ---------- เปลี่ยนหน้า: การ์ตูนประจำหน้ากระโดดจากเมนูไปที่ของมัน ---------- */
  const HUE = { meals: '#4cc38a', sleep: '#7d6ff0', labs: '#ff6177', summary: '#19b5c4', report: '#2f8fe0', settings: '#f5a94b', card: '#f5a94b', bp: '#2f9be8' };
  /* ---------- พลิกหน้าสมุด ----------
     รอยพับเป็นเส้นเอียงที่วิ่งข้ามหน้า: ด้านซ้ายของเส้น = หน้ากระดาษที่ยังราบ · อีกด้านถูกพับกลับมาเห็นด้านหลัง (ภาพกลับด้านจางๆ)
     ตัดด้วยกล่อง overflow ที่หมุนตามรอยพับ ขยับแต่ transform จึงลื่นบนมือถือ
     old = หน้าเก่า · next = หน้าใหม่ (ใส่เฉพาะตอนย้อนกลับ: หน้าใหม่พลิกกลับมาทับหน้าเก่า) */
  const TURN = 760, ease = x => (x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2) * 0.7 + x * 0.3;
  function turn(stage, { old, oldY, next, area, done }) {
    const w = area.width, h = area.height, bw = w * 1.7 + h * 0.3, bh = h * 1.5 + w * 0.6, body = getComputedStyle(document.body), box = (c, ...kids) => { const d = document.createElement('div'); d.className = c; d.append(...kids); return d; };
    const sheet = (page, y, c = '') => { // กระดาษเต็มหน้า สีเดียวกับพื้นแอป
      const s = box(`pg-sheet ${c}`, page); s.style.cssText = `width:${w}px;height:${h}px`; if (!c) s.style.background = `${body.backgroundColor} ${body.backgroundImage} 0 ${-area.top - y}px / 100% 4000px no-repeat`;
      page.style.top = `${parseFloat(page.style.top) - area.top}px`; return s;
    };
    stage.style.cssText = `top:${area.top}px;height:${h}px;width:${w}px`;
    const page = next || old, mirror = page.cloneNode(true); mirror.style.opacity = 0.13; mirror.style.top = page.style.top;
    if (next) stage.append(sheet(old, oldY));
    const front = sheet(page, next ? 0 : oldY), rear = sheet(mirror, 0, 'rear'), curl = box('pg-curl'), cast = box('pg-cast'), cut = box('pg-cut', front), flap = box('pg-cut', rear);
    rear.append(curl); [cut, flap].forEach(e => { e.style.width = `${bw}px`; e.style.height = `${bh}px`; }); [curl, cast].forEach(e => { e.style.height = `${bh}px`; }); stage.append(cast, cut, flap);
    const at = f => { // f: 1 = ยังไม่พลิก → 0 = พลิกพ้นหน้าแล้ว
      const a = 0.02 + 0.5 * f ** 1.5, c = Math.cos(a), s = Math.sin(a), d = f * (w * c + h * s), x = (d - h / 2 * s) / c, deg = a * 180 / Math.PI, to = `translate(${x.toFixed(2)}px, ${h / 2}px) rotate(${deg.toFixed(3)}deg)`, back = `rotate(${(-deg).toFixed(3)}deg) translate(${(-x).toFixed(2)}px, ${-h / 2}px)`, lift = Math.sin(Math.PI * Math.min(1, Math.max(0, f))) ** 0.6;
      cut.style.transform = flap.style.transform = `${to} translate(${-bw}px, ${-bh / 2}px)`;
      front.style.transform = `translate(${bw}px, ${bh / 2}px) ${back}`; rear.style.transform = `translate(${bw}px, ${bh / 2}px) scaleX(-1) ${back}`;
      curl.style.transform = `${to} translate(0, ${-bh / 2}px)`; cast.style.transform = `${to} translate(0, ${-bh / 2}px) scaleX(${(0.25 + lift * 0.75).toFixed(3)})`; cast.style.opacity = lift.toFixed(3);
    };
    let on = true, prev = 0, ran = 0, dog = 0;
    const end = () => { if (on) { on = false; clearTimeout(dog); done(); } };
    const step = t => { if (!on) return; ran += prev ? Math.min(t - prev, 34) : 0; prev = t; const p = Math.min(1, ran / TURN); /* เครื่องสะดุด = พลิกต่อจากเดิม ไม่กระโดดข้าม */ at(next ? ease(p) : 1 - ease(p)); if (p < 1) requestAnimationFrame(step); else end(); };
    at(next ? 0 : 1);
    return { play() { requestAnimationFrame(step); dog = setTimeout(end, TURN + 1400); }, stop() { on = false; clearTimeout(dog); }, at };
  }
  function leap(icon, pal, who, key) {
    if (!ok() || !icon) return;
    const [x, y] = mid(icon), c = document.createElement('i'), D = 640; c.className = 'wow-wave no-print'; c.style.cssText = `left:${x}px;top:${y}px;background:${HUE[key] || HUE.bp}`; document.body.append(c);
    c.animate([{ transform: 'scale(.05)', opacity: 0.34 }, { transform: 'scale(1)', opacity: 0 }], { duration: 640, easing: SOFT, fill: 'both' }).onfinish = () => c.remove(); setTimeout(() => c.remove(), 900);
    const r = pal && pal.getBoundingClientRect(); if (!r || !r.width || !who) return;
    document.querySelectorAll('.wow-leap').forEach(e => e.remove());
    const X = r.left + r.width / 2 - x, Y = r.top + r.height / 2 - y, el = document.createElement('span'), top = Math.min(Y, 0) - 120; el.className = 'wow-leap no-print'; el.innerHTML = `<i>${Mascot(who)}</i>`; el.style.cssText = `left:${x}px;top:${y}px`; document.body.append(el);
    el.animate([{ transform: 'translate3d(0, 0, 0)' }, { transform: `translate3d(${X}px, 0, 0)` }], { duration: D, easing: 'linear', fill: 'both' });
    el.firstChild.animate([{ transform: 'translate3d(0, 0, 0) scale(.3)', easing: 'cubic-bezier(.2, .7, .4, 1)' }, { transform: `translate3d(0, ${top}px, 0) scale(1.35) rotate(${X < 0 ? -190 : 190}deg)`, offset: 0.52, easing: 'cubic-bezier(.6, 0, .8, .5)' }, { transform: `translate3d(0, ${Y}px, 0) scale(1) rotate(${X < 0 ? -360 : 360}deg)` }], { duration: D, fill: 'both' });
    const body = pal.querySelector('.hero-body'); if (body) body.animate([{ opacity: 0 }, { opacity: 0 }], { duration: D });
    setTimeout(() => { if (!el.isConnected) return; el.remove(); pal.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16, .82)', offset: 0.25 }, { transform: 'scale(.94, 1.1)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' }); burst(r.left + r.width / 2, r.top + 14, 'love', { n: 8, v: 200, up: 130, size: 0.7, life: 0.8 }); }, D);
  }

  /* ---------- ปุ่มวัดความดัน: หัวใจกระโดดมากลางจอ วงแหวนหมุนครบรอบ แล้วเปิดเป็นหน้าต่าง ---------- */
  let ringOff = null;
  /** from = ของที่หัวใจออกมา · swap = กดจากหน้าอื่น: สีฟ้าแผ่จากปุ่มจนเต็มจอ แล้วค่อยเปลี่ยนหน้าข้างใต้ (คืน Promise) · open = เปิดหน้าต่าง */
  async function ring({ from, face, swap, open }) {
    if (ringOff) return;
    const [x, y] = mid(from), W = innerWidth, H = innerHeight, X = W / 2, Y = H / 2, far = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) / 100 + 0.2;
    const el = document.createElement('div'); el.className = 'rg no-print'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<i class="rg-dim"></i>${swap ? '<i class="rg-wave lt"></i><i class="rg-wave"></i>' : ''}<svg class="rg-disc" viewBox="0 0 228 228"><circle cx="114" cy="114" r="114" fill="#f4faff"/><circle class="tr" cx="114" cy="114" r="100"/><circle class="arc" cx="114" cy="114" r="100" transform="rotate(-90 114 114)"/></svg><span class="rg-pal">${Mascot('heart')}</span>`;
    const $ = s => el.querySelector(s), run = [], stop = () => { ringOff = null; run.forEach(a => a.cancel()); el.remove(); };
    const move = (e, k, o) => { const a = e.animate(k, { fill: 'both', ...o }); run.push(a); return a; };
    const end = a => new Promise(r => { const t = a.effect.getTiming(); a.onfinish = r; setTimeout(r, t.delay + t.duration + 500); }); // จอไม่ขยับ: ไม่ค้างรอ
    ringOff = stop; document.body.append(el);
    const late = swap ? 130 : 0, dx = x - X, dy = y - Y, s = face ? face.getBoundingClientRect().width / 124 : 0.25;
    if (face) run.push(face.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1500 }));
    move($('.rg-pal'), [{ transform: `translate3d(${dx}px, ${dy}px, 0) scale(${s})` }, { transform: `translate3d(${dx * 0.45}px, ${dy * 0.4 - 60}px, 0) scale(${(s + 1.15) / 2}) rotate(-7deg)`, offset: 0.55 }, { transform: 'none' }], { delay: late, duration: 420, easing: 'cubic-bezier(.3, .1, .25, 1)' });
    move($('.rg-disc'), [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1.05)', offset: 0.7 }, { opacity: 1, transform: 'none' }], { delay: late + 60, duration: 340, easing: 'ease-out' });
    const dim = move($('.rg-dim'), [{ opacity: 0 }, { opacity: 1 }], swap ? { delay: 420, duration: 1 } : { duration: 300 });
    if (swap) {
      const wave = [...el.querySelectorAll('.rg-wave')].map((w, i) => { w.style.left = `${x}px`; w.style.top = `${y}px`; return move(w, [{ transform: 'scale(.05)' }, { transform: `scale(${far})` }], { delay: i * 70, duration: 400, easing: 'cubic-bezier(.45, .05, .5, 1)' }); });
      await end(wave[1]); if (ringOff !== stop) return;
      await swap(); if (ringOff !== stop) return;
      await new Promise(r => { requestAnimationFrame(() => requestAnimationFrame(r)); setTimeout(r, 200); }); if (ringOff !== stop) return; // หน้าใหม่วาดเสร็จใต้สีฟ้าก่อน
      dim.finish(); el.querySelectorAll('.rg-wave').forEach(w => move(w, [{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: 'ease-in-out' }));
    }
    await end(move($('.arc'), [{ strokeDashoffset: 628.4 }, { strokeDashoffset: 0 }], { delay: swap ? 0 : 300, duration: swap ? 660 : 720, easing: 'cubic-bezier(.45, .05, .3, 1)' })); if (ringOff !== stop) return;
    el.classList.add('out'); if (!open()) { stop(); return; } // ฉากมืดของหน้าต่างมาแทนพอดี
    $('.rg-dim').remove(); move($('.rg-pal'), [{ opacity: 1 }, { opacity: 0 }], { duration: 160 });
    await end(move($('.rg-disc'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.5)' }], { duration: 260 })); if (ringOff === stop) stop();
  }

  /* ---------- เลื่อนลงไปเจอการ์ดใหม่ → การ์ดเด้งขึ้นมารับ (ไม่ซ่อนข้อความ) ---------- */
  let io = null;
  function reveal(box) {
    if (io) io.disconnect(); if (!ok() || !window.IntersectionObserver) return;
    io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); if (e.boundingClientRect.top > innerHeight * 0.55 && ok()) e.target.animate([{ transform: 'perspective(1000px) translate3d(0, 38px, 0) rotateX(-12deg) scale(.96)' }, { transform: 'none' }], { duration: 560, easing: SPRING }); }), { rootMargin: '0px 0px -4% 0px' });
    box.querySelectorAll('.card, .dy-card').forEach(el => { if (el.getBoundingClientRect().top >= innerHeight) io.observe(el); });
  }

  /* ---------- แตะแล้วมีของเด้งออกมา: เฉพาะรูปการ์ตูนกับปุ่มเลือก ไม่ไปยุ่งกับการกรอกค่า ---------- */
  const TOY = [['.dcard:nth-child(1), .mpill:nth-child(1)', 'sun'], ['.dcard:nth-child(2), .mpill:nth-child(2)', 'day'], ['.dcard:nth-child(3), .mpill:nth-child(3)', 'night'], ['.mpill', 'love'], ['.need.en', 'food'], ['.need.ca', 'milk'], ['.bmi-top', 'sun'], ['.sl-q label', 'night'], ['.sl-cell', 'night'], ['.use-card', 'love'], ['.kpi', 'love'], ['.dy-bp .scene, .dy-line .mascot', 'love']];
  document.addEventListener('click', e => {
    if (!ok() || !e.target.closest || (e.detail === 0 && !e.isTrusted)) return;
    const hit = TOY.map(([s, k]) => [e.target.closest(s), k]).find(x => x[0]); if (!hit || e.target.matches('input')) return;
    const art = hit[0].querySelector('.mascot, .scene') || hit[0].closest('.mascot, .scene'); if (!art) return;
    const [x, y, r] = mid(art); art.animate([{ transform: 'none' }, { transform: 'scale(1.16, .8)', offset: 0.18 }, { transform: 'translateY(-14px) scale(.92, 1.14) rotate(-5deg)', offset: 0.46 }, { transform: 'scale(1.07, .93) rotate(3deg)', offset: 0.74 }, { transform: 'none' }], { duration: 640, easing: 'ease-out' });
    burst(x, y - r.height * 0.2, hit[1], { n: 12, v: 260, size: 0.85 });
  });

  return Object.assign(api, { ok, burst, party, hug, HUG, clouds, prep, pivot, rise, turn, leap, ring, unring: () => ringOff && ringOff(), reveal, mid, SPRING });
})();
