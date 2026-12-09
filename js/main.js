// ============================================================
//  ส่วนวาดภาพ + UI
// ============================================================
const canvas = document.getElementById("arena");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;
const FONT = '"Prompt", "Noto Sans Thai", system-ui, sans-serif';

const selMode = document.getElementById("mode");
const selCount = document.getElementById("ffaCount");
const playersBox = document.getElementById("players");
let playerSels = []; // select เลือกตัวละครของผู้เล่นแต่ละคน (จำนวนเปลี่ยนตามโหมด)
let layout = null; // รายละเอียดโหมดที่เลือกอยู่ {mode, n, teams, labels, colors}
const btnFight = document.getElementById("fight");

const sfx = new SoundFX();

let battle = null;
let particles = [];
let deathAnims = []; // ท่าตายแบบ Minecraft: {snap, key, t}
let splashRings = []; // วงสาดของขวดยาที่แตก {x,y,r,t,color}
let shards = []; // เศษภาพของตัวที่แพ้
let floaters = [];
let witherRings = []; // วงระเบิดของ Wither {x,y,r,t,life,blue}
let speedMult = 1;
try { const v = parseFloat(localStorage.getItem("bb_speed")); if ([0.5, 1, 2].includes(v)) speedMult = v; } catch (e) { /* ข้าม */ }
let modalPause = false; // หยุดเกมระหว่างเปิดหน้าต่างเลือกอัพเกรด
let paused = false; // หยุดเกมชั่วคราวตอนเปิดหน้าต่างตั้งค่าระหว่างสู้
let lastTs = 0;
let shake = 0;
let rec = null; // การอัดคลิปที่กำลังทำอยู่ (v41)
const recSupported = typeof MediaRecorder !== "undefined" && !!canvas.captureStream;
let sonicBlasts = []; // วงระเบิดตอน Sonic Boom โดนเป้า
let screenFlash = 0; // วาบขาวทั้งจอ (ตอนเริ่มตัดเวลา)
let shockRings = []; // วงคลื่นกระแทก {x,y,t,max,R,color}
let bolts = []; // สายฟ้า (Glitchmobile) {pts, life, max, w, color}
let ghosts = []; // ภาพติดตาของคนที่กำลังเร่งเวลา (Johan)
let ghostAcc = 0;
// ความเหนื่อย 0..1 ของตัวละครที่มีสตามินา (ให้ตรงกับ _fatigue ใน battle.js)
function fatigueOf(f) {
  const d = f.def;
  if (!d || !d.staminaMax) return 0;
  const fr = f.stamina / d.staminaMax, tb = d.tiredBelow || 0.35;
  return Math.max(fr >= tb ? 0 : (tb - fr) / tb, f.exhausted ? 0.6 : 0);
}
let metaFx = []; // เอฟเฟกต์ของ Isagi: วงคลื่น / เส้นความเร็ว / ประกาย {k,x,y,t,life,...}
let ballTrail = []; // ภาพติดตาของลูกบอลที่ถูกเตะ {x,y,r,life,meta}
let ballTrailAcc = 0;
let metaDim = 0; // 0..1 ความมืดฟ้ารอบสนามตอน Meta Vision (ค่อยๆ เข้า/ออก)
const charKey = (def) => (def && def.__dummy ? "__dummy" : def && def.__base ? charKey(def.__base) : def && def.__key ? def.__key : Object.keys(CHARACTERS).find((k) => CHARACTERS[k] === def));

// ---------- โหลดภาพ ----------
const fxImages = {}; // fxImages[charKey][fxName] = สไปรต์เอฟเฟกต์ฟัน | null (ไม่มีไฟล์ = วาดรอยฟันด้วยโค้ด)
let slashFxList = []; // รอยฟันที่กำลังแสดง
const images = { __dummy: {} }; // images[charKey][frameName] = HTMLImageElement | null (หุ่นฝึกไม่มีภาพ = วาดเป็นบอล)

function loadAllImages() {
  const jobs = [];
  for (const [key, def] of Object.entries(CHARACTERS)) {
    images[key] = {};
    fxImages[key] = {};
    for (const [name, src] of Object.entries(def.effects || {})) {
      jobs.push(
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => { fxImages[key][name] = img; resolve(); };
          img.onerror = () => { fxImages[key][name] = null; resolve(); };
          img.src = src;
        })
      );
    }
    for (const [frame, src] of Object.entries(def.frames)) {
      jobs.push(
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => { images[key][frame] = img; resolve(); };
          img.onerror = () => { images[key][frame] = null; resolve(); };
          img.src = src;
        })
      );
    }
  }
  // ศัตรูโหมดคลื่น: หมวดที่ใช้ PNG (เช่น สกิบิดี้) โหลดรูปของคุณ ไม่มีไฟล์ = ได้บอลสีเปล่า / หมวดวาดด้วยโค้ดไม่ต้องโหลดอะไร
  if (typeof enemyImageList === "function") {
    for (const { key, src, extra, icon, iconFace } of enemyImageList()) {
      if (iconFace) enemyIconFace[key] = iconFace;
      images[key] = {};
      if (icon) jobs.push(new Promise((resolve) => { // รูปหน้าไว้โชว์ตอนมินิบอสมา
        const im = new Image();
        im.onload = () => { enemyIcons[key] = im; resolve(); };
        im.onerror = () => resolve();
        im.src = icon;
      }));
      fxImages[key] = {};
      for (const [fr, path] of Object.entries(extra || {})) { // ท่าอื่นของศัตรู (shoot / cast) ไม่มีไฟล์ = ใช้ท่ายืนแทน
        jobs.push(new Promise((resolve) => {
          const im = new Image();
          im.onload = () => { images[key][fr] = im; resolve(); };
          im.onerror = () => { images[key][fr] = null; resolve(); };
          im.src = path;
        }));
      }
      if (!src) continue;
      jobs.push(
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => { images[key].idle = img; resolve(); };
          img.onerror = () => { images[key].idle = null; resolve(); };
          img.src = src;
        })
      );
    }
  }
  return Promise.all(jobs);
}

// ---------- UI ----------
// ---------- โหมดการเล่น ----------
const TEAM_INFO = [
  { name: "ทีมแดง", color: "#ff6b6b" },
  { name: "ทีมฟ้า", color: "#4db8ff" },
];
const FFA_COLORS = ["#ff6b6b", "#4db8ff", "#6bff9e", "#ffd35a", "#d28bff", "#ff9f5a"];
// โหมดเอาชีวิตรอดเป็นคลื่น: หมวดศัตรู / จำนวนคลื่น (0 = ไม่จำกัด) / จำนวนผู้เล่น
const waveCfg = { cat: DEFAULT_ENEMY_CATEGORY, total: 5, heroes: 2, arena: "themed", upgrade: "pick" }; // upgrade: "pick" เลือกเอง | "random" ระบบสุ่มให้ (อัพเกรดหลังคลื่นที่หาร 5 ลงตัว) // arena: "normal" สนามปกติ | "themed" สนามประจำหมวดศัตรู
function saveWavePrefs() { try { localStorage.setItem("bb_wave", JSON.stringify(waveCfg)); } catch (e) { /* ข้าม */ } }

// อ่านโหมดที่เลือกอยู่ แล้วบอกว่ามีกี่คน ใครอยู่ทีมไหน ป้ายชื่อ และสีประจำตัว (colors = null: ไม่วาดวงสีใต้ตัวละคร)
function currentLayout() {
  const mode = selMode.value;
  if (mode === "2v2") {
    const teams = [0, 0, 1, 1];
    return {
      mode, n: 4, teams,
      labels: ["ทีมแดง 1", "ทีมแดง 2", "ทีมฟ้า 1", "ทีมฟ้า 2"],
      colors: teams.map((t) => TEAM_INFO[t].color),
    };
  }
  if (mode === "waves") {
    const n = Math.max(1, Math.min(4, waveCfg.heroes));
    const idx = Array.from({ length: n }, (_, i) => i);
    return { mode, n, teams: idx.map(() => 0), labels: idx.map((i) => "ผู้เล่น " + (i + 1)), colors: idx.map((i) => FFA_COLORS[i]) };
  }
  if (mode === "ffa") {
    const n = Math.max(3, Math.min(6, parseInt(selCount.value, 10) || 4));
    const idx = Array.from({ length: n }, (_, i) => i);
    return { mode, n, teams: idx, labels: idx.map((i) => "ผู้เล่น " + (i + 1)), colors: idx.map((i) => FFA_COLORS[i]) };
  }
  return { mode: "1v1", n: 2, teams: [0, 1], labels: ["ผู้เล่น 1", "ผู้เล่น 2"], colors: null };
}

// ---------- เพลงธีมตอนได้เปรียบ (วัดจากเลือดรวมของแต่ละฝั่ง) ----------
let musicState = { team: null, since: 0 };
function teamRatios(b) {
  const sum = {};
  for (const f of b.fighters) {
    const t = sum[f.team] || (sum[f.team] = { hp: 0, max: 0 });
    t.hp += Math.max(0, f.hp);
    t.max += f.maxHp;
  }
  return Object.entries(sum)
    .map(([team, v]) => ({ team: isNaN(+team) ? team : +team, r: v.max ? (v.hp / v.max) * 100 : 0 }))
    .sort((a, c) => c.r - a.r);
}
// ---------- เพลงโหมดคลื่น: พัก / คลื่นต้น-กลาง-ท้าย / บอส / คลื่นสุดท้าย / เพลงเฉพาะด่าน / หมวดศัตรู ----------
// เลือกเพลงด้วย WaveMusic.pick (js/wave-music.js) ตั้งค่าได้ที่ SOUND_CONFIG.waves ใน js/sound-config.js
function waveCharKey() {
  // ธีมประจำตัวละครของผู้เล่นที่ยังรอด (เลือกตัวที่เลือดเหลือมากที่สุดที่มีธีม)
  if (!battle) return null;
  const heroes = battle.fighters.filter((f) => f.team === 0 && !f.ally && f.hp > 0).sort((x, y) => y.hp / y.maxHp - x.hp / x.maxHp);
  for (const f of heroes) { const ck = charKey(f.def); for (const k of ["char:" + ck, "char:" + rootOf(ck)]) if (sfx.hasMusic(k)) return k; } // ร่างแยกไม่มีธีมของตัวเองใช้ธีมตัวหลัก
  return null;
}
function waveMusicSet(info) {
  const wc = window.SOUND_CONFIG && SOUND_CONFIG.waves;
  const ck = !wc || wc.characterOverride !== false ? waveCharKey() : null;
  if (ck) { sfx.musicPlay(ck, 1.2); return; } // เพลงตัวละครทับเพลงคลื่น
  if (info.state === "break") { if (sfx.music) return; info = Object.assign({}, info, { state: "fight", n: info.n + 1 }); } // พัก = เล่นต่อ
  const id = typeof WaveMusic !== "undefined" ? WaveMusic.pick(wc, info) : null;
  const key = id ? "wave:" + id : null;
  if (!key || !sfx.hasMusic(key)) { sfx.musicStop(1.0); return; }
  const special = info.state === "fight" && (info.boss || (info.total && info.n >= info.total));
  sfx.musicPlay(key, special ? 0.5 : 1.4);
}

function updateMusic(b) {
  if (b.wave) return; // โหมดคลื่นใช้เพลงตามคลื่น (waveMusicSet) ไม่ใช้เพลงตอนได้เปรียบ
  if (b.winner !== null) { musicState.team = null; return; }
  const cfg = (window.SOUND_CONFIG && SOUND_CONFIG.advantage) || {};
  const lead = cfg.lead !== undefined ? cfg.lead : 25;
  const release = cfg.release !== undefined ? cfg.release : 10;
  const hold = (cfg.minHold !== undefined ? cfg.minHold : 4) * 1000;
  const rs = teamRatios(b);
  if (rs.length < 2) return;
  const gap = rs[0].r - rs[1].r;
  const now = performance.now();
  const ms = musicState;
  if (ms.team !== null) {
    const mine = rs.find((x) => x.team === ms.team);
    const other = rs.filter((x) => x.team !== ms.team)[0];
    const still = mine && other && mine.r - other.r >= release;
    if (!still && now - ms.since >= hold) {
      ms.team = null;
      ms.since = now;
      sfx.musicStop(1.5);
    } else if (!still) {
      return; // ยังไม่ครบเวลาขั้นต่ำ
    }
  }
  if (ms.team === null && gap >= lead && now - ms.since >= 600) {
    ms.team = rs[0].team;
    ms.since = now;
  }
  if (ms.team === null) return;
  // เลือกธีม: ตัวที่เลือดมากที่สุดของฝั่งที่นำ (ถ้ามีธีมของตัวเอง) ไม่งั้นใช้เพลงทั่วไป
  const mates = b.fighters.filter((f) => f.team === ms.team && f.hp > 0).sort((x, y) => y.hp / y.maxHp - x.hp / x.maxHp);
  let pick = null;
  for (const f of mates) {
    const ck = charKey(f.def);
    const k = ["char:" + ck, "char:" + rootOf(ck)].find((q) => sfx.hasMusic(q));
    if (k) { pick = k; break; }
  }
  if (!pick && sfx.hasMusic("advantage")) pick = "advantage";
  if (pick) sfx.musicPlay(pick, 1.2);
}

// ---------- ตั้งค่าเสียง: โหลดไฟล์จาก js/sound-config.js แล้วทับด้วยไฟล์ที่อัปโหลดในเกม ----------
function loadSoundConfig() {
  const cfg = window.SOUND_CONFIG;
  if (cfg) {
    for (const [n, v] of Object.entries(cfg.sfx || {})) if (v && (!Array.isArray(v) || v.length)) sfx.setCustom("sfx:" + n, v, "config");
    const m = cfg.music || {};
    if (m.advantage) sfx.setCustom("music:advantage", m.advantage, "config");
    for (const [k, v] of Object.entries(m.characters || {})) if (v) sfx.setCustom("music:char:" + k, v, "config");
    for (const [k, v] of Object.entries((cfg.waves && cfg.waves.files) || {})) if (v) sfx.setCustom("music:wave:" + k, v, "config");
  }
  CustomStore.all().then((rows) => {
    for (const r of rows) sfx.setCustom(r.key, r.blob, "upload", r.name);
  });
}

let soundEl = null;
function closeSoundSettings() {
  if (soundEl) soundEl.remove();
  soundEl = null;
  document.removeEventListener("keydown", soundKey);
}
function soundKey(e) { if (e.key === "Escape") closeSoundSettings(); }

function openSoundSettings() {
  closeSoundSettings();
  const ov = document.createElement("div");
  ov.className = "pk-overlay";
  ov.addEventListener("mousedown", (e) => { if (e.target === ov) closeSoundSettings(); });
  const box = document.createElement("div");
  box.className = "pk-box";
  const head = document.createElement("div");
  head.className = "pk-head";
  head.innerHTML = '<div class="pk-title">ตั้งค่าเสียงและเพลงธีม</div>';
  const x = document.createElement("button");
  x.type = "button";
  x.className = "secondary";
  x.textContent = "✕";
  x.addEventListener("click", closeSoundSettings);
  head.appendChild(x);
  const body = document.createElement("div");
  body.className = "snd-body";

  const note = document.createElement("p");
  note.className = "snd-note";
  note.textContent = "เลือกไฟล์เสียง (mp3 / ogg / wav) จากเครื่องเพื่อใช้แทนเสียงเดิม ไฟล์จะถูกเก็บไว้ในเบราว์เซอร์นี้ " +
    "เพลงแต่ละเพลงมีแถบเลื่อนปรับความดังรายเพลง (ไฟล์ที่ใส่เองจะถูกปรับให้ดังใกล้เคียงกันให้อัตโนมัติ) " +
    "ถ้าอยากให้ติดไปกับเกมบน GitHub ให้ใส่ไฟล์ในโฟลเดอร์ assets แล้วตั้งค่าใน js/sound-config.js";
  body.appendChild(note);

  const slider = (label, which) => {
    const row = document.createElement("label");
    row.className = "snd-vol";
    const input = document.createElement("input");
    input.type = "range"; input.min = "0"; input.max = "100";
    input.value = String(Math.round((which === "sfx" ? sfx.sfxVol : sfx.musicVol) * 100));
    input.addEventListener("input", () => sfx.setVolume(which, input.value / 100));
    row.append(label + " ", input);
    return row;
  };
  body.appendChild(slider("ความดังเอฟเฟกต์", "sfx"));
  body.appendChild(slider("ความดังเพลงธีม", "music"));

  const file = document.createElement("input");
  file.type = "file"; file.accept = "audio/*"; file.hidden = true;
  document.body.appendChild(file);
  const refreshers = [];

  const addRow = (parent, key, label, builtin) => {
    const row = document.createElement("div");
    row.className = "snd-row";
    const nm = document.createElement("span");
    nm.className = "snd-name";
    nm.textContent = label;
    const st = document.createElement("span");
    st.className = "snd-st";
    const pick = document.createElement("button");
    pick.type = "button"; pick.className = "secondary"; pick.textContent = "เลือกไฟล์";
    const play = document.createElement("button");
    play.type = "button"; play.className = "secondary"; play.textContent = "▶"; play.title = "ลองฟัง";
    const clr = document.createElement("button");
    clr.type = "button"; clr.className = "secondary"; clr.textContent = "ล้าง"; clr.title = "กลับไปใช้ค่าเริ่มต้น";
    const refresh = () => {
      const src = sfx.sources[key];
      st.textContent = src ? (src === "upload" ? "[ไฟล์] " : "[ลิงก์] ") + (sfx.names[key] || "") : builtin ? "เพลงในตัว" : "ค่าเริ่มต้น";
      st.classList.toggle("on", !!src);
      play.disabled = !src && !builtin;
      clr.disabled = !src;
    };
    refreshers.push(refresh);
    pick.addEventListener("click", () => {
      file.value = "";
      file.onchange = () => {
        const f = file.files && file.files[0];
        if (!f) return;
        sfx.unlock();
        sfx.setCustom(key, f, "upload", f.name);
        CustomStore.put(key, f, f.name);
        refresh();
        setTimeout(() => sfx.preview(key), 50);
      };
      file.click();
    });
    play.addEventListener("click", () => { sfx.preview(key); });
    clr.addEventListener("click", () => {
      sfx.removeCustom(key);
      CustomStore.del(key);
      // ถ้า sound-config.js มีไฟล์สำหรับชื่อนี้ ให้กลับไปใช้ไฟล์นั้น
      const cfg = window.SOUND_CONFIG || {};
      const n = key.split(":").slice(1).join(":");
      const fromCfg = key.startsWith("sfx:") ? (cfg.sfx || {})[n]
        : n.startsWith("wave:") ? ((cfg.waves || {}).files || {})[n.slice(5)]
        : n === "advantage" ? (cfg.music || {}).advantage : ((cfg.music || {}).characters || {})[n.replace("char:", "")];
      if (fromCfg) sfx.setCustom(key, fromCfg, "config");
      refresh();
    });
    if (key.startsWith("music:")) { // เพลง: ปรับความดังรายเพลงได้
      const vs = document.createElement("input");
      vs.type = "range"; vs.min = "0"; vs.max = "150"; vs.className = "snd-tv";
      vs.title = "ความดังของเพลงนี้";
      vs.value = String(Math.round(sfx.getTrackVol(key.slice(6)) * 100));
      vs.addEventListener("input", () => sfx.setTrackVol(key.slice(6), vs.value / 100));
      row.append(nm, st, vs, pick, play, clr);
    } else row.append(nm, st, pick, play, clr);
    parent.appendChild(row);
    refresh();
  };

  const h1 = document.createElement("h3");
  h1.textContent = "เพลงธีมตอนได้เปรียบ (เลือดนำ)";
  body.appendChild(h1);
  const adv = (window.SOUND_CONFIG && SOUND_CONFIG.advantage) || {};
  const hint = document.createElement("p");
  hint.className = "snd-note";
  hint.textContent = "เพลงจะเล่นเมื่อฝั่งใดฝั่งหนึ่งมีเลือดรวมนำอีกฝั่งตั้งแต่ " + (adv.lead !== undefined ? adv.lead : 25) +
    "% ขึ้นไป และเฟดออกเมื่อนำน้อยกว่า " + (adv.release !== undefined ? adv.release : 10) +
    "% (ปรับได้ใน js/sound-config.js) ถ้าตัวละครที่นำอยู่มีธีมของตัวเอง จะเล่นธีมนั้น ไม่งั้นเล่นเพลงทั่วไป";
  body.appendChild(hint);
  addRow(body, "music:advantage", "เพลงทั่วไป (ทุกตัวละคร)");
  for (const k of Object.keys(CHARACTERS)) addRow(body, "music:char:" + k, "ธีม " + CHARACTERS[k].name);

  const hw = document.createElement("h3");
  hw.textContent = "เพลงโหมดคลื่น";
  body.appendChild(hw);
  const wnote = document.createElement("p");
  wnote.className = "snd-note";
  wnote.textContent = "มีเพลงในตัวให้ทุกธีม (กด ▶ ลองฟัง) เลือกไฟล์เพื่อใช้แทนธีมนั้นได้ ถ้าตัวละครของผู้เล่นมีธีมของตัวเอง (ด้านบน) จะเล่นธีมตัวละครแทนเพลงคลื่นทั้งหมด " +
    "ลำดับการเลือกเพลงตอนสู้: เพลงเฉพาะด่าน (ค่าเริ่มต้น คลื่นที่ 10 = บอสคลั่ง) › คลื่นสุดท้าย › บอส › เพลงประจำหมวดศัตรู › คลื่นต้น/กลาง/ท้าย " +
    "ช่วงพักระหว่างคลื่นเพลงเล่นต่อเนื่อง (ตั้งว่าคลื่นไหนใช้เพลงอะไรได้ใน js/sound-config.js หัวข้อ waves)";
  body.appendChild(wnote);
  if (typeof WaveMusic !== "undefined") {
    const wids = WaveMusic.ids();
    const extra = Object.keys((window.SOUND_CONFIG && SOUND_CONFIG.waves && SOUND_CONFIG.waves.files) || {}).filter((k) => !wids.includes(k));
    for (const id of wids) addRow(body, "music:wave:" + id, WaveMusic.THEMES[id].label, true);
    for (const id of extra) addRow(body, "music:wave:" + id, "ธีมของคุณ: " + id, false);
  }

  const h2 = document.createElement("h3");
  h2.textContent = "เสียงเอฟเฟกต์";
  body.appendChild(h2);
  for (const [n, label] of Object.entries(SFX_LABELS)) addRow(body, "sfx:" + n, label);

  box.append(head, body);
  ov.appendChild(box);
  document.body.appendChild(ov);
  soundEl = ov;
  document.addEventListener("keydown", soundKey);
  // ไฟล์จาก IndexedDB อาจโหลดเสร็จทีหลัง: รีเฟรชสถานะสั้นๆ
  setTimeout(() => refreshers.forEach((r) => r()), 400);
}

// ---------- จำตัวที่เลือกไว้ (เปิดหน้าเว็บใหม่แล้วยังอยู่) ----------
function savedPick(i) {
  try {
    const arr = JSON.parse(localStorage.getItem("bb_picks") || "[]");
    return arr[i] && CHARACTERS[arr[i]] ? arr[i] : null;
  } catch (e) { return null; }
}
function savePicks() {
  try {
    const prev = JSON.parse(localStorage.getItem("bb_picks") || "[]");
    playerSels.forEach((sel, i) => { prev[i] = sel.value; });
    localStorage.setItem("bb_picks", JSON.stringify(prev));
  } catch (e) { /* ใช้ไม่ได้ก็ไม่เป็นไร */ }
}

// ---------- หน้าต่างเลือกตัวละคร ----------
let pickerEl = null;
let pickerFor = -1;
let pickerTab = "all";

// หมวดหมู่ตัวละครในหน้าต่างเลือก: เพิ่มตัวละครใหม่ใส่ชื่อ (หรือ key) ใน match ของหมวดที่ต้องการ
// ตัวที่ไม่ตรงหมวดไหนจะไปอยู่หมวด "อื่นๆ" ให้อัตโนมัติ
const CHAR_CATEGORIES = [
  { id: "general", label: "General", match: ["gunner", "dasher", "shielder", "bomber"] },
  { id: "aoso", label: "Wheel of Aoso", match: ["funx", "johan", "solar", "hatsu"] }, // รวม FuNx (Prime),
  { id: "projectmoon", label: "Project Moon", match: ["red mist", "redmist", "the red mist"] },
  { id: "alien", label: "Alien Stage", match: ["luka"] },
  { id: "bluelock", label: "Blue Lock", match: ["isagi", "hiori"] },
  { id: "rov", label: "RoV", match: ["florentino"] },
  { id: "minecraft", label: "Minecraft", match: ["warden", "wither"] },
  { id: "skibidi", label: "Skibidi Toilet", match: ["plungerman"] },
];
function categoryOf(key) {
  const hay = (key + " " + (CHARACTERS[key].name || "")).toLowerCase().replace(/[_\-]/g, " ");
  const compact = hay.replace(/\s+/g, "");
  for (const c of CHAR_CATEGORIES) {
    if (c.match.some((m) => hay.includes(m) || compact.includes(m.replace(/\s+/g, "")))) return c.id;
  }
  return "other";
}

function closePicker() {
  if (pickerEl) pickerEl.remove();
  pickerEl = null;
  pickerFor = -1;
  document.removeEventListener("keydown", pickerKey);
}
function pickerKey(e) {
  if (e.key === "Escape") closePicker();
}
function choose(i, key) {
  const sel = playerSels[i];
  if (!sel) return;
  sel.value = key;
  sel.dispatchEvent(new Event("change"));
  sfx.click();
}
function randomizeAll() {
  const keys = Object.keys(CHARACTERS);
  playerSels.forEach((_, i) => choose(i, keys[Math.floor(Math.random() * keys.length)]));
}

// ---------- ร่างแยก (formOf) ----------
// ตัวละครที่มี formOf: "<key>" เป็นร่างแยกของตัวนั้น: ไม่โชว์ในหน้าต่างเลือกตัวละครหลัก ต้องเลือกตัวหลักก่อน แล้วเลือกร่างจากหน้าต่าง "ร่าง/สกิน"
const rootOf = (key) => (CHARACTERS[key] && CHARACTERS[key].formOf && CHARACTERS[CHARACTERS[key].formOf] ? CHARACTERS[key].formOf : key);
const formsOf = (key) => {
  const root = rootOf(key);
  return [root].concat(Object.keys(CHARACTERS).filter((k) => k !== root && rootOf(k) === root));
};
const formLabel = (key) => CHARACTERS[key].formName || (rootOf(key) === key ? "ต้นฉบับ" : CHARACTERS[key].name);

// ---------- หน้าต่างเลือกร่างแยกและสกิน (เหมือนหน้าต่างเลือกตัวละคร) ----------
function openSkinPicker(i) {
  closePicker();
  const sel = playerSels[i];
  if (!sel) return;
  pickerFor = i;
  const key = sel.value, d = CHARACTERS[key];
  const forms = formsOf(key);
  const ov = document.createElement("div");
  ov.className = "pk-overlay";
  ov.addEventListener("mousedown", (e) => { if (e.target === ov) closePicker(); });
  const box = document.createElement("div");
  box.className = "pk-box pk-box-sm";
  box.setAttribute("role", "dialog");
  const head = document.createElement("div");
  head.className = "pk-head";
  const title = document.createElement("div");
  title.className = "pk-title";
  title.textContent = (forms.length > 1 ? "เลือกร่าง / สกิน — " : "เลือกสกิน — ") + CHARACTERS[rootOf(key)].name + " (" + layout.labels[i] + ")";
  if (layout.colors) title.style.color = layout.colors[i];
  const x = document.createElement("button");
  x.type = "button"; x.className = "secondary"; x.textContent = "✕"; x.title = "ปิด (Esc)";
  x.addEventListener("click", closePicker);
  head.appendChild(title); head.appendChild(x);
  const body = document.createElement("div");
  body.className = "pk-body";
  const section = (label) => {
    const sec = document.createElement("div");
    sec.className = "pk-cat";
    const h = document.createElement("div");
    h.className = "pk-cat-title";
    h.textContent = label;
    const gr = document.createElement("div");
    gr.className = "pk-grid";
    sec.appendChild(h); sec.appendChild(gr); body.appendChild(sec);
    return gr;
  };
  if (forms.length > 1) { // ส่วนเลือกร่าง
    const gr = section("ร่าง (" + forms.length + ")");
    for (const fk of forms) {
      const fd = CHARACTERS[fk];
      const card = document.createElement("button");
      card.type = "button";
      card.className = "pk-card" + (fk === key ? " cur" : "");
      card.style.setProperty("--c", fd.color);
      const img = document.createElement("img");
      img.onerror = () => { img.style.visibility = "hidden"; };
      img.src = thumbSrc(fk, sel.skin); img.alt = fd.name;
      const nm = document.createElement("div");
      nm.className = "pk-name"; nm.textContent = fd.name;
      const st = document.createElement("div");
      st.className = "pk-stat"; st.textContent = "ร่าง" + formLabel(fk) + " · HP " + fd.hp + " · เร็ว " + fd.speed;
      const sks = document.createElement("div");
      sks.className = "pk-skills";
      for (const sk of skillsOf(fd)) {
        const it = document.createElement("div");
        it.className = "pk-sk";
        it.textContent = (sk.name || sk.type) + " · " + sk.cooldown + " วิ";
        sks.appendChild(it);
      }
      card.appendChild(img); card.appendChild(nm); card.appendChild(st); card.appendChild(sks);
      card.addEventListener("click", () => { if (fk !== key) choose(i, fk); openSkinPicker(i); }); // เปลี่ยนร่างแล้วเปิดหน้าต่างใหม่ (สกินเปลี่ยนตามร่าง)
      gr.appendChild(card);
    }
  }
  const skins = skinsOf(key);
  if (skins.length > 1 || forms.length < 2) { // ส่วนเลือกสกิน
    const gr = section(forms.length > 1 ? "สกิน — " + d.name : "สกิน");
    for (const id of skins) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "pk-card" + (id === sel.skin ? " cur" : "");
      card.style.setProperty("--c", d.color);
      const img = document.createElement("img");
      img.onerror = () => { img.style.visibility = "hidden"; };
      img.src = thumbSrc(key, id); img.alt = SKINS[id].name;
      const nm = document.createElement("div");
      nm.className = "pk-name"; nm.textContent = SKINS[id].name;
      const st = document.createElement("div");
      st.className = "pk-stat"; st.textContent = id === sel.skin ? "กำลังใช้อยู่" : "กดเพื่อใช้สกินนี้";
      card.appendChild(img); card.appendChild(nm); card.appendChild(st);
      card.addEventListener("click", () => { setSkin(i, id); closePicker(); });
      gr.appendChild(card);
    }
  }
  const done = document.createElement("button");
  done.type = "button"; done.className = "secondary"; done.textContent = "เสร็จ"; done.style.marginTop = "8px";
  done.addEventListener("click", closePicker);
  box.appendChild(head); box.appendChild(body); box.appendChild(done);
  ov.appendChild(box);
  document.body.appendChild(ov);
  pickerEl = ov;
  document.addEventListener("keydown", pickerKey);
  const cur = body.querySelector(".cur"); if (cur) cur.focus();
}

function openPicker(i) {
  closePicker();
  pickerFor = i;
  const keys = Object.keys(CHARACTERS).filter((k) => rootOf(k) === k); // ร่างแยกไม่โชว์ที่นี่ (เลือกตัวหลักแล้วเลือกร่างต่อ)
  const ov = document.createElement("div");
  ov.className = "pk-overlay";
  ov.addEventListener("mousedown", (e) => { if (e.target === ov) closePicker(); });
  const box = document.createElement("div");
  box.className = "pk-box";
  box.setAttribute("role", "dialog");

  const head = document.createElement("div");
  head.className = "pk-head";
  const title = document.createElement("div");
  title.className = "pk-title";
  title.textContent = "เลือกตัวละคร — " + layout.labels[i];
  if (layout.colors) title.style.color = layout.colors[i];
  const rnd = document.createElement("button");
  rnd.type = "button";
  rnd.className = "secondary";
  rnd.textContent = "สุ่ม";
  rnd.addEventListener("click", () => { const all = Object.keys(CHARACTERS); choose(i, all[Math.floor(Math.random() * all.length)]); closePicker(); });
  const x = document.createElement("button");
  x.type = "button";
  x.className = "secondary";
  x.textContent = "✕";
  x.title = "ปิด (Esc)";
  x.addEventListener("click", closePicker);
  head.appendChild(title);
  head.appendChild(rnd);
  head.appendChild(x);

  const cur = rootOf(playerSels[i].value);
  const makeCard = (k) => {
    const d = CHARACTERS[k];
    const card = document.createElement("button");
    card.type = "button";
    card.className = "pk-card" + (k === cur ? " cur" : "");
    card.style.setProperty("--c", d.color);
    const img = document.createElement("img");
    img.onerror = () => { img.style.visibility = "hidden"; };
    img.style.visibility = "visible";
    img.src = thumbSrc(k, playerSels[i].skin);
    img.alt = d.name;
    const nm = document.createElement("div");
    nm.className = "pk-name";
    nm.textContent = d.name;
    const st = document.createElement("div");
    st.className = "pk-stat";
    st.textContent = "HP " + d.hp + " · เร็ว " + d.speed;
    const sks = document.createElement("div");
    sks.className = "pk-skills";
    for (const sk of skillsOf(d)) {
      const it = document.createElement("div");
      it.className = "pk-sk";
      it.textContent = (sk.name || sk.type) + " · " + sk.cooldown + " วิ";
      sks.appendChild(it);
    }
    card.appendChild(img);
    card.appendChild(nm);
    card.appendChild(st);
    card.appendChild(sks);
    // ป้ายบอกว่าผู้เล่นคนอื่นเลือกตัวนี้อยู่
    const others = playerSels.map((sl, j) => (j !== i && sl.value === k ? j + 1 : null)).filter(Boolean);
    if (others.length && layout.n > 2) {
      const tag = document.createElement("div");
      tag.className = "pk-tag";
      tag.textContent = "ผู้เล่น " + others.join(", ");
      card.appendChild(tag);
    }
    const nf = formsOf(k).length;
    if (nf > 1) { // มีร่างแยก: ป้ายบอกบนการ์ด
      const fb = document.createElement("div");
      fb.className = "pk-tag pk-form";
      fb.textContent = "มี " + (nf - 1) + " ร่างแยก";
      card.appendChild(fb);
    }
    card.addEventListener("click", () => {
      const keep = rootOf(playerSels[i].value) === k; // กดตัวเดิมที่ใช้อยู่ = ไม่รีเซ็ตร่างที่เลือกไว้
      if (!keep) choose(i, k);
      closePicker();
      if (nf > 1) openSkinPicker(i); // เลือกตัวที่มีร่างแยกแล้ว เปิดหน้าต่างเลือกร่างต่อเลย
    });
    return card;
  };

  // จัดตัวละครเข้าหมวด (หมวดที่ว่างจะไม่แสดง)
  const cats = CHAR_CATEGORIES.map((c) => ({ id: c.id, label: c.label, keys: [] }));
  const others = { id: "other", label: "อื่นๆ", keys: [] };
  for (const k of keys) {
    const id = categoryOf(k);
    (cats.find((c) => c.id === id) || others).keys.push(k);
  }
  const groups = cats.concat([others]).filter((c) => c.keys.length);
  if (pickerTab !== "all" && !groups.some((g) => g.id === pickerTab)) pickerTab = "all";

  const tabs = document.createElement("div");
  tabs.className = "pk-tabs";
  const body = document.createElement("div");
  body.className = "pk-body";
  const renderBody = () => {
    body.innerHTML = "";
    for (const g of groups) {
      if (pickerTab !== "all" && pickerTab !== g.id) continue;
      const sec = document.createElement("div");
      sec.className = "pk-cat";
      const h = document.createElement("div");
      h.className = "pk-cat-title";
      h.textContent = g.label + " (" + g.keys.length + ")";
      const gr = document.createElement("div");
      gr.className = "pk-grid";
      for (const k of g.keys) gr.appendChild(makeCard(k));
      sec.appendChild(h);
      sec.appendChild(gr);
      body.appendChild(sec);
    }
    tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.id === pickerTab));
  };
  for (const t of [{ id: "all", label: "ทั้งหมด" }].concat(groups)) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pk-tab";
    b.dataset.id = t.id;
    b.textContent = t.label;
    b.addEventListener("click", () => { pickerTab = t.id; renderBody(); });
    tabs.appendChild(b);
  }
  renderBody();
  box.appendChild(head);
  box.appendChild(tabs);
  box.appendChild(body);
  ov.appendChild(box);
  document.body.appendChild(ov);
  pickerEl = ov;
  document.addEventListener("keydown", pickerKey);
  const curCard = body.querySelector(".cur");
  if (curCard) curCard.focus();
}

// ---------- การ์ดเลือกโหมด ----------
const MODE_DEFS = [
  { id: "1v1", name: "1 ต่อ 1", desc: "ดวลตัวต่อตัว", icon: "⚔️", color: "#ff6b6b", tag: "2 ผู้เล่น" },
  { id: "2v2", name: "2 ต่อ 2", desc: "ทีมแดง vs ทีมฟ้า", icon: "🤝", color: "#4db8ff", tag: "ทีมละ 2 คน" },
  { id: "ffa", name: "ทุกคนสู้กันเอง", desc: "FFA คนสุดท้ายชนะ", icon: "💥", color: "#f2b53a", tag: "3-6 ผู้เล่น" },
  { id: "waves", name: "เอาชีวิตรอดเป็นคลื่น", desc: "รับมือศัตรูทีละคลื่น เลือกหมวดศัตรูได้", icon: "🌊", color: "#7fae5a", tag: "ร่วมมือสู้ศัตรู" },
];
const modeDots = (cols) => cols.map((c) => '<i style="background:' + c + '"></i>').join("");
function modePips(id) {
  const r = TEAM_INFO[0].color, b = TEAM_INFO[1].color;
  if (id === "1v1") return modeDots([r]) + "<b>vs</b>" + modeDots([b]);
  if (id === "2v2") return modeDots([r, r]) + "<b>vs</b>" + modeDots([b, b]);
  if (id === "waves") {
    const cat = ENEMY_CATEGORIES[waveCfg.cat] || ENEMY_CATEGORIES[DEFAULT_ENEMY_CATEGORY];
    return modeDots(FFA_COLORS.slice(0, Math.min(3, waveCfg.heroes))) + "<b>vs</b>" + modeDots([cat.roles.walker.color, cat.roles.runner.color, cat.roles.brute.color]);
  }
  return modeDots(FFA_COLORS.slice(0, 5));
}
function saveModePrefs() {
  try { localStorage.setItem("bb_mode", selMode.value); localStorage.setItem("bb_ffa", selCount.value); } catch (e) { /* ข้าม */ }
}
function setMode(id, count) {
  const same = selMode.value === id && (!count || selCount.value === String(count));
  if (count) selCount.value = String(count);
  selMode.value = id;
  saveModePrefs();
  if (same) return;
  selMode.dispatchEvent(new Event("change")); // ตัวจัดการเดิมจะเสียงคลิก + สร้างช่องผู้เล่นใหม่
}
const modeBtn = document.getElementById("modeBtn");
// ปุ่มโหมดในหน้าเตรียมสู้: แสดงโหมดปัจจุบัน กดแล้วเปิดหน้าต่างเลือกโหมด (เหมือนหน้าต่างเลือกตัวละคร)
function buildModeCards() {
  if (!modeBtn) return;
  modeBtn.addEventListener("click", () => { sfx.unlock(); sfx.click(); openModePicker(); });
}
function refreshModeCards() {
  if (!modeBtn) return;
  const m = MODE_DEFS.find((x) => x.id === selMode.value) || MODE_DEFS[0];
  const wc = ENEMY_CATEGORIES[waveCfg.cat] || ENEMY_CATEGORIES[DEFAULT_ENEMY_CATEGORY];
  const extra = m.id === "ffa" ? " · " + selCount.value + " คน" : "";
  const desc = m.id === "waves" ? wc.icon + wc.name + " · " + (waveCfg.total ? waveCfg.total + " คลื่น" : "ไม่จำกัด") + " · " + waveCfg.heroes + " คน" : m.desc;
  modeBtn.innerHTML =
    '<span class="mc-ico">' + m.icon + '</span><span class="mc-txt"><b>' + m.name + extra + "</b><small>" + desc + "</small></span>" +
    '<span class="mc-pips">' + modePips(m.id) + '</span><span class="mb-chg">เปลี่ยน ▾</span>';
}
function openModePicker() {
  closePicker();
  const ov = document.createElement("div");
  ov.className = "pk-overlay";
  ov.addEventListener("mousedown", (e) => { if (e.target === ov) closePicker(); });
  const box = document.createElement("div");
  box.className = "pk-box pk-box-mode";
  box.setAttribute("role", "dialog");
  const head = document.createElement("div");
  head.className = "pk-head";
  head.innerHTML = '<div class="pk-title">เลือกโหมด</div>';
  const x = document.createElement("button");
  x.type = "button"; x.className = "secondary"; x.textContent = "✕"; x.title = "ปิด (Esc)";
  x.addEventListener("click", closePicker);
  head.appendChild(x);
  const body = document.createElement("div");
  body.className = "pk-body mode-grid";
  const foot = document.createElement("div");
  foot.className = "mode-foot";
  const sum = document.createElement("span");
  sum.className = "mode-sum";
  const ok = document.createElement("button");
  ok.type = "button"; ok.className = "go-btn"; ok.textContent = "ตกลง";
  ok.addEventListener("click", () => { sfx.unlock(); sfx.click(); closePicker(); });
  foot.append(sum, ok);

  // ปุ่มตัวเลือกแบบ segmented (เลือกแล้วไม่ปิดหน้าต่าง: ปรับต่อได้ กด "ตกลง" เมื่อเสร็จ)
  const mkSeg = (label, items, cur, pick) => {
    const row = document.createElement("div");
    row.className = "mo-row";
    row.innerHTML = '<span class="mo-label">' + label + "</span>";
    const seg = document.createElement("div");
    seg.className = "mo-seg";
    for (const it of items) {
      const nb = document.createElement("button");
      nb.type = "button";
      nb.className = "mc-n wide" + (cur === it.v ? " on" : "");
      nb.textContent = it.t;
      if (it.d) nb.title = it.d;
      nb.addEventListener("click", (e) => { e.stopPropagation(); sfx.unlock(); sfx.click(); pick(it.v); render(); });
      seg.appendChild(nb);
    }
    row.appendChild(seg);
    return row;
  };
  const applyWave = () => {
    saveWavePrefs();
    const same = selMode.value === "waves";
    selMode.value = "waves";
    saveModePrefs();
    if (same) { battle = null; rebuildPlayers(); refreshModeCards(); } else selMode.dispatchEvent(new Event("change"));
  };

  function render() {
    const keepScroll = body.scrollTop;
    body.innerHTML = "";
    for (const m of MODE_DEFS) {
      const on = m.id === selMode.value;
      const card = document.createElement("div");
      card.className = "mode-card mc-big" + (on ? " on" : "") + (m.id === "waves" && on ? " span2" : "");
      card.style.setProperty("--mc", m.color);
      card.tabIndex = 0;
      card.innerHTML =
        '<span class="mc-check">✓</span>' +
        '<div class="mc-top"><span class="mc-ico">' + m.icon + '</span><span class="mc-txt"><b>' + m.name + "</b><small>" + m.desc + "</small></span></div>" +
        '<div class="mc-pips">' + modePips(m.id) + '</div><div class="mc-tag">' + m.tag + "</div>";
      const pickIt = () => {
        sfx.unlock();
        if (m.id === "waves") { if (!on) applyWave(); render(); } // เปิดตัวเลือกคลื่นให้ปรับต่อ
        else if (m.id === "ffa") { if (!on) setMode("ffa"); render(); }
        else { setMode(m.id); closePicker(); }
      };
      card.addEventListener("click", pickIt);
      card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickIt(); } });
      if (on && m.id === "ffa") {
        const opt = document.createElement("div");
        opt.className = "mo-opts";
        opt.addEventListener("click", (e) => e.stopPropagation());
        opt.appendChild(mkSeg("จำนวนผู้เล่น", [3, 4, 5, 6].map((v) => ({ v, t: v + " คน" })), +selCount.value, (v) => setMode("ffa", v)));
        card.appendChild(opt);
      }
      if (on && m.id === "waves") {
        const opt = document.createElement("div");
        opt.className = "mo-opts";
        opt.addEventListener("click", (e) => e.stopPropagation());
        const lab = document.createElement("div");
        lab.className = "mo-label";
        lab.textContent = "หมวดศัตรู";
        const cats = document.createElement("div");
        cats.className = "mo-cats";
        for (const [id, c] of Object.entries(ENEMY_CATEGORIES)) {
          if (c.hidden) continue; // หมวดซ่อน (พันธมิตรจากอัพเกรด) ไม่ให้เลือกเล่น
          const cb = document.createElement("button");
          cb.type = "button";
          cb.className = "mo-cat" + (waveCfg.cat === id ? " on" : "");
          cb.innerHTML = '<span class="mo-cat-i">' + c.icon + "</span><span>" + c.name + "</span>";
          cb.addEventListener("click", (e) => { e.stopPropagation(); sfx.unlock(); sfx.click(); waveCfg.cat = id; applyWave(); render(); });
          cats.appendChild(cb);
        }
        const cur = ENEMY_CATEGORIES[waveCfg.cat] || ENEMY_CATEGORIES[DEFAULT_ENEMY_CATEGORY];
        const dsc = document.createElement("div");
        dsc.className = "mo-cat-desc";
        dsc.textContent = cur.desc;
        opt.append(lab, cats, dsc,
          mkSeg("จำนวนคลื่น", WAVE_TOTAL_CHOICES.map((v) => ({ v, t: v ? String(v) : "ไม่จำกัด" })), waveCfg.total, (v) => { waveCfg.total = v; applyWave(); }),
          mkSeg("อัพเกรดทุก 5 คลื่น", [{ v: "pick", t: "เลือกเอง" }, { v: "random", t: "สุ่มให้" }], waveCfg.upgrade, (v) => { waveCfg.upgrade = v; applyWave(); }),
          mkSeg("ผู้เล่น", [1, 2, 3, 4].map((v) => ({ v, t: v + " คน" })), waveCfg.heroes, (v) => { waveCfg.heroes = v; applyWave(); }),
          mkSeg("สนาม", [{ v: "themed", t: "ประจำหมวดศัตรู", d: "พื้นสนามเปลี่ยนตามหมวดที่เลือก (ตกแต่งอย่างเดียว ไม่มีผลต่อการเล่น)" }, { v: "normal", t: "ปกติ", d: "สนามซ้อมแบบเดียวกับทุกโหมด" }], waveCfg.arena, (v) => { waveCfg.arena = v; saveWavePrefs(); }));
        card.appendChild(opt);
      }
      body.appendChild(card);
    }
    const cm = MODE_DEFS.find((m) => m.id === selMode.value) || MODE_DEFS[0];
    sum.innerHTML = "โหมดที่เลือก: <b>" + cm.icon + " " + cm.name + (cm.id === "ffa" ? " · " + selCount.value + " คน" : "") + "</b>";
    body.scrollTop = keepScroll;
  }
  render();
  box.append(head, body, foot);
  ov.appendChild(box);
  document.body.appendChild(ov);
  pickerEl = ov;
  document.addEventListener("keydown", pickerKey);
  const cur = body.querySelector(".mode-card.on");
  if (cur) cur.focus();
}
// จัดช่องผู้เล่นเป็นกลุ่มทีม: 1v1 = 2 ฝั่ง, 2v2 = ทีมแดง/ฟ้า (มีปุ่มสลับฝั่ง), FFA = กลุ่มเดียว
function assembleTeams(slotEls) {
  const mkTeam = (title, color, els, cls) => {
    const t = document.createElement("div");
    t.className = "team" + (cls ? " " + cls : "");
    t.style.setProperty("--tc", color);
    const h = document.createElement("div");
    h.className = "team-head";
    h.textContent = title;
    t.appendChild(h);
    const row = document.createElement("div");
    row.className = "team-slots";
    els.forEach((el) => row.appendChild(el));
    t.appendChild(row);
    return t;
  };
  if (layout.mode === "waves") {
    const wc = ENEMY_CATEGORIES[waveCfg.cat] || ENEMY_CATEGORIES[DEFAULT_ENEMY_CATEGORY];
    playersBox.appendChild(mkTeam("ผู้เล่น " + layout.n + " คน · รับมือคลื่น " + wc.icon + wc.name + " (" + (waveCfg.total ? waveCfg.total + " คลื่น" : "ไม่จำกัด") + ")", "#7fae5a", slotEls, "ffa"));
    return;
  }
  if (layout.mode === "ffa") {
    playersBox.appendChild(mkTeam("ทุกคนสู้กันเอง · " + layout.n + " คน", "#ff7a59", slotEls, "ffa"));
    return;
  }
  const half = layout.n / 2;
  const names = layout.mode === "2v2" ? [TEAM_INFO[0].name, TEAM_INFO[1].name] : ["ฝั่งซ้าย", "ฝั่งขวา"];
  const vs = document.createElement("div");
  vs.className = "vs-wrap";
  const vt = document.createElement("span");
  vt.className = "vs";
  vt.textContent = "VS";
  const swap = document.createElement("button");
  swap.type = "button";
  swap.className = "secondary swap-btn";
  swap.title = "สลับตัวละครระหว่างสองฝั่ง";
  swap.textContent = "⇄";
  swap.addEventListener("click", () => {
    sfx.unlock();
    for (let k = 0; k < half; k++) {
      const a = playerSels[k], b = playerSels[k + half];
      if (!a || !b) continue;
      [a.value, b.value] = [b.value, a.value];
      [a.skin, b.skin] = [b.skin, a.skin];
      a.dispatchEvent(new Event("change"));
      b.dispatchEvent(new Event("change"));
    }
    sfx.click();
  });
  vs.append(vt, swap);
  playersBox.append(
    mkTeam(names[0], TEAM_INFO[0].color, slotEls.slice(0, half)),
    vs,
    mkTeam(names[1], TEAM_INFO[1].color, slotEls.slice(half)),
  );
}

// สร้างช่องเลือกตัวละครตามจำนวนผู้เล่นของโหมด (เก็บค่าที่เลือกไว้เดิมตามลำดับ)
function rebuildPlayers() {
  const keys = Object.keys(CHARACTERS).filter((k) => rootOf(k) === k); // ค่าเริ่มต้นไม่หยิบร่างแยก
  const old = playerSels.map((sel) => sel.value);
  const oldSkins = playerSels.map((sel) => sel.skin);
  layout = currentLayout();
  refreshModeCards();
  playersBox.innerHTML = "";
  playerSels = [];
  const slotEls = [];
  for (let i = 0; i < layout.n; i++) {
    const label = document.createElement("div");
    label.className = "pslot";
    const lt = document.createElement("span");
    lt.className = "plabel";
    lt.textContent = layout.labels[i];
    if (layout.colors) lt.style.color = layout.colors[i];
    // select ถูกซ่อนไว้เก็บค่าที่เลือก (โค้ดส่วนอื่นอ่านค่าจากตรงนี้) ผู้เล่นเลือกผ่านปุ่ม/หน้าต่างเลือกตัวละครแทน
    const sel = document.createElement("select");
    sel.hidden = true;
    for (const k of Object.keys(CHARACTERS)) { // select เก็บค่าของทุกตัวรวมร่างแยก
      const opt = document.createElement("option");
      opt.value = k;
      opt.textContent = CHARACTERS[k].name;
      sel.appendChild(opt);
    }
    sel.value = old[i] && CHARACTERS[old[i]] ? old[i] : savedPick(i) || keys[i % keys.length];
    sel.skin = fixSkin(sel.value, oldSkins[i] || savedSkin(i) || DEFAULT_SKIN);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pick";
    btn.title = "กดเพื่อเลือกตัวละคร";
    const thumb = document.createElement("img");
    thumb.alt = "";
    const nm = document.createElement("span");
    btn.appendChild(thumb);
    btn.appendChild(nm);
    const refresh = () => {
      const d = CHARACTERS[sel.value];
      thumb.onerror = () => { thumb.style.visibility = "hidden"; };
      thumb.style.visibility = "visible";
      thumb.src = thumbSrc(sel.value, sel.skin);
      nm.textContent = d.name;
      btn.style.borderColor = d.color;
    };
    refresh();
    // ปุ่มสกิน: เปิดหน้าต่างเลือกสกินของตัวละครในช่องนี้
    const skinBtn = document.createElement("button");
    skinBtn.type = "button";
    skinBtn.className = "secondary skin-btn";
    skinBtn.title = "เลือกสกินตัวละคร";
    const fillSkins = () => {
      sel.skin = fixSkin(sel.value, sel.skin);
      const nForms = formsOf(sel.value).length, nSkins = skinsOf(sel.value).length;
      const parts = [];
      if (nForms > 1) parts.push("ร่าง" + formLabel(sel.value));
      if (nSkins > 1) parts.push(SKINS[sel.skin].name);
      skinBtn.textContent = parts.join(" · ");
      skinBtn.title = nForms > 1 ? "เลือกร่างแยกและสกินของตัวละคร" : "เลือกสกินตัวละคร";
      skinBtn.hidden = nForms < 2 && nSkins < 2;
    };
    fillSkins();
    skinBtn.addEventListener("click", () => { sfx.unlock(); sfx.click(); openSkinPicker(i); });
    sel.addEventListener("change", () => {
      fillSkins();
      refresh();
      savePicks();
      if (view === "setup") refreshInfo();
      if (!battle || battle.winner !== null) setIdleHud();
    });
    btn.addEventListener("click", () => {
      sfx.unlock();
      sfx.click();
      openPicker(i);
    });
    label.appendChild(lt);
    label.appendChild(sel);
    label.appendChild(btn);
    label.appendChild(skinBtn);
    // ปุ่มสุ่มเฉพาะช่องนี้
    const rndBtn = document.createElement("button");
    rndBtn.type = "button";
    rndBtn.className = "secondary rnd-btn";
    rndBtn.title = "สุ่มตัวละครช่องนี้";
    rndBtn.textContent = "สุ่ม";
    rndBtn.addEventListener("click", () => { sfx.unlock(); choose(i, keys[Math.floor(Math.random() * keys.length)]); });
    label.appendChild(rndBtn);
    slotEls.push(label);
    playerSels.push(sel);
  }
  assembleTeams(slotEls);
  buildHudPanels();
  setIdleHud();
  fitCanvas();
  if (view === "setup") refreshInfo();
}

function startBattle() {
  sfx.unlock();
  sfx.musicReset();
  musicState = { team: null, since: 0 };
  sfx.start();
  const defs = playerSels.map((sel) => CHARACTERS[sel.value]);
  const raidMap = layout.mode === "waves" && waveCfg.cat === "mc_pillager" && waveCfg.arena !== "normal" ? buildRaidMap() : null; // ด่านประจำคลื่น: ป้อม Raid
  battle = new Battle(raidMap ? raidMap.w : W, raidMap ? raidMap.h : H, defs, Math.random, layout.teams);
  if (raidMap) battle.setMap(raidMap);
  roomFlash = [];
  battle.layout = layout;
  waveBanner = null;
  if (layout.mode === "waves") {
    const wcfg = surviveConfig(waveCfg.cat, waveCfg.total, layout.n);
    wcfg.upgradeMode = waveCfg.upgrade;
    closeUpgradeModal();
    battle.startSurvival(wcfg);
    waveMusicSet({ state: "break", n: 0, total: waveCfg.total, boss: false, category: waveCfg.cat });
  }
  camSnap();
  battle.fighters.forEach((f, i) => { f.trailHp = f.hp; f.skin = (playerSels[i] && playerSels[i].skin) || DEFAULT_SKIN; }); // แถบเลือดที่ค่อยๆ ลดตามหลัง
  clearRmFx();
  particles = [];
  shards = [];
  floaters = [];
  slashFxList = []; illFx = [];
  ghosts = []; bolts = []; shockRings = [];
  metaFx = []; ballTrail = []; metaDim = 0;
  sonicBlasts = [];
  shake = 0;
  killCam = null; miniSlow = null; capNow = null; capQ = []; momentum = { lead: -1, deficit: [0, 0] };
  if (rec && rec.auto) recStop();
  if (opts.autorec && !rec && view === "game") recStart(true);
}

// ---------- หน้าจอ: เมนู / เตรียมสู้ / ในเกม ----------
let view = "menu";
function setView(v) {
  view = v;
  document.body.dataset.view = v;
  closePicker();
  paused = false;
  if (v !== "game") { recStop(); sfx.musicReset(); musicState = { team: null, since: 0 }; } // ออกจากด่านแล้วเพลงธีมต้องหยุด
  if (v === "setup") {
    rebuildPlayers(); // ให้ภาพย่อตัวละครตรงกับรูปแบบที่เลือกอยู่
    mountLab();
    refreshInfo();
  } else {
    unmountLab();
    if (v === "menu") battle = null;
  }
  requestAnimationFrame(() => { fitCanvas(); fitCanvas(); });
  fitCanvas();
}

function goBattle() {
  closePicker();
  setView("game");
  startBattle();
}
function goSetup() {
  battle = null;
  setIdleHud();
  setView("setup");
}

// ---------- หน้าต่างตั้งค่า (ความเร็ว / เสียง / เพลงธีม) ----------
let settingsEl = null;
function closeSettings() {
  if (settingsEl) settingsEl.remove();
  settingsEl = null;
  document.removeEventListener("keydown", settingsKey);
  paused = false;
}
function settingsKey(e) { if (e.key === "Escape" && !soundEl) closeSettings(); }

function openSettings() {
  closeSettings();
  const ov = document.createElement("div");
  ov.className = "pk-overlay";
  ov.addEventListener("mousedown", (e) => { if (e.target === ov) closeSettings(); });
  const box = document.createElement("div");
  box.className = "pk-box set-box";
  box.setAttribute("role", "dialog");
  const head = document.createElement("div");
  head.className = "pk-head";
  head.innerHTML = '<div class="pk-title">ตั้งค่า</div>';
  const x = document.createElement("button");
  x.type = "button"; x.className = "secondary"; x.textContent = "✕"; x.title = "ปิด (Esc)";
  x.addEventListener("click", closeSettings);
  head.appendChild(x);
  const body = document.createElement("div");
  body.className = "set-body";
  const sec = (t) => {
    const d = document.createElement("div");
    d.className = "set-sec";
    const h = document.createElement("div");
    h.className = "set-sec-t";
    h.textContent = t;
    d.appendChild(h);
    body.appendChild(d);
    return d;
  };
  const secGame = sec("เกม");
  const secSnd = sec("เสียง");

  // ความเร็วเกม
  const spRow = document.createElement("div");
  spRow.className = "set-row";
  spRow.innerHTML = '<span class="set-label">ความเร็วเกม</span>';
  const seg = document.createElement("div");
  seg.className = "seg";
  const spBtns = [[0.5, "ช้า x0.5"], [1, "ปกติ x1"], [2, "เร็ว x2"]].map(([v, label]) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "secondary"; b.textContent = label;
    b.addEventListener("click", () => {
      sfx.unlock(); sfx.click();
      speedMult = v;
      try { localStorage.setItem("bb_speed", String(v)); } catch (e) { /* ข้าม */ }
      refreshSp();
    });
    seg.appendChild(b);
    return [v, b];
  });
  const refreshSp = () => spBtns.forEach(([v, b]) => b.classList.toggle("on", v === speedMult));
  refreshSp();
  spRow.appendChild(seg);
  secGame.appendChild(spRow);

  // สวิตช์เปิด/ปิดฟีเจอร์ v41
  const tgl = (label, name, lsKey, hint) => {
    const row = document.createElement("div");
    row.className = "set-row";
    const b = document.createElement("button");
    b.type = "button"; b.className = "secondary";
    if (hint) b.title = hint;
    const refresh = () => { b.textContent = label + ": " + (opts[name] ? "เปิด" : "ปิด"); b.classList.toggle("on", !!opts[name]); };
    refresh();
    b.addEventListener("click", () => {
      sfx.unlock(); sfx.click();
      opts[name] = !opts[name];
      lsSet(lsKey, opts[name] ? "1" : "0");
      if (name === "killcam" && !opts.killcam) { killCam = null; miniSlow = null; }
      if (name === "caption" && !opts.caption) { capNow = null; capQ = []; }
      refresh();
    });
    row.appendChild(b);
    secGame.appendChild(row);
  };
  tgl("Kill cam (ซูม + สโลว์ตอนจบ)", "killcam", "bb_killcam", "ตอนจบแมตช์ซูมไปที่ตัวที่แพ้และเล่นสโลว์โมชัน");
  tgl("คำบรรยายสด", "caption", "bb_caption", "ข้อความบรรยายช่วงสำคัญ เช่น เลือดเหลือน้อย พลิกเกม");
  if (recSupported) tgl("อัดคลิปอัตโนมัติทุกแมตช์", "autorec", "bb_autorec", "เริ่มอัดตอนเริ่มสู้ หยุดหลังจบแล้วดาวน์โหลดไฟล์ให้เอง");

  // เสียงเปิด/ปิด
  const mRow = document.createElement("div");
  mRow.className = "set-row";
  mRow.innerHTML = '<span class="set-label">เสียง</span>';
  const mBtn = document.createElement("button");
  mBtn.type = "button"; mBtn.className = "secondary";
  const refreshM = () => { mBtn.textContent = sfx.muted ? "เสียง: ปิด (กดเพื่อเปิด)" : "เสียง: เปิด (กดเพื่อปิด)"; };
  refreshM();
  mBtn.addEventListener("click", () => { sfx.unlock(); sfx.toggleMute(); sfx.click(); refreshM(); });
  mRow.appendChild(mBtn);
  secSnd.appendChild(mRow);

  // ความดัง
  const vol = (label, which) => {
    const row = document.createElement("label");
    row.className = "set-row";
    const t = document.createElement("span");
    t.className = "set-label"; t.textContent = label;
    const input = document.createElement("input");
    input.type = "range"; input.min = "0"; input.max = "100";
    input.value = String(Math.round((which === "sfx" ? sfx.sfxVol : sfx.musicVol) * 100));
    const showV = () => { t.textContent = label + " · " + input.value + "%"; };
    showV();
    input.addEventListener("input", () => { sfx.setVolume(which, input.value / 100); showV(); });
    row.append(t, input);
    return row;
  };
  secSnd.appendChild(vol("ความดังเอฟเฟกต์", "sfx"));
  secSnd.appendChild(vol("ความดังเพลงธีม", "music"));

  const custom = document.createElement("button");
  custom.type = "button"; custom.className = "secondary";
  custom.textContent = "ตั้งค่าเสียงและเพลงธีมเอง…";
  custom.addEventListener("click", () => { sfx.unlock(); sfx.click(); openSoundSettings(); });
  secSnd.appendChild(custom);

  box.appendChild(head);
  box.appendChild(body);
  ov.appendChild(box);
  document.body.appendChild(ov);
  settingsEl = ov;
  document.addEventListener("keydown", settingsKey);
  if (view === "game") paused = true; // หยุดเกมไว้ระหว่างเปิดตั้งค่า
}
// ปิดหน้าต่างตั้งค่าเสียงแล้วถ้าตั้งค่าหลักยังเปิดอยู่ให้เกมยังหยุดต่อ

const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener("click", () => { sfx.unlock(); sfx.click(); fn(); }); };
on("menuPlay", () => setView("setup"));
on("menuSettings", openSettings);
on("menuStats", openStats);
on("backMenu", () => setView("menu"));
on("setupSettings", openSettings);
on("fight", goBattle);
on("randomAll", randomizeAll);
on("gbAgain", startBattle);
on("gbSetup", goSetup);
on("gbMenu", () => { battle = null; setIdleHud(); setView("menu"); });
on("gbSettings", openSettings);
on("gbRec", () => { if (rec) recStop(); else recStart(false); });
{ const rb = document.getElementById("gbRec"); if (rb && !recSupported) rb.style.display = "none"; }
loadSoundConfig();

// ============================================================
//  หน้าเตรียมสู้: รายละเอียดตัวละคร (กราฟค่าพลัง + สกิล) และห้องทดลองสกิล
//  ห้องทดลอง = ใช้เอนจินจริง ให้ตัวละครใช้สกิลที่เลือกใส่หุ่นฝึก (ย้ายแคนวาสสนามมาแสดงในกรอบนี้)
// ============================================================
const TYPE_NAME = {
  projectile: "ยิงกระสุน", dash: "พุ่งชน", shockwave: "คลื่นกระแทก", timeerase: "ตัดเวลา", rewind: "ย้อนเวลา",
  timeaccel: "เร่งเวลา", timeslow: "ชะลอเวลา", ballkick: "เตะบอล", slash: "ฟันรอบตัว", summon: "เรียกเพื่อน",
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

// ============================================================
//  v41: Kill cam / คำบรรยายสด / สถิติสะสม / อัดคลิป
// ============================================================
function lsGet(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ข้าม */ } }
const opts = { killcam: lsGet("bb_killcam", "1") === "1", caption: lsGet("bb_caption", "1") === "1", autorec: lsGet("bb_autorec", "0") === "1" };

// ---------- Kill cam ----------
let killCam = null;  // {t, fx, fy, zoom, text, sub, sub2} t = วินาทีจริง (ไม่ขึ้นกับความเร็วเกม)
let miniSlow = null; // ช้าสั้นๆ ตอนมีคนตายกลางแมตช์ {t, dur}
const KC_DUR = 2.6, KC_ZOOM_IN = 0.35, KC_HOLD = 1.7, KC_ZOOM = 1.7;
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
function timeScale(real) {
  if (!battle || labMode || view !== "game") { killCam = null; miniSlow = null; return 1; }
  let sc = 1;
  if (killCam) {
    killCam.t += real;
    if (killCam.t >= KC_DUR) killCam = null;
    else sc = killCam.t < KC_HOLD ? 0.2 : 0.2 + 0.8 * smooth((killCam.t - KC_HOLD) / (KC_DUR - KC_HOLD));
  }
  if (miniSlow) {
    miniSlow.t += real;
    if (miniSlow.t >= miniSlow.dur) miniSlow = null;
    else sc = Math.min(sc, 0.3);
  }
  return sc;
}
function killZoom() {
  const k = killCam;
  if (!k) return 1;
  if (k.t < KC_ZOOM_IN) return 1 + (k.zoom - 1) * smooth(k.t / KC_ZOOM_IN);
  if (k.t < KC_HOLD) return k.zoom;
  return 1 + (k.zoom - 1) * (1 - smooth((k.t - KC_HOLD) / (KC_DUR - KC_HOLD)));
}
function applyKillZoom() {
  const z = killZoom();
  if (!killCam || z <= 1.001) return;
  const kfx = (killCam.fx - (cam.on ? cam.x : 0)) * (cam.on ? cam.zoom : 1), kfy = (killCam.fy - (cam.on ? cam.y : 0)) * (cam.on ? cam.zoom : 1);
  let tx = W / 2 - kfx * z, ty = H / 2 - kfy * z;
  tx = Math.min(0, Math.max(W - W * z, tx));
  ty = Math.min(0, Math.max(H - H * z, ty));
  ctx.translate(tx, ty);
  ctx.scale(z, z);
}
function drawKillCamOverlay() {
  const k = killCam;
  if (!k) return;
  const z = killZoom();
  ctx.save();
  // ขอบมืดตอนซูม
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.78);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0," + (0.55 * Math.min(1, (z - 1) / (KC_ZOOM - 1))).toFixed(3) + ")");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  // ตัวหนังสือ K.O.
  if (k.t > 0.12 && k.t < KC_HOLD + 0.5) {
    const age = k.t - 0.12;
    const pop = 1 + 0.55 * Math.pow(Math.max(0, 1 - age / 0.28), 2);
    const alpha = Math.min(1, age / 0.1, (KC_HOLD + 0.5 - k.t) / 0.4);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.save();
    ctx.translate(W / 2, H * 0.24);
    ctx.scale(pop, pop);
    ctx.font = "800 96px " + FONT;
    ctx.lineWidth = 12;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(20,0,0,0.85)";
    ctx.strokeText(k.text, 0, 0);
    ctx.fillStyle = k.text === "K.O.!" ? "#ffdf5a" : "#e8ebf5";
    ctx.fillText(k.text, 0, 0);
    ctx.restore();
    const lines = [k.sub, k.sub2].filter(Boolean);
    ctx.font = "700 26px " + FONT;
    lines.forEach((ln, i) => {
      const y = H * 0.24 + 74 + i * 36;
      ctx.lineWidth = 6;
      ctx.strokeStyle = "rgba(0,0,0,0.75)";
      ctx.strokeText(ln, W / 2, y);
      ctx.fillStyle = i === 0 ? "#fff" : "#ffd65a";
      ctx.fillText(ln, W / 2, y);
    });
  }
  ctx.restore();
}
function startKillCam(e) {
  if (!opts.killcam || labMode || view !== "game") return;
  const b = battle;
  const draw = b.winner === "draw";
  let fx = W / 2, fy = H / 2;
  if (e.victim) { fx = e.victim.x; fy = e.victim.y; }
  const vN = e.victim ? e.victim.def.name : "";
  const kN = e.by ? e.by.def.name : "";
  let sub = "";
  if (b.wave) sub = b.winner === 0 ? (kN ? kN + " ปิดคลื่นสุดท้าย" : "") : (vN ? vN + " ล้มลง" : "");
  else if (!draw) sub = kN ? (e.skill ? kN + " ปิดเกมด้วย " + e.skill : kN + " ปิดเกม") : "";
  let sub2 = "";
  if (!draw && !b.wave) {
    const ws = b.fighters.filter((f) => f.hp > 0 && f.team === b.winner);
    if (ws.length && Math.min(...ws.map((f) => f.hp / f.maxHp)) < 0.15) sub2 = "ชนะแบบเฉียดฉิว!";
  }
  killCam = { t: 0, fx, fy, zoom: KC_ZOOM, text: draw ? "เสมอ!" : "K.O.!", sub, sub2 };
}

// ---------- คำบรรยายสด ----------
let capNow = null, capQ = [];
let momentum = { lead: -1, deficit: [0, 0] };
function addCaption(text, color, prio, dur) {
  if (!opts.caption || labMode || view !== "game") return;
  const c = { text, color: color || "#fff", prio: prio || 1, dur: dur || 2.0, t: 0 };
  if (!capNow) { capNow = c; return; }
  if (c.prio > capNow.prio) { capNow = c; capQ = []; return; }
  if (capQ.length < 2) capQ.push(c);
}
function updateCaptions(dt) {
  if (!capNow) return;
  capNow.t += dt;
  if (capNow.t >= capNow.dur) capNow = capQ.shift() || null;
}
function drawCaption() {
  const c = capNow;
  if (!c) return;
  const a = Math.max(0, Math.min(1, c.t / 0.18, (c.dur - c.t) / 0.3));
  const slide = (1 - Math.min(1, c.t / 0.18)) * 14;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = "700 26px " + FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const w = Math.min(W - 30, ctx.measureText(c.text).width + 52), h = 46;
  const x = W / 2 - w / 2, y = H - 84 + slide;
  ctx.fillStyle = "rgba(8,10,18,0.74)";
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 10); else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.fillStyle = c.color;
  ctx.fillRect(x + 8, y + 9, 4, h - 18);
  ctx.fillStyle = "#fff";
  ctx.fillText(c.text, W / 2 + 4, y + h / 2 + 1, w - 40);
  ctx.restore();
}
function momentCaption(e) {
  if (e.type === "ego" && battle) {
    let best = null, bd = Infinity;
    for (const f of battle.fighters) { const d = Math.hypot(f.x - e.x, f.y - e.y); if (d < bd) { bd = d; best = f; } }
    if (best) addCaption(best.def.name + " เข้าสู่ E.G.O.!", "#ff3b4f", 3, 2.2);
  }
}
function trackMoments(b) {
  if (b.winner !== null || !opts.caption) return;
  const isWave = !!b.wave;
  for (const f of b.fighters) {
    if (f.dead || f.hp <= 0) continue;
    if (isWave && f.team !== 0) continue;
    const p = f.hp / f.maxHp, th = f._capTh || 0;
    if (p <= 0.1 && th < 3) { f._capTh = 3; addCaption(f.def.name + " ใกล้สิ้นลมแล้ว!", "#ff4d4d", 3, 1.9); }
    else if (p <= 0.25 && th < 2) { f._capTh = 2; addCaption(f.def.name + " เลือดเหลือไม่ถึง 25%!", "#ff9f5a", 2, 1.9); }
    else if (p <= 0.5 && th < 1) { f._capTh = 1; addCaption(f.def.name + " เลือดเหลือครึ่งเดียว", f.def.color, 1, 1.7); }
  }
  const L = b.layout;
  if (!isWave && L && (L.mode === "1v1" || L.mode === "2v2")) {
    const sum = [0, 0], mx = [0, 0];
    for (const f of b.fighters) { if (f.team > 1) continue; sum[f.team] += Math.max(0, f.hp); mx[f.team] += f.maxHp; }
    if (!mx[0] || !mx[1]) return;
    const r0 = sum[0] / mx[0], r1 = sum[1] / mx[1];
    momentum.deficit[0] = Math.max(momentum.deficit[0], r1 - r0);
    momentum.deficit[1] = Math.max(momentum.deficit[1], r0 - r1);
    const lead = r0 - r1 > 0.06 ? 0 : r1 - r0 > 0.06 ? 1 : -1;
    if (lead !== -1 && lead !== momentum.lead) {
      if (momentum.lead !== -1 && momentum.deficit[lead] >= 0.3) {
        const first = b.fighters.find((f) => f.team === lead);
        const name = L.mode === "2v2" ? TEAM_INFO[lead].name : first ? first.def.name : "";
        addCaption("พลิกเกม! " + name + " ไล่ตามมานำ", "#ffd65a", 2, 2.2);
        momentum.deficit[lead] = 0;
      }
      momentum.lead = lead;
    }
  }
}
function onMidDeath(e) {
  if (!battle || battle.winner !== null || labMode || view !== "game") return;
  if (battle.wave && (e.fighter.team !== 0 || e.fighter.ally)) return; // ศัตรูในโหมดคลื่นตายเยอะ ไม่ต้องบรรยายทุกตัว
  if (opts.killcam && !battle.wave) miniSlow = { t: 0, dur: 0.35 };
  const kN = e.by ? e.by.def.name : "";
  addCaption(e.fighter.def.name + " ตกรอบ!" + (kN ? (e.skill ? " (" + kN + " – " + e.skill + ")" : "") : ""), "#ff6b6b", 4, 2.2);
}

// ---------- สถิติสะสม (เก็บในเบราว์เซอร์) ----------
const STATS_KEY = "bb_stats";
function loadStats() {
  try { const s = JSON.parse(localStorage.getItem(STATS_KEY) || "null"); if (s && s.chars) return s; } catch (e) { /* ข้าม */ }
  return { matches: 0, modes: {}, chars: {}, waves: {} };
}
function saveStats(s) { lsSet(STATS_KEY, JSON.stringify(s)); }
function recordMatch(b) {
  if (!b || b.statsDone || labMode || view !== "game") return;
  b.statsDone = true;
  const st = loadStats();
  const L = b.layout || { mode: "1v1" };
  st.matches++;
  st.modes[L.mode] = (st.modes[L.mode] || 0) + 1;
  if (b.wave) {
    const cat = waveCfg.cat;
    const w = st.waves[cat] || { plays: 0, clears: 0, bestWave: 0, bestKills: 0 };
    w.plays++;
    if (b.winner === 0) w.clears++;
    w.bestWave = Math.max(w.bestWave, b.winner === 0 && b.wave.total ? b.wave.total : b.wave.n || 0);
    w.bestKills = Math.max(w.bestKills, b.wave.kills || 0);
    st.waves[cat] = w;
  } else {
    for (const f of b.fighters) {
      const key = charKey(f.def);
      if (!key || key === "__dummy" || !CHARACTERS[key]) continue;
      const c = st.chars[key] || { w: 0, l: 0, d: 0 };
      if (b.winner === "draw") c.d++;
      else if (f.team === b.winner) c.w++;
      else c.l++;
      st.chars[key] = c;
    }
  }
  saveStats(st);
}
let statsEl = null;
function closeStats() {
  if (statsEl) statsEl.remove();
  statsEl = null;
  document.removeEventListener("keydown", statsKey);
}
function statsKey(e) { if (e.key === "Escape") closeStats(); }
function openStats() {
  closeStats();
  const st = loadStats();
  const ov = document.createElement("div");
  ov.className = "pk-overlay";
  ov.addEventListener("mousedown", (e) => { if (e.target === ov) closeStats(); });
  const box = document.createElement("div");
  box.className = "pk-box set-box";
  box.setAttribute("role", "dialog");
  const head = document.createElement("div");
  head.className = "pk-head";
  head.innerHTML = '<div class="pk-title">สถิติของคุณ</div>';
  const x = document.createElement("button");
  x.type = "button"; x.className = "secondary"; x.textContent = "✕"; x.title = "ปิด (Esc)";
  x.addEventListener("click", closeStats);
  head.appendChild(x);
  const body = document.createElement("div");
  body.className = "set-body";
  const sec = (t) => {
    const d = document.createElement("div");
    d.className = "set-sec";
    const h = document.createElement("div");
    h.className = "set-sec-t";
    h.textContent = t;
    d.appendChild(h);
    body.appendChild(d);
    return d;
  };
  const MODE_NAME = { "1v1": "1 ต่อ 1", "2v2": "2 ต่อ 2", ffa: "FFA", waves: "เอาชีวิตรอด" };
  const keys = Object.keys(st.chars).filter((k) => CHARACTERS[k]).sort((a, b) => {
    const ga = st.chars[a].w + st.chars[a].l + st.chars[a].d, gb = st.chars[b].w + st.chars[b].l + st.chars[b].d;
    return gb - ga || st.chars[b].w - st.chars[a].w;
  });
  const wkeys = Object.keys(st.waves).filter((k) => ENEMY_CATEGORIES[k]);
  if (!st.matches) {
    const p = document.createElement("div");
    p.className = "st-empty";
    p.textContent = "ยังไม่มีสถิติ เล่นสักแมตช์ก่อน แล้วผลจะมาโชว์ที่นี่";
    body.appendChild(p);
  } else {
    const s0 = sec("ภาพรวม");
    const sm = document.createElement("div");
    sm.className = "st-line";
    sm.textContent = "แมตช์ทั้งหมด " + st.matches + " แมตช์ (" + Object.entries(st.modes).map(([m, n]) => (MODE_NAME[m] || m) + " " + n).join(", ") + ")";
    s0.appendChild(sm);
    if (keys.length) {
      const s1 = sec("ตัวละคร (ชนะ / แพ้ / เสมอ)");
      for (const k of keys) {
        const c = st.chars[k], g = c.w + c.l + c.d, pct = g ? Math.round((c.w / g) * 100) : 0;
        const row = document.createElement("div");
        row.className = "st-row";
        const dot = document.createElement("span");
        dot.className = "st-dot"; dot.style.background = CHARACTERS[k].color || "#888";
        const nm = document.createElement("span");
        nm.className = "st-name"; nm.textContent = CHARACTERS[k].name;
        const rs = document.createElement("span");
        rs.className = "st-res"; rs.textContent = c.w + " / " + c.l + " / " + c.d + " · " + pct + "%";
        const bar = document.createElement("div");
        bar.className = "st-bar";
        const fill = document.createElement("div");
        fill.style.width = pct + "%"; fill.style.background = CHARACTERS[k].color || "#d9a441";
        bar.appendChild(fill);
        row.append(dot, nm, rs, bar);
        s1.appendChild(row);
      }
    }
    if (wkeys.length) {
      const s2 = sec("เอาชีวิตรอดเป็นคลื่น");
      for (const k of wkeys) {
        const w = st.waves[k], cat = ENEMY_CATEGORIES[k];
        const row = document.createElement("div");
        row.className = "st-line";
        row.textContent = cat.icon + " " + cat.name + " — ไปไกลสุดคลื่นที่ " + w.bestWave + " · กำจัดสูงสุด " + w.bestKills + " ตัว · ผ่านครบ " + w.clears + "/" + w.plays + " ครั้ง";
        s2.appendChild(row);
      }
    }
    const rb = document.createElement("button");
    rb.type = "button"; rb.className = "secondary"; rb.textContent = "ล้างสถิติทั้งหมด";
    let armed = false;
    rb.addEventListener("click", () => {
      sfx.unlock(); sfx.click();
      if (!armed) { armed = true; rb.textContent = "กดอีกครั้งเพื่อยืนยันการล้าง"; return; }
      saveStats({ matches: 0, modes: {}, chars: {}, waves: {} });
      openStats();
    });
    body.appendChild(rb);
  }
  box.append(head, body);
  ov.appendChild(box);
  document.body.appendChild(ov);
  statsEl = ov;
  document.addEventListener("keydown", statsKey);
}

// ---------- อัดคลิป (วิดีโอจากแคนวาสสนาม + เสียงเกม) ----------
function recMime() {
  for (const m of ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"]) {
    try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (e) { /* ข้าม */ }
  }
  return "";
}
function recStart(auto) {
  if (rec || !recSupported) return false;
  let stream;
  try {
    const tracks = [...canvas.captureStream(60).getVideoTracks()];
    const as = sfx.recordStream();
    if (as) tracks.push(...as.getAudioTracks());
    stream = new MediaStream(tracks);
  } catch (e) { return false; }
  const mime = recMime();
  let mr;
  try { mr = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 8000000 } : { videoBitsPerSecond: 8000000 }); }
  catch (e) { try { mr = new MediaRecorder(stream); } catch (e2) { return false; } }
  const r = { mr, chunks: [], auto: !!auto, t0: performance.now(), stopTimer: null, mime: mr.mimeType || mime || "video/webm", label: "" };
  mr.ondataavailable = (ev) => { if (ev.data && ev.data.size) r.chunks.push(ev.data); };
  mr.onstop = () => {
    if (!r.chunks.length) return;
    const blob = new Blob(r.chunks, { type: r.mime });
    const ext = /mp4/.test(r.mime) ? "mp4" : "webm";
    const d = new Date(), p2 = (n) => String(n).padStart(2, "0");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ball-battle-" + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + "-" + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds()) + "." + ext;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  };
  rec = r;
  try { mr.start(500); } catch (e) { rec = null; return false; }
  updateRecBtn();
  return true;
}
function recStop() {
  if (!rec) return;
  const r = rec;
  rec = null;
  clearTimeout(r.stopTimer);
  try { if (r.mr.state !== "inactive") r.mr.stop(); } catch (e) { /* ข้าม */ }
  updateRecBtn();
}
function updateRecBtn() {
  const b = document.getElementById("gbRec");
  if (!b) return;
  let txt;
  if (rec) {
    const s = Math.floor((performance.now() - rec.t0) / 1000);
    txt = "■ หยุดอัด " + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  } else txt = "● อัดคลิป";
  if (b.textContent !== txt) b.textContent = txt;
  b.classList.toggle("rec-on", !!rec);
}
function onMatchEnd(e) {
  recordMatch(battle);
  startKillCam(e);
  if (rec && rec.auto && !rec.stopTimer) { const r = rec; r.stopTimer = setTimeout(() => { if (rec === r) recStop(); }, 3400); }
}

function handleEvents(events) {
  for (const e of events) {
    momentCaption(e);
    if (e.type === "hit") {
      spawnParticles(e.x, e.y, "#ffd54a", 10, 260);
      floaters.push({ x: e.x, y: e.y - 10, text: "-" + Math.round(e.amount), life: 0.8 });
      shake = Math.max(shake, 6);
      sfx.hit();
    } else if (e.type === "muzzle") {
      spawnParticles(e.x, e.y, e.sound === "note" ? "#fff1a8" : e.sound === "word" ? "#ffe27a" : "#fff3b0", e.sound === "note" ? 4 : 6, 200);
      if (e.sound === "note") sfx.note();
      else if (e.sound === "kick") sfx.kick();
      else if (e.sound === "word") sfx.word();
      else sfx.shoot();
    } else if (e.type === "deflect") {
      spawnParticles(e.x, e.y, "#ffffff", 8, 220);
      sfx.deflect();
    } else if (e.type === "wave") {
      spawnParticles(e.x, e.y, e.style === "witherburst" ? "#ffffff" : e.style ? "#2de0d0" : "#ffffff", 14, 260);
      shake = Math.max(shake, e.style === "roar" || e.style === "witherburst" ? 9 : 5);
      if (e.style === "roar" || e.style === "witherburst") screenFlash = Math.max(screenFlash, 0.12);
      if (e.sound === "singerWave") sfx.singerWave();
      else sfx.wave();
    } else if (e.type === "hear") {
      // วอร์เดนได้ยินเสียง: วงคลื่นเสียงจางๆ ที่ต้นเสียง + วงหูฟังรอบตัว
      spawnParticles(e.x, e.y, "#2de0d0", 6, 120);
      sonicBlasts.push({ x: e.x, y: e.y, ang: 0, t: 0.35 });
    } else if (e.type === "sonicHit") {
      // Sonic Boom ถึงเป้า: ระเบิดวงคลื่นสีฟ้าเขียว + เศษประกาย + จอสั่น
      spawnParticles(e.x, e.y, "#2de0d0", 30, 420);
      spawnParticles(e.x, e.y, "#ffffff", 12, 300);
      sonicBlasts.push({ x: e.x, y: e.y, ang: e.ang, t: 0 });
      shake = Math.max(shake, 15);
      screenFlash = Math.max(screenFlash, 0.3);
      sfx.hit();
    } else if (e.type === "dash") {
      spawnParticles(e.x, e.y, "#ffffff", 12, 220);
      sfx.dash();
    } else if (e.type === "mind") {
      spawnParticles(e.x, e.y, "#b38cff", 8, 180);
      floaters.push({ x: e.x + 14, y: e.y - 34, text: "สติ -" + Math.round(e.amount), life: 1.0, color: "#c9a8ff", size: 22 });
    } else if (e.type === "breakdown") {
      spawnParticles(e.x, e.y, "#c9a8ff", 30, 380);
      floaters.push({ x: e.x, y: e.y - 60, text: "สติแตก!", life: 1.3, color: "#ff9bd8", size: 34 });
      shake = Math.max(shake, 10);
      sfx.breakdown();
    } else if (e.type === "feint") {
      metaRing(e.x, e.y, 60, "159,232,255", 0.3, 2, 0);
      if (e.pass) for (let i = 1; i <= 6; i++) spawnParticles(e.x + ((e.tx - e.x) * i) / 7, e.y + ((e.ty - e.y) * i) / 7, "#9fe8ff", 1, 60); // เส้นทางส่งบอลหลอก
      floaters.push({ x: e.x, y: e.y - 56, text: e.pass ? "หลอกส่ง!" : "หลอก!", life: 0.8, color: "#9fe8ff", size: 26 });
    } else if (e.type === "speak") {
      speeches = speeches.filter((s) => s.who !== e.who);
      speeches.push({ who: e.who, text: e.text, name: e.name, key: e.key, t: e.life, life: e.life, x: e.who.x, y: e.who.y });
    } else if (e.type === "say") {
      const col = e.kind === "warn" ? "#ff8a8a" : e.kind === "ack" ? "#7dffb0" : "#ffe27a";
      floaters.push({ x: e.x, y: e.y - 96, text: "💬 " + e.text, life: 1.3, color: col, size: e.kind === "warn" ? 30 : 24 });
    } else if (e.type === "warn") {
      for (let i = 1; i <= 7; i++) spawnParticles(e.x + ((e.tx - e.x) * i) / 8, e.y + ((e.ty - e.y) * i) / 8, "#ff8a8a", 1, 50);
      metaRing(e.tx, e.ty, 80, "255,138,138", 0.3, 3, 0);
    } else if (e.type === "projHit") {
      if (e.shape === "arrow") { // ธนูปักโดนตัว: ประกายสาดกลับทางที่มา + เศษไม้ + วงกระแทกเล็ก
        const ia = Math.atan2(e.dy, e.dx), ic = e.blind ? "150,170,255" : "255,190,110";
        illSparks(e.x, e.y, "rgb(" + ic + ")", 14, 420, { ang: ia + Math.PI, spread: 0.7, life: 0.35, size: 3 });
        illSparks(e.x, e.y, "#ffffff", 5, 300, { ang: ia + Math.PI, spread: 0.5, life: 0.22, size: 2 });
        illSparks(e.x, e.y, "#8a6a3a", 6, 220, { ang: ia + Math.PI, spread: 1.2, g: 300, life: 0.5, size: 2.4, streak: false });
        illRing(e.x, e.y, 38, "rgb(" + ic + ")", 0.25, 3);
      }
    } else if (e.type === "guardBreak") {
      illRing(e.x, e.y, 150, "200,235,255", 0.5, 6, { flat: 0.75 }); // การ์ดแตกโดน Ravager: คลื่นกระแทก + รอยแตกบนพื้น + ฝุ่น
      illCrack(e.x, e.y + 10, 110, 1.3, "200,235,255");
      illDust(e.x, e.y + 8, 7, 140);
      // การ์ดแตก: เศษสีฟ้าอ่อนกระจาย + วงแหวน + ข้อความ
      spawnParticles(e.x, e.y, "#bfe6ff", 16, 320);
      spawnParticles(e.x, e.y, "#ffffff", 8, 200);
      metaRing(e.x, e.y, 90, "191,230,255", 0.35, 4, 0);
      shake = Math.max(shake, 9);
      floaters.push({ x: e.x, y: e.y - 70, text: "การ์ดแตก!", life: 1.2, color: "#bfe6ff", size: 28 });
    } else if (e.type === "squadCall") {
      // เรียกเพื่อน: ประกายวิ่งจากผู้เรียกไปหาเพื่อนแต่ละตัว + วงแหวนที่เป้าหมาย (เขียว = เรียกบุก / แดง = ขอความช่วยเหลือ)
      const col = e.help ? "#ff8a8a" : "#b9e6a8";
      for (const o of e.to || []) for (let i = 1; i <= 6; i++) spawnParticles(e.x + ((o.x - e.x) * i) / 7, e.y + ((o.y - e.y) * i) / 7, col, 1, 40);
      metaRing(e.tx, e.ty, 70, e.help ? "255,138,138" : "185,230,168", 0.35, 3, 0);
    } else if (e.type === "metaShare") {
      for (let i = 1; i <= 8; i++) spawnParticles(e.x + ((e.tx - e.x) * i) / 9, e.y + ((e.ty - e.y) * i) / 9, "#9fe8ff", 1, 50);
      metaRing(e.tx, e.ty, 110, "159,232,255", 0.5, 4, 0);
      floaters.push({ x: e.tx, y: e.ty - 110, text: "แชร์ Meta Vision!", life: 1.2, color: "#9fe8ff", size: 26 });
    } else if (e.type === "teamDodge") {
      spawnParticles(e.x, e.y, "#9fe8ff", 10, 260);
      metaRing(e.x, e.y, 70, "159,232,255", 0.3, 3, 0);
    } else if (e.type === "chem") {
      metaRing(e.x, e.y, 100, "255,226,122", 0.45, 4, 0);
      spawnParticles(e.x, e.y, "#ffe27a", 10, 220);
      floaters.push({ x: e.x, y: e.y - 120, text: "เคมี x" + e.level, life: 1.0, color: "#ffe27a", size: 24 });
    } else if (e.type === "passReceive") {
      metaRing(e.x, e.y, 70, "120,255,170", 0.35, 3, 0);
      floaters.push({ x: e.x, y: e.y - 56, text: "รับบอล!", life: 0.8, color: "#7dffb0", size: 24 });
    } else if (e.type === "passRestore") {
      spawnParticles(e.x, e.y, "#7dffb0", 12, 240);
      metaRing(e.x, e.y, 90, "120,255,170", 0.4, 3, 0);
      floaters.push({ x: e.x, y: e.y - 78, text: "ฟื้นพลัง +" + e.gain, life: 1.0, color: "#7dffb0", size: 26 });
    } else if (e.type === "zigDash") {
      addBolt(e.x, e.y, e.tx, e.ty, 3.4, 0.28, 9);
      addBolt(e.x, e.y, e.tx, e.ty, 1.6, 0.2, 14);
      spawnParticles(e.x, e.y, "#18d5ff", 10, 300);
      sfx.dash();
    } else if (e.type === "zap") {
      const back = e.ang + Math.PI;
      for (let i = 0; i < 2; i++) {
        const a = back + (Math.random() - 0.5) * 1.6;
        const L = e.r * (1.2 + Math.random() * 1.6);
        addBolt(e.x, e.y, e.x + Math.cos(a) * L, e.y + Math.sin(a) * L, 2, 0.16, 6);
      }
      if (Math.random() < 0.5) spawnParticles(e.x, e.y, Math.random() < 0.5 ? "#ffffff" : "#18d5ff", 1, 140);
    } else if (e.type === "zapHit") {
      screenFlash = Math.max(screenFlash, 0.22);
      shake = Math.max(shake, 12);
      for (let i = 0; i < 7; i++) {
        const a = Math.random() * Math.PI * 2, L = 50 + Math.random() * 70;
        addBolt(e.x, e.y, e.x + Math.cos(a) * L, e.y + Math.sin(a) * L, 3, 0.3, 8);
      }
      spawnParticles(e.x, e.y, "#ffffff", 14, 420);
      spawnParticles(e.x, e.y, "#18d5ff", 14, 360);
    } else if (e.type === "transform") {
      screenFlash = Math.max(screenFlash, 0.5);
      shake = Math.max(shake, 16);
      spawnParticles(e.x, e.y, e.color, 40, 520);
      spawnParticles(e.x, e.y, "#ff3b2f", 22, 380);
      if (e.shockR) {
        shockRings.push({ x: e.x, y: e.y, t: 0, max: 0.55, R: e.shockR, color: e.color });
        shockRings.push({ x: e.x, y: e.y, t: -0.08, max: 0.5, R: e.shockR * 0.75, color: "#ffffff" });
        for (let i = 0; i < 18; i++) { // สายฟ้าพุ่งกระจายรอบตัว
          const a = (i / 18) * Math.PI * 2 + Math.random() * 0.2, L = e.shockR * (0.45 + Math.random() * 0.4);
          addBolt(e.x, e.y, e.x + Math.cos(a) * L, e.y + Math.sin(a) * L, 3.2, 0.4, 10);
        }
        shake = Math.max(shake, 24);
      }
      for (const a of e.drops || []) flyingPlungers.push({ x: e.x, y: e.y, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380 - 120, rot: a, spin: 9 + Math.random() * 6, life: 1.1 });
      floaters.push({ x: e.x, y: e.y - e.r - 50, text: "GLITCHMOBILE!", life: 1.6, color: e.color, size: 38 });
      sfx.breakdown();
    } else if (e.type === "dropWeapon") {
      spawnParticles(e.x, e.y, "#c9a8ff", 14, 260);
      floaters.push({ x: e.x, y: e.y - 62, text: "ทิ้งอาวุธ!", life: 1.2, color: "#ff9bd8", size: 30 });
      sfx.breakdown();
    } else if (e.type === "pickWeapon") {
      floaters.push({ x: e.x, y: e.y - 62, text: "ตั้งสติได้!", life: 1.0, color: "#9be8ff", size: 26 });
      sfx.click();
    } else if (e.type === "backstab") {
      screenFlash = 0.3;
      spawnParticles(e.x, e.y, "#ff2a55", 26, 360);
      floaters.push({ x: e.x, y: e.y - 60, text: "แทงข้างหลัง! x2", life: 1.2, color: "#ff8fa8", size: 32 });
      floaters.push({ x: e.x, y: e.y - 28, text: "ใบ้สกิล!", life: 1.2, color: "#ffd1dc", size: 26 });
      shake = Math.max(shake, 12);
      sfx.slash();
    } else if (e.type === "clash") {
      spawnParticles(e.x, e.y, "#fff3b0", 16, 340);
      spawnParticles(e.x, e.y, "#ffffff", 8, 240);
      shake = Math.max(shake, 7);
      sfx.slash();
      sfx.deflect();
    } else if (e.type === "waveStun") {
      spawnParticles(e.x, e.y, "#fff3b0", 18, 320);
      floaters.push({ x: e.x, y: e.y - 62, text: "มึนงง!", life: 1.1, color: "#ffe98a", size: 30 });
      shake = Math.max(shake, 8);
    } else if (e.type === "ram") {
      spawnParticles(e.x, e.y, "#ffffff", 10, 280);
      shake = Math.max(shake, 5);
    } else if (e.type === "slash") {
      spawnParticles(e.x, e.y, "#ffb3c6", 10, 300);
      shake = Math.max(shake, 4);
      sfx.slash();
    } else if (e.type === "erase") {
      screenFlash = 0.6;
      spawnParticles(e.x, e.y, "#ff2a55", 24, 320);
      sfx.erase();
    } else if (e.type === "eraseBreak") {
      screenFlash = 0.5;
      spawnParticles(e.x, e.y, "#ff2a55", 30, 380);
      floaters.push({ x: e.x, y: e.y - 62, text: "เวลากลับมา!", life: 1.1, color: "#ff8fa8", size: 30 });
    } else if (e.type === "confused") {
      floaters.push({ x: e.x, y: e.y - 56, text: "เกิดอะไรขึ้น?", life: 1.2, color: "#ffd1dc", size: 26 });
      spawnParticles(e.x, e.y, "#ff6b8a", 10, 180);
    } else if (e.type === "accel") {
      screenFlash = 0.25;
      spawnParticles(e.x, e.y, "#ffb020", 24, 340);
      floaters.push({ x: e.x, y: e.y - 62, text: "เร่งเวลา x" + e.rate + "!", life: 1.1, color: "#ffcf5a", size: 30 });
      sfx.accel();
    } else if (e.type === "slow") {
      screenFlash = 0.25;
      spawnParticles(e.x, e.y, "#45e0c0", 24, 300);
      floaters.push({ x: e.x, y: e.y - 62, text: "ชะลอเวลา!", life: 1.1, color: "#7ff5dc", size: 30 });
      sfx.slow();
    } else if (e.type === "metaStart") {
      screenFlash = 0.2;
      spawnParticles(e.x, e.y, "#6fd3ff", 22, 300);
      // คลื่นวงฟ้าซ้อน 3 ชั้น + วงตาที่ขยายออกจากตัว + เส้นรัศมีพุ่งออก
      metaRing(e.x, e.y, 260, "143,224,255", 0.7, 5, 0);
      metaRing(e.x, e.y, 190, "79,184,255", 0.6, 3, 0.1);
      metaRing(e.x, e.y, 150, "255,255,255", 0.45, 2, 0.2);
      for (let i = 0; i < 18; i++) metaFx.push({ k: "ray", x: e.x, y: e.y, ang: (i / 18) * Math.PI * 2 + Math.random() * 0.2, len: 60 + Math.random() * 90, r0: 50, col: "143,224,255", t: 0, life: 0.5 });
      floaters.push({ x: e.x, y: e.y - 62, text: "Meta Vision!", life: 1.2, color: "#8fe0ff", size: 30 });
      sfx.meta();
    } else if (e.type === "metaEnd") {
      spawnParticles(e.x, e.y, "#6fd3ff", 12, 220);
      metaFx.push({ k: "in", x: e.x, y: e.y, r: 200, col: "143,224,255", t: 0, life: 0.45 }); // วงหดเข้าหาตัว = สิ้นสุดการมองเห็น
      metaRing(e.x, e.y, 120, "255,214,90", 0.4, 3, 0.25); // วงทองตอนพร้อมเตะสวน
      floaters.push({ x: e.x, y: e.y - 62, text: "เห็นช่องว่างแล้ว!", life: 1.0, color: "#8fe0ff", size: 26 });
    } else if (e.type === "dodge") {
      const f = battle.fighters.find((g) => g.hp > 0 && Math.hypot(g.x - e.x, g.y - e.y) < 1);
      // ภาพติดตา 6 ภาพเรียงถอยหลังตามทิศที่สไลด์ (ใสลงเรื่อยๆ) + เส้นความเร็ว + วงที่จุดเริ่มหลบ
      if (f) for (let i = 1; i <= 6; i++) ghosts.push({ key: charKey(f.def), x: f.x - e.nx * i * 16, y: f.y - e.ny * i * 16, r: f.r, vy: f.vy, facing: f.facing, frame: f.frame, form: f.form, life: 0.2 + i * 0.06, tint: "blue" });
      const da = Math.atan2(e.ny, e.nx);
      for (let i = 0; i < 9; i++) {
        const off = (Math.random() - 0.5) * (f ? f.r * 1.8 : 50);
        metaFx.push({ k: "streak", x: e.x - e.ny * off, y: e.y + e.nx * off, ang: da + Math.PI, len: 70 + Math.random() * 90, col: "180,235,255", t: 0, life: 0.3 });
      }
      metaRing(e.x - e.nx * 24, e.y - e.ny * 24, 90, "143,224,255", 0.35, 3, 0);
      spawnParticles(e.x, e.y, "#6fd3ff", 14, 280);
      floaters.push({ x: e.x, y: e.y - 56, text: "หลบ!", life: 0.8, color: "#8fe0ff", size: 28 });
      sfx.dodge();
    } else if (e.type === "onrushChain") {
      // Onrush ฆ่าได้: พุ่งต่อทันที ดาเมจครั้งถัดไป x3 (เพดานรวม x6) ยิ่งต่อเนื่องยิ่งเอฟเฟกต์แรง
      metaRing(e.x, e.y, 110 + Math.min(80, e.count * 12), "255,70,100", 0.4, 5, 0);
      metaRing(e.x, e.y, 170, "255,255,255", 0.3, 2, 0.05);
      spawnParticles(e.x, e.y, "#ff3b5c", 14, 340);
      shake = Math.max(shake, 7);
      floaters.push({ x: e.x, y: e.y - 52, text: "ต่อเนื่อง x" + e.count + "! (ดาเมจ x" + e.mult + ")", life: 1.1, color: "#ff5a78", size: 26 });
    } else if (e.type === "darkness") {
      floaters.push({ x: e.x, y: e.y - 70, text: "ความมืดปกคลุม!", life: 1.4, color: "#8fa0ff", size: 28 });
      spawnParticles(e.x, e.y, "#2a2f66", 18, 200);
      illRune(e.x, e.y, 120, "130,150,255", 1.3, { spin: -1.2, pts: 7 }); // วงเวทมืด + คลื่นความมืดแผ่ออกทั้งสนาม
      illRing(e.x, e.y, 620, "110,130,255", 0.9, 6, { flat: 0.75 });
      illRing(e.x, e.y, 380, "180,190,255", 0.7, 3, { flat: 0.75, delay: 0.1 });
      illSparks(e.x, e.y, "#9fb0ff", 22, 360, { life: 0.7, g: -40 });
      shake = Math.max(shake, 6);
    } else if (e.type === "shadowWarp") {
      spawnParticles(e.x, e.y, e.ender ? "#7a2cc8" : "#3a4290", 12, 220);
      spawnParticles(e.tx, e.ty, e.ender ? "#d79bff" : "#9fe8ff", 12, 220);
      // วาร์ป: สายฟ้าเชื่อมจุดเก่า -> ใหม่ + วงพอร์ทัลทั้งสองฝั่ง (จุดเก่าหดเข้า จุดใหม่ขยายออก) + ประกายพุ่งตามเส้นทาง
      const wc = e.ender ? "190,100,255" : "120,170,255";
      illBolt(e.x, e.y, e.tx, e.ty, wc, 0.32, 42);
      illBolt(e.x, e.y, e.tx, e.ty, "230,240,255", 0.2, 22);
      illRing(e.x, e.y, 70, wc, 0.35, 5, { flat: 0.8 });
      illRing(e.tx, e.ty, 110, wc, 0.5, 5, { flat: 0.8 });
      illRune(e.tx, e.ty, 62, wc, 0.6, { pts: 6 });
      illSparks(e.tx, e.ty, "rgb(" + wc + ")", 18, 340, { life: 0.5 });
      illSparks(e.x, e.y, "rgb(" + wc + ")", 10, 200, { life: 0.4, g: -60 });
      shake = Math.max(shake, 4);
    } else if (e.type === "potionSplash") {
      const c = e.potion === "slow" ? "#4a4d57" : e.potion === "fire" ? "#ff7a2a" : "#8be05a";
      const pc = e.potion === "slow" ? "150,160,200" : e.potion === "fire" ? "255,130,50" : "130,235,80";
      illRing(e.x, e.y, (e.r || 80) * 1.05, "rgb(" + pc + ")", 0.5, 5, { flat: 0.7 }); // แอ่งยาค้างบนพื้นเป็นฟองๆ + หยดยากระเด็นตกลงพื้น + คลื่นสาด
      illPuddle(e.x, e.y, (e.r || 80) * 0.95, pc, 1.7);
      illSparks(e.x, e.y, "rgb(" + pc + ")", 20, 300, { g: 420, life: 0.7, size: 3.4, streak: false, drag: 1.2 });
      illSparks(e.x, e.y, "#ffffff", 8, 220, { g: 300, life: 0.5, size: 2.2, streak: false });
      shake = Math.max(shake, 3);
      spawnParticles(e.x, e.y, c, 22, 260);
      spawnParticles(e.x, e.y, e.potion === "slow" ? "#9a9ea8" : "#ffffff", 8, 160);
      if (e.potion === "slow") spawnParticles(e.x, e.y, "#1c1d22", 10, 200);
      splashRings.push({ x: e.x, y: e.y, r: e.r || 80, t: 0, color: c });
    } else if (e.type === "poison") {
      spawnParticles(e.x, e.y, "#7fd23c", 10, 150);
      floaters.push({ x: e.x, y: e.y - 48, text: "ติดพิษ!", life: 1.0, color: "#8be05a", size: 22 });
    } else if (e.type === "fang") {
      spawnParticles(e.x, e.y, "#e8e0b8", 4, 120);
      illDust(e.x, e.y + 4, 4, 70); // เขี้ยวแทงขึ้นมา: ฝุ่นฟุ้ง + เศษดิน + รอยร้าว + คลื่นกระแทกบางๆ
      illSparks(e.x, e.y, "#f2edc4", 8, 260, { ang: -Math.PI / 2, spread: 1.1, g: 520, life: 0.5, size: 2.6, streak: false, drag: 0.8 });
      illCrack(e.x, e.y + 4, 46, 1.0);
      illRing(e.x, e.y + 4, 44, "235,240,150", 0.3, 3, { flat: 0.55 });
    } else if (e.type === "explosion") {
      spawnParticles(e.x, e.y, "#ffb347", 30, 460);
      spawnParticles(e.x, e.y, "#6f6f6f", 22, 300);
      spawnParticles(e.x, e.y, "#ffffff", 10, 200);
      splashRings.push({ x: e.x, y: e.y, r: e.r, t: 0, color: "#ff9a3c" });
      shake = Math.max(shake, 14);
      screenFlash = Math.max(screenFlash || 0, 0.1);
      sfx.breakdown();
    } else if (e.type === "minePlant") {
      spawnParticles(e.x, e.y, "#8a7a5a", 6, 110);
    } else if (e.type === "fuseOut") {
      floaters.push({ x: e.x, y: e.y - 40, text: "ฟิวส์ดับ", life: 0.8, color: "#b8c0d8", size: 18 });
    } else if (e.type === "fangRing") {
      spawnParticles(e.x, e.y, "#e8e0b8", 16, 260);
      shake = Math.max(shake, 4);
      illRune(e.x, e.y, 150, "225,235,130", 1.0, { pts: 7, spin: 2 }); // วงเวทใหญ่ใต้ตัว Evoker + คลื่นพลังแผ่ออกตามวงเขี้ยว 2 ชั้น
      illRing(e.x, e.y, 135, "235,240,150", 0.55, 5, { flat: 0.7 });
      illRing(e.x, e.y, 70, "255,255,210", 0.4, 3, { flat: 0.7, delay: 0.05 });
    } else if (e.type === "fangCast") {
      spawnParticles(e.x, e.y, "#d9d3a8", 8, 160);
      illRune(e.x, e.y, 62, "225,235,130", 0.8, { pts: 5 }); // ร่ายเวท: วงรูนใต้เท้า + กระแสแสงพุ่งนำทางไปตามแนวเขี้ยว
      illSparks(e.x, e.y, "#eaf29a", 14, 520, { ang: e.ang, spread: 0.18, life: 0.5, size: 2.4 });
      illSparks(e.x, e.y, "#ffffff", 6, 300, { life: 0.3, g: -50 });
    } else if (e.type === "conjure") {
      spawnParticles(e.x, e.y, e.vanish ? "#9aa3c8" : (e.decoy ? "#7f93e0" : (e.color || "#8fb8e0")), e.vanish ? 6 : 10, 150);
      const cc = e.decoy ? "127,147,224" : "140,205,255";
      if (e.vanish) illSparks(e.x, e.y, "rgb(" + cc + ")", 10, 180, { life: 0.5, g: -50 });
      else { illRune(e.x, e.y, 44, cc, 0.7, { pts: 5 }); illRing(e.x, e.y, 60, cc, 0.4, 3, { flat: 0.7 }); illSparks(e.x, e.y, "rgb(" + cc + ")", 12, 220, { ang: -Math.PI / 2, spread: 1.0, g: -80, life: 0.6, streak: false, size: 3 }); }
    } else if (e.type === "conjureCast") {
      spawnParticles(e.x, e.y, e.decoy ? "#7f93e0" : "#b8d4f0", 12, 200);
      illRune(e.x, e.y, 100, e.decoy ? "127,147,224" : "150,210,255", 1.0, { pts: 6, spin: -1.8 }); // วงเวทเรียกสมุนใต้ตัวผู้ร่าย
      illRing(e.x, e.y, 110, e.decoy ? "127,147,224" : "150,210,255", 0.5, 4, { flat: 0.7 });
    } else if (e.type === "drink") {
      spawnParticles(e.x, e.y, "#ff8fd0", 10, 120);
      floaters.push({ x: e.x, y: e.y - 44, text: "ดื่มยา", life: 0.9, color: "#ff8fd0", size: 20 });
    } else if (e.type === "dismount") {
      spawnParticles(e.x, e.y, e.color || "#6f7478", 14, 220);
      floaters.push({ x: e.x, y: e.y - 56, text: e.captain ? "กัปตันลงมาสู้เอง!" : "คนขี่ลงมาสู้เอง!", life: 1.1, color: "#ffb36a", size: 22 });
      if (e.captain) { illRing(e.x, e.y + 10, 90, "255,170,90", 0.45, 5, { flat: 0.7 }); illDust(e.x, e.y + 10, 8, 150); shake = Math.max(shake, 5); }
    } else if (e.type === "rally") { // กัปตันล้ม: เป่าแตรศึก คลื่นเสียงแผ่ทั้งสนาม + ข้อความ
      floaters.push({ x: e.x, y: e.y - 70, text: "กัปตันล้ม! เป่าแตรเรียกกองเสริม!", life: 1.8, color: "#ff8a5a", size: 28 });
      illRing(e.x, e.y, 560, "255,110,70", 0.9, 8, { flat: 0.75 });
      illRing(e.x, e.y, 360, "255,200,140", 0.7, 4, { flat: 0.75, delay: 0.12 });
      illRing(e.x, e.y, 170, "255,255,230", 0.5, 3, { flat: 0.75, delay: 0.24 });
      illSparks(e.x, e.y, "#ffb070", 24, 460, { life: 0.7, g: 120 });
      spawnParticles(e.x, e.y, "#8a2f2f", 16, 300);
      shake = Math.max(shake, 12);
      screenFlash = Math.max(screenFlash || 0, 0.12);
      sfx.breakdown();
    } else if (e.type === "horn") { // Raid Captain เป่าแตรศึก: คลื่นเสียงแผ่ออกทั้งสนาม
      floaters.push({ x: e.x, y: e.y - 76, text: "📯 เป่าแตรศึก!", life: 1.8, color: "#ffcf7a", size: 30 });
      illRing(e.x, e.y, 700, "255,200,120", 1.0, 9, { flat: 0.75 });
      illRing(e.x, e.y, 460, "255,120,70", 0.8, 5, { flat: 0.75, delay: 0.15 });
      illRing(e.x, e.y, 220, "255,255,230", 0.6, 3, { flat: 0.75, delay: 0.3 });
      shake = Math.max(shake, 14);
      screenFlash = Math.max(screenFlash || 0, 0.1);
      sfx.breakdown();
    } else if (e.type === "summonGuard") { // เรียก Royal Guard + Mage
      illRune(e.x, e.y, 150, "255,170,90", 1.2, { pts: 6, spin: 1.4 });
      illSparks(e.x, e.y, "#ffcf8a", 20, 380, { life: 0.7, g: 80 });
      floaters.push({ x: e.x, y: e.y - 56, text: "Royal Guard ×2 + Mage!", life: 1.6, color: "#ffb36a", size: 24 });
    } else if (e.type === "burn") { // เผาสนาม: ไฟลุกท่วมขอบ กำแพงหายหมด + ระเบิดไล่จากจุดที่กัปตันยืนออกไปทั่วสนาม
      const ox = e.ox !== undefined ? e.ox : (e.w || W) / 2, oy = e.oy !== undefined ? e.oy : (e.h || H) / 2;
      for (const b of e.blasts || []) blastQueue.push({ x: b.x, y: b.y, s: b.s, t: -Math.hypot(b.x - ox, b.y - oy) / 1500 - Math.random() * 0.12 });
      blastFx(ox, oy, 2.4); // ระเบิดใหญ่ที่จุดเริ่มต้น
      illRing(ox, oy, 900, "255,150,60", 1.1, 10, { flat: 0.75 });
      illRing(ox, oy, 560, "255,230,170", 0.8, 5, { flat: 0.75, delay: 0.1 });
      floaters.push({ x: (e.w || W) / 2, y: (e.h || H) * 0.3, text: "🔥 สนามถูกเผา!", life: 2.4, color: "#ff8a3a", size: 40 });
      shake = Math.max(shake, 20);
      screenFlash = Math.max(screenFlash || 0, 0.22);
      sfx.breakdown();
    } else if (e.type === "psyGrab") { // Mage จับเป้าด้วยพลังจิต
      illRune(e.x, e.y, 90, "200,120,255", 0.9, { pts: 5, spin: 2.6 });
      illRing(e.x, e.y, 100, "210,140,255", 0.5, 4, { flat: 0.7 });
      illBolt(e.fx, e.fy, e.x, e.y, "200,120,255", 0.4, 30);
      floaters.push({ x: e.x, y: e.y - 58, text: "ถูกพลังจิตจับ!", life: 1.1, color: "#d9a0ff", size: 22 });
    } else if (e.type === "psyWind") { // เตรียมฟาดลงกำแพง: ประกายลากไปทางที่จะฟาด
      illSparks(e.x, e.y, "#e2b8ff", 10, 360, { ang: Math.atan2(e.dy, e.dx), spread: 0.35, life: 0.35, size: 3 });
    } else if (e.type === "psySlam") { // ฟาดโดนกำแพง
      illRing(e.x, e.y, 120, "210,140,255", 0.4, 6, { flat: 0.8 });
      illCrack(e.x, e.y, 70, 1.2);
      illDust(e.x, e.y, 8, 120);
      illSparks(e.x, e.y, "#f0d8ff", 16, 420, { ang: Math.atan2(-e.dy, -e.dx), spread: 1.0, life: 0.5, g: 200 });
      shake = Math.max(shake, 12);
      sfx.hit();
    } else if (e.type === "upgradeOffer") { // จบคลื่นที่หาร 5 ลงตัว: เด้งหน้าต่างเลือกอัพเกรด (โหมดสุ่ม battle เลือกเองทันที)
      if (!(battle.wave && battle.wave.cfg.upgradeMode === "random")) showUpgradeModal(e.n, e.options);
    } else if (e.type === "upgradeApplied") {
      const u = UPGRADES[e.id];
      waveBanner = { text: u.icon + " " + u.name, sub: e.auto ? "สุ่มได้อัพเกรดนี้!" : "อัพเกรดแล้ว", t: 2.2, boss: false };
      sfx.breakdown();
    } else if (e.type === "allySpawn") { // พันธมิตรมาช่วย
      illRing(e.x, e.y, e.big ? 150 : 80, "120,230,150", 0.6, 4, { flat: 0.8 });
      spawnParticles(e.x, e.y, e.color || "#9fe8a8", e.big ? 18 : 8, e.big ? 300 : 180);
      if (e.big) shake = Math.max(shake, 8);
    } else if (e.type === "revive") { // ชุบชีวิตเพื่อน
      illRune(e.x, e.y, 120, "255,150,200", 1.2, { pts: 6, spin: 1.8 });
      illRing(e.x, e.y, 160, "255,180,220", 0.7, 5, { flat: 0.8 });
      illSparks(e.x, e.y, "#ffd0e8", 24, 380, { ang: -Math.PI / 2, spread: 1.2, g: -80, life: 0.9, size: 3 });
      floaters.push({ x: e.x, y: e.y - 60, text: "💖 ฟื้นคืนชีพ!", life: 1.6, color: "#ffb0d8", size: 28 });
      sfx.breakdown();
    } else if (e.type === "totemGrant") {
      for (const p of e.list || []) { illRing(p.x, p.y, 70, "255,220,90", 0.5, 4, { flat: 0.8 }); floaters.push({ x: p.x, y: p.y - 50, text: "🗿 Totem", life: 1.2, color: "#ffe27a", size: 20 }); }
    } else if (e.type === "totemPop") { // Totem ช่วยชีวิต: ทองวาบ
      illRing(e.x, e.y, 200, "255,215,80", 0.6, 8, { flat: 0.85 });
      illRing(e.x, e.y, 110, "255,255,200", 0.45, 4, { flat: 0.85, delay: 0.08 });
      illSparks(e.x, e.y, "#ffe27a", 30, 460, { life: 0.8, g: 120, size: 3 });
      spawnParticles(e.x, e.y, "#7dde6a", 14, 300);
      floaters.push({ x: e.x, y: e.y - 62, text: "🗿 Totem of Undying!", life: 1.8, color: "#ffe27a", size: 28 });
      shake = Math.max(shake, 10);
      screenFlash = Math.max(screenFlash || 0, 0.18);
      sfx.breakdown();
    } else if (e.type === "soundMuffle") { // เสียงผ่านกำแพง: ดาเมจลดครึ่ง
      illRing(e.x, e.y, 46, "200,210,235", 0.35, 3, { flat: 0.8 });
      spawnParticles(e.x, e.y, "#cfd6e6", 4, 110);
    } else if (e.type === "fireHurt") {
      spawnParticles(e.x, e.y, "#ff8a3a", 4, 140);
    } else if (e.type === "escape") { // Illusioner วาร์ปหนี: วงเวทฟ้า แสงพุ่งขึ้นฟ้า
      illRune(e.x, e.y, 110, "150,210,255", 1.0, { pts: 6, spin: -2.2 });
      illRing(e.x, e.y, 130, "150,210,255", 0.6, 5, { flat: 0.7 });
      illSparks(e.x, e.y, "#bfe4ff", 28, 420, { ang: -Math.PI / 2, spread: 0.5, g: -120, life: 0.9, size: 3 });
      spawnParticles(e.x, e.y, e.color || "#4a5fa8", 18, 240);
      floaters.push({ x: e.x, y: e.y - 58, text: "วาร์ปหนี!", life: 1.4, color: "#9fd8ff", size: 26 });
    } else if (e.type === "enchant") { // Enchanter เสกมนตร์: วงเวทใต้เท้า + สายแสงม่วงพุ่งไปหาพวกที่ถูกเสริม
      illRune(e.x, e.y, 84, "150,130,255", 0.9, { pts: 6, spin: 2.2 });
      illRing(e.x, e.y, 90, "170,150,255", 0.45, 4, { flat: 0.7 });
      illSparks(e.x, e.y, "#cfc4ff", 8, 260, { life: 0.5, g: -60 });
      for (const t of e.targets || []) {
        illBolt(e.x, e.y, t.x, t.y, "150,130,255", 0.4, 30);
        illRing(t.x, t.y, 70, "190,170,255", 0.5, 4, { flat: 0.7, delay: 0.12 });
        illSparks(t.x, t.y, "#e0d8ff", 6, 300, { life: 0.55, g: -80, delay: 0.12 });
        floaters.push({ x: t.x, y: t.y - 52, text: "เสริมพลัง!", life: 1.0, color: "#c8b8ff", size: 20 });
      }
      sfx.dash();
    } else if (e.type === "projWall") {
      spawnParticles(e.x, e.y, "#b9b1a6", 4, 120);
    } else if (e.type === "enemySpawn") {
      if (e.room) roomFlash.push({ room: e.room, t: 1.1 });
      spawnParticles(e.x, e.y, e.boss ? "#ff6a5a" : "#9fbf7a", e.boss ? 18 : 5, e.boss ? 260 : 110);
      if (e.boss) shake = Math.max(shake, 8);
    } else if (e.type === "waveStart") {
      waveBanner = e.boss && e.bossName
        ? { text: e.bossName, sub: "👑 มินิบอสมาแล้ว!", small: "คลื่นที่ " + e.n + (e.total ? " / " + e.total : ""), t: 3.6, dur: 3.6, boss: true, iconKey: e.bossKey }
        : { text: "คลื่นที่ " + e.n + (e.total ? " / " + e.total : ""), sub: e.boss ? "👑 มินิบอสมาแล้ว!" : "ศัตรู " + e.count + " ตัว", t: 2.2, boss: e.boss };
      if (e.boss) shake = Math.max(shake, 10);
      waveMusicSet({ state: "fight", n: e.n, total: e.total, boss: e.boss, category: battle.wave ? battle.wave.cfg.category : null });
    } else if (e.type === "waveClear") {
      waveBanner = { text: "เคลียร์คลื่น " + e.n + "!", sub: e.total && e.n >= e.total ? "" : "ฟื้นเลือดเล็กน้อย", t: 2.2, boss: false };
      if (!(e.total && e.n >= e.total)) waveMusicSet({ state: "break", n: e.n, total: e.total, boss: false, category: battle.wave ? battle.wave.cfg.category : null });
    } else if (e.type === "tired") {
      floaters.push({ x: e.x, y: e.y - 70, text: "เหนื่อยแล้ว…", life: 1.1, color: "#ffd65a", size: 22 });
    } else if (e.type === "exhausted") {
      spawnParticles(e.x, e.y, "#9fd8ff", 14, 160);
      shake = Math.max(shake, 5);
      floaters.push({ x: e.x, y: e.y - 70, text: "หมดแรง!", life: 1.4, color: "#ff7a5a", size: 30 });
    } else if (e.type === "staminaRecover") {
      floaters.push({ x: e.x, y: e.y - 70, text: "ฟื้นแรงแล้ว", life: 1.0, color: "#7dde6a", size: 22 });
    } else if (e.type === "dodgeFail") {
      floaters.push({ x: e.x, y: e.y - 70, text: "แรงไม่พอหลบ!", life: 1.0, color: "#ff9d7a", size: 24 });
    } else if (e.type === "metaAnalyze") {
      // วิเคราะห์ท่าศัตรู: ท่าใหม่ขึ้นข้อความ + วงสแกนฟ้า-ขาว (ท่าที่เคยเห็นแล้วแค่วงเล็ก)
      metaRing(e.x, e.y, e.isNew ? 140 : 90, e.isNew ? "255,255,255" : "143,224,255", 0.4, e.isNew ? 3 : 2, 0.05);
      if (e.isNew) floaters.push({ x: e.x, y: e.y - 82, text: "วิเคราะห์: " + e.text + "  (" + e.level + "/" + e.max + ")", life: 1.3, color: "#c9f1ff", size: 22 });
      else if (e.level >= e.max) floaters.push({ x: e.x, y: e.y - 82, text: "ปรับตัวเต็มที่!", life: 1.0, color: "#ffd65a", size: 24 });
    } else if (e.type === "kick") {
      // ทิศของลูกที่เพิ่งถูกเตะ ใช้พ่นประกายเป็นรูปกรวยไปทางเดียวกับบอล
      let kb = null, kd = 1e9;
      for (const b of battle.balls) { const d = Math.hypot(b.x - e.x, b.y - e.y); if (d < kd) { kd = d; kb = b; } }
      const ka = kb && Math.hypot(kb.vx, kb.vy) > 1 ? Math.atan2(kb.vy, kb.vx) : Math.random() * Math.PI * 2;
      const kcol = e.meta ? "255,214,90" : "190,230,255";
      metaRing(e.x, e.y, e.meta ? 130 : 80, kcol, e.meta ? 0.45 : 0.3, e.meta ? 5 : 3, 0);
      if (e.meta) metaRing(e.x, e.y, 200, "255,255,255", 0.5, 2, 0.06);
      for (let i = 0; i < (e.meta ? 16 : 9); i++) {
        const a = ka + (Math.random() - 0.5) * (e.meta ? 1.1 : 0.8);
        metaFx.push({ k: "streak", x: e.x, y: e.y, ang: a, len: 50 + Math.random() * (e.meta ? 130 : 80), col: kcol, t: 0, life: e.meta ? 0.4 : 0.28, out: true });
      }
      spawnParticles(e.x, e.y, e.meta ? "#ffd65a" : "#ffffff", e.meta ? 22 : 12, e.meta ? 380 : 260);
      shake = Math.max(shake, e.meta ? 9 : 5);
      if (e.volley) {
        // วอลเลย์: วงกระแทกซ้อน 3 ชั้นสีส้ม-ขาว + เส้นพุ่งตามทิศบอลยาวกว่าปกติ + จอสั่นแรง
        metaRing(e.x, e.y, 170, "255,150,60", 0.5, 6, 0);
        metaRing(e.x, e.y, 260, "255,255,255", 0.55, 3, 0.05);
        metaRing(e.x, e.y, 110, "255,214,90", 0.35, 4, 0.1);
        for (let i = 0; i < 14; i++) {
          const a = ka + (Math.random() - 0.5) * 0.5;
          metaFx.push({ k: "streak", x: e.x, y: e.y, ang: a, len: 140 + Math.random() * 200, col: "255,190,90", t: 0, life: 0.45, out: true });
        }
        spawnParticles(e.x, e.y, "#ff9d3c", 20, 460);
        shake = Math.max(shake, 14);
        floaters.push({ x: e.x, y: e.y - 44, text: "Volley!", life: 1.1, color: "#ff9d3c", size: 36 });
      } else if (e.meta) floaters.push({ x: e.x, y: e.y - 40, text: "Meta Kick!", life: 1.0, color: "#ffd65a", size: 30 });
      sfx.kick();
    } else if (e.type === "reflect") {
      spawnParticles(e.x, e.y, "#ffffff", 16, 320);
      floaters.push({ x: e.x, y: e.y - 36, text: "สะท้อน!", life: 0.9, color: "#fff3b0", size: 30 });
      shake = Math.max(shake, 6);
      sfx.deflect();
    } else if (e.type === "flowers") {
      spawnParticles(e.x, e.y, "#ff8fb8", 16, 260);
      floaters.push({ x: e.x, y: e.y - 50, text: "ดอกไม้!", life: 0.9, color: "#ff9fc4", size: 26 });
    } else if (e.type === "flower") {
      spawnParticles(e.x, e.y, "#ff8fb8", 14, 240);
      floaters.push({ x: e.x, y: e.y - 30, text: "พลังงานเต็ม!", life: 0.9, color: "#8fe0ff", size: 24 });
      sfx.note();
    } else if (e.type === "dartStun") {
      floaters.push({ x: e.x, y: e.y - 56, text: "สตัน!", life: 0.8, color: "#ffe27a", size: 26 });
    } else if (e.type === "triple") {
      floaters.push({ x: e.x, y: e.y - 62, text: "Triple Threat!", life: 1.0, color: "#ffd65a", size: 28 });
    } else if (e.type === "teamSkill") { // Solar เรียกเพื่อนร่วมทีม: หยุดเวลา / เร่งเวลา / ฮีลทั้งทีม
      screenFlash = 0.18;
      shake = Math.max(shake, e.kind === "freeze" ? 8 : 3);
      if (e.kind === "freeze") sfx.erase && sfx.erase();
    } else if (e.type === "shieldBlock") { // โล่ FuNx Prime กันดาเมจ
      for (let i = 0; i < 4; i++) spawnParticles(e.x, e.y, "#e9ddff", 1, 120);
    } else if (e.type === "tear") { // ปล่อยตรีศูล: รอยแยกมิติใหญ่เปิดตรงหน้า + คลื่นกระแทก
      addTear(e.x, e.y, e.ang + Math.PI / 2, 190, 0.6);
      addTear(e.x + Math.cos(e.ang) * 26, e.y + Math.sin(e.ang) * 26, e.ang + Math.PI / 2 + 0.3, 110, 0.45);
      addRing(e.x, e.y, 120, 0.5);
      for (let i = 0; i < 18; i++) spawnParticles(e.x, e.y, i % 2 ? "#9b6bff" : "#e9ddff", 1, 260);
      shake = Math.max(shake, 7);
      screenFlash = Math.max(screenFlash || 0, 0.12);
    } else if (e.type === "rift") { // รอยแยกมิติที่จุดเข้า/ออก (หอกวาร์ปโผล่ หายเข้ากำแพง ตรีศูลกลับมือ)
      addTear(e.x, e.y, Math.random() * Math.PI, 100, 0.5);
      addRing(e.x, e.y, 60, 0.35);
      for (let i = 0; i < 10; i++) spawnParticles(e.x, e.y, i % 2 ? "#9b6bff" : "#e9ddff", 1, 180);
      shake = Math.max(shake, 4);
    } else if (e.type === "riftThrust") { // พุ่งแทง: เส้นแสงพุ่งตามหลัง + แฟลช
      const ca = Math.cos(e.ang), sa = Math.sin(e.ang);
      tears.push({ streak: true, x: e.x, y: e.y, ang: e.ang, len: 200, seed: Math.random() * 1000, t0: performance.now(), life: 380 });
      for (let i = 0; i < 10; i++) spawnParticles(e.x - ca * 20, e.y - sa * 20, i % 3 ? "#e9ddff" : "#7fe9ff", 1, 320);
      addRing(e.x, e.y, 100, 0.3);
      shake = Math.max(shake, 6);
    } else if (e.type === "riftSpin") { // หมุนตรีศูล: วงเวทมิติหมุนรอบตัว
      tears.push({ circle: true, x: e.x, y: e.y, len: 120, t0: performance.now(), life: 650 });
      addRing(e.x, e.y, 140, 0.55);
      for (let i = 0; i < 14; i++) spawnParticles(e.x, e.y, i % 3 ? "#9b6bff" : "#7fe9ff", 1, 240);
    } else if (e.type === "riftSlash") { // ปาดมิติ: รอยฉีกยาวต่อเนื่องตามทิศแทง + เสี้ยวคลื่นกระแทก + เศษแสงตลอดแนว
      const ca = Math.cos(e.ang), sa = Math.sin(e.ang);
      tears.push({ slash: true, x: e.x, y: e.y, ang: e.ang, reach: e.reach, arc: e.arc, seed: Math.random() * 1000, t0: performance.now(), life: 950 });
      addTear(e.x + ca * e.reach, e.y + sa * e.reach, e.ang + Math.PI / 2, 130, 0.7); // รอยแยกใหญ่ที่ปลายแนว
      addTear(e.x + ca * 30, e.y + sa * 30, e.ang + Math.PI / 2, 90, 0.5);
      for (let i = 1; i <= 14; i++) {
        const d = (e.reach * i) / 14;
        spawnParticles(e.x + ca * d, e.y + sa * d, i % 3 === 0 ? "#7fe9ff" : i % 3 === 1 ? "#e9ddff" : "#9b6bff", 3, 300);
      }
      addRing(e.x + ca * e.reach * 0.5, e.y + sa * e.reach * 0.5, 120, 0.5);
      addRing(e.x + ca * e.reach, e.y + sa * e.reach, 90, 0.4);
      shake = Math.max(shake, 12);
      screenFlash = Math.max(screenFlash || 0, 0.2);
      sfx.riftSlash();
    } else if (e.type === "riftOpen") { // ปาดมิติเปิดทางก่อนแดช: รอยฉีกสั้นตรงหน้า + วงแหวน
      tears.push({ slash: true, x: e.x, y: e.y, ang: e.ang, reach: 120, arc: 40, seed: Math.random() * 1000, t0: performance.now(), life: 600 });
      addRing(e.x, e.y, 100, 0.4);
      for (let i = 0; i < 8; i++) spawnParticles(e.x, e.y, i % 2 ? "#7fe9ff" : "#e9ddff", 1, 220);
      sfx.riftWarp();
    } else if (e.type === "riftWarp") { // วาร์ป: ปาดรอยฉีกตามแนวทางที่ผ่าน + รอยแยกที่จุดออกและจุดเข้า
      const dx = e.x2 - e.x1, dy = e.y2 - e.y1, dist = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx);
      tears.push({ slash: true, x: e.x1, y: e.y1, ang, reach: dist, arc: 0, seed: Math.random() * 1000, t0: performance.now(), life: 700 });
      addTear(e.x1, e.y1, Math.random() * Math.PI, 120, 0.55);
      addTear(e.x2, e.y2, Math.random() * Math.PI, 140, 0.65);
      addRing(e.x1, e.y1, 80, 0.35); addRing(e.x2, e.y2, 110, 0.45);
      for (let i = 0; i < 12; i++) { spawnParticles(e.x1, e.y1, i % 2 ? "#9b6bff" : "#e9ddff", 1, 260); spawnParticles(e.x2, e.y2, i % 2 ? "#7fe9ff" : "#e9ddff", 1, 320); }
      shake = Math.max(shake, 6);
      screenFlash = Math.max(screenFlash || 0, 0.1);
      sfx.riftWarp();
    } else if (e.type === "riftDash") { // แดชแต่ละรอบ: เส้นพุ่ง + ป้ายบอกเหตุผล (หลบ/ถอย/พุ่งเข้าหา/วาร์ป) + นับรอบ
      const dx = e.x2 - e.x1, dy = e.y2 - e.y1, ang = Math.atan2(dy, dx), dist = Math.hypot(dx, dy);
      tears.push({ streak: true, x: e.x2, y: e.y2, ang, len: Math.max(120, dist), seed: Math.random() * 1000, t0: performance.now(), life: 320 });
      const label = { dodge: "หลบ!", retreat: "ถอย!", approach: "พุ่งเข้า!", warp: "วาร์ป!" }[e.kind] || "";
      floaters.push({ x: e.x1, y: e.y1 - 56, text: label + " " + e.n + "/3", life: 0.7, color: e.kind === "warp" ? "#d9c7ff" : e.kind === "dodge" ? "#7fe9ff" : e.kind === "retreat" ? "#aaffe3" : "#ffd9a8", size: 24 });
      sfx.dash();
    } else if (e.type === "riftAfter") { // ภาพติดตาระหว่างแดช
      spawnParticles(e.x, e.y, "#b99cff", 2, 40);
      addRing(e.x, e.y, 36, 0.22);
    } else if (e.type === "phaseDodge") { // ไม่โดนดาเมจตอนอยู่ในเฟสมิติ
      floaters.push({ x: e.x, y: e.y - 50, text: "ทะลุมิติ", life: 0.6, color: "#7fe9ff", size: 20 });
      spawnParticles(e.x, e.y, "#7fe9ff", 6, 200);
    } else if (e.type === "timeBreak") { // เวลาที่ถูกเร่ง/ชะลอ/ตัด ถูกฉีกทิ้ง
      addRing(e.x, e.y, 150, 0.5);
      for (let i = 0; i < 14; i++) spawnParticles(e.x, e.y, i % 2 ? "#e9ddff" : "#9b6bff", 1, 260);
      floaters.push({ x: e.x, y: e.y - 70, text: "เวลาแตกสลาย!", life: 1.0, color: "#d9c7ff", size: 28 });
      shake = Math.max(shake, 6);
    } else if (e.type === "yaminAppear") { // Yamin ปรากฏจากรอยแยก
      screenFlash = Math.max(screenFlash || 0, 0.08);
      floaters.push({ x: e.x, y: e.y - 92, text: "Yamin — อดีตคนรักที่ไม่มีวันสมหวัง", life: 1.5, color: e.color || "#7dffd0", size: 22 });
      if (e.text) floaters.push({ x: e.x, y: e.y - 62, text: "“" + e.text + "”", life: 2.0, color: "#c8ffec", size: 24 });
      for (let i = 0; i < 16; i++) spawnParticles(e.x, e.y, i % 2 ? "#7dffd0" : "#ffffff", 1, 160);
      sfx.yamin();
    } else if (e.type === "sealCast") {
      addRing(e.x, e.y, 110, 0.5);
      if (e.text) floaters.push({ x: e.x, y: e.y - 46, text: e.text, life: 0.9, color: "#aaffe3", size: 30 });
    } else if (e.type === "sealHit") { // กล่องผนึกถึงเป้า (ล็อกสกิล) หรือกลับมาถึง FuNx
      if (e.absorb) {
        spawnParticles(e.x, e.y, e.color || "#7dffd0", 10, 160);
      } else {
        addRing(e.x, e.y, 90, 0.4);
        spawnParticles(e.x, e.y, "#ffffff", 8, 260);
        spawnParticles(e.x, e.y, e.color || "#7dffd0", 16, 320);
        floaters.push({ x: e.x, y: e.y - 44, text: "🔒 ผนึกสกิล!", life: 0.9, color: "#aaffe3", size: 26 });
        sfx.sealLock();
        shake = Math.max(shake, 5);
        if (e.tx !== undefined) for (let i = 1; i <= 6; i++) spawnParticles(e.x + ((e.tx - e.x) * i) / 7, e.y + ((e.ty - e.y) * i) / 7, "#6bff9e", 1, 40); // สายใยฟื้นเลือดกลับไปหา FuNx
      }
    } else if (e.type === "yaminGuard") { // Yamin โผล่มารับดาเมจแทน FuNx ครั้งสุดท้าย แล้วถูกลบไปจริงๆ
      screenFlash = Math.max(screenFlash || 0, 0.35);
      shake = Math.max(shake, 14);
      addRing(e.x, e.y, 260, 0.7); addRing(e.x, e.y, 180, 0.5);
      tears.push({ circle: true, x: e.x, y: e.y, len: 150, t0: performance.now(), life: 900 });
      addTear(e.sx, e.sy, Math.random() * Math.PI, 160, 0.9);
      for (let i = 0; i < 30; i++) spawnParticles(e.x, e.y, i % 3 ? "#7dffd0" : "#ffffff", 1, 380);
      floaters.push({ x: e.x, y: e.y - 96, text: "Yamin ปกป้อง!", life: 1.6, color: e.color || "#7dffd0", size: 30 });
      if (e.text) floaters.push({ x: e.sx, y: e.sy - 64, text: "“" + e.text + "”", life: 2.0, color: "#c8ffec", size: 24 });
      sfx.yamin(); sfx.riftSlash();
    } else if (e.type === "sealedStrike") { // วาร์ปฟันศัตรูที่ถูกผนึกสกิลอยู่ (คอมโบกับ Yamin)
      floaters.push({ x: e.x, y: e.y - 60, text: "คอมโบผนึก ×1.5!", life: 0.9, color: "#aaffe3", size: 26 });
      spawnParticles(e.x, e.y, "#7dffd0", 12, 320);
    } else if (e.type === "yaminFade") { // Yamin ถูกลบหายไปอีกครั้ง
      for (let i = 0; i < (e.last ? 40 : 22); i++) spawnParticles(e.x, e.y, i % 3 ? "#c8ffec" : "#3fe0b0", 1, e.last ? 240 : 140);
      if (e.text) floaters.push({ x: e.x, y: e.y - 54, text: e.text, life: 1.4, color: "#bff5e2", size: 20 });
    } else if (e.type === "summon") {
      screenFlash = 0.1;
      floaters.push({ x: e.x, y: e.y - 62, text: "เรียก " + e.name + "!", life: 1.0, color: e.color || "#ffd65a", size: 28 });
      sfx.dash();
    } else if (e.type === "slashFx") {
      const key = Object.keys(CHARACTERS).find((k) => CHARACTERS[k] === e.owner.def);
      const rm = !!e.owner.def.fxStyle;
      const ilNm = (e.owner.def && e.owner.def.name) || "", ill = !!e.owner.isEnemy && /Vindicator|Ravager/.test(ilNm), ilHeavy = /Ravager/.test(ilNm);
      if (ill) { // ฟันขวาน/ทุบของ Illager: ประกายตามคมขวาน + (Ravager) ทุบพื้นแตก ฝุ่นฟุ้ง คลื่นกระแทก
        const tx = e.x + Math.cos(e.ang) * e.reach * 0.8, ty = e.y + Math.sin(e.ang) * e.reach * 0.8;
        illSparks(tx, ty, "#ffd2b8", ilHeavy ? 18 : 10, ilHeavy ? 520 : 400, { ang: e.ang, spread: 0.9, life: 0.35, size: 3 });
        illSparks(tx, ty, "#ff4a3a", 8, 300, { ang: e.ang, spread: 1.2, life: 0.4, size: 2.4 });
        if (ilHeavy) {
          illRing(tx, ty, e.reach * 0.9, "255,120,80", 0.45, 7, { flat: 0.65 });
          illCrack(tx, ty + 6, e.reach * 0.85, 1.3, "255,130,90");
          illDust(tx, ty + 6, 9, 170);
        }
      }
      slashFxList.push({ ill, heavy: ilHeavy, x: e.x, y: e.y, ang: e.ang, arc: e.arc, reach: e.reach, color: e.color, owner: e.owner, img: key && fxImages[key] ? fxImages[key][e.fx] || null : null, t: 0, rm, fx: e.fx, life: rm ? (e.fx === "split" ? 0.6 : e.fx === "vertical" ? 0.55 : e.fx === "counter" ? 0.3 : 0.38) : 0.28 });
      if (rm) rmSlashSparks(e);
      shake = Math.max(shake, e.arc >= 360 ? 10 : 6);
      sfx.slash();
    } else if (e.type === "ego") {
      screenFlash = 0.3;
      shake = Math.max(shake, 14);
      spawnParticles(e.x, e.y, "#ff2a40", 40, 420);
      floaters.push({ x: e.x, y: e.y - 70, text: "E.G.O. ปรากฏ!", life: 1.6, color: "#ff3b4f", size: 38 });
      for (let i = 0; i < 3; i++) rmImpacts.push({ kind: "ring", x: e.x, y: e.y, ang: 0, t: -i * 0.14, life: 0.8, power: 2.2 });
      spawnParticles(e.x, e.y, "#ffffff", 18, 520);
    } else if (e.type === "evade") {
      floaters.push({ x: e.x, y: e.y - 60, text: "หลบ!", life: 0.7, color: "#9fe8ff", size: 26 });
    } else if (e.type === "block") {
      floaters.push({ x: e.x, y: e.y - 48, text: "ป้องกัน!", life: 0.7, color: "#c3c9dc", size: 24 });
    } else if (e.type === "bleed") {
      if (e.kind === "wither") {
        spawnParticles(e.x, e.y, "#f4f6fb", 10, 160);
        floaters.push({ x: e.x, y: e.y - 56, text: "Wither!", life: 0.8, color: "#ffffff", size: 24 });
      } else {
        spawnParticles(e.x, e.y, "#b0001c", 8, 160);
        floaters.push({ x: e.x, y: e.y - 56, text: "เลือดไหล!", life: 0.8, color: "#ff5468", size: 24 });
      }
    } else if (e.type === "explosion") {
      // ระเบิดกะโหลก Wither: โทนขาว (ฝุ่นกระดูก + วงแหวนขาว) ลูกใหญ่ (blue = ลูกใหญ่) แรงกว่า
      spawnParticles(e.x, e.y, "#ffffff", e.blue ? 24 : 12, e.blue ? 400 : 260);
      spawnParticles(e.x, e.y, "#b9bfd0", e.blue ? 14 : 7, e.blue ? 300 : 200);
      witherRings.push({ x: e.x, y: e.y, r: e.r || 90, t: 0, life: e.blue ? 0.55 : 0.4, blue: !!e.blue });
      shake = Math.max(shake, e.blue ? 10 : 4);
    } else if (e.type === "armorBlock") {
      spawnParticles(e.x, e.y, "#ffffff", 5, 220);
      floaters.push({ x: e.x, y: e.y - 30, text: "กัน!", life: 0.5, color: "#ffffff", size: 20 });
    } else if (e.type === "witherArmor") {
      screenFlash = 0.35;
      shake = Math.max(shake, 16);
      spawnParticles(e.x, e.y, "#ffffff", 44, 480);
      spawnParticles(e.x, e.y, "#b9bfd0", 26, 340);
      witherRings.push({ x: e.x, y: e.y, r: e.r || 300, t: 0, life: 0.8, blue: true, big: true });
      witherRings.push({ x: e.x, y: e.y, r: (e.r || 300) * 0.6, t: -0.12, life: 0.7, blue: false, big: true });
      floaters.push({ x: e.x, y: e.y - 80, text: "เกราะ Wither!", life: 1.6, color: "#ffffff", size: 36 });
    } else if (e.type === "spikeHit") {
      spawnParticles(e.x, e.y, "#d5dcea", 8, 300);
      spawnParticles(e.x, e.y, "#ff4a4a", 6, 240);
      rmImpacts.push({ kind: "burst", x: e.x, y: e.y, ang: e.ang, t: 0, life: 0.28, power: 0.8, seed: Math.random() * 1000, white: true });
      shake = Math.max(shake, 5);
    } else if (e.type === "plungerStick") {
      spawnParticles(e.x, e.y, "#d63a2f", 10, 220);
      floaters.push({ x: e.x, y: e.y - 56, text: "ติดหนึบ!", life: 0.8, color: "#ff6a5f", size: 24 });
    } else if (e.type === "retaliate") {
      floaters.push({ x: e.x, y: e.y - 60, text: "Retaliate!", life: 0.8, color: "#ff6a7a", size: 26 });
      rmImpacts.push({ kind: "ring", x: e.x, y: e.y, ang: 0, t: 0, life: 0.35, power: 0.9 });
      screenFlash = Math.max(screenFlash, 0.08);
    } else if (e.type === "strength") {
      floaters.push({ x: e.x, y: e.y - 56, text: "Strength ×" + e.stacks, life: 0.9, color: "#ffb35a", size: 24 });
      spawnParticles(e.x, e.y, "#ffb35a", 14, 200);
      rmImpacts.push({ kind: "ring", x: e.x, y: e.y, ang: 0, t: 0, life: 0.4, power: 0.8 });
    } else if (e.type === "redMistStack") {
      floaters.push({ x: e.x, y: e.y - 74, text: "Red Mist ×" + e.stacks, life: 1.1, color: "#ff3b4f", size: 28 });
      spawnParticles(e.x, e.y, "#ff2a40", 26, 360);
      rmImpacts.push({ kind: "ring", x: e.x, y: e.y, ang: 0, t: 0, life: 0.6, power: 1.3 });
      shake = Math.max(shake, 8);
    } else if (e.type === "impact") {
      rmAddImpact(e);
    } else if (e.type === "analyze") {
      rmReads = rmReads.filter((r) => !(r.owner === e.owner && r.fighter === e.fighter));
      rmReads.push({ fighter: e.fighter, owner: e.owner, name: e.name, kind: e.kind, certain: e.certain, next: !!e.next, t: 0, life: e.certain ? 0.9 : 1.2 });
    } else if (e.type === "rmPick") {
      const f = e.fighter;
      const tag = e.why === "finish" ? "ปิดฉาก" : e.why === "counter" ? "ตอบโต้" : "ดาเมจสูงสุด";
      floaters.push({ x: f.x, y: f.y - f.r - 30, text: tag + ": " + e.name, life: 1.0, color: e.why === "finish" ? "#ffd35a" : e.why === "counter" ? "#7fe9ff" : "#ff7385", size: 20 });
    } else if (e.type === "cdBreak") {
      floaters.push({ x: e.x, y: e.y - 70, text: "สกิลถูกบั่นทอน!", life: 1.0, color: "#ff9aa6", size: 26 });
    } else if (e.type === "hoop") {
      hoopFlash = e.scored ? 0.6 : 0;
      if (e.scored) {
        screenFlash = e.three ? 0.12 : 0.05;
        shake = Math.max(shake, e.three ? 9 : 4);
        spawnParticles(e.x, e.y + 20, "#ff8a1f", e.three ? 26 : 14, 320);
      }
      floaters.push({ x: e.x, y: e.y + 60, text: e.scored ? (e.three ? "ลง! 3 แต้ม!" : e.dunk === "dunk" ? "DUNK! 2 แต้ม" : "ลง! 2 แต้ม") : "ชนห่วง!", life: 1.1, color: e.scored ? "#ffb347" : "#b8c0d8", size: e.scored ? 34 : 26 });
    } else if (e.type === "rim") {
      spawnParticles(e.x, e.y, "#ff6a2a", 8, 220);
      shake = Math.max(shake, 3);
      sfx.deflect();
    } else if (e.type === "dunk") {
      spawnParticles(e.x, e.y + 10, "#ffd27a", e.style === "dunk" ? 22 : 10, 300);
      shake = Math.max(shake, e.style === "dunk" ? 8 : 3);
      floaters.push({ x: e.x, y: e.y + 100, text: e.style === "dunk" ? "แดงก!" : "เลย์อัพ!", life: 0.9, color: "#ffb347", size: 30 });
    } else if (e.type === "floorBall") {
      spawnParticles(e.x, e.y + 10, "#c9b79c", 3, 90);
      sfx.kick();
    } else if (e.type === "guestStrike") {
      spawnParticles(e.x, e.y, e.color || "#fff", 22, 320);
      shake = Math.max(shake, 7);
      floaters.push({ x: e.x, y: e.y - 40, text: e.silence ? "ใบ้สกิล!" : e.slow ? "ช้าลง!" : "โจมตี!", life: 0.9, color: e.color || "#fff", size: 26 });
    } else if (e.type === "airborne") {
      spawnParticles(e.x, e.y, "#ffffff", 10, 200);
      floaters.push({ x: e.x, y: e.y - 56, text: "ลอย!", life: 0.8, color: "#ffffff", size: 26 });
    } else if (e.type === "duelCharge") {
      screenFlash = 0.15;
      floaters.push({ x: e.x, y: e.y - 62, text: "Gentleman's Duel!", life: 1.2, color: "#ffd65a", size: 30 });
      sfx.dash();
    } else if (e.type === "duel") {
      spawnParticles(e.x, e.y, "#ffd65a", 26, 340);
      shake = Math.max(shake, 8);
    } else if (e.type === "four") {
      floaters.push({ x: e.x, y: e.y - 64, text: "4! ดาเมจ +" + e.bonus, life: 1.1, color: "#ff8f5a", size: 26 });
      spawnParticles(e.x, e.y, "#ff5a5f", 10, 240);
    } else if (e.type === "hamsterDrop") {
      floaters.push({ x: e.x, y: e.y - 40, text: "แฮมสเตอร์หลุด!", life: 1.0, color: "#ffb0c8", size: 22 });
      spawnParticles(e.x, e.y, "#ffd0e0", 10, 220);
    } else if (e.type === "hamsterBump") {
      spawnParticles(e.x, e.y, "#ffd0e0", 8, 200);
      shake = Math.max(shake, 3);
    } else if (e.type === "squeeze") {
      spawnParticles(e.x, e.y, "#ffd0e0", 5, 140);
    } else if (e.type === "heal") {
      floaters.push({ x: e.x, y: e.y - 50, text: "+" + e.amount, life: 0.8, color: "#6bff9e", size: 24 });
    } else if (e.type === "adStack") {
      floaters.push({ x: e.x, y: e.y - 56, text: "พลังโจมตี +" + e.stacks, life: 1.1, color: "#ffb35a", size: 26 });
    } else if (e.type === "bounce") {
      spawnParticles(e.x, e.y, "#ffffff", 8, 200);
    } else if (e.type === "rewind") {
      screenFlash = 0.35;
      sfx.rewind();
    } else if (e.type === "death") {
      // ตายกลางแมตช์: แตกเป็นเศษภาพ (คนที่เหลือสู้ต่อ)
      const f = e.fighter;
      if (f.exploded) { // Creeper ระเบิดตัวเองไปแล้ว: ไม่ต้องล้ม (เอฟเฟกต์ระเบิดวาดตอน event explosion)
        // ไม่มีท่าตาย
      } else if (f.def.mcDeath) { // ตัวละคร Minecraft: ล้มตะแคง 90° เรืองแดง ค้างแล้วหายเป็นควัน (ไม่แตกเป็นเศษ)
        deathAnims.push({ snap: { x: f.x, y: f.y, r: f.r, vy: 0, facing: f.facing, frame: "idle", form: f.form, skin: f.skin, def: f.def, hitFlash: 0 }, key: charKey(f.def), t: 0, side: f.facing >= 0 ? 1 : -1 });
        sfx.hit();
        if (!f.isEnemy) shake = Math.max(shake, 8);
      } else {
        spawnParticles(f.x, f.y, f.def.color, 40, 420);
        spawnShards(f, charKey(f.def));
        shake = Math.max(shake, 12);
        sfx.breakdown();
      }
      onMidDeath(e);
    } else if (e.type === "ko") {
      onMatchEnd(e);
      shake = 16;
      sfx.musicStop(1.0);
      sfx.ko();
      if (battle.winner === "draw") sfx.draw();
      else sfx.win();
    }
  }
}

function updateEffects(dt) {
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
  }
  particles = particles.filter((p) => p.life > 0);
  for (const s of shards) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 520 * dt; // แรงโน้มถ่วงเบาๆ ให้เศษร่วง
    s.vx *= 0.995;
    s.rot += s.vr * dt;
    s.life -= dt;
  }
  shards = shards.filter((s) => s.life > 0);
  for (const f of floaters) {
    f.y -= 40 * dt;
    f.life -= dt;
  }
  floaters = floaters.filter((f) => f.life > 0);
  for (const s of speeches) { s.t -= dt; if (s.who && s.who.hp > 0 && !s.who.escaped) { s.x = s.who.x; s.y = s.who.y; } }
  speeches = speeches.filter((s) => s.t > 0);
  shake = Math.max(0, shake - 40 * dt);
  screenFlash = Math.max(0, screenFlash - dt * 1.5);
  // ภาพติดตาสีแดงตามคนที่กำลังตัดเวลา
  if (battle && battle.eraser && Math.random() < 0.8) {
    spawnParticles(battle.eraser.x, battle.eraser.y, "#ff2a55", 1, 60);
  }

  // เร่งเวลา: ทิ้งภาพติดตาสีเหลืองตามหลัง Johan
  for (const g of ghosts) g.life -= dt;
  ghosts = ghosts.filter((g) => g.life > 0);
  // เอฟเฟกต์ Isagi: วงคลื่น/เส้นความเร็ว, รอยบอลที่ถูกเตะ, ความมืดฟ้ารอบสนามตอน Meta Vision
  if (waveBanner) { waveBanner.t -= dt; if (waveBanner.t <= 0) waveBanner = null; }
  if (blastQueue.length) { // ระเบิดที่รอคิว (กำแพงแตกไล่เป็นระลอก) จำกัดไม่เกิน 6 จุด/เฟรม กันแลค
    let fired = 0;
    for (const q of blastQueue) { q.t += dt; if (q.t >= 0 && !q.done && fired < 6) { q.done = true; fired++; blastFx(q.x, q.y, q.s); } }
    blastQueue = blastQueue.filter((q) => !q.done);
  }
  for (const m of metaFx) m.t += dt;
  metaFx = metaFx.filter((m) => m.t < m.life);
  for (const bt of ballTrail) bt.life -= dt;
  ballTrail = ballTrail.filter((bt) => bt.life > 0);
  let metaOn = false;
  if (battle) {
    ballTrailAcc += dt;
    for (const b of battle.balls) {
      if (b.hot && Math.hypot(b.vx, b.vy) > 60 && ballTrailAcc >= 0.02) ballTrail.push({ x: b.x, y: b.y, r: b.r, life: b.meta ? 0.35 : 0.24, max: b.meta ? 0.35 : 0.24, meta: !!b.meta });
    }
    if (ballTrailAcc >= 0.02) ballTrailAcc = 0;
    for (const f of battle.fighters) {
      if (f.hp > 0 && f.cast && f.cast.sk.type === "metavision") {
        metaOn = true;
        // เลือดน้อย = โหมดตื่นตัว: ประกายทองไหลรอบตัวมากขึ้น (คูลดาวน์เดินเร็วขึ้นตามเลือดที่หาย)
        const lost = 1 - Math.max(0, f.hp) / f.maxHp;
        if (Math.random() < 0.5 + lost * 0.8) {
          const a = Math.random() * Math.PI * 2;
          const rr = f.r * (0.9 + Math.random() * 0.5);
          particles.push({ x: f.x + Math.cos(a) * rr, y: f.y + Math.sin(a) * rr, vx: Math.cos(a) * 30, vy: -60 - Math.random() * 70, life: 0.5 + Math.random() * 0.4, color: lost > 0.55 && Math.random() < lost ? "#ffd65a" : "#8fe0ff" });
        }
      }
    }
  }
  metaDim = Math.max(0, Math.min(1, metaDim + (metaOn ? 3 : -2.5) * dt));
  if (battle) {
    for (const f of battle.fighters) { // เหนื่อย: เหงื่อกระเซ็นรอบตัว ยิ่งเหนื่อยยิ่งถี่
      const fat = fatigueOf(f);
      if (f.hp > 0 && fat > 0 && Math.random() < (0.08 + fat * 0.3) * dt * 60 * 0.5) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
        particles.push({ x: f.x + Math.cos(a) * f.r * 0.8, y: f.y - f.r * 0.6, vx: Math.cos(a) * 50, vy: Math.sin(a) * 60 - 20, life: 0.5, color: "#9fd8ff" });
      }
    }
  }
  if (battle) { // Ravager พุ่งชน: ฝุ่นตลบตามรอยเท้า + ประกายเส้นความเร็วด้านหลัง + หินเล็กๆ กระเด็น
    for (const f of battle.fighters) {
      if (f.hp <= 0 || !f.isEnemy || !f.cast || f.cast.sk.type !== "dash" || !/Ravager/.test((f.def && f.def.name) || "")) continue;
      if (Math.random() < 0.75) {
        const ba = Math.atan2(f.vy || 0, f.vx || 0) + Math.PI, fx = f.x + Math.cos(ba) * f.r * 0.5, fy = f.y + f.r * 0.8;
        illDust(fx, fy, 1, 60);
        illSparks(f.x + Math.cos(ba) * f.r * 0.8, f.y + Math.sin(ba) * f.r * 0.8, "#ffb089", 1, 420, { ang: ba, spread: 0.25, life: 0.25, size: 3 });
        if (Math.random() < 0.3) illSparks(fx, fy, "#9a8a6a", 1, 180, { ang: -Math.PI / 2, spread: 1.0, g: 500, life: 0.45, size: 2.6, streak: false });
      }
    }
  }
  if (battle) {
    ghostAcc += dt;
    for (const f of battle.fighters) {
      if (f.hp > 0 && f.def.fxStyle) { // Red Mist: ภาพติดตาแดงตอนพุ่ง + ประกายไฟลอยขึ้นตอน E.G.O.
        if (f.cast && f.cast.sk.type === "dash" && ghostAcc >= 0.035) ghosts.push({ key: charKey(f.def), x: f.x, y: f.y, r: f.r, vy: f.vy, facing: f.facing, frame: f.frame, life: 0.3, tint: "red" });
        if (f.ego && Math.random() < 0.5) particles.push({ x: f.x + (Math.random() - 0.5) * f.r * 1.6, y: f.y + f.r * 0.5, vx: (Math.random() - 0.5) * 30, vy: -70 - Math.random() * 80, life: 0.5 + Math.random() * 0.3, color: Math.random() < 0.3 ? "#ffffff" : "#ff2a40", size: 3 + Math.random() * 3 });
      }
      if (f.hp > 0 && f.cast && f.cast.sk.zigzag && ghostAcc >= 0.035) { // Lightning Rush: ภาพติดตาสีฟ้า + สายฟ้าล้อมตัว
        ghosts.push({ key: charKey(f.def), x: f.x, y: f.y, r: f.r, vy: f.vy, facing: f.facing, frame: f.frame, form: f.form, life: 0.3, tint: "blue" });
        const a = Math.random() * Math.PI * 2;
        addBolt(f.x, f.y, f.x + Math.cos(a) * f.r * 1.8, f.y + Math.sin(a) * f.r * 1.8, 2, 0.12, 5);
      }
      if (f.hp > 0 && f.form === "glitchmobile" && ghostAcc >= 0.035 && Math.hypot(f.vx, f.vy) > 150) { // เร่งเวลาตลอด: ภาพติดตาสีฟ้าตามตัว
        ghosts.push({ key: charKey(f.def), x: f.x, y: f.y, r: f.r, vy: f.vy, facing: f.facing, frame: f.frame, form: f.form, life: 0.22, tint: "blue" });
      }
      if (f.hp > 0 && f.cast && f.cast.sk.type === "timeaccel") {
        if (ghostAcc >= 0.035) {
          ghosts.push({ key: charKey(f.def), x: f.x, y: f.y, r: f.r, vy: f.vy, facing: f.facing, frame: f.frame, life: 0.3 });
        }
        if (Math.random() < 0.6) spawnParticles(f.x, f.y, "#ffb020", 1, 90);
      }
      // ชะลอเวลา: ตัวที่ถูกชะลอมีฝุ่นสีเขียวน้ำเงินลอยช้าๆ
      if (battle.slower && f !== battle.slower && f.hp > 0 && battle.timeScaleOf(f) < 0.95 && Math.random() < 0.3) {
        spawnParticles(f.x, f.y, "#45e0c0", 1, 40);
      }
    }
    if (ghostAcc >= 0.035) ghostAcc = 0;
  }

  // แถบเลือดสีขาวที่ค่อยๆ ไหลตามหลังเลือดจริง
  if (battle) {
    for (const f of battle.fighters) {
      if (f.trailHp === undefined) f.trailHp = f.hp;
      if (f.trailHp < f.hp) f.trailHp = f.hp; // เลือดเพิ่ม (ย้อนเวลา) ให้แถบตามทัน
      if (f.trailHp > f.hp) f.trailHp = Math.max(f.hp, f.trailHp - f.maxHp * 0.35 * dt);
    }
  }
}

// ---------- วาด ----------
// ---------- ป้อม Raid (แผนที่ใหญ่ + กล้องตามผู้เล่น): วาดพื้น/กำแพง/ประตูลงแคนวาสใหญ่ครั้งเดียวแล้วตัดเฉพาะส่วนที่กล้องเห็น ----------
let cam = { x: 0, y: 0, on: false, mode: "auto", zoom: 1 }; // mode: "auto" (ตามกลุ่ม) | "free" (เลื่อนเอง) | เลข = โฟกัสผู้เล่นคนนั้น (idx)
const camKeys = {};
let camChips = [];
let raidArt = null; // { map, cv, torches }
let roomFlash = []; // ห้องที่เพิ่งมีศัตรูโผล่: แสงแดงวาบ {room, t}
function camSnap() {
  cam.on = !!(battle && battle.map);
  cam.mode = "auto";
  cam.zoom = 1;
  if (cam.on) camUpdate(1);
}
function camUpdate(k) {
  const m = battle.map, VW = W / cam.zoom, VH = H / cam.zoom; // พื้นที่โลกที่เห็นบนจอ (ซูมออก = เห็นกว้างขึ้น)
  const clampCam = () => { cam.x = Math.max(0, Math.min(m.w - VW, cam.x)); cam.y = Math.max(0, Math.min(m.h - VH, cam.y)); };
  const kx = (camKeys.ArrowRight || camKeys.KeyD ? 1 : 0) - (camKeys.ArrowLeft || camKeys.KeyA ? 1 : 0); // ใช้ e.code (ตำแหน่งปุ่ม) ไม่ใช้ e.key เพราะแป้นพิมพ์ไทยจะได้ตัวอักษรไทยแทน
  const ky = (camKeys.ArrowDown || camKeys.KeyS ? 1 : 0) - (camKeys.ArrowUp || camKeys.KeyW ? 1 : 0);
  if (kx || ky) { cam.mode = "free"; cam.x += (kx * 11) / cam.zoom; cam.y += (ky * 11) / cam.zoom; clampCam(); return; } // ลูกศร/WASD = เลื่อนกล้องเอง
  if (cam.mode === "free") { clampCam(); return; }
  const hs = battle.fighters.filter((f) => f.team === 0 && !f.ally && f.hp > 0);
  const toward = (px, py) => { cam.x += (Math.max(0, Math.min(m.w - VW, px - VW / 2)) - cam.x) * k; cam.y += (Math.max(0, Math.min(m.h - VH, py - VH / 2)) - cam.y) * k; };
  if (typeof cam.mode === "number") {
    const one = hs.filter((f) => f.idx === cam.mode);
    if (one.length) { toward(one[0].x, one[0].y); return; }
    cam.mode = "auto"; // คนที่โฟกัสตายแล้ว: กลับโหมดอัตโนมัติ
  }
  if (!hs.length) return;
  let sx = 0, sy = 0;
  for (const f of hs) { sx += f.x; sy += f.y; }
  sx /= hs.length; sy /= hs.length;
  if (hs.some((f) => Math.hypot(f.x - sx, f.y - sy) > Math.min(VW, VH) * 0.42)) { sx = hs[0].x; sy = hs[0].y; } // แยกกันไกลเกินจอ: ตามคนแรกที่ยังรอด
  toward(sx, sy);
}
function camZoomBy(f) { // ซูมโดยคงจุดกึ่งกลางจอไว้
  const cx = cam.x + W / cam.zoom / 2, cy = cam.y + H / cam.zoom / 2;
  cam.zoom = Math.max(0.4, Math.min(1.6, cam.zoom * f));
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
function buildRaidArt(map) {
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
    b.className = "up-card";
    b.innerHTML = '<span class="up-i">' + u.icon + '</span><span class="up-n">' + u.name + '</span><span class="up-d">' + u.desc + "</span>";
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

// ============================================================
//  รูปแบบตัวละคร: 1 = ต้นฉบับ (ภาพ PNG ในโค้ด)  2 = บอลกลมวาดด้วยโค้ด มีสัญลักษณ์เด่นประจำตัวละคร
// ============================================================
// ระบบสกิน: เลือกสกินได้ทีละช่องผู้เล่น (เก็บที่ sel.skin) เพิ่มสกินใหม่ = เพิ่มรายการใน SKINS
//   name = ชื่อในรายการ, kind = "sprite" (ใช้ภาพ PNG ของตัวละคร) | "ball" (วาดด้วยโค้ด)
//   ตัวละครจำกัดสกินเองได้ด้วย CHARACTERS[k].skins = ["sprite", ...]
const SKINS = {
  sprite: { name: "ต้นฉบับ", icon: "🖼️", kind: "sprite" },
  ball: { name: "บอลกลม", icon: "⚽", kind: "ball" },
};
const DEFAULT_SKIN = (() => { try { return localStorage.getItem("bb_style") === "ball" ? "ball" : "sprite"; } catch (e) { return "sprite"; } })();
// ค่าเริ่มต้นทุกตัวมีแค่สกิน "ต้นฉบับ"; ตัวที่มีสกินอื่นต้องระบุ skins ใน characters.js (ตอนนี้มีแค่ Warden ที่มีบอล)
const skinsOf = (key) => ((CHARACTERS[key] && CHARACTERS[key].skins) || ["sprite"]).filter((id) => SKINS[id]);
const fixSkin = (key, id) => (SKINS[id] && skinsOf(key).includes(id) ? id : skinsOf(key)[0] || "sprite");
const skinKind = (id) => (SKINS[id] || SKINS.sprite).kind;
// สกินของตัวละครที่กำลังสู้อยู่ (ใช้กับภาพติดตา/เศษ/เพื่อนที่ถูกเรียกมา ซึ่งไม่มี fighter ติดมาด้วย)
function skinForKey(key) {
  const f = battle && battle.fighters.find((x) => charKey(x.def) === key);
  return fixSkin(key, (f && f.skin) || DEFAULT_SKIN); // ตัวที่ไม่มีสกินบอล (เช่น เพื่อนที่ Solar เรียกมา) ใช้ภาพต้นฉบับเสมอ
}

function shade(hex, amt) { // amt -1..1: มืดลง..สว่างขึ้น
  const n = parseInt(hex.replace("#", ""), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return "rgb(" + c((n >> 16) & 255) + "," + c((n >> 8) & 255) + "," + c(n & 255) + ")";
}

// สัญลักษณ์เด่นของแต่ละตัว (พิกัดสมมติหันขวา ขนาดอิงรัศมี r): body = สีตัว, back = วาดหลังตัว, front = วาดทับตัว,
// eyes = "none" ไม่ใส่ตา หรือสีตา; ตัวที่ไม่ได้ลงทะเบียนจะเป็นบอลเปล่าๆ ใส่ตาอย่างเดียว
// ---------- สไตล์บอลของศัตรูโหมดคลื่น (หมวดซอมบี้ วาดด้วยโค้ดทั้งหมด) คีย์ = "<หมวด>_<role>" ----------
const ZOMBIE_STYLES = {
  zombie_walker: {
    eyes: "none",
    back(c, r, t) { // แขนยื่นไปข้างหน้า ส่ายเล็กน้อย
      c.fillStyle = "#6b9a4a"; c.strokeStyle = "#3f5f2b"; c.lineWidth = r * 0.06;
      for (const dy of [-0.18, 0.3]) {
        const sw = Math.sin(t * 3 + dy * 9) * r * 0.06;
        c.beginPath(); c.roundRect(r * 0.55, r * dy - r * 0.09 + sw, r * 0.85, r * 0.19, r * 0.09); c.fill(); c.stroke();
      }
    },
    front(c, r, t) {
      c.fillStyle = "#e9efd0"; c.beginPath(); c.ellipse(r * 0.2, -r * 0.14, r * 0.2, r * 0.25, 0, 0, Math.PI * 2); c.fill(); // ตาใหญ่ขุ่น
      c.fillStyle = "#b8332b"; c.beginPath(); c.arc(r * 0.26, -r * 0.1, r * 0.07, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#20301a"; c.beginPath(); c.ellipse(r * 0.62, -r * 0.1, r * 0.12, r * 0.14, 0, 0, Math.PI * 2); c.fill(); // ตาเล็กเว้าลึก
      c.strokeStyle = "#20301a"; c.lineWidth = r * 0.05; c.lineJoin = "round"; // ปากฉีกมีฟัน
      c.beginPath(); c.moveTo(r * 0.1, r * 0.3); for (let i = 0; i < 6; i++) c.lineTo(r * (0.1 + i * 0.12), r * (i % 2 ? 0.3 : 0.42)); c.stroke();
      c.strokeStyle = "rgba(40,60,30,0.8)"; c.lineWidth = r * 0.04; // รอยเย็บบนหน้าผาก
      c.beginPath(); c.moveTo(-r * 0.5, -r * 0.62); c.lineTo(-r * 0.1, -r * 0.7); c.stroke();
      for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-r * (0.45 - i * 0.14), -r * (0.7 - i * 0.03)); c.lineTo(-r * (0.45 - i * 0.14) + r * 0.03, -r * (0.55 - i * 0.03)); c.stroke(); }
      c.fillStyle = "rgba(60,30,25,0.55)"; c.fillRect(-r * 0.7, r * 0.1, r * 0.4, r * 0.25); // เสื้อขาด
    },
  },
  zombie_runner: {
    eyes: "none",
    back(c, r, t) { // เส้นลมตอนวิ่ง
      c.strokeStyle = "rgba(220,240,160,0.5)"; c.lineWidth = r * 0.07; c.lineCap = "round";
      for (let i = -1; i <= 1; i++) { const o = ((t * 4 + i) % 1) * r * 0.3; c.beginPath(); c.moveTo(-r * 1.05 - o, i * r * 0.4); c.lineTo(-r * 1.6 - o, i * r * 0.4); c.stroke(); }
    },
    front(c, r, t) {
      c.fillStyle = "#ff4a3a"; // ตาแดงหยีโกรธ
      for (const ex of [0.2, 0.62]) { c.beginPath(); c.moveTo(r * (ex - 0.14), -r * 0.2); c.lineTo(r * (ex + 0.14), -r * 0.08); c.lineTo(r * (ex - 0.08), -r * 0.02); c.closePath(); c.fill(); }
      c.fillStyle = "#1c2a14"; c.beginPath(); c.ellipse(r * 0.45, r * 0.3, r * 0.3, r * 0.17 + Math.sin(t * 20) * r * 0.03, 0, 0, Math.PI * 2); c.fill(); // ปากอ้ากว้าง
      c.fillStyle = "#f2f0d8"; for (let i = 0; i < 4; i++) c.fillRect(r * (0.22 + i * 0.1), r * 0.16, r * 0.06, r * 0.08);
    },
  },
  zombie_spitter: {
    eyes: "none",
    front(c, r, t) {
      c.fillStyle = "#e9f2c8"; c.beginPath(); c.arc(r * 0.25, -r * 0.14, r * 0.17, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#2a5b3a"; c.beginPath(); c.arc(r * 0.3, -r * 0.12, r * 0.07, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#e9f2c8"; c.beginPath(); c.arc(r * 0.66, -r * 0.1, r * 0.13, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#2a5b3a"; c.beginPath(); c.arc(r * 0.7, -r * 0.08, r * 0.06, 0, Math.PI * 2); c.fill();
      const pulse = 0.5 + 0.5 * Math.sin(t * 6); // ถุงกรดที่แก้มพองหายใจ + หยดกรดไหลจากปาก
      c.fillStyle = "rgba(150,255,80," + (0.55 + pulse * 0.3).toFixed(2) + ")";
      c.beginPath(); c.arc(-r * 0.3, r * 0.3, r * (0.2 + pulse * 0.05), 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(r * 0.15, r * 0.52, r * 0.1, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#1c3a22"; c.beginPath(); c.ellipse(r * 0.45, r * 0.32, r * 0.2, r * 0.12, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = "rgba(150,255,80,0.9)"; c.fillRect(r * 0.42, r * 0.38, r * 0.06, r * (0.2 + pulse * 0.15));
    },
  },
  zombie_brute: {
    eyes: "none",
    rim: "#24361a",
    back(c, r, t) { // แขนใหญ่ทั้งสองข้าง
      c.fillStyle = "#4e6e35"; c.strokeStyle = "#24361a"; c.lineWidth = r * 0.05;
      for (const dy of [-0.3, 0.45]) { c.beginPath(); c.roundRect(r * 0.5, r * dy - r * 0.16, r * 0.95, r * 0.32, r * 0.14); c.fill(); c.stroke(); }
    },
    front(c, r, t) {
      c.fillStyle = "#d9d3b0"; // หนามกระดูกที่หัว
      for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(r * i * 0.26 - r * 0.09, -r * 0.88); c.lineTo(r * i * 0.26, -r * 1.2 - Math.abs(i) * -r * 0.04); c.lineTo(r * i * 0.26 + r * 0.09, -r * 0.88); c.closePath(); c.fill(); }
      c.fillStyle = "#f4efd2"; c.beginPath(); c.ellipse(r * 0.38, -r * 0.14, r * 0.3, r * 0.3, 0, 0, Math.PI * 2); c.fill(); // ตาเดียวใหญ่
      c.fillStyle = "#c0261c"; c.beginPath(); c.arc(r * 0.45, -r * 0.1, r * 0.13, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#1c1208"; c.beginPath(); c.arc(r * 0.47, -r * 0.1, r * 0.06, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "#1c2a12"; c.lineWidth = r * 0.07; c.lineCap = "round"; // คิ้วขมวด + ปากเหยียด
      c.beginPath(); c.moveTo(r * 0.05, -r * 0.5); c.lineTo(r * 0.7, -r * 0.34); c.stroke();
      c.beginPath(); c.moveTo(-r * 0.1, r * 0.42); c.lineTo(r * 0.7, r * 0.38); c.stroke();
      c.fillStyle = "#f2f0d8"; for (let i = 0; i < 5; i++) c.fillRect(r * (0.02 + i * 0.14), r * 0.42, r * 0.07, r * 0.13);
      c.strokeStyle = "rgba(30,20,10,0.7)"; c.lineWidth = r * 0.04; // แผลเป็นข้ามตัว
      c.beginPath(); c.moveTo(-r * 0.6, -r * 0.1); c.lineTo(-r * 0.2, r * 0.3); c.stroke();
    },
  },
};

const BALL_STYLES = {
  ...ZOMBIE_STYLES,
  gunner: {
    front(c, r) {
      c.fillStyle = "#2b3350"; // หมวกแก๊ป
      c.beginPath(); c.arc(0, -r * 0.1, r * 0.98, Math.PI * 1.08, Math.PI * 1.92); c.closePath(); c.fill();
      c.fillRect(r * 0.2, -r * 0.62, r * 0.85, r * 0.16);
      c.fillStyle = "#3a4256"; c.fillRect(r * 0.55, r * 0.12, r * 0.8, r * 0.2); // ปืนพก
      c.fillRect(r * 0.55, r * 0.2, r * 0.2, r * 0.38);
      c.fillStyle = "#ffd54a"; c.fillRect(r * 1.3, r * 0.15, r * 0.1, r * 0.14);
    },
  },
  dasher: {
    back(c, r, t) {
      c.strokeStyle = "rgba(255,255,255,0.55)"; c.lineWidth = r * 0.07; c.lineCap = "round";
      for (let i = -1; i <= 1; i++) {
        const o = ((t * 3 + i) % 1) * r * 0.25;
        c.beginPath(); c.moveTo(-r * 1.05 - o, i * r * 0.42); c.lineTo(-r * 1.55 - o, i * r * 0.42); c.stroke();
      }
    },
    front(c, r, t) {
      c.fillStyle = "#fff"; // ผ้าคาดหัว + ชายปลิว
      c.fillRect(-r * 0.97, -r * 0.5, r * 1.94, r * 0.17);
      const w = Math.sin(t * 14) * r * 0.1;
      c.beginPath(); c.moveTo(-r * 0.95, -r * 0.46); c.lineTo(-r * 1.5, -r * 0.62 + w); c.lineTo(-r * 1.4, -r * 0.4 + w); c.closePath(); c.fill();
    },
  },
  singer: {
    front(c, r, t, o) {
      c.strokeStyle = "#2a2f45"; c.lineWidth = r * 0.12; c.lineCap = "round"; // หูฟัง
      c.beginPath(); c.arc(0, -r * 0.05, r * 0.98, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
      c.fillStyle = "#2a2f45";
      c.beginPath(); c.ellipse(-r * 0.95, -r * 0.1, r * 0.17, r * 0.3, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(r * 0.95, -r * 0.1, r * 0.17, r * 0.3, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#fff"; c.font = "700 " + Math.round(r * 0.6) + "px " + FONT; c.textAlign = "center"; c.textBaseline = "middle";
      c.save(); c.scale((o && o.facing) || 1, 1); c.fillText("♪", -r * 0.1 * ((o && o.facing) || 1), r * 0.55); c.restore();
    },
  },
  funxprime: { // FuNx (Prime): ผ้าพันคอม่วง + รอยแยกมิติเหนือหัว
    front(c, r, t) {
      c.fillStyle = "#7a4dff";
      c.fillRect(-r * 0.9, r * 0.38, r * 1.8, r * 0.2);
      c.beginPath(); c.moveTo(-r * 0.85, r * 0.5); c.lineTo(-r * 1.4, r * 0.4 + Math.sin(t * 9) * r * 0.1); c.lineTo(-r * 1.3, r * 0.65); c.closePath(); c.fill();
      c.strokeStyle = "#e9ddff"; c.lineWidth = r * 0.06;
      c.beginPath(); c.moveTo(-r * 0.05, -r * 0.92); c.lineTo(r * 0.08, -r * 0.7); c.lineTo(-r * 0.08, -r * 0.55); c.lineTo(r * 0.05, -r * 0.35); c.stroke();
    },
  },
  funx: {
    front(c, r, t) {
      c.fillStyle = "#d63a4a"; // ผ้าพันคอแดง
      c.fillRect(-r * 0.9, r * 0.38, r * 1.8, r * 0.2);
      c.beginPath(); c.moveTo(-r * 0.85, r * 0.5); c.lineTo(-r * 1.4, r * 0.4 + Math.sin(t * 9) * r * 0.1); c.lineTo(-r * 1.3, r * 0.65); c.closePath(); c.fill();
      clockIcon(c, -r * 0.05, -r * 0.62, r * 0.27, t);
    },
  },
  johan: {
    front(c, r, t) {
      hourglassIcon(c, 0, -r * 0.8, r * 0.22, t);
    },
  },
  isagi: {
    eyes: "#3fa8ff",
    front(c, r) {
      c.strokeStyle = "#3fa8ff"; c.lineWidth = r * 0.07; // วงตา Meta Vision
      c.beginPath(); c.arc(r * 0.45, -r * 0.12, r * 0.3, 0, Math.PI * 2); c.stroke();
      const bx = r * 0.55, by = r * 0.68, br = r * 0.3; // ลูกฟุตบอลข้างเท้า
      c.fillStyle = "#fff"; c.beginPath(); c.arc(bx, by, br, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#222"; c.beginPath();
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 0.4; c.lineTo(bx + Math.cos(a) * br * 0.5, by + Math.sin(a) * br * 0.5); }
      c.closePath(); c.fill();
    },
  },
  florentino: {
    eyes: "none", // ไม่มีตา
    // ดีไซน์ของเราเอง: สุภาพบุรุษนักดวล — ผ้าคลุมแดง กุหลาบที่อก ดาบเรเพียร์ กลีบกุหลาบลอยรอบตัว (อิงชุดสกิลในเกมนี้: ปักดอกไม้ / รำดาบ)
    back(c, r, t) {
      c.fillStyle = "#9c2236"; // ผ้าคลุมด้านหลัง พลิ้วเบาๆ
      const w = Math.sin(t * 3) * r * 0.08;
      c.beginPath(); c.moveTo(-r * 0.7, -r * 0.5); c.quadraticCurveTo(-r * 1.5 + w, r * 0.2, -r * 1.15 + w, r * 1.0);
      c.lineTo(-r * 0.2, r * 0.7); c.closePath(); c.fill();
      c.strokeStyle = "#e8c15a"; c.lineWidth = r * 0.04; c.stroke();
    },
    front(c, r, t, o) {
      t = t || 0; o = o || {};
      // ผมสีชมพู: ปอยผมปัดไปด้านหน้าบนหัว
      c.save(); c.beginPath(); c.arc(0, 0, r * 0.98, 0, Math.PI * 2); c.clip();
      c.fillStyle = "#ff7fb8";
      c.beginPath(); c.moveTo(-r * 1.1, -r * 0.1); c.quadraticCurveTo(-r * 0.9, -r * 1.1, r * 0.2, -r * 1.05);
      c.quadraticCurveTo(r * 0.9, -r * 0.95, r * 1.05, -r * 0.35); c.quadraticCurveTo(r * 0.45, -r * 0.7, r * 0.1, -r * 0.45);
      c.quadraticCurveTo(-r * 0.3, -r * 0.2, -r * 0.55, -r * 0.5); c.quadraticCurveTo(-r * 0.7, -r * 0.1, -r * 1.1, -r * 0.1); c.closePath(); c.fill();
      c.strokeStyle = "#ffc2dd"; c.lineWidth = r * 0.04; c.beginPath(); c.moveTo(-r * 0.4, -r * 0.85); c.quadraticCurveTo(r * 0.2, -r * 0.95, r * 0.7, -r * 0.55); c.stroke();
      c.restore();
      c.fillStyle = "#d63a4a"; // กุหลาบติดที่อก (ไม่มีหมวด)
      c.beginPath(); c.arc(r * 0.3, r * 0.5, r * 0.13, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#8f1f2e"; c.beginPath(); c.arc(r * 0.3, r * 0.5, r * 0.06, 0, Math.PI * 2); c.fill();
      // ปกเสื้อขาว
      c.fillStyle = "#f2eee8";
      c.beginPath(); c.moveTo(-r * 0.25, r * 0.62); c.lineTo(0, r * 0.95); c.lineTo(r * 0.25, r * 0.62); c.closePath(); c.fill();
      // ดาบเรเพียร์ ด้ามทอง (ฟันแทงเมื่อกำลังร่ายสกิล)
      c.save(); c.translate(r * 0.55, r * 0.5);
      c.rotate(o.casting ? -0.25 + Math.sin(t * 22) * 0.9 : -0.25); // ท่าปาดอก: ฟาดดาบเป็นวง
      c.strokeStyle = "#e8e8f0"; c.lineWidth = r * 0.05; c.lineCap = "round";
      c.beginPath(); c.moveTo(r * 0.12, 0); c.lineTo(r * 1.0, 0); c.stroke();
      c.strokeStyle = "#e8c15a"; c.lineWidth = r * 0.07;
      c.beginPath(); c.moveTo(r * 0.12, -r * 0.14); c.lineTo(r * 0.12, r * 0.14); c.stroke();
      c.restore();
      // ท่าปาดอก: เส้นปาดเป็นเสี้ยวพระจันทร์ + กลีบกุหลาบกระเด็นออกตามแนวปาด
      if (o.casting) {
        const ph = (t * 5) % 1;
        c.save(); c.globalAlpha = 0.85 * (1 - ph * 0.5);
        c.strokeStyle = "#ff9ac8"; c.lineCap = "round"; c.lineWidth = r * (0.22 - 0.12 * ph);
        c.beginPath(); c.arc(0, 0, r * (1.25 + ph * 0.45), -1.0 + ph * 0.3, 1.0 + ph * 0.3); c.stroke();
        c.strokeStyle = "#fff"; c.lineWidth = r * 0.05;
        c.beginPath(); c.arc(0, 0, r * (1.25 + ph * 0.45), -0.8 + ph * 0.3, 0.8 + ph * 0.3); c.stroke();
        c.fillStyle = "#d63a4a";
        for (let i = 0; i < 5; i++) {
          const a = -0.9 + i * 0.45 + ph * 0.3, d = r * (1.4 + ph * 0.7 + i * 0.05);
          c.beginPath(); c.ellipse(Math.cos(a) * d, Math.sin(a) * d, r * 0.1, r * 0.05, a, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
      // กลีบกุหลาบลอยรอบตัว
      c.fillStyle = "rgba(214,58,74,0.85)";
      for (let i = 0; i < 4; i++) {
        const a = t * 1.3 + i * 1.57, rr = r * (1.12 + 0.08 * Math.sin(t * 2 + i));
        c.save(); c.translate(Math.cos(a) * rr, Math.sin(a) * rr * 0.8); c.rotate(a * 2);
        c.beginPath(); c.ellipse(0, 0, r * 0.1, r * 0.05, 0, 0, Math.PI * 2); c.fill(); c.restore();
      }
    },
  },
  solar: {
    body: "#ffb82e",
    back(c, r, t) {
      c.fillStyle = "#ffe27a";
      for (let i = 0; i < 12; i++) {
        c.save(); c.rotate(t * 0.8 + (i * Math.PI) / 6);
        c.beginPath(); c.moveTo(r * 0.9, -r * 0.14); c.lineTo(r * 1.4, 0); c.lineTo(r * 0.9, r * 0.14); c.closePath(); c.fill();
        c.restore();
      }
    },
  },
  redmist: {
    body: "#3a0d14",
    eyes: "#ff2d3d",
    back(c, r, t) {
      for (let i = 0; i < 5; i++) {
        const a = t * 0.9 + i * 1.26;
        c.fillStyle = "rgba(220, 30, 50, 0.35)";
        c.beginPath(); c.arc(Math.cos(a) * r * 1.0, Math.sin(a) * r * 0.9, r * 0.32, 0, Math.PI * 2); c.fill();
      }
    },
    front(c, r) {
      c.fillStyle = "#c81e32"; // ปกเสื้อโค้ทแดง
      c.beginPath(); c.moveTo(-r * 0.45, r * 0.4); c.lineTo(0, r * 0.95); c.lineTo(r * 0.45, r * 0.4); c.lineTo(0, r * 0.55); c.closePath(); c.fill();
    },
  },
  warden: {
    // ลักษณะเด่นของ Warden: หัวมืดไม่มีตา มีปากโหวงขอบพิกเซลเรืองฟ้า, เขาบนหัวสองข้าง, กลางอกเป็นกลุ่มคริสตัล Sculk เรืองแสงบนซี่โครงเขียวเข้ม,
    // แผงข้างลำตัวมีลายเขียว  (เขา = หนวด Sculk โค้งบนหัวเหมือนต้นฉบับ)
    body: "#0d2532",
    rim: "#2de0d0",
    eyes: "none",
    back(c, r, t, o) {
      const hornT = (o && o.horn) || 0; // >0 = เพิ่งได้ยินเสียง เขากระตุกเอนไปทางเสียง
      // เขา (horn) บนหัวสองข้าง: ไม้เลื้อย Sculk พิกเซลโค้งชี้ขึ้น-ออก มีกิ่งแยก ปลายสว่าง
      const lerp = (a, b, k) => Math.round(a + (b - a) * k);
      for (const sx of [-1, 1]) {
        const sway = Math.sin(t * 2.4 + sx) * r * 0.1 + hornT * r * (0.32 + 0.12 * Math.sin(t * 38 + sx * 2)); // แกว่งเบาๆ + กระตุกไปข้างหน้าเมื่อได้ยิน
        const pos = (k) => [sx * r * (0.5 + 0.85 * k - 0.15 * k * k) + sway * k * k * 2.2, -r * (0.9 + 0.62 * k - 0.1 * k * k)];
        const N = 9;
        for (let i = 0; i <= N; i++) {
          const k = i / N, [x, y] = pos(k);
          const sz = r * (0.28 - 0.12 * k);
          c.fillStyle = "rgb(" + lerp(18, 80, k) + "," + lerp(84, 214, k) + "," + lerp(96, 206, k) + ")";
          c.fillRect(x - sz / 2, y - sz / 2, sz, sz);
        }
        for (const [kb, dir, len] of [[0.35, 1, 3], [0.62, -1, 2], [0.85, 1, 2]]) { // กิ่งแยก
          const [bx, by] = pos(kb);
          for (let j = 1; j <= len; j++) {
            const sz = r * (0.17 - j * 0.02);
            c.fillStyle = j === len ? "#7ff0e4" : "#2a9aa6";
            c.fillRect(bx + sx * dir * j * r * 0.14 - sz / 2, by - j * r * 0.12 - sz / 2, sz, sz);
          }
        }
        const [tx, ty] = pos(1);
        c.save(); c.shadowColor = "#2de0d0"; c.shadowBlur = r * 0.25; c.fillStyle = "#b9fff6";
        c.fillRect(tx - r * 0.06, ty - r * 0.06, r * 0.12, r * 0.12); c.restore();
      }
    },
    front(c, r, t, o) {
      c.save();
      c.beginPath(); c.arc(0, 0, r * 0.96, 0, Math.PI * 2); c.clip();
      // หัว: แผ่นมืดด้านบน มีจุดเรืองฟ้าเล็กๆ ที่กระหม่อม
      c.fillStyle = "#08171f"; c.fillRect(-r, -r, r * 2, r * 1.02);
      c.fillStyle = "#2de0d0";
      for (const [dx, dy] of [[-0.35, -0.82], [0.1, -0.88], [0.45, -0.76], [-0.05, -0.7]]) c.fillRect(dx * r, dy * r, r * 0.07, r * 0.07);
      // ปากโหวงขอบพิกเซลฟ้า (โค้งคว่ำเหมือนร้องไห้)
      const q = r * 0.085;
      c.fillStyle = "#04090d";
      c.beginPath(); c.ellipse(0, -r * 0.3, r * 0.55, r * 0.3, 0, Math.PI, 0); c.lineTo(r * 0.55, -r * 0.1); c.lineTo(-r * 0.55, -r * 0.1); c.closePath(); c.fill();
      c.fillStyle = "#1fb8c8";
      for (let a = Math.PI; a <= Math.PI * 2 + 0.01; a += 0.22) {
        c.fillRect(Math.cos(a) * r * 0.6 - q / 2, -r * 0.3 + Math.sin(a) * r * 0.36 - q / 2, q, q);
      }
      c.fillRect(-r * 0.62, -r * 0.3, q, r * 0.22); c.fillRect(r * 0.56, -r * 0.3, q, r * 0.22);
      c.fillRect(-r * 0.5, -r * 0.1, r * 0.35, q * 0.8); c.fillRect(r * 0.15, -r * 0.1, r * 0.35, q * 0.8);
      // แผงข้างลำตัว: เขียวเข้มมีลายเฉียง
      for (const sx of [-1, 1]) {
        c.fillStyle = "#0b2a30"; c.fillRect(sx > 0 ? r * 0.58 : -r, 0.0, r * 0.42, r);
        c.fillStyle = "#2f8f72";
        for (let i = 0; i < 3; i++) {
          c.save(); c.translate(sx * r * (0.72 + i * 0.1), r * 0.35); c.rotate(sx * 0.25);
          c.fillRect(-q * 0.4, 0, q * 0.8, r * 0.4); c.restore();
        }
      }
      // กลางอก: ซี่โครงเขียวเข้ม + คริสตัล Sculk เรืองแสง
      c.fillStyle = "#1f6b5e";
      for (let i = 0; i < 3; i++) { c.fillRect(-r * 0.5, r * (0.08 + i * 0.2), r * 0.3, r * 0.1); c.fillRect(r * 0.2, r * (0.08 + i * 0.2), r * 0.3, r * 0.1); }
      const glow = 0.7 + 0.3 * Math.sin(t * 3.2);
      c.shadowColor = "#2de0d0"; c.shadowBlur = r * 0.3 * glow;
      c.fillStyle = "#4df5ea";
      for (const [dx, dy] of [[0, 0.05], [0.12, 0.17], [-0.06, 0.3], [0.1, 0.44], [-0.12, 0.54], [0.04, 0.64]]) c.fillRect(dx * r - q / 2, dy * r, q * 1.1, q * 1.1);
      c.restore();
    },
  },
  wither: {
    // ลักษณะเด่นของ Wither: ลูกบอลดำเทาเข้มขอบขาว มี "สามหัวกะโหลก" โผล่เหนือตัว (กลางใหญ่ ข้างเล็ก) ตาขาวเรืองแสง
    // ซี่โครงขาวพาดอก และเถ้าขาวลอยรอบตัว; เมื่อมีเกราะ (o.armor) มีโล่ขาวเส้นประหมุนรอบตัว
    body: "#20222c",
    rim: "#e6e9f2",
    eyes: "none",
    back(c, r, t, o) {
      const q = r * 0.11;
      const skull = (x, y, s, bob) => {
        c.save(); c.translate(x, y + bob);
        c.fillStyle = "#08080c"; c.fillRect(-s - q * 0.5, -s - q * 0.5, s * 2 + q, s * 2 + q);
        c.fillStyle = "#2c2f3d"; c.fillRect(-s, -s, s * 2, s * 2);
        c.shadowColor = "#ffffff"; c.shadowBlur = r * 0.18; c.fillStyle = "#ffffff";
        c.fillRect(-s * 0.7, -s * 0.45, s * 0.55, s * 0.4); c.fillRect(s * 0.15, -s * 0.45, s * 0.55, s * 0.4); // ตาขาวเรืองแสง
        c.shadowBlur = 0; c.fillStyle = "#b9bfd0";
        for (let i = 0; i < 3; i++) c.fillRect(-s * 0.6 + i * s * 0.45, s * 0.35, s * 0.28, s * 0.3); // ฟัน
        c.restore();
      };
      skull(-r * 0.72, -r * 0.92, r * 0.27, Math.sin(t * 2.1) * r * 0.04);
      skull(r * 0.72, -r * 0.92, r * 0.27, Math.sin(t * 2.1 + 2) * r * 0.04);
      skull(0, -r * 1.12, r * 0.36, Math.sin(t * 2.1 + 1) * r * 0.05);
      for (let i = 0; i < 5; i++) { // เถ้าขาวลอย
        const ph = (t * 0.6 + i / 5) % 1;
        c.globalAlpha = 0.6 * (1 - ph); c.fillStyle = "#ffffff";
        const sz = r * (0.08 + 0.08 * ph);
        c.fillRect(Math.cos(i * 2.4) * r * 0.9 - sz / 2, r * 0.5 - ph * r * 1.5 - sz / 2, sz, sz);
      }
      c.globalAlpha = 1;
      if (o && o.armor) { // โล่เกราะ (กันกระสุน)
        c.save(); c.strokeStyle = "rgba(255,255,255," + (0.55 + 0.25 * Math.sin(t * 6)).toFixed(2) + ")";
        c.lineWidth = r * 0.07; c.setLineDash([r * 0.3, r * 0.22]); c.lineDashOffset = -t * r;
        c.beginPath(); c.arc(0, 0, r * 1.18, 0, Math.PI * 2); c.stroke(); c.restore();
      }
    },
    front(c, r) {
      // ซี่โครงขาวพาดอก + กระดูกสันหลังกลางตัว
      c.fillStyle = "#e6e9f2";
      const h = r * 0.09;
      c.fillRect(-r * 0.08, -r * 0.1, r * 0.16, r * 0.95);
      for (let i = 0; i < 4; i++) {
        const y = r * (0.0 + i * 0.2), w = r * (0.62 - i * 0.07);
        c.fillRect(-w, y, w * 2, h);
      }
      c.fillStyle = "#14161e";
      c.fillRect(-r * 0.28, -r * 0.42, r * 0.2, r * 0.14); c.fillRect(r * 0.08, -r * 0.42, r * 0.2, r * 0.14); // เบ้าตาบนตัว
    },
  },
  hatsu: {
    front(c, r, t, o) {
      c.scale((o && o.facing) || 1, 1);
      c.font = "900 " + Math.round(r * 0.95) + "px " + FONT; c.textAlign = "center"; c.textBaseline = "middle";
      c.lineWidth = r * 0.12; c.strokeStyle = "#5a0d12"; c.strokeText("4", 0, r * 0.52);
      c.fillStyle = "#fff"; c.fillText("4", 0, r * 0.52);
    },
  },
};
// หนวด Sculk พิกเซลแตกกิ่ง (ศูนย์กลางที่ x,y หมุน rot ขนาดรวม size)
function sculkTendril(c, x, y, size, rot, t) {
  const u = size * 0.2;
  const cells = [[0,0],[0,1],[1,1],[1,2],[2,2],[2,3],[-1,1],[-2,1],[-2,0],[3,3],[3,2],[1,3],[0,3],[-1,3],[-1,4],[2,4],[3,4],[4,3],[0,-1],[-1,-1]];
  c.save(); c.translate(x, y); c.rotate(rot);
  cells.forEach(([cx, cy], i) => {
    const w = Math.sin(t * 4 + i * 0.7) * u * 0.15;
    c.fillStyle = i % 3 === 0 ? "#26b5c4" : "#16899a";
    c.fillRect((cx - 1.5) * u + w, (cy - 2) * u, u * 0.9, u * 0.9);
  });
  c.restore();
}
function clockIcon(c, x, y, rr, t) {
  c.save(); c.translate(x, y);
  c.fillStyle = "#fff"; c.strokeStyle = "#222"; c.lineWidth = rr * 0.22;
  c.beginPath(); c.arc(0, 0, rr, 0, Math.PI * 2); c.fill(); c.stroke();
  c.lineWidth = rr * 0.2; c.lineCap = "round";
  c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(t * 3) * rr * 0.7, Math.sin(t * 3) * rr * 0.7); c.stroke();
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -rr * 0.5); c.stroke();
  c.restore();
}
function hourglassIcon(c, x, y, rr, t) {
  c.save(); c.translate(x, y); c.rotate(Math.sin(t * 2) * 0.1);
  c.fillStyle = "#ffe9a8"; c.strokeStyle = "#3a2a10"; c.lineWidth = rr * 0.2; c.lineJoin = "round";
  c.beginPath(); c.moveTo(-rr, -rr * 1.2); c.lineTo(rr, -rr * 1.2); c.lineTo(0, 0); c.lineTo(rr, rr * 1.2); c.lineTo(-rr, rr * 1.2); c.lineTo(0, 0); c.closePath();
  c.fill(); c.stroke(); c.restore();
}

// วาดบอลตัวละคร (พิกัดกลางตัว หันขวา) ไว้ใน ctx ที่ส่งมา
function drawCodeBall(c, key, def, r, o) {
  o = o || {};
  const st = BALL_STYLES[key] || {};
  const t = o.t !== undefined ? o.t : performance.now() / 1000;
  const base = st.body || def.color;
  if (st.back) { c.save(); st.back(c, r, t, o); c.restore(); }
  if (o.casting) { // กำลังใช้สกิล: ออร่าเรืองรอบตัว
    c.save(); c.globalAlpha = 0.35 + 0.25 * Math.sin(t * 16); c.strokeStyle = def.color; c.lineWidth = r * 0.16;
    c.beginPath(); c.arc(0, 0, r * 1.12, 0, Math.PI * 2); c.stroke(); c.restore();
  }
  const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, shade(base, 0.45)); g.addColorStop(0.6, base); g.addColorStop(1, shade(base, -0.4));
  c.fillStyle = o.flash ? "#fff" : g;
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(2, r * 0.07); c.strokeStyle = o.flash ? "#fff" : st.rim || shade(base, -0.6); c.stroke();
  if (st.eyes !== "none") { // ตา มองไปทางขวา (ทิศที่หัน)
    const ec = st.eyes || "#1b1f33";
    for (const ex of [0.2, 0.6]) {
      c.fillStyle = "#fff"; c.beginPath(); c.ellipse(r * ex, -r * 0.12, r * 0.15, r * 0.2, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = ec; c.beginPath(); c.arc(r * (ex + 0.05), -r * 0.1, r * 0.09, 0, Math.PI * 2); c.fill();
    }
  }
  if (st.front && !o.flash) { c.save(); st.front(c, r, t, o); c.restore(); }
}

const ballIcons = {};
function ballIconURL(key) { // รูปบอลเล็ก ใช้เป็นภาพย่อในปุ่มเลือกตัวละครและการ์ดข้อมูล
  if (ballIcons[key]) return ballIcons[key];
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const c = cv.getContext("2d");
  c.translate(64, 76);
  drawCodeBall(c, key, CHARACTERS[key], 33, { t: 0.4, hp: CHARACTERS[key].hp });
  return (ballIcons[key] = cv.toDataURL());
}
const thumbSrc = (key, skin) => (skinKind(fixSkin(key, skin)) === "ball" ? ballIconURL(key) : CHARACTERS[key].frames.idle);

// เปลี่ยนสกินของช่องผู้เล่น i
function setSkin(i, id) {
  const sel = playerSels[i];
  if (!sel) return;
  sel.skin = fixSkin(sel.value, id);
  saveSkins();
  if (view === "setup") rebuildPlayers();
}
function saveSkins() {
  try { localStorage.setItem("bb_skins", JSON.stringify(playerSels.map((s) => s.skin))); } catch (e) { /* ข้าม */ }
}
function savedSkin(i) {
  try { return JSON.parse(localStorage.getItem("bb_skins") || "[]")[i] || null; } catch (e) { return null; }
}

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

function drawFighter(f, key) {
  const size = f.r * 2.6 * (f.fuse > 0 ? 1 + 0.3 * f.fuse : 1); // Creeper ติดฟิวส์: ตัวบวมขึ้น
  const img = images[key] && (images[key][poseFrame(f, key)] || images[key].idle);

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
  if (!aimSk) ctx.rotate(Math.max(-0.25, Math.min(0.25, (f.vy / 800) * f.facing)));
  ctx.scale(f.facing, 1);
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
      ctx.drawImage(img, -dw / 2, top, dw, dh);
    }
  } else {
    // ไม่มีภาพ -> วาดเป็นบอลสีแทน
    ctx.fillStyle = f.hitFlash > 0 ? "#fff" : f.def.color;
    ctx.beginPath();
    ctx.arc(0, 0, f.r, 0, Math.PI * 2);
    ctx.fill();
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
    ctx.filter = g.tint === "blue" ? "sepia(1) hue-rotate(160deg) saturate(5) brightness(1.2)" : g.tint === "red" ? "sepia(1) hue-rotate(310deg) saturate(8) brightness(0.95)" : "sepia(1) saturate(4) brightness(1.1)";
    drawFighter({ x: g.x, y: g.y, r: g.r, vy: g.vy, facing: g.facing, frame: g.frame, form: g.form, hitFlash: 0, def: CHARACTERS[g.key] }, g.key);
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
  ctx.fillStyle = f.def.boss ? "#ff6a5a" : hpColor(ratio);
  ctx.fillRect(x, y, w * ratio, f.def.boss ? 6 : 4);
  if (f.reinforce) { // ป้ายกองเสริม: ⚔ + ลูกศรยศเหนือแถบเลือด
    ctx.font = "700 12px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.75)"; ctx.strokeText("⚔ กองเสริม", f.x, y - 4);
    ctx.fillStyle = "#ff9a6a"; ctx.fillText("⚔ กองเสริม", f.x, y - 4);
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

// โล่ของ Shielder: ส่วนโค้งหน้าตัวหันตามศัตรู (ไม่ใช้ shadowBlur กันแลค)
function drawShield(f) {
  const arc = f.shieldArc || 2.6, R = f.r + (f.shieldDist || 34), a = Math.min(1, f.shieldT / 0.15), t = performance.now() / 1000;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.globalAlpha = a; ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(120,190,255,0.28)"; ctx.lineWidth = 20;
  ctx.beginPath(); ctx.arc(0, 0, R, f.shieldAng - arc / 2, f.shieldAng + arc / 2); ctx.stroke();
  ctx.strokeStyle = "#cfe8ff"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, 0, R, f.shieldAng - arc / 2, f.shieldAng + arc / 2); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255," + (0.45 + 0.3 * Math.sin(t * 10)).toFixed(2) + ")"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, R - 7, f.shieldAng - arc / 2 + 0.1, f.shieldAng + arc / 2 - 0.1); ctx.stroke();
  ctx.restore();
}

// ลูกระเบิดของ Bomber: ลอยเป็นวิถีโค้ง มีเงาบนพื้น วงเตือนจุดตก ฟิวส์เป็นประกาย
function drawGrenade(p) {
  let lift = 0;
  if (p.lob) {
    const s = Math.min(1, p.t / Math.max(0.01, p.lobT));
    lift = Math.sin(Math.PI * s) * p.lobH;
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = "rgba(255,120,60,0.6)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.landX, p.landY, p.splashR, 0, Math.PI * 2); ctx.stroke(); // วงเตือนจุดตก
    ctx.fillStyle = "rgba(255,90,40,0.10)"; ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * (1 - 0.3 * Math.sin(Math.PI * s)), p.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  }
  const y = p.y - lift;
  if (Math.random() < 0.5) illSparks(p.x, y - p.r - 4, "#ffd27a", 1, 50, { g: 60, life: 0.3, size: 2.2, streak: false });
  ctx.save();
  ctx.translate(p.x, y);
  ctx.rotate(p.t * 7);
  ctx.fillStyle = "#23262d"; ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#8a6a3a"; ctx.fillRect(-2, -p.r - 5, 4, 6); // หัวฟิวส์
  ctx.strokeStyle = "#ffcf5a"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -p.r - 5); ctx.lineTo(4, -p.r - 9); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.beginPath(); ctx.arc(-p.r * 0.35, -p.r * 0.35, p.r * 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ทุ่นระเบิดของ Bomber: กำลังติดตั้ง = ไฟเหลืองนิ่ง / พร้อมแล้ว = ไฟแดงกะพริบ + วงรัศมีจางๆ
function drawMine(m) {
  const armed = m.t >= m.arm, t = performance.now() / 1000;
  ctx.save();
  ctx.translate(m.x, m.y);
  if (armed) {
    ctx.setLineDash([5, 7]); ctx.strokeStyle = "rgba(255,90,70,0.22)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, m.r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(0, 4, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3a3f48"; ctx.strokeStyle = "#16181c"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, 16, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const on = armed ? Math.sin(t * 8 + m.x) > 0 : true;
  ctx.fillStyle = armed ? (on ? "#ff4a3a" : "#6b2a25") : "#e8c040";
  ctx.beginPath(); ctx.arc(0, -1, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// สมุดเวท Enchanter: ลอยข้างตัวเรืองม่วง ตอนเสกมนตร์เปิดออกสว่างวาบ ตอนฟาดแกว่งเป็นเสี้ยวไปข้างหน้า
function drawEnchanterBook(f) {
  const t = performance.now() / 1000, c = f.cast, fa = f.facing || 1;
  const casting = c && c.sk.type === "enchant", swing = c && c.sk.type === "slash";
  const k = c ? Math.min(1, c.t / Math.max(0.01, c.sk.duration || 0.5)) : 0;
  let bx = f.x + fa * f.r * 0.85, by = f.y + f.r * 0.1 + Math.sin(t * 3) * 3, rot = Math.sin(t * 2) * 0.12;
  if (swing) { const a = -1.2 + 2.4 * Math.min(1, k * 1.6); bx = f.x + fa * Math.cos(a) * f.r * 1.5; by = f.y + Math.sin(a) * f.r * 1.4; rot = a * fa + 0.8; }
  if (casting) { bx = f.x + fa * f.r * 0.5; by = f.y - f.r * 1.25 + Math.sin(t * 6) * 2; rot = 0; }
  ctx.save();
  ctx.translate(bx, by); ctx.rotate(rot);
  if (casting || swing) { // รัศมีเวทรอบสมุด
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
    g.addColorStop(0, "rgba(170,150,255," + (casting ? 0.8 : 0.5) + ")"); g.addColorStop(1, "rgba(170,150,255,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }
  const open = casting ? 1 : 0;
  ctx.fillStyle = "#4b2f8f"; ctx.strokeStyle = "#1c1236"; ctx.lineWidth = 1.8; // ปกสมุด
  ctx.beginPath(); ctx.rect(-11 - open * 8, -14, 22 + open * 16, 28); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#efe6c8"; // หน้ากระดาษ
  if (open) { ctx.fillRect(-17, -11, 16, 22); ctx.fillRect(1, -11, 16, 22); ctx.fillStyle = "rgba(120,90,200,0.8)"; for (let i = 0; i < 4; i++) { ctx.fillRect(-15, -7 + i * 5, 12, 1.6); ctx.fillRect(3, -7 + i * 5, 12, 1.6); } }
  else { ctx.fillRect(-9, -12, 3, 24); ctx.fillStyle = "#d9b24a"; ctx.fillRect(-2, -8, 8, 2.4); ctx.fillRect(-2, -3, 8, 2.4); ctx.fillRect(-2, 2, 8, 2.4); }
  ctx.restore();
}

// ธงกัปตัน (Ominous Banner): เสาไม้ติดหลัง ผ้าสีฟ้าเขียวพลิ้วตามเวลา ลายแถบขาว + หน้า Illager ตัวเล็ก
function drawBanner(f) {
  const t = performance.now() / 1000, d = -(f.facing || 1), bx = f.x + d * f.r * 0.5, by = f.y + f.r * 0.95, top = f.y - f.r * 1.9;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#5e4120"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, top - 5); ctx.stroke();
  ctx.fillStyle = "#d9b24a"; ctx.beginPath(); ctx.arc(bx, top - 6, 3.6, 0, Math.PI * 2); ctx.fill();
  const w = 30, h = 46, sw = (y) => Math.sin(t * 5 + y * 0.12) * 3.2;
  ctx.beginPath();
  ctx.moveTo(bx, top);
  for (let i = 0; i <= 6; i++) { const y = top + (h * i) / 6; ctx.lineTo(bx + d * (w + sw(y)), y); }
  ctx.lineTo(bx + d * (w * 0.5 + sw(top + h)), top + h - 10); // ปลายผ้าเว้าเป็นหางนกนางแอ่น
  ctx.lineTo(bx, top + h);
  ctx.closePath();
  const gr = ctx.createLinearGradient(0, top, 0, top + h);
  gr.addColorStop(0, "#37a5b5"); gr.addColorStop(1, "#1b5a70");
  ctx.fillStyle = gr; ctx.fill();
  ctx.strokeStyle = "rgba(10,20,30,0.7)"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = "rgba(235,246,248,0.9)"; // แถบขาวบนผ้า
  ctx.fillRect(Math.min(bx, bx + d * (w + 2)), top + 6, w + 2, 5);
  const fx = bx + d * w * 0.5, fy = top + 26; // หน้า Illager จิ๋ว
  ctx.fillStyle = "#12202c"; ctx.fillRect(fx - 7, fy - 8, 14, 16);
  ctx.fillStyle = "#e8f6f8"; ctx.fillRect(fx - 5, fy - 3, 3.5, 2.4); ctx.fillRect(fx + 1.5, fy - 3, 3.5, 2.4);
  ctx.restore();
}

// รอยฟันขวานของ Vindicator / Ravager: เสี้ยวพระจันทร์เรียวแหลม ไล่สีขาวเหล็ก -> แดงเลือด เรืองแสง + ประกายที่ปลายคม (Ravager ตัวใหญ่ซ้อน 2 ชั้น)
function drawIllagerSlash(s, k) {
  const full = s.arc >= 360, half = (s.arc * Math.PI) / 360;
  const a0 = full ? s.ang - Math.PI : s.ang - half, a1 = full ? s.ang + Math.PI : s.ang + half;
  const head = Math.min(1, k * 2.4), tail = Math.max(0, Math.min(1, (k - 0.1) * 1.9));
  const aH = a0 + (a1 - a0) * head, aT = a0 + (a1 - a0) * tail * 0.93;
  const th = s.heavy ? 50 : 32;
  ctx.globalCompositeOperation = "lighter";
  const layers = s.heavy ? [[0.8, 1, 1], [0.97, 0.55, 0.6]] : [[0.82, 1, 1]];
  for (const [rk, wk, ak] of layers) {
    const R = s.reach * rk;
    for (let pass = 0; pass < 2; pass++) {
      const w2 = pass === 0 ? wk : wk * 0.42, N = 26;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) { // ขอบนอกไล่ไปข้างหน้า
        const f = i / N, a = aT + (aH - aT) * f, w = th * w2 * Math.sin(Math.PI * Math.pow(f, 0.75));
        const rr = R + w * 0.4;
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      for (let i = N; i >= 0; i--) { // ขอบในไล่กลับ
        const f = i / N, a = aT + (aH - aT) * f, w = th * w2 * Math.sin(Math.PI * Math.pow(f, 0.75));
        const rr = R - w * 0.6;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      if (pass === 0) {
        const g = ctx.createRadialGradient(0, 0, R - th * 0.6, 0, 0, R + th * 0.4);
        g.addColorStop(0, "rgba(170,10,25,0)"); g.addColorStop(0.5, "rgba(255,60,45," + (0.8 * ak) + ")"); g.addColorStop(1, "rgba(255,225,205," + (0.95 * ak) + ")");
        ctx.fillStyle = g; ctx.shadowColor = "#ff3b30"; ctx.shadowBlur = 22;
      } else { ctx.fillStyle = "rgba(255,255,255," + (0.95 * ak) + ")"; ctx.shadowBlur = 0; }
      ctx.fill();
    }
  }
  ctx.shadowBlur = 0;
  if (head < 1 || k < 0.55) { // ประกายวาบที่ปลายคม + เส้นความเร็วเล็กๆ ตามหลัง
    const R = s.reach * 0.82, tx = Math.cos(aH) * R, ty = Math.sin(aH) * R;
    const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, th * 0.9);
    g.addColorStop(0, "rgba(255,255,255,0.95)"); g.addColorStop(0.4, "rgba(255,120,90,0.45)"); g.addColorStop(1, "rgba(255,60,40,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx, ty, th * 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,230,215,0.7)"; ctx.lineWidth = 2;
    for (let i = 1; i <= 4; i++) {
      const a = aH - (aH - aT) * (i * 0.07), r0 = R + 10 + i * 5, r1 = r0 + 16 + i * 6;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
    }
  }
}

// ลูกธนู: หางเรืองแสงไล่สี + ปลายเหล็กวาววับ + ประกายหลุดตามทาง (ธนูมืดบอดของ Illusioner เป็นสีน้ำเงินม่วง)
function drawArrow(p) {
  const a = Math.atan2(p.dy, p.dx), blind = !!p.mindDamage;
  const core = p.blue ? "70,170,255" : blind ? "150,170,255" : "255,170,80";
  if (Math.random() < 0.55) {
    const bx = p.x - Math.cos(a) * 34, by = p.y - Math.sin(a) * 34;
    illSparks(bx, by, "rgb(" + core + ")", 1, 60, { ang: a + Math.PI, spread: 0.7, life: 0.28, size: 2.2, streak: false });
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(a);
  ctx.globalCompositeOperation = "lighter";
  const tr = ctx.createLinearGradient(-130, 0, 0, 0);
  tr.addColorStop(0, "rgba(" + core + ",0)"); tr.addColorStop(0.7, "rgba(" + core + ",0.28)"); tr.addColorStop(1, "rgba(255,245,225,0.75)");
  ctx.fillStyle = tr; // หางเป็นลิ่มเรียว
  ctx.beginPath(); ctx.moveTo(-130, 0); ctx.lineTo(-6, -4.5); ctx.lineTo(-6, 4.5); ctx.closePath(); ctx.fill();
  const gl = ctx.createRadialGradient(18, 0, 0, 18, 0, 20); // แสงวาบที่ปลายเหล็ก
  gl.addColorStop(0, "rgba(255,255,255,0.8)"); gl.addColorStop(0.4, "rgba(" + core + ",0.35)"); gl.addColorStop(1, "rgba(" + core + ",0)");
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(18, 0, 20, 0, Math.PI * 2); ctx.fill();
  if (p.blue) { // ธนูน้ำเงินระเบิดได้: ลูกแสงใหญ่รอบปลายเหล็ก + แกนขาว
    const bg = ctx.createRadialGradient(16, 0, 0, 16, 0, 38);
    bg.addColorStop(0, "rgba(220,245,255,0.9)"); bg.addColorStop(0.35, "rgba(70,170,255,0.55)"); bg.addColorStop(1, "rgba(40,110,255,0)");
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(16, 0, 38, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = "#8a6a3a"; ctx.lineWidth = 3; // ก้านไม้
  ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(12, 0); ctx.stroke();
  ctx.fillStyle = blind ? "#b9c4ff" : "#e8e4d6"; // ขนนก 2 ใบท้ายก้าน
  ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-39, -6.5); ctx.lineTo(-23, -6.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-39, 6.5); ctx.lineTo(-23, 6.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#cfd6dc"; // ปลายเหล็ก
  ctx.beginPath(); ctx.moveTo(9, -5); ctx.lineTo(24, 0); ctx.lineTo(9, 5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

// ความมืดของ Illusioner: คลุมสนามด้วยสีมืด เหลือวงสว่างรอบตัวผู้เล่น ศัตรูฝั่งความมืด (Illusioner/ร่างเงา) เห็นแค่ดวงตาเรืองแสง
const darkCv = document.createElement("canvas");
function drawDarkness() {
  const d = battle.darkness;
  if (!d) return;
  const k = Math.min(1, d.t / 0.7, (d.life - d.t) / 0.9); // ค่อยๆ มืด / ค่อยๆ สว่างตอนจบ
  if (k <= 0) return;
  const DW = battle.w, DH = battle.h;
  if (darkCv.width !== DW || darkCv.height !== DH) { darkCv.width = DW; darkCv.height = DH; }
  const c = darkCv.getContext("2d");
  c.globalCompositeOperation = "source-over";
  c.clearRect(0, 0, DW, DH);
  c.fillStyle = "rgba(3,4,16,0.9)";
  c.fillRect(0, 0, DW, DH);
  c.globalCompositeOperation = "destination-out";
  for (const f of battle.fighters) {
    if (f.team !== 0 || f.hp <= 0) continue; // วงสว่างรอบผู้เล่น
    const R = 190;
    const g = c.createRadialGradient(f.x, f.y, R * 0.25, f.x, f.y, R);
    g.addColorStop(0, "rgba(0,0,0,0.95)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.beginPath(); c.arc(f.x, f.y, R, 0, Math.PI * 2); c.fill();
  }
  ctx.save();
  ctx.globalAlpha = k;
  ctx.drawImage(darkCv, 0, 0);
  ctx.restore();
  // ดวงตาเรืองแสงของฝั่งเงา
  ctx.save();
  ctx.globalAlpha = k;
  for (const f of battle.fighters) {
    if (f.team !== 1 || f.hp <= 0 || !(f.owner === d.owner || f === d.owner)) continue;
    ctx.fillStyle = "#9fe8ff";
    ctx.shadowColor = "#6fd6ff"; ctx.shadowBlur = 10;
    for (const dx of [-0.28, 0.28]) { ctx.beginPath(); ctx.arc(f.x + dx * f.r * f.facing, f.y - f.r * 0.25, 3.2, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}

// ท่าตายแบบ Minecraft: ล้มตะแคง 90° รอบเท้าใน ~0.3 วิ ตัวเรืองสีแดง ค้างไว้แล้วจางหายพร้อมควันขาวเมื่อครบ ~1.1 วิ
function drawDeathAnims(dt) {
  const LIFE = 1.1;
  for (const a of deathAnims) {
    a.t += dt;
    const s = a.snap;
    const k = Math.min(1, a.t / 0.3);
    const ease = 1 - Math.pow(1 - k, 3);
    const fy = s.y + s.r * 0.95; // จุดหมุน = เท้า
    ctx.save();
    ctx.globalAlpha = a.t < 0.8 ? 1 : Math.max(0, 1 - (a.t - 0.8) / (LIFE - 0.8));
    ctx.filter = "sepia(1) hue-rotate(312deg) saturate(7) brightness(" + (1.05 + 0.15 * Math.sin(a.t * 18)).toFixed(2) + ") drop-shadow(0 0 12px rgba(255,35,35,0.95))";
    ctx.translate(s.x, fy);
    ctx.rotate(a.side * (Math.PI / 2) * ease);
    ctx.translate(-s.x, -fy);
    drawFighter(s, a.key);
    ctx.restore();
    if (a.t >= LIFE && !a.done) { a.done = true; spawnParticles(s.x + a.side * s.r * 0.9, s.y + s.r * 0.6, "#f2f2f2", 16, 160); }
  }
  ctx.filter = "none";
  deathAnims = deathAnims.filter((a) => a.t < LIFE);
}

function drawSplashRings(dt) {
  for (const g of splashRings) {
    g.t += dt;
    const k = Math.min(1, g.t / 0.45);
    ctx.save();
    ctx.globalAlpha = 0.5 * (1 - k);
    ctx.fillStyle = g.color;
    ctx.beginPath(); ctx.arc(g.x, g.y, g.r * (0.4 + 0.6 * k), 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.9 * (1 - k);
    ctx.strokeStyle = g.color; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
  splashRings = splashRings.filter((g) => g.t < 0.45);
}

// ขวดยาของ Witch: หมุนไปตามทาง สีตามชนิดยา (poison = เขียว / slow = ฟ้า) ถ้าปาเป็นวิถีโค้ง (p.lob) วาดเงาบนพื้น + ขวดลอยตามความสูง + วงเตือนจุดตก
function drawPotion(p) {
  let lift = 0;
  if (p.lob) {
    const s = Math.min(1, p.t / Math.max(0.01, p.lobT));
    lift = Math.sin(Math.PI * s) * p.lobH;
    const colw = p.potion === "slow" ? "90,94,106" : p.potion === "fire" ? "255,120,40" : "139,224,90";
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = "rgba(" + colw + ",0.55)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.landX, p.landY, p.splashR, 0, Math.PI * 2); ctx.stroke(); // วงเตือนจุดตก
    ctx.fillStyle = "rgba(" + colw + ",0.10)"; ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(0,0,0,0.28)"; // เงาบนพื้น
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * (1 - 0.3 * Math.sin(Math.PI * s)), p.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  }
  p = Object.assign({}, p, { x: p.x, y: p.y - lift });
  const col = p.potion === "slow" ? "#4d505b" : p.potion === "fire" ? "#ff7a2a" : "#8be05a";
  if (Math.random() < 0.6) illSparks(p.x, p.y + 4, p.potion === "slow" ? "#aab4d8" : p.potion === "fire" ? "#ffb060" : "#b6ff7a", 1, 40, { g: 90, life: 0.45, size: 2.6, streak: false }); // ประกายหยดยาร่วงตามทาง
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.t * 9);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath(); ctx.arc(0, 0, p.r + 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = col; // ตัวขวด
  ctx.beginPath(); ctx.arc(0, 3, p.r * 0.85, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#cfd6e0"; // คอขวด
  ctx.fillRect(-3, -p.r - 3, 6, 8);
  ctx.fillStyle = "#8a6a3a"; // จุกไม้ก๊อก
  ctx.fillRect(-4, -p.r - 6, 8, 4);
  ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 3, p.r * 0.85, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// เขี้ยวของ Evoker: ช่วงเตือน = วงรูนเรืองเหลืองเขียวกะพริบเร็วขึ้น + รอยร้าวบนพื้น แล้วเขี้ยว 2 ซี่ (ขากรรไกร) พุ่งขึ้นมางับปิด พร้อมฝุ่น/คลื่นกระแทก (event "fang")
function drawFangs() {
  for (const g of battle.fangs || []) {
    ctx.save();
    ctx.translate(g.x, g.y);
    if (g.t < 0) {
      const k = Math.max(0, Math.min(1, 1 + g.t / 0.7)); // 0 -> 1 เข้าใกล้จังหวะโผล่
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / (150 - 100 * k));
      ctx.globalCompositeOperation = "lighter";
      const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, g.r);
      gl.addColorStop(0, "rgba(235,240,150," + (0.1 + 0.3 * k) + ")"); gl.addColorStop(1, "rgba(235,240,150,0)");
      ctx.fillStyle = gl; ctx.beginPath(); ctx.ellipse(0, 0, g.r, g.r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.25 + 0.6 * k * (0.6 + 0.4 * pulse);
      ctx.strokeStyle = "#ecf08a"; ctx.lineWidth = 2;
      ctx.shadowColor = "#d9e86a"; ctx.shadowBlur = 10;
      ctx.setLineDash([5, 5]); ctx.lineDashOffset = -performance.now() / 40;
      ctx.beginPath(); ctx.ellipse(0, 0, g.r * (0.75 + 0.15 * k), g.r * (0.45 + 0.1 * k), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < 4; i++) { // รอยร้าวสั้นๆ ผุดตามเวลา
        const an = i * Math.PI / 2 + 0.6, l = g.r * 0.5 * k;
        ctx.beginPath(); ctx.moveTo(Math.cos(an) * g.r * 0.3, Math.sin(an) * g.r * 0.2); ctx.lineTo(Math.cos(an) * (g.r * 0.3 + l), Math.sin(an) * (g.r * 0.2 + l * 0.6)); ctx.stroke();
      }
    } else {
      const up = Math.min(1, g.t / 0.07), close = Math.max(0, Math.min(1, (g.t - 0.09) / 0.09)), fade = Math.max(0, Math.min(1, (0.5 - g.t) / 0.2));
      const sink = g.t > 0.3 ? (g.t - 0.3) * 40 : 0; // ท้ายๆ ค่อยจมลงพื้น
      ctx.globalAlpha = fade;
      ctx.fillStyle = "rgba(0,0,0,0.32)";
      ctx.beginPath(); ctx.ellipse(0, 5, g.r * 0.75, g.r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      if (g.t < 0.2) { // แสงวาบตอนงับ
        ctx.globalCompositeOperation = "lighter";
        const fl = ctx.createRadialGradient(0, -10, 0, 0, -10, g.r * 1.3);
        fl.addColorStop(0, "rgba(255,255,200," + (0.5 * (1 - g.t / 0.2)) + ")"); fl.addColorStop(1, "rgba(235,240,150,0)");
        ctx.fillStyle = fl; ctx.beginPath(); ctx.arc(0, -10, g.r * 1.3, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = "source-over";
      }
      const H = g.r * 1.8 * up;
      const tooth = (bx, h, lean, w) => { // ฟันโค้ง: ฐานกว้าง ปลายแหลมเอนเข้าหากัน
        const tx = bx + lean, ty = 4 - h - sink;
        const gr = ctx.createLinearGradient(0, 4, 0, ty);
        gr.addColorStop(0, "#a79f78"); gr.addColorStop(0.55, "#efe9c9"); gr.addColorStop(1, "#ffffff");
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.moveTo(bx - w, 4 - sink);
        ctx.quadraticCurveTo(bx - w * 0.5 + lean * 0.2, 4 - h * 0.55 - sink, tx, ty);
        ctx.quadraticCurveTo(bx + w * 0.7 + lean * 0.6, 4 - h * 0.5 - sink, bx + w, 4 - sink);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#7f785a"; ctx.lineWidth = 1.6; ctx.stroke();
      };
      const lean = g.r * 0.42 * close; // งับปิด: ปลายฟันเอนเข้าหากลาง
      tooth(-g.r * 0.46, H, lean, 9);
      tooth(g.r * 0.46, H, -lean, 9);
      tooth(-g.r * 0.15, H * 0.62, lean * 0.4, 6);
      tooth(g.r * 0.15, H * 0.62, -lean * 0.4, 6);
    }
    ctx.restore();
  }
}

// เส้นเล็งตอน Pillager / Illusioner ง้างธนู: เส้นไล่แสงเข้มขึ้น + กรอบเล็งหมุนหุบเข้าหาเป้าจนถึงจังหวะยิง
function drawArrowTelegraph() {
  const now = performance.now() / 1000;
  for (const f of battle.fighters) {
    const c = f.cast;
    if (f.hp <= 0 || !c || !c.sk || c.sk.shape !== "arrow" || c.shots > 0) continue;
    const e = battle._target(f);
    if (!e || e === f || e.team === f.team) continue;
    const k = Math.min(1, c.t / Math.max(0.01, c.sk.fireDelay || 0.5));
    const a = Math.atan2(e.y - f.y, e.x - f.x), blind = !!c.sk.mindDamage;
    const col = blind ? "130,150,255" : "255,90,70";
    const x0 = f.x + Math.cos(a) * (f.r + 4), y0 = f.y + Math.sin(a) * (f.r + 4);
    const d = Math.hypot(e.x - f.x, e.y - f.y), x1 = f.x + Math.cos(a) * Math.max(d, 520), y1 = f.y + Math.sin(a) * Math.max(d, 520);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const lg = ctx.createLinearGradient(x0, y0, x1, y1);
    lg.addColorStop(0, "rgba(" + col + "," + (0.25 + 0.6 * k) + ")"); lg.addColorStop(1, "rgba(" + col + ",0)");
    ctx.strokeStyle = lg; ctx.lineWidth = 1.5 + 2.2 * k;
    ctx.setLineDash([10, 8]); ctx.lineDashOffset = -now * 120;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.setLineDash([]);
    // กรอบเล็งที่เป้า: 4 มุมหมุนช้าๆ แล้วหุบเข้าหากลางตามเวลา
    ctx.translate(e.x, e.y); ctx.rotate(now * 1.6);
    const R = e.r + 34 - 22 * k;
    ctx.globalAlpha = 0.35 + 0.6 * k; ctx.strokeStyle = "rgb(" + col + ")"; ctx.lineWidth = 2.4;
    ctx.shadowColor = "rgb(" + col + ")"; ctx.shadowBlur = 10;
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.arc(0, 0, R, -0.38, 0.38); ctx.stroke(); ctx.beginPath(); ctx.moveTo(R - 7, 0); ctx.lineTo(R + 7, 0); ctx.stroke(); }
    if (k > 0.8) { ctx.globalAlpha = (k - 0.8) * 5 * 0.5; ctx.fillStyle = "rgb(" + col + ")"; ctx.beginPath(); ctx.arc(0, 0, e.r * 0.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
}

function drawDart(p) {
  const a = Math.atan2(p.dy, p.dx);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(a);
  ctx.strokeStyle = "rgba(255,150,190,0.5)"; // รอยหางสีชมพู
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.lineTo(-8, 0);
  ctx.stroke();
  ctx.fillStyle = "#ff8fb8"; // หางขนนก
  ctx.beginPath();
  ctx.moveTo(-18, 0); ctx.lineTo(-26, -6); ctx.lineTo(-22, 0); ctx.lineTo(-26, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#dfe6f2"; // ก้าน
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.lineTo(10, 0);
  ctx.stroke();
  ctx.fillStyle = "#ffffff"; // ปลายแหลม
  ctx.beginPath();
  ctx.moveTo(10, -4); ctx.lineTo(20, 0); ctx.lineTo(10, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFlower(fl) {
  const t = performance.now() / 1000;
  const fade = fl.t < 1 ? 0.35 + 0.65 * Math.abs(Math.sin(t * 14)) : 1; // ใกล้หมดเวลากะพริบ
  const bob = Math.sin(t * 3 + fl.bob) * 2.5;
  ctx.save();
  ctx.translate(fl.x, fl.y + bob);
  ctx.globalAlpha = fade;
  ctx.shadowColor = "#ff8fb8";
  ctx.shadowBlur = 16;
  ctx.rotate(t * 0.8 + fl.bob);
  ctx.fillStyle = "#ff7aa8";
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(0, -9, 6.5, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate((Math.PI * 2) / 5);
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffe27a";
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// เส้นดวล: เส้นประทองระหว่างคู่ดวล + ป้ายเวลาเหนือหัวคู่ดวล
function drawDuelLink(f) {
  const d = f.duel;
  if (!d || d.target.hp <= 0) return;
  const t = performance.now() / 1000;
  ctx.save();
  ctx.strokeStyle = "rgba(255,214,90,0.85)";
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -t * 60;
  ctx.beginPath();
  ctx.moveTo(f.x, f.y);
  ctx.lineTo(d.target.x, d.target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = "#ffd65a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(d.target.x, d.target.y, d.target.r + 10 + Math.sin(t * 8) * 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#ffd65a";
  ctx.font = "700 16px " + FONT;
  ctx.textAlign = "center";
  ctx.strokeStyle = "rgba(0,0,0,0.7)";
  ctx.lineWidth = 4;
  const txt = "⚔ ดวล " + Math.max(0, d.t).toFixed(1);
  ctx.strokeText(txt, d.target.x, d.target.y - d.target.r - 18);
  ctx.fillText(txt, d.target.x, d.target.y - d.target.r - 18);
  ctx.restore();
}

// ---------- ลูกฟุตบอล (กระสุนของ Isagi) ----------
// The Red Mist หลัง E.G.O. ปรากฏ: หมอกแดงลุกรอบตัว
function drawEgoAura(f) {
  const t = performance.now() / 1000;
  const R = f.r * 1.6;
  ctx.save();
  ctx.translate(f.x, f.y);
  const g = ctx.createRadialGradient(0, 0, R * 0.3, 0, 0, R);
  g.addColorStop(0, "rgba(255,30,60,0)");
  g.addColorStop(0.7, "rgba(255,30,60," + (0.28 + 0.08 * Math.sin(t * 7)) + ")");
  g.addColorStop(1, "rgba(120,0,20,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ตัวที่เลือดไหล: หยดเลือดร่วงจากตัว
// ยาชะลอ: ควันสีดำ-เทาหนืดๆ วนรอบตัว
function drawDarkSlow(f) {
  const t = performance.now() / 1000;
  ctx.save();
  const g = ctx.createRadialGradient(f.x, f.y, f.r * 0.3, f.x, f.y, f.r * 1.3);
  g.addColorStop(0, "rgba(40,42,50,0)");
  g.addColorStop(1, "rgba(40,42,50," + (0.4 + 0.1 * Math.sin(t * 4)).toFixed(2) + ")");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 1.3, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 5; i++) {
    const ph = (t * 0.5 + i / 5) % 1;
    ctx.globalAlpha = 0.7 * (1 - ph);
    ctx.fillStyle = i % 2 ? "#2b2d33" : "#6b6f7a";
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(i * 2.4 + t * 0.8) * f.r * 0.75, f.y + f.r * 0.6 - ph * f.r * 1.3, 4 + 4 * (1 - ph), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// พิษ: หมอกเขียวจางรอบตัว + ฟองพิษลอยขึ้น (ต่างจากเลือดไหลสีแดง/Wither สีขาว)
function drawPoison(f) {
  const t = performance.now() / 1000;
  ctx.save();
  const g = ctx.createRadialGradient(f.x, f.y, f.r * 0.3, f.x, f.y, f.r * 1.3);
  g.addColorStop(0, "rgba(120,220,60,0)");
  g.addColorStop(1, "rgba(120,220,60," + (0.28 + 0.1 * Math.sin(t * 6)).toFixed(2) + ")");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 1.3, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 6; i++) {
    const ph = (t * 0.8 + i / 6) % 1;
    const sz = 2.5 + 3.5 * (1 - ph);
    ctx.globalAlpha = 0.9 * (1 - ph);
    ctx.fillStyle = i % 2 ? "#9fe85a" : "#5fb82a";
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(i * 2.1 + t) * f.r * 0.7, f.y + f.r * 0.3 - ph * f.r * 1.4, sz, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBleed(f) {
  const t = performance.now() / 1000;
  ctx.save();
  if (f.bleedKind === "wither") {
    // ติด Wither: เถ้ากระดูกสีขาวลอยขึ้น + หมอกขาวจางๆ + กะโหลกเล็กขาววนรอบตัว
    const g = ctx.createRadialGradient(f.x, f.y, f.r * 0.3, f.x, f.y, f.r * 1.25);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(1, "rgba(255,255,255," + (0.22 + 0.08 * Math.sin(t * 5)).toFixed(2) + ")");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 1.25, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 8; i++) {
      const ph = (t * 0.9 + i / 8) % 1;
      const ang = i * 2.4 + t * 0.7;
      const rr = f.r * (0.55 + 0.4 * Math.sin(i * 1.7));
      const sz = 3 + 4 * (1 - ph);
      ctx.globalAlpha = 0.95 * (1 - ph);
      ctx.fillStyle = i % 3 === 0 ? "#b9bfd0" : "#ffffff";
      ctx.fillRect(f.x + Math.cos(ang) * rr - sz / 2, f.y + Math.sin(ang) * rr * 0.6 - ph * f.r * 1.1 - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 0.9;
    ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 8;
    ctx.font = Math.round(f.r * 0.45) + "px " + FONT;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("💀", f.x + Math.cos(t * 2.2) * f.r * 0.95, f.y - f.r * 0.9 + Math.sin(t * 2.2) * 4);
    ctx.restore();
    return;
  }
  ctx.fillStyle = "#c4102a";
  for (let i = 0; i < 3; i++) {
    const ph = (t * 1.6 + i / 3) % 1;
    ctx.globalAlpha = 1 - ph;
    ctx.beginPath();
    ctx.arc(f.x + (i - 1) * f.r * 0.5, f.y - f.r * 0.2 + ph * f.r * 1.1, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

let hoopFlash = 0; // แป้นวาบสีส้มตอนลง
function drawHoop(h) {
  hoopFlash = Math.max(0, hoopFlash - 1 / 60);
  ctx.save();
  ctx.translate(h.x, h.y);
  // เสา + แป้น
  ctx.fillStyle = "#2a3047";
  ctx.fillRect(-4, -h.r - 34, 8, 34);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.strokeStyle = hoopFlash > 0 ? "#ffb347" : "#8d97b8";
  ctx.lineWidth = 3;
  ctx.fillRect(-h.r * 1.7, -h.r - 52, h.r * 3.4, 34);
  ctx.strokeRect(-h.r * 1.7, -h.r - 52, h.r * 3.4, 34);
  ctx.strokeStyle = "#d94a2a";
  ctx.lineWidth = 2;
  ctx.strokeRect(-h.r * 0.5, -h.r - 36, h.r, 16);
  // ตาข่าย
  ctx.strokeStyle = "rgba(255,255,255,0.6)";
  ctx.lineWidth = 1.5;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * h.r * 0.28, 0);
    ctx.lineTo(i * h.r * 0.16, h.r * 0.9);
    ctx.stroke();
  }
  // ห่วง
  ctx.strokeStyle = hoopFlash > 0 ? "#ffd27a" : "#ff6a2a";
  ctx.lineWidth = 5;
  if (hoopFlash > 0) { ctx.shadowColor = "#ffb347"; ctx.shadowBlur = 22; }
  ctx.beginPath();
  ctx.ellipse(0, 0, h.r, h.r * 0.38, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

const HOOP_Z = 58, HAND_Z = 26; // ความสูงห่วง (ตรงกับ _dropBall ใน battle.js) / ความสูงมือผู้ยิง
// ความสูงของลูกชู้ตเมื่อบินไปได้ prog (0..1): ออกจากมือ -> โค้งขึ้นสูงสุดกลางทาง -> ลงมาถึงห่วงพอดี (ต่อเนื่องกับลูกที่ร่วงผ่านห่วง ไม่กระโดด)
function hoopArcZ(prog, apex) { return HAND_Z + (HOOP_Z - HAND_Z) * prog + 4 * apex * prog * (1 - prog); }
function drawBasketball(p) {
  const r = p.r;
  // วิถีโค้งแบบยิงบาส (วาดอย่างเดียว การชนยังเป็นพื้นราบ)
  const inFlight = p.z === undefined && p.hoopT > 0;
  const prog = inFlight ? Math.min(1, p.t / p.hoopT) : p.shotT ? Math.min(1, p.t / p.shotT) : 1;
  const apex = inFlight ? Math.min(100, 26 + (p.shotDist || 300) * 0.15 + (p.three ? 10 : 0)) : 0;
  const lift = p.z !== undefined ? p.z : inFlight ? hoopArcZ(prog, apex) : 8 + Math.sin(prog * Math.PI) * (p.three ? 62 : 34); // ลูกชู้ตลอยสูงเหนือหัว / ลูกตกพื้นใช้ความสูง z
  if (inFlight && p.t > 0.04) { // เงาจาง ๆ ตามวิถี: ภาพหลังลูกที่บินผ่านมา 6 ตำแหน่ง ให้เห็นว่าเป็นเส้นโค้งต่อเนื่อง
    ctx.save();
    for (let i = 1; i <= 6; i++) {
      const dt = i * 0.028, tt = p.t - dt;
      if (tt <= 0) break;
      const pg = Math.min(1, tt / p.hoopT), zz = hoopArcZ(pg, apex);
      ctx.globalAlpha = 0.34 * (1 - i / 7);
      ctx.fillStyle = p.three ? "#ffb347" : "#e8731f";
      ctx.beginPath();
      ctx.arc(p.x - p.dx * p.speed * dt, p.y - p.dy * p.speed * dt - zz, r * (1 - i * 0.07) * (1 + zz / 300), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.fillStyle = "rgba(0,0,0," + Math.max(0.1, 0.3 - lift / 500).toFixed(3) + ")"; // ยิ่งสูงเงายิ่งเล็กจาง
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + r * 0.9, Math.max(r * 0.35, r * (0.95 - lift / 190)), r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(p.x, p.y - lift);
  const sc = 1 + lift / 300; // ลอยสูง = ดูใหญ่ขึ้นเล็กน้อย
  ctx.scale(sc, sc);
  if (p.three) { ctx.shadowColor = "#ffb347"; ctx.shadowBlur = 16; }
  ctx.rotate(p.t * 10 * (p.spin >= 0 ? 1 : -1));
  ctx.fillStyle = "#e8731f";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3a1c08";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
  ctx.moveTo(0, -r); ctx.lineTo(0, r);
  ctx.moveTo(-r * 0.7, -r * 0.7); ctx.quadraticCurveTo(0, 0, -r * 0.7, r * 0.7);
  ctx.moveTo(r * 0.7, -r * 0.7); ctx.quadraticCurveTo(0, 0, r * 0.7, r * 0.7);
  ctx.stroke();
  ctx.restore();
}

// เพื่อนที่ Solar เรียกมา: วาดเป็นตัวละครโปร่งแสงเรืองสีประจำตัว พุ่งเข้าหาเป้า แล้วจางหาย
function drawGuest(gu) {
  const key = Object.keys(CHARACTERS).find((k) => CHARACTERS[k].name === gu.name);
  if (!key) return;
  const def = CHARACTERS[key];
  ctx.save();
  ctx.globalAlpha = gu.phase === "out" ? Math.max(0, 1 - gu.t / 0.45) * 0.9 : 0.9;
  ctx.filter = "drop-shadow(0 0 12px " + (gu.g.color || "#fff") + ")";
  drawFighter({ x: gu.x, y: gu.y, r: def.radius, vy: 0, facing: gu.facing, frame: "idle", hitFlash: 0, def }, key);
  ctx.restore();
  if (gu.phase === "squeeze") drawHamster({ x: gu.x, y: gu.y, r: def.radius, facing: gu.facing, cast: { t: gu.t } }); // บีบแฮมสเตอร์
}

function drawSoccer(p) {
  const r = p.r;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot !== undefined ? p.rot : p.t * 14 * (p.spin >= 0 ? 1 : -1));
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1a1a22";
  const pent = (cx, cy, rad, rot) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = rot + (i / 5) * Math.PI * 2;
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  };
  pent(0, 0, r * 0.42, -Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * Math.PI * 2 + Math.PI / 5;
    pent(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, r * 0.32, a);
  }
  ctx.restore();
  ctx.strokeStyle = p.color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();
}

// บอลบนสนาม: เงา + ลูกฟุตบอล ถ้าถูกเตะ (hot) มีแสงและเส้นความเร็วตามหลัง (Meta Kick เป็นสีทองและแรงกว่า)
function drawBall(b) {
  const sp = Math.hypot(b.vx, b.vy);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + b.r * 0.9, b.r * 0.9, b.r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  if (b.hot && sp > 1) {
    const col = b.meta ? "255,214,90" : "120,200,255";
    const len = Math.min(0.09 * sp, 90);
    const ux = b.vx / sp;
    const uy = b.vy / sp;
    const g = ctx.createLinearGradient(b.x, b.y, b.x - ux * len, b.y - uy * len);
    g.addColorStop(0, "rgba(" + col + ",0.85)");
    g.addColorStop(1, "rgba(" + col + ",0)");
    ctx.strokeStyle = g;
    ctx.lineWidth = b.r * (b.meta ? 2.2 : 1.6);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - ux * len, b.y - uy * len);
    ctx.stroke();
    ctx.shadowColor = "rgb(" + col + ")";
    ctx.shadowBlur = b.meta ? 26 : 16;
  }
  drawSoccer({ x: b.x, y: b.y, r: b.r, rot: b.rot, color: b.hot ? (b.meta ? "#ffd65a" : "#78c8ff") : "#9aa3b5" });
  ctx.restore();
}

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
    if (s.ill) {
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

// ---------- คลื่นเสียง: ส่วนโค้งหลายชั้นแผ่ออกไปทางศัตรู ----------
function drawWaves(b) {
  for (const w of b.waves) {
    if (w.style === "sonicboom") { drawSonicBeam(w); continue; }
    if (w.style === "roar") { drawRoarRing(w); continue; }
    if (w.style === "witherburst") { drawWitherBurst(w); continue; }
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

function render() {
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  applyKillZoom();
  if (battle && cam.on && battle.map) { camUpdate(0.12); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-cam.x, -cam.y); }
  drawArena();
  if (battle) {
    labelRow = 0;
    const keyOf = (def) => charKey(def) || Object.keys(CHARACTERS)[0];
    if (battle.winner !== null && !killCam) screenSpace(() => drawWinnerBanner(battle));
    if (battle.eraser && battle.eraser.cast) screenSpace(() => drawEraseBackdrop(battle));
    if (battle.slower && battle.slower.cast) drawSlowField(battle);
    drawGhosts();
    // เหม่อลอย = สีจาง/ขาวดำบางส่วน, คนที่ตัดเวลา = ตัวโปร่งแสงเรืองแดง (อยู่นอกความจริง)
    const gray = (on) => { ctx.filter = on ? "grayscale(0.85) brightness(0.85)" : "none"; };
    if (battle.phantom) drawPhantom(battle);
    drawWaves(battle);
    drawRunningHamsters(battle);
    drawWardenFx(battle, 1 / 60);
    drawWitherRings(1 / 60);
    drawSlashFx(1 / 60);
    drawFlyingPlungers(1 / 60);
    if (battle.fireRing) drawFireRing(battle.fireRing);
    for (const m of battle.fighters) { // เส้นพลังจิตจาก Mage ไปหาเป้าที่ถูกจับ + ออร่าม่วงรอบเป้า
      const c = m.hp > 0 && m.cast;
      if (!c || c.sk.type !== "psychic" || !c.target) continue;
      const t = c.target, tt = performance.now() / 1000;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "rgba(200,120,255,0.75)"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(m.x, m.y);
      const mx = (m.x + t.x) / 2 + Math.sin(tt * 14) * 10, my = (m.y + t.y) / 2 + Math.cos(tt * 12) * 10;
      ctx.quadraticCurveTo(mx, my, t.x, t.y); ctx.stroke();
      ctx.strokeStyle = "rgba(255,235,255,0.6)"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = "rgba(190,110,255," + (0.22 + 0.1 * Math.sin(tt * 10)).toFixed(2) + ")";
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
      if (f.shieldT > 0) drawShield(f); // โล่ของ Shielder
      if (f.def.bannerAura && f.hp > 0) drawBannerAura(f); // วงธงกัปตัน
      else if (f.bannerT > 0) drawBannerMark(f); // อยู่ในวงธง: ตีเร็วขึ้น
      if (f.enchantT > 0) drawEnchantAura(f); // ถูก Enchanter เสริมมนตร์: ออร่าม่วงใต้เท้า
      if (f.reinforce) drawReinforceMark(f); // กองเสริมของกัปตัน: วงแดงทองใต้เท้า
      if (f.def.book) drawEnchanterBook(f); // สมุดเวทของ Enchanter (ลอยข้างตัว / ฟาดตอนโดนประชิด)
      drawFighter(f, keyOf(f.def));
      ctx.globalAlpha = 1;
      if (f.isEnemy && !f.def.decoy) drawEnemyBar(f);
      ctx.globalAlpha = 1;
      if (f === battle.eraser) ctx.filter = "none";
      if (f.weapon && !f.disarmed && !(f.tridentAway > 0)) (f.weapon.type === "compass" ? drawCompass(f) : f.weapon.type === "trident" ? drawTrident(f) : f.weapon.type === "plunger" ? drawSpikedPlungers(f) : drawKatana(f));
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

function loop(ts) {
  const real = Math.min(0.033, (ts - lastTs) / 1000 || 0);
  const dt = real * (paused || modalPause ? 0 : speedMult * timeScale(paused || modalPause ? 0 : real));
  lastTs = ts;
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
  render();
  if (rec) updateRecBtn();
  if (battle && !labMode) { updateHud(battle); updateMusic(battle); } else if (sfx.music) sfx.musicStop(0.8); // ออกจากด่าน (เมนู/หน้าเตรียมสู้/แล็บ) = เพลงหยุด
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
