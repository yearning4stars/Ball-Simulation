// hud-timefx.js — แผงข้อมูลผู้เล่น + เอฟเฟกต์เวลา
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)

// ---------- แผงข้อมูลผู้เล่น (HTML อยู่นอกสนาม) ----------
let hud = []; // แผงของผู้เล่นแต่ละคน (สร้างใหม่ตามโหมดที่เลือก)

// side ของแผง: 1v1 ซ้าย/ขวา, 2v2 ทีมแดงซ้าย ทีมฟ้าขวา, ffa สลับซ้าย/ขวา (แผงอยู่รอบสนาม)
function panelSide(i) {
  if (!layout || layout.mode === "1v1") return i === 0 ? "left" : "right";
  if (layout.mode === "2v2") return layout.teams[i] === 0 ? "left" : "right";
  return i % 2 === 0 ? "left" : "right";
}

// ไอคอนสกิล: ใส่ icon: "🔥" ในสกิลใน characters.js เพื่อกำหนดเอง ไม่ใส่ = เลือกตามชนิดสกิล
const SKILL_ICONS = {
  projectile: "🎯", dash: "💨", shockwave: "🌊", timeerase: "⏳", rewind: "⏪",
  timeaccel: "⚡", timeslow: "🐌", ballkick: "⚽", squeeze: "🐹", yamin: "👻", riftslash: "🌀", riftdash: "🌌",
};
function skillIcon(sk) {
  if (sk.icon) return sk.icon;
  if (sk.type === "projectile") return sk.shape === "note" ? "🎵" : sk.shape === "text" ? "💬" : sk.shape === "arrow" ? "🏹" : "🎯";
  return SKILL_ICONS[sk.type] || "✨";
}

function buildHudPanels() {
  const boxL = document.getElementById("hudL");
  const boxR = document.getElementById("hudR");
  if (!boxL || !boxR || !layout) return;
  boxL.innerHTML = "";
  boxR.innerHTML = "";
  const n = layout.n;
  hud = new Array(n);
  for (let i = 0; i < n; i++) {
    const panel = document.createElement("div");
    panel.className = "panel " + panelSide(i);
    panel.innerHTML =
      '<div class="pname"><span class="pnum"></span><span class="pnm">-</span></div>' +
      '<div class="bar hp"><div class="trail"></div><div class="fill"></div><span class="val">-</span></div>' +
      '<div class="thin"><div class="mindbar" title="สติ/ความมั่นใจที่ถูกบั่นทอน"><div class="fill"></div></div>' +
      '<div class="ebar" title="พลังงาน"><div class="fill"></div></div></div>' +
      '<div class="skills"></div>';
    (panelSide(i) === "left" ? boxL : boxR).appendChild(panel);
    const q = (sel) => panel.querySelector(sel);
    const num = q(".pnum");
    if (layout.colors) {
      num.textContent = String(i + 1);
      num.style.background = layout.colors[i];
    } else {
      num.style.display = "none";
    }
    hud[i] = {
      panel,
      name: q(".pnm"),
      trail: q(".trail"),
      fill: q(".bar.hp .fill"),
      hpVal: q(".bar.hp .val"),
      skillBox: q(".skills"),
      mind: q(".mindbar .fill"),
      ebar: q(".ebar"),
      energy: q(".ebar .fill"),
      rows: [],
      builtFor: null,
    };
  }
}

function hpColor(ratio) {
  return ratio > 0.5 ? "#4cd964" : ratio > 0.25 ? "#ffcc00" : "#ff453a";
}

// สร้างไอคอนสกิลให้ตรงกับสกิลของตัวละคร (ขนาดช่องคงที่ ไม่ทำให้แผงสูงขึ้น)
function buildSkillRows(h, def) {
  if (h.builtFor === def) return false;
  h.builtFor = def;
  h.rows = [];
  h.skillBox.innerHTML = "";
  for (const sk of skillsOf(def)) {
    const wrap = document.createElement("div");
    wrap.className = "skw";
    wrap.title = (sk.name || sk.type) + " (คูลดาวน์ " + sk.cooldown + " วิ)";
    const bar = document.createElement("div");
    bar.className = "sk";
    const gl = document.createElement("i");
    gl.className = "gl";
    gl.textContent = skillIcon(sk);
    const fill = document.createElement("b");
    fill.className = "ov";
    const val = document.createElement("span");
    val.className = "cdn";
    bar.appendChild(gl);
    bar.appendChild(fill);
    bar.appendChild(val);
    const nm = document.createElement("span");
    nm.className = "skn";
    nm.textContent = sk.name || sk.type;
    wrap.appendChild(bar);
    wrap.appendChild(nm);
    h.skillBox.appendChild(wrap);
    h.rows.push({ bar, fill, val });
  }
  return true;
}

// ตั้งความมืดของไอคอน: pct = ความคืบหน้าคูลดาวน์ 0-100 (ส่วนที่ยังไม่หมดจะมืดไล่เป็นวงกลม)
function setSkillRow(row, cls, pct, txt) {
  row.bar.className = "sk" + cls;
  row.fill.style.setProperty("--r", 100 - pct + "%");
  row.val.textContent = txt;
}

// ก่อนเริ่มสู้: โชว์ข้อมูลของตัวละครที่เลือกไว้ในช่อง
function setIdleHud() {
  playerSels.forEach((sel, i) => {
    const def = CHARACTERS[sel.value];
    const h = hud[i];
    if (!def || !h || !h.panel) return;
    buildSkillRows(h, def);
    h.panel.className = "panel " + panelSide(i);
    h.panel.style.borderColor = layout && layout.colors ? layout.colors[i] : "";
    h.name.textContent = def.name;
    h.name.style.color = def.color;
    h.trail.style.width = "100%";
    h.fill.style.width = "100%";
    h.fill.style.background = hpColor(1);
    h.hpVal.textContent = def.hp + " / " + def.hp;
    if (h.mind) h.mind.style.width = "0%";
    if (h.ebar) {
      h.ebar.style.visibility = def.energyMax || def.staminaMax ? "visible" : "hidden";
      h.ebar.classList.toggle("stam", !!def.staminaMax);
      h.ebar.title = def.staminaMax ? "สตามินา" : "พลังงาน";
      h.energy.style.background = "";
      h.energy.style.width = "100%";
    }
    skillsOf(def).forEach((sk, j) => {
      const row = h.rows[j];
      if (row) setSkillRow(row, "", 0, sk.cooldown);
    });
  });
}

// ระหว่างสู้: อัปเดตเลือดและคูลดาวน์ทุกเฟรม
function updateHud(b) {
  b.fighters.forEach((f, i) => {
    const h = hud[i];
    if (!h || !h.panel) return;
    buildSkillRows(h, f.def);
    const alive = f.hp > 0;
    const won = b.winner === f.team;
    h.panel.className = "panel " + panelSide(i) + (alive ? "" : " dead") + (won ? " winner" : "");
    h.panel.style.borderColor = layout && layout.colors && !won ? layout.colors[i] : "";
    h.name.textContent = f.def.name;
    h.name.style.color = f.def.color;
    // ป้าย Totem of Undying: พร้อมใช้ (จำนวน) / แตกแล้ว
    if (!h.totem) { h.totem = document.createElement("span"); h.totem.className = "tbadge"; h.totem.style.display = "none"; h.name.parentNode.appendChild(h.totem); }
    const tGot = f.totemGot || 0, tAct = f.totems || 0, tKey = tGot + ":" + tAct;
    if (h.totemKey !== tKey) {
      h.totemKey = tKey;
      h.totem.style.display = tGot ? "" : "none";
      h.totem.className = "tbadge " + (tAct > 0 ? "on" : "off");
      h.totem.title = tAct > 0 ? "Totem of Undying พร้อมใช้ " + tAct + " ครั้ง" : "Totem of Undying แตกไปแล้ว";
      h.totem.innerHTML = '<img src="assets/upgrades/totem.png" alt="">' + (tAct > 1 ? "×" + tAct : tAct > 0 ? "พร้อม" : "แตกแล้ว");
    }

    const ratio = f.hp / f.maxHp;
    const trail = (f.trailHp === undefined ? f.hp : f.trailHp) / f.maxHp;
    h.fill.style.width = ratio * 100 + "%";
    h.fill.style.background = hpColor(ratio);
    h.trail.style.width = trail * 100 + "%";
    h.hpVal.textContent = Math.ceil(f.hp) + " / " + f.maxHp;
    if (h.mind) h.mind.style.width = Math.min(100, f.mind) + "%";
    if (h.ebar) {
      h.ebar.style.visibility = f.def.energyMax || f.def.staminaMax ? "visible" : "hidden";
      if (f.def.energyMax) h.energy.style.width = Math.max(0, Math.min(100, (f.energy / f.def.energyMax) * 100)) + "%";
      else if (f.def.staminaMax) {
        const fr = Math.max(0, Math.min(1, f.stamina / f.def.staminaMax));
        h.energy.style.width = fr * 100 + "%";
        h.energy.style.background = f.exhausted ? "#ff5a4a" : fr > 0.5 ? "#7dde6a" : fr > (f.def.tiredBelow || 0.35) ? "#ffd65a" : "#ff8a4a";
      }
    }

    f.skills.forEach((sk, j) => {
      const row = h.rows[j];
      if (!row) return;
      let cls = "";
      let pct = 0;
      let txt = "";
      if (alive && b.winner === null) {
        if (f.cast && f.cast.i === j) {
          cls = " casting";
          pct = 100;
          txt = "!";
        } else {
          const remain = Math.max(0, f.cds[j]);
          if (remain <= 0.05 && f.silence > 0) {
            cls = " silenced";
            pct = 100;
            txt = "🔇";
          } else if (remain <= 0.05) {
            cls = " ready";
            pct = 100;
          } else {
            pct = Math.max(0, Math.min(1, 1 - remain / sk.cooldown)) * 100;
            txt = remain >= 10 ? String(Math.ceil(remain)) : remain.toFixed(1);
          }
        }
      }
      setSkillRow(row, cls, pct, txt);
    });
  });
}

// ป้ายผู้ชนะ วาดไว้ "หลัง" ตัวละคร เพื่อให้คนชนะที่ยังเด้งอยู่วิ่งผ่านหน้าป้ายได้
function drawWinnerBanner(b) {
  ctx.fillStyle = "rgba(10,11,16,0.84)";
  ctx.fillRect(0, H / 2 - 80, W, 150);
  ctx.fillStyle = "#f2b53a";
  ctx.fillRect(0, H / 2 - 80, W, 3);
  ctx.fillRect(0, H / 2 + 67, W, 3);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  let text = "เสมอ!";
  if (b.winner !== "draw") {
    const L = b.layout;
    if (L && L.mode === "waves") {
      const kills = b.wave ? b.wave.kills : 0;
      text = b.winner === 0 ? "รอดครบ " + b.wave.total + " คลื่น! (กำจัด " + kills + " ตัว)" : "ตกรอบที่คลื่น " + b.wave.n + " (กำจัด " + kills + " ตัว)";
    } else if (L && L.mode === "2v2") text = TEAM_INFO[b.winner].name + " ชนะ!";
    else if (L && L.mode === "ffa") text = "ผู้เล่น " + (b.winner + 1) + " (" + b.fighters[b.winner].def.name + ") ชนะ!";
    else text = b.fighters[b.winner].def.name + " ชนะ!";
  }
  ctx.font = "700 " + (text.length > 18 ? 40 : 56) + "px " + FONT;
  ctx.lineWidth = 6;
  ctx.strokeStyle = "rgba(0,0,0,0.6)";
  ctx.strokeText(text, W / 2, H / 2 + 8);
  ctx.fillStyle = "#fff";
  ctx.fillText(text, W / 2, H / 2 + 8);
  ctx.font = "400 20px " + FONT;
  ctx.fillStyle = "#e8ebf5";
  ctx.fillText("กด \"เริ่มสู้\" เพื่อเล่นอีกครั้ง", W / 2, H / 2 + 50);
}

// ---------- เอฟเฟกต์เวลา ----------
function drawEraseBackdrop() {
  // โลกที่ถูกตัดเวลา: โทนแดงเข้ม ขอบมืด เส้นความเร็วพุ่งเฉียง
  ctx.fillStyle = "rgba(110, 0, 30, 0.30)";
  ctx.fillRect(0, 0, W, H);
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.75);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

// จุดที่ FuNx "เคยอยู่" ก่อนตัดเวลา: ตัวเหม่อลอยเล็งมาที่นี่ตามโชคชะตาเดิม
function drawPhantom(b) {
  const p = b.phantom;
  const t = performance.now() / 1000;
  ctx.save();
  ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 6);
  ctx.strokeStyle = "#ff4d73";
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r * 1.05, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(p.x - 12, p.y - 12); ctx.lineTo(p.x + 12, p.y + 12);
  ctx.moveTo(p.x + 12, p.y - 12); ctx.lineTo(p.x - 12, p.y + 12);
  ctx.stroke();
  ctx.restore();
}

function drawEraseLabel(b) {
  const c = b.eraser.cast;
  const left = Math.max(0, c.sk.duration - c.t);
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "700 26px " + FONT;
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(0,0,0,0.7)";
  const txt = "⏱ เวลาถูกตัดทิ้ง  " + left.toFixed(1) + " วิ";
  const ly = 42 + 32 * labelRow++;
  ctx.strokeText(txt, W / 2, ly);
  ctx.fillStyle = "#ff6b8a";
  ctx.fillText(txt, W / 2, ly);
  ctx.restore();
}

function drawRewindOverlay(b) {
  const r = b.rewind;
  const prog = Math.min(1, r.t / r.dur);
  ctx.save();
  ctx.fillStyle = "rgba(40, 120, 255, 0.20)";
  ctx.fillRect(0, 0, W, H);
  // เส้นสแกนสไตล์วิดีโอเทปกรอกลับ
  ctx.fillStyle = "rgba(160, 210, 255, 0.07)";
  const off = (r.t * 400) % 8;
  for (let y = -8 + off; y < H; y += 8) ctx.fillRect(0, y, W, 2);
  for (let k = 0; k < 3; k++) {
    ctx.fillStyle = "rgba(120, 200, 255, 0.12)";
    ctx.fillRect(0, Math.random() * H, W, 4 + Math.random() * 10);
  }
  // นาฬิกาหมุนทวนเข็ม
  ctx.translate(W / 2, H / 2);
  ctx.globalAlpha = 0.4;
  ctx.strokeStyle = "#d6ecff";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 110, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 94, Math.sin(a) * 94);
    ctx.lineTo(Math.cos(a) * 106, Math.sin(a) * 106);
    ctx.stroke();
  }
  ctx.lineCap = "round";
  const hand = (ang, len, wd) => {
    ctx.lineWidth = wd;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
    ctx.stroke();
  };
  hand(-Math.PI / 2 - prog * Math.PI * 12, 90, 4); // เข็มนาที
  hand(-Math.PI / 2 - prog * Math.PI, 60, 7); // เข็มชั่วโมง
  ctx.restore();

  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "700 26px " + FONT;
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(0,0,0,0.7)";
  const txt = "◀◀ ย้อนเวลา  -" + (r.back * prog).toFixed(1) + " วิ";
  ctx.strokeText(txt, W / 2, 42);
  ctx.fillStyle = "#9fd2ff";
  ctx.fillText(txt, W / 2, 42);
  ctx.restore();
}

function drawShards() {
  for (const s of shards) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, s.life / (s.maxLife * 0.6)));
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.scale(s.facing, 1);
    if (s.img) {
      ctx.drawImage(s.img, s.sx, s.sy, s.sw, s.sh, -s.tile / 2, -s.tile / 2, s.tile + 1, s.tile + 1);
    } else {
      ctx.fillStyle = s.color;
      ctx.fillRect(-s.tile / 2, -s.tile / 2, s.tile, s.tile);
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
