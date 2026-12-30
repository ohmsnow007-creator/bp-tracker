/* เซ็นชื่อเข้าใช้งาน: ปากกาเขียนชื่อจริงของผู้ใช้ทีละเส้นบนหน้าบัตร
   ไม่ต้องมีฟอนต์ลายมือ: วาดตัวอักษรลงผืนวาด → ลอกให้เหลือเส้นกลาง → ไล่เป็นเส้นปากกา → เอียงและโย้เล็กน้อย
   ทุกอย่างคิดในเครื่อง ไม่เก็บและไม่ส่งลายเซ็นไปไหน */
const Sign = (() => {
  const F = 84, BASE = Math.round(F * 1.25), H = Math.round(F * 1.8), PAD = 14;
  const letters = t => (window.Intl && Intl.Segmenter ? [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(t)].map(s => s.segment) : t.match(/\P{M}\p{M}*/gu) || []);

  /** ลอกหมึกออกทีละชั้นจนเหลือเส้นหนา 1 จุด (Zhang–Suen) */
  function thin(a, W) {
    const n8 = [-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1];
    for (let changed = true; changed;) {
      changed = false;
      for (let step = 0; step < 2; step++) {
        const del = [];
        for (let i = W + 1; i < a.length - W - 1; i++) {
          if (!a[i]) continue;
          const p = n8.map(d => a[i + d]), sum = p.reduce((x, y) => x + y, 0); if (sum < 2 || sum > 6) continue;
          let turn = 0; for (let k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) turn++;
          if (turn !== 1) continue;
          if (step ? p[0] * p[2] * p[6] || p[0] * p[4] * p[6] : p[0] * p[2] * p[4] || p[2] * p[4] * p[6]) continue;
          del.push(i);
        }
        if (del.length) { changed = true; del.forEach(i => { a[i] = 0; }); }
      }
    }
  }
  /** จุดที่เหลือ → เส้น: เริ่มจากปลายเส้น เจอทางแยกไปทางที่ตรงที่สุด */
  function trace(a, W) {
    const D = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]], seen = new Uint8Array(a.length), out = [];
    const near = (i, ok) => D.map(([x, y]) => i + x + y * W).filter(j => a[j] && ok(j)), pts = []; a.forEach((v, i) => { if (v) pts.push(i); });
    const deg = new Map(pts.map(i => [i, near(i, () => true).length]));
    const walk = (i, from) => {
      const line = from == null ? [] : [from]; let dx = 0, dy = 0;
      for (; i != null;) {
        seen[i] = 1; line.push(i);
        const b = line[Math.max(0, line.length - 6)]; dx = i % W - b % W; dy = (i / W | 0) - (b / W | 0);
        i = near(i, j => !seen[j]).map(j => { const x = j % W - i % W, y = (j / W | 0) - (i / W | 0); return [j, (x * dx + y * dy) / Math.hypot(x, y)]; }).sort((p, q) => q[1] - p[1]).map(p => p[0])[0];
      }
      return line;
    };
    const left = () => pts.filter(i => !seen[i]);
    for (let r = left(); r.length; r = left()) {
      const ends = r.filter(i => deg.get(i) === 1), side = r.find(i => near(i, j => seen[j]).length), i = side ?? (ends.length ? ends : r)[0];
      const line = walk(i, side == null ? null : near(i, j => seen[j])[0]);
      if (line.length > F * 0.09 || (side == null && line.length)) out.push(line.map(j => [j % W, j / W | 0]));
    }
    return out;
  }
  const soft = (l, n) => { for (; n--;) l = l.map((p, i) => (i && i < l.length - 1 ? [(l[i - 1][0] + p[0] * 2 + l[i + 1][0]) / 4, (l[i - 1][1] + p[1] * 2 + l[i + 1][1]) / 4] : p)); return l; };

  /** สระ อิ อี อึ อือ: ในฟอนต์ฐานเป็นขีดตรง → โค้งขึ้นเหมือนเขียนมือ (วรรณยุกต์ที่อยู่เหนือขีดเลื่อนตามไปด้วย) */
  function arch(lines, ch) {
    const up = lines.filter(l => l.every(p => p[1] - BASE < -F * 0.62)), low = Math.max(...up.map(l => Math.max(...l.map(p => p[1]))));
    const xs = up.flat().filter(p => p[1] > low - 2.5).map(p => p[0]), a = Math.min(...xs), w = Math.max(...xs) - a - (ch.includes('\u0e36') ? F * 0.09 : 0); // อึ: วงกลมท้ายขีดไม่ต้องโค้งตาม
    if (w > F * 0.15) up.forEach(l => {
      const tick = /[\u0e35\u0e37]/.test(ch) && Math.max(...l.map(p => p[1])) > low - 2.5; // หางของ อี อือ: ยกให้สูงขึ้น จะได้ไม่คล้าย อิ
      l.forEach(([x, y], i) => { const u = (x - a) / w; l[i] = [x, (tick ? low - (low - y) * 2.4 : y) - (u > 0 && u < 1 ? Math.sin(Math.PI * u) * F * 0.12 : 0)]; });
    });
    return lines;
  }

  /** ชื่อจริงที่จะเซ็น: ข้ามคำนำหน้า ไทยและอังกฤษ (Mr. John → John) · มีแต่คำนำหน้า = เซ็นตามที่กรอก */
  function first(name) {
    const n = name.trim(), rest = n.replace(/^(?:(?:นาย|นางสาว|นาง|น\.ส\.|คุณ|ด\.ช\.|ด\.ญ\.|miss|(?:mrs?|ms|dr|prof)\.?)\s+|(?:mrs?|ms|dr|prof)\.)/i, '').trim();
    return (rest || n).split(/\s+/)[0];
  }

  /** ชื่อ → เส้นปากกาเรียงตามลำดับเขียน */
  function strokes(text) {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), font = `400 ${F}px "IBM Plex Sans Thai", "Leelawadee UI", sans-serif`, out = [];
    g.font = font; let before = '';
    letters(text).forEach((ch, k) => {
      const x0 = g.measureText(before).width; before += ch; if (!ch.trim()) return;
      const W = Math.ceil(g.measureText(ch).width) + PAD * 2 + 10; c.width = W; c.height = H; g.font = font; g.fillText(ch, PAD, BASE);
      const d = g.getImageData(0, 0, W, H).data, a = new Uint8Array(W * H);
      for (let i = 0; i < a.length; i++) { const x = i % W, y = i / W | 0; a[i] = d[i * 4 + 3] > 120 && x && y && x < W - 1 && y < H - 1 ? 1 : 0; }
      thin(a, W);
      const up = Math.sin(k * 1.9 + 0.6) * F * 0.035, big = 1 + Math.sin(k * 2.7) * 0.045 + (k ? 0 : 0.14);
      const raw = trace(a, W).map(l => soft(l, 7).filter((_, i, s) => i % 2 === 0 || i === s.length - 1));
      const lines = (/[\u0e34-\u0e37]/.test(ch) ? arch(raw, ch) : raw).map(l => l.map(([x, y]) => { const Y = (y - BASE) * big; return [x0 + (x - PAD) * big - Y * 0.24, Y + up - x0 * 0.05]; }));
      lines.forEach(l => { if (l.length < 3) l.push([l[0][0] + 1.5, l[0][1] + 1.5]); }); // จุด เช่น บนตัว i
      out.push(...lines.sort((p, q) => (q.length > F * 0.25) - (p.length > F * 0.25))); // ตัวหลักก่อน แล้วค่อยเติมสระวรรณยุกต์
    });
    if (!out.length) return out;
    // ตวัดหางปิดท้ายใต้ชื่อ
    const all = out.flat(), X0 = Math.min(...all.map(p => p[0])), X1 = Math.max(...all.map(p => p[0])), Y1 = Math.max(...all.map(p => p[1])), w = X1 - X0, bez = (a, b, c2, d, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1].map(q => u * u * u * a[q] + 3 * u * u * t * b[q] + 3 * u * t * t * c2[q] + t * t * t * d[q]); });
    const y = Math.min(Y1 + F * 0.13, F * 0.4), m = X0 + w * 0.12;
    const tail = [...bez([X1 + F * 0.12, y - F * 0.34], [X1 + F * 0.42, y + F * 0.1], [m + w * 0.3, y - F * 0.02], [m, y + F * 0.12], 26), ...bez([m, y + F * 0.12], [m - F * 0.24, y + F * 0.22], [m + w * 0.45, y + F * 0.12], [X1 + F * 0.3, y - F * 0.02], 26).slice(1)];
    tail.tail = true; out.push(tail);
    return out;
  }

  const PEN = `<svg viewBox="-20 -196 40 200" aria-hidden="true"><defs>
      <linearGradient id="pnB" x1="0" x2="1"><stop offset="0" stop-color="#0b4f9c"/><stop offset=".3" stop-color="#4aa5ee"/><stop offset=".48" stop-color="#1673cc"/><stop offset="1" stop-color="#083a78"/></linearGradient>
      <linearGradient id="pnG" x1="0" x2="1"><stop offset="0" stop-color="#b57f1c"/><stop offset=".35" stop-color="#ffeaa0"/><stop offset="1" stop-color="#a8700f"/></linearGradient>
      <linearGradient id="pnD" x1="0" x2="1"><stop offset="0" stop-color="#0a1c3c"/><stop offset=".35" stop-color="#4a6494"/><stop offset="1" stop-color="#07142c"/></linearGradient></defs>
      <path fill="url(#pnG)" d="M0 0C-2-9-8-18-7-31h14C8-18 2-9 0 0z"/><path d="M0-3v-17" stroke="#7a4f08" stroke-width="1"/><circle cy="-21" r="1.700" fill="#7a4f08"/>
      <path fill="url(#pnD)" d="M-7.500-31h15l2.500-29h-20z"/><path fill="url(#pnG)" d="M-10.500-60h21v-6h-21z"/>
      <path fill="url(#pnB)" d="M-11-66h22l-1.500-108c0-10-4-18-9.500-18s-9.500 8-9.500 18z"/><path fill="url(#pnG)" d="M-10.500-112h21v-4h-21z"/><path fill="#a6e36e" d="M-10.500-119h21v-3h-21z"/>
      <path fill="url(#pnG)" d="M7-172h5c2 0 3 1 3 3v44c0 3-4 3-4 0v-41H7z"/><path fill="#fff" opacity=".5" d="M-6.500-72h3l-.6-98c0-6-2-6-2 0z"/></svg>`;

  /** วาดลงใน box (ขนาดคงที่) · คืน { done, skip } */
  function write(box, lines, ms) {
    const c = document.createElement('canvas'), pen = document.createElement('span'), W = box.clientWidth, h = box.clientHeight, k = Math.min(devicePixelRatio || 1, 2.5);
    c.width = W * k; c.height = h * k; pen.className = 'sg-pen'; pen.innerHTML = PEN; box.append(c, pen);
    const g = c.getContext('2d'), all = lines.flat(), min = q => Math.min(...all.map(p => p[q])), top = min(1), lft = min(0), bw = Math.max(...all.map(p => p[0])) - lft, low = Math.max(...all.map(p => p[1])), line = h * 0.66; // line = เส้นประบนกระดาษ
    const s = Math.min(W * 0.84 / bw, (line - 4) / -top, (h - line - 2) / low), ox = (W - bw * s) / 2 - lft * s, oy = line - 2, ink = Math.max(1.9, Math.min(3.4, s * F * 0.052));
    // ลำดับเวลา: เส้นหมึก + ช่วงยกปากกา
    const seg = []; let T = 0, last = null;
    lines.forEach(l => l.forEach(([x, y], i) => {
      const p = [x * s + ox, y * s + oy], d = last ? Math.hypot(p[0] - last[0], p[1] - last[1]) : 0, cost = i ? d * (l.tail ? 0.42 : 1) : last ? 5 + d * 0.3 : 0;
      if (last && cost) { seg.push({ a: last, b: p, t: T, n: cost, ink: i > 0, w: l.tail ? 0.55 + 0.7 * Math.sin(Math.PI * i / l.length) : 0.82 + 0.4 * Math.max(0, (p[1] - last[1]) / (d || 1)) }); T += cost; }
      last = p;
    }));
    g.scale(k, k); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#17409f';
    const at = (x, y, lift, tilt) => { pen.style.transform = `translate3d(${x.toFixed(1)}px, ${(y - lift).toFixed(1)}px, 0) rotate(${(38 + tilt).toFixed(1)}deg)`; };
    let n = 0, t0 = 0, fin, over = false, wide = ink, raf = 0;
    const draw = (q, f0, f1) => { if (!q.ink) return; wide += (ink * q.w - wide) * 0.35; g.lineWidth = wide; g.beginPath(); g.moveTo(q.a[0] + (q.b[0] - q.a[0]) * f0, q.a[1] + (q.b[1] - q.a[1]) * f0); g.lineTo(q.a[0] + (q.b[0] - q.a[0]) * f1, q.a[1] + (q.b[1] - q.a[1]) * f1); g.stroke(); };
    const finish = () => { if (over) return; over = true; cancelAnimationFrame(raf); for (; n < seg.length; n++) { draw(seg[n], seg[n].p || 0, 1); } const [x, y] = last; pen.animate([{ transform: pen.style.transform, opacity: 1 }, { transform: `translate3d(${x + 90}px, ${y - 130}px, 0) rotate(58deg)`, opacity: 0 }], { duration: 380, easing: 'cubic-bezier(.5, 0, .8, .5)', fill: 'forwards' }); fin(); };
    const done = new Promise(r => { fin = r; }), IN = 300, [sx, sy] = seg[0].a;
    const step = now => {
      if (over) return; t0 = t0 || now; const e = now - t0;
      if (e < IN) { const u = 1 - (1 - e / IN) ** 3; at(sx + 120 * (1 - u), sy + 60 * (1 - u), 40 * (1 - u), 14 * (1 - u)); pen.style.opacity = Math.min(1, u * 1.6); raf = requestAnimationFrame(step); return; }
      const goal = Math.min(1, (e - IN) / ms) * T;
      while (n < seg.length && seg[n].t + seg[n].n <= goal) { draw(seg[n], seg[n].p || 0, 1); n++; }
      if (n >= seg.length) { finish(); return; }
      const q = seg[n], f = Math.max(0, (goal - q.t) / q.n); draw(q, q.p || 0, f); q.p = f; pen.style.opacity = 1;
      at(q.a[0] + (q.b[0] - q.a[0]) * f, q.a[1] + (q.b[1] - q.a[1]) * f, q.ink ? 0 : Math.sin(Math.PI * f) * 7, Math.sin(goal * 0.05) * 3.5);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step); setTimeout(finish, IN + ms + 900); // แท็บถูกพักระหว่างเขียน ก็ยังเข้าแอปได้
    return { done, skip: finish };
  }
  return { strokes, write, first };
})();
