/* ใช้งานได้เฉพาะแอปที่ติดตั้งแล้ว: เปิดผ่านลิงก์ในเบราว์เซอร์ → แสดงหน้าติดตั้งอย่างเดียว
   (service worker + การอัปเดต อยู่ใน update.js) */
(() => {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  // localhost: ให้ผู้พัฒนาทดสอบในเบราว์เซอร์ได้
  if (standalone || (location.hostname === 'localhost' && sessionStorage.getItem('bplog.browse'))) return;

  // ลิงก์ตัวอย่าง (?demo): ดูรายงานตัวอย่างได้โดยไม่ต้องติดตั้ง
  if (new URLSearchParams(location.search).has('demo')) return;

  const $ = id => document.getElementById(id);
  const gate = $('installGate');
  const show = (id, on = true) => { $(id).hidden = !on; };
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  gate.hidden = false;
  $('igPals').innerHTML = ['apple', 'heart', 'moon'].map(Mascot).join('');
  document.body.classList.add('gated');
  show(isIOS ? 'igIOS' : 'igOther');
  // เปิดจากเบราว์เซอร์ใน LINE / Facebook / Instagram (ติดตั้งไม่ได้) → บอกให้เปิดในเบราว์เซอร์ก่อน
  if (/\bLine\/|FBAN|FBAV|Instagram/i.test(ua)) show('igInApp');

  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
    show('igReady'); show('igOther', false);
  });
  $('igInstall').addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    const { outcome } = await deferred.userChoice;
    deferred = null;
    if (outcome === 'accepted') { show('igReady', false); show('igDone'); }
  });
  window.addEventListener('appinstalled', () => { show('igReady', false); show('igOther', false); show('igDone'); });

})();
