/* ชื่อจริงที่ใช้ทักทาย: ข้ามคำนำหน้า ไทยและอังกฤษ (Mr. John → John) · มีแต่คำนำหน้า = ใช้ตามที่กรอก */
const Sign = (() => {
  function first(name) {
    const n = name.trim(), rest = n.replace(/^(?:(?:นาย|นางสาว|นาง|น\.ส\.|คุณ|ด\.ช\.|ด\.ญ\.|miss|(?:mrs?|ms|dr|prof)\.?)\s+|(?:mrs?|ms|dr|prof)\.)/i, '').trim();
    return (rest || n).split(/\s+/)[0];
  }
  return { first };
})();
