/* ฉากหลังหน้าบัตร: ท้องฟ้าเปลี่ยนตามเวลาจริง เช้า กลางวัน เย็น กลางคืน (SVG ล้วน ไม่ใช้รูปจากเน็ต) · สีอยู่ใน css .lock[data-sky] */
const Sky = (() => {
  const at = h => (h < 5 || h >= 19 ? 'night' : h < 9 ? 'dawn' : h < 16 ? 'day' : 'dusk');
  // ดาวตำแหน่งคงที่ทุกครั้ง (สุ่มแบบมีเมล็ด)
  const stars = () => {
    let n = 7, out = '';
    const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 150; i++) out += `<circle cx="${(r() * 1600).toFixed(1)}" cy="${(r() ** 1.3 * 560).toFixed(1)}" r="${(0.6 + r() ** 4 * 1.5).toFixed(2)}" opacity="${(0.35 + r() * 0.6).toFixed(2)}"${i % 9 ? '' : ` class="tw" style="animation-delay:${(-r() * 5).toFixed(1)}s"`}/>`;
    return `<g class="sk-stars">${out}</g>`;
  };
  const cloud = (x, y, k, o) => `<path opacity="${o}" transform="translate(${x} ${y}) scale(${k})" d="M14 40a14 14 0 0 1 2-28 20 20 0 0 1 37-5 16 16 0 0 1 25 9 12 12 0 0 1 2 24z"/>`;
  const tree = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path class="tr" d="M-1.500 0h3v-10h-3z"/><ellipse class="tr" cx="0" cy="-19" rx="8.500" ry="12"/></g>`;
  const html = () => `
    <svg class="sk-top" viewBox="0 0 1600 600" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      ${stars()}
      <g class="sk-moon"><circle cx="936" cy="138" r="46" class="halo"/><path d="M944 114a25 25 0 1 0 17 40 21 21 0 0 1-17-40z"/></g>
      <g class="sk-sun"><circle cx="942" cy="132" r="62" class="halo"/><circle cx="942" cy="132" r="42" class="halo"/><circle cx="942" cy="132" r="23"/></g>
      <g class="sk-cloud a">${cloud(596, 176, 0.9, 0.3)}${cloud(1120, 210, 1.5, 0.3)}${cloud(280, 120, 1.6, 0.3)}</g>
      <g class="sk-cloud b">${cloud(930, 268, 1, 0.24)}${cloud(420, 300, 1.3, 0.24)}${cloud(1330, 110, 1.2, 0.24)}</g>
    </svg>
    <svg class="sk-land" viewBox="0 0 1600 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g class="sk-low"><circle cx="686" cy="128" r="74" class="halo"/><circle cx="686" cy="128" r="52" class="halo"/><circle cx="686" cy="128" r="32"/></g>
      <path class="h1" d="M0 118C140 60 260 74 400 112s220 20 330-14 190-24 300 12 250 30 350-8 160-22 220-6v224H0z"/>
      <path class="h2" d="M0 170c120-34 260-36 390-8s240 28 360-2 220-40 340-12 260 30 350 6 120-16 160-10v176H0z"/>
      <g class="sk-side">${tree(640, 166, 1.1)}${tree(624, 167, 0.8)}</g>
      <g class="sk-home">${tree(872, 144, 1)}${tree(960, 140, 1.25)}${tree(978, 142, 0.85)}<g class="hs"><path class="bd" d="M894 146v-30h46v30z"/><path class="rf" d="M888 118l29-20 29 20z"/><path class="wn" d="M901 124h10v9h-10zM924 124h10v9h-10z"/><path class="dr" d="M913 146v-12h8v12z"/><path class="ht" d="M917 114.500l-4.600-4.500a2.900 2.900 0 0 1 4.600-3.500 2.900 2.900 0 0 1 4.600 3.500z"/></g></g>
      <path class="h3" d="M0 204c150-34 280-26 420 0s260 14 390-10 250-22 390 4 280 22 400-8v130H0z"/>
    </svg>`;
  return { at, html };
})();
