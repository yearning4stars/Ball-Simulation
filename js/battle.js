// ============================================================
//  ตรรกะการต่อสู้ล้วนๆ (ไม่แตะ DOM) เลยเอาไปเทสใน Node ได้
//
//  กติกา: ตัวละครชนกันแค่เด้งออกจากกัน "ไม่เกิดดาเมจ"
//         ดาเมจมาจากสกิลเท่านั้น (กระสุน/โน้ต, คลื่นเสียง, การพุ่งชน)
// ============================================================

// ตัวละครหนึ่งตัวมีได้หลายสกิล: skills: [ ... ]  (หรือ skill: {...} สกิลเดียวแบบเดิมก็ใช้ได้)
function skillsOf(def) {
  return def.skills || (def.skill ? [def.skill] : []);
}

// สกิลที่แตะเวลา: ใช้พร้อมกันไม่ได้ (ถ้ามีใครกำลังใช้อยู่ คนอื่นต้องรอ)
const TIME_SKILLS = ["timeerase", "rewind", "timeaccel", "timeslow"];

// สติแตกหนัก: mind >= MIND_DROP แล้วตัวที่ถือ weapon จะทิ้งอาวุธ และหันไปใช้ "การชนโจมตี" แทน
// จนกว่า mind จะลดลงต่ำกว่า MIND_PICKUP ค่อยหยิบอาวุธกลับมา (ห่างกันเพื่อไม่ให้สลับไปมารัวๆ)
const MIND_DROP = 50;
const MIND_PICKUP = 28;
// ค่าสติที่ถูกบั่นทอน (mind) พอโดนแล้วจะ "ค้างไว้" นานเท่านี้ (วินาที) ก่อนเริ่มค่อยๆ ฟื้นกลับ (โดนซ้ำก็นับค้างใหม่)
const MIND_HOLD = 2.5;

class Battle {
  // Battle(w, h, [def, def, ...], rng?, teams?)  หรือแบบเดิม Battle(w, h, defA, defB, rng?)
  // teams = เลขทีมของแต่ละคน เช่น [0,0,1,1] = 2v2, ไม่ใส่ = ทุกคนต่างคนต่างอยู่ (1v1 / ffa)
  constructor(width, height, a, b, c) {
    let defs, rng, teams;
    if (Array.isArray(a)) { defs = a; rng = b || Math.random; teams = c || null; }
    else { defs = [a, b]; rng = c || Math.random; teams = null; }
    this.w = width;
    this.h = height;
    this.rng = rng;
    this.map = null; // แผนที่ใหญ่มีกำแพง (setMap): {w,h,walls,rooms}
    this.time = 0;
    this.projectiles = [];
    this.mines = []; // ทุ่นระเบิดของ Bomber: {owner,x,y,t,arm,r,blast,damage,knockback,life}
    this.waves = []; // คลื่นเสียงที่กำลังแผ่ออก
    this.hamsters = []; // แฮมสเตอร์ที่หลุดจากมือ Hatsu แล้ววิ่งหนี
    this.darkness = null; // ความมืดของ Illusioner: {t, life, owner} สนามมืดลง ตัวที่ถูกเลือกวาร์ปเงาได้
    this.fangs = []; // เขี้ยวที่โผล่จากพื้น (Evoker): {owner,x,y,t,r,damage,knockback,hit} t เริ่มติดลบ = ช่วงเตือน
    this.events = []; // เอฟเฟกต์ให้ตัววาดเอาไปใช้ แล้วเคลียร์ทุกเฟรม
    this.winner = null; // 0, 1 หรือ "draw"
    this.wt = 0; // เวลาของ "โลก" (ย้อนเวลาแล้วถอยกลับตามจริง) ใช้กับประวัติสำหรับสกิลย้อนเวลา
    this.history = []; // ภาพถ่ายโลกทุก 0.05 วินาที เก็บย้อนหลังไม่กี่วินาที
    this._histAcc = 0;
    this.rewind = null; // กำลังย้อนเวลาอยู่หรือไม่ {owner, t, dur, back, t0}
    this.eraser = null; // ตัวที่กำลังใช้ "ตัดเวลา"
    this.dazedList = []; // ตัวที่ตกอยู่ในเวลาที่ถูกตัด: เหม่อลอย ทำตามโชคชะตาที่บันทึกไว้ (ไม่รู้ว่า FuNx อยู่ตรงไหนจริงๆ)
    this.slower = null; // ตัวที่กำลังใช้ "ชะลอเวลา" (Johan) วงชะลอเวลาอยู่รอบตัวนี้
    this.phantom = null; // ตำแหน่งที่ FuNx เคยยืนก่อนตัดเวลา: สิ่งเดียวที่ตัวเหม่อลอย "จำได้" และใช้เล็ง

    this.fighters = this._spawn(defs, teams);
    this.wave = null; // โหมดเอาชีวิตรอดเป็นคลื่น (เปิดด้วย startSurvival)
    this.fm = null; // แนวรบของ Illager Lv.2 (_formation)
    this.fireRing = null; // ไฟล้อมสนาม (เวฟ 25 Raid Captain เผาสนาม): {t,width,dps,tick} คนฝั่งผู้เล่นที่เข้าแถบไฟเสียเลือด

    // บอลบนสนาม: สร้างเมื่อมีตัวละครที่มีสกิล ballkick (Isagi)
    this.balls = [];
    this.spears = []; // หอกวาร์ปของ FuNx (Prime): {owner,target,x,y,phase:"tele"|"strike"|"stuck"|"exit"|"wait"|"return",t,ang,dmg,...}
    this.souls = []; // วิญญาณศัตรูที่ Jin-Woo ฆ่า รอ Arise ดึงเป็นทหารเงา: {x,y,def,name,maxHp,boss,tries,life,t,owner,color}
    this.spirits = []; // วิญญาณ Yamin ของ FuNx (Prime): {owner,sk,x,y,t,life,side,said}
    this.seals = []; // กล่องผนึกสกิลของ Yamin: {owner,sk,x,y,phase:"conjure"|"fly"|"return"|"gone",t,a,ang,target,spirit}
    this.guests = []; // เพื่อนที่ Solar เรียกมาโจมตี {name, owner, target, x, y, phase, t, g}
    this.flowers = []; // ดอกไม้ของ Florentino (จาก Blossom): เก็บแล้วเติมพลังงานและรีเซ็ต Triple Threat
    // แป้นบาส: สร้างเมื่อมีตัวละครที่มีสกิลที่ตั้ง toHoop (Solar) ตั้งอยู่กลางขอบบนของสนาม
    this.looseBalls = []; // ลูกบาสที่ตกลงพื้นหลังชนห่วง/ลงตาข่าย {x,y,z,vx,vy,vz,t,bounces,rest}
    this.hoop = this.fighters.some((f) => f.skills.some((k) => k.toHoop)) ? { x: width * 0.5, y: 100, r: 24 } : null;
    const ks = this.fighters.map((f) => f.skills.find((k) => k.type === "ballkick")).find(Boolean);
    if (ks) {
      this.balls.push({
        x: width * 0.5, y: height * 0.5, vx: 0, vy: 0, r: ks.ballRadius || 15,
        hot: false, owner: null, meta: false, damage: 0, knock: 0, rot: 0, reflectCd: 0, evadedBy: null,
      });
    }
  }

  // วางตัวละคร: 2 ทีม = ทีมละฝั่ง (ซ้าย/ขวา) เรียงแนวตั้ง, มากกว่านั้น (ffa) = วางเป็นวงกลมรอบสนามหันเข้าหากลาง
  _spawn(defs, teams) {
    const n = defs.length;
    const tm = teams && teams.length === n ? teams : defs.map((_, i) => i);
    const uniq = [...new Set(tm)];
    const list = [];
    if (uniq.length === 2) {
      uniq.forEach((t, side) => {
        const members = tm.map((x, i) => (x === t ? i : -1)).filter((i) => i >= 0);
        members.forEach((i, k) => {
          const y = (this.h * (k + 1)) / (members.length + 1);
          list[i] = this._makeFighter(defs[i], this.w * (side === 0 ? 0.22 : 0.78), y, side === 0 ? 0 : Math.PI);
        });
      });
    } else {
      const R = Math.min(this.w, this.h) * 0.32;
      defs.forEach((d, i) => {
        const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
        const x = this.w / 2 + Math.cos(a) * R;
        const y = this.h / 2 + Math.sin(a) * R;
        list[i] = this._makeFighter(d, x, y, Math.atan2(this.h / 2 - y, this.w / 2 - x));
      });
    }
    list.forEach((f, i) => { f.idx = i; f.team = tm[i]; });
    return list;
  }

  // ศัตรูที่ยังมีชีวิต (คนละทีม) ของ f
  _foes(f) {
    return this.fighters.filter((g) => g !== f && g.team !== f.team && g.hp > 0);
  }

  // เป้าหมายหลักของ f = ศัตรูที่อยู่ใกล้ที่สุด
  _target(f) {
    if (f.duel && f.duel.target.hp > 0) return f.duel.target; // ดวลอยู่: เล็งแต่คู่ดวล
    if (f.focus && f.focus.t > 0 && f.focus.target.hp > 0 && f.focus.target.team !== f.team && !this._shadowed(f.focus.target, f) && !(f.focus.target.vanishT > 0)) return f.focus.target; // กองโจมตี: เพื่อนเรียก/ขอความช่วยเหลือให้โฟกัสคนนี้ (_squad)
    let best = null;
    let bd = Infinity;
    let hidden = false;
    for (const g of this._foes(f)) {
      if (this._shadowed(g, f)) { hidden = true; continue; } // อยู่ในเงา ไกลเกิน: ล็อกเป้าไม่ได้
      if (g.vanishT > 0) { hidden = true; continue; } // หายตัวอยู่ (Jin-Woo): ล็อกเป้าไม่ได้
      let d = Math.hypot(g.x - f.x, g.y - f.y);
      if (this.map && !this._los(f, g)) d = d * 1.6 + 120; // อีกฝั่งกำแพงบังอยู่: ให้ความสำคัญกับคนที่เห็นกันตรงๆ ก่อน
      if (d < bd) { bd = d; best = g; }
    }
    // ทีมเวิร์ก: โฟกัสศัตรูคนเดียวกับเพื่อน (คนที่อยู่ใกล้จุดกึ่งกลางของคู่ที่สุด) ถ้าไม่ไกลเกินกว่าที่ใกล้สุดมากนัก
    const tm = f.def.teamwork ? this._mateOf(f) : null;
    if (tm && best) {
      const mx = (f.x + tm.x) / 2, my = (f.y + tm.y) / 2;
      let fb = null, fd = Infinity;
      for (const g of this._foes(f)) { if (this._shadowed(g, f)) continue; const d = Math.hypot(g.x - mx, g.y - my) + g.hp * 1.5; if (d < fd) { fd = d; fb = g; } }
      if (fb && Math.hypot(fb.x - f.x, fb.y - f.y) < bd * 1.7 + 80) best = fb;
    }
    if (!best && hidden) return f; // ศัตรูทุกตัวซ่อนอยู่ในเงา = ไม่มีเป้าให้เล็ง (hasFoe = false)
    return best || this.fighters.find((g) => g !== f && g.hp > 0) || f;
  }

  // ---------- ตาบอด (def.blind): ได้ยินเสียง/แรงสั่นแล้วหันไปหาที่มาของเสียง ----------
  // เสียง = เหตุการณ์ที่มีเสียง (ยิง พุ่ง คลื่น โดนตี ฯลฯ) นอกตัวเอง > กระสุนศัตรูที่บินอยู่ > แรงสั่นสะเทือนเมื่อศัตรูอยู่ใกล้ (def.senseRange)
  _listen(evs, dt) {
    const SOUNDS = ["muzzle", "dash", "wave", "hit", "sonicHit", "deflect", "kick", "slash", "slashFx", "hamsterBump", "waveStun", "flower", "bounce", "erase", "triple", "guestStrike", "summon", "hoop", "rim", "dunk", "floorBall"];
    for (const f of this.fighters) {
      if (!f.def.blind || f.hp <= 0) continue;
      let src = null;
      for (const e of evs) {
        if (!SOUNDS.includes(e.type) || e.x === undefined) continue;
        if (Math.hypot(e.x - f.x, e.y - f.y) < f.r * 1.4) continue; // เสียงของตัวเอง
        src = { x: e.x, y: e.y };
      }
      if (!src) {
        let bd = 700;
        for (const p of this.projectiles) {
          if (p.owner === f || p.owner.team === f.team) continue;
          const d = Math.hypot(p.x - f.x, p.y - f.y);
          if (d < bd) { bd = d; src = { x: p.x, y: p.y }; }
        }
      }
      if (!src) {
        const range = f.def.senseRange || 300;
        let bd = range;
        for (const g of this._foes(f)) {
          const d = Math.hypot(g.x - f.x, g.y - f.y);
          if (d < bd) { bd = d; src = { x: g.x, y: g.y }; }
        }
      }
      if (src) {
        const fresh = !f.hear || f.hear.age > 0.5 || Math.hypot(src.x - f.hear.x, src.y - f.hear.y) > 90;
        f.hear = { x: src.x, y: src.y, age: 0 };
        if (fresh) {
          f.hornT = 0.7;
          this.events.push({ type: "hear", x: src.x, y: src.y, wx: f.x, wy: f.y });
        }
      } else if (f.hear) {
        f.hear.age += dt;
        if (f.hear.age > (f.def.hearMemory || 3)) f.hear = null;
      }
      if (f.hornT > 0) f.hornT = Math.max(0, f.hornT - dt);
    }
  }

  // เป้าหมายจำลองที่ตำแหน่งเสียง (คัดลอกคุณสมบัติจากศัตรูจริงไว้ ให้โค้ดสกิลอ่านค่าได้ตามปกติ)
  _soundTarget(f, real) {
    if (f.hear) return Object.assign({}, real, { x: f.hear.x, y: f.hear.y, vx: 0, vy: 0, knockX: 0, knockY: 0, r: 18 });
    return Object.assign({}, real, { x: f.x + f.facing * 120, y: f.y, vx: 0, vy: 0, knockX: 0, knockY: 0, r: 18 });
  }

  isDazed(f) {
    return this.dazedList.includes(f);
  }

  _evaded(o, f) {
    return !!(o.evadedBy && o.evadedBy.includes(f));
  }

  _markEvaded(o, f) {
    if (!o.evadedBy) o.evadedBy = [];
    o.evadedBy.push(f);
  }

  _makeFighter(def, x, y, angle) {
    const jitter = (this.rng() - 0.5) * 1.2;
    const a = angle + jitter;
    const skills = skillsOf(def);
    return {
      def,
      skills,
      x,
      y,
      vx: Math.cos(a) * def.speed,
      vy: Math.sin(a) * def.speed,
      knockX: 0, // แรงกระเด็นจากสกิลของศัตรู (ค่อยๆ หมดไปเอง)
      knockY: 0,
      r: def.radius,
      hp: def.hp,
      maxHp: def.hp,
      facing: 1,
      // คูลดาวน์ของแต่ละสกิล (วินาทีที่เหลือ) สกิลหลังๆ เริ่มช้ากว่าสกิลแรกเล็กน้อย
      cds: skills.map((sk, i) =>
        sk.initialCooldown !== undefined ? sk.initialCooldown : 0.8 + this.rng() * 0.6 + i * 0.9
      ),
      kickCd: 0, // พักก่อนเตะบอลซ้ำระหว่าง Meta Vision
      stamina: def.staminaMax || 0, // สตามินา (Isagi): ใช้สกิล/หลบ/เตะแล้วลด ต่ำ = เหนื่อย (ช้าลง เตะอ่อนลง หลบแย่ลง) หมด = หมดแรง ใช้สกิลไม่ได้
      staminaDelay: 0, // พักก่อนเริ่มฟื้นหลังใช้แรงล่าสุด
      exhausted: false,
      tiredShown: false,
      energy: def.energyMax || 0, // พลังงาน (Florentino): สกิลที่มี energyCost ต้องมีพลังงานพอ
      combatT: 99, // วินาทีนับจากที่ตัวเองโดน/ทำดาเมจครั้งล่าสุด (ออกจากการต่อสู้นานพอ = Lunge พร้อมใช้อีกครั้ง)
      lunge: true, // การโจมตีปกติครั้งถัดไปเป็นท่าแทง (Lunge) พร้อมใช้หรือยัง
      slowT: 0, // ถูกชะลอความเร็ว (วินาทีที่เหลือ) ตัวคูณอยู่ที่ slowMult
      slowMult: 1,
      plungerT: 0, // มีที่ปั๊มติดตัว (วินาทีที่เหลือ) เฉพาะแสดงผล
      boostT: 0, // วิ่งเร็วขึ้น +50% หลัง Shuffle
      enchantT: 0, // ถูก Enchanter เสริมมนตร์ (วินาทีที่เหลือ) ดาเมจ/ความเร็วเพิ่ม โดนดาเมจลด ค่าอยู่ที่ enchant {dmg,taken,speed}
      enchant: null,
      tridentAway: 0, // จำนวนตรีศูล/หอกวาร์ปที่ยังไม่กลับมาหาเจ้าของ (FuNx Prime): >0 = ไม่มีอาวุธในมือ + มีโล่กันดาเมจ (iframe) ถ้า def.tridentShield
      freezeT: 0, // เวลาหยุด (วินาทีที่เหลือ): ขยับ/ใช้สกิล/คูลดาวน์เดินไม่ได้ (FuNx ที่ Solar เรียกมาเป็นเพื่อนร่วมทีม)
      hasteT: 0, // ถูกเร่งเวลา (วินาทีที่เหลือ) เร็วขึ้น hasteRate เท่า (Johan ที่ Solar เรียกมาเป็นเพื่อนร่วมทีม)
      hasteRate: 1,
      poisonT: 0, // พิษ (วินาทีที่เหลือ): เสียเลือด poisonDps ต่อวินาที แต่ไม่ตาย (เหลือ 1) ต่างจากเลือดไหล (Witch)
      poisonDps: 0,
      poisonAcc: 0,
      bleedT: 0, // เลือดไหล (วินาทีที่เหลือ) เสียเลือด bleedDps ต่อวินาที (Red Mist)
      bleedDps: 0,
      bleedAcc: 0,
      bleedKind: "blood", // "wither" = ติดสถานะ Wither (เลือดลดต่อเนื่องสีดำ)
      armor: false, // เกราะ (Wither: เลือดต่ำกว่า armorAt แล้วกระสุนโดนน้อยลง)
      blockT: 0, // กำลังยกการ์ด (วินาทีที่เหลือ) / พักการ์ด
      blockCd: 0,
      evadeT: 0, // กำลังหลบ / พักหลบ
      evadeCd: 0,
      hurtT: 0, // เพิ่งโดนตี (ใช้เลือกภาพ damaged)
      ego: false, // E.G.O. ปรากฏแล้ว (Red Mist: เลือดต่ำกว่า egoAt ครั้งเดียวต่อแมตช์)
      egoUsed: false,
      shieldT: 0, // กำลังยกโล่ (Shielder): โล่บังด้านหน้า shieldAng กว้าง shieldArc ลดดาเมจจากด้านหน้า + ทำลายกระสุนที่พุ่งมาโดนโล่
      guardT: 0, // กำลังตั้งการ์ดจากสกิล (Focus Spirit): ลดดาเมจ guardReduce
      guardReduce: 0,
      strength: 0, // Strength (Focus Spirit): ดาเมจเพิ่มตามจำนวนชั้น ชั่วคราว strengthT วินาที
      strengthT: 0,
      strengthPct: 0,
      retaliateCd: 0, // Retaliate (Red Mist): พักการสวนกลับ 0 = พร้อม
      readAlert: 0, // Red Mist (analyst): อ่านท่าศัตรูออกแล้วเตรียมตัว (วินาทีที่เหลือ) หลบได้ง่ายขึ้น
      readT: 0, // พักการแสดงเอฟเฟกต์ "อ่านท่า"
      redMist: 0, // Red Mist stacks (ฆ่าศัตรูตอน E.G.O. แล้วดาเมจเพิ่ม)
      ccT: 0, // กันสถานะ (สตัน/ใบ้) หลัง Shuffle
      duel: null, // กำลังดวลกับใคร {target, t, mult}
      adStacks: 0, // พลังโจมตีถาวรจากการชนะดวล (สูงสุด 10)
      gcd: 0, // พักสั้นๆ หลังใช้สกิลจบ ก่อนใช้สกิลถัดไป
      frame: "idle",
      cast: null, // {i, sk, t, shots, fired, hit}
      dashTimer: 0,
      dashMult: 1,
      hitFlash: 0,
      mind: 0, // ระดับสติ/ความมั่นใจที่ถูกบั่นทอน 0-100 (โดนคำพูดของ Luka)
      mindHold: 0, // เวลาที่ mind ยังค้างอยู่ก่อนจะเริ่มฟื้น
      silence: 0, // ถูกใบ้สกิล: ใช้สกิลไม่ได้ (ยังเดินได้) เวลาที่เหลือเป็นวินาที
      stun: 0, // เวลาที่เหลือของอาการสติแตก
      // อาวุธที่หมุนรอบตัวตลอดเวลา (เช่นดาบคาตานะ): หมุนไปเรื่อยๆ จนฟันโดนแล้วกลับทิศ
      weapon: def.weapon || null,
      weaponAng: this.rng() * Math.PI * 2,
      weaponDir: 1,
      // อาวุธหลายอันที่หมุนแยกกัน (wp.speeds เช่นเข็มนาฬิกา): อันที่ 0 ใช้ weaponAng/weaponDir ส่วนอันอื่นใช้ bladeAng/bladeDir
      bladeAng: def.weapon && def.weapon.speeds ? Array.from({ length: def.weapon.count || 1 }, (_, k) => this.rng() * Math.PI * 2) : null,
      bladeDir: def.weapon && def.weapon.speeds ? new Array(def.weapon.count || 1).fill(1) : null,
      weaponCd: 0,
      disarmed: false, // ทิ้งอาวุธเพราะสติแตกหนัก (ใช้การชนโจมตีแทน)
      ramCd: 0, // พักก่อนชนโจมตีซ้ำได้
      clashCd: 0, // พักก่อนอาวุธชนกัน (clash) ซ้ำได้
    };
  }

  update(dt) {
    const heardEvents = this.events.slice(); // เหตุการณ์ (เสียง) ของก้าวก่อนหน้า ให้ตัวละครตาบอลฟัง
    this.events.length = 0;
    if (this.winner !== null) {
      // จบแมตช์แล้ว: คนชนะยังเด้งไปมาต่อ ส่วนคนแพ้ไม่ถูกคำนวณอีก (ตัววาดจะทำให้แตกกระจาย)
      for (const f of this.fighters) {
        if (f.hp <= 0) continue;
        f.hitFlash = Math.max(0, f.hitFlash - dt);
        if (f.weapon && !f.disarmed) this._spinBlades(f, dt, 1, 1);
        this._move(f, dt);
      }
      return;
    }
    this.time += dt;

    // กำลังย้อนเวลา: โลกถูกควบคุมโดยการเล่นภาพย้อนหลัง ไม่คำนวณฟิสิกส์ปกติ
    if (this.rewind) {
      this._updateRewind(dt);
      this._checkWinner();
      return;
    }
    this.wt += dt;
    this._recordHistory(dt);

    // ตัดเวลา (King Crimson): เวลายังเดินต่อ แต่ผู้ใช้ "ไม่อยู่ในความจริง" (โดนอะไรไม่ได้ ทะลุผ่านหมด)
    // ส่วนศัตรูในรัศมีจะเหม่อลอยทำตามโชคชะตาเดิม โดยเล็งไปที่ตำแหน่งเก่าของผู้ใช้เท่านั้น
    this.eraser = this.fighters.find((f) => f.cast && f.cast.sk.type === "timeerase") || null;
    this.dazedList = this.eraser && this.eraser.cast.dazedList ? this.eraser.cast.dazedList.filter((g) => g.hp > 0) : [];
    // ชะลอเวลา (Johan): คนอื่นที่อยู่ในวงจะเดินช้าลง / เร่งเวลา: ผู้ใช้เองเดินเร็วขึ้น
    this.slower = this.fighters.find((f) => f.cast && f.cast.sk.type === "timeslow") || null;
    this._listen(heardEvents, dt);
    this._observe();
    for (const f of this.fighters) {
      if (f.hp <= 0) continue;
      let enemy = this._target(f);
      if (this.isDazed(f) && this.phantom) enemy = this.phantom;
      if (f.def.blind) enemy = this._soundTarget(f, enemy); // ตาบอด: เล็ง/เดินเข้าหา "ที่มาของเสียง" แทนตัวศัตรู
      if (f.freezeT > 0) { // เวลาหยุด: ค้างทุกอย่าง (ยังโดนตีได้)
        f.freezeT -= dt;
        f.vx = 0; f.vy = 0; f.knockX = 0; f.knockY = 0; f.tdt = 0;
        continue;
      }
      f.facing = enemy.x >= f.x ? 1 : -1;
      f.hitFlash = Math.max(0, f.hitFlash - dt);
      if (f.phaseT > 0) f.phaseT = Math.max(0, f.phaseT - dt);
      if (f.bloodT > 0) f.bloodT = Math.max(0, f.bloodT - dt); // Bloodlust (Jin-Woo): ลดสถานะ
      if (f.vanishT > 0) f.vanishT = Math.max(0, f.vanishT - dt); // หายตัว
      if (f.ambushT > 0) f.ambushT = Math.max(0, f.ambushT - dt); // ซุ่มโจมตี
      if (f.domainT > 0) f.domainT = Math.max(0, f.domainT - dt); // Monarch's Domain: บัฟทหารเงา
      if (f.rageT > 0) f.rageT = Math.max(0, f.rageT - dt); // โหมดคลั่ง (Barbarian)
      // เวลาที่ตัวนี้ "รู้สึก": ถูกชะลอ (ts) และ/หรือเร่งเอง (rate)
      // cdt = นาฬิกาของสกิลที่กำลังร่าย (ไม่คูณ rate เพราะ duration ของเร่งเวลาเป็นวินาทีจริง)
      const ts = this._timeScale(f.x, f.y, f);
      let rate = f.cast && f.cast.sk.type === "timeaccel" ? f.cast.sk.rate || 2 : 1;
      if (f.hasteT > 0) { f.hasteT -= dt; rate *= f.hasteRate || 2; } // ถูกเร่งเวลา (เพื่อนร่วมทีมของ Solar)
      if (f.def.haste) rate *= f.def.haste; // เร่งเวลาตัวเองตลอดเวลา (Glitchmobile: แบบ Johan แต่ไม่มีหมดเวลา)
      const fdt = dt * ts * rate;
      const cdt = dt * ts;
      f.tdt = fdt;
      // สติ/ความมั่นใจ (mind 0-100): ยิ่งสูงยิ่งสับสน คูลดาวน์เดินช้าลง ทิศเดินเพี้ยน
      const m = f.mind / 100;
      if (f.mindHold > 0) f.mindHold -= fdt; // ค้างไว้ก่อน ยังไม่ฟื้น
      else f.mind = Math.max(0, f.mind - 7 * fdt);
      f.silence = Math.max(0, f.silence - fdt);
      f.combatT += fdt;
      if (f.def.energyMax) f.energy = Math.min(f.def.energyMax, f.energy + (f.def.energyRegen || 0) * fdt);
      if (f.def.staminaMax) this._updateStamina(f, fdt);
      if (f.poisonT > 0) { // พิษ: ทุก 0.5 วินาที เสียเลือดแต่ไม่ถึงตาย (เหลือ 1 เหมือนพิษใน Minecraft)
        f.poisonT -= fdt;
        f.poisonAcc += fdt;
        if (f.poisonAcc >= 0.5) {
          const tick = Math.min(Math.max(1, Math.round(f.poisonDps * f.poisonAcc)), Math.floor(f.hp - 1));
          f.poisonAcc = 0;
          if (tick > 0) this._damage(f, tick, f.x, f.y, false, true);
        }
      } else { f.poisonAcc = 0; f.poisonDps = 0; }
      if (f.bleedT > 0) {
        f.bleedT -= fdt;
        f.bleedAcc += fdt;
        if (f.bleedAcc >= 0.5) { // เลือดไหลทุก 0.5 วินาที
          const tick = Math.max(1, Math.round(f.bleedDps * f.bleedAcc));
          f.bleedAcc = 0;
          this._damage(f, tick, f.x, f.y, false, true);
        }
      } else { f.bleedAcc = 0; f.bleedKind = "blood"; }
      f.blockT = Math.max(0, f.blockT - fdt);
      f.guardT = Math.max(0, f.guardT - fdt);
      f.shieldT = Math.max(0, (f.shieldT || 0) - fdt);
      f.plungerT = Math.max(0, f.plungerT - fdt);
      f.readAlert = Math.max(0, f.readAlert - fdt);
      f.wantPass = Math.max(0, (f.wantPass || 0) - fdt); // ขอให้เพื่อนส่งบอลให้ (Hiori รอรับบอลแทนการวิ่งไปเตะ)
      f.readT = Math.max(0, f.readT - fdt);
      f.retaliateCd = Math.max(0, f.retaliateCd - fdt);
      if (f.strengthT > 0) { f.strengthT -= fdt; if (f.strengthT <= 0) f.strength = 0; }
      f.blockCd = Math.max(0, f.blockCd - fdt);
      f.evadeT = Math.max(0, f.evadeT - fdt);
      f.evadeCd = Math.max(0, f.evadeCd - fdt);
      f.hurtT = Math.max(0, f.hurtT - fdt);
      f.slowT = Math.max(0, f.slowT - fdt);
      f.boostT = Math.max(0, f.boostT - fdt);
      if (f.bannerT > 0) f.bannerT = Math.max(0, f.bannerT - fdt);
      if (f.enchantT > 0) { f.enchantT = Math.max(0, f.enchantT - fdt); if (f.enchantT <= 0) f.enchant = null; }
      if (f.ccT > 0) { f.ccT -= fdt; f.stun = 0; f.silence = 0; } // Shuffle: กันสถานะ
      if (f.def.boss) { f.stun = 0; f.silence = 0; f.freezeT = 0; f.knockX = 0; f.knockY = 0; } // บอส: ไม่โดนสตั้น/ใบ้/หยุดเวลา/Knockback
      if (f.duel) {
        f.duel.t -= fdt;
        if (f.duel.t <= 0 || f.duel.target.hp <= 0) f.duel = null;
      }
      if (!f.lunge && f.combatT >= (f.def.lungeRearm || 3) && f.skills.some((k) => k.requires === "lunge")) f.lunge = true;
      if (m > 0) this._rotate(f, (this.rng() - 0.5) * 8 * m * fdt);
      const slow = 1 - 0.4 * m;
      f.gcd = Math.max(0, f.gcd - fdt * slow);
      // hpRush: ยิ่งเลือดน้อย คูลดาวน์ของสกิลนั้นยิ่งเดินเร็ว (1 เท่าตอนเลือดเต็ม -> hpRush เท่าตอนเลือดหมด)
      const lost = 1 - Math.max(0, f.hp) / f.maxHp;
      const tcd = 1 - (f.def.tiredCd !== undefined ? f.def.tiredCd : 0.5) * this._fatigue(f); // เหนื่อย = คูลดาวน์เดินช้าลง
      for (let i = 0; i < f.cds.length; i++) {
        const rush = f.skills[i].hpRush ? 1 + (f.skills[i].hpRush - 1) * lost : 1;
        f.cds[i] -= fdt * slow * rush * tcd * (f.bannerT > 0 ? f.bannerMult : 1) * (f.bloodT > 0 ? f.bloodMult : 1) * (f.domainT > 0 ? f.domainMult : 1); // ในวงธงกัปตัน: คูลดาวน์เดินเร็วขึ้น = ตีถี่ขึ้น
      }
      f.kickCd = Math.max(0, f.kickCd - fdt);
      f.ramCd = Math.max(0, f.ramCd - fdt);
      f.clashCd = Math.max(0, f.clashCd - fdt);
      this._updateDisarm(f);
      // ทิ้งอาวุธแล้ว: วิ่งเข้าหาศัตรูเพื่อชน (สกิลที่ควบคุมการเคลื่อนที่เองจะทับค่านี้ทีหลัง)
      if (f.disarmed && f.stun <= 0) this._steer(f, enemy, 1.8 * fdt);
      if (f.stun > 0) {
        f.stun -= fdt; // สติแตก: ใช้สกิลไม่ได้ ขยับได้ช้า
        f.cast = null;
        f.frame = "idle";
        f.dashTimer = 0;
      } else {
        const fmHold = f.team === 1 && this.fm && !f.cast ? this._fmMove(f, fdt) : false; // แนวรบ: ยืนตำแหน่งของตัวเอง
        f.fmHolding = fmHold;
        if (!fmHold && !f.cast && !this._chaseHamster(f, fdt) && !this._chaseFlowers(f, enemy, fdt)) this._approach(f, enemy, fdt); // ว่างๆ: วิ่งไปเก็บดอกไม้ของตัวเอง ไม่งั้นเข้าหาศัตรูให้อยู่ในระยะสกิล
        // ไม่มีศัตรูจริง (เช่นช่วงพักระหว่างคลื่น) _target จะถอยไปเลือกเพื่อน/ตัวเอง: ห้ามเริ่มสกิลใส่เพื่อนเด็ดขาด
        const hasFoe = enemy.team !== f.team && enemy !== f;
        if (fmHold) { /* อยู่ในแนวรบ */ } else if (f.def.followAllies && !f.cast) this._followAllies(f, fdt); // Enchanter: วิ่งหาเพื่อน (หนีศัตรูเฉพาะตอนถูกประชิด)
        else if (f.def.kite && hasFoe && !f.cast) this._kite(f, fdt); // รักษาระยะ
        if (this.fireRing && f.team === 0 && !f.cast) this._avoidFire(f, fdt); // ฝั่งผู้เล่นหลบแถบไฟขอบสนาม
        if (!fmHold && f.def.seek && hasFoe && !f.cast && !f.def.blind) this._steer(f, enemy, f.def.seek * fdt); // ตัวสายประชิด: ค่อยๆ เลี้ยวเข้าหาศัตรู (def.seek เรเดียน/วินาที)
        if (!fmHold && this.map && hasFoe && !f.cast && !f.def.blind && !f.def.followAllies) { if (!this._tactic(f, enemy, fdt)) this._hunt(f, enemy, fdt); } // แผนที่ใหญ่: เดินเข้าหาเป้า/อ้อมกำแพง
        if (!(f.def.blind && !f.hear && !f.cast) && (f.cast || hasFoe)) this._updateSkill(f, enemy, cdt); // ตาบอดและยังไม่ได้ยินอะไร: ยังไม่ร่ายสกิล
      }
      // มองเห็นอนาคตตลอดเวลา (Glitchmobile: แบบ Isagi แต่ไม่มีหมดเวลา) ระหว่างพุ่ง Blitz ไม่หลบ (ไม่งั้นท่าเพี้ยน)
      if (f.passiveMeta && f.hp > 0 && f.stun <= 0 && enemy.team !== f.team && enemy !== f && !(f.cast && f.cast.sk.zigzag)) this._metaVision(f, enemy, f.passiveMeta.sk, f.passiveMeta, cdt);
      // Meta Vision ที่เพื่อนแชร์ให้ (Isagi เปิด -> Hiori ได้ด้วยตลอดช่วงเดียวกัน)
      if (f.sharedMeta) {
        f.sharedMeta.t -= cdt;
        if (f.sharedMeta.t <= 0 || f.hp <= 0) f.sharedMeta = null;
        else if (f.stun <= 0 && enemy.team !== f.team && enemy !== f && !(f.cast && f.cast.sk.type === "metavision")) this._metaVision(f, enemy, f.sharedMeta.sk, f.sharedMeta, cdt);
      }
      this._move(f, fdt);
    }

    if (this.rewind) { this._checkWinner(); return; } // เพิ่งเริ่มย้อนเวลาในก้าวนี้
    const F = this.fighters;
    for (let i = 0; i < F.length; i++) {
      for (let j = i + 1; j < F.length; j++) if (F[i].hp > 0 && F[j].hp > 0) this._fighterCollision(F[i], F[j]);
    }
    for (let i = 0; i < F.length; i++) {
      for (let j = i + 1; j < F.length; j++) {
        if (F[i].team !== F[j].team) this._weaponClash(F[i], F[j]); // อาวุธชนอาวุธ: ปัดกันและเด้งออก (ก่อนคิดว่าอาวุธโดนตัว)
      }
    }
    for (const f of this.fighters) this._checkPhase2(f); // เลือดถึงเกณฑ์ -> เปลี่ยนร่าง (Plungerman -> Glitchmobile)
    for (const f of this.fighters) {
      if (f.hp > 0 && f.weapon && !f.disarmed && !(f.tridentAway > 0) && (!(f.freezeT > 0) || f.weapon.timeless) && !f.riftPose) this._updateWeapon(f, this._target(f), f.weapon.timeless ? dt : f.tdt); // อาวุธ timeless หมุนด้วยเวลาจริงเสมอ
    }
    this._updateShields(); // โล่ปัดกระสุนก่อนกระสุนขยับไปโดนตัว
    this._updateProjectiles(dt);
    this._updateMines(dt);
    this._updateLooseBalls(dt);
    this._updateBalls(dt);
    this._teamwork(dt);
    this._tickBanners(dt);
    this._formation(dt);
    this._squad(dt);
    this._updateFlowers(dt);
    this._updateGuests(dt);
    this._updateSpears(dt);
    this._updateSpirits(dt);
    this._updateSeals(dt);
    this._updateWaves(dt);
    this._updateHamsters(dt);
    // ตัดเวลาอาจจบกลางก้าวนี้ (cast ถูกเคลียร์) ให้สถานะที่ตัววาดอ่านตรงกับความจริงเสมอ
    // (นับจากสถานะจริงตอนนี้ ไม่ใช่ตัวที่จำไว้ตอนต้นก้าว เพราะอีกคนอาจเพิ่งเริ่มตัดเวลาต่อจากคนที่เพิ่งจบในก้าวเดียวกัน)
    if (!this.fighters.some((g) => g.cast && g.cast.sk.type === "timeerase")) {
      this.eraser = null;
      this.dazedList = [];
      this.phantom = null;
    }
    // ชะลอเวลาอาจจบกลางก้าวนี้ ให้ตัววาดเห็นสถานะตรงกับความจริง
    if (this.slower && !(this.slower.cast && this.slower.cast.sk.type === "timeslow")) this.slower = null;
    this._updateFangs(dt);
    this._updateDarkness(dt);
    if (this.wave) { this._tickMinions(dt); this._tickFinale(dt); this._tickSurvival(dt); }
    this._tickFire(dt);
    this._tickArise(dt);
    this._checkWinner();
  }
}

// ---------- ต่อเมธอดจากไฟล์ย่อย (battle-*.js) เข้า class Battle ----------
// class Battle ใหญ่เกินไปเลยแยกเมธอดเป็นหลายไฟล์ แต่ละไฟล์เรียก mixin(Battle, class { ...เมธอด... })
// ในเบราว์เซอร์ต้องโหลดไฟล์ย่อยต่อจาก battle.js ตามลำดับใน BATTLE_PARTS (ดู index.html)
function mixin(target, src) {
  for (const k of Object.getOwnPropertyNames(src.prototype)) {
    if (k === "constructor") continue;
    Object.defineProperty(target.prototype, k, Object.getOwnPropertyDescriptor(src.prototype, k));
  }
}
const BATTLE_PARTS = ["battle-waves.js","battle-skills.js","battle-chars-a.js","battle-teamwork.js","battle-aim-isagi.js","battle-enemies.js","battle-movement-map.js","battle-funxprime.js","battle-wave-redmist.js"];
// ใน Node (เทส) โหลดไฟล์ย่อยให้เองด้วย eval เพื่อให้เห็นตัวแปรของไฟล์นี้ (TIME_SKILLS, MIND_DROP ฯลฯ)
if (typeof module !== "undefined") {
  const fs = require("fs"), pth = require("path");
  for (const f of BATTLE_PARTS) eval(fs.readFileSync(pth.join(__dirname, f), "utf8"));
}

// เลขเวอร์ชันของไฟล์นี้ (main.js ใช้ตรวจว่าโหลดไฟล์ครบและตรงกันหรือไม่)
if (typeof window !== "undefined") (window.BB_FILES = window.BB_FILES || {}).battle = 41;

if (typeof module !== "undefined") module.exports = { Battle, skillsOf };
