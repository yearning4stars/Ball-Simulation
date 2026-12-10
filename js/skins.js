// skins.js — ระบบสกิน + สไตล์บอล
// (แยกมาจาก main.js เดิม โหลดต่อกันตามลำดับใน index.html ใช้ตัวแปรร่วมกัน)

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
