// ============================================================
//  ตัวละครทั้งหมดของเกมอยู่ในไฟล์นี้
//  อยากเพิ่มตัวใหม่: ใส่ PNG ไว้ใน assets/characters/<ชื่อ>/ แล้วเพิ่มบล็อกใหม่ด้านล่าง
//
//  กติกา: ตัวละครชนกันไม่เกิดดาเมจ ดาเมจมาจากสกิลเท่านั้น
//
//  frames  = ชื่อท่า -> path ของ PNG  (ต้องมี "idle" เสมอ)
//            ภาพควรหันหน้าไปทาง "ขวา" เกมจะกลับด้านให้เองเวลาศัตรูอยู่ฝั่งซ้าย
//  skills  = รายการสกิล (ใส่กี่สกิลก็ได้) ใช้เองอัตโนมัติเมื่อคูลดาวน์หมด แต่ละสกิลมีคูลดาวน์ของตัวเอง
//
//  ค่าที่ทุกสกิลมี
//     type       = ชนิดสกิล (ดูด้านล่าง)
//     name       = ชื่อสกิลที่โชว์ในแผงข้อมูลผู้เล่น
//     cooldown   = คูลดาวน์ (วินาที)
//     frame      = ท่า (ชื่อใน frames) ที่จะสลับไปใช้ตอนใช้สกิล
//     duration   = ท่านั้นค้างกี่วินาที
//     damage     = ดาเมจต่อการโดนหนึ่งครั้ง
//     fireDelay  = หน่วงกี่วินาทีหลังเปลี่ยนท่า ก่อนสกิลออกจริง
//
//  ชนิดสกิล
//   "projectile"  ยิงกระสุน/โน้ตใส่ศัตรู
//        count, interval  ยิงกี่ลูก ห่างกันกี่วินาที (เป็นชุด)
//        spread           มุมกระจาย (เรเดียน) ให้ทิศคลาดเคลื่อนสุ่มๆ
//        projectileSpeed, projectileRadius
//        shape: "ball" | "note"   หน้าตากระสุน (note = โน้ตดนตรี)
//        wobble, wobbleFreq       ให้ลอยส่ายเป็นลอน (px, ความถี่)
//        sound: "shoot" | "note"  เสียงตอนยิง
//        knockback                แรงผลักศัตรูตอนโดน (px/วินาที ตัวเลขน้อย = ผลักนิดเดียว)
//        indestructible: true     กระสุนทำลายไม่ได้ (ดาบปัดไม่ได้ ชนกระสุนอื่นก็ไม่แตก คลื่น "stop" ก็ไม่ได้ผล)
//        shape: "text" + texts: [...]  กระสุนเป็นกรอบข้อความ สุ่มคำจากรายการ
//        mindDamage               ตอนโดนจะบั่นทอนสติ/ความมั่นใจของศัตรู (0-100):
//                                 ดาเมจของเขาลดสูงสุด 35% เล็งเพี้ยน คูลดาวน์ช้าลง เดินส่าย ครบ 100 = สติแตก ขยับช้าใช้สกิลไม่ได้ 1.2 วิ
//   "dash"        พุ่งเข้าหาศัตรู ชนครั้งแรกในการพุ่งแต่ละครั้งทำดาเมจ
//        speedMult, homing (เลี้ยวเข้าหาศัตรูระหว่างพุ่ง เรเดียน/วินาที), knockback
//   "shockwave"   ปล่อยคลื่นเสียงเป็นส่วนโค้งแผ่ออกไปทางศัตรู โดนแล้วกระเด็น
//        waveSpeed, waveRange, waveArcDeg (มุมกว้างของคลื่น องศา), knockback
//        damageFar               ดาเมจที่ปลายระยะ (ยิ่งไกลยิ่งเบา ไม่ใส่ = ดาเมจเท่ากันตลอด)
//        projectileEffect        "push" ผลักกระสุนศัตรูออก | "stop" ทำลายกระสุนศัตรู | ไม่ใส่ = ไม่มีผล
//   "timeerase"   ตัดเวลา (King Crimson) นาน duration วินาที: เวลา "ไม่ได้หยุด" แต่ถูกตัดข้าม
//        ผู้ใช้: อยู่นอกความจริง กระสุน คลื่น ดาบ การพุ่งชน ทะลุผ่านตัวหมด เดินทะลุศัตรูได้ ขยับอิสระและฟันสวนได้
//        ศัตรูในรัศมี: เหม่อลอย ทำตามโชคชะตาเดิมเอง (ยังขยับ/ยิงสกิลต่อ แต่เล็งไปที่ตำแหน่งเก่าของผู้ใช้ก่อนตัดเวลา)
//                      พอเวลากลับมาจะจำอะไรไม่ได้ ยืนงง afterStun วินาที
//        duration, radius (รัศมีที่ศัตรูจะเหม่อลอย px), afterStun, speedMult (ผู้ใช้เร็วขึ้นกี่เท่า), homing (วิ่งเข้าหาศัตรู)
//        ถ้าผู้ใช้ฟันโดนศัตรูระหว่างตัดเวลา ดาเมจโดนเต็มและเวลากลับมาทันที (แบบ King Crimson) ไม่ต้องรอครบ duration
//   "rewind"      ย้อนเวลา (Mandom): ทุกอย่างในสนามย้อนกลับไป rewindSeconds วินาที เลือดคนใช้สกิลก็ย้อนด้วย
//        duration (= กี่วินาทีที่เล่นภาพย้อน), rewindSeconds, minGain (ใช้เมื่อเสียเลือดมากกว่านี้ในช่วงที่ย้อนได้)
//   "timeaccel"   เร่งเวลา (เฉพาะตัวเอง) นาน duration วินาที: ผู้ใช้เคลื่อนที่ เล็ง หมุนอาวุธ และคูลดาวน์เดินเร็วขึ้น rate เท่า
//        ส่วนคนอื่นและกระสุนเดินตามเวลาปกติ ผู้ใช้ยังโดนตีได้ตามปกติ
//        duration (วินาทีจริง), rate (เร็วขึ้นกี่เท่า), homing (วิ่งเข้าหาศัตรูระหว่างเร่ง เรเดียน/วินาที ไม่ใส่ = ไม่วิ่งเข้าหา)
//        hitAndRun (ไม่บังคับ) วิ่งวนรอบศัตรู -> พุ่งเข้าโจมตี -> หลบออก วนซ้ำตลอดช่วงเร่งเวลา (ถ้าใส่ จะใช้แทน homing)
//        hpRush (ใส่ได้ทุกสกิล) ยิ่งเลือดน้อยคูลดาวน์ยิ่งเดินเร็ว: 1 เท่าตอนเลือดเต็ม -> hpRush เท่าตอนเลือดหมด
//        stunNear, stunRange (shockwave) ถ้าโดนคลื่นตอนคลื่นเดินทางไม่เกิน stunRange (0-1 ของระยะทั้งหมด) จะติดสตั้น stunNear วินาที
//        restAfter (ใส่ได้ทุกสกิล) ใช้สกิลเสร็จแล้วพักกี่วินาทีก่อนใช้สกิลถัดไป ไม่ใส่ = 0.25
//        backstab (ใส่ในสกิล timeerase) วนไปด้านหลังศัตรูแล้วแทง สำเร็จ = ดาเมจ damageMult เท่า + ใบ้สกิลศัตรู silence วินาที
//        weapon ชนกับ weapon ของอีกฝ่าย (เช่น ดาบ FuNx กับเข็มทิศ Johan) จะปัดกันและเด้งออกทั้งคู่ ไม่ต้องตั้งค่าอะไร
//        ramDamage/ramKnockback (ใส่ใน weapon) ตอนสติแตกหนัก (mind >= 50) ตัวที่ถืออาวุธจะทิ้งอาวุธแล้ววิ่งชนศัตรูแทน จนสติลดต่ำกว่า 25 ค่อยหยิบกลับ
//   "timeslow"    ชะลอเวลาคนรอบข้าง นาน duration วินาที: ศัตรู กระสุน และคลื่นของศัตรูที่อยู่ในรัศมี radius รอบตัวผู้ใช้ เดินช้าลงเหลือ factor เท่า
//        (ขยับ ยิงสกิล คูลดาวน์ ฟันดาบ ช้าลงหมด) ผู้ใช้ไม่ถูกชะลอ วงชะลอเคลื่อนที่ตามผู้ใช้ ขอบวงค่อยๆ จาง
//        duration (วินาทีจริง), radius (px), factor (0-1 ยิ่งน้อยยิ่งช้า), homing (วิ่งเข้าหาศัตรูระหว่างชะลอ ไม่ใส่ = ไม่วิ่งเข้าหา)
//
//   "metavision"  Meta Vision (Isagi) มองเห็นอนาคตที่เป็นไปได้ นาน duration วินาที: คำนวณวิถีกระสุน/คลื่น/การพุ่งของศัตรูล่วงหน้า lookahead วินาที
//        ถ้าจะโดนก็สไลด์หลบทันที (ท่านั้นพลาดเป้า) หลบได้ maxDodges ครั้ง พักระหว่างหลบ dodgeCd วินาที dodgePower = แรงสไลด์
//        counterKick: true = จบแล้วลูกเตะพร้อมยิงสวนทันที ตัดเวลา (ตัดเวลา/ย้อนเวลา ฯลฯ) หลบไม่ได้ เพราะไม่ใช่สิ่งที่มองเห็นล่วงหน้าได้
//   "ballkick"    บอลฟุตบอลอยู่บนสนามตลอด (สร้างให้อัตโนมัติถ้ามีใครมีสกิลนี้) ผู้ใช้พุ่งไปที่บอลแล้วเตะใส่ศัตรู (เล็งนำหน้า)
//        บอลที่เตะแล้วทำดาเมจ damage + แรงผลัก knockback เด้งกำแพงได้ จนช้าลงถึงเกณฑ์ก็กลายเป็นบอลเปล่า (ไม่มีดาเมจ ใครชนก็ดันบอลได้)
//        ศัตรูปัดด้วยอาวุธ (ดาบ/เข็มทิศ) หรือคลื่นเสียง = บอลสะท้อนกลับไปหาผู้เตะ (เจ้าของบอลเปลี่ยน โดนผู้เตะได้เหมือนกัน)
//        duration (เวลาพุ่งหาบอลสูงสุด), chaseSpeed, kickSpeed, ballRadius
//        ใส่ใน metavision: kickCd, kickSpeedMult, kickDamageMult, kickKnockMult = เตะบอลระหว่าง Meta Vision ได้ แรงกว่าปกติ
//        วอลเลย์: บอลที่พุ่งเข้าหาด้วยความเร็วถึง volleySpeed (ศัตรูเตะ/สะท้อนมา) จะถูกเตะสวนแรงกว่าเดิม (volleyAbsorb/SpeedMult/DamageMult/KnockMult)
//        ใส่ใน metavision: analyzeCd (คูลดาวน์ระหว่างการปรับตัว), adaptMax, adaptLook, adaptDodges, adaptCd, adaptPower, adaptKick = วิเคราะห์ท่าศัตรูที่หลบได้แล้วปรับตัว (ดู characters.js)
//        projectile เพิ่ม: lead (เล็งนำหน้าศัตรูที่กำลังเคลื่อนที่), bounces (กระสุนสะท้อนกำแพงได้กี่ครั้ง), shape: "soccer" (ลูกฟุตบอล)
//   "shield"      ยกโล่ (Shielder) นาน duration วินาที: กระสุนศัตรูที่เข้ามาในมุมโล่แตกทันที ดาเมจจากด้านหน้าลด reduce (0-1) เดินช้าลง moveMult
//        arcDeg, shieldDist, useNear (ศัตรูเข้าใกล้เท่านี้ก็ยกโล่), threatRange (มองหาของที่พุ่งมาไกลเท่านี้)
//   "mine"        วางทุ่นระเบิด (Bomber) ที่เท้า: ติดตั้ง arm วินาที แล้วระเบิดเมื่อศัตรูเข้า triggerR  radius, damage, knockback, max, life
//        projectile เพิ่ม: grenade: true + lob: true + splashR = ขว้างเป็นวิถีโค้งแล้วระเบิดตรงจุดตก
//   "yamin"       วิญญาณ Yamin (FuNx Prime): ปรากฏข้างตัวผู้ใช้ นาน duration วินาที เสก "กล่องผนึกสกิล" count ใบ (ห่างกัน interval) ลอยวนรอบเธอ conjure วินาทีแล้วพุ่งตามศัตรู (boxSpeed, boxTurn)
//        กล่องถึงเป้า = ดาเมจ damage + ใบ้สกิล seal วินาที (รวมไม่เกิน sealCap) + คูลดาวน์ทุกสกิลศัตรูเพิ่ม cdAdd + ฟื้นเลือดผู้ใช้ heal  บินไม่ถึงเป้า flyMax วินาที = กลับมาหาผู้ใช้ ฟื้น healReturn
//        lines = คำพูดของ Yamin (สุ่ม 1 ประโยคต่อครั้ง) sealLine/fadeLine = คำตอนปล่อยกล่อง/ตอนถูกลบหาย  ภาพ: ใส่ assets/characters/funxprime/yamin.png ทับได้ (ไม่มี = วาดด้วยโค้ด)
//   "summon"      เรียกเพื่อน (Solar): ถึง fireDelay แล้วสุ่ม 1 คนจาก guests [{name (ตรงกับ name ใน CHARACTERS), say, damage, silence, slow, slowMult, knockback}]
//        เพื่อนพุ่งมาหาศัตรูโจมตี 1 ครั้งแล้วหายไป  เรียกคนที่ศัตรูฝั่งตรงข้ามเป็นตัวนั้นอยู่ไม่ได้ (ไม่มีใครให้เรียก = ไม่ใช้สกิล)
//        projectile เพิ่ม: shape "basketball" (ลูกบาส)
//   "triplethreat" Triple Threat (Florentino): พุ่งเข้าหาแล้วแทงตามรายการ strikes [{t (วินาทีที่แทง), damage, stun (ส่งลอยกี่วินาที)}]
//        truePct = ดาเมจจริงต่อที (เศษส่วนของเลือดสูงสุดศัตรู) reach, speedMult, homing, shuffle  โดนฮีโร่ = สกิลที่มี flowers คูลดาวน์ลด 1 วินาที
//   "duel"        Gentleman's Duel (Florentino): ชาร์จ charge วินาทีแล้วพุ่งหาศัตรูที่ใกล้สุด ชนแล้วดวล duelTime วินาที (ดาเมจต่อคู่ดวล x duelMult)
//        คู่ดวลตายระหว่างดวล = พลังโจมตีถาวรเพิ่ม +4% (สูงสุด 10 ครั้ง) speedMult, damage
//   ค่าเพิ่มที่ใส่ได้ในทุกสกิล: energyCost (ใช้พลังงาน ต้องมีใน def: energyMax, energyRegen), maxRange (ศัตรูต้องอยู่ในระยะ px ถึงจะใช้),
//        requires: "lunge" (ใช้ได้เมื่อ Lunge พร้อม: ไม่โดน/ไม่ทำดาเมจนาน def.lungeRearm วินาที หรือเก็บดอกไม้) shuffle: {slide, ccImmune, boost} (ไถลออก กันสถานะ วิ่งเร็วขึ้นหลังจบท่า)
//        dash เพิ่ม: slowDuration, slowMult, heal  projectile เพิ่ม: stun (สตันเมื่อโดน), flowers (ดอกไม้ที่ปรากฏรอบเป้าหมาย) shape: "dart"
//
//  seek (ไม่บังคับ, ระดับตัวละคร) เรเดียน/วินาทีที่เลี้ยวเข้าหาศัตรูเอง (สายประชิด)
//  weapon (ไม่บังคับ) อาวุธที่หมุนรอบตัวตลอดเวลา หมุนไปเรื่อยๆ จนฟันโดนศัตรูแล้วกลับทิศ
//        length (ความยาวใบดาบ), width, startRatio (จุดจับ เทียบรัศมีตัว), damage, spinSpeed (เรเดียน/วินาที),
//        hitCooldown (พักก่อนฟันซ้ำได้), knockback, aimBoost/aimRange (เร่งหมุนเมื่อศัตรูอยู่ในระยะ ให้ฟันแม่นขึ้น)
//        ใบดาบปัดกระสุนศัตรูที่โดนทิ้งเอง และกระสุนคนละฝ่ายที่ชนกันจะแตกทั้งคู่
//        count (กี่อัน วางห่างเท่าๆ กัน), spike {range, mult, knock} (ยื่นหนามตอนศัตรูอยู่ใกล้), rage (หมุน/ฟันเร็วขึ้นตามเลือดที่หาย)
//        type "plungerstab" (สกิล Plungerman) windup, thrust, hold, pull, extend, step: อันช้าง้างแล้วแทงยื่นยาวออกไป ดาเมจ damage ครั้งเดียว
//        speeds [ช้า, เร็ว] (ไม่บังคับ) ให้อาวุธแต่ละอันหมุนแยกกันด้วยความเร็วของตัวเอง เหมือนเข็มนาฬิกา (ฟันโดนแล้วกลับทิศเฉพาะอันนั้น)
//        type: "plunger" = Spiked Plunger (Plungerman)
//        bank (เฉพาะ projectile ไม่บังคับ) เลขหรือรายการ เช่น [1, 2]: เล็งให้ลูกบอลเด้งกำแพงกี่ครั้งแล้วค่อยโดนศัตรู (Hiori) ใช้ bounces กำหนดจำนวนครั้งที่เด้งได้
//  phase2 (ไม่บังคับ) {at, name, speed, radius, color, seek, skills, passives} เลือดเหลือ at เท่าไร (0-1) แล้วเปลี่ยนร่าง: ทิ้ง weapon, ใช้ skills ชุดใหม่แทน (Plungerman -> Glitchmobile)
//        type: "katana" (ค่าเริ่มต้น) = ดาบ | "compass" = ไม้เท้าหัวเข็มทิศ (เข็มชี้ไปที่ศัตรูเสมอ)
//        headRadius (เฉพาะ compass) = รัศมีหัวเข็มทิศ หัวก็ฟันโดนและปัดกระสุนได้ด้วย ไม่ใช่แค่ก้าน
// ============================================================
const CHARACTERS = {
  gunner: {
    name: "Gunner",
    color: "#3c6ec8",
    hp: 100,
    speed: 190,
    radius: 38,
    frames: {
      idle: "assets/characters/gunner/idle.png",
      shoot: "assets/characters/gunner/shoot.png",
    },
    skills: [
      {
        type: "projectile",
        name: "ยิงปืน",
        cooldown: 1.4,
        frame: "shoot",
        duration: 0.35,
        fireDelay: 0.12,
        damage: 11,
        projectileSpeed: 520,
        projectileRadius: 7,
        aimSprite: { px: 0.37, py: -0.16, len: 0.9 }, // หมุนภาพปืนให้ลำกล้องชี้ไปทางที่ยิง และกระสุนออกจากปลายกระบอกจริง
      },
    ],
  },

  dasher: {
    name: "Dasher",
    color: "#c83c46",
    hp: 120,
    speed: 170,
    radius: 40,
    frames: {
      idle: "assets/characters/dasher/idle.png",
      dash: "assets/characters/dasher/dash.png",
    },
    skills: [
      {
        type: "dash",
        name: "พุ่งชน",
        cooldown: 2.1,
        frame: "dash",
        duration: 0.55,
        speedMult: 3.2,
        homing: 2.2,
        damage: 16,
        knockback: 300,
      },
    ],
  },

  // Shielder (General): ยกโล่บังด้านหน้า ปัดกระสุน/ลดดาเมจ แล้วใช้โล่กระแทกผลักศัตรู
  // ใส่ PNG ที่ assets/characters/shielder/ (idle.png, shield.png, bash.png) ไม่มีรูปเกมจะวาดเป็นบอลสีแทน
  shielder: {
    name: "Shielder",
    color: "#5b7fa8",
    hp: 155,
    speed: 160,
    radius: 42,
    seek: 1.5, // เลี้ยวเข้าหาศัตรูเอง (สายประชิด) ไม่งั้นโดนยิงไกลอย่างเดียว
    frames: {
      idle: "assets/characters/shielder/idle.png",
      shield: "assets/characters/shielder/shield.png",
      bash: "assets/characters/shielder/bash.png",
    },
    skills: [
      {
        type: "shield",
        name: "ตั้งโล่",
        cooldown: 4.5,
        initialCooldown: 1.0,
        frame: "shield",
        duration: 2.8,
        reduce: 0.6, // ดาเมจจากด้านหน้าลด 55%
        arcDeg: 150, // มุมกว้างของโล่
        shieldDist: 34, // โล่ลอยห่างจากขอบตัวกี่ px
        moveMult: 0.55, // ยกโล่แล้วเดินช้าลง
        useNear: 230, // ศัตรูเข้ามาใกล้กว่านี้ก็ยกโล่ (นอกจากนั้นยกเมื่อมีของพุ่งมา)
        threatRange: 420,
      },
      {
        type: "dash",
        name: "โล่กระแทก",
        cooldown: 2.4,
        frame: "bash",
        duration: 0.55,
        speedMult: 3.0,
        homing: 3.2,
        damage: 10,
        knockback: 520,
      },
    ],
  },

  // Bomber (General): วางทุ่นระเบิดดักทาง + ขว้างระเบิดวิถีโค้ง คอยรักษาระยะห่างศัตรู
  // ใส่ PNG ที่ assets/characters/bomber/ (idle.png, throw.png, plant.png)
  bomber: {
    name: "Bomber",
    color: "#d4762c",
    hp: 95,
    speed: 175,
    radius: 36,
    kite: { keep: 300, flee: 8, strafe: 1.0 },
    frames: {
      idle: "assets/characters/bomber/idle.png",
      throw: "assets/characters/bomber/throw.png",
      plant: "assets/characters/bomber/plant.png",
    },
    skills: [
      {
        type: "mine",
        name: "วางทุ่นระเบิด",
        cooldown: 4.5,
        initialCooldown: 1,
        frame: "plant",
        duration: 0.45,
        fireDelay: 0.25,
        max: 4, // วางค้างได้พร้อมกันกี่อัน
        arm: 0.9, // วินาทีก่อนทุ่นเริ่มทำงาน
        triggerR: 62, // ศัตรูเข้าใกล้ทุ่นเท่านี้ = ระเบิด
        radius: 125, // รัศมีระเบิด
        damage: 7,
        knockback: 420,
        life: 25, // ทุ่นหายเองหลังกี่วินาที
      },
      {
        type: "projectile",
        name: "ขว้างระเบิด",
        shape: "grenade",
        lob: true, // วิถีโค้งลอยเหนือหัว ไม่ชนระหว่างทาง
        grenade: true, // ตกแล้วระเบิดสาดเป็นวง
        cooldown: 2.6,
        frame: "throw",
        duration: 0.45,
        fireDelay: 0.2,
        damage: 8,
        projectileSpeed: 430,
        projectileRadius: 13,
        splashR: 105,
        knockback: 360,
        maxRange: 520,
      },
    ],
  },

  // Knight (Medieval): อัศวินเกราะเหล็ก ฟันกวาดระยะสั้น + พุ่งแทงด้วยดาบ + ยกโล่ป้องกัน (เอฟเฟกต์ของตัวเอง: style "knightslash", shieldStyle "knight", dashFx "knight")
  // ใส่ PNG ที่ assets/characters/knight/ (idle.png, slash.png, charge.png, guard.png) ภาพชุดนี้เป็นภาพชั่วคราว เปลี่ยนทับได้เลย
  knight: {
    name: "Knight",
    color: "#5b78b8",
    hp: 150,
    speed: 168,
    radius: 41,
    seek: 1.3,
    shieldStyle: "knight", // วาดโล่เป็นโล่ตราอัศวิน (fx-items.js drawKnightShield)
    damageReduce: 0.25, // พาสซีฟเกราะเหล็ก: ลดดาเมจเลือดที่โดนทุกชนิด 25% (ดาเมจทางจิตใจ/สติ ไม่ลด)
    passives: [{ name: "เกราะเหล็ก", desc: "ลดดาเมจที่โดนทุกชนิด 25% (ยกเว้นดาเมจทางจิตใจ)" }],
    frames: {
      idle: "assets/characters/knight/idle.png",
      slash: "assets/characters/knight/slash.png",
      charge: "assets/characters/knight/charge.png",
      guard: "assets/characters/knight/guard.png",
    },
    skills: [
      {
        type: "shockwave",
        name: "ฟันกวาด",
        desc: "ฟันเป็นเสี้ยวแสงสั้นๆ ปัดกระสุนทิ้ง",
        style: "knightslash", // เสี้ยวแสงดาบเงิน-ทอง (fx-redmist-warden.js drawKnightSlash)
        icon: "⚔️",
        cooldown: 1.2,
        initialCooldown: 0.6,
        frame: "slash", // ท่าฟัน = ภาพ slash.png
        duration: 0.4,
        fireDelay: 0.15,
        damage: 10,
        damageFar: 6,
        waveSpeed: 700,
        waveRange: 160,
        waveArcDeg: 110,
        knockback: 340,
        projectileEffect: "stop",
        maxRange: 190,
        sound: "wave",
      },
      {
        type: "dash",
        name: "แทงดาบพุ่ง",
        desc: "พุ่งแทงดาบใส่ศัตรู ชนแล้วกระเด็นแรง",
        dashFx: "knight", // ง้างดาบถอยก่อน (windup) แล้วพุ่งแทงทั้งตัวเอียงตามทิศ + เอฟเฟกต์เงิน-แดงตามสีภาพ (fx-items.js drawKnightThrust)
        stabHold: 0.35, // แทงโดนแล้วปักค้างกี่วินาที (ไม่เด้งออก)
        windup: 0.35, // วินาทีที่ถอยง้างดาบก่อนพุ่ง (ยังไม่มีดาเมจช่วงนี้)
        icon: "🗡️",
        cooldown: 6.5,
        initialCooldown: 2.5,
        frame: "charge", // ท่าพุ่งแทง = ภาพ charge.png
        hitFrame: "slash", // แทงโดนแล้วเปลี่ยนเป็นท่าฟัน
        thrustTilt: 0.05, // มุมที่หักออกตอนเอียงภาพตามทิศพุ่ง (ภาพ charge ตัวพุ่งตรง ไม่ต้องหักมาก)
        duration: 1.05, // รวมช่วงง้างดาบ 0.35 วินาที
        speedMult: 4.0,
        homing: 3.0,
        damage: 19,
        knockback: 640,
      },
      {
        type: "shield",
        name: "ยกโล่อัศวิน",
        desc: "ยกโล่ตรงหน้า ลดดาเมจด้านหน้า 80% และสะท้อนกระสุนกลับไปหาศัตรู",
        reflect: true, // สะท้อนกระสุนที่โดนโล่ (กลับทิศแล้วเปลี่ยนเจ้าของเป็นผู้ยกโล่) แทนการทำลายทิ้ง
        icon: "🛡️",
        cooldown: 8,
        initialCooldown: 4,
        frame: "guard",
        duration: 2.2,
        reduce: 0.8,
        arcDeg: 140,
        shieldDist: 36,
        moveMult: 0.6,
        useNear: 210,
        threatRange: 400,
      },
    ],
  },

  // Barbarian (Medieval): นักรบคลั่งขวานหมุนรอบตัว ยิ่งเลือดน้อยยิ่งฟันเร็ว + ขว้างขวาน + ตะโกนคลั่ง + ทุบพื้น
  // ใส่ PNG ที่ assets/characters/barbarian/ (idle.png, throw.png, cry.png, slam.png) ภาพชุดนี้เป็นภาพชั่วคราว เปลี่ยนทับได้เลย
  barbarian: {
    name: "Barbarian",
    color: "#c8663a",
    hp: 125,
    speed: 182,
    radius: 40,
    seek: 1.8,
    frames: {
      idle: "assets/characters/barbarian/idle.png",
      throw: "assets/characters/barbarian/throw.png",
      cry: "assets/characters/barbarian/cry.png",
      slam: "assets/characters/barbarian/slam.png",
    },
    weapon: {
      type: "axe",
      name: "ขวานรบ",
      length: 54,
      width: 16,
      startRatio: 0.5,
      damage: 7,
      spinSpeed: 7.5,
      hitCooldown: 0.5,
      aimBoost: 1.6,
      aimRange: 40,
      knockback: 230,
      rage: 0.9, // เลือดน้อยลง หมุนและฟันเร็วขึ้น (สูงสุด 1.9 เท่า)
    },
    passives: [
      { name: "คลั่งสู้", desc: "เลือดยิ่งน้อย ขวานยิ่งหมุนเร็ว สกิลยิ่งเดินไว" },
    ],
    skills: [
      {
        type: "projectile",
        name: "ขว้างขวาน",
        desc: "ขว้างขวานหมุนใส่ศัตรู",
        shape: "axe",
        icon: "🪓",
        cooldown: 3.2,
        initialCooldown: 0.8,
        frame: "throw",
        duration: 0.4,
        fireDelay: 0.18,
        damage: 15,
        projectileSpeed: 540,
        projectileRadius: 17,
        lead: true,
        knockback: 300,
        maxRange: 560,
        hpRush: 1.6,
      },
      {
        type: "shockwave",
        name: "ทุบพื้น",
        desc: "ทุบพื้นเป็นวงรอบตัว ศัตรูใกล้ๆ มึนงง",
        icon: "💥",
        cooldown: 8,
        initialCooldown: 4,
        frame: "slam",
        duration: 0.7,
        fireDelay: 0.3,
        damage: 12,
        damageFar: 5,
        stunNear: 0.7,
        stunRange: 0.5,
        waveSpeed: 520,
        waveRange: 200,
        waveArcDeg: 360,
        knockback: 420,
        projectileEffect: "push",
        maxRange: 220,
        hpRush: 1.6,
        sound: "wave",
      },
      {
        type: "rage", // บัฟตัวเอง ไม่ใช่การเร่งเวลา (ไม่เร่งสกิล/คูลดาวน์ ไม่มีภาพติดตา)
        name: "คำรามคลั่ง",
        desc: "คำรามเข้าโหมดคลั่ง 6 วิ: วิ่งเร็วขึ้น ขวานหมุนไวขึ้น ดาเมจ +30%",
        icon: "😤",
        cooldown: 14,
        initialCooldown: 6,
        frame: "cry",
        duration: 0.7, // ช่วงคำราม
        buffTime: 6,
        dmgMult: 1.3,
        speedMult: 1.3,
        spinMult: 1.6,
        useNear: 520, // ใช้เมื่อศัตรูอยู่ในระยะนี้
        restAfter: 0.1,
      },
    ],
  },

  // Igris (Solo Leveling): ร่างก่อนถูกสกัดเงา = อัศวินเลือด Bloodred Commander ศัตรูตัวจริงของดันเจี้ยน ฟันไว หนัก ตั้งรับเก่ง (ไม่ใช่ทหารเงา)
  // ใส่ PNG ที่ assets/characters/igris/ (idle.png, slash.png, dash.png) ภาพชุดนี้เป็นภาพชั่วคราว เปลี่ยนทับได้เลย
  igris: {
    name: "Igris",
    color: "#b3202e",
    hp: 175,
    speed: 182,
    radius: 42,
    seek: 1.3,
    shieldStyle: "igris", // ตั้งดาบรับ: ใบดาบขวางหน้า (fx-igris-beru.js drawIgrisGuard)
    frames: {
      idle: "assets/characters/igris/idle.png",
      slash: "assets/characters/igris/slash.png",
      dash: "assets/characters/igris/dash.png",
    },
    skills: [
      {
        type: "slash",
        name: "ฟันรัวอัศวิน",
        desc: "ฟันติดกัน 3 ครั้ง ครั้งสุดท้ายแรงกว่า",
        icon: "⚔️",
        cooldown: 3.2,
        initialCooldown: 0.8,
        frame: "slash",
        duration: 0.7,
        fireDelay: 0.14,
        combo: { hits: 3, every: 0.12, finalMult: 1.8, knock: 40, fxCycle: ["ig_cut", "ig_cross"], finalFx: "ig_thrust" },
        reach: 118,
        arcDeg: 110,
        step: 520,
        maxRange: 150,
        damage: 7,
        knockback: 120,
      },
      {
        type: "slash",
        name: "ฟันดาบ",
        desc: "ฟันดาบเสี้ยวเดียว ใช้ได้ถี่",
        icon: "🗡️",
        fx: "ig_slash",
        cooldown: 1.1,
        initialCooldown: 0.3,
        frame: "slash",
        duration: 0.4,
        fireDelay: 0.16,
        reach: 118,
        arcDeg: 110,
        step: 560,
        maxRange: 150,
        damage: 8,
        knockback: 110,
      },
      {
        type: "dash",
        name: "พุ่งฟัน",
        desc: "พุ่งใส่ศัตรูแล้วฟัน กระเด็นแรง",
        icon: "💨",
        cooldown: 4.5,
        initialCooldown: 1.5,
        dashFx: "igris", // เส้นความเร็วแดง + ลำคมดาบนำหน้า (fx-igris-beru.js)
        frame: "dash",
        duration: 0.45,
        speedMult: 3.2,
        homing: 2,
        damage: 12,
        knockback: 240,
      },
      {
        type: "shield",
        name: "ตั้งดาบรับ",
        desc: "ตั้งดาบรับด้านหน้า ลดดาเมจ 70% และกันกระสุน",
        icon: "🛡️",
        cooldown: 8,
        initialCooldown: 3,
        frame: "idle",
        duration: 1.6,
        reduce: 0.7,
        arcDeg: 140,
        shieldDist: 38,
        moveMult: 0.7,
        useNear: 200,
        threatRange: 380,
      },
      {
        type: "slash",
        name: "ฟันกวาดวงกว้าง",
        desc: "ฟันรอบตัว 300° ทำให้เลือดไหล",
        icon: "🌀",
        fx: "ig_sweep",
        cooldown: 6,
        initialCooldown: 2.5,
        frame: "slash",
        duration: 0.7,
        fireDelay: 0.3,
        reach: 150,
        arcDeg: 300,
        step: 200,
        maxRange: 140,
        damage: 13,
        knockback: 320,
        bleed: 3,
        bleedDps: 3,
      },
    ],
  },

  // Beru (Solo Leveling): ร่างก่อนถูกสกัดเงา = Ant King ราชาแมลง เร็ว กรงเล็บรัว กัดทำให้เลือดไหล คำรามสะเทือน (ไม่ใช่ทหารเงา)
  // ใส่ PNG ที่ assets/characters/beru/ (idle.png, claw.png, dash.png) ภาพชุดนี้เป็นภาพชั่วคราว เปลี่ยนทับได้เลย
  beru: {
    name: "Beru",
    color: "#7a1030",
    hp: 150,
    speed: 235,
    radius: 37,
    seek: 1.7,
    frames: {
      idle: "assets/characters/beru/idle.png",
      claw: "assets/characters/beru/claw.png",
      dash: "assets/characters/beru/dash.png",
    },
    skills: [
      {
        type: "slash",
        name: "กรงเล็บรัว",
        desc: "ตะปบติดกัน 4 ครั้ง ครั้งสุดท้ายแรงกว่า",
        icon: "🐜",
        cooldown: 2.6,
        initialCooldown: 0.6,
        frame: "claw",
        duration: 0.65,
        fireDelay: 0.1,
        combo: { hits: 4, every: 0.1, finalMult: 1.6, knock: 40, fxCycle: ["be_rake", "be_rake"], finalFx: "be_final" },
        reach: 100,
        arcDeg: 110,
        step: 560,
        maxRange: 140,
        damage: 5,
        knockback: 100,
      },
      {
        type: "slash",
        name: "กัด",
        desc: "กัดไว ทำให้เลือดไหลเล็กน้อย",
        icon: "🦷",
        fx: "be_bite",
        cooldown: 0.9,
        initialCooldown: 0.2,
        frame: "claw",
        duration: 0.35,
        fireDelay: 0.14,
        reach: 92,
        arcDeg: 100,
        step: 520,
        maxRange: 130,
        damage: 6,
        knockback: 80,
        bleed: 2,
        bleedDps: 2,
      },
      {
        type: "dash",
        name: "พุ่งกระโจน",
        desc: "กระโจนใส่ศัตรูอย่างรวดเร็ว",
        icon: "💨",
        cooldown: 3.6,
        initialCooldown: 1.2,
        dashFx: "beru", // รอยปีกม่วงรูปตัว V ตามหลัง
        frame: "dash",
        duration: 0.4,
        speedMult: 3.6,
        homing: 2.4,
        damage: 10,
        knockback: 220,
      },
      {
        type: "slash",
        name: "ฟันกรงเล็บวงกว้าง",
        desc: "ฟาดกรงเล็บรอบตัว 300°",
        icon: "🌀",
        fx: "be_sweep",
        cooldown: 5.5,
        initialCooldown: 2.5,
        frame: "claw",
        duration: 0.6,
        fireDelay: 0.22,
        reach: 125,
        arcDeg: 300,
        step: 240,
        maxRange: 140,
        damage: 10,
        knockback: 330,
      },
      {
        type: "shockwave",
        name: "คำรามราชาแมลง",
        desc: "คำรามเป็นวงรอบตัว ศัตรูใกล้ๆ มึนงง",
        icon: "📢",
        style: "beruroar",
        cooldown: 10,
        initialCooldown: 5,
        frame: "claw",
        duration: 0.8,
        fireDelay: 0.35,
        damage: 9,
        damageFar: 4,
        stunNear: 0.7,
        stunRange: 0.5,
        waveSpeed: 480,
        waveRange: 260,
        waveArcDeg: 360,
        knockback: 360,
        maxRange: 280,
        sound: "wave",
      },
    ],
  },

  // Luka (Alien Stage) แฟนเกม: คีย์ "singer" และโฟลเดอร์ assets/characters/singer/ คงชื่อเดิมไว้ เพื่อไม่ให้ภาพที่ใส่แล้วหาย
  // ใส่ PNG ของคุณทับชื่อไฟล์เดิมได้เลย (ดูวิธีใน README)
  singer: {
    name: "Luka",
    color: "#f6e27a", // เหลืองอ่อน (ใช้กับชื่อ โน้ต คลื่นเสียง และเอฟเฟกต์ของ Luka)
    hp: 70,
    speed: 200,
    radius: 38,
    frames: {
      idle: "assets/characters/singer/idle.png", // ท่ายืนปกติ
      sing: "assets/characters/singer/sing.png", // ท่าร้องเพลง (ตอนปล่อยโน้ต)
      wave: "assets/characters/singer/wave.png", // ท่าตะโกน/กระแทกคลื่นเสียง
    },
    skills: [
      {
        type: "projectile",
        name: "ร้องเพลง (โน้ต)",
        cooldown: 2.75,
        frame: "sing",
        duration: 1.0,
        fireDelay: 0.15,
        count: 4,
        interval: 0.2,
        spread: 0.25,
        damage: 3,
        projectileSpeed: 360,
        projectileRadius: 11,
        shape: "note",
        wobble: 14,
        wobbleFreq: 9,
        knockback: 70, // โน้ตผลักศัตรูถอยหลังเล็กน้อยทุกครั้งที่โดน
        sound: "note",
        soundPass: true, // เสียงทะลุกำแพงได้ แต่ผ่านกำแพงแล้วดาเมจลดครึ่ง
        indestructible: true, // โน้ตของ Luka ทำลายไม่ได้ (ดาบปัดไม่ออก ชนกระสุนอื่นก็ไม่แตก)
        pierce: true, // โน้ตทะลุตัวศัตรูไปได้ (โดนแต่ละตัวครั้งเดียวต่อโน้ต 1 ตัว)
        hpRush: 4, // เลือดน้อย = คูลดาวน์เดินเร็ว (เลือดเต็ม 1 เท่า -> เลือดหมด 4 เท่า)
        singRush: 2, // เลือดน้อย = ร้องเร็วขึ้นด้วย (ท่าเร็วขึ้นสูงสุด 2 เท่าตอนเลือดหมด)
      },
      {
        type: "projectile",
        name: "คำพูดบั่นทอนใจ",
        cooldown: 5.5,
        frame: "sing", // อยากมีท่าพูดโดยเฉพาะ: เพิ่ม frame ใหม่ใน frames แล้วเปลี่ยนตรงนี้
        duration: 1.2,
        fireDelay: 0.2,
        count: 3,
        interval: 0.35,
        spread: 0.15,
        damage: 2, // ดาเมจเลือดนิดเดียว ตัวจริงคือบั่นทอนสติ
        mindDamage: 20, // สติ/ความมั่นใจของศัตรูลดลงต่อคำ (เต็ม 100) โดน 3 คำ = สติเหลือ ~40 -> ทิ้งอาวุธแล้วคลั่งวิ่งชน
        projectileSpeed: 300,
        projectileRadius: 18,
        shape: "text",
        texts: ["Pururu🌟", "My savior✨", "I'm tellin' you blink, gone", "Blink, gone", "Tick-tock"],
        sound: "word",
        soundPass: true, // เสียงทะลุกำแพงได้ แต่ผ่านกำแพงแล้วดาเมจ/สติลดครึ่ง
        indestructible: true, // คำพูดของ Luka ปัดไม่ได้ (เหมือนโน้ต) ทุกการโจมตีของ Luka ปัดป้องไม่ได้
        pierce: true, // คำพูดทะลุตัวศัตรูไปได้
        singRush: 2, // เลือดน้อย = พูดเร็วขึ้น
        hpRush: 4, // ยิ่งเลือดน้อยคูลดาวน์ยิ่งเดินเร็ว: เลือดเต็ม 1 เท่า -> เลือดหมด 4 เท่า
      },
      {
        type: "shockwave",
        name: "คลื่นเสียง",
        cooldown: 7.0, // เดิม 5.0 (ดาเมจแรงขึ้นและมีสตั้น เลยให้ใช้ถี่น้อยลง)
        frame: "wave",
        duration: 0.6,
        fireDelay: 0.2,
        damage: 18, // ดาเมจเมื่อโดนที่ระยะใกล้ตัว (เดิม 12)
        damageFar: 8, // ดาเมจเมื่อโดนที่ปลายระยะ (ระหว่างทางลดลงเป็นเส้นตรง) เดิม 5
        stunNear: 1.75, // โดนคลื่นในระยะใกล้ ติดสตั้นกี่วินาที
        stunRange: 0.35, // "ใกล้" = คลื่นเดินทางไม่เกิน 35% ของ waveRange
        projectileEffect: "push", // คลื่นปะทะกระสุนศัตรู: "push" = ผลักออก, "stop" = ทำลายทิ้ง
        waveSpeed: 480,
        waveRange: 620,
        waveArcDeg: 80,
        knockback: 520,
        sound: "singerWave",
        soundPass: true, // คลื่นเสียงผ่านกำแพงไปโดนได้ แต่ดาเมจลดครึ่ง
      },
    ],
  },

  // FuNx: ดาบคาตานะหมุนรอบตัวตลอดเวลา + ตัดเวลา (King Crimson) + ย้อนเวลา (Mandom) แบบ JoJo ภาค 5
  // ภาพ: assets/characters/funx/idle.png, erase.png (ท่าตัดเวลา), rewind.png (ท่าย้อนเวลา)  ส่วนดาบเกมวาดให้เองด้วยโค้ด
  funx: {
    name: "FuNx",
    formName: "ปกติ", // ชื่อร่างต้นฉบับ (ใช้เมื่อมีร่างแยก formOf: "funx")
    color: "#d6315a",
    hp: 100,
    speed: 180,
    radius: 38,
    frames: {
      idle: "assets/characters/funx/idle.png",
      erase: "assets/characters/funx/erase.png",
      rewind: "assets/characters/funx/rewind.png",
    },
    weapon: {
      type: "katana",
      name: "ดาบคาตานะ",
      length: 66,
      width: 9,
      startRatio: 0.45,
      damage: 5.5,
      spinSpeed: 8,
      hitCooldown: 0.35,
      aimBoost: 1.8, // ศัตรูอยู่ในระยะดาบ -> หมุนเร็วขึ้นกี่เท่าเพื่อกวาดเข้าหา
      aimRange: 40, // เผื่อระยะก่อนถึงปลายดาบ (px) ที่เริ่มเร่ง
      knockback: 140,
    },
    skills: [
      {
        type: "timeerase",
        name: "ตัดเวลา",
        cooldown: 15, // นับตั้งแต่เริ่มใช้ (รวมช่วง 5 วินาทีที่ตัดเวลาด้วย)
        initialCooldown: 4,
        frame: "erase",
        duration: 5, // ตัดเวลา 5 วินาที
        radius: 480, // ศัตรูในรัศมีนี้ (px) จะเหม่อลอย
        afterStun: 0.6, // เวลากลับมา ศัตรูจำไม่ได้ว่าเกิดอะไรขึ้น ยืนงงกี่วินาที
        speedMult: 1.5,
        homing: 3.2,
        // ระหว่างตัดเวลา: วนไปด้านหลังศัตรู (ฝั่งตรงข้ามกับที่ศัตรูหันหน้า) แล้วพุ่งแทง ถ้าแทงสำเร็จจากด้านหลัง
        backstab: {
          damageMult: 2.5, // ดาเมจเป็น 2 เท่า
          silence: 5, // ใบ้สกิลศัตรู (ใช้สกิลไม่ได้ ยังเดินได้) กี่วินาที
          orbitRadius: 150, // รัศมีที่วนรอบศัตรู (px)
          orbitSpeed: 1.8, // ตัวคูณความเร็วตอนวน
          strikeSpeed: 2.4, // ตัวคูณความเร็วตอนพุ่งแทง
          angleTol: 0.5, // อยู่ในมุมด้านหลังไม่เกินกี่เรเดียน ถึงจะพุ่งแทง
          retreatSpeed: 2.0, // ตัวคูณความเร็วตอนถอยหลังออกห่างก่อนวน (และถอยใหม่หลังแทงพลาด)
          retreatMax: 0.7, // ถอยนานสุดกี่วินาที
        },
      },
      {
        type: "rewind",
        name: "ย้อนเวลา",
        cooldown: 14,
        initialCooldown: 6,
        frame: "rewind",
        duration: 1.0, // เล่นภาพย้อนกลับ 1 วินาที (ย้อนโลกกลับไป 5 วินาที)
        rewindSeconds: 5,
        minGain: 10, // ใช้เมื่อเลือดหายไปอย่างน้อย 10 ในช่วง 5 วินาทีที่ผ่านมา
      },
    ],
  },

  // FuNx (Prime): ร่างอีกร่างของ FuNx — ยิ่งเลือดน้อยยิ่งอึด (ลดดาเมจ/กันกระเด็นเพิ่มตามเลือดที่หาย)
  // อาวุธ Dimensional Trident หมุนรอบตัว + ปาตรีศูลแหวกมิติ (ทะลุ ปัดไม่ได้ หลบไม่ได้ หลุดขอบสนามแล้วทะลุมิติโผล่อีกฝั่ง)
  // ภาพ: assets/characters/funxprime/idle.png, throw.png (ท่าปา) — ตอนนี้เป็นภาพชั่วคราวของ FuNx ใส่ภาพจริงทับชื่อเดิมได้เลย
  funxprime: {
    name: "FuNx (Prime)",
    formOf: "funx", // เป็นร่างแยกของ funx: ไม่โชว์ในหน้าต่างเลือกตัวละครหลัก เลือกได้ผ่านปุ่ม "ร่าง/สกิน" หลังเลือก FuNx
    formName: "Prime", // ชื่อร่างที่โชว์ในปุ่ม/หน้าต่างเลือกร่าง
    color: "#9b6bff",
    hp: 130,
    speed: 170,
    radius: 40,
    toughMax: 0.6, // เลือดหมด = ลดดาเมจที่โดน 60% (เลือดเต็ม 0%)
    toughKnock: 0.8, // เลือดหมด = กระเด็นน้อยลง 80%
    // Yamin ปกป้อง (passive ครั้งเดียวต่อแมตช์): โดนดาเมจที่จะทำให้ตาย Yamin โผล่มารับแทน ฟื้นเลือด heal (สัดส่วนของเลือดเต็ม) + ไม่โดนอะไร iframe วินาที ผลักศัตรูออก แล้วเธอถูกลบหายไปจริงๆ = สกิล Yamin ใช้ไม่ได้อีกตลอดแมตช์
    yaminGuard: { heal: 0.12, iframe: 1.2, push: 420 },
    tridentShield: true, // ปาตรีศูลแล้วอาวุธหายจากมือ มีโล่ iframe จนกว่าตรีศูลและหอกวาร์ปทุกเล่มจะวาร์ปกลับมา
    frames: {
      idle: "assets/characters/funxprime/idle.png",
      throw: "assets/characters/funxprime/throw.png",
    },
    weapon: {
      type: "trident",
      name: "Dimensional Trident",
      length: 84,
      width: 8,
      startRatio: 0.45,
      damage: 6,
      spinSpeed: 7,
      hitCooldown: 0.4,
      aimBoost: 1.6,
      aimRange: 40,
      knockback: 120,
      timeless: true, // ไม่ได้รับผลของเวลา: ไม่ช้า/เร็วตามวงเวลา และฟันโดนคนที่ตัดเวลาได้ ฟันโดนใครที่กำลังเร่ง/ชะลอ/ตัดเวลา = ทำลายสกิลเวลานั้น
    },
    skills: [
      {
        type: "projectile",
        name: "ปาตรีศูลแหวกมิติ",
        cooldown: 6,
        initialCooldown: 1.5,
        frame: "throw",
        duration: 0.85,
        fireDelay: 0.5, // ช่วงง้างหอกก่อนปา
        count: 1,
        damage: 14,
        projectileSpeed: 900,
        projectileRadius: 20,
        shape: "trident",
        lead: true,
        knockback: 160,
        pierce: true, // ทะลุทุกตัวในแนว
        unblockable: true, // ปัดป้อง/ชนกระสุนไม่แตก
        rip: true, // แหวกมิติ: หลบไม่ได้ ไม่โดนเกราะลดดาเมจ
        timeless: true, // ตรีศูลที่ปาไม่ได้รับผลของเวลา (ไม่ช้าในวงชะลอเวลา ทะลุไปโดนคนที่ตัดเวลา) และโดนใครที่เร่ง/ชะลอ/ตัดเวลาอยู่ = ทำลายสกิลเวลานั้น
        // ใครโดนตรีศูลที่ปา = ถูกหอกวาร์ป 1 เล่มโผล่รอบตัว (ตำแหน่งสุ่ม) แล้วพุ่งแทง ตัวละ 1 เล่มต่อการปา ไม่จำกัดจำนวนตัว
        // หอกวาร์ปแทงแล้วพุ่งต่อหายเข้ากำแพง พอหายหมดทุกเล่ม ตรีศูลตัวต้น (ที่ปักค้างที่ขอบสนาม ไม่ทะลุมิติ) ถึงถูกเรียกคืนวาร์ปเข้ามือ FuNx ทันที (โล่/อาวุธกลับมาตอนนั้น)
        // หอกวาร์ปไม่ทำให้เกิดหอกซ้ำ
        warp: { damage: 8, tele: 0.3, speed: 1400, minDist: 140, maxDist: 320, knockback: 60 },
        hpRush: 2, // เลือดน้อยยิ่งปาถี่ (เลือดหมด = คูลดาวน์เดิน 2 เท่า)
        sound: "shoot",
      },
      // สกิล 2: หมุนตรีศูลรอบตัวเร็วมาก ก้าวเข้าหาศัตรู แล้วแทงปาดมิติออกเป็นแนวยาวตรงหน้า (ระยะใกล้)
      // รอยปาดแหวกมิติ: หลบไม่ได้ ไม่โดนเกราะ ฉีกกระสุนศัตรูในแนว และทำลายเวลาที่ถูกเร่ง/ชะลอ/ตัดของคนที่โดน ใช้เมื่อตรีศูลอยู่ในมือเท่านั้น
      {
        type: "riftslash",
        name: "หมุนตรีศูลปาดมิติ",
        icon: "🌀",
        cooldown: 8,
        initialCooldown: 2,
        restAfter: 0.3,
        duration: 1.3, // spinT + windT + thrustT + ช่วงดึงกลับ
        spinT: 0.55, // หมุนตรีศูลรอบจุดกึ่งกลางของตรีศูล
        windT: 0.25, // ง้างตรีศูลไปด้านหลังตัว
        thrustT: 0.12, // พุ่งแทง
        maxRange: 260, // ใช้เมื่อศัตรูอยู่ในระยะใกล้
        spinSpeed: 24, // ความเร็วหมุนตอนง้าง (เรเดียน/วินาที)
        spinDamage: 3, // ใบหมุนโดนศัตรู (ทุก 0.3 วิต่อคน)
        step: 260, // ก้าวเข้าหาศัตรูระหว่างหมุน
        windBack: 46, // จุดกึ่งกลางตรีศูลถอยไปอยู่หลังตัวกี่ px ตอนง้าง
        lunge: 520, // ตัวพุ่งตามตอนแทง (px/วินาที)
        reach: 250, // ปลายตรีศูลแทงไปไกลสุด + ระยะแนวปาดมิติ
        arcDeg: 60, // ความกว้างของแนวปาดมิติหลังแทง
        thrustDamage: 12, // แทงโดน (ครั้งเดียวต่อคน)
        damage: 10, // รอยปาดมิติหลังแทง
        knockback: 220,
      },
      // สกิล: ปาดมิติวาร์ป/แดช — ปาดมิติเปิดทางแล้วแดชได้สูงสุด 3 รอบ แต่ละรอบเลือกตามสถานการณ์:
      //   หลบ (มีกระสุน/คลื่น/การพุ่งมาถึง) / ถอยสร้างระยะห่าง (เลือดน้อยหรือเพิ่งโจมตีไป) / วาร์ปไปประชิดด้านหลังศัตรูแล้วฟัน / แดชเข้าหาศัตรูที่อยู่ไกล
      // ระหว่างแดชไม่โดนดาเมจ ใช้เมื่อตรีศูลอยู่ในมือ และมีเหตุผล (มีของพุ่งมา / ศัตรูอยู่ไกลเกิน useFar / เลือดน้อยแล้วศัตรูอยู่ใกล้)
      {
        type: "riftdash",
        name: "ปาดมิติวาร์ป",
        icon: "🌌",
        cooldown: 10,
        initialCooldown: 3,
        restAfter: 0.25,
        duration: 2.4, // เพดานเวลาท่า (จบเร็วกว่านี้ถ้าแดชครบ)
        dashes: 3, // แดชได้กี่รอบ
        openT: 0.22, // ปาดมิติเปิดทางก่อนเริ่มแดช
        gap: 0.16, // เว้นระหว่างรอบ
        dashT: 0.14, // เวลาแดชแต่ละรอบ
        dodgeDist: 190, // ระยะแดชหลบ
        retreatDist: 260, // ระยะแดชถอย
        approachDist: 300, // ระยะแดชเข้าหาสูงสุด
        threatRange: 300, // มองของที่พุ่งมาหาในระยะนี้
        useFar: 190, // ศัตรูอยู่ไกลเกินนี้ = มีเหตุผลใช้ท่า (เงื่อนไขเลือกใช้ท่านี้อยู่ใน battle-skills.js ส่วน riftdash: ห้ามใส่ farRange/closeRange ซ้อน ไม่งั้นขัดกันจนไม่เคยได้ใช้)
        strikeReach: 70, // ระยะฟันหลังวาร์ป/แดชเข้าหา
        warpDamage: 14, // วาร์ปประชิดแล้วฟัน
        sealedMult: 1.5, // ศัตรูถูกผนึกสกิลของ Yamin อยู่ (ใบ้) = วาร์ปฟันแรงขึ้นเท่านี้ และเลือกวาร์ปเข้าฟันต่อเนื่องแทนถอย
        dashDamage: 9, // แดชเข้าหาแล้วแทง
        knockback: 200,
      },
      // สกิล 3: วิญญาณ Yamin — อดีตคนรักของ FuNx ที่ไม่มีวันสมหวัง และถูกลบออกจากทุกจักรวาล
      // เนื้อเรื่อง: FuNx Prime ฉีกมิติได้ รอยแยกเลยกลายเป็นทางเดียวที่เศษวิญญาณของ Yamin หลุดกลับมาหาเขาได้ (เธอไม่มีตัวตนในโลกไหนแล้ว จึงปรากฏได้แค่ชั่วครู่ แล้วถูกลบซ้ำอีกครั้ง)
      // เธอเสก "กล่องผนึกสกิล" หลายใบพุ่งตามศัตรู: โดนแล้วทำดาเมจ + ผนึกสกิล (ใบ้สกิล + คูลดาวน์เพิ่ม) และฟื้นเลือดให้ FuNx Prime
      // กล่องที่ไม่ถึงเป้า (ศัตรูตายหรือหายเข้าตัดเวลา) จะบินกลับมาหา FuNx แล้วฟื้นเลือดให้น้อยลง กล่องทำลาย/ปัดไม่ได้
      {
        type: "yamin",
        name: "Yamin: กล่องผนึกสกิล",
        icon: "👻",
        cooldown: 15,
        initialCooldown: 6,
        restAfter: 0.05,
        duration: 0.35, // ท่าเรียกแค่แวบเดียว FuNx ใช้สกิลอื่น/ขยับต่อได้ทันที (Yamin เสกกล่องเองต่อโดยไม่ผูกกับท่า)
        stay: 2.6, // เวลาที่ Yamin ปรากฏ (ก่อนถูกลบหายไปอีกครั้ง)
        fireDelay: 0.7, // รอ Yamin พูดก่อนเริ่มเสกกล่อง
        count: 3, // จำนวนกล่องผนึก
        interval: 0.3, // ห่างกันกี่วินาที
        conjure: 0.45, // กล่องลอยวนรอบ Yamin ก่อนพุ่งกี่วินาที
        boxSpeed: 620,
        boxTurn: 5.5, // เรเดียน/วินาที ที่กล่องเลี้ยวตามศัตรู
        boxRadius: 17,
        flyMax: 3, // บินไม่ถึงเป้าเกินกี่วินาทีให้กลับมาหา FuNx
        damage: 7,
        knockback: 70,
        seal: 1.8, // ใบ้สกิลต่อกล่อง (วินาที)
        sealCap: 4.5, // ใบ้สกิลรวมสูงสุด (วินาที)
        cdAdd: 1.2, // คูลดาวน์ทุกสกิลของศัตรูเพิ่มต่อกล่อง (วินาที)
        heal: 6, // ฟื้นเลือด FuNx ต่อกล่องที่ถึงเป้า
        healReturn: 3, // ฟื้นเลือดต่อกล่องที่บินกลับมาโดยไม่ถึงเป้า
        color: "#7dffd0", // สีเชียวมิ้นท์
        lines: [
          "ฉันยังอยู่ตรงนี้... FuNx",
          "ไม่มีใครจำฉันได้อีกแล้ว...",
          "จักรวาลลบฉันไป แต่ลบความรักไม่ได้",
          "ถึงไม่มีวันได้อยู่ด้วยกัน... ฉันจะปกป้องเธอ",
        ],
        // บทพูดเฉพาะคู่ต่อสู้: ชื่อ key ใน CHARACTERS -> รายการประโยค (มีให้คู่นั้น = ใช้ของคู่นั้นเป็นหลัก ไม่มี = ใช้ lines)
        linesVs: {
          funx: ["ยังเป็นเธออยู่เหรอ... FuNx ที่ฉันเคยรู้จัก", "อย่าทำให้เขาเจ็บ... เขาเป็นอีกตัวตนของคนที่ฉันรัก"],
          johan: ["เวลาของเธอก็ฉีกได้เหมือนกัน", "ถึงเธอจะบิดเวลา ฉันก็ผนึกเธอได้"],
          isagi: ["เธอเห็นอนาคตได้... แต่ไม่เห็นฉันสินะ", "ไม่มีอนาคตไหนมีฉันเหมือนกัน"],
          hiori: ["เธอก็มีคนที่ต้องคอยส่งบอลให้เหมือนกัน...", "การเล่นเป็นทีม... ฉันเคยอยากมีแบบนั้น"],
          singer: ["เพลงของเธอยังมีคนฟัง... ส่วนฉันไม่เหลือใครจำเลย", "เสียงร้องดีจัง... ฉันเคยร้องให้เขาฟัง"],
          redmist: ["เธอก็แบกเรื่องที่ลืมไม่ได้เหมือนกันนะ", "เลือดและความทรงจำ... ฉันเหลือแค่อย่างหลัง"],
          warden: ["เธอไม่เห็นฉันก็จริง... แต่ฉันอยู่ตรงนี้", "ในความมืด ฉันก็ยังอยู่"],
          wither: ["ทำลายทุกอย่างงั้นเหรอ... ฉันถูกลบไปแล้วทั้งจักรวาล", "เธอไม่รู้หรอก ว่าถูกลบมันเป็นยังไง"],
          solar: ["เธอมีเพื่อนมาช่วย... ฉันมีแค่เขา", "มีเพื่อนอยู่ข้างๆ ดีนะ"],
          hatsu: ["ตัวเลขสี่... ฉันนับวันที่เขาจำฉันได้ไม่ได้อีกแล้ว"],
          florentino: ["เธอรักดอกไม้... ฉันเคยได้รับดอกไม้จากเขา"],
          plungerman: ["ร่างเปลี่ยนไปกี่ครั้ง ก็ถูกผนึกได้เหมือนกัน"],
        },
        guardLine: "อย่าตายนะ... FuNx", // ตอนปกป้อง (yaminGuard)
        guardFadeLine: "(ครั้งสุดท้ายแล้ว... ฉันถูกลบไปจริงๆ)",
        sealLine: "ผนึก!",
        fadeLine: "(ถูกลบอีกครั้ง...)",
      },
    ],
  },

  // Johan: ไม้เท้าหัวเข็มทิศหมุนรอบตัว (เข็มชี้ไปที่ศัตรูเสมอ) + เร่งเวลาตัวเอง + ชะลอเวลาคนรอบข้าง
  // ภาพ: assets/characters/johan/idle.png, accel.png (ท่าเร่งเวลา), slow.png (ท่าชะลอเวลา)  ส่วนเข็มทิศ เกมวาดให้เองด้วยโค้ด
  johan: {
    name: "Johan",
    color: "#e8a31f",
    hp: 110,
    speed: 175,
    radius: 38,
    frames: {
      idle: "assets/characters/johan/idle.png",
      accel: "assets/characters/johan/accel.png",
      slow: "assets/characters/johan/slow.png",
    },
    weapon: {
      type: "compass",
      name: "เข็มทิศ",
      length: 62, // ความยาวจากตัวถึงปลายหัวเข็มทิศ (รวมหัว)
      width: 7, // ความหนาก้าน
      headRadius: 17, // รัศมีหัวเข็มทิศ
      startRatio: 0.45,
      damage: 4, // เดิม 6 (ลดให้เบาลง)
      ramDamage: 3, // ดาเมจตอนทิ้งอาวุธเพราะสติแตก แล้วใช้การชนโจมตีแทน
      ramKnockback: 90,
      spinSpeed: 7.5,
      hitCooldown: 0.35,
      aimBoost: 1.8,
      aimRange: 40,
      knockback: 90,
    },
    skills: [
      {
        type: "timeaccel",
        name: "เร่งเวลา",
        cooldown: 23.5, // เดิม 12
        initialCooldown: 5, // เดิม 3
        restAfter: 2.5, // ใช้เสร็จแล้วพักก่อนใช้สกิลถัดไปกี่วินาที (ไม่ใส่ = 0.25)
        frame: "accel",
        duration: 4, // เร่งเวลาตัวเอง 4 วินาที (วินาทีจริง)
        rate: 2.5, // ตัวเองเร็วขึ้น 2.5 เท่า (เดิน หมุนอาวุธ คูลดาวน์)
        // ระหว่างเร่งเวลา: วิ่งวนรอบศัตรู -> พุ่งเข้าโจมตี -> หลบออก แล้วทำซ้ำไปเรื่อยๆ (ทุกค่าเป็นวินาทีจริง)
        hitAndRun: {
          orbitRadius: 170, // รัศมีที่วิ่งวนรอบศัตรู (px) ให้อยู่นอกระยะอาวุธ
          orbitTime: 0.6, // วิ่งวนนานเท่านี้ก่อนพุ่งเข้าหา
          orbitSpeed: 1.1, // ตัวคูณความเร็วตอนวิ่งวน
          strikeSpeed: 1.7, // ตัวคูณความเร็วตอนพุ่งเข้าโจมตี
          strikeMax: 0.45, // พุ่งไม่โดนก็เลิกหลังเท่านี้
          retreatTime: 0.35, // หลบออกนานเท่านี้
          retreatSpeed: 1.8, // ตัวคูณความเร็วตอนหลบ
        },
      },
      {
        type: "timeslow",
        name: "ชะลอเวลา",
        cooldown: 20, // เดิม 14
        initialCooldown: 10, // เดิม 7
        restAfter: 2.5,
        frame: "slow",
        duration: 5, // วงชะลอเวลาอยู่ 5 วินาที (วินาทีจริง)
        radius: 300, // ใครอยู่ในรัศมีนี้ (px) รอบตัว Johan จะช้าลง
        factor: 0.2, // เดินช้าเหลือ 20% ของปกติ
        homing: 2, // ระหว่างชะลอเวลา วิ่งเข้าหาศัตรูที่ช้าลง
      },
    ],
  },
  // Isagi (Blue Lock): พุ่งเตะบอลที่อยู่บนสนามใส่ศัตรู + Meta Vision มองเห็นอนาคตที่เป็นไปได้แล้วหลบสกิลศัตรู
  // ภาพ: assets/characters/isagi/idle.png, kick.png (ท่าเตะ), meta.png (ท่า Meta Vision)  ลูกบอลกับเส้นอนาคต เกมวาดให้เองด้วยโค้ด
  isagi: {
    name: "Isagi",
    teamRole: "striker", // ผู้ยิง: ไม่แย่งบอลกับผู้ส่ง ไปยืนรอรับบอล
    teamwork: true, // ปฏิกิริยาเคมีกับเพื่อนร่วมทีมที่มี teamwork (Hiori): สื่อสารแผน เตือนหลบ สะสม chem
    color: "#2f7bff",
    hp: 90,
    avoidWalls: true, // ไม่เดินติดกำแพง (battle-movement-map.js _move)
    speed: 190,
    radius: 36,
    // สตามินา: ใช้สกิล/หลบ/เตะแล้วลด ฟื้นเองวินาทีละ staminaRegen (เริ่มฟื้นหลังพัก staminaRegenDelay วินาที)
    // ต่ำกว่า tiredBelow (เศษส่วน) = เหนื่อย: เดินช้า(tiredSlow) คูลดาวน์เดินช้า(tiredCd) เตะอ่อน(tiredKick) สไลด์หลบสั้น(tiredDodge)
    // เหลือ 0 = หมดแรง: ใช้สกิลไม่ได้ เดินช้าลงอีก จนฟื้นถึง exhaustRecover (เศษส่วน)
    staminaMax: 100,
    staminaRegen: 10,
    staminaRegenDelay: 1.2,
    tiredBelow: 0.35,
    exhaustRecover: 0.4,
    tiredSlow: 0.35,
    tiredCd: 0.5,
    tiredKick: 0.3,
    tiredDodge: 0.4,
    frames: {
      idle: "assets/characters/isagi/idle.png",
      kick: "assets/characters/isagi/kick.png",
      meta: "assets/characters/isagi/meta.png",
    },
    skills: [
      {
        // บอลอยู่บนสนามตลอด: Isagi พุ่งไปที่บอลแล้วเตะใส่ศัตรู (เล็งนำหน้า) บอลเด้งกำแพงได้
        // ศัตรูปัดด้วยอาวุธหรือคลื่นเสียง = บอลสะท้อนกลับมาหา Isagi แทน (ยังโดนดาเมจได้)
        type: "ballkick",
        name: "พุ่งเตะบอล",
        staminaCost: 12, // เสียสตามินาเมื่อใช้สกิลนี้
        metaKickStamina: 5, // เตะระหว่าง Meta Vision เสียเท่านี้ต่อครั้ง
        volleyStamina: 10, // วอลเลย์เสียเพิ่มเท่านี้
        cooldown: 3.2,
        initialCooldown: 0.8,
        frame: "idle",
        duration: 3.5, // วิ่งไปหาบอลนานสุดเท่านี้ ถ้าไปไม่ถึงก็เลิก
        chaseSpeed: 2.4, // ตัวคูณความเร็วตอนพุ่งไปหาบอล
        damage: 4.5, // ดาเมจเมื่อบอลที่เตะโดนศัตรู
        kickSpeed: 640, // ความเร็วบอลหลังโดนเตะ
        knockback: 160,
        ballRadius: 15,
        // Volley: ถ้าบอลมีแรงอยู่แล้ว (พุ่งเข้าหาเร็วเกิน volleySpeed px/วินาที) จะเตะสวนแบบวอลเลย์ -> ซ้อนแรงเดิมเข้าไปด้วย
        volleySpeed: 260, // ความเร็วบอลขั้นต่ำที่นับเป็นวอลเลย์
        volleyAbsorb: 0.6, // ซ้อนความเร็วเดิมของบอลเข้าไปกี่เท่า
        volleySpeedMult: 1.3, // ตัวคูณความเร็วรวมของวอลเลย์
        volleyDamageMult: 1.6, // ดาเมจแรงขึ้นกี่เท่า
        volleyKnockMult: 1.4, // แรงผลักแรงขึ้นกี่เท่า
        volleyMaxSpeed: 1900, // เพดานความเร็ว (กันบอลทะลุตัว)
      },
      {
        type: "metavision",
        name: "Meta Vision",
        staminaCost: 18,
        dodgeStamina: 6, // หลบ 1 ครั้งเสียเท่านี้ (ไม่พอ = หลบไม่ได้)
        adaptStamina: 0.4, // ปรับตัวเต็มที่แล้วหลบประหยัดแรงลง 40%
        cooldown: 13,
        hpRush: 4, // ยิ่งเลือดน้อยคูลดาวน์ยิ่งเดินเร็ว: เลือดเต็ม 1 เท่า -> เลือดหมด 4 เท่า (13 วิ -> เหลือราว 3 วิ)
        initialCooldown: 8,
        frame: "meta",
        duration: 5, // มองเห็นอนาคต 5 วินาที
        lookahead: 0.9, // มองล่วงหน้ากี่วินาที
        maxDodges: 10, // หลบได้กี่ครั้งต่อการใช้ 1 ครั้ง (ท่าถี่เกินไปก็หลบไม่ทัน)
        dodgeCd: 0.28, // พักสั้นๆ ระหว่างการหลบแต่ละครั้ง
        dodgePower: 620, // แรงสไลด์หลบ (px/วินาที ยิ่งมากยิ่งเลื่อนไกล)
        counterKick: true, // จบ Meta Vision แล้วเตะสวนทันที (รีเซ็ตคูลดาวน์ลูกเตะ)
        // ปรับตัวตามที่วิเคราะห์ได้ (จำท่าศัตรูที่หลบได้ตลอดการต่อสู้ ท่าใหม่ +2 ท่าเดิม +1 ถึง adaptMax = เต็ม)
        adaptMax: 10,
        analyzeCd: 1.5, // คูลดาวน์ระหว่างการปรับตัว: เรียนรู้ได้ 1 ก้าวต่อกี่วินาที (ช่วงนี้หลบได้ปกติ แต่ยังไม่ได้ระดับเพิ่ม)
        adaptLook: 0.5, // เต็มแล้วมองล่วงหน้าไกลขึ้นกี่เท่า (+50%)
        adaptDodges: 4, // เต็มแล้วหลบได้เพิ่มต่อการใช้ 1 ครั้ง
        adaptCd: 0.6, // เต็มแล้วพักระหว่างหลบสั้นลง 60%
        adaptPower: 0.4, // เต็มแล้วสไลด์หลบไกลขึ้น 40%
        adaptKick: 0.4, // เต็มแล้วเตะซ้ำระหว่าง Meta Vision ถี่ขึ้น 40%
        // ระหว่าง Meta Vision เตะบอลได้ต่อเนื่อง (ไม่ต้องรอคูลดาวน์ปกติ) และเตะแรงกว่าปกติ
        kickCd: 1.0, // เตะซ้ำได้ทุกกี่วินาทีระหว่าง Meta Vision
        kickSpeedMult: 1.5, // บอลเร็วขึ้นกี่เท่า
        kickDamageMult: 3, // ดาเมจแรงขึ้นกี่เท่า
        kickKnockMult: 1.6, // แรงผลักแรงขึ้นกี่เท่า
        restAfter: 0.4,
      },
    ],
  },
  // Florentino (RoV / Arena of Valor): ท่า "รำปาดอก" = ปาดอก (Blossom) -> วิ่งเก็บดอกไม้เติมพลังงานและรีเซ็ตสกิล 2 -> รำ 3 ท่า (Triple Threat) -> Shuffle ไถลออก
  // ค่าคูลดาวน์อ้างอิงเกมจริงที่เลเวลสูงสุด: Blossom 10 -> 8 วินาที, Gentleman's Duel 35 -> 25 วินาที
  // Triple Threat ในเกมจริงไม่มีคูลดาวน์เป็นตัวเลข ใช้พลังงาน 100 (เก็บดอกไม้ = เติมเต็ม + รีเซ็ต) ค่า cooldown 6 / energyRegen 8 ด้านล่างเป็นค่าที่ผมตั้งเอง ปรับได้
  // ภาพ: assets/characters/florentino/idle.png, blossom.png (ท่าปาดอก), triple.png (ท่ารำ), duel.png (ท่าประกาศดวล)  ดาบ ดอกไม้ ลูกดอก เกมวาดให้เองด้วยโค้ด
  florentino: {
    name: "Florentino",
    color: "#d4382f",
    hp: 150,
    speed: 150,
    radius: 36,
    energyMax: 100, // พลังงาน (Triple Threat ใช้ 100, Blossom ใช้ 20)
    energyRegen: 25, // พลังงานฟื้นเองวินาทีละเท่านี้ (เก็บดอกไม้ = เต็มทันที) ตั้งเอง ให้ปา -> แทง ต่อกันได้หลังแทงครั้งที่ 4
    lungeRearm: 3, // ไม่โดน/ไม่ทำดาเมจนานเท่านี้ (วินาที) = ออกจากการต่อสู้ แล้ว Lunge พร้อมใช้อีกครั้ง
    frames: {
      idle: "assets/characters/florentino/idle.png",
      blossom: "assets/characters/florentino/blossom.png",
      triple: "assets/characters/florentino/triple.png",
      duel: "assets/characters/florentino/duel.png",
    },
    skills: [
      {
        // Passive Shuffle: ออกจากการต่อสู้แล้ว การโจมตีปกติครั้งถัดไปเป็น Lunge: ดาเมจเพิ่ม ชะลอ 70% 0.5 วินาที โดนฮีโร่ฟื้นเลือด แล้วไถลออก
        type: "dash",
        name: "แทง (Lunge)",
        requires: "lunge",
        maxRange: 280,
        cooldown: 0.5,
        frame: "triple",
        duration: 0.45,
        speedMult: 3,
        homing: 4,
        damage: 4,
        knockback: 120,
        slowDuration: 0.5,
        slowMult: 0.3, // ชะลอ 70%
        heal: 4,
        shuffle: { slide: 260, ccImmune: 0.5, boost: 0.5 },
        restAfter: 0.2,
      },
      {
        // วงจรรำ: ปา -> แทง -> (พุ่งทะลุ เก็บดอก) แทง -> เก็บดอก แทง -> เก็บดอก แทง -> ปาอีกที  (แทง 4 ครั้งตัดคูลดาวน์ Blossom 4 วินาที จึงปาได้พอดี)
        // สกิล 1 Blossom: ปาลูกดอก ดาเมจ + สตัน 0.75 วินาที แล้วดอกไม้ 3 ดอกปรากฏรอบเป้าหมาย 5 วินาที (เก็บทีละดอกตอนแทงพุ่งออก: พลังงานเต็ม + Lunge พร้อม + รีเซ็ต Triple Threat)
        type: "projectile",
        name: "Blossom (ปาดอก)",
        cooldown: 8, // เกมจริง 10 / 9.6 / 9.2 / 8.8 / 8.4 / 8 วินาที (เลเวล 1-6)
        initialCooldown: 0.5,
        frame: "blossom",
        duration: 0.4,
        fireDelay: 0.12,
        damage: 5,
        projectileSpeed: 640,
        projectileRadius: 8,
        shape: "dart",
        stun: 0.75,
        flowers: 3,
        energyRefill: true, // ปาโดนแล้วพลังงานเต็ม ให้ "ปา -> แทง" ต่อกันได้ (ตั้งเองตามที่เล่นจริง)
        maxRange: 300, // ปาเมื่อศัตรูอยู่ในระยะนี้ (ไม่งั้นวิ่งเข้าหาก่อน)
        unblockable: true, // ปัดไม่ได้ (ดาบ/คลื่น/กระสุนไม่ทำให้แตกหรือเปลี่ยนทิศ)
        flowerDist: 64, // ดอกไม้อยู่ใกล้ตัวเป้าหมายมาก (px จากจุดกึ่งกลาง) ให้แทงทะลุไปเก็บได้ทีละดอก
        sound: "shoot",
        restAfter: 0.15,
      },
      {
        // สกิล 2 Triple Threat: แทง 3 จังหวะ (ครั้งที่ 2 ส่งศัตรูลอย 0.75 วินาที ครั้งที่ 3 แทงสองที) แต่ละที + ดาเมจจริง % ของเลือดสูงสุด จบด้วย Shuffle
        // โดนฮีโร่ = Blossom คูลดาวน์ลด 1 วินาที
        type: "triplethreat",
        name: "Triple Threat (รำ)",
        cooldown: 3, // เกมจริงไม่มีตัวเลข: ตั้งเอง (แทง 4 ครั้งต่อรอบ ครั้งละ ~1 วินาที ต้องพร้อมแทงต่อหลังปาอีกที)
        initialCooldown: 0,
        energyCost: 100,
        maxRange: 320,
        passThrough: true, // แทงพุ่งทะลุตัวศัตรู ไม่ชนกัน
        frame: "triple",
        duration: 1.5, // เพดานเวลา (ปกติจบเองตอนเก็บดอกไม้ได้)
        speedMult: 2.4,
        homing: 14,
        reach: 60, // แทงถึงเมื่อห่างจากขอบตัวศัตรูไม่เกินเท่านี้ (px)
        truePct: 0.01, // ดาเมจจริงต่อที = 1% ของเลือดสูงสุดศัตรู (เกมจริง 4%)
        strikes: [
          { t: 0.08, damage: 3 },
          { t: 0.22, damage: 3, stun: 0.75 }, // ลอย
          { t: 0.36, damage: 2 },
          { t: 0.44, damage: 2 },
        ],
        exitAt: 0.5, // แทงจบแล้วพุ่งทะลุตัวศัตรูไปเก็บดอกไม้ที่ใกล้สุด 1 ดอก (เก็บแล้วพลังงานเต็ม + แทงต่อได้ทันที)
        exitSpeed: 4.2,
        shuffle: { slide: 0, ccImmune: 0.5, boost: 0.5 },
        restAfter: 0, // เก็บดอกแล้วแทงต่อทันที (ตามคลิป: ห้ามรอ)
      },
      {
        // อัลติเมท Gentleman's Duel: ชาร์จแล้วพุ่งไปหาศัตรูที่ใกล้สุด เริ่มดวล 5 วินาที: ดาเมจที่ใส่คู่ดวลเพิ่ม (duelMult)
        // คู่ดวลตาย = พลังโจมตีถาวร +4% ต่อครั้ง (สูงสุด 10 ครั้ง)
        type: "duel",
        name: "Gentleman's Duel",
        cooldown: 25, // เกมจริง 35 / 30 / 25 วินาที (เลเวล 1-3)
        initialCooldown: 5,
        frame: "duel",
        duration: 1.6, // ชาร์จ + พุ่งนานสุดเท่านี้
        charge: 0.4,
        speedMult: 5,
        damage: 5,
        duelTime: 5, // ดวล 5 วินาที
        meleeResist: 0.5, // ระหว่างดวล ลดดาเมจระยะใกล้ที่โดนตัวเอง 50%
        duelExtend: 0.6, // ตีคู่ดวลซ้ำ 1 ครั้ง = เพิ่มเวลาดวล 0.6 วินาที (รำต่อได้)
        duelCap: 10, // เวลาดวลสะสมสูงสุด (วินาที)
        duelMult: 1.4, // ดาเมจต่อคู่ดวล x1.4 (เกมจริง: เกราะศัตรูลด 25% + ดาเมจเพิ่ม 20%)
        restAfter: 0.3,
      },
    ],
  },

  // ---------- Solar: ใช้บาสเกตบอลเป็นอาวุธ ----------
  // ภาพ: assets/characters/solar/idle.png, shoot.png (ท่าชู้ต), call.png (ท่าเรียกเพื่อน)
  solar: {
    name: "Solar",
    color: "#ff8a1f",
    hp: 100,
    speed: 185,
    radius: 36,
    frames: {
      idle: "assets/characters/solar/idle.png",
      shoot: "assets/characters/solar/shoot.png",
      call: "assets/characters/solar/call.png",
    },
    skills: [
      {
        // สกิล 1: ชู้ตบาสเข้าแป้น (toHoop) แป้นตั้งอยู่กลางขอบบนของสนาม ยิงจากห่างแป้น >= threeRange px = ช็อต 3 แต้ม
        // ลงแป้น = ข่มขวัญศัตรูทุกคน (3 แต้ม mindDamage / 2 แต้มครึ่งเดียว) พลาด = ไม่ได้อะไร
        // ถ้ามีศัตรูอยู่ในเส้นทางลูก ลูกจะโดนหน้าศัตรูแทน (แสกหน้า: ดาเมจ damageNear + ข่มขวัญเบา mindNear)
        type: "projectile",
        name: "ชู้ตเข้าแป้น",
        toHoop: true,
        cooldown: 4,
        initialCooldown: 0.6,
        frame: "shoot",
        duration: 0.5,
        fireDelay: 0.15,
        damage: 6, // ดาเมจเลือดตอนลง 3 แต้ม
        damageNear: 3, // ดาเมจเลือดตอน 2 แต้ม / ตอนลูกโดนหน้าศัตรูระหว่างทาง
        threeRange: 300, // ยิงห่างอย่างน้อยเท่านี้ (px) = 3 แต้ม
        // ลูกบาสลอยเป็นวิถีโค้งเหนือหัวทุกคน (ไม่โดนใครระหว่างทาง) ถ้าพลาดจะชนห่วงแล้วตกพื้น (เสียงดังให้ Warden ได้ยินด้วย)
        // ยืนห่างแป้นไม่เกิน dunkRange px = ไม่ชู้ต วิ่งขึ้นไป dunk (สุ่ม 50%) หรือ lay up แทน
        dunkRange: 190,
        dunkDuration: 0.85, // ระยะเวลาท่า dunk / lay up (วินาที)
        dunkDamage: 5, // ดาเมจเลือดตอน dunk ลง (lay up ใช้ damageNear)
        mindDunk: 35, // dunk ลง = ข่มขวัญ (lay up ลง = mindLayup ถ้าไม่ใส่ = mindDamage x 0.5)
        mindDamage: 50, // 3 แต้มลง = ข่มขวัญหนัก (สติ -50) โดน 2 ลูกสติแตก ดูคำอธิบาย mindDamage ด้านบน
        mindNear: 20, // ลูกโดนหน้าศัตรูระหว่างทาง = ข่มขวัญเบา
        projectileSpeed: 560,
        projectileRadius: 20,
        shape: "basketball",
        lead: true, // เล็งนำหน้า
        knockback: 90,
        sound: "shoot",
      },
      {
        // สกิล 2: เรียกเพื่อน FuNx, Johan หรือ Hatsu มาโจมตีให้ 1 ครั้ง (ใช้สกิลของเขาให้แบบย่อ)
        // เรียกคนที่ "ต้องสู้ด้วยอยู่" ไม่ได้ (ถ้าศัตรูคนไหนชื่อเดียวกับเพื่อน จะเรียกคนนั้นไม่ได้)
        type: "summon",
        name: "เรียกเพื่อน",
        cooldown: 7,
        initialCooldown: 2.5,
        frame: "call",
        duration: 0.7,
        fireDelay: 0.35,
        restAfter: 0.2,
        guests: [
          // FuNx: ตัดเวลาแล้วฟันจากด้านหลัง = ดาเมจ + ใบ้สกิลศัตรู
          // team = สกิลพิเศษตอนเพื่อนคนนี้ "อยู่ทีมเดียวกับ Solar" บนสนามจริง (ไม่ได้ไปโจมตี): FuNx หยุดเวลาศัตรูทั้งหมด dur วินาที
          { name: "FuNx", say: "ตัดเวลา!", damage: 16, silence: 2.2, knockback: 140, color: "#ff2a55",
            team: { kind: "freeze", dur: 5, say: "หยุดเวลา!" } },
          // Johan: เข็มทิศ + ชะลอเวลา = ดาเมจ + ศัตรูช้าลง
          // Johan (ทีมเดียวกัน): เร่งเวลาเพื่อนทั้งทีม (รวม Solar) dur วินาที เร็วขึ้น rate เท่า (เดิน คูลดาวน์ หมุนอาวุธ)
          { name: "Johan", say: "ชะลอเวลา!", damage: 10, slow: 3, slowMult: 0.4, knockback: 100, color: "#7ff5dc",
            team: { kind: "haste", dur: 3, rate: 2, say: "เร่งเวลา!" } },
          // Hatsu: ไม่โจมตี — โผล่ข้างตัว Solar แล้วบีบแฮมสเตอร์ให้ฟื้นเลือด healPerSec x duration (เรียกเมื่อเลือดต่ำกว่า useBelow ของเลือดเต็มเท่านั้น)
          { name: "Hatsu", say: "บีบแฮมสเตอร์~", squeeze: true, healPerSec: 8, duration: 2.5, useBelow: 0.85, color: "#ff5a5f",
            team: { kind: "heal", say: "บีบแฮมสเตอร์ให้ทุกคน~" } }, // (ทีมเดียวกัน) ฮีลเพื่อนทั้งทีม healPerSec x duration ต่อคน
        ],
      },
    ],
  },

  // ---------- The Red Mist (Library of Ruina: Kali / Gebura) ----------
  // ภาพ: assets/characters/redmist/idle.png, slash.png (ท่าฟัน/แทง), ego.png (ท่า E.G.O. ปรากฏ)
  // กติกาพิเศษ: egoAt = เลือดต่ำกว่าสัดส่วนนี้ครั้งเดียวต่อแมตช์ "E.G.O. ปรากฏ" -> ดาเมจ x egoMult ตลอดแมตช์ + ปลดล็อกท่าที่มี requires: "ego"
  //   bleed/bleedDps (พุ่ง/คลื่น) = โดนแล้วเลือดไหล, rechain (พุ่ง) = โดนแล้วใช้ท่าเดิมซ้ำได้เร็ว, cdPenalty = โดนแล้วคูลดาวน์ทุกสกิลศัตรูเพิ่ม
  redmist: {
    name: "The Red Mist",
    color: "#c8102e",
    hp: 300, // The Strongest
    speed: 205,
    radius: 40,
    egoAt: 0.5, // เลือดเหลือครึ่งเดียว = E.G.O. ปรากฏ
    egoMult: 1.75, // E.G.O.: ดาเมจ x1.2
    // ---- Passive (อ้างอิง Reception ของ Kali ใน Library of Ruina) ----
    fxStyle: "redmist", // ใช้เอฟเฟกต์ฟัน/ออร่าแบบ Red Mist (js/main.js)
    // analyst: วิเคราะห์ท่าศัตรู (ทายท่าถัดไปจากท่าที่กำลังร่าย/ที่พร้อม/ประวัติลำดับท่า) แล้วเลือกท่าดาเมจสูงสุดที่เหมาะกับสถานการณ์ evadeBonus = โอกาสหลบเพิ่มตอนอ่านท่าออก
    analyst: { evadeBonus: 0.3 },
    egoFloor: true, // Kali: ก่อน E.G.O. ปรากฏ เลือดไม่ลดต่ำกว่าเส้น egoAt (ตายไม่ได้จนกว่าจะเข้า E.G.O.) พอปรากฏ = ฟื้นสติเต็ม
    retaliate: { damage: 6, reach: 190, cd: 5, knockback: 140 }, // Retaliate: โดนตีระยะประชิดแล้วสวนด้วยฟันทันที (พัก cd วินาที) ศัตรูไกลกว่า reach = สวนไม่ได้
    strongest: { speedMult: 1.1 }, // The Strongest: ลูกเต๋าความเร็วต่ำสุดถูกยกเป็นสูงสุด -> เคลื่อนที่เร็วขึ้นเสมอ
    redMist: { max: 5, pct: 0.08 }, // Red Mist (ตอน E.G.O.): ฆ่าศัตรูได้ +1 ชั้น สูงสุด max ชั้น ชั้นละ +pct ของดาเมจ
    passives: [
      { name: "Kali", desc: "ก่อน E.G.O. ออก เลือดไม่ต่ำกว่าครึ่ง พอ E.G.O. ออก ฟื้นสติเต็ม" },
      { name: "Retaliate", desc: "โดนตีใกล้ตัว สวนกลับด้วยฟันทันที (ดาเมจ 6) พัก 5 วิ" },
      { name: "The Strongest", desc: "วิ่งเร็วขึ้นถาวร +10%" },
      { name: "วิเคราะห์ท่า", desc: "อ่านท่าถัดไปของศัตรูแล้วเลือกท่าที่แรงสุดมาสู้ ฆ่าได้ก็รีบปิดฉาก" },
      { name: "The Red Mist (E.G.O.)", desc: "ฆ่าศัตรูตอน E.G.O. ได้ +1 ชั้น ดาเมจ +8%/ชั้น (สูงสุด 5 ชั้น)" },
    ],
    // ภาพตัวละครตามสถานะ/ท่า (autoPose): idle ยืนนิ่ง/ติดสถานะ, move เคลื่อนที่, slash/pierce/blunt ตอนใช้สกิล, block ป้องกัน,
    // evade หลบ, damaged โดนตี ส่วนชุด ego* ใช้แทนเมื่อ E.G.O. ปรากฏ (ถ้าไม่มีไฟล์ของ ego* จะใช้ชุดปกติแทน) egosplit = ท่า Greater Split
    autoPose: true,
    // Block: โดนตีตอนไม่ได้ใช้สกิล = ยกการ์ดลดดาเมจ (reduce) นาน dur วินาที พักการ์ด cd วินาที
    block: { reduce: 0.5, dur: 0.45, cd: 3 },
    // Evade: โดนตีตอนไม่ได้ใช้สกิล มีโอกาส chance ที่จะหลบพ้น (ไม่เสียเลือด) สไลด์หนี slide px พักหลบ cd วินาที
    evade: { chance: 0.25, dur: 0.4, cd: 3, slide: 300 },
    frames: {
      idle: "assets/characters/redmist/idle.png",
      move: "assets/characters/redmist/move.png",
      slash: "assets/characters/redmist/slash.png",
      pierce: "assets/characters/redmist/pierce.png",
      blunt: "assets/characters/redmist/blunt.png",
      block: "assets/characters/redmist/block.png",
      evade: "assets/characters/redmist/evade.png",
      damaged: "assets/characters/redmist/damaged.png",
      egoidle: "assets/characters/redmist/egoidle.png",
      egomove: "assets/characters/redmist/egomove.png",
      egoslash: "assets/characters/redmist/egoslash.png",
      egopierce: "assets/characters/redmist/egopierce.png",
      egoblunt: "assets/characters/redmist/egoblunt.png",
      egoblock: "assets/characters/redmist/egoblock.png",
      egoevade: "assets/characters/redmist/egoevade.png",
      egodamaged: "assets/characters/redmist/egodamaged.png",
      egosplit: "assets/characters/redmist/egosplit.png",
    },
    // เอฟเฟกต์ฟัน (สไปรต์ที่ใช้กับสกิล type "slash" ผ่าน fx ของสกิล) ถ้าไม่มีไฟล์จะวาดรอยฟันด้วยโค้ดแทน
    // รูปแบบไฟล์: PNG รอยฟันหันไปทาง "ขวา" (ศูนย์กลางแนวตั้งของรูป = กึ่งกลางแนวฟัน) ระบบหมุนตามทิศศัตรูและย่อ/ขยายให้พอดีระยะฟัน (reach)
    effects: {
      levelslash: "assets/effects/redmist/levelslash.png",
      split: "assets/effects/redmist/split.png",
    },
    skills: [
      {
        // Spear: พุ่งแทงทะลวง
        type: "dash",
        name: "Spear (พุ่งแทง)",
        cooldown: 3.2,
        initialCooldown: 0.5,
        frame: "pierce",
        duration: 0.5,
        speedMult: 3.2,
        homing: 6,
        damage: 9,
        knockback: 170,
        restAfter: 0.2,
      },
      {
        // Level Slash: ก้าวเข้าไปฟันเป็นส่วนโค้งกว้างตรงหน้า (ฟันจริง ไม่ใช่คลื่น) โดนแล้วเลือดไหล
        type: "slash",
        name: "Level Slash (ฟันเลือดไหล)",
        cooldown: 4.8,
        initialCooldown: 1.4,
        frame: "slash",
        fx: "levelslash", // สไปรต์เอฟเฟกต์ฟัน (ดู effects ด้านบน)
        duration: 0.55,
        fireDelay: 0.22,
        reach: 150, // ระยะฟันจากกลางตัว (px)
        arcDeg: 120, // ฟันกว้างกี่องศา
        step: 650, // ก้าวเข้าหาศัตรูก่อนฟัน (px/วิ)
        maxRange: 260, // ถ้าศัตรูไกลกว่านี้จะเดินเข้าไปก่อนค่อยฟัน
        damage: 10,
        knockback: 110,
        bleed: 4, // เลือดไหล 4 วินาที
        bleedDps: 3,
        strongAt: 12, // โดนแรง (ดาเมจหลังตัวคูณ >= 12 เช่นตอน E.G.O.) = คูลดาวน์ท่านี้ลด 1.5 วิ
        strongCdCut: 1.5,
      },
      {
        // Onrush: พุ่งกระชาก ถ้าโดนศัตรูจะใช้ซ้ำได้เกือบทันที
        type: "dash",
        name: "Onrush (กระชากต่อเนื่อง)",
        cooldown: 6,
        initialCooldown: 2.4,
        frame: "blunt",
        duration: 0.55,
        speedMult: 4.5,
        homing: 8,
        damage: 7,
        knockback: 210,
        rechain: true,
        rechainCd: 0.8,
        restAfter: 0.15,
        // เป้าเลือดต่ำกว่า lowHpBelow (สัดส่วน) โดนแรงกว่า lowHpMult เท่า
        // killChain: ฆ่าได้ -> พุ่งใส่ตัวต่อไปทันที (ไม่รอคูลดาวน์ ทำซ้ำได้ไม่จำกัด) ดาเมจครั้งถัดไป x killMult
        // maxMult: เพดานตัวคูณรวมทั้งหมด "รวม E.G.O." (ตัวคูณทุกอย่างคูณกันแล้วไม่เกินเท่านี้)
        lowHpMult: 2,
        lowHpBelow: 0.5,
        killChain: true,
        killMult: 3,
        maxMult: 6,
      },
      {
        // Greater Split: Horizontal: ฟันกวาด 180 องศาตรงหน้า ระยะไกลมาก ทำลายกระสุนและบั่นทอนสกิลของศัตรู (คูลดาวน์เพิ่ม)
        // grantsEgo: ใช้ท่านี้ = E.G.O. ปรากฏทันที (ถ้ายังไม่ปรากฏ) ดาเมจจึงได้ x egoMult เสมอ ใช้ได้ตั้งแต่ต้นแมตช์
        type: "slash",
        name: "Greater Split: Horizontal (E.G.O.)",
        grantsEgo: true,
        cooldown: 9,
        initialCooldown: 9,
        frame: "egosplit",
        fx: "split",
        duration: 0.8,
        fireDelay: 0.35,
        reach: 420, // ระยะฟันกว้างใหญ่มาก (สนาม 720 px)
        arcDeg: 180,
        step: 700,
        maxRange: 460,
        damage: 24,
        knockback: 260,
        cdPenalty: 3,
        projectileEffect: "stop",
      },
      {
        // Upstanding Slash: ฟาดทื่อตั้งตรง (Blunt) โดนแรง (ดาเมจถึง strongAt) = คูลดาวน์ท่านี้ลดลง
        type: "slash",
        name: "Upstanding Slash (ฟาดตั้งตรง)",
        cooldown: 3.6,
        initialCooldown: 1,
        frame: "blunt",
        fx: "blunt",
        duration: 0.55,
        fireDelay: 0.22,
        reach: 130,
        arcDeg: 70,
        step: 600,
        maxRange: 230,
        damage: 8,
        knockback: 200,
        strongAt: 9, // ปกติ 8 ไม่ถึง แต่ตอน E.G.O. (x1.75 = 14) ถึงทุกครั้ง
        strongCdCut: 1.5,
      },
      {
        // Focus Spirit: ตั้งการ์ดลดดาเมจ 70% ระหว่างง้างท่า แล้วฟาดทื่อ โดนแล้วได้ Strength (ดาเมจ +6%/ชั้น 10 วิ สูงสุด 6 ชั้น)
        type: "slash",
        name: "Focus Spirit (ตั้งการ์ด+ฟาด)",
        cooldown: 8,
        initialCooldown: 4,
        frame: "block",
        strikeFrame: "blunt",
        fx: "focus",
        duration: 1.0,
        fireDelay: 0.6,
        guard: { reduce: 0.7, dur: 0.75 },
        reach: 120,
        arcDeg: 80,
        step: 450,
        maxRange: 240,
        damage: 7,
        knockback: 160,
        strength: { add: 2, max: 6, pct: 0.06, dur: 10 },
      },
      {
        // Greater Split: Vertical: ฟันตั้งแนวตรงยาว (มุมแคบ) ดาเมจหนัก ทำลาย "สกิลเดียว" แบบสุ่มของศัตรู (คูลดาวน์ +6 วิ)
        type: "slash",
        name: "Greater Split: Vertical",
        cooldown: 11,
        initialCooldown: 5,
        frame: "slash",
        fx: "vertical",
        duration: 0.75,
        fireDelay: 0.32,
        reach: 300,
        arcDeg: 36,
        step: 700,
        maxRange: 340,
        damage: 20,
        knockback: 230,
        breakOne: 6,
      },
    ],
  },

  // ---------- Warden (Minecraft) แฟนเกม ----------
  // ภาพ: assets/characters/warden/  idle.png ยืนปกติ | boom.png ท่าเตรียม Sonic Boom | smash.png ท่าตะปบ | roar.png ท่าคำราม
  // ตัวเลขเป็นค่าเสนอเริ่มต้น (ตึก ช้า ดาเมจหนัก) ปรับเองได้ตามใจ
  warden: {
    name: "Warden",
    mcDeath: true, // ตายแบบ Minecraft: ล้มตะแคง 90° เรืองแดง แล้วหายไปเป็นควัน
    color: "#2de0d0", // ฟ้าเขียวเรืองแสงแบบ Sculk (ใช้กับชื่อและเอฟเฟกต์)
    hp: 170,
    speed: 135,
    radius: 64, // ตัวใหญ่
    // ตาบอด: เล็งไปที่ "เสียง" (ยิง พุ่ง คลื่น โดนตี กระสุนที่บินอยู่) แทนตัวศัตรู + รับรู้แรงสั่นเมื่อศัตรูอยู่ใกล้ senseRange px
    // จำที่มาของเสียงล่าสุดไว้ hearMemory วินาที ถ้าเงียบนานกว่านั้นจะยังไม่ร่ายสกิล
    skins: ["sprite", "ball"], // สกินที่เลือกได้ (ตัวอื่นมีแค่ต้นฉบับ)
    blind: true,
    senseRange: 320,
    hearMemory: 3,
    frames: {
      idle: "assets/characters/warden/idle.png",
      boom: "assets/characters/warden/boom.png",
      smash: "assets/characters/warden/smash.png",
      roar: "assets/characters/warden/roar.png",
    },
    skills: [
      {
        // สกิล 1: Sonic Boom เตรียมชาร์จที่อก (charge: true = มีประกายชาร์จ) แล้วยิงลำแสงวงคลื่นเส้นตรงแคบ เร็ว แรง
        // style: "sonicboom" = วาดเป็นลำแสง + วงแหวนซ้อน + ระเบิดตอนโดน, projectileEffect "stop" = ทะลวงกระสุนศัตรูที่ขวาง
        type: "shockwave",
        style: "sonicboom",
        charge: true,
        name: "Sonic Boom",
        icon: "💥",
        cooldown: 6.5,
        initialCooldown: 2.5,
        frame: "boom",
        duration: 1.1,
        fireDelay: 0.8, // เวลาชาร์จก่อนยิง
        damage: 30,
        damageFar: 26,
        waveSpeed: 1100,
        waveRange: 1000,
        waveArcDeg: 7, // แคบมาก = ลำแสงเส้นตรง
        knockback: 480,
        projectileEffect: "stop",
        sound: "wave",
      },
      {
        // สกิล 2: ตะปบทุบ พุ่งเข้าหาศัตรูระยะใกล้ ผลักกระเด็นแรง
        type: "dash",
        name: "ตะปบทุบ",
        icon: "👊",
        cooldown: 3.4,
        frame: "smash",
        duration: 0.6,
        speedMult: 2.4,
        homing: 1.6,
        damage: 18,
        knockback: 540,
      },
      {
        // สกิล 3: Roar คำรามเป็นวงกว้าง AoE รอบตัว (waveArcDeg 360 = ทุกทิศ) ใกล้ตัวโดนหนักและมึน
        // ผลักกระสุนศัตรูออก + บั่นทอนสติ (waveMind) + ผลักศัตรูทุกคนในวงกระเด็น
        type: "shockwave",
        style: "roar",
        name: "Roar",
        icon: "🗣️",
        cooldown: 8,
        initialCooldown: 4,
        frame: "roar",
        duration: 0.9,
        fireDelay: 0.35,
        damage: 14,
        damageFar: 6,
        waveSpeed: 560,
        waveRange: 460, // รัศมีของวง AoE (px)
        waveArcDeg: 360,
        stunNear: 0.8,
        stunRange: 0.4,
        waveMind: 35,
        knockback: 420,
        projectileEffect: "push",
        sound: "wave",
      },
    ],
  },

  // ---------- Hatsu (Wheel of Aoso) ----------
  // ธีมเลข 4: ทุกค่าอิงเลข 4 | ภาพ: assets/characters/hatsu/ (idle.png, shoot.png, squeeze.png) ยังไม่มีไฟล์ = วาดเป็นบอลสีแดงแทน
  hatsu: {
    name: "Hatsu",
    color: "#ff5a5f",
    hp: 144,
    speed: 144,
    radius: 44,
    // พาสซีฟ "เลข 4": ดาเมจ +4 ต่อเงื่อนไข (ดูรายละเอียดใน battle.js _fourBonus)
    //   เลือดตัวเอง <= 44 = +4 | เลือดตัวเอง <= 4 = +4 เพิ่ม | ในสนามมีใครเลือดเป็น 4/44/444 หรือมีกระสุนครบ 4 ลูกพอดี = +4
    fourPower: 4,
    frames: {
      idle: "assets/characters/hatsu/idle.png",
      shoot: "assets/characters/hatsu/shoot.png",
      squeeze: "assets/characters/hatsu/squeeze.png",
    },
    skills: [
      {
        // สกิล 1: ยิงเลข 4 ออกไป 4 ตัวเป็นชุด ตัวละ 4 ดาเมจ
        type: "projectile",
        name: "Four Shot",
        icon: "4️⃣",
        desc: "ยิงเลข 4 ออกไป 4 ตัว",
        cooldown: 4,
        initialCooldown: 1.2,
        frame: "shoot",
        duration: 1.4,
        fireDelay: 0.2,
        count: 4,
        interval: 0.25,
        spread: 0.2,
        damage: 4,
        projectileSpeed: 444,
        projectileRadius: 14,
        shape: "four",
        knockback: 80,
        sound: "shoot",
      },
      {
        // สกิล 2: บีบแฮมสเตอร์ ฟื้นเลือดต่อเนื่อง 4 ต่อวินาทีตลอดท่า (ใช้เมื่อเลือดต่ำกว่า 85%)
        // ถ้าโดนดาเมจระหว่างบีบ = ท่าถูกยกเลิก แฮมสเตอร์หลุดวิ่งหนี (นาน hamsterLife วิ) ถ้าวิ่งชนศัตรูจะลดสติ hamsterMind
        type: "squeeze",
        name: "บีบแฮมสเตอร์",
        icon: "🐹",
        desc: "บีบแฮมสเตอร์เพื่อฟื้นเลือด",
        cooldown: 14,
        initialCooldown: 6,
        frame: "squeeze",
        duration: 3.5,
        healPerSec: 4,
        useBelow: 0.85,
        hamsterLife: 6,
        hamsterSpeed: 300,
        hamsterMind: 25,
        hamsterDamage: 1, // ดาเมจเลือดเมื่อแฮมสเตอร์ชนศัตรู (แฮมสเตอร์ที่ตกพื้นยังล่อศัตรูให้วิ่งไล่ด้วย)
      },
    ],
  },

  // ---------- Wither (Minecraft) แฟนเกม ----------
  // ภาพ: assets/characters/wither/ idle/shoot/blue/burst.png — ตัวเดียวกันไม่มีเอฟเฟกต์ในภาพ (เอฟเฟกต์วาดด้วยโค้ด); ใส่ภาพจริงทับชื่อเดิมได้
  // พาสซีฟ "เกราะ Wither": เลือดต่ำกว่า armorAt ครั้งแรก = ระเบิดรอบตัวหนึ่งครั้ง แล้ว "กระสุน" โดนเหลือ armorProjMult เท่า (กันได้เฉพาะกระสุน)
  // สถานะ Wither ติดเฉพาะตอนโดนกะโหลกตรงๆ: ระเบิด (แรงระเบิดกะโหลก/ตอนเกราะขึ้น/Wither Burst) ไม่ติด
  // ตัวเลขเป็นค่าเสนอเริ่มต้น ปรับเองได้ตามใจ
  wither: {
    name: "Wither",
    mcDeath: true,
    color: "#e6e9f2", // ขาว (ใช้กับชื่อและเอฟเฟกต์)
    skins: ["sprite", "ball"], // ต้นฉบับ (ภาพกำหนดเอง) + บอลแบบ Warden
    hp: 150,
    speed: 150,
    radius: 58,
    armorAt: 0.5,
    armorProjMult: 0.35,
    armorBurst: { radius: 300, damage: 9, knockback: 480 }, // ระเบิดตอนเกราะขึ้น ไม่ติด Wither
    frames: {
      idle: "assets/characters/wither/idle.png",
      shoot: "assets/characters/wither/shoot.png",
      blue: "assets/characters/wither/blue.png",
      burst: "assets/characters/wither/burst.png",
    },
    skills: [
      {
        // สกิล 1: สามหัวยิงกะโหลก Wither พร้อมกัน 3 ลูก โดนแล้วระเบิดเล็กและติดสถานะ Wither (เลือดลดต่อเนื่อง)
        type: "projectile",
        name: "Wither Skull",
        icon: "💀",
        desc: "ปล่อยหัว 3 หัว ระเบิด + ติด Wither",
        cooldown: 3.2,
        initialCooldown: 1,
        frame: "shoot",
        duration: 0.8,
        fireDelay: 0.25,
        count: 3,
        interval: 0.12,
        spread: 0.35,
        damage: 5,
        projectileSpeed: 420,
        projectileRadius: 14,
        shape: "witherskull",
        wither: true,
        bleed: 2.5,
        bleedDps: 1,
        blastR: 90,
        blastMult: 0.5,
        knockback: 140,
        sound: "shoot",
      },
      {
        // สกิล 2: กะโหลกน้ำเงิน ชาร์จนาน ลูกใหญ่ช้า ทำลายไม่ได้ (ดาบปัด/คลื่นหยุดไม่ได้) ระเบิดแรง ผลักไกล สตันสั้นๆ
        type: "projectile",
        name: "Blue Skull",
        icon: "🔵",
        desc: "หัวสีน้ำเงินลูกใหญ่ ทำลายไม่ได้ ระเบิดแรง",
        cooldown: 9,
        initialCooldown: 4.5,
        frame: "blue",
        duration: 1.2,
        fireDelay: 0.8,
        count: 1,
        spread: 0.02,
        damage: 15,
        projectileSpeed: 250,
        projectileRadius: 26,
        shape: "witherskull",
        indestructible: true,
        wither: true,
        bleed: 3,
        bleedDps: 2,
        stun: 0.5,
        blastR: 170,
        blastMult: 0.55,
        knockback: 480,
        lead: true,
        sound: "shoot",
      },
      {
        // สกิล 3: Wither Burst ระเบิดวงกว้างรอบตัว (เหมือนตอน Wither ชาร์จ) ผลักกระสุนศัตรูออก ติด Wither
        type: "shockwave",
        style: "witherburst",
        name: "Wither Burst",
        icon: "☠️",
        desc: "ระเบิดรอบตัว ผลักกระสุนศัตรู",
        cooldown: 12,
        initialCooldown: 7,
        frame: "burst",
        duration: 0.9,
        fireDelay: 0.4,
        damage: 8,
        damageFar: 3,
        waveSpeed: 520,
        waveRange: 380,
        waveArcDeg: 360,
        knockback: 380,
        projectileEffect: "push",
        sound: "wave",
      },
    ],
  },

  // ---------- Hiori Yo (Blue Lock) ----------
  // เตะบอลชิ่งกำแพงเพื่อโจมตี: สกิล 1 = มีบอลหลักแบบ Isagi พุ่งไปเตะให้บอลชิ่งกำแพง สกิล 2 = หลอกว่าจะเตะแล้วเตะจริงใส่ตรงๆ ซ้ำ; อยู่ทีมเดียวกับ Isagi = ส่งบอลให้ Isagi (bank: เลขหรือรายการที่ให้สุ่ม)
  // ภาพ: assets/characters/hiori/idle.png, kick.png เป็นภาพชั่วคราว (ก๊อปจาก Isagi) ใส่ของจริงทับชื่อไฟล์เดิมได้
  hiori: {
    name: "Hiori",
    teamwork: true,
    teamRole: "passer", // ผู้ส่ง: คุมบอล ส่งให้ผู้ยิง
    color: "#5fd0b0",
    hp: 95,
    avoidWalls: true, // ไม่เดินติดกำแพง (battle-movement-map.js _move)
    speed: 195,
    radius: 36,
    frames: {
      idle: "assets/characters/hiori/idle.png",
      kick: "assets/characters/hiori/kick.png",
    },
    passives: [
      { name: "ชิ่งกำแพง", desc: "เล็งมุมให้บอลเด้งกำแพง 1-2 ครั้งแล้วโดนศัตรู" },
    ],
    skills: [
      {
        // เหมือน Isagi: มีบอลหลักบนสนามตลอด Hiori พุ่งไปที่บอลแล้วเตะ แต่เล็งให้บอลชิ่งกำแพงก่อนโดนศัตรู (ถ้าบอลกำลังพุ่งมาเร็วพอ = วอลเลย์สวนได้)
        type: "ballkick",
        name: "พุ่งเตะบอลชิ่ง",
        icon: "⚽",
        cooldown: 3,
        initialCooldown: 0.8,
        frame: "idle",
        duration: 6, // รอช่องว่าง + วิ่งไปหาบอลนานสุดเท่านี้ ถ้าไปไม่ถึงก็เลิก
        chaseSpeed: 2.6,
        damage: 9,
        kickSpeed: 900,
        knockback: 200,
        ballRadius: 15,
        bank: [1, 2], // บอลเด้งกำแพง 1 หรือ 2 ครั้ง (สุ่ม) ก่อนถึงศัตรู
        // อยู่ทีมเดียวกับ Isagi: ส่งบอลตรงให้ Isagi แทนการเตะใส่ศัตรู (บอลถึงเท้าแล้ว Isagi เตะต่อทันที) Isagi เตะบอลที่ได้รับส่งแล้วฟื้นสตามินา passRestore
        passTo: ["Isagi"],
        passSpeed: 640,
        passRestore: 40,
        // เข้าไปหาบอลแบบคำนวณช่องว่าง: จำลองเส้นทางไปบอล ถ้าเสี่ยงโดนกระสุน/คลื่น/อาวุธ/ท่าพุ่งของศัตรู จะไม่วิ่งตรงเข้าไป
        // ถอยห่างศัตรูรอช่องว่าง (และขอให้เพื่อนส่งบอลมาให้ ถ้ามี) รอได้ไม่เกิน waitMax วินาทีแล้วค่อยตัดสินใจเข้าไป
        safeApproach: true,
        safeMargin: 26,
        waitMax: 2.4,
        volleySpeed: 260,
        volleyAbsorb: 0.6,
        volleySpeedMult: 1.3,
        volleyDamageMult: 1.6,
        volleyKnockMult: 1.4,
        volleyMaxSpeed: 1900,
      },
      {
        // เตะหลอก/เตะจริงสลับกันซ้ำ: วิ่งไปที่บอลหลักบนสนาม ทำท่าจะเตะแต่ไม่ได้เตะ (หลอก บอลไม่ขยับ) แล้วเตะจริงใส่ศัตรูตรงๆ ทำซ้ำ
        type: "feintkick",
        name: "เตะหลอก-เตะจริง",
        icon: "🎯",
        cooldown: 9,
        initialCooldown: 3,
        frame: "idle",
        duration: 16, // (ท่าจบเองเมื่อครบ pattern ค่านี้เป็นเพดาน)
        pattern: ["fake", "real", "fake", "real"], // หลอก -> เตะจริง ซ้ำ 2 รอบ
        feintPause: 0.35, // หยุดตอนหลอกก่อนเตะจริงกี่วินาที
        passTo: ["Isagi"], // มีเพื่อนให้ส่ง = ท่าหลอกเป็นการ "หลอกส่งบอล" ด้วย (เตะจริงยังเตะใส่ศัตรูตรงๆ เสมอ)
        safeApproach: true, // เข้าไปหาบอลแบบคำนวณช่องว่างเหมือนท่า 1
        safeMargin: 26,
        waitMax: 2.4,
        fakeMind: 5, // ท่าหลอกทำให้ศัตรูเสียสติ/ความมั่นใจเท่านี้
        chaseSpeed: 2.8,
        damage: 11, // ดาเมจของลูกที่เตะจริง
        kickSpeed: 950,
        knockback: 220,
        ballRadius: 15,
        volleySpeed: 260,
        volleyAbsorb: 0.6,
        volleySpeedMult: 1.3,
        volleyDamageMult: 1.6,
        volleyKnockMult: 1.4,
        volleyMaxSpeed: 1900,
      },
    ],
  },

  // ---------- Plungerman (Skibidi Toilet: ฝ่าย Alliance) ----------
  // ร่างนี้ไม่ใช้ปืนและไม่ปาอะไร ใช้แค่ Spiked Plunger 2 อัน หมุนรอบตัว แยกกันเหมือนเข็มนาฬิกา (อันช้า + อันเร็ว)
  // เก่งระยะประชิด: ค่อยๆ เลี้ยวเข้าหาศัตรู (ไม่มี passive เสริมแล้ว: ไม่มีสไปก์ยืด ไม่มีใจร้อน)
  // (Glitchmobile จะเป็นอีกร่างแยก: ทำเป็นตัวละครใหม่ที่ใส่ formOf: "plungerman" ภายหลัง)
  // ภาพ: assets/characters/plungerman/idle.png เป็นภาพชั่วคราว ใส่ของจริงทับชื่อไฟล์เดิมได้
  plungerman: {
    name: "Plungerman",
    formName: "Spiked Plunger", // ชื่อร่างนี้ (โชว์ตอนมีร่างแยก เช่น Glitchmobile)
    color: "#4aa3ff",
    hp: 140,
    speed: 175,
    radius: 40,
    seek: 0.9, // เลี้ยวเข้าหาศัตรูเรเดียน/วินาที (สายประชิดต้องเข้าถึงตัว)
    frames: {
      idle: "assets/characters/plungerman/idle.png",
      glitchmobile: "assets/characters/plungerman/glitchmobile.png", // ภาพยาน Phase 2 (ถ้าไม่มีไฟล์จะวาดด้วยโค้ดแทน)
    },
    weapon: {
      type: "plunger",
      name: "Spiked Plunger ×2",
      count: 2, // 2 อัน หมุนรอบตัวแยกกัน
      speeds: [4, 9], // เหมือนเข็มนาฬิกา: อันที่ 1 หมุนช้า (4) อันที่ 2 หมุนเร็ว (9) หน่วยเรเดียน/วินาที
      length: 64,
      width: 11,
      headRadius: 17, // หัวที่ปั๊มยาง (ฟัน/ปัดกระสุนได้)
      startRatio: 0.5,
      damage: 3, // ฟันโดนทีละ 3
      spinSpeed: 8.5, // (ไม่ได้ใช้เมื่อมี speeds)
      hitCooldown: 0.26, // แต่ละอันฟันซ้ำได้ถี่
      aimBoost: 1, // ไม่เร่งหมุนเมื่อศัตรูอยู่ใกล้ (เอา passive ออกแล้ว)
      aimRange: 50,
      knockback: 150,
    },
    passives: [
      { name: "Spiked Plunger ×2", desc: "ที่ปั๊มหนาม 2 อันหมุนรอบตัว (ช้า/เร็ว) ปัดกระสุนได้ ฟันโดนอันละ 3" },
    ],
    skills: [
      {
        type: "plungerstab",
        name: "Plunger Thrust",
        icon: "🪠",
        cooldown: 5,
        frame: "idle",
        duration: 1.0, // ง้าง 0.4 -> พุ่งตัวแทง 0.14 -> ค้าง 0.2 -> กลับไปหมุนต่อ
        windup: 0.4,
        thrust: 0.14,
        hold: 0.2,
        recoil: 60, // ตัวถอยหลังตอนง้าง (px/วินาที) ที่ปั๊มไม่ยืด
        lunge: 900, // พุ่งตัวไปข้างหน้าตอนแทง (px/วินาที)
        maxRange: 250, // ศัตรูอยู่ไกลกว่านี้ไม่ใช้
        damage: 10,
        knockback: 480,
      },
    ],
    // Phase 2: เลือดเหลือครึ่งเดียว ทิ้ง Plunger แล้วขึ้น Glitchmobile (ยานที่ดัดแปลงจาก Glitch Skibidi Toilet: โถใหญ่ ที่ปั๊ม 4 อัน หนามเหล็ก ปีกรูปตัว X ปืน 2 กระบอกเก็บที่ปั๊มไว้ยิง)
    // เคลื่อนที่และโจมตีด้วยยานแทน: ยิงที่ปั๊มจากปืน 2 กระบอก (ติดแล้วเป้าช้าลง) + พุ่งชนด้วยหนามเหล็ก
    phase2: {
      id: "glitchmobile",
      at: 0.5, // เลือดเหลือเท่านี้ของเลือดเต็ม
      name: "Glitchmobile",
      color: "#18d5ff",
      speed: 215,
      radius: 40, // เท่าตัวปกติ
      haste: 3, // เร่งเวลาตัวเองตลอดเวลา (แบบ Johan แต่ไม่หมดเวลา และเร็วกว่า: Johan = 2.5 เท่า) เดิน หมุน คูลดาวน์เดินเร็วขึ้น 3 เท่า
      // มองเห็นอนาคตตลอดเวลา (แบบ Isagi Meta Vision แต่ไม่หมดเวลา) หลบกระสุน/คลื่น/การพุ่ง/ท่าฟันของศัตรูล่วงหน้า และวิเคราะห์ท่าศัตรูเพื่อปรับตัวได้เหมือนกัน
      // แรงกว่า Isagi: มองไกลกว่า (1.3 วิ จาก 0.9) หลบถี่กว่า (พัก 0.14 วิ จาก 0.28) สไลด์ไกลกว่า (900 จาก 620) หลบไม่จำกัดครั้ง
      metaVision: { lookahead: 1.3, maxDodges: 99999, adaptDodges: 0, dodgeCd: 0.14, dodgePower: 900, adaptMax: 10, analyzeCd: 1.0, adaptLook: 0.5, adaptCd: 0.6, adaptPower: 0.4, frame: "idle" },
      seek: 1.1,
      // คลื่นกระแทกตอนแปลงร่าง: ผลักศัตรูในรัศมี radius ออกไป ดาเมจ + มึนชั่วครู่ และทำลายกระสุนศัตรูที่อยู่ในรัศมี
      shockwave: { radius: 340, damage: 6, knockback: 900, stun: 0.6 },
      passives: [
        { name: "Glitchmobile (Phase 2)", desc: "เลือดครึ่งเดียว ทิ้งที่ปั๊มแล้วขึ้นยาน Glitchmobile พร้อมคลื่นกระแทก" },
        { name: "เร่งเวลาตลอด", desc: "เหมือนเร่งเวลาของ Johan แต่เปิดตลอดและเร็วกว่า (×3)" },
        { name: "เห็นอนาคตตลอด", desc: "เหมือน Meta Vision ของ Isagi แต่เปิดตลอดและหลบได้ไกลกว่า" },
      ],
      skills: [
        {
          type: "projectile",
          name: "Plunger Cannon",
          icon: "🪠",
          cooldown: 6, // (เร่งเวลา x3 อยู่ จริงๆ ใช้ถี่ทุก ~2 วินาที)
          frame: "idle",
          duration: 1.0,
          fireDelay: 0.25,
          count: 2, // ปืน 2 กระบอก ยิงทีละลูก
          interval: 0.2,
          damage: 8,
          projectileSpeed: 640,
          projectileRadius: 18,
          shape: "plunger",
          spread: 0.05,
          lead: true,
          knockback: 140,
          sound: "shoot",
          slowOnHit: { dur: 2.5, mult: 0.65 }, // ที่ปั๊มติดตัว ชะลอศัตรู
        },
        {
          type: "dash",
          name: "Spike Ram",
          icon: "💥",
          cooldown: 9,
          frame: "idle",
          duration: 0.65,
          speedMult: 3.2,
          homing: 3,
          damage: 13,
          knockback: 420,
        },
        {
          type: "dash",
          name: "Lightning Rush",
          icon: "⚡",
          cooldown: 12,
          frame: "idle",
          // Blitz: วิ่งวนรอบศัตรูแว้บเดียว -> พุ่งทะลุตัวตีเร็วมาก -> พุ่งเลยแล้วถอยสร้างระยะ -> วนซ้ำ strikes ครั้งติดๆ กัน มีสายฟ้าตามตัว
          zigzag: { strikes: 6, orbitRadius: 150, orbitTime: 0.07, orbitMult: 1.5, strikeMult: 3, strikeMax: 0.28, overshoot: 100, retreatMult: 2, retreatTime: 0.1 }, // (ความเร็วคูณกับเร่งเวลา x3 ของยานอีกที)
          passThrough: true, // พุ่งทะลุตัวศัตรูได้ ไม่ชนเด้ง
          duration: 4, // (ท่าจบเองเมื่อครบ strikes ค่านี้เป็นเพดาน)
          speedMult: 3,
          damage: 7,
          knockback: 300,
        },
      ],
    },
  },
  // Sung Jin-Woo (Solo Leveling): นักล่ามีดสั้น ฟันธรรมดา → วาร์ปเงาไปหลังศัตรูแล้วฟันรัว 8 ครั้ง → Monarch's Domain ปัดกระสุนทิ้ง
  // ใส่ PNG ที่ assets/characters/jinwoo/ (idle.png, slash.png) ไม่มีรูปเกมจะวาดเป็นบอลสีแทน
  jinwoo: {
    name: "Sung Jin-Woo",
    color: "#6a4ad8",
    hp: 105,
    speed: 200,
    radius: 38,
    seek: 1.2,
    toughMax: 0.35, // พาสซีฟ "ไม่ยอมแพ้": เลือดน้อยยิ่งโดนดาเมจลด (สูงสุด 35%)
    toughKnock: 0.6,
    // ระบบเลเวล (โหมดคลื่น/Raid): เริ่ม Lv.0 ฆ่า 1 ตัว = +1 เลเวล  ต่อเลเวล: เลือดสูงสุด +hp, ดาเมจ +dmg (x100 = %), ฟื้นเลือด +heal  เลเวลเกิน soft โตช้าลงเหลือ 30%
    // weapons = อาวุธตามเลเวล (from = เลเวลที่เริ่มใช้, pals = สีรอยฟันของมีดแต่ละเล่ม: s เหล็ก / w ขาว Venom Fang / r แดง Knight Killer / d ม่วงแดง Demon King / k ส้มทอง Kamish) 1 สี = มีดเล่มเดียว 2 สี = มีดคู่
    // unlock = เลเวลที่ปลดล็อกสกิล (ต่ำกว่านี้ใช้ได้แค่ "ฟันธรรมดา") lock = เลเวลที่สกิลถูกแทนที่/หายไป  hideAfter = เลเวลเกินนี้ป้ายเลเวลแสดง ???
    // Elite ที่เสกได้ตามเลเวลอยู่ที่สกิล Arise (elites: role + from)
    jwLevel: {
      hp: 3, dmg: 0.03, heal: 2, soft: 30, hideAfter: 150,
      weapons: [
        { from: 0, name: "มีดสั้น", pals: ["s"] },
        { from: 18, name: "Kasaka's Venom Fang", pals: ["w"] },
        { from: 40, name: "Kasaka's Venom Fang + Knight Killer", pals: ["w", "r"] },
        { from: 60, name: "Baruka's Dagger", pals: ["i"] }, // Lv.60: มีดเล่มเดียว รอยฟันฟ้าน้ำแข็ง
        { from: 90, name: "Demon King's Daggers", pals: ["d", "d"] },
        { from: 130, name: "Kamish's Wrath", pals: ["k"], big: true },
      ],
      unlock: { "ฟันรัว (8 ครั้ง)": 18, "Bloodlust": 18, "หายตัว": 30, "Ruler's Authority": 30, "Shadow Exchange": 100, "Dragon's Fear": 110, "Kamish's Wrath": 130, "Arise": 50, "Monarch's Domain": 50, "วาร์ปเงา": 90 },
      lock: { "หายตัว": 90 }, // Lv.90 วาร์ปแทนที่ล่องหน
      blitzAt: 99, // Lv.99 (ปลด Beru): Jin-Woo เร็วกว่า Beru + วาร์ปเงากลายเป็น Blitz ตามได้ทุกตัว
      speedMult: 3.6, // ความเร็วเดิน x3.6 = ~720 px/s (Beru ที่เร่งเวลา x2 วิ่งได้ ~600 px/s) เหนือกว่า Beru
      igrisSwordAt: 90, // Igris อัปเกรดเป็น Demon King's Longsword
    },
    passives: [
      { name: "ไม่ยอมแพ้", desc: "เลือดยิ่งน้อย ยิ่งโดนดาเมจลดและกระเด็นยาก (ลดสูงสุด 35% / 60%)" },
      { name: "ผู้เล่นเดียว (เลเวลอัพ)", desc: "เริ่ม Lv.0 ฆ่าศัตรูแล้วเลเวลอัพ: เลือดสูงสุด +3 / ดาเมจ +3% ต่อเลเวล (เกิน Lv.30 โตช้าลง) Lv.0 มีดสั้น+ฟันธรรมดา / Lv.18 Kasaka's Venom Fang + ฟันรัว + Bloodlust / Lv.30 ล่องหน + Ruler's Authority (Telekinesis จับกดไว้/โยนทิ้ง) / Lv.40 + Knight Killer / Lv.50 Arise (Elite Igris Tank Iron) + Monarch's Domain / Lv.60 Baruka's Dagger (มีดเล่มเดียว ฟ้าน้ำแข็ง) / Lv.70 Elite Tusk / Lv.100 Shadow Exchange (สลับที่กับทหารเงา) / Lv.110 Dragon's Fear (ศัตรูในระยะกลัวจนตัวแข็ง ยกเว้นบอส) / Lv.90 Demon King's Daggers, Igris ได้ Demon King's Longsword, วาร์ปแทนล่องหน / Lv.99 Elite Beru / Lv.130 Kamish's Wrath (อาวุธ + สกิลฟันเปลวไฟมังกร) / เกิน Lv.150 แสดง ???" },
    ],
    frames: {
      idle: "assets/characters/jinwoo/idle.png",
      slash: "assets/characters/jinwoo/slash.png",
    },
    skills: [
      {
        // Arise (รวมกับ Arise: Igris เดิม) ร่าย 1 ครั้งมี 2 โหมด:
        //  1) ยังไม่มี Elite อยู่ = เสก Elite (สุ่มจาก elites ที่เลเวลถึงแล้ว: Igris / Tank / Iron Lv.50, Tusk Lv.70, Beru Lv.99) ได้ทีละตัวเดียว ตายแล้วเสกใหม่ได้
        //  2) มี Elite แล้ว = ดึงวิญญาณศัตรูที่ฆ่าไว้เป็นทหารเงา ลองได้ 3 ครั้งต่อวิญญาณ ทหารเงาธรรมดามีได้ max (29) ตัว
        //     โอกาสติด = 1 - เลือดสูงสุดของศัตรู / (เลือดสูงสุด Jin-Woo x 1.1) (ต่ำสุด 5% สูงสุด 92% บอสหาร 2) ยิ่งอ่อนแอยิ่งติดง่าย ครบ 3 ครั้งไม่ติด = วิญญาณสลาย
        //     ถ้าทหารเงาเต็ม: ดึงเฉพาะวิญญาณที่แข็งกว่าตัวที่อ่อนแอที่สุด แล้วฆ่าตัวอ่อนแอสุดทิ้งเพื่อเปลี่ยนตัว
        type: "extract",
        name: "Arise",
        icon: "👻",
        cooldown: 5,
        initialCooldown: 2,
        frame: "idle",
        duration: 1.7,
        fireDelay: 0.4,
        gap: 0.45,
        range: 900,
        calmRange: 130, // ดึงวิญญาณเมื่อศัตรูไม่ประชิดตัว (เสก Elite ไม่ติดเงื่อนไขนี้)
        max: 29, // ทหารเงาธรรมดาพร้อมกันสูงสุด (Elite ไม่นับ)
        shadowLife: 90,
        elites: [{ role: "igris", from: 50 }, { role: "tank", from: 50 }, { role: "iron", from: 50 }, { role: "tusk", from: 70 }, { role: "beru", from: 99 }], // Elite ที่เสกได้ตามเลเวล
        eliteLife: 180,
      },
      {
        // Monarch's Domain: ทหารเงา (รวม Elite) ในระยะได้พลัง +50% ชั่วครู่ = ดาเมจ x1.5 และตีถี่ขึ้น x1.5 (คูลดาวน์เดินเร็วขึ้น)
        type: "domain",
        name: "Monarch's Domain",
        icon: "👑",
        cooldown: 18,
        initialCooldown: 5,
        frame: "idle",
        duration: 0.8,
        fireDelay: 0.35,
        range: 520,
        buffDur: 10,
        mult: 1.5,
        minAllies: 2, // ต้องมีทหารเงาในระยะอย่างน้อยกี่ตัว (และยังไม่ติดบัฟ) + มีศัตรูให้สู้
      },
      {
        // วาร์ปเงา: หายไปโผล่หลังศัตรูทันที แล้วท่าฟันรัวพร้อมใช้ทันที
        type: "shadowwarp",
        name: "วาร์ปเงา",
        free: true,
        mode: "behind",
        then: "slash",
        thenCombo: true,
        farRange: 190,
        cooldown: 5,
        initialCooldown: 2.2,
        frame: "idle",
        duration: 0.5,
        fireDelay: 0.2,
        phase: 0.3,
      },
      {
        // ฟันรัว: ฟันมีดสั้นถี่ๆ 8 ครั้งติดกัน (ตามติดเป้า ฟันสลับซ้ายขวา) ครั้งสุดท้ายแรง x2 และทำให้เลือดไหล
        type: "slash",
        name: "ฟันรัว (8 ครั้ง)",
        cooldown: 6,
        initialCooldown: 1.8,
        frame: "slash",
        duration: 0.85,
        fireDelay: 0.1,
        combo: { hits: 8, every: 0.075, finalMult: 2, knock: 30, fxCycle: ["jw_cut", "jw_rise", "jw_cross", "jw_thrust"], finalFx: "jw_final" }, // รอยฟันสลับ 4 แบบ ครั้งสุดท้ายเป็น jw_final (วาดใน fx-jinwoo.js)
        reach: 115,
        arcDeg: 120,
        step: 750,
        maxRange: 230,
        damage: 4.5,
        knockback: 150,
        bleed: 3,
        bleedDps: 3,
      },
      {
        // หายตัว: ศัตรูมองไม่เห็น/ล็อกเป้าไม่ได้ชั่วครู่ วิ่งเร็วขึ้น พอโจมตี (หรือหมดเวลา) ก็โผล่ตัว ถ้าโผล่ด้วยการโจมตี ฟันแรงขึ้นช่วงสั้นๆ (ซุ่มโจมตี)
        type: "vanish",
        name: "หายตัว",
        icon: "👤",
        cooldown: 12,
        initialCooldown: 3,
        frame: "idle",
        duration: 0.35,
        fireDelay: 0.15,
        vanishDur: 3,
        speedMult: 1.4,
        ambushMult: 1.6,
        ambushDur: 2.5,
        useBelow: 0.6, // ใช้เมื่อเลือดต่ำกว่า 60% หรือโดนล้อมตั้งแต่ 2 ตัวขึ้นไป
        surround: 2,
        surroundRange: 260,
      },
      {
        // Ruler's Authority (Telekinesis): จับศัตรูด้วยพลังจิต แล้วสุ่ม "กดไว้กับพื้น" (สตั้น+ดาเมจต่อเนื่อง) หรือ "โยนทิ้ง" (พุ่งไปชนกำแพง/ศัตรูคนอื่นระหว่างทาง) บอสโยนไม่ได้ กดได้อย่างเดียว (สั้นลง)
        type: "telekinesis",
        name: "Ruler's Authority",
        icon: "🖐️",
        cooldown: 9,
        initialCooldown: 3,
        frame: "idle",
        duration: 3.2,
        fireDelay: 0.3,
        maxRange: 520,
        pinTime: 2.4,
        pinDps: 6,
        bossPinTime: 1.3,
        liftTime: 0.55,
        throwSpeed: 1500,
        throwDamage: 20,
        hitDamage: 9,
        throwStun: 1.0,
        throwChance: 0.5,
      },
      {
        // Bloodlust: ศัตรู (ยกเว้นบอส) ในระยะ ถูกลดสถานะลง 50% ชั่วครู่ = ดาเมจที่ทำ / ความเร็วเดิน / ความถี่โจมตี (คูลดาวน์เดินช้าลง) เหลือครึ่งเดียว
        type: "bloodlust",
        name: "Bloodlust",
        icon: "🩸",
        cooldown: 14,
        initialCooldown: 4,
        frame: "idle",
        duration: 0.7,
        fireDelay: 0.3,
        range: 460,
        debuffDur: 8,
        mult: 0.5,
        minFoes: 1, // ต้องมีศัตรูที่ไม่ใช่บอสในระยะ และยังไม่ติดสถานะนี้อย่างน้อยกี่ตัว
      },
      {
        // Shadow Exchange (Lv.100): สลับตำแหน่งกับทหารเงาที่อยู่ใกล้ศัตรูที่สุด แล้วฟันรัวต่อทันที (ต้องมีทหารเงา และเงาอยู่ใกล้ศัตรูกว่าตัวเรา)
        type: "shadowswap",
        name: "Shadow Exchange",
        icon: "🔄",
        cooldown: 7,
        initialCooldown: 2,
        frame: "idle",
        duration: 0.4,
        fireDelay: 0.1,
        phase: 0.3,
        minGain: 120,
      },
      {
        // Dragon's Fear (Lv.110): ราชามังกรคำราม ศัตรูที่ไม่ใช่บอสในระยะกลัวจนตัวแข็ง
        type: "dragonfear",
        name: "Dragon's Fear",
        icon: "😱",
        cooldown: 20,
        initialCooldown: 5,
        frame: "idle",
        duration: 0.9,
        fireDelay: 0.35,
        range: 520,
        stunDur: 2.2,
        minFoes: 1,
      },
      {
        // Kamish's Wrath (Lv.130): ฟันเปลวไฟมังกรกวาดไกลและแรง ผลักศัตรูกระเด็น
        type: "slash",
        name: "Kamish's Wrath",
        fx: "jw_slash@k",
        icon: "🐉",
        cooldown: 12,
        initialCooldown: 4,
        frame: "slash",
        duration: 0.9,
        fireDelay: 0.45,
        reach: 380,
        arcDeg: 130,
        step: 300,
        maxRange: 440,
        damage: 34,
        knockback: 700,
      },
      {
        type: "slash",
        name: "ฟันธรรมดา",
        fx: "jw_slash",
        cooldown: 1.0,
        initialCooldown: 0.3,
        frame: "slash",
        duration: 0.35,
        fireDelay: 0.14,
        reach: 110,
        arcDeg: 110,
        step: 620,
        maxRange: 220,
        damage: 8,
        knockback: 90,
      },
    ],
  },
};

// เลขเวอร์ชันของไฟล์นี้ (main.js ใช้ตรวจว่าโหลดไฟล์ครบและตรงกันหรือไม่)
if (typeof window !== "undefined") (window.BB_FILES = window.BB_FILES || {}).characters = 41;

if (typeof module !== "undefined") module.exports = { CHARACTERS };
