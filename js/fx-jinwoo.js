// fx-jinwoo.js — เอฟเฟกต์ของ Sung Jin-Woo (ธีมเงาสีม่วง: รอยฟันหลายแบบสลับกัน / วาร์ปทิ้งเงาตามหลัง / Monarch's Domain / ออร่าเงาที่เท้า)
// ใช้ตัวแปรร่วมกับไฟล์ fx อื่น (โหลดต่อจาก fx-redmist-warden.js) ชื่อสกิลที่ผูกเอฟเฟกต์อยู่ใน characters.js (fx: "jw_...")

const JW_NAME = "Sung Jin-Woo";
const isJwFx = (f) => !!(f && f.def && f.def.name === JW_NAME);
const JW_PAL = { out: "#1b0638", mid: "#8a4dff", core: "#f4ecff", glow: "#7a3cff" };
// ชุดสีรอยฟันตามอาวุธ (ต่อท้ายชื่อ fx ด้วย @): s = มีดสั้นธรรมดา (เหล็กเทา) / w = Kasaka's Venom Fang (ขาว) / r = Knight Killer (แดง) / x = ท่าปิด (แกนขาว ขอบแดง)
const JW_PALS = {
  s: { mid: "#aab4c2", core: "#f2f5f8", glow: "#8896aa" },
  w: { mid: "#f4f6ff", core: "#ffffff", glow: "#cfe2ff" },
  r: { mid: "#ff2a3a", core: "#ffd6d6", glow: "#ff0a22" },
  x: { mid: "#ff3a4a", core: "#ffffff", glow: "#ff1030" },
  d: { mid: "#d0309a", core: "#ffd6f2", glow: "#a0107a" }, // Demon King's Daggers / Longsword (ม่วงแดง)
  i: { mid: "#5ad0ff", core: "#eafaff", glow: "#22a8ff" }, // Baruka's Dagger (ฟ้าน้ำแข็ง)
  k: { mid: "#ff9a2a", core: "#fff2c0", glow: "#ff5a00" }, // Kamish's Wrath (ส้มทอง เปลวไฟ)
};
const JW_PAL_RGB = { s: "170,180,194", w: "230,240,255", r: "255,50,70", x: "255,50,70", d: "208,48,154", i: "90,208,255", k: "255,140,40" }; // สี ring ตามชุดสี
const jwLvText = (f_or_lv, c) => { const lv = typeof f_or_lv === "number" ? f_or_lv : (f_or_lv.jwLv || 0); return c && lv > c.hideAfter ? "???" : String(lv); }; // เกิน hideAfter (150) แสดง ???
let jwCur = JW_PAL; // ชุดสีที่ใช้วาดรอยฟันอยู่ตอนนี้
const jwSplit = (fx) => { const a = String(fx || "").split("@"); return { base: a[0], pal: JW_PALS[a[1]] || JW_PAL, key: a[1] || "" }; };

// ใบมีดเรียวหัวท้าย: ยื่นจาก p0 -> p1 (head = ปลายที่พุ่งไป, tail = โคนที่หดตาม) w = ความหนาสูงสุด
function jwBlade(x0, y0, x1, y1, w, head, tail, core) {
  const ax = x0 + (x1 - x0) * tail, ay = y0 + (y1 - y0) * tail, bx = x0 + (x1 - x0) * head, by = y0 + (y1 - y0) * head;
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
  if (L < 2) return;
  const nx = -dy / L, ny = dx / L;
  const mx = ax + dx * 0.4, my = ay + dy * 0.4;
  ctx.beginPath();
  ctx.moveTo(ax, ay); ctx.lineTo(mx + nx * w * 0.5, my + ny * w * 0.5); ctx.lineTo(bx, by); ctx.lineTo(mx - nx * w * 0.5, my - ny * w * 0.5); ctx.closePath();
  ctx.fillStyle = core ? jwCur.core : jwCur.mid;
  ctx.shadowColor = jwCur.glow; ctx.shadowBlur = core ? 10 : 26;
  ctx.fill();
  ctx.shadowBlur = 0;
}

// วาดรอยฟัน (เรียกจาก drawSlashFx ในพิกัดที่อยู่ที่ตัวคนฟัน) k = 0..1 ความคืบหน้าของรอยฟัน
function drawJwSlash(s, k) {
  const sp = jwSplit(s.fx); jwCur = sp.pal; const FX = sp.base;
  const R = s.reach, a = s.ang, side = (s.n || 0) % 2 ? 1 : -1;
  const head = Math.min(1, k * 4.5), tail = Math.max(0, (k - 0.12) * 1.5);
  const fade = Math.max(0, 1 - Math.max(0, k - 0.3) / 0.7);
  ctx.save();
  ctx.globalAlpha *= fade;
  ctx.lineCap = "round";
  const C = (r) => [Math.cos(a) * r, Math.sin(a) * r];
  if (FX === "jw_slash") { // ฟันธรรมดา: เสี้ยวเงาม่วงเข้ม + แกนขาวบางๆ
    const half = (s.arc * Math.PI) / 360;
    rmCrescent(a - half * side, a + half * side, R * 0.85, 34, tail * 0.6, head, jwCur.mid, 24, jwCur.glow);
    rmCrescent(a - half * side, a + half * side, R * 0.85, 12, tail * 0.6, head, jwCur.core, 8, "#fff");
  } else if (FX === "jw_cut") { // ฟันเฉียงเส้นตรงยาว ตัดผ่านตัวเป้า (สลับเฉียงขึ้น/ลงตามครั้งที่)
    const [cx, cy] = C(R * 0.7), d = a + Math.PI / 2 + 0.55 * side;
    const ex = Math.cos(d) * R * 0.95, ey = Math.sin(d) * R * 0.95;
    jwBlade(cx - ex, cy - ey, cx + ex, cy + ey, 22, head, tail, false);
    jwBlade(cx - ex, cy - ey, cx + ex, cy + ey, 7, head, tail, true);
  } else if (FX === "jw_rise") { // ฟันเฉือนขึ้น: เสี้ยวกว้างกวาดจากล่างขึ้นบน
    rmCrescent(a + 1.2 * side, a - 1.1 * side, R * 0.75, 40, tail * 0.5, head, jwCur.mid, 26, jwCur.glow);
    rmCrescent(a + 1.2 * side, a - 1.1 * side, R * 0.75, 12, tail * 0.5, head, jwCur.core, 8, "#fff");
  } else if (FX === "jw_cross") { // ฟันไขว้เป็นกากบาท
    const [cx, cy] = C(R * 0.65);
    for (const sg of [-1, 1]) {
      const d = a + Math.PI / 2 + sg * 0.75, ex = Math.cos(d) * R * 0.8, ey = Math.sin(d) * R * 0.8;
      jwBlade(cx - ex, cy - ey, cx + ex, cy + ey, 18, head, tail, false);
      jwBlade(cx - ex, cy - ey, cx + ex, cy + ey, 6, head, tail, true);
    }
  } else if (FX === "jw_thrust") { // แทงตรง: ใบมีดพุ่งออกไปข้างหน้า มีวงแสงที่ปลาย
    const [ex, ey] = C(R * 1.35);
    jwBlade(0, 0, ex, ey, 16, head, tail * 0.5, false);
    jwBlade(0, 0, ex, ey, 5, head, tail * 0.5, true);
    ctx.strokeStyle = jwCur.core; ctx.globalAlpha *= 0.9; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ex, ey, 10 + k * 34, 0, Math.PI * 2); ctx.stroke();
  } else if (FX === "jw_final") { // ฟันปิดท่า: เส้นแสงขาวตัดทะลุยาว + กากบาทเงา + วงกระแทกที่ตัวเป้า
    const [px, py] = C(R * 0.8);
    jwBlade(-Math.cos(a) * R * 0.3, -Math.sin(a) * R * 0.3, Math.cos(a) * R * 2.1, Math.sin(a) * R * 2.1, 38, head, tail * 0.6, false);
    jwBlade(-Math.cos(a) * R * 0.3, -Math.sin(a) * R * 0.3, Math.cos(a) * R * 2.1, Math.sin(a) * R * 2.1, 11, head, tail * 0.6, true);
    for (const sg of [-1, 1]) {
      const d = a + sg * 0.9;
      jwBlade(px - Math.cos(d) * R * 0.7, py - Math.sin(d) * R * 0.7, px + Math.cos(d) * R * 0.7, py + Math.sin(d) * R * 0.7, 16, head, tail, false);
    }
    ctx.strokeStyle = jwCur.mid; ctx.shadowColor = jwCur.glow; ctx.shadowBlur = 18; ctx.lineWidth = 8 * (1 - k) + 2;
    ctx.beginPath(); ctx.ellipse(px, py, R * (0.2 + k * 0.9), R * (0.2 + k * 0.9) * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
  jwCur = JW_PAL;
}

// ประกาย/ควันเงาตอนฟันโดน: ตำแหน่งปลายรอยฟัน
function jwSlashSpark(e) {
  const q = jwSplit(e.fx), P = q.pal, tint = !!q.key;
  const tx = e.x + Math.cos(e.ang) * e.reach * 0.8, ty = e.y + Math.sin(e.ang) * e.reach * 0.8;
  const big = q.base === "jw_final";
  spawnParticles(tx, ty, tint ? P.mid : "#8a4dff", big ? 22 : 7, big ? 420 : 260);
  if (!tint) spawnParticles(tx, ty, "#1b0638", big ? 14 : 4, big ? 300 : 180);
  illSparks(tx, ty, tint ? P.core : "#e6d6ff", big ? 22 : 6, big ? 560 : 420, { ang: e.ang, spread: big ? 1.6 : 0.9, life: big ? 0.45 : 0.28, size: big ? 3.4 : 2.4 });
  if (big) {
    const rgb = JW_PAL_RGB[q.key] || "138,77,255";
    illRing(tx, ty, e.reach * 1.1, rgb, 0.5, 7, { flat: 0.7 });
    illRing(tx, ty, e.reach * 0.6, "240,230,255", 0.3, 3, { flat: 0.7, delay: 0.05 });
    screenFlash = Math.max(screenFlash, 0.12);
    shake = Math.max(shake, 11);
  }
}

// วาร์ปเงา: ทิ้งภาพเงาดำม่วงเรียงตามเส้นทาง + ควันที่จุดเก่า + ประกายเฉือนที่จุดโผล่
function jwWarpFx(e) {
  const f = e.owner;
  const key = typeof charKey === "function" ? charKey(f.def) : null;
  if (key) for (let i = 0; i < 8; i++) {
    const t = i / 7;
    ghosts.push({ key, x: e.x + (e.tx - e.x) * t, y: e.y + (e.ty - e.y) * t, r: f.r, vy: 0, facing: f.facing, frame: "idle", form: f.form, life: 0.18 + 0.05 * (7 - i), tint: "violet" });
  }
  illDust(e.x, e.y, 12, 150, "rgba(60,20,120,0.8)");
  illRing(e.x, e.y, 80, "110,60,210", 0.35, 6, { flat: 0.8 });
  illRing(e.tx, e.ty, 130, "210,180,255", 0.4, 4, { flat: 0.8 });
  illSparks(e.tx, e.ty, "#e8d9ff", 14, 430, { life: 0.4 });
  illSparks(e.x, e.y, "#5a2fb8", 12, 220, { life: 0.5, g: -80, size: 3 });
  spawnParticles(e.x, e.y, "#12062a", 14, 240);
  const a = Math.atan2(e.ty - e.y, e.tx - e.x);
  slashFxList.push({ jw: true, fx: "jw_cross", n: 0, x: e.tx, y: e.ty, ang: a, arc: 120, reach: 95, color: JW_PAL.mid, owner: f, img: null, t: 0, life: 0.3, rm: false, ill: false });
  shake = Math.max(shake, 3);
}

// Monarch's Domain: วงเวทเงาแผ่ออก 3 ชั้น + ควันเงาลอยขึ้น
function jwDomainFx(e) {
  illRing(e.x, e.y, 480, "138,77,255", 0.8, 8, { flat: 0.78 });
  illRing(e.x, e.y, 320, "190,150,255", 0.7, 5, { flat: 0.78, delay: 0.08 });
  illRing(e.x, e.y, 180, "245,235,255", 0.55, 3, { flat: 0.78, delay: 0.16 });
  illRune(e.x, e.y, 170, "150,90,255", 1.0, { pts: 6, spin: -2.2 });
  illRune(e.x, e.y, 95, "235,220,255", 0.8, { pts: 3, spin: 3 });
  illSparks(e.x, e.y, "#6a3ad8", 34, 320, { life: 1.0, g: -130, size: 3.2 });
  spawnParticles(e.x, e.y, "#12062a", 30, 300);
  shake = Math.max(shake, 8);
  screenFlash = Math.max(screenFlash, 0.1);
}

// เรียกจากต้นลูปของ handleEvents: เอฟเฟกต์ที่ผูกกับ Jin-Woo (ไม่แตะการทำงานของเอฟเฟกต์ตัวอื่น)
function jwEvent(e) {
  if (e.type === "shadowWarp" && isJwFx(e.owner)) { if (e.blitz) { illBlitz(e.x, e.y, e.tx, e.ty, e.owner.r, "140,80,255"); shake = Math.max(shake, 3); } else jwWarpFx(e); }
  else if (e.type === "dragonFear") { // คำรามมังกร: วงไฟทองแผ่ออก + ข้อความ
    illRing(e.x, e.y, e.range, "255,150,40", 0.7, 9, { flat: 0.78 });
    illRing(e.x, e.y, e.range * 0.6, "255,220,120", 0.55, 5, { flat: 0.78, delay: 0.08 });
    illSparks(e.x, e.y, "#ffb040", 30, 380, { life: 0.8, g: -60, size: 3.2 });
    floaters.push({ x: e.x, y: e.y - 70, text: "Dragon's Fear", life: 1.4, color: "#ffc070", size: 26 });
    shake = Math.max(shake, 9); screenFlash = Math.max(screenFlash, 0.1);
  }
  else if (e.type === "jwSwap") { // วงเงาสีน้ำเงินที่ทั้งสองจุดที่สลับกัน
    illRing(e.x, e.y, 90, "70,120,255", 0.4, 5, { flat: 0.8 });
    illRing(e.tx, e.ty, 90, "70,120,255", 0.4, 5, { flat: 0.8 });
    illSparks(e.x, e.y, "#7aa8ff", 10, 260, { life: 0.4 });
    floaters.push({ x: e.tx, y: e.ty - 50, text: "Shadow Exchange", life: 0.9, color: "#9fc0ff", size: 20 });
  }
  else if (e.type === "slashFx" && /^jw_/.test(e.fx || "")) jwSlashSpark(e);
  else if (e.type === "wave" && e.style === "monarch") jwDomainFx(e);
  else if (e.type === "arise") jwAriseFx(e);
  else if (e.type === "jwLevel") jwLevelFx(e);
  else if (e.type === "bloodlust") jwBloodFx(e);
  else if (e.type === "domain") jwDomainBuffFx(e);
  else if (e.type === "soulDrop") { illSparks(e.x, e.y, "#cdb4ff", 8, 160, { ang: -Math.PI / 2, spread: 1.2, g: -120, life: 0.7, size: 2.4 }); illRing(e.x, e.y, 36, "170,120,255", 0.4, 2, { flat: 0.7 }); }
  else if (e.type === "extractTry") jwExtractFx(e);
  else if (e.type === "soulLost") { illSparks(e.x, e.y, "#7a6a9a", 14, 200, { life: 0.6, g: 40 }); floaters.push({ x: e.x, y: e.y - 40, text: "วิญญาณสลาย", life: 1.0, color: "#9a8ab8", size: 18 }); }
  else if (e.type === "shadowRise") jwShadowRiseFx(e);
  else if (e.type === "vanish") jwVanishFx(e, true);
  else if (e.type === "vanishBreak") jwVanishFx(e, false);
}

// เลเวลอัพ: คอลัมน์แสงม่วงพุ่งขึ้น + ตัวอักษร LEVEL UP
function jwLevelFx(e) {
  const c = e.who && e.who.def.jwLevel;
  illRing(e.x, e.y, 120, "138,77,255", 0.6, 4, { flat: 0.7 });
  illSparks(e.x, e.y, "#c9a8ff", 14, 260, { ang: -Math.PI / 2, spread: 0.9, g: -140, life: 0.8, size: 3 });
  floaters.push({ x: e.x, y: e.y - 78, text: "LEVEL UP! Lv." + jwLvText(e.lv, c), life: 1.1, color: "#d9c2ff", size: 26 });
  let yy = 140;
  const note = (txt, col, size, life) => { floaters.push({ x: e.x, y: e.y - yy, text: txt, life: life || 2.2, color: col, size: size || 22 }); yy += 30; };
  if (e.weapon) { // เปลี่ยนอาวุธ: วงแสงตามสีมีดแต่ละเล่ม
    const pals = e.pals || [];
    pals.forEach((pl, i) => {
      illRing(e.x, e.y, 200 - i * 40, JW_PAL_RGB[pl] || "255,255,255", 0.8, 6, { flat: 0.7, delay: i * 0.1 });
      illSparks(e.x, e.y, (JW_PALS[pl] || JW_PAL).mid, 22, 340, { ang: -Math.PI / 2, spread: 1.2, g: -150, life: 1.0, size: 3.2 });
    });
    note("อาวุธใหม่: " + e.weapon, "#ffffff", 24, 2.6);
    screenFlash = Math.max(screenFlash, 0.15);
    shake = Math.max(shake, 8);
  }
  if (e.unlocked && e.unlocked.length) note("ปลดล็อก: " + e.unlocked.join(", "), "#ffd9a8", 22);
  if (e.replaced && e.replaced.length) note("แทนที่: " + e.replaced.join(", "), "#ffb0b0", 20);
  if (e.blitz) note("เร็วเหนือ Beru! วาร์ปเงาเป็น Blitz", "#c9b0ff", 22);
  if (e.eliteNew && e.eliteNew.length) note("Elite ใหม่: " + e.eliteNew.join(", "), "#bfe6ff", 22);
}

// Monarch's Domain: คลื่นสีน้ำเงินน้ำแข็งแผ่ออกจาก Jin-Woo ถึงระยะ ทหารเงาในระยะเรืองขึ้น
function jwDomainBuffFx(e) {
  illRing(e.x, e.y, e.range, "70,170,255", 0.9, 9, { flat: 0.78 });
  illRing(e.x, e.y, e.range * 0.6, "190,235,255", 0.7, 5, { flat: 0.78, delay: 0.08 });
  illRune(e.x, e.y, 170, "70,170,255", 1.1, { pts: 8, spin: 1.5 });
  illSparks(e.x, e.y, "#8fd0ff", 30, 300, { life: 1.0, g: -120, size: 3 });
  floaters.push({ x: e.x, y: e.y - 78, text: "MONARCH'S DOMAIN " + (e.n ? "▲+50%" : ""), life: 1.4, color: "#bfe6ff", size: 26 });
  shake = Math.max(shake, 6);
  screenFlash = Math.max(screenFlash, 0.08);
}

// Arise ดึงวิญญาณ: เส้นแสงม่วงจากวิญญาณไปหา Jin-Woo ทุกครั้งที่ลอง  ติด = พุ่งเป็นประกายขาว / ไม่ติด = ควันดำแตก
function jwExtractFx(e) {
  illRune(e.x, e.y, 70, "138,77,255", 0.7, { pts: 4, spin: 3 });
  illSparks(e.ox, e.oy, "#c9a8ff", 8, 220, { ang: Math.atan2(e.y - e.oy, e.x - e.ox), spread: 0.3, life: 0.4, size: 2.4 });
  floaters.push({ x: e.x, y: e.y - 46, text: e.ok ? "ARISE!" : "Arise... (" + e.n + "/3)", life: 0.9, color: e.ok ? "#e6d8ff" : "#9a8ab8", size: e.ok ? 28 : 20 });
  if (!e.ok) { spawnParticles(e.x, e.y, "#12062a", 10, 180); shake = Math.max(shake, 2); }
}

// วิญญาณลุกขึ้นเป็นทหารเงา
function jwShadowRiseFx(e) {
  illRune(e.x, e.y, 100, "138,77,255", 1.0, { pts: 6, spin: 2 });
  illRing(e.x, e.y, 120, "138,77,255", 0.7, 5, { flat: 0.7 });
  illSparks(e.x, e.y, "#8a4dff", 26, 280, { ang: -Math.PI / 2, spread: 1.1, g: -150, life: 1.0, size: 3 });
  illSparks(e.x, e.y, "#ffffff", 10, 220, { ang: -Math.PI / 2, spread: 0.8, g: -120, life: 0.8, size: 2.2 });
  spawnParticles(e.x, e.y, "#12062a", 22, 240);
  floaters.push({ x: e.x, y: e.y - 70, text: e.name, life: 1.4, color: "#c9a8ff", size: 24 });
  shake = Math.max(shake, 5);
  screenFlash = Math.max(screenFlash, 0.08);
}

// วิญญาณที่ลอยรออยู่: เปลวม่วงโปร่งแสงเต้นช้าๆ ใกล้หมดเวลา = กะพริบ (วาดในพิกัดโลก)
function drawSoul(so) {
  const t = performance.now() / 1000, left = so.life - so.t;
  const a = left < 5 ? 0.35 + 0.35 * Math.sin(t * 14) : 0.75;
  const bob = Math.sin(t * 2.5 + so.x * 0.05) * 5, r = Math.max(10, Math.min(24, so.r * 0.6));
  ctx.save();
  ctx.globalAlpha = Math.max(0.1, a);
  ctx.translate(so.x, so.y - 8 + bob);
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 1.5);
  g.addColorStop(0, "rgba(240,230,255,0.95)"); g.addColorStop(0.5, "rgba(150,100,255,0.55)"); g.addColorStop(1, "rgba(90,40,200,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); // หางเปลว
  ctx.moveTo(-r * 0.6, 0); ctx.quadraticCurveTo(0, r * 2.6 + Math.sin(t * 6) * 4, r * 0.6, 0); ctx.fill();
  ctx.fillStyle = "rgba(20,6,48,0.85)"; // ตา 2 ข้าง
  ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.1, r * 0.14, 0, Math.PI * 2); ctx.arc(r * 0.3, -r * 0.1, r * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ทหารเงา: วงม่วงใต้เท้า + ป้ายชื่อ (ตัวภาพย้อมม่วงด้วย filter ใน render-loop)
function drawShadowMark(f) {
  const t = performance.now() / 1000, p = 0.5 + 0.5 * Math.sin(t * 3 + f.x * 0.02);
  ctx.save();
  ctx.translate(f.x, f.y + f.r * 0.8); ctx.scale(1, 0.34);
  const buff = f.domainT > 0; // ติดบัฟ Monarch's Domain: วงสว่างขึ้น + 2 ชั้น
  ctx.strokeStyle = buff ? "rgba(190,235,255," + (0.7 + 0.3 * p).toFixed(2) + ")" : "rgba(70,170,255," + (0.5 + 0.3 * p).toFixed(2) + ")"; ctx.lineWidth = buff ? 5 : 4;
  ctx.beginPath(); ctx.arc(0, 0, f.r * (1.0 + 0.08 * p), 0, Math.PI * 2); ctx.stroke();
  if (buff) { ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, f.r * (1.25 + 0.1 * p), 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
}

// ย้อมสีม่วงเข้มทับทหารเงา (วงกลมโปร่งแสงเดียว ถูกกว่า filter มาก)
function drawShadowTint(f) {
  ctx.save();
  ctx.globalAlpha = 0.42; ctx.fillStyle = "#3a1494";
  ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 0.95, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Bloodlust: คลื่นแดงเข้มแผ่ออกถึงระยะ + ควันแดงลอยขึ้น
function jwBloodFx(e) {
  illRing(e.x, e.y, e.range, "200,20,40", 0.8, 9, { flat: 0.78 });
  illRing(e.x, e.y, e.range * 0.65, "255,60,80", 0.7, 5, { flat: 0.78, delay: 0.08 });
  illRing(e.x, e.y, e.range * 0.3, "255,200,200", 0.5, 3, { flat: 0.78, delay: 0.16 });
  illRune(e.x, e.y, 150, "220,30,50", 1.0, { pts: 5, spin: -2 });
  illSparks(e.x, e.y, "#ff2a3a", 34, 320, { life: 1.0, g: -130, size: 3.2 });
  spawnParticles(e.x, e.y, "#3a0610", 30, 300);
  floaters.push({ x: e.x, y: e.y - 78, text: "BLOODLUST", life: 1.2, color: "#ff5a6a", size: 30 });
  shake = Math.max(shake, 8);
  screenFlash = Math.max(screenFlash, 0.1);
}

// ศัตรูที่ติด Bloodlust: วงแดงเต้นใต้เท้า + หยดเลือดลอยขึ้น + ลูกศรลง (วาดในพิกัดโลก เรียกจาก render-loop)
function drawBloodMark(f) {
  if (!(f.bloodT > 0) || f.hp <= 0) return;
  const t = performance.now() / 1000, p = 0.5 + 0.5 * Math.sin(t * 5 + f.x * 0.02);
  ctx.save();
  ctx.translate(f.x, f.y + f.r * 0.8); ctx.scale(1, 0.34);
  ctx.strokeStyle = "rgba(255,40,60," + (0.5 + 0.3 * p).toFixed(2) + ")"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, f.r * (1.0 + 0.1 * p), 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.font = "800 13px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.75)"; ctx.strokeText("▼ -50%", f.x, f.y - f.r - 24);
  ctx.fillStyle = "#ff6070"; ctx.fillText("▼ -50%", f.x, f.y - f.r - 24);
  ctx.restore();
}

// หายตัว / โผล่ตัว: ควันเงาม่วงดำ + ภาพเงาตกค้าง (start = ตอนหาย, ไม่ใช่ = ตอนโผล่ด้วยการโจมตี)
function jwVanishFx(e, start) {
  const f = e.owner;
  const key = typeof charKey === "function" && f ? charKey(f.def) : null;
  if (key && start) ghosts.push({ key, x: e.x, y: e.y, r: f.r, vy: 0, facing: f.facing, frame: "idle", form: f.form, life: 0.4, tint: "violet" });
  illDust(e.x, e.y, 16, 170, "rgba(40,12,90,0.85)");
  illRing(e.x, e.y, start ? 110 : 140, start ? "110,60,210" : "255,60,80", 0.45, 5, { flat: 0.8 });
  illSparks(e.x, e.y, start ? "#9a6cff" : "#ff5a6a", 16, 320, { life: 0.5, g: -60 });
  spawnParticles(e.x, e.y, "#12062a", 18, 240);
  if (!start && f && f.ambushMult) floaters.push({ x: e.x, y: e.y - 70, text: "AMBUSH!", life: 0.9, color: "#ff8a98", size: 26 });
  shake = Math.max(shake, start ? 2 : 5);
}

// ใบมีด 1 เล่ม วาดข้างตัว (side = ตำแหน่งบน/ล่าง -1..1, swing = ท่าแกว่ง 0..1)
function jwBladeAt(f, side, pal, len, wid, glow, swing, alpha) {
  const face = f.facing || 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(f.x + face * f.r * 0.8, f.y + f.r * 0.25 + side * f.r * 0.22);
  ctx.rotate((face > 0 ? 0.5 : Math.PI - 0.5) + face * side * swing * 1.5);
  ctx.shadowColor = pal.glow; ctx.shadowBlur = glow;
  ctx.fillStyle = pal.mid;
  ctx.beginPath(); ctx.moveTo(0, -wid); ctx.lineTo(len, 0); ctx.lineTo(0, wid); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = pal.core;
  ctx.beginPath(); ctx.moveTo(0, -wid * 0.35); ctx.lineTo(len * 0.9, 0); ctx.lineTo(0, wid * 0.35); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#2a2230"; ctx.fillRect(-9, -wid * 0.9, 9, wid * 1.8); // ด้ามมีด
  ctx.restore();
}

// อาวุธในมือตามเลเวล (c.weapons): มีดสั้น -> Venom Fang -> Venom Fang + Knight Killer -> Demon King's Daggers -> Kamish's Wrath
function drawJwWeapons(f) {
  const c = f.def.jwLevel;
  if (!c || f.hp <= 0) return;
  const lv = f.jwLv || 0;
  let wp = c.weapons[0];
  for (const w of c.weapons) if (lv >= w.from) wp = w;
  const vis = f.vanishT > 0 ? 0.2 : 1; // หายตัวอยู่ = มีดจางตามตัว
  const sw = f.cast && f.cast.sk.type === "slash" ? Math.sin(Math.min(1, f.cast.t / 0.3) * Math.PI) : 0;
  const n = wp.pals.length, glow = wp.from > 0 ? 14 : 4, len = f.r * (wp.big ? 1.4 : wp.from > 0 ? 0.98 : 0.8), wid = wp.big ? 8 : wp.from > 0 ? 5 : 4;
  wp.pals.forEach((pl, i) => jwBladeAt(f, n === 1 ? 0 : i === 0 ? -1 : 1, JW_PALS[pl] || JW_PAL, len, wid, glow, sw, vis));
}

// ดาบของ Igris (Elite): ดาบยาวเหล็ก / ตั้งแต่ Lv.igrisSwordAt ของ Jin-Woo = Demon King's Longsword (ยาวขึ้น เรืองม่วงแดง)
function drawEliteWeapon(f) {
  if (f.hp <= 0 || !f.elite || f.def.__key !== "mc_ally_igris") return;
  const dk = !!f.dkSword, sw = f.cast && f.cast.sk.type === "slash" ? Math.sin(Math.min(1, f.cast.t / 0.3) * Math.PI) : 0;
  jwBladeAt(f, 0, dk ? JW_PALS.d : JW_PALS.s, f.r * (dk ? 2.0 : 1.5), dk ? 7 : 6, dk ? 16 : 2, sw, 1);
}

// ป้ายเลเวลเหนือหัว (วาดในพิกัดโลก เรียกจาก render-loop)
function drawJwLevel(f) {
  if (!f.def.jwLevel || f.hp <= 0) return;
  const txt = "Lv." + jwLvText(f, f.def.jwLevel), y = f.y - f.r - 14;
  ctx.save();
  if (f.vanishT > 0) ctx.globalAlpha = 0.45;
  ctx.font = "800 18px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  const w = ctx.measureText(txt).width + 14;
  ctx.fillStyle = "rgba(20,6,48,0.78)"; ctx.fillRect(f.x - w / 2, y - 16, w, 22);
  ctx.strokeStyle = "#8a4dff"; ctx.lineWidth = 1.5; ctx.strokeRect(f.x - w / 2, y - 16, w, 22);
  ctx.fillStyle = "#e6d8ff"; ctx.fillText(txt, f.x, y);
  ctx.restore();
}

// Arise: เงาม่วงพุ่งขึ้นจากพื้น วงรูนแดงเข้ม แล้วอัศวินเงาโผล่ขึ้นมา
function jwAriseFx(e) {
  illRune(e.x, e.y, 110, "190,40,60", 1.0, { pts: 6, spin: 2 });
  illRune(e.x, e.y, 64, "235,200,255", 0.8, { pts: 4, spin: -3 });
  illRing(e.x, e.y, 150, "138,77,255", 0.8, 6, { flat: 0.7 });
  illRing(e.x, e.y, 80, "255,120,140", 0.6, 3, { flat: 0.7, delay: 0.1 });
  illSparks(e.x, e.y, "#8a4dff", 30, 300, { ang: -Math.PI / 2, spread: 1.1, g: -160, life: 1.0, size: 3.2 });
  if (e.elite) floaters.push({ x: e.x, y: e.y - 110, text: "Arise: " + String(e.name || "").replace(/^Shadow /, ""), life: 1.8, color: "#d9c4ff", size: 28 });
  illSparks(e.x, e.y, "#d62a44", 16, 220, { ang: -Math.PI / 2, spread: 1.4, g: -110, life: 0.8, size: 2.6 });
  spawnParticles(e.x, e.y, "#12062a", 26, 260);
  if (e.ox !== undefined) illSparks(e.ox, e.oy, "#6a3ad8", 12, 200, { life: 0.6, g: -60 }); // เจ้าของร่ายอยู่
  floaters.push({ x: e.x, y: e.y - 70, text: "ARISE!", life: 1.3, color: "#c9a8ff", size: 34 });
  sfx.dash();
  shake = Math.max(shake, 6);
  screenFlash = Math.max(screenFlash, 0.08);
}

// ออร่าเงาใต้เท้า: วงเงาเต้นช้าๆ + ควันม่วงลอยขึ้นเป็นระยะ (วาดก่อนตัวละคร จึงอยู่ด้านหลัง)
function drawJwAura(f) {
  if (f.hp <= 0 || f.vanishT > 0) return;
  const t = performance.now() / 1000, p = 0.5 + 0.5 * Math.sin(t * 3 + f.x * 0.01);
  ctx.save();
  ctx.translate(f.x, f.y + f.r * 0.8);
  ctx.scale(1, 0.34);
  const R = f.r * (1.25 + 0.12 * p);
  const g = ctx.createRadialGradient(0, 0, R * 0.15, 0, 0, R);
  g.addColorStop(0, "rgba(120,60,230,0.55)");
  g.addColorStop(0.6, "rgba(50,15,110,0.4)");
  g.addColorStop(1, "rgba(20,5,50,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (!(paused || modalPause) && Math.random() < 0.22) illSparks(f.x + (Math.random() - 0.5) * f.r, f.y + f.r * 0.6, "#8a4dff", 1, 45, { life: 0.9, g: -90, size: 2.6 });
}
