/* =========================================================
   Data model + local storage (local-first, ไม่ต้องมี server)
   ---------------------------------------------------------
   เก็บทุกอย่างใน localStorage key "bplog.v1" เป็น JSON ก้อนเดียว:

   {
     version: 1,
     bp: [                         // บันทึกความดันโลหิต
       { id, ts: "YYYY-MM-DDTHH:mm",  // เวลาท้องถิ่น (ไม่มี timezone)
         period: "morning"|"noon"|"evening",
         sys: 128, dia: 82, pulse: 72|null, note: "",        // วัด 2 ครั้ง → ครั้งล่าสุด (ทั้งสองครั้งอยู่ใน r1, r2)
         r1: { sys, dia, pulse }, r2: { sys, dia, pulse } }  // มีเฉพาะรอบที่วัดครบ 2 ครั้ง
     ],
     metrics: [                    // น้ำหนัก / น้ำตาลในเลือด (ไม่บังคับ)
       { id, ts, kind: "weight", value: 68.5, note: "" },          // kg
       { id, ts, kind: "glucose", value: 105, context: "fasting"|"before"|"after"|"random", note: "" } // mg/dL
     ],
     meals: [                      // บันทึกการกิน
       { id, ts, meal: "breakfast"|"lunch"|"dinner"|"snack",
         text: "โน้ต", tags: ["salty","sweet","oily"],
         items: [{ name: "ข้าวมันไก่", kcal: 600, na: 1180, qty: 1 }], kcal: 600,  // แคลอรี่รวม (ประมาณ)
         photo: true }             // มีรูป → เก็บใน IndexedDB (Photos) ด้วย id เดียวกัน
     ],
     sleep: [                      // การนอน (1 รายการ/คืน, ts = วันและเวลาที่ตื่น)
       { id, ts, bed: "22:30", wake: "06:00", mins: 450, quality: "good"|"ok"|"poor" }
     ],
     labs: [                       // ผลเจาะเลือด (ts = วันที่ตรวจ)
       { id, ts, values: { hba1c: 6.1, ldl: 128, ... }, note: "" }
     ],
     settings: {
       name: "",                   // ชื่อผู้ป่วย (ใช้ในรายงาน)
       age: 62,                    // อายุตามที่กรอก · น้ำหนักเก็บใน metrics
       photo: "data:image/jpeg…",   // รูปโปรไฟล์ 320px (ไม่บังคับ)
       thresholds: { sysHigh:135, diaHigh:85, sysRaised:125, diaRaised:75, sysLow:90, diaLow:60 },
       reminders: { enabled:false, morning:"07:00", noon:"12:00", evening:"19:00" },
       use: { periods:["morning","evening"], meals:true, sleep:true, labs:false }  // สิ่งที่คนนี้เลือกใช้ · null = ยังไม่ได้เลือก
     }
   }

   ทุก collection เรียงตาม ts จากเก่าไปใหม่เสมอ
   ใช้ ts.slice(0,10) เป็น "day key" (YYYY-MM-DD) สำหรับกรองช่วงวัน
   ========================================================= */
const Store = (() => {
  const KEY = 'bplog.v1';
  const COLLECTIONS = ['bp', 'metrics', 'meals', 'sleep', 'labs'];

  const DEFAULT_SETTINGS = {
    name: '', age: null, height: null, sex: '', photo: '', // sex: m / f / '' = ไม่ระบุ
    // เกณฑ์ความดันที่วัดที่บ้าน: สมาคมความดันโลหิตสูงแห่งประเทศไทย 2565 (PMC9532919) ปกติ < 125/75 · ค่อนข้างสูง 125–134/75–84 · สูง ≥ 135/85 · ต่ำ < 90/60 เป็นเกณฑ์สากลทั่วไป
    thresholds: { sysHigh: 135, diaHigh: 85, sysRaised: 125, diaRaised: 75, sysLow: 90, diaLow: 60 },
    showAvg: false, // ค่าเฉลี่ยความดันในรายงานแพทย์ (ปิดไว้ก่อน)
    reminders: { enabled: false, morning: '07:00', noon: '12:00', evening: '19:00' },
    use: null, // ยังไม่ได้เลือก → แอปถามก่อนเริ่มใช้งาน
  };
  /** ช่วงที่วัดต้องมีอย่างน้อย 1 ช่วง · อ่านไม่ได้ = ถือว่ายังไม่ได้เลือก */
  const useOf = u => {
    const periods = u && typeof u === 'object' && Array.isArray(u.periods) ? ['morning', 'noon', 'evening'].filter(p => u.periods.includes(p)) : [];
    return periods.length ? { periods, ...Object.fromEntries(['meals', 'sleep', 'labs', 'body', 'bmi', 'summary', 'report', 'party', 'buddy'].map(k => [k, u[k] !== false])) } : null;
  };

  const fresh = () => ({
    version: 1, bp: [], metrics: [], meals: [], sleep: [], labs: [],
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
  });

  /** เก็บเฉพาะรายการที่มีวันเวลาถูกต้อง รายการที่เสียต้องไม่ทำให้ทั้งแอปเปิดไม่ได้ */
  const good = a => (Array.isArray(a) ? a.filter(r => r && typeof r === 'object' && typeof r.ts === 'string' && /^\d{4}-\d\d-\d\d/.test(r.ts)) : []);
  const count = d => COLLECTIONS.reduce((n, c) => n + (d && Array.isArray(d[c]) ? d[c].length : 0), 0);

  /** วัด 2 ครั้ง: sys/dia = ครั้งล่าสุด (รุ่นก่อน 1.20 เก็บเป็นค่าเฉลี่ย · ค่าจริงทั้งสองครั้งอยู่ใน r1/r2 ครบ) */
  const two = r => (r.r1 && r.r2 && r.r2.sys > 0 && r.r2.dia > 0 ? { ...r, sys: r.r2.sys, dia: r.r2.dia, pulse: r.r2.pulse || r.r1.pulse || null } : r);

  function normalize(d) {
    const base = fresh();
    if (!d || typeof d !== 'object') return base;
    const s = d.settings || {};
    return {
      version: 1,
      bp: good(d.bp).filter(r => r.sys > 0 && r.dia > 0).map(two),
      metrics: good(d.metrics),
      meals: good(d.meals).map(r => (Array.isArray(r.tags) ? r : { ...r, tags: [] })),
      sleep: good(d.sleep),
      labs: good(d.labs).filter(r => r.values),
      settings: {
        ...base.settings, ...s, showAvg: s.showAvg === true,
        thresholds: { ...base.settings.thresholds }, // มาตรฐานทางการแพทย์ แก้ไม่ได้
        reminders: { ...base.settings.reminders, ...(s.reminders || {}) },
        use: useOf(s.use),
      },
    };
  }

  function load() {
    let raw = null;
    try {
      raw = localStorage.getItem(KEY);
      const d = JSON.parse(raw), n = normalize(d);
      if (count(n) < count(d)) localStorage.setItem(KEY + '.broken', raw); // มีรายการเสีย → เก็บต้นฉบับไว้
      seen = raw;
      return n;
    }
    catch {
      // ข้อมูลอ่านไม่ได้: เก็บของเดิมแยกไว้ก่อน ไม่ให้การบันทึกครั้งต่อไปทับหาย
      try { if (raw) localStorage.setItem(KEY + '.broken', raw); } catch { /* ignore */ }
      return fresh();
    }
  }

  /* ---------- ไฟล์ข้อมูลสำรอง: ไฟล์มาจากนอกแอป ต้องตรวจทุกช่องก่อนใช้ ---------- */
  const plain = v => typeof v !== 'string' || !/[<>"'&`]/.test(v);
  const FREE = ['note', 'text', 'name']; // ช่องที่ผู้ใช้พิมพ์เอง (หน้าจอแปลงอักขระพิเศษให้แล้ว)
  const cleanTree = (o, depth = 0) => depth < 5 && Object.entries(o).every(([k, v]) => plain(k) && k !== '__proto__'
    && (v && typeof v === 'object' ? cleanTree(v, depth + 1) : FREE.includes(k) ? v == null || (typeof v === 'string' && v.length <= 2000) : plain(v)));
  const isNum = v => typeof v === 'number' && Number.isFinite(v);
  const numOr = v => v == null || isNum(v);
  const okBP = r => isNum(r.sys) && isNum(r.dia) && numOr(r.pulse);
  const CHECK = {
    bp: r => ['morning', 'noon', 'evening'].includes(r.period) && okBP(r) && (!r.r1 || okBP(r.r1)) && (!r.r2 || okBP(r.r2)),
    metrics: r => ['weight', 'glucose'].includes(r.kind) && isNum(r.value),
    meals: r => ['breakfast', 'lunch', 'dinner', 'snack'].includes(r.meal) && numOr(r.kcal)
      && (r.items == null || (Array.isArray(r.items) && r.items.every(i => i && typeof i.name === 'string' && numOr(i.kcal) && numOr(i.qty) && numOr(i.na)))),
    sleep: r => isNum(r.mins),
    labs: r => r.values && typeof r.values === 'object' && Object.values(r.values).every(numOr),
  };
  function cleanSettings(s) {
    const out = {}, o = s && typeof s === 'object' ? s : {};
    if (typeof o.name === 'string') out.name = o.name.slice(0, 80);
    if (Number.isInteger(o.age) && o.age >= 1 && o.age <= 120) out.age = o.age;
    if (isNum(o.height) && o.height >= 50 && o.height <= 250) out.height = o.height;
    if (o.sex === 'm' || o.sex === 'f') out.sex = o.sex;
    if (o.showAvg === true) out.showAvg = true;
    if (typeof o.photo === 'string' && /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(o.photo)) out.photo = o.photo;
    const rm = o.reminders && typeof o.reminders === 'object' ? o.reminders : {}, r = {};
    ['morning', 'noon', 'evening'].forEach(p => { if (/^\d\d:\d\d$/.test(rm[p])) r[p] = rm[p]; });
    if (typeof rm.enabled === 'boolean') r.enabled = rm.enabled;
    out.reminders = r;
    out.use = useOf(o.use);
    return out;
  }

  let seen = null; // ข้อมูลในเครื่องครั้งล่าสุดที่หน้านี้รู้จัก
  let data = load();
  let real = null; // ระหว่างดูตัวอย่าง: ข้อมูลจริงพักไว้ตรงนี้ และไม่มีการบันทึกลงเครื่อง
  COLLECTIONS.forEach(sortColl);

  /** เปิดแอปไว้สองหน้าต่าง: อ่านข้อมูลล่าสุดก่อนแก้ ไม่ให้ทับรายการของอีกหน้าต่าง → true = มีของใหม่ */
  function sync() {
    if (real) return false;
    let raw; try { raw = localStorage.getItem(KEY); } catch { return false; }
    if (raw === seen || !raw) return false;
    try { data = normalize(JSON.parse(raw)); } catch { return false; }
    seen = raw; COLLECTIONS.forEach(sortColl);
    return true;
  }
  function save() {
    if (real) return;
    const raw = JSON.stringify(data);
    try { localStorage.setItem(KEY, raw); seen = raw; }
    catch (e) { window.dispatchEvent(new Event('bplog-full')); throw e; } // พื้นที่เต็ม → app.js แจ้งผู้ใช้
  }
  function sortColl(c) { data[c].sort((a, b) => a.ts.localeCompare(b.ts)); }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  return {
    DEFAULT_SETTINGS,

    /** รายการใน collection ช่วงวัน from..to (YYYY-MM-DD, รวมปลายทั้งสอง) */
    list(coll, from, to) {
      return data[coll].filter(r => {
        const d = r.ts.slice(0, 10);
        return (!from || d >= from) && (!to || d <= to);
      });
    },
    get(coll, id) { return data[coll].find(r => r.id === id); },
    uid,
    sync,
    add(coll, rec) {
      sync();
      const r = { id: uid(), ...rec };
      data[coll].push(r); sortColl(coll);
      try { save(); } catch (e) { data[coll] = data[coll].filter(x => x !== r); throw e; } // ไม่ค้างรายการที่เก็บไม่สำเร็จ
      return r;
    },
    update(coll, id, patch) {
      sync();
      const r = data[coll].find(x => x.id === id);
      if (!r) return false; // ถูกลบไปแล้วจากอีกหน้าต่าง
      const old = { ...r };
      Object.assign(r, patch); sortColl(coll);
      try { save(); } catch (e) { Object.assign(r, old); sortColl(coll); throw e; } // เก็บไม่สำเร็จ → คืนค่าเดิม
      return true;
    },
    remove(coll, id) { sync(); data[coll] = data[coll].filter(r => r.id !== id); save(); },

    settings() { return data.settings; },
    setSettings(patch) { sync(); data.settings = normalize({ ...data, settings: { ...data.settings, ...patch } }).settings; save(); },

    exportJSON() { return JSON.stringify({ app: 'LEK Health', ...(real || data) }); },
    /** อ่านไฟล์สำรอง ยังไม่บันทึก → { data, count, bad } · ไฟล์ใช้ไม่ได้ = โยน error */
    readBackup(text) {
      const d = JSON.parse(String(text).replace(/^\uFEFF/, ''));
      if (!d || typeof d !== 'object' || !COLLECTIONS.every(c => Array.isArray(d[c]))) throw new Error('not a backup');
      const pick = {};
      COLLECTIONS.forEach(c => { pick[c] = good(d[c]).filter(r => typeof r.id === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(r.ts) && cleanTree(r) && CHECK[c](r)); });
      const out = normalize({ ...pick, settings: cleanSettings(d.settings) });
      return { data: out, count: count(out), bad: count(d) - count(out) };
    },
    /** รวมข้อมูลจากไฟล์เข้ากับของในเครื่อง: ของเดิมในเครื่องไม่หาย รายการซ้ำไม่เพิ่ม → จำนวนที่เพิ่ม */
    mergeBackup(d) {
      sync();
      const old = data, cur = data.settings, fresh2 = !(cur.name && cur.age);
      const next = { ...data };
      let added = 0;
      COLLECTIONS.forEach(c => {
        const have = new Set(data[c].map(r => r.id));
        const more = d[c].filter(r => !have.has(r.id));
        added += more.length; next[c] = [...data[c], ...more];
      });
      next.settings = fresh2 ? { ...d.settings } : { ...cur, height: cur.height || d.settings.height, sex: cur.sex || d.settings.sex, photo: cur.photo || d.settings.photo };
      data = normalize(next); COLLECTIONS.forEach(sortColl);
      try { save(); } catch (e) { data = old; throw e; } // เก็บไม่สำเร็จ → ของเดิมอยู่ครบ
      return added;
    },
    /** ดูข้อมูลตัวอย่าง (ส่ง null = กลับไปใช้ข้อมูลจริง) */
    demo(d) {
      if (d) { real = real || data; data = normalize(d); COLLECTIONS.forEach(sortColl); }
      else if (real) { data = real; real = null; }
    },
    isDemo() { return !!real; },

    clearAll() { data = fresh(); save(); },
    isEmpty() { return COLLECTIONS.every(c => data[c].length === 0); },
  };
})();
