// main-state.js — ตัวแปรกลาง + โหลดภาพ
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)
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
try { const v = parseFloat(localStorage.getItem("bb_speed")); if ([0.5, 1, 2, 3].includes(v)) speedMult = v; } catch (e) { /* ข้าม */ }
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
