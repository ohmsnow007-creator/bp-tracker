/* สร้างไฟล์ PDF ในเครื่อง (ออฟไลน์ ไม่ส่งข้อมูลออกไปไหน)
   วิธีทำ: จัดหน้ารายงานในกรอบขนาด A4 ที่ซ่อนอยู่ ด้วยรูปแบบเดียวกับตอนพิมพ์ → วาดลงภาพทีละหน้า → ห่อเป็น PDF
   วาดเองทีละชิ้น ไม่ใช้ foreignObject เพราะ Safari ใน iPhone ไม่ให้อ่านภาพกลับ */
const Pdf = (() => {
  const W = 794, H = 1123, M = 45, FOOT = 18, SCALE = 2; // A4 ที่ 96dpi · ขอบ 12 มม.
  const CW = W - M * 2, CH = H - M * 2 - FOOT;
  let kit = null; // { css, faces } อ่านครั้งเดียว ใช้ซ้ำ

  /** รูปแบบทั้งหมดของแอป โดยให้กฎสำหรับพิมพ์มีผลเลย + ไฟล์ฟอนต์ */
  async function loadKit() {
    if (kit) return kit;
    let css = '';
    const faces = [];
    for (const sheet of document.styleSheets) {
      for (const r of sheet.cssRules) {
        if (r instanceof CSSFontFaceRule) {
          const v = k => r.style.getPropertyValue(k), src = /url\(["']?([^"')]+)/.exec(v('src'));
          if (src) faces.push({ url: new URL(src[1], sheet.href || document.baseURI).href, family: v('font-family').replace(/["']/g, ''), weight: v('font-weight') || '400', range: v('unicode-range') || 'U+0-10FFFF' });
        } else css += `${r.cssText}\n`;
      }
    }
    const files = {};
    await Promise.all([...new Set(faces.map(f => f.url))].map(async u => {
      const res = await fetch(u);
      if (!res.ok) throw new Error(`font ${res.status}`);
      files[u] = await res.arrayBuffer();
    }));
    faces.forEach(f => { f.buf = files[f.url]; });
    return (kit = { css: css.replace(/@media print\b/g, '@media all'), faces });
  }

  async function openPaper(html, cls) {
    const { css, faces } = await loadKit();
    const fr = document.createElement('iframe');
    fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1;
    fr.style.cssText = `position:fixed;left:-10000px;top:0;width:${CW}px;height:${CH}px;border:0;opacity:0;pointer-events:none`;
    document.body.appendChild(fr);
    try {
      const doc = fr.contentDocument, win = fr.contentWindow;
      doc.open();
      doc.write(`<!DOCTYPE html><html lang="th"><head><style>${css}
        html,body{margin:0!important;overflow:hidden} *{font-variant-numeric:normal!important;animation:none!important;transition:none!important}</style></head>
        <body><div class="sheet ${cls}">${html}</div></body></html>`);
      doc.close();
      await Promise.all(faces.map(f => {
        const ff = new win.FontFace(f.family, f.buf.slice(0), { weight: f.weight, unicodeRange: f.range });
        doc.fonts.add(ff);
        return ff.load();
      }));
      return { fr, doc, win, sheet: doc.querySelector('.sheet') };
    } catch (e) { fr.remove(); throw e; }
  }

  /** ย่อให้พอ 1 หน้า: ขยายความกว้างกระดาษแล้วย่อทั้งหน้าลง → อัตราย่อ */
  function fitOne({ fr, sheet }) {
    for (let z = 1; ; z -= 0.02) {
      fr.style.width = `${CW / z}px`;
      if (z < 0.5 || sheet.getBoundingClientRect().height * z <= CH) return z;
    }
  }

  /* ---------- อ่านหน้ากระดาษเป็นรายการสิ่งที่ต้องวาด ---------- */
  const px = v => parseFloat(v) || 0;
  const seen = c => c && c !== 'transparent' && !/^rgba\(.*, 0\)$/.test(c);
  const fontOf = cs => `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  function rrect(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath(); c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  /** ข้อความ 1 ก้อน → ทีละบรรทัดตามที่เบราว์เซอร์ตัดไว้ */
  function textLines(node, range) {
    range.selectNodeContents(node);
    const rs = [...range.getClientRects()].filter(r => r.width > 0.1);
    if (!rs.length) return [];
    // ช่องว่างต้น/ท้ายบรรทัด เบราว์เซอร์อาจไม่แสดง → เก็บไว้เฉพาะที่กินพื้นที่จริง
    const wide = i => { range.setStart(node, i); range.setEnd(node, i + 1); return [...range.getClientRects()].some(r => r.width > 0.1); };
    const tidy = (s, at) => {
      const core = s.trim().replace(/\s+/g, ' '), a = s.search(/\S/), z = s.trimEnd().length;
      const any = (i, j) => { for (; i < j; i++) if (wide(at + i)) return ' '; return ''; };
      return core ? any(0, a) + core + any(z, s.length) : '';
    };
    const box = a => ({ x: Math.min(...a.map(r => r.left)), r: Math.max(...a.map(r => r.right)), y: a[0].top, h: a[0].height });
    if (rs.every(r => Math.abs(r.top - rs[0].top) < 3)) return [{ s: tidy(node.data, 0), ...box(rs) }];
    const out = [];
    let cur = null;
    for (let i = 0; i < node.data.length; i++) {
      range.setStart(node, i); range.setEnd(node, i + 1);
      const r = [...range.getClientRects()].filter(q => q.width > 0.1).pop();
      if (r && (!cur || Math.abs(r.top - cur.a[0].top) >= 3)) out.push(cur = { s: '', a: [], i });
      if (cur) { cur.s += node.data[i]; if (r) cur.a.push(r); }
    }
    return out.map(l => ({ s: tidy(l.s, l.i), ...box(l.a) })).filter(l => l.s);
  }

  function scan({ doc, win, sheet }) {
    const ops = [], range = doc.createRange(), probe = doc.createElement('canvas').getContext('2d');
    const add = (y0, y1, clip, alpha, fn) => ops.push({ y0, y1, clip, alpha, fn });

    function svg(el, r, clip, alpha) {
      const vb = el.viewBox.baseVal, k = Math.min(r.width / vb.width, r.height / vb.height);
      const items = [...el.querySelectorAll('line,polyline,circle,text')].map(n => {
        const cs = win.getComputedStyle(n), a = q => px(n.getAttribute(q));
        return { t: n.tagName, a, pts: n.tagName === 'polyline' ? n.getAttribute('points').split(' ').map(p => p.split(',').map(Number)) : null, s: n.tagName === 'text' ? n.textContent : '',
          fill: cs.fill, stroke: cs.stroke, sw: px(cs.strokeWidth), dash: cs.strokeDasharray === 'none' ? [] : cs.strokeDasharray.split(/[ ,]+/).map(px), font: fontOf(cs), anchor: cs.textAnchor };
      });
      add(r.top, r.bottom, clip, alpha, c => {
        c.translate(r.left + (r.width - vb.width * k) / 2, r.top + (r.height - vb.height * k) / 2); c.scale(k, k);
        items.forEach(i => {
          c.fillStyle = i.fill; c.strokeStyle = i.stroke; c.lineWidth = i.sw; c.setLineDash(i.dash); c.lineJoin = 'round';
          if (i.t === 'text') {
            c.font = i.font; c.textAlign = { start: 'left', middle: 'center', end: 'right' }[i.anchor];
            if (i.stroke !== 'none') c.strokeText(i.s, i.a('x'), i.a('y'));
            c.fillText(i.s, i.a('x'), i.a('y'));
            return;
          }
          c.beginPath();
          if (i.t === 'line') { c.moveTo(i.a('x1'), i.a('y1')); c.lineTo(i.a('x2'), i.a('y2')); }
          else if (i.t === 'polyline') i.pts.forEach(p => c.lineTo(p[0], p[1]));
          else { c.arc(i.a('cx'), i.a('cy'), i.a('r'), 0, 7); c.fill(); }
          if (i.stroke !== 'none') c.stroke();
        });
      });
    }

    function walk(el, clip, alpha) {
      const cs = win.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const r = el.getBoundingClientRect(), { left: x, top: y, width: w, height: h } = r, rad = px(cs.borderTopLeftRadius) * (/%$/.test(cs.borderTopLeftRadius) ? w / 100 : 1);
      alpha *= px(cs.opacity);
      if (el.tagName.toLowerCase() === 'svg') { svg(el, r, clip, alpha); return; }
      const bg = cs.backgroundColor, bw = ['Top', 'Right', 'Bottom', 'Left'].map(s => (cs[`border${s}Style`] === 'none' ? 0 : px(cs[`border${s}Width`]))), bc = ['Top', 'Right', 'Bottom', 'Left'].map(s => cs[`border${s}Color`]);
      if (w && h) {
        if (seen(bg)) add(y, y + h, clip, alpha, c => { c.fillStyle = bg; rrect(c, x, y, w, h, rad); c.fill(); });
        if (cs.backgroundImage !== 'none') { // เส้นประในคำอธิบายกราฟ
          const col = cs.getPropertyValue('--c').trim() || cs.color;
          add(y, y + h, clip, alpha, c => { c.strokeStyle = col; c.lineWidth = h; c.setLineDash([7, 4]); c.beginPath(); c.moveTo(x, y + h / 2); c.lineTo(x + w, y + h / 2); c.stroke(); });
        }
      }
      const cell = /^T[DH]$/.test(el.tagName) && cs.borderCollapse === 'collapse'; // ตาราง: เส้นอยู่กึ่งกลางขอบช่อง
      if (bw.some(v => v)) {
        if (!cell && bw.every(v => v === bw[0]) && bc.every(v => v === bc[0])) add(y, y + h, clip, alpha, c => { c.strokeStyle = bc[0]; c.lineWidth = bw[0]; rrect(c, x + bw[0] / 2, y + bw[0] / 2, w - bw[0], h - bw[0], rad - bw[0] / 2); c.stroke(); });
        else bw.forEach((v, i) => {
          if (!v || !seen(bc[i])) return;
          const o = cell ? 0 : v / 2, L = [[x, y + o, x + w, y + o], [x + w - o, y, x + w - o, y + h], [x, y + h - o, x + w, y + h - o], [x + o, y, x + o, y + h]][i];
          add(L[1] - v, L[3] + v, clip, alpha, c => { c.strokeStyle = bc[i]; c.lineWidth = v; c.beginPath(); c.moveTo(L[0], L[1]); c.lineTo(L[2], L[3]); c.stroke(); });
        });
      }
      if (cs.display === 'list-item' && cs.listStyleType === 'disc') {
        const fs = px(cs.fontSize), cy = y + px(cs.paddingTop) + (px(cs.lineHeight) || fs * 1.5) / 2, col = cs.color;
        add(y, y + h, clip, alpha, c => { c.fillStyle = col; c.beginPath(); c.arc(x - fs * 0.75, cy, fs * 0.17, 0, 7); c.fill(); });
      }
      const inner = cs.overflowX === 'hidden' && rad ? { x, y, w, h, rad } : clip;
      let font = '', col = '';
      el.childNodes.forEach(n => {
        if (n.nodeType === 1) { walk(n, inner, alpha); return; }
        if (n.nodeType !== 3 || !/\S/.test(n.data)) return;
        if (!font) { font = fontOf(cs); col = cs.color; }
        textLines(n, range).forEach(l => {
          probe.font = font;
          const s = l.s, lw = l.r - l.x, mw = probe.measureText(s).width;
          const m = probe.measureText('ก'), up = m.fontBoundingBoxAscent, dn = m.fontBoundingBoxDescent, by = l.y + (l.h - up - dn) / 2 + up;
          add(l.y - 4, l.y + l.h + 4, inner, alpha, c => {
            c.font = font; c.fillStyle = col; c.textAlign = 'left';
            c.translate(l.x, by); if (mw) c.scale(lw / mw, 1); c.fillText(s, 0, 0);
          });
        });
      });
    }
    walk(sheet, null, 1);
    return ops;
  }

  /* ---------- แบ่งหน้า: ไม่ตัดกลางแถว หัวข้อไม่ค้างท้ายหน้า ตารางข้ามหน้ามีหัวตารางซ้ำ ---------- */
  function paginate({ sheet }, cap) {
    const total = sheet.getBoundingClientRect().height, at = e => { const r = e.getBoundingClientRect(); return { e, t: r.top, b: r.bottom }; };
    const atoms = [...sheet.querySelectorAll('tbody tr,thead,svg,p,li,h1,h2,h3,header,footer,dl,.stats,.ov,.dist,.dist-legend,.legend,.empty')].map(at).filter(a => a.b - a.t > 0.5);
    const tables = [...sheet.querySelectorAll('table')].filter(t => t.tHead).map(t => ({ ...at(t), head: at(t.tHead) })).filter(t => t.b - t.t > 0.5);
    const lead = a => a.e.matches('h2,h3,thead') || (a.e.matches('.small,.legend') && a.e.nextElementSibling && a.e.nextElementSibling.matches('table,svg,.rep-table,.table-wrap'));
    const pages = [];
    let y = 0;
    while (y < total - 1 && pages.length < 200) {
      const tb = tables.find(t => y >= t.head.b - 1 && y < t.b - 1 && t.t < y - 1);
      const head = tb ? tb.head : null, room = cap - (head ? head.b - head.t : 0), max = y + room;
      let end = Math.min(total, max);
      if (end < total) {
        for (let moved = true; moved;) {
          moved = false;
          atoms.forEach(a => { if (a.t < end - 0.5 && a.b > end + 0.5 && a.b - a.t <= room) { end = a.t; moved = true; } });
          const prev = atoms.filter(a => a.b <= end + 0.5 && a.t >= y).reduce((p, a) => (!p || a.b > p.b ? a : p), null);
          if (prev && lead(prev) && prev.t > y + 1) { end = prev.t; moved = true; }
        }
        if (end <= y + 1) end = max; // ชิ้นเดียวสูงกว่าหน้า
      }
      pages.push({ from: y, to: end, head });
      y = end;
    }
    return pages;
  }

  /* ---------- ห่อภาพเป็นไฟล์ PDF ---------- */
  function wrap(jpgs, title) {
    const parts = [], xref = [];
    let pos = 0;
    const put = p => { const b = typeof p === 'string' ? new TextEncoder().encode(p) : p; parts.push(b); pos += b.size ?? b.length; };
    const obj = (n, ...body) => { xref[n] = pos; put(`${n} 0 obj\n`); body.forEach(put); put('\nendobj\n'); };
    const hex = [...`\uFEFF${title}`].flatMap(ch => ch.split('')).map(ch => ch.charCodeAt(0).toString(16).padStart(4, '0')).join('');
    put('%PDF-1.4\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10]));
    obj(1, '<< /Type /Catalog /Pages 2 0 R /Lang (th) /ViewerPreferences << /DisplayDocTitle true >> >>');
    obj(2, `<< /Type /Pages /Count ${jpgs.length} /Kids [${jpgs.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`);
    obj(3, `<< /Title <${hex}> /Producer (LEK Health) >>`);
    const draw = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
    jpgs.forEach((j, i) => {
      const n = 4 + i * 3;
      obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /I ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
      obj(n + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
      obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${W * SCALE} /Height ${H * SCALE} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.size} >>\nstream\n`, j, '\nendstream');
    });
    const start = pos;
    put(`xref\n0 ${xref.length}\n0000000000 65535 f \n${xref.slice(1).map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${xref.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${start}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  /** html ของรายงาน → { blob, pages } · one = ย่อให้พอ 1 หน้า */
  async function build(html, { title, one = false }) {
    const pp = await openPaper(html, one ? 'short' : '');
    try {
      const z = one ? fitOne(pp) : 1;
      const ops = scan(pp), pages = paginate(pp, CH / z), jpgs = [];
      const cv = pp.doc.createElement('canvas'), c = cv.getContext('2d');
      cv.width = W * SCALE; cv.height = H * SCALE;
      const strip = (y0, y1, dy) => { // วาดเฉพาะช่วง y0–y1 ของรายงาน ลงที่ตำแหน่ง dy ของหน้า
        c.save(); c.translate(M, M); c.scale(z, z); c.translate(0, dy - y0);
        c.beginPath(); c.rect(-M, y0, W / z, y1 - y0); c.clip();
        ops.forEach(o => {
          if (o.y1 <= y0 || o.y0 >= y1) return;
          c.save(); c.globalAlpha = o.alpha;
          if (o.clip) { rrect(c, o.clip.x, o.clip.y, o.clip.w, o.clip.h, o.clip.rad); c.clip(); }
          o.fn(c); c.restore();
        });
        c.restore();
      };
      for (let i = 0; i < pages.length; i++) {
        const p = pages[i], hh = p.head ? p.head.b - p.head.t : 0;
        c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
        c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
        if (p.head) strip(p.head.t, p.head.b, 0);
        strip(p.from, p.to, hh);
        c.font = '400 11px "IBM Plex Sans Thai", sans-serif'; c.fillStyle = '#5b6b73'; c.textAlign = 'right';
        c.fillText(`${title} · หน้า ${i + 1}/${pages.length}`, W - M, H - M + 6);
        jpgs.push(await new Promise((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error('image'))), 'image/jpeg', 0.85)));
      }
      cv.width = cv.height = 0; // คืนหน่วยความจำ (iPhone จำกัด)
      return { blob: wrap(jpgs, title), pages: pages.length };
    } finally { pp.fr.remove(); }
  }

  /** อัตราย่อให้พอ 1 หน้า (ใช้ตอนกดพิมพ์) */
  async function zoomFor(html) {
    const pp = await openPaper(html, 'short');
    try { return fitOne(pp); } finally { pp.fr.remove(); }
  }

  return { build, zoomFor };
})();
