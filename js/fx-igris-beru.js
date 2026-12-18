// fx-igris-beru.js — เอฟเฟกต์ของ Igris (อัศวินเลือด: รอยฟันแดงเข้ม ขอบดำ ประกายถ่านไฟ) และ Beru (ราชาแมลง: รอยกรงเล็บขนาน เขี้ยวงับ คลื่นคำรามม่วง-ดำ)
// ออกแบบเองให้เข้ากับธีมของแต่ละตัว (ไม่ได้ลอกภาพจากอนิเมะ) ใช้ชื่อ fx ขึ้นต้น ig_ / be_ ใน characters.js
// ต้องโหลดหลัง fx-jinwoo.js (ใช้ jwBlade / jwCur) และ fx-redmist-warden.js (ใช้ rmCrescent)

const IG_PAL = { mid: "#c4162a", core: "#ffe6dc", glow: "#ff2a3a" };
const BE_PAL = { mid: "#7a2a9e", core: "#ffd6f4", glow: "#c0208a" };

// ประกายถ่านไฟลอยตามรอยฟัน (วาดเสริมบนรอยฟัน k = 0..1)
function ibEmbers(R, a, spread, k, col, n) {
  ctx.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, ang = a + (t - 0.5) * spread, d = R * (0.55 + 0.5 * ((i * 37) % 10) / 10) + k * 26;
    const s = 2.6 * (1 - k) + 0.8;
    ctx.beginPath(); ctx.arc(Math.cos(ang) * d, Math.sin(ang) * d - k * 18 * (1 + (i % 3)), s, 0, Math.PI * 2); ctx.fill();
  }
}

// รอยกรงเล็บ 1 เส้นเรียว (โค้งเล็กน้อย) จาก p0 -> p1 มีปลายหยัก
function beClaw(x0, y0, x1, y1, w, head, tail) {
  jwBlade(x0, y0, x1, y1, w, head, tail, false);
  jwBlade(x0, y0, x1, y1, w * 0.32, head, tail, true);
}

function drawIbSlash(s, k) {
  const base = String(s.fx).split("@")[0], ig = base.indexOf("ig_") === 0;
  jwCur = ig ? IG_PAL : BE_PAL;
  const R = s.reach, a = s.ang, side = (s.n || 0) % 2 ? 1 : -1;
  const head = Math.min(1, k * 4.5), tail = Math.max(0, (k - 0.12) * 1.5);
  const C = (r) => [Math.cos(a) * r, Math.sin(a) * r];
  const half = (s.arc * Math.PI) / 360;
  ctx.save();
  ctx.lineCap = "round";
  if (base === "ig_slash") { // เสี้ยวแดงเลือดมีฐานดำเข้มซ้อนข้างล่าง + แกนขาวร้อน + ถ่านไฟ
    rmCrescent(a - half * side, a + half * side, R * 0.85, 46, tail * 0.6, head, "#1a0408", 6, "#000");
    rmCrescent(a - half * side, a + half * side, R * 0.85, 32, tail * 0.6, head, jwCur.mid, 26, jwCur.glow);
    rmCrescent(a - half * side, a + half * side, R * 0.85, 9, tail * 0.6, head, jwCur.core, 8, "#fff");
    ibEmbers(R * 0.85, a, half * 2 * side, k, "#ff6a3a", 7);
  } else if (base === "ig_cut") { // ฟันเฉียงยาวทะลุเป้า ฐานดำ + แดง + แกนขาว
    const [cx, cy] = C(R * 0.7), d = a + Math.PI / 2 + 0.55 * side, ex = Math.cos(d) * R, ey = Math.sin(d) * R;
    jwCur = { mid: "#1a0408", core: "#1a0408", glow: "#000" }; jwBlade(cx - ex, cy - ey, cx + ex, cy + ey, 34, head, tail, false);
    jwCur = IG_PAL; jwBlade(cx - ex, cy - ey, cx + ex, cy + ey, 22, head, tail, false); jwBlade(cx - ex, cy - ey, cx + ex, cy + ey, 6, head, tail, true);
    ibEmbers(R * 0.7, d, 0.8, k, "#ffb09a", 5);
  } else if (base === "ig_cross") { // ฟันไขว้ X
    const [cx, cy] = C(R * 0.65);
    for (const sg of [-1, 1]) {
      const d = a + Math.PI / 2 + sg * 0.75, ex = Math.cos(d) * R * 0.85, ey = Math.sin(d) * R * 0.85;
      jwCur = { mid: "#1a0408", core: "#1a0408", glow: "#000" }; jwBlade(cx - ex, cy - ey, cx + ex, cy + ey, 28, head, tail, false);
      jwCur = IG_PAL; jwBlade(cx - ex, cy - ey, cx + ex, cy + ey, 18, head, tail, false); jwBlade(cx - ex, cy - ey, cx + ex, cy + ey, 5, head, tail, true);
    }
  } else if (base === "ig_thrust") { // แทงทะลวงยาว + ลำแสงเสริม 2 เส้น + วงกระแทก
    const [ex, ey] = C(R * 1.6);
    jwCur = { mid: "#1a0408", core: "#1a0408", glow: "#000" }; jwBlade(0, 0, ex, ey, 30, head, tail * 0.5, false);
    jwCur = IG_PAL; jwBlade(0, 0, ex, ey, 20, head, tail * 0.5, false); jwBlade(0, 0, ex, ey, 6, head, tail * 0.5, true);
    for (const o of [-0.22, 0.22]) { const [fx, fy] = [Math.cos(a + o) * R * 1.2, Math.sin(a + o) * R * 1.2]; jwBlade(0, 0, fx, fy, 7, head, tail * 0.6, false); }
    ctx.strokeStyle = IG_PAL.mid; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(ex, ey, 12 + k * 46, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(ex, ey, 8 + k * 30, 0, Math.PI * 2); ctx.stroke();
  } else if (base === "ig_sweep") { // กวาดรอบตัว: เสี้ยวใหญ่ 2 ชิ้นหมุนไล่กัน ฐานดำ
    const rot = k * Math.PI * 1.1;
    for (let i = 0; i < 2; i++) {
      const a0 = rot + i * Math.PI, a1 = a0 + Math.PI * 0.85;
      rmCrescent(a0, a1, R * 0.8, 52, 0, 1, "#1a0408", 6, "#000");
      rmCrescent(a0, a1, R * 0.8, 36, 0, 1, jwCur.mid, 28, jwCur.glow);
      rmCrescent(a0, a1, R * 0.8, 9, 0, 1, jwCur.core, 8, "#fff");
    }
  } else if (base === "be_rake") { // กรงเล็บขนาน 3 เส้น ปลายไล่ไม่เท่ากัน ตะปบเฉียงลง
    const [cx, cy] = C(R * 0.75), d = a + Math.PI / 2 + 0.35 * side, nx = Math.cos(a), ny = Math.sin(a);
    for (let i = -1; i <= 1; i++) {
      const ox = Math.cos(a + Math.PI / 2) * i * 20, oy = Math.sin(a + Math.PI / 2) * i * 20;
      const ex = Math.cos(d) * R * (0.85 - Math.abs(i) * 0.12), ey = Math.sin(d) * R * (0.85 - Math.abs(i) * 0.12);
      beClaw(cx + ox - ex, cy + oy - ey, cx + ox + ex, cy + oy + ey, 17, head, Math.max(0, tail - i * 0.05));
    }
  } else if (base === "be_bite") { // เขี้ยวงับ: เสี้ยวบน-ล่างหุบเข้าหากัน + เขี้ยวขาว 2 ซี่
    const [cx, cy] = C(R * 0.62), g = (1 - Math.min(1, k * 3.2)) * 36 + 4;
    for (const sg of [-1, 1]) {
      ctx.save(); ctx.translate(cx + Math.cos(a + Math.PI / 2) * sg * g, cy + Math.sin(a + Math.PI / 2) * sg * g); ctx.rotate(a);
      rmCrescent(-sg * 1.25 + (sg > 0 ? Math.PI : 0), sg * 1.25 + (sg > 0 ? Math.PI : 0), 26, 22, 0, 1, jwCur.mid, 18, jwCur.glow);
      ctx.restore();
    }
    ctx.fillStyle = "#fff4f0"; ctx.shadowColor = jwCur.glow; ctx.shadowBlur = 10;
    for (const sg of [-1, 1]) {
      const px = cx + Math.cos(a + Math.PI / 2) * sg * (g * 0.5 + 6), py = cy + Math.sin(a + Math.PI / 2) * sg * (g * 0.5 + 6);
      ctx.beginPath(); ctx.moveTo(px + Math.cos(a) * 12, py + Math.sin(a) * 12); ctx.lineTo(px - Math.sin(a) * 5, py + Math.cos(a) * 5); ctx.lineTo(px + Math.sin(a) * 5, py - Math.cos(a) * 5); ctx.closePath(); ctx.fill();
    }
  } else if (base === "be_sweep") { // ฟาดกรงเล็บรอบตัว: เสี้ยวเรียว 3 ชิ้นหมุน
    const rot = k * Math.PI * 1.3;
    for (let i = 0; i < 3; i++) {
      const a0 = rot + i * (Math.PI * 2 / 3), a1 = a0 + Math.PI * 0.55;
      rmCrescent(a0, a1, R * 0.8, 30, 0, 1, jwCur.mid, 24, jwCur.glow);
      rmCrescent(a0, a1, R * 0.8, 7, 0, 1, jwCur.core, 8, "#fff");
    }
  } else if (base === "be_final") { // ปิดท่า: กรงเล็บ 3 เส้นไขว้กันเป็น X ใหญ่ + วงกระแทกม่วง
    const [cx, cy] = C(R * 0.7);
    for (const sg of [-1, 1]) for (let i = -1; i <= 1; i++) {
      const d = a + Math.PI / 2 + sg * 0.65, ox = Math.cos(a) * i * 18, oy = Math.sin(a) * i * 18;
      const ex = Math.cos(d) * R * 0.95, ey = Math.sin(d) * R * 0.95;
      beClaw(cx + ox - ex, cy + oy - ey, cx + ox + ex, cy + oy + ey, 14, head, tail);
    }
    ctx.strokeStyle = BE_PAL.mid; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 14 + k * 60, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// Igris ตั้งดาบรับ: ใบดาบใหญ่ขวางหน้าตัวตามทิศศัตรู + เสี้ยวแสงแดงด้านหลัง ตอนรับกระสุน/ดาเมจ ประกายแดงวาบ
function drawIgrisGuard(f) {
  const now = performance.now(), a = Math.min(1, f.shieldT / 0.15), hit = Math.max(0, 1 - (now - (f.shieldHitAt || 0)) / 200);
  const R = f.r + (f.shieldDist || 38) * 0.85 - 7 * hit, arc = f.shieldArc || 2.4;
  ctx.save();
  ctx.translate(f.x, f.y); ctx.globalAlpha = a;
  ctx.strokeStyle = "rgba(196,22,42," + (0.2 + 0.35 * hit).toFixed(2) + ")"; ctx.lineWidth = 18; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(0, 0, R + 10, f.shieldAng - arc / 2, f.shieldAng + arc / 2); ctx.stroke();
  ctx.translate(Math.cos(f.shieldAng) * R, Math.sin(f.shieldAng) * R); ctx.rotate(f.shieldAng + Math.PI / 2); // ใบดาบวางขวาง
  const L = 62 + f.r * 0.5;
  ctx.shadowColor = "#ff2a3a"; ctx.shadowBlur = 14 + 14 * hit;
  ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(-L * 0.7, -7); ctx.lineTo(L * 0.7, -7); ctx.lineTo(L, 0); ctx.lineTo(L * 0.7, 7); ctx.lineTo(-L * 0.7, 7); ctx.closePath();
  ctx.fillStyle = "#2a0a12"; ctx.fill(); ctx.strokeStyle = "#c4162a"; ctx.lineWidth = 3; ctx.stroke();
  ctx.shadowBlur = 0; ctx.strokeStyle = "#ffe6dc"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-L * 0.8, 0); ctx.lineTo(L * 0.8, 0); ctx.stroke();
  if (hit > 0) { ctx.fillStyle = "rgba(255,230,220," + (0.7 * hit).toFixed(2) + ")"; ctx.fillRect(-L, -9, L * 2, 18); }
  ctx.restore();
}

// ตอน Igris / Beru พุ่ง: Igris = เส้นความเร็วแดงด้านหลัง + ลำคมดาบยาวนำหน้า / Beru = รอยปีกสองข้างรูปตัว V สีม่วงตามหลัง
function drawIbDash(f) {
  const sp = Math.hypot(f.vx, f.vy) || 1, a = Math.atan2(f.vy / sp, f.vx / sp), ig = f.cast.sk.dashFx === "igris", now = performance.now();
  ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(a); ctx.lineCap = "round";
  if (ig) {
    for (let k = 0; k < 4; k++) { const off = (k - 1.5) * f.r * 0.38, len = 50 + ((k * 43 + now / 10) % 50); ctx.strokeStyle = k % 2 ? "rgba(196,22,42,0.65)" : "rgba(40,6,12,0.7)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-f.r - 2, off); ctx.lineTo(-f.r - 2 - len, off); ctx.stroke(); }
    const g = ctx.createLinearGradient(f.r, 0, f.r + 90, 0); g.addColorStop(0, "rgba(196,22,42,0.7)"); g.addColorStop(1, "rgba(255,230,220,0)");
    ctx.strokeStyle = g; ctx.lineWidth = 6; ctx.shadowColor = "#ff2a3a"; ctx.shadowBlur = 14; ctx.beginPath(); ctx.moveTo(f.r * 0.6, -4); ctx.lineTo(f.r + 90, -4); ctx.stroke();
  } else {
    for (const sg of [-1, 1]) for (let k = 0; k < 3; k++) {
      const len = 40 + k * 22 + ((now / 14 + k * 30) % 26);
      ctx.strokeStyle = k === 0 ? "rgba(230,170,255,0.7)" : "rgba(122,42,158," + (0.6 - k * 0.15).toFixed(2) + ")"; ctx.lineWidth = 5 - k;
      ctx.beginPath(); ctx.moveTo(-f.r * 0.4, sg * f.r * 0.3); ctx.lineTo(-f.r * 0.4 - len, sg * (f.r * 0.3 + len * 0.55)); ctx.stroke();
    }
  }
  ctx.restore();
}

// Beru คำรามราชาแมลง: วงคลื่นหยักเป็นฟันเลื่อย 3 ชั้นม่วง-ดำ + เส้นกระแทกพุ่งออกรอบตัว
function drawBeruRoar(w) {
  const fade = Math.max(0, 1 - w.r / w.maxR), t = performance.now() / 1000;
  ctx.save(); ctx.translate(w.x, w.y); ctx.lineJoin = "round";
  for (let ring = 0; ring < 3; ring++) {
    const r = w.r * (1 - ring * 0.2); if (r < 10) continue;
    ctx.globalAlpha = fade * (1 - ring * 0.25);
    ctx.strokeStyle = ring === 0 ? "#d070ff" : ring === 1 ? "#7a2a9e" : "#2a0a3a"; ctx.lineWidth = 11 - ring * 3; ctx.shadowColor = "#c0208a"; ctx.shadowBlur = 16;
    ctx.beginPath();
    const N = 44; for (let i = 0; i <= N; i++) { const ang = (i / N) * Math.PI * 2, rr = r * (1 + (i % 2 ? 0.05 : -0.03) + 0.02 * Math.sin(t * 12 + i)); const x = Math.cos(ang) * rr, y = Math.sin(ang) * rr; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath(); ctx.stroke();
  }
  ctx.shadowBlur = 0; ctx.strokeStyle = "rgba(255,214,244," + (0.6 * fade).toFixed(2) + ")"; ctx.lineWidth = 2.5; ctx.globalAlpha = 1;
  for (let i = 0; i < 12; i++) { const ang = (i / 12) * Math.PI * 2 + 0.2; ctx.beginPath(); ctx.moveTo(Math.cos(ang) * (w.r * 0.7), Math.sin(ang) * (w.r * 0.7)); ctx.lineTo(Math.cos(ang) * (w.r * 1.12), Math.sin(ang) * (w.r * 1.12)); ctx.stroke(); }
  ctx.restore();
}
