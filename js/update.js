/* ระบบอัปเดต: มีเวอร์ชันใหม่ → ป๊อปอัปแจ้งเลขเวอร์ชัน + รายละเอียด → ผู้ใช้กด "อัปเดตตอนนี้" */
(() => {
  const APP_VERSION = '1.4.2';
  window.APP_VERSION = APP_VERSION;

  const supported = 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost');
  let reg = null;
  let shown = false;

  async function fetchInfo() {
    try {
      const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
      return r.ok ? await r.json() : null;
    } catch { return null; }
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  async function showPopup(worker) {
    if (shown) return;
    shown = true;
    const info = await fetchInfo();
    // หน้าที่เปิดอยู่เป็นเวอร์ชันนี้แล้ว (เช่น ย้ายจากระบบอัปเดตเดิม) → สลับเงียบๆ ไม่ต้องถาม
    if (info && info.version === APP_VERSION) { worker.postMessage('SKIP_WAITING'); return; }
    const box = document.createElement('div');
    box.className = 'modal-back';
    box.innerHTML = `
      <div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="upTitle">
        <div class="modal-icon">⬆︎</div>
        <h2 id="upTitle">มีเวอร์ชันใหม่</h2>
        <p class="up-ver">เวอร์ชัน <b>${esc(info?.version || 'ใหม่')}</b> <span>(ตอนนี้ ${APP_VERSION})</span></p>
        ${info?.notes?.length ? `<ul class="up-notes">${info.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
        <button class="btn primary big" id="upGo">อัปเดตตอนนี้</button>
        <p class="up-safe">ข้อมูลที่บันทึกไว้จะไม่หาย</p>
      </div>`;
    document.body.appendChild(box);
    const btn = box.querySelector('#upGo');
    btn.focus();
    btn.addEventListener('click', () => {
      btn.disabled = true;
      btn.textContent = 'กำลังอัปเดต…';
      let done = false;
      const reload = () => { if (!done) { done = true; location.reload(); } };
      navigator.serviceWorker.addEventListener('controllerchange', reload);
      worker.postMessage('SKIP_WAITING');
      setTimeout(reload, 4000);
    });
  }

  function watch(r) {
    if (r.waiting && navigator.serviceWorker.controller) showPopup(r.waiting);
    r.addEventListener('updatefound', () => {
      const w = r.installing;
      if (!w) return;
      w.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) showPopup(w);
      });
    });
  }

  /** ใช้ในหน้าตั้งค่า: ตรวจหาอัปเดตเอง คืน true ถ้ามีเวอร์ชันใหม่ */
  async function check() {
    if (!reg) return false;
    try { await reg.update(); } catch { return false; }
    if (reg.waiting) { showPopup(reg.waiting); return true; }
    if (reg.installing) return true; // กำลังดาวน์โหลด เดี๋ยวป๊อปอัปขึ้นเอง
    return false;
  }
  window.BPUpdate = { version: APP_VERSION, check };

  if (!supported) return;
  window.addEventListener('load', async () => {
    try {
      reg = await navigator.serviceWorker.register('sw.js');
      watch(reg);
      reg.update().catch(() => {});
    } catch { /* ignore */ }
  });
  // กลับมาเปิดแอป / ทุก 30 นาที → ตรวจหาเวอร์ชันใหม่
  document.addEventListener('visibilitychange', () => { if (!document.hidden && reg) reg.update().catch(() => {}); });
  setInterval(() => { if (reg) reg.update().catch(() => {}); }, 30 * 60 * 1000);
})();
