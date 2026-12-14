// arena.js — กล้อง / แผนที่ Raid / หน้าต่างอัพเกรด / สนามธีม
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)

// ---------- วาด ----------
// ---------- ป้อม Raid (แผนที่ใหญ่ + กล้องตามผู้เล่น): วาดพื้น/กำแพง/ประตูลงแคนวาสใหญ่ครั้งเดียวแล้วตัดเฉพาะส่วนที่กล้องเห็น ----------
let cam = { x: 0, y: 0, on: false, mode: "auto", zoom: 1, baseZoom: 1 }; // mode: "auto" (ตามกลุ่ม) | "free" (เลื่อนเอง) | เลข = โฟกัสผู้เล่นคนนั้น (idx)
const camKeys = {};
let camChips = [];
let raidArt = null; // { map, cv, torches }
let roomFlash = []; // ห้องที่เพิ่งมีศัตรูโผล่: แสงแดงวาบ {room, t}
function camSnap() {
  cam.on = !!(battle && battle.map);
  cam.mode = "auto";
  cam.zoom = 1; cam.baseZoom = 1; cam.autoI = 0; cam.autoT = 0;
  if (cam.on) camUpdate(1);
}
function camMinZoom() { // ซูมออกได้ไม่เกินจนเห็นพื้นที่นอกแผนที่ (ไม่งั้นมีส่วนที่ไม่ถูกวาดแล้วเกิดรอยลาก)
  const m = battle && battle.map;
  return m ? Math.max(0.4, W / m.w, H / m.h) : 0.4;
}
function camUpdate(k) {
  if (cam.zoom < camMinZoom()) cam.zoom = camMinZoom();
  const m = battle.map, VW = W / cam.zoom, VH = H / cam.zoom; // พื้นที่โลกที่เห็นบนจอ (ซูมออก = เห็นกว้างขึ้น)
  const clampCam = () => { cam.x = Math.max(0, Math.min(m.w - VW, cam.x)); cam.y = Math.max(0, Math.min(m.h - VH, cam.y)); };
  const kx = (camKeys.ArrowRight || camKeys.KeyD ? 1 : 0) - (camKeys.ArrowLeft || camKeys.KeyA ? 1 : 0); // ใช้ e.code (ตำแหน่งปุ่ม) ไม่ใช้ e.key เพราะแป้นพิมพ์ไทยจะได้ตัวอักษรไทยแทน
  const ky = (camKeys.ArrowDown || camKeys.KeyS ? 1 : 0) - (camKeys.ArrowUp || camKeys.KeyW ? 1 : 0);
  if (kx || ky) { cam.mode = "free"; cam.x += (kx * 11) / cam.zoom; cam.y += (ky * 11) / cam.zoom; clampCam(); return; } // ลูกศร/WASD = เลื่อนกล้องเอง
  if (cam.mode === "free") { cam.baseZoom = cam.zoom; clampCam(); return; }
  const hs = battle.fighters.filter((f) => f.team === 0 && !f.ally && f.hp > 0);
  const toward = (px, py) => { cam.x += (Math.max(0, Math.min(m.w - VW, px - VW / 2)) - cam.x) * k; cam.y += (Math.max(0, Math.min(m.h - VH, py - VH / 2)) - cam.y) * k; };
  if (typeof cam.mode === "number") {
    cam.zoom += (cam.baseZoom - cam.zoom) * Math.min(1, k * 0.6);
    const one = hs.filter((f) => f.idx === cam.mode);
    if (one.length) { toward(one[0].x, one[0].y); return; }
    cam.mode = "auto"; // คนที่โฟกัสตายแล้ว: กลับโหมดอัตโนมัติ
  }
  if (!hs.length) return;
  // โหมดอัตโนมัติ: ซูมออกให้เห็นผู้เล่นทุกคนพร้อมกัน ถ้าแยกกันไกลจนซูมไม่พอ จะสลับโฟกัสไปทีละกลุ่ม (ไม่ล็อก P1 อย่างเดียว)
  const MINZ = Math.max(0.5, camMinZoom()), PAD = 140;
  const minX = Math.min(...hs.map((f) => f.x)), maxX = Math.max(...hs.map((f) => f.x));
  const minY = Math.min(...hs.map((f) => f.y)), maxY = Math.max(...hs.map((f) => f.y));
  const fitZ = Math.min(W / (maxX - minX + PAD * 2), H / (maxY - minY + PAD * 2));
  let tz, cx, cy;
  if (fitZ >= MINZ) { // ทุกคนอยู่ในจอเดียวกันได้
    tz = Math.max(MINZ, Math.min(cam.baseZoom, fitZ));
    cx = (minX + maxX) / 2; cy = (minY + maxY) / 2;
    cam.autoI = 0; cam.autoT = 0;
  } else { // กระจายกันไกลเกินไป: ตามทีละกลุ่ม สลับทุก 4.5 วินาที
    tz = Math.max(MINZ, Math.min(cam.baseZoom, 0.7));
    cam.autoT = (cam.autoT || 0) + k; // k คือค่าหน่วงต่อเฟรม ใช้เป็นตัวนับเฟรมคร่าวๆ
    if (cam.autoT > 4.5 * 60 * 0.12) { cam.autoT = 0; cam.autoI = (cam.autoI || 0) + 1; }
    const anchor = hs[(cam.autoI || 0) % hs.length];
    const reach = Math.min(W, H) / tz * 0.42;
    const grp = hs.filter((f) => Math.hypot(f.x - anchor.x, f.y - anchor.y) < reach);
    cx = grp.reduce((a, f) => a + f.x, 0) / grp.length; cy = grp.reduce((a, f) => a + f.y, 0) / grp.length;
  }
  cam.zoom += (tz - cam.zoom) * Math.min(1, k * 0.6); // ซูมค่อยๆ เลื่อน ไม่กระชาก
  const VW2 = W / cam.zoom, VH2 = H / cam.zoom;
  cam.x += (Math.max(0, Math.min(m.w - VW2, cx - VW2 / 2)) - cam.x) * k;
  cam.y += (Math.max(0, Math.min(m.h - VH2, cy - VH2 / 2)) - cam.y) * k;
}
function camZoomBy(f) { // ซูมโดยคงจุดกึ่งกลางจอไว้
  const cx = cam.x + W / cam.zoom / 2, cy = cam.y + H / cam.zoom / 2;
  cam.zoom = Math.max(camMinZoom(), Math.min(1.6, cam.zoom * f));
  cam.baseZoom = cam.zoom; // ผู้เล่นปรับซูมเอง: ถือเป็นระดับซูมหลัก (โหมดอัตโนมัติซูมออกได้ไม่เกินนี้)
  cam.x = cx - W / cam.zoom / 2; cam.y = cy - H / cam.zoom / 2;
  if (battle && battle.map) { cam.x = Math.max(0, Math.min(battle.map.w - W / cam.zoom, cam.x)); cam.y = Math.max(0, Math.min(battle.map.h - H / cam.zoom, cam.y)); }
}
function drawCamChips() { // ปุ่มเลือกโฟกัสกล้อง (มุมซ้ายล่าง) กดได้ / ลากเมาส์หรือกดลูกศรเพื่อเลื่อนเอง
  camChips = [];
  const items = [{ mode: "auto", t: "อัตโนมัติ" }];
  for (const f of battle.fighters) if (f.team === 0 && f.idx >= 0) items.push({ mode: f.idx, t: "P" + (f.idx + 1), dead: f.hp <= 0 });
  ctx.save();
  ctx.font = "700 15px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  let x = 10;
  const y = H - 34, h = 26;
  ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(x - 4, y - 18, 84 + items.reduce((a, it) => a + (it.mode === "auto" ? 86 : 46), 0), 20);
  ctx.fillStyle = "#e8d9b0"; ctx.textAlign = "left"; ctx.font = "600 12px " + FONT;
  ctx.fillText("🎥 กล้อง · ลาก/WASD เลื่อน · ล้อเมาส์ซูม", x, y - 8);
  ctx.textAlign = "center"; ctx.font = "700 15px " + FONT;
  for (const it of items) {
    const w = it.mode === "auto" ? 80 : 40, on = cam.mode === it.mode;
    ctx.globalAlpha = it.dead ? 0.4 : 1;
    ctx.fillStyle = on ? "#f2b53a" : "rgba(20,16,14,0.8)"; ctx.fillRect(x, y + 4, w, h);
    ctx.strokeStyle = "rgba(242,181,58,0.8)"; ctx.lineWidth = 2; ctx.strokeRect(x, y + 4, w, h);
    ctx.fillStyle = on ? "#1a1208" : "#f2e6c4"; ctx.fillText(it.t, x + w / 2, y + 4 + h / 2 + 1);
    camChips.push({ x, y: y + 4, w, h, mode: it.mode, dead: it.dead });
    x += w + 6;
  }
  for (const z of [{ t: "−", f: 1 / 1.25 }, { t: "+", f: 1.25 }]) { // ปุ่มซูมออก/เข้า
    const w = 30;
    ctx.fillStyle = "rgba(20,16,14,0.8)"; ctx.fillRect(x + 6, y + 4, w, h);
    ctx.strokeStyle = "rgba(242,181,58,0.8)"; ctx.lineWidth = 2; ctx.strokeRect(x + 6, y + 4, w, h);
    ctx.fillStyle = "#f2e6c4"; ctx.font = "700 20px " + FONT; ctx.fillText(z.t, x + 6 + w / 2, y + 4 + h / 2 + 1);
    camChips.push({ x: x + 6, y: y + 4, w, h, zoom: z.f });
    x += w + 6;
  }
  ctx.restore();
}
(function setupCamInput() {
  const cvs = canvas;
  const pos = (e) => { const r = cvs.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H, sx: W / r.width }; };
  let drag = null;
  cvs.addEventListener("pointerdown", (e) => {
    if (!cam.on || !battle || !battle.map) return;
    const p = pos(e);
    const chip = camChips.find((c) => p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h);
    if (chip) { if (chip.zoom) camZoomBy(chip.zoom); else if (!chip.dead) cam.mode = chip.mode; return; }
    drag = { x: e.clientX, y: e.clientY, sx: p.sx };
    try { cvs.setPointerCapture(e.pointerId); } catch (err) {}
  });
  cvs.addEventListener("pointermove", (e) => {
    if (!drag || !battle || !battle.map) return;
    cam.mode = "free";
    cam.x -= ((e.clientX - drag.x) * drag.sx) / cam.zoom; cam.y -= ((e.clientY - drag.y) * drag.sx) / cam.zoom;
    drag.x = e.clientX; drag.y = e.clientY;
    cam.x = Math.max(0, Math.min(battle.map.w - W / cam.zoom, cam.x)); cam.y = Math.max(0, Math.min(battle.map.h - H / cam.zoom, cam.y));
  });
  cvs.addEventListener("wheel", (e) => { if (!cam.on) return; e.preventDefault(); camZoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });
  const end = () => { drag = null; };
  cvs.addEventListener("pointerup", end); cvs.addEventListener("pointercancel", end);
  window.addEventListener("keydown", (e) => {
    const tg = e.target && e.target.tagName;
    if (tg === "INPUT" || tg === "SELECT" || tg === "TEXTAREA") return;
    const c = e.code;
    if (cam.on && (c.startsWith("Arrow") || c === "KeyW" || c === "KeyA" || c === "KeyS" || c === "KeyD")) { camKeys[c] = true; e.preventDefault(); }
    else if (cam.on && (c === "Equal" || c === "NumpadAdd")) camZoomBy(1.15);
    else if (cam.on && (c === "Minus" || c === "NumpadSubtract")) camZoomBy(1 / 1.15);
    else if (cam.on && (c === "Digit0" || c === "Numpad0")) cam.mode = "auto";
    else if (cam.on && /^(Digit|Numpad)[1-4]$/.test(c) && battle && battle.fighters.some((f) => f.idx === +c.slice(-1) - 1 && f.hp > 0)) cam.mode = +c.slice(-1) - 1;
  });
  window.addEventListener("keyup", (e) => { delete camKeys[e.code]; });
  window.addEventListener("blur", () => { for (const k in camKeys) delete camKeys[k]; });
})();
function screenSpace(fn) { // วาดในพิกัดหน้าจอ (ยกเลิกการเลื่อนของกล้องชั่วคราว) เช่น HUD
  if (!cam.on) return fn();
  ctx.save(); ctx.translate(cam.x, cam.y); ctx.scale(1 / cam.zoom, 1 / cam.zoom); fn(); ctx.restore();
}
// ภาพพื้น/กำแพงของแมพ Skibidi (ห้องน้ำ + ท่อระบายน้ำ): กระเบื้องแต่ละโซนคนละสี วาดครั้งเดียวลง canvas เก็บไว้
function buildSkibidiArt(map) {
  const cv = document.createElement("canvas");
  cv.width = map.w; cv.height = map.h;
  const c = cv.getContext("2d");
  const rnd = arenaRng(4242);
  c.fillStyle = "#b9c6cf"; c.fillRect(0, 0, map.w, map.h);
  const tile = (r, size, f1, f2, grout) => { // เติมกระเบื้องลายหมากรุกในโซน
    for (let y = r.y; y < r.y + r.h; y += size) for (let x = r.x; x < r.x + r.w; x += size) {
      const v = (rnd() * 8) | 0, dark = (((x - r.x) / size + (y - r.y) / size) | 0) % 2;
      c.fillStyle = dark ? f2(v) : f1(v); c.fillRect(x, y, size, size);
      c.strokeStyle = grout; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, size - 2, size - 2);
    }
  };
  const L = {
    stalls: () => (r) => tile(r, 40, (v) => "rgb(" + (176 + v) + "," + (214 + v) + "," + (222 + v) + ")", (v) => "rgb(" + (160 + v) + "," + (202 + v) + "," + (212 + v) + ")", "rgba(255,255,255,0.55)"),
    washroom: () => (r) => tile(r, 50, (v) => "rgb(" + (226 + v) + "," + (232 + v) + "," + (238 + v) + ")", (v) => "rgb(" + (150 + v) + "," + (172 + v) + "," + (196 + v) + ")", "rgba(60,80,110,0.25)"),
    lab: () => (r) => tile(r, 50, (v) => "rgb(" + (52 + v) + "," + (58 + v) + "," + (70 + v) + ")", (v) => "rgb(" + (44 + v) + "," + (50 + v) + "," + (62 + v) + ")", "rgba(120,200,255,0.18)"),
    lobby: () => (r) => tile(r, 60, (v) => "rgb(" + (124 + v) + "," + (126 + v) + "," + (128 + v) + ")", (v) => "rgb(" + (116 + v) + "," + (118 + v) + "," + (120 + v) + ")", "rgba(0,0,0,0.22)"),
    sewer: () => (r) => tile(r, 50, (v) => "rgb(" + (52 + v) + "," + (78 + v) + "," + (62 + v) + ")", (v) => "rgb(" + (44 + v) + "," + (68 + v) + "," + (56 + v) + ")", "rgba(0,0,0,0.3)"),
    vent: () => (r) => tile(r, 30, (v) => "rgb(" + (78 + v) + "," + (84 + v) + "," + (92 + v) + ")", (v) => "rgb(" + (66 + v) + "," + (72 + v) + "," + (80 + v) + ")", "rgba(0,0,0,0.35)"),
    plaza: () => (r) => tile(r, 60, (v) => "rgb(" + (236 + v) + "," + (238 + v) + "," + (240 + v) + ")", (v) => "rgb(" + (40 + v) + "," + (44 + v) + "," + (52 + v) + ")", "rgba(0,0,0,0.2)"),
  };
  for (const r of map.rooms) (L[r.id] ? L[r.id]() : L.washroom())(r);
  // ลวดลายประจำโซน
  const sew = map.rooms.find((r) => r.id === "sewer");
  if (sew) { // ท่อน้ำเสียไหลตามแนวตัว S + ฝาท่อ
    c.fillStyle = "rgba(60,150,90,0.45)";
    c.fillRect(sew.x + 80, 1496, 700, 194); c.fillRect(sew.x + 400, 1722, 700, 70);
    c.strokeStyle = "rgba(180,255,190,0.25)"; c.lineWidth = 2;
    for (let i = 0; i < 18; i++) { const y = 1510 + rnd() * 170, x = sew.x + 100 + rnd() * 600; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 30, y - 6, x + 60, y); c.stroke(); }
  }
  const plaza = map.rooms.find((r) => r.id === "plaza");
  if (plaza) { c.strokeStyle = "rgba(90,150,220,0.7)"; c.lineWidth = 8; c.beginPath(); c.arc(plaza.x + plaza.w / 2, plaza.y + plaza.h / 2, 300, 0, Math.PI * 2); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(plaza.x + plaza.w / 2, plaza.y + plaza.h / 2, 270, 0, Math.PI * 2); c.stroke(); }
  const lobby = map.rooms.find((r) => r.id === "lobby");
  if (lobby) { c.fillStyle = "rgba(240,200,40,0.55)"; for (let y = lobby.y; y < lobby.y + lobby.h; y += 80) c.fillRect(lobby.x + 18, y, 8, 44); }
  const lab = map.rooms.find((r) => r.id === "lab");
  if (lab) { c.fillStyle = "rgba(255,200,40,0.45)"; for (let i = 0; i < 12; i++) c.fillRect(lab.x + 20 + i * 36, lab.y + lab.h - 26, 18, 10); }
  // ขอบเขตโซน (เส้นเหลื่อมกระเบื้องเบาๆ)
  c.strokeStyle = "rgba(0,0,0,0.18)"; c.lineWidth = 3;
  for (const r of map.rooms) if (r.kind === "room") c.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3);
  // เงา
  c.fillStyle = "rgba(0,0,0,0.32)";
  for (const w of map.walls) c.fillRect(w.x + 7, w.y + 9, w.w, w.h);
  for (const w of map.walls) {
    const cx = w.x + w.w / 2, cy = w.y + w.h / 2;
    if (w.kind === "pipe") { // เสาท่อโลหะสีเขียวน้ำทะเล
      const R = w.w / 2, g = c.createRadialGradient(cx - R * 0.3, cy - R * 0.3, 2, cx, cy, R);
      g.addColorStop(0, "#9fe0d0"); g.addColorStop(1, "#2f7f78");
      c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "#173f3c"; c.lineWidth = 3; c.stroke();
      c.beginPath(); c.arc(cx, cy, R * 0.6, 0, Math.PI * 2); c.stroke();
    } else if (w.kind === "toilet") { // โถยักษ์ (มองจากด้านบน)
      c.fillStyle = "#f4f6f8"; c.beginPath(); c.roundRect ? c.roundRect(w.x, w.y, w.w, w.h, 40) : c.rect(w.x, w.y, w.w, w.h); c.fill();
      c.strokeStyle = "#7d8a96"; c.lineWidth = 4; c.stroke();
      c.fillStyle = "#6ec0f0"; c.beginPath(); c.ellipse(cx, cy + 8, w.w * 0.32, w.h * 0.3, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = "#cfd6dc"; c.fillRect(w.x + w.w * 0.2, w.y + 6, w.w * 0.6, 16); c.strokeRect(w.x + w.w * 0.2, w.y + 6, w.w * 0.6, 16);
    } else if (w.kind === "counter") { // เคาน์เตอร์อ่างล้างหน้า
      c.fillStyle = "#e6ebef"; c.fillRect(w.x, w.y, w.w, w.h);
      c.strokeStyle = "#69798a"; c.lineWidth = 3; c.strokeRect(w.x + 1.5, w.y + 1.5, w.w - 3, w.h - 3);
      for (let x = w.x + 50; x < w.x + w.w - 30; x += 90) { c.fillStyle = "#9ec9e6"; c.beginPath(); c.ellipse(x, cy + 6, 28, 20, 0, 0, Math.PI * 2); c.fill(); c.stroke(); c.fillStyle = "#c0c8d0"; c.fillRect(x - 3, w.y + 6, 6, 14); }
    } else if (w.kind === "console") { // คอนโซลแล็บ จอเรืองฟ้า
      c.fillStyle = "#222a36"; c.fillRect(w.x, w.y, w.w, w.h);
      c.strokeStyle = "#0e1218"; c.lineWidth = 3; c.strokeRect(w.x + 1.5, w.y + 1.5, w.w - 3, w.h - 3);
      c.fillStyle = "rgba(110,220,255,0.75)"; c.fillRect(w.x + 8, w.y + 8, Math.max(8, w.w - 16), Math.max(8, Math.min(w.h - 16, 22)));
      c.fillStyle = "rgba(255,90,90,0.8)"; for (let i = 0; i < 3; i++) c.fillRect(w.x + 10 + i * 14, w.y + w.h - 14, 8, 6);
    } else if (w.kind === "paper") { // กองกระดาษทิชชู่
      c.fillStyle = "#f2efe6"; c.fillRect(w.x, w.y, w.w, w.h);
      c.strokeStyle = "#a89f8a"; c.lineWidth = 3; c.strokeRect(w.x + 1.5, w.y + 1.5, w.w - 3, w.h - 3);
      c.beginPath(); c.moveTo(w.x, cy); c.lineTo(w.x + w.w, cy); c.moveTo(cx, w.y); c.lineTo(cx, w.y + w.h); c.stroke();
    } else if (w.kind === "stall") { // ผนังกั้นคอกส้วม
      c.fillStyle = "#6fb4cf"; c.fillRect(w.x, w.y, w.w, w.h);
      c.strokeStyle = "#2c6178"; c.lineWidth = 3; c.strokeRect(w.x + 1.5, w.y + 1.5, w.w - 3, w.h - 3);
      c.fillStyle = "rgba(255,255,255,0.28)"; if (w.w > w.h) c.fillRect(w.x, w.y, w.w, 5); else c.fillRect(w.x, w.y, 5, w.h);
    } else { // ผนังกระเบื้องฟ้าเทา
      c.fillStyle = "#7f93a6"; c.fillRect(w.x, w.y, w.w, w.h);
      c.strokeStyle = "rgba(255,255,255,0.22)"; c.lineWidth = 1.5;
      const vert = w.h > w.w, Ln = vert ? w.h : w.w;
      for (let q = 0; q < Ln; q += 24) { c.beginPath(); if (vert) { c.moveTo(w.x, w.y + q); c.lineTo(w.x + w.w, w.y + q); } else { c.moveTo(w.x + q, w.y); c.lineTo(w.x + q, w.y + w.h); } c.stroke(); }
      c.strokeStyle = "#2b3a48"; c.lineWidth = 3; c.strokeRect(w.x + 1.5, w.y + 1.5, w.w - 3, w.h - 3);
    }
  }
  c.strokeStyle = "#1a2530"; c.lineWidth = 28; c.strokeRect(0, 0, map.w, map.h);
  c.strokeStyle = "rgba(110,200,255,0.5)"; c.lineWidth = 4; c.strokeRect(16, 16, map.w - 32, map.h - 32);
  // ไฟเพดาน: โคมเรืองเย็นประจำโซน บางดวงกะพริบ (ph = เฟส, bad = ดวงที่ชอบกะพริบ/ดับ)
  const lamps = [[300, 650, "170,230,255", 0], [780, 90, "230,240,255", 0], [1160, 240, "230,240,255", 1], [900, 900, "200,230,255", 0], [1550, 330, "120,220,255", 1], [1600, 1000, "255,240,180", 0], [900, 1600, "110,255,170", 1], [200, 1400, "170,180,200", 1]].map(([x, y, col, bad], i) => ({ x, y, col, bad, ph: i * 1.7 }));
  return { map, cv, torches: [], lamps };
}
function buildRaidArt(map) {
  if (map.theme === "skibidi") return buildSkibidiArt(map);
  const cv = document.createElement("canvas");
  cv.width = map.w; cv.height = map.h;
  const c = cv.getContext("2d");
  const rnd = arenaRng(777);
  const torches = [];
  // พื้น: ลานกลางเป็นหินกรวด ห้องรอบๆ เป็นพื้นไม้เข้ม/หินดีพสเลตสลับกัน
  for (const r of map.rooms) {
    const wood = r.kind === "room" && (r.x / r.w + r.y / r.h) % 2 === 0;
    for (let y = r.y; y < r.y + r.h; y += 50) for (let x = r.x; x < r.x + r.w; x += 50) {
      const v = (rnd() * 14) | 0;
      if (r.kind === "court") c.fillStyle = "rgb(" + (74 + v) + "," + (68 + v) + "," + (62 + v) + ")";
      else if (wood) c.fillStyle = "rgb(" + (70 + v) + "," + (46 + v) + "," + (28 + v) + ")";
      else c.fillStyle = "rgb(" + (46 + v) + "," + (48 + v) + "," + (54 + v) + ")";
      c.fillRect(x, y, 50, 50);
      c.strokeStyle = "rgba(0,0,0,0.28)"; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, 48, 48);
      if (wood) { c.strokeStyle = "rgba(0,0,0,0.16)"; c.beginPath(); c.moveTo(x, y + 25); c.lineTo(x + 50, y + 25); c.stroke(); }
    }
    if (r.kind === "room") { // พรมแดงกลางห้อง (ธง Ominous) + ลายขอบ
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      c.fillStyle = "rgba(110,22,28,0.78)"; c.fillRect(cx - 120, cy - 120, 240, 240);
      c.strokeStyle = "rgba(230,200,120,0.55)"; c.lineWidth = 4; c.strokeRect(cx - 112, cy - 112, 224, 224);
      c.strokeStyle = "rgba(20,8,10,0.5)"; c.lineWidth = 2; c.strokeRect(cx - 98, cy - 98, 196, 196);
      c.fillStyle = "rgba(230,200,120,0.5)"; c.beginPath(); c.moveTo(cx, cy - 40); c.lineTo(cx + 40, cy); c.lineTo(cx, cy + 40); c.lineTo(cx - 40, cy); c.closePath(); c.fill();
    } else { // ลานกลาง: วงกลมตราตรงกลาง
      c.strokeStyle = "rgba(20,16,12,0.55)"; c.lineWidth = 6; c.beginPath(); c.arc(r.x + r.w / 2, r.y + r.h / 2, 130, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = "rgba(200,170,110,0.35)"; c.lineWidth = 3; c.beginPath(); c.arc(r.x + r.w / 2, r.y + r.h / 2, 100, 0, Math.PI * 2); c.stroke();
    }
  }
  // พรมที่ประตู
  for (const d of map.doors) {
    c.fillStyle = "rgba(120,26,30,0.85)";
    if (d.vertical) c.fillRect(d.x - 70, d.y + 20, d.w + 140, d.h - 40); else c.fillRect(d.x + 20, d.y - 70, d.w - 40, d.h + 140);
    c.fillStyle = "#3a2616"; // ธรณีประตู
    if (d.vertical) { c.fillRect(d.x, d.y - 6, d.w, 10); c.fillRect(d.x, d.y + d.h - 4, d.w, 10); torches.push({ x: d.x + d.w / 2, y: d.y - 12 }, { x: d.x + d.w / 2, y: d.y + d.h + 12 }); }
    else { c.fillRect(d.x - 6, d.y, 10, d.h); c.fillRect(d.x + d.w - 4, d.y, 10, d.h); torches.push({ x: d.x - 12, y: d.y + d.h / 2 }, { x: d.x + d.w + 12, y: d.y + d.h / 2 }); }
  }
  if (map.burned) { // สนามถูกเผา: พื้นดำเขม่า รอยไหม้ รอยร้าวเรืองไฟ
    c.fillStyle = "rgba(14,8,5,0.6)"; c.fillRect(0, 0, map.w, map.h);
    for (let i = 0; i < 60; i++) { c.fillStyle = "rgba(0,0,0," + (0.18 + rnd() * 0.22).toFixed(2) + ")"; c.beginPath(); c.ellipse(rnd() * map.w, rnd() * map.h, 40 + rnd() * 110, 20 + rnd() * 60, rnd() * 3, 0, 6.283); c.fill(); }
    c.lineCap = "round";
    for (let i = 0; i < 40; i++) {
      let x = rnd() * map.w, y = rnd() * map.h;
      c.strokeStyle = "rgba(255," + (90 + (rnd() * 70 | 0)) + ",30,0.55)"; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 70; y += (rnd() - 0.5) * 70; c.lineTo(x, y); }
      c.stroke();
    }
  }
  // เงาของกำแพง
  c.fillStyle = "rgba(0,0,0,0.38)";
  for (const w of map.walls) c.fillRect(w.x + 7, w.y + 9, w.w, w.h);
  // ตัวกำแพง/เสา/ลัง
  for (const w of map.walls) {
    if (w.kind === "crate") {
      c.fillStyle = "#8a6034"; c.fillRect(w.x, w.y, w.w, w.h);
      c.strokeStyle = "#4a3018"; c.lineWidth = 3; c.strokeRect(w.x + 1.5, w.y + 1.5, w.w - 3, w.h - 3);
      c.beginPath(); c.moveTo(w.x + 3, w.y + 3); c.lineTo(w.x + w.w - 3, w.y + w.h - 3); c.moveTo(w.x + w.w - 3, w.y + 3); c.lineTo(w.x + 3, w.y + w.h - 3); c.stroke();
    } else if (w.kind === "post" || w.kind === "pillar") {
      const cx = w.x + w.w / 2, cy = w.y + w.h / 2, R = w.w / 2;
      c.fillStyle = "#4b4642"; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fill();
      const g = c.createRadialGradient(cx - R * 0.3, cy - R * 0.3, 2, cx, cy, R);
      g.addColorStop(0, "#a29a90"); g.addColorStop(1, "#5e5851");
      c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R - 4, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "#1e1b19"; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();
    } else { // ผนังอิฐหิน
      c.fillStyle = "#6f6862"; c.fillRect(w.x, w.y, w.w, w.h);
      c.save(); c.beginPath(); c.rect(w.x, w.y, w.w, w.h); c.clip();
      c.strokeStyle = "rgba(25,20,18,0.55)"; c.lineWidth = 1.5;
      const vert = w.h > w.w;
      const L = vert ? w.h : w.w;
      for (let k = 0, row = 0; k < 40; k += 12, row++) {
        c.beginPath();
        if (vert) { c.moveTo(w.x + k, w.y); c.lineTo(w.x + k, w.y + w.h); } else { c.moveTo(w.x, w.y + k); c.lineTo(w.x + w.w, w.y + k); }
        c.stroke();
        for (let q = (row % 2) * 18; q < L; q += 36) {
          c.beginPath();
          if (vert) { c.moveTo(w.x + k, w.y + q); c.lineTo(w.x + k + 12, w.y + q); } else { c.moveTo(w.x + q, w.y + k); c.lineTo(w.x + q, w.y + k + 12); }
          c.stroke();
        }
      }
      c.fillStyle = "rgba(255,255,255,0.07)"; c.fillRect(w.x, w.y, vert ? 4 : w.w, vert ? w.h : 4);
      c.restore();
      c.strokeStyle = "#241f1c"; c.lineWidth = 3; c.strokeRect(w.x + 1.5, w.y + 1.5, w.w - 3, w.h - 3);
    }
  }
  // กรอบขอบโลก + ไฟมุมมืด
  c.strokeStyle = "#1a1614"; c.lineWidth = 28; c.strokeRect(0, 0, map.w, map.h);
  c.strokeStyle = "rgba(242,181,58,0.5)"; c.lineWidth = 4; c.strokeRect(16, 16, map.w - 32, map.h - 32);
  return { map, cv, torches };
}
function drawRaidMap() {
  const m = battle.map;
  if (!raidArt || raidArt.map !== m) raidArt = buildRaidArt(m);
  const VW = W / cam.zoom, VH = H / cam.zoom;
  const vx = Math.max(0, cam.x - 12), vy = Math.max(0, cam.y - 12), vw = Math.min(m.w - vx, VW + 24), vh = Math.min(m.h - vy, VH + 24);
  ctx.drawImage(raidArt.cv, vx, vy, vw, vh, vx, vy, vw, vh);
  const t = performance.now() / 1000;
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (const tc of raidArt.torches) { // คบไฟที่ประตู
    if (tc.x < cam.x - 140 || tc.x > cam.x + VW + 140 || tc.y < cam.y - 140 || tc.y > cam.y + VH + 140) continue;
    const fl = 0.8 + 0.2 * Math.sin(t * 9 + tc.x * 0.13 + tc.y * 0.07) + 0.08 * Math.sin(t * 23 + tc.x);
    const g = ctx.createRadialGradient(tc.x, tc.y, 2, tc.x, tc.y, 130 * fl);
    g.addColorStop(0, "rgba(255,170,70,0.34)"); g.addColorStop(1, "rgba(255,120,30,0)");
    ctx.fillStyle = g; ctx.fillRect(tc.x - 140, tc.y - 140, 280, 280);
    ctx.fillStyle = "rgba(255,225,140," + (0.85 * fl).toFixed(2) + ")"; ctx.beginPath(); ctx.arc(tc.x, tc.y, 5 * fl, 0, Math.PI * 2); ctx.fill();
  }
  if (raidArt.lamps) for (const lp of raidArt.lamps) { // Skibidi: ไฟเพดานเย็น (ดวง bad กะพริบ/ดับเป็นช่วงๆ)
    if (lp.x < cam.x - 300 || lp.x > cam.x + VW + 300 || lp.y < cam.y - 300 || lp.y > cam.y + VH + 300) continue;
    let fl = 0.85 + 0.1 * Math.sin(t * 3 + lp.ph);
    if (lp.bad) { const s = Math.sin(t * 1.3 + lp.ph * 3) * Math.sin(t * 7.1 + lp.ph); fl = s > 0.82 ? 0.1 : s > 0.7 ? 0.45 + 0.4 * Math.sin(t * 40) : fl; }
    const g = ctx.createRadialGradient(lp.x, lp.y, 4, lp.x, lp.y, 280);
    g.addColorStop(0, "rgba(" + lp.col + "," + (0.2 * fl).toFixed(3) + ")"); g.addColorStop(1, "rgba(" + lp.col + ",0)");
    ctx.fillStyle = g; ctx.fillRect(lp.x - 280, lp.y - 280, 560, 560);
  }
  for (const rf of roomFlash) { // ห้องที่ศัตรูเพิ่งโผล่: แดงวาบเป็นจังหวะ
    const r = m.rooms.find((q) => q.id === rf.room);
    if (!r) continue;
    const a = Math.max(0, rf.t / 1.1);
    const g = ctx.createRadialGradient(r.x + r.w / 2, r.y + r.h / 2, 20, r.x + r.w / 2, r.y + r.h / 2, 330);
    g.addColorStop(0, "rgba(255,60,40," + (0.34 * a).toFixed(3) + ")"); g.addColorStop(1, "rgba(255,40,20,0)");
    ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  ctx.restore();
  for (const rf of roomFlash) rf.t -= 1 / 60;
  roomFlash = roomFlash.filter((q) => q.t > 0);
}
// ไฟล้อมสนาม (เวฟ 25): แถบเรืองส้มตามขอบ + เปลวไฟเรียงรอบสนาม (สร้างภาพเปลวครั้งเดียว วาดซ้ำพร้อมกระพริบ ไม่ใช้ shadowBlur กันแลค)
// ---------- หน้าต่างเลือกอัพเกรด (หลังคลื่นที่หาร 5 ลงตัว) ----------
function closeUpgradeModal() {
  const ov = document.querySelector(".up-ov");
  if (ov) ov.remove();
  modalPause = false;
}
function showUpgradeModal(n, options) {
  closeUpgradeModal();
  modalPause = true;
  const ov = document.createElement("div");
  ov.className = "up-ov";
  const box = document.createElement("div");
  box.className = "up-box";
  box.innerHTML = '<div class="up-title">🎁 อัพเกรดหลังคลื่น ' + n + '</div><div class="up-sub">เลือก 1 อย่าง หรือกดสุ่ม</div>';
  const row = document.createElement("div");
  row.className = "up-row";
  const pick = (id) => { sfx.unlock(); sfx.click(); const ok = battle && battle.chooseUpgrade(id); if (ok !== false) closeUpgradeModal(); };
  for (const id of options) {
    const u = UPGRADES[id];
    const b = document.createElement("button");
    b.type = "button";
    const tier = UPGRADE_TIERS[u.tier] || UPGRADE_TIERS.common;
    b.className = "up-card tier-" + (u.tier || "common");
    b.style.setProperty("--tier", tier.color);
    b.innerHTML = '<span class="up-t">' + tier.name + " · " + tier.th + '</span><span class="up-i">' + (u.img ? '<img class="up-img" src="' + u.img + '" alt="">' : u.icon) + '</span><span class="up-n">' + u.name + '</span><span class="up-d">' + u.desc + "</span>";
    b.addEventListener("click", () => pick(id));
    row.appendChild(b);
  }
  const rnd = document.createElement("button");
  rnd.type = "button";
  rnd.className = "up-rand";
  rnd.textContent = "🎲 สุ่มให้เลย";
  rnd.addEventListener("click", () => pick(options[Math.floor(Math.random() * options.length)]));
  box.append(row, rnd);
  ov.appendChild(box);
  document.body.appendChild(ov);
}

let flameSpr = null;
let blastQueue = []; // ระเบิดตามกำแพงตอนสนามถูกเผา: {x,y,s,t}
function blastFx(x, y, s) { // ระเบิดหนึ่งจุด (s = ขนาด) เบาพอสำหรับเรียกหลายสิบจุด
  spawnParticles(x, y, "#ffb347", Math.round(7 * s), 330 * s);
  spawnParticles(x, y, "#5f5a55", Math.round(5 * s), 220 * s); // เศษหิน/ควัน
  illRing(x, y, 90 * s, "255,170,70", 0.45, 5, { flat: 0.8 });
  illSparks(x, y, "#ffd27a", Math.round(6 * s), 380 * s, { life: 0.55, g: 260, size: 3 });
  illDust(x, y, Math.round(4 * s), 90 * s);
  shake = Math.max(shake, Math.min(18, 6 * s));
}
function drawFireRing(F) {
  if (!flameSpr) {
    flameSpr = document.createElement("canvas"); flameSpr.width = 64; flameSpr.height = 96;
    const g = flameSpr.getContext("2d");
    const grad = g.createRadialGradient(32, 66, 4, 32, 60, 44);
    grad.addColorStop(0, "rgba(255,250,200,1)"); grad.addColorStop(0.35, "rgba(255,170,50,0.95)"); grad.addColorStop(0.75, "rgba(230,60,20,0.55)"); grad.addColorStop(1, "rgba(200,30,10,0)");
    g.fillStyle = grad; g.beginPath(); g.moveTo(32, 2); g.bezierCurveTo(58, 34, 62, 60, 32, 94); g.bezierCurveTo(2, 60, 6, 34, 32, 2); g.fill();
  }
  const w = battle.w, h = battle.h, B = F.width, t = performance.now() / 1000;
  const ramp = Math.min(1, F.t / 1.2); // ไฟค่อยๆ ลาม
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const fl = 0.75 + 0.25 * Math.sin(t * 7);
  const edges = [ // [วงไล่สี จาก, ถึง, สี่เหลี่ยมที่ระบาย]
    [0, 0, B, 0, 0, 0, B, h], [w, 0, w - B, 0, w - B, 0, B, h],
    [0, 0, 0, B, 0, 0, w, B], [0, h, 0, h - B, 0, h - B, w, B],
  ];
  for (const [ax, ay, bx, by, rx, ry, rw, rh] of edges) {
    const g = ctx.createLinearGradient(ax, ay, bx, by);
    g.addColorStop(0, "rgba(255,120,30," + (0.5 * fl * ramp).toFixed(3) + ")"); g.addColorStop(1, "rgba(255,60,10,0)");
    ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh);
  }
  const step = 46;
  const flame = (x, y, i) => {
    const k = (0.8 + 0.35 * Math.sin(t * 9 + i * 1.7) + 0.15 * Math.sin(t * 17 + i * 0.6)) * ramp;
    const sw = 46 * k, sh = 70 * k;
    ctx.globalAlpha = Math.min(1, 0.85 * ramp);
    ctx.drawImage(flameSpr, x - sw / 2, y - sh * 0.8, sw, sh);
  };
  let i = 0;
  for (let x = 20; x < w; x += step) { flame(x, 38, i++); flame(x + 23, h - 12, i++); }
  for (let y = 40; y < h; y += step) { flame(18, y + 30, i++); flame(w - 18, y + 30, i++); }
  ctx.restore();
}
function drawRaidMinimap() { // แผนที่ย่อมุมขวาล่าง (พิกัดหน้าจอ)
  const m = battle.map, S = 130, x0 = W - S - 10, y0 = H - S - 10, k = S / m.w;
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = "rgba(10,8,8,0.7)"; ctx.fillRect(x0 - 3, y0 - 3, S + 6, S + 6);
  if (raidArt) ctx.drawImage(raidArt.cv, x0, y0, S, S);
  ctx.strokeStyle = "rgba(242,181,58,0.8)"; ctx.lineWidth = 2; ctx.strokeRect(x0 - 3, y0 - 3, S + 6, S + 6);
  ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 1.5; ctx.strokeRect(x0 + cam.x * k, y0 + cam.y * k, (W / cam.zoom) * k, (H / cam.zoom) * k);
  for (const f of battle.fighters) {
    if (f.hp <= 0 || f.def.decoy) continue;
    ctx.fillStyle = f.team === 0 ? "#6fe3ff" : f.def.boss ? "#ffcf3a" : f.reinforce ? "#ff9a3a" : "#ff4a3a";
    ctx.beginPath(); ctx.arc(x0 + f.x * k, y0 + f.y * k, f.team === 0 ? 3.4 : f.def.boss ? 3.6 : 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---------- สนามประจำหมวดศัตรู (โหมดคลื่น): เลือกได้ว่าใช้สนามปกติ หรือสนามธีมตามหมวด (waveCfg.arena = "normal" | "themed") ----------
// ส่วนที่นิ่งวาดครั้งเดียวลง canvas สำรอง (ตามขนาดสนาม) ส่วนที่ขยับ (ควัน/แสงคบเพลิง) วาดทับทุกเฟรม ตกแต่งอย่างเดียว ไม่มีผลกับการเล่น
let arenaCache = { key: "", cv: null };
function arenaRng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function buildArenaTheme(theme) {
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const c = cv.getContext("2d");
  const R = arenaRng(theme.length * 977 + 13);
  const rr = (a, b) => a + (b - a) * R();
  if (theme === "zombie") { // สุสานยามค่ำ: ดินชื้น หญ้า หลุมศพรอบขอบ
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#1d2a1d"); g.addColorStop(1, "#101a12");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) { c.fillStyle = "rgba(48,34,22," + rr(0.18, 0.34).toFixed(2) + ")"; c.beginPath(); c.ellipse(rr(0, W), rr(0, H), rr(30, 90), rr(14, 40), rr(0, 3), 0, 6.283); c.fill(); }
    c.lineCap = "round";
    for (let i = 0; i < 420; i++) { const x = rr(0, W), y = rr(0, H), h = rr(5, 13); c.strokeStyle = "rgba(" + (50 + R() * 40 | 0) + "," + (96 + R() * 50 | 0) + ",50,0.4)"; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rr(-3, 3), y - h); c.stroke(); }
    c.strokeStyle = "rgba(0,0,0,0.35)"; c.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) { let x = rr(0, W), y = rr(0, H); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += rr(-30, 30); y += rr(8, 26); c.lineTo(x, y); } c.stroke(); }
    const stones = []; for (let i = 0; i < 9; i++) { const side = i % 4; stones.push(side === 0 ? [rr(30, W - 30), rr(26, 56)] : side === 1 ? [rr(30, W - 30), H - rr(26, 56)] : side === 2 ? [rr(26, 56), rr(60, H - 60)] : [W - rr(26, 56), rr(60, H - 60)]); }
    for (const [x, y] of stones) {
      c.fillStyle = "rgba(0,0,0,0.3)"; c.beginPath(); c.ellipse(x, y + 20, 17, 6, 0, 0, 6.283); c.fill();
      c.fillStyle = "#464d55"; c.beginPath(); c.moveTo(x - 14, y + 18); c.lineTo(x - 14, y - 6); c.arc(x, y - 6, 14, Math.PI, 0); c.lineTo(x + 14, y + 18); c.closePath(); c.fill();
      c.strokeStyle = "#2a2f35"; c.lineWidth = 2; c.stroke();
      c.strokeStyle = "rgba(180,190,200,0.5)"; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x, y - 12); c.lineTo(x, y + 6); c.moveTo(x - 6, y - 5); c.lineTo(x + 6, y - 5); c.stroke();
    }
  } else if (theme === "skibidi") { // ห้องน้ำกระเบื้อง: ไล่เฉด ท่อระบายน้ำกลางห้อง
    const ts = 60;
    for (let y = 0; y < H; y += ts) for (let x = 0; x < W; x += ts) { const k = ((x / ts + y / ts) & 1) ? 0 : 1; c.fillStyle = k ? "#3a4656" : "#334050"; c.fillRect(x, y, ts, ts); }
    c.strokeStyle = "rgba(10,14,24,0.7)"; c.lineWidth = 2;
    for (let x = 0; x <= W; x += ts) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 0; y <= H; y += ts) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    for (let i = 0; i < 16; i++) { const g = c.createRadialGradient(0, 0, 2, 0, 0, 50); g.addColorStop(0, "rgba(140,190,230,0.2)"); g.addColorStop(1, "rgba(140,190,230,0)"); c.save(); c.translate(rr(0, W), rr(0, H)); c.scale(1, 0.45); c.fillStyle = g; c.beginPath(); c.arc(0, 0, rr(30, 60), 0, 6.283); c.fill(); c.restore(); }
    const cx = W / 2, cy = H / 2, dr = H * 0.13;
    c.fillStyle = "rgba(0,0,0,0.45)"; c.beginPath(); c.arc(cx, cy, dr, 0, 6.283); c.fill();
    c.strokeStyle = "#7d8da3"; c.lineWidth = 5; c.beginPath(); c.arc(cx, cy, dr, 0, 6.283); c.stroke();
    c.strokeStyle = "#566377"; c.lineWidth = 3;
    for (let i = -3; i <= 3; i++) { const o = (i / 3) * dr * 0.85, hw = Math.sqrt(Math.max(0, dr * dr - o * o)) * 0.92; c.beginPath(); c.moveTo(cx - hw, cy + o); c.lineTo(cx + hw, cy + o); c.stroke(); }
  } else if (theme === "mc_pillager") { // ฐานโจร Illager: พื้นไม้โอ๊กเข้ม พรมแดงวงกลางสนาม ธงตามขอบบน
    const ph = 30;
    for (let y = 0, row = 0; y < H; y += ph, row++) {
      c.fillStyle = row % 2 ? "#3b2a1b" : "#35261a"; c.fillRect(0, y, W, ph);
      let x = -((row * 53) % 140);
      while (x < W) { const w = rr(90, 170); c.fillStyle = "rgba(" + (R() < 0.5 ? "0,0,0" : "90,60,30") + "," + rr(0.04, 0.12).toFixed(2) + ")"; c.fillRect(x, y, w, ph); c.fillStyle = "rgba(0,0,0,0.5)"; c.fillRect(x, y, 2, ph); x += w; }
      c.fillStyle = "rgba(0,0,0,0.45)"; c.fillRect(0, y, W, 2);
    }
    for (let i = 0; i < 50; i++) { c.fillStyle = "rgba(20,12,6,0.4)"; c.beginPath(); c.ellipse(rr(0, W), rr(0, H), rr(2, 5), rr(1, 3), 0, 0, 6.283); c.fill(); }
    const cx = W / 2, cy = H / 2, rd = H * 0.2;
    const rg = c.createRadialGradient(cx, cy, rd * 0.2, cx, cy, rd); rg.addColorStop(0, "rgba(130,26,26,0.62)"); rg.addColorStop(0.85, "rgba(100,18,18,0.55)"); rg.addColorStop(1, "rgba(100,18,18,0)");
    c.fillStyle = rg; c.beginPath(); c.arc(cx, cy, rd, 0, 6.283); c.fill();
    c.strokeStyle = "rgba(220,170,70,0.55)"; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, rd * 0.7, 0, 6.283); c.stroke();
    c.lineWidth = 2; c.beginPath(); for (let i = 0; i <= 5; i++) { const a = ((i * 2) % 5) / 5 * 6.283 - 1.5708; c[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * rd * 0.7, cy + Math.sin(a) * rd * 0.7); } c.stroke();
    for (const bx of [W * 0.2, W * 0.5, W * 0.8]) { // ธง (Ominous Banner) ห้อยตามขอบบน
      c.fillStyle = "#5e4120"; c.fillRect(bx - 20, 0, 40, 4);
      const bg = c.createLinearGradient(0, 4, 0, 64); bg.addColorStop(0, "#2f8f9f"); bg.addColorStop(1, "#1a5468");
      c.fillStyle = bg; c.beginPath(); c.moveTo(bx - 14, 4); c.lineTo(bx + 14, 4); c.lineTo(bx + 14, 56); c.lineTo(bx, 46); c.lineTo(bx - 14, 56); c.closePath(); c.fill();
      c.strokeStyle = "rgba(10,20,30,0.7)"; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = "rgba(235,246,248,0.9)"; c.fillRect(bx - 14, 11, 28, 4);
      c.fillStyle = "#12202c"; c.fillRect(bx - 6, 22, 12, 14); c.fillStyle = "#e8f6f8"; c.fillRect(bx - 4, 26, 3, 2); c.fillRect(bx + 1, 26, 3, 2);
    }
    for (const [x, y] of [[26, 26], [W - 26, 26], [26, H - 26], [W - 26, H - 26]]) { // เสาคบเพลิงมุมสนาม
      c.fillStyle = "#4a3418"; c.fillRect(x - 3, y - 2, 6, 18); c.fillStyle = "#2a2f35"; c.fillRect(x - 5, y - 8, 10, 8);
    }
  } else { // mc_monster: ถ้ำหินกรวด ใยแมงมุมมุมสนาม จุดเรืองแสง
    const bs = 46;
    for (let y = 0; y < H; y += bs) for (let x = 0; x < W; x += bs) {
      const sh = 36 + R() * 14 | 0; c.fillStyle = "rgb(" + sh + "," + (sh + 2) + "," + (sh + 8) + ")";
      const ox = rr(-5, 5), oy = rr(-5, 5); c.beginPath(); c.roundRect(x + 2 + ox * 0.2, y + 2 + oy * 0.2, bs - 3, bs - 3, 8); c.fill();
    }
    c.strokeStyle = "rgba(8,10,16,0.65)"; c.lineWidth = 2;
    for (let x = 0; x <= W; x += bs) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 0; y <= H; y += bs) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    for (let i = 0; i < 30; i++) { const x = rr(0, W), y = rr(0, H); const g = c.createRadialGradient(x, y, 0, x, y, 14); g.addColorStop(0, "rgba(110,255,170,0.55)"); g.addColorStop(1, "rgba(110,255,170,0)"); c.fillStyle = g; c.fillRect(x - 14, y - 14, 28, 28); c.fillStyle = "rgba(170,255,205,0.9)"; c.fillRect(x - 1, y - 1, 3, 3); }
    c.strokeStyle = "rgba(225,230,240,0.42)"; c.lineWidth = 1.3;
    for (const [cx, cy, dx, dy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]) { // ใยแมงมุมที่มุม
      for (let i = 0; i <= 5; i++) { const a = (i / 5) * (Math.PI / 2); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + dx * Math.cos(a) * 120, cy + dy * Math.sin(a) * 120); c.stroke(); }
      for (let r = 28; r <= 112; r += 28) { c.beginPath(); for (let i = 0; i <= 5; i++) { const a = (i / 5) * (Math.PI / 2); const rad = r * (i % 2 ? 0.88 : 1); c[i ? "lineTo" : "moveTo"](cx + dx * Math.cos(a) * rad, cy + dy * Math.sin(a) * rad); } c.stroke(); }
    }
  }
  const v = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.78); // ขอบสนามมืดลง
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.5)");
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  return cv;
}
// คืนชื่อธีมที่ใช้ได้ตอนนี้ (โหมดคลื่น + เลือก "ประจำหมวด") หรือ null = ใช้สนามปกติ
function arenaThemeNow() {
  if (typeof battle === "undefined" || !battle || !battle.wave || waveCfg.arena === "normal") return null;
  const t = battle.wave.cfg && battle.wave.cfg.category;
  return ["zombie", "skibidi", "mc_pillager", "mc_monster"].includes(t) ? t : null;
}
function drawThemedArena(theme) {
  const key = theme + "_" + W + "x" + H;
  if (arenaCache.key !== key) arenaCache = { key, cv: buildArenaTheme(theme) };
  ctx.drawImage(arenaCache.cv, 0, 0);
  const t = performance.now() / 1000;
  if (theme === "zombie") { // หมอกลอยช้าๆ
    for (let i = 0; i < 3; i++) {
      const x = ((t * (6 + i * 3) + i * 380) % (W + 500)) - 250, y = H * (0.25 + 0.25 * i) + Math.sin(t * 0.4 + i) * 14;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 230); g.addColorStop(0, "rgba(170,200,175,0.11)"); g.addColorStop(1, "rgba(170,200,175,0)");
      ctx.fillStyle = g; ctx.save(); ctx.translate(0, y); ctx.scale(1, 0.4); ctx.translate(0, -y); ctx.fillRect(x - 230, y - 230, 460, 460); ctx.restore();
    }
  } else if (theme === "mc_pillager") { // แสงคบเพลิงสั่นไหวที่มุมสนาม
    for (const [x, y] of [[26, 26], [W - 26, 26], [26, H - 26], [W - 26, H - 26]]) {
      const fl = 0.8 + 0.2 * Math.sin(t * 9 + x) + 0.1 * Math.sin(t * 17 + y);
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      const g = ctx.createRadialGradient(x, y - 8, 2, x, y - 8, 120 * fl); g.addColorStop(0, "rgba(255,170,70,0.38)"); g.addColorStop(1, "rgba(255,120,30,0)");
      ctx.fillStyle = g; ctx.fillRect(x - 130, y - 140, 260, 260);
      ctx.fillStyle = "rgba(255,215,120," + (0.8 * fl).toFixed(2) + ")"; ctx.beginPath(); ctx.ellipse(x, y - 12, 4, 7 * fl, 0, 0, 6.283); ctx.fill();
      ctx.restore();
    }
  } else if (theme === "skibidi") { // ประกายน้ำบนพื้นกระเบื้อง
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const sx = (t * 40) % (W + 200) - 100; const g = ctx.createLinearGradient(sx - 60, 0, sx + 60, 0);
    g.addColorStop(0, "rgba(160,200,255,0)"); g.addColorStop(0.5, "rgba(160,200,255,0.05)"); g.addColorStop(1, "rgba(160,200,255,0)");
    ctx.fillStyle = g; ctx.fillRect(sx - 60, 0, 120, H); ctx.restore();
  }
}

function drawArena() {
  // พื้นสนามซ้อม: สีเรียบ เส้นตาราง เส้นกลางสนาม วงกลมกลาง และมุมทอง (ตกแต่งอย่างเดียว ไม่มีผลกับการเล่น)
  if (battle && battle.map) { drawRaidMap(); return; }
  const theme = arenaThemeNow();
  if (theme) { // สนามประจำหมวดศัตรู (เลือกได้ในหน้าต่างเลือกโหมด) + มุมทองเหมือนเดิม
    drawThemedArena(theme);
    ctx.strokeStyle = "rgba(242,181,58,0.38)"; ctx.lineWidth = 3;
    const mm = 10, LL = 26;
    for (const [cx, cy, dx, dy] of [[mm, mm, 1, 1], [W - mm, mm, -1, 1], [mm, H - mm, 1, -1], [W - mm, H - mm, -1, -1]]) { ctx.beginPath(); ctx.moveTo(cx + dx * LL, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * LL); ctx.stroke(); }
    return;
  }
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#1a2032");
  g.addColorStop(1, "#121624");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255,255,255,0.04)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.strokeStyle = "rgba(255,255,255,0.07)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, H / 2, H * 0.17, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "rgba(242,181,58,0.38)";
  ctx.lineWidth = 3;
  const m = 10, L = 26;
  for (const [cx, cy, dx, dy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L); ctx.stroke();
  }
}

// canvas เล็กๆ สำหรับทำเอฟเฟกต์วาบขาว (ใช้ซ้ำทุกเฟรม)
const flashCv = document.createElement("canvas");
const flashCtx = flashCv.getContext("2d");

// เลือกภาพตามสถานะ (เฉพาะตัวละครที่ตั้ง autoPose): ท่าสกิล > หลบ > ป้องกัน > โดนตี > เคลื่อนที่/ยืนนิ่ง และใช้ชุด ego* เมื่อ E.G.O. ปรากฏ
function poseFrame(f, key) {
  const imgs = images[key];
  if (!imgs || !f.def.autoPose) return f.frame;
  let base;
  if (f.cast && f.frame && f.frame !== "idle") base = f.frame;
  else if (f.evadeT > 0) base = "evade";
  else if (f.blockT > 0) base = "block";
  else if (f.hurtT > 0) base = "damaged";
  else base = Math.hypot(f.vx || 0, f.vy || 0) > 60 && !(f.stun > 0) ? "move" : "idle";
  if (f.ego && !base.startsWith("ego") && imgs["ego" + base]) base = "ego" + base;
  if (imgs[base]) return base;
  const plain = base.replace(/^ego/, "");
  return imgs[plain] ? plain : "idle";
}
