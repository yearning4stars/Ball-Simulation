// fx-funx-illager.js — เอฟเฟกต์ FuNx Prime / Yamin / Illager
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)

// ---------- Florentino: ลูกดอก ดอกไม้ และเส้นดวล ----------
// ---------- เอฟเฟกต์แหวกมิติ (รอยแยก): รอยฉีกขาดเรืองแสงสีม่วง/ฟ้าที่เปิดออกแล้วหุบ ----------
const tears = []; // {x,y,rot,len,t0,life,seed,color}
function addTear(x, y, rot, len, life, seed) {
  tears.push({ x, y, rot, len, t0: performance.now(), life: life * 1000, seed: seed || Math.random() * 1000 });
  if (tears.length > 120) tears.shift();
}
function addRing(x, y, r, life) { tears.push({ ring: true, x, y, len: r, t0: performance.now(), life: life * 1000 }); }
const tearRnd = (seed, i) => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };

// วาดรอยแยกหนึ่งอัน: open 0..1 = เปิดกว้างแค่ไหน (แกนรอยแยกคือแนวตั้งในพิกัดที่หมุนด้วย rot)
// หน้าตา: รอยฉีกขอบหยัก-แหลมปลาย ข้างในเป็นห้วงอวกาศมืดมีเนบิวลาม่วง-ฟ้ากับดาวกะพริบ ขอบขาวร้อนเรืองแสง มีเศษกระจกมิติแตกกระเด็น
function drawTearShape(x, y, rot, len, open, seed, alpha) {
  if (open <= 0.01) return;
  const n = 15, half = len / 2, maxW = len * 0.15 * open;
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), y0 = -half + u * len;
    const env = Math.pow(Math.sin(Math.PI * u), 0.9) * maxW; // ปลายแหลม กลางกว้าง
    const zig = i % 2 ? 1 : 0.55; // ขอบหยักสลับ
    const jitter = (tearRnd(seed, i + 40) - 0.5) * len * 0.03;
    L.push([-env * (0.55 + 0.7 * tearRnd(seed, i)) * zig, y0 + jitter]);
    R.push([env * (0.55 + 0.7 * tearRnd(seed, i + 20)) * (1.55 - zig), y0 - jitter]);
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(0, -half);
    for (const q of L) ctx.lineTo(q[0], q[1]);
    ctx.lineTo(0, half);
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
    ctx.closePath();
  };
  // รัศมีแสงรอบรอยแยก (บวกสี)
  ctx.globalCompositeOperation = "lighter";
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, Math.max(14, len * 0.5));
  halo.addColorStop(0, "rgba(160,110,255," + (0.35 * open).toFixed(3) + ")"); halo.addColorStop(1, "rgba(60,20,160,0)");
  ctx.fillStyle = halo; ctx.fillRect(-len * 0.5, -len * 0.5, len, len);
  ctx.globalCompositeOperation = "source-over";
  // ภายใน = ห้วงอวกาศ
  ctx.save();
  path(); ctx.clip();
  ctx.fillStyle = "#04010f"; ctx.fillRect(-len, -len, len * 2, len * 2);
  const neb = ctx.createRadialGradient(maxW * 0.2, -len * 0.08, 1, 0, 0, Math.max(10, maxW * 2.6));
  neb.addColorStop(0, "rgba(120,235,255,0.75)"); neb.addColorStop(0.35, "rgba(150,90,255,0.65)"); neb.addColorStop(0.75, "rgba(70,20,150,0.35)"); neb.addColorStop(1, "rgba(5,0,15,0)");
  ctx.fillStyle = neb; ctx.fillRect(-len, -len, len * 2, len * 2);
  const tw = performance.now() / 260;
  ctx.fillStyle = "#fff";
  for (let k = 0; k < 14; k++) { // ดาวในห้วงมิติ
    const sx = (tearRnd(seed, 100 + k) - 0.5) * maxW * 1.8, sy = (tearRnd(seed, 130 + k) - 0.5) * len * 0.8;
    ctx.globalAlpha = alpha * (0.45 + 0.55 * Math.sin(tw + k * 1.7));
    ctx.fillRect(sx, sy, 1.6, 1.6);
  }
  ctx.globalAlpha = alpha;
  const core = ctx.createLinearGradient(-maxW * 0.5, 0, maxW * 0.5, 0); // แกนสว่างตรงกลางรอย
  core.addColorStop(0, "rgba(255,255,255,0)"); core.addColorStop(0.5, "rgba(235,225,255," + (0.55 * open).toFixed(3) + ")"); core.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = core; ctx.fillRect(-maxW * 0.5, -half, maxW, len);
  ctx.restore();
  // ขอบเรืองแสง
  ctx.lineJoin = "miter"; ctx.miterLimit = 3;
  ctx.globalCompositeOperation = "lighter";
  ctx.shadowColor = "#8a5cff"; ctx.shadowBlur = 26;
  ctx.lineWidth = 6; ctx.strokeStyle = "rgba(140,90,255,0.5)"; path(); ctx.stroke();
  ctx.shadowBlur = 12; ctx.shadowColor = "#6fe8ff";
  ctx.lineWidth = 2.2; ctx.strokeStyle = "rgba(120,230,255,0.75)"; path(); ctx.stroke();
  ctx.globalCompositeOperation = "source-over"; ctx.shadowBlur = 0;
  ctx.lineWidth = 1.3; ctx.strokeStyle = "#fff"; path(); ctx.stroke();
  // รอยร้าวแตกจากปลาย + เศษกระจกมิติกระเด็น
  ctx.lineWidth = 1.2; ctx.strokeStyle = "rgba(240,230,255,0.85)";
  for (const dir of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(0, dir * half);
    let cx = 0, cy = dir * half;
    for (let k = 1; k <= 4; k++) { cx += (tearRnd(seed, 80 + k * dir) - 0.5) * len * 0.15; cy += dir * len * 0.06 * open; ctx.lineTo(cx, cy); }
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(225,205,255,0.9)";
  for (let k = 0; k < 6; k++) {
    const side = k % 2 ? 1 : -1, sy = (tearRnd(seed, 160 + k) - 0.5) * len * 0.7;
    const sx = side * (maxW * 0.9 + (1 - open + 0.2) * len * 0.12 * (0.5 + tearRnd(seed, 190 + k)));
    ctx.beginPath(); ctx.moveTo(sx, sy - 3); ctx.lineTo(sx + side * 7, sy); ctx.lineTo(sx, sy + 3); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// รอยปาดมิติแนวยาว (สกิลหมุนตรีศูลปาดมิติ): รอยฉีกยาวต่อเนื่องจากตัวถึงปลายระยะ เปิดพุ่งออกไปก่อนแล้วค่อยหุบ มีคลื่นกระแทกรูปพระจันทร์เสี้ยว
function drawRiftSlash(t, k) {
  const N = 26, ca = Math.cos(t.ang), sa = Math.sin(t.ang), nx = -sa, ny = ca;
  const grow = Math.min(1, k / 0.14); // ปลายรอยพุ่งออกไป
  const open = k < 0.2 ? k / 0.2 : 1 - Math.pow((k - 0.2) / 0.8, 1.5);
  if (open <= 0.01) return;
  const maxW = 30 * open, alpha = Math.min(1, 1.5 * (1 - k * k));
  const C = [], Lp = [], Rp = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N; if (u > grow) break;
    const d = u * t.reach;
    const off = (tearRnd(t.seed, i) - 0.5) * 16 * Math.sin(Math.PI * u) + Math.sin(u * 9 + t.seed) * 5; // เส้นกลางสั่นเป็นฟ้าผ่า
    const cx = t.x + ca * d + nx * off, cy = t.y + sa * d + ny * off;
    const env = Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.02)), 0.55) * maxW * (u < 0.1 ? u / 0.1 : 1);
    const zl = 0.5 + 0.9 * tearRnd(t.seed, i + 50), zr = 0.5 + 0.9 * tearRnd(t.seed, i + 90);
    C.push([cx, cy]); Lp.push([cx + nx * env * zl, cy + ny * env * zl]); Rp.push([cx - nx * env * zr, cy - ny * env * zr]);
  }
  if (C.length < 2) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const path = () => {
    ctx.beginPath(); ctx.moveTo(C[0][0], C[0][1]);
    for (const q of Lp) ctx.lineTo(q[0], q[1]);
    ctx.lineTo(C[C.length - 1][0], C[C.length - 1][1]);
    for (let i = Rp.length - 1; i >= 0; i--) ctx.lineTo(Rp[i][0], Rp[i][1]);
    ctx.closePath();
  };
  // คลื่นกระแทกเสี้ยวพระจันทร์ + รัศมีแสงตลอดแนว
  ctx.globalCompositeOperation = "lighter";
  const halfArc = (t.arc * Math.PI) / 360;
  ctx.lineCap = "round";
  for (let j = 0; j < 3; j++) {
    const rr = t.reach * (0.35 + 0.65 * Math.min(1, k * 2.2)) - j * 14;
    if (rr <= 0) continue;
    ctx.globalAlpha = alpha * (0.5 - j * 0.14) * (1 - k);
    ctx.strokeStyle = j ? "#8a5cff" : "#eafcff"; ctx.lineWidth = 5 - j * 1.4; ctx.shadowColor = "#8a5cff"; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(t.x, t.y, rr, t.ang - halfArc, t.ang + halfArc); ctx.stroke();
  }
  ctx.shadowBlur = 0; ctx.globalAlpha = alpha;
  const beam = ctx.createLinearGradient(t.x, t.y, t.x + ca * t.reach, t.y + sa * t.reach);
  beam.addColorStop(0, "rgba(255,255,255,0.0)"); beam.addColorStop(0.2, "rgba(170,120,255,0.45)"); beam.addColorStop(1, "rgba(100,230,255,0)");
  ctx.strokeStyle = beam; ctx.lineWidth = maxW * 2.6; ctx.beginPath(); ctx.moveTo(C[0][0], C[0][1]); ctx.lineTo(C[C.length - 1][0], C[C.length - 1][1]); ctx.stroke();
  ctx.globalCompositeOperation = "source-over";
  // ภายใน = ห้วงอวกาศ มีเนบิวลาไหลตามแนวรอย
  ctx.save();
  path(); ctx.clip();
  ctx.fillStyle = "#04010f"; ctx.fillRect(t.x - t.reach, t.y - t.reach, t.reach * 2 + 60, t.reach * 2 + 60);
  const tx = t.x + ca * t.reach * 0.5, ty = t.y + sa * t.reach * 0.5;
  const g = ctx.createLinearGradient(tx - nx * maxW, ty - ny * maxW, tx + nx * maxW, ty + ny * maxW);
  g.addColorStop(0, "rgba(90,40,200,0.9)"); g.addColorStop(0.5, "rgba(130,235,255,0.95)"); g.addColorStop(1, "rgba(150,70,255,0.9)");
  ctx.globalAlpha = alpha * 0.85; ctx.fillStyle = g; ctx.fillRect(t.x - t.reach, t.y - t.reach, t.reach * 2 + 60, t.reach * 2 + 60);
  ctx.globalAlpha = alpha; ctx.fillStyle = "#fff";
  const tw = performance.now() / 200;
  for (let q = 0; q < 34; q++) {
    const u = tearRnd(t.seed, 200 + q) * grow, v = (tearRnd(t.seed, 240 + q) - 0.5) * maxW * 1.6;
    ctx.globalAlpha = alpha * (0.4 + 0.6 * Math.sin(tw + q));
    ctx.fillRect(t.x + ca * u * t.reach + nx * v, t.y + sa * u * t.reach + ny * v, 2, 2);
  }
  ctx.restore();
  // เส้นแกนขาวร้อน + ขอบเรืองแสงสองชั้น
  ctx.globalAlpha = alpha;
  ctx.lineJoin = "miter"; ctx.miterLimit = 3;
  ctx.globalCompositeOperation = "lighter";
  ctx.shadowColor = "#8a5cff"; ctx.shadowBlur = 30; ctx.lineWidth = 8; ctx.strokeStyle = "rgba(140,90,255,0.55)"; path(); ctx.stroke();
  ctx.shadowColor = "#6fe8ff"; ctx.shadowBlur = 14; ctx.lineWidth = 2.6; ctx.strokeStyle = "rgba(130,235,255,0.85)"; path(); ctx.stroke();
  ctx.globalCompositeOperation = "source-over"; ctx.shadowBlur = 0;
  ctx.lineWidth = 1.4; ctx.strokeStyle = "#fff"; path(); ctx.stroke();
  ctx.lineWidth = 2.4 * open + 0.6; ctx.strokeStyle = "rgba(255,255,255,0.95)"; // เส้นกลางสว่างจ้า
  ctx.beginPath(); ctx.moveTo(C[0][0], C[0][1]); for (const q of C) ctx.lineTo(q[0], q[1]); ctx.stroke();
  // รอยร้าวแตกแขนงออกด้านข้าง
  ctx.lineWidth = 1.2; ctx.strokeStyle = "rgba(240,230,255,0.8)";
  for (let q = 0; q < 7; q++) {
    const idx = 2 + Math.floor(tearRnd(t.seed, 300 + q) * (C.length - 3)); if (!C[idx]) continue;
    const side = q % 2 ? 1 : -1, ln = (22 + 34 * tearRnd(t.seed, 330 + q)) * open;
    const a = t.ang + side * (0.9 + tearRnd(t.seed, 360 + q) * 0.5);
    ctx.beginPath(); ctx.moveTo(C[idx][0], C[idx][1]);
    ctx.lineTo(C[idx][0] + Math.cos(a) * ln * 0.55, C[idx][1] + Math.sin(a) * ln * 0.55);
    ctx.lineTo(C[idx][0] + Math.cos(a + side * 0.4) * ln, C[idx][1] + Math.sin(a + side * 0.4) * ln); ctx.stroke();
  }
  ctx.restore();
}

// วงเวทมิติหมุน (ตอนหมุนตรีศูล): วงซ้อนสองชั้น มีขีด/สามเหลี่ยมรูนหมุนสวนทางกัน
function drawRiftCircle(t, k) {
  const env = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
  const R = t.len * (0.8 + 0.2 * Math.min(1, k * 4)), now = performance.now() / 1000;
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.85 * env;
  ctx.shadowColor = "#8a5cff"; ctx.shadowBlur = 16;
  ctx.strokeStyle = "#b9a0ff"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#7fe9ff"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, 0, R * 0.72, 0, Math.PI * 2); ctx.stroke();
  ctx.save(); ctx.rotate(now * 2.2);
  ctx.strokeStyle = "#eafcff"; ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, l = i % 3 === 0 ? 12 : 6; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R, Math.sin(a) * R); ctx.lineTo(Math.cos(a) * (R - l), Math.sin(a) * (R - l)); ctx.stroke(); }
  ctx.restore();
  ctx.save(); ctx.rotate(-now * 3.1);
  ctx.fillStyle = "#c9b3ff";
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, r0 = R * 0.72; ctx.beginPath(); ctx.moveTo(Math.cos(a) * (r0 + 9), Math.sin(a) * (r0 + 9)); ctx.lineTo(Math.cos(a + 0.12) * (r0 - 2), Math.sin(a + 0.12) * (r0 - 2)); ctx.lineTo(Math.cos(a - 0.12) * (r0 - 2), Math.sin(a - 0.12) * (r0 - 2)); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  ctx.restore();
}

// เส้นพุ่ง (ตอนพุ่งแทง): เส้นแสงยาวตามหลังตัว + แฟลชที่จุดเริ่ม
function drawRiftStreak(t, k) {
  const ca = Math.cos(t.ang), sa = Math.sin(t.ang), a = 1 - k;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  for (let i = -3; i <= 3; i++) {
    const off = i * 7, ln = t.len * (0.55 + 0.45 * tearRnd(t.seed, i + 5)) * (0.6 + 0.4 * k);
    const x0 = t.x - sa * off - ca * 10, y0 = t.y + ca * off - sa * 10;
    const g = ctx.createLinearGradient(x0, y0, x0 - ca * ln, y0 - sa * ln);
    g.addColorStop(0, "rgba(235,250,255," + (0.8 * a).toFixed(3) + ")"); g.addColorStop(1, "rgba(130,90,255,0)");
    ctx.strokeStyle = g; ctx.lineWidth = i === 0 ? 3.5 : 1.8;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 - ca * ln, y0 - sa * ln); ctx.stroke();
  }
  const fl = ctx.createRadialGradient(t.x, t.y, 1, t.x, t.y, 60 * (1 - k * 0.5));
  fl.addColorStop(0, "rgba(255,255,255," + (0.8 * a).toFixed(3) + ")"); fl.addColorStop(1, "rgba(120,80,255,0)");
  ctx.fillStyle = fl; ctx.fillRect(t.x - 70, t.y - 70, 140, 140);
  ctx.restore();
}

function drawTears() {
  const now = performance.now();
  for (let i = tears.length - 1; i >= 0; i--) {
    const t = tears[i], k = (now - t.t0) / t.life;
    if (k >= 1) { tears.splice(i, 1); continue; }
    if (t.slash) { drawRiftSlash(t, k); continue; }
    if (t.circle) { drawRiftCircle(t, k); continue; }
    if (t.streak) { drawRiftStreak(t, k); continue; }
    if (t.ring) { // คลื่นกระแทกวงกลม
      ctx.save();
      ctx.globalAlpha = 0.7 * (1 - k);
      ctx.strokeStyle = "#cdb6ff"; ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.shadowColor = "#9b6bff"; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(t.x, t.y, t.len * Math.sqrt(k), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      continue;
    }
    // เปิดเร็ว (0-30%) ค้างแล้วหุบ
    const open = k < 0.3 ? k / 0.3 : 1 - Math.pow((k - 0.3) / 0.7, 1.6);
    drawTearShape(t.x, t.y, t.rot, t.len, open, t.seed, Math.min(1, 1.4 * (1 - k * k)));
  }
}

// Dimensional Trident ที่ถือในมือ: ปกติหมุนรอบตัว / ตอนเริ่มปาจะ "ง้าง" ดึงถอยหลังยกขึ้นพร้อมพลังม่วงรวมที่ปลาย
function drawTrident(f) {
  const wp = f.weapon;
  const s0 = f.r * (wp.startRatio || 0.5);
  const reach = f.r + wp.length;
  const hot = f.weaponCd > (wp.hitCooldown || 0.4) - 0.12;
  const t = performance.now() / 1000;
  const c = f.cast && f.cast.sk && f.cast.sk.warp ? f.cast : null;
  let ang = f.weaponAng, pull = 0, k = 0;
  const rp = f.riftPose || null; // สกิลหมุนตรีศูลปาดมิติ: ตรีศูลลอยอิสระ หมุนรอบจุดกึ่งกลางของตัวมันเอง / ง้างหลัง / พุ่งแทง
  if (c) { // ง้างหอก: หันไปทางเป้า ถอยหลังเข้าหาตัว ยกปลายขึ้นเล็กน้อย
    const foe = battle && battle._target ? battle._target(f) : null;
    const aim = foe ? Math.atan2(foe.y - f.y, foe.x - f.x) : ang;
    k = Math.min(1, c.t / Math.max(0.05, c.sk.fireDelay || 0.25));
    const e = k * k * (3 - 2 * k);
    let d = aim - ang; d = Math.atan2(Math.sin(d), Math.cos(d));
    ang = ang + d * Math.min(1, e * 2.2) - 0.45 * e * (foe && foe.x < f.x ? -1 : 1);
    pull = e * 46;
  }
  ctx.save();
  if (rp) {
    k = rp.k;
    ctx.translate(rp.cx, rp.cy);
    ctx.rotate(rp.ang);
    ctx.translate(-(rp.tail + rp.len / 2), 0); // จุดกึ่งกลางตรีศูลอยู่ที่ (cx, cy)
    if (rp.phase === "spin") { // รอยหมุน: หางแสงโค้งไล่จางตามหลังปลายหัว/ปลายหางตรีศูล + วงจาง
      ctx.save(); ctx.translate(rp.tail + rp.len / 2, 0); ctx.rotate(-rp.ang);
      const dr = rp.dir || 1, Rr = rp.len / 2;
      ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
      for (let j = 0; j < 14; j++) {
        const a1 = rp.ang - dr * j * 0.13, a2 = rp.ang - dr * (j + 1) * 0.13, al = 0.65 * (1 - j / 14);
        for (const off of [0, Math.PI]) {
          ctx.strokeStyle = (j < 3 ? "rgba(235,250,255," : "rgba(150,100,255,") + al.toFixed(3) + ")";
          ctx.lineWidth = 7 * (1 - j / 16); ctx.shadowColor = "#8a5cff"; ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.arc(0, 0, Rr * (off ? 0.55 : 0.92), a1 + off, a2 + off, dr > 0); ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = "source-over"; ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(190,150,255,0.25)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, Rr, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (rp.phase === "thrust") { // เส้นความเร็ว + ลำแสงรอยฉีกที่ปลายหัวตอนแทง
      ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
      for (const yy of [-14, -7, 0, 7, 14]) { const g = ctx.createLinearGradient(rp.tail - 150, 0, rp.tail - 10, 0); g.addColorStop(0, "rgba(130,90,255,0)"); g.addColorStop(1, "rgba(235,250,255,0.75)"); ctx.strokeStyle = g; ctx.lineWidth = yy ? 1.6 : 3.4; ctx.beginPath(); ctx.moveTo(rp.tail - 150, yy); ctx.lineTo(rp.tail - 10, yy); ctx.stroke(); }
      const hg = ctx.createRadialGradient(rp.tail + rp.len, 0, 2, rp.tail + rp.len, 0, 46);
      hg.addColorStop(0, "rgba(255,255,255,0.95)"); hg.addColorStop(0.4, "rgba(140,230,255,0.5)"); hg.addColorStop(1, "rgba(120,80,255,0)");
      ctx.fillStyle = hg; ctx.fillRect(rp.tail + rp.len - 50, -50, 100, 100);
      ctx.globalCompositeOperation = "source-over";
    }
  } else {
    ctx.translate(f.x, f.y);
    ctx.rotate(ang);
    ctx.translate(-pull, 0);
  }
  ctx.shadowColor = hot || c || rp ? "#ffffff" : "#9b6bff";
  ctx.shadowBlur = hot ? 20 : 10 + 16 * k;
  ctx.strokeStyle = "#2b1b4d"; ctx.lineWidth = 6; ctx.lineCap = "round"; // ด้าม
  ctx.beginPath(); ctx.moveTo(s0 - 6, 0); ctx.lineTo(reach - 18, 0); ctx.stroke();
  ctx.strokeStyle = "#b99cff"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(s0, 0); ctx.lineTo(reach - 18, 0); ctx.stroke();
  ctx.fillStyle = "#cdb6ff"; ctx.strokeStyle = "#e9ddff"; ctx.lineWidth = 2; // หัวสามง่าม
  const bx = reach - 20;
  ctx.beginPath(); ctx.moveTo(bx, -12); ctx.quadraticCurveTo(bx + 8, -14, bx + 6, 0); ctx.quadraticCurveTo(bx + 8, 14, bx, 12); ctx.stroke();
  for (const y of [-12, 0, 12]) {
    ctx.beginPath(); ctx.moveTo(bx, y - 3); ctx.lineTo(reach + 8 + (y === 0 ? 8 : 0), y); ctx.lineTo(bx, y + 3); ctx.closePath(); ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(190,150,255," + (0.35 + 0.25 * Math.sin(t * 8)).toFixed(2) + ")"; // รอยแยกมิติที่ปลาย
  ctx.beginPath(); ctx.arc(reach + 10, 0, 5 + 10 * k, 0, Math.PI * 2); ctx.fill();
  if (c || (rp && rp.phase === "wind")) { // พลังรวมที่ปลายหอก: วงแสงหมุน + ประกายถูกดูดเข้า
    ctx.globalAlpha = 0.4 + 0.6 * k;
    ctx.strokeStyle = "#e9ddff"; ctx.lineWidth = 2.5; ctx.shadowColor = "#9b6bff"; ctx.shadowBlur = 18;
    for (let j = 0; j < 3; j++) { const a = t * 9 + (j * Math.PI * 2) / 3; ctx.beginPath(); ctx.arc(reach + 10, 0, 16 + 10 * (1 - k), a, a + 1.2); ctx.stroke(); }
    ctx.fillStyle = "#fff";
    for (let j = 0; j < 6; j++) {
      const ph = (t * 3 + j / 6) % 1, ra = (1 - ph) * 40 * (1.2 - 0.5 * k), a2 = j * 1.047 + t * 2;
      ctx.globalAlpha = 0.8 * ph; ctx.fillRect(reach + 10 + Math.cos(a2) * ra - 1.5, Math.sin(a2) * ra - 1.5, 3, 3);
    }
  }
  ctx.restore();
}

// ตรีศูลที่ถูกปา: ขนาดเท่ากับตอนถือ (ยาว ~130px) บินพร้อมรอยแยกมิติเป็นหาง และทิ้งรอยฉีกเป็นระยะตามทาง
function drawTridentProj(p) {
  const a = Math.atan2(p.dy, p.dx);
  const t = performance.now() / 1000;
  if (!p._tx || Math.hypot(p.x - p._tx, p.y - p._ty) > 80) { // ทิ้งรอยฉีกเล็กๆ ขวางทางบิน
    if (p._tx !== undefined) addTear(p.x, p.y, a + Math.PI / 2, 46, 0.35);
    p._tx = p.x; p._ty = p.y;
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(a);
  ctx.scale(1.9, 1.9);
  for (let k = 0; k < 7; k++) { // หางมิติเรืองแสง
    ctx.globalAlpha = 0.5 * (1 - k / 7);
    ctx.fillStyle = k % 2 ? "#7a4dff" : "#d9c7ff";
    ctx.beginPath(); ctx.ellipse(-24 - k * 14, 0, 14 - k, 5 + Math.sin(t * 20 + k) * 2, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.shadowColor = "#9b6bff"; ctx.shadowBlur = 16;
  ctx.strokeStyle = "#b99cff"; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(10, 0); ctx.stroke();
  ctx.fillStyle = "#ece2ff"; ctx.strokeStyle = "#ece2ff"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(6, -11); ctx.quadraticCurveTo(14, -12, 12, 0); ctx.quadraticCurveTo(14, 12, 6, 11); ctx.stroke();
  for (const y of [-11, 0, 11]) { ctx.beginPath(); ctx.moveTo(6, y - 3); ctx.lineTo(26 + (y === 0 ? 8 : 0), y); ctx.lineTo(6, y + 3); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

// โล่ iframe ของ FuNx (Prime) ตอนตรีศูลอยู่นอกมือ: ฟองม่วงหมุนเป็นเกลียว
function drawTridentShield(f) {
  const t = performance.now() / 1000;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.globalAlpha = 0.22 + 0.08 * Math.sin(t * 10);
  ctx.fillStyle = "#9b6bff";
  ctx.beginPath(); ctx.arc(0, 0, f.r + 12, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = "#e9ddff"; ctx.lineWidth = 3; ctx.shadowColor = "#9b6bff"; ctx.shadowBlur = 14;
  for (let k = 0; k < 3; k++) { const a = t * 4 + (k * Math.PI * 2) / 3; ctx.beginPath(); ctx.arc(0, 0, f.r + 12, a, a + 1.4); ctx.stroke(); }
  ctx.restore();
}

// หอกวาร์ป: ช่วงเตรียมมีรอยแยกมิติเปิดออกแล้วหอกค่อยโผล่ออกมาจากรอยแยก ช่วงพุ่งมีหาง ช่วงหายเข้ากำแพงจะมีรอยแยกเปิดที่ขอบ
function drawWarpSpear(s) {
  const tele = s.phase === "tele";
  const wait = s.phase === "wait";
  const t = performance.now() / 1000;
  const T = s.warp ? s.warp.tele : 0.3;
  const k = tele ? Math.min(1, s.t / T) : 1;
  if (tele) drawTearShape(s.x, s.y, s.ang + Math.PI / 2, 120, Math.min(1, k * 1.6), (s.x * 7.3 + s.y * 3.1) | 0, 0.95); // รอยแยกที่หอกจะโผล่ออกมา
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.ang);
  if (tele) ctx.translate(-(1 - k) * 50, 0); // หอกค่อยๆ เลื่อนออกมาจากรอยแยก
  ctx.scale(2, 2);
  if (!tele && !wait) for (let j = 1; j <= 5; j++) { ctx.globalAlpha = 0.4 * (1 - j / 6); ctx.fillStyle = j % 2 ? "#7a4dff" : "#d9c7ff"; ctx.beginPath(); ctx.ellipse(-26 - j * 11, 0, 12 - j, 4, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = tele ? 0.2 + 0.8 * k : 1;
  ctx.shadowColor = "#9b6bff"; ctx.shadowBlur = 12;
  ctx.strokeStyle = "#b99cff"; ctx.lineWidth = 3; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(8, 0); ctx.stroke();
  ctx.fillStyle = "#ece2ff"; ctx.strokeStyle = "#ece2ff"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(5, -9); ctx.quadraticCurveTo(12, -10, 10, 0); ctx.quadraticCurveTo(12, 10, 5, 9); ctx.stroke();
  for (const y of [-9, 0, 9]) { ctx.beginPath(); ctx.moveTo(5, y - 2.5); ctx.lineTo(22 + (y === 0 ? 7 : 0), y); ctx.lineTo(5, y + 2.5); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

// ---------- Yamin: วิญญาณอดีตคนรักของ FuNx Prime ----------
// ภาพ: ใส่ assets/characters/funxprime/yamin.png ทับได้ (หันขวา) ถ้าไม่มีไฟล์ วาดเงาวิญญาณสีชมพูด้วยโค้ด
// ตัวเธอ "ถูกลบ" จากทุกจักรวาล: ร่างกะพริบ ถูกตัดเป็นแถบหายไปทีละช่วง และสลายเป็นเม็ดพิกเซลลอยขึ้น
// ภาพหลายท่า (ไม่บังคับ ไม่มีไฟล์ท่าไหนก็ใช้ท่า idle แทน ไม่มี idle ก็วาดด้วยโค้ด):
//   yamin.png = ท่าปกติ / yamin_cast.png = ท่ากำลังเสกกล่อง (ยื่นมือ) / yamin_fade.png = ท่ากำลังเลือนหาย (ครึ่งวินาทีสุดท้าย และตอนปกป้อง FuNx)
const yaminFrames = {};
for (const [k, file] of [["idle", "yamin.png"], ["cast", "yamin_cast.png"], ["fade", "yamin_fade.png"]]) {
  const o = { img: new Image(), ok: false };
  o.img.onload = () => { o.ok = true; };
  o.img.src = "assets/characters/funxprime/" + file;
  yaminFrames[k] = o;
}
function yaminFrameFor(s) {
  const sk = s.sk || {};
  let want = "idle";
  if (s.t >= s.life - 0.5) want = "fade";
  else if (!s.guard && s.boxes < (sk.count || 3) + 1 && s.t >= (sk.fireDelay || 0) - 0.2 && s.t < (sk.fireDelay || 0) + (sk.count || 3) * (sk.interval || 0.3) + 0.25) want = "cast";
  const f = yaminFrames[want];
  return f && f.ok ? f.img : yaminFrames.idle.ok ? yaminFrames.idle.img : null;
}

function drawYamin(s) {
  const t = performance.now() / 1000;
  const k = Math.min(1, s.t / 0.4, Math.max(0, (s.life - s.t) / 0.5)); // ค่อยๆ ปรากฏ แล้วถูกลบเลือนหาย
  if (k <= 0) return;
  const R = 46; // ขนาดตัว (ใกล้เคียงตัวละครทั่วไป)
  const face = -s.side; // หันเข้าหา FuNx
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.globalAlpha = 0.78 * k * (0.85 + 0.15 * Math.sin(t * 17)); // กะพริบ
  ctx.shadowColor = s.sk.color || "#7dffd0"; ctx.shadowBlur = 24;
  // แถบที่ถูก "ลบ" (clip ตัดออกเป็นช่วงๆ ขยับขึ้นลงตามเวลา)
  const gaps = [];
  for (let i = 0; i < 3; i++) {
    const gy = -R * 1.2 + ((t * (0.55 + i * 0.23) + i * 0.37) % 1) * R * 3.2;
    gaps.push([gy, 3 + i * 2]);
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(-R * 2, -R * 1.8, R * 4, R * 4.2);
  for (const [gy, gh] of gaps) ctx.rect(-R * 2, gy, R * 4, gh);
  ctx.clip("evenodd");
  const yimg = yaminFrameFor(s);
  if (yimg) {
    ctx.scale(face, 1);
    const h = R * 2.6, w = h * (yimg.width / yimg.height || 0.6);
    ctx.drawImage(yimg, -w / 2, -h * 0.55, w, h);
  } else {
    ctx.scale(face, 1);
    const sway = Math.sin(t * 2.4) * 4;
    // ชายกระโปรง/หางวิญญาณ ค่อยๆ จางลงเป็นเส้นด้านล่าง
    const g = ctx.createLinearGradient(0, -R * 0.2, 0, R * 1.7);
    g.addColorStop(0, "rgba(200,255,236,0.95)");
    g.addColorStop(1, "rgba(125,255,208,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-R * 0.42, -R * 0.1);
    ctx.quadraticCurveTo(-R * 0.75 + sway, R * 0.9, -R * 0.3 + sway * 1.5, R * 1.7);
    ctx.lineTo(R * 0.3 + sway * 1.5, R * 1.7);
    ctx.quadraticCurveTo(R * 0.75 + sway, R * 0.9, R * 0.42, -R * 0.1);
    ctx.closePath(); ctx.fill();
    // ผมยาวปลิว
    ctx.fillStyle = "rgba(38,150,128,0.92)";
    ctx.beginPath();
    ctx.moveTo(-R * 0.4, -R * 0.78);
    ctx.quadraticCurveTo(-R * 0.62, -R * 1.2, 0, -R * 1.18);
    ctx.quadraticCurveTo(R * 0.62, -R * 1.2, R * 0.4, -R * 0.78);
    ctx.quadraticCurveTo(R * 0.52 - sway, R * 0.2, R * 0.2 - sway * 1.4, R * 0.78);
    ctx.quadraticCurveTo(0, R * 0.2, -R * 0.2 + sway * 0.5, R * 0.78);
    ctx.quadraticCurveTo(-R * 0.55 + sway, R * 0.2, -R * 0.4, -R * 0.78);
    ctx.closePath(); ctx.fill();
    // หัว + หน้า (ตาเศร้าหลับครึ่งหนึ่ง น้ำตาหยด)
    ctx.fillStyle = "#e6fff6";
    ctx.beginPath(); ctx.arc(0, -R * 0.62, R * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff5fb8"; ctx.shadowColor = "#ff5fb8"; ctx.shadowBlur = 8; // ตาสีชมพู
    ctx.beginPath(); ctx.ellipse(-R * 0.13, -R * 0.62, R * 0.07, R * 0.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(R * 0.13, -R * 0.62, R * 0.07, R * 0.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowColor = s.sk.color || "#7dffd0"; ctx.shadowBlur = 24;
    ctx.fillStyle = "#8fd8ff";
    ctx.beginPath(); ctx.ellipse(R * 0.15, -R * 0.45 + ((t * 0.9) % 1) * R * 0.5, 2.2, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    // แขนยื่นออกไปทางศัตรู (เสกกล่อง)
    ctx.strokeStyle = "rgba(220,255,242,0.95)"; ctx.lineWidth = R * 0.14;
    ctx.beginPath(); ctx.moveTo(R * 0.12, -R * 0.1); ctx.quadraticCurveTo(R * 0.5, -R * 0.35, R * 0.78, -R * 0.2 + Math.sin(t * 5) * 3); ctx.stroke();
    // หัวใจที่ร้าวกลางอก
    ctx.fillStyle = "#ff5aa8";
    ctx.beginPath();
    ctx.moveTo(0, R * 0.34); ctx.bezierCurveTo(-R * 0.34, R * 0.04, -R * 0.1, -R * 0.14, 0, R * 0.06); ctx.bezierCurveTo(R * 0.1, -R * 0.14, R * 0.34, R * 0.04, 0, R * 0.34);
    ctx.fill();
    ctx.strokeStyle = "#2a1236"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(R * 0.02, R * 0.04); ctx.lineTo(-R * 0.05, R * 0.14); ctx.lineTo(R * 0.04, R * 0.22); ctx.lineTo(-R * 0.02, R * 0.3); ctx.stroke();
  }
  ctx.restore();
  // เม็ดพิกเซลที่ถูกลบ ลอยขึ้นจากตัว
  ctx.shadowBlur = 0;
  for (let i = 0; i < 9; i++) {
    const ph = (t * 0.7 + i * 0.113) % 1;
    const px = Math.sin(i * 12.9 + 1.7) * R * 0.7, py = R * 0.9 - ph * R * 2.4;
    ctx.globalAlpha = 0.7 * k * (1 - ph);
    ctx.fillStyle = i % 2 ? "#c8ffec" : "#3fe0b0";
    ctx.fillRect(px, py, 4, 4);
  }
  ctx.restore();
}

// กล่องผนึกสกิล: กล่องม่วงเข้มมีโซ่ไขว้และแม่กุญแจชมพู ลอยหมุนวนรอบ Yamin แล้วพุ่งหาศัตรู
function drawSealBox(b) {
  const t = performance.now() / 1000;
  const r = b.r;
  const fly = b.phase === "fly" || b.phase === "return";
  ctx.save();
  if (fly) { // หางแสงตามหลัง
    for (let j = 1; j <= 5; j++) {
      ctx.globalAlpha = 0.35 * (1 - j / 6);
      ctx.fillStyle = j % 2 ? "#7dffd0" : "#c8ffec";
      ctx.beginPath(); ctx.arc(b.x - Math.cos(b.ang) * j * 14, b.y - Math.sin(b.ang) * j * 14, r * (1 - j * 0.12), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = b.phase === "conjure" ? Math.min(1, 0.3 + b.t * 3) : 1;
  ctx.translate(b.x, b.y);
  ctx.rotate(b.phase === "conjure" ? b.a : Math.sin(t * 8 + b.x * 0.01) * 0.25 + b.ang * 0.2);
  const sc = b.phase === "conjure" ? Math.min(1, 0.4 + b.t * 2.4) : 1;
  ctx.scale(sc, sc);
  ctx.shadowColor = "#7dffd0"; ctx.shadowBlur = 16;
  ctx.fillStyle = "#0f3a33";
  ctx.strokeStyle = "#7dffd0"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(-r, -r, r * 2, r * 2, r * 0.22); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  // โซ่ไขว้
  ctx.strokeStyle = "#dffff3"; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-r, -r); ctx.lineTo(r, r); ctx.moveTo(r, -r); ctx.lineTo(-r, r); ctx.stroke();
  ctx.setLineDash([3, 3]); ctx.strokeStyle = "#3fe0b0";
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke();
  ctx.setLineDash([]);
  // แม่กุญแจ
  ctx.fillStyle = "#7dffd0";
  ctx.beginPath(); ctx.roundRect(-r * 0.32, -r * 0.1, r * 0.64, r * 0.5, 3); ctx.fill();
  ctx.strokeStyle = "#7dffd0"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 0.22, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = "#0f3a33";
  ctx.beginPath(); ctx.arc(0, r * 0.12, r * 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ff5fb8"; ctx.beginPath(); ctx.arc(0, r * 0.12, r * 0.04, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ตัวที่ถูกผนึกสกิล: กล่องล็อกลอยเหนือหัวตลอดเวลาที่ถูกใบ้
function drawLockedMark(f) {
  const t = performance.now() / 1000;
  ctx.save();
  ctx.translate(f.x, f.y - f.r - 62 + Math.sin(t * 4) * 3);
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = "#0f3a33"; ctx.strokeStyle = "#7dffd0"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-11, -11, 22, 22, 4); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = "#dffff3"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-11, -11); ctx.lineTo(11, 11); ctx.moveTo(11, -11); ctx.lineTo(-11, 11); ctx.stroke();
  ctx.fillStyle = "#7dffd0"; ctx.fillRect(-4, -1, 8, 7);
  ctx.strokeStyle = "#7dffd0"; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, -1, 3.2, Math.PI, 0); ctx.stroke();
  ctx.restore();
}

// ที่ปั๊มชักโครก (กระสุนของ Plungerman): หมุนติ้วตามทิศที่บิน ด้ามไม้ + ถ้วยยางแดง
function drawPlunger(p) {
  const a = Math.atan2(p.dy, p.dx) + (p.age || performance.now() / 1000) * 14;
  const s = Math.max(0.7, (p.r || 18) / 18);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(s, s);
  ctx.rotate(a);
  ctx.lineCap = "round";
  ctx.strokeStyle = "#1a1a1e"; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(6, 0); ctx.stroke();
  ctx.strokeStyle = "#c9955a"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(6, 0); ctx.stroke();
  ctx.beginPath(); // ถ้วยยาง
  ctx.moveTo(6, -14); ctx.quadraticCurveTo(26, -14, 26, 0); ctx.quadraticCurveTo(26, 14, 6, 14); ctx.closePath();
  ctx.fillStyle = "#d63a2f"; ctx.fill();
  ctx.strokeStyle = "#1a1a1e"; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = "#962019"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(6, -14); ctx.lineTo(6, 14); ctx.stroke();
  ctx.restore();
}

// ที่ปั๊มที่ติดอยู่บนตัวศัตรู (ถูกดูดให้ช้าลง)
function drawStuckPlunger(f) {
  const a = Math.min(1, f.plungerT / 0.3);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(f.x + f.r * 0.35, f.y - f.r * 0.15);
  ctx.rotate(-0.5);
  ctx.lineCap = "round";
  ctx.strokeStyle = "#1a1a1e"; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(34, -10); ctx.stroke();
  ctx.strokeStyle = "#c9955a"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(34, -10); ctx.stroke();
  ctx.fillStyle = "#d63a2f"; ctx.strokeStyle = "#1a1a1e"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(4, -13); ctx.quadraticCurveTo(-14, -13, -14, 0); ctx.quadraticCurveTo(-14, 13, 4, 13); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

// ================= เอฟเฟกต์โจมตีของ Illager (Pillager / Vindicator / Ravager / Witch / Evoker / Illusioner) =================
// ระบบเอฟเฟกต์เบาๆ แยกเป็นของตัวเอง: ประกายเรืองแสง (spark) · คลื่นกระแทก (ring) · ฝุ่น (dust) · รอยแตกพื้น (crack)
// · วงเวทรูน (rune) · สายฟ้า (bolt) · แอ่งยา (puddle)  ทุกอย่างวาดแบบ additive ("lighter") ให้เรืองในฉากมืด
let illFx = [];
function illAdd(o) {
  if (o.k === "spark" && illFx.length > 260) return o; // เอฟเฟกต์เยอะแล้ว: ข้ามประกายเล็กๆ กันแลค
  if (illFx.length > 450) illFx.shift();
  o.t = -(o.delay || 0);
  illFx.push(o);
  return o;
}
// ประกาย: ang+spread = พุ่งเป็นกรวยตามทิศ / ไม่ใส่ ang = พุ่งรอบทิศ  g = แรงโน้มถ่วง  streak=false = จุดกลม
function illSparks(x, y, col, n, spd, o) {
  o = o || {};
  const dir = o.ang !== undefined, spread = dir ? (o.spread === undefined ? 0.6 : o.spread) : Math.PI;
  for (let i = 0; i < n; i++) {
    const a = (dir ? o.ang : 0) + (Math.random() * 2 - 1) * spread;
    const s = spd * (0.35 + Math.random() * 0.85);
    illAdd({ k: "spark", x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: o.g || 0, drag: o.drag === undefined ? 3 : o.drag, life: (o.life || 0.35) * (0.6 + Math.random() * 0.7), size: (o.size || 3) * (0.6 + Math.random() * 0.8), col, streak: o.streak !== false, delay: o.delay });
  }
}
function illRing(x, y, r, col, life, lw, o) { illAdd(Object.assign({ k: "ring", x, y, r, col, life: life || 0.4, lw: lw || 4 }, o || {})); }
function illDust(x, y, n, spread, col) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    illAdd({ k: "dust", x: x + Math.cos(a) * 6, y: y + Math.sin(a) * 4, vx: Math.cos(a) * spread * (0.3 + Math.random() * 0.7), vy: Math.sin(a) * spread * 0.5 - 18, r: 6 + Math.random() * 9, col: col || "150,136,108", life: 0.55 + Math.random() * 0.4 });
  }
}
function illCrack(x, y, r, life, col) {
  const segs = [], n = 6 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    let a = (i / n) * Math.PI * 2 + Math.random() * 0.5, px = 0, py = 0;
    const len = r * (0.5 + Math.random() * 0.6);
    for (let s = 0; s < 3; s++) {
      a += (Math.random() - 0.5) * 0.9;
      const sl = len / 3;
      segs.push({ x1: px, y1: py, x2: px + Math.cos(a) * sl, y2: py + Math.sin(a) * sl * 0.7 });
      px += Math.cos(a) * sl; py += Math.sin(a) * sl * 0.7;
    }
  }
  illAdd({ k: "crack", x, y, segs, life: life || 1.1, col: col || "255,236,150" });
}
function illRune(x, y, r, col, life, o) { illAdd(Object.assign({ k: "rune", x, y, r, col, life: life || 0.9, rot: Math.random() * 6.283, spin: 1.6, pts: 5 }, o || {})); }
function illBolt(x1, y1, x2, y2, col, life, jit) {
  const L = Math.hypot(x2 - x1, y2 - y1) || 1, n = Math.max(4, Math.round(L / 26)), nx = -(y2 - y1) / L, ny = (x2 - x1) / L, pts = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, j = i === 0 || i === n ? 0 : (Math.random() - 0.5) * (jit || 36);
    pts.push({ x: x1 + (x2 - x1) * f + nx * j, y: y1 + (y2 - y1) * f + ny * j });
  }
  illAdd({ k: "bolt", pts, col, life: life || 0.3 });
}
// Blitz (Beru): ร่างพุ่งด้วยความเร็วเสียง = ริ้วแสงเรียวยาวจากจุดเดิม -> จุดใหม่ + เส้นความเร็วขนาน + วงคลื่นกระแทกเสียงตรงจุดถึง (ไม่มีสายฟ้า/วงเวทย์)
function illBlitz(x1, y1, x2, y2, r, col) {
  col = col || "255,70,100";
  const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, ang = Math.atan2(uy, ux);
  const lines = [];
  for (let i = 0; i < 7; i++) lines.push({ o: (Math.random() * 2 - 1) * r * 0.9, a: Math.random() * 0.35, b: 0.6 + Math.random() * 0.4 });
  illAdd({ k: "blitz", x1, y1, x2, y2, ux, uy, r, lines, life: 0.3, col });
  illAdd({ k: "blitz", x1, y1, x2, y2, ux, uy, r: r * 0.5, lines: [], life: 0.16, col: "255,255,255", core: true });
  illRing(x1, y1, 55, "255,255,255", 0.14, 3, { flat: 0.9 }); // อากาศแตกตรงจุดออกตัว
  illRing(x2, y2, 150, "255,255,255", 0.32, 4, { flat: 0.55 }); // คลื่นกระแทกเสียงตรงจุดถึง (วงเดียว ไม่ซ้อนเวท)
  illRing(x2, y2, 85, col, 0.24, 6, { flat: 0.55 });
  illSparks(x2, y2, "#ffffff", 12, 520, { ang: ang + Math.PI, spread: 0.35, life: 0.22, size: 2.6, drag: 5 }); // ลมตีกลับย้อนทิศพุ่ง
  illDust(x2, y2, 4, 150, "210,200,200");
}
function illPuddle(x, y, r, col, life) {
  const bubbles = [];
  for (let i = 0; i < 9; i++) bubbles.push({ a: Math.random() * 6.283, d: Math.random() * r * 0.8, ph: Math.random(), sz: 2 + Math.random() * 4 });
  illAdd({ k: "puddle", x, y, r, col, life: life || 1.6, bubbles });
}

function drawIllagerFx(dt) {
  if (!illFx.length) return;
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const e of illFx) {
    e.t += dt;
    if (e.t < 0) continue;
    const k = Math.min(1, e.t / e.life), inv = 1 - k;
    ctx.shadowBlur = 0;
    if (e.k === "spark") {
      const dd = Math.exp(-e.drag * dt);
      e.vx *= dd; e.vy = e.vy * dd + e.g * dt;
      e.x += e.vx * dt; e.y += e.vy * dt;
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.min(1, inv * 1.5);
      if (e.streak) {
        ctx.strokeStyle = e.col; ctx.lineWidth = e.size * inv + 0.6;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x - e.vx * 0.05, e.y - e.vy * 0.05); ctx.stroke();
      } else {
        ctx.fillStyle = e.col;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.size * (0.4 + 0.6 * inv), 0, Math.PI * 2); ctx.fill();
      }
    } else if (e.k === "ring") {
      const ease = 1 - Math.pow(1 - k, 3), rr = Math.max(1, e.r * ease), fl = e.flat || 1;
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = inv * 0.16; ctx.fillStyle = e.col;
      ctx.beginPath(); ctx.ellipse(e.x, e.y, rr, rr * fl, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = e.col; // เรืองแสงด้วยเส้นกว้างจางๆ ซ้อนใต้เส้นหลัก (แทน shadowBlur ที่หนักมาก)
      ctx.globalAlpha = inv * 0.3; ctx.lineWidth = e.lw * inv * 2.8 + 3;
      ctx.beginPath(); ctx.ellipse(e.x, e.y, rr, rr * fl, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = inv * 0.95; ctx.lineWidth = e.lw * inv + 0.6;
      ctx.stroke();
    } else if (e.k === "dust") {
      e.vx *= Math.exp(-2.2 * dt); e.vy *= Math.exp(-2.2 * dt);
      e.x += e.vx * dt; e.y += e.vy * dt;
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.42 * inv;
      ctx.fillStyle = "rgb(" + e.col + ")";
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * (0.6 + 0.9 * k), 0, Math.PI * 2); ctx.fill();
    } else if (e.k === "crack") {
      ctx.save(); ctx.translate(e.x, e.y);
      const grow = Math.min(1, e.t / 0.12), fade = Math.min(1, inv * 2.2);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.65 * fade; ctx.strokeStyle = "#17120c"; ctx.lineWidth = 3.4;
      ctx.beginPath(); for (const s of e.segs) { ctx.moveTo(s.x1 * grow, s.y1 * grow); ctx.lineTo(s.x2 * grow, s.y2 * grow); } ctx.stroke();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.8 * Math.max(0, 1 - k * 1.6); ctx.strokeStyle = "rgb(" + e.col + ")"; ctx.lineWidth = 1.3;
      ctx.beginPath(); for (const s of e.segs) { ctx.moveTo(s.x1 * grow, s.y1 * grow); ctx.lineTo(s.x2 * grow, s.y2 * grow); } ctx.stroke();
      ctx.restore();
    } else if (e.k === "rune") {
      const appear = Math.min(1, e.t / 0.18), a = Math.pow(Math.sin(Math.PI * Math.min(1, k)), 0.5);
      ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, 0.62); ctx.rotate(e.rot + e.t * e.spin);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = a * 0.9; ctx.strokeStyle = "rgb(" + e.col + ")"; ctx.lineWidth = 2.2;
      const R = e.r * (0.55 + 0.45 * appear);
      ctx.globalAlpha = a * 0.25; ctx.lineWidth = 7; // รัศมีเรืองแทน shadowBlur
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = a * 0.9; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, R * 0.8, 0, Math.PI * 2); ctx.stroke();
      const n = e.pts; // ดาว n แฉก (เว้นจุดข้าม 2) + ขีดเล็กบนขอบวง
      ctx.beginPath();
      for (let i = 0; i <= n; i++) { const an = ((i * 2) % n) / n * Math.PI * 2 - Math.PI / 2; const px = Math.cos(an) * R * 0.8, py = Math.sin(an) * R * 0.8; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.stroke();
      ctx.beginPath(); // ขีดเล็กบนขอบวง: รวมเป็นเส้นเดียวแล้ววาดทีเดียว
      for (let i = 0; i < 16; i++) { const an = (i / 16) * Math.PI * 2; ctx.moveTo(Math.cos(an) * R, Math.sin(an) * R); ctx.lineTo(Math.cos(an) * R * 1.09, Math.sin(an) * R * 1.09); }
      ctx.stroke();
      ctx.globalAlpha = a * 0.12; ctx.fillStyle = "rgb(" + e.col + ")";
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (e.k === "blitz") {
      ctx.globalCompositeOperation = "lighter";
      const run = Math.min(1, e.t / (e.life * 0.35)); // หัวริ้วพุ่งถึงปลายใน ~1/3 ของเวลา (เร็วมาก) แล้วหางจางตาม
      const hx = e.x1 + (e.x2 - e.x1) * run, hy = e.y1 + (e.y2 - e.y1) * run;
      const tk = Math.max(0, (e.t - e.life * 0.2) / (e.life * 0.8)); // หางหดตามหลัง
      const tx = e.x1 + (e.x2 - e.x1) * tk, ty = e.y1 + (e.y2 - e.y1) * tk;
      const nx = -e.uy, ny = e.ux, w = e.r * (e.core ? 0.5 : 1) * inv;
      ctx.globalAlpha = inv;
      ctx.fillStyle = e.core ? "#ffffff" : "rgba(" + e.col + ",0.75)";
      ctx.beginPath(); // ริ้วเรียว: กว้างที่หัว แหลมที่หาง
      ctx.moveTo(tx, ty); ctx.lineTo(hx + nx * w, hy + ny * w); ctx.lineTo(hx - nx * w, hy - ny * w); ctx.closePath(); ctx.fill();
      for (const ln of e.lines) { // เส้นความเร็วขนาน
        const sx = tx + (hx - tx) * ln.a + nx * ln.o, sy = ty + (hy - ty) * ln.a + ny * ln.o;
        const ex = tx + (hx - tx) * ln.b + nx * ln.o, ey = ty + (hy - ty) * ln.b + ny * ln.o;
        ctx.globalAlpha = inv * 0.9; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      }
    } else if (e.k === "bolt") {
      ctx.globalCompositeOperation = "lighter";
      const fl = 0.6 + 0.4 * Math.random();
      ctx.globalAlpha = inv * fl;
      ctx.beginPath(); e.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); // สร้างเส้นครั้งเดียว วาด 3 ชั้น (เรือง/สี/ขาว) แทน shadowBlur
      for (let pass = 0; pass < 3; pass++) {
        ctx.strokeStyle = pass === 2 ? "#ffffff" : "rgb(" + e.col + ")";
        ctx.globalAlpha = inv * fl * (pass === 0 ? 0.28 : 1);
        ctx.lineWidth = pass === 0 ? 16 * inv + 2 : pass === 1 ? 7 * inv + 1 : 2.4 * inv + 0.6;
        ctx.stroke();
      }
    } else if (e.k === "puddle") {
      ctx.globalCompositeOperation = "source-over";
      const fade = Math.min(1, inv * 2.5), grow = Math.min(1, e.t / 0.2);
      const g = ctx.createRadialGradient(e.x, e.y, 2, e.x, e.y, e.r);
      g.addColorStop(0, "rgba(" + e.col + ",0.55)"); g.addColorStop(0.7, "rgba(" + e.col + ",0.28)"); g.addColorStop(1, "rgba(" + e.col + ",0)");
      ctx.globalAlpha = fade; ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(e.x, e.y, e.r * grow, e.r * grow * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "rgba(" + e.col + ",0.9)"; ctx.lineWidth = 1.6;
      for (const b of e.bubbles) { // ฟองผุดขึ้นมาแตก
        const bk = (e.t * 0.9 + b.ph) % 1;
        ctx.globalAlpha = fade * (1 - bk) * 0.9;
        ctx.beginPath(); ctx.arc(e.x + Math.cos(b.a) * b.d, e.y + Math.sin(b.a) * b.d * 0.7 - bk * 26, b.sz * (0.5 + bk * 0.7), 0, Math.PI * 2); ctx.stroke();
      }
    }
  }
  ctx.restore();
  illFx = illFx.filter((e) => e.t < e.life);
}

// ออร่ามนตร์ของ Enchanter: แสงม่วงใต้เท้า + วงประหมุน + ประกายลอยขึ้น
let enchantAuraSprite = null; // ภาพออร่าที่วาดไว้ครั้งเดียว (ไม่สร้าง gradient ใหม่ทุกเฟรมทุกตัว)
function getEnchantAuraSprite() {
  if (enchantAuraSprite) return enchantAuraSprite;
  const c = document.createElement("canvas"); c.width = 128; c.height = 64;
  const x = c.getContext("2d");
  x.translate(64, 32); x.scale(1, 0.5);
  const g = x.createRadialGradient(0, 0, 2, 0, 0, 62);
  g.addColorStop(0, "rgba(140,120,255,0.5)"); g.addColorStop(1, "rgba(140,120,255,0)");
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, 62, 0, Math.PI * 2); x.fill();
  return (enchantAuraSprite = c);
}
function drawBannerAura(f) { // วงออร่าธง: วงแดงทองกว้างรอบกัปตัน + ลายหมุน (ไม่ใช้ shadowBlur กันแลค)
  const B = f.def.bannerAura, t = performance.now() / 1000, R = B.r, fy = f.y + f.r * 0.5;
  ctx.save();
  const g = ctx.createRadialGradient(f.x, fy, R * 0.2, f.x, fy, R);
  g.addColorStop(0, "rgba(255,190,80,0)"); g.addColorStop(0.8, "rgba(255,150,60,0.10)"); g.addColorStop(1, "rgba(255,120,50,0.26)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(f.x, fy, R, R * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,205,110," + (0.55 + 0.25 * Math.sin(t * 4)).toFixed(2) + ")"; ctx.lineWidth = 3;
  ctx.setLineDash([16, 12]); ctx.lineDashOffset = -t * 30;
  ctx.beginPath(); ctx.ellipse(f.x, fy, R, R * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
function drawBannerMark(f) { // ตัวที่อยู่ในวงธง: วงทองเล็กใต้เท้า + ลูกศรชี้ขึ้นเล็กๆ (ตีเร็วขึ้น)
  const t = performance.now() / 1000, fy = f.y + f.r * 0.95;
  ctx.save();
  ctx.strokeStyle = "rgba(255,200,90," + (0.5 + 0.25 * Math.sin(t * 7)).toFixed(2) + ")"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(f.x, fy, f.r * 1.1, f.r * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "rgba(255,215,120,0.9)";
  const ay = f.y - f.r - 6 - ((t * 14) % 8);
  ctx.beginPath(); ctx.moveTo(f.x, ay - 6); ctx.lineTo(f.x + 5, ay + 1); ctx.lineTo(f.x - 5, ay + 1); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawEnchantAura(f) {
  const t = performance.now() / 1000, fy = f.y + f.r * 0.9;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.drawImage(getEnchantAuraSprite(), f.x - f.r * 1.7, fy - f.r * 0.85, f.r * 3.4, f.r * 1.7);
  ctx.strokeStyle = "rgba(200,185,255," + (0.55 + 0.3 * Math.sin(t * 6)).toFixed(2) + ")"; ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]); ctx.lineDashOffset = -t * 40;
  ctx.beginPath(); ctx.ellipse(f.x, fy, f.r * 1.2, f.r * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  if (Math.random() < 0.12) illSparks(f.x + (Math.random() - 0.5) * f.r * 1.4, fy - 4, "#d9ceff", 1, 40, { ang: -Math.PI / 2, spread: 0.3, life: 0.6, size: 2.4, streak: false, drag: 0.5 });
}
