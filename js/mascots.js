/* ตัวการ์ตูนประจำแอป (วาดเองเป็น SVG ไม่ต้องโหลดรูป ใช้ออฟไลน์ได้) */
const Mascot = (() => {
  const INK = '#12404d';
  const L = `stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"`;

  /** หน้า: ตา แก้ม ปาก · cx,cy = กลางหน้า */
  const face = (cx, cy, { mouth = 'smile', eyes = 'open', gap = 13, cheek = '#ff8fa3' } = {}) => {
    const eye = x => (eyes === 'shut'
      ? `<path d="M${x - 5} ${cy}q5 5 10 0" fill="none" ${L}/>`
      : `<ellipse cx="${x}" cy="${cy}" rx="4.6" ry="5.6" fill="${INK}"/><circle cx="${x + 1.6}" cy="${cy - 2.2}" r="1.8" fill="#fff"/>`);
    const m = mouth === 'open'
      ? `<path d="M${cx - 6} ${cy + 7}h12q-1 9-6 9t-6-9z" fill="#b3263e" ${L}/>`
      : `<path d="M${cx - 5} ${cy + 8}q5 6 10 0" fill="none" ${L}/>`;
    return `${eye(cx - gap)}${eye(cx + gap)}<ellipse cx="${cx - gap - 7}" cy="${cy + 9}" rx="5" ry="3.2" fill="${cheek}" opacity=".75"/><ellipse cx="${cx + gap + 7}" cy="${cy + 9}" rx="5" ry="3.2" fill="${cheek}" opacity=".75"/>${m}`;
  };
  const feet = (a, b, y) => `<path d="M${a} ${y}v7h-6M${b} ${y}v7h6" fill="none" ${L}/>`;
  const plus = (x, y, r, c) => `<path d="M${x - r} ${y}h${2 * r}M${x} ${y - r}v${2 * r}" stroke="${c}" stroke-width="${r * 0.9}" stroke-linecap="round"/>`;
  const wave = (d, ox, oy) => `<path class="ms-wave" style="transform-origin:${ox}px ${oy}px" d="${d}" fill="none" ${L}/>`;

  const ART = {
    // หมอหัวใจ: หมวกหมอ + หูฟัง
    heart: `${feet(50, 70, 104)}<path d="M19 66q-11 2-12 13" fill="none" ${L}/>${wave('M101 64q12-3 12-17', 101, 64)}
      <path d="M60 107C28 88 15 68 16 50 17 31 43 23 60 41 77 23 103 31 104 50c1 18-12 38-44 57z" fill="#ff6b81" ${L}/>
      <path d="M27 50q1-9 10-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>
      <path d="M40 35q-3-20 20-20t20 20q-20-8-40 0z" fill="#fff" ${L}/>${plus(60, 24, 4.5, '#0e9aa7')}
      ${face(60, 57, { mouth: 'open', cheek: '#ffc2cc' })}
      <path d="M35 82q4 14 25 12 14-1 19-12" fill="none" stroke="#0b6178" stroke-width="4" stroke-linecap="round"/><path d="M60 94v3" stroke="#0b6178" stroke-width="4"/><circle cx="60" cy="100" r="5.500" fill="#dff0f5" ${L}/>`,
    // แอปเปิล + ส้อม
    apple: `${feet(48, 72, 102)}${wave('M100 68q11-2 13-13', 100, 68)}<path d="M20 68q-9 2-11 10" fill="none" ${L}/>
      <path class="ms-wave" style="transform-origin:100px 68px" d="M113 55V33M107 22v8q0 4 6 4t6-4v-8M113 22v10" fill="none" ${L}/>
      <path d="M60 36c-12-9-42-6-42 27 0 24 17 42 29 42 6 0 8-3 13-3s7 3 13 3c12 0 29-18 29-42 0-33-30-36-42-27z" fill="#7ed957" ${L}/>
      <path d="M28 58q1-10 10-13" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".75"/>
      <path d="M60 37q-1-12 4-20" fill="none" ${L}/><path d="M64 24q8-14 24-10-4 15-24 10z" fill="#2fa84f" ${L}/>
      ${face(60, 64)}`,
    // พระจันทร์ใส่หมวกนอน
    moon: `<circle cx="60" cy="66" r="40" fill="#ffd84d" ${L}/><circle cx="36" cy="86" r="5" fill="#f2b927"/><circle cx="84" cy="90" r="4" fill="#f2b927"/><circle cx="72" cy="98" r="2.500" fill="#f2b927"/>
      <path d="M23 50Q32 12 70 14q28 3 36 30-10-8-20-8 9 8 10 15-38-14-73-1z" fill="#8b7cf6" ${L}/><path d="M21 55q38-16 78 0" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M21 55q38-16 78 0" fill="none" stroke="#fff" stroke-width="7.500" stroke-linecap="round"/>
      <circle cx="107" cy="47" r="7" fill="#fff" ${L}/>${face(60, 72, { eyes: 'shut' })}
      <path class="ms-z" d="M8 34h10L8 46h10M20 14h7l-7 9h7" fill="none" stroke="#6d5bd0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
    // หยดเลือด + หลอดทดลอง
    drop: `${feet(50, 70, 104)}<path d="M25 74q-10 1-13 10" fill="none" ${L}/>${wave('M95 72q8-1 12-9', 95, 72)}
      <path d="M60 12C50 34 24 50 24 74a36 33 0 0 0 72 0C96 50 70 34 60 12z" fill="#f0506a" ${L}/><path d="M34 72q1-12 10-20" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>
      ${face(60, 72, { mouth: 'open', cheek: '#ffb3c0' })}
      <g class="ms-wave" style="transform-origin:95px 72px"><path d="M101 34v27a6.500 6.500 0 0 0 13 0V34" fill="#fff" ${L}/><path d="M102.500 50h10v11a5 5 0 0 1-10 0z" fill="#f0506a"/><path d="M98 34h19" ${L}/></g>`,
    // แคปซูลยา + แว่นขยาย
    pill: `${feet(49, 71, 103)}<path d="M30 70q-11 2-13 12" fill="none" ${L}/>
      <path d="M60 10a30 30 0 0 1 30 30v22H30V40a30 30 0 0 1 30-30z" fill="#38b6e8" ${L}/><path d="M30 62h60v13a30 30 0 0 1-60 0z" fill="#fff" ${L}/>
      <path d="M39 42q0-13 11-19" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/>${face(60, 46, { mouth: 'open' })}
      <path d="M44 88l8-8 8 6 14-13" fill="none" stroke="#0e9aa7" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <g class="ms-wave" style="transform-origin:90px 70px"><path d="M90 70q7 0 11-7M101 63l-3 4" fill="none" ${L}/><circle cx="106" cy="48" r="10" fill="#dff6ff" ${L}/><path d="M102 58l-3 8" ${L} stroke-width="5"/></g>`,
    // แฟ้มรายงาน + ดินสอ
    board: `${feet(46, 74, 104)}<path d="M24 72q-10 1-13 11" fill="none" ${L}/>
      <rect x="24" y="18" width="72" height="87" rx="12" fill="#ffb84d" ${L}/><rect x="32" y="29" width="56" height="68" rx="6" fill="#fff" ${L}/>
      <path d="M45 24q0-6 6-6h3q0-8 6-8t6 8h3q6 0 6 6v7H45z" fill="#8fd3e8" ${L}/>${face(60, 55, { mouth: 'open', gap: 12 })}
      <path d="M41 82h8l4-7 6 13 5-9 3 3h12" fill="none" stroke="#f0506a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <g class="ms-wave" style="transform-origin:96px 72px"><path d="M96 72q8 0 11-8" fill="none" ${L}/><path d="M103 66l5-32h8l-5 32-5 7z" fill="#7ed957" ${L}/></g>`,
    // พลาสเตอร์ยิ้ม
    plaster: `${feet(48, 72, 101)}<path d="M22 70q-10 2-12 11" fill="none" ${L}/>${wave('M98 66q11-3 12-16', 98, 66)}
      <rect x="20" y="20" width="80" height="82" rx="30" fill="#ffcfa3" ${L}/><rect x="31" y="40" width="58" height="42" rx="12" fill="#fff3e4" ${L}/>
      <g fill="#e09a5f"><circle cx="48" cy="30" r="2.300"/><circle cx="60" cy="30" r="2.300"/><circle cx="72" cy="30" r="2.300"/><circle cx="48" cy="92" r="2.300"/><circle cx="60" cy="92" r="2.300"/><circle cx="72" cy="92" r="2.300"/></g>
      ${face(60, 57)}`,
  };
  return k => `<svg class="mascot" viewBox="0 0 120 116" aria-hidden="true" focusable="false">${ART[k]}</svg>`;
})();
