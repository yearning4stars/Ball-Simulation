// fx-characters.js — เอฟเฟกต์ Isagi / Wither / Hatsu / Luka
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)

// ---------- Meta Vision: ออร่าฟ้า ตา และเส้น "อนาคตที่มองเห็น" ----------
// เพิ่มวงคลื่นของ Isagi (สร้างตอน metaStart / dodge / kick) delay = รอกี่วินาทีก่อนเริ่มขยาย
function metaRing(x, y, r, col, life, lw, delay) {
  metaFx.push({ k: "ring", x, y, r, col, lw: lw || 3, d: delay || 0, t: 0, life: life + (delay || 0), dur: life });
}

// ออร่า: แสงเรืองฟ้า, วงประหมุนสวนทางกัน, เปลวฟ้าลอยขึ้น, ดวงตาเหนือหัวที่มองตามศัตรู + วงนับเวลาที่เหลือ
// ยิ่งเลือดน้อย (ซึ่งคูลดาวน์เดินเร็วขึ้น) ยิ่งมีสีทองปนและหมุนไวขึ้น = ตื่นตัว
function drawMetaAura(f) {
  const t = performance.now() / 1000;
  const c = f.cast;
  const lost = 1 - Math.max(0, f.hp) / f.maxHp;
  const fade = Math.max(0, Math.min(1, c.t / 0.25, (c.sk.duration - c.t) / 0.3)) * (1 - 0.45 * fatigueOf(f) * (0.65 + 0.35 * Math.sin(t * 14))); // เหนื่อย = ออร่าแกว่งจางลง
  const R = f.r * 1.5;
  const spin = 1 + lost * 1.5;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.globalCompositeOperation = "lighter";
  // แสงเรืองรอบตัว
  const g = ctx.createRadialGradient(0, 0, f.r * 0.4, 0, 0, R * 1.35);
  g.addColorStop(0, "rgba(79,184,255,0)");
  g.addColorStop(0.6, "rgba(79,184,255," + ((0.22 + 0.06 * Math.sin(t * 6)) * fade).toFixed(3) + ")");
  g.addColorStop(1, "rgba(79,184,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, R * 1.35, 0, Math.PI * 2); ctx.fill();
  // เปลวฟ้าลอยขึ้นรอบตัว
  for (let i = 0; i < 12; i++) {
    const ph = (t * 0.9 * spin + i / 12) % 1;
    const a = i * 2.399 + Math.sin(t + i) * 0.3;
    const rr = f.r * (0.75 + 0.45 * Math.sin(i * 1.9));
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr * 0.5 + f.r * 0.5 - ph * f.r * 1.9;
    const sz = (1 - ph) * f.r * 0.2 + 2;
    const gold = lost > 0.5 && i % 3 === 0;
    const fg = ctx.createRadialGradient(x, y, 0, x, y, sz * 2.2);
    fg.addColorStop(0, gold ? "rgba(255,230,140," + (0.9 * (1 - ph) * fade).toFixed(3) + ")" : "rgba(190,240,255," + (0.9 * (1 - ph) * fade).toFixed(3) + ")");
    fg.addColorStop(1, "rgba(79,184,255,0)");
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.ellipse(x, y, sz * 1.2, sz * 2.2, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  // วงหมุนสวนทางกัน 2 ชั้น (เส้นประ) + ขีดสั้นรอบวงนอก
  ctx.strokeStyle = "#8fe0ff";
  ctx.globalAlpha = 0.85 * fade;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([4, 7]);
  ctx.lineDashOffset = t * 40 * spin;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = lost > 0.5 ? "#ffd65a" : "#c9f1ff";
  ctx.lineWidth = 1.8;
  ctx.setLineDash([14, 10]);
  ctx.lineDashOffset = -t * 55 * spin;
  ctx.beginPath(); ctx.arc(0, 0, R * 0.82, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const a = t * 1.4 * spin + (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.08, a, a + 0.16);
    ctx.stroke();
  }
  // ดวงตาเหนือหัว: มองตามศัตรูที่ใกล้ที่สุด กะพริบเป็นระยะ
  let foe = null, fd = 1e9;
  for (const g2 of battle.fighters) {
    if (g2 === f || g2.hp <= 0 || g2.team === f.team) continue;
    const d = Math.hypot(g2.x - f.x, g2.y - f.y);
    if (d < fd) { fd = d; foe = g2; }
  }
  let lx = 0, ly = 0;
  if (foe) { const d = Math.hypot(foe.x - f.x, foe.y - f.y) || 1; lx = (foe.x - f.x) / d * 7; ly = (foe.y - f.y) / d * 3.5; }
  const ey = -f.r - 26;
  const blink = (t % 3.2) > 3.08 ? 0.15 : 1;
  const ew = 24, eh = 12 * blink;
  ctx.globalAlpha = fade;
  ctx.shadowColor = "#6fd3ff"; ctx.shadowBlur = 14;
  ctx.fillStyle = "rgba(8,24,52,0.9)";
  ctx.beginPath();
  ctx.moveTo(-ew, ey);
  ctx.quadraticCurveTo(0, ey - eh * 2, ew, ey);
  ctx.quadraticCurveTo(0, ey + eh * 2, -ew, ey);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#8fe0ff"; ctx.lineWidth = 2; ctx.stroke();
  ctx.shadowBlur = 0;
  if (blink > 0.5) {
    const ig = ctx.createRadialGradient(lx, ey + ly, 1, lx, ey + ly, 9);
    ig.addColorStop(0, "#ffffff"); ig.addColorStop(0.45, "#8fe0ff"); ig.addColorStop(1, "#2f7bff");
    ctx.fillStyle = ig;
    ctx.beginPath(); ctx.arc(lx, ey + ly, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#04122a";
    ctx.beginPath(); ctx.ellipse(lx, ey + ly, 2.4, 6, 0, 0, Math.PI * 2); ctx.fill();
  }
  // ระดับการวิเคราะห์/ปรับตัว: เม็ดเพชร 5 เม็ดเหนือดวงตา (เต็ม = ทอง)
  const mem = f.metaMem;
  if (mem && mem.level > 0) {
    const mx = f.def.skills.find((k) => k.type === "metavision");
    const adaptMax = (mx && mx.adaptMax) || 10;
    const lv = (mem.level / adaptMax) * 10;
    for (let i = 0; i < 5; i++) {
      const fill = Math.max(0, Math.min(1, (lv - i * 2) / 2));
      const px = (i - 2) * 11, py = ey - 26;
      ctx.beginPath();
      ctx.moveTo(px, py - 5); ctx.lineTo(px + 4, py); ctx.lineTo(px, py + 5); ctx.lineTo(px - 4, py);
      ctx.closePath();
      ctx.fillStyle = "rgba(8,24,52,0.8)"; ctx.fill();
      ctx.fillStyle = (mem.level >= adaptMax ? "rgba(255,214,90," : "rgba(143,224,255,") + (0.15 + 0.85 * fill).toFixed(2) + ")";
      ctx.fill();
      ctx.strokeStyle = "rgba(143,224,255,0.8)"; ctx.lineWidth = 1; ctx.stroke();
    }
    // แถบคูลดาวน์การปรับตัว: ใต้เม็ดเพชร ค่อยๆ หดจนหมด = เรียนรู้ท่าต่อไปได้
    if (mem.cd > 0 && mem.cdMax > 0 && mem.level < adaptMax) {
      const w = 50 * Math.min(1, mem.cd / mem.cdMax);
      ctx.fillStyle = "rgba(8,24,52,0.8)"; ctx.fillRect(-25, ey - 17, 50, 3);
      ctx.fillStyle = "rgba(143,224,255,0.95)"; ctx.fillRect(-25, ey - 17, w, 3);
    }
  }
  // วงนับเวลาที่เหลือรอบดวงตา
  const left = Math.max(0, Math.min(1, (c.sk.duration - c.t) / c.sk.duration));
  ctx.strokeStyle = "rgba(143,224,255,0.9)"; ctx.lineWidth = 3; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(0, ey, ew + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.stroke();
  ctx.restore();
}

// เส้นอนาคตที่ Isagi เห็น: เส้นไล่แสงจากท่าของศัตรูไปจุดที่จะโดน + จุดแสงวิ่งตามเส้น + กากบาทและวงเตือนที่จุดตกกระทบ
function drawMetaThreats(f) {
  const th = (f.cast && f.cast.threats) || (f.sharedMeta && f.sharedMeta.threats) || (f.passiveMeta && f.passiveMeta.threats);
  if (!th || !th.length) return;
  const t = performance.now() / 1000;
  ctx.save();
  ctx.lineCap = "round";
  for (const q of th) {
    const dx = q.ex - q.x, dy = q.ey - q.y;
    const len = Math.hypot(dx, dy);
    if (len < 2) continue;
    const g = ctx.createLinearGradient(q.x, q.y, q.ex, q.ey);
    g.addColorStop(0, "rgba(143,224,255,0.05)");
    g.addColorStop(1, "rgba(190,240,255,0.95)");
    ctx.strokeStyle = g;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = "#6fd3ff"; ctx.shadowBlur = 10;
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -t * 30;
    ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.ex, q.ey); ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
    // จุดแสงวิ่งไปตามเส้น (2 จุดเหลื่อมกัน)
    for (let k = 0; k < 2; k++) {
      const p = (t * 1.6 + k * 0.5) % 1;
      ctx.fillStyle = "rgba(255,255,255," + (0.35 + 0.6 * p).toFixed(2) + ")";
      ctx.beginPath(); ctx.arc(q.x + dx * p, q.y + dy * p, 3 + 2 * p, 0, Math.PI * 2); ctx.fill();
    }
    // หัวลูกศรปลายเส้น
    const ang = Math.atan2(dy, dx);
    ctx.fillStyle = "rgba(190,240,255,0.95)";
    ctx.beginPath();
    ctx.moveTo(q.ex + Math.cos(ang) * 4, q.ey + Math.sin(ang) * 4);
    ctx.lineTo(q.ex + Math.cos(ang + 2.5) * 13, q.ey + Math.sin(ang + 2.5) * 13);
    ctx.lineTo(q.ex + Math.cos(ang - 2.5) * 13, q.ey + Math.sin(ang - 2.5) * 13);
    ctx.closePath(); ctx.fill();
    // วงเตือน + กากบาทที่จุดตกกระทบ
    const pulse = (t * 1.8) % 1;
    ctx.strokeStyle = "rgba(143,224,255," + (0.8 * (1 - pulse)).toFixed(2) + ")";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(q.ex, q.ey, 8 + pulse * 20, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(q.ex - 7, q.ey - 7); ctx.lineTo(q.ex + 7, q.ey + 7);
    ctx.moveTo(q.ex + 7, q.ey - 7); ctx.lineTo(q.ex - 7, q.ey + 7);
    ctx.stroke();
  }
  ctx.restore();
}

// รอยบอลที่ถูกเตะ: วงกลมซ้อนจางหายตามหลัง (Meta Kick เป็นสีทอง)
function drawBallTrail() {
  if (!ballTrail.length) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const bt of ballTrail) {
    const k = Math.max(0, bt.life / bt.max);
    ctx.fillStyle = (bt.meta ? "rgba(255,200,70," : "rgba(110,190,255,") + (0.38 * k).toFixed(3) + ")";
    ctx.beginPath(); ctx.arc(bt.x, bt.y, bt.r * (0.45 + 0.7 * k), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// เอฟเฟกต์ลอยตัวของ Isagi: วงคลื่น, วงหด, เส้นรัศมี, เส้นความเร็ว
function drawMetaFx() {
  if (!metaFx.length) return;
  ctx.save();
  ctx.lineCap = "round";
  for (const m of metaFx) {
    const tt = m.t - (m.d || 0);
    if (tt < 0) continue;
    const dur = m.dur || m.life;
    const k = Math.min(1, tt / dur);
    const e = 1 - Math.pow(1 - k, 3);
    if (m.k === "ring") {
      ctx.strokeStyle = "rgba(" + m.col + "," + (0.9 * (1 - k)).toFixed(3) + ")";
      ctx.lineWidth = m.lw * (1 - k * 0.6);
      ctx.shadowColor = "rgb(" + m.col + ")"; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(m.x, m.y, Math.max(1, m.r * e), 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
    } else if (m.k === "in") {
      ctx.strokeStyle = "rgba(" + m.col + "," + (0.2 + 0.7 * k).toFixed(3) + ")";
      ctx.lineWidth = 2 + 3 * k;
      ctx.beginPath(); ctx.arc(m.x, m.y, Math.max(1, m.r * (1 - e)), 0, Math.PI * 2); ctx.stroke();
    } else if (m.k === "ray") {
      const a0 = m.r0 + m.len * e * 0.4, a1 = m.r0 + m.len * e;
      ctx.strokeStyle = "rgba(" + m.col + "," + (0.9 * (1 - k)).toFixed(3) + ")";
      ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.beginPath();
      ctx.moveTo(m.x + Math.cos(m.ang) * a0, m.y + Math.sin(m.ang) * a0);
      ctx.lineTo(m.x + Math.cos(m.ang) * a1, m.y + Math.sin(m.ang) * a1);
      ctx.stroke();
    } else if (m.k === "streak") {
      const dx = Math.cos(m.ang), dy = Math.sin(m.ang);
      const head = m.len * e, tail = m.len * Math.max(0, e - 0.55);
      ctx.strokeStyle = "rgba(" + m.col + "," + (0.85 * (1 - k)).toFixed(3) + ")";
      ctx.lineWidth = 2.5 * (1 - k) + 0.8;
      ctx.beginPath();
      ctx.moveTo(m.x + dx * tail, m.y + dy * tail);
      ctx.lineTo(m.x + dx * head, m.y + dy * head);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ความมืดฟ้าที่ขอบจอตอน Meta Vision: รอบตัว Isagi ยังสว่าง เหมือน "โฟกัส" ที่ตัวเองและสิ่งที่กำลังจะมา
function drawMetaVignette() {
  if (metaDim <= 0.01) return;
  let who = null;
  for (const f of battle.fighters) if (f.hp > 0 && f.cast && f.cast.sk.type === "metavision") { who = f; break; }
  if (!who) return;
  const R = Math.max(W, H);
  const g = ctx.createRadialGradient(who.x, who.y, 220, who.x, who.y, R);
  g.addColorStop(0, "rgba(4,18,46,0)");
  g.addColorStop(1, "rgba(4,18,46," + (0.42 * metaDim).toFixed(3) + ")");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

// ---------- กรอบคำพูด (กระสุนบั่นทอนสติ) ----------
// กระสุนเลข 4 ของ Hatsu: ตัวเลข 4 ตัวหนาเรืองแสงหมุนเล็กน้อย
// กะโหลก Wither = "หัว" ของ Wither ที่ถูกปล่อยออกไป: ลูกบาศก์เทาเข้มเหมือนหัวในเกม ตาขาว ปากขาว มีควันเทา-ขาวลอยตามหลัง
// ลูกใหญ่ (r > 20 = Blue Skull) คือหัวเดียวกันที่เคลือบสีน้ำเงิน มีรัศมีและควันสีน้ำเงิน
function drawWitherSkull(p) {
  const blue = p.r > 20;
  const t = performance.now() / 1000;
  ctx.save();
  ctx.translate(p.x, p.y);
  // ควัน: กลุ่มก้อนกลมซ้อนกัน ลอยตามหลังหัวและค่อยๆ ขยายจางหาย
  for (let i = 1; i <= 9; i++) {
    const k = i / 9;
    const wob = Math.sin(t * 9 + i * 1.7 + p.phase) * p.r * 0.3;
    const rr = p.r * (0.45 + 0.75 * k);
    ctx.globalAlpha = 0.55 * (1 - k);
    ctx.fillStyle = blue ? (i % 2 ? "#9fc4ff" : "#4f7fc4") : (i % 2 ? "#e4e7f1" : "#8e919e");
    ctx.beginPath();
    ctx.arc(-p.dx * p.r * 0.85 * i - p.dy * wob, -p.dy * p.r * 0.85 * i + p.dx * wob, rr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (blue) {
    const g = ctx.createRadialGradient(0, 0, p.r * 0.5, 0, 0, p.r * 2.1);
    g.addColorStop(0, "rgba(90,150,255,0.5)");
    g.addColorStop(1, "rgba(90,150,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, p.r * 2.1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.rotate(Math.atan2(p.dy, p.dx) + Math.sin(t * 8 + p.phase) * 0.1);
  const s = p.r, q = s / 5; // 1 พิกเซลของหัว (กริด 10x10)
  ctx.fillStyle = "#101014"; ctx.fillRect(-s - q * 0.6, -s - q * 0.6, s * 2 + q * 1.2, s * 2 + q * 1.2); // ขอบ
  ctx.fillStyle = blue ? "#3d5f94" : "#3a3a40"; ctx.fillRect(-s, -s, s * 2, s * 2); // หน้า
  ctx.fillStyle = blue ? "#4a72ad" : "#47474f"; // ลายพิกเซลให้ดูเป็นก้อนหิน
  for (const [x, y] of [[-3, -4], [2, -3], [-4, 1], [3, 3], [0, 4], [-1, -1]]) ctx.fillRect(x * q, y * q, q * 1.4, q * 1.4);
  ctx.fillStyle = "#101014"; ctx.fillRect(-q * 3.6, -q * 2.6, q * 7.2, q * 0.9); // คิ้ว
  ctx.fillStyle = "#ffffff"; // ตาขาว
  ctx.fillRect(-q * 3.4, -q * 1.7, q * 2.6, q * 1.7); ctx.fillRect(q * 0.8, -q * 1.7, q * 2.6, q * 1.7);
  ctx.fillRect(-q * 2.4, q * 2.2, q * 4.8, q * 1.3); // ปาก
  ctx.restore();
}

// วงระเบิดของกะโหลก Wither / เกราะขึ้น: วงขาวขยายตัว + เส้นรัศมีสั้นๆ พุ่งออก (ไม่ใช่วงฟ้าแบบ Warden)
function drawWitherRings(dt) {
  for (const w of witherRings) w.t += dt;
  witherRings = witherRings.filter((w) => w.t < w.life);
  for (const w of witherRings) {
    if (w.t < 0) continue;
    const k = w.t / w.life;
    const e = 1 - Math.pow(1 - k, 3);
    ctx.save();
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = "rgba(255,255,255," + (w.big ? 0.18 : 0.14) + ")";
    ctx.beginPath(); ctx.arc(w.x, w.y, w.r * e, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 14;
    ctx.lineWidth = (w.big ? 7 : 4) * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(w.x, w.y, w.r * e, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#b9bfd0";
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) { // เส้นรัศมี
      const a = i * Math.PI / 6 + (w.big ? 0.13 : 0);
      ctx.beginPath();
      ctx.moveTo(w.x + Math.cos(a) * w.r * e * 0.55, w.y + Math.sin(a) * w.r * e * 0.55);
      ctx.lineTo(w.x + Math.cos(a) * w.r * e * 0.9, w.y + Math.sin(a) * w.r * e * 0.9);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ท่า Wither Burst (คลื่นรอบตัว): วงสว่างขาวขยายออก + เส้นรัศมีเป็นเศษพิกเซลกระดูกพุ่งออก + เถ้าขาวค้างในวง
function drawWitherBurst(w) {
  const fade = Math.max(0, 1 - w.r / w.maxR);
  ctx.save();
  const g = ctx.createRadialGradient(w.x, w.y, w.r * 0.2, w.x, w.y, w.r);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(255,255,255," + (0.3 * fade).toFixed(3) + ")");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = Math.min(1, fade * 1.5);
  ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 20;
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffffff";
  const n = 28;
  for (let i = 0; i < n; i++) { // เศษพิกเซลกระดูกพุ่งออกตามรัศมี
    const a = (i / n) * Math.PI * 2;
    const rr = w.r * (0.62 + 0.3 * ((i * 37) % 10) / 10);
    const sz = 4 + ((i * 13) % 4);
    ctx.fillRect(w.x + Math.cos(a) * rr - sz / 2, w.y + Math.sin(a) * rr - sz / 2, sz, sz);
  }
  ctx.restore();
}

// ออร่าของ Wither เอง: เถ้ากระดูกขาวลอยรอบตัว และเมื่อมีเกราะ (เลือดต่ำกว่าครึ่ง) = โล่ขาวกะพริบเป็นเส้นประหมุน + ประกาย
// (เกราะกันได้เฉพาะ "กระสุน")
function drawWitherSelf(f) {
  const t = performance.now() / 1000;
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const ph = (t * 0.7 + i / 6) % 1;
    const a = i * 1.05 + t * 0.5;
    const sz = 4 + 5 * ph;
    ctx.globalAlpha = 0.55 * (1 - ph);
    ctx.fillStyle = i % 2 ? "#ffffff" : "#b9bfd0";
    ctx.fillRect(f.x + Math.cos(a) * f.r * 0.9 - sz / 2, f.y + f.r * 0.3 - ph * f.r * 1.2 + Math.sin(a) * 6 - sz / 2, sz, sz);
  }
  if (f.armor) {
    const pulse = 0.55 + 0.25 * Math.sin(t * 6);
    const g = ctx.createRadialGradient(f.x, f.y, f.r * 0.7, f.x, f.y, f.r * 1.3);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(1, "rgba(255,255,255," + (pulse * 0.4).toFixed(2) + ")");
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255," + pulse.toFixed(2) + ")";
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -t * 40;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 1.12, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 3; i++) {
      const a = t * 3 + i * 2.1;
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 9 + i);
      ctx.fillRect(f.x + Math.cos(a) * f.r * 1.12 - 2, f.y + Math.sin(a) * f.r * 1.12 - 2, 4, 4);
    }
  }
  ctx.restore();
}

function drawFour(p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(p.t * 6 + p.phase) * 0.18);
  ctx.shadowColor = "#ff5a5f"; ctx.shadowBlur = 16;
  ctx.font = "900 " + Math.round(p.r * 2.6) + "px " + FONT;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineWidth = 5; ctx.strokeStyle = "#5a0d12";
  ctx.strokeText("4", 0, 0);
  ctx.fillStyle = "#fff1f1";
  ctx.fillText("4", 0, 0);
  ctx.restore();
}

// แฮมสเตอร์ที่หลุดมือแล้ววิ่งหนี (หันตามทิศวิ่ง สั่นเล็กน้อย จางลงตอนใกล้หาย)
function drawRunningHamsters(b) {
  for (const h of b.hamsters || []) {
    const left = h.life - h.t;
    ctx.save();
    ctx.globalAlpha = Math.min(1, left / 0.8);
    ctx.translate(h.x, h.y + Math.sin(h.t * 30) * 2);
    ctx.scale(-h.flip, 1); // อิโมจิหันซ้ายเป็นค่าเริ่มต้น
    ctx.font = "30px " + FONT;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("🐹", 0, 0);
    ctx.restore();
  }
}

// แฮมสเตอร์ที่ Hatsu กำลังบีบ: ตัวอิโมจิถูกบีบยืดหดเป็นจังหวะ
function drawHamster(f) {
  const t = f.cast.t;
  const sq = 1 + Math.sin(t * 14) * 0.18;
  ctx.save();
  ctx.translate(f.x + f.facing * f.r * 0.95, f.y - f.r * 0.15);
  ctx.scale(1 / sq, sq);
  ctx.font = Math.round(f.r * 0.95) + "px " + FONT;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("🐹", 0, 0);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 7);
  ctx.font = "16px " + FONT; ctx.textAlign = "center";
  ctx.fillText("💚", f.x + f.facing * f.r * 0.5, f.y - f.r - 8 - ((t * 30) % 14));
  ctx.restore();
}

function drawWord(p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(p.t * 5 + p.phase) * 0.08);
  ctx.font = "700 17px " + FONT;
  const w = ctx.measureText(p.text || "...").width + 22;
  const h = 30;
  ctx.shadowColor = p.color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = "rgba(44, 36, 10, 0.92)";
  ctx.strokeStyle = "#ffe98a";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 12);
  ctx.fill();
  ctx.stroke();
  // หางกรอบคำพูด ชี้ไปทางด้านหลัง (ทิศที่มา)
  const bx = -p.dx * (w / 2 - 6);
  ctx.beginPath();
  ctx.moveTo(-w / 4, h / 2 - 1);
  ctx.lineTo(-w / 4 - 6, h / 2 + 9);
  ctx.lineTo(-w / 4 + 8, h / 2 - 1);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff7d1";
  ctx.fillText(p.text || "...", 0, 1);
  ctx.restore();
}

// ---------- ออร่าสติแตก: สัญลักษณ์วนรอบหัว + แสงม่วง ----------
// เวลาหยุด (FuNx ของ Solar): วงสีแดงเข้มกับเข็มนาฬิกาค้าง
function drawFreezeAura(f) {
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = "#ff2a55";
  ctx.beginPath(); ctx.arc(0, 0, f.r + 6, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = "#ffd6df"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -f.r - 22, 12, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -f.r - 22); ctx.lineTo(0, -f.r - 30); ctx.moveTo(0, -f.r - 22); ctx.lineTo(7, -f.r - 22); ctx.stroke();
  ctx.restore();
}

// ถูกเร่งเวลา (Johan ของ Solar): เส้นความเร็วสีฟ้าเขียววิ่งวนรอบตัว
function drawHasteAura(f) {
  const t = performance.now() / 1000;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.strokeStyle = "#7ff5dc"; ctx.lineWidth = 3; ctx.globalAlpha = 0.8;
  for (let i = 0; i < 3; i++) {
    const a = t * 8 + (i * Math.PI * 2) / 3;
    ctx.beginPath(); ctx.arc(0, 0, f.r + 8, a, a + 0.9); ctx.stroke();
  }
  ctx.restore();
}

// โหมดคลั่ง (Barbarian): ออร่าแดงเต้นเป็นจังหวะ + ประกายไฟลอยขึ้น
function drawRageAura(f) {
  const t = performance.now() / 1000, pulse = 0.5 + 0.5 * Math.sin(t * 9);
  ctx.save();
  ctx.translate(f.x, f.y);
  const g = ctx.createRadialGradient(0, 0, f.r * 0.7, 0, 0, f.r * 1.7);
  g.addColorStop(0, "rgba(255,70,30,0)"); g.addColorStop(0.55, "rgba(255,70,30," + (0.28 + 0.14 * pulse).toFixed(2) + ")"); g.addColorStop(1, "rgba(255,70,30,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, f.r * 1.7, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 9; i++) { // ไฟลอยขึ้น
    const ph = (t * 0.9 + i / 9) % 1, x = Math.sin(i * 12.9 + 1.3) * f.r * 0.95, y = f.r * 0.5 - ph * f.r * 2.1;
    ctx.globalAlpha = (1 - ph) * 0.9; ctx.fillStyle = i % 3 ? "#ff8a2b" : "#ffd25a";
    ctx.beginPath(); ctx.arc(x, y, 3.2 * (1 - ph) + 1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1; ctx.strokeStyle = "rgba(255,50,20," + (0.5 + 0.3 * pulse).toFixed(2) + ")"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, f.r + 5 + 2 * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// วงคำรามแผ่ออกตอนเริ่มคลั่ง (events.js: rageRings)
function drawRageRings() {
  if (typeof rageRings === "undefined") return;
  for (const q of rageRings) {
    const k = Math.min(1, q.t / 0.55);
    ctx.save(); ctx.translate(q.x, q.y); ctx.globalAlpha = (1 - k) * 0.9;
    ctx.strokeStyle = "#ff5a2a"; ctx.lineWidth = 10 * (1 - k) + 2; ctx.beginPath(); ctx.arc(0, 0, q.r + k * 170, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#ffd25a"; ctx.lineWidth = 3 * (1 - k) + 1; ctx.beginPath(); ctx.arc(0, 0, q.r + k * 120, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

function drawMindAura(f) {
  const lvl = battle && battle.isDazed(f) ? Math.max(0.5, f.mind / 100) : Math.min(1, f.mind / 100);
  const t = performance.now() / 1000;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.globalAlpha = 0.12 + 0.22 * lvl + (f.stun > 0 ? 0.2 : 0);
  ctx.fillStyle = "#9a6bff";
  ctx.beginPath();
  ctx.arc(0, 0, f.r * 1.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = Math.min(1, 0.35 + lvl);
  ctx.font = "700 20px " + FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#e0ccff";
  const dz = battle && battle.isDazed(f);
  const glyphs = f.stun > 0 ? ["@", "?!", "@", "…"] : dz ? ["…", "…", "?"] : ["?", "…", "!"];
  glyphs.forEach((g, i) => {
    const a = t * 2.4 + (i / glyphs.length) * Math.PI * 2;
    ctx.fillText(g, Math.cos(a) * f.r * 0.9, -f.r * 1.15 + Math.sin(a) * 9);
  });
  ctx.restore();
}

// ---------- โน้ตดนตรี (กระสุนของ Singer) วาดด้วยโค้ด ไม่ต้องมีรูป ----------
function drawNote(p) {
  const s = p.r;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(p.t * 6 + p.phase) * 0.3);
  ctx.shadowColor = p.color;
  ctx.shadowBlur = 12;
  ctx.lineCap = "round";
  const head = (x, y) => {
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.8, s * 0.55, -0.4, 0, Math.PI * 2);
  };
  const kind = p.noteKind;
  for (let pass = 0; pass < 2; pass++) {
    // pass 0 = ขอบสีตัวละคร (หนา), pass 1 = เนื้อโน้ตสีอ่อน
    const col = pass === 0 ? p.color : "#fffbe0";
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = pass === 0 ? 7 : 3.5;
    if (kind === 2) {
      // โน้ตคู่ มีคานเชื่อม
      head(-s * 0.9, s * 0.9); ctx.fill();
      head(s * 0.9, s * 0.5); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, s * 0.75); ctx.lineTo(-s * 0.3, -s * 1.5);
      ctx.moveTo(s * 1.5, s * 0.35); ctx.lineTo(s * 1.5, -s * 1.9);
      ctx.moveTo(-s * 0.3, -s * 1.5); ctx.lineTo(s * 1.5, -s * 1.9);
      ctx.stroke();
    } else {
      head(-s * 0.4, s * 0.9); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s * 0.3, s * 0.75); ctx.lineTo(s * 0.3, -s * 1.6);
      if (kind === 0) ctx.quadraticCurveTo(s * 1.6, -s * 1.1, s * 1.1, s * 0.1); // หางโน้ตเขบ็ต
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------- รอยฟัน: ใช้สไปรต์เอฟเฟกต์ของตัวละคร (ถ้ามี) ไม่งั้นวาดรอยโค้งด้วยโค้ด ----------
function drawSlashFx(dt) {
  for (const s of slashFxList) {
    const LIFE = s.life || 0.28;
    s.t += dt;
    const k = Math.min(1, s.t / LIFE); // 0 -> 1
    const o = s.owner;
    const full = s.arc >= 360;
    ctx.save();
    ctx.translate(o.x, o.y); // รอยฟันตามตัวคนฟัน
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, k - 0.35) / 0.65);
    if (s.ib) {
      drawIbSlash(s, k); // Igris / Beru: รอยฟันของตัวเอง (fx-igris-beru.js)
    } else if (s.jw) {
      drawJwSlash(s, k);
    } else if (s.ill) {
      drawIllagerSlash(s, k);
    } else if (s.rm && !s.img) {
      drawRmSlash(s, k);
    } else if (s.img) {
      if (full) {
        ctx.rotate(k * Math.PI * 1.2);
        const d = s.reach * 2 * (0.8 + 0.3 * k);
        ctx.drawImage(s.img, -d / 2, -d / 2, d, d);
      } else {
        ctx.rotate(s.ang);
        const w = s.reach * (0.85 + 0.25 * k);
        const h = w * (s.img.height / s.img.width);
        ctx.drawImage(s.img, 0, -h / 2, w, h); // รอยฟันหันขวา: ขอบซ้ายของรูป = กลางตัวคนฟัน
      }
    } else {
      // ไม่มีสไปรต์: ฟันเป็นรอยโค้งขาว-แดง กวาดตามมุมฟัน
      const half = (s.arc * Math.PI) / 360;
      const a0 = full ? s.ang - Math.PI : s.ang - half;
      const a1 = full ? s.ang + Math.PI : s.ang + half;
      const sweep = a0 + (a1 - a0) * Math.min(1, k * 2.2);
      const rr = s.reach * 0.82;
      ctx.lineCap = "round";
      for (let pass = 0; pass < 2; pass++) {
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 20;
        ctx.strokeStyle = pass === 0 ? s.color : "#ffffff";
        ctx.lineWidth = pass === 0 ? 20 : 8;
        ctx.beginPath();
        ctx.arc(0, 0, rr, a0 + (sweep - a0) * 0.35, sweep);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  slashFxList = slashFxList.filter((s) => s.t < (s.life || 0.28));
}
