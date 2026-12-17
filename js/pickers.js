// pickers.js — หน้าต่างเลือกตัวละคร/สกิน/โหมด + จัดทีม + เริ่มสู้
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)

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
  { id: "medieval", label: "Medieval", match: ["knight", "barbarian"] },
  { id: "aoso", label: "Wheel of Aoso", match: ["funx", "johan", "solar", "hatsu"] }, // รวม FuNx (Prime),
  { id: "projectmoon", label: "Project Moon", match: ["red mist", "redmist", "the red mist"] },
  { id: "alien", label: "Alien Stage", match: ["luka"] },
  { id: "bluelock", label: "Blue Lock", match: ["isagi", "hiori"] },
  { id: "sololeveling", label: "Solo Leveling", match: ["jinwoo", "igris", "beru"] },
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
  const raidMap = layout.mode === "waves" && waveCfg.arena !== "normal" ? (waveCfg.cat === "mc_pillager" ? buildRaidMap() : waveCfg.cat === "skibidi" ? buildSkibidiMap() : null) : null; // ด่านประจำคลื่น: ป้อม Raid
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
