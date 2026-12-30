/* =========================================================
   บัตร LEK Health ID
   ---------------------------------------------------------
   วาดบน canvas ตัวเดียวกันทั้งตัวอย่าง ไฟล์ PNG และการพิมพ์ จึงตรงกันเสมอ
   ทุกชิ้นบนบัตรเป็น layer (เรียงจากล่างขึ้นบน) แก้ได้ในหน้า "ตั้งค่าเทมเพลตบัตร"
     localStorage "bplog.card" = { pos: { z, x, y }, cur: เทมเพลตที่ใช้ (cur.f = กรอบ), by: { กรอบ: แบบที่แต่งค้างไว้ }, saved: [{ id, name, tpl }], imgs: [id รูปที่อัปโหลด] }
     IndexedDB (Photos)        = "card-photo" รูปบุคคลเต็มความละเอียด · "card-img-…" พื้นหลัง/โลโก้
   ข้อมูลบุคคลไม่ถูกเก็บซ้ำที่นี่ อ่านจากข้อมูลผู้ป่วยทุกครั้งที่วาด
   ========================================================= */
const IDCard = (() => {
  'use strict';
  const W = 1580, H = 996, KEY = 'bplog.card', PHOTO = 'card-photo', LOGO = 'icons/logo-lek-health.png';
  const FONT = '"Mitr", "IBM Plex Sans Thai", "Noto Sans Thai", "Leelawadee UI", system-ui, sans-serif';
  const NAVY = '#0a2a6b', BLUE = '#0b4fae', SKY = '#0a93e4';
  let A = null; // เครื่องมือจาก app.js: { data, esc, toast, loadPhoto, needFlip, rerender }

  /* ---------------- เทมเพลตมาตรฐาน ---------------- */
  const THEMES = {
    sky: ['ฟ้า', '#eaf8ff', '#a9e0fb', '#19c2f7'],
    mint: ['เขียวมินต์', '#effdf6', '#b4ecd4', '#2fcf9a'],
    pink: ['ชมพู', '#fff3f7', '#ffcfe0', '#ff8fb4'],
    violet: ['ม่วง', '#f6f2ff', '#d7c9fb', '#a288f0'],
    white: ['ขาว', '#ffffff', '#eef6fb', '#9fd8f5'],
  };
  const LABELS = { name: ['NAME', 'ชื่อ'], age: ['AGE', 'อายุ'], sex: ['GENDER', 'เพศ'], height: ['HEIGHT', 'ส่วนสูง'], weight: ['WEIGHT', 'น้ำหนัก'] };
  const DECOR = { heart: 'หัวใจ', heartLine: 'หัวใจเส้น', sparkle: 'ประกาย', cross: 'กากบาทสุขภาพ', pulse: 'คลื่นชีพจร', bow: 'โบว์', wave: 'ริบบิ้นคลื่น', barcode: 'บาร์โค้ด' };
  const row = (id, y) => ({ id, type: 'row', field: id, x: 52, y, w: 784, h: 92, size: 54, color: NAVY, fill: SKY });
  const deco = (id, kind, x, y, w, h, color, name) => ({ id, type: 'decor', kind, x, y, w, h, color, name });
  const base = () => ({
    v: 2, f: 'classic', lang: 'en', bg: { kind: 'theme', theme: 'sky' }, logo: '',
    layers: [
      deco('wave', 'wave', 850, 8, 730, 122, '#19c2f7'),
      { id: 'footer', type: 'panel', x: 0, y: 862, w: W, h: 134, fill: '#ffffff', name: 'แถบล่าง' },
      { id: 'logo', type: 'logo', x: 52, y: 34, w: 152, h: 152 },
      { id: 'sub', type: 'text', text: 'LEK Health', x: 234, y: 134, w: 500, h: 50, size: 46, color: SKY, name: 'ชื่อแอป' },
      { id: 'title', type: 'text', text: 'HEALTH ID', x: 230, y: 32, w: 600, h: 104, size: 104, color: NAVY, name: 'หัวข้อบัตร' },
      { id: 'name', type: 'name', x: 46, y: 218, w: 790, h: 156, size: 104, color: NAVY, fill: '#ffffff' },
      row('age', 406), row('sex', 513), row('height', 620), row('weight', 727),
      { id: 'photo', type: 'photo', x: 868, y: 122, w: 664, h: 730, r: 62, color: BLUE },
      deco('sp1', 'sparkle', 958, 160, 44, 50, '#ffffff'),
      deco('hl1', 'heartLine', 892, 742, 66, 62, '#ffffff'),
      deco('sp2', 'sparkle', 892, 262, 34, 40, '#ffffff'),
      deco('sp3', 'sparkle', 1474, 712, 38, 44, '#ffffff'),
      deco('hl2', 'heartLine', 1454, 262, 56, 52, '#ffffff'),
      deco('cross', 'cross', 1436, 34, 104, 104, '#5fe6fb'),
      deco('barcode', 'barcode', 60, 888, 390, 76, BLUE),
      deco('pulse', 'pulse', 1076, 882, 454, 88, SKY),
      { id: 'frame', type: 'frame', color: BLUE, size: 12, x: 0, y: 0, w: W, h: H },
    ],
  });

  /* ---------------- กรอบ PNG ----------------
     รูปผู้ใช้อยู่ใต้กรอบ (ช่องโปร่งใส) ข้อมูลอยู่บนกรอบ · พิกัดวัดจากภาพตัวอย่าง 1580 × 996
     tags = ป้ายหัวข้อในรูป [x, y, กว้าง, สูง] ใช้ตอนเปลี่ยนเป็นภาษาไทย · sex = ไอคอน ♀ ในรูป วาดทับเมื่อไม่ใช่หญิง */
  const SKINS = {
    penguin: {
      th: 'เพนกวินหมอ', src: 'img/card-penguin.webp', r: 84, ink: '#1c2f60', photo: [147, 121, 476, 729], logo: [691, 64, 298, 206],
      name: { x: 800, y: 318, w: 640, h: 141, size: 100, side: 1 }, // side = ป้าย NAME อยู่ซ้ายบนของกล่อง
      rows: { age: [802, 552, 186, 86], sex: [1141, 552, 222, 86], height: [772, 735, 208, 88], weight: [1137, 735, 170, 88] }, size: 57,
      tags: { name: [795, 331, 144, 46], age: [785, 517, 105, 42], sex: [1138, 517, 147, 42], height: [771, 697, 143, 42], weight: [1126, 696, 148, 42] }, tag: '#bcdffa',
      sex: { x: 1077, y: 576, r: 26, cover: [1055, 590, 42, 33], disc: 33, paper: '#fdfdfd', line: '#4f93d2', fill: '#a9d3f7' },
    },
    bear: {
      th: 'หมีกับกระต่าย', src: 'img/card-bear.webp', r: 68, ink: '#1f3a70', photo: [823, 107, 674, 786], logo: [87, 67, 221, 173],
      name: { x: 162, y: 326, w: 570, h: 141, size: 110 },
      rows: { age: [478, 498, 250, 78], sex: [554, 594, 182, 78], height: [549, 692, 190, 78], weight: [557, 790, 182, 78] }, size: 46,
      tags: { name: [155, 291, 173, 55], age: [354, 514, 150, 50], sex: [354, 611, 176, 50], height: [354, 708, 170, 52], weight: [360, 806, 170, 52] }, tag: '#d4e9fd', bare: '#fdfdfd',
      sex: { x: 238, y: 635, r: 18, cover: [206, 602, 64, 64], paper: '#dcedfc', line: '#1f6cbd' },
    },
  };
  const FRAMES = { ...Object.fromEntries(Object.entries(SKINS).map(([k, v]) => [k, v.th])), classic: 'แบบเดิม' };
  function frameTpl(k) {
    const s = SKINS[k]; if (!s) return base();
    const box = ([x, y, w, h]) => ({ x, y, w, h });
    return {
      v: 2, f: k, lang: 'en', bg: { kind: 'theme', theme: 'sky' }, logo: '',
      layers: [
        { id: 'photo', type: 'photo', skin: 1, r: 0, color: '', ...box(s.photo) },
        { id: 'skin', type: 'skin', x: 0, y: 0, w: W, h: H },
        { id: 'name', type: 'name', skin: 1, color: s.ink, ...s.name },
        ...Object.entries(s.rows).map(([f, b]) => ({ id: f, type: 'row', field: f, skin: 1, size: s.size, color: s.ink, ...box(b) })),
      ],
    };
  }
  const flat = o => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(x => [x, v[x]])) : v));
  /** ยังไม่เคยแต่งเอง (ไม่นับภาษากับโลโก้ ซึ่งตามไปทุกกรอบ) */
  const plain = t => flat({ ...t, lang: 0, logo: 0 }) === flat({ ...frameTpl(t.f), lang: 0, logo: 0 });
  /** แบบที่เก็บไว้ → ใช้ได้แน่นอน: กรอบที่ไม่รู้จักไม่ทำให้บัตรว่าง · ช่องรูปตรงกับกรอบ PNG เสมอ */
  function known(t) {
    const png = t.layers.some(l => l.type === 'skin'), f = Object.keys(FRAMES).includes(t.f) ? t.f : '';
    if (!SKINS[f]) return png ? { ...frameTpl('penguin'), lang: t.lang, logo: t.logo } : { ...t, f: 'classic' };
    const [photo, skin] = frameTpl(f).layers;
    const rest = t.layers.filter(l => l.id !== 'photo' && l.type !== 'skin').map(l => (l.long ? { ...l, x: l.x - 146, w: l.w + 172, long: undefined, side: 1 } : l)); // long = กล่องชื่อของ 1.31.0
    return { ...t, layers: [photo, skin, ...rest] };
  }
  /** บัตรจากรุ่นก่อน (ไม่มี f): ไม่เคยแต่ง → กรอบใหม่ · แต่งเองแล้ว → คงไว้ */
  function adopt(t) {
    if (t.f || t.layers.some(l => l.type === 'skin')) return known(t);
    const o = { ...t, f: 'classic' };
    return plain(o) ? { ...frameTpl('penguin'), lang: o.lang, logo: o.logo } : o;
  }
  const inFrame = (s, k) => (k === s.cur.f ? s.cur : { ...(s.by[k] || frameTpl(k)), lang: s.cur.lang, logo: s.cur.logo });
  /** เก็บแบบที่แต่งไว้ของกรอบปัจจุบันก่อนเปลี่ยน กลับมาเลือกกรอบเดิมก็เจอ */
  function stash() { const s = state(), c = s.cur; if (plain(c)) delete s.by[c.f]; else s.by[c.f] = copy(c); }
  function setFrame(k) {
    const s = state(), c = s.cur; if (c.f === k) return;
    const next = inFrame(s, k);
    stash(); s.cur = next; save();
  }

  const layerName = l => l.name || ({ logo: 'โลโก้', name: 'ชื่อ', photo: 'รูปภาพ', frame: 'ขอบบัตร', skin: 'กรอบ', text: `ข้อความ “${l.text}”`, row: LABELS[l.field] && LABELS[l.field][1], decor: DECOR[l.kind] }[l.type]) || 'ส่วนประกอบ';

  /* v1.27 จัดหัวบัตรใหม่: ชิ้นที่ผู้ใช้ไม่เคยแก้ → เปลี่ยนตามแบบใหม่ · ชิ้นที่แก้เองแล้ว คงไว้ */
  const WAS = {
    logo: { x: 54, y: 24, w: 162, h: 162 },
    divider: { x: 246, y: 52, w: 8, h: 98, fill: BLUE },
    title: { text: 'HEALTH ID', x: 284, y: 42, w: 550, h: 118, size: 108, color: NAVY },
  };
  function upgrade(t) {
    if (t.v !== 1) return t;
    t.v = 2;
    const at = id => t.layers.findIndex(l => l.id === id), nu = base().layers;
    if (!t.logo && Object.keys(WAS).every(id => at(id) >= 0 && !t.layers[at(id)].hidden && Object.entries(WAS[id]).every(([k, v]) => t.layers[at(id)][k] === v))) {
      [['logo', 'logo'], ['divider', 'sub'], ['title', 'title']].forEach(([o, n]) => { t.layers[at(o)] = nu.find(l => l.id === n); });
    }
    return t;
  }

  /* ---------------- เก็บ/อ่าน ---------------- */
  const copy = o => JSON.parse(JSON.stringify(o));
  const okTpl = t => t && Array.isArray(t.layers) && t.bg && t.layers.every(l => l && l.id && l.type && [l.x, l.y, l.w, l.h].every(Number.isFinite));
  let st = null;
  function state() {
    if (st) return st;
    let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* ใช้ค่าเริ่มต้น */ }
    const p = d.pos || {}, by = {};
    if (d.by) Object.keys(FRAMES).forEach(k => { if (okTpl(d.by[k])) by[k] = known({ ...d.by[k], f: k }); });
    st = {
      pos: { z: p.z >= 1 && p.z <= 4 ? p.z : 1, x: +p.x || 0, y: +p.y || 0 },
      cur: okTpl(d.cur) ? adopt(upgrade(d.cur)) : frameTpl('penguin'), by,
      saved: Array.isArray(d.saved) ? d.saved.filter(s => s && okTpl(s.tpl)).map(s => ({ ...s, tpl: known(upgrade(s.tpl)) })) : [],
      imgs: Array.isArray(d.imgs) ? d.imgs : [],
    };
    return st;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(st)); return true; }
    catch { A.toast('พื้นที่ในเครื่องเต็ม บันทึกบัตรไม่ได้', 'warn'); return false; }
  }

  /* ---------------- รูปที่ใช้วาด ---------------- */
  const cache = new Map();
  const image = src => {
    if (!src) return Promise.resolve(null);
    if (!cache.has(src)) cache.set(src, new Promise(res => {
      const i = new Image();
      i.onload = () => res(i); i.onerror = () => { cache.delete(src); res(null); };
      i.src = src;
    }));
    return cache.get(src);
  };
  let fonts = null;
  const loadFonts = () => fonts || (fonts = Promise.all([500, 600].flatMap(w => ['HEALTH 0', 'ชื่อ'].map(t => document.fonts.load(`${w} 60px ${FONT}`, t)))).catch(() => {}));
  async function assets(tpl, data) {
    const [logo, bg, photo, skin] = await Promise.all([
      (tpl.logo ? Photos.url(tpl.logo) : Promise.resolve(null)).then(u => image(u || LOGO)),
      tpl.bg.kind === 'image' ? Photos.url(tpl.bg.img).then(image) : null,
      Photos.url(PHOTO).then(u => image(u || data.photo)),
      SKINS[tpl.f] ? image(SKINS[tpl.f].src) : null,
      loadFonts(),
    ]);
    return { logo, bg, photo, skin };
  }

  /* ---------------- วาด ---------------- */
  const rr = (g, x, y, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const setFont = (g, s) => { g.font = `${g.heavy ? 600 : 500} ${s}px ${FONT}`; }; // หัวข้อหนา ที่เหลือหนาปานกลาง
  const put = (g, t, x, y, s) => { setFont(g, s); if (g.round) { g.lineJoin = 'round'; g.lineWidth = s * g.round; g.strokeStyle = g.fillStyle; g.strokeText(t, x, y); } g.fillText(t, x, y); }; // round = ตัวอ้วนมน

  /** ข้อความในกรอบ: ย่อจนพอดี → ไม่พอ ตัดสองบรรทัด → ยังไม่พอ ใส่ … · one = บรรทัดเดียวเสมอ (ชื่อ) ย่อได้มากกว่า */
  function fit(g, text, x, y, w, h, size, align = 'left', one = false) {
    const wide = (t, s) => { setFont(g, s); return g.measureText(t).width; };
    const ax = align === 'center' ? x + w / 2 : x;
    g.textAlign = align; g.textBaseline = 'alphabetic';
    // กึ่งกลางแนวตั้ง: อังกฤษยึดความสูงตัวพิมพ์ใหญ่ · ไทยเฉลี่ยตัวพยัญชนะกับขอบจริง (รวมสระบน/ล่าง)
    const down = (t, s) => { setFont(g, s); const m = g.measureText(t); return /[\u0E00-\u0E7F]/.test(t) ? (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent + g.measureText('ก').actualBoundingBoxAscent) / 4 : s * 0.35; };
    let s = Math.min(size, h * 0.78);
    if (/[\u0E00-\u0E7F]/.test(text)) { setFont(g, s); const m = g.measureText(text), tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent; if (tall > h * 0.8) s *= h * 0.8 / tall; }
    const floor = s * (one ? 0.2 : 0.55);
    while (s > floor && wide(text, s) > w) s -= 1;
    if (wide(text, s) <= w) { put(g, text, ax, y + h / 2 + down(text, s), s); return; }
    const cuts = [...text].map((c, i) => (c === ' ' ? i : -1)).filter(i => i > 0);
    const chars = [...text];
    if (cuts.length && !one) {
      const cut = cuts.reduce((a, b) => (Math.abs(b - chars.length / 2) < Math.abs(a - chars.length / 2) ? b : a));
      const two = [chars.slice(0, cut).join(''), chars.slice(cut + 1).join('')];
      s = Math.min(size * 0.55, h * 0.33);
      const min = s * 0.62;
      while (s > min && two.some(t => wide(t, s) > w)) s -= 1;
      two.forEach((t, i) => put(g, clip(g, t, w, s), ax, y + h / 2 + (i ? 0.62 : -0.62) * s * 1.1 + s * 0.3, s));
      return;
    }
    put(g, clip(g, text, w, s), ax, y + h / 2 + down(text, s), s);
  }
  function clip(g, t, w, s) {
    setFont(g, s);
    if (g.measureText(t).width <= w) return t;
    const seg = window.Intl && Intl.Segmenter ? [...new Intl.Segmenter('th').segment(t)].map(x => x.segment) : [...t]; // ไม่ตัดกลางสระ/วรรณยุกต์
    while (seg.length && g.measureText(`${seg.join('')}…`).width > w) seg.pop();
    return `${seg.join('')}…`;
  }

  const heartPath = (g, x, y, w, h) => {
    const P = (a, b) => [x + a * w, y + b * h];
    g.beginPath(); g.moveTo(...P(0.5, 1));
    [[0.16, 0.76, 0, 0.53, 0, 0.29], [0, 0.11, 0.13, 0, 0.28, 0], [0.38, 0, 0.46, 0.06, 0.5, 0.17], [0.54, 0.06, 0.62, 0, 0.72, 0], [0.87, 0, 1, 0.11, 1, 0.29], [1, 0.53, 0.84, 0.76, 0.5, 1]]
      .forEach(q => g.bezierCurveTo(...P(q[0], q[1]), ...P(q[2], q[3]), ...P(q[4], q[5])));
    g.closePath(); g.lineJoin = 'round';
  };
  const PAINT = {
    heart(g, l) { heartPath(g, l.x, l.y, l.w, l.h); g.fill(); g.lineWidth = l.w * 0.07; g.strokeStyle = BLUE; g.stroke(); },
    heartLine(g, l) { heartPath(g, l.x, l.y, l.w, l.h); g.lineWidth = Math.max(3, l.w * 0.09); g.stroke(); },
    sparkle(g, { x, y, w, h }) {
      const cx = x + w / 2, cy = y + h / 2;
      g.beginPath(); g.moveTo(cx, y); g.quadraticCurveTo(cx, cy, x + w, cy); g.quadraticCurveTo(cx, cy, cx, y + h); g.quadraticCurveTo(cx, cy, x, cy); g.quadraticCurveTo(cx, cy, cx, y); g.fill();
    },
    cross(g, { x, y, w, h }) {
      const path = p => { // กากบาทมุมมน ขยายออก p
        const t = w * 0.36, X = x + w * 0.1 - p, Y = y + h * 0.1 - p, L = w * 0.8 + 2 * p, V = h * 0.8 + 2 * p, T = t + 2 * p, r = T * 0.32;
        rr(g, X, y + h / 2 - T / 2, L, T, r); g.fill(); rr(g, x + w / 2 - T / 2, Y, T, V, r); g.fill();
      };
      const c = g.fillStyle;
      g.fillStyle = '#fff'; path(w * 0.1); g.fillStyle = BLUE; path(w * 0.05); g.fillStyle = c; path(0);
    },
    pulse(g, { x, y, w, h, color }) {
      const P = [[0, 0.55], [0.2, 0.55], [0.225, 0.42], [0.25, 0.55], [0.285, 0.1], [0.33, 0.92], [0.36, 0.48], [0.38, 0.55], [0.41, 0.55]];
      g.lineWidth = h * 0.075; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = color;
      [1, -1].forEach(d => { g.beginPath(); P.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](d > 0 ? x + a * w : x + w - a * w, y + b * h)); g.stroke(); });
      const s = h * 0.92; g.fillStyle = '#8af1ff'; heartPath(g, x + w / 2 - s / 2, y + h * 0.04, s, s * 0.94); g.fill(); g.lineWidth = h * 0.075; g.stroke();
    },
    bow(g, { x, y, w, h }) {
      const cx = x + w / 2, cy = y + h * 0.42;
      g.strokeStyle = BLUE; g.lineWidth = w * 0.035; g.lineJoin = 'round';
      [-1, 1].forEach(d => {
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + d * w * 0.36, y + h); g.lineTo(cx + d * w * 0.17, y + h * 0.92); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(cx, cy); g.bezierCurveTo(cx + d * w * 0.2, y - h * 0.12, cx + d * w * 0.5, y - h * 0.05, cx + d * w * 0.49, cy); g.bezierCurveTo(cx + d * w * 0.5, y + h * 0.86, cx + d * w * 0.2, y + h * 0.8, cx, cy); g.fill(); g.stroke();
      });
      rr(g, cx - w * 0.09, cy - h * 0.14, w * 0.18, h * 0.28, w * 0.06); g.fill(); g.stroke();
    },
    wave(g, { x, y, w, h, color }) {
      [[0, 1, 0.55], [0.22, 0.75, 0.85]].forEach(([o, k, a]) => {
        const lg = g.createLinearGradient(x, 0, x + w, 0); lg.addColorStop(0, `${color}00`); lg.addColorStop(0.5, color); lg.addColorStop(1, `${color}99`);
        g.globalAlpha = a; g.fillStyle = lg; const Y = y + h * o * 0.8, t = h * 0.42 * k;
        g.beginPath(); g.moveTo(x, y + h); g.bezierCurveTo(x + w * 0.3, Y - h * 0.25, x + w * 0.5, Y + h * 0.05, x + w * 0.68, Y + h * 0.3); g.bezierCurveTo(x + w * 0.82, Y + h * 0.48, x + w * 0.93, Y + h * 0.36, x + w, Y + h * 0.18);
        g.lineTo(x + w, Y + h * 0.18 + t); g.bezierCurveTo(x + w * 0.9, Y + h * 0.5 + t, x + w * 0.78, Y + h * 0.5 + t, x + w * 0.62, Y + h * 0.34 + t * 0.7); g.bezierCurveTo(x + w * 0.42, Y + h * 0.1 + t * 0.4, x + w * 0.24, Y + h * 0.2, x, y + h); g.fill();
      });
    },
    barcode(g, { x, y, w, h }) { // ลายตกแต่ง ไม่มีข้อมูลผู้ป่วยอยู่ข้างใน
      const B = [3, 2, 2, 1, 4, 2, 1, 1, 2, 2, 4, 1, 2, 3, 3, 2, 5, 1, 2, 2, 1, 1, 4, 2, 2, 3, 2, 1, 4, 2, 1, 1, 3, 1, 2], n = B.reduce((a, b) => a + b, 0), u = w / n;
      let X = x; B.forEach((b, i) => { if (i % 2 === 0) g.fillRect(X, y, b * u, h); X += b * u; });
    },
  };

  const valueOf = (field, d, lang) => {
    const th = lang === 'th', n = v => String(Math.round(v * 10) / 10);
    if (field === 'age') return d.age ? `${d.age} ${th ? 'ปี' : 'years'}` : '–';
    if (field === 'height') return d.height ? `${n(d.height)} ${th ? 'ซม.' : 'cm'}` : '–';
    if (field === 'weight') return d.weight ? `${n(d.weight)} ${th ? 'กก.' : 'kg'}` : '–';
    if (field === 'sex') return { m: th ? 'ชาย' : 'MALE', f: th ? 'หญิง' : 'FEMALE' }[d.sex] || '–';
    return d.name || '–';
  };

  /** กรอบรูปเต็มเสมอ: ระยะเลื่อน x,y คิดเป็นสัดส่วนของกรอบ */
  function photoBox(l, img, pos) {
    const k = Math.max(l.w / img.width, l.h / img.height) * pos.z, w = img.width * k, h = img.height * k;
    const mx = (w - l.w) / 2, my = (h - l.h) / 2;
    const x = Math.min(mx, Math.max(-mx, pos.x * l.w)), y = Math.min(my, Math.max(-my, pos.y * l.h));
    return { w, h, ox: x, oy: y, x: l.x + l.w / 2 + x - w / 2, y: l.y + l.h / 2 + y - h / 2 };
  }

  /** เลื่อนรูปในช่อง ไม่เกินขอบรูป */
  function pan(l, img, dx, dy) {
    const p = state().pos; p.x += dx / l.w; p.y += dy / l.h;
    const b = photoBox(l, img, p); p.x = b.ox / l.w; p.y = b.oy / l.h;
  }
  const fixed = l => l.type === 'skin' || (l.type === 'photo' && !!l.skin); // กรอบ PNG กับช่องรูป: ตำแหน่งตายตัว

  /** ตัวโลโก้ LEK Health ล้วนๆ ไม่มีพื้นหลัง · cx,cy = กลาง · h = ความสูง */
  function mark(g, cx, cy, h) {
    const k = h / 79; g.save(); g.translate(cx - 53.5 * k, cy - 52.5 * k); g.scale(k, k);
    g.fillStyle = '#0a6cc0'; g.fill(new Path2D('M48 24a11 11 0 1 1-22 0 11 11 0 0 1 22 0zM20 48c0-6 9-9 14-4 5 6 4 24 22 30 9 3 18 1 25-4-4 14-17 23-31 21C30 88 20 70 20 48z'));
    g.fillStyle = '#7ecb3f'; g.fill(new Path2D('M68 26.500a8.500 8.500 0 1 1 0 17 8.500 8.500 0 0 1 0-17zM51 50c2-5 9-5 11-1 2 5 5 9 11 9 5 0 9-2 13-6 0 10-7 17-16 17-12 0-20-9-19-19z')); g.restore();
  }

  const TYPES = {
    panel(g, l) { g.fillStyle = l.fill; rr(g, l.x, l.y, l.w, l.h, l.h > 90 && l.w < 40 ? l.w / 2 : l.r || 0); g.fill(); },
    logo(g, l, { as, tpl }) {
      if (!as.logo) return;
      const k = Math.min(l.w / as.logo.width, l.h / as.logo.height), w = as.logo.width * k, h = as.logo.height * k; // คงสัดส่วนเดิมเสมอ
      if (!tpl.logo) { rr(g, l.x + (l.w - w) / 2, l.y + (l.h - h) / 2, w, h, w * 0.24); g.clip(); }
      g.drawImage(as.logo, l.x + (l.w - w) / 2, l.y + (l.h - h) / 2, w, h);
    },
    text(g, l) { g.fillStyle = l.color; g.heavy = l.id === 'title'; fit(g, l.text, l.x, l.y, l.w, l.h, l.size, l.align); g.heavy = false; },
    skin(g, l, { data, as, tpl }) {
      const s = SKINS[tpl.f], th = tpl.lang === 'th'; g.drawImage(as.skin, 1, 0); // รูปกว้าง 1578 วางตรงกลางแบบไม่ย่อขยาย ภาพจึงคม
      const [x, y, w, h] = s.logo; // ในภาพกรอบเว้นที่โลโก้ไว้
      if (!tpl.logo) { mark(g, x + w / 2, y + (h - 58) / 2, h - 58); g.fillStyle = s.ink; g.heavy = true; fit(g, 'LEK Health', x, y + h - 50, w, 48, 40, 'center', true); g.heavy = false; }
      else if (as.logo) { g.fillStyle = '#fff'; rr(g, x - 4, y - 4, w + 8, h + 8, 20); g.fill(); g.save(); TYPES.logo(g, { x: x + 10, y: y + 10, w: w - 20, h: h - 20 }, { as, tpl }); g.restore(); }
      if (th) Object.entries(s.tags).forEach(([f, [x, y, w, h]]) => {
        const pill = f === 'name' || !s.bare; g.fillStyle = pill ? s.tag : s.bare; rr(g, x, y, w, h, pill ? h / 2 : 0); g.fill();
        g.fillStyle = s.ink; g.heavy = true; fit(g, LABELS[f][1], pill ? x + 8 : x + 6, y, w - 16, h, pill ? 34 : 42, pill ? 'center' : 'left', true); g.heavy = false;
      });
      if (data.sex !== 'f') { // ในรูปเป็น ♀ → ชาย ♂ / ไม่ระบุ รูปคน
        const c = s.sex, r = c.r, [x, y, w, h] = c.cover; g.fillStyle = c.paper; rr(g, x, y, w, h, c.disc ? 0 : 20); g.fill();
        if (c.disc) { g.beginPath(); g.arc(c.x, c.y - 12, c.disc, 0, 7); g.fill(); }
        g.beginPath(); g.lineCap = g.lineJoin = 'round';
        if (data.sex === 'm') { const a = c.x - r * 0.28, b = c.y + r * 0.28, q = r * 0.78; g.arc(a, b, q, 0, 7); g.moveTo(a + q * 0.71, b - q * 0.71); g.lineTo(c.x + r, c.y - r); g.moveTo(c.x + r * 0.2, c.y - r); g.lineTo(c.x + r, c.y - r); g.lineTo(c.x + r, c.y - r * 0.2); }
        else { g.arc(c.x, c.y - r * 0.5, r * 0.5, 0, 7); g.moveTo(c.x - r * 0.9, c.y + r); g.quadraticCurveTo(c.x - r * 0.9, c.y + r * 0.25, c.x, c.y + r * 0.25); g.quadraticCurveTo(c.x + r * 0.9, c.y + r * 0.25, c.x + r * 0.9, c.y + r); }
        g.strokeStyle = c.line; g.lineWidth = r * (c.fill ? 0.46 : 0.36); g.stroke();
        if (c.fill) { g.strokeStyle = c.fill; g.lineWidth = r * 0.22; g.stroke(); }
      }
    },
    name(g, l, { data }) {
      if (l.skin) {
        const v = valueOf('name', data), b = l.side ? [l.x + l.w * 0.228, l.y, l.w * 0.731, l.h] : [l.x, l.y, l.w, l.h];
        g.fillStyle = l.color; g.heavy = true; g.round = /[\u0E00-\u0E7F]/.test(v) ? 0.012 : 0.03;
        setFont(g, l.size * 0.58); // ชื่อยาว → ย้ายลงใต้ป้าย ได้ที่กว้างกว่า ตัวไม่เล็กเกินไป
        if (l.side && g.measureText(v).width > b[2]) b.splice(0, 4, l.x, l.y + l.h * 0.454, l.w, l.h * 0.546);
        fit(g, v, ...b, l.size, 'center', true); g.heavy = false; g.round = 0; return;
      }
      rr(g, l.x, l.y, l.w, l.h, 64); g.fillStyle = l.fill; g.fill(); g.lineWidth = 8; g.strokeStyle = BLUE; g.stroke();
      g.fillStyle = l.color; fit(g, valueOf('name', data), l.x + 44, l.y, l.w - 88, l.h, l.size, 'center', true);
    },
    row(g, l, { data, tpl }) {
      if (l.skin) {
        const v = l.field === 'age' && tpl.lang !== 'th' && data.age ? String(data.age) : valueOf(l.field, data, tpl.lang);
        g.fillStyle = l.color; g.heavy = true; g.round = /[\u0E00-\u0E7F]/.test(v) ? 0.02 : 0.03; fit(g, v, l.x, l.y, l.w, l.h, l.size, 'left', true); g.heavy = false; g.round = 0; return;
      }
      const lw = l.w * 0.435;
      g.save(); rr(g, l.x, l.y, l.w, l.h, 26); g.clip();
      g.fillStyle = '#fff'; g.fillRect(l.x, l.y, l.w, l.h);
      g.fillStyle = l.fill; g.fillRect(l.x, l.y, lw, l.h);
      const hi = g.createLinearGradient(0, l.y, 0, l.y + l.h); hi.addColorStop(0, 'rgba(255,255,255,.22)'); hi.addColorStop(0.5, 'rgba(255,255,255,0)'); hi.addColorStop(1, 'rgba(0,30,110,.16)');
      g.fillStyle = hi; g.fillRect(l.x, l.y, lw, l.h);
      g.restore();
      rr(g, l.x, l.y, l.w, l.h, 26); g.lineWidth = 7; g.strokeStyle = BLUE; g.stroke();
      g.fillStyle = '#fff'; fit(g, LABELS[l.field][tpl.lang === 'th' ? 1 : 0], l.x + 50, l.y, lw - 66, l.h, l.size * 0.94);
      g.fillStyle = l.color; fit(g, valueOf(l.field, data, tpl.lang), l.x + lw + 48, l.y, l.w - lw - 70, l.h, l.size);
    },
    photo(g, l, { as, pos }) {
      g.save(); rr(g, l.x, l.y, l.w, l.h, l.r); g.clip();
      const bg = g.createLinearGradient(0, l.y, 0, l.y + l.h); bg.addColorStop(0, '#8fd8fa'); bg.addColorStop(1, '#c9eefe');
      g.fillStyle = bg; g.fillRect(l.x, l.y, l.w, l.h);
      if (as.photo) { const b = photoBox(l, as.photo, pos); g.drawImage(as.photo, b.x, b.y, b.w, b.h); }
      else { // ยังไม่มีรูป → เงาคน
        const u = Math.min(l.w, l.h), cx = l.x + l.w / 2, ry = Math.min(l.h * 0.6 - u * 0.24, u * 0.45), cy = l.y + l.h - ry - u * 0.24;
        g.fillStyle = 'rgba(255,255,255,.88)';
        g.beginPath(); g.arc(cx, cy, u * 0.18, 0, 7); g.fill();
        g.beginPath(); g.ellipse(cx, l.y + l.h, u * 0.36, ry, 0, 0, 7); g.fill();
      }
      g.restore(); if (l.skin) return; // กรอบ PNG วางทับขอบรูปอยู่แล้ว
      rr(g, l.x, l.y, l.w, l.h, l.r); g.lineWidth = 9; g.strokeStyle = l.color; g.stroke();
    },
    decor(g, l) { if (PAINT[l.kind]) { g.fillStyle = g.strokeStyle = l.color; PAINT[l.kind](g, l); } },
    frame(g, l) { rr(g, l.size / 2, l.size / 2, W - l.size, H - l.size, 62); g.lineWidth = l.size; g.strokeStyle = l.color; g.stroke(); },
  };

  function draw(cv, tpl, data, as, pos, sel) {
    if (SKINS[tpl.f] && !as.skin) tpl = { ...base(), lang: tpl.lang, logo: tpl.logo }; // เปิดไฟล์กรอบไม่ได้ → ใช้แบบเดิม บัตรไม่ว่างเปล่า
    const g = cv.getContext('2d'), k = cv.width / W;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, 0, 0);
    g.save(); rr(g, 2, 2, W - 4, H - 4, SKINS[tpl.f] ? SKINS[tpl.f].r : 68); g.clip();
    const th = THEMES[tpl.bg.theme] || THEMES.sky;
    if (tpl.bg.kind === 'color') { g.fillStyle = tpl.bg.color; g.fillRect(0, 0, W, H); }
    else {
      const lg = g.createLinearGradient(0, 0, W * 0.7, H); lg.addColorStop(0, th[1]); lg.addColorStop(1, th[2]);
      g.fillStyle = lg; g.fillRect(0, 0, W, H);
      if (tpl.bg.kind === 'image' && as.bg) { const s = Math.max(W / as.bg.width, H / as.bg.height); g.drawImage(as.bg, (W - as.bg.width * s) / 2, (H - as.bg.height * s) / 2, as.bg.width * s, as.bg.height * s); }
    }
    tpl.layers.forEach(l => { if (!l.hidden && TYPES[l.type]) { g.save(); TYPES[l.type](g, l, { data, as, tpl, pos }); g.restore(); } });
    g.restore();
    const s = sel && tpl.layers.find(l => l.id === sel);
    if (s && s.type !== 'frame' && s.type !== 'skin') { g.setLineDash([18, 12]); g.lineWidth = 7; g.strokeStyle = '#fff'; g.strokeRect(s.x - 8, s.y - 8, s.w + 16, s.h + 16); g.lineDashOffset = 15; g.strokeStyle = '#e11d48'; g.strokeRect(s.x - 8, s.y - 8, s.w + 16, s.h + 16); g.setLineDash([]); }
  }

  /** ผูกบัตรกับ canvas → ฟังก์ชันวาดใหม่ · over() = ค่าที่กำลังพิมพ์ (ยังไม่บันทึก) · sel() = layer ที่เลือก */
  function mount(cv, { over, sel } = {}) {
    cv.setAttribute('role', 'img');
    cv.style.aspectRatio = `${W} / ${H}`;
    let turn = 0, ready = null;
    const paint = () => {
      const data = { ...A.data(), ...(over ? over() : {}) };
      cv.setAttribute('aria-label', `บัตร HEALTH ID ชื่อ ${data.name || 'ไม่ได้ระบุ'} อายุ ${valueOf('age', data, 'th')} เพศ ${valueOf('sex', data, 'th')} ส่วนสูง ${valueOf('height', data, 'th')} น้ำหนัก ${valueOf('weight', data, 'th')}`);
      const px = Math.min(W, Math.max(640, Math.round((cv.clientWidth || 640) * Math.min(3, window.devicePixelRatio || 1))));
      if (cv.width !== px) { cv.width = px; cv.height = Math.round(px * H / W); }
      draw(cv, state().cur, data, ready, state().pos, sel && sel());
    };
    /* quick = แค่ขยับ/เปลี่ยนสี ใช้รูปชุดเดิม · เฟรมละครั้ง */
    const redraw = async quick => {
      if (quick && ready) { if (!redraw.f) redraw.f = requestAnimationFrame(() => { redraw.f = 0; paint(); }); return; }
      const me = ++turn, a = await assets(state().cur, A.data());
      if (me === turn) { ready = a; paint(); }
    };
    redraw.photo = () => ready && ready.photo;
    redraw.done = redraw();
    return redraw;
  }

  /** ตัวเลือกกรอบ: ภาพย่อวาดด้วยข้อมูลจริง แตะแล้วใช้ทันที · done() = ให้หน้านั้นวาดบัตรใหม่ */
  function picker(box, done) {
    box.className = 'idc-frames'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'กรอบบัตร');
    box.innerHTML = Object.entries(FRAMES).map(([k, v]) => `<button type="button" data-frame="${k}"><canvas width="640" height="${Math.round(640 * H / W)}" aria-hidden="true"></canvas><span>${v}</span></button>`).join('');
    const all = box.querySelectorAll('[data-frame]');
    const mark = () => all.forEach(b => { const on = b.dataset.frame === state().cur.f; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const thumbs = async () => { const s = state(), data = A.data(); for (const b of all) { const t = inFrame(s, b.dataset.frame); draw(b.firstElementChild, t, data, await assets(t, data), s.pos); } };
    box.addEventListener('click', e => { const b = e.target.closest('[data-frame]'); if (!b || b.dataset.frame === state().cur.f) return; setFrame(b.dataset.frame); mark(); if (done) done(); A.toast(`ใช้กรอบ “${FRAMES[b.dataset.frame]}” แล้ว`, 'ok'); });
    mark(); thumbs();
    return thumbs;
  }

  /** ไฟล์ PNG เต็มความละเอียด 1580 × 996 */
  async function png() {
    const cv = document.createElement('canvas'), data = A.data(), tpl = state().cur;
    cv.width = W; cv.height = H;
    draw(cv, tpl, data, await assets(tpl, data), state().pos);
    return new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('png'))), 'image/png'));
  }

  /** เปลี่ยนรูปบนบัตร (canvas) หรือเอาออก (null) */
  async function setPhoto(img, keepAlpha) {
    if (img) {
      const b = await new Promise(r => img.toBlob(r, keepAlpha ? 'image/png' : 'image/jpeg', 0.92));
      if (!b) throw new Error('photo');
      await Photos.put(PHOTO, b);
    } else await Photos.del(PHOTO);
    state().pos = { z: 1, x: 0, y: 0 }; save();
  }

  /* ---------------- ลาก/ซูมบน canvas ---------------- */
  function gestures(cv, { start, move, pinch, end }) {
    const pts = new Map(), at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
    const gap = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
    cv.addEventListener('pointerdown', e => {
      const p = at(e); if (pts.size >= 2 || start(p, pts.size) === false) return;
      e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      pts.set(e.pointerId, p);
    });
    cv.addEventListener('pointermove', e => {
      const o = pts.get(e.pointerId); if (!o) return;
      const p = at(e), g0 = pts.size === 2 ? gap() : 0;
      pts.set(e.pointerId, p);
      move((p.x - o.x) / pts.size, (p.y - o.y) / pts.size);
      if (g0 && pinch) pinch(gap() / g0);
    });
    ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, e => { if (pts.delete(e.pointerId) && !pts.size && end) end(); }));
  }

  /* =========================================================
     หน้าบัตรของฉัน
     ========================================================= */
  function view(main, sub) {
    main.innerHTML = '<div></div>'; const el = main.firstElementChild; // ตัวรับเหตุการณ์หายไปพร้อมหน้า
    if (sub === 'template') { editor(el); return; }
    const canShare = (() => { try { return !!navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.png', { type: 'image/png' })] }); } catch { return false; } })();
    el.innerHTML = `
      <section class="card idc">
        <div class="card-head"><h1>บัตร HEALTH ID</h1><a class="btn ghost" href="#/settings">แก้ข้อมูล</a></div>
        <canvas class="idc-cv" id="idcCv"></canvas>
        <div class="idc-adj" id="idcAdj" hidden>
          <p class="hint">ลากที่รูปเพื่อเลื่อน · สองนิ้วเพื่อย่อขยาย</p>
          <label class="cr-zoom"><span>เล็ก</span><input type="range" min="1" max="4" step="0.01" aria-label="ขนาดรูป"><span>ใหญ่</span></label>
          <button type="button" class="btn primary" data-c="adj">เสร็จแล้ว</button>
        </div>
        <div class="idc-btns pf-btns">
          <label class="btn ghost">ถ่ายรูป<input type="file" accept="image/*" capture="user" data-file="cam"></label>
          <label class="btn ghost">เลือกรูป<input type="file" accept="image/*" data-file></label>
          <button type="button" class="btn ghost" data-c="adj" id="idcAdjBtn">ปรับตำแหน่งรูป</button>
          <button type="button" class="btn ghost" data-c="del" id="idcDel">ลบรูป</button>
        </div>
        <p class="hint">รูปอยู่ในเครื่องนี้เท่านั้น</p>
      </section>
      <section class="card idc">
        <h2>เก็บบัตร</h2>
        <div class="idc-btns">
          <button type="button" class="btn primary big" data-c="png">ดาวน์โหลด PNG</button>
          ${canShare ? '<button type="button" class="btn ghost big" data-c="share">บันทึกลงรูปภาพ / ส่งต่อ</button>' : ''}
          <button type="button" class="btn ghost big" data-c="print">พิมพ์บัตร</button>
        </div>
        <p class="hint">บัตรมีข้อมูลส่วนตัว ส่งให้เฉพาะคนที่ไว้ใจ</p>
      </section>
      <section class="card idc">
        <h2>กรอบบัตร</h2>
        <div id="idcFrames"></div>
        <a class="btn ghost big" href="#/card/template">แต่งเองเพิ่มเติม</a>
      </section>`;
    const $ = s => el.querySelector(s), cv = $('#idcCv'), zoom = $('#idcAdj input'), pos = () => state().pos;
    const redraw = mount(cv), thumbs = picker($('#idcFrames'), () => redraw());
    let own = false;
    const sync = async () => {
      await redraw(); own = !!(await Photos.url(PHOTO));
      if (!cv.isConnected) return;
      $('#idcAdjBtn').hidden = !redraw.photo(); $('#idcDel').hidden = !own; zoom.value = pos().z; thumbs();
      if (!redraw.photo()) adjust(false);
    };
    const adjust = on => { $('#idcAdj').hidden = !on; $('#idcAdjBtn').hidden = on || !redraw.photo(); cv.classList.toggle('drag', on); };
    const frame = () => state().cur.layers.find(l => l.type === 'photo');
    const setZ = z => { const p = pos(), n = Math.min(4, Math.max(1, z)); p.x *= n / p.z; p.y *= n / p.z; p.z = n; hold(); };
    const hold = () => { // ค่าที่เก็บไม่เกินขอบรูป ลากกลับแล้วขยับทันที
      const l = frame(), img = redraw.photo(); if (!l || !img) return;
      const b = photoBox(l, img, pos()); pos().x = b.ox / l.w; pos().y = b.oy / l.h; zoom.value = pos().z; redraw(true);
    };
    gestures(cv, {
      start: () => cv.classList.contains('drag') && !!frame(),
      move: (dx, dy) => { const l = frame(); pos().x += dx / l.w; pos().y += dy / l.h; hold(); },
      pinch: k => setZ(pos().z * k), end: save,
    });
    el.firstElementChild.addEventListener('input', e => e.stopPropagation()); // ไม่นับเป็นข้อมูลที่กรอกค้าง
    zoom.addEventListener('input', () => setZ(Number(zoom.value)));
    zoom.addEventListener('change', save);
    el.querySelectorAll('[data-file]').forEach(i => i.addEventListener('change', async () => {
      const f = i.files[0]; i.value = ''; if (!f) return;
      try {
        await setPhoto(await A.loadPhoto(f, await A.needFlip(f, i.dataset.file === 'cam')), /png|webp|gif/.test(f.type));
        await sync(); if (cv.isConnected) { adjust(true); A.toast('ใส่รูปแล้ว ลากเพื่อจัดตำแหน่งได้', 'ok'); }
      } catch { A.toast('เปิดรูปนี้ไม่ได้ ลองรูปอื่น', 'warn'); }
    }));
    el.onclick = async e => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      const c = b.dataset.c;
      if (c === 'adj') { adjust($('#idcAdj').hidden); return; }
      if (c === 'del') { if (confirm('ลบรูปบนบัตร?')) { await setPhoto(null); await sync(); } return; }
      b.disabled = true;
      try {
        const blob = await png(), name = 'LEK-Health-ID.png';
        if (c === 'png') { saveFile(blob, name); A.toast('บันทึกบัตรเป็น PNG แล้ว', 'ok'); }
        else if (c === 'share') { try { await navigator.share({ files: [new File([blob], name, { type: 'image/png' })] }); } catch (x) { if (x.name !== 'AbortError') throw x; } }
        else await print(blob);
      } catch { A.toast('สร้างบัตรไม่สำเร็จ ลองใหม่อีกครั้ง', 'warn'); }
      b.disabled = false;
    };
    sync();
  }
  function saveFile(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  /** พิมพ์เฉพาะบัตร ขนาดเท่าบัตรจริง (85.6 มม.) */
  async function print(blob) {
    document.querySelectorAll('.idc-print').forEach(x => x.remove());
    const box = document.createElement('div'), img = new Image(); box.className = 'idc-print';
    img.src = URL.createObjectURL(blob); img.alt = 'บัตร HEALTH ID'; await img.decode();
    box.append(img); document.body.append(box); document.body.classList.add('printing-card');
    const end = () => { document.body.classList.remove('printing-card'); box.remove(); URL.revokeObjectURL(img.src); };
    window.addEventListener('afterprint', end, { once: true });
    window.print();
  }

  /* =========================================================
     Card Template Settings
     ========================================================= */
  function editor(el) {
    const s = state(), esc = A.esc;
    const first = () => (s.cur.layers.some(l => l.id === 'title') ? 'title' : 'name');
    let sel = first(), undo = [], last = JSON.stringify(s.cur);
    // ลบรูปที่ไม่มีเทมเพลตไหนใช้แล้ว
    const used = JSON.stringify([s.cur, s.saved, s.by]);
    s.imgs = s.imgs.filter(id => used.includes(id) || (Photos.del(id).catch(() => {}), false));
    el.innerHTML = `
      <section class="card idc idc-stage"><canvas class="idc-cv drag" id="idcCv"></canvas>
        <div class="idc-tools"><button type="button" class="btn ghost sm" data-e="undo">ย้อนกลับ</button><button type="button" class="btn ghost sm" data-e="reset">คืนค่าเริ่มต้น</button><a class="btn primary sm" href="#/card">เสร็จ</a></div></section>
      <section class="card idc"><h1>ตั้งค่าเทมเพลตบัตร</h1><p class="hint top">แตะชิ้นส่วนบนบัตรเพื่อเลือก แล้วลากเพื่อย้าย · บันทึกให้อัตโนมัติ</p><div id="idcProp"></div></section>
      <section class="card idc"><h2>ลำดับชั้น</h2><p class="hint top">รายการบนสุดอยู่หน้าสุด</p><div id="idcLayers" class="idc-layers"></div></section>
      <section class="card idc"><h2>เพิ่มลายตกแต่ง</h2><div class="idc-chips">${Object.entries(DECOR).map(([k, v]) => `<button type="button" class="btn ghost sm" data-add="${k}">${v}</button>`).join('')}<button type="button" class="btn ghost sm" data-add="text">ข้อความ</button></div></section>
      <section class="card idc"><h2>พื้นหลัง โลโก้ และภาษา</h2><div id="idcBase"></div></section>
      <section class="card idc"><h2>เทมเพลตที่บันทึกไว้</h2><div id="idcSaved"></div></section>`;
    const $ = q => el.querySelector(q), cv = $('#idcCv'), T = () => s.cur, L = () => T().layers.find(l => l.id === sel);
    const redraw = mount(cv, { sel: () => sel });
    const commit = full => { // จบการแก้ 1 ครั้ง → เก็บ + ย้อนได้
      const now = JSON.stringify(T()); if (now === last) return;
      undo.push(last); if (undo.length > 40) undo.shift(); last = now; save(); redraw(!full); layers(); tools();
    };
    const tools = () => { $('[data-e=undo]').disabled = !undo.length; };
    const useTpl = t => { if (t.f !== T().f) stash(); s.cur = copy(t); if (!L()) sel = first(); commit(true); prop(); baseUI(); };

    const range = (k, label, min, max, v) => `<label class="idc-range"><span>${label} <b class="num">${Math.round(v)}</b></span><input type="range" data-k="${k}" min="${min}" max="${max}" step="1" value="${Math.round(v)}"></label>`;
    const color = (k, label, v) => `<label class="idc-color"><span>${label}</span><input type="color" data-k="${k}" value="${esc(v)}"></label>`;
    function prop() {
      const l = L(), box = $('#idcProp');
      if (!l) { box.innerHTML = '<p>ยังไม่ได้เลือกชิ้นส่วน</p>'; return; }
      const txt = ['text', 'name', 'row'].includes(l.type), fr = l.type === 'frame' || fixed(l);
      box.innerHTML = `<h3>${esc(layerName(l))}</h3>
        ${l.type === 'text' ? `<label class="field"><span>ข้อความ</span><input type="text" data-k="text" maxlength="60" value="${esc(l.text)}"></label>` : ''}
        ${fixed(l) ? `<p>${l.type === 'skin' ? 'กรอบนี้เป็นรูป ขยับไม่ได้ เปลี่ยนกรอบได้ที่หน้าบัตร' : 'ลากที่รูปบนบัตรเพื่อเลื่อน · ย่อขยายได้ที่หน้าบัตร'}</p>` : fr ? range('size', 'ความหนา', 4, 30, l.size) : `
        ${range('x', 'ซ้าย – ขวา', -100, W - 20, l.x)}${range('y', 'บน – ล่าง', -60, H - 20, l.y)}
        ${txt ? range('size', 'ขนาดตัวอักษร', 20, 180, l.size) : ''}
        ${l.type === 'logo' ? range('wh', 'ขนาด', 60, 500, l.w) : `${range('w', 'กว้าง', 8, W, l.w)}${range('h', 'สูง', 8, H, l.h)}`}
        ${l.type === 'photo' && !l.skin ? range('r', 'ความมนของมุม', 0, 330, l.r) : ''}`}
        <div class="idc-colors">${l.color ? color('color', txt ? 'สีข้อความ' : 'สี', l.color) : ''}${l.fill ? color('fill', txt ? 'สีพื้น' : 'สี', l.fill) : ''}</div>`;
    }
    function layers() {
      const box = $('#idcLayers'), y = box.scrollTop;
      box.innerHTML = T().layers.slice().reverse().map(l => `<div class="idc-ly ${l.id === sel ? 'on' : ''} ${l.hidden ? 'off' : ''}">
        <button type="button" class="ly-n" data-sel="${esc(l.id)}">${esc(layerName(l))}</button>
        ${fixed(l) ? '' : `<button type="button" data-up="${esc(l.id)}" aria-label="เลื่อน ${esc(layerName(l))} ขึ้นบน">▲</button><button type="button" data-dn="${esc(l.id)}" aria-label="เลื่อน ${esc(layerName(l))} ลงล่าง">▼</button>
        <button type="button" data-hide="${esc(l.id)}">${l.hidden ? 'แสดง' : 'ซ่อน'}</button>
        ${l.type === 'decor' || l.type === 'panel' || l.type === 'text' ? `<button type="button" class="ly-x" data-rm="${esc(l.id)}">ลบ</button>` : '<i></i>'}`}</div>`).join('');
      box.scrollTop = y;
    }
    function baseUI() {
      const t = T(), png = !!SKINS[t.f]; // กรอบ PNG มีพื้นหลังในตัว
      $('#idcBase').innerHTML = `
        ${png ? '' : `<div class="idc-chips">${Object.entries(THEMES).map(([k, v]) => `<button type="button" class="idc-th ${t.bg.kind === 'theme' && t.bg.theme === k ? 'on' : ''}" data-theme="${k}" style="--a:${v[1]};--b:${v[2]}">${v[0]}</button>`).join('')}</div>
        <div class="idc-colors"><label class="idc-color"><span>เลือกสีพื้นเอง</span><input type="color" id="idcBg" value="${esc(t.bg.color || '#d8f1fd')}"></label></div>`}
        <div class="idc-btns pf-btns">${png ? '' : '<label class="btn ghost">ใช้รูปเป็นพื้นหลัง<input type="file" accept="image/*" data-img="bg"></label>'}
          <label class="btn ghost">เปลี่ยนโลโก้<input type="file" accept="image/*" data-img="logo"></label>
          ${t.logo ? '<button type="button" class="btn ghost" data-e="logo0">ใช้โลโก้ LEK Health</button>' : ''}</div>
        <div class="seg two idc-lang">${[['en', 'English'], ['th', 'ภาษาไทย']].map(([k, v]) => `<label><input type="radio" name="idcLang" value="${k}" ${t.lang === k ? 'checked' : ''}><span>${v}</span></label>`).join('')}</div>`;
    }
    function savedUI() {
      $('#idcSaved').innerHTML = `<div class="idc-save"><input type="text" id="idcName" maxlength="40" placeholder="ชื่อเทมเพลต" aria-label="ชื่อเทมเพลต"><button type="button" class="btn primary" data-e="save">บันทึกแบบนี้ไว้</button></div>
        ${s.saved.map(x => `<div class="idc-sv"><b>${esc(x.name)}</b><button type="button" class="btn ghost sm" data-use="${esc(x.id)}">ใช้</button><button type="button" class="btn danger sm" data-del="${esc(x.id)}">ลบ</button></div>`).join('') || '<p class="hint">ยังไม่มี</p>'}`;
    }

    gestures(cv, {
      start: (p, n) => {
        if (n) return false;
        const hit = T().layers.slice().reverse().find(l => !l.hidden && l.type !== 'frame' && l.type !== 'skin' && p.x >= l.x - 12 && p.x <= l.x + l.w + 12 && p.y >= l.y - 12 && p.y <= l.y + l.h + 12);
        if (!hit) return false;
        sel = hit.id; prop(); layers(); redraw(true); return true;
      },
      move: (dx, dy) => { const l = L(); if (fixed(l)) { if (redraw.photo()) { pan(l, redraw.photo(), dx, dy); redraw(true); } return; } l.x = Math.min(W - 20, Math.max(20 - l.w, l.x + dx)); l.y = Math.min(H - 20, Math.max(20 - l.h, l.y + dy)); redraw(true); },
      end: () => { const l = L(); if (fixed(l)) { save(); return; } l.x = Math.round(l.x); l.y = Math.round(l.y); commit(); prop(); },
    });
    el.oninput = e => {
      e.stopPropagation();
      const k = e.target.dataset.k, l = L();
      if (e.target.id === 'idcBg') { T().bg = { kind: 'color', color: e.target.value }; redraw(true); return; }
      if (!k || !l) return;
      const v = e.target.type === 'range' ? Number(e.target.value) : e.target.value;
      if (k === 'wh') { l.h = l.h * v / l.w; l.w = v; } else l[k] = v;
      const n = e.target.closest('.idc-range'); if (n) n.querySelector('b').textContent = v;
      redraw(true);
    };
    el.onchange = async e => {
      const i = e.target;
      if (i.name === 'idcLang') { T().lang = i.value; commit(); return; }
      if (i.dataset.img) {
        const f = i.files[0], what = i.dataset.img; i.value = ''; if (!f) return;
        try {
          const c = await A.loadPhoto(f), id = `card-img-${Date.now().toString(36)}`;
          const b = await new Promise(r => c.toBlob(r, what === 'logo' ? 'image/png' : 'image/jpeg', 0.9));
          await Photos.put(id, b); s.imgs.push(id);
          if (what === 'logo') T().logo = id; else T().bg = { kind: 'image', img: id };
          commit(true); baseUI();
        } catch { A.toast('เปิดรูปนี้ไม่ได้ ลองรูปอื่น', 'warn'); }
        return;
      }
      commit(); if (i.id === 'idcBg') baseUI();
    };
    el.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset, ls = T().layers, at = id => ls.findIndex(l => l.id === id);
      const swap = (i, j) => { if (i < 0 || j < 0 || j >= ls.length || fixed(ls[i]) || fixed(ls[j])) return; [ls[i], ls[j]] = [ls[j], ls[i]]; commit(); };
      if (d.sel) { sel = d.sel; prop(); layers(); redraw(true); }
      else if (d.up) swap(at(d.up), at(d.up) + 1);
      else if (d.dn) swap(at(d.dn), at(d.dn) - 1);
      else if (d.hide) { const l = ls[at(d.hide)]; l.hidden = !l.hidden; commit(); }
      else if (d.rm) { ls.splice(at(d.rm), 1); if (sel === d.rm) sel = ''; commit(); prop(); }
      else if (d.add) {
        const id = `x${Date.now().toString(36)}`, big = { pulse: [454, 88], barcode: [390, 76], wave: [700, 120], bow: [170, 130] }[d.add] || [90, 86];
        const n = d.add === 'text' ? { id, type: 'text', text: 'ข้อความ', x: 540, y: 440, w: 500, h: 90, size: 60, color: NAVY } : deco(id, d.add, (W - big[0]) / 2, (H - big[1]) / 2, big[0], big[1], d.add === 'barcode' ? BLUE : '#38b6f5');
        ls.splice(ls.findIndex(l => l.type === 'frame') < 0 ? ls.length : at('frame'), 0, n); sel = id; commit(); prop();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (d.theme) { T().bg = { kind: 'theme', theme: d.theme }; commit(); baseUI(); }
      else if (d.use) { const x = s.saved.find(v => v.id === d.use); if (x) { useTpl(x.tpl); A.toast(`ใช้ “${x.name}” แล้ว`, 'ok'); } }
      else if (d.del) { if (confirm('ลบเทมเพลตนี้?')) { s.saved = s.saved.filter(v => v.id !== d.del); save(); savedUI(); } }
      else if (d.e === 'undo') { if (undo.length) { last = undo.pop(); s.cur = JSON.parse(last); save(); redraw(); prop(); layers(); baseUI(); tools(); } }
      else if (d.e === 'reset') { if (confirm('คืนบัตรเป็นแบบมาตรฐาน?')) useTpl({ ...frameTpl(T().f), lang: T().lang }); }
      else if (d.e === 'logo0') { T().logo = ''; commit(true); baseUI(); }
      else if (d.e === 'save') {
        const name = $('#idcName').value.trim(); if (!name) { $('#idcName').focus(); A.toast('ใส่ชื่อเทมเพลตก่อน', 'warn'); return; }
        const old = s.saved; s.saved = [...old, { id: `t${Date.now().toString(36)}`, name, tpl: copy(T()) }];
        if (save()) { savedUI(); A.toast('บันทึกเทมเพลตแล้ว', 'ok'); } else s.saved = old;
      }
    };
    prop(); layers(); baseUI(); savedUI(); tools();
  }

  return { init(a) { A = a; }, mount, picker, view, setPhoto, png, W, H };
})();
