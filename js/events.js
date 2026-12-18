// events.js — handleEvents + updateEffects
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)

// สีภาพติดตาและประกายตอนพุ่ง แยกตามตัวละคร (sk.dashFx)
const DASHFX_COL = { knight: { tint: "crimson", c: ["#e4e1f4", "#b02347"] }, igris: { tint: "crimson", c: ["#ffd8d0", "#c4162a"] }, beru: { tint: "violet", c: ["#e8b0ff", "#8a2ab0"] } };
let rageRings = []; // วงคำรามตอนเริ่มคลั่ง {x,y,r,t}
let knightPierces = []; // เส้นแทงทะลุตอน Knight แทงโดน {x,y,ang,t}
let knightFlashes = []; // แสงกางเขนตอนโล่อัศวินรับกระสุน {x,y,t}
function handleEvents(events) {
  for (const e of events) {
    momentCaption(e);
    illusionerEventSfx(e);
    if (typeof jwEvent === "function") jwEvent(e); // เอฟเฟกต์ Sung Jin-Woo (fx-jinwoo.js)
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
      else if (e.sound === "pillagerShoot") pillagerPlay("pillagerShoot", e.x, e.y);
      else if (e.sound && e.sound.indexOf("illusioner") === 0) pillagerPlay(e.sound, e.x, e.y);
      else sfx.shoot();
    } else if (e.type === "deflect") {
      spawnParticles(e.x, e.y, "#ffffff", 8, 220);
      sfx.deflect();
    } else if (e.type === "wave") {
      spawnParticles(e.x, e.y, e.style === "witherburst" ? "#ffffff" : e.style === "knightslash" ? "#cfcbe6" : e.style ? "#2de0d0" : "#ffffff", 14, 260);
      shake = Math.max(shake, e.style === "roar" || e.style === "witherburst" || e.style === "beruroar" ? 9 : 5);
      if (e.style === "roar" || e.style === "witherburst" || e.style === "beruroar") screenFlash = Math.max(screenFlash, 0.12);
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
      if (isPillager(e.who)) pillagerPlay("pillagerIdle", e.x, e.y); // Pillager พูดคุยกับพวก (เรียก/ตอบรับ) = เสียง idle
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
    } else if (e.type === "volleyStart") {
      floaters.push({ x: e.x, y: e.y - 96, text: "ไม้ตาย! ตัวไหนคือตัวจริง?", life: 1.8, color: "#ff7a7a", size: 30 });
    } else if (e.type === "volleyBreak") {
      floaters.push({ x: e.x, y: e.y - 80, text: "ท่าถูกทำลาย!", life: 1.4, color: "#7dffb0", size: 32 });
      spawnParticles(e.x, e.y, "#9fe8ff", 22, 320);
    } else if (e.type === "volleyFire") {
      shake = Math.max(shake, 6);
    } else if (e.type === "darkness") {
      floaters.push({ x: e.x, y: e.y - 70, text: "ความมืดปกคลุม!", life: 1.4, color: "#8fa0ff", size: 28 });
      spawnParticles(e.x, e.y, "#2a2f66", 18, 200);
      illRune(e.x, e.y, 120, "130,150,255", 1.3, { spin: -1.2, pts: 7 }); // วงเวทมืด + คลื่นความมืดแผ่ออกทั้งสนาม
      illRing(e.x, e.y, 620, "110,130,255", 0.9, 6, { flat: 0.75 });
      illRing(e.x, e.y, 380, "180,190,255", 0.7, 3, { flat: 0.75, delay: 0.1 });
      illSparks(e.x, e.y, "#9fb0ff", 22, 360, { life: 0.7, g: -40 });
      shake = Math.max(shake, 6);
    } else if (e.type === "shadowWarp" && !isJwFx(e.owner) && e.blitz) { // Beru: วาร์ปแบบ blitz ความเร็วเสียง = เส้นความเร็ว + คลื่นกระแทกเสียง ไม่มีสายฟ้า/วงเวท
      illBlitz(e.x, e.y, e.tx, e.ty, e.owner ? e.owner.r : 34);
      shake = Math.max(shake, 3);
    } else if (e.type === "shadowWarp" && !isJwFx(e.owner)) {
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
    } else if (e.type === "tkGrab") { // Ruler's Authority: จับด้วยพลังจิตสีม่วงน้ำเงิน
      illRune(e.x, e.y, 90, "140,110,255", 0.9, { pts: 6, spin: 3 });
      illRing(e.x, e.y, 100, "170,140,255", 0.5, 4, { flat: 0.7 });
      illBolt(e.fx, e.fy, e.x, e.y, "150,120,255", 0.4, 30);
      floaters.push({ x: e.x, y: e.y - 58, text: e.mode === "throw" ? "Ruler's Authority!" : "ถูกกดไว้!", life: 1.1, color: "#b9a6ff", size: 22 });
    } else if (e.type === "tkSlam") {
      illRing(e.x, e.y, 130, "160,130,255", 0.4, 6, { flat: 0.8 });
      illCrack(e.x, e.y, 80, 1.2);
      illDust(e.x, e.y, 8, 120);
      illSparks(e.x, e.y, "#d6caff", 16, 420, { ang: Math.atan2(-e.dy, -e.dx), spread: 1.0, life: 0.5, g: 200 });
      shake = Math.max(shake, 14);
      sfx.hit();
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
      const tr = UPGRADE_TIERS[u.tier] || UPGRADE_TIERS.common;
      waveBanner = { text: u.icon + " " + u.name, sub: (e.auto ? "สุ่มได้อัพเกรดนี้! " : "อัพเกรดแล้ว ") + "[" + tr.name + "]", t: 2.2, boss: false };
      sfx.breakdown();
    } else if (e.type === "allyDown") { // พันธมิตรตาย: บอกว่าจะกลับมาตอนคลื่นไหน
      floaters.push({ x: e.x, y: e.y - 40, text: e.name + " ล้ม · กลับมาคลื่น " + e.at, life: 2.2, color: "#ffb0b0", size: 20 });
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
    } else if (e.type === "appleGrant") {
      for (const p of e.list || []) { illRing(p.x, p.y, 110, "255,90,60", 0.7, 5, { flat: 0.8 }); illSparks(p.x, p.y, "#ff9a6a", 16, 300, { ang: -Math.PI / 2, spread: 1.2, g: -60, life: 0.9, size: 3 }); floaters.push({ x: p.x, y: p.y - 50, text: "🍏 HP +50%", life: 1.4, color: "#ff9a7a", size: 22 }); }
    } else if (e.type === "beaconPlace") { // วาง/เพิ่ม Beacon กลางแมพ
      illRing(e.x, e.y, e.range * 0.6, "56,232,208", 0.9, 6, { flat: 0.9 });
      illRing(e.x, e.y, 90, "200,255,248", 0.6, 4, { flat: 0.9, delay: 0.1 });
      illSparks(e.x, e.y, "#7ff3e0", 28, 420, { life: 0.9, g: -40, size: 3 });
      floaters.push({ x: e.x, y: e.y - 70, text: "🔆 Beacon" + (e.n > 1 ? " x" + e.n : "") + " · ยิ่งใกล้ยิ่งฟื้นเลือด", life: 2.2, color: "#7ff3e0", size: 24 });
      shake = Math.max(shake, 6);
    } else if (e.type === "totemPop") {
      if (e.who) e.who._popAt = performance.now(); // Totem แตก: ไอคอนเหนือหัวเปลี่ยนเป็นเทาขีดแดง
 // Totem ช่วยชีวิต: ทองวาบ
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
      slashFxList.push({ ib: /^(ig|be)_/.test(e.fx || ""), jw: /^jw_/.test(e.fx || ""), n: e.n || 0, ill, heavy: ilHeavy, x: e.x, y: e.y, ang: e.ang, arc: e.arc, reach: e.reach, color: e.color, owner: e.owner, img: key && fxImages[key] ? fxImages[key][e.fx] || null : null, t: 0, rm, fx: e.fx, life: rm ? (e.fx === "split" ? 0.6 : e.fx === "vertical" ? 0.55 : e.fx === "counter" ? 0.3 : 0.38) : 0.28 });
      if (rm) rmSlashSparks(e);
      if (/^(ig|be)_/.test(e.fx || "")) { // ประกายตรงปลายรอยฟัน: Igris = ถ่านไฟแดง/ขาว, Beru = ม่วง/ชมพู
        const tx = e.x + Math.cos(e.ang) * e.reach * 0.85, ty = e.y + Math.sin(e.ang) * e.reach * 0.85, ig = /^ig_/.test(e.fx);
        spawnParticles(tx, ty, ig ? "#ff3a3a" : "#c070ff", 8, 280); spawnParticles(tx, ty, ig ? "#ffe6dc" : "#ffd6f4", 4, 200);
      }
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
      floaters.push({ x: e.x, y: e.y - 48, text: e.reflect ? "สะท้อน!" : "ป้องกัน!", life: 0.7, color: e.reflect ? "#f1eefb" : "#c3c9dc", size: e.reflect ? 28 : 24 });
      if (e.reflect) { for (let k = 0; k < 7; k++) { const a = e.ang + (Math.random() - 0.5) * 0.5, sp = 200 + Math.random() * 260; particles.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, color: k % 2 ? "#f1eefb" : "#e0365a", size: 2.5 + Math.random() * 2 }); } } // ประกายพุ่งตามทิศที่สะท้อน
      if (e.style === "igris") { spawnParticles(e.x, e.y, "#ff3a3a", 12, 280); spawnParticles(e.x, e.y, "#ffe6dc", 6, 180); if (e.owner) e.owner.shieldHitAt = performance.now(); }
      if (e.style === "knight") { spawnParticles(e.x, e.y, "#cfcbe6", 12, 260); spawnParticles(e.x, e.y, "#c22a4a", 6, 200); knightFlashes.push({ x: e.x, y: e.y, t: 0 }); if (e.owner) e.owner.shieldHitAt = performance.now(); } // ประกายเหล็ก-แดงเลือดหมู + แสงกางเขนวาบ
    } else if (e.type === "knightPierce") { // แทงโดน: เส้นแทงทะลุ + วงกระแทก
      knightPierces.push({ x: e.x, y: e.y, ang: e.ang, t: 0 });
      spawnParticles(e.x, e.y, "#f1eefb", 14, 340); spawnParticles(e.x, e.y, "#c22a4a", 12, 300);
      shake = Math.max(shake, 9); sfx.hit();
    } else if (e.type === "rageStart") { // เริ่มโหมดคลั่ง: วงคำราม + ไฟ + จอสั่น
      rageRings.push({ x: e.x, y: e.y, r: e.r, t: 0 });
      spawnParticles(e.x, e.y, "#ff5a2a", 16, 320); spawnParticles(e.x, e.y, "#ffd25a", 8, 240);
      shake = Math.max(shake, 10);
      floaters.push({ x: e.x, y: e.y - 60, text: "คลั่ง!", life: 0.9, color: "#ff6a3a", size: 30 });
    } else if (e.type === "thrustLaunch") { // ปล่อยตัว: ประกายระเบิดออกด้านหลัง
      spawnParticles(e.x, e.y, "#cfcbe6", 10, 240); spawnParticles(e.x, e.y, "#c22a4a", 6, 200);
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
      if (isPillager(e.fighter)) pillagerPlay("pillagerDeath", e.fighter.x, e.fighter.y);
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

// ---------- เสียง Illusioner (ไฟล์เสียงใส่ใน assets/sfx/illusioner/ ตั้งชื่อใน js/sound-config.js) ----------
// ปล่อยธนู = muzzle (sound ที่ตั้งในสกิล) / เริ่มท่ายิง = จับจาก f.cast / เรียกร่างเงา = conjureCast / ร่างเงาหาย = conjure vanish หรือโดนตี
// ธนูพลุโดน+ระเบิด = explosion (fw) / ร่างจริงตาย = death (ธีมบอสหยุด แล้วเล่นเพลงจบธีม)
const isIllusioner = (f) => !!(f && f.def && !f.def.decoy && (f.def.__key === "mc_pillager_illusioner" || f.def.__key === "mc_pillager_illusioner2"));
let cloneVanishAt = 0;
function cloneDespawnSfx(x, y) { // ร่างเงาหายพร้อมกัน 4 ตัว เล่นครั้งเดียวพอ
  const now = performance.now();
  if (now - cloneVanishAt < 200) return;
  cloneVanishAt = now;
  pillagerPlay("illusionerCloneDespawn", x, y);
}
function illusionerSfx() {
  if (!battle || labMode || paused || modalPause) return;
  for (const f of battle.fighters) {
    if (!isIllusioner(f) || f.hp <= 0) continue;
    if (f.cast && f.cast !== f._icast && f.cast.sk && f.cast.sk.type === "projectile") pillagerPlay("illusionerShoot", f.x, f.y);
    f._icast = f.cast || null;
  }
}
function illusionerEventSfx(e) {
  if (!battle) return;
  if (e.type === "conjureCast" && e.decoy) pillagerPlay("illusionerCloneSummon", e.x, e.y);
  else if (e.type === "conjure" && e.vanish && e.decoy) cloneDespawnSfx(e.x, e.y);
  else if (e.type === "explosion" && e.fw) {
    pillagerPlay("illusionerFireworkImpact", e.x, e.y);
    setTimeout(() => { if (battle) pillagerPlay("illusionerFireworkExplosive", e.x, e.y); }, 70);
  } else if (e.type === "death" && e.fighter) {
    const f = e.fighter;
    if (f.def && f.def.decoy) cloneDespawnSfx(f.x, f.y);
    else if (f.def && f.def.__key === "mc_pillager_illusioner2") { // บอสร่างจริงตาย: เสียงตาย (ดังชัดแม้อยู่ไกล) + หยุดธีมบอส แล้วเล่นเพลงจบ
      sfx.playAt("illusionerDeath", Math.max(0.6, sfxVolAt(f.x, f.y)));
      sfx.musicStop(0.3);
      sfx.playAt("illusionerThemeEnd", 1);
      const bufs = sfx.buffers && sfx.buffers["sfx:illusionerThemeEnd"];
      bossEndUntil = performance.now() + ((bufs && bufs[0] && bufs[0].duration) || 0) * 1000;
    }
  }
}

// ---------- เสียง Pillager (ไฟล์เสียงใส่ใน assets/sfx/pillager/ แล้วตั้งชื่อใน js/sound-config.js) ----------
// ยิง = muzzle (sound: "pillagerShoot") / ตาย = death / สื่อสารกับพวก (ตะโกนเรียก Vindicator / ตอบรับ) = say ที่ผู้พูดเป็น Pillager
// ที่เหลือจับจากสถานะตัว: เริ่มท่ายิง = ใส่ลูกธนู, เลือดลด = เจ็บ  ทุกเสียงดัง/เบาตามระยะจากกลางจอ
const isPillager = (f) => !!(f && f.def && (f.def.__key === "mc_pillager_spitter" || f.def.__key === "mc_pillager_spitter2"));
// ความดังตามระยะจากกึ่งกลางภาพที่เห็น: กลางจอ = 1, ขอบจอ ≈ 0.15, ไกลกว่านั้นเงียบ (กล้อง Raid ใช้กลางภาพที่กล้องมองอยู่ ซูมแล้วก็เปลี่ยนตาม)
function sfxVolAt(x, y) {
  let cx = battle.w / 2, cy = battle.h / 2, R = Math.hypot(battle.w, battle.h) / 2;
  if (cam.on && battle.map) {
    const VW = W / cam.zoom, VH = H / cam.zoom;
    cx = cam.x + VW / 2; cy = cam.y + VH / 2; R = Math.hypot(VW, VH) / 2;
  }
  const d = Math.hypot(x - cx, y - cy) / R;
  return Math.pow(Math.max(0, 1 - d / 1.4), 1.5);
}
const pillagerPlay = (name, x, y) => { if (battle) sfx.playAt(name, sfxVolAt(x, y)); };
function pillagerSfx(dt) {
  if (!battle || labMode || paused || modalPause) return;
  for (const f of battle.fighters) {
    if (!isPillager(f) || f.hp <= 0) continue;
    const s = f._sfx || (f._sfx = { hp: f.hp, cast: null, hurtT: 0 });
    s.hurtT -= dt;
    if (f.cast && f.cast !== s.cast && f.cast.sk && f.cast.sk.type === "projectile") pillagerPlay("pillagerReload", f.x, f.y);
    s.cast = f.cast || null;
    if (f.hp < s.hp - 0.01 && s.hurtT <= 0) { pillagerPlay("pillagerHurt", f.x, f.y); s.hurtT = 0.25; }
    s.hp = f.hp;
  }
}
function updateEffects(dt) {
  pillagerSfx(dt);
  illusionerSfx();
  if (battle && battle.wave && battle.wave.beacon) { // ประกายเล็กๆ ที่ผู้เล่นที่กำลังได้รับบัฟ Beacon (ยิ่งใกล้ยิ่งถี่)
    for (const f of battle.fighters) if (f.team === 0 && !f.ally && f.hp > 0 && f.beaconS > 0.05 && Math.random() < f.beaconS * dt * 10) spawnParticles(f.x, f.y - f.r * 0.3, "#7ff3e0", 1, 50);
  }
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
  for (const q of rageRings) q.t += dt;
  rageRings = rageRings.filter((q) => q.t < 0.55);
  for (const q of knightPierces) q.t += dt;
  knightPierces = knightPierces.filter((q) => q.t < 0.35);
  for (const q of knightFlashes) q.t += dt;
  knightFlashes = knightFlashes.filter((q) => q.t < 0.3);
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
      if (f.hp > 0 && f.cast && DASHFX_COL[f.cast.sk.dashFx] && f.dashTimer > 0 && ghostAcc >= 0.035) { // แทงดาบพุ่ง: ภาพติดตาทอง + ประกายตามหลัง
        if (!f.cast.winding) { // เฉพาะตอนพุ่งจริง (ไม่ใช่ตอนง้างดาบ)
          ghosts.push({ key: charKey(f.def), x: f.x, y: f.y, r: f.r, vy: f.vy, facing: f.facing, frame: f.frame, life: 0.26, tint: DASHFX_COL[f.cast.sk.dashFx].tint, rot: knightThrustRot(f) });
          particles.push({ x: f.x, y: f.y, vx: -f.vx * 0.1 + (Math.random() - 0.5) * 40, vy: -f.vy * 0.1 + (Math.random() - 0.5) * 40, life: 0.35, color: Math.random() < 0.4 ? DASHFX_COL[f.cast.sk.dashFx].c[0] : DASHFX_COL[f.cast.sk.dashFx].c[1], size: 2.5 + Math.random() * 2.5 });
        }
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
