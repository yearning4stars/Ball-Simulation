// fx-igris-beru.js — เอฟเฟกต์ของ Igris และ Beru (Solo Leveling) แยกเอกลักษณ์ชัดเจน
//  Igris (อัศวินเลือด Bloodred Commander): ดาบตรงยาว ฟันเฉียบคมรอยแดงเลือดขอบดำ แกนขาวร้อน เส้นความเร็วขนานรอยฟัน
//    เปลวไฟเลือดลอยขึ้นจากเกราะ ประกายถ่านไฟ ปลายรอยฟันมีแฟลชกากบาท ท่าแทงมีคลื่นกรวยพุ่งตามหลัง
//  Beru (ราชามด Ant King): กรงเล็บรอยฉีกหยักเป็นฟันเลื่อย ขากรรไกรงับ (mandible) ปีกแมลงสั่นถี่ตอนพุ่ง
//    คำรามราชามดทำให้พื้นแตกร้าว หมอกม่วงดำ-แดงเลือดลอยรอบตัว
// ใช้ชื่อ fx ขึ้นต้น ig_ / be_ ใน characters.js ต้องโหลดหลัง fx-jinwoo.js (ใช้ jwBlade / jwCur) และ fx-redmist-warden.js (ใช้ rmCrescent)

const IG_PAL = { mid: "#c4162a", core: "#ffe6dc", glow: "#ff2a3a", dark: "#1a0408" };
const BE_PAL = { mid: "#7a2a9e", core: "#ffd6f4", glow: "#c0208a", dark: "#12041c" };
const IG_NAME = "Igris", BE_NAME = "Beru";
const isIgrisFx = (f) => !!(f && f.def && f.def.name === IG_NAME);
const isBeruFx = (f) => !!(f && f.def && f.def.name === BE_NAME);
const ibSeed = (i) => ((i * 37 + 11) % 10) / 10; // สุ่มแบบคงที่ (ไม่กะพริบมั่ว)

// ---------- ชิ้นส่วนวาดร่วม ----------

// เปลวไฟรูปหยดน้ำ ฐานที่ (x,y) สูง h กว้าง w เอียง lean
function ibFlame(x, y, h, w, lean, col) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x - w * 0.55 + lean * 0.3, y - h * 0.55, x + lean, y - h);
  ctx.quadraticCurveTo(x + w * 0.55 + lean * 0.3, y - h * 0.5, x + w / 2, y);
  ctx.closePath(); ctx.fill();
}

// เส้นความเร็วขนานทิศฟัน (ลากตามหลังหัวรอยฟัน)
function ibSpeedLines(a, R, head, k, col, n, spreadPx) {
  const ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
  ctx.save(); ctx.lineCap = "round"; ctx.strokeStyle = col; ctx.globalAlpha *= Math.max(0, 1 - k * 1.6);
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * spreadPx, d1 = R * (0.55 + 0.5 * ibSeed(i) ) * head, d0 = d1 - R * (0.25 + 0.2 * ibSeed(i + 3));
    ctx.lineWidth = 1.5 + ibSeed(i + 5) * 1.5;
    ctx.beginPath(); ctx.moveTo(ca * d0 + px * o, sa * d0 + py * o); ctx.lineTo(ca * d1 + px * o, sa * d1 + py * o); ctx.stroke();
  }
  ctx.restore();
}

// แฟลชประกาย 4 แฉกตรงจุดปะทะ (จางลงตาม k)
function ibStar(x, y, r, k, col, core) {
  const q = Math.max(0, 1 - k / 0.45); if (q <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.lineCap = "round";
  for (const [c, w, L] of [[col, 5, r * q], [core, 2, r * 0.7 * q]]) {
    ctx.strokeStyle = c; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(L, 0); ctx.moveTo(0, -L); ctx.lineTo(0, L); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-L * 0.55, -L * 0.55); ctx.lineTo(L * 0.55, L * 0.55); ctx.moveTo(-L * 0.55, L * 0.55); ctx.lineTo(L * 0.55, -L * 0.55); ctx.stroke();
  }
  ctx.restore();
}

// ถ่านไฟลอยตามรอยฟัน (วาดเสริมบนรอยฟัน k = 0..1)
function ibEmbers(R, a, spread, k, col, n) {
  ctx.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, ang = a + (t - 0.5) * spread, d = R * (0.55 + 0.5 * ibSeed(i)) + k * 26;
    const s = 2.6 * (1 - k) + 0.8;
    ctx.beginPath(); ctx.arc(Math.cos(ang) * d, Math.sin(ang) * d - k * 18 * (1 + (i % 3)), s, 0, Math.PI * 2); ctx.fill();
  }
}

// รอยฉีกหยักฟันเลื่อย จาก p0 -> p1 (head/tail แบบเดียวกับ jwBlade) ขอบหยักสลับ ปลายแหลม
function beJag(x0, y0, x1, y1, w, head, tail, col, glow, blur) {
  const ax = x0 + (x1 - x0) * tail, ay = y0 + (y1 - y0) * tail, bx = x0 + (x1 - x0) * head, by = y0 + (y1 - y0) * head;
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
  if (L < 3) return;
  const ux = dx / L, uy = dy / L, nx = -uy, ny = ux, N = 10;
  const half = (t) => w * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.04)), 0.7);
  const tooth = (i, t) => (i % 2 ? 0.34 : -0.18) * w * Math.sin(Math.PI * t) * (0.6 + 0.8 * t);
  ctx.beginPath(); ctx.moveTo(ax, ay);
  for (let i = 1; i <= N; i++) { const t = i / N, h = half(t) + tooth(i, t); ctx.lineTo(ax + dx * t + nx * h, ay + dy * t + ny * h); }
  for (let i = N - 1; i >= 1; i--) { const t = i / N, h = half(t) + tooth(i + 1, t); ctx.lineTo(ax + dx * t - nx * h, ay + dy * t - ny * h); }
  ctx.closePath(); ctx.fillStyle = col; ctx.shadowColor = glow; ctx.shadowBlur = blur; ctx.fill(); ctx.shadowBlur = 0;
}

// รอยกรงเล็บ 1 เส้น: ฐานดำ + ตัวม่วง + แกนชมพูอ่อนบาง
function beClaw(x0, y0, x1, y1, w, head, tail) {
  beJag(x0, y0, x1, y1, w * 1.3, head, tail, BE_PAL.dark, "#000", 4);
  beJag(x0, y0, x1, y1, w, head, tail, BE_PAL.mid, BE_PAL.glow, 14);
  jwCur = BE_PAL; jwBlade(x0, y0, x1, y1, w * 0.28, head, tail, true);
}

// เสี้ยวหยักตามส่วนโค้ง (ใช้กับฟาดรอบตัวของ Beru)
function beJagArc(a0, a1, R, W, from, to, col, glow, blur) {
  const N = 28, i0 = Math.floor(from * N), i1 = Math.ceil(to * N);
  const pt = (i, side) => {
    const t = i / N, a = a0 + (a1 - a0) * t, th = W * Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.65) / 2;
    const rr = R + side * (side > 0 ? th + (i % 2 ? 7 : -2) * Math.sin(Math.PI * t) : th);
    return [Math.cos(a) * rr, Math.sin(a) * rr];
  };
  ctx.beginPath();
  for (let i = i0; i <= i1; i++) { const [x, y] = pt(i, 1); i === i0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  for (let i = i1; i >= i0; i--) { const [x, y] = pt(i, -1); ctx.lineTo(x, y); }
  ctx.closePath(); ctx.fillStyle = col; ctx.shadowColor = glow; ctx.shadowBlur = blur; ctx.fill(); ctx.shadowBlur = 0;
}

// รอยแตกร้าวหยักรัศมี (polyline หยัก) ใช้กับพื้นแตกตอนคำราม / ท่าปิด
function beCracks(n, r0, r1, rot, col, w, alpha) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.globalAlpha *= alpha;
  for (let i = 0; i < n; i++) {
    const ang = rot + (i / n) * Math.PI * 2 + (ibSeed(i) - 0.5) * 0.35;
    ctx.beginPath();
    const seg = 6; for (let j = 0; j <= seg; j++) {
      const t = j / seg, r = r0 + (r1 - r0) * t * (0.75 + 0.25 * ibSeed(i + 2)), off = (j % 2 ? 1 : -1) * 7 * t * (0.5 + ibSeed(i + j));
      const x = Math.cos(ang) * r - Math.sin(ang) * off, y = Math.sin(ang) * r + Math.cos(ang) * off;
      j ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- รอยฟัน ----------

function drawIbSlash(s, k) {
  const base = String(s.fx).split("@")[0], ig = base.indexOf("ig_") === 0;
  jwCur = ig ? IG_PAL : BE_PAL;
  const R = s.reach, a = s.ang, side = (s.n || 0) % 2 ? 1 : -1;
  const head = Math.min(1, k * 4.5), tail = Math.max(0, (k - 0.12) * 1.5);
  const C = (r) => [Math.cos(a) * r, Math.sin(a) * r];
  const half = (s.arc * Math.PI) / 360;
  ctx.save();
  ctx.lineCap = "round";
  if (base === "ig_slash") { // เสี้ยวแดงเลือด: เงาตามหลังจาง ๆ + ฐานดำ + แดง + แกนขาวร้อน + เส้นความเร็ว + เปลว
    const tipA = a - half * side + 2 * half * side * head, [tx, ty] = [Math.cos(tipA) * R * 0.85, Math.sin(tipA) * R * 0.85];
    rmCrescent(a - half * side * 1.25, a + half * side * 0.9, R * 0.78, 24, tail * 0.3, head * 0.85, "rgba(120,10,26,0.45)", 10, "#7a0a18"); // เงาตามหลัง
    rmCrescent(a - half * side, a + half * side, R * 0.85, 46, tail * 0.6, head, IG_PAL.dark, 6, "#000");
    rmCrescent(a - half * side, a + half * side, R * 0.85, 32, tail * 0.6, head, IG_PAL.mid, 22, IG_PAL.glow);
    rmCrescent(a - half * side, a + half * side, R * 0.85, 9, tail * 0.6, head, IG_PAL.core, 6, "#fff");
    ibSpeedLines(a, R, head, k, "rgba(255,70,80,0.7)", 5, 15);
    ibEmbers(R * 0.85, a, half * 2 * side, k, "#ff6a3a", 7);
    ibStar(tx, ty, 26, k, IG_PAL.glow, "#fff");
  } else if (base === "ig_cut") { // ฟันเฉียงยาวทะลุเป้า ฐานดำ + แดง + แกนขาว + เส้นความเร็ว
    const [cx, cy] = C(R * 0.7), d = a + Math.PI / 2 + 0.55 * side, ex = Math.cos(d) * R, ey = Math.sin(d) * R;
    jwCur = { mid: IG_PAL.dark, core: IG_PAL.dark, glow: "#000" }; jwBlade(cx - ex, cy - ey, cx + ex, cy + ey, 34, head, tail, false);
    jwCur = IG_PAL; jwBlade(cx - ex, cy - ey, cx + ex, cy + ey, 22, head, tail, false); jwBlade(cx - ex, cy - ey, cx + ex, cy + ey, 6, head, tail, true);
    ibSpeedLines(d, R * 1.6, head, k, "rgba(255,70,80,0.6)", 4, 13);
    ibEmbers(R * 0.7, d, 0.8, k, "#ffb09a", 5);
    ibStar(cx + ex * (head * 2 - 1), cy + ey * (head * 2 - 1), 22, k, IG_PAL.glow, "#fff");
  } else if (base === "ig_cross") { // ฟันไขว้ X ตัดเป็นกากบาทเลือด
    const [cx, cy] = C(R * 0.65);
    for (const sg of [-1, 1]) {
      const d = a + Math.PI / 2 + sg * 0.75, ex = Math.cos(d) * R * 0.85, ey = Math.sin(d) * R * 0.85;
      jwCur = { mid: IG_PAL.dark, core: IG_PAL.dark, glow: "#000" }; jwBlade(cx - ex, cy - ey, cx + ex, cy + ey, 28, head, tail, false);
      jwCur = IG_PAL; jwBlade(cx - ex, cy - ey, cx + ex, cy + ey, 18, head, tail, false); jwBlade(cx - ex, cy - ey, cx + ex, cy + ey, 5, head, tail, true);
    }
    ibStar(cx, cy, 34, Math.max(0, k - 0.12), IG_PAL.glow, "#fff"); // แฟลชตรงจุดไขว้
  } else if (base === "ig_thrust") { // แทงทะลวงยาว + ลำแสงเสริม 2 เส้น + คลื่นกรวย + วงกระแทก
    const [ex, ey] = C(R * 1.6);
    jwCur = { mid: IG_PAL.dark, core: IG_PAL.dark, glow: "#000" }; jwBlade(0, 0, ex, ey, 30, head, tail * 0.5, false);
    jwCur = IG_PAL; jwBlade(0, 0, ex, ey, 20, head, tail * 0.5, false); jwBlade(0, 0, ex, ey, 6, head, tail * 0.5, true);
    for (const o of [-0.22, 0.22]) { const [fx, fy] = [Math.cos(a + o) * R * 1.2, Math.sin(a + o) * R * 1.2]; jwBlade(0, 0, fx, fy, 7, head, tail * 0.6, false); }
    // คลื่นอากาศรูปกรวยแตกออกด้านหลังปลายดาบ
    const cone = Math.min(1, k * 3), bx = Math.cos(a) * R * 1.0, by = Math.sin(a) * R * 1.0;
    ctx.strokeStyle = "rgba(255,90,100," + (0.7 * (1 - k)).toFixed(2) + ")"; ctx.lineWidth = 3;
    for (const o of [-0.5, 0.5]) { ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(bx + Math.cos(a + o) * 60 * cone, by + Math.sin(a + o) * 60 * cone); ctx.stroke(); }
    ctx.strokeStyle = IG_PAL.mid; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(ex, ey, 12 + k * 46, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(ex, ey, 8 + k * 30, 0, Math.PI * 2); ctx.stroke();
    ibStar(ex, ey, 40, k, IG_PAL.glow, "#fff");
  } else if (base === "ig_sweep") { // กวาดรอบตัว: เสี้ยวใหญ่ 2 ชิ้นหมุนไล่กัน ฐานดำ + วงเปลวเลือด
    const rot = k * Math.PI * 1.1;
    for (let i = 0; i < 2; i++) {
      const a0 = rot + i * Math.PI, a1 = a0 + Math.PI * 0.85;
      rmCrescent(a0, a1, R * 0.8, 52, 0, 1, IG_PAL.dark, 6, "#000");
      rmCrescent(a0, a1, R * 0.8, 36, 0, 1, IG_PAL.mid, 28, IG_PAL.glow);
      rmCrescent(a0, a1, R * 0.8, 9, 0, 1, IG_PAL.core, 8, "#fff");
    }
    ctx.save(); ctx.globalAlpha *= 0.8 * (1 - k);
    for (let i = 0; i < 12; i++) { const ang = rot * 1.2 + (i / 12) * Math.PI * 2; ibFlame(Math.cos(ang) * R * 0.9, Math.sin(ang) * R * 0.9, 22 + 10 * ibSeed(i), 9, 0, i % 3 ? "#d4202e" : "#ff5a3a"); }
    ctx.restore();
  } else if (base === "be_rake") { // กรงเล็บขนาน 3 เส้นหยัก ปลายไล่ไม่เท่ากัน ตะปบเฉียงลง + เลือดสาด
    const [cx, cy] = C(R * 0.75), d = a + Math.PI / 2 + 0.35 * side;
    for (let i = -1; i <= 1; i++) {
      const ox = Math.cos(a + Math.PI / 2) * i * 20, oy = Math.sin(a + Math.PI / 2) * i * 20;
      const ex = Math.cos(d) * R * (0.85 - Math.abs(i) * 0.12), ey = Math.sin(d) * R * (0.85 - Math.abs(i) * 0.12);
      beClaw(cx + ox - ex, cy + oy - ey, cx + ox + ex, cy + oy + ey, 17, head, Math.max(0, tail - i * 0.05));
    }
    ctx.fillStyle = "#c0208a";
    for (let i = 0; i < 6; i++) { const ang = d + (ibSeed(i) - 0.5) * 1.4, dd = R * (0.5 + 0.5 * ibSeed(i + 4)) * Math.min(1, k * 2.5); ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * dd, cy + Math.sin(ang) * dd, 2.4 * (1 - k) + 0.6, 0, Math.PI * 2); ctx.fill(); }
  } else if (base === "be_bite") { // ขากรรไกร (mandible) 2 ข้างโค้งเข้าหากัน ขอบในหยักเขี้ยว งับปิด
    const [cx, cy] = C(R * 0.6), g = (1 - Math.min(1, k * 3.2)) * 38 + 3;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
    for (const sg of [-1, 1]) {
      const out = (x, y) => [x, sg * y];
      ctx.beginPath();
      ctx.moveTo(-28, sg * (g + 22));
      ctx.quadraticCurveTo(12, sg * (g + 26), 34, sg * g * 0.2);
      ctx.quadraticCurveTo(8, sg * (g + 5), -28, sg * (g + 3));
      ctx.closePath();
      ctx.fillStyle = BE_PAL.mid; ctx.shadowColor = BE_PAL.glow; ctx.shadowBlur = 16; ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = BE_PAL.dark; ctx.lineWidth = 2.5; ctx.stroke();
      // เขี้ยวแหลมขอบใน 3 ซี่ (ตามเส้นโค้งขอบใน)
      ctx.fillStyle = "#fff4f0";
      for (const t of [0.3, 0.5, 0.7]) {
        const u = 1 - t, px = u * u * 34 + 2 * u * t * 8 + t * t * -28, py = sg * (u * u * g * 0.2 + 2 * u * t * (g + 5) + t * t * (g + 3));
        ctx.beginPath(); ctx.moveTo(px - 5, py); ctx.lineTo(px + 5, py); ctx.lineTo(px + 1, py - sg * 11); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
    if (k > 0.2) { ctx.fillStyle = "#c0208a"; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(cx + (ibSeed(i) - 0.5) * 30, cy + (ibSeed(i + 6) - 0.5) * 30, 2.4 * (1 - k) + 0.6, 0, Math.PI * 2); ctx.fill(); } } // เลือดกระเซ็นตอนงับ
  } else if (base === "be_sweep") { // ฟาดกรงเล็บรอบตัว: เสี้ยวหยัก 3 ชิ้นหมุน + ฐานดำ
    const rot = k * Math.PI * 1.3;
    for (let i = 0; i < 3; i++) {
      const a0 = rot + i * (Math.PI * 2 / 3), a1 = a0 + Math.PI * 0.55;
      beJagArc(a0, a1, R * 0.8, 40, 0, 1, BE_PAL.dark, "#000", 4);
      beJagArc(a0, a1, R * 0.8, 30, 0, 1, BE_PAL.mid, BE_PAL.glow, 24);
      rmCrescent(a0, a1, R * 0.8, 7, 0, 1, BE_PAL.core, 8, "#fff");
    }
  } else if (base === "be_final") { // ปิดท่า: กรงเล็บ 3 เส้นไขว้ X ใหญ่ + พื้นแตกร้าว + วงกระแทกม่วง
    const [cx, cy] = C(R * 0.7);
    beCracks(8, 10, R * 1.0, a, BE_PAL.dark, 3.5, 0.9);
    beCracks(8, 10, R * 1.0, a, BE_PAL.glow, 1.5, 0.8);
    for (const sg of [-1, 1]) for (let i = -1; i <= 1; i++) {
      const d = a + Math.PI / 2 + sg * 0.65, ox = Math.cos(a) * i * 18, oy = Math.sin(a) * i * 18;
      const ex = Math.cos(d) * R * 0.95, ey = Math.sin(d) * R * 0.95;
      beClaw(cx + ox - ex, cy + oy - ey, cx + ox + ex, cy + oy + ey, 14, head, tail);
    }
    ctx.strokeStyle = BE_PAL.mid; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 14 + k * 60, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// ---------- Igris ตั้งดาบรับ ----------
// ใบดาบตรงยาวขวางหน้าตามทิศศัตรู + เสี้ยวแสงแดงด้านหลัง ตอนรับกระสุน/ดาเมจ ประกายแดงวาบ
function drawIgrisGuard(f) {
  const now = performance.now(), a = Math.min(1, f.shieldT / 0.15), hit = Math.max(0, 1 - (now - (f.shieldHitAt || 0)) / 200);
  const R = f.r + (f.shieldDist || 38) * 0.85 - 7 * hit, arc = f.shieldArc || 2.4;
  ctx.save();
  ctx.translate(f.x, f.y); ctx.globalAlpha = a;
  ctx.strokeStyle = "rgba(196,22,42," + (0.2 + 0.35 * hit).toFixed(2) + ")"; ctx.lineWidth = 18; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(0, 0, R + 10, f.shieldAng - arc / 2, f.shieldAng + arc / 2); ctx.stroke();
  // เปลวเลือดลุกตามขอบโล่พลัง
  for (let i = 0; i < 7; i++) { const ang = f.shieldAng + (i / 6 - 0.5) * arc * 0.9, sw = Math.sin(now / 130 + i * 1.7) * 4; ibFlame(Math.cos(ang) * (R + 12), Math.sin(ang) * (R + 12), 16 + 8 * ibSeed(i), 8, sw, "rgba(255,50,60,0.55)"); }
  ctx.translate(Math.cos(f.shieldAng) * R, Math.sin(f.shieldAng) * R); ctx.rotate(f.shieldAng + Math.PI / 2); // ใบดาบวางขวาง
  const L = 62 + f.r * 0.5;
  ctx.shadowColor = "#ff2a3a"; ctx.shadowBlur = 14 + 14 * hit;
  ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(-L * 0.7, -7); ctx.lineTo(L * 0.7, -7); ctx.lineTo(L, 0); ctx.lineTo(L * 0.7, 7); ctx.lineTo(-L * 0.7, 7); ctx.closePath();
  ctx.fillStyle = "#2a0a12"; ctx.fill(); ctx.strokeStyle = "#c4162a"; ctx.lineWidth = 3; ctx.stroke();
  ctx.shadowBlur = 0; ctx.strokeStyle = "#ffe6dc"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-L * 0.8, 0); ctx.lineTo(L * 0.8, 0); ctx.stroke();
  if (hit > 0) { ctx.fillStyle = "rgba(255,230,220," + (0.7 * hit).toFixed(2) + ")"; ctx.fillRect(-L, -9, L * 2, 18); }
  ctx.restore();
}

// ---------- ตอนพุ่ง ----------
// Igris = เส้นความเร็วแดง + เปลวเลือดตามหลัง + ลำคมดาบนำหน้า / Beru = ปีกแมลงโปร่งแสงสั่นถี่ 2 คู่ + รอยม่วงตามหลัง
function drawIbDash(f) {
  const sp = Math.hypot(f.vx, f.vy) || 1, a = Math.atan2(f.vy / sp, f.vx / sp), ig = f.cast.sk.dashFx === "igris", now = performance.now();
  ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(a); ctx.lineCap = "round";
  if (ig) {
    for (let k = 0; k < 4; k++) { const off = (k - 1.5) * f.r * 0.38, len = 50 + ((k * 43 + now / 10) % 50); ctx.strokeStyle = k % 2 ? "rgba(196,22,42,0.65)" : "rgba(40,6,12,0.7)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-f.r - 2, off); ctx.lineTo(-f.r - 2 - len, off); ctx.stroke(); }
    for (let k = 0; k < 5; k++) { const bx = -f.r * 0.7 - k * 16, sw = Math.sin(now / 60 + k * 1.3) * 6; ibFlame(bx, sw, 26 - k * 3, 12 - k, -18, k % 2 ? "rgba(255,50,60,0.55)" : "rgba(120,10,26,0.6)"); }
    const g = ctx.createLinearGradient(f.r, 0, f.r + 90, 0); g.addColorStop(0, "rgba(196,22,42,0.7)"); g.addColorStop(1, "rgba(255,230,220,0)");
    ctx.strokeStyle = g; ctx.lineWidth = 6; ctx.shadowColor = "#ff2a3a"; ctx.shadowBlur = 14; ctx.beginPath(); ctx.moveTo(f.r * 0.6, -4); ctx.lineTo(f.r + 90, -4); ctx.stroke();
  } else {
    const flap = Math.sin(now / 22); // ปีกสั่นถี่
    ctx.shadowColor = "#c0208a"; ctx.shadowBlur = 10;
    for (const sg of [-1, 1]) for (let w = 0; w < 2; w++) {
      ctx.save(); ctx.translate(-f.r * 0.35, sg * f.r * 0.3); ctx.rotate(sg * (0.75 + w * 0.35 + flap * 0.22));
      ctx.fillStyle = w ? "rgba(122,42,158,0.38)" : "rgba(230,170,255,0.5)"; ctx.strokeStyle = "rgba(255,214,244,0.55)"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(-(34 + w * 8), 0, 38 - w * 6, 9 - w * 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-68 + w * 10, 0); ctx.stroke(); // เส้นเส้นปีก
      ctx.restore();
    }
    ctx.shadowBlur = 0;
    for (const sg of [-1, 1]) for (let k = 0; k < 3; k++) {
      const len = 40 + k * 22 + ((now / 14 + k * 30) % 26);
      ctx.strokeStyle = k === 0 ? "rgba(230,170,255,0.7)" : "rgba(122,42,158," + (0.6 - k * 0.15).toFixed(2) + ")"; ctx.lineWidth = 5 - k;
      ctx.beginPath(); ctx.moveTo(-f.r * 0.4, sg * f.r * 0.3); ctx.lineTo(-f.r * 0.4 - len, sg * (f.r * 0.3 + len * 0.55)); ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------- Beru คำรามราชามด ----------
// วงคลื่นหยักฟันเลื่อย 3 ชั้นม่วง-ดำ + พื้นแตกร้าวรัศมี + เส้นกระแทกพุ่งออกรอบตัว
function drawBeruRoar(w) {
  const fade = Math.max(0, 1 - w.r / w.maxR), t = performance.now() / 1000;
  ctx.save(); ctx.translate(w.x, w.y); ctx.lineJoin = "round";
  // พื้นใต้คลื่นมืดลง + รอยแตก
  const dk = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(12, w.r));
  dk.addColorStop(0, "rgba(18,4,28,0)"); dk.addColorStop(0.8, "rgba(18,4,28," + (0.28 * fade).toFixed(2) + ")"); dk.addColorStop(1, "rgba(18,4,28,0)");
  ctx.fillStyle = dk; ctx.beginPath(); ctx.arc(0, 0, Math.max(12, w.r), 0, Math.PI * 2); ctx.fill();
  beCracks(10, 14, w.r * 0.95, 0.3, "#12041c", 4, fade);
  beCracks(10, 14, w.r * 0.95, 0.3, "#c0208a", 1.6, fade * 0.9);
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

// ---------- ออร่าประจำตัว (วาดหลังตัวละคร) ----------
// Igris = วงแดงเลือดใต้เท้า + เปลวเลือดลุกรอบเกราะ + ถ่านไฟลอย / Beru = หมอกม่วงดำใต้เท้า + ควันหมุนช้า + ละอองม่วงลอย
function drawIbAura(f) {
  const ig = isIgrisFx(f), be = isBeruFx(f);
  if ((!ig && !be) || f.hp <= 0) return;
  const now = performance.now(), t = now / 1000, p = 0.5 + 0.5 * Math.sin(t * 3 + f.x * 0.01);
  ctx.save();
  ctx.translate(f.x, f.y + f.r * 0.8); ctx.scale(1, 0.34);
  const R = f.r * (1.3 + 0.14 * p), g = ctx.createRadialGradient(0, 0, R * 0.15, 0, 0, R);
  if (ig) { g.addColorStop(0, "rgba(220,24,44,0.55)"); g.addColorStop(0.6, "rgba(110,8,22,0.4)"); g.addColorStop(1, "rgba(40,2,8,0)"); }
  else { g.addColorStop(0, "rgba(150,40,200,0.5)"); g.addColorStop(0.6, "rgba(60,12,90,0.42)"); g.addColorStop(1, "rgba(18,4,28,0)"); }
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.translate(f.x, f.y);
  if (ig) { // เปลวเลือดลุกรอบเกราะ (ขยับเอียงตามคลื่น)
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2 + 0.4, bx = Math.cos(ang) * f.r * 0.85, by = Math.sin(ang) * f.r * 0.7 + f.r * 0.25;
      if (by < -f.r * 0.1 && Math.sin(ang) < -0.6) continue; // ไม่ให้บังหัว
      const sw = Math.sin(t * 7 + i * 1.9) * 5, h = (20 + 14 * ibSeed(i)) * (0.8 + 0.3 * Math.sin(t * 9 + i));
      ibFlame(bx, by, h, 10, sw, i % 2 ? "rgba(255,40,55,0.5)" : "rgba(130,8,24,0.55)");
    }
  } else { // ควันม่วงหมุนรอบตัว
    for (let i = 0; i < 6; i++) {
      const ang = t * 1.1 + (i / 6) * Math.PI * 2, rr = f.r * (0.95 + 0.12 * Math.sin(t * 2 + i));
      ctx.fillStyle = i % 2 ? "rgba(122,42,158,0.18)" : "rgba(18,4,28,0.22)";
      ctx.beginPath(); ctx.arc(Math.cos(ang) * rr, Math.sin(ang) * rr * 0.8 + f.r * 0.2, f.r * (0.28 + 0.06 * Math.sin(t * 3 + i)), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
  if (!(typeof paused !== "undefined" && (paused || modalPause)) && typeof illSparks === "function" && Math.random() < 0.28) {
    if (ig) illSparks(f.x + (Math.random() - 0.5) * f.r * 1.2, f.y + f.r * 0.4, Math.random() < 0.5 ? "#ff3a2a" : "#ff8a5a", 1, 50, { life: 0.9, g: -110, size: 2.4 });
    else illSparks(f.x + (Math.random() - 0.5) * f.r * 1.2, f.y + f.r * 0.5, Math.random() < 0.5 ? "#b050ff" : "#ff3a7a", 1, 40, { life: 1.0, g: -70, size: 2.4 });
  }
}
