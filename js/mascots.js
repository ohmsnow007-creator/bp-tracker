/* ตัวการ์ตูนประจำแอป: ปั้นเป็น 3 มิติไว้ล่วงหน้าแล้วเก็บเป็นรูปโปร่งใสใน img/m (แสงเงาชุดเดียวกับฉากจรวด)
   ใบหน้าวาดสดเป็น SVG ทับบนรูป จึงกะพริบตา มองตามนิ้ว และขยับปากได้ · รูปอยู่ในเครื่องแล้ว ใช้ออฟไลน์ได้ */
const Mascot = (() => {
  const INK = '#2b1b24', src = n => `img/m/${n}.webp`;
  const pen = (w = 3, c = INK) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;

  /** หน้าแบบเดียวกันทุกตัว · cx,cy = กลางหน้า · ms-look = มองตามนิ้ว · ms-eyes = กะพริบตา · ms-mouth = ขยับปาก */
  const face = ([cx, cy, { mouth = 'smile', eyes = 'open', gap = 13, cheek = '#ff7f96' } = {}]) => {
    const ball = (x, y, k = 1) => `<ellipse cx="${x}" cy="${y}" rx="${4.9 * k}" ry="${6.1 * k}" fill="${INK}"/><ellipse cx="${x}" cy="${y + 2.8 * k}" rx="${3.1 * k}" ry="${2.3 * k}" fill="#6b4152"/><circle cx="${x + 1.7 * k}" cy="${y - 2.4 * k}" r="${2 * k}" fill="#fff"/><circle cx="${x - 1.7 * k}" cy="${y + 2 * k}" r="${0.9 * k}" fill="#fff"/>`;
    const eye = (x, s) => (eyes === 'shut' ? `<path d="M${x - 5} ${cy}q5 5 10 0" ${pen(3.2)}/>`
      : eyes === 'happy' ? `<path d="M${x - 5.2} ${cy + 2.4}q5.2-8 10.4 0" ${pen(3.4)}/>`
      : eyes === 'half' || eyes === 'tired' ? `<path d="M${x - 5} ${cy}a5 6 0 0 0 10 0z" fill="${INK}"/><circle cx="${x + 1.6}" cy="${cy + 2.2}" r="1.4" fill="#fff"/><path d="M${x - 6.5} ${cy}h13" ${pen(3)}/>${eyes === 'tired' ? `<path d="M${x - 5} ${cy + 9.5}q5 3 10 0" ${pen(2.4, '#a58a6a')}/>` : ''}`
      : eyes === 'weak' ? `${ball(x, cy + 1, 0.88)}<path d="M${x - 4.5} ${cy - (s < 0 ? 7.5 : 11)}L${x + 4.5} ${cy - (s < 0 ? 11 : 7.5)}" ${pen(2.8)}/>`
      : eyes === 'worry' ? `${ball(x, cy + 1)}<path d="M${x - 4.5} ${cy - (s < 0 ? 8 : 12)}L${x + 4.5} ${cy - (s < 0 ? 12 : 8)}" ${pen(3)}/>`
      : ball(x, cy));
    const m = mouth === 'open' ? `<path d="M${cx - 6} ${cy + 7}q6 2 12 0q-.5 9.500-6 9.500t-6-9.500z" fill="#8e1630"/><path d="M${cx - 3.6} ${cy + 14.4}q3.600-3.400 7.200 0q-1.400 2.100-3.600 2.100t-3.600-2.100z" fill="#ff8ba0"/>`
      : mouth === 'oh' ? `<ellipse cx="${cx}" cy="${cy + 15}" rx="4.6" ry="5.4" fill="#8e1630"/><ellipse cx="${cx}" cy="${cy + 18}" rx="2.8" ry="1.9" fill="#ff8ba0"/>`
      : mouth === 'flat' ? `<path d="M${cx - 4.5} ${cy + 11}h9" ${pen()}/>`
      : mouth === 'sad' ? `<path d="M${cx - 5} ${cy + 15.5}q5-5.500 10 0" ${pen()}/>`
      : `<path d="M${cx - 4.6} ${cy + 8}q4.600 5.200 9.200 0" ${pen()}/>`;
    const blush = x => `<ellipse cx="${x}" cy="${cy + 9}" rx="5" ry="3.1" fill="${cheek}" opacity="${eyes === 'tired' ? 0 : 0.62}"/>`;
    return `${blush(cx - gap - 7)}${blush(cx + gap + 7)}<g class="ms-look"><g class="ms-eyes">${eye(cx - gap, -1)}${eye(cx + gap, 1)}</g></g><g class="ms-mouth">${m}</g>`;
  };
  const stars = pts => pts.map(([x, y, r], i) => `<path class="ms-star" style="transform-origin:${x}px ${y}px;animation-delay:${i * 0.12}s" d="M${x} ${y - r}l${r * 0.3} ${r * 0.7} ${r * 0.7} ${r * 0.3}-${r * 0.7} ${r * 0.3}-${r * 0.3} ${r * 0.7}-${r * 0.3}-${r * 0.7}-${r * 0.7}-${r * 0.3} ${r * 0.7}-${r * 0.3}z" fill="#ffc93a" stroke="#ffc93a" stroke-width="2" stroke-linejoin="round"/>`).join('');
  const zz = '<path class="ms-z" d="M8 34h10L8 46h10M20 14h7l-7 9h7" fill="none" stroke="#6d5bd0" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>';

  /* f = หน้า · w = จุดหมุนของแขนที่โบก (รูปแยก -w) · ring = สั่น · x = ของประกอบที่ขยับได้ */
  const glad = { mouth: 'open', eyes: 'happy', cheek: '#ffb3c0' };
  const ART = {
    moon: { f: [60, 72, { eyes: 'shut' }], x: zz }, moonGood: { f: [60, 70, { eyes: 'shut' }], x: zz },
    moonOk: { f: [60, 71, { eyes: 'half', mouth: 'flat' }] }, moonPoor: { f: [60, 69, { eyes: 'tired', mouth: 'sad' }] }, // หลับดี / พอใช้ / หลับไม่ดี
    heart: { f: [60, 57, { mouth: 'open', cheek: '#ffb3c0' }] }, heartHigh: { f: [60, 56, { mouth: 'sad', cheek: '#ffb3c0' }] }, // หมอหัวใจ
    heartLow: { f: [60, 58, { eyes: 'weak', mouth: 'flat', cheek: '#ffb3c0' }] }, heartMid: { f: [60, 57, { mouth: 'flat', cheek: '#ffb3c0' }] },
    yay: { f: [60, 57, glad], x: stars([[14, 16, 9], [106, 15, 9], [4, 84, 6], [116, 82, 6]]) }, gift: { f: [60, 52, { ...glad, mouth: 'smile' }], x: stars([[12, 18, 8], [108, 16, 8]]) },
    danger: { f: [60, 70, { eyes: 'worry', mouth: 'oh', cheek: '#ff9a4d', gap: 12 }], ring: 1 }, // ป้ายเตือนมีไซเรน
    bpGood: { f: [60, 57, glad] }, bpRaised: { f: [60, 46] }, bpHigh: { f: [57, 47, { eyes: 'shut', gap: 12 }] }, bpCrisis: { f: [60, 53, { gap: 10 }] }, bpLow: { f: [60, 52, { eyes: 'shut' }] }, // ความดัน 5 ระดับ
    scale: { f: [60, 69, { mouth: 'open' }] }, salt: { f: [60, 64, { mouth: 'open' }] }, clock: { f: [60, 59, { mouth: 'open', gap: 11 }], ring: 1 }, apple: { f: [60, 64] }, milk: { f: [60, 60, { mouth: 'open' }] },
    drop: { f: [60, 72, { mouth: 'open', cheek: '#ff9fb0' }] }, dropLow: { f: [54, 70, { eyes: 'weak', mouth: 'flat', cheek: '#ffc9d2' }] }, dropHigh: { f: [54, 68, { mouth: 'sad', cheek: '#ff9fb0' }] },
    pill: { f: [60, 46, { mouth: 'open' }] }, board: { f: [60, 55, { mouth: 'open', gap: 12 }] }, plaster: { f: [60, 57] },
    boy: { f: [60, 51, { mouth: 'open' }] }, girl: { f: [60, 53, { mouth: 'open' }] }, // เลือกเพศ
  };
  const WAVE = {bpRaised: [93, 56], bpCrisis: [88, 66], scale: [98, 72], salt: [92, 70], clock: [97, 66], heart: [101, 64], apple: [100, 68], milk: [89, 70], drop: [95, 72], pill: [90, 70], board: [96, 72], plaster: [98, 66], boy: [79, 84], girl: [77, 84]};
  // รูปประกอบช่วงเวลา: เช้า กลางวัน เย็น ของว่าง
  const SCENE = { morning: [60, 48, { gap: 11 }], noon: [60, 54, { eyes: 'happy', mouth: 'open', gap: 11 }], evening: [60, 56, { eyes: 'shut', gap: 11 }], snack: [60, 50, { gap: 11, cheek: '#ff6f91' }] };

  // โหลดรูปทั้งชุดค้างไว้ในหน่วยความจำ ตัวการ์ตูนจะได้ขึ้นพร้อมหน้าเสมอ
  const keep = [...Object.keys(ART), ...Object.keys(WAVE).map(k => `${k}-w`), ...Object.keys(SCENE).map(k => `s-${k}`)].map(n => { const i = new Image(); i.src = src(n); return i; });

  const pic = (n, at) => `<image href="${src(n)}" ${at}/>`, BODY = 'x="-6" y="-6" width="132" height="128"';
  const draw = k => {
    const a = ART[k], w = WAVE[k], body = `${pic(k, BODY)}${w ? `<g class="ms-wave" style="transform-origin:${w[0]}px ${w[1]}px">${pic(`${k}-w`, BODY)}</g>` : ''}${face(a.f)}`;
    return `<svg class="mascot" viewBox="0 0 120 116" aria-hidden="true" focusable="false">${a.ring ? `<g class="ms-ring" style="transform-origin:60px 70px">${body}</g>` : body}${a.x || ''}</svg>`;
  };
  draw.scene = k => `<svg class="scene" viewBox="0 0 120 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${pic(`s-${k}`, 'width="120" height="100"')}${face(SCENE[k])}</svg>`;
  draw.ready = () => Promise.all(keep.map(i => i.decode().catch(() => {})));
  return draw;
})();
