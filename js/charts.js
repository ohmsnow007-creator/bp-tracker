/* กราฟเส้นแบบ SVG ล้วน (ไม่พึ่งไลบรารีภายนอก ใช้ได้แม้ออฟไลน์ และพิมพ์ออกมาคมชัด) */
const Charts = (() => {
  function niceRange(values) {
    const v = values.filter(x => x != null && !isNaN(x));
    if (!v.length) return [60, 160];
    let min = Math.floor((Math.min(...v) - 8) / 10) * 10;
    let max = Math.ceil((Math.max(...v) + 8) / 10) * 10;
    if (max - min < 40) max = min + 40;
    return [min, max];
  }

  /**
   * opts: {
   *   xLabels: string[],
   *   series: [{ label, color, dash?, values: (number|null)[], flags?: bool[] }],
   *   refLines?: [{ y, label, color }],
   *   labelEvery?: number, height?: number, ariaLabel?: string
   * }
   * flags[i] = true → จุดนั้นผิดปกติ (วงแหวนแดง)
   */
  function line(opts) {
    const fp = opts.fontPx || 15;
    const W = opts.width || 680, H = opts.height || Math.round(Math.max(240, Math.min(320, W * 0.62)) + fp),
      L = Math.round(fp * 2.6), R = 16, T = Math.round(fp + 4), B = Math.round(fp * 2.2);
    const n = opts.xLabels.length;
    const refs = opts.refLines || [];
    const [y0, y1] = opts.yRange || niceRange([...opts.series.flatMap(s => s.values), ...refs.map(r => r.y)]);
    const x = i => (n <= 1 ? L + (W - L - R) / 2 : L + (i * (W - L - R)) / (n - 1));
    const y = v => T + (H - T - B) * (1 - (v - y0) / (y1 - y0));
    const step = opts.yStep || (y1 - y0 > 120 ? 20 : 10);
    const fmt = v => (Math.round(v * 10) / 10).toString();
    const f = v => v.toFixed(1);
    let g = '';

    for (let k = 0, v = y0; v <= y1 + 1e-9; k++, v = y0 + k * step) {
      g += `<line x1="${L}" x2="${W - R}" y1="${f(y(v))}" y2="${f(y(v))}" class="c-grid"/>` +
           `<text x="${L - 7}" y="${f(y(v) + fp * 0.3)}" class="c-ylab">${fmt(v)}</text>`;
    }
    const maxLen = Math.max(1, ...opts.xLabels.map(s => String(s).length));
    const fit = Math.max(1, Math.floor((W - L - R) / (maxLen * fp * 0.6 + fp)));
    const every = opts.labelEvery || Math.max(1, Math.ceil(n / fit));
    opts.xLabels.forEach((lab, i) => {
      if (i === n - 1 || (i % every === 0 && n - 1 - i >= Math.max(1, every * (opts.endGap || 0.6)))) g += `<text x="${f(x(i))}" y="${H - Math.round(fp * 0.6)}" class="c-xlab"${n > 1 && i === 0 ? ' style="text-anchor:start"' : n > 1 && i === n - 1 ? ' style="text-anchor:end"' : ''}>${lab}</text>`;
    });
    refs.forEach(r => {
      g += `<line x1="${L}" x2="${W - R}" y1="${f(y(r.y))}" y2="${f(y(r.y))}" stroke="${r.color}" class="c-ref"/>` +
           `<text x="${W - R - 2}" y="${f(y(r.y) - 5)}" fill="${r.color}" class="c-reflab">${r.label}</text>`;
    });

    opts.series.forEach(s => {
      const raw = s.values.map((v, i) => (v == null ? null : [x(i), y(v), i]));
      // ลากเส้นเฉพาะช่วงวันที่ติดกันและมีข้อมูลจริง ๆ เท่านั้น · วันที่ไม่ได้กรอกจะเว้นช่องว่าง ไม่ลากเส้นทะลุผ่าน
      // (ไม่งั้นจะดูเหมือนมีค่าในวันที่ไม่ได้วัดจริง)
      let run = [];
      const flush = () => { if (run.length > 1) g += `<polyline points="${run.map(p => f(p[0]) + ',' + f(p[1])).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"${s.dash ? ' stroke-dasharray="7 5"' : ''}/>`; run = []; };
      raw.forEach(p => { if (p) run.push(p); else flush(); });
      flush();
      const pts = raw.filter(Boolean);
      const r = n > 40 ? 3 : 5;
      pts.forEach(p => {
        const bad = s.flags && s.flags[p[2]];
        g += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${bad ? r + 1.8 : r}" fill="${bad ? '#fff' : s.color}"` +
             ` stroke="${bad ? '#dc2626' : '#fff'}" stroke-width="${bad ? 2.6 : 1.4}">` +
             `<title>${opts.xLabels[p[2]]} · ${s.label}: ${opts.yStep ? fmt(s.values[p[2]]) : Math.round(s.values[p[2]])}</title></circle>`;
      });
    });

    return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${opts.ariaLabel || 'กราฟ'}">${g}</svg>`;
  }

  function legend(series, extra = '') {
    return `<div class="legend">${series.map(s =>
      `<span><i class="${s.dash ? 'dash' : ''}" style="--c:${s.color}"></i>${s.label}</span>`).join('')}${extra}</div>`;
  }

  return { line, legend };
})();
