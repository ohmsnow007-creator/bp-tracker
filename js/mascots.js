/* ตัวการ์ตูนประจำแอป (วาดเองเป็น SVG ไม่ต้องโหลดรูป ใช้ออฟไลน์ได้) */
const Mascot = (() => {
  const INK = '#12404d';
  const L = `stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"`;

  /** หน้า: ตา แก้ม ปาก · cx,cy = กลางหน้า */
  const face = (cx, cy, { mouth = 'smile', eyes = 'open', gap = 13, cheek = '#ff8fa3' } = {}) => {
    const eye = x => (eyes === 'shut' ? `<path d="M${x - 5} ${cy}q5 5 10 0" fill="none" ${L}/>`
      : eyes === 'happy' ? `<path d="M${x - 5.5} ${cy + 2}q5.500-8 11 0" fill="none" ${L}/>`
      : eyes === 'half' || eyes === 'tired' ? `<path d="M${x - 5} ${cy}a5 5.500 0 0 0 10 0z" fill="${INK}"/><path d="M${x - 7} ${cy}h14" ${L}/>${eyes === 'tired' ? `<path d="M${x - 6} ${cy + 10}q6 4 12 0" fill="none" stroke="#8d7bb0" stroke-width="3" stroke-linecap="round"/>` : ''}`
      : eyes === 'weak' ? `<ellipse cx="${x}" cy="${cy + 1}" rx="4.2" ry="4.6" fill="${INK}"/><circle cx="${x + 1.5}" cy="${cy - 1}" r="1.6" fill="#fff"/><path d="M${x - 5} ${cy - (x < cx ? 7 : 11)}L${x + 5} ${cy - (x < cx ? 11 : 7)}" fill="none" ${L}/>`
      : `<ellipse cx="${x}" cy="${cy}" rx="4.6" ry="5.6" fill="${INK}"/><circle cx="${x + 1.6}" cy="${cy - 2.2}" r="1.8" fill="#fff"/>`);
    const m = mouth === 'open'
      ? `<path d="M${cx - 6} ${cy + 7}h12q-1 9-6 9t-6-9z" fill="#b3263e" ${L}/>`
      : mouth === 'flat' ? `<path d="M${cx - 5} ${cy + 12}h10" ${L}/>`
      : mouth === 'sad' ? `<path d="M${cx - 6} ${cy + 18}q6-7 12 0" fill="none" ${L}/>`
      : `<path d="M${cx - 5} ${cy + 8}q5 6 10 0" fill="none" ${L}/>`;
    return `${eye(cx - gap)}${eye(cx + gap)}${eyes === 'tired' ? m : ''}${eyes === 'tired' ? '' : `<ellipse cx="${cx - gap - 7}" cy="${cy + 9}" rx="5" ry="3.2" fill="${cheek}" opacity=".75"/><ellipse cx="${cx + gap + 7}" cy="${cy + 9}" rx="5" ry="3.2" fill="${cheek}" opacity=".75"/>${m}`}`;
  };
  const feet = (a, b, y) => `<path d="M${a} ${y}v7h-6M${b} ${y}v7h6" fill="none" ${L}/>`;
  const plus = (x, y, r, c) => `<path d="M${x - r} ${y}h${2 * r}M${x} ${y - r}v${2 * r}" stroke="${c}" stroke-width="${r * 0.9}" stroke-linecap="round"/>`;
  const wave = (d, ox, oy) => `<path class="ms-wave" style="transform-origin:${ox}px ${oy}px" d="${d}" fill="none" ${L}/>`;

  const stars = pts => pts.map(([x, y, r], i) => `<path class="ms-star" style="transform-origin:${x}px ${y}px;animation-delay:${i * 0.12}s" d="M${x} ${y - r}l${r * 0.3} ${r * 0.7} ${r * 0.7} ${r * 0.3}-${r * 0.7} ${r * 0.3}-${r * 0.3} ${r * 0.7}-${r * 0.3}-${r * 0.7}-${r * 0.7}-${r * 0.3} ${r * 0.7}-${r * 0.3}z" fill="#ffc928" stroke="#e09a00" stroke-width="1.500" stroke-linejoin="round"/>`).join('');
  const heartBody = f => `<path d="M60 107C28 88 15 68 16 50 17 31 43 23 60 41 77 23 103 31 104 50c1 18-12 38-44 57z" fill="#ff6b81" ${L}/>
      <path d="M27 50q1-9 10-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>
      <path d="M40 35q-3-20 20-20t20 20q-20-8-40 0z" fill="#fff" ${L}/>${plus(60, 24, 4.5, '#0e9aa7')}${f}`;
  // พระจันทร์ 3 หน้า: หลับดี / พอใช้ / หลับไม่ดี
  const moonFace = (color, spot, f, extra = '') => `<circle cx="60" cy="66" r="40" fill="${color}" ${L}/><circle cx="36" cy="88" r="4" fill="${spot}"/><circle cx="85" cy="90" r="4" fill="${spot}"/>
      <path d="M23 50Q32 12 70 14q28 3 36 30-10-8-20-8 9 8 10 15-38-14-73-1z" fill="#8b7cf6" ${L}/><path d="M21 55q38-16 78 0" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M21 55q38-16 78 0" fill="none" stroke="#fff" stroke-width="7.500" stroke-linecap="round"/>
      <circle cx="107" cy="47" r="7" fill="#fff" ${L}/>${f}${extra}`;

  const ART = {
    moonGood: moonFace('#ffd84d', '#f2b927', face(60, 70, { eyes: 'shut' }), '<path class="ms-z" d="M8 34h10L8 46h10M20 14h7l-7 9h7" fill="none" stroke="#6d5bd0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
    moonOk: moonFace('#ffe38a', '#eac75a', face(60, 71, { eyes: 'half', mouth: 'flat' })),
    moonPoor: moonFace('#e9dcae', '#cfbd85', face(60, 69, { eyes: 'tired', mouth: 'sad' })),
    // หมอหัวใจ กังวล / อ่อนแรง (ผลสูง / ต่ำ)
    heartHigh: `${feet(50, 70, 104)}${heartBody(face(60, 56, { mouth: 'sad' }))}<path d="M100 22q8 10 0 15-8-5 0-15z" fill="#58c4f5" ${L}/>`,
    heartLow: `${feet(50, 70, 104)}${heartBody(face(60, 58, { eyes: 'weak', mouth: 'flat' }))}`,
    heartMid: `${feet(50, 70, 104)}${heartBody(face(60, 57, { mouth: 'flat' }))}`, // ค่อนข้างสูง
    // ป้ายเตือนตกใจ มีไซเรนบนหัว (สูงอันตราย)
    danger: `${feet(46, 74, 105)}<g class="ms-ring" style="transform-origin:60px 70px"><path d="M27 76Q13 70 10 54M93 76q14-6 17-22" fill="none" ${L}/>
      <path d="M53 31q7-11 14 0l36 64q5 10-6 10H23q-11 0-6-10z" fill="#ffd23f" ${L}/>
      <ellipse cx="48" cy="70" rx="7" ry="8.500" fill="#fff" ${L}/><ellipse cx="72" cy="70" rx="7" ry="8.500" fill="#fff" ${L}/><circle cx="48" cy="71" r="2.800" fill="${INK}"/><circle cx="72" cy="71" r="2.800" fill="${INK}"/>
      <path d="M41 57l9-4M79 57l-9-4" ${L}/><ellipse cx="60" cy="92" rx="7" ry="8" fill="#b3263e" ${L}/>
      <path d="M48 29V19a12 12 0 0 1 24 0v10z" fill="#ff5a5f" ${L}/><path d="M43 30h34" stroke="${INK}" stroke-width="6" stroke-linecap="round"/></g>
      <path d="M33 14l-9-5M31 26l-10 1M87 14l9-5M89 26l10 1" stroke="#ff9f1c" stroke-width="4" stroke-linecap="round"/>`,
    // ตาชั่ง
    scale: `${feet(46, 74, 100)}<path d="M22 72q-10 2-12 11" fill="none" ${L}/>${wave('M98 72q11-2 13-14', 98, 72)}
      <rect x="20" y="22" width="80" height="80" rx="20" fill="#8fd3a8" ${L}/><path d="M36 50a24 20 0 0 1 48 0z" fill="#fff" ${L}/><path d="M60 49l7-11" stroke="#f0506a" stroke-width="4" stroke-linecap="round"/>
      ${face(60, 69, { mouth: 'open' })}`,
    // ขวดเกลือ
    salt: `${feet(48, 72, 103)}<path d="M28 74q-10 2-13 12" fill="none" ${L}/>${wave('M92 70q10-2 13-14', 92, 70)}
      <path d="M34 42h52l7 56a7 7 0 0 1-7 7H34a7 7 0 0 1-7-7z" fill="#e8f7ff" ${L}/><path d="M36 42q0-28 24-28t24 28z" fill="#9aa8b8" ${L}/>
      <g fill="${INK}"><circle cx="50" cy="30" r="2.500"/><circle cx="60" cy="25" r="2.500"/><circle cx="70" cy="30" r="2.500"/></g>${face(60, 64, { mouth: 'open' })}`,
    // นาฬิกาปลุก เตือนให้วัด
    clock: `${feet(46, 74, 101)}<path d="M23 66q-10 2-13 12" fill="none" ${L}/>${wave('M97 66q11-2 14-14', 97, 66)}
      <path d="M60 22v-8M52 13h16" ${L}/><g class="ms-ring" style="transform-origin:60px 60px"><path d="M22 40a17 17 0 0 1 24-20zM98 40a17 17 0 0 0-24-20z" fill="#ff8fa3" ${L}/></g>
      <circle cx="60" cy="64" r="39" fill="#19b5c4" ${L}/><circle cx="60" cy="64" r="30" fill="#fff" ${L}/><path d="M60 37v4M33 64h3M84 64h3M60 88v3" ${L}/>${face(60, 59, { mouth: 'open', gap: 11 })}
      <path d="M9 24l-5-5M14 15l-3-6M111 24l5-5M106 15l3-6" stroke="#ffb020" stroke-width="3.500" stroke-linecap="round"/>`,
    // หมอหัวใจดีใจ ชูแขนสองข้าง มีดาวรอบตัว
    yay: `${feet(50, 70, 104)}<path d="M19 60Q5 52 6 34M101 60q14-8 13-26" fill="none" ${L}/>${heartBody(face(60, 57, { mouth: 'open', eyes: 'happy', cheek: '#ffc2cc' }))}
      ${stars([[14, 16, 9], [106, 15, 9], [4, 84, 6], [116, 82, 6]])}`,
    // หมอหัวใจถือของขวัญ
    gift: `${feet(50, 70, 108)}${heartBody(face(60, 52, { mouth: 'smile', eyes: 'happy', cheek: '#ffc2cc' }))}
      <rect x="36" y="78" width="48" height="32" rx="4" fill="#ffd23f" ${L}/><rect x="32" y="70" width="56" height="12" rx="4" fill="#ffe27a" ${L}/><path d="M60 70v40" stroke="#0e9aa7" stroke-width="7"/>
      <path d="M60 70q-16-2-13-10 5-6 13 10 8-16 13-10 3 8-13 10z" fill="#19b5c4" ${L}/><path d="M18 64q-2 22 16 30M102 64q2 22-16 30" fill="none" ${L}/>${stars([[12, 18, 8], [108, 16, 8]])}`,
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
    // หยดเลือดอ่อนเพลีย ถือน้ำหวาน (น้ำตาลต่ำ)
    dropLow: `${feet(44, 64, 104)}<path d="M19 78q-9 4-9 13" fill="none" ${L}/>
      <path d="M54 12C44 34 18 50 18 74a36 33 0 0 0 72 0C90 50 64 34 54 12z" fill="#f58a9c" ${L}/><path d="M28 72q1-12 10-20" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>
      ${face(54, 70, { eyes: 'weak', mouth: 'flat', cheek: '#ffc9d2' })}
      <path d="M103 58l6-22h8" fill="none" stroke="#19b5c4" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M86 56h30l-4 36a4 4 0 0 1-4 4H94a4 4 0 0 1-4-4z" fill="#fff" ${L}/><path d="M89 67h24l-3 25H92z" fill="#ffb020"/><path d="M84 82q6-5 12-1" fill="none" ${L}/>`,
    // หยดเลือดกังวล เหงื่อตก ข้างก้อนน้ำตาล (น้ำตาลสูงมาก)
    dropHigh: `${feet(44, 64, 104)}<path d="M19 76q-11 0-13-10" fill="none" ${L}/>
      <path d="M54 12C44 34 18 50 18 74a36 33 0 0 0 72 0C90 50 64 34 54 12z" fill="#f0506a" ${L}/><path d="M28 72q1-12 10-20" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>
      ${face(54, 68, { mouth: 'sad', cheek: '#ffb3c0' })}<path d="M84 28q8 10 0 15-8-5 0-15z" fill="#58c4f5" ${L}/>
      <g fill="#fff" ${L}><rect x="80" y="91" width="18" height="18" rx="4"/><rect x="99" y="91" width="18" height="18" rx="4"/><rect x="90" y="72" width="18" height="18" rx="4"/></g>`,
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
  /* ฉากประจำช่วงเวลา: เช้า = พระอาทิตย์เพิ่งขึ้น, กลางวัน = แดดจ้าใส่แว่น, เย็น = พระจันทร์กับดาว */
  const rays = (cx, cy, a, b, from, to, step) => {
    let d = '';
    for (let t = from; t <= to; t += step) {
      const c = Math.cos(t * Math.PI / 180), s = Math.sin(t * Math.PI / 180);
      d += `M${(cx + a * c).toFixed(1)} ${(cy + a * s).toFixed(1)}L${(cx + b * c).toFixed(1)} ${(cy + b * s).toFixed(1)}`;
    }
    return `<path d="${d}" stroke="#ff9f1c" stroke-width="5" stroke-linecap="round"/>`;
  };
  const cloud = (x, y, k) => `<path transform="translate(${x} ${y}) scale(${k})" d="M6 20a8 8 0 0 1 1-16 11 11 0 0 1 20-1 9 9 0 0 1 4 17z" fill="#fff"/>`;
  const star = (x, y, r) => `<path d="M${x} ${y - r}l${r * 0.3} ${r * 0.7} ${r * 0.7} ${r * 0.3}-${r * 0.7} ${r * 0.3}-${r * 0.3} ${r * 0.7}-${r * 0.3}-${r * 0.7}-${r * 0.7}-${r * 0.3} ${r * 0.7}-${r * 0.3}z" fill="#ffe27a"/>`;
  const SCENE = {
    morning: `<rect width="120" height="100" fill="#bfe8ff"/><rect y="46" width="120" height="54" fill="#ffe3c2"/>${cloud(6, 12, 0.9)}${cloud(86, 22, 0.8)}
      ${rays(60, 66, 36, 46, 190, 350, 20)}<circle cx="60" cy="66" r="29" fill="#ffd23f" ${L}/>${face(60, 58, { gap: 11 })}
      <path d="M-4 104V84q30-14 62-4t66-4v28z" fill="#6cc655" ${L}/><path d="M16 92l3-6 3 6M92 92l3-6 3 6" fill="none" stroke="#2f8a3a" stroke-width="2.500" stroke-linecap="round"/>`,
    noon: `<rect width="120" height="100" fill="#58c4f5"/>${cloud(2, 70, 0.9)}${cloud(88, 8, 0.8)}
      ${rays(60, 50, 36, 46, 0, 330, 30)}<circle cx="60" cy="50" r="30" fill="#ffc61a" ${L}/>
      <path d="M37 42h46" ${L}/><path d="M39 42h19v5a9 9 0 0 1-19 0zM62 42h19v5a9 9 0 0 1-19 0z" fill="${INK}" ${L}/><path d="M44 45l4 5M67 45l4 5" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/>
      <ellipse cx="39" cy="61" rx="4.500" ry="3" fill="#ff8f6b"/><ellipse cx="81" cy="61" rx="4.500" ry="3" fill="#ff8f6b"/><path d="M52 62q8 11 16 0z" fill="#b3263e" ${L}/>`,
    snack: `<rect width="120" height="100" fill="#ffd9e6"/><circle cx="14" cy="18" r="5" fill="#fff"/><circle cx="106" cy="26" r="6" fill="#fff"/><circle cx="102" cy="88" r="5" fill="#fff"/>
      <circle cx="60" cy="50" r="38" fill="#e8ab62" ${L}/><path d="M60 16a34 34 0 0 1 34 34q-1 9-8 6t-9 6-10 5-8 6-10-5-9-1-5-9-9-8A34 34 0 0 1 60 16z" fill="#ff7fa8" ${L}/>
      <path d="M38 30l5 3M60 22v5M80 32l-5 4M86 48h-5" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/>${face(60, 48, { gap: 12 })}`,
    evening: `<rect width="120" height="100" fill="#4b3f94"/><rect y="62" width="120" height="38" fill="#8a5fb8"/>${star(20, 22, 8)}${star(100, 20, 7)}${star(98, 56, 5)}${star(16, 56, 4)}
      <path d="M72 14a35 35 0 1 0 18 52A30 30 0 0 1 72 14z" fill="#ffe27a" ${L}/><path d="M39 50q4 4 8 0M57 52q4 4 8 0" fill="none" ${L}/><ellipse cx="38" cy="58" rx="4" ry="2.600" fill="#ff9d8a"/><ellipse cx="66" cy="60" rx="4" ry="2.600" fill="#ff9d8a"/><path d="M48 60q4 5 8 0" fill="none" ${L}/>
      <path d="M-4 104V88h14V78l9-7 9 7v10h56V76l11-8 11 8v12h18v16z" fill="#2d2763" ${L}/><path d="M16 82h6v6h-6zM92 80h6v6h-6z" fill="#ffe27a"/>`,
  };
  const draw = k => `<svg class="mascot" viewBox="0 0 120 116" aria-hidden="true" focusable="false">${ART[k]}</svg>`;
  draw.scene = k => `<svg class="scene" viewBox="0 0 120 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${SCENE[k]}</svg>`;
  return draw;
})();
