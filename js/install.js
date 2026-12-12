/* ติดตั้งเป็นแอป (PWA): ลงทะเบียน service worker + หน้าแนะนำการติดตั้ง
   เปิดผ่านลิงก์ในเบราว์เซอร์ → แสดงหน้าติดตั้ง / เปิดจากไอคอนแอป → เข้าแอปเลย */
(() => {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
    // มีเวอร์ชันใหม่มาแทนที่ → โหลดหน้าใหม่ 1 ครั้งให้ได้หน้าตาล่าสุดทันที
    if (navigator.serviceWorker.controller) {
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloaded) return;
        reloaded = true;
        location.reload();
      });
    }
  }

  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (standalone || sessionStorage.getItem('bplog.browse')) return;

  const $ = id => document.getElementById(id);
  const gate = $('installGate');
  const show = (id, on = true) => { $(id).hidden = !on; };
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  gate.hidden = false;
  document.body.classList.add('gated');
  show(isIOS ? 'igIOS' : 'igOther');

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

  $('igSkip').addEventListener('click', () => {
    sessionStorage.setItem('bplog.browse', '1');
    gate.hidden = true;
    document.body.classList.remove('gated');
  });
})();
