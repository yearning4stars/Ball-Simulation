// draw-wave-hud.js — ป้ายและแถบสถานะโหมดคลื่น
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)

// วงสีทีม/ผู้เล่นใต้ตัวละคร + เลขผู้เล่น (โหมด 2v2 และ ffa)
// ---------- โหมดคลื่น: แถบสถานะบนสนาม / แถบเลือดศัตรู / ป้ายใหญ่ตอนเริ่มคลื่น ----------
let waveBanner = null; // {text, sub, t, dur, boss, iconKey}
const enemyIcons = {}; // key -> รูปหน้ามินิบอส
const enemyIconFace = {}; // key -> หน้าเริ่มที่สัดส่วนความสูงเท่าไร (ไอคอนที่มีธงอยู่ข้างบน)
let speeches = []; // กล่องคำพูดลอยเหนือหัวศัตรู {who,text,key,t,life}
// วาดไอคอนหน้า: ขนาด "หน้า" = faceH เท่ากันทุกตัว (full = วาดส่วนเกินอย่างธงด้วย) x = ซ้าย, yb = ขอบล่างของหน้า; คืนความกว้างที่วาด
function drawFaceIcon(key, x, yb, faceH, full) {
  const im = enemyIcons[key] || (images[key] && images[key].idle);
  if (!im) return 0;
  const fy = enemyIconFace[key] || 0, ih = im.naturalHeight, iw = im.naturalWidth;
  const k = faceH / (ih * (1 - fy)), w = iw * k;
  ctx.save(); ctx.imageSmoothingEnabled = false;
  if (full) ctx.drawImage(im, x, yb - ih * k, w, ih * k);
  else ctx.drawImage(im, 0, ih * fy, iw, ih * (1 - fy), x, yb - faceH, w, faceH);
  ctx.restore();
  return w;
}


function drawReinforceMark(f) { // วงเรืองใต้เท้าของกองเสริม
  const t = performance.now() / 1000;
  ctx.save();
  ctx.translate(f.x, f.y + f.r * 0.7);
  ctx.scale(1, 0.38);
  const R = f.r * (1.15 + 0.06 * Math.sin(t * 5 + f.x));
  ctx.lineWidth = 4; ctx.strokeStyle = "rgba(255,90,60,0.9)"; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,215,120,0.95)"; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -t * 30; ctx.beginPath(); ctx.arc(0, 0, R * 0.8, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
function drawEnemyBar(f) {
  const w = Math.max(36, f.r * 1.5), x = f.x - w / 2, y = f.y - f.r - 15;
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(x - 1, y - 1, w + 2, f.def.boss ? 8 : 6);
  const ratio = Math.max(0, f.hp / f.maxHp);
  ctx.fillStyle = f.def.boss ? "#ff6a5a" : f.shadowSoldier ? "#4aa8ff" : hpColor(ratio); // ทหารเงา: หลอดเลือดสีฟ้
  ctx.fillRect(x, y, w * ratio, f.def.boss ? 6 : 4);
  if (f.reinforce) { // ป้ายกองเสริม: ⚔ + ลูกศรยศเหนือแถบเลือด
    ctx.font = "700 12px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.75)"; ctx.strokeText("⚔ กองเสริม", f.x, y - 4);
    ctx.fillStyle = "#ff9a6a"; ctx.fillText("⚔ กองเสริม", f.x, y - 4);
  }
  if (f.shadowSoldier) { // ชื่อทหารเงา: Elite = ★ ชื่อ ตัวใหญ่ / ทหารธรรมดา = Shadow ชื่อเดิม
    const el = !!f.elite, txt = (el ? "★ " : "") + f.def.name + (f.domainT > 0 ? " ▲" : "");
    ctx.font = (el ? "800 15px " : "700 12px ") + FONT; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,8,24,0.85)"; ctx.strokeText(txt, f.x, y - 4);
    ctx.fillStyle = el ? "#d6efff" : "#8fd0ff"; ctx.fillText(txt, f.x, y - 4);
  }
  if (f.def.boss) {
    ctx.font = "700 13px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.7)"; ctx.strokeText("👑 " + f.def.name, f.x, y - 4);
    ctx.fillStyle = "#ffe8b0"; ctx.fillText("👑 " + f.def.name, f.x, y - 4);
  }
  ctx.restore();
}

// หลอด Raid สีแดงบนสุด (แบบ Minecraft): ชื่อ "Raid · คลื่น n / total" + หลอดแบ่ง 10 ช่อง ลดลงตามเลือดรวมของศัตรูหลักที่เหลือ (ไม่นับพวกเสริมที่กัปตันเรียก)
function drawRaidBar(b) {
  const w = b.wave, total = w.total ? " / " + w.total : "";
  const fight = w.state === "fight";
  let cur = 0;
  if (fight) {
    for (const f of b.fighters) if (f.team === 1 && f.hp > 0 && (!f.minion || f.reinforce)) cur += f.hp; // รวมพวกเสริมที่กัปตันเรียกมา
    for (const d of w.queue) cur += (d.hp || 0) * (d.pack || 1);
    if (w.raidN !== w.n) { w.raidN = w.n; w.raidMax = cur; w.raidShow = 1; w.raidHit = 0; }
    if (w.raidAdd) { w.raidMax += w.raidAdd; w.raidAdd = 0; } // พวกเสริมมาถึง: ต่อเลือดเข้าหลอด (หลอดเด้งขึ้น)
    if (cur > w.raidMax) w.raidMax = cur; // กัปตันลงจาก Ravager = เลือดเพิ่ม ขยายหลอดตาม
  }
  const target = fight ? Math.max(0, Math.min(1, cur / Math.max(1, w.raidMax))) : 0;
  if (w.raidShow === undefined) w.raidShow = 0;
  if (target < w.raidShow - 0.001) w.raidHit = 0.35; // โดนลด: ส่วนที่หายวาบสีขาว
  w.raidShow += (target - w.raidShow) * 0.12;
  w.raidHit = Math.max(0, (w.raidHit || 0) - 1 / 60);
  const left = b._raidAlive() + b._queueCount();
  const title = fight ? "Raid · คลื่น " + w.n + total : "Raid · เตรียมรับคลื่น " + (w.n + 1) + total;
  const sub = fight ? "ศัตรูเหลือ " + left + (w.boss ? "  ·  👑 มินิบอส" : "") : "อีก " + Math.max(1, Math.ceil(w.t)) + " วิ";
  const bw = Math.min(380, W - 40), bx = W / 2 - bw / 2, by = 28, bh = 13;
  ctx.save();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = "700 15px " + FONT;
  ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,0.8)"; ctx.lineJoin = "round";
  ctx.strokeText(title, W / 2, 16); ctx.fillStyle = w.boss && fight ? "#ffb0a0" : "#ffffff"; ctx.fillText(title, W / 2, 16);
  ctx.fillStyle = "rgba(8,8,14,0.82)"; // กรอบหลอด
  ctx.beginPath(); ctx.roundRect(bx - 3, by - 3, bw + 6, bh + 6, 4); ctx.fill();
  ctx.fillStyle = "#3a1515"; ctx.fillRect(bx, by, bw, bh);
  const fw = bw * w.raidShow;
  if (fw > 0.5) {
    const g = ctx.createLinearGradient(0, by, 0, by + bh);
    g.addColorStop(0, "#ff5a4a"); g.addColorStop(0.45, "#d81f1a"); g.addColorStop(1, "#8f0f0f");
    ctx.fillStyle = g; ctx.fillRect(bx, by, fw, bh);
    ctx.fillStyle = "rgba(255,255,255,0.28)"; ctx.fillRect(bx, by + 1, fw, 2); // ประกายบนหลอด
  }
  if (w.raidHit > 0 && target < w.raidShow) { ctx.fillStyle = "rgba(255,255,255," + (w.raidHit * 1.6).toFixed(2) + ")"; ctx.fillRect(bx + bw * target, by, bw * (w.raidShow - target), bh); }
  ctx.strokeStyle = "rgba(0,0,0,0.65)"; ctx.lineWidth = 1.5; // รอยแบ่ง 10 ช่อง
  for (let i = 1; i < 10; i++) { ctx.beginPath(); ctx.moveTo(bx + (bw * i) / 10, by); ctx.lineTo(bx + (bw * i) / 10, by + bh); ctx.stroke(); }
  ctx.strokeStyle = "#8d8d99"; ctx.lineWidth = 1.5; ctx.strokeRect(bx, by, bw, bh);
  ctx.font = "600 12px " + FONT;
  ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.8)";
  ctx.strokeText(sub, W / 2, by + bh + 13); ctx.fillStyle = "#ffd9a0"; ctx.fillText(sub, W / 2, by + bh + 13);
  ctx.restore();
}

function drawWaveHud(b) {
  const w = b.wave;
  if (!w) return;
  if (w.cfg && w.cfg.category === "mc_pillager") { drawRaidBar(b); if (waveBanner) drawWaveBanner(); return; }
  const total = w.total ? " / " + w.total : "";
  let line;
  if (w.state === "break") line = (w.n ? "พักก่อนคลื่น " + (w.n + 1) + total : "เตรียมตัว… คลื่น 1" + total) + "  ·  อีก " + Math.max(1, Math.ceil(w.t)) + " วิ";
  else line = "คลื่น " + w.n + total + "  ·  ศัตรูเหลือ " + (b._enemiesAlive() + b._queueCount()) + (w.boss ? "  ·  👑 มินิบอส" : "") + "  ·  กำจัดแล้ว " + (w.kills + b.fighters.filter((f) => f.team === 1 && f.hp <= 0).length);
  ctx.save();
  ctx.font = "700 15px " + FONT;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const tw = ctx.measureText(line).width + 28;
  ctx.fillStyle = "rgba(10,12,24,0.72)";
  ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2, 10, tw, 28, 14); ctx.fill();
  ctx.fillStyle = w.boss && w.state === "fight" ? "#ff9a8a" : "#e8ebf5";
  ctx.fillText(line, W / 2, 25);
  if (waveBanner) drawWaveBanner();
  ctx.restore();
}
function drawBossBanner() { // มินิบอสมาแล้ว: แถบมืดกลางจอ + รูปหน้าบอส + ชื่อตัวใหญ่
  const b = waveBanner, dur = b.dur || 3.6, el = dur - b.t;
  const inK = Math.min(1, el / 0.35), outK = Math.min(1, b.t / 0.5);
  const ease = 1 - Math.pow(1 - inK, 3);
  const icon = enemyIcons[b.iconKey] || (images[b.iconKey] && images[b.iconKey].idle) || null;
  ctx.save();
  ctx.globalAlpha = Math.max(0, outK);
  const cy = H * 0.46, bh = 190 * ease;
  const g = ctx.createLinearGradient(0, cy - bh / 2, 0, cy + bh / 2);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.18, "rgba(10,0,0,0.78)"); g.addColorStop(0.82, "rgba(10,0,0,0.78)"); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g; ctx.fillRect(0, cy - bh / 2, W, bh);
  ctx.fillStyle = "rgba(255,90,70,0.85)"; ctx.fillRect(W * (0.5 - 0.5 * ease), cy - bh / 2 + 28, W * ease, 2); ctx.fillRect(W * (0.5 - 0.5 * ease), cy + bh / 2 - 30, W * ease, 2);
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  const FH = 100; // ขนาด "หน้า" เท่ากันทุกบอส (ธง/ส่วนเกินล้นขึ้นไปเหนือแถบได้)
  const iw = icon ? (icon.naturalWidth * FH) / (icon.naturalHeight * (1 - (enemyIconFace[b.iconKey] || 0))) : 0;
  const gap = icon ? 26 : 0;
  let fs = Math.min(64, Math.round(W / 13)), nameW;
  for (; fs > 22; fs -= 2) { ctx.font = "800 " + fs + "px " + FONT; nameW = ctx.measureText(b.text).width; if (iw + gap + nameW <= W * 0.9) break; } // ชื่อยาวก็ลดขนาดตัวอักษรให้พอดีจอ
  const total = iw + gap + nameW;
  let x0 = W / 2 - total / 2 + (1 - ease) * -90;
  if (icon) drawFaceIcon(b.iconKey, x0, cy + FH / 2, FH, true);
  const tx = x0 + iw + gap;
  ctx.font = "600 20px " + FONT; ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,0.8)";
  ctx.strokeText(b.small || "", tx, cy - 54); ctx.fillStyle = "#ffd9a0"; ctx.fillText(b.small || "", tx, cy - 54);
  ctx.font = "800 " + fs + "px " + FONT; ctx.lineWidth = 8;
  ctx.strokeText(b.text, tx, cy); ctx.fillStyle = "#ff7a6a"; ctx.fillText(b.text, tx, cy);
  ctx.font = "700 26px " + FONT; ctx.lineWidth = 5;
  ctx.strokeText(b.sub || "", tx, cy + 52); ctx.fillStyle = "#ffe08a"; ctx.fillText(b.sub || "", tx, cy + 52);
  ctx.restore();
}

function drawSpeeches() { // คำพูดบนจอ (สไตล์เดียวกับป้ายมินิบอส): แถบมืดกลางบน + ไอคอนหน้า + ชื่อผู้พูด + ข้อความตัวใหญ่
  const list = speeches.slice(-2);
  list.forEach((s, i) => {
    const el = s.life - s.t, inK = Math.min(1, el / 0.25), outK = Math.min(1, s.t / 0.4);
    const ease = 1 - Math.pow(1 - inK, 3);
    const FH = 64, cy = H * 0.2 + i * 118, bh = 104 * ease;
    const has = !!(enemyIcons[s.key] || (images[s.key] && images[s.key].idle));
    ctx.save();
    ctx.globalAlpha = Math.max(0, outK);
    const g = ctx.createLinearGradient(0, cy - bh / 2, 0, cy + bh / 2);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.2, "rgba(10,0,0,0.75)"); g.addColorStop(0.8, "rgba(10,0,0,0.75)"); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.fillRect(0, cy - bh / 2, W, bh);
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    let fs = Math.min(40, Math.round(W / 20)), tw;
    for (; fs > 18; fs -= 2) { ctx.font = "800 " + fs + "px " + FONT; tw = ctx.measureText(s.text).width; if (tw + FH + 40 <= W * 0.92) break; }
    const iw = has ? (images[s.key] || enemyIcons[s.key] ? (((enemyIcons[s.key] || images[s.key].idle).naturalWidth * FH) / ((enemyIcons[s.key] || images[s.key].idle).naturalHeight * (1 - (enemyIconFace[s.key] || 0)))) : FH) : 0;
    const gap = has ? 22 : 0, total = iw + gap + tw;
    const x0 = W / 2 - total / 2 + (1 - ease) * -70;
    if (has) drawFaceIcon(s.key, x0, cy + FH / 2, FH, false);
    const tx = x0 + iw + gap;
    ctx.font = "600 16px " + FONT; ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,0.8)";
    if (s.name) { ctx.strokeText(s.name, tx, cy - fs / 2 - 8); ctx.fillStyle = "#ffd9a0"; ctx.fillText(s.name, tx, cy - fs / 2 - 8); }
    ctx.font = "800 " + fs + "px " + FONT; ctx.lineWidth = 7;
    ctx.strokeText(s.text, tx, cy + 8); ctx.fillStyle = "#fff4d6"; ctx.fillText(s.text, tx, cy + 8);
    ctx.restore();
  });
}
function drawWaveBanner() {
  if (waveBanner.boss && waveBanner.iconKey !== undefined) { drawBossBanner(); return; }
  ctx.save();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  {
    const k = Math.min(1, waveBanner.t / 0.5, (2.2 - waveBanner.t) / 0.25 + 0.05);
    ctx.globalAlpha = Math.max(0, Math.min(1, k));
    ctx.font = "700 52px " + FONT;
    ctx.lineWidth = 7; ctx.strokeStyle = "rgba(0,0,0,0.65)";
    ctx.strokeText(waveBanner.text, W / 2, H * 0.34);
    ctx.fillStyle = waveBanner.boss ? "#ff7a6a" : "#ffffff";
    ctx.fillText(waveBanner.text, W / 2, H * 0.34);
    if (waveBanner.sub) {
      ctx.font = "600 24px " + FONT;
      ctx.lineWidth = 5; ctx.strokeText(waveBanner.sub, W / 2, H * 0.34 + 46);
      ctx.fillStyle = "#ffe08a"; ctx.fillText(waveBanner.sub, W / 2, H * 0.34 + 46);
    }
  }
  ctx.restore();
}

function drawTeamMark(f, color, num) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.ellipse(f.x, f.y + f.r * 0.95, f.r * 1.15, f.r * 0.38, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(f.x, f.y + f.r * 0.95 + f.r * 0.38 + 9, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#10131d";
  ctx.font = "700 12px " + FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(num), f.x, f.y + f.r * 0.95 + f.r * 0.38 + 10);
  ctx.textBaseline = "alphabetic";
  ctx.restore();
}

// ---------- ไอคอนอัพเกรด (โหลดครั้งเดียว ยังโหลดไม่เสร็จ = null) ----------
const upgImgs = {};
function upgImg(src) {
  let im = upgImgs[src];
  if (!im) { im = new Image(); im.src = src; upgImgs[src] = im; }
  return im.complete && im.naturalWidth ? im : null;
}

// ---------- Beacon กลางแมพ: วงบัฟ + คลื่น + เส้นเชื่อมไปผู้เล่นที่ได้รับบัฟ (เส้นหนา/สว่างตามความแรง) ----------
function drawBeacon(b) {
  const Wv = b.wave;
  if (!Wv || !Wv.beaconPos) return;
  const { x, y } = Wv.beaconPos, R = Wv.beaconRange, t = performance.now() / 1000;
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 10, x, y, R);
  g.addColorStop(0, "rgba(56,232,208,0.2)"); g.addColorStop(1, "rgba(56,232,208,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(127,243,224,0.3)"; ctx.lineWidth = 2; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -t * 20;
  ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  for (let i = 0; i < 2; i++) { // คลื่นแผ่ออกจากตัวบีคอน
    const p = (t * 0.4 + i * 0.5) % 1;
    ctx.strokeStyle = "rgba(160,255,240," + (0.35 * (1 - p)).toFixed(3) + ")"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, R * p, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalCompositeOperation = "lighter";
  for (const f of b.fighters) {
    if (f.team !== 0 || f.ally || f.hp <= 0 || !(f.beaconS > 0.02)) continue;
    ctx.strokeStyle = "rgba(127,243,224," + (0.55 * f.beaconS).toFixed(3) + ")"; ctx.lineWidth = 1 + 3 * f.beaconS;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(f.x, f.y); ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";
  const im = upgImg("assets/upgrades/beacon.png"), S = 84 + 4 * Math.sin(t * 2);
  ctx.shadowColor = "rgba(56,232,208,0.9)"; ctx.shadowBlur = 26;
  if (im) ctx.drawImage(im, x - (S * im.naturalWidth) / im.naturalHeight / 2, y - S / 2, (S * im.naturalWidth) / im.naturalHeight, S);
  else { ctx.fillStyle = "#38e8d0"; ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill(); }
  ctx.shadowBlur = 0;
  if (Wv.beacon > 1) { ctx.font = "800 18px " + FONT; ctx.textAlign = "center"; ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,0.7)"; ctx.fillStyle = "#7ff3e0"; ctx.strokeText("x" + Wv.beacon, x, y + S / 2 + 16); ctx.fillText("x" + Wv.beacon, x, y + S / 2 + 16); }
  ctx.restore();
}

// ---------- Totem ของผู้เล่น: พร้อมใช้ = ไอคอนทองลอยเหนือหัว / แตกแล้ว = ไอคอนเทาขีดแดงค้างสั้นๆ แล้วจางไป (ป้ายถาวรอยู่ที่แผงผู้เล่น) ----------
function drawTotemMark(f) {
  if (f.team !== 0 || f.ally || f.hp <= 0) return;
  const im = upgImg("assets/upgrades/totem.png");
  if (!im) return;
  const now = performance.now(), active = f.totems || 0;
  const popAge = f._popAt ? (now - f._popAt) / 1000 : 99;
  if (!active && popAge > 3.5) return;
  const S = 26, y = f.y - f.r - 22 + Math.sin(now / 400 + f.x) * 2;
  ctx.save();
  if (active) {
    ctx.shadowColor = "rgba(255,200,60,0.9)"; ctx.shadowBlur = 10;
    ctx.drawImage(im, f.x - S / 2, y - S / 2, S, S);
    if (active > 1) { ctx.shadowBlur = 0; ctx.font = "800 14px " + FONT; ctx.textAlign = "left"; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.8)"; ctx.fillStyle = "#ffe27a"; ctx.strokeText("x" + active, f.x + S / 2 - 2, y + 6); ctx.fillText("x" + active, f.x + S / 2 - 2, y + 6); }
  } else {
    ctx.globalAlpha = Math.min(1, (3.5 - popAge) / 1.2);
    ctx.filter = "grayscale(1) brightness(0.8)";
    ctx.drawImage(im, f.x - S / 2, y - S / 2, S, S);
    ctx.filter = "none";
    ctx.strokeStyle = "#ff4a4a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(f.x - S / 2, y - S / 2); ctx.lineTo(f.x + S / 2, y + S / 2); ctx.moveTo(f.x + S / 2, y - S / 2); ctx.lineTo(f.x - S / 2, y + S / 2); ctx.stroke();
  }
  ctx.restore();
}
