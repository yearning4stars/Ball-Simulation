// setup-lab.js — หน้าเตรียมสู้ (รายละเอียดตัวละคร) + ห้องทดลองสกิล + อนุภาค
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)

// ============================================================
//  หน้าเตรียมสู้: รายละเอียดตัวละคร (กราฟค่าพลัง + สกิล) และห้องทดลองสกิล
//  ห้องทดลอง = ใช้เอนจินจริง ให้ตัวละครใช้สกิลที่เลือกใส่หุ่นฝึก (ย้ายแคนวาสสนามมาแสดงในกรอบนี้)
// ============================================================
const TYPE_NAME = {
  projectile: "ยิงกระสุน", dash: "พุ่งชน", shockwave: "คลื่นกระแทก", timeerase: "ตัดเวลา", rewind: "ย้อนเวลา",
  telekinesis: "พลังจิต", shadowswap: "สลับเงา", dragonfear: "ความกลัว", timeaccel: "เร่งเวลา", timeslow: "ชะลอเวลา", ballkick: "เตะบอล", slash: "ฟันรอบตัว", summon: "เรียกเพื่อน", arise: "เรียกอัศวินเงา", vanish: "หายตัว", extract: "ดึงวิญญาณ", bloodlust: "ลดสถานะศัตรู",
  triplethreat: "คอมโบ 3 ท่า", duel: "ดวล", metavision: "เห็นอนาคต", squeeze: "ฟื้นเลือด",
};
const STAT_LABELS = ["พลังชีวิต", "ความเร็ว", "ดาเมจต่อครั้ง", "ดาเมจต่อวินาที", "ระยะโจมตี", "ควบคุม"];
const DUMMY_DEF = { __dummy: true, name: "หุ่นฝึก", color: "#8a93b5", hp: 99999, speed: 0, radius: 34, frames: { idle: "" }, skills: [] };

let labMode = false;
let labSel = { slot: 0, skill: 0 }; // skill = -1 -> ใช้ทุกสกิลสลับกัน
let labHome = { x: 0, y: 0 };
let labSqueezeN = 0;
const infoEl = document.getElementById("info");
const cardsEl = document.getElementById("cards");
const cardTabsEl = document.getElementById("cardTabs");
const labWrap = document.getElementById("labWrap");

function skillDamage(sk) {
  return (sk.damage || 0) * (sk.count || 1);
}
// คำนวณค่าพลัง 6 ด้าน (0-1) จากข้อมูลตัวละคร: เป็นค่าประมาณเพื่อเทียบกันคร่าวๆ ไม่ใช่ค่าที่เกมใช้จริง
function statsOf(def) {
  const sks = skillsOf(def);
  const wp = def.weapon;
  let burst = 0, dps = 0, range = 0, ctrl = 0;
  for (const sk of sks) {
    const d = skillDamage(sk);
    burst = Math.max(burst, d);
    dps += d / Math.max(0.5, sk.cooldown || 1);
    let r = 0.5;
    if (sk.type === "projectile") r = 0.85;
    else if (sk.type === "shockwave") r = Math.min(1, (sk.waveRange || 400) / 700);
    else if (sk.type === "dash") r = 0.35;
    else if (sk.type === "slash") r = 0.3;
    else if (sk.type === "ballkick") r = 0.7;
    range = Math.max(range, r);
    let c = 0;
    if (sk.stunNear) c += 0.3;
    if (sk.mindDamage || sk.waveMind) c += 0.3;
    if (sk.knockback > 300) c += 0.15;
    if (sk.slowDuration || sk.bleed || sk.silence || sk.cdPenalty) c += 0.2;
    if (["timeerase", "timeslow", "rewind", "duel", "metavision"].includes(sk.type)) c += 0.45;
    ctrl += c;
  }
  if (wp) {
    burst = Math.max(burst, wp.damage || 0);
    dps += ((wp.damage || 0) * (wp.count || 1) * (wp.spike ? 1 + (wp.spike.mult - 1) * 0.5 : 1)) / Math.max(0.2, wp.hitCooldown || 0.4);
    range = Math.max(range, 0.4);
  }
  return [
    Math.min(1, def.hp / 200),
    Math.min(1, def.speed / 250),
    Math.min(1, burst / 32),
    Math.min(1, dps / 14),
    Math.min(1, range),
    Math.min(1, ctrl),
  ];
}

function drawRadar(cv, vals, color) {
  const dpr = window.devicePixelRatio || 1;
  const S = 230;
  cv.width = S * dpr; cv.height = S * dpr;
  const g = cv.getContext("2d");
  g.scale(dpr, dpr);
  g.clearRect(0, 0, S, S);
  const cx = S / 2, cy = S / 2 + 2, R = 62, n = vals.length;
  const ang = (i) => -Math.PI / 2 + (i / n) * Math.PI * 2;
  g.strokeStyle = "#2d3350"; g.lineWidth = 1;
  for (let ring = 1; ring <= 4; ring++) {
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const x = cx + Math.cos(ang(i)) * R * ring / 4, y = cy + Math.sin(ang(i)) * R * ring / 4;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath(); g.stroke();
  }
  for (let i = 0; i < n; i++) {
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ang(i)) * R, cy + Math.sin(ang(i)) * R); g.stroke();
  }
  g.beginPath();
  vals.forEach((v, i) => {
    const r = R * Math.max(0.04, v);
    const x = cx + Math.cos(ang(i)) * r, y = cy + Math.sin(ang(i)) * r;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  });
  g.closePath();
  g.fillStyle = color + "55"; g.fill();
  g.strokeStyle = color; g.lineWidth = 2; g.stroke();
  g.fillStyle = color;
  vals.forEach((v, i) => {
    const r = R * Math.max(0.04, v);
    g.beginPath(); g.arc(cx + Math.cos(ang(i)) * r, cy + Math.sin(ang(i)) * r, 2.5, 0, Math.PI * 2); g.fill();
  });
  g.font = "600 10px " + FONT; g.fillStyle = "#c3c9e0"; g.textAlign = "center"; g.textBaseline = "middle";
  STAT_LABELS.forEach((t, i) => {
    const a = ang(i), lx = cx + Math.cos(a) * (R + 22), ly = cy + Math.sin(a) * (R + 14);
    g.fillText(t, lx, ly);
  });
}

function skillDetail(sk) {
  const parts = [];
  const d = skillDamage(sk);
  if (d) {
    let t = "ดาเมจ " + sk.damage + (sk.count > 1 ? " ×" + sk.count : "");
    if (sk.damageFar !== undefined && sk.damageFar !== sk.damage) t += " → " + sk.damageFar + " (ไกลสุด)";
    parts.push(t);
  }
  if (sk.stunNear) parts.push("สตั้น " + sk.stunNear + " วิ");
  if (sk.mindDamage || sk.waveMind) parts.push("สติ −" + (sk.waveMind || sk.mindDamage));
  if (sk.type === "squeeze") {
    parts.push("ฟื้น " + sk.healPerSec + " HP/วิ (เมื่อเลือด < " + Math.round((sk.useBelow || 0.85) * 100) + "%)");
    parts.push("โดนตี = หยุดฟื้น แฮมสเตอร์วิ่งหนีและล่อศัตรู ถ้าชนศัตรู สติ −" + (sk.hamsterMind || 25) + " เลือด −" + (sk.hamsterDamage !== undefined ? sk.hamsterDamage : 1));
  }
  if (sk.knockback) parts.push("ผลัก " + sk.knockback);
  if (sk.bleed) parts.push("เลือดไหล " + sk.bleed + " วิ");
  if (sk.guard) parts.push("การ์ดลดดาเมจ " + Math.round(sk.guard.reduce * 100) + "%");
  if (sk.strength) parts.push("โดนแล้ว Strength +" + sk.strength.add + " ชั้น (ดาเมจ +" + Math.round(sk.strength.pct * 100) + "%/ชั้น สูงสุด " + sk.strength.max + ")");
  if (sk.strongAt) parts.push("โดนแรง (≥ " + sk.strongAt + ") คูลดาวน์ −" + sk.strongCdCut + " วิ");
  if (sk.breakOne) parts.push("ทำลายสกิลศัตรู 1 อัน (" + sk.breakOne + " วิ)");
  if (sk.slowDuration) parts.push("ชะลอ " + sk.slowDuration + " วิ");
  if (sk.silence) parts.push("ใบ้สกิล " + sk.silence + " วิ");
  if (["timeerase", "timeaccel", "timeslow", "rewind"].includes(sk.type) && sk.duration) parts.push("นาน " + sk.duration + " วิ");
  if (sk.type === "shockwave" && sk.waveArcDeg) parts.push(sk.waveArcDeg >= 360 ? "วงกว้างรอบตัว" : "มุม " + sk.waveArcDeg + "°");
  if (sk.requires === "ego") parts.push("ใช้ได้เมื่อ E.G.O. ออก");
  return (sk.desc ? sk.desc + " · " : "") + parts.join(" · ");
}

function refreshInfo() {
  if (!infoEl || !playerSels.length) return;
  infoEl.className = "setup-grid";
  if (labSel.slot >= playerSels.length) labSel = { slot: 0, skill: 0 };
  const defOf = (i) => CHARACTERS[playerSels[i].value];
  if (labSel.skill >= skillsOf(defOf(labSel.slot)).length) labSel.skill = 0;

  cardsEl.innerHTML = "";
  // แท็บเลือกผู้เล่น: แสดงรายละเอียดทีละคน (คนที่เลือกอยู่ = ตัวที่ห้องทดลองใช้ด้วย)
  cardTabsEl.innerHTML = "";
  playerSels.forEach((sel, i) => {
    const tb = document.createElement("button");
    tb.type = "button";
    tb.className = "ctab" + (labSel.slot === i ? " on" : "");
    const col = layout && layout.colors ? layout.colors[i] : i === 0 ? TEAM_INFO[0].color : TEAM_INFO[1].color;
    tb.style.setProperty("--tc", col);
    const im = document.createElement("img");
    im.alt = "";
    im.onerror = () => { im.style.visibility = "hidden"; };
    im.src = thumbSrc(sel.value, sel.skin);
    const tl = document.createElement("span");
    tl.textContent = layout ? layout.labels[i].replace("ผู้เล่น ", "P").replace("ทีมแดง ", "แดง ").replace("ทีมฟ้า ", "ฟ้า ") : "P" + (i + 1);
    tb.append(im, tl);
    tb.title = CHARACTERS[sel.value].name;
    tb.addEventListener("click", () => { if (labSel.slot === i) return; sfx.unlock(); sfx.click(); labSel = { slot: i, skill: 0 }; refreshInfo(); });
    cardTabsEl.appendChild(tb);
  });
  playerSels.forEach((sel, i) => {
    if (i !== labSel.slot) return; // แสดงเฉพาะการ์ดของผู้เล่นที่เลือกอยู่
    const def = CHARACTERS[sel.value];
    const card = document.createElement("div");
    card.className = "card";
    card.style.borderColor = layout && layout.colors ? layout.colors[i] : "#232844";
    const head = document.createElement("div");
    head.className = "card-head";
    const img = document.createElement("img");
    img.onerror = () => { img.style.visibility = "hidden"; };
    img.src = thumbSrc(sel.value, sel.skin); img.alt = "";
    const tt = document.createElement("div");
    tt.innerHTML = '<div class="card-name"></div><div class="card-sub"></div>';
    tt.firstChild.textContent = def.name; tt.firstChild.style.color = def.color;
    tt.lastChild.textContent = (layout ? layout.labels[i] : "") + (CHAR_CATEGORIES ? " · " + (catLabel(sel.value)) : "");
    head.append(img, tt);
    card.appendChild(head);

    const chips = document.createElement("div");
    chips.className = "card-stats";
    for (const t of ["HP " + def.hp, "เร็ว " + def.speed, "ขนาด " + def.radius, def.weapon ? "อาวุธ: " + (def.weapon.name || "หมุนรอบตัว") : null]) {
      if (!t) continue;
      const c = document.createElement("span"); c.className = "chip"; c.textContent = t; chips.appendChild(c);
    }
    card.appendChild(chips);

    const cv = document.createElement("canvas");
    cv.className = "radar";
    card.appendChild(cv);
    drawRadar(cv, statsOf(def), def.color);

    const sec = document.createElement("div");
    sec.className = "card-sec"; sec.textContent = "สกิล (กดเพื่อดูการจำลอง)";
    card.appendChild(sec);
    skillsOf(def).forEach((sk, j) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "skrow" + (labSel.slot === i && labSel.skill === j ? " on" : "");
      const top = document.createElement("div");
      top.className = "sk-top";
      const nm = document.createElement("span");
      nm.textContent = (sk.name || sk.type);
      const cd = document.createElement("span");
      cd.className = "sk-type"; cd.textContent = (TYPE_NAME[sk.type] || sk.type) + " · " + sk.cooldown + " วิ";
      top.append(nm, cd);
      const det = document.createElement("div");
      det.className = "sk-det"; det.textContent = skillDetail(sk);
      b.append(top, det);
      b.addEventListener("click", () => { sfx.unlock(); sfx.click(); labSel = { slot: i, skill: j }; refreshInfo(); if (window.innerWidth <= 1000) setSetupTab("center"); }); // มือถือ: เลือกสกิลแล้วพาไปดูการจำลองเลย
      card.appendChild(b);
    });
    if (def.passives && def.passives.length) { // พาสซีฟ (แสดงอย่างเดียว ไม่มีการจำลอง)
      const ps = document.createElement("div");
      ps.className = "card-sec"; ps.textContent = "พาสซีฟ";
      card.appendChild(ps);
      for (const p of def.passives) {
        const row = document.createElement("div");
        row.className = "skrow";
        const top = document.createElement("div");
        top.className = "sk-top";
        const nm = document.createElement("span"); nm.textContent = p.name;
        top.appendChild(nm);
        const det = document.createElement("div");
        det.className = "sk-det"; det.textContent = p.desc;
        row.append(top, det);
        card.appendChild(row);
      }
    }
    cardsEl.appendChild(card);
  });
  startLab();
}
function catLabel(key) {
  const id = categoryOf(key);
  const c = CHAR_CATEGORIES.find((x) => x.id === id);
  return c ? c.label : "อื่นๆ";
}

function mountLab() {
  labMode = true;
  if (canvas.parentElement !== labWrap) labWrap.appendChild(canvas);
  const pageW = (infoEl.clientWidth || window.innerWidth);
  const wide = window.innerWidth > 1000; // จอกว้าง: 3 ช่องเรียงกันในหน้าเดียว (ซ้าย 270 / ขวา 310)
  const avail = wide ? pageW - 270 - 310 - 20 - 24 : pageW - 36;
  // สนามทดลองเล็กลงให้พอดีจอ: จำกัดตามความสูงจอ (เผื่อแถบบน ชื่อห้อง ปุ่ม และคำอธิบายด้านล่าง) ไม่ให้ต้องเลื่อน
  const byH = (window.innerHeight || 800) - (wide ? 230 : 300);
  labWrap.style.setProperty("--arena", Math.floor(Math.max(220, Math.min(560, avail, byH))) + "px");
}
function unmountLab() {
  labMode = false;
  const stage = document.getElementById("stage");
  const hr = document.getElementById("hudR");
  if (stage && canvas.parentElement !== stage) stage.insertBefore(canvas, hr);
}

function startLab() {
  if (!labMode || typeof Battle === "undefined" || !playerSels.length) return;
  const def = CHARACTERS[playerSels[labSel.slot].value];
  labBattle_new(def);
  const sks = skillsOf(def);
  const sk = labSel.skill >= 0 ? sks[labSel.skill] : null;
  const t = document.getElementById("labTitle");
  if (t) t.textContent = "ห้องทดลองสกิล — " + def.name + " · " + (sk ? (sk.name || sk.type) : "ทุกสกิล");
  const b = document.getElementById("labAll");
  if (b) b.classList.toggle("on", labSel.skill === -1);
}
function labBattle_new(def) {
  battle = new Battle(W, H, [def, DUMMY_DEF], Math.random, [0, 1]);
  cam.on = false;
  battle.layout = { mode: "1v1", n: 2, teams: [0, 1], labels: ["", ""], colors: null };
  const [f, d] = battle.fighters;
  f.skin = playerSels[labSel.slot] ? playerSels[labSel.slot].skin : DEFAULT_SKIN; d.skin = "sprite";
  f.x = W * 0.27; f.y = H * 0.55;
  d.x = W * 0.73; d.y = H * 0.55;
  d.vx = d.vy = 0;
  labHome = { x: d.x, y: d.y };
  clearRmFx(); particles = []; shards = []; deathAnims = []; floaters = []; witherRings = []; slashFxList = []; illFx = []; ghosts = []; metaFx = []; ballTrail = []; metaDim = 0; sonicBlasts = []; shake = 0;
}
// ทุกเฟรมในห้องทดลอง: เลือดเต็มเสมอ, หุ่นอยู่กับที่, ให้ใช้เฉพาะสกิลที่เลือก
function labTick(dt) {
  const b = battle;
  if (!b || b.fighters.length < 2) return;
  const [f, d] = b.fighters;
  const wantsHeal = f.skills.some((sk, i) => sk.type === "squeeze" && (labSel.skill === -1 || labSel.skill === i));
  f.hp = wantsHeal ? f.maxHp * 0.5 : f.maxHp; d.hp = d.maxHp;
  d.vx = d.vy = 0;
  const k = Math.min(1, dt * 2.5);
  d.x += (labHome.x - d.x) * k;
  d.y += (labHome.y - d.y) * k;
  if (f.def.energyMax) f.energy = f.def.energyMax;
  if (f.def.blind) f.hear = { x: d.x, y: d.y, age: 0 }; // ห้องทดลอง: ให้ตาบอดได้ยินหุ่นเป้าเสมอ
  // สาธิตแฮมสเตอร์: การบีบครั้งที่ 2, 4, ... จะโดนดาเมจกลางท่า ให้เห็นแฮมสเตอร์หลุดวิ่งหนี
  if (f.cast && f.cast.sk.type === "squeeze" && f.cast.t > 1.2) {
    if (f.cast.demo === undefined) f.cast.demo = (labSqueezeN++ % 2) === 1;
    if (f.cast.demo) b._damage(f, 1, f.x, f.y, false, true);
  }
  f.skills.forEach((sk, i) => {
    const mine = labSel.skill === -1 || labSel.skill === i;
    if (!mine) { f.cds[i] = 9999; return; }
    if (f.cds[i] > Math.min(sk.cooldown, 3.2)) f.cds[i] = Math.min(sk.cooldown, 3.2);
    if (sk.requires === "ego") { f.ego = true; f.egoUsed = true; }
    if (sk.requires === "lunge") f.lunge = true;
  });
}

const setupTabsEl = document.getElementById("setupTabs");
function setSetupTab(t) {
  infoEl.dataset.tab = t;
  if (setupTabsEl) for (const b of setupTabsEl.children) b.classList.toggle("on", b.dataset.tab === t);
  if (t === "center" && labMode) mountLab();
}
if (setupTabsEl) setupTabsEl.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-tab]");
  if (b) { sfx.unlock(); sfx.click(); setSetupTab(b.dataset.tab); }
});
on("labReplay", () => { startLab(); });
on("labAll", () => { labSel = { slot: labSel.slot, skill: labSel.skill === -1 ? 0 : -1 }; refreshInfo(); });
selMode.addEventListener("change", () => {
  sfx.unlock();
  sfx.click();
  battle = null; // เปลี่ยนโหมดแล้วกลับไปหน้าเลือกตัว
  rebuildPlayers();
});
selCount.addEventListener("change", () => {
  sfx.unlock();
  sfx.click();
  battle = null;
  rebuildPlayers();
});

// ---------- เอฟเฟกต์ ----------
function spawnParticles(x, y, color, n, power) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (0.3 + Math.random()) * power;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.4 + Math.random() * 0.3, color });
  }
}

// หั่นภาพตัวละครเป็นตาราง N x N แล้วให้แต่ละชิ้นกระเด็นออกจากจุดกึ่งกลาง
function spawnShards(f, key) {
  let img = images[key] && (images[key][f.frame] || images[key].idle);
  if (skinKind(f.skin || skinForKey(key)) === "ball") { // สกินบอล: หั่นรูปบอลที่วาดไว้เป็นเศษ
    const cv = document.createElement("canvas");
    cv.width = cv.height = 156;
    const c = cv.getContext("2d");
    c.translate(78, 78);
    drawCodeBall(c, key, f.def, 60, { t: 0.4, hp: Math.ceil(f.hp) });
    img = cv;
  }
  const size = f.r * 2.6;
  const N = 6;
  const tile = size / N;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const ox = (i + 0.5) * tile - size / 2; // ตำแหน่งชิ้นในภาพ (ก่อนกลับด้าน)
      const oy = (j + 0.5) * tile - size / 2;
      const wx = ox * f.facing;
      const ang = Math.atan2(oy, wx) + (Math.random() - 0.5) * 0.9;
      const sp = 140 + Math.random() * 380;
      const life = 0.9 + Math.random() * 0.6;
      shards.push({
        img,
        color: f.def.color,
        sx: img ? i * (img.width / N) : 0,
        sy: img ? j * (img.height / N) : 0,
        sw: img ? img.width / N : 0,
        sh: img ? img.height / N : 0,
        tile,
        facing: f.facing,
        x: f.x + wx,
        y: f.y + oy,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 120,
        rot: 0,
        vr: (Math.random() - 0.5) * 14,
        life,
        maxLife: life,
      });
    }
  }
}
