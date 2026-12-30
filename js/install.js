/* ใช้งานได้เฉพาะแอปที่ติดตั้งแล้ว: เปิดผ่านลิงก์ในเบราว์เซอร์ → แสดงหน้าติดตั้งอย่างเดียว
   (service worker + การอัปเดต อยู่ใน update.js) */
(() => {
  const mode = matchMedia('(display-mode: standalone)'), standalone = mode.matches || navigator.standalone === true;
  // localhost: ให้ผู้พัฒนาทดสอบในเบราว์เซอร์ได้
  if (standalone || (location.hostname === 'localhost' && sessionStorage.getItem('bplog.browse'))) return;

  // ลิงก์ตัวอย่าง (?demo): ดูรายงานตัวอย่างได้โดยไม่ต้องติดตั้ง
  if (new URLSearchParams(location.search).has('demo')) return;

  // บนคอม: ติดตั้งเสร็จหรือกด "เปิดในแอป" Chrome ย้ายหน้านี้เข้าหน้าต่างแอปโดยไม่โหลดใหม่ → โหลดเองให้เข้าแอป ไม่ค้างหน้าติดตั้ง
  mode.addEventListener('change', e => { if (e.matches) location.reload(); });

  const $ = id => document.getElementById(id);
  const gate = $('installGate');
  const show = (id, on = true) => { $(id).hidden = !on; };
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  gate.hidden = false;
  $('igPals').innerHTML = ['apple', 'heart', 'moon'].map(Mascot).join('');
  document.body.classList.add('gated');

  /* ---------- วิธีติดตั้งแยกตามเครื่องและแอปที่เปิดลิงก์ (แสดงเฉพาะของเครื่องนั้น) ---------- */
  const svg = (d, fill) => `<svg viewBox="0 0 24 24" aria-hidden="true" ${fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'}>${d}</svg>`;
  const ICON = {
    share: svg('<path d="M12 15V3M8 6.500 12 3l4 3.500M7 10H5v11h14V10h-2"/>'),
    dots: svg('<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>', true),
    kebab: svg('<circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/>', true),
    add: svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>'),
    down: svg('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'),
  };
  const key = (icon, text) => `<span class="ig-key">${ICON[icon]}${text ? `<b>${text}</b>` : ''}</span>`;
  const steps = (title, list) => `<div class="ig-steps"><h2>${title}</h2><ol>${list.map(([t, k, tip]) => `<li><div>${t}${k ? `<div class="ig-keys">${k}</div>` : ''}${tip ? `<small>${tip}</small>` : ''}</div></li>`).join('')}</ol></div>`;
  const copyBtn = '<button type="button" class="btn ghost big" data-copy>คัดลอกลิงก์</button><p class="ig-copied" role="status"></p>';

  const link = location.origin + location.pathname;
  const isAndroid = /Android/i.test(ua);
  const inLine = /\bLine\//i.test(ua), inApp = inLine || /FBAN|FBAV|FB_IAB|Instagram/i.test(ua);
  const chromeIntent = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`;

  const LAST = ['แตะ <b>เพิ่ม</b> มุมขวาบน', '', 'ถ้ามีสวิตช์ “เว็บแอป” ให้เปิดไว้'];
  const HOME = ['เลื่อนลง แล้วแตะ', key('add', 'เพิ่มไปยังหน้าจอโฮม')];

  function guide() {
    if (inApp) { // ใน LINE / Facebook / Instagram ติดตั้งไม่ได้ ต้องออกไปเบราว์เซอร์ก่อน
      const from = inLine ? 'LINE' : /Instagram/i.test(ua) ? 'Instagram' : 'Facebook';
      const to = isAndroid ? 'Chrome' : 'Safari';
      const href = inLine ? `${link}?openExternalBrowser=1` : isAndroid ? chromeIntent : '';
      const menu = inLine ? key('kebab') + ' มุมขวาล่าง' : `${key(isAndroid ? 'kebab' : 'dots')} มุมขวาบน`;
      return `<div class="ig-steps"><h2>ตอนนี้เปิดอยู่ใน ${from}</h2><p>ต้องเปิดใน <b>${to}</b> ก่อน จึงจะติดตั้งได้</p></div>
        ${href ? `<a class="btn primary big" href="${href}">เปิดใน ${to}</a>` : ''}
        <div class="ig-help"><p><b>${href ? 'กดแล้วไม่ไป?' : 'วิธีเปิด'}</b> แตะ ${menu} แล้วเลือกเปิดในเบราว์เซอร์</p>
        <p>หรือคัดลอกลิงก์ ไปวางใน ${to}</p>${copyBtn}</div>`;
    }
    if (isIOS) {
      const pad = !/iPhone|iPod/.test(ua);
      if (/CriOS/.test(ua)) return steps('ติดตั้ง 3 ขั้นตอน', [['แตะปุ่มแชร์ มุมขวาบน', key('share')], HOME, LAST]);
      if (/FxiOS|EdgiOS|OPiOS|GSA\//.test(ua)) return `<div class="ig-steps"><h2>เปิดใน Safari ก่อน</h2><p>คัดลอกลิงก์ แล้วไปวางใน <b>Safari</b></p></div>${copyBtn}`;
      const v = +((ua.match(/Version\/(\d+)/) || [])[1] || 0);
      const first = pad ? ['แตะปุ่มแชร์ ด้านบนจอ', key('share')]
        : v >= 26 ? ['แตะจุดสามจุด มุมขวาล่าง แล้วแตะแชร์', `${key('dots')}<i>›</i>${key('share', 'แชร์')}`, 'ถ้าเห็นปุ่มแชร์อยู่แล้ว แตะได้เลย']
        : ['แตะปุ่มแชร์ ด้านล่างจอ', key('share'), 'ถ้าไม่เห็น ให้แตะจุดสามจุดก่อน'];
      return steps('ติดตั้ง 3 ขั้นตอน', [first, HOME, LAST]);
    }
    if (isAndroid) {
      const chrome = /Chrome\//.test(ua) && !/SamsungBrowser|EdgA|OPR\/|Firefox|MiuiBrowser|VivoBrowser|HeyTapBrowser|; wv\)/.test(ua);
      if (!chrome) return `<div class="ig-steps"><h2>เปิดใน Chrome ก่อน</h2><p>ติดตั้งง่ายที่สุดใน <b>Chrome</b></p></div><a class="btn primary big" href="${chromeIntent}">เปิดใน Chrome</a><div class="ig-help"><p><b>กดแล้วไม่ไป?</b> คัดลอกลิงก์ ไปวางใน Chrome</p>${copyBtn}</div>`;
      return steps('ติดตั้ง 3 ขั้นตอน', [['แตะจุดสามจุด มุมขวาบน', key('kebab')], ['แตะ <b>ติดตั้งแอป</b>', key('down', 'ติดตั้งแอป'), 'บางเครื่องเขียนว่า “เพิ่มลงในหน้าจอหลัก”'], ['แตะ <b>ติดตั้ง</b> อีกครั้ง', '']]);
    }
    return `<div class="ig-steps"><h2>ติดตั้งแล้ว</h2><p>เปิดจากรูป <b>LEK Health</b> บนหน้าจอคอม</p></div>
      <div class="ig-steps"><h2>ยังไม่ได้ติดตั้ง</h2><p>เปิดลิงก์นี้ใน <b>Chrome</b> หรือ <b>Edge</b> แล้วกดปุ่ม <b>ติดตั้งแอป</b></p></div>
      <div class="ig-help"><p><b>ใช้บนมือถือ</b> ส่งลิงก์นี้เข้ามือถือ แล้วเปิดเพื่อติดตั้ง</p>${copyBtn}</div>`;
  }
  const box = $('igGuide');
  box.innerHTML = guide();
  // ออกมาจาก LINE แล้ว: เอาตัวสั่งของ LINE ออกจากลิงก์
  if (!inLine && /openExternalBrowser/.test(location.search)) history.replaceState(null, '', link);
  box.addEventListener('click', async e => {
    if (!e.target.closest('[data-copy]')) return;
    let ok = false;
    try { await navigator.clipboard.writeText(link); ok = true; } catch {
      const t = document.createElement('textarea'); t.value = link; t.readOnly = true; t.style.cssText = 'position:fixed;top:0;opacity:0';
      document.body.appendChild(t); t.select(); t.setSelectionRange(0, link.length);
      try { ok = document.execCommand('copy'); } catch { /* ignore */ }
      t.remove();
    }
    box.querySelector('.ig-copied').innerHTML = ok ? 'คัดลอกแล้ว ไปวางในเบราว์เซอร์ได้เลย' : `คัดลอกไม่ได้ กดค้างที่ลิงก์นี้แทน<br><span class="ig-link">${link}</span>`;
  });

  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
    show('igReady'); show('igGuide', false);
  });
  $('igInstall').addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    const { outcome } = await deferred.userChoice;
    deferred = null;
    show('igReady', false);
    if (outcome === 'accepted') show('igDone'); else show('igGuide'); // กดยกเลิก → ยังมีวิธีติดตั้งเองให้ทำตาม
  });
  window.addEventListener('appinstalled', () => { show('igReady', false); show('igGuide', false); show('igDone'); });

})();
