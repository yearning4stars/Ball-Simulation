// render-loop.js — render / loop / ปรับขนาด / เริ่มเกม
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)

function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.filter = "none";
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); // ล้างจอทุกเฟรม กันภาพเฟรมก่อนค้างเป็นรอยลากถ้ามีส่วนที่พื้นหลังวาดไม่ถึง
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  applyKillZoom();
  if (battle && cam.on && battle.map) { camUpdate(0.12); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-cam.x, -cam.y); }
  drawArena();
  if (battle) {
    labelRow = 0;
    drawBeacon(battle); // Beacon กลางแมพ (วาดใต้ตัวละคร)
    const keyOf = (def) => charKey(def) || Object.keys(CHARACTERS)[0];
    if (battle.winner !== null && !killCam) screenSpace(() => drawWinnerBanner(battle));
    if (battle.eraser && battle.eraser.cast) screenSpace(() => drawEraseBackdrop(battle));
    if (battle.slower && battle.slower.cast) drawSlowField(battle);
    drawGhosts();
    // เหม่อลอย = สีจาง/ขาวดำบางส่วน, คนที่ตัดเวลา = ตัวโปร่งแสงเรืองแดง (อยู่นอกความจริง)
    const gray = (on) => { ctx.filter = on ? "grayscale(0.85) brightness(0.85)" : "none"; };
    if (battle.phantom) drawPhantom(battle);
    drawWaves(battle);
    drawKnightFlashes();
    drawRageRings();
    drawRunningHamsters(battle);
    drawWardenFx(battle, 1 / 60);
    drawWitherRings(1 / 60);
    drawSlashFx(1 / 60);
    drawFlyingPlungers(1 / 60);
    if (battle.fireRing) drawFireRing(battle.fireRing);
    for (const m of battle.fighters) { // เส้นพลังจิตจาก Mage ไปหาเป้าที่ถูกจับ + ออร่าม่วงรอบเป้า
      const c = m.hp > 0 && m.cast;
      if (!c || (c.sk.type !== "psychic" && c.sk.type !== "telekinesis") || !c.target) continue;
      const tk = c.sk.type === "telekinesis";
      const t = c.target, tt = performance.now() / 1000;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = tk ? "rgba(140,120,255,0.8)" : "rgba(200,120,255,0.75)"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(m.x, m.y);
      const mx = (m.x + t.x) / 2 + Math.sin(tt * 14) * 10, my = (m.y + t.y) / 2 + Math.cos(tt * 12) * 10;
      ctx.quadraticCurveTo(mx, my, t.x, t.y); ctx.stroke();
      ctx.strokeStyle = "rgba(255,235,255,0.6)"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = (tk ? "rgba(130,110,255," : "rgba(190,110,255,") + (0.22 + 0.1 * Math.sin(tt * 10)).toFixed(2) + ")";
      ctx.beginPath(); ctx.arc(t.x, t.y, t.r + 14 + 3 * Math.sin(tt * 12), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    battle.fighters.forEach((f) => {
      if (f.hp <= 0) return;
      gray(battle.isDazed(f));
      if (f === battle.eraser) {
        ctx.filter = "drop-shadow(0 0 10px #ff2a55)";
        ctx.globalAlpha = 0.72;
      }
      if (battle.layout && battle.layout.colors && f.idx >= 0 && battle.layout.colors[f.idx]) drawTeamMark(f, battle.layout.colors[f.idx], f.idx + 1);
      if (f.def.fxStyle) drawRmAura(f);
      if (f.def.decoy) ctx.globalAlpha = 0.42 + 0.18 * Math.sin(performance.now() / 140 + f.x); // ภาพลวงตา: โปร่งแสงกะพริบ
      if (f.shieldT > 0) (f.def.shieldStyle === "knight" ? drawKnightShield(f) : f.def.shieldStyle === "igris" ? drawIgrisGuard(f) : drawShield(f)); // โล่ของ Shielder / Knight
      if (f.hp > 0 && f.cast && f.cast.sk.dashFx === "knight" && f.dashTimer > 0) drawKnightThrust(f);
      if (f.hp > 0 && f.cast && (f.cast.sk.dashFx === "igris" || f.cast.sk.dashFx === "beru") && f.dashTimer > 0) drawIbDash(f); // ลำดาบตอนแทงพุ่ง
      if (f.def.bannerAura && f.hp > 0) drawBannerAura(f); // วงธงกัปตัน
      else if (f.bannerT > 0) drawBannerMark(f); // อยู่ในวงธง: ตีเร็วขึ้น
      if (f.enchantT > 0) drawEnchantAura(f); // ถูก Enchanter เสริมมนตร์: ออร่าม่วงใต้เท้า
      if (f.reinforce) drawReinforceMark(f); // กองเสริมของกัปตัน: วงแดงทองใต้เท้า
      if (f.def.book) drawEnchanterBook(f); // สมุดเวทของ Enchanter (ลอยข้างตัว / ฟาดตอนโดนประชิด)
      if (isJwFx(f)) drawJwAura(f); // ออร่าเงาของ Jin-Woo อยู่หลังตัว
      if (typeof drawIbAura === "function") drawIbAura(f); // ออร่า Igris (เปลวเลือด) / Beru (หมอกม่วงดำ) อยู่หลังตัว
      if (f.vanishT > 0 && isJwFx(f)) ctx.globalAlpha = 0.2 + 0.08 * Math.sin(performance.now() / 90); // หายตัว: จางเกือบมองไม่เห็น
      if (f.shadowSoldier) drawShadowMark(f); // ทหารเงา: วงม่วงใต้เท้า (ตัวภาพย้อมม่วงใน draw-fighters.js shadowImg)
      drawFighter(f, keyOf(f.def));
      ctx.globalAlpha = 1;
      if (f.bloodT > 0) drawBloodMark(f); // ติด Bloodlust
      if (f.elite) drawEliteWeapon(f); // ดาบ Igris
      if (isJwFx(f)) { drawJwWeapons(f); drawJwLevel(f); } // มีดสั้น + ป้ายเลเวลของ Jin-Woo
      drawTotemMark(f); // Totem พร้อมใช้ / แตกแล้ว เหนือหัว
      if (f.isEnemy && !f.def.decoy) drawEnemyBar(f);
      ctx.globalAlpha = 1;
      if (f === battle.eraser) ctx.filter = "none";
      if (f.weapon && !f.disarmed && !(f.tridentAway > 0)) (f.weapon.type === "compass" ? drawCompass(f) : f.weapon.type === "trident" ? drawTrident(f) : f.weapon.type === "plunger" ? drawSpikedPlungers(f) : f.weapon.type === "axe" ? drawAxeWeapon(f) : drawKatana(f));
      if (f.cast && f.cast.sk.type === "timeaccel") drawAccelAura(f);
      if (f.cast && f.cast.sk.type === "squeeze") drawHamster(f);
      if (f.cast && f.cast.sk.type === "metavision") drawMetaAura(f);
      if (f.ego && !f.def.fxStyle) drawEgoAura(f);
      if (f.def.armorAt) drawWitherSelf(f);
      if (f.bleedT > 0) drawBleed(f);
      if (f.poisonT > 0) drawPoison(f);
      if (f.slowT > 0 && f.slowDark) drawDarkSlow(f);
      if (f.plungerT > 0) drawStuckPlunger(f);
      if (f.mind > 4 || f.stun > 0 || battle.isDazed(f)) drawMindAura(f);
      if (f.tridentAway > 0 && f.def.tridentShield) drawTridentShield(f);
      if (f.freezeT > 0) drawFreezeAura(f);
      if (f.hasteT > 0) drawHasteAura(f);
      if (f.rageT > 0) drawRageAura(f);
    });
    gray(false);
    drawShockRings(1 / 60);
    drawBolts(1 / 60);
    // ตัวที่ถูกชะลอเวลา: โชว์ป้ายความเร็วเหนือหัว
    if (battle.slower) {
      for (const f of battle.fighters) {
        if (f === battle.slower || f.hp <= 0) continue;
        const sc = battle.timeScaleOf(f);
        if (sc >= 0.95) continue;
        ctx.save();
        ctx.textAlign = "center";
        ctx.font = "700 20px " + FONT;
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(0,0,0,0.7)";
        const txt = "⏳ ช้า x" + sc.toFixed(2);
        ctx.strokeText(txt, f.x, f.y - f.r - 14);
        ctx.fillStyle = "#7ff5dc";
        ctx.fillText(txt, f.x, f.y - f.r - 14);
        ctx.restore();
      }
    }
    // ตัวที่ถูกกล่องผนึกของ Yamin: กล่องล็อกลอยเหนือหัวตลอดที่ถูกใบ้
    for (const f of battle.fighters) {
      if (!(f.sealedT > 0) && !(f.silence > 0 && f.sealedSeen)) continue;
      if (f.hp <= 0) continue;
      if (f.sealedT > 0) f.sealedSeen = true;
      drawLockedMark(f);
    }
    for (const f of battle.fighters) if (f.silence <= 0) f.sealedSeen = false;
    // ตัวที่ถูกใบ้สกิล: โชว์ป้ายเวลาเหนือหัว
    for (const f of battle.fighters) {
      if (f.silence <= 0 || f.hp <= 0) continue;
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "700 20px " + FONT;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(0,0,0,0.7)";
      const txt = "🚫 ใบ้สกิล " + f.silence.toFixed(1);
      ctx.strokeText(txt, f.x, f.y - f.r - 36);
      ctx.fillStyle = "#ffb3c6";
      ctx.fillText(txt, f.x, f.y - f.r - 36);
      ctx.restore();
    }
    drawShards();
    drawRmImpacts(1 / 60);
    drawRmReads(1 / 60);
    for (const f of battle.fighters) if (f.hp > 0 && ((f.cast && f.cast.sk.type === "metavision") || f.sharedMeta)) drawMetaThreats(f);
    for (const f of battle.fighters) if (f.hp > 0) drawDuelLink(f);

    if (battle.hoop) drawHoop(battle.hoop);
    for (const lb of battle.looseBalls || []) { // ลูกบาสที่ตกพื้น (ค่อยๆ จางหายตอนหยุดนิ่ง)
      ctx.globalAlpha = lb.rest > 0 ? Math.max(0, 1 - lb.rest / 1.2) : 1;
      drawBasketball({ x: lb.x, y: lb.y, r: lb.r, t: lb.rest > 0 ? 0 : lb.t * 0.6, spin: lb.spin, z: lb.z });
      ctx.globalAlpha = 1;
    }
    for (const gu of battle.guests || []) drawGuest(gu);
    for (const sp of battle.spears || []) drawWarpSpear(sp);
    for (const sp of battle.spirits || []) drawYamin(sp);
    for (const so of battle.souls || []) drawSoul(so); // วิญญาณศัตรูที่ Jin-Woo ฆ่า
    for (const b of battle.seals || []) drawSealBox(b);
    drawTears();
    for (const fl of battle.flowers) drawFlower(fl);
    drawBallTrail();
    for (const m of battle.mines || []) drawMine(m); // ทุ่นระเบิดของ Bomber
    for (const b of battle.balls) drawBall(b);
    drawMetaFx();
    drawArrowTelegraph();
    drawFangs();
    drawSplashRings(1 / 60);
    drawDeathAnims(1 / 60);
    drawIllagerFx(1 / 60);
    for (const p of battle.projectiles) {
      gray(battle.isDazed(p.owner));
      if (p.shape === "note") { drawNote(p); gray(false); continue; }
      if (p.shape === "text") { drawWord(p); gray(false); continue; }
      if (p.shape === "four") { drawFour(p); gray(false); continue; }
      if (p.shape === "witherskull") { drawWitherSkull(p); gray(false); continue; }
      if (p.shape === "soccer") { drawSoccer(p); gray(false); continue; }
      if (p.shape === "dart") { drawDart(p); gray(false); continue; }
      if (p.shape === "axe") { drawAxeProj(p); gray(false); continue; }
      if (p.shape === "arrow") { drawArrow(p); gray(false); continue; }
      if (p.shape === "potion") { drawPotion(p); gray(false); continue; }
      if (p.shape === "grenade") { drawGrenade(p); gray(false); continue; }
      if (p.shape === "plunger") { drawPlunger(p); gray(false); continue; }
      if (p.shape === "trident") { drawTridentProj(p); gray(false); continue; }
      if (p.shape === "basketball") { drawBasketball(p); gray(false); continue; }
      ctx.fillStyle = "#fff6c2";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.stroke();
      gray(false);
    }
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.5);
      ctx.fillStyle = p.color;
      const ps = p.size || 6;
      ctx.fillRect(p.x - ps / 2, p.y - ps / 2, ps, ps);
    }
    ctx.globalAlpha = 1;
    drawDarkness();
    ctx.textAlign = "center";
    for (const f of floaters) {
      ctx.globalAlpha = Math.min(1, f.life / 0.4);
      ctx.font = "700 " + (f.size || 30) + "px " + FONT;
      ctx.fillStyle = f.color || "#fff";
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    screenSpace(() => {
    if (battle.rewind) drawRewindOverlay(battle);
    if (battle.eraser && battle.eraser.cast) drawEraseLabel(battle);
    drawMetaVignette();
    drawWaveHud(battle);
    drawSpeeches();
    if (battle.map) { drawRaidMinimap(); drawCamChips(); }
    for (const f of battle.fighters) {
      if (!f.cast || f.hp <= 0) continue;
      const c = f.cast;
      const left = Math.max(0, c.sk.duration - c.t).toFixed(1);
      if (c.sk.type === "timeaccel") drawTimeLabel("⏩ เร่งเวลา x" + (c.sk.rate || 2) + "  " + left + " วิ", "#ffcf5a");
      else if (c.sk.type === "timeslow") drawTimeLabel("⏳ ชะลอเวลา  " + left + " วิ", "#7ff5dc");
      else if (c.sk.type === "metavision") drawTimeLabel("👁 Meta Vision  " + left + " วิ  (หลบได้อีก " + Math.max(0, (c.sk.maxDodges || 0) + Math.floor(Math.min(1, ((f.metaMem && f.metaMem.level) || 0) / (c.sk.adaptMax || 10)) * (c.sk.adaptDodges !== undefined ? c.sk.adaptDodges : 4)) - (c.dodges || 0)) + ")" + (f.metaMem && f.metaMem.level ? "  วิเคราะห์ " + f.metaMem.level + "/" + (c.sk.adaptMax || 10) : ""), "#8fe0ff");
    }
    if (screenFlash > 0) {
      ctx.fillStyle = "rgba(255,255,255," + Math.min(1, screenFlash).toFixed(3) + ")";
      ctx.fillRect(0, 0, W, H);
    }
    });
  } else {
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "400 24px " + FONT;
    ctx.fillText("เลือกตัวละครแล้วกด \"เริ่มสู้\"", W / 2, H / 2);
  }
  ctx.restore();
  drawKillCamOverlay();
  drawCaption();
}

// ถ้ามีเฟรมไหนเกิด error: แสดงข้อความแดงมุมจอ (ถ่ายภาพส่งมาให้ดูได้) แล้วเล่นต่อ ไม่ให้ลูปหยุดหรือภาพค้างเป็นรอยลาก
let errCount = 0;
function reportError(where, e) {
  try { console.error("[Ball Battle] " + where, e); } catch (x) { /* ข้าม */ }
  if (++errCount > 30 || typeof document === "undefined") return;
  let el = document.getElementById("bbErr");
  if (!el) {
    el = document.createElement("div"); el.id = "bbErr";
    el.style.cssText = "position:fixed;left:8px;bottom:8px;max-width:92vw;z-index:99999;background:rgba(150,20,20,.92);color:#fff;font:12px/1.4 monospace;padding:6px 10px;border-radius:6px;pointer-events:none;white-space:pre-wrap";
    document.body.appendChild(el);
  }
  const st = String((e && e.stack) || "").split("\n").slice(1, 3).join("\n");
  el.textContent = "[" + where + " x" + errCount + "] " + (e && e.message) + "\n" + st;
  clearTimeout(reportError.t); reportError.t = setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 20000);
}
function loop(ts) {
  const real = Math.min(0.033, (ts - lastTs) / 1000 || 0);
  const dt = real * (paused || modalPause ? 0 : speedMult * timeScale(paused || modalPause ? 0 : real));
  lastTs = ts;
  try {
    if (battle) {
      if (labMode) labTick(dt);
      // แบ่งก้าวย่อย กันกระสุนเร็วทะลุตัว
      const steps = Math.max(1, Math.ceil(dt / 0.008));
      for (let i = 0; i < steps; i++) {
        battle.update(dt / steps);
        handleEvents(battle.events);
      }
    }
    updateEffects(dt);
    updateCaptions(paused || modalPause ? 0 : real);
    if (battle && !labMode && view === "game") trackMoments(battle);
  } catch (e) { reportError("update", e); if (battle && battle.events) battle.events.length = 0; }
  try {
    render();
  } catch (e) {
    reportError("render", e);
    canvas.width = canvas.width; // รีเซ็ตสถานะแคนวาสทั้งหมด (transform / save ที่ค้าง) แล้วเฟรมถัดไปวาดใหม่
  }
  try {
    if (rec) updateRecBtn();
    if (battle && !labMode) { updateHud(battle); updateMusic(battle); } else if (sfx.music) sfx.musicStop(0.8); // ออกจากด่าน (เมนู/หน้าเตรียมสู้/ห้องทดลอง) เพลงธีมหยุด
  } catch (e) { reportError("hud", e); }
  requestAnimationFrame(loop);
}

// รอฟอนต์โหลดก่อนเริ่มวาด (ไม่เกิน 2 วินาที ถ้าโหลดไม่ได้ก็ใช้ฟอนต์สำรอง)
function loadFonts() {
  if (typeof document === "undefined" || !document.fonts || !document.fonts.load) return Promise.resolve();
  const jobs = Promise.all([
    document.fonts.load('400 20px "Prompt"'),
    document.fonts.load('700 20px "Prompt"'),
  ]).catch(() => {});
  return Promise.race([jobs, new Promise((r) => setTimeout(r, 2000))]);
}

// ---------- ปรับขนาดสนามให้พอดีจอ (สี่เหลี่ยมจัตุรัส ขนาดคงที่) ----------
// ขนาดสนามคำนวณจาก "ขนาดหน้าต่าง + โหมด" เท่านั้น ไม่ขึ้นกับตัวละครที่เลือกหรือเนื้อหาในแผง
// จอกว้าง: แผงผู้เล่นอยู่ซ้าย/ขวาของสนาม | จอแคบ (มือถือ): แผงอยู่เหนือสนาม สูงคงที่
const SIDE_W = 210;   // ความกว้างแผงข้างสนาม (จอกว้าง)
const GAP = 10;
const PANEL_H_WIDE = 100;   // ความสูงแผงต่อผู้เล่น (จอกว้าง ไอคอนมีชื่อสกิลใต้ไอคอน)
const PANEL_H_NARROW = 84; // ความสูงแผงต่อผู้เล่น (จอแคบ ไอคอนอย่างเดียว)
function fitCanvas() {
  if (typeof window === "undefined" || !window.innerHeight) return;
  const stage = document.getElementById("stage");
  if (!stage || !stage.getBoundingClientRect) return;
  const parent = stage.parentElement;
  const pageW = (parent && parent.clientWidth ? parent.clientWidth : window.innerWidth);
  const top = stage.getBoundingClientRect().top + (window.scrollY || 0);
  const availH = window.innerHeight - top - 28; // เผื่อบรรทัดเวอร์ชันด้านล่าง
  const nL = hud.filter((_, i) => panelSide(i) === "left").length;
  const nR = hud.length - nL;
  const rows = Math.max(1, nL, nR);

  // จอกว้างพอวางแผงสองข้างได้ไหม (ต้องเหลือสนามอย่างน้อย 380px)
  const wideSize = Math.floor(Math.min(W, pageW - 2 * SIDE_W - 2 * GAP - 4, availH));
  const wide = wideSize >= 380;
  stage.classList.toggle("wide", wide);
  stage.classList.toggle("narrow", !wide);

  let size;
  if (wide) {
    size = wideSize;
    stage.style.setProperty("--ph", PANEL_H_WIDE + "px");
    stage.style.width = size + 2 * SIDE_W + 2 * GAP + "px";
  } else {
    const hudH = rows * PANEL_H_NARROW + (rows - 1) * 4 + 6;
    size = Math.floor(Math.max(240, Math.min(W, pageW - 8, availH - hudH)));
    stage.style.setProperty("--ph", PANEL_H_NARROW + "px");
    stage.style.width = size + "px";
  }
  stage.style.setProperty("--arena", size + "px");
}

// ---------- ตรวจว่าไฟล์ JS โหลดครบและเป็นเวอร์ชันเดียวกัน ----------
const EXPECTED_VERSION = 41;
function checkVersions() {
  const el = document.getElementById("ver");
  if (!el || typeof window === "undefined" || !window.BB_FILES) return;
  const stale = ["characters", "battle", "audio", "waves"].filter((k) => window.BB_FILES[k] !== EXPECTED_VERSION);
  if (stale.length) {
    el.className = "ver warn";
    el.textContent =
      "ไฟล์เหล่านี้ยังเป็นเวอร์ชันเก่าหรือไม่ได้อัปโหลด: " +
      stale.map((k) => "js/" + k + ".js").join(", ") +
      " — อัปโหลดไฟล์ใหม่ทับ แล้วรีเฟรชแรงๆ (Ctrl+Shift+R)";
  } else {
    el.textContent = "เวอร์ชัน " + EXPECTED_VERSION + " · UI 72";
  }
}

// จำโหมดที่เล่นล่าสุด
try {
  const sm = localStorage.getItem("bb_mode");
  if (sm && ["1v1", "2v2", "ffa", "waves"].includes(sm)) selMode.value = sm;
  const sw = JSON.parse(localStorage.getItem("bb_wave") || "null");
  if (sw) {
    if (ENEMY_CATEGORIES[sw.cat]) waveCfg.cat = sw.cat;
    if (WAVE_TOTAL_CHOICES.includes(sw.total)) waveCfg.total = sw.total;
    if ([1, 2, 3, 4].includes(sw.heroes)) waveCfg.heroes = sw.heroes;
    if (sw.arena === "normal" || sw.arena === "themed") waveCfg.arena = sw.arena;
    if (sw.upgrade === "pick" || sw.upgrade === "random") waveCfg.upgrade = sw.upgrade;
  }
  const sc = localStorage.getItem("bb_ffa");
  if (sc && ["3", "4", "5", "6"].includes(sc)) selCount.value = sc;
} catch (e) { /* ข้าม */ }
buildModeCards();
rebuildPlayers();
setView("menu");
checkVersions();
fitCanvas();
if (typeof window !== "undefined" && window.addEventListener) {
  window.addEventListener("resize", fitCanvas);
  window.addEventListener("resize", () => { if (labMode) mountLab(); });
  window.addEventListener("orientationchange", () => setTimeout(fitCanvas, 100));
}
Promise.all([loadAllImages(), loadFonts()]).then(() => {
  fitCanvas(); // ฟอนต์โหลดเสร็จอาจทำให้แถบปุ่มสูงขึ้น คำนวณใหม่อีกรอบ
  requestAnimationFrame(loop);
});
