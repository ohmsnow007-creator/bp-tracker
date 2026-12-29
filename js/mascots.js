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
    // ms-look = มองตามนิ้ว · ms-eyes = กะพริบตา · ms-mouth = ขยับปากตอนพูด (ขยับเฉพาะตัวบนหัวหน้าจอ)
    const E = `<g class="ms-look"><g class="ms-eyes">${eye(cx - gap)}${eye(cx + gap)}</g></g>`, M = `<g class="ms-mouth">${m}</g>`;
    return `${E}${eyes === 'tired' ? M : ''}${eyes === 'tired' ? '' : `<ellipse cx="${cx - gap - 7}" cy="${cy + 9}" rx="5" ry="3.2" fill="${cheek}" opacity=".75"/><ellipse cx="${cx + gap + 7}" cy="${cy + 9}" rx="5" ry="3.2" fill="${cheek}" opacity=".75"/>${M}`}`;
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
    // ความดัน 5 ระดับ คนละตัว: ปกติ = หัวใจถือเครื่องหมายถูก
    bpGood: `${feet(50, 70, 104)}<path d="M19 66q-11-2-12-14" fill="none" ${L}/>${heartBody(face(60, 57, { mouth: 'open', eyes: 'happy', cheek: '#ffc2cc' }))}
      <path d="M94 76q6 4 8 2" fill="none" ${L}/><circle cx="101" cy="82" r="14" fill="#2fb36b" ${L}/><path d="M94.500 82l5 5 8-9" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
    // สูงเล็กน้อย = ลูกโป่งลอยขึ้นนิดเดียว
    bpRaised: `<path d="M60 84q-7 8 0 14t0 14" fill="none" ${L}/><path d="M27 58q-11 0-14 10" fill="none" ${L}/>${wave('M93 56q11-2 13-13', 93, 56)}
      <path d="M60 8c23 0 36 17 36 37S78 80 60 80 24 65 24 45 37 8 60 8z" fill="#ffd34d" ${L}/><path d="M60 79l-6 9h12z" fill="#ffd34d" ${L}/><path d="M34 40q2-14 14-19" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".85"/>
      ${face(60, 46)}<path d="M104 84V70M98 75l6-6 6 6" fill="none" stroke="#d99a00" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
    // สูงกว่าเกณฑ์ = เครื่องวัดความดัน ใจเย็น หลับตาหายใจ
    bpHigh: `${feet(44, 72, 103)}<path d="M94 66c18 0 18-26 4-28-12-2-12-18 2-20" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M94 66c18 0 18-26 4-28-12-2-12-18 2-20" fill="none" stroke="#e58aa6" stroke-width="2.500" stroke-linecap="round"/>
      <path d="M20 74q-10 2-12 11" fill="none" ${L}/><rect x="20" y="24" width="74" height="80" rx="18" fill="#f3a6bd" ${L}/><rect x="29" y="33" width="56" height="38" rx="10" fill="#fff" ${L}/>${face(57, 47, { eyes: 'shut', gap: 12 })}
      <path d="M36 88h9l4-7 6 13 5-8h6" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/><circle cx="79" cy="87" r="6" fill="#fff" ${L}/>`,
    // สูงมาก = โทรศัพท์พยาบาลใจดี พร้อมช่วย
    bpCrisis: `${feet(48, 72, 106)}<path d="M32 70q-12 0-16 10" fill="none" ${L}/>${wave('M88 66q12-2 14-15', 88, 66)}
      <rect x="32" y="20" width="56" height="88" rx="14" fill="#5ec4d6" ${L}/><rect x="39" y="34" width="42" height="56" rx="7" fill="#fff" ${L}/><path d="M53 99h14" ${L}/>${face(60, 53, { mouth: 'smile', gap: 10 })}
      <path d="M60 84c-7-4-9-8-7-11 2-2.500 5.500-2 7 1 1.500-3 5-3.500 7-1 2 3 0 7-7 11z" fill="#f0506a"/><path d="M38 24q-1-18 22-18t22 18q-22-7-44 0z" fill="#fff" ${L}/>${plus(60, 13, 4, '#f0506a')}
      <path d="M104 34q5 5 4 12M111 28q8 8 6 20" fill="none" stroke="#5ec4d6" stroke-width="3.500" stroke-linecap="round"/>`,
    // ต่ำกว่าเกณฑ์ = แบตเตอรี่เหลือน้อย อยากพัก
    bpLow: `${feet(48, 72, 104)}<path d="M28 74q-10 3-10 13M92 74q10 3 10 13" fill="none" ${L}/><rect x="48" y="10" width="24" height="12" rx="4" fill="#cfd8dc" ${L}/>
      <rect x="28" y="20" width="64" height="86" rx="16" fill="#fff" ${L}/><path d="M34 80h52v10a10 10 0 0 1-10 10H44a10 10 0 0 1-10-10z" fill="#ffb35c"/><path d="M36 34q1-7 8-8" fill="none" stroke="#cfe3ea" stroke-width="4" stroke-linecap="round"/>
      ${face(60, 52, { eyes: 'shut', mouth: 'smile' })}<path d="M98 30h9l-9 11h9M111 14h6l-6 8h6" fill="none" stroke="#d98324" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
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
  /* ฉากประจำช่วงเวลา: สีพาสเทล เส้นขอบสีเดียวกับตัว ไม่มีเส้นดำ · ตัวละครอยู่กลางภาพ ตัดเป็นสี่เหลี่ยมจัตุรัสหรือแนวนอนก็ไม่ขาด
     (ไม่ใช้ gradient ที่ต้องอ้าง id เพราะรูปเดียวกันอยู่หลายที่ในหน้า) */
  const BR = '#5b3a35';
  const cute = (cx, cy, { gap = 11, eyes = 'open', mouth = 'cat', cheek = '#ff8f9c' } = {}) => {
    const pen = `fill="none" stroke="${BR}" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"`;
    const eye = x => (eyes === 'shut' ? `<path d="M${x - 4.5} ${cy}q4.500 4.500 9 0" ${pen}/>`
      : eyes === 'happy' ? `<path d="M${x - 4.5} ${cy + 2}q4.500-6 9 0" ${pen}/>`
      : `<ellipse cx="${x}" cy="${cy}" rx="4" ry="4.800" fill="${BR}"/><circle cx="${x + 1.4}" cy="${cy - 1.8}" r="1.700" fill="#fff"/><circle cx="${x - 1.3}" cy="${cy + 2}" r=".9" fill="#fff"/>`);
    const m = mouth === 'open' ? `<path d="M${cx - 5} ${cy + 5}h10q-.5 7.500-5 7.500t-5-7.500z" fill="#e8596b" stroke="${BR}" stroke-width="2.200" stroke-linejoin="round"/>`
      : mouth === 'cat' ? `<path d="M${cx - 5} ${cy + 5.5}q2.500 3.500 5 0q2.500 3.500 5 0" ${pen}/>`
      : `<path d="M${cx - 3.5} ${cy + 6}q3.500 3.500 7 0" ${pen}/>`;
    return `<ellipse cx="${cx - gap - 5}" cy="${cy + 7}" rx="4.600" ry="3" fill="${cheek}" opacity=".8"/><ellipse cx="${cx + gap + 5}" cy="${cy + 7}" rx="4.600" ry="3" fill="${cheek}" opacity=".8"/>${eye(cx - gap)}${eye(cx + gap)}${m}`;
  };
  const ring = (cx, cy, r, n, k, c) => Array.from({ length: n }, (_, i) => `<circle cx="${(cx + r * Math.cos(i * 2 * Math.PI / n)).toFixed(1)}" cy="${(cy + r * Math.sin(i * 2 * Math.PI / n)).toFixed(1)}" r="${k}" fill="${c}"/>`).join('');
  const puff = (x, y, k, c = '#fff', o = 1) => `<path transform="translate(${x} ${y}) scale(${k})" opacity="${o}" d="M8 22a8 8 0 0 1-1-16 11 11 0 0 1 20-2 9 9 0 0 1 13 6 6.500 6.500 0 0 1-1 12z" fill="${c}"/>`;
  const twinkle = (x, y, r, c = '#fff3b8') => `<path d="M${x} ${y - r}q${r * 0.18} ${r * 0.82} ${r} ${r}q${-r * 0.82} ${r * 0.18} ${-r} ${r}q${-r * 0.18} ${-r * 0.82} ${-r} ${-r}q${r * 0.82} ${-r * 0.18} ${r} ${-r}z" fill="${c}"/>`;
  const love = (x, y, k, c) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 4C-6 0-7-3-5-5.500-3-7.500-.6-6.500 0-4.500.6-6.500 3-7.500 5-5.500 7-3 6 0 0 4z" fill="${c}"/>`;
  const daisy = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${ring(0, 0, 4, 5, 2.8, '#fff')}<circle r="2.400" fill="#ffc83d"/></g>`;
  const SCENE = {
    // เช้า: พระอาทิตย์มีต้นอ่อนบนหัว โผล่จากก้อนเมฆ มีสายรุ้ง
    morning: `<rect width="120" height="100" fill="#ffe9cf"/><circle cx="60" cy="58" r="58" fill="#ffdfc4"/>
      <g fill="none" stroke-width="5.500" opacity=".9"><circle cx="60" cy="66" r="52" stroke="#ff9fb0"/><circle cx="60" cy="66" r="46.500" stroke="#ffd36b"/><circle cx="60" cy="66" r="41" stroke="#9adcc0"/></g>
      ${ring(60, 50, 26, 12, 6.5, '#ffab4a')}<circle cx="60" cy="50" r="25" fill="#ffd45e" stroke="#ffab4a" stroke-width="2"/><path d="M42 42q3-9 12-12" fill="none" stroke="#fff3c4" stroke-width="4" stroke-linecap="round"/>
      <path d="M60 26v-8" stroke="#5fae5b" stroke-width="3" stroke-linecap="round"/><path d="M60 19q-10 1-11-8 10-1 11 8zM60 19q9 0 10-8-9-1-10 8z" fill="#8ed27f"/>
      ${cute(60, 48)}${puff(-10, 62, 1.3, '#fff')}${puff(76, 62, 1.3, '#fff')}${puff(18, 68, 1.1, '#fff7f2')}${puff(60, 68, 1.1, '#fff7f2')}<rect y="84" width="120" height="16" fill="#fff7f2"/>${love(60, 91, 0.9, '#ffb3c7')}${love(44, 92, 0.6, '#ffd36b')}${love(76, 92, 0.6, '#9adcc0')}`,
    // กลางวัน: พระอาทิตย์ยิ้มกว้างใส่หมวกฟาง กลางทุ่งดอกไม้
    noon: `<rect width="120" height="100" fill="#aee3fb"/><circle cx="60" cy="50" r="50" fill="#c9eefd"/>${puff(-6, 20, 0.8)}${puff(92, 28, 0.75)}
      <path d="M-4 104V84q32-14 64-6t64-4v30z" fill="#a8dd8c"/><path d="M-4 104V93q40-10 70-3t58-3v17z" fill="#8fce78"/>
      ${ring(60, 54, 27, 12, 6.5, '#ffa63d')}<circle cx="60" cy="54" r="26" fill="#ffcb45" stroke="#ffa63d" stroke-width="2"/>
      ${cute(60, 54, { eyes: 'happy', mouth: 'open' })}
      <ellipse cx="60" cy="38" rx="31" ry="6.500" fill="#f5d699" stroke="#d9a75c" stroke-width="2"/><path d="M43 37q0-21 17-21t17 21q-17 6-34 0z" fill="#fbe3b0" stroke="#d9a75c" stroke-width="2"/><path d="M43 36q17 6 34 0v-6q-17 6-34 0z" fill="#ff8f9c"/>
      ${daisy(16, 84, 1.1)}${daisy(104, 82, 1.1)}${daisy(30, 94, 0.8)}${daisy(90, 93, 0.8)}`,
    // เย็น: พระจันทร์ใส่หมวกนอน หลับบนก้อนเมฆ
    evening: `<rect width="120" height="100" fill="#8d86d9"/><circle cx="60" cy="52" r="54" fill="#a199e6"/><circle cx="60" cy="52" r="40" fill="#b7aff0"/>
      ${twinkle(18, 24, 8)}${twinkle(102, 54, 7)}${twinkle(16, 54, 4.5, '#fff')}${twinkle(104, 18, 4.5, '#fff')}<circle cx="32" cy="12" r="1.800" fill="#fff"/><circle cx="90" cy="80" r="1.800" fill="#fff"/>
      <circle cx="60" cy="54" r="26" fill="#fff0b3" stroke="#f0cd72" stroke-width="2"/><path d="M72 31a26 26 0 0 1-6 48 26 26 0 0 0 6-48z" fill="#f9dd8c" opacity=".7"/>
      ${cute(60, 56, { eyes: 'shut', mouth: 'smile' })}
      <path d="M36 43Q42 14 68 17q20 3 24 23-8-7-14-7 4 4 5 10-24-9-47 0z" fill="#74c7dc" stroke="#4fa9c2" stroke-width="2" stroke-linejoin="round"/><path d="M35 44q25-10 49 0" fill="none" stroke="#d9f3f8" stroke-width="7" stroke-linecap="round"/>${twinkle(92, 42, 7, "#ffe27a")}${twinkle(56, 28, 4.5, "#fff3b8")}${twinkle(70, 29, 3.5, "#fff3b8")}
      ${puff(8, 68, 1.2, '#e9e5ff')}${puff(66, 69, 1.2, '#e9e5ff')}${puff(36, 74, 1.1, '#fff')}<rect y="93" width="120" height="7" fill="#fff" opacity=".9"/>`,
    // ของว่าง: โดนัทสตรอว์เบอร์รีผูกโบว์
    snack: `<rect width="120" height="100" fill="#ffe3ec"/><circle cx="60" cy="52" r="46" fill="#fff1f5"/>${love(16, 26, 1.3, '#ffb3c7')}${love(104, 76, 1.3, '#ffb3c7')}${love(18, 78, 0.9, '#ffd08a')}${love(103, 28, 0.9, '#a9dfcf')}
      <circle cx="60" cy="54" r="31" fill="#f2c083" stroke="#dc9f5c" stroke-width="2"/>
      <path d="M60 25a28 28 0 0 1 28 28c0 8-5 9-8 7-3 7-9 8-12 4-3 9-13 9-16 1-4 5-11 2-12-4-4 2-8-1-8-8a28 28 0 0 1 28-28z" fill="#ff9dbb"/>
      <path d="M38 46q3-10 12-14" fill="none" stroke="#ffd3e0" stroke-width="4" stroke-linecap="round"/>
      <g stroke-width="3" stroke-linecap="round"><path d="M72 35l3 3" stroke="#fff3a6"/><path d="M80 47l1 4" stroke="#a5e3d2"/><path d="M59 38h4" stroke="#fff"/><path d="M37 57l2 3" stroke="#a5e3d2"/></g>
      ${cute(60, 50, { mouth: 'cat', cheek: '#ff6f91' })}
      <path d="M60 24q-13-10-15-1 1 9 15 1zM60 24q13-10 15-1-1 9-15 1z" fill="#ff6f91" stroke="#e5567a" stroke-width="1.800" stroke-linejoin="round"/><circle cx="60" cy="24" r="3.800" fill="#ffd45e"/>`,
  };
  const draw = k => `<svg class="mascot" viewBox="0 0 120 116" aria-hidden="true" focusable="false">${ART[k]}</svg>`;
  draw.scene = k => `<svg class="scene" viewBox="0 0 120 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${SCENE[k]}</svg>`;
  return draw;
})();
