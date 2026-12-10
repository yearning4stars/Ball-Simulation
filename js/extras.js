// extras.js — Kill cam / คำบรรยาย / สถิติ / อัดคลิป
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)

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
