// ============================================================
//  โหมดเอาชีวิตรอดเป็นคลื่น (Survival Waves)
//
//  ผู้เล่น 1-4 คน (ทีม 0) รับมือศัตรู (ความยากไม่เปลี่ยนตามจำนวนผู้เล่น)ที่ทยอยเข้ามาเป็นคลื่นๆ ผ่านครบ = ชนะ (หรือเล่นไม่จำกัดจนตาย)
//  role "brute" เปิดตัวเป็นมินิบอส 1 ตัวในคลื่น BRUTE_DEBUT_WAVE เท่านั้น หลังจากนั้นเป็นแค่ตัวอึดธรรมดา (ไม่ใช่บอส)
//  บอสจริงจะเพิ่มภายหลัง  คลื่นยิ่งสูงยิ่งเยอะและอึดขึ้น
//
//  หมวดศัตรู = ENEMY_CATEGORIES (เพิ่มหมวดใหม่ได้โดยเพิ่มรายการ ไม่ต้องแก้ที่อื่น)
//    skin: "ball"   = ตัววาดด้วยโค้ด (สไตล์อยู่ใน BALL_STYLES ของ main.js คีย์ "<หมวด>_<role>")
//    skin: "sprite" = ใช้รูป PNG ของคุณเอง วางที่ imageDir/<role>.png  (walker / runner / spitter / brute)
//                     ยังไม่มีไฟล์ = แสดงเป็นบอลสีเปล่าไปก่อน
//  แต่ละหมวดมีศัตรู 4 role เหมือนกัน (สถานะและสกิลอยู่ใน ENEMY_ROLES) หมวดตั้งได้แค่ชื่อ/สี/ภาพ
// ============================================================

// สถานะพื้นฐานของแต่ละ role (ก่อนคูณตามคลื่น)
const ENEMY_ROLES = {
  walker: {
    // ตัวธรรมดา เดินช้าแต่มาเป็นฝูง ตะปบระยะประชิด
    hp: 26, speed: 82, radius: 26,
    skills: [
      { type: "slash", name: "ตะปบ", cooldown: 1.3, initialCooldown: 0.6, frame: "idle", duration: 0.5, fireDelay: 0.28, reach: 78, arcDeg: 110, step: 260, maxRange: 95, damage: 5, knockback: 70 },
    ],
  },
  runner: {
    // ตัวพุ่ง วิ่งเร็ว เลือดน้อย กระโจนใส่
    hp: 16, speed: 140, radius: 22,
    skills: [
      { type: "dash", name: "พุ่งกัด", cooldown: 2.4, initialCooldown: 1.0, frame: "idle", duration: 0.5, speedMult: 2.6, homing: 2, damage: 6, knockback: 140 },
    ],
  },
  spitter: {
    // ตัวยิงไกล ถ่มกระสุนใส่จากระยะ
    hp: 20, speed: 66, radius: 26, // Pillager/Vindicator/Witch/Evoker/Illusioner ขนาดเท่ากัน (26)
    skills: [
      { type: "projectile", name: "ถ่มกรด", cooldown: 2.2, initialCooldown: 1.0, frame: "idle", duration: 0.4, fireDelay: 0.2, damage: 5, projectileSpeed: 330, projectileRadius: 8 },
    ],
  },
  brute: {
    // บอส ตัวใหญ่ อึด ทุบแรง และพุ่งชน
    hp: 210, speed: 60, radius: 46,
    skills: [
      { type: "slash", name: "ทุบ", cooldown: 2.4, initialCooldown: 1.0, frame: "idle", duration: 0.7, fireDelay: 0.4, reach: 120, arcDeg: 150, step: 300, maxRange: 140, damage: 14, knockback: 240 },
      { type: "dash", name: "พุ่งชนทะลวง", cooldown: 5.5, initialCooldown: 3.0, frame: "idle", duration: 0.6, speedMult: 3, homing: 1.6, damage: 16, knockback: 320 },
    ],
  },
};

// role พิเศษ (ไม่อยู่ในรายการ 4 role ปกติ ใช้เฉพาะหมวดที่ประกาศไว้ใน roles + extras) เช่น Witch / Evoker / Illusioner ของ Minecraft · Pillager
ENEMY_ROLES.witch = { hp: 22, speed: 66, radius: 26, skills: [] };
ENEMY_ROLES.evoker = { hp: 24, speed: 60, radius: 26, skills: [] };
ENEMY_ROLES.illusioner = { hp: 22, speed: 66, radius: 26, skills: [] };
ENEMY_ROLES.enchanter = { hp: 14, speed: 72, radius: 26, skills: [] };
ENEMY_ROLES.captain = { hp: 28, speed: 84, radius: 26, skills: [] };
ENEMY_ROLES.decoy = { hp: 1, speed: 72, radius: 26, skills: [] }; // ภาพลวงตาของ Illusioner: ไม่โจมตี ตายในโดนเดียว หลอกให้ผู้เล่นเล็งผิดตัว
ENEMY_ROLES.creeper = {
  // Creeper: วิ่งเข้าหาเป้า พอถึงระยะก็หยุด ตัวบวมกะพริบ ฟิวส์ 1 วินาที แล้วระเบิดรัศมี 150 px (ตัวเองตายด้วย) เป้าวิ่งหนีไกลเกิน 210 px ฟิวส์ดับ
  hp: 20, speed: 98, radius: 26,
  skills: [
    { type: "explode", name: "ระเบิด", cooldown: 4, initialCooldown: 0.4, frame: "idle", duration: 1.0, maxRange: 120, abort: 210, abortCd: 1.2, radius: 150, damage: 16, knockback: 420 },
  ],
};
ENEMY_ROLES.ravrider = { hp: 70, speed: 64, radius: 50, skills: [] };

const ENEMY_CATEGORIES = {
  zombie: {
    name: "ซอมบี้",
    icon: "🧟",
    desc: "ซอมบี้เดินเป็นฝูง มีตัวพุ่งและตัวถ่มกรด มินิบอสเป็นซอมบี้ยักษ์",
    skin: "ball", // วาดด้วยโค้ด (ไม่ต้องมีรูป)
    roles: {
      walker: { name: "ซอมบี้", color: "#7fae5a" },
      runner: { name: "ซอมบี้วิ่ง", color: "#9bbf4a" },
      spitter: { name: "ซอมบี้ถ่มกรด", color: "#4fae8a" },
      brute: { name: "ซอมบี้ยักษ์", color: "#5d7f3f" },
    },
  },
  skibidi: {
    name: "สกิบิดี้",
    icon: "🚽",
    desc: "Skibidi หลายแบบ: Normal / Mini / Police / Large Toilet",
    skin: "sprite", // ตัวละครนี้มีลิขสิทธิ์ ผมไม่ได้วาดให้ ใส่ PNG ของคุณเอง
    imageDir: "assets/enemies/skibidi/",
    roles: {
      walker: { name: "Normal Toilet", color: "#c9d3e6", hp: 4 }, // hp ตายตัว (ไม่เพิ่มตามคลื่น)
      runner: { name: "Mini Toilet", color: "#e6c9d3", hp: 2 },
      spitter: { name: "Police Toilet", color: "#9fb8e6", hp: 3 },
      brute: { name: "Large Toilet", color: "#e6dcc9", hp: 10 },
    },
  },
};

// Minecraft แบ่งเป็น 2 กลุ่ม (2 หมวดในหน้าเลือก) ตัวละครมีลิขสิทธิ์ ผมไม่ได้วาดให้ ใส่ PNG ของคุณเองที่ imageDir/<role>.png
// ยังไม่มีไฟล์ = เห็นเป็นบอลสีประจำตัวไปก่อน  mix = ตัวคูณจำนวนศัตรูแต่ละ role (ไม่ใส่ = 1) ทำให้สองกลุ่มสู้ไม่เหมือนกัน
ENEMY_CATEGORIES.mc_pillager = {
  name: "Minecraft · Pillager",
  mcDeath: true,
  icon: "🏹",
  desc: "กองโจมตีหมู่บ้าน: Pillager ยิงหน้าไม้ · Vindicator ถือขวาน · Vex บินพุ่ง · Ravager มินิบอส · Witch · Evoker · Enchanter · Illusioner บอสคลื่น 10 · เวฟ 16+ Vindicator/Pillager เลเวล 2 · เวฟ 15 Raid Captain",
  skin: "sprite",
  imageDir: "assets/enemies/mc_pillager/",
  mix: { walker: 0.7, runner: 0.4, spitter: 1.8 }, // ยิงไกลเยอะ ตัวประชิดน้อย (Vex 1 รายการ = 3 ตัว เลยลดจำนวนรายการลง)
  // role พิเศษที่เพิ่มเข้าคลื่น: from = เริ่มโผล่ตั้งแต่คลื่นที่เท่าไร, per = จำนวนต่อคลื่นที่เพิ่มขึ้นหลังจากนั้น (อย่างน้อย 1 ตัวเมื่อถึงคลื่นนั้น)
  // ตารางศัตรูรายคลื่นของหมวดนี้ (ใช้แทนสูตรทั่วไป) รวม 10 คลื่น: Pillager 28 · Vindicator 17 · Ravager 3 · Witch 7 · Evoker 2 · Pillager ขี่ Ravager 1 · Illusioner 1 (บอส ท้ายคลื่น 10)
  // คีย์ = role: spitter = Pillager, walker = Vindicator, brute = Ravager (Vex ไม่อยู่ในตาราง มาจาก Evoker เรียกเท่านั้น) boss = ตัวที่เป็นบอสของคลื่นนั้น (ออกเป็นตัวสุดท้าย)
  schedule: [
    { spitter: 3, walker: 2 },
    { spitter: 3, walker: 2 },
    { spitter: 3, walker: 2, witch: 1 },
    { spitter: 3, walker: 2, witch: 1, enchanter: 1 },
    { spitter: 3, walker: 2, witch: 1, brute: 1, boss: "brute" }, // คลื่น 5: Ravager ตัวแรกเปิดตัวเป็นมินิบอส
    { spitter: 3, walker: 2, witch: 1, evoker: 1 },
    { spitter: 3, walker: 2, witch: 1, brute: 1, enchanter: 1 },
    { spitter: 3, walker: 1, witch: 1, evoker: 1, ravrider: 1 },
    { spitter: 2, walker: 1, witch: 1, brute: 1, enchanter: 1 },
    { spitter: 2, walker: 1, enchanter: 1, illusioner: 1, boss: "illusioner" }, // คลื่น 10: Illusioner เป็นบอสท้ายคลื่น
  ],
  finaleWave: 15, // คลื่นนี้ใช้ฉากปิดท้ายแทนตาราง: Raid Captain เป็นบอส (ดู battle.js _tickFinale)
  lateRally: ["royalguard", "royalguard", "mage"], // กองเสริมของกัปตัน (ตายแล้วเป่าแตรเรียก) หลังเวฟ 15 เป็น Royal Guard 2 + Mage 1 แทน Pillager/Vindicator
  bossWaves: { 20: [{ role: "royalguard" }, { role: "royalguard" }, { role: "enchanter" }, { role: "illusioner2", boss: true }] }, // เวฟ 20: Illusioner ร่างจริง + ผู้ติดตาม
  lvl2From: 16, // หลังเวฟบอส (เวฟ 15) เท่านั้น คลื่นนี้เป็นต้นไป Vindicator (walker) / Pillager (spitter) เปลี่ยนเป็นเลเวล 2 (walker2 / spitter2)
  lateSpawn: [ // หลังเวฟบอส (16+): Royal Guard / Mage มีโอกาสโผล่ปนมาในคลื่น (โอกาส = base + step x (คลื่น - from))
    { role: "royalguard", from: 16, base: 0.35, step: 0.1 },
    { role: "mage", from: 16, base: 0.35, step: 0.1 },
  ],
  squad: true, // Pillager (caller) เรียก Vindicator (rusher) ให้บุกคนที่กำลังเล็ง / Vindicator โดนตีแล้วร้องเรียก Pillager ให้ยิงช่วย
  roles: {
    walker: {
      name: "Vindicator", color: "#7f8f96", hp: 12, squadRole: "rusher",
      skills: [Object.assign({}, ENEMY_ROLES.walker.skills[0], { name: "ฟันขวาน" })],
    },
    runner: { name: "Vex", color: "#8fb8e0", hp: 7, pack: 3 }, // เกิดเป็นกลุ่ม 3 ตัวพร้อมกัน
    spitter: {
      name: "Pillager", color: "#6f7478", hp: 12, squadRole: "caller",
      // ยิงลูกธนูจริง: ความเร็วเท่าธนู Minecraft (~60 บล็อก/วิ ≈ 14 เท่าของความเร็วเดินของ Vindicator 82px/s => 1200px/s) เห็นเส้นเล็งก่อนยิง 0.55 วินาที
      skills: [{ type: "projectile", name: "ยิงหน้าไม้", sound: "pillagerShoot", shape: "arrow", cooldown: 2.6, initialCooldown: 1.2, frame: "idle", duration: 0.75, fireDelay: 0.55, damage: 8, projectileSpeed: 1200, projectileRadius: 6, lead: true, knockback: 80 }],
    },
    brute: {
      name: "Ravager", color: "#5f4b45", hp: 50, speed: 105, // วิ่งไวขึ้นมาก (เดิม 60)
      skills: [
        Object.assign({}, ENEMY_ROLES.brute.skills[0], { step: 420 }),
        // พุ่งชนของ Ravager: ถ้าคนที่โดนกำลังตั้งการ์ดอยู่ จะทำลายการ์ด (ดาเมจเต็มไม่ถูกลด) และสตั้นต่อ guardBreakStun วินาที
        Object.assign({}, ENEMY_ROLES.brute.skills[1], { name: "พุ่งชน (ทำลายการ์ด)", maxRange: 460, breakGuard: true, guardBreakStun: 1.6, cooldown: 3.6, initialCooldown: 1.8, speedMult: 4.2, homing: 2.4 }), // พุ่งเร็วขึ้น (ความเร็ว = speed x speedMult) ถี่ขึ้น เลี้ยวตามเป้าดีขึ้น
      ],
    },
    // ---- ตัวพิเศษ (ภาพ: witch.png / evoker.png / illusioner.png / ravrider.png ในโฟลเดอร์ imageDir ยังไม่มี = เห็นเป็นบอลสี) ----
    witch: {
      name: "Witch", color: "#6b3f8f", hp: 13,
      skills: [
        // ปาขวดยาเป็นวิถีโค้ง ปัด/ตีทิ้งไม่ได้ ตกแตกสาดเป็นวง: พิษ = เสียเลือดต่อเนื่องแต่ไม่ตาย / ชะลอ = วิ่งช้าลง  ดื่มยาฟื้นเลือดเมื่อเหลือไม่ถึง 60%
        { type: "projectile", name: "ยาพิษ", shape: "potion", potion: "poison", lob: true, unblockable: true, splashR: 80, cooldown: 3.2, initialCooldown: 1.2, frame: "idle", duration: 0.7, fireDelay: 0.35, damage: 2, projectileSpeed: 340, projectileRadius: 10, poison: 6, poisonDps: 2 },
        { type: "projectile", name: "ยาชะลอ", shape: "potion", potion: "slow", lob: true, unblockable: true, splashR: 80, cooldown: 4.2, initialCooldown: 2.4, frame: "idle", duration: 0.7, fireDelay: 0.35, damage: 2, projectileSpeed: 320, projectileRadius: 10, slowOnHit: { dur: 3, mult: 0.5 } },
        { type: "drink", name: "ดื่มยาฟื้นฟู", cooldown: 9, initialCooldown: 4, frame: "idle", duration: 1.1, heal: 10, useBelow: 0.6 },
      ],
    },
    evoker: {
      name: "Evoker", color: "#c9c9d6", hp: 12, speed: 85,
      squadRole: "summoner", // สื่อสารกับกองได้: ขอความช่วยเหลือเมื่อโดนบุก / รับสัญญาณเป้าจาก Pillager แล้วตามร่ายเขี้ยว (battle.js _squad)
      // ฉลาดขึ้น: ยืนหลังเพื่อนๆ ห่างผู้เล่น 300-340 px (ยังอยู่ในระยะเขี้ยว) ถูกประชิดแล้วถอย
      kite: { keep: 300, flee: 8, strafe: 0.8, behind: true, maxDist: 340 },
      skills: [
        // เขี้ยวโผล่จากพื้นเป็นแนวตรงไปหาเป้า (ยาว ~350 px มีเส้นเตือนสั้นๆ ก่อนโผล่)
        { type: "fangs", name: "เขี้ยวพุ่งจากพื้น", cooldown: 3.4, initialCooldown: 1.6, frame: "idle", duration: 1.3, fireDelay: 0.35, count: 7, gap: 50, warn: 0.55, stagger: 0.07, fangR: 30, damage: 7, knockback: 140 },
        // เรียก Vex 3 ตัวเสมอ (มีพร้อมกันไม่เกิน 6 = เรียกซ้ำได้เมื่อเหลือไม่เกิน 3) อยู่ 14 วินาที / Evoker ตาย Vex หายหมด
        { type: "conjure", name: "เรียก Vex", conjureRole: "runner", count: 3, max: 6, life: 14, cooldown: 8, initialCooldown: 2.5, frame: "idle", duration: 1.0, fireDelay: 0.5 },
        // ฉุกเฉิน: ศัตรูเข้ามาใกล้ (closeRange) เสกเขี้ยวเป็นวงกลม 2 ชั้นรอบตัวพร้อมกัน ผลักศัตรูออก + เรียก Vex 3 ตัวในจังหวะเดียวกัน (ได้ก่อนสกิลอื่นเสมอ)
        { type: "fangs", name: "วงเขี้ยว + เรียก Vex", panic: true, closeRange: 190, ring: true, rings: [{ r: 62, n: 8 }, { r: 125, n: 14 }], conjureRole: "runner", count: 3, max: 6, life: 14, cooldown: 7, initialCooldown: 2, frame: "idle", duration: 1.2, fireDelay: 0.35, warn: 0.5, stagger: 0.02, fangR: 32, damage: 8, knockback: 260 },
      ],
    },
    illusioner: {
      name: "Illusioner", icon: "icon_illusioner", color: "#4a5fa8", hp: 16, bossHp: 32, // เป็นบอสคลื่น 10: เลือดเยอะขึ้น
      fleeOnDeath: true, // เลือดหมดแล้วไม่ตาย: วาร์ปหนีออกจากสนามและออกจากการต่อสู้ (battle.js _escape)
      kite: { keep: 340, flee: 9, strafe: 1.4 }, // ฉลาดขึ้น: พยายามอยู่ห่างผู้เล่น ≥ 340 px ถอยเมื่อโดนเข้าใกล้ วนรอบเป้าเมื่ออยู่ระยะพอดี
      evade: { chance: 0.35, cd: 2.2, dur: 0.25, slide: 110 }, // มีโอกาสหลบเมื่อโดนตี
      skills: [
        // ลำดับในรายการ = ลำดับความสำคัญ (ท่าที่พร้อมและอยู่หน้าสุดถูกใช้ก่อน) วาร์ปอยู่หน้าสุดเพื่อให้วาร์ปไปมาถี่ๆ
        // วาร์ปหนี: ใช้เมื่อผู้เล่นเข้ามาใกล้ (ภายใน closeRange) โผล่ในจุดที่ไกลผู้เล่นที่สุด แล้วยิงต่อทันที
        { type: "shadowwarp", name: "วาร์ปเงา", free: true, farthest: true, panic: true, cooldown: 1.0, initialCooldown: 0, frame: "idle", duration: 0.4, fireDelay: 0.15, phase: 0.3, closeRange: 340 }, // ศัตรูเข้าใกล้ = วาร์ปไปจุดที่ไกลที่สุดทันที (ใช้ได้ตลอด ไม่ต้องรอสนามมืด)
        // วาร์ปไปมาเรื่อยๆ แม้ศัตรูไม่ได้อยู่ใกล้ (จุดโผล่สุ่มห่างจากผู้เล่น) ยิงต่อทันทีหลังโผล่
        { type: "shadowwarp", name: "วาร์ปเงา (ไปมา)", free: true, cooldown: 1.8, initialCooldown: 1.0, frame: "idle", duration: 0.4, fireDelay: 0.15, phase: 0.3 },
        // ธนูทำให้มืดบอด: โดนแล้วสติเสีย = เล็งเพี้ยน/คูลดาวน์ช้าลง
        { type: "projectile", name: "ธนูมืดบอด", sound: "illusionerArrow", shape: "arrow", cooldown: 2.0, initialCooldown: 0.4, frame: "idle", duration: 0.75, fireDelay: 0.55, damage: 5, mindDamage: 28, projectileSpeed: 1100, projectileRadius: 6, lead: true, knockback: 60 },
        // สร้างร่างเงา 2 ตัว (ตายโดนเดียว ยิงธนูเบาๆ ได้ อยู่ 9 วินาที) ให้ผู้เล่นเล็งผิดและโดนยิงรุม
        { type: "conjure", name: "ร่างเงา", conjureRole: "decoy", count: 4, max: 4, life: 9, cooldown: 10, initialCooldown: 2, frame: "idle", duration: 0.9, fireDelay: 0.4 },
        // สนามมืดลง 10 วินาที (ผู้เล่นเห็นแค่รอบตัว) ระหว่างมืด Illusioner วาร์ปเงาไปโผล่ข้างเป้าแล้วยิงทันทีได้
        { type: "darkness", name: "ความมืดมิด", cooldown: 15, initialCooldown: 0, frame: "idle", duration: 1.2, fireDelay: 0.6, life: 10 },
        // แดชถอย: ใช้เมื่อผู้เล่นเข้ามาใกล้ พุ่งออกห่างเป้า (ไม่ต้องรอความมืด) เลี้ยวหลบกำแพงให้เอง
        { type: "dash", name: "แดชถอย", away: true, cooldown: 2.0, initialCooldown: 2.5, frame: "idle", duration: 0.5, speedMult: 3.2, damage: 6, knockback: 160, closeRange: 220 },
      ],
    },
    // Enchanter: ยืนหลังเพื่อน เสกมนตร์เสริมพลังให้พวกเดียวกัน 3 ตัวที่ใกล้ที่สุด (ดาเมจ +40% วิ่งเร็ว +25% โดนดาเมจลด 30% นาน 8 วินาที) / ไม่มีใครให้เสริมและถูกประชิดก็ใช้สมุดเวทฟาดระยะใกล้
    enchanter: {
      name: "Enchanter", color: "#5b6fd6", hp: 14, speed: 72, book: true, fmRole: "support",
      squadRole: "support", // สื่อสารกับกอง: ตอบสัญญาณบุกด้วยการเสริมมนตร์ / โดนประชิดแล้วร้องเรียกให้พวกมาช่วย (battle.js _squad)
      kite: { keep: 340, flee: 9, strafe: 1.0, behind: true, maxDist: 430 }, // ใช้ตอนถูกประชิดเท่านั้น (หนี)
      followAllies: { stay: 110, fleeDist: 170, run: 1.5 }, // วิ่งเข้าหาเพื่อนร่วมทีม (ไม่วิ่งหาศัตรู) หนีเมื่อศัตรูเข้าใกล้ไม่เกิน 170px
      skills: [
        { type: "enchant", name: "มนตร์เสริมพลัง", cooldown: 7, initialCooldown: 1.8, frame: "idle", duration: 1.0, fireDelay: 0.5, count: 3, range: 560, dur: 8, dmgMult: 1.4, takenMult: 0.7, speedMult: 1.25 },
        // ไม่ยิงเวท: ถูกประชิดแล้วใช้สมุดเวทฟาดระยะใกล้ (ผลักศัตรูออกไป)
        { type: "slash", name: "ฟาดสมุดเวท", cooldown: 1.5, initialCooldown: 0.5, frame: "idle", duration: 0.5, fireDelay: 0.25, reach: 74, arcDeg: 120, step: 120, maxRange: 95, damage: 5, knockback: 190 },
      ],
    },
    // กัปตันถือธง (คนขี่ที่ลงมาจาก Ravager): ใช้รูปเดียวกับ Pillager + ธงที่หลัง ตายแล้วเรียก Pillager 2 + Vindicator 1 วิ่งเข้ามาจากขอบสนาม
    captain: {
      name: "Pillager Captain", color: "#8a2f2f", hp: 28, speed: 84, squadRole: "caller", captain: true, fmRole: "cmd", bannerAura: { r: 250, mult: 1.4 }, // ธงกัปตัน: พวกเดียวกันในวงตีเร็วขึ้น 1.4 เท่า // ใช้รูป captain.png (ไม่มีธง)
      rally: ["spitter", "spitter", "walker"],
      skills: [{ type: "projectile", name: "ยิงหน้าไม้ (กัปตัน)", shape: "arrow", cooldown: 2.2, initialCooldown: 0.8, frame: "idle", duration: 0.75, fireDelay: 0.55, damage: 9, projectileSpeed: 1200, projectileRadius: 6, lead: true, knockback: 90 }],
    },
    // ---- เวฟ 15: Raid Captain เป่าแตร -> เรียก Royal Guard 2 + Mage 1 -> เผาสนาม (กำแพงหาย เหลือพื้นที่โล่ง มีไฟล้อมรอบ) ----
    // ภาพ: ใช้ captain.png เดิมของกัปตัน / royalguard.png / mage.png (ยังไม่มีไฟล์ = เห็นเป็นบอลสี)
    raidcaptain: {
      name: "Pillager Raid Captain Lv.3", icon: "icon_raidcaptain", iconFace: 0.69, imgScale: 1.6, color: "#8a2f2f", hp: 90, bossHp: 140, speed: 88, dmgScale: 0.5, fmRole: "cmd", bannerAura: { r: 290, mult: 1.5 },
      finale: { hornDelay: 2.0, summon: ["royalguard", "royalguard", "mage"], summonDelay: 1.3, burnDelay: 1.5 },
      skills: [
        { type: "projectile", name: "ยิงหน้าไม้ (Raid Captain)", shape: "arrow", cooldown: 2.0, initialCooldown: 1.0, frame: "idle", duration: 0.75, fireDelay: 0.55, damage: 10, projectileSpeed: 1200, projectileRadius: 6, lead: true, knockback: 90 },
        Object.assign({}, ENEMY_ROLES.walker.skills[0], { name: "ฟันดาบ", damage: 12, knockback: 230 }),
      ],
    },
    // เลเวล 2 (หลังเวฟ 15): ภาพ walker2.png / spitter2.png
    walker2: {
      name: "Vindicator Lv.2", color: "#3a3a3e", hp: 22, speed: 90, squadRole: "rusher", fmRole: "rush", // เลเวล 2 = ทนขึ้น/เร็วขึ้น ดาเมจเพิ่มแค่เล็กน้อย
      skills: [Object.assign({}, ENEMY_ROLES.walker.skills[0], { name: "ฟันขวาน", damage: 8, knockback: 190 })],
    },
    spitter2: {
      name: "Pillager Lv.2", color: "#7a2f5a", hp: 20, squadRole: "caller", fmRole: "back",
      skills: [{ type: "projectile", name: "ยิงหน้าไม้ Lv.2", sound: "pillagerShoot", shape: "arrow", cooldown: 2.4, initialCooldown: 1.0, frame: "idle", duration: 0.75, fireDelay: 0.55, damage: 11, projectileSpeed: 1250, projectileRadius: 6, lead: true, knockback: 90 }],
    },
    royalguard: {
      name: "Royal Guard", color: "#c9a64a", hp: 45, speed: 80, dmgScale: 0.5, fmRole: "front",
      skills: [
        { type: "shield", name: "ตั้งโล่", cooldown: 6, initialCooldown: 2, frame: "idle", duration: 2.4, reduce: 0.6, arcDeg: 150, shieldDist: 34, moveMult: 0.6, useNear: 230, threatRange: 420 },
        Object.assign({}, ENEMY_ROLES.walker.skills[0], { name: "ฟาดกระบอง", damage: 10, knockback: 250 }),
      ],
    },
    mage: {
      name: "Royal Mage", color: "#d2562a", hp: 24, speed: 80,
      kite: { keep: 330, flee: 9, strafe: 1.0, behind: true, maxDist: 430 },
      skills: [
        // พลังจิต: จับเป้าลอยเหวี่ยงไปมา (swing px / swingFreq) แล้วฟาดลงกำแพงหรือขอบสนามที่ใกล้ที่สุด (slamDamage + สตั้น)
        { type: "psychic", name: "พลังจิต", cooldown: 6.5, initialCooldown: 1.5, frame: "idle", duration: 3.0, fireDelay: 0.4, maxRange: 560, swing: 190, swingFreq: 3.4, slamTime: 0.7, slamSpeed: 1300, slamDamage: 12, slamMind: 10, slamStun: 0.7 },
      ],
    },
    // ภาพลวงตา (ไม่อยู่ในรายชื่อคลื่น: Illusioner เรียกขึ้นมาเอง) ใช้รูปเดียวกับ Illusioner
    // ร่างเงา: ยิงธนูเบาๆ ได้ (ดาเมจต่ำ) ตายโดนเดียว
    decoy: { name: "ร่างเงา", color: "#4a5fa8", hp: 1, imageRole: "illusioner", decoy: true, skills: [
      { type: "projectile", name: "ธนูเงา", sound: "illusionerCloneArrow", shape: "arrow", cooldown: 3.6, initialCooldown: 2, frame: "idle", duration: 0.75, fireDelay: 0.55, damage: 3, mindDamage: 8, projectileSpeed: 1000, projectileRadius: 6, lead: true, knockback: 40 },
    ] },
    ravrider: {
      name: "Pillager ขี่ Ravager", color: "#5f4b45", hp: 50, speed: 105, squadRole: "caller",
      dismountRole: "captain", // Ravager ล้ม Pillager กระโดดลงมาเป็นกัปตันถือธง สู้ต่อด้วยตัวเอง (ตายแล้วเรียกพวกมาเพิ่ม)
      skills: [
        Object.assign({}, ENEMY_ROLES.brute.skills[0], { name: "ทุบ (Ravager)", damage: 11, step: 420 }),
        Object.assign({}, ENEMY_ROLES.brute.skills[1], { name: "พุ่งชนทะลวง (ทำลายการ์ด)", maxRange: 460, damage: 13, breakGuard: true, guardBreakStun: 1.4, cooldown: 3.8, initialCooldown: 2, speedMult: 4.2, homing: 2.4 }),
        // คนขี่บนหลังยิงหน้าไม้ใส่ระหว่างที่ Ravager ยังไม่ได้ใช้ท่า
        { type: "projectile", name: "ยิงหน้าไม้ (คนขี่)", shape: "arrow", cooldown: 3.0, initialCooldown: 1.6, frame: "idle", duration: 0.75, fireDelay: 0.55, damage: 8, projectileSpeed: 1200, projectileRadius: 6, lead: true, knockback: 80 },
      ],
    },
  },
};
// ---- เวฟ 20: Illusioner ร่างจริง (บอสใหญ่) กลับมาหลังหนีในเวฟ 10 ----
// ภาพ: illusioner2.png (ยืน) / illusioner2_shoot.png (ยิง) / illusioner2_cast.png (ร่ายเวท) / illusionerclone.png (ร่างเงา)
// ธนูน้ำเงินระเบิดได้ (blue + blastR): โดนแล้วระเบิดสาดรอบจุดที่โดน
{
  const R = ENEMY_CATEGORIES.mc_pillager.roles, ill = R.illusioner.skills;
  const castFrame = (s, extra) => Object.assign({}, s, { frame: "cast" }, extra || {});
  R.illusioner2 = {
    name: "Illusioner (ร่างจริง)", icon: "icon_illusioner2", color: "#5aa0ff", hp: 160, bossHp: 240, speed: 96, radius: 34,
    frames: { shoot: "illusioner2_shoot", cast: "illusioner2_cast" },
    kite: { keep: 340, flee: 9, strafe: 1.4 },
    evade: { chance: 0.3, cd: 2.4, dur: 0.25, slide: 120 },
    skills: [
      castFrame(ill[0]),
      castFrame(ill[1]),
      // ไม้ตาย: สนามมืด + เรียกร่างเงา 20 ตัวกระจายทั่วสนาม ครบ time วินาทีทุกตัวยิงใส่ฮีโร่ที่ใกล้ที่สุดแล้วหายไป
      // ไม่เผยตัวจริง: ฮีโร่ต้องไล่ตีหาเองจากร่างปลอม ถ้าตีโดนตัวจริงทันก่อนหมดเวลา = ร่างเงาหายหมดโดยไม่ยิง
      { type: "darkvolley", name: "ไม้ตาย: ร่างเงาในความมืด", conjureRole: "decoy3", count: 20, time: 3, cooldown: 26, initialCooldown: 9, frame: "idle", // ท่ายืนเหมือนร่างเงา ไม่เผยว่าตัวไหนเป็นตัวจริง
        duration: 3.3, fireDelay: 0.3 },
      { type: "projectile", name: "ธนูน้ำเงินระเบิด", sound: "illusionerFireworkLaunch", shape: "arrow", blue: true, blastR: 130, blastMult: 0.8, blastSelf: true, cooldown: 2.3, initialCooldown: 0.6, frame: "shoot", duration: 0.8, fireDelay: 0.55, damage: 13, mindDamage: 20, projectileSpeed: 1100, projectileRadius: 8, lead: true, knockback: 220 },
      { type: "projectile", name: "ห่าธนูน้ำเงิน", sound: "illusionerFireworkLaunch", shape: "arrow", blue: true, blastR: 95, blastMult: 0.7, blastSelf: true, count: 3, interval: 0.22, spread: 0.3, cooldown: 7.5, initialCooldown: 3, frame: "shoot", duration: 1.0, fireDelay: 0.55, damage: 8, mindDamage: 10, projectileSpeed: 1000, projectileRadius: 7, lead: true, knockback: 140 },
      castFrame(ill[3], { conjureRole: "decoy2" }),
      castFrame(ill[4]),
      ill[5],
    ],
  };
  // ร่างเงาของไม้ตาย: ยืนนิ่งในความมืด ไม่ยิงเอง (battle-enemies.js _tickDarkVolley สั่งยิงพร้อมกันตอนหมดเวลา)
  R.decoy3 = { name: "ร่างเงา", color: "#5aa0ff", hp: 1, speed: 0, radius: 34, imageRole: "illusioner2", // หน้าตา/ขนาดเหมือนตัวจริงทุกอย่าง ให้แยกไม่ออก
    decoy: true, skills: [
    { type: "projectile", name: "ธนูเงา (ไม้ตาย)", sound: "illusionerCloneArrow", shape: "arrow", cooldown: 999, initialCooldown: 999, frame: "idle", duration: 0.5, fireDelay: 0.3, damage: 4, mindDamage: 10, projectileSpeed: 1100, projectileRadius: 6, lead: true, knockback: 50 },
  ] };
  R.decoy2 = { name: "ร่างเงา", color: "#5aa0ff", hp: 1, imageRole: "illusionerclone", decoy: true, skills: [
    { type: "projectile", name: "ธนูเงา", sound: "illusionerCloneArrow", shape: "arrow", cooldown: 3.4, initialCooldown: 2, frame: "idle", duration: 0.75, fireDelay: 0.55, damage: 4, mindDamage: 8, projectileSpeed: 1000, projectileRadius: 6, lead: true, knockback: 40 },
  ] };
}
ENEMY_CATEGORIES.mc_monster = {
  name: "Minecraft · Monster",
  mcDeath: true,
  icon: "🕷️",
  desc: "มอนสเตอร์กลางคืน: Zombie · Spider · Skeleton · Creeper · Enderman บอสคลื่น 10",
  skin: "sprite",
  imageDir: "assets/enemies/mc_monster/",
  // ตารางรายคลื่น รวม 10 คลื่น: Zombie (walker) 30 · Skeleton (spitter) 13 · Spider (runner) 10 · Creeper 8 (คลื่น 3-10 คลื่นละ 1) · Enderman (brute) 1 = บอสท้ายคลื่น 10
  schedule: [
    { walker: 3, spitter: 1, runner: 1 },
    { walker: 3, spitter: 1, runner: 1 },
    { walker: 3, spitter: 1, runner: 1, creeper: 1 },
    { walker: 3, spitter: 1, runner: 1, creeper: 1 },
    { walker: 3, spitter: 1, runner: 1, creeper: 1 },
    { walker: 3, spitter: 1, runner: 1, creeper: 1 },
    { walker: 3, spitter: 2, runner: 1, creeper: 1 },
    { walker: 3, spitter: 2, runner: 1, creeper: 1 },
    { walker: 3, spitter: 2, runner: 1, creeper: 1 },
    { walker: 3, spitter: 1, runner: 1, creeper: 1, brute: 1, boss: "brute" },
  ],
  roles: {
    walker: { name: "Zombie", color: "#5f9a58", hp: 10 },
    // Spider ขนาดเท่า Zombie/Skeleton (26) ยังวิ่งไวและกระโจนใส่เหมือนเดิม
    runner: { name: "Spider", color: "#4a3d44", radius: 28, hp: 8 },
    // Skeleton ยิงธนูจริง (กระสุนลูกธนู เล็กนำเป้า มีเส้นเล็งก่อนยิง)
    creeper: { name: "Creeper", hp: 10, color: "#4caf50" }, // ภาพ: creeper.png
    spitter: {
      name: "Skeleton", hp: 10, color: "#cfd2c8",
      skills: [
        { type: "projectile", name: "ยิงธนู", shape: "arrow", cooldown: 2.6, initialCooldown: 1.2, frame: "idle", duration: 0.75, fireDelay: 0.55, damage: 5, projectileSpeed: 1000, projectileRadius: 6, lead: true, knockback: 50 },
      ],
    },
    // Enderman ตัวใหญ่กว่านิดนึง (32) วาร์ปไปๆ มาๆ: วาร์ปไปหลังเป้าแล้วทุบทันที / ถูกประชิดแล้ววาร์ปหนี
    brute: {
      name: "Enderman", color: "#3b2a50", radius: 35, hp: 20, bossHp: 40,
      evade: { chance: 0.25, cd: 2.4, dur: 0.2, slide: 90 },
      skills: [
        Object.assign({}, ENEMY_ROLES.brute.skills[0], { damage: 13, step: 360 }),
        { type: "shadowwarp", name: "วาร์ปจู่โจม", free: true, mode: "behind", then: "slash", ender: true, farRange: 170, cooldown: 3.0, initialCooldown: 1.8, frame: "idle", duration: 0.55, fireDelay: 0.2, phase: 0.3 },
        { type: "shadowwarp", name: "วาร์ปหนี", free: true, ender: true, closeRange: 130, cooldown: 2.6, initialCooldown: 4, frame: "idle", duration: 0.5, fireDelay: 0.15, phase: 0.35 },
      ],
    },
  },
};

const DEFAULT_ENEMY_CATEGORY = "zombie";
const WAVE_TOTAL_CHOICES = [5, 10, 15, 20, 0]; // 0 = ไม่จำกัด (เล่นจนตาย)
const BRUTE_DEBUT_WAVE = 5; // คลื่นที่ brute โผล่ครั้งแรกเป็นมินิบอส (บอสจริงเพิ่มภายหลัง)

// คีย์ของศัตรู ใช้เป็นคีย์ภาพ/สไตล์บอล เช่น "zombie_walker"
const enemyKey = (cat, role) => cat + "_" + role;

// สร้าง def ของศัตรูสำหรับคลื่นที่ n (คลื่นสูงขึ้น = อึด/แรง/เร็วขึ้นเล็กน้อย)
function makeEnemyDef(catId, role, n, boss, minion) {
  const cat = ENEMY_CATEGORIES[catId] || ENEMY_CATEGORIES[DEFAULT_ENEMY_CATEGORY];
  const ov = cat.roles[role];
  const tpl = ENEMY_ROLES[role] || ENEMY_ROLES[ov.baseRole || "walker"]; // role ใหม่ที่ไม่มีแม่แบบกลาง ใช้ walker เป็นฐาน (ขนาด/เลือด/ความเร็วหมวดกำหนดเองอยู่แล้ว)
  // ศัตรูไม่เก่งขึ้นตามเวฟ (เลือด/ดาเมจ/ความเร็วคงที่ทุกคลื่น) ความยากมาจากจำนวนและชนิดของศัตรูแทน
  const hpM = 1, dmgM = 1, spM = 1;
  return {
    __enemy: true,
    __key: enemyKey(catId, role),
    name: ov.name,
    color: ov.color,
    hp: boss && ov.bossHp ? ov.bossHp : ov.hp !== undefined ? ov.hp : Math.round(tpl.hp * hpM), // หมวดที่กำหนด hp เอง = ใช้ค่านั้นตลอดทุกคลื่น
    speed: Math.round((ov.speed || tpl.speed) * spM), // หมวดกำหนดความเร็วเองได้ (ov.speed)
    radius: ov.radius || tpl.radius, // หมวดกำหนดขนาดเองได้ (ov.radius)
    kite: ov.kite || null, // รักษาระยะ (ถอย/วนรอบเป้า) ดู battle.js _kite
    book: !!ov.book, // Enchanter: วาดสมุดเวทลอยข้างตัว
    followAllies: ov.followAllies || null, // วิ่งเข้าหาเพื่อนร่วมทีมแทนศัตรู (Enchanter) ดู battle.js _followAllies
    evade: ov.evade || null, // หลบเมื่อโดนตี (ใช้ระบบ def.evade เดิม)
    haste: ov.haste || 0, // เร่งเวลาตัวเองตลอดเวลา (Beru) ดู battle.js def.haste
    fleeOnDeath: !!ov.fleeOnDeath, // เลือดหมดแล้ววาร์ปหนีแทนตาย (Illusioner)
    finale: ov.finale && !minion ? Object.assign({}, ov.finale, { defs: ov.finale.summon.map((r) => Object.assign(makeEnemyDef(catId, r, n, false, true), { pack: 1 })) }) : null, // ฉากปิดท้าย (Raid Captain)
    skin: cat.skin,
    boss: !!boss, // true เฉพาะมินิบอสตอน brute เปิดตัว (HUD แถบเลือดแดง/เพลงบอส/แบนเนอร์)
    frames: Object.assign({ idle: cat.skin === "sprite" ? cat.imageDir + (ov.imageRole || role) + ".png" : "" },
      cat.skin === "sprite" && ov.frames ? Object.fromEntries(Object.entries(ov.frames).map(([k, v]) => [k, cat.imageDir + v + ".png"])) : {}), // ท่าอื่น (ยิง/ร่าย) ของศัตรูที่มีหลายภาพ
    icon: cat.skin === "sprite" && ov.icon ? cat.imageDir + ov.icon + ".png" : "", // รูปหน้าไว้โชว์ตอนมินิบอสมา
    imgScale: ov.imgScale || 1, // คูณขนาดภาพตอนวาด (ภาพที่มีธง/ของยื่นสูง: ขยายให้ "หน้า" ใหญ่เท่าตัวอื่น ส่วนธงปล่อยให้เกินออกไป)
    decoy: !!ov.decoy, // ภาพลวงตา: วาดโปร่งแสงกะพริบ
    mcDeath: !!cat.mcDeath && !ov.decoy, // ตายแบบ Minecraft (ล้ม 90° เรืองแดง) ร่างเงาไม่ใช้
    squad: !!cat.squad, // กองโจมตี: สมาชิกสื่อสารกันได้ (battle.js _squad)
    squadRole: ov.squadRole || null,
    bannerAura: ov.bannerAura || null, // วงออร่าธง: พวกเดียวกันในรัศมี r ตีเร็วขึ้น mult เท่า (battle.js _tickBanners)
    fmRole: ov.fmRole || null, // บทบาทในแนวรบ (battle.js _formation): front | back | support | rush
    pack: minion ? 1 : ov.pack || 1, // เกิดทีละกี่ตัว (Vex = 3) นับเป็น 1 รายการในคลื่น
    skills: (ov.skills || tpl.skills).map((s) => {
      const o = Object.assign({}, s);
      if (s.damage !== undefined) o.damage = Math.max(1, Math.round(s.damage * dmgM));
      if (s.conjureRole && !minion) { // สมุนที่เรียก: สร้าง def ไว้ล่วงหน้า (ตามคลื่นเดียวกัน) เกิดทีละตัว ไม่ใช่เป็นกลุ่ม
        o.spawnDef = Object.assign(makeEnemyDef(catId, s.conjureRole, n, false, true), { pack: 1 });
      }
      return o;
    }),
    captain: !!ov.captain, // กัปตัน: ตายแล้วเป่าแตรเรียกกองเสริม
    rallyDefs: ov.rally ? (cat.lateRally && cat.finaleWave && n > cat.finaleWave ? cat.lateRally : ov.rally).map((r) => Object.assign(makeEnemyDef(catId, r, n, false, true), { pack: 1 })) : null, // ตายแล้วเรียกพวกเหล่านี้เข้ามา (battle.js _tickMinions)
    dismountDef: ov.dismountRole && !minion ? makeEnemyDef(catId, ov.dismountRole, n, false, true) : null,
  };
}

// ---------- อัพเกรดหลังจบคลื่นที่หาร 5 ลงตัว (5, 10, 15, ...) ----------
// ผู้เล่นเลือก 1 ใน 3 (สุ่มจากรายการนี้) หรือให้ระบบสุ่มให้ (waveCfg.upgrade = "random") ผลอยู่ตลอดรอบ ดู battle.js _applyUpgrade
// ระดับความหายาก: ยิ่งสูงยิ่งออกยาก  w = น้ำหนักสุ่มพื้นฐาน, grow = น้ำหนักที่เพิ่มต่อคลื่น (ยิ่งเล่นลึกยิ่งมีโอกาสเจอของดี)
const ALLY_RESPAWN_WAVES = 3; // พันธมิตรจากอัพเกรด (Golem / Wolf / Bee) ตายแล้วกลับมาอีกกี่คลื่นถัดไป
const UPGRADE_TIERS = {
  common:    { name: "Common",    th: "ธรรมดา",   color: "#b8c2d0", w: 50, grow: 0 },
  rare:      { name: "Rare",      th: "หายาก",    color: "#4aa3ff", w: 30, grow: 0.3 },
  epic:      { name: "Epic",      th: "เอปิก",    color: "#b866ff", w: 14, grow: 0.5 },
  legendary: { name: "Legendary", th: "ตำนาน",    color: "#ffc233", w: 5,  grow: 0.4 },
  ancient:   { name: "Ancient",   th: "โบราณ",    color: "#ff5a3c", w: 2,  grow: 0.2 },
  unique:    { name: "Unique",    th: "ยูนีค",     color: "#38e8d0", w: 1,  grow: 0.1 },
};
const UPGRADES = {
  golem:  { tier: "epic", img: "assets/upgrades/golem.png", icon: "🤖", name: "Iron Golem", desc: "เรียกไอรอนโกเลมมาช่วยสู้ ตัวใหญ่ทนมาก ทุบแรงจนศัตรูกระเด็น" },
  wolves: { tier: "rare", img: "assets/upgrades/wolves.png", icon: "🐺", name: "Wolf Pack", desc: "หมาป่า 3 ตัววิ่งไวช่วยกัดศัตรู" },
  bees:   { tier: "common", img: "assets/upgrades/bees.png", icon: "🐝", name: "Bee Hive", desc: "ฝูงผึ้ง 5 ตัวบินต่อยศัตรูไม่หยุด" },
  revive: { tier: "epic", icon: "💖", name: "ชุบชีวิตเพื่อน", desc: "ชุบเพื่อนที่ตายแล้วกลับมา เลือด 60% (ออกเฉพาะตอนมีเพื่อนตาย)" },
  apple:  { tier: "ancient", icon: "🍏", name: "Enchanted Golden Apple", desc: "ทุกคนเลือดสูงสุด +50% และฟื้นเลือด (เพื่อนที่ตายถูกชุบเต็มเลือด)" },
  beacon: { tier: "unique", img: "assets/upgrades/beacon.png", icon: "🔆", name: "Beacon", desc: "ตั้งกลางแมพ ยิ่งอยู่ใกล้ยิ่งฟื้นเลือดเร็ว (สูงสุด 3%/วิ) ยิ่งห่างยิ่งลดลงจนไม่ได้เลย (เลือกซ้ำ = แรงขึ้น)" },
  totem:  { tier: "legendary", img: "assets/upgrades/totem.png", icon: "🗿", name: "Totem of Undying", desc: "ทุกคนกันตายได้คนละ 1 ครั้ง ฟื้นเลือด 50%" },
};

// พันธมิตรของผู้เล่น (ได้จากอัพเกรด): วาดเป็นบอลสี ไม่ใช่หมวดที่เลือกเล่นได้ (hidden)
ENEMY_CATEGORIES.mc_ally = {
  name: "พันธมิตร", icon: "🛡️", desc: "", hidden: true, skin: "sprite", imageDir: "assets/allies/",
  roles: {
    irongolem: { name: "Iron Golem", color: "#cfd3d6", hp: 170, speed: 70, radius: 36, skills: [Object.assign({}, ENEMY_ROLES.walker.skills[0], { name: "ทุบ", cooldown: 1.7, reach: 92, arcDeg: 130, maxRange: 110, damage: 14, knockback: 520 })] },
    wolf: { name: "Wolf", color: "#b9b9b9", hp: 24, speed: 160, radius: 17, skills: [Object.assign({}, ENEMY_ROLES.walker.skills[0], { name: "กัด", cooldown: 0.85, initialCooldown: 0.3, reach: 52, arcDeg: 100, step: 160, maxRange: 66, damage: 5, knockback: 60 })] },
    // Igris (อัศวินเงา ของ Jin-Woo): ถูกเรียกด้วยท่า "Arise" ตอน Jin-Woo สู้คนเดียว ใส่รูปที่ assets/allies/igris.png (ไม่มี = บอลสีแดงเข้ม)
    igris: { name: "Igris", color: "#b3202e", hp: 95, speed: 185, radius: 40, skills: [
      Object.assign({}, ENEMY_ROLES.walker.skills[0], { name: "ฟันรัวอัศวิน", combo: { hits: 3, every: 0.12, finalMult: 1.8, knock: 40, fxCycle: ["jw_cut", "jw_cross"], finalFx: "jw_thrust" }, cooldown: 3.2, initialCooldown: 0.8, duration: 0.55, fireDelay: 0.1, reach: 120, arcDeg: 120, step: 700, maxRange: 190, damage: 4, knockback: 120 }),
      Object.assign({}, ENEMY_ROLES.walker.skills[0], { name: "ฟันดาบ", fx: "jw_slash", cooldown: 1.1, initialCooldown: 0.3, duration: 0.4, fireDelay: 0.16, reach: 115, arcDeg: 110, step: 560, maxRange: 150, damage: 7, knockback: 100 }),
      { type: "dash", name: "พุ่งฟัน", cooldown: 4.5, initialCooldown: 1.5, frame: "idle", duration: 0.45, speedMult: 3.2, homing: 2, damage: 9, knockback: 220 },
      { type: "shield", name: "ตั้งรับ", cooldown: 8, initialCooldown: 3, frame: "idle", duration: 1.6, reduce: 0.7, arcDeg: 140, shieldDist: 38, moveMult: 0.7, useNear: 200, threatRange: 380 },
      Object.assign({}, ENEMY_ROLES.walker.skills[0], { name: "ฟันกวาดวงกว้าง", fx: "jw_slash", cooldown: 6, initialCooldown: 2.5, duration: 0.7, fireDelay: 0.3, reach: 150, arcDeg: 300, step: 200, maxRange: 140, damage: 11, knockback: 380 }),
    ] },
    // Tusk (Elite สายเวท): ยิงไฟไกล 2 แบบ ช้าแต่แรง
    tusk: { name: "Tusk", color: "#a04020", hp: 150, speed: 105, radius: 38, skills: [
      { type: "projectile", name: "ลูกไฟ", cooldown: 1.5, initialCooldown: 0.5, frame: "idle", duration: 0.45, fireDelay: 0.25, damage: 9, projectileSpeed: 400, projectileRadius: 12 },
      { type: "projectile", name: "ลูกไฟหนัก", cooldown: 4.5, initialCooldown: 2.0, frame: "idle", duration: 0.7, fireDelay: 0.45, damage: 20, projectileSpeed: 320, projectileRadius: 20, knockback: 260 },
      { type: "projectile", name: "ลูกไฟรัว", count: 5, interval: 0.12, cooldown: 6, initialCooldown: 2.5, frame: "idle", duration: 1.0, fireDelay: 0.3, damage: 6, projectileSpeed: 460, projectileRadius: 10 },
      { type: "dash", name: "แดชถอย", away: true, cooldown: 5, initialCooldown: 3, frame: "idle", duration: 0.45, speedMult: 3, damage: 0, knockback: 0, closeRange: 200 },
      { type: "shockwave", name: "คลื่นเวทระเบิด", cooldown: 9, initialCooldown: 4, frame: "idle", duration: 0.8, fireDelay: 0.35, damage: 14, damageFar: 6, waveSpeed: 420, waveRange: 380, waveArcDeg: 360, knockback: 420 },
    ] },
    // Elite ของ Jin-Woo (Arise): เสกได้ทีละตัวเดียว สุ่มจาก sk.elites ใส่รูปที่ assets/allies/<role>.png (ไม่มี = บอลสี)
    beru: { name: "Beru", color: "#7a1030", hp: 130, speed: 300, haste: 2, radius: 34, skills: [
      Object.assign({}, ENEMY_ROLES.walker.skills[0], { name: "กรงเล็บรัว", combo: { hits: 4, every: 0.1, finalMult: 1.6, knock: 40, fxCycle: ["jw_cut", "jw_cross"], finalFx: "jw_thrust" }, cooldown: 2.6, initialCooldown: 0.6, duration: 0.6, fireDelay: 0.1, reach: 105, arcDeg: 120, step: 800, maxRange: 180, damage: 3.5, knockback: 100 }),
      Object.assign({}, ENEMY_ROLES.walker.skills[0], { name: "กัด", fx: "jw_slash", cooldown: 0.9, initialCooldown: 0.2, duration: 0.35, fireDelay: 0.14, reach: 90, arcDeg: 100, step: 520, maxRange: 130, damage: 6, knockback: 80 }),
      { type: "shadowwarp", name: "วาร์ปตามล่า", free: true, mode: "behind", anyFoe: true, blitz: true, then: "slash", thenCombo: true, ender: true, farRange: 90, cooldown: 2.2, initialCooldown: 0.8, frame: "idle", duration: 0.5, fireDelay: 0.12, phase: 0.25 },
      { type: "dash", name: "พุ่งกระโจน", cooldown: 3.6, initialCooldown: 1.2, frame: "idle", duration: 0.4, speedMult: 3.6, homing: 2.4, damage: 8, knockback: 200 },
      Object.assign({}, ENEMY_ROLES.walker.skills[0], { name: "ฟันกรงเล็บวงกว้าง", cooldown: 5.5, initialCooldown: 2.5, duration: 0.6, fireDelay: 0.22, reach: 125, arcDeg: 300, step: 240, maxRange: 140, damage: 9, knockback: 300 }),
    ] },
    iron: { name: "Iron", color: "#9aa0b4", hp: 160, speed: 150, radius: 38, skills: [
      Object.assign({}, ENEMY_ROLES.walker.skills[0], { name: "ฟาดดาบหนัก", fx: "jw_slash", cooldown: 1.5, initialCooldown: 0.4, duration: 0.5, fireDelay: 0.2, reach: 118, arcDeg: 130, step: 520, maxRange: 150, damage: 10, knockback: 280 }),
      { type: "shield", name: "ยกโล่", cooldown: 7, initialCooldown: 2.5, frame: "idle", duration: 2.2, reduce: 0.65, arcDeg: 150, shieldDist: 36, moveMult: 0.6, useNear: 220, threatRange: 400 },
      { type: "shockwave", name: "กระแทกพื้น", cooldown: 7.5, initialCooldown: 3, frame: "idle", duration: 0.7, fireDelay: 0.3, damage: 16, damageFar: 8, stunNear: 0.8, stunRange: 0.5, waveSpeed: 440, waveRange: 330, waveArcDeg: 120, knockback: 400 },
    ] },
    tank: { name: "Tank", color: "#6b5a44", hp: 230, speed: 95, radius: 44, skills: [
      Object.assign({}, ENEMY_ROLES.walker.skills[0], { name: "ทุบหมี", cooldown: 2.0, initialCooldown: 0.6, duration: 0.6, fireDelay: 0.25, reach: 110, arcDeg: 140, step: 300, maxRange: 130, damage: 14, knockback: 460 }),
      { type: "dash", name: "พุ่งชนหมี", cooldown: 6, initialCooldown: 2.5, frame: "idle", duration: 0.6, speedMult: 3.4, homing: 1.4, damage: 15, knockback: 520 },
      { type: "shockwave", name: "คำรามสะเทือน", cooldown: 9, initialCooldown: 4, frame: "idle", duration: 0.8, fireDelay: 0.35, damage: 12, damageFar: 6, stunNear: 1.0, stunRange: 0.5, waveSpeed: 420, waveRange: 340, waveArcDeg: 360, knockback: 380 },
      { type: "shield", name: "ตั้งการ์ด", cooldown: 8, initialCooldown: 3, frame: "idle", duration: 2.4, reduce: 0.7, arcDeg: 180, shieldDist: 42, moveMult: 0.5, useNear: 240, threatRange: 420 },
    ] },
    bee: { name: "Bee", color: "#f2c230", hp: 9, speed: 195, radius: 12, skills: [Object.assign({}, ENEMY_ROLES.walker.skills[0], { name: "ต่อย", cooldown: 0.7, initialCooldown: 0.2, reach: 40, arcDeg: 90, step: 140, maxRange: 52, damage: 3, knockback: 20 })] },
  },
};

// รายชื่อศัตรูของคลื่นที่ n: [{role, boss}] heroes = จำนวนผู้เล่น (คนเยอะ = ศัตรูเยอะขึ้น)
function waveRoster(n, heroes, rng, mix, extras, schedule) {
  rng = rng || Math.random;
  if (schedule && schedule.length) { // หมวดที่มีตารางรายคลื่น: คลื่น 1-10 ตามตาราง เกิน 10 (เล่นไม่จำกัด) วนตารางซ้ำและเพิ่มจำนวนรอบละ 25%
    const row = schedule[(n - 1) % schedule.length];
    const mult = 1 + 0.25 * Math.floor((n - 1) / schedule.length);
    const lst = [];
    for (const [role, k] of Object.entries(row)) {
      if (role === "boss") continue;
      const c = role === row.boss ? k : Math.round(k * mult);
      for (let i = 0; i < c; i++) lst.push({ role, boss: role === row.boss && i === 0 });
    }
    const boss = lst.filter((e) => e.boss), rest = lst.filter((e) => !e.boss);
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    return rest.concat(boss).slice(0, 48); // บอสออกเป็นตัวสุดท้าย
  }
  mix = mix || {};
  const scale = 1; // จำนวนศัตรูไม่เพิ่มตามจำนวนผู้เล่น (heroes ไม่ใช้แล้ว)
  const cnt = (v) => Math.round(v * scale);
  const list = [];
  const add = (role, k, boss) => { for (let i = 0; i < k; i++) list.push({ role, boss: !!boss }); };
  add("walker", cnt((3 + n * 1.6) * (mix.walker || 1)));
  if (n >= 2) add("runner", cnt((n - 1) * 1.1 * (mix.runner || 1)));
  if (n >= 3) add("spitter", cnt((n - 2) * 0.8 * (mix.spitter || 1)));
  if (n === BRUTE_DEBUT_WAVE) add("brute", 1, true); // เปิดตัว: มินิบอส 1 ตัว
  else if (n > BRUTE_DEBUT_WAVE) add("brute", Math.max(1, Math.round((n - BRUTE_DEBUT_WAVE) / 3))); // หลังจากนั้น: ตัวอึดธรรมดา
  for (const [role, ex] of Object.entries(extras || {})) { // role พิเศษของหมวด (Witch / Evoker / ...)
    if (n >= ex.from) add(role, Math.max(1, Math.round((n - ex.from + 1) * ex.per)));
  }
  for (let i = list.length - 1; i > 0; i--) { // สลับลำดับ ให้ตัวหลากชนิดทยอยออกมาปนกัน
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.slice(0, 48);
}

// ตั้งค่าที่ส่งให้ Battle.startSurvival
function surviveConfig(catId, total, heroes) {
  return {
    category: catId,
    total, // 0 = ไม่จำกัด
    formationFrom: (ENEMY_CATEGORIES[catId] || {}).lvl2From || 0, // เวฟที่เริ่มตั้งแนวรบ (Illager เลเวล 2)
    maxAlive: 9, // อยู่บนสนามพร้อมกันไม่เกินนี้ ที่เหลือรอทยอยเข้า (ไม่เปลี่ยนตามจำนวนผู้เล่น)
    breakT: 3.2, // พักระหว่างคลื่น (วินาที)
    firstT: 2.5, // รอก่อนคลื่นแรก
    healFrac: 0.3, // จบคลื่นฟื้นเลือดผู้เล่นที่ยังรอด 30%
    spawn: (n, rng) => {
      const cat = ENEMY_CATEGORIES[catId] || {};
      if (cat.finaleWave === n) return [makeEnemyDef(catId, "raidcaptain", n, true)];
      if (cat.bossWaves && cat.bossWaves[n]) return cat.bossWaves[n].map((r) => makeEnemyDef(catId, r.role, n, !!r.boss)); // คลื่นบอสที่กำหนดรายชื่อเอง (เวฟ 20 Illusioner ร่างจริง)
      const roster = waveRoster(n, heroes, rng, cat.mix, cat.extras, cat.schedule);
      for (const ls of cat.lateSpawn || []) { // Royal Guard / Mage โผล่ปนก่อนเวฟบอส (สุ่ม)
        if (n >= ls.from && rng() < ls.base + ls.step * (n - ls.from)) roster.splice(Math.floor(rng() * (roster.length + 1)), 0, { role: ls.role, boss: false });
      }
      if (cat.lvl2From && n >= cat.lvl2From) { // หลังเวฟ 15: ตั้งแนวรบ ต้องมี Royal Guard กันหน้าเสมอ (คนเยอะ = เพิ่ม) และมี Enchanter หนุนหลังเมื่อกองใหญ่พอ
        const cnt = (r) => roster.filter((x) => x.role === r).length;
        const wantG = Math.min(3, 1 + Math.floor(roster.length / 5));
        for (let i = cnt("royalguard"); i < wantG; i++) roster.splice(Math.floor(rng() * (roster.length + 1)), 0, { role: "royalguard", boss: false });
        if (roster.length >= 5 && !cnt("enchanter")) roster.splice(Math.floor(rng() * (roster.length + 1)), 0, { role: "enchanter", boss: false });
      }
      const up = cat.lvl2From && n >= cat.lvl2From ? { walker: "walker2", spitter: "spitter2" } : {};
      return roster.map((r) => makeEnemyDef(catId, up[r.role] || r.role, n, r.boss));
    },
  };
}


// ---------- แผนที่ป้อม Raid (หมวด Illager): 3x3 ห้อง ห้องกลางเป็นลานให้ผู้เล่น อีก 8 ห้องเป็นที่ศัตรูออกมา ----------
// walls = สี่เหลี่ยมตันที่กันทุกอย่าง (ผนัง เสา ลัง) ยกเว้นของที่ลอยสูง / rooms[].spawns = จุดที่ศัตรูโผล่ / doors = ช่องประตู (ไว้วาด)
function buildRaidMap() {
  const S = 600, T = 36, DW = 170, N = 3;
  const walls = [], doors = [], rooms = [];
  const wall = (x, y, w, h, kind) => walls.push({ x, y, w, h, kind: kind || "wall" });
  for (let line = 1; line < N; line++) {
    for (let k = 0; k < N; k++) {
      const dc = k * S + S / 2 + (((k + line) % 2) ? 55 : -55); // ประตูเยื้องกลางผนังเล็กน้อย
      const a = k * S, b = (k + 1) * S;
      // ผนังแนวตั้ง x = line*S (เว้นช่องประตู)
      wall(line * S - T / 2, a, T, dc - DW / 2 - a);
      wall(line * S - T / 2, dc + DW / 2, T, b - (dc + DW / 2));
      doors.push({ x: line * S - T / 2, y: dc - DW / 2, w: T, h: DW, vertical: true });
      // ผนังแนวนอน y = line*S
      const dc2 = k * S + S / 2 + (((k + line) % 2) ? -55 : 55);
      wall(a, line * S - T / 2, dc2 - DW / 2 - a, T);
      wall(dc2 + DW / 2, line * S - T / 2, b - (dc2 + DW / 2), T);
      doors.push({ x: dc2 - DW / 2, y: line * S - T / 2, w: DW, h: T, vertical: false });
    }
  }
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const x = c * S, y = r * S, court = c === 1 && r === 1;
    const sz = court ? 70 : 56;
    for (const [ox, oy] of [[150, 150], [450, 150], [150, 450], [450, 450]]) wall(x + ox - sz / 2, y + oy - sz / 2, sz, sz, court ? "pillar" : "post");
    if (!court) { // ลังสินค้า/ถังมุมห้อง
      wall(x + 62, y + 62, 46, 46, "crate"); wall(x + 492, y + 492, 46, 46, "crate");
      if ((r + c) % 2) wall(x + 492, y + 62, 46, 46, "crate"); else wall(x + 62, y + 492, 46, 46, "crate");
    }
    const ids = ["nw", "n", "ne", "w", "court", "e", "sw", "s", "se"];
    rooms.push({
      id: ids[r * N + c], kind: court ? "court" : "room", x, y, w: S, h: S,
      spawns: court ? [] : [{ x: x + 300, y: y + 300 }, { x: x + 300, y: y + 210 }, { x: x + 300, y: y + 390 }, { x: x + 215, y: y + 300 }, { x: x + 385, y: y + 300 }],
    });
  }
  return { id: "raid", w: S * N, h: S * N, thick: T, walls, doors, rooms, start: { x: S * 1.5, y: S * 1.5 } };
}

// ---------- แผนที่หมวด Skibidi: คอมเพล็กซ์ห้องน้ำ/ท่อระบายน้ำ 1800x1800 (ขนาดเท่าป้อม Raid) ----------
// ไม่ใช่ห้องสี่เหลี่ยมซ้ำๆ: แต่ละโซนมีโครงสร้างต่างกัน = แถวคอกส้วม (หวี) / เคาน์เตอร์อ่างล้างหน้า / ท่อระบายน้ำคดเคี้ยว / ห้องแล็บคอนโซล / ลานเสาท่อ / ท่อลมซิกแซก / ลานกลางมีโถยักษ์
// rooms[] = โซนที่ศัตรูโผล่ (พื้นที่เปิด ไม่ได้ปิดล้อม) ทางเดินกว้างอย่างน้อย ~170 ให้ตัวใหญ่ผ่านได้
function buildSkibidiMap() {
  const T = 32, walls = [];
  const wall = (x, y, w, h, kind) => walls.push({ x, y, w, h, kind: kind || "wall" });
  const pipe = (cx, cy, d) => wall(cx - d / 2, cy - d / 2, d, d, "pipe");
  // โซนตะวันตก: คอกส้วมเป็นซี่หวี เปิดออกด้านตะวันออก
  for (const y of [380, 560, 740, 920]) wall(0, y, 230, 28, "stall");
  wall(230, 380, 28, 70, "stall"); wall(230, 920, 28, 70, "stall"); // ปลายคอกบนสุด/ล่างสุดมีขอบกั้นสั้นๆ
  // โซนเหนือ: เคาน์เตอร์อ่างล้างหน้า (ช่องเดินกลาง 160 + ปลายเปิด)
  wall(640, 150, 260, 70, "counter"); wall(1060, 150, 250, 70, "counter");
  wall(1000, 420, 240, T, "wall"); wall(1208, 420, T, 150, "wall"); // ผนังกระเบื้องรูปตัว L ใกล้ลาน
  // ลานกลาง: โถยักษ์ + เสาท่อไม่สมมาตร + ลังกระดาษทิชชู่
  wall(780, 700, 190, 130, "toilet");
  pipe(650, 640, 84); pipe(1180, 800, 72); pipe(1050, 1130, 96); pipe(660, 1080, 64);
  wall(560, 920, 74, 74, "paper"); wall(1260, 1010, 64, 100, "paper");
  // โซนตะวันออกเฉียงเหนือ: แล็บคอนโซล (กระจายไม่เป็นระเบียบ) + ผนัง L เปิดทางด้านล่าง
  wall(1330, 70, T, 210, "wall");
  wall(1400, 150, 130, 60, "console"); wall(1610, 90, 60, 150, "console"); wall(1450, 370, 160, 60, "console"); wall(1670, 340, 60, 170, "console"); wall(1350, 500, 64, 64, "console");
  // โซนตะวันออก: ลานเสาท่อขนาดต่างกัน
  pipe(1500, 830, 120); pipe(1680, 960, 84); pipe(1470, 1120, 140); pipe(1690, 1230, 70); pipe(1360, 960, 60);
  // โซนตะวันตกเฉียงใต้: ท่อลมซิกแซก
  wall(0, 1230, 270, T, "wall"); wall(150, 1420, 250, T, "wall"); wall(0, 1610, 270, T, "wall");
  // โซนใต้: ท่อระบายน้ำคดเคี้ยวรูปตัว S + เสาท่อ
  wall(520, 1460, 660, T, "wall"); wall(760, 1690, 740, T, "wall");
  pipe(1320, 1570, 90); pipe(560, 1620, 70); wall(1560, 1330, 150, 60, "paper");
  const room = (id, x, y, w, h, spawns) => ({ id, kind: "room", x, y, w, h, spawns: spawns.map(([sx, sy]) => ({ x: sx, y: sy })) });
  const rooms = [
    room("stalls", 0, 300, 520, 700, [[110, 470], [110, 650], [110, 830], [380, 650]]),
    room("washroom", 520, 0, 780, 380, [[780, 80], [1000, 100], [1200, 90], [600, 300]]),
    room("lab", 1300, 40, 500, 560, [[1500, 280], [1560, 540], [1450, 290], [1740, 160]]),
    room("lobby", 1360, 700, 440, 600, [[1580, 1000], [1700, 790], [1380, 1240]]),
    room("sewer", 440, 1380, 1100, 420, [[650, 1560], [1000, 1590], [1440, 1600], [1650, 1700]]),
    room("vent", 0, 1100, 440, 700, [[330, 1160], [100, 1330], [330, 1530], [100, 1710]]),
    { id: "plaza", kind: "court", x: 540, y: 540, w: 720, h: 720, spawns: [] },
  ];
  return { id: "skibidi", theme: "skibidi", w: 1800, h: 1800, thick: T, walls, doors: [], rooms, start: { x: 900, y: 1000 } };
}

// รายการภาพที่ต้องโหลด: [{key, src}] เฉพาะหมวดที่ใช้ PNG
function enemyImageList() {
  const out = [];
  for (const [cid, cat] of Object.entries(ENEMY_CATEGORIES)) {
    for (const role of Object.keys(cat.roles)) {
      const rd = cat.roles[role];
      out.push({
        key: enemyKey(cid, role),
        src: cat.skin === "sprite" ? cat.imageDir + (rd.imageRole || role) + ".png" : null,
        icon: cat.skin === "sprite" && rd.icon ? cat.imageDir + rd.icon + ".png" : null, // รูปหน้าตอนมินิบอสมา / ตอนพูด
        iconFace: rd.iconFace || 0, // ไอคอนที่มีธงอยู่ข้างบน: หน้าเริ่มที่สัดส่วนความสูงเท่านี้ (ไว้ปรับให้หน้าเท่ากันทุกตัว)
        extra: cat.skin === "sprite" && rd.frames ? Object.fromEntries(Object.entries(rd.frames).map(([k, v]) => [k, cat.imageDir + v + ".png"])) : null, // ท่าอื่นของศัตรู เช่น shoot / cast
      });
    }
  }
  return out;
}

if (typeof window !== "undefined") (window.BB_FILES = window.BB_FILES || {}).waves = 41;
if (typeof module !== "undefined") module.exports = { buildRaidMap, buildSkibidiMap, ENEMY_CATEGORIES, ENEMY_ROLES, makeEnemyDef, waveRoster, surviveConfig };
