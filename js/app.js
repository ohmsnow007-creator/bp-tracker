(() => {
  'use strict';
  const S = Store;

  /* ---------------- ค่าคงที่ ---------------- */
  const PERIOD_KEYS = ['morning', 'noon', 'evening'];
  const PERIODS = {
    morning: { th: 'เช้า', color: '#0284c7' },
    noon: { th: 'กลางวัน', color: '#08873d' },
    evening: { th: 'เย็น', color: '#7c3aed' },
  };
  const MEALS = { breakfast: 'มื้อเช้า', lunch: 'มื้อกลางวัน', dinner: 'มื้อเย็น', snack: 'ของว่าง' };
  const TAGS = { salty: 'เค็มจัด', sweet: 'หวานจัด', oily: 'มันจัด', spicy: 'รสจัด' };
  const GLU_CTX = { fasting: 'งดอาหาร (เช้า)', before: 'ก่อนอาหาร', after: 'หลังอาหาร 2 ชม.', random: 'สุ่ม/ไม่ระบุ' };
  const STATUS = {
    high: { th: 'สูง', mark: '▲' },
    low: { th: 'ต่ำ', mark: '▼' },
    normal: { th: 'ปกติ', mark: '' },
  };
  /** คำที่ผู้ป่วยเห็นในแอป: นุ่มกว่า ไม่ให้ตกใจ แต่ยังตรงความหมาย · รายงานแพทย์ใช้คำใน STATUS */
  const SAY = { high: 'สูง', low: 'ต่ำกว่าเกณฑ์', normal: STATUS.normal.th, crisis: 'สูงมาก' };
  const C_HIGH = '#dc2626', C_LOW = '#d97706', C_SYS = '#0e7490', C_DIA = '#16a34a';

  /* ---------------- utils ---------------- */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => dayKey(new Date());
  const nowLocal = () => { const d = new Date(); return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  /* เวลาแบบไทย 24 ชั่วโมง (00:00 = เที่ยงคืน 12:00 = เที่ยงวัน): ช่องเวลาของเครื่องบางรุ่นบังคับ AM/PM จึงใช้ช่องเลือกชั่วโมงกับนาทีเอง
     ค่าจริงอยู่ใน input ที่ซ่อนไว้ อ่านและตั้งด้วย .value ได้เหมือนช่องเวลาปกติ */
  const optN = n => Array.from({ length: n }, (_, i) => `<option>${pad(i)}</option>`).join('');
  const t24 = (attr, label, v = '') => `<span class="t24" role="group" aria-label="${label}"><input type="hidden" ${attr} value="${v}"><select aria-label="${label} ชั่วโมง">${optN(24)}</select><b aria-hidden="true">:</b><select aria-label="${label} นาที">${optN(60)}</select></span>`;
  const tsField = `<div class="row2 ts24"><input type="hidden" name="ts"><label class="field"><span>วันที่</span><input type="date" data-day></label>
            <div class="field"><span>เวลา</span>${t24('data-time', 'เวลา')}</div></div>`;
  const rawVal = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  function bindT24(root) {
    const hook = (i, show) => {
      Object.defineProperty(i, 'value', { configurable: true, get: () => rawVal.get.call(i), set: v => { rawVal.set.call(i, v); show(i.value); } });
      show(i.value);
      return v => { rawVal.set.call(i, v); ['input', 'change'].forEach(t => i.dispatchEvent(new Event(t, { bubbles: true }))); };
    };
    $$('.t24', root).forEach(box => {
      const [h, m] = $$('select', box), put = hook($('input', box), v => { h.value = v.slice(0, 2); m.value = v.slice(3, 5); });
      [h, m].forEach(s => s.addEventListener('change', e => { e.stopPropagation(); if (!h.value) h.value = '00'; if (!m.value) m.value = '00'; put(`${h.value}:${m.value}`); }));
    });
    $$('.ts24', root).forEach(box => {
      const d = $('[data-day]', box), t = $('[data-time]', box);
      const put = hook($('[name=ts]', box), v => { d.value = v.slice(0, 10); t.value = v.slice(11, 16); });
      [d, t].forEach(i => i.addEventListener('change', () => put(d.value && t.value ? `${d.value}T${t.value}` : '')));
    });
  }
  const toDate = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (key, n) => { const d = toDate(key); d.setDate(d.getDate() + n); return dayKey(d); };
  const daysBetween = (from, to) => { const out = []; for (let k = from; k <= to; k = addDays(k, 1)) out.push(k); return out; };
  const fmtDay = (key, opt = {}) => toDate(key).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', ...opt });
  /** วันที่ในรายการ: มีปี พ.ศ. เต็มเสมอ เช่น 30 ธ.ค. 2569 */
  const fmtDayList = key => fmtDay(key, { year: 'numeric' });
  /** ช่วงวันที่: 24 ธ.ค. – 30 ธ.ค. 2569 · ข้ามปีบอกปีทั้งสองข้าง */
  const fmtSpan = (a, z) => [fmtDay(a, { year: a.slice(0, 4) === z.slice(0, 4) ? undefined : 'numeric' }), fmtDayList(z)].map(x => x.replace(/ /g, '\u00a0')).join('\u00a0– ');
  /** ช่องเลือกวันที่ โชว์ปี พ.ศ. ทับช่องของเครื่อง (ที่ขึ้นเป็น ค.ศ.) */
  const dayPick = d => `<span class="be-pick"><b>${fmtDayList(d)}</b><input type="date" value="${d}" max="${today()}"></span>`;
  const fmtFull = d => d.toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); // วันพุธที่ 30 ธันวาคม พ.ศ. 2569
  const fmtDayShort = key => toDate(key).toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric' });
  const fmtMonth = d => d.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
  const timeOf = ts => ts.slice(11, 16);
  const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const r0 = v => (v == null ? '–' : Math.round(v));
  const r1 = v => (v == null ? '–' : (Math.round(v * 10) / 10).toLocaleString('th-TH'));
  const THD = '๐๑๒๓๔๕๖๗๘๙';
  /** เลขไทย (๐-๙) → เลขอารบิก เพื่อให้พิมพ์เลขไทยแล้วใช้ได้เหมือนกัน */
  const thaiDigits = s => String(s).replace(/[๐-๙]/g, d => THD.indexOf(d));
  const num = v => { if (v === '' || v == null) return null; const n = Number(thaiDigits(v)); return Number.isNaN(n) ? null : n; };

  function suggestPeriod(ts) {
    const h = Number(ts.slice(11, 13));
    if (h >= 4 && h < 11) return 'morning';
    if (h >= 11 && h < 16) return 'noon';
    return 'evening';
  }
  /* ---------- สิ่งที่คนนี้เลือกใช้ (หน้าเลือกก่อนเริ่มใช้งาน / ตั้งค่า) · ตอนดูตัวอย่าง = เปิดครบ ---------- */
  const USE_ALL = { periods: PERIOD_KEYS, meals: true, sleep: true, labs: true, body: true, bmi: true, summary: true, report: true, party: true, buddy: true };
  const use = () => (!S.isDemo() && S.settings().use) || USE_ALL;
  Wow.off = () => !use().party; // ปิด “ลูกเล่น” ในตั้งค่า = ใช้อนิเมชันแบบเรียบ
  /** ช่วงที่ต้องแสดง: ช่วงที่เลือกไว้ + ช่วงที่มีค่าบันทึกอยู่แล้ว (ค่าที่วัดไว้ต้องไม่หายไปจากจอ) */
  const showPeriods = list => PERIOD_KEYS.filter(p => use().periods.includes(p) || list.some(r => r.period === p));
  /** ช่วงที่เลือกให้ตามเวลา: ช่วงของตอนนี้ถ้าใช้อยู่ · ไม่ใช้ → ช่วงที่ใช้ซึ่งห่างไม่เกิน 2 ชม. · ไกลกว่านั้นลงตามเวลาจริง */
  const PD_AT = { morning: [240, 660], noon: [660, 960], evening: [960, 1680] };
  function pickPeriod(ts) {
    const p = suggestPeriod(ts), mine = use().periods;
    if (mine.includes(p)) return p;
    const m = Number(ts.slice(11, 13)) * 60 + Number(ts.slice(14, 16));
    const far = k => Math.min(...[m - 1440, m, m + 1440].map(x => Math.max(PD_AT[k][0] - x, x - PD_AT[k][1], 0)));
    const near = [...mine].sort((a, b) => far(a) - far(b))[0];
    return far(near) <= 120 ? near : p;
  }
  function suggestMeal(ts) {
    const h = Number(ts.slice(11, 13));
    if (h >= 5 && h < 11) return 'breakfast'; // รวมมื้อเช้าสาย 10:00–10:59
    if (h >= 11 && h < 17) return 'lunch'; // รวมมื้อเที่ยงบ่าย 14:00–16:59
    if (h >= 17 && h < 21) return 'dinner';
    return 'snack';
  }

  function bpStatus(sys, dia) {
    const t = S.settings().thresholds;
    if (sys == null || dia == null) return null;
    if (sys >= t.sysHigh || dia >= t.diaHigh) return 'high';
    if (sys < t.sysLow || dia < t.diaLow) return 'low';
    return 'normal';
  }

  /* ---------- ตั้งแต่ 1.22 วัดรอบละครั้ง · รายการเก่าที่วัด 2 ครั้งยังเก็บทั้งสองครั้ง (r1/r2) ไม่ใช้ค่าเฉลี่ย · sys/dia/pulse ของรายการ = ครั้งล่าสุด ---------- */
  function mergeBP(a, b) {
    return b ? { ...b, pulse: b.pulse || a.pulse || null, r1: a, r2: b } : { ...a, r1: undefined, r2: undefined };
  }
  /** ค่าที่วัดจริงทุกครั้งของรอบนั้น */
  const readings = r => (r.r1 && r.r2 ? [r.r1, r.r2] : [r]);
  /** ผลของรอบ: ครั้งใดครั้งหนึ่งเกินเกณฑ์ = ทั้งรอบเกินเกณฑ์ */
  function recStatus(r) {
    const st = readings(r).map(x => bpStatus(x.sys, x.dia));
    return st.includes('high') ? 'high' : st.includes('low') ? 'low' : 'normal';
  }
  const isAbn = r => recStatus(r) !== 'normal';
  /** ค่าสูงสุดของหลายรอบ (ใช้วาดกราฟ) */
  const topOf = (rs, k) => (rs.length ? Math.max(...rs.flatMap(readings).map(x => x[k])) : null);
  /** ตรวจค่าที่กรอก → ข้อความผิดพลาด หรือ '' */
  function bpError(sys, dia, pulse) {
    if (sys == null || dia == null) return 'กรุณากรอกค่าบนและค่าล่าง';
    if (sys < 50 || sys > 300) return 'ค่าบนควรอยู่ระหว่าง 50–300';
    if (dia < 30 || dia > 200) return 'ค่าล่างควรอยู่ระหว่าง 30–200';
    if (dia >= sys) return 'ค่าล่างต้องน้อยกว่าค่าบน — ลองตรวจว่ากรอกสลับช่องหรือไม่';
    if (pulse != null && (pulse < 20 || pulse > 250)) return 'ชีพจรควรอยู่ระหว่าง 20–250';
    return '';
  }
  const isFuture = ts => new Date(ts) - Date.now() > 5 * 60000;
  /* ---------- ส่วนสูงและ BMI (เกณฑ์ผู้ใหญ่เอเชีย ใช้ทั่วไปในไทย: 18.5 / 23 / 25 / 30) ---------- */
  const BMI_LV = [[18.5, 'น้ำหนักน้อย', '#0369a1', '#7cc4ee'], [23, 'สมส่วน', '#067a3b', '#6fcf97'], [25, 'น้ำหนักเกิน', '#7a5200', '#f6d365'], [30, 'อ้วน', '#9a4a00', '#f5a962'], [Infinity, 'อ้วนมาก', '#8a3a12', '#dd8557']];
  /** ส่วนสูงที่พิมพ์ → ซม. (พิมพ์ 1.65 เมตร ก็ได้) · ไม่ถูกต้อง = null */
  const cmOf = v => { let h = num(String(v).trim().replace(',', '.')); if (h > 0 && h < 3) h *= 100; return h >= 50 && h <= 250 ? Math.round(h * 10) / 10 : null; };
  const kgOf = v => { const w = num(String(v).trim().replace(',', '.')); return w >= 20 && w <= 300 ? w : null; };
  /** → { v, lv, label } · label ว่าง = อายุไม่ถึง 20 ปี ใช้เกณฑ์ผู้ใหญ่ไม่ได้ · null = ข้อมูลไม่ครบ */
  function bmiOf(kg, cm = S.settings().height, age = S.settings().age) {
    if (!kg || !cm) return null;
    const v = Math.round(kg / (cm / 100) ** 2 * 10) / 10, lv = BMI_LV.findIndex(x => v < x[0]);
    return { v, lv, label: age && age < 20 ? '' : BMI_LV[lv][1] };
  }
  const bmiTxt = b => `BMI ${b.v.toFixed(1)}${b.label ? ` ${b.label}` : ''}`;
  const bmiChip = b => `<span class="bmi-chip" style="--c:${b.label ? BMI_LV[b.lv][2] : '#334155'}"><small>BMI</small> <b class="num">${b.v.toFixed(1)}</b>${b.label ? ` <span>${b.label}</span>` : ''}</span>`;
  /** ค่าห่างจากปกติมาก มักพิมพ์ผิด → ถามก่อน */
  const bmiOk = (kg, cm) => { const b = bmiOf(kg, cm); return !b || (b.v >= 11 && b.v <= 60) || confirm(`ส่วนสูง ${r1(cm)} ซม. น้ำหนัก ${r1(kg)} กก. ถูกต้องไหม?`); };
  /* ---------- พลังงานที่แนะนำต่อวัน (แคล): ตัวเลขตรงจากสำนักโภชนาการ กรมอนามัย ไม่ได้คำนวณเอง
     อายุ 6–59: ธงโภชนาการ (รายงานประชุม FBDGs ครั้งที่ 1/2565) · อายุ 60–80: ข้อแนะนำการบริโภคของผู้สูงอายุไทย · นอกช่วงนี้ไม่มีเกณฑ์ → ไม่แสดงตัวเลข ---------- */
  const EN_OLD = [['low', 1400, 'แทบไม่ได้ออกกำลังกาย'], ['light', 1600, 'ออกกำลังกาย 1–3 ครั้ง/สัปดาห์'], ['mid', 1800, 'ออกกำลังกาย 3–5 ครั้ง/สัปดาห์']];
  const EN_HARD = ['hard', 2400, 'ใช้แรงมาก เช่น ทำไร่ทำนา ใช้แรงงาน'];
  /** → { kcal, k, opts } · k = กิจกรรมที่เลือก (ยังไม่เลือก = เบา/ทั่วไป) · { why } = ไม่มีตัวเลขให้ */
  function energyOf({ age, sex, act } = S.settings()) {
    if (!age) return { why: 'ใส่อายุก่อน' };
    if (age < 6 || age >= 81) return { why: 'ให้ถามหมอ' };
    if (age >= 25 && age < 60 && !['m', 'f'].includes(sex)) return { why: 'ใส่เพศก่อน' };
    const opts = age >= 60 ? EN_OLD : age < 14 ? [['light', 1600, 'ทั่วไป']] : [['light', age >= 25 && sex === 'f' ? 1600 : 2000, 'ทั่วไป'], EN_HARD];
    const o = opts.find(x => x[0] === act) || opts.find(x => x[0] === 'light');
    return { kcal: o[1], k: o[0], opts };
  }
  /* ---------- แคลเซียมที่ควรได้ต่อวัน (มก.) ตามอายุ: ปริมาณสารอาหารอ้างอิงสำหรับคนไทย พ.ศ. 2563 ตามที่คณะแพทยศาสตร์ รพ.รามาธิบดีเผยแพร่ · ไม่ควรเกิน 1,500 ---------- */
  const CALCIUM = [[1, 3, 500], [4, 8, 800], [9, 18, 1100], [19, 50, 800], [51, 150, 1000]];
  /** → { mg, txt } · null = ยังไม่ใส่อายุ */
  function calciumOf(age = S.settings().age) {
    const r = CALCIUM.find(x => age >= x[0] && age < x[1] + 1);
    return r ? { mg: r[2], txt: r[1] > 100 ? `อายุ ${r[0]} ปีขึ้นไป` : `อายุ ${r[0]}–${r[1]} ปี` } : null;
  }
  /** หน้าอาหาร: พลังงานและแคลเซียมที่แนะนำต่อวันของคนนี้ */
  function needCard() {
    const e = energyOf(), ca = calciumOf(), n = v => v.toLocaleString('en-US');
    const tile = (cls, pal, name, v, unit, why) => `<div class="need ${cls}">${Mascot(pal)}<div><span>${name}</span>${v ? `<b class="num">${n(v)}</b> <em>${unit}</em>` : `<small>${why}</small>`}</div></div>`;
    return `<section class="card need-card">
        <h2>ควรได้ต่อวัน</h2>
        <div class="needs">${tile('en', 'apple', 'พลังงาน', e.kcal, 'แคล', e.why)}${tile('ca', 'milk', 'แคลเซียม', ca && ca.mg, 'มก.', 'ใส่อายุก่อน')}</div>
        <details class="need-more"><summary>รายละเอียด</summary>
          ${e.opts && e.opts.length > 1 ? `<label class="field"><span>กิจกรรมของคุณ</span><select id="enAct">${e.opts.map(o => `<option value="${o[0]}" ${o[0] === e.k ? 'selected' : ''}>${o[2]}</option>`).join('')}</select></label>` : ''}
          <p class="hint">พลังงาน: กรมอนามัย กระทรวงสาธารณสุข<br>แคลเซียม${ca ? ` ${ca.txt}` : ''}: รพ.รามาธิบดี ไม่ควรเกิน 1,500 มก.</p>
        </details>
        <p class="need-doc">ถ้าเป็นโรคไต ให้ทำตามที่หมอสั่ง</p>
      </section>`;
  }
  function bmiCard() {
    const st = S.settings(), w = lastWeight(), b = w && bmiOf(w.value);
    if (!b) return '';
    const m2 = (st.height / 100) ** 2, pos = Math.min(98, Math.max(2, (b.v - 15) / 20 * 100));
    return `<section class="card bmi-card">
        <div class="card-head"><h2>ดัชนีมวลกาย (BMI)</h2></div>
        <div class="bmi-top">${Mascot('scale')}<b class="bmi-v num">${b.v.toFixed(1)}</b>${b.label ? `<span class="bmi-lv" style="--c:${BMI_LV[b.lv][2]}">${b.label}</span>` : ''}</div>
        ${b.label ? `<div class="bmi-bar" aria-hidden="true"><i style="left:${pos.toFixed(1)}%"></i>${BMI_LV.map((x, i) => `<span style="flex:${[3.5, 4.5, 2, 5, 5][i]};background:${x[3]}"></span>`).join('')}${BMI_LV.slice(0, 4).map(x => `<em style="left:${(x[0] - 15) * 5}%">${x[0]}</em>`).join('')}</div>` : ''}
        <p class="hint">${b.label ? `น้ำหนักที่สมส่วน ${Math.ceil(18.5 * m2)}–${Math.floor(22.9 * m2)} กก.` : 'อายุต่ำกว่า 20 ปี ใช้เกณฑ์ผู้ใหญ่ไม่ได้ ให้แพทย์ดูค่า'}</p>
      </section>`;
  }

  /** วันที่ย้อนหลังเกิน 30 วัน มักเลือกผิด → ถามก่อน (true = ใช้วันนี้ได้) */
  function oldOk(key) {
    const n = Math.round((toDate(today()) - toDate(key)) / 864e5);
    if (n <= 30) return true;
    const ago = n >= 365 ? `${Math.floor(n / 365)} ปี` : `${n} วัน`;
    return confirm(`วันที่ ${toDate(key).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })}\nย้อนหลังไปประมาณ ${ago} ถูกต้องไหม?`);
  }
  const isCrisis = r => r.sys >= CRISIS.sys || r.dia >= CRISIS.dia;
  const anyCrisis = r => [r, r.r1, r.r2].some(x => x && isCrisis(x));
  const arrow = st => (st === 'high' || st === 'low' ? `<i class="mk" aria-label="${STATUS[st].th}">${STATUS[st].mark}</i>` : '');
  /** ตัวเลขสีปกติเสมอ บอกสูง/ต่ำด้วยลูกศร */
  const bpVal = x => `<span class="bpv"><b class="num">${x.sys}/${x.dia}</b>${arrow(bpStatus(x.sys, x.dia))}</span>`;
  /** ตัวเลข + ลูกศร + คำ เช่น 145/92 ▲ สูง */
  const bpWord = (x, doc) => { const s = bpStatus(x.sys, x.dia); return `<span class="bpv"><b class="num">${x.sys}/${x.dia}</b>${s === 'normal' ? '' : `<span class="mkw">${STATUS[s].mark} ${doc ? STATUS[s].th : isCrisis(x) ? SAY.crisis : SAY[s]}</span>`}</span>`; };
  /** วัด 2 ครั้ง → แสดงสองบรรทัด */
  const bpTwo = (r, doc) => `<div class="bp2">${readings(r).map((x, i) => `<div><span>ครั้งที่ ${i + 1}</span>${bpWord(x, doc)}</div>`).join('')}</div>`;

  function bpStats(list) {
    const all = list.flatMap(r => readings(r).map(x => ({ ...x, ts: r.ts }))), p = all.map(r => r.pulse).filter(v => v);
    // สูงสุด/ต่ำสุด = ค่าที่วัดจริงครั้งเดียวกัน ไม่จับค่าบนกับค่าล่างจากคนละวันมาคู่กัน (ค่าที่เกินเกณฑ์มาก่อน)
    const pick = (st, dir) => all.slice().sort((a, b) => (bpStatus(b.sys, b.dia) === st) - (bpStatus(a.sys, a.dia) === st) || dir * (b.sys - a.sys) || dir * (b.dia - a.dia))[0] || null;
    return {
      n: list.length, top: pick('high', 1), low: pick('low', -1), pulseMax: p.length ? Math.max(...p) : null, pulseMin: p.length ? Math.min(...p) : null,
      abn: list.filter(isAbn).length, high: list.filter(r => recStatus(r) === 'high').length,
    };
  }

  function choose({ title, sub = '', options, suggested, sugTag = 'ตามเวลาตอนนี้' }) {
    return new Promise(resolve => {
      const box = document.createElement('div');
      box.className = 'modal-back';
      box.innerHTML = `<div class="modal pick" role="dialog" aria-modal="true" aria-labelledby="pkTitle">
          <h2 id="pkTitle">${title}</h2>
          ${sub ? `<p class="pk-sub">${sub}</p>` : ''}
          <div class="pk-list">${options.map(o => `
            <button type="button" class="pk-opt ${o.art ? 'pk-art' : ''} ${o.k === suggested ? 'sug' : ''}" data-k="${o.k}" style="--c:${o.color || 'var(--primary)'}">
              ${o.art || '<span class="pk-dot" aria-hidden="true"></span>'}
              <span class="pk-label">${o.label}${o.hint ? `<small>${o.hint}</small>` : ''}</span>
              ${o.k === suggested ? `<span class="pk-tag">${sugTag}</span>` : ''}
            </button>`).join('')}
          </div>
          <button type="button" class="btn ghost big" data-k="">ยกเลิก</button>
        </div>`;
      document.body.appendChild(box);
      box.addEventListener('click', e => {
        const b = e.target.closest('[data-k]');
        if (!b && e.target !== box) return;
        box.remove();
        resolve(b && b.dataset.k ? b.dataset.k : null);
      });
    });
  }

  function toast(msg, kind = '') {
    const t = $('#toast');
    t.className = `toast show ${kind}`;
    t.innerHTML = msg;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => (t.className = 'toast'), 4000);
  }

  /* ---------- ตัวการ์ตูนชมตอนบันทึกสำเร็จ: เด้งกลางจอแล้วหายเอง แตะเพื่อปิด ไม่บังการกดปุ่มอื่น ---------- */
  function cheer(who, title, sub = '', { extra = '', ms = 2800, big = false } = {}) {
    const c = $('#cheer');
    clearTimeout(cheer._t);
    $('#toast').className = 'toast';
    c.innerHTML = `<div class="ch-card ${big ? 'big' : ''}">${Mascot(who)}<b>${title}</b>${sub ? `<span class="ch-sub">${sub}</span>` : ''}${extra}</div>`;
    c.classList.add('on');
    if (big) Wow.party(); else if (/^(yay|heart|apple|bpGood|moonGood)$/.test(who)) setTimeout(() => Wow.burst(innerWidth / 2, Wow.mid(c.firstChild || c)[1] - 40, 'party', { n: 26, v: 520, up: 220, life: 1.5 }), 140); // ค่าผิดปกติไม่ฉลอง
    const close = () => { c.classList.remove('on'); cheer._t = setTimeout(() => { c.innerHTML = ''; }, 250); };
    c.firstChild.addEventListener('click', () => { clearTimeout(cheer._t); close(); });
    cheer._t = setTimeout(close, ms);
  }
  /** วัดครบเช้า กลางวัน เย็นของวันนี้ → ฉลอง (วันละครั้ง) */
  function dayParty() {
    const done = new Set(S.list('bp', today(), today()).map(r => r.period));
    if (S.isDemo() || !use().party || !use().periods.every(p => done.has(p)) || localStorage.getItem('bplog.party') === today()) return false;
    try { localStorage.setItem('bplog.party', today()); } catch { /* ignore */ }
    cheer('yay', 'วัดครบทั้งวันแล้ว <span style="white-space:nowrap">เก่งมาก!</span>', 'พรุ่งนี้มาวัดด้วยกันอีกนะ', {
      ms: 5000, big: true,
      extra: `<span class="ch-day">${use().periods.map(p => `<i style="--c:${PERIODS[p].color}">${Mascot.scene(p)}<small>✓ ${PERIODS[p].th}</small></i>`).join('')}</span>`,
    });
    return true;
  }

  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ---------- เก็บข้อมูลสำรอง / นำข้อมูลกลับมา ---------- */
  const BACKUP_KEY = 'bplog.backup';
  async function saveBackup() {
    const name = `LEK-Health-${today()}.txt`, text = S.exportJSON();
    const done = () => { try { localStorage.setItem(BACKUP_KEY, today()); } catch { /* ignore */ } render(); toast('เก็บข้อมูลแล้ว', 'ok'); };
    // มือถือ: เปิดหน้าแชร์ให้เลือกเก็บในไฟล์ / LINE / อีเมล
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare) {
      const file = new File([text], name, { type: 'text/plain' });
      if (navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file] }); done(); return; }
        catch (e) { if (e && e.name === 'AbortError') return; } // กดยกเลิกเอง ไม่นับว่าเก็บแล้ว
      }
    }
    download(name, text, 'text/plain'); done();
  }
  const restoreBtn = cls => `<label class="btn ${cls} file-btn">นำข้อมูลกลับมา<input type="file" data-restore></label>`;
  const sameName = (a, b) => a.replace(/\s+/g, '') === b.replace(/\s+/g, '');
  function bindRestore(el) {
    $('[data-restore]', el).addEventListener('change', async e => {
      const i = e.target, file = i.files[0]; i.value = '';
      if (!file) return;
      let b;
      try { if (file.size > 20e6) throw new Error('big'); b = S.readBackup(await file.text()); }
      catch { toast('ไฟล์นี้ไม่ใช่ข้อมูลของ LEK Health ลองเลือกไฟล์ใหม่', 'warn'); return; }
      confirmRestore(b);
    });
  }
  function confirmRestore(b) {
    const d = b.data, me = S.settings().name, who = d.settings.name, other = !!(me && who && !sameName(me, who));
    const row = (k, n, u) => (n ? `<li>${k} <b>${n}</b> ${u}</li>` : '');
    const box = document.createElement('div');
    box.className = 'modal-back';
    box.innerHTML = `<div class="modal ask restore" role="dialog" aria-modal="true" aria-labelledby="rsTitle">
        <div class="sr-pal">${Mascot(other ? 'danger' : 'board')}</div>
        <h2 id="rsTitle">${other ? 'ชื่อไม่ตรงกัน' : 'นำข้อมูลนี้เข้าเครื่อง?'}</h2>
        ${other ? `<p class="rs-warn">ไฟล์เป็นของ <b>${esc(who)}</b><br>แต่เครื่องนี้เป็นของ <b>${esc(me)}</b></p><p>ถ้าเป็นคนละคน ห้ามรวม ข้อมูลจะปนกัน</p>`
          : `<p>${who ? `ของ <b>${esc(who)}</b>` : 'ไฟล์ไม่มีชื่อผู้ป่วย'}</p>`}
        <ul class="rs-list">${row('ความดัน', d.bp.length, 'รอบ')}${row('น้ำหนัก น้ำตาล', d.metrics.length, 'รายการ')}${row('อาหาร', d.meals.length, 'มื้อ')}${row('การนอน', d.sleep.length, 'คืน')}${row('ผลเลือด', d.labs.length, 'ครั้ง')}${b.count ? '' : '<li>ไม่มีรายการที่บันทึกไว้</li>'}</ul>
        ${b.bad ? `<p>มี ${b.bad} รายการเสีย นำเข้าไม่ได้</p>` : ''}
        <p class="hint">ข้อมูลที่มีอยู่ในเครื่องนี้ไม่หาย</p>
        <div class="modal-actions">
          <button type="button" class="btn ${other ? 'ghost' : 'primary'} big" data-rs="go">${other ? 'คนเดียวกัน รวมข้อมูล' : 'นำข้อมูลเข้า'}</button>
          <button type="button" class="btn ${other ? 'primary' : 'ghost'} big" data-rs="no">ยกเลิก</button>
        </div></div>`;
    document.body.appendChild(box);
    $(other ? '[data-rs=no]' : '[data-rs=go]', box).focus({ preventScroll: true });
    box.addEventListener('click', e => {
      const t = e.target.closest('[data-rs]');
      if (!t) return;
      box.remove();
      if (t.dataset.rs !== 'go') return;
      try {
        const n = S.mergeBackup(d);
        render(); window.scrollTo(0, 0);
        cheer('yay', 'นำข้อมูลกลับมาแล้ว', n ? `เพิ่ม ${n} รายการ` : 'ข้อมูลในเครื่องครบอยู่แล้ว');
      } catch { toast('พื้นที่ในเครื่องเต็ม นำข้อมูลเข้าไม่ได้', 'warn'); }
    });
  }

  /* ---------- ช่องกรอกตัวเลขขนาดใหญ่ (ใช้คีย์บอร์ดตัวเลขของมือถือ) ---------- */
  const npField = (name, label, unit, three = '1', cls = '', decimal = false) => `<label class="np-field ${cls}">
      <span class="np-label">${label}</span>
      <input name="${name}" class="np-input num" type="text" inputmode="${decimal ? 'decimal' : 'numeric'}"
        ${decimal ? '' : 'pattern="[0-9]*"'} autocomplete="off" enterkeyhint="next"
        data-three="${three}" placeholder="–" aria-label="${label} (${unit})">
      <span class="np-unit">${unit}</span></label>`;

  /** ช่องแบบหน้าจอเครื่องวัด: SYS | DIA | PULSE */
  const lcdField = (name, code, th, unit, three) => `<label class="np-field lcd-cell">
      <span class="lcd-top"><b>${code}</b><small>${unit}</small></span>
      <input name="${name}" class="np-input num" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off"
        enterkeyhint="next" data-three="${three}" placeholder="–" aria-label="${th} (${code})">
      <span class="lcd-th">${th}</span></label>`;

  const lcdTwo = `<div class="lcd" role="group" aria-label="ค่าครั้งที่ 2">
      ${lcdField('sys2', 'SYS', 'ค่าบน', 'mmHg', '123')}${lcdField('dia2', 'DIA', 'ค่าล่าง', 'mmHg', '12')}${lcdField('pulse2', 'PULSE', 'ชีพจร', '/min', '1')}</div>`;

  /** กรองให้เหลือแต่ตัวเลข + กรอกครบแล้วเลื่อนไปช่องถัดไปเอง */
  function attachNumberInputs(inputs, { decimal = false, onChange = () => {} } = {}) {
    inputs.forEach((i, idx) => {
      const field = i.closest('.np-field, .ex-cell');
      i.addEventListener('focus', () => { field.classList.add('active'); i.select(); });
      i.addEventListener('blur', () => field.classList.remove('active'));
      i.addEventListener('input', () => {
        let v = thaiDigits(i.value).replace(',', '.').replace(decimal ? /[^\d.]/g : /\D/g, '');
        if (decimal) { const [ip, dp] = v.split('.'); v = ip.slice(0, 3) + (dp !== undefined ? '.' + dp.slice(0, 1) : ''); }
        else v = v.slice(0, 3);
        if (v !== i.value) i.value = v;
        onChange();
        if (!decimal && idx < inputs.length - 1) {
          const need = (i.dataset.three || '').includes(v[0]) ? 3 : 2;
          if (v.length >= need) inputs[idx + 1].focus();
        }
      });
      i.addEventListener('keydown', e => {
        if (e.key === 'Enter' && idx < inputs.length - 1) { e.preventDefault(); inputs[idx + 1].focus(); }
      });
    });
  }

  const stepper = (name, value, step = 5) => `<span class="stepper">
      <button type="button" class="btn ghost step" data-step="-${step}" data-for="${name}">− ${step}</button>
      <input name="${name}" type="number" inputmode="numeric" value="${value}">
      <button type="button" class="btn ghost step" data-step="${step}" data-for="${name}">+ ${step}</button></span>`;

  /* ขนาดตัวอักษร/ปุ่ม: เก็บใน localStorage แยกจากข้อมูลสุขภาพ (ไม่ติดไปกับไฟล์สำรอง) */
  const UI_KEY = 'bplog.ui';
  function uiPrefs() {
    try { const u = JSON.parse(localStorage.getItem(UI_KEY)) || {}; return { fs: u.fs || 'm', btn: u.btn || 'm', nav: u.nav || (u.btn && u.btn !== 'm' ? 'xl' : 'm'), red: !!u.red }; } // nav = เมนูล่าง · เดิมผูกกับขนาดปุ่ม คนที่เคยตั้งปุ่มใหญ่จึงได้เมนูเดิม
    catch { return { fs: 'm', btn: 'm', nav: 'm', red: false }; }
  }
  function setUiPrefs(p) {
    const u = { ...uiPrefs(), ...p };
    localStorage.setItem(UI_KEY, JSON.stringify(u));
    document.documentElement.dataset.fs = u.fs;
    document.documentElement.dataset.btn = u.btn;
    document.documentElement.dataset.nav = u.nav;
    document.documentElement.toggleAttribute('data-red', !!u.red); // ค่าสูงเป็นสีแดงมาตรฐาน (ปิดไว้ = สีอ่อน)
  }
  let paper = false; // กำลังทำ PDF: กราฟใช้ขนาดกระดาษ ไม่ใช่ขนาดจอ
  const chartFont = () => (paper ? 11 : parseFloat(getComputedStyle(document.documentElement).fontSize) * 0.78);

  const chartW = () => (paper ? 704 : Math.round(Math.min(760, Math.max(300, main.clientWidth - 64))));

  const periodChip = p => `<span class="pchip" style="--c:${PERIODS[p].color}">${PERIODS[p].th}</span>`;
  const statusBadge = (st, doc, crisis) => `<span class="badge ${st}">${STATUS[st].mark} ${doc ? STATUS[st].th : crisis ? SAY.crisis : SAY[st]}</span>`;
  const empty = msg => `<div class="empty">${Mascot('plaster')}<span>${msg}</span></div>`;

  /* ---------------- router ---------------- */
  const main = $('#app');
  const routes = { bp: viewBP, meals: viewMeals, health: viewHealth, summary: viewSummary, report: viewReport, settings: viewSettings, card: (el, sub) => IDCard.view(el, sub) };

  let dirty = false; // มีค่าที่กรอกไว้แต่ยังไม่บันทึก
  function render() {
    dirty = false;
    let [name, sub, one] = (location.hash.replace(/^#\/?/, '') || 'bp').split('/');
    const u = use(), shut = (name === 'meals' && !u.meals) || (name === 'health' && !u.sleep && !u.labs) || (name === 'summary' && !u.summary) || (name === 'report' && !u.report); // เมนูที่ปิดไว้ → กลับหน้าหลัก
    if (name === 'metrics' || name === 'home' || shut) { history.replaceState(null, '', '#/bp'); pageUrl = '#/bp'; at = place(); name = 'bp'; }
    const view = routes[name] ? name : 'bp';
    if (view === 'health') { // ปิดไว้อย่างเดียว → เปิดอีกอย่างให้
      const tab = sub === 'labs' || sub === 'sleep' ? sub : healthTab, ok = u[tab] ? tab : tab === 'sleep' ? 'labs' : 'sleep';
      if (ok !== tab) { history.replaceState(null, '', `#/health/${ok}`); pageUrl = location.hash; at = place(); }
      sub = ok;
    }
    if (S.isDemo() && view !== 'summary' && view !== 'report') setDemo(false);
    drawDemoBar();
    drawNav();
    const welcome = onboarding();
    document.body.classList.toggle('onboard', welcome);
    drawHero(welcome ? (needUse() ? 'choose' : onlyHeight() ? 'height' : 'welcome') : view === 'health' ? (sub || healthTab) : view);
    if (welcome) { $('#reminderBar').hidden = true; (needUse() ? viewUse : viewWelcome)(main); return; }
    $$('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === (view === 'card' ? 'settings' : view === 'health' ? (sub || healthTab) : view)));
    routes[view](main, sub, one);
    askSex();
    updateReminderBar();
  }
  /** เมนูล่าง: เหลือเฉพาะที่เปิดใช้ · ปุ่มฟ้าอยู่กลางเสมอ แบ่งเมนูซ้ายขวาให้เท่ากัน */
  function drawNav() {
    const nav = $('.app-nav'), u = use();
    $$('a[data-nav]', nav).forEach(a => { a.hidden = u[a.dataset.nav] === false; });
    const on = $$('a[data-nav]', nav).filter(a => !a.hidden), left = Math.ceil(on.length / 2), right = on.length - left;
    if ($('#navBP').nextElementSibling !== on[left]) nav.insertBefore($('#navBP'), on[left]);
    const side = n => (n ? `repeat(${n}, minmax(0, ${3 / n}fr))` : 'minmax(0, 3fr)');
    nav.style.setProperty('--cols', `${side(left)} minmax(66px, 1.3fr) ${side(right)}`);
    nav.style.setProperty('--cols2', on.length === 4 ? 2 : 3); // เมนูแบบใหญ่มาก
    const [c, w] = { 6: [4, 2], 5: [4, 3], 4: [3, 2], 3: [3, 3], 2: [4, 2] }[on.length] || [3, 2]; // จอเตี้ย: ปุ่มฟ้าอยู่แถวเดียวกับเมนู เต็มแถวพอดี
    nav.style.setProperty('--cols3', c); nav.style.setProperty('--bpw', w);
  }
  /* ---------- เพื่อนการ์ตูน: อยู่มุมขวาล่างที่เดิมทุกหน้า ไม่ขยับตามการเลื่อนจอ · แตะตัว = คุยเรื่องต่อไป
     พูดเองเมื่อเห็นเรื่องที่ทำบ่อย (นอนดึก กินเค็ม ลืมวัด …) เรื่องละครั้งต่อวัน แตะที่อื่นหรือเลื่อนจอ = เงียบเอง
     moods: [หน้าตา, คำใต้รูป, หัวข้อ, ข้อความ] แตะหน้าไหน ตัวการ์ตูนเปลี่ยนเป็นหน้านั้นแล้วตอบ · tips: [หัวข้อ, ข้อความ] */
  const HEROES = {
    height: { who: 'scale', t: 'ขอส่วนสูงหน่อยนะ', s: 'ใช้คำนวณ BMI ให้อัตโนมัติ', tips: [['ไม่แน่ใจก็ไม่เป็นไร', 'ใส่ค่าโดยประมาณได้เลย']] },
    choose: { who: 'heart', t: 'คุณจะใช้อะไรบ้าง', s: 'แอปจะแสดงเฉพาะที่คุณเลือก', tips: [['เลือกผิดไม่เป็นไร', 'เปลี่ยนได้ตลอดในตั้งค่า']] },
    welcome: { who: 'heart', t: 'ยินดีต้อนรับ', s: 'บอกหมอหัวใจหน่อยว่าคุณคือใคร', tips: [['กรอกครั้งเดียวพอ', 'แก้ทีหลังได้ในตั้งค่า'], ['ไม่ต้องห่วงนะ', 'ข้อมูลเก็บในเครื่องนี้เท่านั้น']] },
    bp: { who: 'heart', t: () => `สวัสดี ${esc(Sign.first(S.settings().name))}`, s: 'วันนี้รู้สึกยังไงบ้าง',
      moods: [['yay', 'สบายดี', 'ดีใจจังเลย', 'วัดความดันไว้ทุกวัน จะได้สบายใจ'], ['heartMid', 'เฉยๆ', 'ไม่เป็นไรนะ', 'พักสักนิด ดื่มน้ำสักแก้ว แล้วค่อยวัดความดัน'],
        ['heartLow', 'ไม่สบาย', 'นั่งพักก่อนนะ', () => `แล้ววัดความดันดู ถ้าเจ็บหน้าอก แขนขาอ่อนแรง หรือพูดไม่ชัด โทร ${TEL}`]],
      tips: [['ก่อนวัด', 'นั่งพักนิ่งๆ 5 นาทีนะ'], ['ตอนวัด', 'นั่งพิงหลัง วางแขนระดับหัวใจ ไม่พูดคุย'], ['จะวัดแล้วใช่ไหม', 'แตะปุ่มฟ้า “วัดความดัน” ได้เลย']] },
    meals: { who: 'apple', t: 'มื้อนี้กินอะไรดี', s: 'เลือกเมนูในหน้านี้ได้เลย',
      tips: [['ชิมก่อนปรุง', 'ลดเค็มลงได้ทีละนิด ดีต่อความดัน'], ['น้ำซุป น้ำจิ้ม', 'มีโซเดียมเยอะ เหลือไว้บ้างก็ดี'], ['เติมผักสักหน่อย', 'อิ่มสบายท้อง']] },
    sleep: { who: 'moon', t: 'เมื่อคืนหลับดีไหม', s: 'แตะบอกหน่อยนะ',
      moods: [['moonGood', 'หลับดี', 'เยี่ยมไปเลย', 'จดเวลานอนไว้ด้วยนะ'], ['moonOk', 'พอใช้', 'คืนนี้เอาใหม่นะ', 'ปิดไฟ วางมือถือก่อนนอนครึ่งชั่วโมง'], ['moonPoor', 'ไม่ดี', 'ไม่เป็นไรนะ', 'คืนนี้ลองเข้านอนให้ตรงเวลา ถ้าเป็นหลายคืน เล่าให้หมอฟังได้']],
      tips: [['นอนให้พอ', 'วันละ 7–8 ชั่วโมงนะ'], ['ก่อนนอน', 'วางมือถือ ปิดไฟ จะหลับง่ายขึ้น']] },
    labs: { who: 'drop', t: 'ไปเจาะเลือดมาหรือยัง', s: 'จดไว้ที่นี่ หมอถามก็ตอบได้เลย', tips: [['ดูจากใบผลตรวจ', 'กรอกเท่าที่มี ช่องไหนไม่มี ข้ามได้'], ['ถ้าอ่านผลไม่เข้าใจ', 'เก็บไว้ถามคุณหมอได้นะ']] },
    summary: { who: 'pill', t: 'มาดูผลกัน', s: 'ยิ่งวัดครบ ผลยิ่งแม่น', tips: [['เลือกดูได้', 'รายวัน รายสัปดาห์ หรือรายเดือน'], ['ค่าขึ้นลงบ้าง', 'เป็นเรื่องธรรมดา หมอดูจากหลายๆ วัน']] },
    report: { who: 'board', t: 'พร้อมไปหาหมอแล้ว', s: 'แตะ “ส่ง PDF ให้หมอ” แล้วเลือก LINE', tips: [['ส่งประจำ', 'อาทิตย์ละครั้ง หรือเดือนละครั้งก็ได้']] },
    card: { who: 'yay', t: 'บัตรของฉัน', s: 'ใส่รูปและแต่งบัตรได้ตามใจ', tips: [['สวยแล้ว', 'เลือกกรอบที่ชอบได้เลย']] },
    settings: { who: 'plaster', t: 'ปรับให้ถนัดมือ', s: 'ตัวหนังสือ ปุ่ม และเมนู ปรับขนาดได้', tips: [['อย่าลืมนะ', 'เก็บไฟล์ข้อมูลสำรองไว้บ้าง'], ['ไม่อยากให้เพื่อนลอยอยู่', 'ปิดได้ที่ “สิ่งที่ใช้ในแอป”']] },
  };
  /** แบ่งคำให้ค่อยๆ ขึ้นทีละคำเหมือนกำลังพูด (ข้อความเต็มอยู่ในหน้าครบตั้งแต่แรก) */
  const seg = window.Intl && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
  function heroWords(el, from) {
    let n = from;
    [...el.childNodes].forEach(node => {
      if (node.nodeType !== 3) { node.classList.add('hw'); node.style.setProperty('--i', n++); return; }
      const f = document.createDocumentFragment();
      (seg ? [...seg.segment(node.data)].map(x => x.segment) : [node.data]).forEach(w => { const s = document.createElement('span'); s.className = 'hw'; s.style.setProperty('--i', n++); s.textContent = w; f.append(s); });
      node.replaceWith(f);
    });
    return n;
  }
  let bdLines = [], bdAt = 0, bdAuto = 0, bdLast = 0; // เรื่องที่จะคุยในหน้านี้ · คุยถึงข้อไหน · ตัวจับเวลา · พูดเองครั้งล่าสุดเมื่อไร
  const stored = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };
  /** เลิกคุย: หุบข้อความ ตัวการ์ตูนอยู่ที่เดิม */
  function buddyHush() { $('#hero').classList.remove('open'); clearTimeout(buddyHush.t); }
  /** พูด: ข้อความขึ้นทีละคำ + ขยับปาก · m = { who, t, s, moods } · all = ปุ่มดูคำแนะนำทั้งหมด */
  function heroSay(m, { all = '', auto = false } = {}) {
    const box = $('#hero'), b = $('.hero-say b', box), s = $('.hero-line', box), pal = $('.hero-pal', box), val = v => (typeof v === 'function' ? v() : v);
    buddyFace(m.who);
    b.innerHTML = val(m.t); s.innerHTML = val(m.s);
    const n = heroWords(s, heroWords(b, 0));
    $('.bd-moods', box).innerHTML = (m.moods || []).map((q, i) => `<button type="button" data-q="${i}">${Mascot(q[0])}<span>${q[1]}</span></button>`).join('');
    $('.hero-ask', box).innerHTML = all ? `<button type="button" data-adv>${all}</button>` : '';
    clearTimeout(buddyHush.t); placeBuddy(); box.classList.add('open'); pal.classList.add('talk');
    clearTimeout(heroSay.t); heroSay.t = setTimeout(() => pal.classList.remove('talk'), 300 + n * 70);
    buddyHush.t = setTimeout(buddyHush, (auto ? 7000 : 10000) + n * 260); // ข้อความยาวอยู่นานขึ้น
  }
  function buddyFace(who) {
    const pal = $('.hero-pal'); if (!pal || pal.dataset.w === who) return;
    pal.classList.toggle('swap', !!pal.dataset.w); pal.dataset.w = who; $('.hero-body', pal).innerHTML = Mascot(who);
  }
  const heroHop = (kind = 'hop') => {
    const pal = $('.hero-pal'); if (!pal || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    pal.classList.remove('hop', 'nod'); void pal.offsetWidth; pal.classList.add(kind);
    if (kind !== 'hop') return;
    const fx = document.createElement('span'); fx.className = 'hero-fx';
    fx.innerHTML = [0, 1, 2, 3, 4].map(i => `<svg viewBox="0 0 24 24" style="--x:${[-46, -24, 2, 28, 48][i]}px;--y:${[-34, -58, -68, -56, -32][i]}px;--d:${i * 40}ms"><path d="M12 21C4 15 2 11 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 3-2 7-10 13z" fill="${['#ff6b81', '#ffc928', '#19b5c4', '#ff8fa3', '#8b7cf6'][i]}"/></svg>`).join('');
    pal.append(fx); setTimeout(() => fx.remove(), 1000);
  };
  /* =========================================================
     คำแนะนำเฉพาะคน: อ่านจากข้อมูลที่จดไว้ในเครื่องนี้ (กฎตายตัว ไม่ใช่ AI ไม่ส่งข้อมูลออก)
     แนะนำเรื่องการใช้ชีวิตเท่านั้น ไม่วินิจฉัย ไม่แนะนำเรื่องยา · p = ความสำคัญ (มากก่อน) · doc = ควรเล่าให้หมอฟัง
     ========================================================= */
  const nightMin = t => { const m = hm2min(t); return m < 720 ? m + 1440 : m; }; // หลังเที่ยงคืนนับต่อจากคืนก่อน
  const hmTxt = m => { m = Math.round(m / 5) * 5 % 1440; return m === 0 ? 'เที่ยงคืน' : `${pad(Math.floor(m / 60))}:${pad(m % 60)} น.`; };
  const LATE_KEY = 'bplog.late'; // คืนที่เปิดแอปหลัง 5 ทุ่ม (เก็บเฉพาะวันที่ ในเครื่องนี้)
  function advice() {
    const T = today(), from = addDays(T, -6), out = [], st = S.settings();
    const add = (k, p, art, t, s, doc, g) => out.push({ k, p, art, t, s, doc, g }); // g = เรื่องเดียวกัน เก็บเฉพาะข้อที่สำคัญสุด
    const u = use(), sl = u.sleep ? S.list('sleep', from, T) : []; // เรื่องที่ปิดไว้ ไม่ต้องแนะนำ
    const bp = S.list('bp', from, T), meals = u.meals ? S.list('meals', from, T) : [], mt = S.list('metrics', from, T);
    const nights = nightsOf(sl), naps = sl.filter(isNap);

    /* ความดัน */
    const highs = bp.filter(r => recStatus(r) === 'high'), lows = bp.filter(r => recStatus(r) === 'low'), last = bp[bp.length - 1];
    const lowSide = lows.length > 0 && !highs.length; // ความดันค่อนไปทางต่ำ → ไม่ชวนลดเค็มเพิ่ม
    if (last && last.ts.slice(0, 10) >= addDays(T, -1) && anyCrisis(last)) add('bp', 100, 'bpCrisis', 'นั่งพัก แล้ววัดซ้ำนะ', `ค่าล่าสุดสูงมาก ถ้าวัดซ้ำแล้วยังสูงมาก โปรดติดต่อแพทย์วันนี้ ถ้าเจ็บหน้าอก แขนขาอ่อนแรง หรือพูดไม่ชัด โทร ${TEL}`, 1);
    else if (highs.length >= 3) add('bp', 80, 'bpHigh', 'นัดคุยกับหมอได้นะ', `7 วันนี้ความดันสูงกว่าเกณฑ์ ${highs.length} จาก ${bp.length} ครั้ง เอาบันทึกให้หมอดูนะ`, 1);
    else if (last && recStatus(last) === 'high') add('bp', 60, 'bpHigh', 'พักให้สบายก่อนนะ', 'ครั้งล่าสุดสูงกว่าเกณฑ์ วัดต่อตามเวลาปกติ', 1);
    if (highs.length >= 3) {
      const n = PERIOD_KEYS.map(p => [p, highs.filter(r => r.period === p).length]).sort((a, b) => b[1] - a[1]);
      if (n[0][1] >= 2 && n[0][1] > n[1][1]) add('bp', 45, 'clock', `ช่วง${PERIODS[n[0][0]].th}สูงบ่อยกว่าช่วงอื่น`, `สูงกว่าเกณฑ์ ${n[0][1]} ครั้ง นั่งพัก 5 นาทีก่อนวัด และเล่าให้หมอฟัง`, 1);
    }
    if (lows.length) add('bp', lows.length >= 2 ? 78 : 58, 'bpLow', 'ลุกช้าๆ นะ', `7 วันนี้ความดันต่ำกว่าเกณฑ์ ${lows.length} ครั้ง ถ้าเวียนหัวให้นั่งพักก่อน${lows.length >= 2 ? ' และบอกหมอด้วย' : ''}`, 1);
    if (!highs.length && !lows.length && bp.length >= 3) {
      add('bp', 5, 'bpGood', 'ความดันดีเลย', `7 วันนี้วัด ${bp.length} ครั้ง ไม่มีครั้งไหนผิดปกติ`);
    }
    const prev = S.list('bp', addDays(T, -13), addDays(T, -7)), ph = prev.filter(r => recStatus(r) === 'high').length;
    if (bp.length >= 5 && prev.length >= 5 && ph / prev.length - highs.length / bp.length >= 0.2) add('bp', 30, 'yay', 'ดีขึ้นกว่าอาทิตย์ก่อน', `ครั้งที่สูงกว่าเกณฑ์ลดลง จาก ${ph} ใน ${prev.length} ครั้ง เหลือ ${highs.length} ใน ${bp.length} ครั้ง`);
    if (bp.length >= 4) {
      const miss = u.periods.find(p => !bp.some(r => r.period === p));
      const full = [...new Set(bp.map(r => r.ts.slice(0, 10)))].filter(d => d < T), skip = p => full.filter(d => !bp.some(r => r.period === p && r.ts.startsWith(d))).length;
      const worst = u.periods.map(p => [p, skip(p)]).sort((a, b) => b[1] - a[1])[0];
      if (!miss && full.length >= 4 && worst[1] >= 3) add('bp', 24, 'clock', `ช่วง${PERIODS[worst[0]].th}ลืมบ่อยนะ`, `ไม่ได้วัด ${worst[1]} จาก ${full.length} วัน ลองวัดเวลาเดิมทุกวัน`);
      if (miss) add('bp', 20, 'clock', `ลองวัดช่วง${PERIODS[miss].th}ด้วย`, '7 วันนี้ยังไม่มีค่าช่วงนี้เลย');
    }

    const bDays = new Set(S.list('bp', addDays(T, -60), T).map(r => r.ts.slice(0, 10))), newest = [...bDays].pop(), gap = newest ? Math.round((toDate(T) - toDate(newest)) / 864e5) : 0;
    if (gap >= 2) add('bp', 40, 'heart', `ไม่ได้วัดมา ${gap} วันแล้ว`, 'วันนี้ลองวัดสักครั้งนะ');
    else if (newest) { let run = 0; while (bDays.has(addDays(T, -run - gap))) run++; if (run >= 3) add('bp', 8, 'yay', `วัดต่อเนื่อง ${run} วันแล้ว`, 'เก่งมาก ทำแบบนี้ต่อไปนะ'); }

    /* อาหาร */
    const mDays = [...new Set(meals.map(m => m.ts.slice(0, 10)))], naOf = d => dayNa(meals, d);
    const naDays = mDays.map(naOf).filter(Boolean), over = naDays.filter(n => n.mg > NA_LIMIT).length, nT = naOf(T);
    if (nT && nT.mg > NA_LIMIT) add('meal', 65, 'salt', 'วันนี้เค็มไปนิดนะ', `ได้โซเดียม ${naNum(nT)} มก. แล้ว มื้อต่อไปเลือกรสอ่อนนะ`, 0, 'salt');
    else if (nT && nT.mg >= NA_LIMIT * 0.7 && !lowSide) add('meal', 50, 'salt', 'วันนี้ใกล้ครบแล้ว', `โซเดียม ${naNum(nT)} จาก ${kc(NA_LIMIT)} มก. มื้อต่อไปเลือกรสอ่อนนะ`, 0, 'salt');
    if (naDays.length >= 3 && over >= 2) add('meal', 48, 'salt', 'ช่วงนี้เค็มบ่อยนะ', `โซเดียมเกิน ${over} จาก ${naDays.length} วันที่จดไว้${highs.length ? ' ลดลงอีกนิด อาจช่วยเรื่องความดันได้' : ' ค่อยๆ ลดทีละมื้อก็พอ'}`, 1, 'salt');
    else if (naDays.length >= 3 && !over && naDays.every(n => !n.part)) add('meal', 6, 'yay', 'คุมเค็มได้ดีมาก', `${naDays.length} วันที่จดไว้ โซเดียมไม่เกินเลยสักวัน`);
    const dish = {};
    meals.flatMap(m => m.items || []).forEach(it => { const v = itemNa(it); if (v >= 900) { const x = dish[it.name] = dish[it.name] || { v, n: 0 }; x.n++; } });
    const top = Object.entries(dish).sort((a, b) => b[1].n * b[1].v - a[1].n * a[1].v)[0];
    if (top && !lowSide) add('meal', 42, 'apple', `ชอบ${esc(top[0])}ใช่ไหม`, `1 ที่มีโซเดียมราว ${kc(top[1].v)} มก. ลองเหลือน้ำซุปหรือน้ำจิ้มไว้บ้าง`);
    const tagN = k => meals.filter(m => (m.tags || []).includes(k)).length, late = meals.filter(m => { const h = Number(m.ts.slice(11, 13)); return h >= 21 || h < 3; }).length;
    const lab = {}; // ค่าล่าสุดของแต่ละอย่าง ไม่เกิน 6 เดือน
    const labs = u.labs ? S.list('labs', addDays(T, -183), T) : []; labs.forEach(r => LABS.forEach(L => { if (r.values && r.values[L.k] != null) lab[L.k] = [L.rule(r.values[L.k]), r.values[L.k]]; }));
    const bad = k => lab[k] && lab[k][0] === 'bad', glu = mt.filter(m => m.kind === 'glucose'), gluLow = glu.some(m => m.value < 70);
    if (tagN('sweet') >= 3 && !gluLow) add('meal', 40, 'snack', 'หวานบ่อยไปนิด', `7 วันนี้มีมื้อหวานจัด ${tagN('sweet')} มื้อ ลองสั่งหวานน้อยนะ`, 0, 'sugar');
    if (tagN('oily') >= 3) add('meal', 38, 'apple', 'พักของทอดบ้างนะ', `7 วันนี้มีมื้อมันจัด ${tagN('oily')} มื้อ ลองสลับเป็นต้ม นึ่ง หรือย่าง`);
    if (late >= 3) add('meal', 36, 'moon', 'กินมื้อดึกบ่อยนะ', `7 วันนี้กินหลัง 3 ทุ่ม ${late} มื้อ ลองกินให้เร็วขึ้นหน่อย`);
    const w = lastWeight(), b = w && bmiOf(w.value), en = energyOf(), kT = dayKcal(meals, T);
    if (!u.bmi) ; // ปิดเรื่อง BMI ไว้ ไม่ต้องแนะนำ
    else if (b && b.label && b.v < 18.5) add('meal', 37, 'scale', 'กินให้อิ่มทุกมื้อนะ', `BMI ${b.v.toFixed(1)} น้ำหนักน้อยไปนิด ถ้าน้ำหนักลดลงเองโดยไม่ได้ตั้งใจ บอกหมอด้วย`, 1);
    else if (b && b.label && b.v >= 25) add('meal', 28, 'scale', 'ค่อยๆ ปรับน้ำหนัก', `BMI ${b.v.toFixed(1)} ลองลดข้าวหรือของหวานลงทีละนิด ไม่ต้องอดอาหาร`);
    if (en.kcal && S.settings().act === en.k && kT > en.kcal && !(b && b.v < 18.5)) add('meal', 34, 'apple', 'วันนี้อิ่มพอแล้วนะ', `กินไปราว ${kc(kT)} แคล ที่แนะนำต่อวันคือ ${kc(en.kcal)} แคล มื้อต่อไปเบาๆ ก็พอ`);

    /* น้ำตาลที่วัดเอง */
    if (gluLow) add('lab', 82, 'dropLow', 'พกของหวานติดตัวไว้นะ', '7 วันนี้น้ำตาลเคยต่ำกว่า 70 อย่าอดมื้ออาหาร และเล่าให้หมอฟังด้วย', 1);
    else if (glu.some(m => m.value >= 300)) add('lab', 82, 'dropHigh', 'ติดต่อหมอเรื่องน้ำตาลนะ', '7 วันนี้น้ำตาลเคยขึ้นถึง 300 หรือมากกว่า ควรให้หมอช่วยดู', 1);
    else { const f = glu.filter(m => m.context === 'fasting' && m.value >= 126).length; if (f >= 2) add('lab', 56, 'drop', 'น้ำตาลตอนเช้าสูงกว่าเกณฑ์', `วัดได้ 126 ขึ้นไป ${f} ครั้งใน 7 วัน ลองลดน้ำหวานและขนม แล้วเล่าให้หมอฟัง`, 1, 'sugar'); }

    /* ผลเลือด */
    if ((bad('fbs') || bad('hba1c')) && !gluLow) add('lab', 44, 'drop', 'ดูแลเรื่องน้ำตาลหน่อยนะ', 'ผลเลือดล่าสุดน้ำตาลสูงกว่าเกณฑ์ เลือกข้าวพอดีจาน ลดน้ำหวาน และถามหมอเรื่องเป้าหมายของคุณ', 1, 'sugar');
    if (bad('ldl') || bad('chol') || bad('tg')) add('lab', 43, 'drop', 'ไขมันสูงกว่าเกณฑ์', `ลองลดของทอด หนังสัตว์ และกะทิ${bad('tg') ? ' รวมถึงของหวานและเหล้าเบียร์' : ''}`, 1);
    if (bad('cr') || bad('egfr')) add('lab', 57, 'drop', 'ถนอมไตกันนะ', 'กินรสอ่อนไว้ และถามหมอก่อนซื้อยาแก้ปวด สมุนไพร หรืออาหารเสริมกินเอง', 1);
    if (bad('uric')) add('lab', 41, 'drop', 'กรดยูริกสูงกว่าเกณฑ์', 'ลองลดเครื่องในสัตว์ น้ำต้มกระดูก และเบียร์', 1);
    if (bad('hdl')) add('lab', 25, 'drop', 'เพิ่มไขมันดีกันหน่อย', 'เดินเบาๆ เท่าที่ไหว วันละนิดก็ช่วยได้', 1);
    if (labs.length && LABS.every(L => !lab[L.k] || lab[L.k][0] !== 'bad')) add('lab', 4, 'yay', 'ผลเลือดล่าสุดดูดี', 'ไม่มีค่าไหนผิดปกติ');

    /* การนอน */
    const hr = new Date().getHours(), lateApp = stored(LATE_KEY, []).filter(d => d >= from).length;
    if (u.sleep && (hr >= 23 || hr < 4)) add('sleep', 66, 'moon', 'ดึกแล้ว พักผ่อนกันนะ', lateApp >= 3 ? `7 วันนี้เปิดแอปตอนดึก ${lateApp} คืนแล้ว ลองวางมือถือให้เร็วขึ้น` : 'วางมือถือ ปิดไฟ แล้วเข้านอนกัน', 0, 'bed');
    if (nights.length) {
      const L = nights[nights.length - 1], lastNight = L.ts.slice(0, 10) === T, bed = nightMin(L.bed), beds = nights.map(r => nightMin(r.bed)), ab = avg(beds);
      const short = nights.filter(r => r.mins < 360).length, poor = nights.filter(r => r.quality === 'poor').length;
      const step = m => hmTxt(m - 30); // ขยับทีละครึ่งชั่วโมง ทำได้จริงกว่า
      if (lastNight && bed >= 1410) add('sleep', L.mins < 360 ? 64 : 52, 'moonOk', 'เมื่อคืนนอนดึกนะ', `เข้านอน ${L.bed} น. ได้นอน ${fmtDur(L.mins)} คืนนี้ลองนอนไวขึ้นหน่อย สัก ${step(bed)}`, 0, 'bed');
      else if (lastNight && L.mins < 360) add('sleep', 62, 'moonOk', 'เมื่อคืนนอนน้อยไปหน่อย', `ได้นอน ${fmtDur(L.mins)} คืนนี้ลองเข้านอนสัก ${step(bed)} ดูนะ`, 0, 'bed');
      if (nights.length >= 3) {
        if (ab >= 1410) add('sleep', 46, 'moonOk', 'ลองนอนไวขึ้นทีละนิด', `ช่วงนี้เข้านอนราว ${hmTxt(ab)} ลองเป็น ${step(ab)} ดูนะ`, 0, 'bed');
        if (short >= 3) add('sleep', 55, 'moonPoor', 'พักผ่อนน้อยไปหน่อยนะ', `นอนไม่ถึง 6 ชั่วโมง ${short} จาก ${nights.length} คืน${highs.length ? ' นอนพอช่วยเรื่องความดันได้ด้วย' : ' ลองวางมือถือก่อนนอนครึ่งชั่วโมง'}`, 1, 'bed');
        if (poor >= 3) add('sleep', 54, 'moonPoor', 'หลับไม่ค่อยดีหลายคืน', `${poor} จาก ${nights.length} คืน ลองงดชากาแฟหลังเที่ยง ถ้ายังไม่ดีขึ้น เล่าให้หมอฟังนะ`, 1);
        if (Math.max(...beds) - Math.min(...beds) >= 120) add('sleep', 33, 'clock', 'เข้านอนให้ใกล้เวลาเดิม', 'นอนเวลาเดิมทุกคืนจะหลับง่ายขึ้น');
        if (sleepAvg(nights) > 540) add('sleep', 32, 'moonOk', 'ช่วงนี้นอนนานนะ', `เฉลี่ย ${fmtDur(Math.round(sleepAvg(nights)))} ต่อคืน ถ้ายังเพลียอยู่ เล่าให้หมอฟังได้`, 1);
        if (!short && poor < 2 && ab < 1410 && sleepAvg(nights) >= 420 && sleepAvg(nights) <= 540) add('sleep', 5, 'moonGood', 'นอนดีมากเลย', `เฉลี่ย ${fmtDur(Math.round(sleepAvg(nights)))} ต่อคืน พอดีเลย`);
      }
    }
    if (naps.filter(r => r.mins > 60).length >= 2) add('sleep', 31, 'moonOk', 'งีบสั้นลงหน่อยนะ', 'งีบสัก 20–30 นาที กลางคืนจะหลับง่ายขึ้น');
    return out.sort((x, y) => y.p - x.p);
  }
  const ADV_PAGE = { bp: ['bp', 'meal', 'sleep', 'lab'], meals: ['meal'], sleep: ['sleep'], labs: ['lab'], summary: ['bp', 'meal', 'sleep', 'lab'], report: ['bp', 'meal', 'sleep', 'lab'] };
  /** คำแนะนำของหน้านี้ เรียงตามความสำคัญ · หน้ารายงาน = เฉพาะเรื่องที่ควรเล่าให้หมอฟัง */
  const adviceFor = key => (ADV_PAGE[key] ? advice().filter(a => ADV_PAGE[key].includes(a.k) && (key !== 'report' || a.doc))
    .filter((a, i, l) => !a.g || l.findIndex(x => x.g === a.g) === i).slice(0, 7) : []);
  function openAdvice(key) {
    if ($('.modal-back')) return;
    const doc = key === 'report', list = adviceFor(key), box = document.createElement('div');
    box.className = 'modal-back';
    box.innerHTML = `<div class="modal adv" role="dialog" aria-modal="true" aria-labelledby="avTitle">
        <h2 id="avTitle">${doc ? 'เรื่องที่ควรเล่าให้หมอฟัง' : `คำแนะนำของคุณ${esc(Sign.first(S.settings().name))}`}</h2>
        ${list.length ? `<ul class="adv-list">${list.map(a => `<li>${a.art === 'snack' ? Mascot.scene('snack') : Mascot(a.art)}<div><b>${a.t}</b><p>${a.s}</p></div></li>`).join('')}</ul>`
          : `<p>${doc ? '7 วันนี้ยังไม่มีเรื่องที่ต้องบอกหมอเป็นพิเศษ' : 'ยังมีข้อมูลไม่พอ จดอีกสัก 3 วัน แล้วจะแนะนำให้ตรงกับคุณ'}</p>`}
        <p class="adv-foot">คำแนะนำทั่วไป ไม่ใช่การวินิจฉัย ให้ทำตามหมอเป็นหลัก</p>
        <div class="modal-actions"><button type="button" class="btn primary big" data-x>ปิด</button></div></div>`;
    document.body.appendChild(box);
    box.addEventListener('click', e => { if (e.target.closest('[data-x]')) box.remove(); });
    $('[data-x]', box).focus({ preventScroll: true });
  }

  /** ที่อยู่ของเพื่อนการ์ตูน: มุมขวาล่าง เหนือเมนูเสมอ (วัดจากความสูงเมนู จึงไม่ขยับตอนแถบที่อยู่ของเบราว์เซอร์หุบ) */
  function placeBuddy() {
    const box = $('#hero'), pal = $('.hero-pal', box); if (!pal || box.hidden) return;
    const nav = $('.app-nav').getBoundingClientRect(), b = nav.height && nav.top > window.innerHeight / 2 ? Math.round(nav.height) + 12 : 18;
    if (placeBuddy.b === b) return; placeBuddy.b = b;
    box.style.setProperty('--b', `${b}px`);
  }
  function drawHero(key) {
    const box = $('#hero'), h = HEROES[key] || HEROES.bp, on = use().buddy;
    if (drawHero.key !== key && box.classList.contains('open')) buddyHush(); // เปลี่ยนหน้า = จบเรื่องของหน้าเดิม
    drawHero.key = key;
    box.hidden = !on; document.body.classList.toggle('has-buddy', on);
    clearTimeout(bdAuto); if (!on) { box.innerHTML = ''; return; }
    if (!$('.hero-pal', box)) {
      box.innerHTML = `<div class="hero-say" role="status"><p><b></b><span class="hero-line"></span></p><div class="bd-moods"></div><div class="hero-ask"></div><button type="button" class="bd-x" aria-label="ปิดข้อความ">×</button></div>
        <button type="button" class="hero-pal" aria-label="คุยกับเพื่อนการ์ตูน"><span class="hero-body"></span></button>`;
      bindBuddy(box);
    }
    const doc = key === 'report', adv = adviceFor(key).map(a => ({ who: a.art === 'snack' ? 'apple' : a.art, t: a.t, s: a.s, id: a.k + a.t }));
    const hello = { who: h.who, t: h.t, s: h.s, moods: h.moods, id: `hi-${key}` }, tips = h.tips.map(x => ({ who: h.who, t: x[0], s: x[1] }));
    bdLines = doc ? [hello, ...tips] : [...adv, hello, ...tips]; bdAt = 0;
    drawHero.all = !ADV_PAGE[key] ? '' : doc ? 'เรื่องที่ควรบอกหมอ' : adv.length > 1 ? `คำแนะนำทั้งหมด (${adv.length})` : 'คำแนะนำของฉัน';
    if (!box.classList.contains('open')) buddyFace(h.who);
    placeBuddy();
    // พูดเอง: เรื่องสำคัญที่วันนี้ยังไม่ได้บอก · ไม่มี = ทักทาย (หน้าแรกวันละครั้ง หน้าอื่นครั้งแรกครั้งเดียว)
    const said = stored('bplog.said', {}), day = said.day === today() ? said.ids || [] : [], once = said.once || [];
    const m = S.isDemo() || onboarding() ? null : (!doc && adv.find(a => !day.includes(a.id))) || (key === 'bp' ? !day.includes(hello.id) && hello : !once.includes(hello.id) && hello);
    if (!m) return;
    let tries = 0;
    const go = () => {
      if (++tries > 80 || box.hidden || drawHero.key !== key) return;
      if (document.hidden || document.body.matches('.gated, .kb-open') || $('#lock, #splash, .modal-back, .logo-zoom, .up-done, .cheer.on') || $('#toast').classList.contains('show') || box.classList.contains('open') || Date.now() - bdLast < 12000) { bdAuto = setTimeout(go, 600); return; }
      bdLast = Date.now(); bdAt = Math.max(0, bdLines.indexOf(m)) + 1;
      store('bplog.said', { day: today(), ids: [...day, m.id], once: key === 'bp' || m !== hello ? once : [...once, hello.id] });
      heroHop(); heroSay(m, { all: drawHero.all, auto: true });
    };
    bdAuto = setTimeout(go, 1100);
  }
  function bindBuddy(box) {
    const pal = $('.hero-pal', box);
    pal.addEventListener('click', () => { const m = bdLines[bdAt++ % bdLines.length]; clearTimeout(bdAuto); heroHop(); heroSay(m, { all: drawHero.all }); });
    $('.hero-say', box).addEventListener('click', e => {
      if (e.target.closest('.bd-x')) { buddyHush(); return; }
      if (e.target.closest('[data-adv]')) { buddyHush(); openAdvice(drawHero.key); return; }
      const q = e.target.closest('[data-q]'); if (!q) return;
      const m = (HEROES[drawHero.key].moods || [])[q.dataset.q]; if (!m) return;
      heroHop(/Low|Poor/.test(m[0]) ? 'nod' : 'hop'); heroSay({ who: m[0], t: m[2], s: m[3] }, { all: drawHero.all });
      pal.focus({ preventScroll: true });
    });
  }
  // แตะที่อื่น เลื่อนจอ หรือกด Esc → เงียบเอง ไม่บังงาน
  document.addEventListener('pointerdown', e => { if ($('#hero').classList.contains('open') && !(e.target.closest && e.target.closest('#hero'))) buddyHush(); }, { passive: true, capture: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#hero').classList.contains('open')) buddyHush(); });
  // ระหว่างเลื่อนจอ ตัวการ์ตูนหยุดนิ่ง (ไม่กินแรงเครื่อง จอจะได้ไม่กระตุก) หยุดเลื่อนแล้วค่อยขยับต่อ
  let bdY = window.scrollY, bdStill = 0; window.addEventListener('scroll', () => {
    const box = $('#hero'); if (box.hidden) return;
    if (!bdStill) box.classList.add('still'); clearTimeout(bdStill);
    bdStill = setTimeout(() => { bdStill = 0; bdY = window.scrollY; box.classList.remove('still'); }, 180); // จำจุดที่จอหยุด จอกระโดดทีเดียวก็รู้ว่าเลื่อน
    if (box.classList.contains('open') && Math.abs(window.scrollY - bdY) > 30 && Date.now() - bdLast > 900) buddyHush();
  }, { passive: true });
  window.addEventListener('resize', () => placeBuddy());
  if (window.ResizeObserver) new ResizeObserver(() => placeBuddy()).observe($('.app-nav'));

  // แตะตรงไหน ตาก็มองตามไป
  document.addEventListener('pointerdown', e => {
    const pal = $('.hero-pal'); if (!pal) return;
    const r = pal.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, d = Math.hypot(x, y) || 1, k = d < 50 ? 0 : 3.2;
    pal.style.setProperty('--lx', `${(x / d * k).toFixed(1)}px`); pal.style.setProperty('--ly', `${(y / d * k).toFixed(1)}px`);
    clearTimeout(heroHop.t); heroHop.t = setTimeout(() => { pal.style.setProperty('--lx', '0px'); pal.style.setProperty('--ly', '0px'); }, 1600);
  }, { passive: true });

  /* ---------- สลับหน้า: เลื่อนเข้าตามทิศของเมนู (ใช้เฉพาะ transform/opacity ให้ลื่น) ---------- */
  const ORDER = ['bp', 'meals', 'health', 'summary', 'report', 'settings', 'card'];
  const SUBS = ['sleep', 'day', 'week', 'labs', 'month', 'template'];
  const place = () => {
    const [n, sub, one] = (location.hash.replace(/^#\/?/, '') || 'bp').split('/');
    return { view: ORDER.includes(n) ? n : 'bp', pos: Math.max(0, ORDER.indexOf(n)) * 10 + Math.max(0, SUBS.indexOf(sub)) + (one ? 0.5 : 0) };
  };
  let at = place();
  /* เปลี่ยนหน้า: พลิกเหมือนหน้าสมุด (Wow.turn) แถบบนกับเมนูอยู่นิ่ง · เครื่องช้า = หน้าเก่ากับหน้าใหม่เลื่อนต่อกันแทน
     ปิดลูกเล่น หรือเครื่องตั้งลดการเคลื่อนไหว = หน้าเก่าจางออกก่อน แล้วหน้าใหม่ค่อยเข้ามาแบบเรียบ
     (ไม่ใช้ View Transitions: ทดสอบแล้ว WebKit ของ iPhone หลุดระหว่างสลับหน้า) */
  let noTurn = false; // กดวัดความดันจากหน้าอื่น: เปลี่ยนหน้าใต้สีฟ้า ไม่พลิกสมุด (Wow.ring)
  let uaBack = false, swapT = 0, swapFrom = null, outs = []; // uaBack = ปัดขอบจอย้อนกลับ เครื่องเลื่อนหน้าให้แล้ว ไม่ต้องเลื่อนซ้ำ
  window.addEventListener('popstate', e => { uaBack = !!e.hasUAVisualTransition; });
  const pageBox = same => (same && ($('#hBody') || $('#sumBody'))) || main;
  /** ภาพถ่ายของหน้า วางตรงที่เดิมบนจอ เอาไว้พลิกหรือเลื่อนออก (ของจริงถูกวาดเป็นหน้าใหม่ไปแล้ว) */
  let ghost = null, pushes = [], turning = null;
  function endPush() { hold(false); pushes.forEach(a => a.cancel()); pushes = []; if (turning) { turning.stop(); turning = null; } if (ghost) { ghost.remove(); ghost = null; } }
  /** ระหว่างพลิก ห้ามเลื่อนจอ: ภาพถ่ายอยู่กับที่ ถ้าหน้าจริงขยับ ภาพจะเหลื่อมกัน · เลื่อนด้วยทางอื่นได้อยู่ = จบการพลิกทันที */
  let holdY = 0;
  const noScroll = e => { if (e.cancelable) e.preventDefault(); }, slipped = () => { if (Math.abs(window.scrollY - holdY) > 2) endPush(); };
  function hold(on) {
    const f = on ? 'addEventListener' : 'removeEventListener'; holdY = window.scrollY;
    ['touchmove', 'wheel'].forEach(n => document[f](n, noScroll, { passive: false })); window[f]('scroll', slipped);
  }
  function takeGhost(box) {
    const r = box.getBoundingClientRect(), H = window.innerHeight, copy = box.cloneNode(true);
    const pick = 'input, select, textarea', now = $$(pick, box), media = 'canvas, video', shown = $$(media, box), kids = [...copy.children];
    $$(pick, copy).forEach((x, i) => { if (x.type !== 'file') x.value = now[i].value; x.checked = now[i].checked; });
    [...box.children].forEach((x, i) => { if (x.getBoundingClientRect().top > H) kids[i].hidden = true; }); // ใต้ขอบจอไม่ต้องวาด
    $$(media, copy).forEach((x, i) => { // ผืนวาดกับคลิป: ก๊อปแล้วว่างเปล่า ต้องวาดภาพที่เห็นอยู่ลงไปเอง
      const o = shown[i], b = o.getBoundingClientRect(), c = document.createElement('canvas');
      c.className = o.className; c.width = o.videoWidth || o.width || 1; c.height = o.videoHeight || o.height || 1;
      c.style.cssText = `${o.style.cssText};width:${b.width}px;height:${b.height}px`;
      try { c.getContext('2d').drawImage(o, 0, 0, c.width, c.height); } catch { /* ยังไม่มีภาพ */ }
      x.replaceWith(c);
    });
    [copy, ...$$('[id], [name]', copy)].forEach(x => { if (x.id && !x.closest('svg')) { x.dataset.was = x.id; x.removeAttribute('id'); } x.removeAttribute('name'); }); // data-was = ให้สไตล์ที่ผูกกับ id ยังใช้กับภาพถ่ายได้
    copy.style.cssText = `position:absolute;box-sizing:border-box;margin:0;left:${r.left}px;top:${r.top}px;width:${r.width}px;max-width:none`;
    return copy;
  }
  /** กรอบของหน้ากระดาษ: ใต้แถบบน (หรือใต้แท็บย่อย) ถึงขอบบนของเมนูล่าง */
  function pageArea(box) {
    const nav = $('.app-nav').getBoundingClientRect(), top = Math.max(0, box.getBoundingClientRect().top), H = window.innerHeight;
    return { top, height: (nav.height && nav.top > H / 2 ? nav.top : H) - top, width: document.documentElement.clientWidth };
  }
  function swapPage(from, to, draw) {
    const busy = noTurn || uaBack || $('.logo-zoom') || !main.animate || document.hidden;
    if (!busy && Wow.ok() && from.pos !== to.pos) {
      clearTimeout(swapT); outs.forEach(x => x.cancel()); outs = []; swapFrom = null; endPush(); // แตะซ้ำกลางทาง = จบอันเก่าทันที
      const same = from.view === to.view, y = window.scrollY, old = takeGhost(pageBox(same)); draw();
      const box = pageBox(same), area = pageArea(box), book = !window.slowPhone && area.height > 200, g = ghost = document.createElement('div');
      g.className = 'pg-old no-print'; g.inert = true; g.setAttribute('aria-hidden', 'true');
      if (book) {
        const back = to.pos < from.pos; // ย้อนกลับ = หน้าก่อนหน้าพลิกกลับมาทับ
        turning = Wow.turn(g, { old, oldY: y, next: back ? takeGhost(box) : null, area, done: () => { if (ghost === g) endPush(); } });
        main.after(g); whenCalm(() => { if (ghost === g) turning.play(); }); arrive(to, same);
      } else { g.append(old); main.after(g); slideIn(from, to, g); }
      hold(true);
      Wow.reveal(main);
      return;
    }
    endPush();
    const plain = busy, first = swapFrom || from; uaBack = false;
    clearTimeout(swapT);
    const show = slide => { draw(); outs.forEach(x => x.cancel()); outs = []; swapFrom = null; if (slide && first.pos !== to.pos) slideIn(first, to); Wow.reveal(main); };
    if (plain || from.pos === to.pos) { show(false); return; }
    if (from.view === to.view && !swapFrom) { show(true); return; }
    if (!swapFrom) {
      const s = to.pos > from.pos ? -1 : 1, x = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : s * 14;
      outs = [main].map(el => el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate3d(${x}px, 0, 0)` }], { duration: 110, easing: 'ease-in', fill: 'forwards' }));
    }
    swapFrom = first; swapT = setTimeout(show, 112, true); // แตะเมนูรัวๆ = วาดเฉพาะหน้าสุดท้าย
  }
  /** old = ภาพหน้าเก่าที่ต้องเลื่อนออกไปพร้อมกัน (ไม่มี = เข้ามาแบบเรียบ) */
  function slideIn(from, to, old) {
    if (!main.animate) return;
    const same = from.view === to.view, dir = to.pos > from.pos ? 1 : -1;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, W = window.innerWidth;
    // เลื่อนทีละการ์ด ไม่เลื่อนทั้งหน้ายาวๆ · ใบที่อยู่เลยขอบจอไม่ต้องขยับ
    const box = pageBox(same), H = window.innerHeight;
    const kids = still ? [] : [...box.children].flatMap(x => (x.id && /Body$/.test(x.id) ? [...x.children] : [x])).flatMap(x => (x.matches('.dy-list') ? [...x.children] : [x])).filter(x => { const r = x.getBoundingClientRect(); return r.height && r.top < H; });
    const els = kids.length ? kids : [box], PUSH = { duration: 380, easing: 'cubic-bezier(.24, .82, .3, 1)' };
    const anims = els.map((el, i) => el.animate(
      [{ opacity: 0, transform: still ? 'none' : `translate3d(${dir * (old ? W : 44)}px, 0, 0)` }, { opacity: 1, transform: 'translate3d(0, 0, 0)' }],
      old ? { ...PUSH, fill: 'backwards' } : { duration: still ? 160 : 460, delay: Math.min(i, 5) * 48, easing: 'cubic-bezier(.16, .84, .28, 1)', fill: 'backwards' }));
    if (old) {
      const out = old.animate([{ opacity: 1, transform: 'translate3d(0, 0, 0)' }, { opacity: 0, transform: `translate3d(${-dir * W}px, 0, 0)` }], { ...PUSH, fill: 'both' });
      anims.push(out); pushes = anims; out.onfinish = () => { if (ghost === old) endPush(); };
    }
    anims.forEach(a => a.pause());
    whenCalm(() => { if (old && ghost !== old) return; anims.forEach(a => a.play()); if (old) setTimeout(() => { if (ghost === old) endPush(); }, PUSH.duration + 400); }); // เครื่องสะดุด: หน้าเก่าต้องไม่ค้าง
    arrive(to, same);
  }
  /** ให้เบราว์เซอร์วาดหน้าใหม่ให้เสร็จก่อน แล้วค่อยเริ่มขยับ จะได้ไม่สะดุดกลางทาง */
  function whenCalm(start) {
    let gone = false, last = 0, calm = 0;
    const go = () => { if (!gone) { gone = true; start(); } };
    const wait = t => {
      calm = last && t - last < 40 ? calm + 1 : 0; last = t;
      if (calm >= 1) go(); else if (!gone) requestAnimationFrame(wait);
    };
    requestAnimationFrame(wait);
    setTimeout(go, 120); // เครื่องช้าหรือโหมดประหยัดไฟ: ไม่รอนาน จอจะได้ไม่ว่าง
  }
  /** ไอคอนเมนูเด้ง + การ์ตูนประจำหน้ากระโดดไปที่ของมัน */
  function arrive(to, same) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const icon = !same && !still && $('.app-nav a.active svg');
    if (!same) { const nav = $(to.view === 'bp' ? '#navBP i' : '.app-nav a.active'), key = to.view === 'health' ? healthTab : to.view; if (nav) Wow.leap($('svg', nav) || nav, use().buddy ? $('.hero-pal') : null, (HEROES[key] || HEROES.bp).who, key); }
    if (icon) icon.animate([{ transform: 'scale(.88)' }, { transform: 'scale(1.08)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });
  }
  let pageUrl = location.hash || '#/bp';
  /* ปุ่มย้อนกลับของเครื่อง: ตอนเปิดป๊อปอัป แทรกประวัติกันไว้ 1 ชั้น กดย้อนกลับ = ปิดป๊อปอัป ไม่ใช่ปิดแอป */
  const onGuard = () => !!(history.state && history.state.pop);
  const guard = () => { if ($('.modal-back') && !onGuard()) history.pushState({ pop: 1 }, '', location.href); guarded = onGuard(); };
  const popCancel = pop => { const no = $('[data-k=""], [data-ax=back], [data-x], [data-rs=no]', pop); if (no) no.click(); };
  let guarded = onGuard();
  window.addEventListener('popstate', () => {
    const was = guarded; guarded = onGuard();
    if ((location.hash || '#/bp') !== pageUrl) return; // เปลี่ยนหน้า → hashchange จัดการ
    const pop = $$('.modal-back').pop();
    if (pop) { popCancel(pop); guard(); return; }
    if (was && !guarded) history.back(); // ชั้นที่ค้างจากป๊อปอัปที่ปิดไปแล้ว → ข้ามให้เลย
  });
  document.addEventListener('pointerdown', () => { if ($('.modal-back')) guard(); }, true);
  window.addEventListener('hashchange', () => {
    if (!noTurn) Wow.unring(); // กดย้อนกลับระหว่างวงแหวนหมุน = ไม่เปิดหน้าต่าง
    // ปุ่มย้อนกลับของเครื่องตอนมีป๊อปอัปเปิดอยู่ → ปิดป๊อปอัป อยู่หน้าเดิม ค่าที่กรอกไม่หาย
    const pop = $$('.modal-back').pop(); // ตัวบนสุด
    if (pop) {
      history.pushState({ pop: 1 }, '', pageUrl); guarded = true;
      popCancel(pop);
      return;
    }
    const from = at;
    bpShown = 3; mealAll = false;
    if (from.view !== 'summary') { dayShown = 7; weekOffset = 0; monthOffset = 0; } // เข้าหน้าสรุปใหม่ เริ่มที่วันนี้เสมอ
    pageUrl = location.hash || '#/bp'; at = place();
    swapPage(from, at, () => { render(); window.scrollTo(0, 0); });
  });
  /* แตะเบิ้ล: แตะครั้งที่สองไปโดนป๊อปอัปที่เพิ่งเปิด → ไม่นับ (กันเลือก/ปิดโดยไม่ตั้งใจ) */
  const popAt = new WeakMap();
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('modal-back')) { popAt.set(n, performance.now()); guard(); } }))).observe(document.body, { childList: true });
  document.addEventListener('click', e => {
    const pop = e.isTrusted && e.target.closest && e.target.closest('.modal-back');
    if (pop && performance.now() - (popAt.get(pop) || -1e4) < 350) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  let lastWinW = window.innerWidth;
  window.addEventListener('resize', () => {
    clearTimeout(render._r);
    render._r = setTimeout(() => {
      if (Math.abs(window.innerWidth - lastWinW) > 40 && /summary|report/.test(location.hash)) render();
      lastWinW = window.innerWidth;
    }, 250);
  });

  /* =========================================================
     1. บันทึกความดัน
     ========================================================= */
  function viewBP(el) {
    const todayBP = S.list('bp', today(), today()), todayStatus = periodStatus(todayBP), mine = use().periods, cards = showPeriods(todayBP);
    const lateList = mine.filter(p => todayStatus[p] === 'late');
    el.innerHTML = `
      <section class="card">
        <div class="card-head"><h1>ความดันโลหิต</h1><span class="head-chip">วันนี้วัดแล้ว ${mine.filter(p => todayStatus[p] === 'done').length} จาก ${mine.length}</span></div>
        <div class="day-cards n${cards.length}" role="list" aria-label="สถานะการวัดวันนี้">
          ${cards.map(p => {
            const st = todayStatus[p];
            const txt = { done: 'วัดแล้ว', late: 'ยังไม่วัด', wait: `${S.settings().reminders[p]} น.` }[st];
            return `<div role="listitem" class="dcard ${st}" style="--c:${PERIODS[p].color}">${Mascot.scene(p)}<b>${PERIODS[p].th}</b><small>${txt}</small></div>`;
          }).join('')}
        </div>
        ${mine.every(p => todayStatus[p] === 'done') ? `<div class="day-note ok">${Mascot('yay')}<span><b>วันนี้วัดครบแล้ว</b><small>เก่งมาก พรุ่งนี้มาวัดกันอีกนะ</small></span></div>` : ''}
        <div class="bp-start">
          <button type="button" class="btn primary big bp-go" id="bpGo"><i class="bp-face">${Mascot('heart')}</i><span class="bp-t"><b>วัดความดัน</b>${lateList.length ? `<small>ยังไม่ได้วัดช่วง${lateList.map(p => PERIODS[p].th).join(' ').replace(/ (\S+)$/, ' และ$1')}</small>` : ''}</span><svg class="bp-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
          ${use().body ? `<button type="button" class="btn ghost big" id="exGo">${Mascot('scale')}กรอกน้ำหนัก น้ำตาล</button>` : ''}
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h2>ผลวัดล่าสุด</h2>${use().summary ? '<a class="btn ghost hd" href="#/summary/day">ดูสรุป</a>' : ''}</div>
        <div id="bpList" class="list"></div>
      </section>`;
    if (use().bmi) {
      $('.bp-start', el).closest('.card').insertAdjacentHTML('afterend', bmiCard());
    }
    $('#bpGo', el).addEventListener('click', () => startBP($('#bpGo .bp-face')));
    $('#exGo', el)?.addEventListener('click', () => bpForm(null, true));

    const [bpD, mtD] = [byDay(S.list('bp')), byDay(S.list('metrics'))];
    const recent = [...new Set([...S.list('bp'), ...S.list('metrics')].map(r => r.ts.slice(0, 10)))].sort().reverse();
    const drawList = () => {
      const left = recent.length - bpShown;
      $('#bpList', el).innerHTML = recent.length ? recent.slice(0, bpShown).map(d => dayRow(d, bpD(d), mtD(d))).join('')
        + (left > 0 ? `<button type="button" class="btn ghost big" data-more>ดูวันก่อนหน้า (อีก ${kc(left)} วัน)</button>` : '') :
        empty('ยังไม่มีข้อมูล กดปุ่มวัดความดันด้านบน');
    };
    drawList();
    $('#bpList', el).addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (onClip(b)) return;
      if ('more' in b.dataset) { bpShown = bpShown < 10 ? 10 : bpShown * 2; drawList(); return; }
      if (b.dataset.delm && confirm('ลบรายการนี้?')) { S.remove('metrics', b.dataset.delm); render(); return; }
      if (b.dataset.edit) { bpForm(S.get('bp', b.dataset.edit)); return; }
      if (b.dataset.del && confirm('ลบรายการนี้?')) { S.remove('bp', b.dataset.del); dropClip(b.dataset.del); render(); }
    });
  }

  let bpShown = 3; // จำนวนวันล่าสุดที่แสดง (กดดูเพิ่มได้จนครบ)
  /** หนึ่งวันหนึ่งแถว: เช้า กลางวัน เย็น เรียงกัน · แตะแล้วเห็นเวลา ชีพจร โน้ต และปุ่มแก้ไข/ลบ */
  function dayRow(d, bp, mt) {
    const w = mt.filter(m => m.kind === 'weight').pop(), g = mt.filter(m => m.kind === 'glucose').pop();
    const word = x => { const l = bpStatus(x.sys, x.dia); return `<b class="num">${x.sys}/${x.dia}</b><small class="${l}">${isCrisis(x) ? SAY.crisis : SAY[l]}</small>`; };
    const now = d === today() ? periodStatus(bp) : {}; // วันที่ผ่านไปแล้ว ไม่มีค่า = ไม่ได้วัด
    const cell = p => { const rs = bp.filter(r => r.period === p);
      return `<span class="dr-c ${rs.some(isAbn) ? 'abn' : rs.length ? 'done' : now[p] || 'late'}"><i>${PERIODS[p].th}</i><span>${rs.flatMap(readings).map(word).join('') || '<em aria-label="ไม่มีค่า">–</em>'}</span></span>`; };
    const more = [w && `น้ำหนัก <b class="num">${r1(w.value)}</b> กก.`, g && `น้ำตาล <b class="num">${g.value}</b>`].filter(Boolean).join(' · ');
    return `<details class="day-row"><summary>
        <span class="dr-h"><b>${dayWord(d) || toDate(d).toLocaleDateString('th-TH', { weekday: 'long' })}</b> ${fmtDayList(d)}<span class="dr-e">แก้ไข</span></span>
        ${bp.length ? `<span class="dr-p">${showPeriods(bp).map(cell).join('')}</span>` : ''}
        ${more ? `<span class="dr-m">${more}</span>` : ''}
        ${bp.length ? clipMark(bp) : ''}
      </summary><div class="dr-in">${[...bp.map(r => [r.ts, bpItem(r)]), ...mt.map(m => [m.ts, metricItem(m)])].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(x => x[1]).join('')}</div></details>`;
  }
  /** ก่อนวัด: เตือนให้นั่งพัก 5 นาที → ตกลง → กรอกค่า */
  const GONE = 'รายการนี้ถูกลบไปแล้วในอีกหน้าต่าง จึงไม่ได้แก้';
  /** ปุ่มฟ้ากลางเมนู: ไปหน้าหลักแล้วเริ่มวัดความดัน */
  $('#navBP').addEventListener('click', () => startBP());
  const onHome = () => /^#\/bp|^$/.test(location.hash);
  /** กดวัดความดัน: วงแหวนหมุนครบรอบแล้วเปิดหน้าต่าง · face = รูปหัวใจบนปุ่มใหญ่ (ไม่มี = ปุ่มบวกที่เมนู) · ปิดลูกเล่น = เปิดเลย */
  function startBP(face) {
    const home = onHome(), toHome = then => { window.addEventListener('hashchange', then, { once: true }); location.hash = '#/bp'; };
    if ((home || Wow.ok()) && $('.modal-back')) { askRest(); return; }
    if (!Wow.ok()) { if (home) askRest(); else toHome(() => setTimeout(askRest, 420)); return; }
    Wow.ring({
      from: face || $('#navBP i'), face,
      swap: home ? null : () => new Promise(ok => { noTurn = true; toHome(() => { noTurn = false; ok(); }); }),
      open: () => { if (!onHome() || $('.modal-back, #lock')) return false; askRest('rg-in'); return true; },
    });
  }
  function askRest(how = '') {
    if ($('.modal-back')) { toast('ปิดหน้าต่างที่เปิดอยู่ก่อน', 'warn'); return; }
    const box = document.createElement('div');
    box.className = `modal-back ${how}`;
    const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    box.innerHTML = `<div class="modal ask rest" role="dialog" aria-modal="true" aria-labelledby="rtTitle">
        <div class="rt-top"><span class="rt-pal">${Mascot('heart')}</span></div>
        <h2 id="rtTitle">นั่งพัก 5 นาที<small>ก่อนวัดความดัน</small></h2>
        <ul class="rt-tips">
          <li>${ic('M7 3v10h9.500v8M7 13v8')}<span>นั่งพิงหลัง</span></li>
          <li>${ic('M9 3v9.500c0 2.500-5 2-5 5.500h10V3M3 21h18')}<span>วางเท้าราบ</span></li>
          <li>${ic('M8 5h12v11h-2M14.500 16H12l-5 4v-4H4V5M3 2.500l18 19')}<span>ไม่พูดคุย</span></li>
        </ul>
        <div class="modal-actions">
          <button type="button" class="btn primary big" data-rest="ok">วัดเสร็จแล้ว กรอกค่า</button>
          <button type="button" class="btn ghost big" data-ax="back">ไว้ทีหลัง</button>
        </div></div>`;
    document.body.appendChild(box);
    $('[data-rest]', box).focus({ preventScroll: true });
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      box.remove();
      if (b.dataset.rest) bpForm();
    });
  }

  /** ป๊อปอัปกรอกค่า · rec = แก้ไขรายการเดิม · only = กรอกเฉพาะน้ำหนัก/น้ำตาล */
  function bpForm(rec = null, only = false) {
    if ($('.modal-back')) { toast('ปิดหน้าต่างที่เปิดอยู่ก่อน', 'warn'); return; }
    // แก้ไข: น้ำหนัก/น้ำตาลที่จดพร้อมกัน = เวลาเดียวกับความดันครั้งนั้น (ลืมกรอก → เติมทีหลังได้)
    const same = k => (rec && S.list('metrics').filter(m => m.kind === k && m.ts === rec.ts).pop()) || null;
    const oldW = same('weight'), oldG = same('glucose');
    const el = document.createElement('div');
    el.className = 'modal-back';
    el.innerHTML = `<div class="modal bp-modal" role="dialog" aria-modal="true" aria-labelledby="bfTitle">
        <h2 id="bfTitle">${rec ? 'แก้ไขผลวัด' : only ? 'น้ำหนัก และ น้ำตาล' : 'กรอกค่าความดัน'}</h2>
        <form id="bpForm" novalidate autocomplete="off">
          <div ${only ? 'hidden' : ''}>
          ${rec && rec.r2 ? '<p class="lcd-round">ครั้งที่ 1</p>' : ''}
          <div class="lcd" role="group" aria-label="ค่าจากเครื่องวัด">
            ${lcdField('sys', 'SYS', 'ค่าบน', 'mmHg', '123')}
            ${lcdField('dia', 'DIA', 'ค่าล่าง', 'mmHg', '12')}
            ${lcdField('pulse', 'PULSE', 'ชีพจร', '/min', '1')}
          </div>
          ${rec && rec.r2 ? `<p class="lcd-round">ครั้งที่ 2 <small>(ลบค่าออกทั้งหมด = ใช้ครั้งแรกครั้งเดียว)</small></p>${lcdTwo}` : ''}
          <p class="lcd-hint">กรอกตามหน้าจอเครื่องวัด เรียงจากซ้ายไปขวา</p>
          <div id="liveStatus" class="live-status" aria-live="polite"></div>
          <fieldset class="pd">
            <legend>ช่วงเวลา <small>(เลือกให้ตามเวลา แตะเปลี่ยนได้)</small></legend>
            <div class="seg three pd-seg">${PERIOD_KEYS.map(p => `<label><input type="radio" name="period" value="${p}"><span>${PERIODS[p].th}</span></label>`).join('')}</div>
            <p class="pd-hint" id="pdHint" aria-live="polite" hidden></p>
          </fieldset>
          </div>

          <fieldset class="extra" ${use().body || only || oldW || oldG ? '' : 'hidden'}>
            <legend>น้ำหนัก และ น้ำตาล <small>(ถ้ามี)</small></legend>
            <div class="extra-grid">
              <label class="ex-cell"><span class="ex-top"><b>น้ำหนัก</b><small>กก.</small></span>
                <input name="weight" class="ex-input num" type="text" inputmode="decimal" autocomplete="off" placeholder="–" aria-label="น้ำหนัก (กิโลกรัม)"></label>
              <label class="ex-cell"><span class="ex-top"><b>น้ำตาล</b><small>mg/dL</small></span>
                <input name="glucose" class="ex-input num" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="–" aria-label="น้ำตาลในเลือด (mg/dL)"></label>
            </div>
            <p class="bmi-live" id="bmiLive" aria-live="polite" hidden></p>
            <div class="glu-ctx" hidden>
              <span class="glu-ctx-label">วัดน้ำตาลตอน</span>
              <div class="seg two">${Object.entries(GLU_CTX).map(([k, v]) => `<label><input type="radio" name="context" value="${k}"><span>${v}</span></label>`).join('')}</div>
            </div>
          </fieldset>

          ${tsField}
          <div>
            <label class="field"><span>โน้ต <small>(ไม่บังคับ)</small></span>
              <input name="note" type="text" maxlength="200" placeholder="เช่น ลืมกินยา, นอนน้อย"></label>
          </div>
          <div class="modal-actions bp-save">
            <p class="form-error" id="bpErr" role="alert"></p>
            <button class="btn primary big" type="submit">บันทึก</button>
            <button class="btn ghost big" type="button" data-ax="back">ยกเลิก</button>
          </div>
        </form>
      </div>`;
    document.body.appendChild(el);

    const f = $('#bpForm', el);
    bindT24(f);
    let pdSet = !!rec; // เลือกช่วงเอง (หรือแก้รายการเดิม) → ไม่เปลี่ยนตามเวลา
    let tsSet = false; // ผู้ใช้แก้เวลาเอง
    let dayOk = ''; // วันที่เก่ามากที่ยืนยันแล้ว
    const showPd = () => {
      if (!pdSet && f.ts.value) f.period.value = pickPeriod(f.ts.value);
      const can = new Set([...use().periods, f.period.value, f.ts.value && pickPeriod(f.ts.value), rec && rec.period]);
      $$('[name=period]', f).forEach(i => { i.parentElement.hidden = !can.has(i.value); });
      $('.pd .seg', f).style.setProperty('--n', PERIOD_KEYS.filter(p => can.has(p)).length);
      const day = f.ts.value.slice(0, 10), dup = !rec && day && S.list('bp', day, day).some(r => r.period === f.period.value);
      $('#pdHint', f).hidden = !dup;
      $('#pdHint', f).textContent = dup ? `${day === today() ? 'วันนี้' : 'วันนั้น'}บันทึกช่วง${PERIODS[f.period.value].th}แล้ว บันทึกเพิ่มได้` : '';
    };
    f.ts.addEventListener('change', () => { tsSet = true; showPd(); });
    $$('[name=period]', f).forEach(i => i.addEventListener('change', () => { pdSet = true; showPd(); }));

    if (rec) {
      const a = rec.r1 || rec;
      f.sys.value = a.sys; f.dia.value = a.dia; f.pulse.value = a.pulse ?? '';
      if (rec.r2) {
        f.sys2.value = rec.r2.sys; f.dia2.value = rec.r2.dia; f.pulse2.value = rec.r2.pulse ?? '';
        attachNumberInputs([f.sys2, f.dia2, f.pulse2], { onChange: () => live() });
      }
      f.ts.value = rec.ts; f.note.value = rec.note || ''; f.period.value = rec.period;
      if (oldW) f.weight.value = r1(oldW.value);
      if (oldG) f.glucose.value = oldG.value;
    } else {
      f.ts.value = nowLocal();
    }
    showPd();

    const live = () => {
      const two = f.sys2 && f.sys2.value && f.dia2.value;
      const cur = mergeBP({ sys: num(f.sys.value), dia: num(f.dia.value) }, two ? { sys: num(f.sys2.value), dia: num(f.dia2.value) } : null);
      const st = recStatus(cur);
      const box = $('#liveStatus', el);
      if (!f.sys.value || !f.dia.value) { box.innerHTML = ''; box.className = 'live-status'; return; }
      const t = S.settings().thresholds;
      const msg = { high: anyCrisis(cur) ? `ตั้งแต่ ${CRISIS.sys}/${CRISIS.dia} ขึ้นไป` : `สูงกว่าเกณฑ์ (≥ ${t.sysHigh}/${t.diaHigh})`, low: `ต่ำกว่าเกณฑ์ (< ${t.sysLow}/${t.diaLow})`, normal: 'อยู่ในเกณฑ์ปกติ' }[st];
      box.className = `live-status ${st}`;
      box.innerHTML = `${statusBadge(st, false, anyCrisis(cur))} <span>${msg}</span>${st === 'high' || st === 'low' ? `<small>${anyCrisis(cur) ? 'ค่อยๆ หายใจ' : 'ใจเย็นๆ นะ'} กดบันทึกแล้วจะบอกวิธีดูแล</small>` : ''}`;
    };
    attachNumberInputs([f.sys, f.dia, f.pulse], { onChange: live }); live();
    const liveW = () => {
      const b = bmiOf(kgOf(f.weight.value)), box = $('#bmiLive', f);
      box.hidden = !b; box.innerHTML = b ? bmiChip(b) : '';
    };
    const liveG = () => { $('.glu-ctx', f).hidden = !f.glucose.value; };
    attachNumberInputs([f.weight], { decimal: true, onChange: liveW }); liveW();
    attachNumberInputs([f.glucose], { onChange: liveG }); liveG();
    const h = Number(f.ts.value.slice(11, 13));
    f.context.value = (oldG && oldG.context) || (h >= 5 && h < 9 ? 'fasting' : 'random');
    const vals = () => $$('input:not([type=radio])', f).map(i => i.value).join('|');
    const before = vals();
    $('[data-ax=back]', f).addEventListener('click', () => { if (vals() === before || confirm('ทิ้งค่าที่กรอกไว้?')) el.remove(); });
    if (!rec) (only ? f.weight : f.sys).focus({ preventScroll: true });

    f.addEventListener('submit', async e => {
      e.preventDefault();
      if ($$('.modal-back').length > 1) return; // กดบันทึกซ้ำ → ไม่เปิดป๊อปอัปซ้อน ไม่บันทึกสองรายการ
      const sys = num(f.sys.value), dia = num(f.dia.value), pulse = num(f.pulse.value);
      const err = msg => { $('#bpErr', el).textContent = msg; };
      const w = num(f.weight.value), g = num(f.glucose.value);
      const hasBP = sys != null || dia != null || pulse != null;
      if (!hasBP && w == null && g == null) return err(only ? 'กรอกน้ำหนัก หรือน้ำตาล' : 'กรอกค่าความดัน');
      if (!hasBP && !only) return err('ยังไม่ได้กรอกค่าความดัน');
      if (f.weight.value && (w == null || w < 20 || w > 300)) return err('น้ำหนักควรอยู่ระหว่าง 20–300 กก.');
      if (g != null && (g < 20 || g > 600)) return err('น้ำตาลกรอกได้ 20–600 mg/dL · ถ้าเครื่องขึ้น LO หรือ HI ให้ติดต่อโรงพยาบาลทันที');
      const seenPd = f.period.value;
      if (!rec && !tsSet) { f.ts.value = nowLocal(); showPd(); } // เปิดหน้าค้างไว้นาน → ใช้เวลาที่กดบันทึกจริง
      if (!f.ts.value) return err('กรุณาระบุวันและเวลา');
      if (isFuture(f.ts.value)) return err('วันและเวลาเลยเวลาปัจจุบัน ลองตรวจอีกครั้ง');
      if (hasBP && f.period.value !== seenPd) return err(`ตอนนี้เป็นช่วง${PERIODS[f.period.value].th}แล้ว ตรวจช่วงเวลา แล้วกดบันทึกอีกครั้ง`);
      const day = f.ts.value.slice(0, 10);
      if (day !== dayOk && !(rec && rec.ts.startsWith(day))) { if (!oldOk(day)) return err('แก้วันที่ให้ถูก แล้วกดบันทึกอีกครั้ง'); dayOk = day; }
      /** แก้ไข: เติมค่าใหม่ แก้ค่าเดิม หรือลบช่องออก = เอารายการนั้นออก */
      const editMetric = (old, kind, value, extra = {}) => {
        const keep = old && value === (kind === 'weight' ? num(r1(old.value)) : old.value);
        const patch = { ts: f.ts.value, value: keep ? old.value : value, ...extra };
        if (value == null) { if (old) S.remove('metrics', old.id); }
        else if (!old || !S.update('metrics', old.id, patch)) S.add('metrics', { kind, note: '', ...patch });
      };
      const saveMetrics = () => {
        if (w != null) S.add('metrics', { ts: f.ts.value, kind: 'weight', value: w, note: '' });
        if (g != null) S.add('metrics', { ts: f.ts.value, kind: 'glucose', value: g, context: f.context.value, note: '' });
      };
      if (!hasBP) {
        err(''); saveMetrics(); el.remove();
        const what = [w != null && `น้ำหนัก ${r1(w)} กก.${bmiOf(w) ? ` (${bmiTxt(bmiOf(w))})` : ''}`, g != null && `น้ำตาล ${g}`].filter(Boolean).join(' · ');
        render();
        if (gluDanger(g)) await gluAlert(g);
        else if (g != null && (g < 70 || g > 180)) toast(`บันทึกแล้ว · ${what}`, 'ok'); // ค่าน้ำตาลไม่ปกติ ไม่ขึ้นคำชม
        else cheer('heart', 'บันทึกแล้ว', what);
        return;
      }
      const bad = bpError(sys, dia, pulse);
      if (bad) return err(bad);
      let second = null;
      if (f.sys2 && (f.sys2.value || f.dia2.value || f.pulse2.value)) {
        second = { sys: num(f.sys2.value), dia: num(f.dia2.value), pulse: num(f.pulse2.value) };
        const bad2 = bpError(second.sys, second.dia, second.pulse);
        if (bad2) return err(`ครั้งที่ 2: ${bad2}`);
      }
      err('');
      const data = { ts: f.ts.value, period: f.period.value, ...mergeBP({ sys, dia, pulse }, second), note: f.note.value.trim() };
      if (rec) {
        const ok = S.update('bp', rec.id, data); el.remove();
        if (ok) { editMetric(oldW, 'weight', w); editMetric(oldG, 'glucose', g, { context: f.context.value || (oldG && oldG.context) }); }
        render();
        if (!ok) { toast(GONE, 'warn'); return; }
        toast('แก้ไขเรียบร้อย', 'ok');
        if (gluDanger(g) && !(oldG && oldG.value === g)) await gluAlert(g); // น้ำตาลอันตรายที่เพิ่งกรอก ต้องเตือนเหมือนตอนบันทึกใหม่
        const now = S.get('bp', rec.id);
        if (now && anyCrisis(now)) bpAlert(now, 'high'); // แก้เป็นค่าสูงมาก ต้องเตือนเหมือนตอนบันทึกใหม่
        return;
      }
      const saved = S.add('bp', data);
      el.remove(); // ความดันเก็บแล้ว ปิดก่อน กันกดซ้ำถ้าบันทึกน้ำหนักไม่ได้
      saveMetrics(); render();
      const gBad = gluDanger(g);
      if (gBad) await gluAlert(g); // น้ำตาลอันตราย ต้องเห็นก่อนเรื่องอื่น
      const st = recStatus(saved);
      if (st !== 'normal' || anyCrisis(saved)) bpAlert(saved, st === 'normal' ? 'high' : st);
      else if (gBad) toast('บันทึกความดันแล้ว', 'ok'); // น้ำตาลเพิ่งอันตราย ไม่ขึ้นคำชม
      else if (!dayParty()) {
        cheer('bpGood', 'บันทึกแล้ว เก่งมาก', `<b class="num">${saved.sys}/${saved.dia}</b> ${statusBadge('normal')}`);
      }
    });
  }

  /* ---------- ป๊อปอัปเตือนเมื่อค่าเกินเกณฑ์ ---------- */
  const TEL = '<a href="tel:1669">1669</a>'; // เบอร์ในข้อความ แตะเพื่อโทรได้
  const CRISIS = { sys: 180, dia: 110 }; // ความดันสูงวิกฤต (ค่ามาตรฐานทั่วไป)
  /* น้ำตาลต่ำ < 70 (ต้องรีบแก้) · สูงมาก ≥ 300 mg/dL */
  const gluDanger = g => g != null && (g < 70 || g >= 300);
  function gluAlert(g) {
    return new Promise(resolve => {
      const low = g < 70, box = document.createElement('div');
      box.className = 'modal-back';
      box.innerHTML = `<div class="modal alert glu crisis" role="alertdialog" aria-modal="true" aria-labelledby="gaTitle">
          <div class="al-pal">${Mascot(low ? 'dropLow' : 'dropHigh')}</div>
          <h2 id="gaTitle">${low ? 'น้ำตาลต่ำกว่าปกติ' : 'น้ำตาลสูงกว่าปกติมาก'}</h2>
          <div class="al-val num">${g} <small>mg/dL</small></div>
          ${low ? `<p>ถ้ารู้ตัวดีและกลืนได้ ให้<b>ดื่มน้ำหวานหรือน้ำผลไม้ครึ่งแก้ว</b> แล้ววัดซ้ำใน 15 นาที</p>
            <p class="al-danger">ถ้า<b>ซึม สับสน กลืนไม่ได้ หรือไม่รู้สึกตัว</b> ห้ามป้อนอาหารหรือน้ำ แนะนำให้โทร ${TEL}</p>`
          : `<p>วัดซ้ำอีกครั้ง และ<b>ติดต่อแพทย์หรือโรงพยาบาลวันนี้</b></p>
            <p class="al-danger">ถ้า<b>หายใจหอบ อาเจียน ปวดท้อง ซึม หรือสับสน</b> แนะนำให้โทร ${TEL}</p>`}
          <div class="modal-actions">
            <button type="button" class="btn primary big" data-close="ok">รับทราบ</button></div>
        </div>`;
      document.body.appendChild(box);
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      box.addEventListener('click', e => { if (e.target.closest('[data-close]')) { box.remove(); resolve(); } });
    });
  }
  /* คุยกับคนไข้เหมือนหมอ: ใจเย็นก่อน → ทำอะไรต่อ → เรื่องของคนนี้ → เมื่อไรต้องโทร */
  const LV_ART = { normal: 'bpGood', high: 'bpHigh', crisis: 'bpCrisis', low: 'bpLow' };
  function bpAlert(rec, st) {
    const two = !!rec.r2, crisis = anyCrisis(rec), k = crisis ? 'crisis' : st;
    const highs = S.list('bp', addDays(today(), -6), today()).filter(r => recStatus(r) === 'high').length;
    const T = {
      crisis: ['ค่อยๆ หายใจ นั่งพักก่อนนะ', 'ครั้งนี้ความดันสูงมาก ทำตามนี้ทีละข้อ', ['นั่งพิงหลัง พักสบายๆ 5 นาที', 'วัดซ้ำอีกครั้ง', 'ถ้ายังสูงมาก <b>โปรดติดต่อแพทย์วันนี้</b>']],
      high: ['พักสบายๆ ก่อนนะ', 'ครั้งนี้สูงกว่าเกณฑ์ ความดันขึ้นลงได้ทั้งวัน ค่าครั้งเดียวยังสรุปไม่ได้', ['นั่งพัก หายใจช้าๆ', 'วัดต่อตามเวลาปกติ', highs >= 3 ? `7 วันนี้สูงกว่าเกณฑ์ ${highs} ครั้งแล้ว <b>โปรดติดต่อแพทย์</b>` : 'ถ้าสูงอีกหลายครั้ง ให้หมอช่วยดู']],
      low: ['นั่งพักสักครู่นะ', 'ครั้งนี้ต่ำกว่าเกณฑ์ บางคนเป็นได้โดยไม่มีอาการ', ['ถ้าเวียนหัว ให้นั่งหรือนอนพัก', 'ลุกช้าๆ แล้ววัดซ้ำ', 'ถ้ายังต่ำหรือเวียนหัวบ่อย <b>โปรดติดต่อแพทย์</b>']],
    }[k];
    const own = !crisis && advice().find(a => (a.k === 'meal' || a.k === 'sleep') && a.p >= 40 && (k === 'high' || a.k === 'sleep'));
    const box = document.createElement('div');
    box.className = 'modal-back';
    box.innerHTML = `<div class="modal alert calm ${k}" role="alertdialog" aria-modal="true" aria-labelledby="alTitle">
        <div class="al-pal">${Mascot(LV_ART[k])}</div>
        <h2 id="alTitle">${T[0]}</h2>
        ${two ? bpTwo(rec) : `<div class="bp2 one"><div>${bpWord(rec)}</div></div>`}
        <p>${T[1]}</p>
        <ol class="al-steps">${T[2].map(x => `<li><span>${x}</span></li>`).join('')}</ol>
        ${own ? `<div class="al-own">${Mascot(own.art === 'snack' ? 'apple' : own.art)}<div><b>${own.t}</b><p>${own.s}</p></div></div>` : ''}
        <p class="al-danger">ถ้า<b>${k === 'low' ? 'ซึม สับสน ตัวเย็น เจ็บหน้าอก หรือหมดสติ' : 'เจ็บหน้าอก ปวดหัวรุนแรง แขนขาอ่อนแรง หรือพูดไม่ชัด'}</b> ให้โทร ${TEL} ทันที</p>
        <div class="modal-actions">
          ${crisis ? '<button type="button" class="btn primary big" data-close="again">พัก 5 นาที แล้ววัดซ้ำ</button>' : ''}
          <button type="button" class="btn ${crisis ? 'ghost' : 'primary'} big" data-close="ok">ตกลง</button>
        </div>
      </div>`;
    document.body.appendChild(box);
    if (crisis && navigator.vibrate) navigator.vibrate(200); // สั่นเบาๆ ครั้งเดียว ไม่ให้ตกใจ
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-close]'); if (!b) return;
      box.remove();
      if (b.dataset.close === 'again') askRest(); else if (!crisis) dayParty();
    });
  }

  function metricItem(m) {
    const isW = m.kind === 'weight';
    return `<article class="item metric has-art"><span class="item-art">${Mascot(isW ? 'scale' : 'drop')}</span>
      <div class="item-val num sm">${isW ? r1(m.value) : m.value}<small>${isW ? ' กก.' : ' mg/dL'}</small> <span class="pchip" style="--c:${isW ? '#0e7490' : '#be185d'}">${isW ? 'น้ำหนัก' : 'น้ำตาล'}</span></div>
      <div class="item-body"><div class="item-meta">
        ${fmtDayList(m.ts.slice(0, 10))} · ${timeOf(m.ts)}${m.context ? ` · ${GLU_CTX[m.context]}` : ''}
      </div></div>
      <div class="item-act"><button class="btn danger sm" data-delm="${m.id}">ลบ</button></div>
    </article>`;
  }

  function bpItem(r) {
    const st = recStatus(r);
    return `<article class="item bp has-art ${r.r2 ? 'two ' : ''}${st}">
      <span class="item-art">${Mascot.scene(r.period)}</span>
      ${r.r2 ? bpTwo(r) : `<div class="item-val num">${r.sys}<span class="sl">/</span>${r.dia}</div>`}
      <div class="item-body">
        <div class="item-meta">${periodChip(r.period)} ${fmtDayList(r.ts.slice(0, 10))} · ${timeOf(r.ts)}${r.pulse ? ` · ชีพจร <b>${r.pulse}</b>` : ''}</div>
        ${r.note ? `<div class="item-note">${esc(r.note)}</div>` : ''}
      </div>
      ${statusBadge(st, false, anyCrisis(r))}
      <div class="item-act">
        ${clipBox(r.id)}
        <button class="btn ghost sm" data-edit="${r.id}">แก้ไข</button>
        <button class="btn danger sm" data-del="${r.id}">ลบ</button>
      </div>
    </article>`;
  }

  /* =========================================================
     2. บันทึกการกิน (เมนู + แคลอรี่โดยประมาณ)
     ========================================================= */
  const MEAL_COLORS = { breakfast: '#0284c7', lunch: '#08873d', dinner: '#7c3aed', snack: '#be185d' };
  const MEAL_ART = { breakfast: 'morning', lunch: 'noon', dinner: 'evening', snack: 'snack' };
  const MEAL_KEYS = ['breakfast', 'lunch', 'dinner', 'snack'];
  const mealDraft = { items: [], cat: '', editing: null, text: '', tags: null, ts: '', meal: null };
  const kc = n => Math.round(n).toLocaleString('th-TH');
  const dayKcal = (meals, d) => {
    const ms = meals.filter(m => m.ts.startsWith(d) && m.kcal != null);
    return ms.length ? ms.reduce((a, m) => a + m.kcal, 0) : null;
  };
  /* โซเดียม (มก.): บันทึกเก่าที่ยังไม่มีค่า ใช้ค่าจากตารางตามชื่อเมนู · ไม่รู้ = null */
  const itemNa = it => (it.na != null ? it.na : (FOOD_NA[it.name] != null ? FOOD_NA[it.name] : null));
  /** รวมโซเดียม → { mg, part } · part = มีเมนูที่ไม่รู้ค่า ยอดจริงอาจสูงกว่านี้ · null = ไม่รู้เลย */
  const sumNa = items => {
    const known = items.filter(it => itemNa(it) != null);
    return known.length ? { mg: known.reduce((a, it) => a + itemNa(it) * it.qty, 0), part: known.length < items.length } : null;
  };
  const mealNa = m => sumNa(m.items || []);
  const dayNa = (meals, d) => sumNa(meals.filter(m => m.ts.startsWith(d)).flatMap(m => m.items || []));
  const naNum = n => (n ? `${kc(n.mg)}${n.part ? '+' : ''}` : '–');
  /** "580 แคล / โซเดียม 1,200 มก." */
  const ksTxt = (kcal, n) => `${kc(kcal)} แคล / โซเดียม ${n ? `${naNum(n)} มก.` : 'ไม่ทราบ'}`;
  const foodKs = x => ksTxt(x.kcal, sumNa([{ ...x, qty: 1 }]));
  const dayKsHtml = (k, n) => `<span class="day-kcal">${kc(k)} แคล / <span class="${n && n.mg > NA_LIMIT ? 'na-high' : ''}">โซเดียม ${naNum(n)}${n ? ' มก.' : ''}</span></span>`;

  /* ---------- ค้นหาเมนู: ตรงตัว → ใกล้เคียง (พิมพ์ผิดก็หาเจอ) ---------- */
  /** ตัดวรรณยุกต์ การันต์ ช่องว่าง วงเล็บ ออก เพื่อให้พิมพ์ผิดเล็กน้อยยังเจอ */
  const fnorm = s => String(s).toLowerCase().replace(/[\u0E47-\u0E4C]/g, '').replace(/[\s()\-/.,+]/g, '')
    .replace(/เเ/g, 'แ').replace(/ํา/g, 'ำ').replace(/กระเพ/g, 'กะเพ').replace(/กะเพา(?!ะ)/g, 'กะเพรา'); // กระเพา/กระเพรา → กะเพรา
  const coreName = n => n.replace(/\s*\(.*?\)\s*/g, ' ').trim();
  /** ระยะแก้ไขที่น้อยที่สุดของ q เมื่อเทียบกับช่วงใดๆ ใน t (พิมพ์ตก/เกิน/ผิด 1 ตัว = 1) */
  function subDist(q, t) {
    let prev = new Array(t.length + 1).fill(0);
    for (let i = 1; i <= q.length; i++) {
      const cur = [i];
      for (let j = 1; j <= t.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (q[i - 1] === t[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return Math.min(...prev);
  }
  /** ความยาวของท่อนที่ตรงกันยาวสุด */
  function subLen(q, t) {
    let prev = new Array(t.length + 1).fill(0), best = 0;
    for (let i = 1; i <= q.length; i++) {
      const cur = [0];
      for (let j = 1; j <= t.length; j++) { cur[j] = q[i - 1] === t[j - 1] ? prev[j - 1] + 1 : 0; if (cur[j] > best) best = cur[j]; }
      prev = cur;
    }
    return best;
  }
  function searchFoods(db, raw) {
    const q = fnorm(raw);
    if (!q) return { exact: [], close: [] };
    const exact = [], cand = [];
    db.forEach(x => {
      const i = fnorm(x.name).indexOf(q);
      // ชื่อขึ้นต้นตรง > มีอยู่ในชื่อ > ตรงกับชื่อเรียกอื่น
      if (i >= 0 || x.key.includes(q)) exact.push([x, i === 0 ? 0 : x.keys.includes(q) ? 0.5 : i > 0 ? 1 : 2, x.name.length]);
      else if (q.length >= 3) cand.push([x, Math.min(...x.keys.map(k => subDist(q, k))), x.name.length]);
    });
    const tol = Math.max(1, Math.round(q.length * 0.34));
    const by = (a, b) => a[1] - b[1] || a[2] - b[2];
    cand.sort(by);
    let close = cand.filter(c => c[1] <= tol).map(c => c[0]);
    if (!exact.length && !close.length && q.length >= 5) { // พิมพ์ชื่อยาวกว่าที่มี → หาเมนูที่มีคำเดียวกัน
      const min = Math.max(4, Math.ceil(q.length * 0.5));
      close = cand.map(c => [c[0], -Math.max(...c[0].keys.map(k => { const n = subLen(q, k); return n >= min || (n >= 4 && n === k.length) ? n : 0; })), c[2]]).filter(c => c[1] < 0).sort(by).map(c => c[0]);
    }
    return {
      exact: exact.sort(by).map(e => e[0]),
      close,
      near: cand.filter(c => c[1] <= 1).map(c => c[0]), // ต่างกันแค่ 1 ตัวอักษร
    };
  }

  /** เมนูที่เคยบันทึก (รวมเมนูที่เพิ่มเอง) เรียงจากใช้บ่อยสุด */
  function foodHistory(meal) {
    const cnt = new Map();
    S.list('meals', addDays(today(), -120)).forEach(m => (m.items || []).forEach(it => {
      if (meal && m.meal !== meal) return;
      const c = cnt.get(it.name) || { name: it.name, kcal: it.kcal, salty: !!it.salty, n: 0 };
      c.n++; c.kcal = it.kcal; c.na = itemNa(it); c.edited = !!it.edited;   // ใช้ค่าล่าสุดที่ผู้ใช้กรอก
      cnt.set(it.name, c);
    }));
    return [...cnt.values()].sort((a, b) => b.n - a.n);
  }
  function foodDB() {
    const withKey = x => {
      const keys = [fnorm(coreName(x.name)), ...`${x.alias || ''} ${FOOD_ALSO[x.name] || ''}`.split(' ').filter(Boolean).map(fnorm)];
      return { ...x, keys, key: [fnorm(x.name), ...keys.slice(1)].join('|') };
    };
    const hist = foodHistory();
    const mine = new Map(hist.filter(h => h.edited).map(h => [h.name, h]));
    const base = FOODS.map(([name, kcal, cat, salty, alias]) =>
      {
      const my = mine.get(name), na = my ? my.na : FOOD_NA[name];
      return withKey({ name, kcal: my ? my.kcal : kcal, na, cat, alias, ...foodFlags(name, salty || na >= 800), ...(my ? { edited: true } : {}) });
    });
    const known = new Set(base.map(f => f.name));
    return base.concat(hist.filter(h => !known.has(h.name)).map(h => withKey({ ...h, cat: 'mine' })));
  }

  function askOwnFood(name = '') {
    return new Promise(resolve => {
      const box = document.createElement('div');
      box.className = 'modal-back';
      box.innerHTML = `<form class="modal own-food" role="dialog" aria-modal="true" aria-labelledby="ofTitle" novalidate>
          <h2 id="ofTitle">เพิ่มเมนูเอง</h2>
          <label class="field"><span>ชื่อเมนู</span><input name="fname" type="text" maxlength="60" placeholder="เช่น แกงฮังเล"></label>
          <label class="field"><span>แคลอรี่ <small>(ถ้าไม่รู้ เว้นว่างได้)</small></span>
            <input name="kcal" type="text" inputmode="numeric" pattern="[0-9]*" placeholder="เช่น 400"></label>
          <label class="field"><span>โซเดียม มก. <small>(ถ้าไม่รู้ เว้นว่างได้)</small></span>
            <input name="na" type="text" inputmode="numeric" pattern="[0-9]*" placeholder="เช่น 900"></label>
          <p class="form-error" role="alert"></p>
          <div class="modal-actions">
            <button class="btn primary big" type="submit">เพิ่ม</button>
            <button class="btn ghost big" type="button" data-x>ยกเลิก</button>
          </div></form>`;
      document.body.appendChild(box);
      const f = $('form', box);
      f.fname.value = name;
      setTimeout(() => (name ? f.kcal : f.fname).focus(), 50);
      const done = v => { box.remove(); resolve(v); };
      box.addEventListener('click', e => { if (e.target === box || e.target.closest('[data-x]')) done(null); });
      f.addEventListener('submit', e => {
        e.preventDefault();
        const n = f.fname.value.trim(), k = f.kcal.value.replace(/\D/g, '');
        if (!n) { $('.form-error', f).textContent = 'พิมพ์ชื่อเมนู'; return; }
        const kcal = k === '' ? 0 : Number(k);
        if (kcal > 3000) { $('.form-error', f).textContent = 'แคลอรี่ควรไม่เกิน 3,000'; return; }
        const ns = f.na.value.replace(/\D/g, ''), na = ns === '' ? null : Number(ns);
        if (na > 10000) { $('.form-error', f).textContent = 'โซเดียมควรไม่เกิน 10,000 มก.'; return; }
        done({ name: n, kcal, na, salty: na >= 800 });
      });
    });
  }

  function showPhoto(url) {
    const box = document.createElement('div');
    box.className = 'modal-back photo-view';
    box.innerHTML = `<div class="pv-wrap"><img src="${url}" alt="รูปอาหาร"><button class="btn primary big" type="button">ปิด</button></div>`;
    document.body.appendChild(box);
    box.addEventListener('click', () => box.remove());
  }

  /* ---------- คลิปวัดความดัน: คนไข้แนบเอง ดูจากเครื่องนี้ ---------- */
  let clipFor = null, clipBusy = null; // รายการที่กำลังเลือกไฟล์ · กำลังเก็บ
  const clipIn = document.createElement('input');
  Object.assign(clipIn, { type: 'file', accept: 'video/*', hidden: true, id: 'clipIn' });
  document.body.appendChild(clipIn);
  const clipBtn = id => (clipBusy === id ? '<button type="button" class="btn ghost sm" disabled>กำลังเก็บ…</button>'
    : Clips.has(id) ? `<button type="button" class="btn primary sm" data-clip="${id}">▶ ดูคลิป</button>`
      : `<button type="button" class="btn ghost sm" data-clipadd="${id}">แนบคลิป</button>`);
  const clipBox = id => `<span class="clip-box" data-clipbox="${id}">${clipBtn(id)}</span>`;
  const clipMark = list => { const on = list.some(r => Clips.has(r.id)); return `<span class="dr-m clip-mark" data-clipmark="${list.map(r => r.id).join(' ')}" ${on ? '' : 'hidden'}>▶ มีคลิป</span>`; };
  const drawClips = () => {
    $$('[data-clipbox]').forEach(x => { x.innerHTML = clipBtn(x.dataset.clipbox); });
    $$('[data-clipmark]').forEach(x => { x.hidden = !x.dataset.clipmark.split(' ').some(Clips.has); });
  };
  Clips.ready.then(drawClips);
  const dropClip = id => { if (Clips.has(id)) Clips.del(id).then(drawClips).catch(() => {}); };
  /** ปุ่มแนบ/ดูคลิปในรายการผลวัด → true = จัดการแล้ว */
  const onClip = b => {
    if (b.dataset.clipadd) {
      if (clipBusy) { toast('รอคลิปก่อนหน้าเก็บเสร็จก่อน', 'warn'); return true; }
      clipFor = b.dataset.clipadd; clipIn.value = ''; clipIn.click(); return true;
    }
    if (b.dataset.clip) { showClip(b.dataset.clip); return true; }
    return false;
  };
  clipIn.addEventListener('change', async () => {
    const file = clipIn.files[0], id = clipFor;
    if (!file || !id || clipBusy) return;
    clipBusy = id; drawClips();
    let say = '';
    try {
      await Clips.add(id, file);
      if (!S.get('bp', id)) { await Clips.del(id); say = 'ผลวัดนี้ถูกลบไปแล้ว'; } // ผลวัดถูกลบไปแล้วระหว่างเก็บ
    } catch (e) { say = (e && e.say) || 'เก็บคลิปไม่ได้ ลองอีกครั้ง'; }
    clipBusy = null; clipIn.value = ''; drawClips();
    toast(say || 'แนบคลิปแล้ว เก็บไว้ในเครื่องนี้', say ? 'warn' : 'ok');
  });
  async function showClip(id) {
    const r = S.get('bp', id), blob = r && await Clips.get(id).catch(() => null);
    if (!blob) { toast('ไม่พบคลิปในเครื่องนี้', 'warn'); return; }
    if ($('.modal-back')) return;
    const url = URL.createObjectURL(blob), box = document.createElement('div');
    box.className = 'modal-back clip-view';
    box.innerHTML = `<div class="cv" role="dialog" aria-modal="true" aria-label="คลิปวัดความดัน">
        <div class="cv-top"><b class="num">${readings(r).map(x => `${x.sys}/${x.dia}`).join(' · ')}</b><span>${PERIODS[r.period].th} ${fmtDayList(r.ts.slice(0, 10))} · ${timeOf(r.ts)} น.</span></div>
        <video src="${url}" controls autoplay playsinline></video>
        <div class="cv-act"><button type="button" class="btn ghost big" data-clipdel>ลบคลิป</button><button type="button" class="btn primary big" data-ax="back">ปิด</button></div>
      </div>`;
    document.body.appendChild(box);
    const v = $('video', box), close = () => { v.pause(); box.remove(); URL.revokeObjectURL(url); };
    v.addEventListener('error', () => toast('เครื่องนี้เปิดคลิปไม่ได้', 'warn'));
    $('[data-ax=back]', box).focus({ preventScroll: true });
    box.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.ax) { close(); return; }
      if (!confirm('ลบคลิปนี้? ผลวัดยังอยู่')) return;
      try { await Clips.del(id); close(); drawClips(); toast('ลบคลิปแล้ว', 'ok'); } catch { toast('ลบไม่ได้ ลองอีกครั้ง', 'warn'); }
    });
  }

  function fillThumbs(root) {
    $$('img[data-ph]', root).forEach(async img => {
      const u = await Photos.url(img.dataset.ph);
      if (u) img.src = u; else img.closest('.m-thumb').remove();
    });
  }

  /* จำนวนอ่านแบบคนพูด: ครึ่งจาน · 1 จาน · 1 จานครึ่ง · 2 จาน (หน่วยดูจากชื่อเมนู เช่น "ส้ม (1 ผล)" → ผล) */
  const PORTION = /\s*\((?:(\d+)\s*|(ครึ่ง))([^)\d\s][^)\d]*)\)/;
  const portion = name => {
    const m = PORTION.exec(name);
    if (m && !/^(อย่าง|คน|ถาด)/.test(m[3])) return { base: m[2] ? 0.5 : Number(m[1]), unit: m[3].trim(), name: name.replace(m[0], '').trim() };
    const f = FOODS.find(x => x[0] === name), cat = f && f[2];
    const unit = cat === 'drink' ? 'แก้ว'
      : (UNITS.find(([re]) => re.test(name)) || [])[1] || (['rice', 'noodle', 'dish', 'west', 'jpkr', 'asia'].includes(cat) ? 'จาน' : 'ที่');
    return { base: 1, unit, name };
  };
  const UNITS = [
    [/^ข้าวต้มมัด/, 'มัด'], [/^ไอศกรีมโคน/, 'โคน'], [/^บะจ่าง/, 'ลูก'],
    [/^(บัวลอย|กล้วยบวชชี|เต้าฮวย|บิงซู|พุดดิ้ง|เยลลี่|ซีเรียล|กราโนล่า|ข้าวโพดหวานถ้วย)/, 'ถ้วย'],
    [/เบอร์เกอร์|บิ๊กแมค|แซนด์วิช|ฮอทดอก|เคบับ|วาฟเฟิล|ครัวซองต์|บราวนี่|ทาร์ต|เอแคลร์|มัฟฟิน|เปี๊ยะ$|เค้ก/, 'ชิ้น'],
    [/^(ข้าวต้ม|โจ๊ก|ก๋วยเตี๋ยว(?!แห้ง|คั่ว|หลอด)|บะหมี่.*น้ำ|เย็นตาโฟ|เกาเหลา|ก๋วยจั๊บ|สุกี้น้ำ|แกง|ต้ม|ซุป|ราเม|รามยอน|อุด้ง|โซบะ|เฝอ|บะกุ๊ดเต๋)/, 'ชาม'],
  ];
  const nTxt = (n, unit) => { const w = Math.floor(n); return n === w ? `${w} ${unit}` : w ? `${w} ${unit}ครึ่ง` : `ครึ่ง${unit}`; };
  /** q = จำนวนเท่าของ 1 ที่ในตาราง · n = จำนวนจริงตามหน่วย (เช่น 3 ชิ้น) */
  const qtyTxt = (name, q) => {
    const { base, unit } = portion(name), n = Math.round(base * q * 2) / 2;
    return base === 0.5 && q % 1 ? nTxt(q, 'ที่') : nTxt(n, unit); // บันทึกเก่าที่เลือกครึ่งของครึ่งผล
  };
  /** กดเพิ่ม/ลดทีละเท่าไร: จานละครึ่ง · ของเป็นชิ้นทีละ 1 · ของเม็ดเล็ก (10 ผล) ทีละ 5 */
  const qtyStep = base => (base >= 10 ? 5 : base > 1 ? 1 : 0.5);
  const qtyAdd = (it, dir) => {
    const { base } = portion(it.name), st = qtyStep(base), n = Math.round(base * it.qty * 2) / 2 + dir * st;
    return Math.max(st, Math.min(base * 10, n)) / base;
  };
  const qtyPicks = name => {
    const { base } = portion(name), half = Math.ceil(base / 2);
    return (base > 1 ? [1, half, base, base + half, base * 2] : [0.5, 1, 1.5, 2, 3]).filter((n, i, a) => a.indexOf(n) === i).map(n => n / base);
  };
  const itemsText = m => (m.items || []).map(it => (it.qty === 1 ? esc(it.name) : `${esc(portion(it.name).name)} ${esc(qtyTxt(it.name, it.qty))}`)).join(', ');
  /** ข้อความสรุปมื้อ: เมนู · โน้ต (แคล) */
  const mealLine = (m, withTags = true) => {
    const what = [itemsText(m), esc(m.text)].filter(Boolean).join(' · ') || (m.photo ? 'มีรูป ไม่ได้ระบุเมนู' : '–');
    return `${what}${m.kcal != null ? ` <small class="mk">(${ksTxt(m.kcal, mealNa(m))})</small>` : ''}${withTags && m.tags.length ? ` ${m.tags.map(t => `<span class="tag-chip ${t}">${TAGS[t]}</span>`).join(' ')}` : ''}`;
  };

  const FLAG_TH = { salty: 'เค็ม', sweet: 'หวาน', oily: 'มัน', spicy: 'เผ็ด' };
  const flagTxt = x => {
    const fl = x.sweet === undefined ? foodFlags(x.name, x.salty) : x;
    const t = Object.keys(FLAG_TH).filter(k => fl[k]).map(k => FLAG_TH[k]);
    return t.length ? ` · ${t.join(' ')}` : '';
  };

  /** แก้แคลอรี่และโซเดียมต่อ 1 ที่ (เช่น ดูจากฉลาก) → { kcal, na } */
  function askKcal(it) {
    return new Promise(resolve => {
      const box = document.createElement('div');
      box.className = 'modal-back';
      box.innerHTML = `<form class="modal own-food" role="dialog" aria-modal="true" aria-labelledby="akTitle" novalidate>
          <h2 id="akTitle">แก้แคลอรี่ / โซเดียม</h2>
          <p class="pk-sub">${esc(it.name)}</p>
          <label class="field"><span>แคลอรี่ต่อ ${esc(qtyTxt(it.name, 1))} <small>(ดูจากฉลากได้)</small></span>
            <input name="kcal" type="text" inputmode="numeric" pattern="[0-9]*" value="${Math.round(it.kcal)}"></label>
          <label class="field"><span>โซเดียมต่อ ${esc(qtyTxt(it.name, 1))} มก. <small>(ไม่รู้ เว้นว่างได้)</small></span>
            <input name="na" type="text" inputmode="numeric" pattern="[0-9]*" value="${itemNa(it) != null ? Math.round(itemNa(it)) : ''}"></label>
          <p class="form-error" role="alert"></p>
          <div class="modal-actions">
            <button class="btn primary big" type="submit">ตกลง</button>
            <button class="btn ghost big" type="button" data-x>ยกเลิก</button>
          </div></form>`;
      document.body.appendChild(box);
      const f = $('form', box);
      setTimeout(() => { f.kcal.focus(); f.kcal.select(); }, 50);
      const done = v => { box.remove(); resolve(v); };
      box.addEventListener('click', e => { if (e.target === box || e.target.closest('[data-x]')) done(null); });
      f.addEventListener('submit', e => {
        e.preventDefault();
        const k = f.kcal.value.replace(/\D/g, '');
        if (k === '' || Number(k) > 3000) { $('.form-error', f).textContent = 'แคลอรี่ ใส่ตัวเลข 0–3,000'; return; }
        const ns = f.na.value.replace(/\D/g, '');
        if (Number(ns) > 10000) { $('.form-error', f).textContent = 'โซเดียมควรไม่เกิน 10,000 มก.'; return; }
        done({ kcal: Number(k), na: ns === '' ? null : Number(ns) });
      });
    });
  }

  /** มิเตอร์โซเดียมของวันนี้ เทียบกับปริมาณที่แนะนำต่อวัน */
  const naMeter = n => {
    const p = n.mg / NA_LIMIT, lv = p > 1 ? 'bad' : p >= 0.75 ? 'warn' : 'ok';
    const msg = { ok: 'ยังไม่เกินที่แนะนำต่อวัน', warn: 'ใกล้ครบแล้ว มื้อต่อไปเลือกรสอ่อน', bad: 'เกินแล้ว มื้อต่อไปลดเค็ม' }[lv];
    return `<div class="na-meter ${lv}">${Mascot('salt')}<div><b>โซเดียม ${naNum(n)} จาก ${kc(NA_LIMIT)} มก.</b>
      <div class="nm-bar"><i style="width:${Math.min(100, Math.round(p * 100))}%"></i></div><small>${msg}</small></div></div>`;
  };

  let mealAll = false; // รายการย้อนหลัง: ปกติแสดงวันล่าสุดวันเดียว
  function resetDraft() {
    const D = mealDraft;
    Object.assign(D, { items: [], editing: null, text: '', tags: null, ts: '', meal: null });
  }

  function viewMeals(el) {
    const D = mealDraft;
    if (D.editing && !S.get('meals', D.editing)) resetDraft();
    const editRec = D.editing ? S.get('meals', D.editing) : null;
    const meals7From = addDays(today(), -6);
    const todayK = dayKcal(S.list('meals', today(), today()), today());
    const todayN = dayNa(S.list('meals', today(), today()), today());
    el.innerHTML = `
      ${editRec ? '' : `<div id="needBox">${needCard()}</div>`}
      <section class="card">
        <div class="card-head">
          <h1>${editRec ? 'แก้ไขมื้ออาหาร' : 'บันทึกการกิน'}</h1>
          ${editRec ? '' : todayK != null ? `<span class="head-chip">วันนี้ <b class="num">${kc(todayK)}</b> แคล</span>` : S.list('meals', today(), today()).length ? '<span class="head-chip">วันนี้จดแล้ว</span>' : ''}
        </div>
        ${!editRec && todayN ? naMeter(todayN) : ''}
        <form id="mealForm" novalidate>
          <div class="meal-pills" role="list" aria-label="มื้อที่บันทึกวันนี้" id="mealPills"></div>
          <div class="food-pick">
            <div id="picked" class="picked"></div>
            <input type="search" id="foodQ" class="food-q" placeholder="ค้นหาเมนู เช่น ข้าวผัด" autocomplete="off" enterkeyhint="search" aria-label="ค้นหาเมนู">
            <div id="foodRes" class="food-res-wrap"></div>
            <div class="fp-more">
              <button type="button" class="btn ghost" id="catBtn" aria-expanded="${!!D.cat}">หมวดอาหาร</button>
              <button type="button" class="btn ghost" id="addOwn">+ เพิ่มเอง</button>
            </div>
            <div class="cat-row" role="group" aria-label="หมวดอาหาร" ${D.cat ? '' : 'hidden'}>
              <button type="button" data-cat="">แนะนำ</button>
              ${Object.entries(FOOD_CATS).map(([k, v]) => `<button type="button" data-cat="${k}">${v}</button>`).join('')}
            </div>
          </div>

          <details class="meal-more" ${editRec || D.text || D.ts ? 'open' : ''}>
          <summary><b>เพิ่มเติม</b><small id="mmNow"></small></summary>
          <fieldset class="tags"><legend>รสชาติ <small>(เลือกได้หลายอัน)</small></legend>
            ${Object.entries(TAGS).map(([k, v]) => `<label class="tag ${k}"><input type="checkbox" name="tags" value="${k}"><span>${v}</span></label>`).join('')}
          </fieldset>
          ${tsField}
          <div>
            <label class="field"><span>โน้ต <small>(ไม่บังคับ)</small></span><input name="text" type="text" maxlength="200" placeholder="เช่น กินครึ่งจาน"></label>
          </div>
          <p class="hint">ตัวเลขเป็นค่าประมาณ แตะเพื่อแก้ได้ · โซเดียมไม่ควรเกิน ${kc(NA_LIMIT)} มก./วัน หรือตามที่หมอสั่ง</p>
          </details>
          <p class="form-error" role="alert"></p>
          <div class="actions">
            <button class="btn primary big" type="submit" id="mSave">${editRec ? 'บันทึกการแก้ไข' : 'บันทึก'}</button>
            ${editRec ? '<button class="btn ghost" type="button" id="mCancel">ยกเลิก</button>' : ''}
          </div>
        </form>
      </section>
      <h2 class="dy-title">7 วันล่าสุด</h2><div id="mealList" class="dy-list"></div>`;

    $('#needBox', el)?.addEventListener('change', e => {
      S.setSettings({ act: e.target.value });
      e.currentTarget.innerHTML = needCard(); $('.need-more', el).open = true; $('#enAct', el).focus({ preventScroll: true });
    });
    const f = $('#mealForm', el);
    bindT24(f);
    f.ts.value = D.ts || nowLocal();
    f.text.value = D.text || '';
    (D.tags || []).forEach(t => { const i = $(`input[name=tags][value=${t}]`, f); if (i) i.checked = true; });
    const db = foodDB();
    const byName = new Map(db.map(x => [x.name, x]));
    let shown = [];
    D.meal = editRec ? editRec.meal : suggestMeal(f.ts.value); // ใช้แนะนำเมนูเท่านั้น มื้อจริงเลือกตอนบันทึก
    const todayMeals = S.list('meals', today(), today());
    const drawPills = () => {
      $('#mealPills', el).innerHTML = MEAL_KEYS.map(k => {
        const ms = todayMeals.filter(m => m.meal === k && m.id !== D.editing);
        const kk = ms.reduce((a, m) => a + (m.kcal || 0), 0);
        return `<div role="listitem" class="mpill ${ms.length ? 'done' : ''}" style="--c:${MEAL_COLORS[k]}">
          ${Mascot.scene(MEAL_ART[k])}<span class="mp-t"><b>${MEALS[k].replace('มื้อ', '')}</b>${ms.length ? `<small>${kk ? `${kc(kk)} แคล` : 'จดแล้ว'}</small>` : ''}</span></div>`;
      }).join('');
    };

    const total = () => D.items.reduce((a, it) => a + it.kcal * it.qty, 0);
    const drawPicked = () => {
      $('#picked', el).innerHTML = D.items.length ? D.items.map((it, i) => `
        <div class="pk-item">
          <span class="pk-name">${esc(portion(it.name).name)}<button type="button" class="pk-kcal" data-kc="${i}" aria-label="แก้แคลอรี่และโซเดียม ${esc(it.name)}">${ksTxt(it.kcal * it.qty, sumNa([it]))} ✎</button></span>
          <span class="qty" role="group" aria-label="จำนวน">
            <button type="button" data-q="${i}" data-d="-1" aria-label="ลดจำนวน" ${qtyAdd(it, -1) >= it.qty ? 'disabled' : ''}>−</button>
            <button type="button" class="qty-v" data-qp="${i}" aria-label="จำนวน ${esc(qtyTxt(it.name, it.qty))} แตะเพื่อเลือก">${esc(qtyTxt(it.name, it.qty))}</button>
            <button type="button" data-q="${i}" data-d="1" aria-label="เพิ่มจำนวน">+</button>
          </span>
          <button type="button" class="pk-x" data-rm="${i}" aria-label="ลบ ${esc(it.name)}">ลบ</button>
        </div>`).join('') + `<div class="pk-total"><span>รวมประมาณ</span> <span class="pt-v"><b class="num">${kc(total())}</b> แคล</span> <span class="pt-v">/ โซเดียม <b class="num">${naNum(sumNa(D.items))}</b> มก.</span>
        ${D.items.some(it => itemNa(it) == null) ? '<small class="pt-note">มีเมนูที่ไม่ทราบโซเดียม ยอดจริงอาจสูงกว่านี้</small>' : ''}</div>` : '';
    };
    const drawMore = () => {
      const tg = $$('input[name=tags]:checked', f).map(i => TAGS[i.value]);
      $('#mmNow', el).textContent = [f.ts.value && `${f.ts.value.startsWith(today()) ? '' : `${fmtDay(f.ts.value.slice(0, 10), { year: undefined })} `}${timeOf(f.ts.value)} น.`, ...tg].filter(Boolean).join(' · ');
    };
    const opts = (list, from = 0, short = false) => list.map((x, i) => `
      <button type="button" class="food-opt" data-f="${from + i}">${esc(x.name)}<small>${short ? `${kc(x.kcal)} แคล${foodFlags(x.name, x.salty).salty ? ' · เค็ม' : ''}` : foodKs(x)}</small>${!short && flagTxt(x) ? `<small class="fo-fl">${flagTxt(x).slice(3)}</small>` : ''}</button>`).join('');
    const drawRes = () => {
      const raw = $('#foodQ', el).value.trim();
      const box = $('#foodRes', el);
      $$('[data-cat]', el).forEach(b => b.classList.toggle('on', !raw && b.dataset.cat === D.cat));
      if (raw) {
        const { exact, close, near } = searchFoods(db, raw);
        if (exact.length) {
          const ex = exact.slice(0, 12), cl = exact.length < 4 && fnorm(raw).length >= 6 ? near.slice(0, 4) : [];
          shown = ex.concat(cl);
          box.innerHTML = `<div class="food-res">${opts(ex)}</div>
            ${cl.length ? `<p class="res-sub">เมนูชื่อใกล้เคียง</p><div class="food-res">${opts(cl, ex.length)}</div>` : ''}`;
        } else if (close.length) {
          shown = close.slice(0, 6);
          box.innerHTML = `<div class="dym" role="status">
              <p>ไม่พบ “<b>${esc(raw)}</b>” · หมายถึงเมนูนี้ใช่ไหม?</p>
              <button type="button" class="food-opt dym-top" data-f="0">${esc(shown[0].name)}<small>${foodKs(shown[0])} · แตะเพื่อเลือก</small></button>
              ${shown.length > 1 ? `<p class="res-sub">หรือ</p><div class="food-res">${opts(shown.slice(1), 1)}</div>` : ''}
              <button type="button" class="btn ghost dym-own" data-own>ไม่ใช่ · เพิ่ม “${esc(raw)}” เป็นเมนูใหม่</button>
            </div>`;
        } else {
          shown = [];
          box.innerHTML = `<div class="dym"><p>ไม่พบเมนู “<b>${esc(raw)}</b>”</p>
            <button type="button" class="btn primary dym-own" data-own>+ เพิ่ม “${esc(raw)}” เป็นเมนูใหม่</button></div>`;
        }
        return;
      }
      if (D.cat) { shown = db.filter(x => x.cat === D.cat); box.innerHTML = `<div class="food-res">${opts(shown)}</div>`; return; }
      // แนะนำ: ที่เคยกินมื้อนี้บ่อย → เติมด้วยเมนูยอดนิยมของมื้อนี้
      const names = [...foodHistory(D.meal).map(h => h.name), ...FOOD_POP[D.meal]].filter((n, i, a) => a.indexOf(n) === i);
      shown = names.map(n => byName.get(n)).filter(Boolean).slice(0, 6);
      const mine = foodHistory(D.meal).length;
      box.innerHTML = `<p class="res-sub">${mine ? 'กินบ่อย' : 'เมนูแนะนำ'}</p><div class="food-res few">${opts(shown, 0, true)}</div>`;
    };
    const addFood = x => {
      const ex = D.items.find(it => it.name === x.name);
      if (ex) ex.qty = Math.min(10, ex.qty + 1);
      else D.items.push({ name: x.name, kcal: x.kcal, na: itemNa(x), qty: 1, ...(x.salty ? { salty: true } : {}), ...(x.edited ? { edited: true } : {}) });
      const fl = x.sweet === undefined ? foodFlags(x.name, x.salty) : x;
      const auto = Object.keys(TAGS).filter(t => fl[t]);
      auto.forEach(t => { const i = $(`input[name=tags][value=${t}]`, f); if (i) i.checked = true; });
      if (auto.length) D.tags = $$('input[name=tags]:checked', f).map(i => i.value);
      drawPicked(); drawMore();
    };
    /** เพิ่มเมนูเอง: ถ้าชื่อคล้ายเมนูที่มีอยู่ ถามก่อนว่าหมายถึงอันนั้นไหม */
    const addOwn = async name => {
      const x = await askOwnFood(name); if (!x) return;
      const { exact, close } = searchFoods(db, x.name);
      const same = exact.find(e => fnorm(coreName(e.name)) === fnorm(coreName(x.name)));
      const sug = same ? [same] : close.slice(0, 3);
      if (sug.length) {
        const k = await choose({
          title: 'หมายถึงเมนูนี้ไหม?',
          sub: `คุณพิมพ์ “${esc(x.name)}”`,
          options: sug.map((s, i) => ({ k: `s${i}`, label: esc(s.name), hint: foodKs(s) }))
            .concat([{ k: 'own', label: `ใช้ “${esc(x.name)}” ตามที่พิมพ์`, hint: x.kcal ? foodKs(x) : 'ไม่ระบุแคลอรี่', color: '#64748b' }]),
          suggested: 's0', sugTag: 'ใกล้เคียงที่สุด',
        });
        if (!k) return;
        addFood(k === 'own' ? x : sug[Number(k.slice(1))]);
      } else addFood(x);
      $('#foodQ', el).value = ''; drawRes();
    };
    drawPills(); drawPicked(); drawRes(); drawMore();
    $('#catBtn', el).addEventListener('click', e => {
      const row = $('.cat-row', el); row.hidden = !row.hidden; e.currentTarget.setAttribute('aria-expanded', String(!row.hidden));
      if (row.hidden && D.cat) { D.cat = ''; drawRes(); }
    });
    f.addEventListener('change', drawMore);

    $('#foodQ', el).addEventListener('input', drawRes);
    $('#foodQ', el).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
    el.querySelector('.cat-row').addEventListener('click', e => {
      const b = e.target.closest('[data-cat]'); if (!b) return;
      D.cat = b.dataset.cat; $('#foodQ', el).value = ''; drawRes();
      $('#foodQ', el).scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    $('#foodRes', el).addEventListener('click', e => {
      if (e.target.closest('[data-own]')) { addOwn($('#foodQ', el).value.trim()); return; }
      const b = e.target.closest('[data-f]'); if (!b) return;
      addFood(shown[Number(b.dataset.f)]);
      if ($('#foodQ', el).value) { $('#foodQ', el).value = ''; drawRes(); }
    });
    $('#picked', el).addEventListener('click', e => {
      const kcb = e.target.closest('[data-kc]');
      if (kcb) {
        const it = D.items[kcb.dataset.kc];
        askKcal(it).then(v => { if (v) { it.kcal = v.kcal; it.na = v.na; it.edited = true; drawPicked(); } });
        return;
      }
      const qp = e.target.closest('[data-qp]');
      if (qp) {
        const it = D.items[qp.dataset.qp];
        choose({
          title: 'กินไปเท่าไร?', sub: esc(portion(it.name).name), suggested: String(it.qty), sugTag: 'ที่เลือกไว้',
          options: qtyPicks(it.name).map(n => ({ k: String(n), label: esc(qtyTxt(it.name, n)), hint: ksTxt(it.kcal * n, sumNa([{ ...it, qty: n }])) })),
        }).then(v => { if (v) { it.qty = Number(v); drawPicked(); } });
        return;
      }
      const q = e.target.closest('[data-q]'), rm = e.target.closest('[data-rm]');
      if (q) { const it = D.items[q.dataset.q]; it.qty = qtyAdd(it, Number(q.dataset.d)); drawPicked(); }
      if (rm) { D.items.splice(Number(rm.dataset.rm), 1); drawPicked(); }
    });
    $('#addOwn', el).addEventListener('click', () => addOwn(''));

    if (editRec) $('#mCancel', el).addEventListener('click', () => { resetDraft(); render(); });

    f.addEventListener('submit', async e => {
      e.preventDefault();
      if ($('.modal-back')) return; // กดบันทึกซ้ำ
      const text = f.text.value.trim();
      const tags = $$('input[name=tags]:checked', f).map(i => i.value);
      if (!D.items.length && !text && !tags.length && !(editRec && editRec.photo)) {
        $('.form-error', f).textContent = 'เลือกอาหารก่อน แล้วกดบันทึก'; return;
      }
      $('.form-error', f).textContent = '';
      const ts = D.ts || nowLocal();
      if (isFuture(ts)) { $('.form-error', f).textContent = 'วันและเวลาเลยเวลาปัจจุบัน ลองตรวจอีกครั้ง'; return; }
      const meal = await choose({
        title: 'มื้อไหน?', sub: D.items.length ? ksTxt(Math.round(total()), sumNa(D.items)) : '',
        options: MEAL_KEYS.map(k => ({ k, label: MEALS[k], color: MEAL_COLORS[k], art: Mascot.scene(MEAL_ART[k]) })),
        suggested: editRec ? editRec.meal : suggestMeal(ts), sugTag: editRec ? 'มื้อเดิม' : 'ตามเวลา',
      });
      if (!meal) return;
      const id = editRec ? editRec.id : S.uid();
      const items = D.items.map(it => ({ ...it, na: itemNa(it) })), sum = Math.round(total());
      // รูปเก่า (ก่อน v1.7.3) ยังเก็บไว้ดูได้ ไม่มีการเพิ่มรูปใหม่แล้ว
      const rec = { ts, meal, text, tags, items, kcal: items.length ? sum : null, photo: !!(editRec && editRec.photo) };
      if (editRec && !S.update('meals', id, rec)) { resetDraft(); render(); toast(GONE, 'warn'); return; }
      if (!editRec) S.add('meals', { id, ...rec });
      const wasEdit = !!editRec;
      resetDraft();
      const ks = items.length ? ksTxt(sum, sumNa(items)) : '';
      if (wasEdit) toast(`แก้ไขแล้ว${ks ? ` · ${ks}` : ''}`, 'ok');
      else cheer('apple', `บันทึก${MEALS[meal]}แล้ว`, ks);
      render();
    });
    // เก็บข้อความที่พิมพ์ไว้ ถ้าเปลี่ยนหน้าแล้วกลับมา
    f.text.addEventListener('input', () => { D.text = f.text.value; });
    f.ts.addEventListener('change', () => { D.ts = f.ts.value; });
    f.addEventListener('change', e => { if (e.target.name === 'tags') D.tags = $$('input[name=tags]:checked', f).map(i => i.value); });

    const meals = S.list('meals', meals7From, today());
    const byDay = daysBetween(meals7From, today()).reverse().map(d => [d, meals.filter(m => m.ts.startsWith(d))]).filter(([, ms]) => ms.length);
    const drawMeals = () => { $('#mealList', el).innerHTML = byDay.length ? byDay.slice(0, mealAll ? 7 : 1).map(([d, ms]) => {
      const k = dayKcal(ms, d);
      const n = dayNa(ms, d), over = n && n.mg > NA_LIMIT;
      return `<article class="dy-card">${dayHead(d, over ? ['bad', 'โซเดียมสูง'] : ['none', `${ms.length} มื้อ`], 'ml')}
        ${k != null ? `<div class="dy-sum"><div><small>กินไป</small><b class="num">${kc(k)}</b> แคล</div><div class="${over ? 'over' : ''}"><small>โซเดียม</small><b class="num">${naNum(n)}</b>${n ? ' มก.' : ''}</div></div>` : ''}
        <div class="dy-items">${ms.map(m => `<article class="item meal ${m.id === D.editing ? 'editing' : ''}">
          ${m.photo ? `<button type="button" class="m-thumb" data-view="${m.id}" aria-label="ดูรูป"><img data-ph="${m.id}" alt=""></button>` : ''}
          <div class="item-body">
            <div class="item-meta"><span class="pchip" style="--c:${MEAL_COLORS[m.meal]}">${MEALS[m.meal]}</span> ${timeOf(m.ts)}${m.kcal != null ? ` <b class="kcal">${ksTxt(m.kcal, mealNa(m))}</b>` : ''} ${m.tags.map(t => `<span class="tag-chip ${t}">${TAGS[t]}</span>`).join('')}</div>
            ${m.items && m.items.length ? `<div class="item-note">${itemsText(m)}</div>` : ''}
            ${m.text ? `<div class="item-note muted">${esc(m.text)}</div>` : ''}
          </div>
          <div class="item-act">
            ${m.items && m.items.length ? `<button class="btn ghost sm" data-again="${m.id}">กินอีก</button>` : ''}
            <button class="btn ghost sm" data-edit="${m.id}">แก้ไข</button>
            <button class="btn danger sm" data-del="${m.id}">ลบ</button>
          </div>
        </article>`).join('')}
      </div></article>`;
    }).join('') + (!mealAll && byDay.length > 1 ? `<button type="button" class="btn ghost big" data-all>ดูวันก่อนหน้า (อีก ${byDay.length - 1} วัน)</button>` : '') : empty('ยังไม่มีบันทึกการกินใน 7 วันนี้');
      fillThumbs($('#mealList', el)); };
    drawMeals();
    $('#mealList', el).addEventListener('click', async e => {
      const v = e.target.closest('[data-view]');
      if (v) { const u = await Photos.url(v.dataset.view); if (u) showPhoto(u); return; }
      const b = e.target.closest('button'); if (!b) return;
      if ('all' in b.dataset) { mealAll = true; drawMeals(); return; }
      if (b.dataset.again) {
        const m = S.get('meals', b.dataset.again);
        resetDraft();
        Object.assign(D, { items: m.items.map(it => ({ ...it })), tags: m.tags.slice(), meal: suggestMeal(nowLocal()) });
        render(); window.scrollTo({ top: 0, behavior: 'smooth' });
        toast('ใส่เมนูเดิมให้แล้ว · ตรวจแล้วกดบันทึก', 'ok');
      }
      if (b.dataset.edit) {
        const m = S.get('meals', b.dataset.edit);
        resetDraft();
        Object.assign(D, { editing: m.id, items: (m.items || []).map(it => ({ ...it })), text: m.text || '', tags: m.tags.slice(), ts: m.ts, meal: m.meal });
        render(); window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      if (b.dataset.del && confirm('ลบรายการนี้?')) {
        const m = S.get('meals', b.dataset.del);
        S.remove('meals', b.dataset.del);
        if (m && m.photo) Photos.del(m.id).catch(() => {});
        if (D.editing === b.dataset.del) resetDraft();
        render();
      }
    });
  }

  /* =========================================================
     2b. การนอน และ ผลเจาะเลือด
     ========================================================= */
  const SLEEP_Q = { good: { th: 'หลับดี', c: '#16a34a', art: 'moonGood' }, ok: { th: 'พอใช้', c: '#d97706', art: 'moonOk' }, poor: { th: 'หลับไม่ดี', c: '#dc2626', art: 'moonPoor' } };
  const hm2min = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const sleepMins = (bed, wake) => { let d = hm2min(wake) - hm2min(bed); if (d <= 0) d += 1440; return d; };
  const fmtDur = m => (m < 60 ? `${m} นาที` : `${Math.floor(m / 60)} ชม.${m % 60 ? ` ${m % 60} นาที` : ''}`);
  /** งีบ = เริ่มนอน 09:00–18:59 และไม่เกิน 4 ชม. · แสดงในรายการ แต่ไม่นับเป็นคืน ไม่คิดในค่าเฉลี่ย */
  const isNap = r => { const b = hm2min(r.bed || '22:00'); return b >= 540 && b < 1140 && r.mins <= 240; };
  const nightsOf = list => list.filter(r => !isNap(r));
  const sleepVerdict = mins => {
    const h = mins / 60;
    return h < 6 ? ['bad', 'นอนน้อยไป'] : h < 7 ? ['warn', 'ค่อนข้างน้อย'] : h <= 9 ? ['ok', 'นอนพอดี'] : ['warn', 'นอนนานไป'];
  };
  const LV = { ok: 'normal', warn: 'low', bad: 'high' };
  const lvBadge = ([st, label]) => `<span class="badge ${LV[st]}">${label}</span>`;
  const sleepBadge = r => (isNap(r) ? '<span class="badge nap">งีบกลางวัน</span>' : lvBadge(sleepVerdict(r.mins)));
  const sleepAvg = list => avg(list.map(r => r.mins));

  /* เกณฑ์ทั่วไปสำหรับผู้ใหญ่ (แพทย์อาจตั้งเป้าหมายต่างไปตามโรค) */
  /* ไขมันดีและครีเอตินินต่างกันตามเพศ (MedlinePlus) · ไม่ระบุเพศ = ใช้เกณฑ์กว้างแบบเดิม */
  const sexIs = k => S.settings().sex === k;
  const LABS = [
    { k: 'fbs', th: 'น้ำตาลหลังอดอาหาร', code: 'FBS', unit: 'mg/dL', min: 20, max: 600, ref: '< 100', line: 126, rule: v => (v >= 126 ? 'bad' : v >= 100 ? 'warn' : 'ok') },
    { k: 'hba1c', th: 'น้ำตาลสะสม', code: 'HbA1c', unit: '%', min: 3, max: 20, ref: '< 5.7', line: 6.5, rule: v => (v >= 6.5 ? 'bad' : v >= 5.7 ? 'warn' : 'ok') },
    { k: 'chol', th: 'คอเลสเตอรอลรวม', code: 'Cholesterol', unit: 'mg/dL', min: 50, max: 700, ref: '< 200', line: 240, rule: v => (v >= 240 ? 'bad' : v >= 200 ? 'warn' : 'ok') },
    { k: 'ldl', th: 'ไขมันเลว', code: 'LDL', unit: 'mg/dL', min: 10, max: 500, ref: '< 130', line: 160, rule: v => (v >= 160 ? 'bad' : v >= 130 ? 'warn' : 'ok') },
    { k: 'hdl', th: 'ไขมันดี', code: 'HDL', unit: 'mg/dL', min: 5, max: 200, low: true, get line() { return sexIs('f') ? 50 : 40; }, get ref() { return `≥ ${this.line}`; }, rule(v) { return v < this.line ? 'bad' : 'ok'; } },
    { k: 'tg', th: 'ไตรกลีเซอไรด์', code: 'TG', unit: 'mg/dL', min: 10, max: 5000, ref: '< 150', line: 200, rule: v => (v >= 200 ? 'bad' : v >= 150 ? 'warn' : 'ok') },
    { k: 'cr', th: 'ค่าไต (ครีเอตินิน)', code: 'Creatinine', unit: 'mg/dL', min: 0.1, max: 20, get line() { return sexIs('f') ? 0.95 : 1.3; }, get ref() { return sexIs('f') ? '0.5–0.95' : sexIs('m') ? '0.7–1.3' : '0.5–1.3'; }, rule(v) { return v > this.line ? 'bad' : 'ok'; } },
    { k: 'egfr', th: 'การทำงานของไต', code: 'eGFR', unit: 'mL/min', min: 1, max: 200, ref: '≥ 90', line: 60, low: true, rule: v => (v < 60 ? 'bad' : v < 90 ? 'warn' : 'ok') },
    { k: 'uric', th: 'กรดยูริก', code: 'Uric acid', unit: 'mg/dL', min: 0.5, max: 25, ref: '≤ 7', line: 7, rule: v => (v > 7 ? 'bad' : 'ok') },
  ];
  const labStatus = (L, v, doc) => { // doc = คำเดิมในรายงานแพทย์
    const st = L.rule(v);
    const label = st === 'ok' ? 'ปกติ' : L.low ? (st === 'bad' ? (doc ? 'ต่ำ' : SAY.low) : 'ลดลงเล็กน้อย') : st === 'bad' ? (doc ? 'สูง' : 'สูงกว่าเกณฑ์') : doc ? 'ค่อนข้างสูง' : 'สูงเล็กน้อย';
    return [st, label];
  };
  const labVal = v => (Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100));

  function niceAxis(vals) {
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const pad = (hi - lo) * 0.2 || Math.abs(hi) * 0.15 || 1;
    lo = Math.max(0, lo - pad); hi += pad;
    const raw = (hi - lo) / 4, p = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].map(m => m * p).find(s => s >= raw);
    return { yRange: [Math.floor(lo / step) * step, Math.ceil(hi / step) * step], yStep: step };
  }

  let healthTab = 'sleep', labChart = null;
  function viewHealth(el, sub) {
    if (sub === 'labs' || sub === 'sleep') healthTab = sub;
    el.innerHTML = `
      <div class="tabs" role="tablist" ${use().sleep && use().labs ? '' : 'hidden'}>
        <a href="#/health/sleep" class="${healthTab === 'sleep' ? 'active' : ''}" role="tab">การนอน</a>
        <a href="#/health/labs" class="${healthTab === 'labs' ? 'active' : ''}" role="tab">ผลเจาะเลือด</a>
      </div>
      <div id="hBody"></div>`;
    (healthTab === 'labs' ? viewLabs : viewSleep)($('#hBody', el));
  }

  function viewSleep(el) {
    const all = nightsOf(S.list('sleep'));
    const last = all[all.length - 1];
    const week = nightsOf(S.list('sleep', addDays(today(), -6), today()));
    const wAvg = sleepAvg(week);
    el.innerHTML = `
      <section class="card">
        <h1>บันทึกการนอน</h1>
        <form id="slForm" novalidate>
          <div class="sl-times">
            <div class="sl-cell"><span>${Mascot.scene('evening')}เข้านอน</span>${t24('name="bed"', 'เข้านอน')}</div>
            <div class="sl-cell"><span>${Mascot.scene('morning')}ตื่นนอน</span>${t24('name="wake"', 'ตื่นนอน')}</div>
          </div>
          <div id="slLive" class="sl-live" aria-live="polite"></div>
          <fieldset class="seg three sl-q"><legend>คุณภาพการนอน <small>(ไม่บังคับ)</small></legend>
            ${Object.entries(SLEEP_Q).map(([k, v]) => `<label><input type="radio" name="quality" value="${k}"><span>${Mascot(v.art)}<b>${v.th}</b></span></label>`).join('')}
          </fieldset>
          <label class="field"><span>ตื่นนอนวันที่</span><input name="date" type="date" required></label>
          <p class="form-error" role="alert"></p>
          <div class="actions"><button class="btn primary big" type="submit">บันทึกการนอน</button></div>
        </form>
      </section>
      ${week.length ? `<section class="card">
        <div class="card-head"><h2>เฉลี่ย 7 วันล่าสุด</h2>${lvBadge(sleepVerdict(wAvg))}</div>
        <p class="sl-avg"><b class="num">${fmtDur(Math.round(wAvg))}</b> ต่อคืน <small>(${week.length} คืน)</small></p>
        <p class="hint">ผู้สูงอายุควรนอน 7–8 ชั่วโมง</p>
      </section>` : ''}
      <section class="card"><h2>การนอนที่ผ่านมา</h2><div id="slList"></div></section>`;

    const f = $('#slForm', el);
    bindT24(f);
    f.bed.value = last ? last.bed : '22:00';
    f.wake.value = last ? last.wake : '06:00';
    f.date.value = today();
    const live = () => {
      const box = $('#slLive', el);
      if (!f.bed.value || !f.wake.value) { box.innerHTML = ''; return; }
      const m = sleepMins(f.bed.value, f.wake.value);
      box.innerHTML = `<span>นอน</span> <b class="num">${fmtDur(m)}</b> ${sleepBadge({ bed: f.bed.value, mins: m })}`;
    };
    f.bed.addEventListener('input', live); f.wake.addEventListener('input', live); live();

    f.addEventListener('submit', e => {
      e.preventDefault();
      const err = $('.form-error', f);
      if (!f.bed.value || !f.wake.value || !f.date.value) { err.textContent = 'กรุณาระบุเวลาเข้านอน เวลาตื่น และวันที่'; return; }
      const mins = sleepMins(f.bed.value, f.wake.value);
      if (isFuture(`${f.date.value}T${f.wake.value}`)) { err.textContent = 'เวลาตื่นเลยเวลาปัจจุบัน ลองตรวจวันที่และเวลาอีกครั้ง'; return; }
      if (mins > 16 * 60) { err.textContent = 'นอนเกิน 16 ชั่วโมง ลองตรวจเวลาอีกครั้ง'; return; }
      err.textContent = '';
      if (!oldOk(f.date.value)) { err.textContent = 'แก้วันที่ให้ถูก แล้วกดบันทึกอีกครั้ง'; return; }
      const q = $('input[name=quality]:checked', f);
      const rec = { ts: `${f.date.value}T${f.wake.value}`, bed: f.bed.value, wake: f.wake.value, mins, quality: q ? q.value : null };
      const nap = isNap(rec), start = hm2min(rec.bed);
      // กลางคืนมีได้วันละ 1 รายการ · งีบมีได้หลายครั้งถ้าเวลาไม่ซ้อนกัน
      const ex = S.list('sleep', f.date.value, f.date.value).find(r => isNap(r) === nap
        && (!nap || (hm2min(r.bed) < start + mins && start < hm2min(r.bed) + r.mins)));
      if (ex && (ex.bed !== rec.bed || ex.wake !== rec.wake)
        && !confirm(`วันนี้มีบันทึก${nap ? 'งีบ' : 'การนอน'} ${ex.bed}–${ex.wake} อยู่แล้ว\nเปลี่ยนเป็น ${rec.bed}–${rec.wake} ไหม?`.replace('วันนี้', f.date.value === today() ? 'วันนี้' : `วันที่ ${fmtDayList(f.date.value)} `))) return;
      if (ex && !q) rec.quality = ex.quality; // แก้แค่เวลา ไม่ลบคุณภาพการนอนที่เคยเลือก
      if (ex) S.update('sleep', ex.id, rec); else S.add('sleep', rec);
      if (nap) { cheer('moonGood', `${ex ? 'แก้ไข' : 'บันทึก'}แล้ว · งีบ ${fmtDur(mins)}`, 'แยกจากการนอนกลางคืนให้แล้ว'); render(); return; }
      const low = rec.quality === 'poor' || mins < 360;
      cheer(low ? 'moonPoor' : rec.quality === 'ok' ? 'moonOk' : 'moonGood', `${ex ? 'แก้ไข' : 'บันทึก'}แล้ว · นอน ${fmtDur(mins)}`, nightMin(rec.bed) >= 1410 ? `คืนนี้ลองนอนไวกว่านี้หน่อย สัก ${hmTxt(nightMin(rec.bed) - 30)}` : mins < 360 ? 'คืนนี้ลองเข้านอนเร็วขึ้นนะ' : low ? 'คืนนี้ขอให้หลับสบายขึ้นนะ' : 'พักผ่อนดี ความดันก็ดี');
      render();
    });

    const list = S.list('sleep', addDays(today(), -13), today()).reverse();
    let slAll = false;
    const drawSleep = () => {
      const left = slAll ? 0 : list.length - 7;
      $('#slList', el).innerHTML = list.length ? list.slice(0, slAll ? 99 : 7).map(r => {
        const day = r.ts.slice(0, 10);
        return `<details class="sl-row"><summary><span class="sr-d"><b>${dayWord(day) || toDate(day).toLocaleDateString('th-TH', { weekday: 'long' }).replace('วัน', '').replace('พฤหัสบดี', 'พฤหัส')}</b><small>${fmtDayList(day)}</small></span><b class="sr-t">${fmtDur(r.mins)}</b>${sleepBadge(r)}</summary>
          <div class="sr-in"><span>${r.bed}–${r.wake}${r.quality ? ` · ${SLEEP_Q[r.quality].th}` : ''}</span><button class="btn danger sm" data-del="${r.id}">ลบ</button></div></details>`;
      }).join('') + (left > 0 ? `<button type="button" class="btn ghost big" data-more>ดูเพิ่ม (อีก ${left})</button>` : '') : empty('ยังไม่มีบันทึกการนอน');
    };
    drawSleep();
    $('#slList', el).addEventListener('click', e => {
      if (e.target.closest('[data-more]')) { slAll = true; drawSleep(); return; }
      const b = e.target.closest('[data-del]');
      if (b && confirm('ลบรายการนี้?')) { S.remove('sleep', b.dataset.del); render(); }
    });
  }

  function viewLabs(el) {
    const st0 = S.settings();
    const all = S.list('labs');
    const has = L => all.filter(r => r.values[L.k] != null);
    const withData = LABS.filter(L => has(L).length);
    const chartable = withData.filter(L => has(L).length >= 2);
    if (!chartable.some(L => L.k === labChart)) labChart = chartable.length ? chartable[0].k : null;
    /** หนึ่งครั้งที่ตรวจ = หนึ่งการ์ด: วันที่ขึ้นก่อน แล้วค่อยผลทีละค่า */
    const visits = all.slice().reverse();
    const visitCard = r => {
      const day = r.ts.slice(0, 10), Ls = LABS.filter(L => r.values[L.k] != null), sts = Ls.map(L => labStatus(L, r.values[L.k])[0]);
      const nBad = sts.filter(s => s === 'bad').length, nWarn = sts.filter(s => s === 'warn').length;
      return `<article class="dy-card">${dayHead(day, nBad ? ['bad', `ผิดปกติ ${nBad} ค่า`] : nWarn ? ['mid', `ควรระวัง ${nWarn} ค่า`] : ['good', 'ปกติทุกค่า'], 'lb')}
        <div class="dy-body lab-list">${Ls.map(L => {
          const v = r.values[L.k], st = labStatus(L, v), prev = has(L).filter(x => x.ts < r.ts).pop();
          let d = '';
          if (prev) {
            const pv = prev.values[L.k], diff = v - pv, better = L.low ? diff > 0 : diff < 0;
            d = Math.abs(diff) < 1e-9 ? '<span class="delta same">≈ เท่าเดิม</span>'
              : `<span class="delta ${better ? 'good' : 'bad'}">${diff > 0 ? '▲' : '▼'} จาก ${labVal(pv)}</span>`;
          }
          return `<div class="lab-row ${st[0]}">
            <div class="lab-name">${L.th}<small>${L.code} · ปกติ ${L.ref}</small></div>
            <div class="lab-val"><b class="num">${labVal(v)}</b><small>${L.unit}</small></div>
            <div class="lab-st">${lvBadge(st)}${d}</div>
          </div>`;
        }).join('')}</div>
        ${r.note ? `<p class="lab-note">${esc(r.note)}</p>` : ''}
        <button class="btn danger sm dy-more" data-del="${r.id}">ลบผลตรวจครั้งนี้</button>
      </article>`;
    };


    el.innerHTML = `
      ${withData.length ? `<h1 class="dy-title lab-top">ผลเลือดของฉัน</h1>
        <div class="dy-list">${visits.slice(0, 1).map(visitCard).join('')}</div>
        ${visits.length > 1 ? `<details class="lab-old"><summary>ดูผลตรวจครั้งก่อน (อีก ${visits.length - 1} ครั้ง)</summary><div class="dy-list">${visits.slice(1).map(visitCard).join('')}</div></details>` : ''}
        <section class="card lab-hint">
        <p class="hint">เกณฑ์ทั่วไปของผู้ใหญ่${sexIs('m') ? 'ชาย' : sexIs('f') ? 'หญิง' : ''} ให้ยึดตามใบผลตรวจและแพทย์</p>
        ${st0.sex || !withData.some(L => L.k === 'hdl' || L.k === 'cr') ? '' : '<p class="hint"><a href="#/settings">ใส่เพศในตั้งค่า</a> เพื่อให้เกณฑ์ตรง</p>'}
      </section>` : ''}

      ${chartable.length ? `<section class="card">
        <h2>แนวโน้ม</h2>
        <div class="cat-row lab-pick">${chartable.map(L => `<button type="button" data-lc="${L.k}" class="${L.k === labChart ? 'on' : ''}">${L.code}</button>`).join('')}</div>
        <div id="labChart"></div>
      </section>` : ''}

      <section class="card">
        <h${withData.length ? 2 : 1}>บันทึกผลเจาะเลือด</h${withData.length ? 2 : 1}>
        <p class="hint top">กรอกเฉพาะค่าที่มีในใบผลตรวจ</p>
        <form id="labForm" novalidate autocomplete="off">
          <label class="field"><span>วันที่ตรวจ</span><input name="date" type="date" required></label>
          <div class="lab-grid">${LABS.map(L => `<label class="ex-cell lab-cell">
              <span class="ex-top"><b>${L.code}</b><small>${L.unit}</small></span>
              <input name="${L.k}" class="ex-input num" type="text" inputmode="decimal" placeholder="–" aria-label="${L.th} (${L.code})">
              <span class="lab-th">${L.th}</span></label>`).join('')}</div>
          <label class="field"><span>โน้ต <small>(ไม่บังคับ)</small></span><input name="note" type="text" maxlength="200" placeholder="เช่น โรงพยาบาล, ค่าอื่นๆ"></label>
          <p class="form-error" role="alert"></p>
          <div class="actions"><button class="btn primary big" type="submit">บันทึกผลเลือด</button></div>
        </form>
      </section>`;

    const drawChart = () => {
      const box = $('#labChart', el); if (!box || !labChart) return;
      const L = LABS.find(x => x.k === labChart), rs = has(L);
      const vals = rs.map(r => r.values[L.k]);
      box.innerHTML = Charts.line({
        width: chartW(), fontPx: chartFont(), height: 230,
        xLabels: rs.map(r => fmtDay(r.ts.slice(0, 10), { day: undefined, month: 'short', year: '2-digit' })),
        series: [{ label: L.code, color: C_SYS, values: vals, flags: vals.map(v => L.rule(v) === 'bad') }],
        refLines: [{ y: L.line, label: `${L.low ? 'ต่ำกว่า' : 'เกิน'} ${L.line}`, color: C_HIGH }],
        ...niceAxis([...vals, L.line]),
        ariaLabel: `กราฟ ${L.th}`,
      });
    };
    drawChart();
    $$('[data-lc]', el).forEach(b => b.addEventListener('click', () => {
      labChart = b.dataset.lc;
      $$('[data-lc]', el).forEach(x => x.classList.toggle('on', x === b));
      drawChart();
    }));

    const f = $('#labForm', el);
    f.date.value = today();
    LABS.forEach(L => {
      const i = f[L.k], cell = i.closest('.ex-cell');
      i.addEventListener('focus', () => cell.classList.add('active'));
      i.addEventListener('blur', () => cell.classList.remove('active'));
      i.addEventListener('input', () => {
        let v = thaiDigits(i.value).replace(',', '.').replace(/[^\d.]/g, '');
        const [a, ...b] = v.split('.');
        v = a.slice(0, 4) + (b.length ? '.' + b.join('').slice(0, 2) : '');
        if (v !== i.value) i.value = v;
      });
    });
    f.addEventListener('submit', e => {
      e.preventDefault();
      const err = $('.form-error', f);
      const values = {};
      for (const L of LABS) {
        const raw = f[L.k].value.trim(); if (!raw) continue;
        const v = Number(thaiDigits(raw));
        if (isNaN(v) || v < L.min || v > L.max) { err.textContent = `${L.code} ควรอยู่ระหว่าง ${L.min}–${L.max} ${L.unit}`; f[L.k].focus(); return; }
        values[L.k] = v;
      }
      if (!Object.keys(values).length) { err.textContent = 'กรอกผลอย่างน้อย 1 ค่า'; return; }
      if (!f.date.value) { err.textContent = 'กรุณาระบุวันที่ตรวจ'; return; }
      if (f.date.value > today()) { err.textContent = 'วันที่ตรวจเลยวันนี้ ลองตรวจอีกครั้ง'; return; }
      err.textContent = '';
      const ex = S.list('labs', f.date.value, f.date.value)[0];
      if (ex) S.update('labs', ex.id, { values: { ...ex.values, ...values }, note: f.note.value.trim() || ex.note });
      else S.add('labs', { ts: `${f.date.value}T00:00`, values, note: f.note.value.trim() });
      const bad = LABS.filter(L => values[L.k] != null && L.rule(values[L.k]) === 'bad');
      if (bad.length) toast(`บันทึกแล้ว · ${bad.map(L => L.code).join(', ')} ผิดปกติ โปรดติดต่อแพทย์`, 'warn');
      else cheer('drop', 'บันทึกผลเลือดแล้ว', 'อย่าลืมเอาไปให้หมอดูนะ');
      render();
    });

    el.addEventListener('click', e => {
      const b = e.target.closest('[data-del]');
      if (b && confirm('ลบผลตรวจครั้งนี้?')) { S.remove('labs', b.dataset.del); render(); }
    });
  }

  /* =========================================================
     3–4. สรุปรายสัปดาห์ / รายเดือน
     ========================================================= */
  let dayShown = 7, weekOffset = 0, weekMetric = 'sys', monthOffset = 0;

  function viewSummary(el, sub, one) {
    const mode = sub === 'month' || sub === 'week' ? sub : 'day';
    const tab = (k, t) => `<a href="#/summary/${k}" class="${mode === k ? 'active' : ''}" role="tab" aria-selected="${mode === k}">${t}</a>`;
    el.innerHTML = `
      <div class="tabs three" role="tablist">${tab('day', 'รายวัน')}${tab('week', 'รายสัปดาห์')}${tab('month', 'รายเดือน')}</div>
      <div id="sumBody"></div>${demoBtn()}`;
    bindDemo(el);
    if (mode === 'day' && /^\d{4}-\d\d-\d\d$/.test(one || '') && one <= today()) viewDay($('#sumBody', el), one);
    else ({ day: viewDays, week: viewWeek, month: viewMonth })[mode]($('#sumBody', el));
  }

  /* ---------- ตัวอย่าง 7 วัน: ดูได้เฉพาะหน้าสรุป/รายงาน ออกแล้วกลับเป็นข้อมูลจริง ---------- */
  const demoBtn = () => (S.isDemo() ? '' : '<p class="demo-open no-print"><button type="button" class="btn ghost" data-demo>ดูตัวอย่าง 7 วัน</button></p>');
  // เปิดจากลิงก์ตัวอย่างในเบราว์เซอร์: ออกจากตัวอย่าง = กลับไปหน้าติดตั้ง
  const demoLink = new URLSearchParams(location.search).has('demo');
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  function setDemo(on) {
    if (!on && demoLink && !installed) { location.replace(location.pathname); return; }
    S.demo(on ? Demo.build(daysBetween(addDays(today(), -6), today()), (a, b) => mergeBP(b)) : null); // ตัวอย่างวัดรอบละครั้ง
    dayShown = 7; weekOffset = 0; monthOffset = 0;
    rep.days = on ? 7 : 30;
  }
  function bindDemo(el) {
    const b = $('[data-demo]', el);
    if (b) b.addEventListener('click', () => {
      setDemo(true);
      if (/^#\/summary(\/day)?$/.test(location.hash)) location.hash = '#/summary/week'; // ตัวอย่าง 7 วัน → เปิดแท็บรายสัปดาห์
      else { render(); window.scrollTo(0, 0); }
    });
  }
  function drawDemoBar() {
    let bar = $('#demoBar');
    if (!S.isDemo()) { if (bar) bar.remove(); return; }
    if (bar) return;
    bar = document.createElement('div');
    bar.id = 'demoBar'; bar.className = 'demo-bar no-print';
    bar.innerHTML = '<span><b>กำลังดูตัวอย่าง</b> ข้อมูลสมมติ ไม่ใช่ของคุณ</span><button type="button" class="btn">ออก</button>';
    $('button', bar).addEventListener('click', () => { setDemo(false); render(); window.scrollTo(0, 0); });
    main.before(bar);
  }

  function refLines(metric) {
    const t = S.settings().thresholds;
    return metric === 'sys'
      ? [{ y: t.sysHigh, label: `เกณฑ์สูง ${t.sysHigh}`, color: C_HIGH }, { y: t.sysLow, label: `เกณฑ์ต่ำ ${t.sysLow}`, color: C_LOW }]
      : [{ y: t.diaHigh, label: `เกณฑ์สูง ${t.diaHigh}`, color: C_HIGH }, { y: t.diaLow, label: `เกณฑ์ต่ำ ${t.diaLow}`, color: C_LOW }];
  }

  const onDay = x => fmtDay(x.ts.slice(0, 10), { year: undefined });
  function statsTable(list) {
    const rows = PERIOD_KEYS.map(p => [PERIODS[p].th, list.filter(r => r.period === p), p]).concat([['รวมทั้งหมด', list, null]]);
    const pair = x => (x ? `${bpVal(x)}<br><small>${onDay(x)}</small>` : '–');
    return `<div class="table-wrap"><table class="stats">
      <thead><tr><th>ช่วงเวลา</th><th>รอบ</th><th>สูงสุด<br><small>SYS/DIA</small></th><th>ต่ำสุด<br><small>SYS/DIA</small></th><th>ชีพจร<br><small>ต่ำสุด–สูงสุด</small></th><th>ผิดปกติ<br><small>รอบ</small></th></tr></thead>
      <tbody>${rows.map(([name, rs, p]) => {
        const s = bpStats(rs);
        return `<tr class="${p ? '' : 'total'}">
          <th>${p ? periodChip(p) : name}</th><td>${s.n}</td>
          <td class="num">${pair(s.top)}</td><td class="num">${pair(s.low)}</td>
          <td class="num">${s.pulseMax ? `${s.pulseMin}–${s.pulseMax}` : '–'}</td>
          <td>${s.n ? (s.abn ? `<b>${s.abn}</b>` : '0') : '–'}</td></tr>`;
      }).join('')}</tbody></table></div>`;
  }

  /** ภาพรวมช่วงเวลา: ค่าที่วัดล่าสุด + คำสรุปจากจำนวนรอบ + สัดส่วนแต่ละระดับ */
  function overview(list, forDoctor) { // รายงานแพทย์คงแบบเดิม 3 ระดับ
    const W = forDoctor ? { high: STATUS.high.th, low: STATUS.low.th, crisis: 'สูงอันตราย' } : SAY;
    const last = list[list.length - 1], st = recStatus(last), n = list.length;
    const cnt = k => list.filter(r => recStatus(r) === k).length;
    const nN = cnt('normal'), nH = cnt('high'), nL = cnt('low');
    const nC = list.filter(anyCrisis).length;
    const pct = v => Math.round((v / n) * 100);
    const verdict = !nH && !nL ? 'อยู่ในเกณฑ์ปกติทุกรอบ'
      : nH >= nL && nH / n >= 0.25 ? `สูงกว่าเกณฑ์ ${nH} จาก ${n} รอบ ควรปรึกษาแพทย์`
      : nL / n >= 0.25 ? `ต่ำกว่าเกณฑ์ ${nL} จาก ${n} รอบ ควรปรึกษาแพทย์`
      : nN / n > 0.5 ? 'ส่วนใหญ่อยู่ในเกณฑ์ปกติ' : `อยู่ในเกณฑ์ปกติ ${nN} จาก ${n} รอบ`;
    return `<div class="ov ${st}"><span class="ov-art no-print">${Mascot(forDoctor ? (anyCrisis(last) ? 'heartHigh' : { high: 'heartHigh', low: 'heartLow', normal: 'yay' }[st]) : LV_ART[anyCrisis(last) ? 'crisis' : st])}</span>
        <div class="ov-main">
          <span class="ov-label">วัดล่าสุด · ${fmtDay(last.ts.slice(0, 10), { year: undefined })} ${PERIODS[last.period].th}</span>
          ${last.r2 ? bpTwo(last, forDoctor) : `<b class="ov-val num">${last.sys}<span>/</span>${last.dia}</b>`}
          <span class="ov-unit">mmHg${last.pulse ? ` · ชีพจร ${last.pulse}` : ''}</span>
        </div>
        <div class="ov-side">${statusBadge(st, forDoctor, anyCrisis(last))}</div>
      </div>
      <p class="ov-verdict">${verdict}</p>
      ${nC ? `<p class="ov-crisis">▲ มีค่า${W.crisis} ${nC} รอบ ควรปรึกษาแพทย์</p>` : ''}
      <div class="dist" role="img" aria-label="ปกติ ${nN} ครั้ง ${W.high} ${nH} ครั้ง ${W.low} ${nL} ครั้ง">
        ${nN ? `<i class="normal" style="flex:${nN}"></i>` : ''}${nH ? `<i class="high" style="flex:${nH}"></i>` : ''}${nL ? `<i class="low" style="flex:${nL}"></i>` : ''}
      </div>
      <div class="dist-legend">
        <span class="normal"><i></i>ปกติ <b>${nN}</b> <small>(${pct(nN)}%)</small></span>
        <span class="high"><i></i>${W.high} <b>${nH}</b> <small>(${pct(nH)}%)</small></span>
        <span class="low"><i></i>${W.low} <b>${nL}</b> <small>(${pct(nL)}%)</small></span>
        <span class="tot">วัดทั้งหมด <b>${n}</b> รอบ</span>
      </div>`;
  }

  /** แยกช่วงเวลาแบบแถวกะทัดรัด · forDoctor = คำเดิมของรายงานแพทย์ */
  function periodRows(list, forDoctor) {
    return `<div class="prow-list">${(forDoctor ? PERIOD_KEYS : showPeriods(list)).map(p => {
      const rs = list.filter(r => r.period === p), s = bpStats(rs);
      return `<div class="prow" style="--c:${PERIODS[p].color}">
        ${Mascot.scene(p)}<div class="prow-name">${PERIODS[p].th}<small>${s.n} รอบ</small></div>
        ${s.n ? `<div class="prow-top num">${forDoctor ? bpWord(s.top, true) : bpVal(s.top)}<small>สูงสุด ${onDay(s.top)}</small></div>
        <div class="prow-range num">${bpVal(s.low)}<small>ต่ำสุด ${onDay(s.low)}</small></div>
        <div class="prow-abn ${s.abn ? 'bad' : 'ok'}">${s.abn ? `${s.abn}<small>ผิดปกติ</small>` : `✓<small>ปกติ</small>`}</div>`
        : '<div class="prow-none">ไม่มีการวัด</div>'}
      </div>`;
    }).join('')}</div>`;
  }

  /** การ์ดการนอน + แคลอรี่ ของช่วงที่เลือก */
  function lifeKpis(sleeps, kDays, nDays) {
    sleeps = nightsOf(sleeps);
    if (!sleeps.length && !kDays.length) return '';
    const title = !kDays.length ? 'การนอน' : !sleeps.length ? 'อาหาร' : 'การนอนและอาหาร';
    const sa = sleepAvg(sleeps), short = sleeps.filter(r => r.mins < 360).length;
    return `<section class="card"><h2>${title}</h2><div class="kpis">
      ${sleeps.length ? `<div class="kpi">${Mascot({ ok: 'moonGood', warn: 'moonOk', bad: 'moonPoor' }[sleepVerdict(sa)[0]])}<span>นอนเฉลี่ย</span><b class="num">${(Math.round(sa / 6) / 10).toLocaleString('th-TH')}</b><small>ชม./คืน (${sleeps.length} คืน)</small>
        ${lvBadge(sleepVerdict(sa))}${short ? `<small class="c-high">นอนน้อยกว่า 6 ชม. ${short} คืน</small>` : ''}</div>` : ''}
      ${kDays.length ? `<div class="kpi">${Mascot('apple')}<span>แคลอรี่เฉลี่ย</span><b class="num">${kc(avg(kDays))}</b><small>แคล/วัน (${kDays.length} วันที่บันทึก)</small></div>` : ''}
      ${nDays.length ? `<div class="kpi">${Mascot('salt')}<span>โซเดียมเฉลี่ย</span><b class="num">${kc(avg(nDays))}</b><small>มก./วัน (แนะนำไม่เกิน ${kc(NA_LIMIT)})</small>
        ${nDays.some(v => v > NA_LIMIT) ? `<small class="c-high">เกิน ${nDays.filter(v => v > NA_LIMIT).length} จาก ${nDays.length} วัน</small>` : ''}</div>` : ''}
    </div></section>`;
  }

  /* ---------- น้ำหนัก/น้ำตาล ของช่วงที่เลือก ---------- */
  const ofKind = (ms, k) => ms.filter(m => m.kind === k);
  const chg = (a, b, unit) => { const d = Math.round((b - a) * 10) / 10; return Math.abs(d) < 0.1 ? 'เท่าเดิม' : `${d > 0 ? 'เพิ่ม' : 'ลด'} ${r1(Math.abs(d))}${unit}`; };
  function metricKpis(ms) {
    const w = ofKind(ms, 'weight'), g = ofKind(ms, 'glucose'), fast = g.filter(m => m.context === 'fasting'), gs = fast.length ? fast : g;
    if (!w.length && !g.length) return '';
    return `<section class="card"><h2>น้ำหนักและน้ำตาล</h2><div class="kpis">
      ${w.length ? `<div class="kpi">${Mascot('scale')}<span>น้ำหนักล่าสุด</span><b class="num">${r1(w[w.length - 1].value)}</b><small>กก. · ${onDay(w[w.length - 1])}${w.length > 1 ? ` · ${chg(w[0].value, w[w.length - 1].value, ' กก.')}` : ''}</small>${bmiOf(w[w.length - 1].value) ? bmiChip(bmiOf(w[w.length - 1].value)) : ''}</div>` : ''}
      ${g.length ? `<div class="kpi">${Mascot('drop')}<span>น้ำตาลเฉลี่ย${fast.length ? ' (งดอาหาร)' : ''}</span><b class="num">${r0(avg(gs.map(m => m.value)))}</b><small>mg/dL · ต่ำสุด ${Math.min(...gs.map(m => m.value))} สูงสุด ${Math.max(...gs.map(m => m.value))}</small></div>` : ''}
    </div></section>`;
  }

  /** รายวัน: เฉพาะข้อมูลของวันที่เลือกเท่านั้น */
  /** สรุปของวันนั้นบรรทัดเดียว ให้เห็นภาพรวมได้ทันทีโดยไม่ต้องไล่อ่านทีละบรรทัด */
  function dayHeadline(bp, mt, sl, meals, nC, nAbn) {
    const parts = [];
    if (bp.length) parts.push(`วัดความดัน ${bp.length} ครั้ง${nC ? ` · <b class="c-high">${SAY.crisis} ${nC} ครั้ง โปรดติดต่อแพทย์</b>` : nAbn ? ` · <b class="c-high">ผิดปกติ ${nAbn} ครั้ง โปรดติดต่อแพทย์</b>` : ' · ปกติ'}`);
    const w = ofKind(mt, 'weight'), g = ofKind(mt, 'glucose');
    if (w.length) parts.push(`น้ำหนัก ${r1(w[w.length - 1].value)} กก.`);
    if (g.length) parts.push(`น้ำตาล ${g[g.length - 1].value} mg/dL`);
    if (sl.length) parts.push(`นอน ${fmtDur(sl.reduce((a, r) => a + r.mins, 0))}`);
    if (meals.length) parts.push(`กิน ${meals.length} มื้อ`);
    return `<p class="sd-headline ${parts.length ? '' : 'empty'}">${parts.length ? parts.join(' · ') : 'ยังไม่ได้บันทึกอะไรในวันนี้'}</p>`;
  }

  /** จัดกลุ่มตามวันครั้งเดียว → on(วัน) คืนรายการของวันนั้น (ไม่ต้องไล่กรองซ้ำทุกวัน) */
  function byDay(list) {
    const m = new Map();
    list.forEach(r => { const k = r.ts.slice(0, 10); if (m.has(k)) m.get(k).push(r); else m.set(k, [r]); });
    return d => m.get(d) || [];
  }
  const dayWord = d => (d === today() ? 'วันนี้' : d === addDays(today(), -1) ? 'เมื่อวาน' : '');
  const goDay = d => { location.hash = `#/summary/day/${d}`; };

  /** หัวการ์ด "วันที่ขึ้นก่อน": เลขวันตัวใหญ่ · ชื่อวัน · ผลสรุปสั้นๆ (ใช้ทั้งรายวัน อาหาร ผลเลือด) */
  function dayHead(d, tag, pre = 'dy') {
    const day = toDate(d), w = dayWord(d), long = day.toLocaleDateString('th-TH', { weekday: 'long' });
    return `<header class="dy-head"><span class="dy-num num" aria-hidden="true">${day.getDate()}</span>
          <h2 id="${pre}-${d}">${w || long}<small>${w ? `${long.replace(/^วัน/, '').replace('พฤหัสบดี', 'พฤหัส')} ` : ''}${day.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}</small></h2>
          <span class="dy-tag ${tag[0]}">${tag[1]}</span></header>`;
  }

  /** การ์ดหนึ่งวัน: หัวข้อวันตัวใหญ่ + เฉพาะที่จดไว้ (ช่วงที่ยังไม่ได้วัด บอกเฉพาะวันนี้) · brief = มีความดันแล้ว ไม่ต้องแสดงเรื่องอื่นซ้ำ */
  function dayCard(d, bp, mt, sl, meals, brief) {
    const abn = bp.filter(isAbn).length, crisis = bp.some(anyCrisis);
    const w = ofKind(mt, 'weight').pop(), g = ofKind(mt, 'glucose'), nights = nightsOf(sl), naps = sl.filter(isNap);
    const k = dayKcal(meals, d), n = dayNa(meals, d);
    const line = (art, name, val) => `<div class="dy-line">${Mascot(art)}<span>${name}</span><div>${val}</div></div>`;
    const lines = brief && bp.length ? '' : [
      w && line('scale', 'น้ำหนัก', `<b class="num">${r1(w.value)}</b> กก.`),
      g.length && line('drop', 'น้ำตาล', g.map(m => `<div><b class="num">${m.value}</b> mg/dL <small>${GLU_CTX[m.context] || ''}</small></div>`).join('')),
      nights.length && line('moonGood', 'นอน', nights.map(r => `<div><b>${fmtDur(r.mins)}</b> ${sleepBadge(r)}</div>`).join('')),
      naps.length && line('moonOk', 'งีบ', `<b>${fmtDur(naps.reduce((a, r) => a + r.mins, 0))}</b>`),
      meals.length && line('apple', 'อาหาร', `<b>${meals.length} มื้อ</b>${k != null ? `<small>${kc(k)} แคล</small>` : ''}${n ? `<small class="${n.mg > NA_LIMIT ? 'na-high' : ''}">โซเดียม ${naNum(n)} มก.${n.mg > NA_LIMIT ? ' เกินเกณฑ์' : ''}</small>` : ''}`),
    ].filter(Boolean).join('');
    const tag = crisis ? ['bad', `ความดัน${SAY.crisis}`] : abn ? ['bad', `ผิดปกติ ${abn} รอบ`] : bp.length ? ['good', 'ความดันปกติ'] : ['none', 'ยังไม่ได้วัด'];
    return `<article class="dy-card ${abn ? 'abn' : ''}" aria-labelledby="dy-${d}">
        ${dayHead(d, tag)}
        <div class="dy-body">
          ${bp.length ? showPeriods(bp).filter(p => d === today() || bp.some(r => r.period === p)).map(p => {
            const rs = bp.filter(r => r.period === p);
            return `<div class="dy-bp ${rs.some(isAbn) ? 'abn' : ''}">${Mascot.scene(p)}<span>${PERIODS[p].th}</span><div>${rs.length ? rs.flatMap(readings).map(x => bpWord(x)).join('') : '<em>ยังไม่ได้วัด</em>'}</div></div>`;
          }).join('') : ''}
          ${lines}${bp.length || lines ? '' : `<p class="dy-empty">ยังไม่ได้บันทึกอะไรในวันนี้</p>`}
        </div>
        <a class="btn ghost dy-more" href="#/summary/day/${d}">${S.isDemo() ? 'ดูรายละเอียด' : 'ดู / แก้ไข'}</a>
      </article>`;
  }

  /** รายวัน: หนึ่งวันหนึ่งการ์ด เรียงจากล่าสุด */
  function viewDays(el) {
    const [bp, mt, sl, meals] = ['bp', 'metrics', 'sleep', 'meals'].map(c => S.list(c, null, today()));
    const on = [bp, mt, sl, meals].map(byDay);
    const days = [...new Set([today(), ...[...bp, ...mt, ...sl, ...meals].map(r => r.ts.slice(0, 10))])].sort().reverse();
    const left = days.length - dayShown;
    el.innerHTML = `
      <label class="sd-jump"><span>ไปวันที่</span>${dayPick(today())}</label>
      <div class="dy-list">${days.slice(0, dayShown).map(d => dayCard(d, ...on.map(f => f(d)))).join('')}</div>
      ${left > 0 ? `<button type="button" class="btn ghost big dy-old" data-old>ดูวันก่อนหน้านี้ (อีก ${kc(left)} วัน)</button>` : ''}`;
    el.onclick = e => { if (e.target.closest('[data-old]')) { dayShown += 7; viewDays(el); } };
    $('.sd-jump input', el).addEventListener('change', e => { const v = e.target.value; if (v && v <= today()) goDay(v); });
  }

  /** รายละเอียดของวันเดียว: ดูครบทุกอย่าง แก้ไข/ลบได้ */
  function viewDay(el, d) {
    const bp = S.list('bp', d, d), mt = S.list('metrics', d, d), sl = S.list('sleep', d, d), meals = S.list('meals', d, d);
    const k = dayKcal(meals, d), nAbn = bp.filter(isAbn).length, nC = bp.filter(anyCrisis).length;
    const none = '<span class="sd-none">ไม่ได้บันทึก</span>', body = use().body || mt.length > 0;
    const act = (c, r) => (S.isDemo() ? '' : `<span class="sd-act">${c === 'bp' ? `${clipBox(r.id)}<button type="button" class="btn ghost sm" data-edit="${r.id}">แก้ไข</button>` : ''}<button type="button" class="btn danger sm" data-rm="${c}:${r.id}">ลบ</button></span>`);
    const row = (art, name, vals) => `<div class="sd-row">${art}<div class="sd-name">${name}</div><div class="sd-val">${vals.join('') || none}</div></div>`;
    el.innerHTML = `
      <a class="btn ghost dy-back" href="#/summary/day">‹ กลับไปดูทุกวัน</a>
      <section class="card">
        <div class="range-nav">
          <button class="btn ghost sm" data-d="1" aria-label="วันก่อน">‹ ก่อนหน้า</button>
          <div class="range-title big">${dayWord(d) || toDate(d).toLocaleDateString('th-TH', { weekday: 'long' })}<small>${fmtDay(d, { month: 'long', year: 'numeric' })}</small></div>
          <button class="btn ghost sm" data-d="-1" ${d === today() ? 'disabled' : ''} aria-label="วันถัดไป">ถัดไป ›</button>
        </div>
        <label class="sd-jump"><span>ไปวันที่</span>${dayPick(d)}</label>
        ${dayHeadline(bp, mt, sl, meals, nC, nAbn)}
        <div class="card-head"><h2>ความดัน</h2>${!bp.length ? '' : nAbn ? `<span class="badge high">ผิดปกติ ${nAbn} รอบ</span>` : statusBadge('normal')}</div>
        ${showPeriods(bp).map(p => row(Mascot.scene(p), PERIODS[p].th, bp.filter(r => r.period === p).map(r =>
          `<div class="sd-bp">${readings(r).map(x => bpWord(x)).join('')}<small>${timeOf(r.ts)} น.${r.pulse ? ` · ชีพจร ${r.pulse}` : ''}</small>${r.note ? `<small>${esc(r.note)}</small>` : ''}${act('bp', r)}</div>`))).join('')}
        ${nC ? `<p class="ov-crisis">▲ มีค่า${SAY.crisis} ${nC} รอบ ควรปรึกษาแพทย์</p>` : ''}
      </section>
      ${!body && !use().sleep && !sl.length ? '' : `<section class="card"><h2>${[body && 'น้ำหนัก น้ำตาล', (use().sleep || sl.length) && 'การนอน'].filter(Boolean).join(' ')}</h2>
        ${!body ? '' : row(Mascot('scale'), 'น้ำหนัก', ofKind(mt, 'weight').map(m => `<div><b class="num">${r1(m.value)}</b> กก.<small>${bmiOf(m.value) ? `${bmiTxt(bmiOf(m.value))} · ` : ''}${timeOf(m.ts)} น.</small>${act('metrics', m)}</div>`))}
        ${!body ? '' : row(Mascot('drop'), 'น้ำตาล', ofKind(mt, 'glucose').map(m => `<div><b class="num">${m.value}</b> mg/dL<small>${GLU_CTX[m.context] || ''} ${timeOf(m.ts)} น.</small>${act('metrics', m)}</div>`))}
        ${!use().sleep && !sl.length ? '' : row(Mascot('moonGood'), 'การนอน', sl.map(r => {
          const crossed = hm2min(r.bed) >= hm2min(r.wake); // เข้านอนคืนก่อนหน้า ตื่นวันนี้
          const bedLabel = crossed ? `${fmtDay(addDays(d, -1), { weekday: undefined, year: undefined })} ${r.bed}` : r.bed;
          return `<div><b>${fmtDur(r.mins)}</b> ${sleepBadge(r)}<small>${bedLabel}–${r.wake} น.</small>${act('sleep', r)}</div>`;
        }))}
      </section>`}
      ${!use().meals && !meals.length ? '' : `<section class="card"><h2>อาหาร</h2>
        ${MEAL_KEYS.map(x => row(Mascot.scene(MEAL_ART[x]), MEALS[x], meals.filter(m => m.meal === x).map(m =>
          `<div>${itemsText(m)}${m.text ? ` ${esc(m.text)}` : ''} ${m.tags.map(t => `<span class="tag-chip ${t}">${TAGS[t]}</span>`).join(' ')}${m.kcal != null ? `<small>${ksTxt(m.kcal, mealNa(m))}</small>` : ''}</div>`))).join('')}
        ${k != null ? `<p class="sd-total">รวมทั้งวันประมาณ<br><b>${ksTxt(k, dayNa(meals, d))}</b></p>` : ''}
      </section>`}`;
    el.onclick = e => {
      const b = e.target.closest('button'); if (!b || onClip(b)) return;
      if (b.dataset.edit) { bpForm(S.get('bp', b.dataset.edit)); return; }
      if (b.dataset.rm) { if (confirm('ลบรายการนี้?')) { const [c, id] = b.dataset.rm.split(':'); S.remove(c, id); if (c === 'bp') dropClip(id); viewDay(el, d); } return; }
      if (!b.dataset.d) return;
      const to = addDays(d, -Number(b.dataset.d)); if (to <= today()) location.replace(`#/summary/day/${to}`);
    };
    $('.sd-jump input', el).addEventListener('change', e => {
      const v = e.target.value; if (v && v <= today()) location.replace(`#/summary/day/${v}`);
    });
  }

  function viewWeek(el) {
    const end = addDays(today(), -7 * weekOffset), start = addDays(end, -6);
    const days = daysBetween(start, end);
    const list = S.list('bp', start, end);
    const meals = S.list('meals', start, end);
    const bpOn = byDay(list), at = (d, p) => bpOn(d).filter(r => r.period === p);

    const series = showPeriods(list).map(p => ({
      label: PERIODS[p].th, color: PERIODS[p].color,
      values: days.map(d => { const rs = at(d, p); return topOf(rs, weekMetric); }),
      flags: days.map(d => at(d, p).some(isAbn)),
    }));
    const abnDays = days.filter(d => bpOn(d).some(isAbn));
    const weekMt = S.list('metrics', start, end);
    const sleeps = S.list('sleep', start, end);
    const kDays = days.map(d => dayKcal(meals, d)).filter(v => v != null);
    const nDays = days.map(d => dayNa(meals, d)).filter(Boolean).map(n => n.mg);
    const on = [bpOn, byDay(weekMt), byDay(sleeps), byDay(meals)];
    const has = days.slice().reverse().filter(d => on.some(f => f(d).length)), gap = days.filter(d => !has.includes(d));

    el.innerHTML = `
      <section class="card">
        <div class="range-nav">
          <button class="btn ghost sm" data-w="1" aria-label="สัปดาห์ก่อน">‹ ก่อนหน้า</button>
          <div class="range-title">${fmtSpan(start, end)}<small>${weekOffset === 0 ? '7 วันล่าสุด' : ''}</small></div>
          <button class="btn ghost sm" data-w="-1" ${weekOffset === 0 ? 'disabled' : ''} aria-label="สัปดาห์ถัดไป">ถัดไป ›</button>
        </div>
        <p class="sd-headline">${(() => { const m = days.filter(dd => PERIOD_KEYS.some(p => at(dd, p).length)).length;
          return m ? `วัดความดันแล้ว ${m} จาก 7 วัน${abnDays.length ? ` · <b class="c-high">ผิดปกติ ${abnDays.length} วัน โปรดติดต่อแพทย์</b>` : ''}` : 'ยังไม่ได้วัดความดันในช่วงนี้'; })()}</p>
        ${list.length ? overview(list) : empty('ไม่มีข้อมูลความดันในช่วงนี้')}
      </section>
      ${has.length ? `<h2 class="dy-title">ทีละวัน</h2>
      <div class="dy-list">${has.map(d => dayCard(d, ...on.map(f => f(d)), true)).join('')}</div>
      ${gap.length ? `<p class="dy-gap">ไม่มีบันทึกวันที่ ${gap.map(d => fmtDay(d, { year: undefined })).join(', ')}</p>` : ''}` : ''}
      ${lifeKpis(sleeps, kDays, nDays)}
      ${metricKpis(weekMt)}
      ${list.length ? `
      <section class="card">
        <div class="card-head">
          <h2>ความดัน${weekMetric === 'sys' ? 'ตัวบน (SYS)' : 'ตัวล่าง (DIA)'}</h2>
          <div class="seg-mini">
            <button data-m="sys" class="${weekMetric === 'sys' ? 'active' : ''}">ค่าบน</button>
            <button data-m="dia" class="${weekMetric === 'dia' ? 'active' : ''}">ค่าล่าง</button>
          </div>
        </div>
        <p class="hint top">จุดในกราฟคือค่าสูงสุดของช่วงนั้น</p>
        ${Charts.legend(series, '<span><i class="ring"></i>ผิดปกติ</span>')}
        ${Charts.line({ width: chartW(), fontPx: chartFont(), xLabels: days.map(d => (chartW() < chartFont() * 32 ? String(toDate(d).getDate()) : fmtDayShort(d))), series, refLines: refLines(weekMetric), ariaLabel: 'กราฟความดันรายสัปดาห์' })}
      </section>
      <section class="card"><h2>แยกตามช่วงเวลา</h2>${periodRows(list)}</section>` : ''}`;

    el.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.w) { weekOffset = Math.max(0, weekOffset + Number(b.dataset.w)); viewWeek(el); }
      if (b.dataset.m) { weekMetric = b.dataset.m; viewWeek(el); }
    };
  }

  function monthRange(offset) {
    const n = new Date();
    const first = new Date(n.getFullYear(), n.getMonth() - offset, 1);
    const last = new Date(n.getFullYear(), n.getMonth() - offset + 1, 0);
    return { first, start: dayKey(first), end: dayKey(last) };
  }

  function delta(cur, prev, unit = '', goodWhenDown = true) {
    if (cur == null || prev == null) return '<span class="delta muted">ไม่มีข้อมูลเดือนก่อน</span>';
    const d = Math.round((cur - prev) * 10) / 10;
    const fine = goodWhenDown === null; // น้ำหนัก: ดูละเอียดถึง 0.1 และไม่ตัดสินว่าขึ้นหรือลงคือดี
    if (Math.abs(d) < (fine ? 0.1 : 0.5)) return '<span class="delta same">≈ เท่าเดิม</span>';
    const good = goodWhenDown ? d < 0 : d > 0;
    return `<span class="delta ${fine ? 'same' : good ? 'good' : 'bad'}">${d > 0 ? '▲' : '▼'} ${fine ? r1(Math.abs(d)) : Math.abs(Math.round(d))}${unit} จากเดือนก่อน</span>`;
  }

  function viewMonth(el) {
    const { first, start, end } = monthRange(monthOffset);
    const prev = monthRange(monthOffset + 1);
    const list = S.list('bp', start, end);
    const days = daysBetween(start, end);
    const onBp = byDay(list), dayTop = (d, k) => topOf(onBp(d), k), dayAbn = d => onBp(d).some(isAbn);
    const series = [
      { label: 'ค่าบน (SYS) สูงสุดของวัน', color: C_SYS, values: days.map(d => dayTop(d, 'sys')), flags: days.map(dayAbn) },
      { label: 'ค่าล่าง (DIA) สูงสุดของวัน', color: C_DIA, dash: true, values: days.map(d => dayTop(d, 'dia')) },
    ];
    const t = S.settings().thresholds;

    // น้ำหนัก / น้ำตาล
    const mt = S.list('metrics', start, end), pmt = S.list('metrics', prev.start, prev.end);
    const wAvg = a => avg(a.filter(m => m.kind === 'weight').map(m => m.value));
    const gAvg = a => avg(a.filter(m => m.kind === 'glucose' && m.context === 'fasting').map(m => m.value));
    const gAny = a => a.filter(m => m.kind === 'glucose').length;

    // อาหาร
    const meals = S.list('meals', start, end), pmeals = S.list('meals', prev.start, prev.end);
    const tagStats = Object.keys(TAGS).map(k => {
      const c = meals.filter(m => m.tags.includes(k)).length;
      const pc = pmeals.filter(m => m.tags.includes(k)).length;
      const dset = new Set(meals.filter(m => m.tags.includes(k)).map(m => m.ts.slice(0, 10)));
      return { k, c, pc, days: dset.size, pct: meals.length ? (c / meals.length) * 100 : 0 };
    });
    const saltyDays = new Set(meals.filter(m => m.tags.includes('salty')).map(m => m.ts.slice(0, 10)));
    const bpOn = cond => bpStats(list.filter(r => cond(r.ts.slice(0, 10))));
    const sSalty = bpOn(d => saltyDays.has(d)), sOther = bpOn(d => !saltyDays.has(d));
    const sleeps = nightsOf(S.list('sleep', start, end));
    const kDays = days.map(d => dayKcal(meals, d)).filter(v => v != null);
    const nDays = days.map(d => dayNa(meals, d)).filter(Boolean).map(n => n.mg);
    const shortDays = new Set(sleeps.filter(r => r.mins < 360).map(r => r.ts.slice(0, 10)));
    const sShort = bpOn(d => shortDays.has(d)), sRest = bpOn(d => sleeps.some(r => r.ts.startsWith(d)) && !shortDays.has(d));

    el.innerHTML = `
      <section class="card">
        <div class="range-nav">
          <button class="btn ghost sm" data-mo="1">‹ ก่อนหน้า</button>
          <div class="range-title">${fmtMonth(first)}</div>
          <button class="btn ghost sm" data-mo="-1" ${monthOffset === 0 ? 'disabled' : ''}>ถัดไป ›</button>
        </div>
        ${list.length ? overview(list) : empty('ไม่มีข้อมูลความดันในเดือนนี้')}
      </section>
      ${list.length ? `
      <section class="card">
          <h2>แนวโน้มทั้งเดือน</h2>
          ${Charts.legend(series, `<span><i class="ref" style="--c:${C_HIGH}"></i>เกณฑ์สูง ${t.sysHigh}/${t.diaHigh}</span>`)}
          ${Charts.line({ width: chartW(), fontPx: chartFont(),
            xLabels: days.map(d => String(toDate(d).getDate())), series,
            refLines: [{ y: t.sysHigh, label: `SYS ${t.sysHigh}`, color: C_HIGH }, { y: t.diaHigh, label: `DIA ${t.diaHigh}`, color: C_HIGH }],
            ariaLabel: 'กราฟแนวโน้มความดันรายเดือน',
          })}
      </section>
      <section class="card"><h2>แยกตามช่วงเวลา</h2>${periodRows(list)}</section>` : ''}

      ${mt.length ? `<section class="card"><h2>น้ำหนักและน้ำตาล</h2><div class="kpis">
        ${wAvg(mt) != null ? `<div class="kpi">${Mascot('scale')}<span>น้ำหนักเฉลี่ย</span><b class="num">${r1(wAvg(mt))}</b><small>กก.</small>${delta(wAvg(mt), wAvg(pmt), ' กก.', null)}</div>` : ''}
        ${gAvg(mt) != null ? `<div class="kpi">${Mascot('drop')}<span>น้ำตาลขณะงดอาหาร</span><b class="num">${r0(gAvg(mt))}</b><small>mg/dL เฉลี่ย</small>${delta(gAvg(mt), gAvg(pmt), '')}</div>`
          : gAny(mt) ? `<div class="kpi">${Mascot('drop')}<span>น้ำตาล</span><b class="num">${gAny(mt)}</b><small>ครั้งที่วัด</small></div>` : ''}
      </div></section>` : ''}

      ${lifeKpis(sleeps, kDays, nDays)}
      ${sShort.n && sRest.n ? `<section class="card"><div class="insight">
        <b>วันที่นอนน้อยกว่า 6 ชม.</b> ความดันสูง ${sShort.high} จาก ${sShort.n} รอบ<br>
        วันที่นอนพอ ความดันสูง ${sRest.high} จาก ${sRest.n} รอบ
        <small>ข้อมูลเพื่อสังเกตแนวโน้มเท่านั้น ไม่ใช่การวินิจฉัย</small></div></section>` : ''}

      <section class="card">
        <h2>รูปแบบการกิน</h2>
        ${meals.length ? `
          <p class="lead">บันทึกไว้ <b>${meals.length}</b> มื้อ ใน ${new Set(meals.map(m => m.ts.slice(0, 10))).size} วัน${kDays.length ? ` · เฉลี่ย <b>${kc(avg(kDays))}</b> แคล/วัน` : ''}${nDays.length ? ` / โซเดียม <b>${kc(avg(nDays))}</b> มก./วัน` : ''}</p>
          <div class="bars">${tagStats.map(s => `
            <div class="bar-row">
              <span class="tag-chip ${s.k}">${TAGS[s.k]}</span>
              <div class="bar"><i class="${s.k}" style="width:${s.pct.toFixed(0)}%"></i></div>
              <span class="bar-val"><b>${s.c}</b> มื้อ · ${s.days} วัน${pmeals.length ? ` <small class="muted">(เดือนก่อน ${s.pc})</small>` : ''}</span>
            </div>`).join('')}</div>
          <div class="meal-split">${Object.entries(MEALS).map(([k, v]) => `<span>${v} <b>${meals.filter(m => m.meal === k).length}</b></span>`).join('')}</div>
          ${saltyDays.size && sOther.n && sSalty.n ? `<div class="insight">
            <b>วันที่กินเค็มจัด</b> ความดันสูง ${sSalty.high} จาก ${sSalty.n} รอบ<br>
            วันอื่น ความดันสูง ${sOther.high} จาก ${sOther.n} รอบ
            <small>ข้อมูลเพื่อสังเกตแนวโน้มเท่านั้น ไม่ใช่การวินิจฉัย</small></div>` : ''}
        ` : empty('ยังไม่มีบันทึกการกินในเดือนนี้')}
      </section>`;

    el.onclick = e => {
      const b = e.target.closest('button[data-mo]'); if (!b) return;
      monthOffset = Math.max(0, monthOffset + Number(b.dataset.mo)); viewMonth(el);
    };
  }

  /* =========================================================
     5. รายงานสำหรับหมอ (พิมพ์ / บันทึกเป็น PDF)
     ========================================================= */
  const rep = { from: null, to: null, days: 30, metrics: true, labs: true, sleep: true, meals: true, open: false };
  const REP_KEY = 'bplog.rep'; // แบบรายงานที่เลือกไว้ในเครื่องนี้: short = ย่อ 1 หน้า
  const isShort = () => localStorage.getItem(REP_KEY) === 'short';
  const sheetHtml = () => (isShort() ? reportShort() : reportSheet());
  const paperHtml = () => { paper = true; try { return sheetHtml(); } finally { paper = false; } };

  function viewReport(el) {
    if (rep.days) { rep.to = today(); rep.from = addDays(rep.to, -(rep.days - 1)); } // เปิดแอปค้างข้ามวัน ช่วงต้องเลื่อนตามวันนี้
    el.innerHTML = `
      <section class="card no-print">
        <h1>ส่งรายงานให้หมอ</h1>
        <button type="button" class="btn primary big rp-send" id="sendBtn">ส่ง PDF ให้หมอ</button>
        <p class="hint rp-what" id="rpWhat"></p>
        <div class="seg two" role="group" aria-label="แบบรายงาน">
          ${[['full', 'แบบเต็ม'], ['short', 'แบบย่อ 1 หน้า']].map(([k, v]) => `<label><input type="radio" name="repKind" value="${k}" ${(k === 'short') === isShort() ? 'checked' : ''}><span>${v}</span></label>`).join('')}
        </div>
        <details class="rp-more" ${rep.open ? 'open' : ''}>
          <summary>ปรับเพิ่มเติม</summary>
          <div class="seg-tabs presets">
            ${[7, 30, 90].map(n => `<button type="button" class="${rep.days === n ? 'on' : ''}" data-preset="${n}">${n} วัน</button>`).join('')}
          </div>
          <div class="row2">
            <label class="field"><span>ตั้งแต่วันที่</span><input type="date" id="rFrom" value="${rep.from}"></label>
            <label class="field"><span>ถึงวันที่</span><input type="date" id="rTo" value="${rep.to}"></label>
          </div>
          <p class="ck-label">ใส่อะไรในรายงานบ้าง <small>(นอกจากความดัน)</small></p>
          <div class="checks tiles">
            <label><input type="checkbox" id="rMetrics" ${rep.metrics ? 'checked' : ''}> ${Mascot('scale')}<span>น้ำหนัก น้ำตาล</span></label>
            <label><input type="checkbox" id="rLabs" ${rep.labs ? 'checked' : ''}> ${Mascot('drop')}<span>ผลเจาะเลือด</span></label>
            <label><input type="checkbox" id="rSleep" ${rep.sleep ? 'checked' : ''}> ${Mascot('moonGood')}<span>การนอน</span></label>
            <label><input type="checkbox" id="rMeals" ${rep.meals ? 'checked' : ''}> ${Mascot('apple')}<span>อาหารที่กิน</span></label>
          </div>
          <div class="actions"><button type="button" class="btn ghost" id="printBtn">พิมพ์ลงกระดาษ</button></div>
          ${demoBtn()}
        </details>
      </section>
      <h2 class="sheet-title no-print">ตัวอย่างรายงาน</h2>
      <div class="sheet" id="sheet"></div>`;

    bindDemo(el);
    const rerender = () => {
      const sh = $('#sheet', el), a = rep.from < rep.to ? rep.from : rep.to, z = rep.from < rep.to ? rep.to : rep.from;
      sh.classList.toggle('short', isShort()); sh.innerHTML = sheetHtml();
      $('#rpWhat', el).innerHTML = `${rep.days ? `${rep.days} วันล่าสุด` : `${daysBetween(a, z).length} วัน`} · ${fmtSpan(a, z)}`;
    };
    rerender();
    $('.rp-more', el).addEventListener('toggle', e => { rep.open = e.target.open; });
    $$('[name=repKind]', el).forEach(i => i.addEventListener('change', () => {
      try { localStorage.setItem(REP_KEY, i.value); } catch { /* ignore */ }
      rerender();
    }));
    $('#sendBtn', el).addEventListener('click', e => sendReport(e.currentTarget));
    const custom = () => { rep.days = 0; $$('[data-preset]', el).forEach(b => b.classList.remove('on')); rerender(); };
    $('#rFrom', el).addEventListener('change', e => { rep.from = e.target.value || rep.from; custom(); });
    $('#rTo', el).addEventListener('change', e => { rep.to = e.target.value || rep.to; custom(); });
    $('#rMetrics', el).addEventListener('change', e => { rep.metrics = e.target.checked; rerender(); });
    $('#rMeals', el).addEventListener('change', e => { rep.meals = e.target.checked; rerender(); });
    $('#rLabs', el).addEventListener('change', e => { rep.labs = e.target.checked; rerender(); });
    $('#rSleep', el).addEventListener('change', e => { rep.sleep = e.target.checked; rerender(); });
    $$('[data-preset]', el).forEach(b => b.addEventListener('click', () => {
      rep.days = Number(b.dataset.preset); viewReport(el);
    }));
    $('#printBtn', el).addEventListener('click', async () => {
      const old = document.title, sh = $('#sheet', el);
      if (isShort()) { // ย่อให้พอดีกระดาษแผ่นเดียว
        const html = paperHtml();
        try { sh.style.setProperty('--rep-zoom', await Pdf.zoomFor(html)); sh.innerHTML = html; } catch { /* พิมพ์ขนาดปกติ */ }
        window.addEventListener('afterprint', rerender, { once: true });
      }
      document.title = reportName();
      window.print();
      document.title = old;
    });
  }

  const reportName = () => {
    const [a, z] = [rep.from, rep.to].sort();
    return `รายงานความดัน_${S.isDemo() ? 'ตัวอย่าง_' : ''}${a}_ถึง_${z}`;
  };
  /** ทำไฟล์ PDF แล้วเปิดหน้าส่งของเครื่อง (LINE อีเมล ฯลฯ) · คอมพิวเตอร์ = ดาวน์โหลด */
  async function sendReport(btn) {
    const [a, z] = [rep.from, rep.to].sort();
    // ผลเลือดเก่ากว่าช่วงที่เลือก รายงานใช้ผลล่าสุด จึงนับด้วย
    if (!['bp', 'metrics', 'labs', 'sleep', 'meals'].some(k => (k === 'bp' || rep[k]) && S.list(k, k === 'labs' ? null : a, z).length)) { toast('ยังไม่มีข้อมูลในช่วงนี้ เลือกช่วงวันใหม่', 'warn'); return; }
    const label = btn.textContent, name = reportName();
    btn.disabled = true; btn.textContent = 'กำลังทำไฟล์...';
    let file;
    try { file = new File([(await Pdf.build(paperHtml(), { title: `รายงานความดัน ${fmtDay(a, { year: undefined })} – ${fmtDay(z)}`, one: isShort() })).blob], `${name}.pdf`, { type: 'application/pdf' }); }
    catch (e) { console.warn('pdf', e); toast('ทำไฟล์ไม่สำเร็จ ลองอีกครั้ง หรือกด “ปรับเพิ่มเติม” แล้วเลือกพิมพ์', 'warn'); return; }
    finally { btn.disabled = false; btn.textContent = label; }
    if (!btn.isConnected) return; // ออกจากหน้านี้หรือเปลี่ยนช่วงวันไปแล้ว
    if (!(matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] }))) {
      download(file.name, file, file.type); toast('บันทึกไฟล์ PDF ในเครื่องแล้ว', 'ok'); return;
    }
    const share = async () => {
      try { await navigator.share({ files: [file] }); return true; }
      catch (e) {
        if (e && e.name === 'AbortError') return true; // กดยกเลิกเอง
        if (e && e.name === 'NotAllowedError') return false; // ทำไฟล์นาน เครื่องขอให้แตะอีกครั้ง
        download(file.name, file, file.type); toast('บันทึกไฟล์ PDF ในเครื่องแล้ว', 'ok'); return true;
      }
    };
    if (await share() || $('.modal-back')) return;
    const box = document.createElement('div');
    box.className = 'modal-back';
    box.innerHTML = `<div class="modal ask" role="dialog" aria-modal="true" aria-labelledby="pdTitle">
        <div class="sr-pal">${Mascot('board')}</div>
        <h2 id="pdTitle">ไฟล์พร้อมแล้ว</h2>
        <p>แตะปุ่มข้างล่าง แล้วเลือก LINE หรือแอปที่ใช้ส่ง</p>
        <div class="modal-actions">
          <button type="button" class="btn primary big" data-ax="send">ส่ง PDF ให้หมอ</button>
          <button type="button" class="btn ghost big" data-ax="back">ปิด</button>
        </div></div>`;
    document.body.appendChild(box);
    box.addEventListener('click', async e => {
      const b = e.target.closest('[data-ax]');
      if (!b && e.target !== box) return;
      if (b && b.dataset.ax === 'send' && !(await share())) { download(file.name, file, file.type); toast('บันทึกไฟล์ PDF ในเครื่องแล้ว', 'ok'); }
      box.remove();
    });
  }

  /** ข้อสังเกตสั้นๆ สำหรับแพทย์ */
  function findings(list, from, to) {
    const out = [];
    const all = list.flatMap(r => readings(r).map(x => ({ ...x, ts: r.ts })));
    const hi = all.reduce((a, r) => (r.sys > a.sys ? r : a));
    const lo = all.reduce((a, r) => (r.sys < a.sys ? r : a));
    out.push(`ค่าสูงสุด <b class="num">${hi.sys}/${hi.dia}</b> (${fmtDay(hi.ts.slice(0, 10), { year: undefined })} ${timeOf(hi.ts)} น.) · ต่ำสุด <b class="num">${lo.sys}/${lo.dia}</b> (${fmtDay(lo.ts.slice(0, 10), { year: undefined })} ${timeOf(lo.ts)} น.)`);
    const pa = PERIOD_KEYS.map(p => [p, bpStats(list.filter(r => r.period === p))]).filter(([, s]) => s.n >= 3);
    if (pa.length >= 2) {
      const rate = x => x[1].high / x[1].n;
      const [top, next] = pa.slice().sort((x, y) => rate(y) - rate(x));
      if (rate(top) > rate(next)) out.push(`ช่วง<b>${PERIODS[top[0]].th}</b>สูงกว่าเกณฑ์บ่อยที่สุด <b>${top[1].high}</b> จาก ${top[1].n} รอบ`);
    }
    const days = new Set(list.map(r => r.ts.slice(0, 10))).size, total = daysBetween(from, to).length;
    out.push(`วัด <b>${days}</b> จาก ${total} วัน (${Math.round((days / total) * 100)}%)`);
    const crisis = list.filter(anyCrisis).length;
    if (crisis) out.push(`<b>▲ พบค่าสูงอันตราย (≥ ${CRISIS.sys}/${CRISIS.dia}) ${crisis} รอบ</b>`);
    return `<ul class="findings">${out.map(x => `<li>${x}</li>`).join('')}</ul>`;
  }

  /** ข้อสรุปเรื่องอื่นนอกจากความดัน */
  function lifeFindings(metrics, sleeps, kDays, nDays) {
    const out = [], w = ofKind(metrics, 'weight'), g = ofKind(metrics, 'glucose').filter(m => m.context === 'fasting');
    sleeps = nightsOf(sleeps);
    if (sleeps.length) out.push(`นอนเฉลี่ย <b>${fmtDur(Math.round(sleepAvg(sleeps)))}</b> ต่อคืน · น้อยกว่า 6 ชม. ${sleeps.filter(r => r.mins < 360).length} คืน`);
    if (w.length) out.push(`น้ำหนักล่าสุด <b>${r1(w[w.length - 1].value)}</b> กก.${w.length > 1 ? ` (${chg(w[0].value, w[w.length - 1].value, ' กก.')} จากครั้งแรกของช่วงนี้)` : ''}${bmiOf(w[w.length - 1].value) ? ` · ${bmiTxt(bmiOf(w[w.length - 1].value))}` : ''}`);
    if (g.length) out.push(`น้ำตาลตอนงดอาหารเฉลี่ย <b>${r0(avg(g.map(m => m.value)))}</b> mg/dL (${Math.min(...g.map(m => m.value))}–${Math.max(...g.map(m => m.value))})`);
    const gAll = ofKind(metrics, 'glucose').map(m => m.value), gLo = gAll.filter(v => v < 70).length, gHi = gAll.filter(v => v >= 300).length;
    if (gLo || gHi) out.push(`<span class="c-high">${[gLo && `น้ำตาลต่ำกว่า 70 <b>${gLo}</b> ครั้ง`, gHi && `น้ำตาล 300 ขึ้นไป <b>${gHi}</b> ครั้ง`].filter(Boolean).join(' · ')}</span>`);
    if (kDays.length) out.push(`กินเฉลี่ยประมาณ <b>${kc(avg(kDays))}</b> แคล/วัน${nDays.length ? ` / โซเดียม <b>${kc(avg(nDays))}</b> มก./วัน (เกิน ${kc(NA_LIMIT)} มก. ${nDays.filter(v => v > NA_LIMIT).length} จาก ${nDays.length} วัน)` : ''}`);
    return out.length ? `<ul class="findings">${out.map(x => `<li>${x}</li>`).join('')}</ul>` : '';
  }

  /** ตารางรวมทุกเรื่อง วันละ 1 แถว (ช่วงไม่เกิน 31 วัน) */
  function dailyTable(days, list, metrics, sleeps, meals) {
    const [onB, onM, onS, onF] = [list, metrics, sleeps, meals].map(byDay);
    const bp = (d, p) => { const rs = onB(d).filter(r => r.period === p); return rs.length ? rs.flatMap(readings).map(x => `<div>${bpVal(x)}</div>`).join('') : '–'; };
    const val = (d, k) => ofKind(onM(d), k).map(m => (k === 'weight' ? r1(m.value) : m.value)).join(', ') || '–';
    const rows = days.filter(d => [onB, onM, onS, onF].some(f => f(d).length)).map(d => {
      const sl = onS(d), k = dayKcal(onF(d), d), n = dayNa(onF(d), d);
      return { d, bps: PERIOD_KEYS.map(p => bp(d, p)), sl: sl.length ? sl.map(r => (isNap(r) ? `<small>งีบ ${fmtDur(r.mins)}</small>` : `<span class="${r.mins < 360 ? 'na-high' : ''}">${fmtDur(r.mins)}</span>`)).join('<br>') : '–',
        w: val(d, 'weight'), g: val(d, 'glucose'), k: k != null ? kc(k) : '–', n: n ? `<span class="${n.mg > NA_LIMIT ? 'na-high' : ''}">${naNum(n)}</span>` : '–' };
    });
    if (!rows.length || days.length > 93) return ''; // ตารางรายวัน: รองรับถึงประมาณ 3 เดือน ช่วงยาวกว่านี้ดูจากกราฟ/ค่าเฉลี่ยแทน
    return `<h2>สรุปรวมรายวัน</h2>
      <p class="small">ความดัน (mmHg): ▲ สูงกว่าเกณฑ์ ▼ ต่ำกว่าเกณฑ์<br>สีแดงในช่องนอนคือน้อยกว่า 6 ชม. ในช่องโซเดียมคือเกิน ${kc(NA_LIMIT)} มก.</p>
      <div class="rep-table"><table class="report-table daily-table">
        <thead><tr><th rowspan="2">วันที่</th><th colspan="3">ความดัน</th><th rowspan="2">การนอน</th><th rowspan="2">น้ำหนัก<br><small>กก.</small></th><th rowspan="2">น้ำตาล<br><small>mg/dL</small></th><th rowspan="2">แคลอรี่</th><th rowspan="2">โซเดียม<br><small>มก.</small></th></tr>
          <tr>${PERIOD_KEYS.map(p => `<th>${PERIODS[p].th}</th>`).join('')}</tr></thead>
        <tbody>${rows.map(r => `<tr><td>${fmtDay(r.d, { weekday: 'short', year: undefined })}</td>${r.bps.map(x => `<td class="num">${x}</td>`).join('')}<td>${r.sl}</td><td class="num">${r.w}</td><td class="num">${r.g}</td><td class="num">${r.k}</td><td class="num">${r.n}</td></tr>`).join('')}</tbody>
      </table></div>
      <div class="rep-cards">${rows.map(r => `<div class="mc-day daily-card"><h3>${fmtDay(r.d, { weekday: 'long', year: undefined })}</h3>
        <div class="dc-bp">${PERIOD_KEYS.map((p, i) => `<div><small>${PERIODS[p].th}</small>${r.bps[i]}</div>`).join('')}</div>
        <p>นอน <b>${r.sl}</b> · น้ำหนัก <b>${r.w}</b> กก. · น้ำตาล <b>${r.g}</b><br><b>${r.k}</b> แคล / โซเดียม <b>${r.n}</b> มก.</p></div>`).join('')}</div>`;
  }

  /** ค่าเฉลี่ยจากทุกครั้งที่วัด (เปิด/ปิดในตั้งค่า ค่าเริ่มต้นปิด) */
  function avgTable(list) {
    if (!S.settings().showAvg || !list.length) return '';
    const cell = rs => {
      const all = rs.flatMap(readings);
      return all.length ? `${bpVal({ sys: r0(avg(all.map(x => x.sys))), dia: r0(avg(all.map(x => x.dia))) })}<br><small>${all.length} ครั้ง</small>` : '–';
    };
    return `<h2>ค่าเฉลี่ยความดัน <small>(mmHg)</small></h2>
      <table class="report-table avg-table"><thead><tr>${PERIOD_KEYS.map(p => `<th>${PERIODS[p].th}</th>`).join('')}<th>รวมทั้งหมด</th></tr></thead>
        <tbody><tr>${PERIOD_KEYS.map(p => `<td class="num">${cell(list.filter(r => r.period === p))}</td>`).join('')}<td class="num">${cell(list)}</td></tr></tbody></table>`;
  }

  const sheetHead = (from, to, n) => {
    const st = S.settings(), t = st.thresholds;
    return `<header class="sheet-head">
        <div>
          <p class="sheet-brand">LEK Health${S.isDemo() ? ' · ตัวอย่าง ข้อมูลสมมติ' : ''}</p>
          <h1>รายงานสุขภาพ (วัดที่บ้าน)</h1>
          <p>ช่วงวันที่ <b>${fmtDay(from, { month: 'long', year: 'numeric' })} – ${fmtDay(to, { month: 'long', year: 'numeric' })}</b> (${n} วัน)</p>
        </div>
        <dl>
          <div><dt>ชื่อ</dt><dd>${esc(st.name) || '................................'}</dd></div>
          ${st.age ? `<div><dt>อายุ</dt><dd>${st.age} ปี</dd></div>` : ''}
          ${st.height ? `<div><dt>ส่วนสูง</dt><dd>${r1(st.height)} ซม.</dd></div>` : ''}
          ${st.sex ? `<div><dt>เพศ</dt><dd>${st.sex === 'm' ? 'ชาย' : 'หญิง'}</dd></div>` : ''}
          <div><dt>ออกรายงาน</dt><dd>${fmtDay(today(), { month: 'long', year: 'numeric' })}</dd></div>
          <div><dt>เกณฑ์ที่ใช้</dt><dd>สูง ≥ ${t.sysHigh}/${t.diaHigh} · ต่ำ &lt; ${t.sysLow}/${t.diaLow} mmHg (วัดที่บ้าน ผู้ใหญ่)</dd></div>
        </dl>
      </header>`;
  };
  /** กราฟค่าสูงสุดของแต่ละวัน */
  function topChart(list, days, height) {
    const t = S.settings().thresholds, dayTop = (d, k) => topOf(list.filter(r => r.ts.startsWith(d)), k);
    return `${Charts.legend([{ label: 'ค่าบน (SYS)', color: C_SYS }, { label: 'ค่าล่าง (DIA)', color: C_DIA, dash: true }], '<span><i class="ring"></i>วันที่มีค่าเกินเกณฑ์</span>')}
      ${Charts.line({ width: chartW(), fontPx: chartFont(),
        xLabels: days.map(d => fmtDay(d, { year: undefined })),
        height, endGap: paper ? 1 : 0,
        series: [
          { label: 'SYS', color: C_SYS, values: days.map(d => dayTop(d, 'sys')), flags: days.map(d => list.some(r => r.ts.startsWith(d) && isAbn(r))) },
          { label: 'DIA', color: C_DIA, dash: true, values: days.map(d => dayTop(d, 'dia')) },
        ],
        refLines: [{ y: t.sysHigh, label: `SYS ${t.sysHigh}`, color: C_HIGH }, { y: t.diaHigh, label: `DIA ${t.diaHigh}`, color: C_HIGH }],
      })}`;
  }

  /** แบบย่อ: สรุปทุกเรื่องใน 1 หน้า */
  function reportShort() {
    let { from, to } = rep;
    if (from > to) [from, to] = [to, from];
    const list = S.list('bp', from, to), days = daysBetween(from, to);
    const metrics = rep.metrics ? S.list('metrics', from, to) : [], sleeps = rep.sleep ? S.list('sleep', from, to) : [], meals = rep.meals ? S.list('meals', from, to) : [];
    const kDays = days.map(d => dayKcal(meals, d)).filter(v => v != null), nDays = days.map(d => dayNa(meals, d)).filter(Boolean).map(n => n.mg);
    const lab = rep.labs ? S.list('labs', null, to).pop() : null; // ผลเลือดล่าสุด
    const on = byDay(list), rows = days.filter(d => on(d).length), half = Math.ceil(rows.length / 2);
    const tbl = ds => (ds.length ? `<table class="report-table"><thead><tr><th>วันที่</th>${PERIOD_KEYS.map(p => `<th>${PERIODS[p].th}</th>`).join('')}</tr></thead>
        <tbody>${ds.map(d => `<tr><td>${fmtDay(d, { year: undefined })}</td>${PERIOD_KEYS.map(p => `<td class="num">${on(d).filter(r => r.period === p).flatMap(readings).map(bpVal).join('<br>') || '–'}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '');
    return `
      ${sheetHead(from, to, days.length)}
      ${!list.length ? empty('ไม่มีข้อมูลความดันในช่วงวันที่เลือก') : `
      <h2>สรุปภาพรวม</h2>
      ${overview(list, true)}
      ${avgTable(list)}`}
      <div class="sh-find">${list.length ? findings(list, from, to) : ''}${lifeFindings(metrics, sleeps, kDays, nDays)}</div>
      ${lab ? `<p class="sh-lab"><b>ผลเจาะเลือดล่าสุด</b> (${fmtDay(lab.ts.slice(0, 10))}) ${LABS.filter(L => lab.values[L.k] != null).map(L => { const v = lab.values[L.k], q = labStatus(L, v, true); return `${L.code} ${q[0] === 'ok' ? labVal(v) : `<b>${labVal(v)} ${q[1]}</b>`}`; }).join(' · ')}</p>` : ''}
      ${!list.length ? '' : `
      <h2>ค่าสถิติแยกตามช่วงเวลา</h2>
      <div class="rep-table">${statsTable(list)}</div><div class="rep-cards">${periodRows(list, true)}</div>
      <h2>กราฟค่าสูงสุดของแต่ละวัน</h2>
      ${topChart(list, days, paper ? 165 : 210)}
      ${days.length <= 31 ? `<h2>ความดันรายวัน <small>(mmHg) ▲ สูงกว่าเกณฑ์ ▼ ต่ำกว่าเกณฑ์</small></h2>
      <div class="sh-two">${tbl(rows.slice(0, half))}${tbl(rows.slice(half))}</div>` : '<p class="small">ช่วงยาวกว่า 31 วัน ค่ารายวันดูได้ในรายงานแบบเต็ม</p>'}`}
      <footer class="sheet-foot">ข้อมูลบันทึกด้วยตนเองจากเครื่องวัดความดันที่บ้าน · ใช้ประกอบการพิจารณาของแพทย์</footer>`;
  }

  function reportSheet() {
    let { from, to } = rep;
    if (from > to) [from, to] = [to, from];
    const list = S.list('bp', from, to);
    const days = daysBetween(from, to), twoCol = list.some(r => r.r2);
    const metrics = rep.metrics ? S.list('metrics', from, to) : [];
    const meals = rep.meals ? S.list('meals', from, to) : [];
    // ผลเลือด: ในช่วงที่เลือก ถ้าไม่มีให้ใช้ผลล่าสุดก่อนหน้า
    let labs = rep.labs ? S.list('labs', from, to) : [];
    const labsOld = rep.labs && !labs.length;
    if (labsOld) labs = S.list('labs', null, to).slice(-1);
    const sleeps = rep.sleep ? S.list('sleep', from, to) : [];
    const kDays = days.map(d => dayKcal(meals, d)).filter(v => v != null);
    const nDays = days.map(d => dayNa(meals, d)).filter(Boolean).map(n => n.mg);

    return `
      ${sheetHead(from, to, days.length)}
      ${!list.length ? empty('ไม่มีข้อมูลความดันในช่วงวันที่เลือก') : `
      <h2>สรุปภาพรวม</h2>
      ${overview(list, true)}
      ${findings(list, from, to)}${avgTable(list)}`}
      ${lifeFindings(metrics, sleeps, kDays, nDays)}
      ${dailyTable(days, list, metrics, sleeps, meals)}
      ${!list.length ? '' : `
      <h2>ค่าสถิติแยกตามช่วงเวลา</h2>
      <div class="rep-table">${statsTable(list)}</div><div class="rep-cards">${periodRows(list, true)}</div>
      <h2>กราฟค่าสูงสุดของแต่ละวัน</h2>
      ${topChart(list, days, 250)}
      <h2>ค่าความดันทั้งหมด</h2>
      <p class="small">หน่วย mmHg (ค่าบน/ค่าล่าง) · ▲ สูงกว่าเกณฑ์ ▼ ต่ำกว่าเกณฑ์</p>
      <table class="report-table bp-table ${twoCol ? '' : 'one'}">
        <thead><tr><th>วันที่</th>${twoCol ? '<th>ครั้งที่<br>1</th><th>ครั้งที่<br>2</th>' : '<th>ความดัน</th>'}<th>ชีพจร</th><th>ผล</th></tr></thead>
        <tbody>${list.map(r => {
          const stt = recStatus(r), two = readings(r);
          return `<tr class="${stt}">
            <td>${fmtDay(r.ts.slice(0, 10), { year: undefined })}<br><small>${PERIODS[r.period].th} ${timeOf(r.ts)}</small></td>
            <td class="num">${bpVal(two[0])}</td>${twoCol ? `<td class="num">${two[1] ? bpVal(two[1]) : '–'}</td>` : ''}
            <td class="num">${two.map(x => x.pulse).filter(Boolean).join(', ') || '–'}</td>
            <td>${stt === 'normal' ? 'ปกติ' : `<b>${STATUS[stt].mark} ${STATUS[stt].th}</b>`}${r.note ? `<br><small>${esc(r.note)}</small>` : ''}</td></tr>`;
        }).join('')}</tbody>
      </table>`}
      ${metrics.length ? `
        <h2>น้ำหนักและน้ำตาลในเลือด</h2>
        <table class="report-table">
          <thead><tr><th>วันที่</th><th>น้ำหนัก</th><th>น้ำตาลในเลือด</th></tr></thead>
          <tbody>${days.filter(d => metrics.some(m => m.ts.startsWith(d))).map(d => {
            const c = k => ofKind(metrics, k).filter(m => m.ts.startsWith(d)).map(m => `<b>${k === 'weight' ? `${r1(m.value)}</b> กก.` : `${m.value}</b> mg/dL`} <small>${m.context ? `${GLU_CTX[m.context]} ` : ''}${timeOf(m.ts)}</small>`).join('<br>') || '–';
            return `<tr><td>${fmtDay(d, { weekday: 'short' })}</td><td>${c('weight')}</td><td>${c('glucose')}</td></tr>`;
          }).join('')}</tbody>
        </table>` : ''}
      ${labs.length ? `
        <h2>ผลเจาะเลือด${labsOld ? ' <small>(ผลล่าสุดก่อนช่วงนี้)</small>' : ''}</h2>
        <table class="report-table">
          <thead><tr><th>รายการ</th><th>ค่าปกติ</th>${labs.map(r => `<th>${fmtDay(r.ts.slice(0, 10))}</th>`).join('')}</tr></thead>
          <tbody>${LABS.filter(L => labs.some(r => r.values[L.k] != null)).map(L => `<tr><td>${L.th} <small>(${L.code}, ${L.unit})</small></td><td>${L.ref}</td>
            ${labs.map(r => { const v = r.values[L.k]; if (v == null) return '<td>–</td>'; const st = labStatus(L, v, true);
              return `<td class="num">${st[0] === 'ok' ? labVal(v) : `<b>${labVal(v)} ${st[1]}</b>`}</td>`; }).join('')}</tr>`).join('')}</tbody>
        </table>` : ''}
      ${sleeps.length ? (() => {
        const ns = nightsOf(sleeps), naps = sleeps.length - ns.length, qc = k => ns.filter(r => r.quality === k).length;
        return `<h2>การนอน</h2>
        <p>${ns.length ? `เฉลี่ย <b>${fmtDur(Math.round(sleepAvg(ns)))}</b> ต่อคืน (${ns.length} คืน) · สั้นสุด ${fmtDur(Math.min(...ns.map(r => r.mins)))} ·
          นอนน้อยกว่า 6 ชม. <b>${ns.filter(r => r.mins < 360).length}</b> คืน` : ''}${naps ? `${ns.length ? ' · ' : ''}งีบกลางวัน ${naps} ครั้ง (ไม่รวมในค่าเฉลี่ย)` : ''}
          ${qc('good') + qc('ok') + qc('poor') ? ` · ${Object.entries(SLEEP_Q).map(([k, v]) => `${v.th} ${qc(k)}`).join(' / ')}` : ''}</p>
        <table class="report-table sleep-table">
          <thead><tr><th>วันที่ตื่น</th><th>เข้านอน</th><th>ตื่น</th><th>นอนรวม</th><th>ผล</th></tr></thead>
          <tbody>${sleeps.map(r => { const v = isNap(r) ? ['ok', 'งีบกลางวัน'] : sleepVerdict(r.mins); return `<tr class="${v[0] === 'bad' ? 'high' : ''}"><td>${fmtDay(r.ts.slice(0, 10), { year: undefined })}</td><td class="num">${r.bed}</td><td class="num">${r.wake}</td>
            <td class="num">${fmtDur(r.mins)}</td><td>${v[1]}${r.quality ? `<br><small>${SLEEP_Q[r.quality].th}</small>` : ''}</td></tr>`; }).join('')}</tbody>
        </table>`;
      })() : ''}
      ${meals.length ? (() => {
        const mDays = days.filter(d => meals.some(m => m.ts.startsWith(d)));
        const cols = MEAL_KEYS.filter(k => k !== 'snack' || meals.some(m => m.meal === 'snack'));
        const cell = (d, k) => meals.filter(m => m.ts.startsWith(d) && m.meal === k).map(m => mealLine(m)).join('<br>') || '<span class="muted">–</span>';
        return `<h2>อาหารที่กิน</h2>
        <p class="small">${kDays.length ? `แคลอรี่เฉลี่ยประมาณ <b>${kc(avg(kDays))}</b> แคล/วัน · ` : ''}${nDays.length ? `โซเดียมเฉลี่ยประมาณ <b>${kc(avg(nDays))}</b> มก./วัน (เกิน ${kc(NA_LIMIT)} มก. ${nDays.filter(v => v > NA_LIMIT).length} จาก ${nDays.length} วัน) · ` : ''}${Object.entries(TAGS).map(([k, v]) => `${v} ${meals.filter(m => m.tags.includes(k)).length} มื้อ`).join(' · ')} (จากทั้งหมด ${meals.length} มื้อ ใน ${mDays.length} วัน)</p>
        <div class="rep-table"><table class="report-table meal-table">
          <thead><tr><th>วันที่</th>${cols.map(k => `<th>${MEALS[k]}</th>`).join('')}<th>รวม<br><small>แคล / โซเดียม (มก.)</small></th></tr></thead>
          <tbody>${mDays.map(d => `<tr><td>${fmtDay(d, { weekday: 'short' })}</td>${cols.map(k => `<td>${cell(d, k)}</td>`).join('')}
            <td class="num">${dayKcal(meals, d) != null ? `${kc(dayKcal(meals, d))} / <span class="${(dayNa(meals, d) || {}).mg > NA_LIMIT ? 'na-high' : ''}">${naNum(dayNa(meals, d))}</span>` : '–'}</td></tr>`).join('')}</tbody>
        </table></div>
        <div class="rep-cards meal-cards">${mDays.map(d => `<div class="mc-day">
          <h3>${fmtDay(d, { weekday: 'long' })}${dayKcal(meals, d) != null ? dayKsHtml(dayKcal(meals, d), dayNa(meals, d)) : ''}</h3>
          ${MEAL_KEYS.filter(k => meals.some(m => m.ts.startsWith(d) && m.meal === k)).map(k => `<div class="mc-row"><span class="pchip" style="--c:${MEAL_COLORS[k]}">${MEALS[k]}</span><div>${cell(d, k)}</div></div>`).join('')}
        </div>`).join('')}</div>
        <p class="small muted">แคลอรี่และโซเดียมเป็นค่าประมาณจากชื่อเมนู ไม่ใช่ค่าวิเคราะห์จริง${meals.some(m => (mealNa(m) || {}).part) ? ' · เครื่องหมาย + คือมีเมนูที่ไม่ทราบโซเดียม ยอดจริงอาจสูงกว่านี้' : ''}</p>`;
      })() : ''}
      <footer class="sheet-foot">ข้อมูลบันทึกด้วยตนเองจากเครื่องวัดความดันที่บ้าน · ใช้ประกอบการพิจารณาของแพทย์</footer>`;
  }

  /* =========================================================
     6. ตั้งค่า
     ========================================================= */
  /* =========================================================
     โปรไฟล์ผู้ป่วย: ต้องกรอกก่อนเข้าใช้ครั้งแรก · แก้ได้ในตั้งค่า
     ========================================================= */
  const lastWeight = () => S.list('metrics').filter(m => m.kind === 'weight').pop();
  const needProfile = () => { const st = S.settings(); return !S.isDemo() && !(st.name && st.age && st.height); };
  const needUse = () => !S.isDemo() && !needProfile() && !S.settings().use; // ยังไม่ได้เลือกว่าจะใช้อะไรบ้าง
  const onboarding = () => needProfile() || needUse();
  const onlyHeight = () => { const st = S.settings(); return !!(st.name && st.age && !st.height); }; // คนที่ใช้อยู่แล้ว ขาดแค่ส่วนสูง
  const avatar = photo => (photo ? `<img src="${esc(photo)}" alt="รูปโปรไฟล์">`
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="4"/><path d="M4 20.5c.8-4 4-6 8-6s7.2 2 8 6"/></svg>');

  /** เปิดรูป ย่อด้านยาวไม่เกิน 1200px → canvas · flip = กลับซ้ายขวา */
  function loadPhoto(src, flip = false) {
    return new Promise((res, rej) => {
      const url = typeof src === 'string' ? src : URL.createObjectURL(src), img = new Image();
      const free = () => { if (url !== src) URL.revokeObjectURL(url); };
      img.onload = () => {
        const k = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        const g = c.getContext('2d');
        if (flip) { g.translate(c.width, 0); g.scale(-1, 1); }
        g.drawImage(img, 0, 0, c.width, c.height);
        free(); res(c);
      };
      img.onerror = () => { free(); rej(new Error('เปิดรูปไม่ได้')); };
      img.src = url;
    });
  }

  /** ปรับรูป: ลากเลื่อน · ซูม · หมุน → data URL 320px (ยกเลิก = null) */
  function cropPhoto(img) {
    return new Promise(resolve => {
      const N = 320, box = document.createElement('div');
      box.className = 'modal-back';
      box.innerHTML = `<div class="modal ask crop" role="dialog" aria-modal="true" aria-labelledby="crTitle">
          <h2 id="crTitle">ปรับรูป</h2>
          <p>ลากรูปให้หน้าอยู่ในวงกลม</p>
          <div class="cr-box"><canvas width="640" height="640" tabindex="0" aria-label="รูปโปรไฟล์ ลากเพื่อเลื่อน"></canvas><i></i></div>
          <label class="cr-zoom"><span>เล็ก</span><input type="range" min="1" max="4" step="0.01" value="1" aria-label="ขนาดรูป"><span>ใหญ่</span></label>
          <button type="button" class="btn ghost" data-cr="rot">หมุนรูป</button>
          <div class="modal-actions">
            <button type="button" class="btn primary big" data-cr="ok">ใช้รูปนี้</button>
            <button type="button" class="btn ghost big" data-ax="back">ยกเลิก</button>
          </div></div>`;
      document.body.appendChild(box);
      const cv = $('canvas', box), zoom = $('input', box);
      let z = 1, rot = 0, x = 0, y = 0; // x, y = ระยะเลื่อนจากกลาง (หน่วยของรูปผลลัพธ์ 320)
      const draw = (c = cv) => {
        const k = (N / Math.min(img.width, img.height)) * z, side = rot % 2;
        const mx = ((side ? img.height : img.width) * k - N) / 2, my = ((side ? img.width : img.height) * k - N) / 2;
        x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y)); // รูปเต็มกรอบเสมอ ไม่มีขอบว่าง
        const u = c.width / N, g = c.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.setTransform(u, 0, 0, u, (N / 2 + x) * u, (N / 2 + y) * u);
        g.rotate(rot * Math.PI / 2); g.scale(k, k);
        g.drawImage(img, -img.width / 2, -img.height / 2);
      };
      const setZ = v => { const n = Math.min(4, Math.max(1, v)); x *= n / z; y *= n / z; z = n; zoom.value = z; draw(); };
      zoom.addEventListener('input', () => setZ(Number(zoom.value)));
      const pts = new Map();
      const gap = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
      cv.addEventListener('pointerdown', e => {
        try { cv.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        if (pts.size < 2) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      });
      cv.addEventListener('pointermove', e => {
        const p = pts.get(e.pointerId); if (!p) return;
        const old = pts.size === 2 ? gap() : 0, u = N / cv.clientWidth / pts.size;
        x += (e.clientX - p.x) * u; y += (e.clientY - p.y) * u;
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (old) setZ(z * gap() / old); else draw(); // สองนิ้ว = ซูม
      });
      ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, e => pts.delete(e.pointerId)));
      cv.addEventListener('keydown', e => {
        const m = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
        if (m) { e.preventDefault(); x += m[0]; y += m[1]; draw(); }
      });
      box.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.cr === 'rot') { rot = (rot + 1) % 4; [x, y] = [-y, x]; draw(); return; }
        let out = null;
        if (b.dataset.cr === 'ok') { const c = document.createElement('canvas'); c.width = c.height = N; draw(c); out = c.toDataURL('image/jpeg', 0.85); }
        box.remove(); resolve(out);
      });
      draw();
    });
  }

  /** รูปเพิ่งถ่ายจากกล้องหน้าไหม → ต้องกลับซ้ายขวาให้ตรงกับที่เห็นตอนถ่าย
      ปุ่ม "ถ่ายรูป": กลับเสมอ ยกเว้นข้อมูลรูปบอกว่าเป็นกล้องหลัง
      ปุ่ม "เลือกรูป" (iPhone มีเมนูถ่ายรูปในนั้นด้วย): กลับเฉพาะรูปกล้องหน้าที่เพิ่งถ่ายไม่เกิน 3 นาที */
  async function needFlip(file, cam) {
    let head = '';
    try { head = new TextDecoder('latin1').decode(await file.slice(0, 131072).arrayBuffer()); } catch { /* ignore */ }
    if (cam) return !/back [\w .-]*camera/i.test(head);
    if (!/front [\w .-]*camera/i.test(head)) return false;
    return [...head.matchAll(/(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/g)]
      .some(m => Math.abs(Date.now() - new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6])) < 180000);
  }

  /** ชื่อบนบัตรต้องอยู่บรรทัดเดียว: ไม่เกิน 25 ตัวอักษร (สระบน/ล่างและวรรณยุกต์ไม่กินที่ จึงไม่นับ) */
  const NAME_MAX = 25;
  /** ชื่อใส่ได้เฉพาะตัวอักษร: ตัดอีโมจิ ตัวเลข (ไทย/อารบิก) และสัญลักษณ์ทิ้ง · เว้นวรรค จุด ขีด ใส่ได้ */
  const nameOnly = s => s.replace(/[\p{N}\p{S}\p{Co}\p{Cn}\u200d\ufe0f\u20e3\u{E0020}-\u{E007F}]/gu, '');
  const AGE_MAX = 99;
  const nameLen = s => [...s.trim().replace(/\p{M}/gu, '')].length;

  const profileForm = btn => {
    const st = S.settings(), w = lastWeight();
    return `<form id="pfForm" novalidate>
      <div class="pf-photo"><div class="avatar big" id="pfAvatar">${avatar(st.photo)}</div>
        <div class="pf-btns">
          <label class="btn ghost">ถ่ายรูป<input type="file" accept="image/*" capture="user" data-photo="cam"></label>
          <label class="btn ghost">เลือกรูป<input type="file" accept="image/*" data-photo></label>
          <button type="button" class="btn ghost" id="pfCrop" ${st.photo ? '' : 'hidden'}>ปรับรูป</button>
          <button type="button" class="btn ghost" id="pfDel" ${st.photo ? '' : 'hidden'}>ลบรูป</button>
        </div></div>
      <label class="field"><span>ชื่อผู้ป่วย</span><input name="name" type="text" maxlength="80" autocomplete="name" value="${esc(st.name)}" placeholder="ชื่อ-นามสกุล" aria-describedby="pfNameHint"></label>
      <p class="pf-name" id="pfNameHint" aria-live="polite" hidden></p>
      <div class="pf-two pf-three">
        <label class="field"><span>อายุ <small>(ปี)</small></span><input name="age" type="text" inputmode="numeric" maxlength="3" autocomplete="off" value="${st.age || ''}" placeholder="เช่น 60"></label>
        <label class="field"><span>ส่วนสูง <small>(ซม.)</small></span><input name="height" type="text" inputmode="decimal" maxlength="5" autocomplete="off" value="${st.height || ''}" placeholder="เช่น 160"></label>
        <label class="field"><span>น้ำหนัก <small>(กก.)</small></span><input name="weight" type="text" inputmode="decimal" maxlength="6" autocomplete="off" value="${w ? w.value : ''}" placeholder="เช่น 65"></label>
      </div>
      <p class="pf-name" id="pfAgeHint" aria-live="polite" hidden></p>
      <p class="bmi-live" id="pfBmi" aria-live="polite" hidden></p>
      <fieldset class="seg two pf-sex"><legend>เพศ <small>(ใช้ดูเกณฑ์ผลเลือด)</small></legend>
        ${[['m', 'ชาย'], ['f', 'หญิง']].map(([k, v]) => `<label><input type="radio" name="sex" value="${k}" ${st.sex === k ? 'checked' : ''}><span>${v}</span></label>`).join('')}
      </fieldset>
      <p class="pf-err" id="pfErr" role="alert" hidden></p>
      <button class="btn primary big" type="submit">${btn}</button>
    </form>`;
  };

  function bindProfile(el, done) {
    const f = $('#pfForm', el), err = $('#pfErr', el);
    let photo = S.settings().photo, full = null; // full = รูปเต็มที่เพิ่งเลือก ปรับซ้ำได้จนกว่าจะออกจากหน้า
    const show = () => { $('#pfAvatar', el).innerHTML = avatar(photo); $('#pfDel', el).hidden = $('#pfCrop', el).hidden = !photo; };
    // หน้าตั้งค่า: บันทึกรูปให้เลย · กรอกครั้งแรก: บันทึกพร้อมข้อมูลอื่น
    const keep = p => {
      if (!needProfile()) {
        const old = S.settings().photo;
        try { S.setSettings({ photo: p }); } catch { S.setSettings({ photo: old }); toast('พื้นที่ในเครื่องเต็ม บันทึกไม่ได้', 'warn'); return false; }
        toast(p ? 'บันทึกรูปแล้ว' : 'ลบรูปแล้ว', 'ok');
      }
      photo = p; show(); return true;
    };
    const adjust = async (img, alpha) => {
      const p = await cropPhoto(img); if (!p || !keep(p)) return;
      if (alpha != null) try { await IDCard.setPhoto(img, alpha); } catch { /* บัตรใช้รูปโปรไฟล์แทน */ } // รูปใหม่ → บัตรใช้รูปเต็มความละเอียด
      full = img; f.dispatchEvent(new Event('pf-photo'));
    };
    $$('[data-photo]', el).forEach(i => i.addEventListener('change', async () => {
      const file = i.files[0]; i.value = '';
      if (!file) return;
      try { await adjust(await loadPhoto(file, await needFlip(file, i.dataset.photo === 'cam')), /png|webp|gif/.test(file.type)); } catch { toast('เปิดรูปนี้ไม่ได้ ลองรูปอื่น', 'warn'); }
    }));
    $('#pfCrop', el).addEventListener('click', async () => {
      try { await adjust(full || await loadPhoto(photo)); } catch { toast('เปิดรูปนี้ไม่ได้ ลองรูปอื่น', 'warn'); }
    });
    $('#pfDel', el).addEventListener('click', () => { if (confirm('ลบรูปโปรไฟล์?') && keep('')) { full = null; IDCard.setPhoto(null).catch(() => {}).then(() => f.dispatchEvent(new Event('pf-photo'))); } });
    const live = () => {
      const b = bmiOf(kgOf(f.weight.value), cmOf(f.height.value), num(f.age.value)), box = $('#pfBmi', el);
      box.hidden = !b; box.innerHTML = b ? bmiChip(b) : '';
    };
    [f.age, f.height, f.weight].forEach(i => i.addEventListener('input', live)); live();
    // ชื่อเต็มแล้ว → พิมพ์ต่อไม่ได้ · ชื่อเดิมที่ยาวเกินอยู่แล้ว ลบให้สั้นลงได้แต่เพิ่มไม่ได้
    let okName = f.name.value, capped = false; // capped = เพิ่งตัดตัวอักษรทิ้ง → สระที่พิมพ์ตามมาต้องไม่ไปเกาะตัวก่อนหน้า
    const lockName = () => {
      const raw = f.name.value, pure = nameOnly(raw), cut = pure !== raw;
      if (cut) { const at = nameOnly(raw.slice(0, f.name.selectionStart ?? raw.length)).length; f.name.value = pure; if (document.activeElement === f.name) f.name.setSelectionRange(at, at); }
      if (capped && [...f.name.value].length > [...okName].length) f.name.value = okName; else capped = false;
      const over = nameLen(f.name.value) > NAME_MAX;
      if (over && nameLen(f.name.value) >= nameLen(okName)) {
        const seg = [...f.name.value.matchAll(/\P{M}\p{M}*/gu)].map(m => m[0]); // ตัวอักษรพร้อมสระ/วรรณยุกต์ของมัน
        while (nameLen(okName) <= NAME_MAX && nameLen(seg.join('')) > NAME_MAX) seg.pop();
        f.name.value = nameLen(okName) > NAME_MAX ? okName : seg.join(''); capped = true;
      }
      okName = f.name.value;
      const n = nameLen(okName), h = $('#pfNameHint', el);
      h.hidden = n < NAME_MAX && !cut;
      h.textContent = cut ? 'ชื่อใส่ได้เฉพาะตัวอักษร' : n < NAME_MAX ? '' : n === NAME_MAX ? `ครบ ${NAME_MAX} ตัวอักษรแล้ว` : `ยาวเกิน ${NAME_MAX} ตัวอักษร ตัวหนังสือบนบัตรจะเล็ก`;
    };
    f.name.addEventListener('input', e => { if (!e.isComposing) lockName(); });
    f.name.addEventListener('compositionend', lockName);
    f.name.addEventListener('change', () => { if (nameOnly(f.name.value) !== f.name.value) lockName(); });
    // อายุ: ตัวเลขเท่านั้น เกิน 99 บอกทันที (ไม่ตัดหลักทิ้งให้เอง กัน 100 กลายเป็น 10)
    const oldAge = S.settings().age, ageOk = a => Number.isInteger(a) && a >= 1 && (a <= AGE_MAX || a === oldAge); // อายุเดิมที่เกินอยู่แล้ว ยังแก้ข้อมูลอื่นได้
    f.age.addEventListener('input', () => {
      const v = f.age.value.replace(/[^0-9๐-๙]/g, ''); if (v !== f.age.value) f.age.value = v;
      const h = $('#pfAgeHint', el), over = num(v) > AGE_MAX && !ageOk(num(v)); h.hidden = !over; h.textContent = over ? `อายุใส่ได้ไม่เกิน ${AGE_MAX} ปี` : '';
    });
    f.addEventListener('submit', e => {
      e.preventDefault();
      const height = cmOf(f.height.value);
      lockName();
      const name = f.name.value.trim(), age = num(f.age.value), w = num(f.weight.value.replace(',', '.')), sx = $('[name=sex]:checked', f);
      const bad = !/\p{L}/u.test(name) ? ['name', 'กรุณาใส่ชื่อผู้ป่วย']
        : !ageOk(age) ? ['age', `กรุณาใส่อายุ 1–${AGE_MAX} ปี`]
        : !height ? ['height', 'กรุณาใส่ส่วนสูงเป็นเซนติเมตร เช่น 160']
        : !(w >= 20 && w <= 300) ? ['weight', 'กรุณาใส่น้ำหนัก 20–300 กก.'] : !sx ? ['sex', 'กรุณาเลือกเพศ'] : null;
      err.hidden = !bad;
      if (bad) { err.textContent = bad[1]; (bad[0] === 'sex' ? $('[name=sex]', f) : f.elements[bad[0]]).focus(); return; }
      if (!bmiOk(w, height)) return;
      const st = S.settings(), patch = { name, age, height, photo, sex: sx.value };
      try { S.setSettings(patch); }
      catch { S.setSettings({ photo: st.photo }); toast('พื้นที่ในเครื่องเต็ม บันทึกไม่ได้', 'warn'); return; }
      const last = lastWeight();
      if (last && last.ts.startsWith(today())) { if (last.value !== w) S.update('metrics', last.id, { value: w }); }
      else if (!last || last.value !== w) S.add('metrics', { ts: nowLocal(), kind: 'weight', value: w, note: '' });
      done();
    });
  }

  /** ยังไม่ได้เลือกเพศ → ถามทันที ปิดไม่ได้จนกว่าจะเลือก (รอให้โลโก้และป๊อปอัปอื่นปิดก่อน) */
  const needSex = () => !onboarding() && !S.isDemo() && !S.settings().sex;
  function askSex() {
    clearTimeout(askSex.t);
    if (!needSex()) return;
    if (document.body.classList.contains('gated') || $('.modal-back, .logo-zoom')) { askSex.t = setTimeout(askSex, 500); return; }
    const box = document.createElement('div');
    box.className = 'modal-back';
    box.innerHTML = `<div class="modal ask sexask" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="sxTitle">
        <h2 id="sxTitle">เลือกเพศของผู้ป่วย</h2>
        <p>ใช้แสดงบนบัตรและดูเกณฑ์ผลเลือด<br>แก้ได้ในตั้งค่า</p>
        <div class="sx-pick">
          <button type="button" class="sx m" data-sex="m">${Mascot('boy')}ชาย</button>
          <button type="button" class="sx f" data-sex="f">${Mascot('girl')}หญิง</button>
        </div></div>`;
    document.body.appendChild(box);
    $('.sexask', box).focus({ preventScroll: true });
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-sex]'); if (!b) return;
      S.setSettings({ sex: b.dataset.sex });
      box.remove();
      if (!window.BPBusy()) render();
      if (lockCard) lockCard(); else toast('บันทึกเพศแล้ว', 'ok');
    });
  }

  /** ใช้แอปอยู่แล้ว → ถามเฉพาะส่วนสูง ช่องเดียว */
  function viewHeight(el) {
    const st = S.settings(), w = lastWeight();
    el.innerHTML = `<section class="card welcome ht-card">
        <h1>ส่วนสูงของ${esc(st.name)}</h1>
        <p class="hint top">กรอกครั้งเดียว แก้ได้ในตั้งค่า<br>ข้อมูลเดิมอยู่ครบ</p>
        <form id="htForm" novalidate>
          <label class="ht-field"><input name="height" type="text" inputmode="decimal" maxlength="5" autocomplete="off" placeholder="160" aria-label="ส่วนสูง (เซนติเมตร)"><span>ซม.</span></label>
          <p class="bmi-live" id="htBmi" aria-live="polite" hidden></p>
          <p class="pf-err" id="htErr" role="alert" hidden></p>
          <button class="btn primary big" type="submit">บันทึก</button>
          <p class="hint">ถ้าไม่แน่ใจ ใส่ค่าโดยประมาณได้</p>
        </form>
      </section>`;
    const f = $('#htForm', el), err = $('#htErr', el);
    f.height.addEventListener('input', () => {
      const b = w && bmiOf(w.value, cmOf(f.height.value)), box = $('#htBmi', el);
      err.hidden = true; box.hidden = !b; box.innerHTML = b ? `${bmiChip(b)}<small>จากน้ำหนัก ${r1(w.value)} กก.</small>` : '';
    });
    f.addEventListener('submit', e => {
      e.preventDefault();
      const height = cmOf(f.height.value);
      err.hidden = !!height;
      if (!height) { err.textContent = 'กรุณาใส่ส่วนสูงเป็นเซนติเมตร เช่น 160'; f.height.focus(); return; }
      if (w && !bmiOk(w.value, height)) return;
      S.setSettings({ height });
      render(); window.scrollTo(0, 0); toast('บันทึกส่วนสูงแล้ว', 'ok');
    });
  }

  function viewWelcome(el) {
    if (onlyHeight()) { viewHeight(el); return; }
    el.innerHTML = `<section class="card welcome">
        <h1>ข้อมูลผู้ป่วย</h1>
        <p class="hint top">ข้อมูลเก็บในเครื่องนี้เท่านั้น</p>
        ${profileForm('เริ่มใช้งาน')}
      </section>
      <section class="card welcome-back">
        <h2>เคยใช้แอปนี้แล้ว?</h2>
        <p class="hint top">เลือกไฟล์ที่เก็บไว้ ไม่ต้องกรอกใหม่</p>
        ${restoreBtn('ghost big')}
      </section>`;
    bindRestore(el);
    bindProfile(el, () => { render(); window.scrollTo(0, 0); if (needUse() && Wow.ok()) Wow.rise([...main.children]); if (!needUse()) { openLock(); toast('บันทึกข้อมูลแล้ว', 'ok'); } });
  }

  /* ---------- เลือกสิ่งที่จะใช้: หน้าบังคับก่อนเริ่ม และในตั้งค่า ใช้แบบฟอร์มเดียวกัน ---------- */
  const FEATS = [['meals', 'apple', 'อาหาร', 'แคลอรี่ โซเดียม'], ['sleep', 'moon', 'การนอน', 'เข้านอน ตื่นนอน'], ['labs', 'drop', 'ผลเลือด', 'จากโรงพยาบาล'],
    ['body', 'scale', 'น้ำหนัก', 'และน้ำตาล'], ['bmi', 'bpGood', 'BMI', 'น้ำหนักสมส่วน'], ['summary', 'pill', 'สรุปผล', 'วัน สัปดาห์ เดือน'],
    ['report', 'board', 'รายงาน', 'ส่งให้คุณหมอ'], ['buddy', 'heart', 'เพื่อนการ์ตูน', 'ลอยเตือนในแอป'], ['party', 'yay', 'ลูกเล่น', 'อนิเมชัน ฉลอง']];
  const PD_WORD = { morning: 'ก่อน 11 โมง', noon: '11 โมง–4 เย็น', evening: 'หลัง 4 เย็น' };
  const useCard = (name, k, on, art, t, s, col) => `<label class="use-card" style="--c:${col}"><input type="checkbox" name="${name}" value="${k}" ${on ? 'checked' : ''}><span>${art}<b>${t}</b><small>${s}</small></span></label>`;
  const useHead = (t, name) => `<legend>${t}</legend><button type="button" class="use-all" data-all="${name}">เลือกทั้งหมด</button>`;
  const useForm = (periods, u) => `
        <fieldset class="use-set">${useHead('ช่วงที่วัดความดัน', 'usePd')}
          <p class="hint top">เลือกอย่างน้อย 1 ช่วง</p>
          <div class="use-cards">${PERIOD_KEYS.map(p => useCard('usePd', p, periods.includes(p), Mascot.scene(p), PERIODS[p].th, PD_WORD[p], PERIODS[p].color)).join('')}</div>
        </fieldset>
        <fieldset class="use-set">${useHead('เรื่องอื่นในแอป', 'useFt')}
          <p class="hint top">แตะเพื่อเปิดหรือปิด</p>
          <div class="use-cards feats">${FEATS.map(([k, art, t, s]) => useCard('useFt', k, u[k], `<i class="use-pic">${Mascot(art)}</i>`, t, s, 'var(--primary)')).join('')}</div>
        </fieldset>`;
  /** ปุ่ม “เลือกทั้งหมด”: ติ๊กทุกใบในกลุ่ม แล้วบันทึกครั้งเดียว */
  const bindAll = (el, done) => $$('[data-all]', el).forEach(b => b.addEventListener('click', () => { $$(`[name=${b.dataset.all}]`, el).forEach(i => { i.checked = true; }); done(); }));
  const readUse = el => ({ periods: $$('[name=usePd]:checked', el).map(i => i.value), ...Object.fromEntries($$('[name=useFt]', el).map(i => [i.value, i.checked])) });
  function viewUse(el) {
    const old = ['bp', 'meals', 'sleep', 'labs'].some(c => S.list(c).length); // ใช้แอปอยู่แล้ว → ติ๊กไว้ให้ครบเหมือนเดิม
    el.innerHTML = `<section class="card welcome use-first">
        <h1>เลือกสิ่งที่จะใช้</h1>
        <p class="hint top">เปลี่ยนได้ตลอดในตั้งค่า${old ? '<br>ข้อมูลเดิมอยู่ครบ' : ''}</p>
        <form id="useForm" novalidate>${useForm(old ? PERIOD_KEYS : [], USE_ALL)}
          <p class="pf-err" id="useErr" role="alert" hidden></p>
          <button class="btn primary big" type="submit">เริ่มใช้งาน</button>
        </form>
      </section>`;
    const f = $('#useForm', el), err = $('#useErr', el);
    f.addEventListener('change', () => { err.hidden = true; });
    bindAll(f, () => { err.hidden = true; });
    f.addEventListener('submit', e => {
      e.preventDefault();
      const u = readUse(f);
      err.hidden = u.periods.length > 0;
      if (!u.periods.length) { err.textContent = 'เลือกช่วงวัดความดันอย่างน้อย 1 ช่วง'; $('[name=usePd]', f).focus({ preventScroll: true }); $('.use-set', f).scrollIntoView({ block: 'center' }); toast(err.textContent, 'warn'); return; }
      S.setSettings({ use: u });
      history.replaceState(null, '', '#/bp'); pageUrl = '#/bp'; at = place(); // เริ่มที่หน้าหลักเสมอ
      render(); window.scrollTo(0, 0);
      if (old) { toast('พร้อมใช้งานแล้ว', 'ok'); welcomeSoon(); } else { openLock(); firstCard(); }
    });
  }

  /* ---------- แตะโลโก้ด้านบน → ซูมเป็นโลโก้เต็มจอ · แตะที่ไหนก็ได้ → ซูมกลับ ----------
     แถบบนยืดลงมาเต็มจอ (สีเดียวกัน) · โลโก้+ชื่อใหญ่ขยับเป็นก้อนเดียว เส้นทางเดียว · ชื่อเล็กบนแถบค่อยๆ จาง
     ช่วงต้น/ท้ายสลับกับโลโก้ตัวจริงด้วยการจางทับกัน จึงไม่เห็นการกระโดด · ใช้เฉพาะ transform/opacity
     boot = เพิ่งเปิดแอป: เริ่มที่โลโก้เต็มจอ ค้างไว้ครู่หนึ่ง แล้วค่อยๆ ซูมออกเข้าหน้าใช้งาน (แตะ = ข้าม) */
  function openLogo(boot = false, home = false) {
    if (!boot && $('.logo-zoom')) return;
    const brand = $('#brandBtn'), bLogo = $('svg', brand), bName = $('span', brand);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const z = boot ? $('#splash') : document.createElement('button');
    if (!boot) {
      z.type = 'button'; z.className = 'logo-zoom no-print'; z.setAttribute('aria-label', 'แตะเพื่อกลับไปหน้าใช้งาน');
      z.innerHTML = `<i class="lz-bg"><i class="lz-cv"></i></i><span class="lz-group"><span class="lz-logo">${bLogo.outerHTML}</span><b class="lz-name">LEK Health</b></span><small class="lz-hint">แตะที่ไหนก็ได้เพื่อกลับ${home ? 'หน้าหลัก' : ''}</small>`;
      document.body.append(z);
    }
    const bg = $('.lz-bg', z), curve = $('.lz-cv', z), group = $('.lz-group', z), logo = $('.lz-logo', z), name = $('.lz-name', z), hint = $('.lz-hint', z);
    // สำเนาโลโก้+ชื่อเล็ก วางทับตัวจริงบนแถบบน
    const mini = document.createElement('span');
    mini.className = 'lz-mini'; mini.setAttribute('aria-hidden', 'true');
    mini.innerHTML = bLogo.outerHTML + bName.outerHTML;
    if (!still) bg.after(mini);
    const mLogo = mini.firstChild, mName = mini.lastChild;

    /* แต่ละชิ้น: [element, สมบัติ, ค่าตอนอยู่บนแถบ, ค่าตอนเต็มจอ, ช่วงเวลาตอนซูมเข้า, ช่วงเวลาตอนซูมออก] (ช่วงเวลา 0–1) */
    let parts = [];
    const measure = () => {
      if (still) { parts = [[z, 'opacity', '0', '1', [0, 1], [0, 1]]]; return; }
      const o = z.getBoundingClientRect();
      [[mLogo, bLogo], [mName, bName]].forEach(([el, src]) => {
        const r = src.getBoundingClientRect();
        el.style.left = `${r.left - o.left}px`; el.style.top = `${r.top - o.top}px`;
      });
      const g = group.getBoundingClientRect(), l = logo.getBoundingClientRect(), h = bLogo.getBoundingClientRect();
      const cx = l.left + l.width / 2, cy = l.top + l.height / 2;
      group.style.transformOrigin = `${cx - g.left}px ${cy - g.top}px`;
      const small = `translate(${h.left + h.width / 2 - cx}px, ${h.top + h.height / 2 - cy}px) scale(${h.width / l.width})`;
      const up = o.height - $('.app-header').getBoundingClientRect().bottom;
      // หน้าบัตรมีโลโก้อยู่ที่เดิมบนท้องฟ้าแล้ว → พื้นฟ้าค่อยๆ ละลายเป็นท้องฟ้า ไม่ต้องเลื่อนม่าน
      const sky = boot && $('#lock');
      parts = [
        ...(sky ? [[bg, 'opacity', '0', '1', [0, 1], [0.12, 0.72]]] : [[bg, 'transform', `translate(0px, ${-up}px)`, 'translate(0px, 0px)', [0, 1], [0, 1]], [curve, 'transform', 'scaleY(0)', 'scaleY(1)', [0, 0.7], [0.35, 1]]]),
        [group, 'transform', small, 'translate(0px, 0px) scale(1)', [0, 1], [0, 1]],
        [logo, 'opacity', '0', '1', [0, 0.08], [0.9, 1]],
        [mLogo, 'opacity', '1', '0', [0.04, 0.14], [0.8, 0.92]],
        [mName, 'opacity', '1', '0', [0, 0.22], [0.6, 0.92]],
        [name, 'opacity', '0', '1', [0.3, 0.75], [0, 0.3]],
        ...(hint ? [[hint, 'opacity', '0', '1', [0.8, 1], [0, 0.15]]] : []),
      ];
    };

    let anims = [];
    const play = (opening, ms, done) => {
      // เริ่มจากค่าปัจจุบันเสมอ แตะกลางคันก็ต่อเนื่อง
      const now = parts.map(([el, k, sm, full]) => (anims.length ? getComputedStyle(el)[k] : opening ? sm : full));
      const old = anims, ease = opening ? 'cubic-bezier(.32, .72, 0, 1)' : 'cubic-bezier(.6, 0, .12, 1)';
      anims = parts.map(([el, k, sm, full, tin, tout], i) => {
        const [s, e] = opening ? tin : tout;
        return el.animate([{ [k]: now[i] }, { [k]: opening ? full : sm }], { duration: ms * (e - s), delay: ms * s, easing: k === 'transform' ? ease : 'ease-in-out', fill: 'both' });
      });
      old.forEach(a => a.cancel());
      let ended = false;
      const end = () => { if (!ended) { ended = true; done(); } };
      anims[parts.findIndex(x => x[0] === group || x[0] === z)].onfinish = () => requestAnimationFrame(end);
      setTimeout(end, ms + 250); // เผื่อเบราว์เซอร์ไม่แจ้งว่าแอนิเมชันจบ
    };
    const finish = () => { document.documentElement.classList.remove('boot'); z.remove(); };

    /** หน้าที่รออยู่ข้างหลังลอยขึ้นมารับทีละชิ้น */
    const rise = (els, wait) => els.forEach((el, i) => el.animate([{ opacity: 0, transform: 'translate3d(0, 34px, 0)' }, { opacity: 1, transform: 'translate3d(0, 0, 0)' }], { duration: 640, delay: wait + i * 65, easing: 'cubic-bezier(.16, .84, .28, 1)', fill: 'backwards' }));
    let closing = false, opened = boot;
    if (boot) {
      const go = () => {
        if (closing) return;
        closing = true;
        measure(); // วัดตอนจะเริ่มจริง (ฟอนต์และขนาดจอนิ่งแล้ว) ไม่งั้นลงจอดคลาดตำแหน่ง
        play(false, still ? 400 : 1050, finish);
        if (!still) (Wow.ok() ? Wow.rise : rise)($('#lock') ? $$('.lk-date, .lk-time, .lk-hi, .lk-card, .lk-slide') : [...main.children].slice(0, 5), 330);
      };
      let film = null;
      z.addEventListener('click', () => { film?.stop(); go(); });
      // รอฟอนต์และหน้าใช้งานด้านหลังวาดเสร็จก่อน แล้วค่อยซูม
      const ready = Film.draw(z).then(f => { if (!f) { Wow.hug(z); return new Promise(r => setTimeout(r, 1150)); } film = f; if (closing) f.stop(); return f.end.then(() => new Promise(r => setTimeout(r, 380))); });
      ready.then(async () => {
        setTimeout(go, 1200);
        try { await document.fonts.ready; } catch { /* ignore */ }
        let last = 0, calm = 0;
        const wait = t => { calm = last && t - last < 24 ? calm + 1 : 0; last = t; if (calm >= 4) go(); else if (!closing) requestAnimationFrame(wait); };
        requestAnimationFrame(wait);
      });
      return;
    }
    // โลโก้บังเต็มจอแล้วค่อยเปลี่ยนหน้าด้านหลังเป็นหน้าหลัก · แตะก่อนโลโก้มาครบ = รอให้ครบก่อนแล้วกลับให้เอง
    const away = home && place().view !== 'bp';
    let beat = null, wait = false, film = null;
    // ม่านฟ้าลงเกือบเต็มจอแล้ว หยดมุกเริ่มวาดโลโก้ (js/film.js) · เล่นไม่ได้ → โลโก้ธรรมดากอดกัน
    const root = document.documentElement, drawing = !still && Wow.ok(); if (drawing) { root.classList.add('draw'); Film.files(); }
    const show = async () => {
      const f = drawing && !closing ? await Film.draw(z) : null;
      if (f) { film = f; if (closing) f.stop(); await f.end; }
      if (!closing) beat = Wow.hug(z, true, !!f);
    };
    measure();
    play(true, still ? 220 : 720, async () => {
      if (away) { const drawn = new Promise(ok => window.addEventListener('hashchange', () => requestAnimationFrame(ok), { once: true })); location.hash = '#/bp'; await drawn; }
      opened = true;
      if (wait) { close(); return; }
      if (away || !drawing) show();
    });
    if (!away && drawing) setTimeout(show, 380);
    z.focus({ preventScroll: true });
    let kb = false; // ปิดด้วยคีย์บอร์ด → คืนโฟกัสให้ปุ่ม (แตะจอไม่ต้อง จะได้ไม่มีกรอบขึ้น)
    const close = () => {
      if (closing) return;
      if (away && !opened) { wait = true; return; }
      closing = true;
      if (film) film.stop(); root.classList.remove('draw');
      if (beat) beat();
      if (opened) measure();
      // หน้าหลักค่อยๆ ลอยขึ้นมารับ ตอนม่านสีฟ้าเลื่อนเก็บ
      if (opened && !still) rise([...main.children].filter(x => { const r = x.getBoundingClientRect(); return r.height && r.bottom > 0 && r.top < window.innerHeight; }).slice(0, 5), 220);
      Wow.reveal(main);
      play(false, still ? 220 : 820, () => { finish(); if (kb) brand.focus({ preventScroll: true }); });
    };
    z.addEventListener('click', close);
    z.addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') kb = true; if (e.key === 'Escape') close(); });
  }
  // แตะชื่อแอปบนแถบหัว (จากหน้าไหนก็ได้): โชว์โลโก้เต็มจอ แตะอีกที = กลับหน้าหลัก
  $('#brandBtn').addEventListener('click', () => openLogo(false, !$('#lock') && !onboarding()));

  /* ---------- หน้าบัตรของฉัน: เปิดแอป → เห็นบัตร → เลื่อนเพื่อเข้าใช้งาน ---------- */
  /** กรอกข้อมูลครั้งแรกเสร็จ → บัตรใบแรกพลิกขึ้นมาให้ดู */
  function firstCard() {
    const k = $('#lock'); if (!k) return;
    $('.lk-hi', k).textContent = 'บัตรของคุณพร้อมแล้ว';
    if (!Wow.ok()) return;
    const card = $('.lk-card', k);
    card.animate([{ opacity: 0, transform: 'perspective(1000px) translate3d(0, 46vh, 0) rotateY(-86deg) rotateZ(-8deg) scale(.5)' }, { opacity: 1, offset: 0.25 }, { transform: 'perspective(1000px) translate3d(0, -26px, 0) rotateY(16deg) rotateZ(1deg) scale(1.04)', offset: 0.72 }, { opacity: 1, transform: 'perspective(1000px) translate3d(0, 0, 0) rotateY(0deg) rotateZ(0deg) scale(1)' }], { duration: 1250, delay: 250, easing: 'cubic-bezier(.3, .7, .3, 1)', fill: 'backwards' });
    $$('.lk-hi, .lk-slide', k).forEach((x, i) => x.animate([{ opacity: 0, transform: 'translate3d(0, 26px, 0)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: 1150 + i * 220, easing: Wow.SPRING, fill: 'backwards' }));
    setTimeout(() => { if (card.isConnected) Wow.party(); }, 1150);
  }
  let lockCard = null; // วาดบัตรบนหน้านี้ใหม่ เมื่อข้อมูลเปลี่ยน
  function openLock() {
    if (needProfile() || S.isDemo() || $('#lock')) return;
    if (!installed) return; // หน้าติดตั้งในเบราว์เซอร์ยังไม่ใช่ตัวแอป
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, barColor = $('meta[name=theme-color]').content;
    const k = document.createElement('section');
    k.id = 'lock'; k.className = 'lock no-print'; k.setAttribute('aria-label', 'หน้าบัตรของฉัน');
    k.innerHTML = `<div class="lk-sky">${Sky.html()}</div><div class="lk-mid"><div class="lk-top"><span class="lk-date"></span><b class="lk-time num"></b></div>
        <p class="lk-hi">${(h => (h < 5 ? 'สวัสดี' : h < 12 ? 'สวัสดีตอนเช้า' : h < 16 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น'))(new Date().getHours())} ${esc(Sign.first(S.settings().name))}</p><div class="lk-card"><canvas class="idc-cv"></canvas><i></i></div></div>
      <div class="lk-bot">
        <div class="lk-slide"><span class="lk-txt">เลื่อนเพื่อเข้าใช้งาน</span><i class="lk-fill"></i>
          <button type="button" class="lk-knob" aria-label="เข้าใช้งาน"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="ar" d="M5 12h13M12.5 6l6 6-6 6"/><path class="ok" d="M5 12.5l4.5 4.5L19 7.5"/></svg></button></div>
        <button type="button" class="lk-tap" hidden>แตะตรงนี้เพื่อเข้าใช้งาน</button>
      </div>`;
    k.style.paddingTop = `${$('.app-header').offsetHeight + 8}px`;
    document.body.append(k);
    document.documentElement.classList.add('locked');
    const behind = [main, $('.app-nav'), $('#hero'), $('#reminderBar')];
    behind.forEach(x => { x.inert = true; });
    const clock = () => { const d = new Date(); $('.lk-time', k).textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}`; $('.lk-date', k).textContent = fmtFull(d); k.dataset.sky = document.documentElement.dataset.sky = Sky.at(d.getHours()); $('meta[name=theme-color]').content = getComputedStyle(k).getPropertyValue('--sky1').trim(); };
    clock(); const tick = setInterval(clock, 5000);
    document.addEventListener('visibilitychange', clock); // กลับเข้าแอป → เวลาและท้องฟ้าตรงทันที
    lockCard = IDCard.mount($('canvas', k));
    const calmDown = () => { if ($('#splash')) { setTimeout(calmDown, 400); return; } if (k.isConnected) Wow.prep(k.dataset.sky); }; setTimeout(calmDown, 700);

    const bar = $('.lk-slide', k), knob = $('.lk-knob', k), fill = $('.lk-fill', k), txt = $('.lk-txt', k);
    let x = 0, from = null, moved = false, done = false, miss = 0;
    const max = () => bar.clientWidth - knob.offsetWidth - 2 * knob.offsetLeft;
    const set = v => {
      x = Math.min(max(), Math.max(0, v)); const p = x / (max() || 1);
      knob.style.transform = `translate3d(${x}px, 0, 0)`; fill.style.transform = `scaleX(${(x + knob.offsetWidth + knob.offsetLeft) / bar.clientWidth})`;
      fill.style.opacity = Math.min(1, p * 3); txt.style.opacity = Math.max(0, 1 - p * 1.8);
    };
    const back = () => { bar.classList.add('ease'); set(0); if (++miss >= 2) $('.lk-tap', k).hidden = false; }; // เลื่อนไม่ถนัด → มีปุ่มให้แตะแทน
    const unlock = () => {
      if (done) return; done = true;
      bar.classList.add('ease', 'done'); set(max());
      try { if (navigator.vibrate) navigator.vibrate(18); } catch { /* ignore */ }
      setTimeout(() => { if (Wow.ok()) { const [kx, ky] = Wow.mid(knob); Wow.burst(kx, ky, 'love', { n: 18, v: 420, up: 260 }); } leave(); }, still ? 0 : 230);
    };
    const leave = () => {
      clearInterval(tick); document.removeEventListener('visibilitychange', clock); $('meta[name=theme-color]').content = barColor;
      behind.forEach(b => { b.inert = false; });
      document.documentElement.classList.remove('locked'); window.scrollTo(0, 0);
      const end = () => { k.remove(); lockCard = null; };
      if (Wow.ok()) { // เมฆปิดจอ → เอาหน้าบัตรออก → เมฆแหวก หน้าหลักเด้งขึ้นมา
        k.style.pointerEvents = 'none';
        Wow.clouds(k.dataset.sky, () => {
          end(); welcomeSoon(); drawHero(drawHero.key); setTimeout(heroHop, 1000);
          const H = window.innerHeight; Wow.rise([...main.children].filter(b => { const r = b.getBoundingClientRect(); return r.height && r.top < H; }), 150); Wow.reveal(main);
          $('.app-nav').animate([{ transform: 'translateY(110%)' }, { transform: 'none' }], { duration: 700, delay: 420, easing: Wow.SPRING, fill: 'backwards' });
        });
        return;
      }
      welcomeSoon();
      drawHero(drawHero.key); setTimeout(heroHop, 620); // เข้าแอปแล้วค่อยทักทาย
      if (!k.animate) { end(); return; }
      // หน้าบัตรยกขึ้นทั้งแผ่น หน้าใช้งานลอยขึ้นมาแทน ไม่ซ้อนกัน
      const away = { duration: still ? 160 : 620, easing: 'cubic-bezier(.62, 0, .14, 1)', fill: 'forwards' };
      k.style.pointerEvents = 'none'; k.classList.add('lift');
      k.animate(still ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'translate3d(0, 0, 0)' }, { transform: 'translate3d(0, -102%, 0)' }], away).onfinish = end;
      setTimeout(end, 900);
      if (still) return;
      const soft = 'cubic-bezier(.16, .84, .28, 1)';
      [...main.children].slice(0, 5).forEach((b, i) => b.animate([{ opacity: 0, transform: 'translate3d(0, 70px, 0)' }, { opacity: 1, transform: 'translate3d(0, 0, 0)' }], { duration: 640, delay: 190 + i * 60, easing: soft, fill: 'backwards' }));
      $('.app-nav').animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 520, delay: 200, easing: soft, fill: 'backwards' });
    };
    knob.addEventListener('pointerdown', e => {
      if (done) return;
      bar.classList.remove('ease'); bar.classList.add('grab'); from = e.clientX - x; moved = false;
      try { knob.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    });
    knob.addEventListener('pointermove', e => { if (from == null || done) return; if (Math.abs(e.clientX - from - x) > 3) moved = true; set(e.clientX - from); });
    const drop = () => { if (from == null) return; from = null; bar.classList.remove('grab'); if (x >= max() * 0.82) unlock(); else if (moved) back(); };
    knob.addEventListener('pointerup', drop); knob.addEventListener('pointercancel', drop);
    knob.addEventListener('click', e => {
      if (e.detail === 0) { unlock(); return; } // คีย์บอร์ด / โปรแกรมอ่านหน้าจอ
      if (!moved && !done) { bar.classList.add('ease'); set(max() * 0.22); setTimeout(() => { if (from == null && !done) back(); }, 260); } // แตะเฉยๆ → ขยับให้ดูว่าต้องเลื่อน
    });
    $('.lk-tap', k).addEventListener('click', unlock);
    // บัตรเอียงตามนิ้ว · แตะท้องฟ้ามีดาว
    const cd = $('.lk-card', k); let tilt = false;
    const lean = e => { const r = cd.parentElement.getBoundingClientRect(), a = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)), b = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1)); cd.style.transform = `perspective(800px) rotateY(${(a * 15).toFixed(1)}deg) rotateX(${(b * -11).toFixed(1)}deg) scale(1.03)`; };
    k.addEventListener('pointerdown', e => {
      if (done || !Wow.ok() || e.target.closest('.lk-bot')) return;
      if (e.target.closest('.lk-card')) { tilt = true; cd.style.animation = 'none'; cd.classList.add('tilt'); lean(e); } else Wow.burst(e.clientX, e.clientY, 'night', { n: 9, v: 200, up: 60, size: 0.8 });
    });
    k.addEventListener('pointermove', e => { if (tilt) lean(e); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => k.addEventListener(t, () => { if (tilt) { tilt = false; cd.style.transform = ''; } }));
  }

  function viewSettings(el) {
    const st = S.settings(), t = st.thresholds, rm = st.reminders;
    const ui = uiPrefs();
    let lastBk = null; try { lastBk = localStorage.getItem(BACKUP_KEY); } catch { /* ignore */ }
    if (!/^\d{4}-\d\d-\d\d$/.test(lastBk || '')) lastBk = null;
    const REF = [['normal', 'ทำแบบนี้ต่อไป ดีมากเลย', 'ปกติ', `${t.sysLow}–${t.sysHigh - 1}`, `${t.diaLow}–${t.diaHigh - 1}`],
      ['high', 'พักให้สบาย วัดต่อเนื่อง แล้วเล่าให้หมอฟัง', SAY.high, `${t.sysHigh} ขึ้นไป`, `${t.diaHigh} ขึ้นไป`],
      ['crisis', 'นั่งพัก 5 นาที วัดซ้ำ ถ้ายังสูงมาก ติดต่อแพทย์วันนี้', SAY.crisis, `${CRISIS.sys} ขึ้นไป`, `${CRISIS.dia} ขึ้นไป`],
      ['low', 'ลุกช้าๆ ถ้าเวียนหัวให้นั่งพัก', SAY.low, `ต่ำกว่า ${t.sysLow}`, `ต่ำกว่า ${t.diaLow}`]];
    el.innerHTML = `
      <h1>ตั้งค่า</h1>
      <section class="card">
        <h2>ข้อมูลผู้ป่วย</h2>
        <p class="hint top">เก็บในเครื่องนี้เท่านั้น</p>
        <a class="idc-mini" href="#/card" aria-label="เปิดบัตร HEALTH ID"><canvas class="idc-cv" id="pfCard"></canvas></a>
        <a class="btn ghost idc-open" href="#/card">เปิดบัตร HEALTH ID</a>
        ${profileForm('บันทึกข้อมูล')}
      </section>

      <section class="card" id="useCard">
        <h2>สิ่งที่ใช้ในแอป</h2>
        <p class="hint top">ปิดแล้ว ข้อมูลที่จดไว้ไม่หาย</p>
        ${useForm(use().periods, use())}
      </section>

      <section class="card">
        <h2>กรอบบัตร HEALTH ID</h2>
        <div id="cardFrames"></div>
      </section>

      <section class="card">
        <h2>ขนาดตัวอักษร ปุ่ม และเมนู</h2>
        <fieldset class="seg four size-opts"><legend>ขนาดตัวอักษร</legend>
          ${[['s', 'เล็ก'], ['m', 'มาตรฐาน'], ['l', 'ใหญ่'], ['xl', 'ใหญ่มาก']].map(([k, v]) =>
            `<label class="fs-${k}"><input type="radio" name="uiFs" value="${k}" ${ui.fs === k ? 'checked' : ''}><span>${v}</span></label>`).join('')}
        </fieldset>
        <fieldset class="seg"><legend>ขนาดปุ่ม</legend>
          ${[['m', 'มาตรฐาน'], ['l', 'ใหญ่'], ['xl', 'ใหญ่มาก']].map(([k, v]) =>
            `<label><input type="radio" name="uiBtn" value="${k}" ${ui.btn === k ? 'checked' : ''}><span>${v}</span></label>`).join('')}
        </fieldset>
        <fieldset class="seg four"><legend>ขนาดเมนูล่าง</legend>
          ${[['s', 'เล็ก'], ['m', 'มาตรฐาน'], ['l', 'ใหญ่'], ['xl', 'ใหญ่มาก']].map(([k, v]) =>
            `<label><input type="radio" name="uiNav" value="${k}" ${ui.nav === k ? 'checked' : ''}><span>${v}</span></label>`).join('')}
        </fieldset>
        <div class="ui-preview" aria-hidden="true">
          <span class="pv-label">ตัวอย่าง</span>
          <span class="pv-num num">128/82</span>
          <span class="btn primary">ปุ่มตัวอย่าง</span>
        </div>
        <div class="actions"><button class="btn ghost" type="button" id="uiReset">คืนค่ามาตรฐาน</button></div>
      </section>

      <section class="card">
        <h2>สีของค่าที่สูง</h2>
        <label class="switch"><input type="checkbox" id="redOn" ${ui.red ? 'checked' : ''}><span></span> ใช้สีมาตรฐาน (สีแดง)</label>
        <div class="red-demo" aria-hidden="true"><b class="num">142/88</b> ${statusBadge('high')}</div>
        <p class="hint">รายงานที่ส่งให้แพทย์ใช้สีแดงเสมอ</p>
      </section>

      <section class="card">
        <h2>เกณฑ์ค่าความดัน <small>(mmHg)</small></h2>
        <p class="hint top"><b>วัดที่บ้าน</b> อายุ 18 ปีขึ้นไป</p>
        <div class="bp-ref" role="group" aria-label="ระดับความดัน แตะเพื่ออ่านคำแนะนำ">
          <div class="br-head" aria-hidden="true"><span>ระดับ</span><span>ค่าบน</span><span>ค่าล่าง</span></div>
          ${REF.map(([k, , n, a, d]) => `<button type="button" class="br-row ${k}" data-ref="${k}">${Mascot(LV_ART[k])}<b>${n}</b><span class="num">${a}</span><span class="num">${d}</span></button>`).join('')}
        </div>
        <div class="br-tip" id="refTip" aria-live="polite"></div>
        <p class="hint">แพทย์ดูจากค่าหลายวัน และอาจตั้งเป้าหมายต่างกันในแต่ละคน</p>
        <details class="rp-more bp-more">
          <summary>เกณฑ์เมื่อวัดที่โรงพยาบาล</summary>
          <table class="report-table"><thead><tr><th>ระดับ</th><th>ค่าบน</th><th></th><th>ค่าล่าง</th></tr></thead>
            <tbody>${[['เหมาะสม', 'ต่ำกว่า 120', 'และ', 'ต่ำกว่า 80'], ['ปกติ', '120–129', 'และ', 'ต่ำกว่า 80'], ['กลุ่มเสี่ยง', '130–139', 'หรือ', '80–89'], ['สูง ระดับ 1', '140–159', 'หรือ', '90–99'], ['สูง ระดับ 2', '160–179', 'หรือ', '100–109'], ['สูง ระดับ 3', '180 ขึ้นไป', 'หรือ', '110 ขึ้นไป']].map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>
          <p class="hint">ค่าที่โรงพยาบาลมักสูงกว่าที่บ้าน: 140/90 ที่โรงพยาบาล เทียบได้กับ 135/85 ที่บ้าน</p>
          <p class="hint">ที่มา: สมาคมความดันโลหิตสูงแห่งประเทศไทย แนวทางวัดความดันที่บ้าน พ.ศ. 2565 และแนวทางการรักษา พ.ศ. 2567<br>“${SAY.crisis}” ใช้ตัวเลขเดียวกับระดับ 3 ของโรงพยาบาล ส่วน “${SAY.low}” ใช้เกณฑ์สากลทั่วไป</p>
        </details>
      </section>

      <section class="card">
        <h2>รายงานสำหรับแพทย์</h2>
        <label class="switch"><input type="checkbox" id="avgOn" ${st.showAvg ? 'checked' : ''}><span></span> แสดงค่าเฉลี่ยความดัน</label>
        <p class="hint">แยกเช้า กลางวัน เย็น</p>
      </section>

      <section class="card">
        <h2>เตือนเวลาวัดความดัน</h2>
        <label class="switch"><input type="checkbox" id="rmOn" ${rm.enabled ? 'checked' : ''}><span></span> เตือนตอนเปิดแอปอยู่</label>
        ${rm.enabled && 'Notification' in window && Notification.permission === 'denied' ? '<p class="hint">เครื่องนี้ปิดการแจ้งเตือนของแอปไว้ จะเห็นเฉพาะข้อความในแอป เปิดได้ในการตั้งค่าของเครื่อง</p>' : ''}
        <div class="times">
          ${PERIOD_KEYS.map(p => `<div class="time-row" ${use().periods.includes(p) ? '' : 'hidden'}>${Mascot.scene(p)}<span>${periodChip(p)}</span>${t24(`data-rt="${p}"`, PERIODS[p].th, rm[p])}</div>`).join('')}
        </div>
        <p class="rm-off"><b>ปิดแอปแล้ว แอปเตือนไม่ได้</b><br>เพิ่มเข้าปฏิทินให้เครื่องเตือนแทน</p>
        <p class="hint">เปลี่ยนเวลาแล้วต้องเพิ่มใหม่</p>
        <div class="actions"><button class="btn ghost" id="icsBtn">เพิ่มเข้าปฏิทิน</button></div>
      </section>

      <section class="card" id="backupCard">
        <h2>เก็บข้อมูลสำรอง</h2>
        <p class="hint top">ถ้าลบแอปหรือเปลี่ยนเครื่อง ข้อมูลจะหาย</p>
        <p class="bk-last">${lastBk ? `เก็บล่าสุด <b>${fmtDayList(lastBk)}</b>` : '<b>ยังไม่เคยเก็บ</b>'}</p>
        <div class="actions"><button class="btn primary" type="button" id="bkSave">เก็บข้อมูล</button>${restoreBtn('ghost')}</div>
        <p class="hint">ไฟล์มีข้อมูลสุขภาพ ส่งให้เฉพาะคนที่ไว้ใจ · ไม่รวมคลิปวัดความดัน</p>
      </section>`;

    $$('input[name=uiFs], input[name=uiBtn], input[name=uiNav]', el).forEach(i => i.addEventListener('change', () => {
      setUiPrefs({ fs: $('input[name=uiFs]:checked', el).value, btn: $('input[name=uiBtn]:checked', el).value, nav: $('input[name=uiNav]:checked', el).value });
      toast('ปรับขนาดแล้ว', 'ok');
    }));
    $('#uiReset', el).addEventListener('click', () => { setUiPrefs({ fs: 'm', btn: 'm', nav: 'm' }); render(); toast('คืนค่ามาตรฐานแล้ว', 'ok'); });

    // เปิดปิดสิ่งที่ใช้: มีผลทันที ไม่วาดทั้งหน้าใหม่ (ชื่อหรืออายุที่กำลังแก้อยู่จะได้ไม่หาย)
    const useC = $('#useCard', el), saveUse = msg => {
      const u = readUse(useC); S.setSettings({ use: u });
      if (!u.meals) resetDraft();
      drawNav(); updateReminderBar(); drawHero('settings');
      $$('[data-rt]', el).forEach(t => { t.closest('.time-row').hidden = !u.periods.includes(t.dataset.rt); });
      toast(msg, 'ok');
    };
    useC.addEventListener('change', e => {
      const i = e.target;
      if (!readUse(useC).periods.length) { i.checked = true; toast('ต้องมีอย่างน้อย 1 ช่วง', 'warn'); return; }
      saveUse(`${i.checked ? 'เปิด' : 'ปิด'}${i.name === 'usePd' ? `ช่วง${PERIODS[i.value].th}` : FEATS.find(x => x[0] === i.value)[2]}แล้ว`);
    });
    bindAll(useC, () => saveUse('เปิดทั้งหมดแล้ว'));
    $('#useCard', el).addEventListener('input', e => e.stopPropagation()); // บันทึกแล้วทันที ไม่นับว่ากรอกค้าง

    bindProfile(el, () => { dirty = false; toast('บันทึกข้อมูลแล้ว', 'ok'); thumbs(); });
    // บัตรตัวอย่างเปลี่ยนตามที่พิมพ์ทันที
    const pf = $('#pfForm', el), sx = () => $('[name=sex]:checked', pf);
    const drawCard = IDCard.mount($('#pfCard', el), { over: () => ({ name: pf.elements.name.value.trim(), age: num(pf.age.value), height: cmOf(pf.height.value), weight: kgOf(pf.weight.value), sex: sx() ? sx().value : '' }) });
    pf.addEventListener('input', () => drawCard(true));
    pf.addEventListener('change', () => drawCard(true));
    const thumbs = IDCard.picker($('#cardFrames', el), () => drawCard());
    pf.addEventListener('pf-photo', () => { drawCard(); thumbs(); });


    // ตารางเกณฑ์: แตะระดับไหน ตัวการ์ตูนของระดับนั้นเล่าให้ฟัง · เปิดมาชี้ระดับของค่าล่าสุดให้เลย
    const lastBP = S.list('bp').pop(), mineLv = lastBP ? (anyCrisis(lastBP) ? 'crisis' : recStatus(lastBP)) : '';
    const showRef = k => {
      const [, m, n] = REF.find(x => x[0] === k), box = $('#refTip', el);
      $$('[data-ref]', el).forEach(b => { b.classList.toggle('on', b.dataset.ref === k); b.setAttribute('aria-pressed', b.dataset.ref === k); });
      box.className = `br-tip ${k}`;
      box.innerHTML = `<p><b>${k === mineLv ? 'ครั้งล่าสุดของคุณ: ' : ''}${n}</b><span>${m}</span></p>`;
    };
    showRef(mineLv || 'normal');
    $('.bp-ref', el).addEventListener('click', e => { const b = e.target.closest('[data-ref]'); if (b) showRef(b.dataset.ref); });

    $('#redOn', el).addEventListener('change', e => { setUiPrefs({ red: e.target.checked }); toast(e.target.checked ? 'ใช้สีแดงมาตรฐานแล้ว' : 'ใช้สีอ่อนแล้ว', 'ok'); });
    $('#avgOn', el).addEventListener('change', e => {
      S.setSettings({ showAvg: e.target.checked });
      toast(e.target.checked ? 'รายงานจะแสดงค่าเฉลี่ย' : 'รายงานจะไม่แสดงค่าเฉลี่ย', 'ok');
    });
    $('#rmOn', el).addEventListener('change', async e => {
      const on = e.target.checked;
      if (on && 'Notification' in window && Notification.permission === 'default') {
        try { await Notification.requestPermission(); } catch { /* ignore */ }
      }
      S.setSettings({ reminders: { ...S.settings().reminders, enabled: on } });
      toast(on ? 'เปิดแล้ว จะเตือนเมื่อเปิดแอปอยู่' : 'ปิดการแจ้งเตือนแล้ว');
      render();
    });
    bindT24(el);
    $$('[data-rt]', el).forEach(i => i.addEventListener('change', () => {
      if (!i.value) return;
      S.setSettings({ reminders: { ...S.settings().reminders, [i.dataset.rt]: i.value } });
      toast('บันทึกเวลาแล้ว', 'ok');
    }));
    $('#icsBtn', el).addEventListener('click', () => download('bp-reminders.ics', buildICS(), 'text/calendar'));
    $('#bkSave', el).addEventListener('click', saveBackup);
    bindRestore(el);

  }

  function buildICS() {
    const rm = S.settings().reminders;
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const d = today().replace(/-/g, '');
    const ev = use().periods.map(p => [
      'BEGIN:VEVENT', `UID:bp-reminder-${p}@bplog.local`, `DTSTAMP:${stamp}`,
      `DTSTART:${d}T${rm[p].replace(':', '')}00`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY',
      `SUMMARY:วัดความดัน (${PERIODS[p].th})`, 'DESCRIPTION:นั่งพัก 5 นาทีก่อนวัด แล้วบันทึกค่าในแอป',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:วัดความดัน (${PERIODS[p].th})`, 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT',
    ].join('\r\n'));
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BP Log//TH', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n');
  }

  /* ---------------- แจ้งเตือน (ทำงานขณะเปิดแอป) ---------------- */
  const NOTI_KEY = 'bplog.notified';
  /** สถานะแต่ละช่วงของวันนี้: done = วัดแล้ว, late = ถึง/เลยเวลาแล้วแต่ยังไม่วัด, wait = ยังไม่ถึงเวลา */
  function periodStatus(todays) {
    const rm = S.settings().reminders;
    const now = new Date(), hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    return Object.fromEntries(PERIOD_KEYS.map(p => [p,
      todays.some(r => r.period === p) ? 'done' : hm >= rm[p] ? 'late' : 'wait']));
  }

  function dueReminders() {
    const rm = S.settings().reminders;
    if (!rm.enabled) return [];
    const now = new Date(), hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const todays = S.list('bp', today(), today());
    // ช่วงที่ "ถึงเวลาแล้ว" และยังไม่ได้วัด (ภายในช่วงนั้น)
    const mine = use().periods;
    return mine.filter((p, i) => {
      const next = mine[i + 1] ? rm[mine[i + 1]] : '23:59';
      return hm >= rm[p] && hm < next && !todays.some(r => r.period === p);
    });
  }
  function updateReminderBar() {
    const bar = $('#reminderBar');
    const due = dueReminders();
    const onBP = (location.hash || '#/bp').startsWith('#/bp');
    const p = due[0];
    const snoozeKey = `bplog.snooze.${today()}-${p}`;
    if (!due.length || onBP || sessionStorage.getItem(snoozeKey)) { bar.hidden = true; return; }
    bar.hidden = false;
    bar.innerHTML = `<div class="rb-card">
        <div class="rb-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M5 3 2 6M19 3l3 3"/></svg></div>
        <div class="rb-text"><b>ถึงเวลาวัดความดัน</b><span>ช่วง${PERIODS[p].th} · นั่งพัก 5 นาทีก่อนวัด</span></div>
        <div class="rb-actions"><a href="#/bp" class="btn primary">วัดเลย</a><button type="button" class="btn ghost" id="rbLater">ไว้ทีหลัง</button></div>
      </div>`;
    $('#rbLater', bar).addEventListener('click', () => { sessionStorage.setItem(snoozeKey, '1'); bar.hidden = true; });
  }
  /** แจ้งเตือนของเครื่อง: มือถือต้องส่งผ่าน service worker (new Notification ใช้ได้แค่คอมพิวเตอร์) */
  async function systemNotify(title, opt) {
    try {
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      if (reg) await reg.showNotification(title, opt); else new Notification(title, opt);
    } catch { /* ข้อความในแอปยังขึ้นเสมอ */ }
  }
  function checkReminders() {
    if (S.isDemo() || onboarding()) return;
    updateReminderBar();
    const due = dueReminders(); if (!due.length) return;
    let sent = {};
    try { sent = JSON.parse(localStorage.getItem(NOTI_KEY)) || {}; } catch { /* ignore */ }
    due.forEach(p => {
      const k = `${today()}-${p}`;
      if (sent[k]) return;
      sent[k] = 1;
      if ('Notification' in window && Notification.permission === 'granted') {
        systemNotify('ถึงเวลาวัดความดัน', { body: `ช่วง${PERIODS[p].th} นั่งพัก 5 นาทีก่อนวัด`, tag: k, icon: 'icons/icon-192.png' });
      }
      toast(`⏰ ถึงเวลาวัดความดันช่วง${PERIODS[p].th}`, 'warn');
    });
    // เก็บเฉพาะ 3 วันล่าสุด
    const keep = addDays(today(), -3);
    Object.keys(sent).forEach(k => { if (k.slice(0, 10) < keep) delete sent[k]; });
    localStorage.setItem(NOTI_KEY, JSON.stringify(sent));
  }

  /* iPhone: หลังปิดคีย์บอร์ด แถบเมนูล่างค้างลอยกลางจอ → ซ่อนตอนพิมพ์ แล้ววางตำแหน่งใหม่ตอนคีย์บอร์ดปิด */
  const vv = window.visualViewport;
  if (vv) {
    const typing = () => /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || '');
    const sync = () => {
      const on = typing() && window.innerHeight - vv.height * vv.scale > 120;
      const was = document.body.classList.contains('kb-open');
      document.body.classList.toggle('kb-open', on);
      if (was && !on) requestAnimationFrame(() => { const y = window.scrollY; window.scrollTo(0, y + 1); window.scrollTo(0, y); });
    };
    vv.addEventListener('resize', sync);
    document.addEventListener('focusout', () => setTimeout(sync, 150));
  }

  /* ---------------- กรอกค้างอยู่ไหม / กลับมาเปิดแอปหลังพักไว้นาน ---------------- */
  main.addEventListener('input', () => { dirty = true; });
  window.BPBusy = () => dirty || !!mealDraft.editing || mealDraft.items.length > 0 || !!clipBusy || !!$('.modal-back, .logo-zoom, .rg, #intro');
  window.addEventListener('bplog-full', () => setTimeout(() => toast('พื้นที่ในเครื่องเต็ม บันทึกไม่ได้ ลองลบรูปหรือแอปที่ไม่ใช้', 'warn')));
  // อีกหน้าต่างบันทึกข้อมูล → ใช้ข้อมูลล่าสุด
  window.addEventListener('storage', e => { if (e.key === 'bplog.v1' && S.sync() && !window.BPBusy()) render(); });
  let hidAt = 0, hidDay = '';
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hidAt = Date.now(); hidDay = today(); if (!$('#lock')) sawApp(); return; }
    if (nap) nap(true); lastTouch = Date.now(); wake(); // กลับเข้าแอป → เห็นหน้าเดิมทันที ไม่ใช่จอพัก
    if (S.sync() && !window.BPBusy()) render();
    // วันที่ เวลา และช่วงที่แนะนำบนจอเก่าแล้ว → วาดใหม่ (ถ้าไม่ได้กรอกค้างไว้)
    if (hidAt && (Date.now() - hidAt > 5 * 60000 || hidDay !== today()) && !window.BPBusy()) { resetDraft(); render(); }
    checkReminders(); lateNight();
    if (!$('#lock')) welcomeSoon();
  });
  // ขอให้เบราว์เซอร์ไม่ล้างข้อมูลเองเมื่อพื้นที่เหลือน้อย
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  /* =========================================================
     ไม่ได้แตะจอนาน: ตัวการ์ตูนง่วงแล้วหลับ → จอพักท้องฟ้ามีนาฬิกาใหญ่ · หายไปหลายวัน: ฉากต้อนรับกลับมา
     ไม่ขึ้นตอนกรอกค้าง มีป๊อปอัป หรือแป้นพิมพ์เปิดอยู่ · จอพักไม่ขึ้นในหน้าสรุปและรายงาน (อาจกำลังเปิดให้หมอดู)
     ========================================================= */
  const DOZE = 25e3, NAP = 90e3, AWAY = 3; // มือถือส่วนใหญ่ดับจอเองใน 30 วินาที – 2 นาที
  const calmUI = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastTouch = Date.now(), dozing = 0, nap = null; // nap = ฟังก์ชันปิดจอพักที่เปิดอยู่
  const restless = () => document.hidden || document.body.matches('.gated, .kb-open') || onboarding() || $('#lock, #splash') || window.BPBusy() || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
  function doze() {
    const pal = $('.hero-pal'); if (!pal || $('#hero').hidden || $('#hero').classList.contains('open') || dozing) return;
    dozing = 1; pal.classList.remove('talk', 'hop', 'nod'); pal.classList.add('yawn');
    doze.t = setTimeout(() => {
      dozing = 2; pal.classList.remove('yawn'); pal.classList.add('doze');
      pal.insertAdjacentHTML('beforeend', '<span class="hero-zz" aria-hidden="true"><i>Z</i><i>z</i><i>z</i></span>');
    }, calmUI() ? 0 : 2600);
  }
  /** ตื่น: at = จุดที่แตะ (แตะโดนข้อความหรือปุ่มของตัวการ์ตูน → ไม่เปลี่ยนคำพูด ให้ปุ่มทำงานตามปกติ) */
  function wake(at) {
    if (!dozing) return;
    clearTimeout(doze.t); const slept = dozing === 2, pal = $('.hero-pal'); dozing = 0;
    $$('.hero-zz').forEach(z => z.remove());
    if (!pal) return;
    pal.classList.remove('yawn', 'doze');
    if (!slept || !at) return;
    if (!(at.closest && at.closest('.hero-pal'))) heroHop();
  }
  /** ฉากท้องฟ้าเต็มจอ (จอพัก และฉากต้อนรับ) → { el, close } · ปุ่มย้อนกลับของเครื่องปิดได้เหมือนป๊อปอัป */
  function skyScene(cls, label, html, onClose) {
    const el = document.createElement('section'), bar = $('meta[name=theme-color]'), color = bar.content, foc = document.activeElement;
    el.className = `modal-back lock scene-full ${cls} no-print`; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', label);
    el.innerHTML = `<div class="lk-sky">${Sky.html()}</div>${html}`;
    const paint = () => { el.dataset.sky = Sky.at(new Date().getHours()); if (el.isConnected) bar.content = getComputedStyle(el).getPropertyValue('--sky1').trim(); };
    paint(); document.body.append(el); paint();
    let shut = false;
    const close = now => {
      if (shut) return; shut = true; bar.content = color; document.removeEventListener('keydown', esc_, true);
      const end = () => { el.remove(); if (onClose) onClose(); };
      if (now === true || !el.animate) { end(); return; }
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calmUI() ? 160 : 420, easing: 'ease-in', fill: 'forwards' });
      setTimeout(end, calmUI() ? 170 : 430);
      if (foc && foc !== document.body && foc.isConnected) foc.focus({ preventScroll: true });
    };
    const esc_ = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc_, true);
    return { el, close, paint };
  }
  const CLOUD = '<svg class="sc-cloud" viewBox="0 0 200 74" aria-hidden="true"><path d="M34 70a27 27 0 0 1 3-54 40 40 0 0 1 72-8 33 33 0 0 1 50 19 22 22 0 0 1 5 43z" fill="#fff"/></svg>';
  function startNap() {
    if (nap) return;
    const day = today(), night = Sky.at(new Date().getHours()) === 'night';
    const sc = skyScene('napping', 'จอพัก', `<div class="lk-top"><span class="lk-date"></span><b class="lk-time num"></b><span class="sc-due" role="status"></span></div>
      <div class="sc-ride"><div class="sc-bob"><span class="sc-pal ${night ? 'doze' : ''}">${Mascot('heart')}${night ? '<span class="hero-zz" aria-hidden="true"><i>Z</i><i>z</i><i>z</i></span>' : ''}</span>${CLOUD}</div></div>
      <button type="button" class="sc-back" data-ax="back">แตะจอเพื่อกลับ</button>`, () => {
      clearInterval(tick); nap = null; lastTouch = Date.now();
      if (day !== today() && !window.BPBusy()) { resetDraft(); render(); } // ข้ามวันระหว่างพักจอ
    });
    const clock = () => { const d = new Date(); $('.lk-time', sc.el).textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}`; $('.lk-date', sc.el).textContent = fmtFull(d); const p = dueReminders()[0]; $('.sc-due', sc.el).textContent = p ? `ถึงเวลาวัดความดันช่วง${PERIODS[p].th}` : ''; sc.paint(); };
    clock(); const tick = setInterval(clock, 5000);
    nap = sc.close; wake();
    sc.el.addEventListener('click', () => sc.close());
  }
  ['pointerdown', 'keydown', 'wheel', 'touchmove', 'input'].forEach(n => document.addEventListener(n, e => { lastTouch = Date.now(); if (dozing) wake(e.target); }, { capture: true, passive: true }));
  window.addEventListener('scroll', () => { lastTouch = Date.now(); if (dozing) wake(); }, { passive: true });
  setInterval(() => {
    const idle = Date.now() - lastTouch;
    if (idle < DOZE || nap) return;
    if (restless()) { wake(); return; }
    if (idle >= NAP && !/^#\/(summary|report)/.test(location.hash)) startNap(); else doze();
  }, 2000);

  /* หายไปหลายวัน → หมอหัวใจวิ่งมารับ (เก็บแค่วันที่เปิดล่าสุดในเครื่องนี้) */
  const LAST_KEY = 'bplog.last';
  const lateNight = () => { const d = new Date(), h = d.getHours(); if (S.isDemo() || onboarding() || !(h >= 23 || h < 4)) return; const k = h < 4 ? addDays(today(), -1) : today(), l = stored(LATE_KEY, []); if (!l.includes(k)) store(LATE_KEY, [...l, k].slice(-14)); };
  const sawApp = () => { try { if (!S.isDemo() && !needProfile()) localStorage.setItem(LAST_KEY, today()); } catch { /* ignore */ } };
  const awayDays = () => { const k = localStorage.getItem(LAST_KEY); return /^\d{4}-\d\d-\d\d$/.test(k || '') ? Math.round((toDate(today()) - toDate(k)) / 864e5) : 0; };
  function welcomeSoon() {
    clearTimeout(welcomeSoon.t);
    if (!installed || S.isDemo() || onboarding()) return;
    const n = awayDays();
    if (n < AWAY) { sawApp(); return; }
    let tries = 0;
    const go = () => {
      if ($('#lock, .modal-back, .logo-zoom')) { if (++tries < 40) welcomeSoon.t = setTimeout(go, 500); return; } // รอป๊อปอัปอื่นปิดก่อน
      if (document.hidden || window.BPBusy()) return;
      welcomeBack(n);
    };
    welcomeSoon.t = setTimeout(go, 900);
  }
  function welcomeBack(n) {
    sawApp(); wake();
    const name = esc(Sign.first(S.settings().name)), gang = n > 7;
    const hearts = [8, 24, 41, 58, 74, 90].map((x, i) => `<svg viewBox="0 0 24 24" style="left:${x}%;--d:${(i * 0.55 + 0.9).toFixed(2)}s;--s:${[22, 30, 18, 26, 20, 28][i]}px"><path d="M12 21C4 15 2 11 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 3-2 7-10 13z" fill="${['#ff6b81', '#ffc928', '#ff8fa3', '#7fe0e6', '#ff6b81', '#ffd6de'][i]}"/></svg>`).join('');
    const pal = (k, c) => `<span class="wb-pal ${c}"><i>${Mascot(k)}</i></span>`;
    const sc = skyScene('comeback', 'ยินดีต้อนรับกลับมา', `<div class="wb-hearts" aria-hidden="true">${hearts}</div>
      <div class="wb-say"><h2 tabindex="-1">คิดถึงจัง คุณ${name}</h2><p>${n > 60 ? 'ไม่เจอกันนานเลย' : `ไม่เจอกัน ${n} วันแล้ว`} ดีใจที่กลับมานะ</p></div>
      <div class="wb-gang ${gang ? 'all' : ''}" aria-hidden="true">${gang ? pal('apple', 'l2') + pal('moonGood', 'l1') : ''}${pal('yay', 'me')}${gang ? pal('drop', 'r1') : ''}</div>
      <div class="wb-act"><button type="button" class="btn primary big" data-wb="go">วัดความดันกัน</button><button type="button" class="btn ghost big" data-ax="back">ไว้ก่อน</button></div>`);
    $('h2', sc.el).focus({ preventScroll: true });
    sc.el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.wb) { sc.close(true); $('#navBP').click(); } else { sc.close(); setTimeout(heroHop, 450); }
    });
  }

  /* ช่องเลือกวันที่ของเครื่องอาจขึ้นเป็นปี ค.ศ. (2026) → บอกวันที่แบบ พ.ศ. ไว้ใต้ช่อง */
  const beDates = () => { beDates.on = 0; $$('label.field > input[type=date]').forEach(i => {
    let t = i.nextElementSibling; if (!t || !t.matches('.be-day')) { t = document.createElement('small'); t.className = 'be-day'; i.after(t); }
    const v = i.value ? fmtFull(toDate(i.value.slice(0, 10))) : ''; if (t.textContent !== v) t.textContent = v;
  }); };
  // คอม: กดตรงไหนของช่องก็เปิดปฏิทิน (มือถือเปิดเองอยู่แล้ว)
  document.addEventListener('click', e => { const i = e.target.closest('.be-pick input'); if (i && i.showPicker && matchMedia('(pointer: fine)').matches) try { i.showPicker(); } catch { /* ignore */ } });
  const beSoon = () => { if (!beDates.on) beDates.on = requestAnimationFrame(beDates); };
  new MutationObserver(ms => { if (ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && !n.matches('.be-day')))) beSoon(); }).observe(document.body, { childList: true, subtree: true });
  ['input', 'change'].forEach(t => document.addEventListener(t, e => { if (/^date/.test(e.target.type)) beSoon(); }));

  /* ---------------- start ---------------- */
  IDCard.init({
    data: () => { const p = S.settings(), w = lastWeight(); return { name: p.name, age: p.age, sex: p.sex, height: p.height, weight: w ? w.value : null, photo: p.photo }; },
    esc, toast, loadPhoto, needFlip,
  });
  if (demoLink) { if (!/^#\/(summary|report)/.test(location.hash)) history.replaceState(null, '', '#/report'); setDemo(true); }
  lateNight();
  render();
  openLock();
  const newUser = installed && !S.isDemo() && needProfile() && !S.settings().name && S.isEmpty();
  if (document.documentElement.classList.contains('boot')) {
    window.bootStarted = true;
    if (newUser) Intro.open(() => { window.scrollTo(0, 0); if (Wow.ok()) Wow.rise([...main.children], 150); }); else openLogo(true);
  }
  else $('#splash').remove();
  checkReminders();
  setInterval(checkReminders, 30000);
})();
