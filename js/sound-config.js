// ============================================================
//  ตั้งค่าเสียงเอฟเฟกต์ / เพลงธีมแบบ custom (ไฟล์นี้ไม่บังคับ ไม่ใส่อะไรเลยเกมก็ใช้เสียงเดิม)
//
//  วิธีใช้: ใส่ไฟล์เสียง (mp3 / ogg / wav) ไว้ในโฟลเดอร์ assets/sfx/ และ assets/music/
//  แล้วเอา path มาใส่ด้านล่าง  ใส่เป็นรายการ [ ... ] ได้ จะสุ่มเล่นทีละไฟล์
//  อยากลองโดยไม่แก้โค้ด: กดปุ่ม "🎵 ตั้งค่าเสียง" ในเกมแล้วเลือกไฟล์จากเครื่องได้เลย (ไฟล์ที่เลือกในเกมจะ "ทับ" ไฟล์ในนี้)
//
//  ชื่อเสียงเอฟเฟกต์ที่ใส่ได้:
//    click start shoot kick meta dodge hit dash note wave singerWave deflect
//    slash erase rewind accel slow word breakdown ko win draw
//    riftSlash (ปาดมิติ) riftWarp (วาร์ปมิติ) sealLock (กล่องผนึกล็อก) yamin (Yamin ปรากฏ)  ← ของ FuNx Prime
// ============================================================
const SOUND_CONFIG = {
  sfx: {
    erase: "assets/sfx/erase.mp3",
    meta: "assets/sfx/meta.mp3",
    rewind: "assets/sfx/rewind.mp3",
    slow: "assets/sfx/slow.mp3",
    accel: "assets/sfx/accel.mp3",
    singerWave: "assets/sfx/singer-wave.mp3",
    // เสียง Pillager (หมวด Minecraft · Pillager): ใส่เป็นรายการ จะสุ่มเล่นทีละไฟล์ / ดัง-เบาตามระยะจากกลางจอ
    // pillagerIdle = เสียงตอน Pillager สื่อสารกับพวก (ตะโกนเรียก Vindicator / ตอบรับ)
    pillagerIdle: ["assets/sfx/pillager/pillageridle001.ogg", "assets/sfx/pillager/pillageridle002.ogg", "assets/sfx/pillager/pillageridle003.ogg"],
    pillagerReload: ["assets/sfx/pillager/pillagerreload001.ogg", "assets/sfx/pillager/pillagerreload002.ogg"],
    pillagerShoot: ["assets/sfx/pillager/pillagershoot001.mp3", "assets/sfx/pillager/pillagershoot002.mp3"],
    pillagerHurt: ["assets/sfx/pillager/pillagerhurt001.ogg", "assets/sfx/pillager/pillagerhurt002.ogg"],
    // เสียง Illusioner (ใส่ไฟล์ไว้ที่ assets/sfx/illusioner/ ชื่อไฟล์ต้องตัวพิมพ์เล็ก-ใหญ่ตรงกับด้านล่าง)
    illusionerShoot: "assets/sfx/illusioner/IllusionerShoot.ogg",                 // เริ่มท่ายิง (เล็ง)
    illusionerArrow: "assets/sfx/illusioner/IllusionerArrowLaunch.ogg",           // ปล่อยธนู
    illusionerCloneArrow: "assets/sfx/illusioner/IllusionerCloneArrow.ogg",       // ร่างเงายิงธนู
    illusionerCloneSummon: "assets/sfx/illusioner/IllusionerCloneSummon.ogg",     // เรียกร่างเงา
    illusionerCloneDespawn: "assets/sfx/illusioner/IllusionerCloneDespawn.ogg",   // ร่างเงาหาย/โดนตี
    illusionerFireworkLaunch: "assets/sfx/illusioner/IllusionerFireworkLaunch.ogg",     // ร่างจริงปล่อยธนูพลุ
    illusionerFireworkImpact: "assets/sfx/illusioner/IllusionerFireworkImpact.ogg",     // ธนูพลุโดน
    illusionerFireworkExplosive: "assets/sfx/illusioner/IllusionerFireworkExplosive.ogg", // ธนูพลุระเบิด
    illusionerDeath: ["assets/sfx/illusioner/IllusionerDeath1.ogg", "assets/sfx/illusioner/IllusionerDeath2.ogg"], // ร่างจริงตาย
    illusionerThemeEnd: "assets/sfx/illusioner/IllusionerThemeEnd.ogg",           // เพลงจบเมื่อบอสตาย
    pillagerDeath: ["assets/sfx/pillager/pillagerdeath001.ogg", "assets/sfx/pillager/pillagerdeath003.ogg"],
    // singerWave: "assets/sfx/singer-wave.mp3", // คลื่นเสียงของ Singer (ไม่ใส่ = ใช้เสียงสังเคราะห์ของ Singer เอง)
    // shoot: "assets/sfx/shoot.mp3",
    // hit: ["assets/sfx/hit1.mp3", "assets/sfx/hit2.mp3"],
    // slash: "assets/sfx/slash.ogg",
    // riftSlash: "assets/sfx/rift-slash.mp3",  // ปาดมิติ (หมุนตรีศูลปาดมิติ / วาร์ปฟัน)
    // riftWarp: "assets/sfx/rift-warp.mp3",    // วาร์ปมิติ / เปิดรอยแยกก่อนแดช
    // sealLock: "assets/sfx/seal-lock.mp3",    // กล่องผนึกของ Yamin ล็อกเป้า
    // yamin: "assets/sfx/yamin.mp3",           // Yamin ปรากฏ
  },

  music: {
    // เพลงธีมที่เล่นเมื่อมีฝั่งที่ "ได้เปรียบ" (เลือดนำ) ถ้าตัวละครของฝั่งนั้นไม่มีธีมของตัวเอง จะใช้เพลงนี้แทน
    // advantage: "assets/music/advantage.mp3",

    // ธีมประจำตัวละคร: เล่นตอนตัวละครนั้นนำอยู่ (ชื่อตัวละครคือชื่อ key ใน js/characters.js)
    characters: {
      redmist: "assets/music/redmist.mp3",
      isagi: "assets/music/isagi.mp3",
      singer: "assets/music/luka.mp3",
      funxprime: ["assets/music/funxprime1.mp3", "assets/music/funxprime2.mp3"],
      funx: "assets/music/funx.mp3",
      // funx: "assets/music/funx.mp3",
      // florentino: "assets/music/florentino.mp3",
    },
  },

  // เพลงโหมดคลื่น (Survival Waves) — ไม่ตั้งอะไรเลยก็มีเพลงสังเคราะห์ในตัวให้ครบ
  // ชื่อธีมในตัว: early mid late boss boss2 finale zombie skibidi
  // ค่าที่ใส่ในช่องด้านล่างคือ "ชื่อธีม" (ของในตัวหรือที่คุณตั้งเองใน files)
  waves: {
    // ผูกไฟล์เพลงของคุณกับชื่อธีม: ชื่อเดียวกับธีมในตัว = ใช้ไฟล์แทนเพลงในตัว / ชื่อใหม่ = ธีมใหม่ของคุณ
    // เพลงประจำตัวละคร (music.characters ด้านบน) จะ "ทับ" เพลงโหมดคลื่นทั้งหมด ถ้าไม่อยากให้ทับ ตั้ง characterOverride: false
    characterOverride: true,
    // ช่วงพักระหว่างคลื่นเพลงจะเล่นต่อเนื่อง ไม่เปลี่ยนเพลง
    files: {
      illusioner: "assets/music/IllusionerTheme.ogg", // ธีมบอส Illusioner ร่างจริง (คลื่น 20) ผูกไว้ที่ byWave ด้านล่าง
      // boss: "assets/music/my-boss.mp3",
      // wave15: "assets/music/wave15.mp3",
    },
    fight: [                             // เพลงตอนสู้ตามเลขคลื่น (upTo = ถึงคลื่นที่เท่าไร)
      { upTo: 3, music: "early" },
      { upTo: 7, music: "mid" },
      { music: "late" },                 // นอกนั้น
    ],
    boss: "boss",                        // คลื่นที่มีบอส
    finale: "finale",                    // คลื่นสุดท้ายของโหมดที่จำกัดจำนวนคลื่น
    byWave: { 10: "boss2", 20: "illusioner" },             // เพลงเฉพาะด่าน: เลขคลื่น -> ธีม (ชนะทุกกฎ) เช่น { 3: "zombie", 15: "wave15" }
    byCategory: { zombie: "zombie", skibidi: "skibidi" }, // เพลงประจำหมวดศัตรู (ใช้กับคลื่นธรรมดา)
  },

  // เกณฑ์ "ได้เปรียบ" วัดจากเลือดรวมของฝั่ง (เปอร์เซ็นต์ของเลือดเต็ม)
  advantage: {
    lead: 25,     // นำฝั่งที่สองอยู่กี่ % ถึงเริ่มเล่นเพลง
    release: 10,  // นำเหลือน้อยกว่ากี่ % เพลงถึงจะเฟดออก (กันเพลงเปลี่ยนไปมา)
    minHold: 4,   // เล่นแล้วอย่างน้อยกี่วินาทีก่อนจะเปลี่ยน/หยุด
  },
};

if (typeof window !== "undefined") window.SOUND_CONFIG = SOUND_CONFIG;
