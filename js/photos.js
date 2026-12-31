/* รูปอาหาร: ย่อให้เล็กแล้วเก็บใน IndexedDB (ไม่ใส่ใน localStorage เพราะพื้นที่น้อย) */
const Photos = (() => {
  const DB = 'bplog-photos', STORE = 'photos';
  let dbp = null;
  function db() {
    if (!dbp) dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction(STORE, mode);
      const req = fn(t.objectStore(STORE));
      t.oncomplete = () => res(req && req.result);
      t.onerror = () => rej(t.error);
    });
  }

  /** ย่อรูปด้านยาวสุด max px → Blob JPEG */
  function shrink(file, max = 720, q = 0.72) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(b => (b ? res(b) : rej(new Error('แปลงรูปไม่สำเร็จ'))), 'image/jpeg', q);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('เปิดรูปไม่ได้')); };
      img.src = url;
    });
  }

  const urls = new Map();
  return {
    shrink,
    put: (id, blob) => { urls.delete(id); return tx('readwrite', s => s.put(blob, id)); },
    del: id => { urls.delete(id); return tx('readwrite', s => s.delete(id)); },
    /** object URL ของรูป (แคชไว้) หรือ null */
    async url(id) {
      if (urls.has(id)) return urls.get(id);
      try {
        const b = await tx('readonly', s => s.get(id));
        const u = b ? URL.createObjectURL(b) : null;
        urls.set(id, u);
        return u;
      } catch { return null; }
    },
  };
})();

/* คลิปวัดความดัน: ไฟล์ที่คนไข้แนบเอง เก็บใน IndexedDB ของเครื่องนี้เท่านั้น ใช้ id เดียวกับผลวัด ไม่ส่งออกไปไหน */
const Clips = (() => {
  const DB = 'bplog-clips', STORE = 'clips', MAX_SEC = 120, MAX_MB = 400, RAW_MB = 150;
  const ids = new Set();
  let dbp = null;
  const fail = msg => Object.assign(new Error(msg), { say: msg });
  function db() {
    if (!dbp) {
      dbp = new Promise((res, rej) => {
        const r = indexedDB.open(DB, 1);
        r.onupgradeneeded = () => r.result.createObjectStore(STORE);
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      dbp.catch(() => { dbp = null; });
    }
    return dbp;
  }
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction(STORE, mode);
      const req = fn(t.objectStore(STORE));
      t.oncomplete = () => res(req.result);
      t.onerror = t.onabort = () => rej(t.error || new Error('abort')); // พื้นที่เต็ม = onabort
    });
  }
  /** เปิดอ่านได้จริงไหม ยาวเท่าไร (วินาที) */
  function probe(file) {
    return new Promise((res, rej) => {
      const v = document.createElement('video'), url = URL.createObjectURL(file);
      const end = (f, x) => { clearTimeout(t); v.onloadedmetadata = v.onerror = null; v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); f(x); };
      const bad = () => end(rej, fail('เปิดคลิปนี้ไม่ได้ ลองถ่ายใหม่'));
      const t = setTimeout(bad, 15000);
      v.onloadedmetadata = () => (v.videoWidth ? end(res, v.duration) : bad());
      v.onerror = bad;
      v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.src = url; v.load();
    });
  }
  return {
    MAX_SEC,
    ready: tx('readonly', s => s.getAllKeys()).then(k => k.forEach(id => ids.add(id))).catch(() => {}),
    has: id => ids.has(id),
    /** ตรวจแล้วเก็บ · ไม่ผ่าน = โยน error ที่มี .say ไว้บอกผู้ใช้ */
    async add(id, file) {
      if (file.type && !file.type.startsWith('video/')) throw fail('ไฟล์นี้ไม่ใช่คลิปวิดีโอ');
      if (file.size > MAX_MB * 1e6) throw fail('คลิปใหญ่เกินไป ลองถ่ายใหม่ให้สั้นลง');
      const sec = await probe(file);
      if (Number.isFinite(sec) && sec >= MAX_SEC + 1) throw fail(`คลิปยาวเกิน ${MAX_SEC / 60} นาที เลือกคลิปที่สั้นกว่านี้`);
      // เหลือที่ว่างไว้ให้ข้อมูลสุขภาพเสมอ
      const e = await (navigator.storage && navigator.storage.estimate ? navigator.storage.estimate().catch(() => null) : null);
      const full = fail('พื้นที่ในเครื่องไม่พอ ลบคลิปเก่าก่อน');
      if (e && e.quota && e.quota - e.usage < file.size + 50e6) throw full;
      try { await tx('readwrite', s => s.put(file, id)); }
      catch (err) {
        if (err && err.name === 'QuotaExceededError') throw full;
        // บางเครื่องเก็บไฟล์ตรงๆ ไม่ได้ → เก็บเป็นข้อมูลดิบแทน (ต้องโหลดทั้งไฟล์เข้าแรม คลิปใหญ่มากแอปจะเด้ง)
        if (file.size > RAW_MB * 1e6) throw fail('เครื่องนี้เก็บคลิปใหญ่ขนาดนี้ไม่ได้ ลองถ่ายให้สั้นลง');
        try { const buf = await file.arrayBuffer(); await tx('readwrite', s => s.put({ buf, type: file.type }, id)); }
        catch { throw fail('เก็บคลิปไม่ได้ ลองอีกครั้ง'); }
      }
      ids.add(id);
    },
    async get(id) {
      const v = await tx('readonly', s => s.get(id));
      return v ? (v.buf ? new Blob([v.buf], { type: v.type }) : v) : null;
    },
    async del(id) { await tx('readwrite', s => s.delete(id)); ids.delete(id); },
  };
})();
