/* ฉากหลังหน้าบัตร จอพัก และหน้าต้อนรับกลับ: ภาพ 3 มิติ 4 ช่วงเวลา เช้า กลางวัน เย็น กลางคืน (img/sky-*.webp ปั้นและเรนเดอร์เอง)
   เมฆเป็นภาพแยกอีกชั้น ลอยช้าๆ · กลางคืนมีดาวกะพริบ (SVG) · เลือกภาพใน css ตาม data-sky จึงโหลดเฉพาะช่วงที่ใช้ */
const Sky = (() => {
  const at = h => (h < 5 || h >= 19 ? 'night' : h < 9 ? 'dawn' : h < 16 ? 'day' : 'dusk');
  // ดาวตำแหน่งคงที่ทุกครั้ง (สุ่มแบบมีเมล็ด)
  const stars = () => {
    let n = 7, out = '';
    const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 150; i++) out += `<circle cx="${(r() * 1600).toFixed(1)}" cy="${(r() ** 1.3 * 560).toFixed(1)}" r="${(0.6 + r() ** 4 * 1.5).toFixed(2)}" opacity="${(0.35 + r() * 0.6).toFixed(2)}"${i % 9 ? '' : ` class="tw" style="animation-delay:${(-r() * 5).toFixed(1)}s"`}/>`;
    return `<g class="sk-stars">${out}</g>`;
  };
  const html = () => `<i class="sk-pic"></i><svg class="sk-top" viewBox="0 0 1600 600" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${stars()}</svg><i class="sk-moon"></i><i class="sk-cloud a"></i><i class="sk-cloud b"></i>`;
  return { at, html };
})();
