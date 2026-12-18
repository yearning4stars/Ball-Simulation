// fx-redmist-warden.js — เอฟเฟกต์ Red Mist / Warden / คลื่นเสียง
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)


// ---------- The Red Mist: เอฟเฟกต์ (รอยฟันแบบเสี้ยวพระจันทร์ / จุดกระทบ / ออร่า / จอวิเคราะห์ท่าศัตรู) ----------
let rmImpacts = []; // จุดกระทบ: {kind, x, y, ang, t, life, power}
let rmReads = []; // จอวิเคราะห์ท่าศัตรู: {fighter, owner, name, kind, certain, next, t, life}
const RM_KIND_TH = { melee: "ประชิด", ranged: "ระยะไกล", aoe: "วงกว้าง", utility: "สกิลเสริม" };
const RM_PAL = {
  levelslash: { out: "#8f0b21", mid: "#ff3a55", core: "#fff1f3" },
  split: { out: "#4a0010", mid: "#ff1f45", core: "#ffffff" },
  vertical: { out: "#5c0014", mid: "#ff2b4d", core: "#ffffff" },
  blunt: { out: "#6b1424", mid: "#ff8a9a", core: "#ffffff" },
  focus: { out: "#7d1a2c", mid: "#ffa4b0", core: "#ffffff" },
  counter: { out: "#c8102e", mid: "#ffd0d6", core: "#ffffff" },
  slash: { out: "#8f0b21", mid: "#ff3a55", core: "#ffffff" },
};

function clearRmFx() { rmImpacts = []; rmReads = []; }

// เสี้ยวพระจันทร์: ความหนาเรียวหัวท้าย วาดเฉพาะช่วง [from, to] ของส่วนโค้ง (0-1)
function rmCrescent(a0, a1, R, W, from, to, fill, blur, glow) {
  const N = 40;
  ctx.beginPath();
  const pt = (t, side) => {
    const a = a0 + (a1 - a0) * t;
    const th = W * Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.65);
    const rr = R + side * th / 2;
    return [Math.cos(a) * rr, Math.sin(a) * rr];
  };
  const i0 = Math.floor(from * N), i1 = Math.ceil(to * N);
  for (let i = i0; i <= i1; i++) { const [x, y] = pt(i / N, 1); i === i0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  for (let i = i1; i >= i0; i--) { const [x, y] = pt(i / N, -1); ctx.lineTo(x, y); }
  ctx.closePath();
  ctx.shadowColor = glow; ctx.shadowBlur = blur;
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowBlur = 0;
}

// รอยฟันของตัวละครที่มี fxStyle "redmist": o = ตัวฟัน (ระบบย้ายมาที่ตัวฟันแล้ว) k = 0..1 ตามอายุ
function drawRmSlash(s, k) {
  const pal = RM_PAL[s.fx] || RM_PAL.slash;
  const full = s.arc >= 360;
  const half = full ? Math.PI : (s.arc * Math.PI) / 360;
  const a0 = s.ang - half, a1 = s.ang + half;
  const R = s.reach * 0.8;
  ctx.save();
  ctx.lineCap = "round";
  if (s.fx === "vertical") {
    // Greater Split: Vertical: ลำแสงฟันแนวตรงยาว + รอยแยกที่เปิดออกกลางลำ
    const L = s.reach * Math.min(1, k * 6);
    ctx.rotate(s.ang);
    const fade = Math.max(0, 1 - Math.max(0, k - 0.15) / 0.85);
    ctx.globalAlpha *= fade;
    ctx.shadowColor = pal.mid; ctx.shadowBlur = 30;
    const grad = ctx.createLinearGradient(0, 0, L, 0);
    grad.addColorStop(0, "rgba(255,255,255,0.9)"); grad.addColorStop(0.5, pal.mid); grad.addColorStop(1, pal.out);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -3); ctx.lineTo(L * 0.25, -17 * (1 - k * 0.5)); ctx.lineTo(L, 0); ctx.lineTo(L * 0.25, 17 * (1 - k * 0.5)); ctx.lineTo(0, 3); ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = pal.core; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L, 0); ctx.stroke();
    // รอยแยกเปิดออก
    const gap = 6 + k * 26;
    ctx.strokeStyle = "rgba(20,0,6,0.85)"; ctx.lineWidth = 5;
    for (const sd of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(L * 0.1, sd * gap * 0.3); ctx.lineTo(L, sd * gap); ctx.stroke();
    }
    ctx.strokeStyle = pal.mid; ctx.lineWidth = 2;
    for (const sd of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(L * 0.1, sd * gap * 0.3); ctx.lineTo(L, sd * gap); ctx.stroke();
    }
    ctx.fillStyle = "#fff"; ctx.shadowColor = pal.mid; ctx.shadowBlur = 24; // ประกายปลายลำ
    ctx.beginPath(); ctx.arc(L, 0, 9 * (1 - k * 0.6), 0, Math.PI * 2); ctx.fill();
  } else if (s.fx === "counter") {
    // Retaliate: รอยกากบาทสวนกลับ
    const d = s.reach * 0.55;
    ctx.translate(Math.cos(s.ang) * d, Math.sin(s.ang) * d);
    ctx.globalAlpha *= Math.max(0, 1 - k);
    ctx.shadowColor = pal.out; ctx.shadowBlur = 18;
    const len = 62 * Math.min(1, k * 4 + 0.3);
    for (const da of [Math.PI / 4, -Math.PI / 4]) {
      ctx.save(); ctx.rotate(s.ang + da);
      ctx.strokeStyle = pal.out; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(len, 0); ctx.stroke();
      ctx.strokeStyle = pal.core; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(len, 0); ctx.stroke();
      ctx.restore();
    }
  } else {
    const big = s.fx === "split";
    const W = big ? 54 : s.fx === "blunt" || s.fx === "focus" ? 46 : 34;
    const prog = Math.min(1, k * 3);
    const tail = Math.max(0, prog - 0.8);
    const fade = Math.max(0, 1 - Math.max(0, k - 0.3) / 0.7);
    // ภาพติดตา 3 ชั้นด้านหลัง
    for (let e = 3; e >= 1; e--) {
      ctx.globalAlpha = 0.16 * fade * (4 - e) / 3;
      rmCrescent(a0 - e * 0.09, a1 - e * 0.09, R * (1 - e * 0.025), W * 0.8, tail, prog, pal.out, 0, pal.out);
    }
    ctx.globalAlpha = fade;
    rmCrescent(a0, a1, R, W, tail, prog, pal.out, 26, pal.mid);
    rmCrescent(a0, a1, R, W * 0.62, tail, prog, pal.mid, 14, pal.mid);
    rmCrescent(a0, a1, R, W * 0.28, tail, prog, pal.core, 8, "#fff");
    if (big) { // Greater Split: Horizontal: เส้นฟันทะลุฉากทั้งแนว
      ctx.rotate(s.ang);
      ctx.globalAlpha = fade * 0.8;
      const g = ctx.createLinearGradient(0, -2, 0, 2);
      ctx.strokeStyle = pal.core; ctx.lineWidth = 3;
      ctx.shadowColor = pal.mid; ctx.shadowBlur = 20;
      ctx.beginPath(); ctx.moveTo(R * 0.2, -R * 0.9 * prog); ctx.lineTo(R * 0.2, R * 0.9 * prog); ctx.stroke();
    }
  }
  ctx.restore();
}

// ประกายตามแนวฟันตอนเริ่มฟัน
function rmSlashSparks(e) {
  const pal = RM_PAL[e.fx] || RM_PAL.slash;
  const full = e.arc >= 360;
  const half = full ? Math.PI : (e.arc * Math.PI) / 360;
  const n = e.fx === "split" ? 34 : e.fx === "vertical" ? 22 : 16;
  for (let i = 0; i < n; i++) {
    const t = Math.random();
    let a, rr;
    if (e.fx === "vertical") { a = e.ang; rr = e.reach * t; } else { a = e.ang - half + half * 2 * t; rr = e.reach * 0.8 + (Math.random() - 0.5) * 30; }
    const px = e.x + Math.cos(a) * rr, py = e.y + Math.sin(a) * rr;
    const out = e.fx === "vertical" ? e.ang + Math.PI / 2 * (Math.random() < 0.5 ? -1 : 1) : a + (Math.random() - 0.5) * 0.8;
    const sp = 120 + Math.random() * 260;
    particles.push({ x: px, y: py, vx: Math.cos(out) * sp, vy: Math.sin(out) * sp, life: 0.35 + Math.random() * 0.3, color: Math.random() < 0.4 ? "#ffffff" : Math.random() < 0.5 ? pal.mid : pal.out, size: 3 + Math.random() * 3 });
  }
}

function rmAddImpact(e) {
  const fx = e.fx;
  const big = Math.min(1.6, 0.6 + (e.power || 8) / 28);
  if (fx === "vertical") {
    rmImpacts.push({ kind: "crack", x: e.x, y: e.y, ang: e.ang, t: 0, life: 1.0, power: big, seed: Math.random() * 1000 });
    rmImpacts.push({ kind: "ring", x: e.x, y: e.y, ang: e.ang, t: 0, life: 0.5, power: big * 1.1 });
    shake = Math.max(shake, 16);
  } else if (fx === "split") {
    rmImpacts.push({ kind: "burst", x: e.x, y: e.y, ang: e.ang, t: 0, life: 0.45, power: big * 1.2, seed: Math.random() * 1000 });
    rmImpacts.push({ kind: "ring", x: e.x, y: e.y, ang: e.ang, t: 0, life: 0.55, power: big });
    shake = Math.max(shake, 13);
  } else if (fx === "blunt" || fx === "focus" || fx === "dash") {
    rmImpacts.push({ kind: "ring", x: e.x, y: e.y, ang: e.ang, t: 0, life: 0.45, power: big });
    rmImpacts.push({ kind: "burst", x: e.x, y: e.y, ang: e.ang, t: 0, life: 0.3, power: big * 0.8, seed: Math.random() * 1000 });
    shake = Math.max(shake, 9);
  } else if (fx === "counter") {
    rmImpacts.push({ kind: "burst", x: e.x, y: e.y, ang: e.ang, t: 0, life: 0.35, power: big, seed: Math.random() * 1000, white: true });
    rmImpacts.push({ kind: "ring", x: e.x, y: e.y, ang: e.ang, t: 0, life: 0.35, power: big * 0.8 });
    shake = Math.max(shake, 8);
  } else { // levelslash / อื่นๆ
    rmImpacts.push({ kind: "burst", x: e.x, y: e.y, ang: e.ang, t: 0, life: 0.34, power: big, seed: Math.random() * 1000 });
    shake = Math.max(shake, 7);
  }
  spawnParticles(e.x, e.y, "#ff3a55", 8 + Math.round(big * 8), 260);
  spawnParticles(e.x, e.y, "#ffffff", 5, 320);
}

function rmSeeded(seed) { let s = seed; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

function drawRmImpacts(dt) {
  for (const im of rmImpacts) {
    im.t += dt;
    if (im.t < 0) continue; // รอเริ่ม (วงที่หน่วงเวลา)
    const k = Math.min(1, im.t / im.life);
    ctx.save();
    ctx.translate(im.x, im.y);
    ctx.globalCompositeOperation = "lighter";
    if (im.kind === "ring") {
      for (let r = 0; r < 2; r++) {
        const kk = Math.max(0, k - r * 0.12);
        ctx.globalAlpha = (1 - kk) * 0.9;
        ctx.strokeStyle = r === 0 ? "#ff4d63" : "#ffffff";
        ctx.lineWidth = (r === 0 ? 8 : 3) * (1 - kk) + 1;
        ctx.beginPath(); ctx.arc(0, 0, (20 + 90 * kk) * im.power, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (im.kind === "burst") {
      const rnd = rmSeeded(im.seed);
      const n = 11;
      for (let i = 0; i < n; i++) {
        const a = im.ang + Math.PI + (rnd() - 0.5) * 2.6 + (i % 2 ? Math.PI : 0) * 0; // กระจายออกเกือบรอบ เน้นย้อนทิศฟัน
        const aa = rnd() < 0.5 ? a : im.ang + (rnd() - 0.5) * 1.6;
        const len = (30 + rnd() * 60) * im.power;
        const d0 = 8 + k * 30, d1 = d0 + len * (1 - k * 0.5);
        ctx.globalAlpha = (1 - k) * 0.95;
        ctx.strokeStyle = im.white || i % 3 === 0 ? "#ffffff" : "#ff3a55";
        ctx.lineWidth = 3.5 * (1 - k) + 0.6;
        ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(Math.cos(aa) * d0, Math.sin(aa) * d0); ctx.lineTo(Math.cos(aa) * d1, Math.sin(aa) * d1); ctx.stroke();
      }
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 55 * im.power);
      g.addColorStop(0, "rgba(255,255,255," + (0.8 * (1 - k)).toFixed(2) + ")");
      g.addColorStop(0.4, "rgba(255,40,70," + (0.5 * (1 - k)).toFixed(2) + ")");
      g.addColorStop(1, "rgba(255,0,40,0)");
      ctx.globalAlpha = 1; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 55 * im.power, 0, Math.PI * 2); ctx.fill();
    } else if (im.kind === "crack") {
      // รอยแตกบนพื้นแนวฟัน: เส้นซิกแซกแตกกิ่ง ค่อยๆ จาง
      ctx.globalCompositeOperation = "source-over";
      const rnd = rmSeeded(im.seed);
      const grow = Math.min(1, im.t / 0.12);
      ctx.globalAlpha = 1 - Math.max(0, k - 0.4) / 0.6;
      ctx.rotate(im.ang);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (let b = -2; b <= 2; b++) {
        let x = 0, y = 0;
        const len = (b === 0 ? 230 : 120 + rnd() * 70) * im.power * grow;
        ctx.beginPath(); ctx.moveTo(0, 0);
        const steps = 9;
        for (let i = 1; i <= steps; i++) { x = (len * i) / steps; y = b * 14 * (i / steps) + (rnd() - 0.5) * 16; ctx.lineTo(x, y); }
        ctx.strokeStyle = "rgba(15,0,5,0.9)"; ctx.lineWidth = 6 - Math.abs(b); ctx.stroke();
        ctx.strokeStyle = "rgba(255,50,80," + (0.8 * (1 - k)).toFixed(2) + ")"; ctx.lineWidth = 2; ctx.stroke();
      }
    }
    ctx.restore();
  }
  rmImpacts = rmImpacts.filter((im) => im.t < im.life);
}

// ออร่า Red Mist (วาดใต้ตัวละคร): หมอกแดงวน (มากขึ้นตาม Red Mist stacks) / โล่ Focus Spirit / ชั้น Strength / วง Retaliate
function drawRmAura(f) {
  const t = performance.now() / 1000;
  const R = f.r;
  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.ego) {
    const st = f.redMist || 0;
    const n = 7 + st * 2;
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < n; i++) {
      const a = t * (0.8 + 0.12 * (i % 4)) + (i * Math.PI * 2) / n;
      const rad = R * (1.0 + 0.28 * Math.sin(t * 2.1 + i));
      const cx = Math.cos(a) * rad, cy = Math.sin(a) * rad * 0.85 - R * 0.1;
      const rr = R * (0.34 + 0.06 * st);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
      g.addColorStop(0, "rgba(255,40,70," + (0.32 + 0.04 * st) + ")");
      g.addColorStop(1, "rgba(120,0,20,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < st; i++) { // ชั้น Red Mist: ดาบเล็กสีแดงโคจร
      const a = -t * 1.6 + (i * Math.PI * 2) / Math.max(1, st);
      ctx.save();
      ctx.translate(Math.cos(a) * R * 1.35, Math.sin(a) * R * 1.35);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = "#ff3a55"; ctx.shadowColor = "#ff1f45"; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(4, 5); ctx.lineTo(0, 2); ctx.lineTo(-4, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  if (f.guardT > 0) { // โล่ Focus Spirit: หกเหลี่ยมหมุน
    const a = Math.min(1, f.guardT / 0.2);
    ctx.globalAlpha = a;
    ctx.rotate(t * 1.2);
    ctx.shadowColor = "#ff8a9a"; ctx.shadowBlur = 16;
    ctx.strokeStyle = "#ffd0d6"; ctx.lineWidth = 4;
    ctx.fillStyle = "rgba(255,120,140,0.14)";
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const aa = (i * Math.PI) / 3; const x = Math.cos(aa) * R * 1.35, y = Math.sin(aa) * R * 1.35; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.rotate(-t * 2.4);
    ctx.lineWidth = 2; ctx.globalAlpha = a * 0.6;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const aa = (i * Math.PI) / 3; const x = Math.cos(aa) * R * 1.12, y = Math.sin(aa) * R * 1.12; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath(); ctx.stroke();
    ctx.globalAlpha = 1; ctx.rotate(t * 1.2);
  }
  ctx.shadowBlur = 0;
  if (f.strengthT > 0 && f.strength > 0) { // Strength: วงส้มเต้นตามจังหวะ + เม็ดตามจำนวนชั้น
    ctx.globalAlpha = Math.min(1, f.strengthT / 0.6);
    ctx.strokeStyle = "rgba(255,170,70," + (0.55 + 0.25 * Math.sin(t * 9)) + ")";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, R * (1.12 + 0.04 * Math.sin(t * 9)), 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ffb35a";
    for (let i = 0; i < f.strength; i++) {
      const a = -Math.PI / 2 + (i - (f.strength - 1) / 2) * 0.22;
      ctx.beginPath(); ctx.arc(Math.cos(a) * R * 1.12, Math.sin(a) * R * 1.12, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (f.def.retaliate) { // วง Retaliate: เต็มและกระพริบ = พร้อมสวนกลับ ไม่งั้นเดินเติมตามคูลดาวน์
    const rt = f.def.retaliate;
    const ready = f.retaliateCd <= 0;
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = ready ? "rgba(255,70,95," + (0.35 + 0.2 * Math.sin(t * 5)) + ")" : "rgba(255,255,255,0.25)";
    ctx.beginPath();
    const fill = ready ? 1 : 1 - f.retaliateCd / rt.cd;
    ctx.arc(0, 0, R * 1.06, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fill);
    ctx.stroke();
  }
  ctx.restore();
}

// จอวิเคราะห์ท่าศัตรู: เล็งวงกลมหมุน + วงเล็บมุม + ป้ายบอกท่าที่อ่านออก
function drawRmReads(dt) {
  const t = performance.now() / 1000;
  for (const r of rmReads) {
    r.t += dt;
    const g = r.fighter;
    if (!g || g.hp <= 0) { r.t = r.life; continue; }
    const k = r.t / r.life;
    const a = Math.min(1, r.t / 0.12) * (1 - Math.max(0, k - 0.6) / 0.4);
    const R = g.r * (1.55 - 0.15 * Math.min(1, r.t / 0.2));
    const col = r.certain ? "#ff3a55" : "#ffd35a";
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.globalAlpha = a;
    ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.shadowColor = col; ctx.shadowBlur = 10;
    ctx.save(); ctx.rotate(t * 1.8);
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.setLineDash([]);
    for (let i = 0; i < 4; i++) { // วงเล็บมุม
      ctx.save(); ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
      ctx.beginPath(); ctx.moveTo(R + 4, -10); ctx.lineTo(R + 4, 0); ctx.lineTo(R + 14, 0); ctx.stroke();
      ctx.restore();
    }
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-R * 0.5, 0); ctx.lineTo(R * 0.5, 0); ctx.moveTo(0, -R * 0.5); ctx.lineTo(0, R * 0.5); ctx.stroke(); // กากบาทกลาง
    // เส้นสแกนวิ่งขึ้นลง
    ctx.globalAlpha = a * 0.5;
    const sy = Math.sin(t * 6) * R * 0.8;
    ctx.beginPath(); ctx.moveTo(-R * 0.8, sy); ctx.lineTo(R * 0.8, sy); ctx.stroke();
    ctx.restore();
    // เส้นประจาก Red Mist ไปหาเป้า
    const o = r.owner;
    if (o && o.hp > 0) {
      ctx.save();
      ctx.globalAlpha = a * 0.45; ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.setLineDash([4, 8]);
      ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(g.x, g.y); ctx.stroke();
      ctx.restore();
    }
    // ป้าย
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = "center";
    ctx.font = "700 16px " + FONT;
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,0.75)";
    const line1 = (r.certain ? "อ่านออก: " : "คาดว่าจะใช้: ") + r.name;
    const line2 = "[" + (RM_KIND_TH[r.kind] || "") + "]";
    ctx.strokeText(line1, g.x, g.y - g.r - 38); ctx.fillStyle = col; ctx.fillText(line1, g.x, g.y - g.r - 38);
    ctx.font = "600 13px " + FONT;
    ctx.strokeText(line2, g.x, g.y - g.r - 22); ctx.fillStyle = "#ffffff"; ctx.fillText(line2, g.x, g.y - g.r - 22);
    ctx.restore();
  }
  rmReads = rmReads.filter((r) => r.t < r.life);
}

// ---------- Warden: Sonic Boom (ลำแสงวงคลื่น) / Roar (วงคำรามรอบตัว) / ประกายชาร์จ ----------
function drawSonicBeam(w) {
  const dx = Math.cos(w.ang), dy = Math.sin(w.ang);
  const front = w.r, tail = Math.max(w.r0, front - 380);
  if (front <= tail) return;
  const fade = Math.min(1, (w.maxR - w.r) / 160 + 0.15);
  const x0 = w.x + dx * tail, y0 = w.y + dy * tail, x1 = w.x + dx * front, y1 = w.y + dy * front;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.lineCap = "round";
  // แกนลำแสง: จางที่หาง สว่างที่หัว
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, "rgba(45,224,208,0)");
  g.addColorStop(0.7, "rgba(45,224,208,0.55)");
  g.addColorStop(1, "rgba(220,255,252,1)");
  ctx.shadowColor = "#2de0d0"; ctx.shadowBlur = 28;
  ctx.strokeStyle = g; ctx.lineWidth = 30;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(x0 + dx * (front - tail) * 0.4, y0 + dy * (front - tail) * 0.4); ctx.lineTo(x1, y1); ctx.stroke();
  // วงแหวนเสียงซ้อนกันตามแนวลำแสง (เหมือนเอฟเฟกต์ Sonic Boom ในเกม) ยิ่งไปข้างหน้ายิ่งกว้าง
  const gap = 46, phase = (w.r % gap);
  for (let d = front - phase; d > tail; d -= gap) {
    const k = (d - tail) / (front - tail); // 0 หาง .. 1 หัว
    const rx = 5 + k * 9, ry = 16 + k * 34;
    ctx.globalAlpha = fade * (0.25 + 0.75 * k);
    ctx.strokeStyle = k > 0.85 ? "#ffffff" : "#2de0d0";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(w.x + dx * d, w.y + dy * d, rx, ry, w.ang, 0, Math.PI * 2);
    ctx.stroke();
  }
  // หัวลำแสง
  ctx.globalAlpha = fade;
  ctx.fillStyle = "#e8fffd"; ctx.shadowColor = "#2de0d0"; ctx.shadowBlur = 24;
  ctx.beginPath(); ctx.arc(x1, y1, 13, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawRoarRing(w) {
  const fade = Math.max(0, 1 - w.r / w.maxR);
  for (let k = 0; k < 3; k++) {
    const rr = w.r - k * 34;
    if (rr < 10) continue;
    ctx.save();
    ctx.globalAlpha = Math.min(1, fade * 1.4) * (1 - k * 0.3);
    ctx.shadowColor = "#2de0d0"; ctx.shadowBlur = 22;
    ctx.strokeStyle = k === 0 ? "#bffcf6" : "#2de0d0";
    ctx.lineWidth = 16 - k * 4;
    ctx.beginPath(); ctx.arc(w.x, w.y, rr, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  // พื้นมืดจางๆ ภายในวง (ความมืดของ Warden)
  ctx.save();
  const g = ctx.createRadialGradient(w.x, w.y, w.r * 0.3, w.x, w.y, w.r);
  g.addColorStop(0, "rgba(2,12,18,0)");
  g.addColorStop(1, "rgba(2,20,28," + (0.35 * fade).toFixed(3) + ")");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ประกายชาร์จที่อกตอนกำลังเตรียม Sonic Boom + วงระเบิดตอนโดนเป้า
function drawWardenFx(b, dt) {
  for (const f of b.fighters) {
    const c = f.cast;
    if (!c || !c.sk.charge || c.fired || f.hp <= 0) continue;
    const need = c.sk.fireDelay || 0.8;
    const k = Math.min(1, c.t / need);
    const cx = f.x, cy = f.y - f.r * 0.1;
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.5 * k;
    ctx.shadowColor = "#2de0d0"; ctx.shadowBlur = 26;
    ctx.strokeStyle = "#2de0d0"; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const rr = f.r * (1.6 - ((k * 2 + i / 3) % 1) * 1.3);
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(4, rr), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = "#e8fffd";
    ctx.beginPath(); ctx.arc(cx, cy, 6 + k * 16, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const s of sonicBlasts) {
    s.t += dt;
    const k = s.t / 0.45;
    if (k >= 1) continue;
    ctx.save();
    ctx.globalAlpha = 1 - k;
    ctx.shadowColor = "#2de0d0"; ctx.shadowBlur = 24;
    ctx.strokeStyle = "#e8fffd"; ctx.lineWidth = 10 * (1 - k) + 2;
    ctx.beginPath(); ctx.arc(s.x, s.y, 20 + k * 110, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#2de0d0"; ctx.lineWidth = 6 * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(s.x, s.y, 10 + k * 70, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  sonicBlasts = sonicBlasts.filter((s) => s.t < 0.45);
}

// ---------- Knight ฟันกวาด: เสี้ยวแสงดาบสีเหล็ก ขอบแดงเลือดหมู (สีเดียวกับภาพ) 3 ชั้นไล่กัน + ประกายที่ปลาย ----------
function drawKnightSlash(w) {
  const fade = Math.max(0, 1 - w.r / w.maxR), cx = Math.cos(w.ang), cy = Math.sin(w.ang);
  for (let k = 0; k < 3; k++) {
    const r = w.r - k * 30;
    if (r < 14) continue;
    const h = w.halfArc * (1 - k * 0.12), a0 = w.ang - h, a1 = w.ang + h;
    const p0x = w.x + Math.cos(a0) * r, p0y = w.y + Math.sin(a0) * r, p1x = w.x + Math.cos(a1) * r, p1y = w.y + Math.sin(a1) * r;
    const c = r * (0.9 - k * 0.03);
    ctx.save();
    ctx.globalAlpha = Math.min(1, fade * 1.5) * (1 - k * 0.32);
    ctx.shadowColor = "#b02347"; ctx.shadowBlur = 18;
    const g = ctx.createLinearGradient(w.x + cx * r * 0.6, w.y + cy * r * 0.6, w.x + cx * r, w.y + cy * r);
    g.addColorStop(0, "rgba(142,138,168,0.5)"); g.addColorStop(0.7, "#cfcbe6"); g.addColorStop(1, "#f1eefb");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(p0x, p0y);
    ctx.arc(w.x, w.y, r, a0, a1);
    ctx.quadraticCurveTo(w.x + cx * c, w.y + cy * c, p0x, p0y);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = k === 0 ? "#e0365a" : "rgba(176,35,71,0.8)"; ctx.lineWidth = 3; ctx.lineCap = "round"; // ขอบนอกสีแดงเลือดหมู
    ctx.beginPath(); ctx.arc(w.x, w.y, r + 2, a0, a1); ctx.stroke();
    if (k === 0) { // ประกายสี่แฉกที่ปลายเสี้ยวทั้งสองด้าน
      for (const [sx, sy] of [[p0x, p0y], [p1x, p1y]]) {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.moveTo(sx, sy - 11); ctx.lineTo(sx + 2.5, sy - 2.5); ctx.lineTo(sx + 11, sy); ctx.lineTo(sx + 2.5, sy + 2.5); ctx.lineTo(sx, sy + 11); ctx.lineTo(sx - 2.5, sy + 2.5); ctx.lineTo(sx - 11, sy); ctx.lineTo(sx - 2.5, sy - 2.5); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
}

// ---------- คลื่นเสียง: ส่วนโค้งหลายชั้นแผ่ออกไปทางศัตรู ----------
function drawWaves(b) {
  for (const w of b.waves) {
    if (w.style === "sonicboom") { drawSonicBeam(w); continue; }
    if (w.style === "roar") { drawRoarRing(w); continue; }
    if (w.style === "witherburst") { drawWitherBurst(w); continue; }
    if (w.style === "knightslash") { drawKnightSlash(w); continue; }
    if (w.style === "beruroar") { drawBeruRoar(w); continue; }
    const fade = Math.max(0, 1 - w.r / w.maxR);
    for (let k = 0; k < 4; k++) {
      const rr = w.r - k * 24;
      if (rr < 8) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, fade * 1.3) * (1 - k * 0.22);
      ctx.shadowColor = w.color;
      ctx.shadowBlur = 16;
      ctx.strokeStyle = k === 0 ? "#ffffff" : w.color;
      ctx.lineWidth = 12 - k * 2.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(w.x, w.y, rr, w.ang - w.halfArc, w.ang + w.halfArc);
      ctx.stroke();
      ctx.restore();
    }
  }
}
