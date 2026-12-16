// draw-fighters.js — วาดตัวละคร อาวุธหมุน เอฟเฟกต์เวลา
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)

// ---------- สายฟ้า: เส้นซิกแซกเรืองแสง (ฟ้า + แกนขาว) ----------
function addBolt(x1, y1, x2, y2, w, life, segs) {
  const pts = [{ x: x1, y: y1 }];
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const n = Math.max(3, Math.round(segs || 8));
  for (let i = 1; i < n; i++) {
    const t = i / n, j = (Math.random() - 0.5) * Math.min(46, len * 0.22);
    pts.push({ x: x1 + dx * t + nx * j, y: y1 + dy * t + ny * j });
  }
  pts.push({ x: x2, y: y2 });
  if (bolts.length < 260) bolts.push({ pts, life, max: life, w, color: Math.random() < 0.25 ? "#c8f6ff" : "#18d5ff" });
}
function drawShockRings(dt) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = shockRings.length - 1; i >= 0; i--) {
    const s = shockRings[i];
    s.t += dt;
    if (s.t >= s.max) { shockRings.splice(i, 1); continue; }
    if (s.t < 0) continue;
    const k = s.t / s.max, e = 1 - Math.pow(1 - k, 3); // เริ่มเร็ว ค่อยๆ ช้าลง
    const R = s.R * e;
    ctx.globalAlpha = (1 - k) * 0.9;
    ctx.strokeStyle = s.color; ctx.shadowColor = s.color; ctx.shadowBlur = 24;
    ctx.lineWidth = 3 + 22 * (1 - k);
    ctx.beginPath(); ctx.arc(s.x, s.y, R, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = (1 - k) * 0.25; ctx.fillStyle = s.color; ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(s.x, s.y, R, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function drawBolts(dt) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i];
    b.life -= dt;
    if (b.life <= 0) { bolts.splice(i, 1); continue; }
    const a = b.life / b.max;
    const path = () => { ctx.beginPath(); b.pts.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke(); };
    ctx.shadowColor = "#18d5ff"; ctx.shadowBlur = 16;
    ctx.strokeStyle = b.color; ctx.globalAlpha = 0.55 * a; ctx.lineWidth = b.w * 2.6; path();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffffff"; ctx.globalAlpha = a; ctx.lineWidth = Math.max(1, b.w * 0.8); path();
  }
  ctx.restore();
}

const GLITCH_IMG_FLIP = -1;
// ที่ปั๊มที่ถูกทิ้งตอนขึ้น Glitchmobile (ปลิวออกแล้วหายไป)
const flyingPlungers = [];
function drawFlyingPlungers(dt) {
  for (let i = flyingPlungers.length - 1; i >= 0; i--) {
    const p = flyingPlungers[i];
    p.life -= dt; p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
    if (p.life <= 0) { flyingPlungers.splice(i, 1); continue; }
    ctx.save(); ctx.globalAlpha = Math.min(1, p.life / 0.4);
    drawPlunger({ x: p.x, y: p.y, dx: Math.cos(p.rot), dy: Math.sin(p.rot), r: 24, age: 0 });
    ctx.restore();
  }
}

// ---------- Glitchmobile (Plungerman Phase 2): โถใหญ่แบบ Glitch Skibidi Toilet + ที่ปั๊ม 4 อัน + หนามเหล็ก 4 อัน + ปีกรูปตัว X ----------
function drawGlitchmobile(f) {
  const r = f.r;
  const t = performance.now() / 1000;
  const flash = f.hitFlash > 0;
  const ray = flash ? "#ffffff" : "#18d5ff";
  ctx.save();
  // ปีกรูปตัว X ด้านหลัง
  ctx.save();
  ctx.translate(-r * 0.15, 0);
  ctx.rotate(Math.sin(t * 6) * 0.03);
  ctx.strokeStyle = "#202634"; ctx.lineWidth = r * 0.2; ctx.lineCap = "round";
  for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-r * 0.2, -sg * r * 0.1); ctx.lineTo(-r * 1.15, sg * r * 0.95); ctx.stroke(); }
  ctx.strokeStyle = ray; ctx.lineWidth = r * 0.06;
  ctx.shadowColor = ray; ctx.shadowBlur = 12;
  for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-r * 0.2, -sg * r * 0.1); ctx.lineTo(-r * 1.15, sg * r * 0.95); ctx.stroke(); }
  ctx.restore();
  // ที่ปั๊มสำรอง 4 อัน ติดข้างโถ (2 อันถูกเก็บในปืน)
  for (const [px, py, a] of [[-0.6, -0.75, -2.4], [-0.6, 0.75, 2.4], [0.2, -0.95, -1.7], [0.2, 0.95, 1.7]]) {
    ctx.save(); ctx.translate(px * r, py * r); ctx.rotate(a);
    ctx.strokeStyle = "#1a1210"; ctx.lineWidth = 8; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 0.4, 0); ctx.stroke();
    ctx.strokeStyle = "#c9955a"; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 0.4, 0); ctx.stroke();
    ctx.fillStyle = "#d63a2f"; ctx.strokeStyle = "#1a1210"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(r * 0.4, -r * 0.2); ctx.quadraticCurveTo(r * 0.78, -r * 0.2, r * 0.78, 0); ctx.quadraticCurveTo(r * 0.78, r * 0.2, r * 0.4, r * 0.2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // ตัวโถ (ใหญ่)
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, flash ? "#fff" : "#f2f5fa"); g.addColorStop(1, flash ? "#fff" : "#aeb7c6");
  ctx.fillStyle = g; ctx.strokeStyle = "#1a1d26"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, r * 0.1, r * 0.95, r * 0.72, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#2a3040"; // ปากโถ
  ctx.beginPath(); ctx.ellipse(r * 0.1, -r * 0.08, r * 0.62, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  // แสง Glitch สีฟ้าบนปากโถ
  ctx.save(); ctx.shadowColor = ray; ctx.shadowBlur = 14; ctx.strokeStyle = ray; ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const y = -r * 0.3 + i * r * 0.15 + Math.sin(t * 14 + i * 1.9) * 3;
    ctx.beginPath(); ctx.moveTo(-r * 0.35 + Math.sin(t * 9 + i) * 5, y); ctx.lineTo(r * 0.55 + Math.cos(t * 11 + i) * 5, y); ctx.stroke();
  }
  ctx.restore();
  // หนามเหล็ก 4 อัน (ชี้ออกจากเกราะ)
  ctx.fillStyle = "#d5dcea"; ctx.strokeStyle = "#1a1a22"; ctx.lineWidth = 1.8;
  for (const a of [-0.8, 0.8, Math.PI - 0.8, Math.PI + 0.8]) {
    ctx.save(); ctx.rotate(a); ctx.translate(r * 0.88, 0);
    ctx.beginPath(); ctx.moveTo(0, -r * 0.1); ctx.lineTo(r * 0.3, 0); ctx.lineTo(0, r * 0.1); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // ปืน 2 กระบอกด้านหน้า + หัวที่ปั๊มโผล่ปากกระบอก
  for (const sg of [-1, 1]) {
    ctx.fillStyle = "#3a4256"; ctx.strokeStyle = "#12141c"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.rect(r * 0.55, sg * r * 0.42 - r * 0.09, r * 0.55, r * 0.18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#d63a2f";
    ctx.beginPath(); ctx.arc(r * 1.12, sg * r * 0.42, r * 0.09, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // ไฟเครื่องยนต์ท้ายยาน
  ctx.fillStyle = ray; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 20);
  ctx.beginPath(); ctx.ellipse(-r * 1.0, 0, r * 0.28 + Math.sin(t * 18) * 3, r * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ทหารเงา (Jin-Woo Arise): ตัวดำสนิท เฉพาะจุดสำคัญ (ตา อาวุธ ส่วนที่สว่าง/สีจัด) เรืองสีฟ้า
// แปลงพิกเซลครั้งเดียวต่อภาพแล้วเก็บแคช (ไม่ใช้ ctx.filter ต่อเฟรมเพราะแลคมาก)
const shadowImgCache = new Map();
function shadowImg(img) {
  if (!img || !img.naturalWidth) return img;
  let cv = shadowImgCache.get(img);
  if (cv) return cv;
  cv = document.createElement("canvas");
  const sc = Math.min(1, 256 / Math.max(img.naturalWidth, img.naturalHeight)); // ย่อให้ไม่เกิน 256px (ตอนวาดจริงเล็กกว่านี้มาก) ประมวลผลครั้งเดียวจึงไม่กระตุก
  cv.width = Math.max(1, Math.round(img.naturalWidth * sc)); cv.height = Math.max(1, Math.round(img.naturalHeight * sc));
  const c = cv.getContext("2d");
  c.drawImage(img, 0, 0, cv.width, cv.height);
  try {
    const W = cv.width, H = cv.height, id = c.getImageData(0, 0, W, H), d = id.data;
    // ภาพ integral ของความสว่าง (เฉพาะพิกเซลทึบ) ไว้หา "ตา" = จุดมืดเล็กๆ ที่อยู่ในบริเวณสว่างกว่ามาก (หน้า/หัว)
    const S = new Float64Array((W + 1) * (H + 1)), N = new Float64Array((W + 1) * (H + 1)), Ls = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      let rs = 0, rn = 0;
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4, op = d[i + 3] > 40 ? 1 : 0, L = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        Ls[y * W + x] = L; rs += op * L; rn += op;
        S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + rs; N[(y + 1) * (W + 1) + x + 1] = N[y * (W + 1) + x + 1] + rn;
      }
    }
    const R = Math.max(3, Math.round(Math.min(W, H) / 28));
    const box = (T, x, y) => { const x0 = Math.max(0, x - R), y0 = Math.max(0, y - R), x1 = Math.min(W, x + R + 1), y1 = Math.min(H, y + R + 1); return T[y1 * (W + 1) + x1] - T[y0 * (W + 1) + x1] - T[y1 * (W + 1) + x0] + T[y0 * (W + 1) + x0]; };
    let top = H, bot = 0; // ขอบบน/ล่างของส่วนที่ทึบ: ตาหาเฉพาะส่วนบน 38% (หัว)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 4) if (d[(y * W + x) * 4 + 3] > 40) { if (y < top) top = y; if (y > bot) bot = y; }
    const eyeLim = top + (bot - top) * 0.38;
    const eyeM = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] === 0) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const L = Ls[y * W + x], sat = mx ? (mx - mn) / mx : 0;
      const warm = r > b * 1.4 && r >= g * 0.8, cool = b > r * 1.4; // แดง/ส้ม/เหลือง (ตา ทอง ไฟ) และ ฟ้า/น้ำเงิน — เขียว/ม่วงที่เป็นสีตัวจะกลายเป็นดำ
      let eye = false;
      if (L < 0.24 && y < eyeLim) { const n = box(N, x, y); if (n >= 0.97 * (2 * R + 1) * (2 * R + 1)) { const m = box(S, x, y) / n; eye = m > 0.33 && m - L > 0.24; } } // ต้องอยู่ในตัวภาพเต็มๆ (ไม่ใช่ขอบ/เส้นขอบมืด)
      if (eye) eyeM[y * W + x] = 1; // ตา: จุดมืดเด่นกลางบริเวณสว่าง (ขยายให้ใหญ่ขึ้นด้านล่าง เพราะตอนวาดจริงภาพถูกย่อเล็กมาก)
      if ((sat > 0.45 && mx > 150 && (warm || cool)) || L > 0.86) { // จุดสำคัญ: ตาเรืองแสง อาวุธ/ของสว่าง/สีจัด -> ฟ้าเรือง
        const v = Math.max(0.6, mx / 255);
        d[i] = 70 * v; d[i + 1] = 175 * v; d[i + 2] = 255 * v;
      } else { // ตัว -> ดำ (เหลือเงาจางๆ ให้เห็นรูปร่าง)
        const k = 0.04 + 0.2 * L;
        d[i] = k * 60; d[i + 1] = k * 80; d[i + 2] = k * 140;
      }
    }
    const gr = Math.max(2, Math.round(W / 70)); // ขยายจุดตาออก gr พิกเซล + เรืองขอบ
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!eyeM[y * W + x]) continue;
      for (let yy = Math.max(0, y - gr); yy <= Math.min(H - 1, y + gr); yy++) for (let xx = Math.max(0, x - gr); xx <= Math.min(W - 1, x + gr); xx++) {
        const j = (yy * W + xx) * 4;
        if (d[j + 3] < 40) continue;
        const core = Math.abs(yy - y) <= gr / 2 && Math.abs(xx - x) <= gr / 2;
        d[j] = core ? 150 : 40; d[j + 1] = core ? 220 : 140; d[j + 2] = 255;
      }
    }
    c.putImageData(id, 0, 0);
  } catch (e) { // อ่านพิกเซลไม่ได้ (เปิดไฟล์ในเครื่องตรงๆ โดน CORS) -> ลงสีดำทับแทน
    c.globalCompositeOperation = "source-atop"; c.globalAlpha = 0.85; c.fillStyle = "#05060e"; c.fillRect(0, 0, cv.width, cv.height);
  }
  shadowImgCache.set(img, cv);
  return cv;
}

// ภาพทหารเงาที่วาดเอง: assets/shadows/<key>.png (key = รหัสศัตรู เช่น mc_pillager_walker / mc_ally_beru ดูรายชื่อใน assets/shadows/README.txt)
// มีไฟล์ = ใช้ภาพนั้นตรงๆ (ไม่แปลงสี) ไม่มี = ใช้ภาพศัตรูเดิมแปลงเป็นดำ/ฟ้าอัตโนมัติ (shadowImg)
const shadowCustomCache = {};
function shadowCustom(key) {
  let e = shadowCustomCache[key];
  if (!e) {
    e = shadowCustomCache[key] = { img: new Image(), ok: false };
    e.img.onload = () => { e.ok = true; };
    e.img.src = "assets/shadows/" + key + ".png";
  }
  return e.ok ? e.img : null;
}

// มุมเอียงของภาพ Knight ตอนแทงดาบพุ่ง (ภาพต้นฉบับหันขวา ปลายดาบเอียงลงราว 0.3 เรเดียน เลยหักออก) ไม่ใช่ท่านี้ = null
function knightThrustRot(f) {
  if (f.thrustRot !== undefined) return f.thrustRot; // ภาพติดตาเก็บมุมไว้เอง
  const c = f.cast;
  if (!c || !c.sk || c.sk.dashFx !== "knight" || c.winding || c.stab || !(f.dashTimer > 0)) return null; // แทงโดนแล้ว (stab) = ท่าฟันตั้งตรง ไม่เอียง
  return Math.max(-1.1, Math.min(1.1, Math.atan2(f.vy, Math.abs(f.vx) + 1e-6) - (c.sk.thrustTilt !== undefined ? c.sk.thrustTilt : 0.3)));
}

function drawFighter(f, key) {
  const size = f.r * 2.6 * (f.fuse > 0 ? 1 + 0.3 * f.fuse : 1); // Creeper ติดฟิวส์: ตัวบวมขึ้น
  const orig = images[key] && (images[key][poseFrame(f, key)] || images[key].idle);
  const custom = f.shadowSoldier ? shadowCustom(key) : null; // ภาพทหารเงาที่วาดเอง (ถ้ามี)
  const img = custom || orig;

  ctx.save();
  ctx.translate(f.x, f.y);

  // เงา
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(0, f.r * 0.95, f.r * 0.9, f.r * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();

  // กระโดด dunk / lay up: ตัวลอยขึ้นจากเงา
  if (f.cast && f.cast.sk && f.cast.sk.type === "dunk" && f.lift) ctx.translate(0, -f.lift);

  // เอียงตามทิศเคลื่อนที่นิดหน่อยให้ดูมีชีวิต
  const aimSk = f.cast && f.cast.sk && f.cast.sk.aimSprite && f.aimA !== undefined && skinKind(f.skin || skinForKey(key)) !== "ball" ? f.cast.sk.aimSprite : null;
  const kth = knightThrustRot(f); // Knight ตอนพุ่งแทง: เอียงทั้งตัวให้ปลายดาบชี้ไปทางที่พุ่ง
  if (!aimSk && kth === null) ctx.rotate(Math.max(-0.25, Math.min(0.25, (f.vy / 800) * f.facing)));
  ctx.scale(f.facing, 1);
  if (kth !== null) ctx.rotate(kth);
  if (aimSk) { // ยกปืนเล็ง: หมุนภาพรอบมือจับปืนให้ลำกล้องชี้ไปทางเดียวกับกระสุน
    ctx.translate(aimSk.px * f.r, aimSk.py * f.r);
    ctx.rotate(f.aimA);
    ctx.translate(-aimSk.px * f.r, -aimSk.py * f.r);
  }

  const gimg = f.form === "glitchmobile" && images[key] && images[key].glitchmobile;
  if (gimg) {
    // ภาพ Glitchmobile จริง: ลอยขึ้นลงเบาๆ ตอนโดนตีวาบขาว
    const gw = f.r * 3.0, gh = gw * (gimg.naturalHeight / gimg.naturalWidth || 0.84);
    ctx.scale(GLITCH_IMG_FLIP, 1); // ภาพต้นฉบับหันด้านตรงข้ามกับที่เกมคาด: กลับด้านให้ถูกทาง (ใส่ 1 ถ้าอยากกลับเป็นเดิม)
    ctx.translate(0, Math.sin(performance.now() / 260) * 4 - f.r * 0.1);
    if (f.hitFlash > 0) {
      flashCv.width = Math.ceil(gw); flashCv.height = Math.ceil(gh);
      flashCtx.drawImage(gimg, 0, 0, flashCv.width, flashCv.height);
      flashCtx.globalCompositeOperation = "source-atop";
      flashCtx.globalAlpha = Math.min(1, f.hitFlash / 0.15) * 0.7;
      flashCtx.fillStyle = "#fff";
      flashCtx.fillRect(0, 0, flashCv.width, flashCv.height);
      ctx.drawImage(flashCv, -gw / 2, -gh / 2, gw, gh);
    } else ctx.drawImage(gimg, -gw / 2, -gh / 2, gw, gh);
  } else if (f.form === "glitchmobile") {
    drawGlitchmobile(f);
  } else if (skinKind(f.skin || skinForKey(key)) === "ball") {
    drawCodeBall(ctx, key, f.def, f.r, { flash: f.hitFlash > 0, casting: !!f.cast, hp: Math.ceil(f.hp), facing: f.facing, horn: f.hornT || 0, armor: !!f.armor });
  } else if (img) {
    // ศัตรูโหมดคลื่นที่ใช้ภาพไม่จัตุรัส (เช่น ตัวสูง): คงสัดส่วนเดิมของภาพ ไม่ยืดให้เป็นสี่เหลี่ยมจัตุรัส เท้าแตะเงา
    const asp = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1;
    let dw = size, dh = size, top = -size / 2;
    if (f.isEnemy && Math.abs(asp - 1) > 0.08) {
      if (asp < 1) { dh = size * 1.25 * ((f.def && f.def.imgScale) || 1); dw = dh * asp; } else { dw = size; dh = dw / asp; }
      top = f.r * 1.05 - dh; // ขอบล่างของภาพอยู่ที่เท้า
    }
    if (f.hitFlash > 0) {
      // วาบขาวตอนโดนตี: ทาสีขาวบนสำเนาของภาพ (canvas แยก) เพื่อให้ทาเฉพาะส่วนตัวละคร ไม่ทาทั้งกล่อง
      flashCv.width = Math.ceil(dw);
      flashCv.height = Math.ceil(dh);
      flashCtx.drawImage(img, 0, 0, flashCv.width, flashCv.height);
      flashCtx.globalCompositeOperation = "source-atop";
      flashCtx.globalAlpha = Math.min(1, f.hitFlash / 0.15) * 0.7;
      flashCtx.fillStyle = "#fff";
      flashCtx.fillRect(0, 0, flashCv.width, flashCv.height);
      ctx.drawImage(flashCv, -dw / 2, top, dw, dh);
    } else {
      ctx.drawImage(f.shadowSoldier && !custom ? shadowImg(img) : img, -dw / 2, top, dw, dh);
    }
  } else {
    // ไม่มีภาพ -> วาดเป็นบอลสีแทน
    ctx.fillStyle = f.hitFlash > 0 ? "#fff" : f.shadowSoldier ? "#07080f" : f.def.color;
    ctx.beginPath();
    ctx.arc(0, 0, f.r, 0, Math.PI * 2);
    ctx.fill();
    if (f.shadowSoldier) { // ทหารเงาที่ไม่มีรูป: บอลดำ ตาฟ้าเรือง 2 ข้าง
      ctx.fillStyle = "#6cc4ff";
      ctx.beginPath(); ctx.arc(-f.r * 0.32, -f.r * 0.15, f.r * 0.13, 0, Math.PI * 2); ctx.arc(f.r * 0.32, -f.r * 0.15, f.r * 0.13, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

// ---------- Spiked Plunger ×2 ที่หมุนรอบตัว (Plungerman): ด้ามไม้ + ถ้วยยางแดง + สไปก์เหล็กที่ยื่นออกตอนศัตรูอยู่ใกล้ ----------
function drawSpikedPlungers(f) {
  const wp = f.weapon;
  const n = wp.count || 1;
  const s0 = f.r * (wp.startRatio || 0.5);
  const head = wp.headRadius || 16;
  f._spk = (f._spk || 0) + ((f.spikeOut ? 1 : 0) - (f._spk || 0)) * 0.25; // สไปก์ยืด/หดนุ่มๆ
  const spk = f._spk;
  const cdMax = wp.hitCooldown || 0.4;
  for (let k = 0; k < n; k++) {
    const cd = k === 0 ? f.weaponCd : f.bladeCd ? f.bladeCd[k] : 0;
    const stab = k === 0 && f.cast && f.cast.sk.type === "plungerstab"; // ท่าแทง: อันช้ายื่น/หดตามท่า
    const reach = f.r + wp.length + (stab ? f.cast.ext || 0 : 0);
    const hot = cd > cdMax - 0.12; // เพิ่งฟันโดน: เรืองแสง
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(wp.speeds ? (k === 0 ? f.weaponAng : f.bladeAng[k]) : f.weaponAng + (k * Math.PI * 2) / n);
    const dir = wp.speeds && k > 0 ? f.bladeDir[k] : f.weaponDir;
    // รอยกวาดจางๆ ตามหลัง (อันที่หมุนเร็วรอยยาวกว่า)
    const trail = wp.speeds ? wp.speeds[k] / wp.speeds[0] : 1;
    for (let j = 0; j < 7; j++) {
      const st = 0.1 * Math.min(2.2, Math.max(0.5, trail * 0.45));
      const a0 = -dir * j * st, a1 = -dir * (j + 1) * st;
      ctx.fillStyle = "rgba(255,110,100," + (0.2 * (1 - j / 7) * (0.6 + 0.6 * spk)).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(0, 0, reach - 2, Math.min(a0, a1), Math.max(a0, a1));
      ctx.arc(0, 0, f.r + 8, Math.max(a0, a1), Math.min(a0, a1), true);
      ctx.closePath();
      ctx.fill();
    }
    const xr = reach; // ขอบปากถ้วย (ปลายอาวุธ)
    const xs = reach - head * 1.7; // โคนถ้วย
    ctx.lineCap = "round";
    // ด้ามไม้
    ctx.strokeStyle = "#1a1210"; ctx.lineWidth = (wp.width || 10) + 3;
    ctx.beginPath(); ctx.moveTo(s0, 0); ctx.lineTo(xs + 4, 0); ctx.stroke();
    ctx.strokeStyle = "#c9955a"; ctx.lineWidth = wp.width || 10;
    ctx.beginPath(); ctx.moveTo(s0, 0); ctx.lineTo(xs + 4, 0); ctx.stroke();
    ctx.strokeStyle = "#e8bf86"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(s0, -2.5); ctx.lineTo(xs + 4, -2.5); ctx.stroke();
    // สไปก์ด้านข้าง (ชี้ออกจากผนังถ้วย) และด้านหน้า (ชี้ไปทางปลาย) ยาวตามสถานะยืด
    const L = 3 + 15 * spk;
    ctx.fillStyle = "#d5dcea"; ctx.strokeStyle = "#1a1a22"; ctx.lineWidth = 1.6;
    ctx.shadowColor = hot ? "#ff4a4a" : "#9fc4ff"; ctx.shadowBlur = hot ? 14 : 4 + 6 * spk;
    const spike = (bx, by, ang, w) => {
      ctx.save(); ctx.translate(bx, by); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(0, -w); ctx.lineTo(L, 0); ctx.lineTo(0, w); ctx.closePath();
      ctx.fill(); ctx.stroke(); ctx.restore();
    };
    // ถ้วยยางแดง (ปากถ้วยหันไปทางปลาย)
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(xs, -4);
    ctx.quadraticCurveTo((xs + xr) / 2, -head * 0.95, xr, -head);
    ctx.lineTo(xr, head);
    ctx.quadraticCurveTo((xs + xr) / 2, head * 0.95, xs, 4);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -head, 0, head);
    g.addColorStop(0, "#ff6b5c"); g.addColorStop(0.5, hot ? "#ff3b2f" : "#d63a2f"); g.addColorStop(1, "#8f1f19");
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = "#1a1210"; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = "#7a1712"; ctx.lineWidth = 4; // ขอบปากถ้วย
    ctx.beginPath(); ctx.moveTo(xr, -head); ctx.lineTo(xr, head); ctx.stroke();
    ctx.fillStyle = "#d5dcea"; ctx.strokeStyle = "#1a1a22"; ctx.lineWidth = 1.6;
    ctx.shadowColor = hot ? "#ff4a4a" : "#9fc4ff"; ctx.shadowBlur = hot ? 14 : 4 + 6 * spk;
    for (const t of [-0.72, 0, 0.72]) spike(xr, t * head, t * 0.35, 3.2); // สไปก์หน้า
    for (const sd of [-1, 1]) for (const u of [0.45, 0.8]) { // สไปก์ข้างถ้วย
      const bx = xs + (xr - xs) * u;
      const by = sd * head * (0.28 + 0.7 * u * u);
      spike(bx, by, sd * (Math.PI / 2) - sd * 0.5, 2.8);
    }
    ctx.restore();
  }
}

// ---------- ขวานรบที่หมุนรอบตัว (Barbarian): ด้ามไม้ + หัวขวานโค้งเหล็ก ----------
function drawAxeWeapon(f) {
  const wp = f.weapon;
  const s0 = f.r * (wp.startRatio || 0.5);
  const reach = f.r + wp.length;
  const dir = f.weaponDir;
  const hot = f.weaponCd > (wp.hitCooldown || 0.4) - 0.12;
  const head = (wp.width || 16) * 1.5; // ความกว้างหัวขวาน
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.weaponAng);
  for (let k = 0; k < 6; k++) { // รอยฟันจางๆ
    const a0 = -dir * k * 0.1, a1 = -dir * (k + 1) * 0.1;
    ctx.fillStyle = "rgba(255, 190, 150, " + (0.24 * (1 - k / 6)).toFixed(3) + ")";
    ctx.beginPath();
    ctx.arc(0, 0, reach, Math.min(a0, a1), Math.max(a0, a1));
    ctx.arc(0, 0, f.r + 6, Math.max(a0, a1), Math.min(a0, a1), true);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = "#1b1b2a"; ctx.lineWidth = 8; ctx.lineCap = "round"; // ด้าม
  ctx.beginPath(); ctx.moveTo(s0, 0); ctx.lineTo(reach - 6, 0); ctx.stroke();
  ctx.strokeStyle = "#8a5a2e"; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(s0, 0); ctx.lineTo(reach - 6, 0); ctx.stroke();
  const hx = reach - 24; // หัวขวานโค้งไปด้านที่หมุนนำ
  const g = ctx.createLinearGradient(hx, 0, reach + 4, 0);
  g.addColorStop(0, "#9aa5b8"); g.addColorStop(1, "#eef3fb");
  ctx.shadowColor = hot ? "#ff5a2b" : "#c9d6ee"; ctx.shadowBlur = hot ? 16 : 4;
  ctx.fillStyle = g; ctx.strokeStyle = "#1b1b2a"; ctx.lineWidth = 2.2; ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(hx, 0);
  ctx.lineTo(hx - 4, dir * 5);
  ctx.quadraticCurveTo(hx - 8, dir * head * 0.95, reach + 2, dir * head * 0.55);
  ctx.quadraticCurveTo(reach + 12, dir * head * 0.1, reach - 2, -dir * 3);
  ctx.lineTo(hx + 4, -dir * 4);
  ctx.closePath();
  ctx.fill(); ctx.shadowBlur = 0; ctx.stroke();
  ctx.restore();
}

// ---------- ดาบคาตานะที่หมุนรอบตัว (วาดด้วยโค้ด) ----------
function drawKatana(f) {
  const wp = f.weapon;
  const s0 = f.r * (wp.startRatio || 0.5);
  const reach = f.r + wp.length;
  const dir = f.weaponDir;
  const hot = f.weaponCd > (wp.hitCooldown || 0.4) - 0.12; // เพิ่งฟันโดน: ใบดาบเรืองแสง

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.weaponAng);

  // รอยฟันจางๆ ตามหลังใบดาบ
  for (let k = 0; k < 8; k++) {
    const a0 = -dir * k * 0.09;
    const a1 = -dir * (k + 1) * 0.09;
    ctx.fillStyle = "rgba(255, 200, 215, " + (0.26 * (1 - k / 8)).toFixed(3) + ")";
    ctx.beginPath();
    ctx.arc(0, 0, reach - 2, Math.min(a0, a1), Math.max(a0, a1));
    ctx.arc(0, 0, f.r + 8, Math.max(a0, a1), Math.min(a0, a1), true);
    ctx.closePath();
    ctx.fill();
  }

  // ด้าม
  const hiltEnd = s0 + 24;
  ctx.fillStyle = "#2a1c24";
  ctx.fillRect(s0 - 6, -4, hiltEnd - s0 + 6, 8);
  ctx.strokeStyle = "#c9a14a";
  ctx.lineWidth = 1.5;
  for (let x = s0; x < hiltEnd; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, -4);
    ctx.lineTo(x + 4, 4);
    ctx.stroke();
  }
  // ที่กั้นมือ (tsuba)
  ctx.fillStyle = "#d4af37";
  ctx.beginPath();
  ctx.ellipse(hiltEnd, 0, 3, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // ใบดาบ: โค้งนิดๆ ปลายแหลม
  const bx = hiltEnd + 1;
  const w = (wp.width || 8) / 2;
  const g = ctx.createLinearGradient(0, -w, 0, w);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.5, "#dfe7f3");
  g.addColorStop(1, "#8c98ad");
  ctx.shadowColor = hot ? "#ff3b6b" : "#bcd0ff";
  ctx.shadowBlur = hot ? 18 : 6;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(bx, -w);
  ctx.quadraticCurveTo((bx + reach) / 2, -w - 3 * dir, reach + 6, -2 * dir);
  ctx.quadraticCurveTo((bx + reach) / 2, w - 3 * dir, bx, w);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(bx + 4, -1);
  ctx.quadraticCurveTo((bx + reach) / 2, -3 * dir - 1, reach, -2 * dir);
  ctx.stroke();
  ctx.restore();
}

// ---------- เข็มทิศที่หมุนรอบตัว (วาดด้วยโค้ด): ไม้เท้าหัวเข็มทิศ เข็มชี้ไปที่ศัตรูเสมอ ----------
function drawCompass(f) {
  const wp = f.weapon;
  const s0 = f.r * (wp.startRatio || 0.5);
  const reach = f.r + wp.length;
  const head = wp.headRadius || 16;
  const hc = reach - head; // จุดกึ่งกลางหัวเข็มทิศ
  const dir = f.weaponDir;
  const hot = f.weaponCd > (wp.hitCooldown || 0.4) - 0.12;
  const enemy = battle && battle._target(f);
  const now = performance.now() / 1000;
  // มุมเข็ม (สัมพัทธ์กับก้านที่หมุนอยู่): ชี้ไปที่ศัตรู ถ้าไม่มีศัตรูให้หมุนเล่น
  const toEnemy = enemy && enemy !== f && enemy.hp > 0 ? Math.atan2(enemy.y - f.y, enemy.x - f.x) : now * 5;
  const needle = toEnemy - f.weaponAng + Math.sin(now * 11) * 0.07;

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.weaponAng);

  // รอยกวาดจางๆ ตามหลังหัวเข็มทิศ
  for (let k = 0; k < 8; k++) {
    const a0 = -dir * k * 0.09;
    const a1 = -dir * (k + 1) * 0.09;
    ctx.fillStyle = "rgba(255, 214, 120, " + (0.24 * (1 - k / 8)).toFixed(3) + ")";
    ctx.beginPath();
    ctx.arc(0, 0, reach - 2, Math.min(a0, a1), Math.max(a0, a1));
    ctx.arc(0, 0, reach - head * 2, Math.max(a0, a1), Math.min(a0, a1), true);
    ctx.closePath();
    ctx.fill();
  }

  // ก้านไม้เท้า + ด้ามพันผ้า
  const w = (wp.width || 7) / 2;
  ctx.fillStyle = "#5a3b22";
  ctx.fillRect(s0 - 6, -w, hc - head * 0.6 - s0 + 6, w * 2);
  ctx.strokeStyle = "#c9a14a";
  ctx.lineWidth = 1.5;
  for (let x = s0; x < s0 + 24; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, -w);
    ctx.lineTo(x + 4, w);
    ctx.stroke();
  }

  // ตัวเรือนเข็มทิศ: วงแหวนทองเหลือง + หน้าปัดสีครีม
  ctx.translate(hc, 0);
  ctx.shadowColor = hot ? "#ffb020" : "rgba(255, 220, 140, 0.55)";
  ctx.shadowBlur = hot ? 20 : 6;
  ctx.fillStyle = "#c99a2e";
  ctx.beginPath();
  ctx.arc(0, 0, head, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#f6efd8";
  ctx.beginPath();
  ctx.arc(0, 0, head - 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#7a5a14";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // ขีดทิศ 4 ทิศ
  ctx.strokeStyle = "#5a4a2a";
  ctx.lineWidth = 1.6;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (head - 7), Math.sin(a) * (head - 7));
    ctx.lineTo(Math.cos(a) * (head - 4), Math.sin(a) * (head - 4));
    ctx.stroke();
  }
  // เข็ม: ปลายแดงชี้ศัตรู ปลายขาวอีกข้าง
  ctx.save();
  ctx.rotate(needle);
  const nl = head - 5;
  ctx.fillStyle = "#e0243c";
  ctx.beginPath();
  ctx.moveTo(nl, 0);
  ctx.lineTo(0, -3.2);
  ctx.lineTo(0, 3.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#8a8a8a";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-nl, 0);
  ctx.lineTo(0, -3.2);
  ctx.lineTo(0, 3.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#333";
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// วงชะลอเวลารอบ Johan: วงสีเขียวน้ำเงิน มีวงแหวนหดเข้าหาตัว และขีดนาฬิกาหมุนช้าๆ ที่ขอบ
function drawSlowField(b) {
  const s = b.slower;
  const R = s.cast.sk.radius || 300;
  const t = performance.now() / 1000;
  ctx.save();
  const g = ctx.createRadialGradient(s.x, s.y, R * 0.2, s.x, s.y, R);
  g.addColorStop(0, "rgba(69, 224, 192, 0.04)");
  g.addColorStop(0.8, "rgba(69, 224, 192, 0.14)");
  g.addColorStop(1, "rgba(69, 224, 192, 0.02)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s.x, s.y, R, 0, Math.PI * 2);
  ctx.fill();
  // วงแหวนหดเข้าหาตัว = เวลาถูกดูดให้ช้าลง
  for (let k = 0; k < 3; k++) {
    const ph = (t * 0.45 + k / 3) % 1;
    ctx.strokeStyle = "rgba(127, 245, 220, " + (0.35 * (1 - ph)).toFixed(3) + ")";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, R * (1 - ph * 0.85), 0, Math.PI * 2);
    ctx.stroke();
  }
  // ขอบวงประ + ขีดนาฬิกา
  ctx.strokeStyle = "rgba(127, 245, 220, 0.7)";
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -t * 12;
  ctx.beginPath();
  ctx.arc(s.x, s.y, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2 + t * 0.25;
    const len = k % 6 === 0 ? 14 : 7;
    ctx.beginPath();
    ctx.moveTo(s.x + Math.cos(a) * (R - len), s.y + Math.sin(a) * (R - len));
    ctx.lineTo(s.x + Math.cos(a) * R, s.y + Math.sin(a) * R);
    ctx.stroke();
  }
  ctx.restore();
}

// วงหมุนรอบตัวคนที่กำลังเร่งเวลา: เข็มนาฬิกาหมุนเร็วสองเข็ม
function drawAccelAura(f) {
  const t = performance.now() / 1000;
  const R = f.r * 1.3;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.strokeStyle = "rgba(255, 190, 60, 0.7)";
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 6]);
  ctx.lineDashOffset = -t * 90;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(255, 224, 140, 0.85)";
  ctx.lineWidth = 3;
  for (const [sp, len] of [[9, R * 0.95], [2.2, R * 0.65]]) {
    const a = -Math.PI / 2 + t * sp;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();
}

// ภาพติดตาของคนที่เร่งเวลา (ทาสีเหลืองทอง โปร่งใสลดลงเรื่อยๆ)
function drawGhosts() {
  for (const g of ghosts) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, Math.max(0, g.life / 0.3)) * 0.35;
    ctx.filter = g.tint === "violet" ? "brightness(0.32) sepia(1) hue-rotate(225deg) saturate(6)" : g.tint === "blue" ? "sepia(1) hue-rotate(160deg) saturate(5) brightness(1.2)" : g.tint === "crimson" ? "sepia(1) hue-rotate(318deg) saturate(5) brightness(0.9)" : g.tint === "red" ? "sepia(1) hue-rotate(310deg) saturate(8) brightness(0.95)" : "sepia(1) saturate(4) brightness(1.1)";
    drawFighter({ x: g.x, y: g.y, r: g.r, vy: g.vy, facing: g.facing, frame: g.frame, form: g.form, hitFlash: 0, thrustRot: g.rot, def: CHARACTERS[g.key] }, g.key);
    ctx.restore();
  }
  ctx.filter = "none";
}

// ป้ายนับถอยหลังด้านบนสนาม (ใช้กับเร่ง/ชะลอเวลา)
let labelRow = 0; // ป้ายด้านบนสนามหลายป้ายพร้อมกัน (หลายคนใช้สกิลเวลาพร้อมกัน) ให้เรียงลงมา
function drawTimeLabel(txt, color) {
  const ly = 42 + 32 * labelRow++;
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "700 26px " + FONT;
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(0,0,0,0.7)";
  ctx.strokeText(txt, W / 2, ly);
  ctx.fillStyle = color;
  ctx.fillText(txt, W / 2, ly);
  ctx.restore();
}
