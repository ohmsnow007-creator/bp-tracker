/* ระบบอัปเดต: บังคับใช้เวอร์ชันล่าสุดเสมอ
   - มีเวอร์ชันใหม่บนเว็บ → โหลดใหม่ให้อัตโนมัติ
   - หลังอัปเดต → ป๊อปอัปแจ้งเลขเวอร์ชัน + รายละเอียด (ครั้งเดียว) */
(() => {
  const APP_VERSION = '1.4.3';
  window.APP_VERSION = APP_VERSION;
  const SEEN = 'bplog.seenVersion';

  const supported = 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost');
  let reg = null, busy = false;

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function fetchInfo() {
    try {
      const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
      return r.ok ? await r.json() : null;
    } catch { return null; }
  }

  /** บนเว็บมีเวอร์ชันใหม่กว่าที่เปิดอยู่ → อัปเดตทันที */
  async function check() {
    if (busy || !navigator.onLine) return;
    const info = await fetchInfo();
    if (!info || !info.version || info.version === APP_VERSION) return;
    // กันโหลดซ้ำวนไม่จบ (เช่น เว็บยังอัปไม่ครบ)
    const key = 'bplog.tried.' + info.version;
    const tries = Number(sessionStorage.getItem(key) || 0);
    if (tries >= 2) return;
    sessionStorage.setItem(key, tries + 1);
    busy = true;
    showUpdating(info);
    try {
      if (reg) await reg.update();
      if (reg && reg.waiting) reg.waiting.postMessage('SKIP_WAITING');
    } catch { /* ignore */ }
    // ล้างไฟล์เก่าในเครื่อง แล้วโหลดใหม่ (ข้อมูลที่บันทึกไว้ไม่ได้อยู่ในนี้ จึงไม่หาย)
    try { for (const k of await caches.keys()) if (k.startsWith('bplog-') && k !== 'bplog-fonts') await caches.delete(k); } catch { /* ignore */ }
    setTimeout(() => location.reload(), 600);
  }

  function modal(html) {
    const box = document.createElement('div');
    box.className = 'modal-back';
    box.innerHTML = `<div class="modal" role="alertdialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(box);
    return box;
  }
  const notesHTML = info => info?.notes?.length ? `<ul class="up-notes">${info.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '';

  function showUpdating(info) {
    modal(`<div class="modal-icon">⬆︎</div>
      <h2>กำลังอัปเดต</h2>
      <p class="up-ver">เป็นเวอร์ชัน <b>${esc(info.version)}</b></p>
      <p class="up-safe">ข้อมูลที่บันทึกไว้จะไม่หาย</p>`);
  }

  /** เปิดครั้งแรกหลังอัปเดต → แจ้งว่ามีอะไรใหม่ */
  async function announce() {
    const seen = localStorage.getItem(SEEN);
    localStorage.setItem(SEEN, APP_VERSION);
    if (!seen || seen === APP_VERSION) return;
    const info = await fetchInfo();
    if (info && info.version !== APP_VERSION) return; // กำลังจะอัปเดตต่ออีก
    const box = modal(`<div class="modal-icon">✓</div>
      <h2>อัปเดตแล้ว</h2>
      <p class="up-ver">เวอร์ชัน <b>${APP_VERSION}</b></p>
      ${notesHTML(info)}
      <button class="btn primary big" data-ok>ตกลง</button>`);
    const b = box.querySelector('[data-ok]');
    b.focus();
    b.addEventListener('click', () => box.remove());
  }

  window.BPUpdate = { version: APP_VERSION, check };

  window.addEventListener('load', async () => {
    if (supported) {
      try {
        reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
        reg.update().catch(() => {});
      } catch { /* ignore */ }
    }
    await check();
    if (!busy) announce();
  });
  // กลับมาเปิดแอป / ทุก 15 นาที → ตรวจอีกครั้ง
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  setInterval(check, 15 * 60 * 1000);
})();
