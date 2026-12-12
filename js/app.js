(() => {
  'use strict';
  const S = Store;

  /* ---------------- ค่าคงที่ ---------------- */
  const PERIOD_KEYS = ['morning', 'noon', 'evening'];
  const PERIODS = {
    morning: { th: 'เช้า', color: '#0284c7' },
    noon: { th: 'กลางวัน', color: '#ea580c' },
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
  const C_HIGH = '#dc2626', C_LOW = '#d97706', C_SYS = '#0e7490', C_DIA = '#16a34a';

  /* ---------------- utils ---------------- */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => dayKey(new Date());
  const nowLocal = () => { const d = new Date(); return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const toDate = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (key, n) => { const d = toDate(key); d.setDate(d.getDate() + n); return dayKey(d); };
  const daysBetween = (from, to) => { const out = []; for (let k = from; k <= to; k = addDays(k, 1)) out.push(k); return out; };
  const fmtDay = (key, opt = {}) => toDate(key).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', ...opt });
  const fmtDayShort = key => toDate(key).toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric' });
  const fmtMonth = d => d.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
  const timeOf = ts => ts.slice(11, 16);
  const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const r0 = v => (v == null ? '–' : Math.round(v));
  const r1 = v => (v == null ? '–' : (Math.round(v * 10) / 10).toLocaleString('th-TH'));
  const num = v => (v === '' || v == null ? null : Number(v));

  function suggestPeriod(ts) {
    const h = Number(ts.slice(11, 13));
    if (h >= 4 && h < 11) return 'morning';
    if (h >= 11 && h < 16) return 'noon';
    return 'evening';
  }
  function suggestMeal(ts) {
    const h = Number(ts.slice(11, 13));
    if (h >= 5 && h < 10) return 'breakfast';
    if (h >= 11 && h < 14) return 'lunch';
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
  const isAbn = r => bpStatus(r.sys, r.dia) !== 'normal';

  function bpStats(list) {
    const s = list.map(r => r.sys), d = list.map(r => r.dia), p = list.map(r => r.pulse).filter(v => v);
    return {
      n: list.length,
      sysAvg: avg(s), diaAvg: avg(d), pulseAvg: avg(p),
      sysMax: s.length ? Math.max(...s) : null, diaMax: d.length ? Math.max(...d) : null,
      sysMin: s.length ? Math.min(...s) : null, diaMin: d.length ? Math.min(...d) : null,
      abn: list.filter(isAbn).length,
    };
  }

  /** ป๊อปอัปให้เลือก 1 ข้อ → Promise<key | null> */
  function choose({ title, sub = '', options, suggested }) {
    return new Promise(resolve => {
      const box = document.createElement('div');
      box.className = 'modal-back';
      box.innerHTML = `<div class="modal pick" role="dialog" aria-modal="true" aria-labelledby="pkTitle">
          <h2 id="pkTitle">${title}</h2>
          ${sub ? `<p class="pk-sub">${sub}</p>` : ''}
          <div class="pk-list">${options.map(o => `
            <button type="button" class="pk-opt ${o.k === suggested ? 'sug' : ''}" data-k="${o.k}" style="--c:${o.color || 'var(--primary)'}">
              <span class="pk-dot" aria-hidden="true"></span>
              <span class="pk-label">${o.label}${o.hint ? `<small>${o.hint}</small>` : ''}</span>
              ${o.k === suggested ? '<span class="pk-tag">ตามเวลาตอนนี้</span>' : ''}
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

  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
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

  /** กรองให้เหลือแต่ตัวเลข + กรอกครบแล้วเลื่อนไปช่องถัดไปเอง */
  function attachNumberInputs(inputs, { decimal = false, onChange = () => {} } = {}) {
    inputs.forEach((i, idx) => {
      const field = i.closest('.np-field, .ex-cell');
      i.addEventListener('focus', () => { field.classList.add('active'); i.select(); });
      i.addEventListener('blur', () => field.classList.remove('active'));
      i.addEventListener('input', () => {
        let v = i.value.replace(',', '.').replace(decimal ? /[^\d.]/g : /\D/g, '');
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
    try { const u = JSON.parse(localStorage.getItem(UI_KEY)) || {}; return { fs: u.fs || 'm', btn: u.btn || 'm' }; }
    catch { return { fs: 'm', btn: 'm' }; }
  }
  function setUiPrefs(u) {
    localStorage.setItem(UI_KEY, JSON.stringify(u));
    document.documentElement.dataset.fs = u.fs;
    document.documentElement.dataset.btn = u.btn;
  }
  const chartFont = () => parseFloat(getComputedStyle(document.documentElement).fontSize) * 0.78;

  const chartW = () => Math.round(Math.min(760, Math.max(300, main.clientWidth - 64)));

  const periodChip = p => `<span class="pchip" style="--c:${PERIODS[p].color}">${PERIODS[p].th}</span>`;
  const statusBadge = st => `<span class="badge ${st}">${STATUS[st].mark} ${STATUS[st].th}</span>`;
  const empty = msg => `<div class="empty">${msg}</div>`;

  /* ---------------- router ---------------- */
  const main = $('#app');
  const routes = { bp: viewBP, meals: viewMeals, summary: viewSummary, report: viewReport, settings: viewSettings };

  function render() {
    const [name, sub] = (location.hash.replace(/^#\/?/, '') || 'bp').split('/');
    const view = routes[name] ? name : 'bp';
    if (name === 'metrics') history.replaceState(null, '', '#/bp');
    $$('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === view));
    routes[view](main, sub);
    updateReminderBar();
  }
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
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
  let bpEditing = null;

  function viewBP(el) {
    const rec = bpEditing ? S.get('bp', bpEditing) : null;
    if (bpEditing && !rec) bpEditing = null;
    const todays = S.list('bp', today(), today());

    const todayStatus = periodStatus(todays);
    const lateList = PERIOD_KEYS.filter(p => todayStatus[p] === 'late');
    el.innerHTML = `
      <section class="card">
        <div class="card-head">
          <h1>${rec ? 'แก้ไขค่าความดัน' : 'บันทึกความดันโลหิต'}</h1>
          <div class="today-chips" aria-label="สถานะการวัดวันนี้">
            ${PERIOD_KEYS.map(p => {
              const st = todayStatus[p];
              const icon = { done: '✓', late: '!', wait: '○' }[st];
              const tip = { done: 'วัดแล้ว', late: 'ยังไม่ได้วัด', wait: `เวลา ${S.settings().reminders[p]} น.` }[st];
              return `<button type="button" class="tchip ${st}" data-pick="${p}" title="${tip}">${icon} ${PERIODS[p].th}</button>`;
            }).join('')}
          </div>
        </div>
        ${!rec && lateList.length ? `<p class="late-note" role="status">ยังไม่ได้วัดช่วง${lateList.map(p => PERIODS[p].th).join(', ')} · แตะเพื่อวัดเลย</p>` : ''}
        <form id="bpForm" novalidate autocomplete="off">
          <div class="lcd" role="group" aria-label="ค่าจากเครื่องวัด">
            ${lcdField('sys', 'SYS', 'ค่าบน', 'mmHg', '12')}
            ${lcdField('dia', 'DIA', 'ค่าล่าง', 'mmHg', '1')}
            ${lcdField('pulse', 'PULSE', 'ชีพจร', '/min', '1')}
          </div>
          <p class="lcd-hint">กรอกตามหน้าจอเครื่องวัด เรียงจากซ้ายไปขวา</p>
          <div id="liveStatus" class="live-status" aria-live="polite"></div>

          ${rec ? '' : `<fieldset class="extra">
            <legend>น้ำหนัก และ น้ำตาล <small>(ถ้ามี)</small></legend>
            <div class="extra-grid">
              <label class="ex-cell"><span class="ex-top"><b>น้ำหนัก</b><small>กก.</small></span>
                <input name="weight" class="ex-input num" type="text" inputmode="decimal" autocomplete="off" placeholder="–" aria-label="น้ำหนัก (กิโลกรัม)"></label>
              <label class="ex-cell"><span class="ex-top"><b>น้ำตาล</b><small>mg/dL</small></span>
                <input name="glucose" class="ex-input num" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="–" aria-label="น้ำตาลในเลือด (mg/dL)"></label>
            </div>
            <div class="glu-ctx" hidden>
              <span class="glu-ctx-label">วัดน้ำตาลตอน</span>
              <div class="seg two">${Object.entries(GLU_CTX).map(([k, v]) => `<label><input type="radio" name="context" value="${k}"><span>${v}</span></label>`).join('')}</div>
            </div>
          </fieldset>`}

          <div class="row2">
            <label class="field"><span>วันและเวลา</span><input name="ts" type="datetime-local" required></label>
            <label class="field"><span>โน้ต <small>(ไม่บังคับ)</small></span>
              <input name="note" type="text" maxlength="200" placeholder="เช่น ลืมกินยา, นอนน้อย"></label>
          </div>
          <p class="form-error" id="bpErr" role="alert"></p>
          <div class="actions">
            <button class="btn primary big" type="submit">${rec ? 'บันทึกการแก้ไข' : 'บันทึกค่าความดัน'}</button>
            ${rec ? '<button class="btn ghost" type="button" data-act="cancel">ยกเลิก</button>' : ''}
          </div>
        </form>
      </section>

      <section class="card">
        <div class="card-head"><h2>รายการล่าสุด</h2><a class="btn ghost" href="#/summary/week">ดูสรุป</a></div>
        <div id="bpList" class="list"></div>
      </section>`;

    const f = $('#bpForm', el);
    let picked = null; // ช่วงที่แตะจากปุ่มด้านบน

    if (rec) {
      f.sys.value = rec.sys; f.dia.value = rec.dia; f.pulse.value = rec.pulse ?? '';
      f.ts.value = rec.ts; f.note.value = rec.note || '';
    } else {
      f.ts.value = nowLocal();
    }

    const live = () => {
      const st = bpStatus(num(f.sys.value), num(f.dia.value));
      const box = $('#liveStatus', el);
      if (!st || !f.sys.value || !f.dia.value) { box.innerHTML = ''; box.className = 'live-status'; return; }
      const t = S.settings().thresholds;
      const msg = { high: `สูงกว่าเกณฑ์ (≥ ${t.sysHigh}/${t.diaHigh})`, low: `ต่ำกว่าเกณฑ์ (< ${t.sysLow}/${t.diaLow})`, normal: 'อยู่ในเกณฑ์ปกติ' }[st];
      box.className = `live-status ${st}`;
      box.innerHTML = `${statusBadge(st)} <span>${msg}</span>`;
    };
    attachNumberInputs([f.sys, f.dia, f.pulse], { onChange: live }); live();
    if (!rec) {
      attachNumberInputs([f.weight], { decimal: true });
      attachNumberInputs([f.glucose], {
        onChange: () => { $('.glu-ctx', f).hidden = !f.glucose.value; },
      });
      const h = new Date().getHours();
      f.context.value = h >= 5 && h < 9 ? 'fasting' : 'random';
    }
    $$('[data-pick]', el).forEach(b => b.addEventListener('click', () => {
      picked = b.dataset.pick;
      $$('[data-pick]', el).forEach(x => x.classList.toggle('picked', x === b));
      f.sys.focus();
    }));

    f.addEventListener('submit', async e => {
      e.preventDefault();
      const sys = num(f.sys.value), dia = num(f.dia.value), pulse = num(f.pulse.value);
      const err = msg => { $('#bpErr', el).textContent = msg; };
      const w = rec ? null : num(f.weight.value), g = rec ? null : num(f.glucose.value);
      const hasBP = sys != null || dia != null || pulse != null;
      if (!hasBP && w == null && g == null) return err('กรอกค่าความดัน หรือน้ำหนัก/น้ำตาล');
      if (w != null && (isNaN(w) || w < 20 || w > 300)) return err('น้ำหนักควรอยู่ระหว่าง 20–300 กก.');
      if (g != null && (g < 20 || g > 600)) return err('น้ำตาลควรอยู่ระหว่าง 20–600 mg/dL');
      if (!f.ts.value) return err('กรุณาระบุวันและเวลา');
      const saveMetrics = () => {
        if (w != null) S.add('metrics', { ts: f.ts.value, kind: 'weight', value: w, note: '' });
        if (g != null) S.add('metrics', { ts: f.ts.value, kind: 'glucose', value: g, context: f.context.value, note: '' });
      };
      if (!hasBP) {
        err(''); saveMetrics();
        toast(`บันทึกแล้ว${w != null ? ` · น้ำหนัก ${r1(w)} กก.` : ''}${g != null ? ` · น้ำตาล ${g}` : ''}`, 'ok');
        render(); return;
      }
      if (sys == null || dia == null) return err('กรุณากรอกค่าบนและค่าล่าง');
      if (sys < 50 || sys > 280) return err('ค่าบนควรอยู่ระหว่าง 50–280');
      if (dia < 30 || dia > 180) return err('ค่าล่างควรอยู่ระหว่าง 30–180');
      if (dia >= sys) return err('ค่าล่างต้องน้อยกว่าค่าบน — ลองตรวจว่ากรอกสลับช่องหรือไม่');
      if (pulse != null && (pulse < 30 || pulse > 220)) return err('ชีพจรควรอยู่ระหว่าง 30–220');
      if (!f.ts.value) return err('กรุณาระบุวันและเวลา');
      err('');
      const period = await choose({
        title: 'วัดช่วงไหน?',
        sub: `<b class="num">${sys}/${dia}</b>${pulse ? ` · ชีพจร ${pulse}` : ''}`,
        options: PERIOD_KEYS.map(p => ({ k: p, label: PERIODS[p].th, color: PERIODS[p].color, hint: todayStatusNow(p) })),
        suggested: rec ? rec.period : picked || suggestPeriod(f.ts.value),
      });
      if (!period) return;
      const data = { ts: f.ts.value, period, sys, dia, pulse, note: f.note.value.trim() };
      if (bpEditing) { S.update('bp', bpEditing, data); bpEditing = null; toast('แก้ไขเรียบร้อย', 'ok'); }
      else {
        S.add('bp', data);
        saveMetrics();
        const st = bpStatus(sys, dia);
        if (st === 'normal') toast(`บันทึกแล้ว · ${sys}/${dia} ${statusBadge(st)}`, 'ok');
        else setTimeout(() => bpAlert(sys, dia, st), 50);
      }
      render();
    });
    f.addEventListener('click', e => { if (e.target.dataset.act === 'cancel') { bpEditing = null; render(); } });

    const recent = [...S.list('bp').map(r => ['bp', r]), ...S.list('metrics').map(m => ['m', m])]
      .sort((a, b) => (a[1].ts < b[1].ts ? 1 : -1)).slice(0, 20);
    $('#bpList', el).innerHTML = recent.length ? recent.map(([k, r]) => (k === 'bp' ? bpItem(r) : metricItem(r))).join('') :
      empty('ยังไม่มีข้อมูล — ลองบันทึกค่าแรกด้านบน');
    $('#bpList', el).addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.delm && confirm('ลบรายการนี้?')) { S.remove('metrics', b.dataset.delm); render(); return; }
      if (b.dataset.edit) { bpEditing = b.dataset.edit; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      if (b.dataset.del && confirm('ลบรายการนี้?')) { S.remove('bp', b.dataset.del); render(); }
    });
  }

  /* ---------- ป๊อปอัปเตือนเมื่อค่าเกินเกณฑ์ ---------- */
  const CRISIS = { sys: 180, dia: 110 }; // ความดันสูงวิกฤต (ค่ามาตรฐานทั่วไป)
  function bpAlert(sys, dia, st) {
    const crisis = sys >= CRISIS.sys || dia >= CRISIS.dia;
    const highs = S.list('bp', addDays(today(), -6), today()).filter(r => bpStatus(r.sys, r.dia) === 'high').length;
    const title = crisis ? 'ความดันสูงมาก' : st === 'high' ? 'ความดันสูงกว่าเกณฑ์' : 'ความดันต่ำกว่าเกณฑ์';
    const body = crisis
      ? `<p>นั่งพัก 5 นาที แล้ววัดซ้ำ</p>
         <p class="al-danger">ถ้า<b>เจ็บหน้าอก ปวดหัวรุนแรง แขนขาอ่อนแรง หรือพูดไม่ชัด</b> โทร 1669 ทันที</p>`
      : st === 'high'
        ? `<p>นั่งพักนิ่งๆ 5 นาที แล้ววัดซ้ำ</p>${highs >= 3 ? `<p class="al-note">สูงเกินเกณฑ์ ${highs} ครั้งใน 7 วัน ควรปรึกษาแพทย์</p>` : ''}`
        : '<p>ถ้าหน้ามืดหรือเวียนหัว ให้นั่งหรือนอนพัก แล้ววัดซ้ำ</p>';
    const box = document.createElement('div');
    box.className = 'modal-back';
    box.innerHTML = `<div class="modal alert ${crisis ? 'crisis' : st}" role="alertdialog" aria-modal="true" aria-labelledby="alTitle">
        <div class="modal-icon">${st === 'low' ? '▼' : '!'}</div>
        <h2 id="alTitle">${title}</h2>
        <div class="al-val num">${sys}/${dia}</div>
        ${body}
        <div class="modal-actions">
          ${crisis ? '<a class="btn danger-solid big" href="tel:1669">โทร 1669</a>' : ''}
          <button class="btn primary big" data-close="again">วัดซ้ำ</button>
          <button class="btn ghost big" data-close="ok">ตกลง</button>
        </div>
      </div>`;
    document.body.appendChild(box);
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-close]'); if (!b) return;
      box.remove();
      if (b.dataset.close === 'again') { window.scrollTo({ top: 0, behavior: 'smooth' }); const f = $('#bpForm'); if (f) f.sys.focus(); }
    });
  }

  function metricItem(m) {
    const isW = m.kind === 'weight';
    return `<article class="item metric">
      <div class="item-val num sm">${isW ? r1(m.value) : m.value}<small>${isW ? ' กก.' : ' mg/dL'}</small></div>
      <div class="item-body"><div class="item-meta">
        <span class="pchip" style="--c:${isW ? '#0e7490' : '#be185d'}">${isW ? 'น้ำหนัก' : 'น้ำตาล'}</span>
        ${fmtDay(m.ts.slice(0, 10), { weekday: 'short' })} · ${timeOf(m.ts)}${m.context ? ` · ${GLU_CTX[m.context]}` : ''}
      </div></div>
      <div class="item-act"><button class="btn danger sm" data-delm="${m.id}">ลบ</button></div>
    </article>`;
  }

  function bpItem(r) {
    const st = bpStatus(r.sys, r.dia);
    return `<article class="item ${st}">
      <div class="item-val num">${r.sys}<span class="sl">/</span>${r.dia}</div>
      <div class="item-body">
        <div class="item-meta">${periodChip(r.period)} ${fmtDay(r.ts.slice(0, 10), { weekday: 'short' })} · ${timeOf(r.ts)}${r.pulse ? ` · ชีพจร <b>${r.pulse}</b>` : ''}</div>
        ${r.note ? `<div class="item-note">${esc(r.note)}</div>` : ''}
      </div>
      ${statusBadge(st)}
      <div class="item-act">
        <button class="btn ghost sm" data-edit="${r.id}">แก้ไข</button>
        <button class="btn danger sm" data-del="${r.id}">ลบ</button>
      </div>
    </article>`;
  }

  /* =========================================================
     2. น้ำหนัก / น้ำตาลในเลือด
     ========================================================= */
  let metricKind = 'weight';
  function viewMetrics(el) {
    const isW = metricKind === 'weight';
    const lastW = S.list('metrics').filter(m => m.kind === 'weight').pop();
    el.innerHTML = `
      <section class="card">
        <h1>น้ำหนัก และ น้ำตาลในเลือด</h1>
        <div class="seg-tabs" role="tablist">
          <button type="button" role="tab" class="${isW ? 'on' : ''}" aria-selected="${isW}" data-kind="weight">น้ำหนัก</button>
          <button type="button" role="tab" class="${!isW ? 'on' : ''}" aria-selected="${!isW}" data-kind="glucose">น้ำตาลในเลือด</button>
        </div>
        <form id="mForm" novalidate autocomplete="off">
          <div class="bp-display single">
            ${npField('value', isW ? 'น้ำหนัก' : 'ระดับน้ำตาล', isW ? 'กิโลกรัม' : 'mg/dL', '', 'big', isW)}
          </div>
          ${isW && lastW ? `<p class="hint center">ครั้งล่าสุด ${r1(lastW.value)} กก. (${fmtDay(lastW.ts.slice(0, 10))})</p>` : ''}
          ${isW ? '' : `<fieldset class="seg two"><legend>วัดเมื่อ</legend>
            ${Object.entries(GLU_CTX).map(([k, v]) => `<label><input type="radio" name="context" value="${k}"><span>${v}</span></label>`).join('')}
          </fieldset>`}
          <label class="field"><span>วันและเวลา</span><input name="ts" type="datetime-local"></label>
          <p class="form-error" role="alert"></p>
          <div class="actions"><button class="btn primary big" type="submit">${isW ? 'บันทึกน้ำหนัก' : 'บันทึกค่าน้ำตาล'}</button></div>
        </form>
      </section>
      <section class="card">
        <h2>รายการล่าสุด</h2>
        <div id="mList" class="list"></div>
      </section>`;

    $$('[data-kind]', el).forEach(b => b.addEventListener('click', () => { metricKind = b.dataset.kind; render(); }));
    const form = $('#mForm', el);
    form.ts.value = nowLocal();
    if (!isW) { const h = new Date().getHours(); form.context.value = h >= 5 && h < 9 ? 'fasting' : 'random'; }
    attachNumberInputs([form.value], { decimal: isW });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const v = num(form.value.value);
      const err = $('.form-error', form);
      const [min, max, label] = isW ? [20, 300, 'น้ำหนัก'] : [20, 600, 'ค่าน้ำตาล'];
      if (v == null || isNaN(v) || v < min || v > max) { err.textContent = `${label}ควรอยู่ระหว่าง ${min}–${max}`; return; }
      if (!form.ts.value) { err.textContent = 'กรุณาระบุวันและเวลา'; return; }
      S.add('metrics', { ts: form.ts.value, kind: metricKind, value: v, ...(isW ? {} : { context: form.context.value }), note: '' });
      toast('บันทึกแล้ว', 'ok'); render();
    });

    const list = S.list('metrics').slice(-20).reverse();
    $('#mList', el).innerHTML = list.length ? list.map(m => `
      <article class="item">
        <div class="item-val num sm">${m.kind === 'weight' ? r1(m.value) : m.value}<small>${m.kind === 'weight' ? ' กก.' : ' mg/dL'}</small></div>
        <div class="item-body"><div class="item-meta">
          <span class="pchip" style="--c:${m.kind === 'weight' ? '#0e7490' : '#be185d'}">${m.kind === 'weight' ? 'น้ำหนัก' : 'น้ำตาล'}</span>
          ${fmtDay(m.ts.slice(0, 10), { weekday: 'short' })} · ${timeOf(m.ts)}${m.context ? ` · ${GLU_CTX[m.context]}` : ''}
        </div></div>
        <div class="item-act"><button class="btn danger sm" data-del="${m.id}">ลบ</button></div>
      </article>`).join('') : empty('ยังไม่มีข้อมูล');
    $('#mList', el).addEventListener('click', e => {
      const b = e.target.closest('[data-del]');
      if (b && confirm('ลบรายการนี้?')) { S.remove('metrics', b.dataset.del); render(); }
    });
  }

  /* =========================================================
     3. บันทึกการกิน
     ========================================================= */
  function viewMeals(el) {
    el.innerHTML = `
      <section class="card">
        <h1>บันทึกการกิน</h1>
        <form id="mealForm" novalidate>
          <label class="field"><span>กินอะไร</span>
            <textarea name="text" rows="2" maxlength="300" placeholder="เช่น ข้าวมันไก่ + น้ำซุป, กาแฟเย็น"></textarea></label>
          <fieldset class="tags"><legend>รสชาติ <small>(เลือกได้หลายอัน)</small></legend>
            ${Object.entries(TAGS).map(([k, v]) => `<label class="tag ${k}"><input type="checkbox" name="tags" value="${k}"><span>${v}</span></label>`).join('')}
          </fieldset>
          <label class="field"><span>วันและเวลา</span><input name="ts" type="datetime-local"></label>
          <p class="form-error" role="alert"></p>
          <div class="actions"><button class="btn primary big" type="submit">บันทึกมื้ออาหาร</button></div>
        </form>
      </section>
      <section class="card"><h2>7 วันล่าสุด</h2><div id="mealList"></div></section>`;

    const f = $('#mealForm', el);
    f.ts.value = nowLocal();
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const text = f.text.value.trim();
      const tags = $$('input[name=tags]:checked', f).map(i => i.value);
      if (!text && !tags.length) { $('.form-error', f).textContent = 'พิมพ์ว่ากินอะไร หรือเลือกรสชาติอย่างน้อย 1 อัน'; return; }
      $('.form-error', f).textContent = '';
      const ts = f.ts.value || nowLocal();
      const meal = await choose({
        title: 'มื้อไหน?',
        sub: text ? esc(text.length > 40 ? text.slice(0, 40) + '…' : text) : '',
        options: Object.entries(MEALS).map(([k, v]) => ({ k, label: v, color: { breakfast: '#0284c7', lunch: '#ea580c', dinner: '#7c3aed', snack: '#be185d' }[k] })),
        suggested: suggestMeal(ts),
      });
      if (!meal) return;
      S.add('meals', { ts, meal, text, tags });
      toast('บันทึกมื้ออาหารแล้ว', 'ok'); render();
    });

    const from = addDays(today(), -6);
    const meals = S.list('meals', from, today());
    const byDay = daysBetween(from, today()).reverse().map(d => [d, meals.filter(m => m.ts.startsWith(d))]).filter(([, ms]) => ms.length);
    $('#mealList', el).innerHTML = byDay.length ? byDay.map(([d, ms]) => `
      <div class="day-group"><h3>${fmtDay(d, { weekday: 'long' })}</h3>
        ${ms.map(m => `<article class="item meal">
          <div class="item-body">
            <div class="item-meta"><b>${MEALS[m.meal]}</b> · ${timeOf(m.ts)} ${m.tags.map(t => `<span class="tag-chip ${t}">${TAGS[t]}</span>`).join('')}</div>
            ${m.text ? `<div class="item-note">${esc(m.text)}</div>` : ''}
          </div>
          <div class="item-act"><button class="btn danger sm" data-del="${m.id}">ลบ</button></div>
        </article>`).join('')}
      </div>`).join('') : empty('ยังไม่มีบันทึกการกินใน 7 วันนี้');
    $('#mealList', el).addEventListener('click', e => {
      const b = e.target.closest('[data-del]');
      if (b && confirm('ลบรายการนี้?')) { S.remove('meals', b.dataset.del); render(); }
    });
  }

  /* =========================================================
     4–5. สรุปรายสัปดาห์ / รายเดือน
     ========================================================= */
  let weekOffset = 0, weekMetric = 'sys', monthOffset = 0;

  function viewSummary(el, sub) {
    const mode = sub === 'month' ? 'month' : 'week';
    el.innerHTML = `
      <div class="tabs" role="tablist">
        <a href="#/summary/week" class="${mode === 'week' ? 'active' : ''}" role="tab">รายสัปดาห์</a>
        <a href="#/summary/month" class="${mode === 'month' ? 'active' : ''}" role="tab">รายเดือน</a>
      </div>
      <div id="sumBody"></div>`;
    (mode === 'week' ? viewWeek : viewMonth)($('#sumBody', el));
  }

  function refLines(metric) {
    const t = S.settings().thresholds;
    return metric === 'sys'
      ? [{ y: t.sysHigh, label: `เกณฑ์สูง ${t.sysHigh}`, color: C_HIGH }, { y: t.sysLow, label: `เกณฑ์ต่ำ ${t.sysLow}`, color: C_LOW }]
      : [{ y: t.diaHigh, label: `เกณฑ์สูง ${t.diaHigh}`, color: C_HIGH }, { y: t.diaLow, label: `เกณฑ์ต่ำ ${t.diaLow}`, color: C_LOW }];
  }

  function statsTable(list, { showPeriods = true } = {}) {
    const rows = (showPeriods ? PERIOD_KEYS.map(p => [PERIODS[p].th, list.filter(r => r.period === p), p]) : [])
      .concat([['รวมทั้งหมด', list, null]]);
    const cls = (v, hi, lo) => (v == null ? '' : v >= hi ? 'c-high' : v < lo ? 'c-low' : '');
    const t = S.settings().thresholds;
    return `<div class="table-wrap"><table class="stats">
      <thead><tr><th>ช่วงเวลา</th><th>ครั้ง</th><th>เฉลี่ย<br><small>SYS/DIA</small></th><th>สูงสุด<br><small>SYS/DIA</small></th><th>ต่ำสุด<br><small>SYS/DIA</small></th><th>ชีพจร<br><small>เฉลี่ย</small></th><th>ผิดปกติ</th></tr></thead>
      <tbody>${rows.map(([name, rs, p]) => {
        const s = bpStats(rs);
        return `<tr class="${p ? '' : 'total'}">
          <th>${p ? periodChip(p) : name}</th><td>${s.n}</td>
          <td class="num"><b class="${cls(s.sysAvg, t.sysHigh, t.sysLow)}">${r0(s.sysAvg)}</b>/<b class="${cls(s.diaAvg, t.diaHigh, t.diaLow)}">${r0(s.diaAvg)}</b></td>
          <td class="num"><span class="${cls(s.sysMax, t.sysHigh, t.sysLow)}">${r0(s.sysMax)}</span>/<span class="${cls(s.diaMax, t.diaHigh, t.diaLow)}">${r0(s.diaMax)}</span></td>
          <td class="num"><span class="${cls(s.sysMin, t.sysHigh, t.sysLow)}">${r0(s.sysMin)}</span>/<span class="${cls(s.diaMin, t.diaHigh, t.diaLow)}">${r0(s.diaMin)}</span></td>
          <td class="num">${r0(s.pulseAvg)}</td>
          <td>${s.n ? `${s.abn ? `<span class="c-high">${s.abn}</span>` : '0'}` : '–'}</td></tr>`;
      }).join('')}</tbody></table></div>`;
  }

  /** ภาพรวมช่วงเวลา: ค่าเฉลี่ยตัวใหญ่ + คำสรุป + สัดส่วน ปกติ/สูง/ต่ำ */
  function overview(list, prevList, prevLabel) {
    const s = bpStats(list);
    const st = bpStatus(Math.round(s.sysAvg), Math.round(s.diaAvg));
    const cnt = k => list.filter(r => bpStatus(r.sys, r.dia) === k).length;
    const nN = cnt('normal'), nH = cnt('high'), nL = cnt('low');
    const pct = n => (s.n ? Math.round((n / s.n) * 100) : 0);
    const verdict = st === 'high' ? 'ค่าเฉลี่ยสูงกว่าเกณฑ์ ควรปรึกษาแพทย์'
      : st === 'low' ? 'ค่าเฉลี่ยต่ำกว่าเกณฑ์ ควรปรึกษาแพทย์'
      : pct(nH + nL) >= 25 ? 'ค่าเฉลี่ยปกติ แต่ผิดปกติบ่อย ควรสังเกต'
      : pct(nH + nL) > 0 ? 'ส่วนใหญ่อยู่ในเกณฑ์ปกติ' : 'อยู่ในเกณฑ์ปกติทุกครั้ง';
    const p = prevList && prevList.length ? bpStats(prevList) : null;
    const dTxt = (cur, prev) => {
      const d = Math.round(cur - prev);
      if (Math.abs(d) < 1) return '<span class="delta same">≈ เท่าเดิม</span>';
      return `<span class="delta ${d < 0 ? 'good' : 'bad'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}</span>`;
    };
    return `<div class="ov ${st}">
        <div class="ov-main">
          <span class="ov-label">ค่าเฉลี่ย</span>
          <b class="ov-val num">${r0(s.sysAvg)}<span>/</span>${r0(s.diaAvg)}</b>
          <span class="ov-unit">mmHg${s.pulseAvg ? ` · ชีพจร ${r0(s.pulseAvg)}` : ''}</span>
        </div>
        <div class="ov-side">
          ${statusBadge(st)}
          <p class="ov-verdict">${verdict}</p>
          ${p ? `<p class="ov-cmp">เทียบ${prevLabel} ${r0(p.sysAvg)}/${r0(p.diaAvg)} · ค่าบน ${dTxt(s.sysAvg, p.sysAvg)}</p>` : ''}
        </div>
      </div>
      <div class="dist" role="img" aria-label="ปกติ ${nN} ครั้ง สูง ${nH} ครั้ง ต่ำ ${nL} ครั้ง">
        ${nN ? `<i class="normal" style="flex:${nN}"></i>` : ''}${nH ? `<i class="high" style="flex:${nH}"></i>` : ''}${nL ? `<i class="low" style="flex:${nL}"></i>` : ''}
      </div>
      <div class="dist-legend">
        <span class="normal"><i></i>ปกติ <b>${nN}</b> <small>(${pct(nN)}%)</small></span>
        <span class="high"><i></i>สูง <b>${nH}</b> <small>(${pct(nH)}%)</small></span>
        <span class="low"><i></i>ต่ำ <b>${nL}</b> <small>(${pct(nL)}%)</small></span>
        <span class="tot">วัดทั้งหมด <b>${s.n}</b> ครั้ง</span>
      </div>`;
  }

  /** แยกช่วงเวลาแบบแถวกะทัดรัด */
  function periodRows(list) {
    const t = S.settings().thresholds;
    const c = (v, hi, lo) => (v == null ? '' : v >= hi ? 'c-high' : v < lo ? 'c-low' : '');
    return `<div class="prow-list">${PERIOD_KEYS.map(p => {
      const rs = list.filter(r => r.period === p), s = bpStats(rs);
      return `<div class="prow" style="--c:${PERIODS[p].color}">
        <div class="prow-name">${PERIODS[p].th}<small>${s.n} ครั้ง</small></div>
        ${s.n ? `<div class="prow-avg num"><span class="${c(s.sysAvg, t.sysHigh, t.sysLow)}">${r0(s.sysAvg)}</span>/<span class="${c(s.diaAvg, t.diaHigh, t.diaLow)}">${r0(s.diaAvg)}</span><small>เฉลี่ย</small></div>
        <div class="prow-range num">${r0(s.sysMin)}–${r0(s.sysMax)}<small>ช่วงค่าบน</small></div>
        <div class="prow-abn ${s.abn ? 'bad' : 'ok'}">${s.abn ? `${s.abn}<small>ผิดปกติ</small>` : '✓<small>ปกติ</small>'}</div>`
        : '<div class="prow-none">ไม่มีการวัด</div>'}
      </div>`;
    }).join('')}</div>`;
  }

  /** สถิติแยกช่วงเวลาแบบการ์ด (ไม่ต้องเลื่อนซ้ายขวาบนมือถือ) */
  function statsCards(list) {
    const t = S.settings().thresholds;
    const c = (v, hi, lo) => (v == null ? '' : v >= hi ? 'c-high' : v < lo ? 'c-low' : '');
    const pair = (a, b) => `<span class="${c(a, t.sysHigh, t.sysLow)}">${r0(a)}</span>/<span class="${c(b, t.diaHigh, t.diaLow)}">${r0(b)}</span>`;
    const rows = PERIOD_KEYS.map(p => [p, list.filter(r => r.period === p)]).concat([[null, list]]);
    return `<div class="stat-cards">${rows.map(([p, rs]) => {
      const s = bpStats(rs);
      return `<div class="stat-card ${p ? '' : 'total'}">
        <div class="sc-head">${p ? periodChip(p) : '<b>รวมทั้งหมด</b>'}<span class="sc-n">วัด ${s.n} ครั้ง</span></div>
        ${s.n ? `<dl class="sc-grid">
          <div><dt>ค่าเฉลี่ย</dt><dd class="num">${pair(s.sysAvg, s.diaAvg)}</dd></div>
          <div><dt>ชีพจรเฉลี่ย</dt><dd class="num">${r0(s.pulseAvg)}</dd></div>
          <div><dt>สูงสุด</dt><dd class="num">${pair(s.sysMax, s.diaMax)}</dd></div>
          <div><dt>ต่ำสุด</dt><dd class="num">${pair(s.sysMin, s.diaMin)}</dd></div>
        </dl>
        <p class="sc-abn ${s.abn ? 'bad' : 'ok'}">${s.abn ? `▲ เกินเกณฑ์ ${s.abn} ครั้ง` : '✓ ไม่มีค่าเกินเกณฑ์'}</p>`
        : '<p class="sc-empty">ไม่มีการวัดช่วงนี้</p>'}
      </div>`;
    }).join('')}</div>`;
  }

  function viewWeek(el) {
    const end = addDays(today(), -7 * weekOffset), start = addDays(end, -6);
    const days = daysBetween(start, end);
    const list = S.list('bp', start, end);
    const meals = S.list('meals', start, end);
    const at = (d, p) => list.filter(r => r.period === p && r.ts.startsWith(d));

    const series = PERIOD_KEYS.map(p => ({
      label: PERIODS[p].th, color: PERIODS[p].color,
      values: days.map(d => { const rs = at(d, p); return rs.length ? avg(rs.map(r => r[weekMetric])) : null; }),
      flags: days.map(d => at(d, p).some(isAbn)),
    }));
    const abnDays = days.filter(d => list.some(r => r.ts.startsWith(d) && isAbn(r)));
    const prevList = S.list('bp', addDays(start, -7), addDays(start, -1));

    el.innerHTML = `
      <section class="card">
        <div class="range-nav">
          <button class="btn ghost sm" data-w="1" aria-label="สัปดาห์ก่อน">‹ ก่อนหน้า</button>
          <div class="range-title">${fmtDay(start, { year: undefined })} – ${fmtDay(end)}<small>${weekOffset === 0 ? '7 วันล่าสุด' : ''}</small></div>
          <button class="btn ghost sm" data-w="-1" ${weekOffset === 0 ? 'disabled' : ''} aria-label="สัปดาห์ถัดไป">ถัดไป ›</button>
        </div>
        ${list.length ? overview(list, prevList, 'สัปดาห์ก่อน') : empty('ไม่มีข้อมูลความดันในช่วงนี้')}
      </section>
      ${list.length ? `
      <section class="card">
        <div class="card-head">
          <h2>ความดัน${weekMetric === 'sys' ? 'ตัวบน (SYS)' : 'ตัวล่าง (DIA)'}</h2>
          <div class="seg-mini">
            <button data-m="sys" class="${weekMetric === 'sys' ? 'active' : ''}">ค่าบน</button>
            <button data-m="dia" class="${weekMetric === 'dia' ? 'active' : ''}">ค่าล่าง</button>
          </div>
        </div>
        ${Charts.legend(series, '<span><i class="ring"></i>ผิดปกติ</span>')}
        ${Charts.line({ width: chartW(), fontPx: chartFont(), xLabels: days.map(d => (chartW() < chartFont() * 32 ? String(toDate(d).getDate()) : fmtDayShort(d))), series, refLines: refLines(weekMetric), ariaLabel: 'กราฟความดันรายสัปดาห์' })}
      </section>
      <section class="card"><h2>แยกตามช่วงเวลา</h2>${periodRows(list)}</section>
      <section class="card">
        <div class="card-head"><h2>รายวัน</h2>${abnDays.length ? `<span class="badge high">ผิดปกติ ${abnDays.length} วัน</span>` : '<span class="badge normal">ปกติทุกวัน</span>'}</div>
        <div class="day-list">${days.slice().reverse().map(d => {
            const bad = abnDays.includes(d);
            const ms = meals.filter(m => m.ts.startsWith(d));
            const tagCount = Object.keys(TAGS).map(t => [t, ms.filter(m => m.tags.includes(t)).length]).filter(([, c]) => c);
            const any = PERIOD_KEYS.some(p => at(d, p).length);
            return `<div class="day-row ${bad ? 'abn-row' : ''}">
              <div class="dr-date">${bad ? '<span class="warn-dot" aria-label="มีค่าผิดปกติ">!</span>' : ''}${fmtDay(d, { weekday: 'long', year: undefined })}</div>
              ${any ? `<div class="dr-cells">${PERIOD_KEYS.map(p => {
                const rs = at(d, p);
                return `<div class="dr-cell ${rs.some(isAbn) ? 'abn' : ''}"><span class="dr-p">${PERIODS[p].th}</span>${
                  rs.length ? rs.map(r => `<b class="num ${bpStatus(r.sys, r.dia)}">${r.sys}/${r.dia}</b>`).join('') : '<span class="dr-dash">–</span>'}</div>`;
              }).join('')}</div>` : '<div class="dr-none">ไม่มีการวัด</div>'}
              ${ms.length ? `<div class="dr-food">อาหาร ${ms.length} มื้อ ${tagCount.map(([t, c]) => `<span class="tag-chip ${t}">${TAGS[t]}${c > 1 ? ` ×${c}` : ''}</span>`).join(' ')}</div>` : ''}
            </div>`;
          }).join('')}</div>
      </section>` : ''}`;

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
    if (Math.abs(d) < 0.5) return '<span class="delta same">≈ เท่าเดิม</span>';
    const good = goodWhenDown ? d < 0 : d > 0;
    return `<span class="delta ${good ? 'good' : 'bad'}">${d > 0 ? '▲' : '▼'} ${Math.abs(Math.round(d))}${unit} จากเดือนก่อน</span>`;
  }

  function viewMonth(el) {
    const { first, start, end } = monthRange(monthOffset);
    const prev = monthRange(monthOffset + 1);
    const list = S.list('bp', start, end), plist = S.list('bp', prev.start, prev.end);
    const cur = bpStats(list), pst = bpStats(plist);
    const days = daysBetween(start, end);
    const dayAvg = (d, k) => { const rs = list.filter(r => r.ts.startsWith(d)); return rs.length ? avg(rs.map(r => r[k])) : null; };
    const dayAbn = d => list.some(r => r.ts.startsWith(d) && isAbn(r));
    const series = [
      { label: 'ค่าบน (SYS) เฉลี่ยรายวัน', color: C_SYS, values: days.map(d => dayAvg(d, 'sys')), flags: days.map(dayAbn) },
      { label: 'ค่าล่าง (DIA) เฉลี่ยรายวัน', color: C_DIA, dash: true, values: days.map(d => dayAvg(d, 'dia')) },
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

    el.innerHTML = `
      <section class="card">
        <div class="range-nav">
          <button class="btn ghost sm" data-mo="1">‹ ก่อนหน้า</button>
          <div class="range-title">${fmtMonth(first)}</div>
          <button class="btn ghost sm" data-mo="-1" ${monthOffset === 0 ? 'disabled' : ''}>ถัดไป ›</button>
        </div>
        ${list.length ? overview(list, plist, 'เดือนก่อน') : empty('ไม่มีข้อมูลความดันในเดือนนี้')}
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
        ${wAvg(mt) != null ? `<div class="kpi"><span>น้ำหนักเฉลี่ย</span><b class="num">${r1(wAvg(mt))}</b><small>กก.</small>${delta(wAvg(mt), wAvg(pmt), ' กก.')}</div>` : ''}
        ${gAvg(mt) != null ? `<div class="kpi"><span>น้ำตาลขณะงดอาหาร</span><b class="num">${r0(gAvg(mt))}</b><small>mg/dL เฉลี่ย</small>${delta(gAvg(mt), gAvg(pmt), '')}</div>`
          : gAny(mt) ? `<div class="kpi"><span>น้ำตาล</span><b class="num">${gAny(mt)}</b><small>ครั้งที่วัด</small></div>` : ''}
      </div></section>` : ''}

      <section class="card">
        <h2>รูปแบบการกิน</h2>
        ${meals.length ? `
          <p class="lead">บันทึกไว้ <b>${meals.length}</b> มื้อ ใน ${new Set(meals.map(m => m.ts.slice(0, 10))).size} วัน</p>
          <div class="bars">${tagStats.map(s => `
            <div class="bar-row">
              <span class="tag-chip ${s.k}">${TAGS[s.k]}</span>
              <div class="bar"><i class="${s.k}" style="width:${s.pct.toFixed(0)}%"></i></div>
              <span class="bar-val"><b>${s.c}</b> มื้อ · ${s.days} วัน${pmeals.length ? ` <small class="muted">(เดือนก่อน ${s.pc})</small>` : ''}</span>
            </div>`).join('')}</div>
          <div class="meal-split">${Object.entries(MEALS).map(([k, v]) => `<span>${v} <b>${meals.filter(m => m.meal === k).length}</b></span>`).join('')}</div>
          ${saltyDays.size && sOther.n && sSalty.n ? `<div class="insight">
            <b>ความดันเฉลี่ยวันที่กินเค็มจัด</b> ${r0(sSalty.sysAvg)}/${r0(sSalty.diaAvg)}
            เทียบกับวันอื่น ${r0(sOther.sysAvg)}/${r0(sOther.diaAvg)} mmHg
            <small>ข้อมูลเพื่อสังเกตแนวโน้มเท่านั้น ไม่ใช่การวินิจฉัย</small></div>` : ''}
        ` : empty('ยังไม่มีบันทึกการกินในเดือนนี้')}
      </section>`;

    el.onclick = e => {
      const b = e.target.closest('button[data-mo]'); if (!b) return;
      monthOffset = Math.max(0, monthOffset + Number(b.dataset.mo)); viewMonth(el);
    };
  }

  /* =========================================================
     6. รายงานสำหรับหมอ (พิมพ์ / บันทึกเป็น PDF)
     ========================================================= */
  const rep = { from: null, to: null, metrics: true, meals: false };

  function viewReport(el) {
    if (!rep.from) { rep.to = today(); rep.from = addDays(rep.to, -29); }
    el.innerHTML = `
      <section class="card no-print">
        <h1>รายงานสำหรับแพทย์</h1>
        <p class="hint top">เลือกช่วงวัน แล้วกดส่งออกเป็น PDF ไปให้แพทย์ดู</p>
        <div class="seg-tabs presets">
          ${[7, 30, 90].map(n => `<button type="button" class="${rep.to === today() && rep.from === addDays(today(), -(n - 1)) ? 'on' : ''}" data-preset="${n}">${n} วัน</button>`).join('')}
        </div>
        <div class="row2">
          <label class="field"><span>ตั้งแต่วันที่</span><input type="date" id="rFrom" value="${rep.from}"></label>
          <label class="field"><span>ถึงวันที่</span><input type="date" id="rTo" value="${rep.to}"></label>
        </div>
        <div class="checks">
          <label><input type="checkbox" id="rMetrics" ${rep.metrics ? 'checked' : ''}> รวมน้ำหนัก/น้ำตาล</label>
          <label><input type="checkbox" id="rMeals" ${rep.meals ? 'checked' : ''}> รวมบันทึกการกิน</label>
        </div>
        <div class="actions">
          <button class="btn primary big" id="printBtn">ส่งออก PDF / พิมพ์</button>
        </div>
        <p class="hint">เลือก <b>“บันทึกเป็น PDF”</b> ในหน้าต่างพิมพ์</p>
      </section>
      <h2 class="sheet-title no-print">ตัวอย่างรายงาน</h2>
      <div class="sheet" id="sheet">${reportSheet()}</div>`;

    const rerender = () => { $('#sheet', el).innerHTML = reportSheet(); };
    $('#rFrom', el).addEventListener('change', e => { rep.from = e.target.value || rep.from; rerender(); });
    $('#rTo', el).addEventListener('change', e => { rep.to = e.target.value || rep.to; rerender(); });
    $('#rMetrics', el).addEventListener('change', e => { rep.metrics = e.target.checked; rerender(); });
    $('#rMeals', el).addEventListener('change', e => { rep.meals = e.target.checked; rerender(); });
    $$('[data-preset]', el).forEach(b => b.addEventListener('click', () => {
      rep.to = today(); rep.from = addDays(rep.to, -(Number(b.dataset.preset) - 1)); viewReport(el);
    }));
    $('#printBtn', el).addEventListener('click', () => {
      const old = document.title;
      document.title = `รายงานความดัน_${rep.from}_ถึง_${rep.to}`;
      window.print();
      document.title = old;
    });
  }

  /** ข้อสังเกตสั้นๆ สำหรับแพทย์ */
  function findings(list, from, to) {
    const out = [];
    const hi = list.reduce((a, r) => (!a || r.sys > a.sys ? r : a), null);
    const lo = list.reduce((a, r) => (!a || r.sys < a.sys ? r : a), null);
    out.push(`ค่าสูงสุด <b class="num">${hi.sys}/${hi.dia}</b> (${fmtDay(hi.ts.slice(0, 10), { year: undefined })} ${timeOf(hi.ts)} น.) · ต่ำสุด <b class="num">${lo.sys}/${lo.dia}</b> (${fmtDay(lo.ts.slice(0, 10), { year: undefined })} ${timeOf(lo.ts)} น.)`);
    const pa = PERIOD_KEYS.map(p => [p, bpStats(list.filter(r => r.period === p))]).filter(([, s]) => s.n >= 3);
    if (pa.length >= 2) {
      const top = pa.reduce((a, b) => (b[1].sysAvg > a[1].sysAvg ? b : a));
      const bot = pa.reduce((a, b) => (b[1].sysAvg < a[1].sysAvg ? b : a));
      const d = Math.round(top[1].sysAvg - bot[1].sysAvg);
      if (d >= 5) out.push(`ช่วง<b>${PERIODS[top[0]].th}</b>ค่าบนสูงกว่าช่วง${PERIODS[bot[0]].th}เฉลี่ย <b>${d}</b> mmHg`);
    }
    const days = new Set(list.map(r => r.ts.slice(0, 10))).size, total = daysBetween(from, to).length;
    out.push(`วัด <b>${days}</b> จาก ${total} วัน (${Math.round((days / total) * 100)}%)`);
    const crisis = list.filter(r => r.sys >= CRISIS.sys || r.dia >= CRISIS.dia).length;
    if (crisis) out.push(`<span class="c-high">พบค่าสูงอันตราย (≥ ${CRISIS.sys}/${CRISIS.dia}) <b>${crisis}</b> ครั้ง</span>`);
    return `<ul class="findings">${out.map(x => `<li>${x}</li>`).join('')}</ul>`;
  }

  function reportSheet() {
    let { from, to } = rep;
    if (from > to) [from, to] = [to, from];
    const st = S.settings(), t = st.thresholds;
    const list = S.list('bp', from, to);
    const s = bpStats(list);
    const days = daysBetween(from, to);
    const dayAvg = (d, k) => { const rs = list.filter(r => r.ts.startsWith(d)); return rs.length ? avg(rs.map(r => r[k])) : null; };
    const metrics = rep.metrics ? S.list('metrics', from, to) : [];
    const meals = rep.meals ? S.list('meals', from, to) : [];

    return `
      <header class="sheet-head">
        <div>
          <h1>รายงานความดันโลหิต (วัดที่บ้าน)</h1>
          <p>ช่วงวันที่ <b>${fmtDay(from, { month: 'long', year: 'numeric' })} – ${fmtDay(to, { month: 'long', year: 'numeric' })}</b> (${days.length} วัน)</p>
        </div>
        <dl>
          <div><dt>ชื่อ</dt><dd>${esc(st.name) || '................................'}</dd></div>
          <div><dt>ออกรายงาน</dt><dd>${fmtDay(today(), { month: 'long', year: 'numeric' })}</dd></div>
          <div><dt>เกณฑ์ที่ใช้</dt><dd>สูง ≥ ${t.sysHigh}/${t.diaHigh} · ต่ำ &lt; ${t.sysLow}/${t.diaLow} mmHg</dd></div>
        </dl>
      </header>
      ${!list.length ? empty('ไม่มีข้อมูลความดันในช่วงวันที่เลือก') : `
      <h2>สรุปภาพรวม</h2>
      ${overview(list)}
      ${findings(list, from, to)}
      <h2>ค่าสถิติแยกตามช่วงเวลา</h2>
      <div class="rep-table">${statsTable(list)}</div><div class="rep-cards">${periodRows(list)}</div>
      <h2>กราฟค่าเฉลี่ยรายวัน</h2>
      ${Charts.legend([{ label: 'ค่าบน (SYS)', color: C_SYS }, { label: 'ค่าล่าง (DIA)', color: C_DIA, dash: true }], '<span><i class="ring"></i>วันที่มีค่าเกินเกณฑ์</span>')}
      ${Charts.line({ width: chartW(), fontPx: chartFont(),
        xLabels: days.map(d => fmtDay(d, { year: undefined })),
        height: 250,
        series: [
          { label: 'SYS', color: C_SYS, values: days.map(d => dayAvg(d, 'sys')), flags: days.map(d => list.some(r => r.ts.startsWith(d) && isAbn(r))) },
          { label: 'DIA', color: C_DIA, dash: true, values: days.map(d => dayAvg(d, 'dia')) },
        ],
        refLines: [{ y: t.sysHigh, label: `SYS ${t.sysHigh}`, color: C_HIGH }, { y: t.diaHigh, label: `DIA ${t.diaHigh}`, color: C_HIGH }],
      })}
      <h2>ค่าความดันทั้งหมด</h2>
      <table class="report-table">
        <thead><tr><th>วันที่</th><th>เวลา</th><th>ช่วง</th><th>SYS</th><th>DIA</th><th>ชีพจร</th><th>ผล</th><th>หมายเหตุ</th></tr></thead>
        <tbody>${list.map(r => {
          const stt = bpStatus(r.sys, r.dia);
          return `<tr class="${stt}">
            <td>${fmtDay(r.ts.slice(0, 10), { weekday: 'short' })}</td><td>${timeOf(r.ts)}</td><td>${PERIODS[r.period].th}</td>
            <td class="num">${r.sys}</td><td class="num">${r.dia}</td><td class="num">${r.pulse ?? '–'}</td>
            <td>${stt === 'normal' ? 'ปกติ' : `<b>${STATUS[stt].mark} ${STATUS[stt].th}</b>`}</td><td>${esc(r.note)}</td></tr>`;
        }).join('')}</tbody>
      </table>`}
      ${metrics.length ? `
        <h2>น้ำหนักและน้ำตาลในเลือด</h2>
        <table class="report-table">
          <thead><tr><th>วันที่</th><th>เวลา</th><th>รายการ</th><th>ค่า</th><th>หมายเหตุ</th></tr></thead>
          <tbody>${metrics.map(m => `<tr><td>${fmtDay(m.ts.slice(0, 10), { weekday: 'short' })}</td><td>${timeOf(m.ts)}</td>
            <td>${m.kind === 'weight' ? 'น้ำหนัก' : 'น้ำตาลในเลือด'}</td>
            <td class="num">${m.kind === 'weight' ? `${r1(m.value)} กก.` : `${m.value} mg/dL`}</td>
            <td>${m.context ? GLU_CTX[m.context] : ''}</td></tr>`).join('')}</tbody>
        </table>` : ''}
      ${meals.length ? `
        <h2>บันทึกการกิน</h2>
        <p class="small">${Object.entries(TAGS).map(([k, v]) => `${v} ${meals.filter(m => m.tags.includes(k)).length} มื้อ`).join(' · ')} (จากทั้งหมด ${meals.length} มื้อ)</p>
        <table class="report-table">
          <thead><tr><th>วันที่</th><th>มื้อ</th><th>รายการอาหาร</th><th>แท็ก</th></tr></thead>
          <tbody>${meals.map(m => `<tr><td>${fmtDay(m.ts.slice(0, 10), { weekday: 'short' })} ${timeOf(m.ts)}</td><td>${MEALS[m.meal]}</td>
            <td>${esc(m.text)}</td><td>${m.tags.map(x => TAGS[x]).join(', ')}</td></tr>`).join('')}</tbody>
        </table>` : ''}
      <footer class="sheet-foot">ข้อมูลบันทึกด้วยตนเองจากเครื่องวัดความดันที่บ้าน · ใช้ประกอบการพิจารณาของแพทย์</footer>`;
  }

  /* =========================================================
     7. ตั้งค่า
     ========================================================= */
  function viewSettings(el) {
    const st = S.settings(), t = st.thresholds, rm = st.reminders;
    const ui = uiPrefs();
    el.innerHTML = `
      <h1>ตั้งค่า</h1>
      <section class="card">
        <h2>ขนาดตัวอักษรและปุ่ม</h2>
        <p class="hint top">ใช้เฉพาะเครื่องนี้</p>
        <fieldset class="seg four size-opts"><legend>ขนาดตัวอักษร</legend>
          ${[['s', 'เล็ก'], ['m', 'มาตรฐาน'], ['l', 'ใหญ่'], ['xl', 'ใหญ่มาก']].map(([k, v]) =>
            `<label class="fs-${k}"><input type="radio" name="uiFs" value="${k}" ${ui.fs === k ? 'checked' : ''}><span>${v}</span></label>`).join('')}
        </fieldset>
        <fieldset class="seg"><legend>ขนาดปุ่ม</legend>
          ${[['m', 'มาตรฐาน'], ['l', 'ใหญ่'], ['xl', 'ใหญ่มาก']].map(([k, v]) =>
            `<label><input type="radio" name="uiBtn" value="${k}" ${ui.btn === k ? 'checked' : ''}><span>${v}</span></label>`).join('')}
        </fieldset>
        <div class="ui-preview" aria-hidden="true">
          <span class="pv-label">ตัวอย่าง</span>
          <span class="pv-num num">128/82</span>
          <span class="btn primary">ปุ่มตัวอย่าง</span>
        </div>
        <div class="actions"><button class="btn ghost" type="button" id="uiReset">คืนค่ามาตรฐาน</button></div>
      </section>

      <section class="card">
        <label class="field"><span>ชื่อผู้ป่วย <small>(แสดงในรายงาน)</small></span>
          <input id="sName" type="text" maxlength="80" value="${esc(st.name)}" placeholder="ชื่อ-นามสกุล"></label>
      </section>

      <section class="card">
        <h2>เกณฑ์ค่าความดัน <small>(mmHg)</small></h2>
        <p class="hint top">ตามมาตรฐานทางการแพทย์ สำหรับผู้ใหญ่</p>
        <ul class="bp-ref">
          <li class="low"><b>ต่ำ</b><span class="num">ต่ำกว่า ${t.sysLow}/${t.diaLow}</span></li>
          <li class="normal"><b>ปกติ</b><span class="num">${t.sysLow}–${t.sysHigh - 1} / ${t.diaLow}–${t.diaHigh - 1}</span></li>
          <li class="high"><b>สูง</b><span class="num">${t.sysHigh}/${t.diaHigh} ขึ้นไป</span></li>
          <li class="crisis"><b>สูงอันตราย</b><span class="num">${CRISIS.sys}/${CRISIS.dia} ขึ้นไป</span></li>
        </ul>
        <p class="hint">ถ้าค่าบนหรือค่าล่างตัวใดตัวหนึ่งเข้าเกณฑ์ ถือว่าอยู่ในกลุ่มนั้น</p>
      </section>

      <section class="card">
        <h2>เตือนเวลาวัดความดัน</h2>
        <label class="switch"><input type="checkbox" id="rmOn" ${rm.enabled ? 'checked' : ''}><span></span> เปิดการแจ้งเตือน</label>
        <div class="times">
          ${PERIOD_KEYS.map(p => `<label class="time-row"><span>${periodChip(p)}</span><input type="time" data-rt="${p}" value="${rm[p]}"></label>`).join('')}
        </div>
        <p class="hint">ให้เตือนแม้ปิดแอป: กด “เพิ่มเข้าปฏิทิน”</p>
        <div class="actions"><button class="btn ghost" id="icsBtn">เพิ่มเข้าปฏิทิน</button></div>
      </section>`;

    $$('input[name=uiFs], input[name=uiBtn]', el).forEach(i => i.addEventListener('change', () => {
      setUiPrefs({ fs: $('input[name=uiFs]:checked', el).value, btn: $('input[name=uiBtn]:checked', el).value });
      toast('ปรับขนาดแล้ว', 'ok');
    }));
    $('#uiReset', el).addEventListener('click', () => { setUiPrefs({ fs: 'm', btn: 'm' }); render(); toast('คืนค่ามาตรฐานแล้ว', 'ok'); });

    $('#sName', el).addEventListener('change', e => { S.setSettings({ name: e.target.value.trim() }); toast('บันทึกชื่อแล้ว', 'ok'); });


    $('#rmOn', el).addEventListener('change', async e => {
      const on = e.target.checked;
      if (on && 'Notification' in window && Notification.permission === 'default') {
        try { await Notification.requestPermission(); } catch { /* ignore */ }
      }
      S.setSettings({ reminders: { ...S.settings().reminders, enabled: on } });
      toast(on ? 'เปิดการแจ้งเตือนแล้ว' : 'ปิดการแจ้งเตือนแล้ว');
      render();
    });
    $$('[data-rt]', el).forEach(i => i.addEventListener('change', () => {
      if (!i.value) return;
      S.setSettings({ reminders: { ...S.settings().reminders, [i.dataset.rt]: i.value } });
      toast('บันทึกเวลาแล้ว', 'ok');
    }));
    $('#icsBtn', el).addEventListener('click', () => download('bp-reminders.ics', buildICS(), 'text/calendar'));

  }

  function buildICS() {
    const rm = S.settings().reminders;
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const d = today().replace(/-/g, '');
    const ev = PERIOD_KEYS.map(p => [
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
  function todayStatusNow(p) {
    const st = periodStatus(S.list('bp', today(), today()))[p];
    return st === 'done' ? 'วันนี้วัดแล้ว' : st === 'late' ? 'วันนี้ยังไม่ได้วัด' : `เวลา ${S.settings().reminders[p]} น.`;
  }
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
    return PERIOD_KEYS.filter((p, i) => {
      const next = PERIOD_KEYS[i + 1] ? rm[PERIOD_KEYS[i + 1]] : '23:59';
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
  function checkReminders() {
    updateReminderBar();
    const due = dueReminders(); if (!due.length) return;
    let sent = {};
    try { sent = JSON.parse(localStorage.getItem(NOTI_KEY)) || {}; } catch { /* ignore */ }
    due.forEach(p => {
      const k = `${today()}-${p}`;
      if (sent[k]) return;
      sent[k] = 1;
      if ('Notification' in window && Notification.permission === 'granted') {
        try { new Notification('ถึงเวลาวัดความดัน', { body: `ช่วง${PERIODS[p].th} — นั่งพัก 5 นาทีก่อนวัด`, tag: k }); } catch { /* ignore */ }
      }
      toast(`⏰ ถึงเวลาวัดความดันช่วง${PERIODS[p].th}`, 'warn');
    });
    // เก็บเฉพาะ 3 วันล่าสุด
    const keep = addDays(today(), -3);
    Object.keys(sent).forEach(k => { if (k.slice(0, 10) < keep) delete sent[k]; });
    localStorage.setItem(NOTI_KEY, JSON.stringify(sent));
  }

  /* ---------------- start ---------------- */
  render();
  checkReminders();
  setInterval(checkReminders, 30000);
})();
