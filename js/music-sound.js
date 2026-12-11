// music-sound.js — โหมด/เพลงธีม/ตั้งค่าเสียง
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)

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
let bossEndUntil = 0; // เวลา (ms) ที่เพลงจบธีมบอสจะเล่นเสร็จ
function waveMusicSet(info) {
  const wc = window.SOUND_CONFIG && SOUND_CONFIG.waves;
  const own = info.state === "fight" && info.boss && wc && wc.byWave && wc.byWave[info.n]; // ธีมเฉพาะบอสของคลื่นนี้ (เช่น Illusioner คลื่น 20)
  const ck = !wc || wc.characterOverride !== false ? (own && sfx.hasMusic("wave:" + own) ? null : waveCharKey()) : null; // ธีมบอสชนะเพลงตัวละคร
  if (ck) { sfx.musicPlay(ck, 1.2); return; } // เพลงตัวละครทับเพลงคลื่น
  if (info.state === "break" && performance.now() < bossEndUntil) return; // เพลงจบธีมบอสกำลังเล่น ยังไม่เริ่มเพลงพัก
  if (info.state === "break") { if (sfx.music) return; info = Object.assign({}, info, { state: "fight", n: info.n + 1 }); } // พัก = เล่นต่อ
  const id = typeof WaveMusic !== "undefined" ? WaveMusic.pick(wc, info) : null;
  let key = id ? "wave:" + id : null;
  if (key && !sfx.hasMusic(key) && info.boss) key = "wave:boss"; // ไม่มีไฟล์ธีมบอสของคลื่นนี้ = ใช้ธีมบอสในตัวแทน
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
