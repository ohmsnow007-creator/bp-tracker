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
