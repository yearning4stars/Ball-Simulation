// fx-items.js — โล่ ระเบิด ลูกบอล ฯลฯ
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)

// โล่ของ Shielder: ส่วนโค้งหน้าตัวหันตามศัตรู (ไม่ใช้ shadowBlur กันแลค)
function drawShield(f) {
  const arc = f.shieldArc || 2.6, R = f.r + (f.shieldDist || 34), a = Math.min(1, f.shieldT / 0.15), t = performance.now() / 1000;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.globalAlpha = a; ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(120,190,255,0.28)"; ctx.lineWidth = 20;
  ctx.beginPath(); ctx.arc(0, 0, R, f.shieldAng - arc / 2, f.shieldAng + arc / 2); ctx.stroke();
  ctx.strokeStyle = "#cfe8ff"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, 0, R, f.shieldAng - arc / 2, f.shieldAng + arc / 2); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255," + (0.45 + 0.3 * Math.sin(t * 10)).toFixed(2) + ")"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, R - 7, f.shieldAng - arc / 2 + 0.1, f.shieldAng + arc / 2 - 0.1); ctx.stroke();
  ctx.restore();
}

// สีชุดเดียวกับภาพ Knight: เหล็กม่วงเทา (ขอบสว่าง #f1eefb / #cfcbe6) + ผ้าคลุมแดงเลือดหมู (#e0365a / #b02347 / #6b1730)
// โล่อัศวินของ Knight: โล่ทรงว่าวสีเทาม่วงเข้ม ขอบเหล็กอ่อน กางเขนเหล็กสว่าง (เหมือนโล่ในภาพ) + ม่านแสงแดงเลือดหมูจางๆ
function drawKnightShield(f) {
  const now = performance.now(), t = now / 1000;
  if (!f._shLast || now - f._shLast > 150) f._shUp = now; // เริ่มยกโล่ใหม่
  f._shLast = now;
  const up = Math.min(1, (now - f._shUp) / 220), eo = 1 + 2.2 * Math.pow(up - 1, 3) + 1.2 * Math.pow(up - 1, 2); // เด้งเข้าที่ (easeOutBack)
  const hit = Math.max(0, 1 - (now - (f.shieldHitAt || 0)) / 220); // สะเทือนตอนรับกระสุน
  const a = Math.min(1, f.shieldT / 0.15), arc = f.shieldArc || 2.4;
  const R = f.r + (f.shieldDist || 34) * 0.9 - 9 * hit, h = (52 + f.r * 0.45) * (0.55 + 0.45 * eo), w = h * 0.62;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.globalAlpha = a;
  // ม่านแสงแดงเลือดหมูโค้งหลังโล่ + ระลอกวงตอนรับกระสุน
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(176,35,71," + (0.15 + 0.06 * Math.sin(t * 6) + 0.25 * hit).toFixed(2) + ")"; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(0, 0, R + 8, f.shieldAng - arc / 2 * up, f.shieldAng + arc / 2 * up); ctx.stroke();
  if (hit > 0) {
    ctx.strokeStyle = "rgba(241,238,251," + (0.8 * hit).toFixed(2) + ")"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, R + 10 + (1 - hit) * 26, f.shieldAng - 0.7, f.shieldAng + 0.7); ctx.stroke();
  }
  ctx.translate(Math.cos(f.shieldAng) * R, Math.sin(f.shieldAng) * R);
  ctx.rotate(f.shieldAng + (1 - up) * -0.9); // หมุนเข้ามาจากข้างลำตัว
  ctx.scale(1 + 0.1 * hit, 1 + 0.1 * hit);
  ctx.shadowColor = "#b02347"; ctx.shadowBlur = 14 + 14 * hit;
  ctx.beginPath(); // ทรงว่าว: บนแบน ล่างแหลม (แกน x = หันออกจากตัว)
  ctx.moveTo(-w * 0.5, -h * 0.5); ctx.lineTo(w * 0.35, -h * 0.5); ctx.lineTo(w * 0.62, 0); ctx.lineTo(w * 0.35, h * 0.5); ctx.lineTo(-w * 0.5, h * 0.5);
  ctx.quadraticCurveTo(-w * 0.8, 0, -w * 0.5, -h * 0.5);
  ctx.closePath();
  const g = ctx.createLinearGradient(-w * 0.5, 0, w * 0.6, 0);
  g.addColorStop(0, "#2c2840"); g.addColorStop(1, "#4b4668");
  ctx.fillStyle = g; ctx.fill();
  ctx.shadowBlur = 0; ctx.strokeStyle = "#1a1126"; ctx.lineWidth = 7; ctx.lineJoin = "round"; ctx.stroke();
  ctx.strokeStyle = "#b9b5d3"; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.save(); ctx.clip(); // เงาแสงเฉียงวิ่งผ่านหน้าโล่เป็นระยะ
  const sw = ((t * 0.9) % 1.6) - 0.3; ctx.fillStyle = "rgba(241,238,251,0.16)";
  ctx.beginPath(); ctx.moveTo(-w * 0.6 + sw * w * 1.4, -h * 0.6); ctx.lineTo(-w * 0.6 + sw * w * 1.4 + w * 0.22, -h * 0.6); ctx.lineTo(-w * 0.6 + sw * w * 1.4 - w * 0.18, h * 0.6); ctx.lineTo(-w * 0.6 + sw * w * 1.4 - w * 0.4, h * 0.6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(176,35,71,0.7)"; ctx.fillRect(-w * 0.55, -h * 0.5, w * 1.2, h * 0.09); // แถบแดงเลือดหมูด้านบน
  if (hit > 0) { ctx.fillStyle = "rgba(241,238,251," + (0.55 * hit).toFixed(2) + ")"; ctx.fillRect(-w, -h, w * 2, h * 2); } // แฟลชขาวตอนรับ
  ctx.restore();
  ctx.strokeStyle = "#e6e2f5"; ctx.lineWidth = 4.5; ctx.lineCap = "butt";
  ctx.beginPath(); ctx.moveTo(-w * 0.35, 0); ctx.lineTo(w * 0.42, 0); ctx.moveTo(w * 0.02, -h * 0.34); ctx.lineTo(w * 0.02, h * 0.34); ctx.stroke();
  ctx.fillStyle = "#e0365a"; ctx.beginPath(); ctx.arc(w * 0.02, 0, 4.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Knight แทงดาบพุ่ง: ช่วงง้างดาบ = เส้นเล็งแดงจางๆ + ประกายชาร์จที่ปลายดาบ / ช่วงพุ่ง = เส้นความเร็วเทาม่วง-แดง + ลิ่มแสงนำหน้าปลายดาบ
function drawKnightThrust(f) {
  const c = f.cast, sk = c.sk;
  let a, tipD = f.r * 1.3;
  if (c.winding) {
    const e = battle._target(f);
    if (!e || e === f) return;
    a = Math.atan2(e.y - f.y, e.x - f.x);
    const k = Math.min(1, c.t / Math.max(0.01, sk.windup));
    ctx.save();
    ctx.translate(f.x, f.y); ctx.rotate(a);
    ctx.setLineDash([10, 9]); ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(224,54,90," + (0.15 + 0.4 * k).toFixed(2) + ")"; ctx.lineWidth = 2.5; // เส้นเล็ง
    ctx.beginPath(); ctx.moveTo(tipD, 0); ctx.lineTo(Math.min(380, Math.hypot(e.x - f.x, e.y - f.y)), 0); ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowColor = "#e0365a"; ctx.shadowBlur = 16 * k; // ประกายชาร์จที่ปลายดาบ
    ctx.fillStyle = "rgba(241,238,251," + (0.4 + 0.6 * k).toFixed(2) + ")";
    const L = 5 + 16 * k;
    ctx.beginPath(); ctx.moveTo(tipD, -L); ctx.lineTo(tipD + 3, -3); ctx.lineTo(tipD + L, 0); ctx.lineTo(tipD + 3, 3); ctx.lineTo(tipD, L); ctx.lineTo(tipD - 3, 3); ctx.lineTo(tipD - L, 0); ctx.lineTo(tipD - 3, -3); ctx.closePath(); ctx.fill();
    ctx.restore();
    return;
  }
  const sp = Math.hypot(f.vx, f.vy) || 1;
  a = Math.atan2(f.vy / sp, f.vx / sp);
  const now = performance.now();
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(a);
  ctx.lineCap = "round";
  for (let k = 0; k < 5; k++) { // เส้นความเร็วด้านหลัง
    const off = (k - 2) * f.r * 0.36, len = 55 + ((k * 41 + now / 10) % 55);
    ctx.strokeStyle = k % 2 ? "rgba(176,35,71,0.6)" : "rgba(207,203,230,0.6)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-f.r - 4, off); ctx.lineTo(-f.r - 4 - len, off); ctx.stroke();
  }
  const g = ctx.createLinearGradient(tipD - 60, 0, tipD + 40, 0); // ลิ่มแสงนำหน้า: ตามปลายดาบ
  g.addColorStop(0, "rgba(176,35,71,0)"); g.addColorStop(0.6, "rgba(224,54,90,0.55)"); g.addColorStop(1, "rgba(241,238,251,0.95)");
  ctx.fillStyle = g; ctx.shadowColor = "#e0365a"; ctx.shadowBlur = 18;
  ctx.beginPath(); ctx.moveTo(tipD - 60, -7); ctx.lineTo(tipD + 42, 0); ctx.lineTo(tipD - 60, 7); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = "#ffffff"; const L = 9 + 3 * Math.sin(now / 40); // ประกายปลายดาบ
  ctx.beginPath(); ctx.moveTo(tipD + 20, -L); ctx.lineTo(tipD + 23, -2.5); ctx.lineTo(tipD + 20 + L, 0); ctx.lineTo(tipD + 23, 2.5); ctx.lineTo(tipD + 20, L); ctx.lineTo(tipD + 17, 2.5); ctx.lineTo(tipD + 20 - L, 0); ctx.lineTo(tipD + 17, -2.5); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// แสงกางเขนวาบตอนโล่ Knight รับกระสุน + เส้นแทงทะลุตอนแทงโดน (events.js: knightFlashes / knightPierces)
function drawKnightFlashes() {
  if (typeof knightFlashes !== "undefined") for (const q of knightFlashes) {
    const k = Math.min(1, q.t / 0.3);
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = "#f1eefb"; ctx.shadowColor = "#e0365a"; ctx.shadowBlur = 16;
    const L = 12 + k * 26, W = 3.5 * (1 - k) + 1;
    ctx.fillRect(-L, -W / 2, L * 2, W); ctx.fillRect(-W / 2, -L, W, L * 2);
    ctx.restore();
  }
  if (typeof knightPierces !== "undefined") for (const q of knightPierces) {
    const k = Math.min(1, q.t / 0.35), L = 40 + k * 130;
    ctx.save();
    ctx.translate(q.x, q.y); ctx.rotate(q.ang);
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = "rgba(224,54,90,0.7)"; ctx.lineWidth = 3 + 10 * (1 - k); ctx.lineCap = "round"; // เส้นแทงทะลุ
    ctx.beginPath(); ctx.moveTo(-L * 0.4, 0); ctx.lineTo(L, 0); ctx.stroke();
    ctx.strokeStyle = "#f1eefb"; ctx.lineWidth = 1.5 + 4 * (1 - k);
    ctx.beginPath(); ctx.moveTo(-L * 0.4, 0); ctx.lineTo(L, 0); ctx.stroke();
    ctx.rotate(-q.ang); ctx.strokeStyle = "rgba(176,35,71," + (0.8 * (1 - k)).toFixed(2) + ")"; ctx.lineWidth = 4 * (1 - k) + 1; // วงกระแทก
    ctx.beginPath(); ctx.arc(0, 0, 14 + k * 54, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

// ลูกระเบิดของ Bomber: ลอยเป็นวิถีโค้ง มีเงาบนพื้น วงเตือนจุดตก ฟิวส์เป็นประกาย
function drawGrenade(p) {
  let lift = 0;
  if (p.lob) {
    const s = Math.min(1, p.t / Math.max(0.01, p.lobT));
    lift = Math.sin(Math.PI * s) * p.lobH;
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = "rgba(255,120,60,0.6)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.landX, p.landY, p.splashR, 0, Math.PI * 2); ctx.stroke(); // วงเตือนจุดตก
    ctx.fillStyle = "rgba(255,90,40,0.10)"; ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * (1 - 0.3 * Math.sin(Math.PI * s)), p.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  }
  const y = p.y - lift;
  if (Math.random() < 0.5) illSparks(p.x, y - p.r - 4, "#ffd27a", 1, 50, { g: 60, life: 0.3, size: 2.2, streak: false });
  ctx.save();
  ctx.translate(p.x, y);
  ctx.rotate(p.t * 7);
  ctx.fillStyle = "#23262d"; ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#8a6a3a"; ctx.fillRect(-2, -p.r - 5, 4, 6); // หัวฟิวส์
  ctx.strokeStyle = "#ffcf5a"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -p.r - 5); ctx.lineTo(4, -p.r - 9); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.beginPath(); ctx.arc(-p.r * 0.35, -p.r * 0.35, p.r * 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ทุ่นระเบิดของ Bomber: กำลังติดตั้ง = ไฟเหลืองนิ่ง / พร้อมแล้ว = ไฟแดงกะพริบ + วงรัศมีจางๆ
function drawMine(m) {
  const armed = m.t >= m.arm, t = performance.now() / 1000;
  ctx.save();
  ctx.translate(m.x, m.y);
  if (armed) {
    ctx.setLineDash([5, 7]); ctx.strokeStyle = "rgba(255,90,70,0.22)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, m.r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(0, 4, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3a3f48"; ctx.strokeStyle = "#16181c"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, 16, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const on = armed ? Math.sin(t * 8 + m.x) > 0 : true;
  ctx.fillStyle = armed ? (on ? "#ff4a3a" : "#6b2a25") : "#e8c040";
  ctx.beginPath(); ctx.arc(0, -1, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// สมุดเวท Enchanter: ลอยข้างตัวเรืองม่วง ตอนเสกมนตร์เปิดออกสว่างวาบ ตอนฟาดแกว่งเป็นเสี้ยวไปข้างหน้า
function drawEnchanterBook(f) {
  const t = performance.now() / 1000, c = f.cast, fa = f.facing || 1;
  const casting = c && c.sk.type === "enchant", swing = c && c.sk.type === "slash";
  const k = c ? Math.min(1, c.t / Math.max(0.01, c.sk.duration || 0.5)) : 0;
  let bx = f.x + fa * f.r * 0.85, by = f.y + f.r * 0.1 + Math.sin(t * 3) * 3, rot = Math.sin(t * 2) * 0.12;
  if (swing) { const a = -1.2 + 2.4 * Math.min(1, k * 1.6); bx = f.x + fa * Math.cos(a) * f.r * 1.5; by = f.y + Math.sin(a) * f.r * 1.4; rot = a * fa + 0.8; }
  if (casting) { bx = f.x + fa * f.r * 0.5; by = f.y - f.r * 1.25 + Math.sin(t * 6) * 2; rot = 0; }
  ctx.save();
  ctx.translate(bx, by); ctx.rotate(rot);
  if (casting || swing) { // รัศมีเวทรอบสมุด
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
    g.addColorStop(0, "rgba(170,150,255," + (casting ? 0.8 : 0.5) + ")"); g.addColorStop(1, "rgba(170,150,255,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }
  const open = casting ? 1 : 0;
  ctx.fillStyle = "#4b2f8f"; ctx.strokeStyle = "#1c1236"; ctx.lineWidth = 1.8; // ปกสมุด
  ctx.beginPath(); ctx.rect(-11 - open * 8, -14, 22 + open * 16, 28); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#efe6c8"; // หน้ากระดาษ
  if (open) { ctx.fillRect(-17, -11, 16, 22); ctx.fillRect(1, -11, 16, 22); ctx.fillStyle = "rgba(120,90,200,0.8)"; for (let i = 0; i < 4; i++) { ctx.fillRect(-15, -7 + i * 5, 12, 1.6); ctx.fillRect(3, -7 + i * 5, 12, 1.6); } }
  else { ctx.fillRect(-9, -12, 3, 24); ctx.fillStyle = "#d9b24a"; ctx.fillRect(-2, -8, 8, 2.4); ctx.fillRect(-2, -3, 8, 2.4); ctx.fillRect(-2, 2, 8, 2.4); }
  ctx.restore();
}

// ธงกัปตัน (Ominous Banner): เสาไม้ติดหลัง ผ้าสีฟ้าเขียวพลิ้วตามเวลา ลายแถบขาว + หน้า Illager ตัวเล็ก
function drawBanner(f) {
  const t = performance.now() / 1000, d = -(f.facing || 1), bx = f.x + d * f.r * 0.5, by = f.y + f.r * 0.95, top = f.y - f.r * 1.9;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#5e4120"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, top - 5); ctx.stroke();
  ctx.fillStyle = "#d9b24a"; ctx.beginPath(); ctx.arc(bx, top - 6, 3.6, 0, Math.PI * 2); ctx.fill();
  const w = 30, h = 46, sw = (y) => Math.sin(t * 5 + y * 0.12) * 3.2;
  ctx.beginPath();
  ctx.moveTo(bx, top);
  for (let i = 0; i <= 6; i++) { const y = top + (h * i) / 6; ctx.lineTo(bx + d * (w + sw(y)), y); }
  ctx.lineTo(bx + d * (w * 0.5 + sw(top + h)), top + h - 10); // ปลายผ้าเว้าเป็นหางนกนางแอ่น
  ctx.lineTo(bx, top + h);
  ctx.closePath();
  const gr = ctx.createLinearGradient(0, top, 0, top + h);
  gr.addColorStop(0, "#37a5b5"); gr.addColorStop(1, "#1b5a70");
  ctx.fillStyle = gr; ctx.fill();
  ctx.strokeStyle = "rgba(10,20,30,0.7)"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = "rgba(235,246,248,0.9)"; // แถบขาวบนผ้า
  ctx.fillRect(Math.min(bx, bx + d * (w + 2)), top + 6, w + 2, 5);
  const fx = bx + d * w * 0.5, fy = top + 26; // หน้า Illager จิ๋ว
  ctx.fillStyle = "#12202c"; ctx.fillRect(fx - 7, fy - 8, 14, 16);
  ctx.fillStyle = "#e8f6f8"; ctx.fillRect(fx - 5, fy - 3, 3.5, 2.4); ctx.fillRect(fx + 1.5, fy - 3, 3.5, 2.4);
  ctx.restore();
}

// รอยฟันขวานของ Vindicator / Ravager: เสี้ยวพระจันทร์เรียวแหลม ไล่สีขาวเหล็ก -> แดงเลือด เรืองแสง + ประกายที่ปลายคม (Ravager ตัวใหญ่ซ้อน 2 ชั้น)
function drawIllagerSlash(s, k) {
  const full = s.arc >= 360, half = (s.arc * Math.PI) / 360;
  const a0 = full ? s.ang - Math.PI : s.ang - half, a1 = full ? s.ang + Math.PI : s.ang + half;
  const head = Math.min(1, k * 2.4), tail = Math.max(0, Math.min(1, (k - 0.1) * 1.9));
  const aH = a0 + (a1 - a0) * head, aT = a0 + (a1 - a0) * tail * 0.93;
  const th = s.heavy ? 50 : 32;
  ctx.globalCompositeOperation = "lighter";
  const layers = s.heavy ? [[0.8, 1, 1], [0.97, 0.55, 0.6]] : [[0.82, 1, 1]];
  for (const [rk, wk, ak] of layers) {
    const R = s.reach * rk;
    for (let pass = 0; pass < 2; pass++) {
      const w2 = pass === 0 ? wk : wk * 0.42, N = 26;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) { // ขอบนอกไล่ไปข้างหน้า
        const f = i / N, a = aT + (aH - aT) * f, w = th * w2 * Math.sin(Math.PI * Math.pow(f, 0.75));
        const rr = R + w * 0.4;
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      for (let i = N; i >= 0; i--) { // ขอบในไล่กลับ
        const f = i / N, a = aT + (aH - aT) * f, w = th * w2 * Math.sin(Math.PI * Math.pow(f, 0.75));
        const rr = R - w * 0.6;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      if (pass === 0) {
        const g = ctx.createRadialGradient(0, 0, R - th * 0.6, 0, 0, R + th * 0.4);
        g.addColorStop(0, "rgba(170,10,25,0)"); g.addColorStop(0.5, "rgba(255,60,45," + (0.8 * ak) + ")"); g.addColorStop(1, "rgba(255,225,205," + (0.95 * ak) + ")");
        ctx.fillStyle = g; ctx.shadowColor = "#ff3b30"; ctx.shadowBlur = 22;
      } else { ctx.fillStyle = "rgba(255,255,255," + (0.95 * ak) + ")"; ctx.shadowBlur = 0; }
      ctx.fill();
    }
  }
  ctx.shadowBlur = 0;
  if (head < 1 || k < 0.55) { // ประกายวาบที่ปลายคม + เส้นความเร็วเล็กๆ ตามหลัง
    const R = s.reach * 0.82, tx = Math.cos(aH) * R, ty = Math.sin(aH) * R;
    const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, th * 0.9);
    g.addColorStop(0, "rgba(255,255,255,0.95)"); g.addColorStop(0.4, "rgba(255,120,90,0.45)"); g.addColorStop(1, "rgba(255,60,40,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx, ty, th * 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,230,215,0.7)"; ctx.lineWidth = 2;
    for (let i = 1; i <= 4; i++) {
      const a = aH - (aH - aT) * (i * 0.07), r0 = R + 10 + i * 5, r1 = r0 + 16 + i * 6;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
    }
  }
}

// ลูกธนู: หางเรืองแสงไล่สี + ปลายเหล็กวาววับ + ประกายหลุดตามทาง (ธนูมืดบอดของ Illusioner เป็นสีน้ำเงินม่วง)
// ขวานขว้างของ Barbarian: ขวานหมุนติ้วพร้อมรอยลมตามหลัง
function drawAxeProj(p) {
  const a = Math.atan2(p.dy, p.dx), spin = performance.now() / 70, r = (p.r || 17) * 1.5;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.strokeStyle = "rgba(255,220,190,0.35)"; ctx.lineWidth = 3; ctx.lineCap = "round"; // รอยลม
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-Math.cos(a) * (14 + k * 10), -Math.sin(a) * (14 + k * 10)); ctx.lineTo(-Math.cos(a) * (30 + k * 12), -Math.sin(a) * (30 + k * 12)); ctx.stroke(); }
  ctx.rotate(spin);
  ctx.strokeStyle = "#1b1b2a"; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r * 0.8, 0); ctx.stroke();
  ctx.strokeStyle = "#8a5a2e"; ctx.lineWidth = 3.8;
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r * 0.8, 0); ctx.stroke();
  ctx.fillStyle = "#dfe6f2"; ctx.strokeStyle = "#1b1b2a"; ctx.lineWidth = 2; ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(r * 0.45, 0); ctx.quadraticCurveTo(r * 0.3, r * 0.95, r * 1.05, r * 0.7); ctx.quadraticCurveTo(r * 1.2, r * 0.1, r * 0.95, -r * 0.2); ctx.lineTo(r * 0.45, -r * 0.1); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawArrow(p) {
  const a = Math.atan2(p.dy, p.dx), blind = !!p.mindDamage;
  const core = p.blue ? "70,170,255" : blind ? "150,170,255" : "255,170,80";
  if (Math.random() < 0.55) {
    const bx = p.x - Math.cos(a) * 34, by = p.y - Math.sin(a) * 34;
    illSparks(bx, by, "rgb(" + core + ")", 1, 60, { ang: a + Math.PI, spread: 0.7, life: 0.28, size: 2.2, streak: false });
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(a);
  ctx.globalCompositeOperation = "lighter";
  const tr = ctx.createLinearGradient(-130, 0, 0, 0);
  tr.addColorStop(0, "rgba(" + core + ",0)"); tr.addColorStop(0.7, "rgba(" + core + ",0.28)"); tr.addColorStop(1, "rgba(255,245,225,0.75)");
  ctx.fillStyle = tr; // หางเป็นลิ่มเรียว
  ctx.beginPath(); ctx.moveTo(-130, 0); ctx.lineTo(-6, -4.5); ctx.lineTo(-6, 4.5); ctx.closePath(); ctx.fill();
  const gl = ctx.createRadialGradient(18, 0, 0, 18, 0, 20); // แสงวาบที่ปลายเหล็ก
  gl.addColorStop(0, "rgba(255,255,255,0.8)"); gl.addColorStop(0.4, "rgba(" + core + ",0.35)"); gl.addColorStop(1, "rgba(" + core + ",0)");
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(18, 0, 20, 0, Math.PI * 2); ctx.fill();
  if (p.blue) { // ธนูน้ำเงินระเบิดได้: ลูกแสงใหญ่รอบปลายเหล็ก + แกนขาว
    const bg = ctx.createRadialGradient(16, 0, 0, 16, 0, 38);
    bg.addColorStop(0, "rgba(220,245,255,0.9)"); bg.addColorStop(0.35, "rgba(70,170,255,0.55)"); bg.addColorStop(1, "rgba(40,110,255,0)");
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(16, 0, 38, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = "#8a6a3a"; ctx.lineWidth = 3; // ก้านไม้
  ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(12, 0); ctx.stroke();
  ctx.fillStyle = blind ? "#b9c4ff" : "#e8e4d6"; // ขนนก 2 ใบท้ายก้าน
  ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-39, -6.5); ctx.lineTo(-23, -6.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-39, 6.5); ctx.lineTo(-23, 6.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#cfd6dc"; // ปลายเหล็ก
  ctx.beginPath(); ctx.moveTo(9, -5); ctx.lineTo(24, 0); ctx.lineTo(9, 5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

// ความมืดของ Illusioner: คลุมสนามด้วยสีมืด เหลือวงสว่างรอบตัวผู้เล่น ศัตรูฝั่งความมืด (Illusioner/ร่างเงา) เห็นแค่ดวงตาเรืองแสง
const darkCv = document.createElement("canvas");
function drawDarkness() {
  const d = battle.darkness;
  if (!d) return;
  const k = Math.min(1, d.t / 0.7, (d.life - d.t) / 0.9); // ค่อยๆ มืด / ค่อยๆ สว่างตอนจบ
  if (k <= 0) return;
  const DW = battle.w, DH = battle.h;
  if (darkCv.width !== DW || darkCv.height !== DH) { darkCv.width = DW; darkCv.height = DH; }
  const c = darkCv.getContext("2d");
  c.globalCompositeOperation = "source-over";
  c.clearRect(0, 0, DW, DH);
  c.fillStyle = "rgba(3,4,16,0.9)";
  c.fillRect(0, 0, DW, DH);
  c.globalCompositeOperation = "destination-out";
  for (const f of battle.fighters) {
    if (f.team !== 0 || f.hp <= 0) continue; // วงสว่างรอบผู้เล่น
    const R = 190;
    const g = c.createRadialGradient(f.x, f.y, R * 0.25, f.x, f.y, R);
    g.addColorStop(0, "rgba(0,0,0,0.95)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.beginPath(); c.arc(f.x, f.y, R, 0, Math.PI * 2); c.fill();
  }
  ctx.save();
  ctx.globalAlpha = k;
  ctx.drawImage(darkCv, 0, 0);
  ctx.restore();
  // นับถอยหลังไม้ตายร่างเงา: วงสีแดงเหนือตัวจริง (ตีให้โดนก่อนหมดเวลา)
  const dv = battle.darkVolley;
  if (dv && !dv.done && dv.owner.hp > 0) {
    const left = Math.max(0, dv.time - dv.t);
    ctx.save(); // แสดงที่กลางจอด้านบน (ไม่ใส่เหนือตัวจริง จะได้ไม่เผยว่าตัวไหนเป็นตัวจริง)
    ctx.fillStyle = "#ff6a6a"; ctx.shadowColor = "#ff3030"; ctx.shadowBlur = 14; ctx.font = "bold 30px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("ไม้ตาย! หาตัวจริงให้เจอ " + left.toFixed(1), battle.w / 2, 56);
    ctx.restore();
  }
  // ดวงตาเรืองแสงของฝั่งเงา
  ctx.save();
  ctx.globalAlpha = k;
  for (const f of battle.fighters) {
    if (f.team !== 1 || f.hp <= 0 || !(f.owner === d.owner || f === d.owner)) continue;
    ctx.fillStyle = "#9fe8ff";
    ctx.shadowColor = "#6fd6ff"; ctx.shadowBlur = 10;
    for (const dx of [-0.28, 0.28]) { ctx.beginPath(); ctx.arc(f.x + dx * f.r * f.facing, f.y - f.r * 0.25, 3.2, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}

// ท่าตายแบบ Minecraft: ล้มตะแคง 90° รอบเท้าใน ~0.3 วิ ตัวเรืองสีแดง ค้างไว้แล้วจางหายพร้อมควันขาวเมื่อครบ ~1.1 วิ
function drawDeathAnims(dt) {
  const LIFE = 1.1;
  for (const a of deathAnims) {
    a.t += dt;
    const s = a.snap;
    const k = Math.min(1, a.t / 0.3);
    const ease = 1 - Math.pow(1 - k, 3);
    const fy = s.y + s.r * 0.95; // จุดหมุน = เท้า
    ctx.save();
    ctx.globalAlpha = a.t < 0.8 ? 1 : Math.max(0, 1 - (a.t - 0.8) / (LIFE - 0.8));
    ctx.filter = "sepia(1) hue-rotate(312deg) saturate(7) brightness(" + (1.05 + 0.15 * Math.sin(a.t * 18)).toFixed(2) + ") drop-shadow(0 0 12px rgba(255,35,35,0.95))";
    ctx.translate(s.x, fy);
    ctx.rotate(a.side * (Math.PI / 2) * ease);
    ctx.translate(-s.x, -fy);
    drawFighter(s, a.key);
    ctx.restore();
    if (a.t >= LIFE && !a.done) { a.done = true; spawnParticles(s.x + a.side * s.r * 0.9, s.y + s.r * 0.6, "#f2f2f2", 16, 160); }
  }
  ctx.filter = "none";
  deathAnims = deathAnims.filter((a) => a.t < LIFE);
}

function drawSplashRings(dt) {
  for (const g of splashRings) {
    g.t += dt;
    const k = Math.min(1, g.t / 0.45);
    ctx.save();
    ctx.globalAlpha = 0.5 * (1 - k);
    ctx.fillStyle = g.color;
    ctx.beginPath(); ctx.arc(g.x, g.y, g.r * (0.4 + 0.6 * k), 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.9 * (1 - k);
    ctx.strokeStyle = g.color; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
  splashRings = splashRings.filter((g) => g.t < 0.45);
}

// ขวดยาของ Witch: หมุนไปตามทาง สีตามชนิดยา (poison = เขียว / slow = ฟ้า) ถ้าปาเป็นวิถีโค้ง (p.lob) วาดเงาบนพื้น + ขวดลอยตามความสูง + วงเตือนจุดตก
function drawPotion(p) {
  let lift = 0;
  if (p.lob) {
    const s = Math.min(1, p.t / Math.max(0.01, p.lobT));
    lift = Math.sin(Math.PI * s) * p.lobH;
    const colw = p.potion === "slow" ? "90,94,106" : p.potion === "fire" ? "255,120,40" : "139,224,90";
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = "rgba(" + colw + ",0.55)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.landX, p.landY, p.splashR, 0, Math.PI * 2); ctx.stroke(); // วงเตือนจุดตก
    ctx.fillStyle = "rgba(" + colw + ",0.10)"; ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(0,0,0,0.28)"; // เงาบนพื้น
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * (1 - 0.3 * Math.sin(Math.PI * s)), p.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  }
  p = Object.assign({}, p, { x: p.x, y: p.y - lift });
  const col = p.potion === "slow" ? "#4d505b" : p.potion === "fire" ? "#ff7a2a" : "#8be05a";
  if (Math.random() < 0.6) illSparks(p.x, p.y + 4, p.potion === "slow" ? "#aab4d8" : p.potion === "fire" ? "#ffb060" : "#b6ff7a", 1, 40, { g: 90, life: 0.45, size: 2.6, streak: false }); // ประกายหยดยาร่วงตามทาง
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.t * 9);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath(); ctx.arc(0, 0, p.r + 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = col; // ตัวขวด
  ctx.beginPath(); ctx.arc(0, 3, p.r * 0.85, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#cfd6e0"; // คอขวด
  ctx.fillRect(-3, -p.r - 3, 6, 8);
  ctx.fillStyle = "#8a6a3a"; // จุกไม้ก๊อก
  ctx.fillRect(-4, -p.r - 6, 8, 4);
  ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 3, p.r * 0.85, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// เขี้ยวของ Evoker: ช่วงเตือน = วงรูนเรืองเหลืองเขียวกะพริบเร็วขึ้น + รอยร้าวบนพื้น แล้วเขี้ยว 2 ซี่ (ขากรรไกร) พุ่งขึ้นมางับปิด พร้อมฝุ่น/คลื่นกระแทก (event "fang")
function drawFangs() {
  for (const g of battle.fangs || []) {
    ctx.save();
    ctx.translate(g.x, g.y);
    if (g.t < 0) {
      const k = Math.max(0, Math.min(1, 1 + g.t / 0.7)); // 0 -> 1 เข้าใกล้จังหวะโผล่
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / (150 - 100 * k));
      ctx.globalCompositeOperation = "lighter";
      const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, g.r);
      gl.addColorStop(0, "rgba(235,240,150," + (0.1 + 0.3 * k) + ")"); gl.addColorStop(1, "rgba(235,240,150,0)");
      ctx.fillStyle = gl; ctx.beginPath(); ctx.ellipse(0, 0, g.r, g.r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.25 + 0.6 * k * (0.6 + 0.4 * pulse);
      ctx.strokeStyle = "#ecf08a"; ctx.lineWidth = 2;
      ctx.shadowColor = "#d9e86a"; ctx.shadowBlur = 10;
      ctx.setLineDash([5, 5]); ctx.lineDashOffset = -performance.now() / 40;
      ctx.beginPath(); ctx.ellipse(0, 0, g.r * (0.75 + 0.15 * k), g.r * (0.45 + 0.1 * k), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < 4; i++) { // รอยร้าวสั้นๆ ผุดตามเวลา
        const an = i * Math.PI / 2 + 0.6, l = g.r * 0.5 * k;
        ctx.beginPath(); ctx.moveTo(Math.cos(an) * g.r * 0.3, Math.sin(an) * g.r * 0.2); ctx.lineTo(Math.cos(an) * (g.r * 0.3 + l), Math.sin(an) * (g.r * 0.2 + l * 0.6)); ctx.stroke();
      }
    } else {
      const up = Math.min(1, g.t / 0.07), close = Math.max(0, Math.min(1, (g.t - 0.09) / 0.09)), fade = Math.max(0, Math.min(1, (0.5 - g.t) / 0.2));
      const sink = g.t > 0.3 ? (g.t - 0.3) * 40 : 0; // ท้ายๆ ค่อยจมลงพื้น
      ctx.globalAlpha = fade;
      ctx.fillStyle = "rgba(0,0,0,0.32)";
      ctx.beginPath(); ctx.ellipse(0, 5, g.r * 0.75, g.r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      if (g.t < 0.2) { // แสงวาบตอนงับ
        ctx.globalCompositeOperation = "lighter";
        const fl = ctx.createRadialGradient(0, -10, 0, 0, -10, g.r * 1.3);
        fl.addColorStop(0, "rgba(255,255,200," + (0.5 * (1 - g.t / 0.2)) + ")"); fl.addColorStop(1, "rgba(235,240,150,0)");
        ctx.fillStyle = fl; ctx.beginPath(); ctx.arc(0, -10, g.r * 1.3, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = "source-over";
      }
      const H = g.r * 1.8 * up;
      const tooth = (bx, h, lean, w) => { // ฟันโค้ง: ฐานกว้าง ปลายแหลมเอนเข้าหากัน
        const tx = bx + lean, ty = 4 - h - sink;
        const gr = ctx.createLinearGradient(0, 4, 0, ty);
        gr.addColorStop(0, "#a79f78"); gr.addColorStop(0.55, "#efe9c9"); gr.addColorStop(1, "#ffffff");
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.moveTo(bx - w, 4 - sink);
        ctx.quadraticCurveTo(bx - w * 0.5 + lean * 0.2, 4 - h * 0.55 - sink, tx, ty);
        ctx.quadraticCurveTo(bx + w * 0.7 + lean * 0.6, 4 - h * 0.5 - sink, bx + w, 4 - sink);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#7f785a"; ctx.lineWidth = 1.6; ctx.stroke();
      };
      const lean = g.r * 0.42 * close; // งับปิด: ปลายฟันเอนเข้าหากลาง
      tooth(-g.r * 0.46, H, lean, 9);
      tooth(g.r * 0.46, H, -lean, 9);
      tooth(-g.r * 0.15, H * 0.62, lean * 0.4, 6);
      tooth(g.r * 0.15, H * 0.62, -lean * 0.4, 6);
    }
    ctx.restore();
  }
}

// เส้นเล็งตอน Pillager / Illusioner ง้างธนู: เส้นไล่แสงเข้มขึ้น + กรอบเล็งหมุนหุบเข้าหาเป้าจนถึงจังหวะยิง
function drawArrowTelegraph() {
  const now = performance.now() / 1000;
  for (const f of battle.fighters) {
    const c = f.cast;
    if (f.hp <= 0 || !c || !c.sk || c.sk.shape !== "arrow" || c.shots > 0) continue;
    const e = battle._target(f);
    if (!e || e === f || e.team === f.team) continue;
    const k = Math.min(1, c.t / Math.max(0.01, c.sk.fireDelay || 0.5));
    const a = Math.atan2(e.y - f.y, e.x - f.x), blind = !!c.sk.mindDamage;
    const col = blind ? "130,150,255" : "255,90,70";
    const x0 = f.x + Math.cos(a) * (f.r + 4), y0 = f.y + Math.sin(a) * (f.r + 4);
    const d = Math.hypot(e.x - f.x, e.y - f.y), x1 = f.x + Math.cos(a) * Math.max(d, 520), y1 = f.y + Math.sin(a) * Math.max(d, 520);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const lg = ctx.createLinearGradient(x0, y0, x1, y1);
    lg.addColorStop(0, "rgba(" + col + "," + (0.25 + 0.6 * k) + ")"); lg.addColorStop(1, "rgba(" + col + ",0)");
    ctx.strokeStyle = lg; ctx.lineWidth = 1.5 + 2.2 * k;
    ctx.setLineDash([10, 8]); ctx.lineDashOffset = -now * 120;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.setLineDash([]);
    // กรอบเล็งที่เป้า: 4 มุมหมุนช้าๆ แล้วหุบเข้าหากลางตามเวลา
    ctx.translate(e.x, e.y); ctx.rotate(now * 1.6);
    const R = e.r + 34 - 22 * k;
    ctx.globalAlpha = 0.35 + 0.6 * k; ctx.strokeStyle = "rgb(" + col + ")"; ctx.lineWidth = 2.4;
    ctx.shadowColor = "rgb(" + col + ")"; ctx.shadowBlur = 10;
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.arc(0, 0, R, -0.38, 0.38); ctx.stroke(); ctx.beginPath(); ctx.moveTo(R - 7, 0); ctx.lineTo(R + 7, 0); ctx.stroke(); }
    if (k > 0.8) { ctx.globalAlpha = (k - 0.8) * 5 * 0.5; ctx.fillStyle = "rgb(" + col + ")"; ctx.beginPath(); ctx.arc(0, 0, e.r * 0.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
}

function drawDart(p) {
  const a = Math.atan2(p.dy, p.dx);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(a);
  ctx.strokeStyle = "rgba(255,150,190,0.5)"; // รอยหางสีชมพู
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.lineTo(-8, 0);
  ctx.stroke();
  ctx.fillStyle = "#ff8fb8"; // หางขนนก
  ctx.beginPath();
  ctx.moveTo(-18, 0); ctx.lineTo(-26, -6); ctx.lineTo(-22, 0); ctx.lineTo(-26, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#dfe6f2"; // ก้าน
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.lineTo(10, 0);
  ctx.stroke();
  ctx.fillStyle = "#ffffff"; // ปลายแหลม
  ctx.beginPath();
  ctx.moveTo(10, -4); ctx.lineTo(20, 0); ctx.lineTo(10, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFlower(fl) {
  const t = performance.now() / 1000;
  const fade = fl.t < 1 ? 0.35 + 0.65 * Math.abs(Math.sin(t * 14)) : 1; // ใกล้หมดเวลากะพริบ
  const bob = Math.sin(t * 3 + fl.bob) * 2.5;
  ctx.save();
  ctx.translate(fl.x, fl.y + bob);
  ctx.globalAlpha = fade;
  ctx.shadowColor = "#ff8fb8";
  ctx.shadowBlur = 16;
  ctx.rotate(t * 0.8 + fl.bob);
  ctx.fillStyle = "#ff7aa8";
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(0, -9, 6.5, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate((Math.PI * 2) / 5);
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffe27a";
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// เส้นดวล: เส้นประทองระหว่างคู่ดวล + ป้ายเวลาเหนือหัวคู่ดวล
function drawDuelLink(f) {
  const d = f.duel;
  if (!d || d.target.hp <= 0) return;
  const t = performance.now() / 1000;
  ctx.save();
  ctx.strokeStyle = "rgba(255,214,90,0.85)";
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -t * 60;
  ctx.beginPath();
  ctx.moveTo(f.x, f.y);
  ctx.lineTo(d.target.x, d.target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = "#ffd65a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(d.target.x, d.target.y, d.target.r + 10 + Math.sin(t * 8) * 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#ffd65a";
  ctx.font = "700 16px " + FONT;
  ctx.textAlign = "center";
  ctx.strokeStyle = "rgba(0,0,0,0.7)";
  ctx.lineWidth = 4;
  const txt = "⚔ ดวล " + Math.max(0, d.t).toFixed(1);
  ctx.strokeText(txt, d.target.x, d.target.y - d.target.r - 18);
  ctx.fillText(txt, d.target.x, d.target.y - d.target.r - 18);
  ctx.restore();
}

// ---------- ลูกฟุตบอล (กระสุนของ Isagi) ----------
// The Red Mist หลัง E.G.O. ปรากฏ: หมอกแดงลุกรอบตัว
function drawEgoAura(f) {
  const t = performance.now() / 1000;
  const R = f.r * 1.6;
  ctx.save();
  ctx.translate(f.x, f.y);
  const g = ctx.createRadialGradient(0, 0, R * 0.3, 0, 0, R);
  g.addColorStop(0, "rgba(255,30,60,0)");
  g.addColorStop(0.7, "rgba(255,30,60," + (0.28 + 0.08 * Math.sin(t * 7)) + ")");
  g.addColorStop(1, "rgba(120,0,20,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ตัวที่เลือดไหล: หยดเลือดร่วงจากตัว
// ยาชะลอ: ควันสีดำ-เทาหนืดๆ วนรอบตัว
function drawDarkSlow(f) {
  const t = performance.now() / 1000;
  ctx.save();
  const g = ctx.createRadialGradient(f.x, f.y, f.r * 0.3, f.x, f.y, f.r * 1.3);
  g.addColorStop(0, "rgba(40,42,50,0)");
  g.addColorStop(1, "rgba(40,42,50," + (0.4 + 0.1 * Math.sin(t * 4)).toFixed(2) + ")");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 1.3, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 5; i++) {
    const ph = (t * 0.5 + i / 5) % 1;
    ctx.globalAlpha = 0.7 * (1 - ph);
    ctx.fillStyle = i % 2 ? "#2b2d33" : "#6b6f7a";
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(i * 2.4 + t * 0.8) * f.r * 0.75, f.y + f.r * 0.6 - ph * f.r * 1.3, 4 + 4 * (1 - ph), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// พิษ: หมอกเขียวจางรอบตัว + ฟองพิษลอยขึ้น (ต่างจากเลือดไหลสีแดง/Wither สีขาว)
function drawPoison(f) {
  const t = performance.now() / 1000;
  ctx.save();
  const g = ctx.createRadialGradient(f.x, f.y, f.r * 0.3, f.x, f.y, f.r * 1.3);
  g.addColorStop(0, "rgba(120,220,60,0)");
  g.addColorStop(1, "rgba(120,220,60," + (0.28 + 0.1 * Math.sin(t * 6)).toFixed(2) + ")");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 1.3, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 6; i++) {
    const ph = (t * 0.8 + i / 6) % 1;
    const sz = 2.5 + 3.5 * (1 - ph);
    ctx.globalAlpha = 0.9 * (1 - ph);
    ctx.fillStyle = i % 2 ? "#9fe85a" : "#5fb82a";
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(i * 2.1 + t) * f.r * 0.7, f.y + f.r * 0.3 - ph * f.r * 1.4, sz, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBleed(f) {
  const t = performance.now() / 1000;
  ctx.save();
  if (f.bleedKind === "wither") {
    // ติด Wither: เถ้ากระดูกสีขาวลอยขึ้น + หมอกขาวจางๆ + กะโหลกเล็กขาววนรอบตัว
    const g = ctx.createRadialGradient(f.x, f.y, f.r * 0.3, f.x, f.y, f.r * 1.25);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(1, "rgba(255,255,255," + (0.22 + 0.08 * Math.sin(t * 5)).toFixed(2) + ")");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 1.25, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 8; i++) {
      const ph = (t * 0.9 + i / 8) % 1;
      const ang = i * 2.4 + t * 0.7;
      const rr = f.r * (0.55 + 0.4 * Math.sin(i * 1.7));
      const sz = 3 + 4 * (1 - ph);
      ctx.globalAlpha = 0.95 * (1 - ph);
      ctx.fillStyle = i % 3 === 0 ? "#b9bfd0" : "#ffffff";
      ctx.fillRect(f.x + Math.cos(ang) * rr - sz / 2, f.y + Math.sin(ang) * rr * 0.6 - ph * f.r * 1.1 - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 0.9;
    ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 8;
    ctx.font = Math.round(f.r * 0.45) + "px " + FONT;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("💀", f.x + Math.cos(t * 2.2) * f.r * 0.95, f.y - f.r * 0.9 + Math.sin(t * 2.2) * 4);
    ctx.restore();
    return;
  }
  ctx.fillStyle = "#c4102a";
  for (let i = 0; i < 3; i++) {
    const ph = (t * 1.6 + i / 3) % 1;
    ctx.globalAlpha = 1 - ph;
    ctx.beginPath();
    ctx.arc(f.x + (i - 1) * f.r * 0.5, f.y - f.r * 0.2 + ph * f.r * 1.1, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

let hoopFlash = 0; // แป้นวาบสีส้มตอนลง
function drawHoop(h) {
  hoopFlash = Math.max(0, hoopFlash - 1 / 60);
  ctx.save();
  ctx.translate(h.x, h.y);
  // เสา + แป้น
  ctx.fillStyle = "#2a3047";
  ctx.fillRect(-4, -h.r - 34, 8, 34);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.strokeStyle = hoopFlash > 0 ? "#ffb347" : "#8d97b8";
  ctx.lineWidth = 3;
  ctx.fillRect(-h.r * 1.7, -h.r - 52, h.r * 3.4, 34);
  ctx.strokeRect(-h.r * 1.7, -h.r - 52, h.r * 3.4, 34);
  ctx.strokeStyle = "#d94a2a";
  ctx.lineWidth = 2;
  ctx.strokeRect(-h.r * 0.5, -h.r - 36, h.r, 16);
  // ตาข่าย
  ctx.strokeStyle = "rgba(255,255,255,0.6)";
  ctx.lineWidth = 1.5;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * h.r * 0.28, 0);
    ctx.lineTo(i * h.r * 0.16, h.r * 0.9);
    ctx.stroke();
  }
  // ห่วง
  ctx.strokeStyle = hoopFlash > 0 ? "#ffd27a" : "#ff6a2a";
  ctx.lineWidth = 5;
  if (hoopFlash > 0) { ctx.shadowColor = "#ffb347"; ctx.shadowBlur = 22; }
  ctx.beginPath();
  ctx.ellipse(0, 0, h.r, h.r * 0.38, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

const HOOP_Z = 58, HAND_Z = 26; // ความสูงห่วง (ตรงกับ _dropBall ใน battle.js) / ความสูงมือผู้ยิง
// ความสูงของลูกชู้ตเมื่อบินไปได้ prog (0..1): ออกจากมือ -> โค้งขึ้นสูงสุดกลางทาง -> ลงมาถึงห่วงพอดี (ต่อเนื่องกับลูกที่ร่วงผ่านห่วง ไม่กระโดด)
function hoopArcZ(prog, apex) { return HAND_Z + (HOOP_Z - HAND_Z) * prog + 4 * apex * prog * (1 - prog); }
function drawBasketball(p) {
  const r = p.r;
  // วิถีโค้งแบบยิงบาส (วาดอย่างเดียว การชนยังเป็นพื้นราบ)
  const inFlight = p.z === undefined && p.hoopT > 0;
  const prog = inFlight ? Math.min(1, p.t / p.hoopT) : p.shotT ? Math.min(1, p.t / p.shotT) : 1;
  const apex = inFlight ? Math.min(100, 26 + (p.shotDist || 300) * 0.15 + (p.three ? 10 : 0)) : 0;
  const lift = p.z !== undefined ? p.z : inFlight ? hoopArcZ(prog, apex) : 8 + Math.sin(prog * Math.PI) * (p.three ? 62 : 34); // ลูกชู้ตลอยสูงเหนือหัว / ลูกตกพื้นใช้ความสูง z
  if (inFlight && p.t > 0.04) { // เงาจาง ๆ ตามวิถี: ภาพหลังลูกที่บินผ่านมา 6 ตำแหน่ง ให้เห็นว่าเป็นเส้นโค้งต่อเนื่อง
    ctx.save();
    for (let i = 1; i <= 6; i++) {
      const dt = i * 0.028, tt = p.t - dt;
      if (tt <= 0) break;
      const pg = Math.min(1, tt / p.hoopT), zz = hoopArcZ(pg, apex);
      ctx.globalAlpha = 0.34 * (1 - i / 7);
      ctx.fillStyle = p.three ? "#ffb347" : "#e8731f";
      ctx.beginPath();
      ctx.arc(p.x - p.dx * p.speed * dt, p.y - p.dy * p.speed * dt - zz, r * (1 - i * 0.07) * (1 + zz / 300), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.fillStyle = "rgba(0,0,0," + Math.max(0.1, 0.3 - lift / 500).toFixed(3) + ")"; // ยิ่งสูงเงายิ่งเล็กจาง
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + r * 0.9, Math.max(r * 0.35, r * (0.95 - lift / 190)), r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(p.x, p.y - lift);
  const sc = 1 + lift / 300; // ลอยสูง = ดูใหญ่ขึ้นเล็กน้อย
  ctx.scale(sc, sc);
  if (p.three) { ctx.shadowColor = "#ffb347"; ctx.shadowBlur = 16; }
  ctx.rotate(p.t * 10 * (p.spin >= 0 ? 1 : -1));
  ctx.fillStyle = "#e8731f";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3a1c08";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
  ctx.moveTo(0, -r); ctx.lineTo(0, r);
  ctx.moveTo(-r * 0.7, -r * 0.7); ctx.quadraticCurveTo(0, 0, -r * 0.7, r * 0.7);
  ctx.moveTo(r * 0.7, -r * 0.7); ctx.quadraticCurveTo(0, 0, r * 0.7, r * 0.7);
  ctx.stroke();
  ctx.restore();
}

// เพื่อนที่ Solar เรียกมา: วาดเป็นตัวละครโปร่งแสงเรืองสีประจำตัว พุ่งเข้าหาเป้า แล้วจางหาย
function drawGuest(gu) {
  const key = Object.keys(CHARACTERS).find((k) => CHARACTERS[k].name === gu.name);
  if (!key) return;
  const def = CHARACTERS[key];
  ctx.save();
  ctx.globalAlpha = gu.phase === "out" ? Math.max(0, 1 - gu.t / 0.45) * 0.9 : 0.9;
  ctx.filter = "drop-shadow(0 0 12px " + (gu.g.color || "#fff") + ")";
  drawFighter({ x: gu.x, y: gu.y, r: def.radius, vy: 0, facing: gu.facing, frame: "idle", hitFlash: 0, def }, key);
  ctx.restore();
  if (gu.phase === "squeeze") drawHamster({ x: gu.x, y: gu.y, r: def.radius, facing: gu.facing, cast: { t: gu.t } }); // บีบแฮมสเตอร์
}

function drawSoccer(p) {
  const r = p.r;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot !== undefined ? p.rot : p.t * 14 * (p.spin >= 0 ? 1 : -1));
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1a1a22";
  const pent = (cx, cy, rad, rot) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = rot + (i / 5) * Math.PI * 2;
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  };
  pent(0, 0, r * 0.42, -Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * Math.PI * 2 + Math.PI / 5;
    pent(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, r * 0.32, a);
  }
  ctx.restore();
  ctx.strokeStyle = p.color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();
}

// บอลบนสนาม: เงา + ลูกฟุตบอล ถ้าถูกเตะ (hot) มีแสงและเส้นความเร็วตามหลัง (Meta Kick เป็นสีทองและแรงกว่า)
function drawBall(b) {
  const sp = Math.hypot(b.vx, b.vy);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + b.r * 0.9, b.r * 0.9, b.r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  if (b.hot && sp > 1) {
    const col = b.meta ? "255,214,90" : "120,200,255";
    const len = Math.min(0.09 * sp, 90);
    const ux = b.vx / sp;
    const uy = b.vy / sp;
    const g = ctx.createLinearGradient(b.x, b.y, b.x - ux * len, b.y - uy * len);
    g.addColorStop(0, "rgba(" + col + ",0.85)");
    g.addColorStop(1, "rgba(" + col + ",0)");
    ctx.strokeStyle = g;
    ctx.lineWidth = b.r * (b.meta ? 2.2 : 1.6);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - ux * len, b.y - uy * len);
    ctx.stroke();
    ctx.shadowColor = "rgb(" + col + ")";
    ctx.shadowBlur = b.meta ? 26 : 16;
  }
  drawSoccer({ x: b.x, y: b.y, r: b.r, rot: b.rot, color: b.hot ? (b.meta ? "#ffd65a" : "#78c8ff") : "#9aa3b5" });
  ctx.restore();
}
