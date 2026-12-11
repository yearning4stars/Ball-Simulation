// screens-settings.js — สลับหน้าจอ + หน้าต่างตั้งค่า + ผูกปุ่ม
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)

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
  const spBtns = [[0.5, "ช้า x0.5"], [1, "ปกติ x1"], [2, "เร็ว x2"], [3, "เร็วมาก x3"]].map(([v, label]) => {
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
