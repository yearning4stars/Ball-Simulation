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
    if (f.focus && f.focus.t > 0 && f.focus.target.hp > 0 && f.focus.target.team !== f.team && !this._shadowed(f.focus.target, f)) return f.focus.target; // กองโจมตี: เพื่อนเรียก/ขอความช่วยเหลือให้โฟกัสคนนี้ (_squad)
    let best = null;
    let bd = Infinity;
    let hidden = false;
    for (const g of this._foes(f)) {
      if (this._shadowed(g, f)) { hidden = true; continue; } // อยู่ในเงา ไกลเกิน: ล็อกเป้าไม่ได้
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
        f.cds[i] -= fdt * slow * rush * tcd * (f.bannerT > 0 ? f.bannerMult : 1); // ในวงธงกัปตัน: คูลดาวน์เดินเร็วขึ้น = ตีถี่ขึ้น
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
    this._checkWinner();
  }

  // ---------- โหมดเอาชีวิตรอดเป็นคลื่น ----------
  // cfg: {spawn(n, rng) -> [def...], total (0 = ไม่จำกัด), maxAlive, breakT, firstT, healFrac, category}
  // ผู้เล่นทุกคนอยู่ทีม 0 ศัตรูอยู่ทีม 1 ชนะ = ผ่านครบ total คลื่น แพ้ = ผู้เล่นตายหมด
  startSurvival(cfg) {
    this.wave = {
      cfg,
      n: 0,
      queue: [],
      state: "break", // "break" พักก่อนคลื่นถัดไป | "fight" กำลังสู้
      t: cfg.firstT !== undefined ? cfg.firstT : 2.5,
      spawnT: 0,
      kills: 0,
      total: cfg.total || 0,
      boss: false,
    };
    // รวมผู้เล่นเป็นกลุ่มกลางสนาม
    const heroes = this.fighters.filter((f) => f.team === 0);
    const R = heroes.length > 1 ? Math.min(this.w, this.h) * (this.map ? 0.04 : 0.09) : 0;
    heroes.forEach((f, i) => {
      const a = -Math.PI / 2 + (i / heroes.length) * Math.PI * 2;
      f.x = this.w / 2 + Math.cos(a) * R;
      f.y = this.h / 2 + Math.sin(a) * R;
    });
  }

  // จำนวนศัตรูที่ยังรอเกิดในคลื่น (รายการที่เกิดเป็นกลุ่มนับตามจำนวนตัว)
  _queueCount() {
    return this.wave ? this.wave.queue.reduce((n, d) => n + (d.pack || 1), 0) : 0;
  }

  _raidAlive() { // จำนวนศัตรูที่เหลือสำหรับแสดงผล: ศัตรูหลัก + พวกเสริมของกัปตัน (ไม่รวม Vex/ภาพลวงที่ Illager เสกเอง)
    return this.fighters.filter((f) => f.team === 1 && f.hp > 0 && (!f.minion || f.reinforce)).length;
  }

  _enemiesAlive() {
    return this.fighters.filter((f) => f.team === 1 && f.hp > 0 && !f.minion).length; // สมุนที่ถูกเรียกมาไม่นับรวมโควตาศัตรูบนสนาม
  }

  _spawnEnemy(def, at, room) {
    if (this.map) return this._spawnInRoom(def, at, room);
    // เกิดที่ขอบสนามด้านใดด้านหนึ่ง หันเข้าหาศูนย์กลาง
    const m = def.radius + 8;
    const side = Math.floor(this.rng() * 4);
    const u = this.rng();
    let x, y;
    if (side === 0) { x = m; y = m + u * (this.h - 2 * m); }
    else if (side === 1) { x = this.w - m; y = m + u * (this.h - 2 * m); }
    else if (side === 2) { x = m + u * (this.w - 2 * m); y = m; }
    else { x = m + u * (this.w - 2 * m); y = this.h - m; }
    const n = def.pack || 1; // เกิดเป็นกลุ่ม (Vex = 3 ตัว) เรียงตามแนวขอบที่เกิด
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * def.radius * 2.3;
      const px = side < 2 ? x : Math.max(m, Math.min(this.w - m, x + o));
      const py = side < 2 ? Math.max(m, Math.min(this.h - m, y + o)) : y;
      const f = this._makeFighter(n > 1 ? Object.assign({}, def) : def, px, py, Math.atan2(this.h / 2 - py, this.w / 2 - px));
      f.team = 1;
      f.idx = -1;
      f.skin = def.skin;
      f.isEnemy = true;
      this.fighters.push(f);
      this.events.push({ type: "enemySpawn", x: px, y: py, boss: !!def.boss });
    }
  }

  _tickSurvival(dt) {
    const W = this.wave;
    if (!W || this.winner !== null) return;
    const cfg = W.cfg;
    const heroesAlive = this.fighters.some((f) => f.team === 0 && !f.ally && f.hp > 0);
    if (!heroesAlive) return; // _checkWinner จะตัดสินว่าแพ้
    if (W.state === "upgrade") return; // รอผู้เล่นเลือกอัพเกรด (chooseUpgrade)
    if (W.state === "break") {
      W.t -= dt;
      if (W.t <= 0) {
        W.n++;
        W.queue = cfg.spawn(W.n, this.rng);
        W.boss = W.queue.some((d) => d.boss);
        W.state = "fight";
        W.spawnT = 0.3;
        this._refillAllies();
        const bd = W.boss ? W.queue.find((d) => d.boss) : null; // มินิบอสของคลื่นนี้ (ไว้โชว์ป้ายกลางจอ)
        this.events.push({ type: "waveStart", n: W.n, count: this._queueCount(), boss: W.boss, total: W.total, bossKey: bd ? bd.__key : null, bossName: bd ? bd.name : null });
      }
      return;
    }
    // กำลังสู้: ทยอยปล่อยศัตรูตามที่ที่ว่าง
    W.spawnT -= dt;
    if (W.queue.length && W.spawnT <= 0 && this._enemiesAlive() < cfg.maxAlive) {
      this._spawnEnemy(W.queue.shift());
      W.spawnT = 0.45;
    }
    if (!W.queue.length && this._enemiesAlive() === 0 && !this.fighters.some((f) => f.team === 1 && f.hp > 0)) {
      // เคลียร์คลื่น: นับศัตรูที่ตาย เก็บศพ ฟื้นเลือดผู้เล่นที่ยังรอด
      W.kills += this.fighters.filter((f) => f.team === 1 && !f.minion && !f.escaped).length;
      this.fighters = this.fighters.filter((f) => f.team !== 1);
      this.history = [];
      this.projectiles = this.projectiles.filter((p) => p.owner && p.owner.team === 0);
      for (const f of this.fighters) {
        if (f.team !== 0 || f.hp <= 0) continue;
        f.hp = Math.min(f.maxHp, f.hp + f.maxHp * (cfg.healFrac !== undefined ? cfg.healFrac : 0.3));
        if (f.def.staminaMax) { f.stamina = f.def.staminaMax; f.exhausted = false; }
        if (f.def.energyMax) f.energy = f.def.energyMax;
      }
      this.events.push({ type: "waveClear", n: W.n, total: W.total });
      if (W.total && W.n >= W.total) {
        this.winner = 0; // ผ่านครบทุกคลื่น
      } else {
        W.state = "break";
        W.t = cfg.breakT !== undefined ? cfg.breakT : 3.2;
        if (W.n % 5 === 0) this._upgradeOffer(); // จบคลื่นที่หาร 5 ลงตัว: เปิดให้เลือกอัพเกรด
      }
    }
  }

  // ---------- อัพเกรดหลังคลื่นที่หาร 5 ลงตัว ----------
  _upgradeOffer() {
    const W = this.wave;
    const heroes = this.fighters.filter((f) => f.team === 0 && !f.ally);
    const pool = ["golem", "wolves", "bees", "revive", "totem"].filter((id) => id !== "revive" || heroes.some((f) => f.hp <= 0));
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    W.offer = pool.slice(0, 3);
    W.state = "upgrade";
    this.events.push({ type: "upgradeOffer", n: W.n, options: W.offer });
    if (W.cfg.upgradeMode === "random") this.chooseUpgrade(W.offer[Math.floor(this.rng() * W.offer.length)], true);
  }

  // ผู้เล่นเลือก (หรือระบบสุ่ม auto = true) แล้วเกมเดินต่อ
  chooseUpgrade(id, auto) {
    const W = this.wave;
    if (!W || W.state !== "upgrade" || !W.offer || !W.offer.includes(id)) return false;
    this._applyUpgrade(id);
    this.events.push({ type: "upgradeApplied", id, auto: !!auto });
    W.offer = null;
    W.state = "break";
    W.t = 2.5;
    return true;
  }

  _applyUpgrade(id) {
    const heroes = this.fighters.filter((f) => f.team === 0 && !f.ally);
    const alive = heroes.filter((f) => f.hp > 0);
    const cx = alive.length ? alive.reduce((s, f) => s + f.x, 0) / alive.length : this.w / 2;
    const cy = alive.length ? alive.reduce((s, f) => s + f.y, 0) / alive.length : this.h / 2;
    const kit = (role, n) => { const W = this.wave; W.kits = W.kits || {}; W.kits[role] = (W.kits[role] || 0) + n; this._spawnAllies(role, n, cx, cy); }; // จดโควตาพันธมิตรไว้ ตายแล้วเกิดใหม่ตอนเริ่มคลื่นถัดไป
    if (id === "golem") kit("irongolem", 1);
    else if (id === "wolves") kit("wolf", 3);
    else if (id === "bees") kit("bee", 5);
    else if (id === "revive") {
      const d = heroes.find((f) => f.hp <= 0);
      if (d) this._revive(d, 0.6, cx, cy);
    } else if (id === "totem") {
      for (const f of heroes) f.totems = (f.totems || 0) + 1; // คนละ 1 ครั้ง (เลือกซ้ำ = เพิ่มอีก 1 รอบ) ตัวที่ถูกชุบทีหลังก็ได้
      this.events.push({ type: "totemGrant", list: alive.map((f) => ({ x: f.x, y: f.y })) });
    }
  }

  // เริ่มคลื่นใหม่: พันธมิตรที่ตายไปแล้วเกิดใหม่ให้ครบโควตา (Iron Golem / Wolf Pack / Bee Hive ไม่หายถาวร)
  _refillAllies() {
    const W = this.wave;
    if (!W || !W.kits) return;
    const alive = this.fighters.filter((f) => f.team === 0 && !f.ally && f.hp > 0);
    if (!alive.length) return;
    const cx = alive.reduce((s, f) => s + f.x, 0) / alive.length, cy = alive.reduce((s, f) => s + f.y, 0) / alive.length;
    for (const [role, n] of Object.entries(W.kits)) {
      const have = this.fighters.filter((f) => f.ally && f.hp > 0 && f.def.__key === "mc_ally_" + role).length;
      if (have < n) this._spawnAllies(role, n - have, cx, cy);
    }
  }

  // พันธมิตร: ต่อสู้ฝั่งผู้เล่น ไม่นับเป็นผู้เล่น (ตายหมดแต่พันธมิตรเหลือ = แพ้) อยู่จนตาย
  _spawnAllies(role, n, cx, cy) {
    const def = makeEnemyDef("mc_ally", role, 1, false, true);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + this.rng() * 0.6;
      const d = n > 1 ? 70 : 0;
      const x = Math.max(def.radius, Math.min(this.w - def.radius, cx + Math.cos(a) * d));
      const y = Math.max(def.radius, Math.min(this.h - def.radius, cy + Math.sin(a) * d));
      const g = this._makeFighter(Object.assign({}, def), x, y, a);
      g.team = 0; g.idx = -1; g.skin = def.skin; g.isEnemy = true;
      g.ally = true; g.minion = true; g.owner = null; g.life = Infinity;
      this.fighters.push(g);
      this.events.push({ type: "allySpawn", x, y, color: def.color, big: role === "irongolem" });
    }
  }

  _revive(f, frac, cx, cy) {
    f.dead = false;
    f.hp = Math.max(1, Math.round(f.maxHp * frac));
    f.stun = 0; f.silence = 0; f.freezeT = 0; f.poisonT = 0; f.bleedT = 0; f.cast = null; f.frame = "idle"; f.mind = 0;
    f.totemT = 1.5; // กันตายซ้ำช่วงแรก
    f.x = cx; f.y = cy;
    const a = this.rng() * Math.PI * 2;
    f.vx = Math.cos(a) * f.def.speed; f.vy = Math.sin(a) * f.def.speed;
    this.events.push({ type: "revive", x: f.x, y: f.y, color: f.def.color });
  }

  // ตัวคูณเวลาที่จุด (x,y) สำหรับของที่เป็นของ owner: 1 = ปกติ, น้อยกว่า 1 = อยู่ในวงชะลอเวลาของ Johan
  // ผู้ใช้สกิลไม่ถูกชะลอ ขอบวง 20% นอกสุดค่อยๆ จางกลับเป็นปกติ (กันกระตุกตรงขอบ)
  _timeScale(x, y, owner) {
    const s = this.slower;
    if (!s || !s.cast || (owner && owner.team === s.team)) return 1;
    const sk = s.cast.sk;
    const R = sk.radius || 300;
    const d = Math.hypot(x - s.x, y - s.y);
    if (d >= R) return 1;
    const edge = Math.max(0, Math.min(1, (d - R * 0.8) / (R * 0.2)));
    const factor = sk.factor !== undefined ? sk.factor : 0.35;
    return factor + (1 - factor) * edge;
  }

  // ให้ตัววาดถามว่าตัวนี้ช้าลงเท่าไร (1 = ปกติ)
  timeScaleOf(f) {
    return this._timeScale(f.x, f.y, f);
  }

  // ---------- สกิล ----------
  _updateSkill(f, enemy, dt) {
    if (!f.skills.length) return;
    if (f.riftPose && !(f.cast && f.cast.sk.type === "riftslash")) f.riftPose = null; // จบ/ถูกตัดท่า: ตรีศูลกลับมาหมุนรอบตัวตามเดิม

    if (f.cast) {
      const c = f.cast;
      const sk = c.sk;
      // singRush: ยิ่งเลือดน้อย ท่านี้ยิ่งร้องเร็วขึ้น (ทั้งช่วงเตรียม ระยะห่างระหว่างโน้ต และเวลาทั้งท่า) เลือดเต็ม 1 เท่า -> เลือดหมด singRush เท่า
      const sr = sk.singRush ? 1 + (sk.singRush - 1) * (1 - Math.max(0, f.hp) / f.maxHp) : 1;
      c.t += dt * sr;

      if (sk.type === "projectile") {
        // ยิงเป็นชุด: count ลูก ห่างกัน interval วินาที เริ่มที่ fireDelay
        const count = sk.count || 1;
        const interval = sk.interval || 0;
        if (sk.aimSprite && c.shots === 0) this._aimSpriteAt(f, this._aimFromPivot(f, enemy.x, enemy.y, sk.aimSprite), sk.aimSprite); // ยกปืนเล็งศัตรูก่อนยิง (ภาพปืนหันตามทิศกระสุน)
        while (c.shots < count && c.t >= (sk.fireDelay || 0) + c.shots * interval) {
          this._fireProjectile(f, enemy, sk);
          c.shots++;
        }
      } else if (sk.type === "psychic") { // Mage: พลังจิตจับศัตรูเหวี่ยงไปมา แล้วฟาดลงกำแพง
        this._psychicRun(f, enemy, sk, c, dt);
      } else if (sk.type === "dunk") {
        this._dunkRun(f, sk, c);
      } else if (sk.type === "shield") { // Shielder: ยกโล่หันหน้าหาศัตรูตลอดท่า (เดินช้าลง) ดู _updateShields
        f.shieldT = 0.2;
        f.shieldAng = Math.atan2(enemy.y - f.y, enemy.x - f.x);
        f.shieldReduce = sk.reduce !== undefined ? sk.reduce : 0.55;
        f.shieldArc = ((sk.arcDeg || 150) * Math.PI) / 180;
        f.shieldDist = sk.shieldDist || 34;
        f.dashTimer = Math.max(f.dashTimer, 0.1); f.dashMult = sk.moveMult || 0.55;
        if (!c.fired) { c.fired = true; this.events.push({ type: "block", x: f.x, y: f.y }); }
      } else if (sk.type === "mine") { // Bomber: วางทุ่นระเบิดไว้ที่เท้า
        if (!c.fired && c.t >= (sk.fireDelay || 0)) { c.fired = true; this._layMine(f, enemy, sk); }
      } else if (sk.type === "explode") { // Creeper: หยุดนิ่ง ตัวบวมกะพริบขาว (ฟิวส์) แล้วระเบิดตัวเอง ถ้าเป้าหนีไปไกลเกิน abort ฟิวส์ดับ
        f.dashTimer = Math.max(f.dashTimer, 0.1); f.dashMult = 0.05; // ยืนนิ่งระหว่างติดฟิวส์
        f.fuse = Math.min(1, c.t / sk.duration);
        f.hitFlash = Math.floor(c.t * (6 + 8 * f.fuse)) % 2 ? 0.2 : 0; // กะพริบเร็วขึ้นเรื่อยๆ
        if (!c.fired && Math.hypot(enemy.x - f.x, enemy.y - f.y) - enemy.r > (sk.abort || 230)) {
          f.cast = null; f.frame = "idle"; f.fuse = 0; f.dashTimer = 0; f.gcd = 0.4;
          f.cds[c.i] = sk.abortCd || 1.5;
          this.events.push({ type: "fuseOut", x: f.x, y: f.y });
          return;
        }
        if (!c.fired && c.t >= sk.duration - 0.03) { c.fired = true; this._explode(f, sk); }
      } else if (sk.type === "fangs") { // เขี้ยวโผล่จากพื้นเป็นแนวไปหาเป้า (Evoker)
        if (!c.fired && c.t >= (sk.fireDelay || 0)) { c.fired = true; this._fireFangs(f, enemy, sk); }
      } else if (sk.type === "darkness") { // สนามมืดลงชั่วครู่ (Illusioner)
        if (!c.fired && c.t >= (sk.fireDelay || 0)) {
          c.fired = true;
          this.darkness = { t: 0, life: sk.life || 9, owner: f };
          this.events.push({ type: "darkness", x: f.x, y: f.y });
        }
      } else if (sk.type === "shadowwarp") { // หายเข้าไปในความมืดแล้วโผล่ข้างเป้า (ใช้ได้เฉพาะตอนสนามมืด)
        if (!c.fired && c.t >= (sk.fireDelay || 0)) { c.fired = true; this._shadowWarp(f, enemy, sk); }
      } else if (sk.type === "conjure") { // เรียกสมุน/ภาพลวง (Evoker เรียก Vex, Illusioner สร้างภาพลวงตา)
        if (!c.fired && c.t >= (sk.fireDelay || 0)) { c.fired = true; this._conjure(f, sk); }
      } else if (sk.type === "enchant") { // Enchanter: เสกมนตร์เสริมพลังให้พวกเดียวกันที่ใกล้ที่สุด
        if (!c.fired && c.t >= (sk.fireDelay || 0)) { c.fired = true; this._castEnchant(f, sk); }
      } else if (sk.type === "drink") { // ดื่มยา: ฟื้นเลือดต่อเนื่องตลอดท่า (Witch) โดนตีแล้วหลุดท่าตามปกติ (ถูกสตัน)
        const h = (sk.heal || 0) * dt / (sk.duration || 1);
        if (h > 0 && f.hp < f.maxHp) f.hp = Math.min(f.maxHp, f.hp + h);
        if (!c.fired) { c.fired = true; this.events.push({ type: "drink", x: f.x, y: f.y }); }
      } else if (sk.type === "shockwave") {
        if (!c.fired && c.t >= (sk.fireDelay || 0)) {
          c.fired = true;
          this._fireWave(f, enemy, sk);
        }
      } else if (sk.type === "squeeze") {
        // บีบแฮมสเตอร์: ฟื้นเลือดต่อเนื่องตลอดท่า (รวม heal ทั้งท่า) แจ้งเลขฟื้นทุก 0.4 วินาที
        const rate = sk.healPerSec !== undefined ? sk.healPerSec : (sk.heal || 0) / (sk.duration || 1); // ฟื้นกี่ HP ต่อวินาที
        const h = rate * dt;
        f.hp = Math.min(f.maxHp, f.hp + h);
        c.acc = (c.acc || 0) + h;
        c.tick = (c.tick || 0) + dt;
        if (c.tick >= 0.4 || c.t >= sk.duration) {
          if (c.acc >= 0.5) this.events.push({ type: "heal", x: f.x, y: f.y, amount: Math.round(c.acc) });
          this.events.push({ type: "squeeze", x: f.x, y: f.y });
          c.acc = 0;
          c.tick = 0;
        }
      } else if (sk.type === "slash") {
        this._slashRun(f, enemy, sk, c, dt);
      } else if (sk.type === "plungerstab") {
        this._plungerStabRun(f, enemy, sk, c, dt);
      } else if (sk.type === "yamin") {
        this._yaminRun(f, enemy, sk, c);
      } else if (sk.type === "riftslash") {
        this._riftSlashRun(f, enemy, sk, c, dt);
      } else if (sk.type === "riftdash") {
        this._riftDashRun(f, enemy, sk, c, dt);
      } else if (sk.type === "summon") {
        if (!c.fired && c.t >= (sk.fireDelay || 0)) {
          c.fired = true;
          this._summon(f, enemy, sk);
        }
      } else if (sk.type === "triplethreat") {
        this._tripleRun(f, enemy, sk, c, dt); // รำ 3 ท่าติดกัน
      } else if (sk.type === "duel") {
        this._duelRun(f, enemy, sk, c, dt); // พุ่งเข้าหาแล้วประกาศดวล
      } else if (sk.type === "ballkick") {
        // พุ่งไปที่บอลแล้วเตะใส่ศัตรู (เตะเสร็จค้างท่าเตะนิดหนึ่งแล้วจบ)
        if (!c.kicked) {
          const st = this._chaseBall(f, sk, dt, c);
          if (st === "reach") {
            this._kickBall(f, enemy, sk, 1, 1, 1, false);
            c.kicked = true;
            c.kickedAt = c.t;
            f.frame = "kick";
            f.dashTimer = 0;
          } else if (st === "none") c.t = sk.duration;
        } else if (c.t - c.kickedAt >= 0.25) c.t = sk.duration;
      } else if (sk.type === "feintkick") {
        this._feintKickRun(f, enemy, sk, c, dt); // เตะบอลจริงสลับหลอก/จริง (Hiori)
      } else if (sk.type === "metavision") {
        this._metaVision(f, enemy, sk, c, dt); // มองเห็นอนาคต: หลบกระสุน/คลื่น/การพุ่งของศัตรู
      } else if (sk.type === "dash" && sk.zigzag) {
        this._zigzagRun(f, enemy, sk, c, dt); // พุ่งไปๆ มาๆ ทะลุศัตรู (Lightning Rush)
      } else if (sk.type === "dash" && sk.homing && !sk.away) {
        this._steer(f, enemy, sk.homing * dt); // เลี้ยวเข้าหาศัตรูเล็กน้อยระหว่างพุ่ง
      } else if (sk.type === "timeerase") {
        if (sk.backstab) this._backstabRun(f, enemy, sk, c, dt); // วนไปด้านหลังศัตรูแล้วพุ่งแทง
        else this._steer(f, enemy, (sk.homing || 3) * dt); // ระหว่างเวลาถูกตัด วิ่งเข้าหาศัตรูเพื่อฟันสวน
      } else if (sk.type === "timeaccel" && sk.hitAndRun) {
        this._hitAndRun(f, enemy, sk, c, dt); // เร่งเวลา: วิ่งวนรอบศัตรู -> พุ่งเข้าโจมตี -> หลบออก วนซ้ำ
      } else if ((sk.type === "timeaccel" || sk.type === "timeslow") && sk.homing) {
        // เร่ง/ชะลอเวลา: วิ่งเข้าหาศัตรูเพื่อใช้เวลาที่ได้เปรียบให้คุ้ม (เร่งเวลา เลี้ยวไวขึ้นตามเวลาที่เร็วขึ้น)
        this._steer(f, enemy, sk.homing * dt * (sk.type === "timeaccel" ? sk.rate || 2 : 1));
      }

      if (c.t >= sk.duration) {
        if (sk.type === "timeerase") {
          this._endTimeErase(f, enemy, false);
        } else {
          if ((sk.type === "ballkick" || sk.type === "feintkick") && !c.kicked) f.cds[c.i] = 1; // ไปไม่ถึงบอล: ลองใหม่เร็วๆ
          if (sk.type === "duel" && !f.duel) f.cds[c.i] = Math.min(f.cds[c.i], 3); // พุ่งไม่ถึงคู่ดวล: ลองใหม่เร็วๆ
          if (sk.shuffle) this._shuffle(f, enemy, sk.shuffle); // หลังท่า: ไถลออก + กันสถานะ + วิ่งเร็วขึ้นชั่วครู่
          if (sk.type === "metavision" && sk.counterKick) {
            // จบ Meta Vision: เห็นช่องว่างของศัตรูแล้ว พุ่งเตะบอลสวนทันที
            for (let i = 0; i < f.skills.length; i++) if (f.skills[i].type === "ballkick") f.cds[i] = Math.min(f.cds[i], 0.15);
            this.events.push({ type: "metaEnd", x: f.x, y: f.y });
          }
          f.cast = null;
          f.frame = "idle";
          f.dashTimer = 0;
          f.gcd = sk.restAfter !== undefined ? sk.restAfter : 0.25; // พักก่อนใช้สกิลถัดไป
        }
      }
      return;
    }

    if (f.gcd > 0 || f.silence > 0) return; // ถูกใบ้อยู่: ใช้สกิลไม่ได้ (คูลดาวน์ยังเดินต่อ)

    // เลือกสกิลที่พร้อมใช้ โดยให้สกิลที่รอมานานที่สุดไปก่อน (กันสกิลแรกแย่งใช้ตลอด)
    let pick = -1;
    if (f.forceSkill !== undefined && f.forceSkill !== null) { // Onrush ต่อเนื่อง: ใช้ซ้ำทันทีถ้ายังมีศัตรูให้พุ่งใส่
      pick = f.forceSkill;
      f.forceSkill = null;
      if (f.hp <= 0 || !this._foes(f).length) pick = -1;
    }
    const timeBusy = this.rewind || this.fighters.some((g) => g.cast && TIME_SKILLS.includes(g.cast.sk.type));
    const forced = pick !== -1;
    const analyst = !!f.def.analyst && !forced;
    const cands = []; // ท่าที่ใช้ได้ทั้งหมด (analyst เลือกเองจากดาเมจ/การอ่านท่าศัตรู ตัวอื่นเอาท่าแรกที่พร้อม)
    for (let i = 0; (pick === -1 || analyst) && i < f.skills.length; i++) {
      const s2 = f.skills[i];
      if (f.cds[i] > 0) continue;
      if (timeBusy && TIME_SKILLS.includes(s2.type)) continue; // เวลาถูกแตะอยู่แล้ว
      // ย้อนเวลาจะใช้ก็ต่อเมื่อเสียเลือดไปพอสมควรในช่วงที่ย้อนกลับได้ (ไม่งั้นย้อนไปก็เปล่าประโยชน์)
      if (s2.type === "rewind" && !this._rewindWorthIt(f, s2)) continue;
      // Lunge (โจมตีปกติ) ใช้ได้เมื่อพร้อม และไม่ใช้ระหว่างวงจรรำ (ยังมีดอกไม้ให้เก็บ หรือ Triple Threat พร้อมแทง)
      if (s2.requires === "lunge" && (!f.lunge || this.flowers.some((fl) => fl.owner === f) || this._stabReady(f, enemy))) continue;
      if (s2.type === "squeeze" && f.hp > f.maxHp * (s2.useBelow || 0.85)) continue; // เลือดยังเกือบเต็ม: ไม่บีบ
      if (s2.closeRange && this._nearestFoeDist(f) > s2.closeRange) continue; // สกิลหนี: ใช้เมื่อศัตรูเข้ามาใกล้เท่านั้น
      if (s2.type === "darkness" && this.darkness) continue; // มืดอยู่แล้ว
      if (s2.type === "shadowwarp" && !s2.free && !(this.darkness && this.darkness.owner === f)) continue; // วาร์ปเงาได้เฉพาะในความมืดของตัวเอง (free = วาร์ปได้ตลอด เช่น Enderman)
      if (s2.farRange && this._nearestFoeDist(f) < s2.farRange) continue; // สกิลเข้าหา: ใช้เมื่อศัตรูอยู่ไกลพอ
      if (s2.type === "enchant" && !this._enchantTargets(f, s2).length) continue; // ไม่มีพวกเดียวกันให้เสริม (หรือเสริมอยู่แล้ว): ใช้ท่าอื่นแทน
      if (s2.type === "shield" && !(this._incomingThreat(f, s2) || this._nearestFoeDist(f) < (s2.useNear || 220))) continue; // ยกโล่เมื่อมีของพุ่งมา หรือศัตรูเข้าใกล้
      if (s2.type === "mine" && this.mines.filter((m) => m.owner === f).length >= (s2.max || 4)) continue; // วางทุ่นได้ไม่เกิน max อัน
      if (s2.type === "drink" && f.hp > f.maxHp * (s2.useBelow || 0.6)) continue; // เลือดยังพอ: ไม่ดื่มยา
      if (s2.type === "conjure" && this.fighters.filter((g) => g.owner === f && g.hp > 0).length + (s2.count || 1) > (s2.max || s2.count || 1)) continue; // สมุนที่เรียกไว้ยังเหลือเยอะ
      if (s2.warp && f.tridentAway > 0) continue; // ตรีศูล/หอกวาร์ปยังไม่กลับมา ปาซ้ำไม่ได้
      if (s2.type === "yamin" && (f.yaminGone || !this._foes(f).length || this.spirits.some((sp) => sp.owner === f))) continue; // ไม่มีศัตรูให้ผนึก / Yamin ยังอยู่
      if (s2.type === "riftslash" && (f.tridentAway > 0 || f.disarmed || !f.weapon)) continue; // ตรีศูลไม่อยู่ในมือ = หมุน/แทงไม่ได้
      if (s2.type === "riftdash") { // ปาดมิติวาร์ป/แดช: ใช้เมื่อมีเหตุผล = มีของพุ่งมาให้หลบ / ศัตรูอยู่ไกลให้วาร์ปเข้าหา / เลือดน้อยแล้วศัตรูอยู่ใกล้ให้ถอย
        if (f.tridentAway > 0 || f.disarmed || !f.weapon) continue;
        const near = this._target(f);
        const dd = near ? Math.hypot(near.x - f.x, near.y - f.y) : 0;
        const lowHp = f.hp < f.maxHp * 0.4;
        const sealedFoe = near && (near.silence > 0 || near.sealedT > 0) && dd > 100; // ศัตรูถูกกล่องผนึกอยู่ = สวนไม่ได้ วาร์ปเข้าไปฟัน
        if (!(this._incomingThreat(f, s2) || dd > (s2.useFar || 190) || (lowHp && dd < 220) || sealedFoe)) continue;
      }
      if (s2.type === "summon" && !this._summonChoices(f, s2).length) continue; // ไม่มีเพื่อนให้เรียก (ต้องสู้กับคนนั้นอยู่)
      if (s2.requires === "ego" && !f.ego) continue; // ท่าของ E.G.O. ใช้ได้หลังปรากฏเท่านั้น
      if (s2.energyCost && f.energy < s2.energyCost) continue; // พลังงานไม่พอ
      if (s2.staminaCost && f.def.staminaMax && f.exhausted) continue; // หมดแรง: ใช้สกิลไม่ได้จนกว่าจะฟื้น
      if (s2.maxRange && Math.hypot(enemy.x - f.x, enemy.y - f.y) > s2.maxRange) continue; // ศัตรูไกลเกินระยะ
      // แผนที่มีกำแพง: ไม่ยิง/ฟัน/เรียกเขี้ยว/พุ่งใส่กำแพง ต้องเห็นเป้าตรงๆ ก่อน (ขวดยาที่ลอยสูงข้ามกำแพงได้)
      if (this.map && enemy !== f && !s2.lob && (s2.type === "projectile" || s2.type === "fangs" || s2.type === "slash" || s2.type === "dash") && !this._los(f, enemy)) continue;
      // เตะบอลได้เมื่อมีบอลเปล่าให้เตะ (ถ้าบอลกำลังลอยเป็นอันตรายอยู่ ต้องรอ)
      if ((s2.type === "ballkick" || s2.type === "feintkick") && f.yield) continue; // ปล่อยบอลให้เพื่อน (ผู้ส่ง) จัดการ
      if ((s2.type === "ballkick" || s2.type === "feintkick") && (!this.balls.length || (this.balls[0].hot && !this._volleyable(f, this.balls[0], s2)))) continue; // บอลลอยอยู่ต้องรอ ยกเว้นพุ่งเข้าหาแรงพอ = เตะวอลเลย์สวนได้
      cands.push(i);
      if (pick === -1 || f.cds[i] < f.cds[pick]) pick = i;
    }
    if (!analyst && pick !== -1 && !forced) { const pn = cands.find((i) => f.skills[i].panic); if (pn !== undefined) pick = pn; } // สกิลฉุกเฉิน (panic) ได้ก่อนเสมอเมื่อพร้อม
    if (analyst && cands.length) pick = this._analystPick(f, enemy, cands);
    if (pick === -1) return;

    const sk = f.skills[pick];
    f.cds[pick] = sk.cooldown;
    if (sk.energyCost) f.energy -= sk.energyCost;
    if (sk.staminaCost) this._spendStamina(f, sk.staminaCost);
    if (sk.requires === "lunge") f.lunge = false;
    f.cast = { i: pick, sk, t: 0, shots: 0, fired: false, hit: false };
    f.lastSkillName = sk.name || null; // ใช้บอกว่าสกิลไหนปิดเกม (kill cam / คำบรรยาย)
    f.lastSkillAt = this.time;
    f.frame = sk.frame || "idle";
    this._announce(f, sk);
    if (sk.type === "metavision" && f.def.teamwork) this._shareMeta(f, sk);
    // ยืนใกล้แป้นมาก (dunkRange): ไม่ชู้ตแล้ว วิ่งขึ้นไป dunk หรือ lay up แทน
    if (sk.toHoop && this.hoop && sk.dunkRange && Math.hypot(this.hoop.x - f.x, this.hoop.y - f.y) <= sk.dunkRange) {
      const style = this.rng() < 0.5 ? "dunk" : "layup";
      f.cast.sk = Object.assign({}, sk, { type: "dunk", duration: sk.dunkDuration || 0.85 });
      f.cast.dunk = { style, sx: f.x, sy: f.y, done: false };
      f.frame = sk.dunkFrame || sk.frame || "idle";
    }

    if (sk.type === "dash") {
      f.dashTimer = sk.duration;
      f.dashMult = sk.speedMult;
      let dx = enemy.x - f.x;
      let dy = enemy.y - f.y;
      if (sk.away) { const v = this._awayVec(f, enemy); dx = v.x; dy = v.y; } // แดชถอยหนี: พุ่งออกจากเป้า เลี่ยงกำแพง
      const len = Math.hypot(dx, dy) || 1;
      const sp = f.def.speed * sk.speedMult;
      f.vx = (dx / len) * sp;
      f.vy = (dy / len) * sp;
      this.events.push({ type: "dash", x: f.x, y: f.y });
    } else if (sk.type === "timeerase") {
      // ตัดเวลา: ตัวเองเร็วขึ้นและพุ่งหาศัตรู ศัตรูถูกแช่แข็งตลอด sk.duration วินาที
      f.dashTimer = sk.duration;
      f.dashMult = sk.speedMult || 1.5;
      const dx = enemy.x - f.x;
      const dy = enemy.y - f.y;
      const len = Math.hypot(dx, dy) || 1;
      f.vx = (dx / len) * f.def.speed;
      f.vy = (dy / len) * f.def.speed;
      // ศัตรูที่อยู่ในรัศมีจะเหม่อลอย ทำตามโชคชะตาเดิมโดยเล็งไปที่ตำแหน่งเก่าของ FuNx
      const list = this._foes(f).filter((g) => Math.hypot(g.x - f.x, g.y - f.y) <= (sk.radius || 480));
      const inRange = list.length > 0;
      f.cast.dazedList = list;
      f.cast.dazed = inRange;
      this.phantom = inRange ? { x: f.x, y: f.y, r: f.r, vx: 0, vy: 0, knockX: 0, knockY: 0, hp: f.hp } : null;
      this.events.push({ type: "erase", x: f.x, y: f.y, dazed: inRange });
    } else if (sk.type === "rewind") {
      this._startRewind(f, sk);
    } else if (sk.type === "timeaccel") {
      // เร่งเวลาตัวเอง: ความเร็วเดินจริงถูกคูณ rate ในลูปหลัก (ดู fdt) ที่นี่แค่ประกาศเริ่ม
      this.events.push({ type: "accel", x: f.x, y: f.y, rate: sk.rate || 2 });
    } else if (sk.type === "triplethreat") {
      this.events.push({ type: "triple", x: f.x, y: f.y });
    } else if (sk.type === "duel") {
      this.events.push({ type: "duelCharge", x: f.x, y: f.y });
    } else if (sk.type === "metavision") {
      f.cast.dodges = 0;
      f.cast.dodgeCd = 0.1;
      this.events.push({ type: "metaStart", x: f.x, y: f.y });
    } else if (sk.type === "timeslow") {
      this.events.push({ type: "slow", x: f.x, y: f.y, radius: sk.radius || 300 });
    }
  }

  // ---------- แทงด้วย Plunger ช้า (Plungerman): ที่ปั๊มอันช้า (อันที่ 0) ชี้ไปที่ศัตรู ตัวถอยหลังง้าง -> พุ่งตัวไปข้างหน้าพร้อมแทง -> ค้างแป๊บ -> กลับไปหมุนต่อ ----------
  // ที่ปั๊ม "ไม่ยืด" ความยาวคงที่ตลอด ระยะที่เพิ่มมาจากตัวที่พุ่งไปข้างหน้า
  // sk: windup (เวลาง้าง) thrust (เวลาพุ่ง) hold (ค้าง) recoil (ความเร็วถอยตอนง้าง px/วิ) lunge (ความเร็วพุ่ง px/วิ) damage knockback
  _plungerStabRun(f, enemy, sk, c, dt) {
    const wind = sk.windup || 0.4, thr = sk.thrust || 0.14, hold = sk.hold || 0.2;
    const dx = enemy.x - f.x;
    const dy = enemy.y - f.y;
    if (c.t < wind + thr * 0.5) c.ang = Math.atan2(dy, dx); // เล็งตามศัตรูจนถึงตอนพุ่ง
    const ca = Math.cos(c.ang), sa = Math.sin(c.ang);
    const mv = c.t < wind ? -(sk.recoil || 60) * dt : c.t < wind + thr ? (sk.lunge || 900) * dt : 0;
    if (mv) {
      f.x = Math.max(f.r, Math.min(this.w - f.r, f.x + ca * mv));
      f.y = Math.max(f.r, Math.min(this.h - f.r, f.y + sa * mv));
    }
    c.ext = 0; // ที่ปั๊มไม่ยืด
    f.weaponAng = c.ang;
    if (!c.hit && c.t >= wind && c.t < wind + thr + hold && !f.disarmed) {
      const wp = f.weapon;
      const s0 = f.r * (wp.startRatio || 0.5);
      const s1 = f.r + wp.length;
      const head = wp.headRadius || 0;
      const stabWp = Object.assign({}, wp, { damage: sk.damage, knockback: sk.knockback || wp.knockback });
      for (const foe of this._foes(f)) {
        if (foe === this.eraser || foe.hp <= 0) continue;
        if (this._weaponHit(f, foe, stabWp, s0, s1, ca, sa, head, ca * (s1 - head), sa * (s1 - head), (wp.width || 8) / 2, 0, 1)) {
          c.hit = true;
          this.events.push({ type: "spikeHit", x: foe.x - ca * foe.r, y: foe.y - sa * foe.r, ang: c.ang });
          break;
        }
      }
    }
  }

  // ---------- Lightning Rush (dash + zigzag): วิ่งวนรอบศัตรูเร็วๆ -> พุ่งทะลุตัวศัตรู (ตีเร็ว) -> พุ่งต่อให้เลยแล้วถอยสร้างระยะ -> วนซ้ำ z.strikes ครั้ง ----------
  // คล้ายท่าเร่งเวลา (hitAndRun) แต่ผู้ใช้พุ่งทะลุผ่านตัวศัตรูได้ (skill ต้องใส่ passThrough: true) ดาเมจนับตอนพุ่งผ่านตัว ครั้งละ 1 ที
  // z: strikes, orbitRadius, orbitTime, orbitMult, strikeMult, strikeMax, overshoot (px ที่พุ่งเลยตัวศัตรูไป), retreatMult, retreatTime
  _zigzagRun(f, enemy, sk, c, dt) {
    const z = sk.zigzag;
    if (!c.zz) c.zz = { phase: "orbit", t: 0, dir: this.rng() < 0.5 ? 1 : -1, n: 0, flip: 0, hitDone: false, trav: 0, sdx: 1, sdy: 0, zt: 0 };
    const s = c.zz;
    s.t += dt;
    s.flip = Math.max(0, s.flip - dt);
    const ex = f.x - enemy.x, ey = f.y - enemy.y;
    const d = Math.hypot(ex, ey) || 0.0001;
    const ux = ex / d, uy = ey / d; // ทิศจากศัตรูมาหาเรา
    const R = z.orbitRadius || 190;
    const atWall = f.x <= f.r + 2 || f.x >= this.w - f.r - 2 || f.y <= f.r + 2 || f.y >= this.h - f.r - 2;
    if (atWall && s.flip <= 0) { s.dir *= -1; s.flip = 0.5; }
    let dx, dy, mult;
    if (s.phase === "orbit") { // วิ่งวนรอบศัตรูเร็วๆ
      const corr = Math.max(-1, Math.min(1, ((R - d) / R) * 2.5));
      dx = -uy * s.dir + ux * corr;
      dy = ux * s.dir + uy * corr;
      mult = z.orbitMult || 2.2;
      if (s.t >= (z.orbitTime || 0.3)) {
        s.phase = "strike"; s.t = 0; s.hitDone = false; s.trav = 0;
        s.px = f.x; s.py = f.y;
        c.hit = false; c.hitFx = false;
        this.events.push({ type: "zigDash", x: f.x, y: f.y, tx: f.x - ux * (d + (z.overshoot || 150)), ty: f.y - uy * (d + (z.overshoot || 150)) });
      }
    } else if (s.phase === "strike") { // พุ่งเข้าหา -> ทะลุตัวศัตรู
      mult = z.strikeMult || 4.6;
      if (!s.hitDone) { dx = -ux; dy = -uy; s.sdx = dx; s.sdy = dy; } else { dx = s.sdx; dy = s.sdy; }
      // ตรวจจากเส้นทางที่เพิ่งพุ่งมาในก้าวนี้ (ไม่ใช่แค่จุดปัจจุบัน) กันพุ่งเร็วจนข้ามตัวศัตรูโดยไม่โดน
      const qx = s.px === undefined ? f.x : s.px, qy = s.py === undefined ? f.y : s.py;
      const sx = f.x - qx, sy = f.y - qy, sl = sx * sx + sy * sy;
      const kk = sl ? Math.max(0, Math.min(1, ((enemy.x - qx) * sx + (enemy.y - qy) * sy) / sl)) : 0;
      const segD = Math.hypot(qx + sx * kk - enemy.x, qy + sy * kk - enemy.y);
      if (!s.hitDone && Math.min(d, segD) <= f.r + enemy.r + 6) {
        s.hitDone = true;
        c.hit = true;
        if (enemy.hp > 0 && enemy !== this.eraser && !this._evaded(c, enemy)) {
          const hx = enemy.x + ux * enemy.r, hy = enemy.y + uy * enemy.r;
          this._damage(enemy, this._out(f, sk.damage * this._dmgMult(f, enemy)), hx, hy, true);
          this._knock(enemy, -ux, -uy, sk.knockback || 0);
          this._applyExtras(enemy, sk);
          f.combatT = 0;
          if (enemy.hp <= 0) this._noteKill(f);
          this.events.push({ type: "slash", x: hx, y: hy, ang: Math.atan2(-uy, -ux) });
          this.events.push({ type: "zapHit", x: hx, y: hy });
        }
      }
      if (s.hitDone) s.trav += f.def.speed * mult * (f.tdt || dt);
      if ((s.hitDone && s.trav >= (z.overshoot || 150)) || s.t >= (z.strikeMax || 0.5)) { s.phase = "retreat"; s.t = 0; s.dir *= -1; }
    } else { // ถอยสร้างระยะ
      dx = ux - uy * s.dir * 0.5;
      dy = uy + ux * s.dir * 0.5;
      mult = z.retreatMult || 3;
      if ((s.t >= (z.retreatTime || 0.3) && d >= R * 0.85) || s.t >= (z.retreatTime || 0.3) * 2) {
        s.n++;
        if (s.n >= (z.strikes || 4)) { c.t = sk.duration; return; } // ครบรอบ: จบท่า
        s.phase = "orbit"; s.t = 0;
      }
    }
    const len = Math.hypot(dx, dy) || 1;
    const sp = Math.hypot(f.vx, f.vy) || f.def.speed;
    f.vx = (dx / len) * sp;
    f.vy = (dy / len) * sp;
    f.dashMult = mult;
    f.dashTimer = 1;
    s.px = f.x; s.py = f.y; // ตำแหน่งก้าวก่อน (ใช้ตรวจการพุ่งผ่านตัวศัตรู)
    s.zt -= dt;
    if (s.zt <= 0) { // สายฟ้าตามหลัง
      s.zt = 0.035;
      this.events.push({ type: "zap", x: f.x, y: f.y, ang: Math.atan2(dy, dx), r: f.r });
    }
  }

  // ---------- Phase 2: เลือดถึงครึ่ง Plungerman ทิ้ง Plunger แล้วขึ้น Glitchmobile ----------
  // def.phase2 = {at (สัดส่วนเลือด), name, speed, radius, color, seek, skills}  ตัวละครได้ def ชุดใหม่ของตัวเอง (ไม่แตะ CHARACTERS ต้นฉบับ)
  _checkPhase2(f) {
    const p2 = f.def.phase2;
    if (!p2 || f.phase2 || f.hp <= 0 || f.hp > f.maxHp * (p2.at || 0.5)) return;
    f.phase2 = true;
    f.form = p2.id || "glitchmobile";
    const spec = Object.assign({}, p2);
    f.def = Object.assign({}, f.def, { __base: f.def.__base || f.def, speed: p2.speed, radius: p2.radius, color: p2.color || f.def.color, seek: p2.seek !== undefined ? p2.seek : f.def.seek, weapon: null, skills: p2.skills, phase2: null, haste: p2.haste || 0, passives: p2.passives || f.def.passives });
    if (p2.metaVision) f.passiveMeta = { sk: p2.metaVision, t: 0, dodges: 0, dodgeCd: 0.1, threats: [] };
    f.skills = p2.skills;
    f.cds = p2.skills.map((sk, i) => (sk.initialCooldown !== undefined ? sk.initialCooldown : 0.8 + i * 0.7));
    f.cast = null;
    f.frame = "idle";
    f.dashTimer = 0;
    f.dashMult = 1;
    f.gcd = 0.5;
    f.disarmed = false;
    const lostAng = f.weaponAng;
    const dropAngs = f.bladeAng ? [f.weaponAng, ...f.bladeAng.slice(1)] : [f.weaponAng];
    f.weapon = null;
    f.r = p2.radius;
    f.hitFlash = 0.3;
    const sw = p2.shockwave;
    if (sw) { // คลื่นกระแทก: ผลักศัตรูในรัศมี + ดาเมจ + มึน + ทำลายกระสุนศัตรู
      for (const t of this._foes(f)) {
        if (t.hp <= 0 || t === this.eraser) continue;
        const dx = t.x - f.x, dy = t.y - f.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        if (dist - t.r > sw.radius) continue;
        const fall = 1 - Math.min(1, Math.max(0, (dist - t.r) / sw.radius)) * 0.5; // ยิ่งไกลยิ่งเบา (สูงสุดลด 50%)
        this._damage(t, this._out(f, (sw.damage || 0) * fall), t.x - (dx / dist) * t.r, t.y - (dy / dist) * t.r, true);
        this._knock(t, dx, dy, (sw.knockback || 0) * fall);
        t.stun = Math.max(t.stun, sw.stun || 0);
        if (t.hp <= 0) this._noteKill(f);
      }
      for (const p of this.projectiles) {
        if (p.owner.team !== f.team && !p.dead && !p.indestructible && !p.hoop && Math.hypot(p.x - f.x, p.y - f.y) <= sw.radius + p.r) p.dead = true;
      }
    }
    this.events.push({ type: "transform", x: f.x, y: f.y, shockR: sw ? sw.radius : 0, name: p2.name, r: p2.radius, color: spec.color || "#18d5ff", drops: dropAngs, ang0: lostAng });
  }

  // ---------- ฟัน (slash): ก้าวเข้าหา แล้วฟันครั้งเดียวเป็นส่วนโค้งหน้าตัว ไม่ใช่คลื่นที่แผ่ออกไป ----------
  // reach = ระยะฟันจากกลางตัว, arcDeg = มุมกว้าง (360 = ฟันรอบตัว), step = ความเร็วก้าวเข้าหา (px/วิ) ก่อนฟัน
  _slashRun(f, enemy, sk, c, dt) {
    if (sk.guard && !c.guarded) { // Focus Spirit: ตั้งการ์ดระหว่างง้างท่า ลดดาเมจที่โดน
      c.guarded = true;
      f.guardT = sk.guard.dur;
      f.guardReduce = sk.guard.reduce;
      this.events.push({ type: "block", x: f.x, y: f.y });
    }
    if (c.fired) return;
    const dx = enemy.x - f.x;
    const dy = enemy.y - f.y;
    const d = Math.hypot(dx, dy) || 1;
    c.ang = Math.atan2(dy, dx); // เล็งตามศัตรูจนถึงจังหวะฟัน
    const stand = f.r + enemy.r + (sk.reach || 100) * 0.55;
    if (sk.step && d > stand) {
      const mv = Math.min(sk.step * dt, d - stand);
      f.x = Math.max(f.r, Math.min(this.w - f.r, f.x + (dx / d) * mv));
      f.y = Math.max(f.r, Math.min(this.h - f.r, f.y + (dy / d) * mv));
    }
    if (c.t >= (sk.fireDelay || 0)) {
      c.fired = true;
      this._slashStrike(f, sk, c);
    }
  }

  _slashStrike(f, sk, c) {
    if (sk.grantsEgo && !f.ego) { // ท่านี้รวม E.G.O. ไว้ในตัว: ใช้แล้ว E.G.O. ปรากฏ
      f.ego = true;
      f.egoUsed = true;
      this.events.push({ type: "ego", x: f.x, y: f.y });
    }
    const reach = sk.reach || 100;
    const full = (sk.arcDeg || 100) >= 360;
    const half = ((sk.arcDeg || 100) * Math.PI) / 360;
    this.events.push({ type: "slashFx", x: f.x, y: f.y, ang: c.ang, arc: sk.arcDeg || 100, reach, fx: sk.fx || "slash", color: f.def.color, owner: f });
    if (sk.strikeFrame) f.frame = sk.strikeFrame; // เปลี่ยนท่าตอนฟันจริง (Focus Spirit: การ์ด -> ฟาดทื่อ)
    let landed = false;
    for (const t of this._foes(f)) {
      if (t.hp <= 0 || t === this.eraser || this._evaded(c, t)) continue; // ตัดเวลาอยู่ / หลบ (Meta Vision) ไปแล้ว
      const dx = t.x - f.x;
      const dy = t.y - f.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      if (dist - t.r > reach) continue;
      if (!full) {
        let da = Math.atan2(dy, dx) - c.ang;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        if (Math.abs(da) > half + Math.asin(Math.min(1, t.r / dist))) continue;
      }
      const hx = t.x - (dx / dist) * t.r;
      const hy = t.y - (dy / dist) * t.r;
      const dealt = sk.damage * this._dmgMult(f, t);
      this._damage(t, this._out(f, dealt), hx, hy, true);
      this._knock(t, dx, dy, sk.knockback || 0);
      this._applyExtras(t, sk);
      this._duelExtend(f, t);
      f.combatT = 0;
      this.events.push({ type: "slash", x: hx, y: hy, ang: Math.atan2(dy, dx) });
      landed = true;
      if (f.def.fxStyle) this.events.push({ type: "impact", x: hx, y: hy, ang: Math.atan2(dy, dx), power: dealt, fx: sk.fx || "slash", owner: f });
      // โดนแรง (ดาเมจถึง strongAt): คูลดาวน์ของท่านี้ลดลง strongCdCut วินาที (เหมือนต้นฉบับที่ลดคอสต์หน้าเพจ)
      if (sk.strongAt && sk.strongCdCut && dealt >= sk.strongAt && c.i !== undefined) f.cds[c.i] = Math.max(0, f.cds[c.i] - sk.strongCdCut);
      if (t.hp <= 0) this._noteKill(f);
    }
    if (landed && sk.strength) this._gainStrength(f, sk.strength);
    if (sk.projectileEffect === "stop") { // ฟันรอบตัวทำลายกระสุนศัตรูที่อยู่ในระยะ
      for (const p of this.projectiles) {
        if (p.owner.team !== f.team && !p.dead && !p.indestructible && !p.hoop && Math.hypot(p.x - f.x, p.y - f.y) <= reach + p.r) p.dead = true;
      }
    }
  }

  // ---------- Solar: เรียกเพื่อน ----------
  // เรียกได้เฉพาะเพื่อนที่ไม่ได้เป็นศัตรูของตัวเอง (ถ้าต้องสู้กับ FuNx อยู่ก็เรียก FuNx ไม่ได้)
  // เพื่อนร่วมทีมตัวจริงบนสนามที่ชื่อตรงกับเพื่อนที่จะเรียก (ถ้ามี = ใช้สกิลพิเศษของทีมแทนการไปโจมตี)
  _teamMate(f, g) {
    return g.team ? this.fighters.find((m) => m !== f && m.team === f.team && m.hp > 0 && m.def.name === g.name) || null : null;
  }

  _summonChoices(f, sk) {
    const foes = this._foes(f);
    return (sk.guests || []).filter((g) => {
      if (this._teamMate(f, g)) { // เพื่อนคนนี้อยู่ทีมเดียวกัน: เรียกได้เสมอ ยกเว้นฮีลตอนทุกคนเลือดเกือบเต็ม
        if (g.team.kind === "heal") return this.fighters.some((m) => m.team === f.team && m.hp > 0 && m.hp <= m.maxHp * (g.useBelow || 0.85));
        return foes.some((o) => o.hp > 0); // หยุดเวลา/เร่งเวลา: ต้องมีศัตรูให้สู้
      }
      return !foes.some((o) => o.hp > 0 && o.def.name === g.name)
        && !(g.squeeze && f.hp > f.maxHp * (g.useBelow || 0.85)); // เพื่อนสายฮีล: เลือดยังเกือบเต็มไม่เรียก
    });
  }

  // สกิลพิเศษของทีม (เพื่อนที่เรียกเป็นเพื่อนร่วมทีม): หยุดเวลาศัตรู / เร่งเวลาทั้งทีม / ฮีลทั้งทีม
  _teamSummon(f, g) {
    const t = g.team;
    const mates = this.fighters.filter((m) => m.team === f.team && m.hp > 0);
    const side = f.x > this.w / 2 ? -1 : 1;
    const gu = { g, name: g.name, owner: f, target: f, x: f.x + side * (f.r + 44), y: f.y, phase: "out", t: 0, facing: -side, acc: 0, tick: 0 };
    if (t.kind === "freeze") {
      for (const o of this._foes(f)) if (o.hp > 0) o.freezeT = Math.max(o.freezeT, t.dur);
      this.guests.push(gu);
    } else if (t.kind === "haste") {
      for (const m of mates) { m.hasteT = Math.max(m.hasteT, t.dur); m.hasteRate = t.rate || 2; }
      this.guests.push(gu);
    } else if (t.kind === "heal") {
      gu.phase = "teamsqueeze"; // ตามเจ้าของ บีบแฮมสเตอร์ ฮีลทุกคนในทีมต่อเนื่อง
      gu.accMap = new Map();
      this.guests.push(gu);
    }
    this.events.push({ type: "summon", x: f.x, y: f.y, name: g.name, say: t.say || g.say, color: g.color });
    this.events.push({ type: "teamSkill", kind: t.kind, x: f.x, y: f.y, color: g.color });
  }

  _summon(f, enemy, sk) {
    const list = this._summonChoices(f, sk);
    if (!list.length) { f.cds[f.cast.i] = 1; return; }
    const g = list[Math.floor(this.rng() * list.length)];
    if (this._teamMate(f, g)) { this._teamSummon(f, g); return; }
    // เป้าหมายต้องเป็นตัวจริง (ตอน FuNx ตัดเวลา ศัตรูเล็งไปที่ภาพลวง ไม่ใช่ตัวจริง)
    if (!enemy.def) enemy = this._foes(f).find((g2) => g2.hp > 0) || enemy;
    // เพื่อนโผล่จากขอบสนามฝั่งไกลจากศัตรู แล้วพุ่งเข้าหา
    const ang = this.rng() * Math.PI * 2;
    const gx = Math.max(30, Math.min(this.w - 30, enemy.x + Math.cos(ang) * 420));
    const gy = Math.max(30, Math.min(this.h - 30, enemy.y + Math.sin(ang) * 420));
    if (g.squeeze) { // เพื่อนสายฮีล (Hatsu): โผล่ข้างๆ เจ้าของ แล้วบีบแฮมสเตอร์เพิ่มเลือดให้
      const side = f.x > this.w / 2 ? -1 : 1;
      this.guests.push({ g, name: g.name, owner: f, target: f, x: f.x + side * (f.r + 44), y: f.y, phase: "squeeze", t: 0, facing: -side, acc: 0, tick: 0 });
      this.events.push({ type: "summon", x: f.x, y: f.y, name: g.name, say: g.say, color: g.color });
      return;
    }
    this.guests.push({ g, name: g.name, owner: f, target: enemy, x: gx, y: gy, phase: "in", t: 0, facing: enemy.x >= gx ? 1 : -1 });
    this.events.push({ type: "summon", x: f.x, y: f.y, name: g.name, say: g.say, color: g.color });
  }

  _updateGuests(dt) {
    for (const gu of this.guests) {
      gu.t += dt;
      if (gu.owner.hp <= 0) { gu.phase = "dead"; continue; }
      const t = gu.target;
      if (gu.phase === "teamsqueeze") {
        const o = gu.owner, g = gu.g, side = -gu.facing;
        gu.x = o.x + side * (o.r + 44); gu.y = o.y;
        gu.tick += dt;
        for (const m of this.fighters) {
          if (m.team !== o.team || m.hp <= 0) continue;
          const h = Math.min(m.maxHp - m.hp, (g.healPerSec || 0) * dt);
          m.hp += h;
          gu.accMap.set(m, (gu.accMap.get(m) || 0) + h);
        }
        const done = gu.t >= (g.duration || 2.5);
        if (gu.tick >= 0.4 || done) {
          for (const [m, a] of gu.accMap) if (a >= 0.5) this.events.push({ type: "heal", x: m.x, y: m.y, amount: Math.round(a) });
          gu.accMap.clear();
          this.events.push({ type: "squeeze", x: gu.x, y: gu.y });
          gu.tick = 0;
        }
        if (done) { gu.phase = "out"; gu.t = 0; }
        continue;
      }
      if (gu.phase === "squeeze") {
        // ตามเจ้าของ บีบแฮมสเตอร์ใกล้ๆ: ฟื้นเลือดให้เจ้าของต่อเนื่อง แจ้งเลขฟื้นทุก 0.4 วิ
        const o = gu.owner, g = gu.g, side = -gu.facing;
        gu.x = o.x + side * (o.r + 44); gu.y = o.y;
        const h = (g.healPerSec || 0) * dt;
        o.hp = Math.min(o.maxHp, o.hp + h);
        gu.acc += h; gu.tick += dt;
        if (gu.tick >= 0.4 || gu.t >= (g.duration || 2.5)) {
          if (gu.acc >= 0.5) this.events.push({ type: "heal", x: o.x, y: o.y, amount: Math.round(gu.acc) });
          this.events.push({ type: "squeeze", x: gu.x, y: gu.y });
          gu.acc = 0; gu.tick = 0;
        }
        if (gu.t >= (g.duration || 2.5) || o.hp >= o.maxHp) { gu.phase = "out"; gu.t = 0; }
        continue;
      }
      if (gu.phase === "in") {
        const dx = t.x - gu.x;
        const dy = t.y - gu.y;
        const d = Math.hypot(dx, dy) || 1;
        gu.facing = dx >= 0 ? 1 : -1;
        const step = 1100 * dt;
        if (t.hp <= 0 || t === this.eraser || t.team === gu.owner.team || gu.t > 1.5) { gu.phase = "out"; gu.t = 0; continue; } // เป้าหมายตาย/อยู่นอกความจริง: เพื่อนกลับไป
        if (d <= t.r + 26) {
          gu.phase = "out";
          gu.t = 0;
          const g = gu.g;
          const hx = t.x - (dx / d) * t.r;
          const hy = t.y - (dy / d) * t.r;
          this._damage(t, this._out(gu.owner, g.damage), hx, hy, true);
          this._knock(t, dx, dy, g.knockback || 0);
          if (g.silence && t.ccT <= 0) t.silence = Math.max(t.silence, g.silence);
          if (g.slow && t.ccT <= 0) { t.slowT = Math.max(t.slowT, g.slow); t.slowMult = g.slowMult || 0.5; }
          this.events.push({ type: "guestStrike", x: hx, y: hy, name: g.name, color: g.color, silence: g.silence || 0, slow: g.slow || 0 });
        } else {
          gu.x += (dx / d) * Math.min(step, d);
          gu.y += (dy / d) * Math.min(step, d);
        }
      } else if (gu.t > 0.45) {
        gu.phase = "dead";
      }
    }
    this.guests = this.guests.filter((gu) => gu.phase !== "dead");
  }

  // ---------- อาวุธชนอาวุธ (clash) ----------
  // รูปทรงของอาวุธเป็นแคปซูลหลายชิ้น: ก้าน (จากจุดจับถึงปลาย) และหัวเข็มทิศ (วงกลม ถ้ามี)
  // ---------- Florentino ----------
  // ตัวคูณดาเมจ: พลังโจมตีถาวรสะสม (+4% ต่อสแต็ก) x โบนัสตอนดวลกับเป้าหมายนั้น
  _dmgMult(f, target) {
    const strength = f.strengthT > 0 ? 1 + (f.strengthPct || 0) * f.strength : 1; // Strength (Focus Spirit)
    const redMist = f.def.redMist ? 1 + f.def.redMist.pct * (f.redMist || 0) : 1; // Red Mist stacks
    return (f.ego ? f.def.egoMult || 1 : 1) * strength * redMist * (1 + 0.04 * (f.adStacks || 0)) * (f.duel && f.duel.target === target ? f.duel.mult : 1);
  }

  // ตีคู่ดวลซ้ำ = เพิ่มเวลาดวล (หลอดดวล) ให้รำต่อได้ ไม่เกิน cap
  _duelExtend(f, target) {
    const d = f.duel;
    if (!d || d.target !== target || !d.extend) return;
    d.t = Math.min(d.cap || d.t + d.extend, d.t + d.extend);
    this.events.push({ type: "duelExtend", x: target.x, y: target.y });
  }

  // ดาเมจของท่า Triple Threat / ประกาศดวล: ดาเมจกายภาพ + ดาเมจจริง truePct ของเลือดสูงสุดศัตรู
  _florHit(f, target, dmg, truePct) {
    if (target === f || target.team === f.team) return; // ไม่มีศัตรูเหลือ (_target ถอยไปเลือกเพื่อน/ตัวเอง): ห้ามแทงพวกเดียวกัน
    let amt = this._out(f, dmg * this._dmgMult(f, target));
    if (truePct) amt += Math.max(1, Math.round(target.maxHp * truePct));
    const d = Math.hypot(target.x - f.x, target.y - f.y) || 1;
    this._damage(target, amt, target.x - ((target.x - f.x) / d) * target.r, target.y - ((target.y - f.y) / d) * target.r, true);
    this._knock(target, target.x - f.x, target.y - f.y, 90);
    f.combatT = 0;
    this._duelExtend(f, target);
    this.events.push({ type: "slash", x: target.x, y: target.y, ang: Math.atan2(target.y - f.y, target.x - f.x) });
  }

  // Triple Threat ("แทง"): พุ่งเข้าหาแล้วแทง 3 จังหวะ (ครั้งที่ 2 ส่งศัตรูลอย ครั้งที่ 3 แทงสองที) โดนฮีโร่ = Blossom คูลดาวน์ลด 1 วินาที
  // แล้ว "พุ่งทะลุตัวศัตรูไป" เก็บดอกไม้ที่อยู่ใกล้ที่สุด 1 ดอก (เก็บแล้วพลังงานเต็ม + แทงได้อีก) ระหว่างแทงจะไม่เก็บดอก
  _tripleRun(f, enemy, sk, c, dt) {
    const list = sk.strikes || [];
    c.next = c.next || 0;
    if (!c.exit) {
      // ช่วงแทง: เข้าหาศัตรู ถ้าทับตัวแล้วก็ไหลทะลุไปตามความเร็วเดิม (ไม่หมุนตามจุดศูนย์กลางที่ทับกัน)
      if (Math.hypot(enemy.x - f.x, enemy.y - f.y) > f.r + enemy.r * 0.5 + 4) this._steer(f, enemy, (sk.homing || 14) * dt);
      f.dashTimer = 0.2;
      f.dashMult = sk.speedMult || 2.4;
      while (c.next < list.length && c.t >= list[c.next].t) {
        const st = list[c.next++];
        const reach = f.r + enemy.r + (sk.reach || 60);
        if (enemy === this.phantom || enemy === this.eraser || enemy.hp <= 0) continue;
        if (Math.hypot(enemy.x - f.x, enemy.y - f.y) > reach) continue; // แทงไม่ถึง
        this._florHit(f, enemy, st.damage, sk.truePct || 0);
        if (st.stun) {
          enemy.stun = Math.max(enemy.stun, st.stun); // ลอยกลางอากาศ = ขยับ/ร่ายไม่ได้
          this.events.push({ type: "airborne", x: enemy.x, y: enemy.y });
        }
        if (!c.cutDone) {
          c.cutDone = true;
          f.skills.forEach((k, i) => { if (k.flowers) f.cds[i] = Math.max(0, f.cds[i] - 1); });
        }
      }
      if (c.next >= list.length && c.t >= (sk.exitAt || list[list.length - 1].t + 0.1)) {
        c.exit = true;
        c.flowersAtExit = this.flowers.filter((fl) => fl.owner === f).length;
      }
      return;
    }
    // ช่วงพุ่งออก: พุ่งทะลุไปหาดอกไม้ที่ใกล้ที่สุด (ไม่มีดอกไม้ = พุ่งผ่านตัวศัตรูไปอีกนิดแล้วจบ)
    let best = null;
    let bd = Infinity;
    for (const fl of this.flowers) {
      if (fl.owner !== f) continue;
      const d = Math.hypot(fl.x - f.x, fl.y - f.y);
      if (d < bd) { bd = d; best = fl; }
    }
    f.dashTimer = 0.2;
    f.dashMult = sk.exitSpeed || 3.4;
    if (best) {
      this._steer(f, best, 20 * dt);
      const now = this.flowers.filter((fl) => fl.owner === f).length;
      if (now < c.flowersAtExit) c.t = sk.duration; // เก็บดอกได้แล้ว: จบท่า
    } else if (c.t >= (c.exitStart = c.exitStart || c.t) + 0.2) {
      c.t = sk.duration;
    }
  }

  // Gentleman's Duel: ชาร์จสั้นๆ แล้วพุ่งเข้าหาศัตรูที่ใกล้ที่สุด ชนแล้วเริ่มดวล duelTime วินาที
  _duelRun(f, enemy, sk, c, dt) {
    f.dashTimer = 0.2;
    if (c.t < (sk.charge || 0.4)) { f.dashMult = 0.05; return; } // ชาร์จ: แทบหยุดนิ่ง
    this._steer(f, enemy, 14 * dt);
    f.dashMult = sk.speedMult || 5;
    if (f.duel || enemy === this.phantom || enemy === this.eraser || enemy.hp <= 0) return;
    if (Math.hypot(enemy.x - f.x, enemy.y - f.y) <= f.r + enemy.r + 10) {
      f.duel = { target: enemy, t: sk.duelTime || 5, mult: sk.duelMult || 1.4, resist: sk.meleeResist || 0, extend: sk.duelExtend || 0, cap: sk.duelCap || 0 };
      this._florHit(f, enemy, sk.damage || 5, 0);
      this.events.push({ type: "duel", x: enemy.x, y: enemy.y });
      c.t = sk.duration; // จบการพุ่ง
    }
  }

  // Shuffle: ไถลออกจากศัตรูเล็กน้อย กันสถานะ และวิ่งเร็วขึ้นชั่วครู่
  _shuffle(f, enemy, sh) {
    this._knock(f, f.x - enemy.x, f.y - enemy.y, sh.slide !== undefined ? sh.slide : 260);
    f.ccT = sh.ccImmune !== undefined ? sh.ccImmune : 0.5;
    f.boostT = sh.boost !== undefined ? sh.boost : 0.5;
  }

  // Blossom: ดอกไม้ปรากฏรอบเป้าหมาย (อยู่ได้ 5 วินาที) เฉพาะเจ้าของเก็บได้
  _spawnFlowers(owner, target, n, dist) {
    const a0 = this.rng() * Math.PI * 2;
    for (let k = 0; k < n; k++) {
      const a = a0 + (k / n) * Math.PI * 2;
      const x = Math.max(20, Math.min(this.w - 20, target.x + Math.cos(a) * (dist || 64)));
      const y = Math.max(20, Math.min(this.h - 20, target.y + Math.sin(a) * (dist || 64)));
      this.flowers.push({ x, y, r: 16, t: 5, life: 5, owner, bob: this.rng() * 6 });
    }
    this.events.push({ type: "flowers", x: target.x, y: target.y });
  }

  _updateFlowers(dt) {
    const got = new Set(); // เก็บได้ทีละดอกต่อเฟรม
    for (const fl of this.flowers) {
      fl.t -= dt;
      const o = fl.owner;
      if (fl.t <= 0 || o.hp <= 0) { fl.gone = true; continue; }
      // ระหว่างแทง (Triple Threat) ยังไม่เก็บ ต้องแทงจบแล้วพุ่งออกไปเก็บ (ทีละดอกต่อการแทง 1 ครั้ง)
      if (o.cast && o.cast.sk.type === "triplethreat" && !o.cast.exit) continue;
      if (got.has(o)) continue;
      // แทงพร้อมอยู่แล้ว (พลังงานเต็ม/คูลดาวน์หมด) = ไม่เก็บเอง เก็บด้วยการแทงพุ่งทะลุแทน (ได้ครบทุกดอก ทีละดอกต่อการแทง)
      if (!(o.cast && o.cast.sk.type === "triplethreat") && this._stabReady(o, this._target(o), true)) continue;
      if (Math.hypot(o.x - fl.x, o.y - fl.y) < o.r + fl.r) {
        got.add(o);
        // เก็บดอกไม้: เติมพลังงานเต็ม + Lunge พร้อมใช้ + รีเซ็ตคูลดาวน์สกิลที่ใช้พลังงาน (Triple Threat)
        fl.gone = true;
        o.energy = o.def.energyMax || o.energy;
        o.lunge = true;
        o.skills.forEach((k, i) => { if (k.energyCost) o.cds[i] = 0; });
        this.events.push({ type: "flower", x: fl.x, y: fl.y });
      }
    }
    this.flowers = this.flowers.filter((fl) => !fl.gone);
  }

  // สกิลที่ใช้พลังงาน (Triple Threat) พร้อมแทงเลยไหม: คูลดาวน์หมด พลังงานพอ และศัตรูอยู่ในระยะ
  _stabReady(f, enemy, ignoreRange) {
    return f.skills.some((k, i) =>
      k.energyCost && f.cds[i] <= 0 && f.energy >= k.energyCost &&
      (ignoreRange || !k.maxRange || Math.hypot(enemy.x - f.x, enemy.y - f.y) <= k.maxRange));
  }

  // ว่างๆ ก็วิ่งไปเก็บดอกไม้ของตัวเอง (เร็วขึ้นนิดหน่อย) ยกเว้นพร้อมแทงอยู่แล้ว (ให้แทงพุ่งทะลุไปเก็บแทน) คืน true ถ้าสั่งวิ่งไปแล้ว
  _chaseFlowers(f, enemy, dt) {
    if (!this.flowers.length || f.stun > 0 || this._stabReady(f, enemy, true)) return false; // พร้อมแทงอยู่ = เข้าหาศัตรูแล้วแทงทะลุไปเก็บ ไม่เดินไปเก็บเอง
    let best = null;
    let bd = Infinity;
    for (const fl of this.flowers) {
      if (fl.owner !== f) continue;
      const d = Math.hypot(fl.x - f.x, fl.y - f.y);
      if (d < bd) { bd = d; best = fl; }
    }
    if (!best) return false;
    this._steer(f, best, 8 * dt);
    f.dashTimer = Math.max(f.dashTimer, 0.1);
    f.dashMult = 1.6;
    return true;
  }

  // ตัวที่มีสกิลจำกัดระยะ (maxRange): เข้าหาศัตรูจนอยู่ในระยะของสกิลที่พร้อมใช้
  _approach(f, enemy, dt) {
    if (f.stun > 0 || enemy === f || enemy === this.phantom) return;
    let range = 0;
    f.skills.forEach((k, i) => {
      if (!k.maxRange || f.cds[i] > 0) return;
      if (k.energyCost && f.energy < k.energyCost) return;
      range = Math.max(range, k.maxRange);
    });
    if (!range) return;
    if (Math.hypot(enemy.x - f.x, enemy.y - f.y) > range * 0.85) {
      this._steer(f, enemy, 8 * dt);
      f.dashTimer = Math.max(f.dashTimer, 0.1);
      f.dashMult = 1.5;
    }
  }

  // ---------- บอลบนสนาม (Isagi) ----------
  // จุดที่ควรเตะไป: ศัตรูที่กำลังเคลื่อนที่ ณ เวลาที่บอลไปถึง
  _leadPoint(from, enemy, speed) {
    let tx = enemy.x;
    let ty = enemy.y;
    const evx = (enemy.vx || 0) + (enemy.knockX || 0);
    const evy = (enemy.vy || 0) + (enemy.knockY || 0);
    for (let i = 0; i < 3; i++) {
      const tt = Math.hypot(tx - from.x, ty - from.y) / speed;
      tx = enemy.x + evx * tt;
      ty = enemy.y + evy * tt;
    }
    return { x: Math.max(10, Math.min(this.w - 10, tx)), y: Math.max(10, Math.min(this.h - 10, ty)) };
  }

  // วิ่งไปหาบอลเปล่า: คืน "reach" (ถึงแล้ว เตะได้) | "chase" (กำลังไป) | "none" (ไม่มีบอลเปล่า)
  // บอลที่กำลังพุ่งเข้าหา f ด้วยความเร็วพอ (ศัตรูเตะ/สะท้อนมา หรือลูกตัวเองที่เด้งกลับ) = เตะวอลเลย์สวนได้
  _volleyable(f, b, ks) {
    if (!b || !b.hot) return false;
    if (Math.hypot(b.vx, b.vy) < (ks.volleySpeed || 260)) return false;
    return (f.x - b.x) * b.vx + (f.y - b.y) * b.vy > 0;
  }

  // ทางไปบอลปลอดภัยไหม: จำลองการวิ่งไปหาบอล (จุดต่อจุด) แล้วเช็คว่าจะเฉียดกระสุน/คลื่น/อาวุธ/ท่าพุ่งของศัตรูหรือเปล่า
  // ks.safeMargin = ระยะเผื่อ (px) ถ้าไม่ปลอดภัย = false
  _routeSafe(f, ks) {
    const b = this.balls[0];
    if (!b) return true;
    const sp = f.def.speed * (ks.chaseSpeed || 2.4) * (f.def.haste || 1);
    const dx = b.x - f.x, dy = b.y - f.y;
    const d = Math.hypot(dx, dy);
    const T = Math.min(1.6, d / Math.max(1, sp)) + 0.25; // เวลาวิ่งไปถึง + จังหวะเตะ
    const margin = ks.safeMargin !== undefined ? ks.safeMargin : 26;
    const foes = this._foes(f).filter((e) => e.hp > 0 && e !== this.eraser);
    const meleeCast = ["dash", "slash", "duel", "triplethreat", "katana", "plungerstab"];
    for (let t = 0; t <= T; t += 0.08) {
      const k = Math.min(1, (t * sp) / Math.max(d, 1));
      const px = f.x + dx * k, py = f.y + dy * k; // ตำแหน่งเราที่เวลา t (บอลเปล่านิ่งอยู่กับที่)
      for (const p of this.projectiles) { // กระสุนศัตรูที่บินอยู่ (เดินตรงตามทิศปัจจุบัน)
        if (p.owner.team === f.team || p.dead || p.hoop) continue;
        if (Math.hypot(px - (p.x + p.dx * p.speed * t), py - (p.y + p.dy * p.speed * t)) < f.r + p.r + margin) return false;
      }
      for (const w of this.waves) { // คลื่นศัตรู: วงขยายตัวและอยู่ในมุมของคลื่น
        if (w.owner && w.owner.team === f.team) continue;
        const rr = w.r + w.speed * t;
        if (Math.abs(Math.hypot(px - w.x, py - w.y) - rr) > f.r + margin + 10) continue;
        const a = Math.atan2(py - w.y, px - w.x);
        const da = Math.abs(((a - w.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (da < w.halfArc + 0.25) return false;
      }
      for (const e of foes) { // ตัวศัตรู: ระยะอาวุธ + ท่าพุ่ง/ฟันที่กำลังร่าย
        const ex = e.x + (e.vx || 0) * t, ey = e.y + (e.vy || 0) * t;
        let reach = e.r + (e.weapon ? e.weapon.length + (e.weapon.headRadius || 0) : 0);
        if (e.cast && meleeCast.includes(e.cast.sk.type)) reach += 120;
        if (Math.hypot(px - ex, py - ey) < f.r + reach + margin) return false;
      }
    }
    return true;
  }

  // ---------- ปฏิกิริยาเคมี (def.teamwork): เพื่อนร่วมทีมสื่อสารแผน + เตือนหลบท่าศัตรู + สะสม chem เพิ่มดาเมจ ----------
  _say(f, text, kind) {
    this.events.push({ type: "say", x: f.x, y: f.y, text, kind: kind || "plan" });
  }

  // คำพูดของมินิบอส/ศัตรู: กล่องคำพูดลอยเหนือหัว มีไอคอนหน้า (main.js วาดตาม fighter)
  _speak(f, text, life) {
    this.events.push({ type: "speak", who: f, text, name: f.def.name, key: f.def.__key || null, life: life || 2.2 });
  }

  _ackLater(g, text, delay) {
    if (!g.def.teamwork || g.hp <= 0) return;
    g.ackT = delay;
    g.ackText = text;
  }

  _mateOf(f) {
    return this.fighters.find((g) => g !== f && g.team === f.team && g.hp > 0 && g.def.teamwork) || null;
  }

  // ประกาศแผนตอนเริ่มท่า แล้วเพื่อนตอบรับ (กันพูดถี่ด้วย sayCd)
  _announce(f, sk) {
    if (!f.def.teamwork || f.sayCd > 0) return;
    const mate = this._mateOf(f);
    if (!mate) return;
    const txt = sk.type === "ballkick" ? "พุ่งไปเตะบอล!" : sk.type === "feintkick" ? "หลอกก่อนนะ!" : sk.type === "metavision" ? "ดูอนาคตให้!" : null;
    if (!txt) return;
    f.sayCd = 3;
    this._say(f, txt, "plan");
    this._ackLater(mate, sk.type === "feintkick" ? "จังหวะนี้เอง!" : "ได้เลย!", 0.4);
  }

  _shareMeta(f, sk) {
    const mate = this._mateOf(f);
    if (!mate || mate.cast && mate.cast.sk.type === "metavision") return;
    mate.sharedMeta = { sk: Object.assign({}, sk, { counterKick: false, frame: "idle" }), t: sk.duration, dodges: 0, dodgeCd: 0.1, threats: [] };
    this.events.push({ type: "metaShare", x: f.x, y: f.y, tx: mate.x, ty: mate.y });
  }

  _chemUp(a, b) {
    for (const g of [a, b]) {
      if (!g || !g.def.teamwork || g.hp <= 0) continue;
      g.chem = Math.min(3, (g.chem || 0) + 1);
      g.chemT = 9;
      this.events.push({ type: "chem", x: g.x, y: g.y, level: g.chem });
    }
  }

  // หาท่าศัตรูที่กำลังจะโดน a (ภายใน ~0.8 วินาที)
  _allyThreat(a) {
    const look = 0.8;
    const aim = (o, dx, dy, t, kind, ref) => ({ kind, ref, t, dx, dy, ox: o.x, oy: o.y });
    for (const p of this.projectiles) {
      if (p.owner.team === a.team || p.dead || p.hoop || this._evaded(p, a) || !p.speed) continue;
      const rx = a.x - p.x, ry = a.y - p.y;
      const along = rx * p.dx + ry * p.dy;
      if (along < 0) continue;
      const t = along / p.speed;
      if (t > look || Math.abs(p.dx * ry - p.dy * rx) > a.r + p.r + 14) continue;
      return aim(p, p.dx, p.dy, t, "p", p);
    }
    for (const b of this.balls) {
      if (!b.hot || !b.owner || b.owner.team === a.team || this._evaded(b, a)) continue;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp < 80) continue;
      const dx = b.vx / sp, dy = b.vy / sp, rx = a.x - b.x, ry = a.y - b.y;
      const along = rx * dx + ry * dy;
      if (along < 0 || along / sp > look || Math.abs(dx * ry - dy * rx) > a.r + b.r + 14) continue;
      return aim(b, dx, dy, along / sp, "p", b);
    }
    for (const w of this.waves) {
      if (!w.owner || w.owner.team === a.team || w.hits.includes(a) || this._evaded(w, a)) continue;
      const d = Math.hypot(a.x - w.x, a.y - w.y);
      const gap = d - w.r;
      if (gap < -a.r || gap > w.speed * look) continue;
      const ang = Math.atan2(a.y - w.y, a.x - w.x);
      const da = Math.abs(((ang - w.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (da > w.halfArc + 0.25) continue;
      return aim(w, (a.x - w.x) / (d || 1), (a.y - w.y) / (d || 1), Math.max(0, gap) / w.speed, "w", w);
    }
    for (const e of this._foes(a)) {
      const ec = e.cast;
      if (!ec || this._evaded(ec, a)) continue;
      const dx = a.x - e.x, dy = a.y - e.y, dist = Math.hypot(dx, dy) || 1;
      if (ec.sk.type === "dash" && !ec.hit && e.dashTimer > 0) {
        const sp = Math.hypot(e.vx, e.vy) || 1;
        const t = (dist - a.r - e.r) / sp;
        if ((e.vx * dx + e.vy * dy) / (sp * dist) > 0.6 && t <= look) return aim(e, e.vx / sp, e.vy / sp, Math.max(0, t), "d", ec);
      } else if (ec.sk.type === "slash" && !ec.fired) {
        const tt = Math.max(0, (ec.sk.fireDelay || 0) - ec.t);
        if (tt <= look && dist - a.r <= (ec.sk.reach || 100) + (ec.sk.step || 0) * tt) return aim(e, dx / dist, dy / dist, tt, "s", ec);
      }
    }
    return null;
  }

  // บทบาท: ผู้ส่ง (teamRole passer) คุมบอล / ผู้ยิง (striker) ไม่แย่งบอล ไปยืนในตำแหน่งรับบอลที่โล่งและปลอดภัย แล้วหันเตรียมรับตอนบอลถูกส่ง
  _roles(f, mate, dt) {
    const b = this.balls[0];
    const kickType = (k) => k.type === "ballkick" || k.type === "feintkick";
    const busy = mate.cast && (kickType(mate.cast.sk) || mate.cast.sk.type === "metavision");
    const mateOk = mate.hp > 0 && mate.stun <= 0 && !(mate.def.staminaMax && mate.exhausted)
      && (busy || mate.skills.some((k, ix) => kickType(k) && mate.cds[ix] <= 1.2));
    let y = false;
    if (b && mateOk && !(b.pass && b.passTo === f)) {
      // ใครใกล้บอลกว่า คนนั้นเตะ (เผื่อระยะนิดหน่อยกันสลับไปมา) / เพื่อนกำลังไล่บอลอยู่แล้วก็ปล่อยให้เขาไป
      const dm = Math.hypot(mate.x - b.x, mate.y - b.y), ds = Math.hypot(f.x - b.x, f.y - b.y);
      y = dm < ds - (f.yield ? -20 : 20) || (busy && mate.cast.sk.type !== "metavision" && !mate.cast.kicked && dm < ds + 60);
    }
    if (y && f.cast && (f.cast.sk.type === "ballkick" || f.cast.sk.type === "feintkick") && !f.cast.kicked) f.cast.t = f.cast.sk.duration; // เลิกไล่บอลที่เริ่มไปก่อนหน้า
    f.yieldT = y ? (f.yieldT || 0) + dt : 0;
    if (f.yieldT > 3.5) y = false; // เพื่อนไม่เข้าไปเตะนานเกินไป: ลุยเอง
    f.yield = y;
    if (!b || f.cast) return;
    if (b.pass && b.passTo === f) { this._steer(f, b, 7 * dt); return; } // บอลส่งมาแล้ว: หันรับ
    if (!y) return;
    // เลือกจุดรับบอลรอบผู้ส่ง: ห่างศัตรู ไม่มีศัตรูขวางเส้นส่ง ไม่ไกลจากตำแหน่งตอนนี้มาก
    f.spotT = (f.spotT || 0) - dt;
    if (f.spotT <= 0 || !f.spot) {
      f.spotT = 0.5;
      const foes = this._foes(f).filter((e) => e.hp > 0);
      let best = null, bs = -1e9;
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2, R = 250;
        const px = mate.x + Math.cos(a) * R, py = mate.y + Math.sin(a) * R;
        const m = f.r + 30;
        if (px < m || py < m || px > this.w - m || py > this.h - m) continue;
        let sc = -Math.hypot(px - f.x, py - f.y) * 0.4;
        for (const e of foes) {
          sc += Math.min(Math.hypot(e.x - px, e.y - py), 400) * 0.8;
          const vx = px - mate.x, vy = py - mate.y, L = Math.hypot(vx, vy) || 1;
          const t = Math.max(0, Math.min(1, ((e.x - mate.x) * vx + (e.y - mate.y) * vy) / (L * L)));
          if (Math.hypot(mate.x + vx * t - e.x, mate.y + vy * t - e.y) < e.r + 60) sc -= 400; // ศัตรูขวางเส้นส่ง
        }
        if (sc > bs) { bs = sc; best = { x: px, y: py }; }
      }
      f.spot = best;
    }
    if (f.spot && Math.hypot(f.spot.x - f.x, f.spot.y - f.y) > 50) this._steer(f, f.spot, 3.5 * dt);
  }

  // วงออร่าธง (def.bannerAura {r, mult}): พวกเดียวกันที่อยู่ในวง (ไม่รวมตัวที่ตายแล้ว) ตีเร็วขึ้น mult เท่า — main.js วาดวง/เครื่องหมายธงใต้เท้า
  _tickBanners(dt) {
    for (const c of this.fighters) {
      const B = c.def.bannerAura;
      if (!B || c.hp <= 0 || c.escaped) continue;
      for (const g of this.fighters) {
        if (g.team !== c.team || g.hp <= 0 || g.def.decoy) continue;
        if (Math.hypot(g.x - c.x, g.y - c.y) <= B.r + g.r) { g.bannerT = 0.3; g.bannerMult = Math.max(g.bannerT > 0 && g.bannerFrom !== c ? g.bannerMult || 1 : 1, B.mult); g.bannerFrom = c; }
      }
    }
  }

  // ---------- แนวรบ (Formation) ของ Illager เลเวล 2 (หลังเวฟ 15): def.fmRole ตั้งที่ roles ใน waves.js ----------
  //   front   Royal Guard  = กันด้านหน้า เดินเข้าหาผู้เล่นก่อน (ใช้ AI เดิม: ตั้งโล่/ฟาด)
  //   back    Pillager Lv.2 = ยืนยิงอยู่หลังแนว Guard   support Enchanter = ยืนนิ่งหลังสุด คอยบัฟ
  //   rush    Vindicator Lv.2 = ซ่อนอยู่หลัง Guard รอ Guard "เปิดทาง" (ฟาดโดน/โดนตี/สตั้น/ปะทะนานพอ) แล้วพุ่งไปบุกพร้อมกัน
  // ไม่มี Guard เหลือ = แนวแตก ทุกตัวกลับไปใช้ AI เดิม (Vindicator บุกเอง Pillager/Enchanter ถอยยิงเอง)
  _formation(dt) {
    this.fm = null;
    const W = this.wave;
    if (!W || !W.cfg.formationFrom || W.n < W.cfg.formationFrom || W.state !== "fight") return;
    const mem = this.fighters.filter((f) => f.team === 1 && f.hp > 0 && f.def.fmRole && !f.minion && !f.escaped);
    const guards = mem.filter((f) => f.def.fmRole === "front");
    const heroes = this.fighters.filter((f) => f.team === 0 && f.hp > 0);
    if (!guards.length || mem.length < 2 || !heroes.length) { this.fmEngage = 0; return; }
    let gx = 0, gy = 0;
    for (const g of guards) { gx += g.x; gy += g.y; }
    gx /= guards.length; gy /= guards.length;
    let P = heroes[0];
    for (const h of heroes) if (Math.hypot(h.x - gx, h.y - gy) < Math.hypot(P.x - gx, P.y - gy)) P = h;
    const dl = Math.hypot(P.x - gx, P.y - gy) || 1, ux = (P.x - gx) / dl, uy = (P.y - gy) / dl, px = -uy, py = ux;
    const cfg = { rush: { back: 60, gap: 62 }, back: { back: 115, gap: 90 }, support: { back: 225, gap: 0 }, cmd: { back: 150, gap: 0 } }; // cmd = ผู้ถือธง: อยู่กลางแนว ให้วงธงคลุมทั้งกอง
    const marg = this.fireRing ? this.fireRing.width + 50 : 70;
    const slots = new Map();
    for (const role of Object.keys(cfg)) {
      const lst = mem.filter((f) => f.def.fmRole === role).sort((a, b) => this.fighters.indexOf(a) - this.fighters.indexOf(b));
      lst.forEach((f, i) => {
        const c = cfg[role], lat = (i - (lst.length - 1) / 2) * c.gap;
        const x = Math.max(marg, Math.min(this.w - marg, gx - ux * c.back + px * lat)), y = Math.max(marg, Math.min(this.h - marg, gy - uy * c.back + py * lat));
        if (!this._pointInWall(x, y, f.r + 6)) slots.set(f, { x, y });
      });
    }
    // Guard เดินเป็นแนวเรียงหน้ากระดาน: เว้นระยะข้างกัน แล้วค่อยๆ ขยับเข้าหาผู้เล่นทีละน้อย จนปะทะแล้วใช้ AI เดิม
    this.fmT = (this.fmT || 0) + dt;
    const adv = Math.max(150, 380 - this.fmT * 22), gl = guards.slice().sort((a, b) => this.fighters.indexOf(a) - this.fighters.indexOf(b));
    gl.forEach((g, i) => {
      const lat = (i - (gl.length - 1) / 2) * 105;
      const x = Math.max(marg, Math.min(this.w - marg, P.x - ux * adv + px * lat)), y = Math.max(marg, Math.min(this.h - marg, P.y - uy * adv + py * lat));
      if (!this._pointInWall(x, y, g.r + 6)) slots.set(g, { x, y });
    });
    this.fm = { slots, P, G: { x: gx, y: gy }, guards };
    // Guard เปิดทาง: ฟาดโดน/เสียเลือด/สตั้น หรือปะทะกับผู้เล่นนานพอ -> ปล่อย Vindicator ที่รออยู่ให้พุ่งพร้อมกัน
    let opened = false;
    for (const g of guards) {
      if (g.fmHp === undefined) g.fmHp = g.hp;
      if (g.hp < g.fmHp - 0.01 || g.stun > 0 || (g.cast && g.cast.sk.type === "slash")) opened = true;
      g.fmHp = g.hp;
    }
    const engaged = guards.some((g) => Math.hypot(P.x - g.x, P.y - g.y) - P.r < 170);
    this.fmEngage = engaged ? (this.fmEngage || 0) + dt : 0;
    if (this.fmEngage > 2.2) opened = true;
    this.fmCd = Math.max(0, (this.fmCd || 0) - dt);
    if (!opened) return;
    const go = mem.filter((f) => f.def.fmRole === "rush" && !f.fmFree && f.fmHoldT > 1.0);
    if (!go.length) return;
    for (const v of go) {
      v.fmFree = true; v.fmHolding = false;
      v.focus = { target: P, t: 5, by: guards[0] };
      v.dashTimer = Math.max(v.dashTimer, 1.1); v.dashMult = 2.0; // พุ่งออกจากแนวหลัง Guard
    }
    const g0 = guards.reduce((b, g) => (!b || Math.hypot(g.x - P.x, g.y - P.y) < Math.hypot(b.x - P.x, b.y - P.y) ? g : b), null);
    if (this.fmCd <= 0) {
      this.fmCd = 3;
      this._say(g0, ["เปิดทางแล้ว! พุ่งเลย!", "ช่องโหว่! บุก!", "ผ่านข้าไปเลย!"][Math.floor(this.rng() * 3)], "plan");
      this.sqQ = this.sqQ || [];
      this.sqQ.push({ t: 0.4, f: go[0], text: ["ไปเลย!", "รับทราบ!", "ฮึ่ม!"][Math.floor(this.rng() * 3)] });
    }
    this.events.push({ type: "squadCall", x: g0.x, y: g0.y, tx: P.x, ty: P.y, to: go.map((v) => ({ x: v.x, y: v.y })) });
  }

  // สมาชิกแนวรบที่ไม่ใช่ Guard: เดินไปยืนตำแหน่งของตัวเอง แล้วยืนนิ่งหันหาผู้เล่น (true = จัดการการเดินเองแล้ว) ถูกประชิดแล้วใช้ AI เดิมสู้/หนี
  _fmMove(f, dt) {
    const role = f.def.fmRole, fm = this.fm;
    if (!fm || !role || f.fmFree) return false;
    if (role === "front") { // Guard: เดินเข้าแนว (ไม่ยืนนิ่ง) ถึงตอนผู้เล่นเข้าใกล้แล้วใช้ AI เดิมตั้งโล่/ฟาด
      const gs = fm.slots.get(f);
      if (!gs || f.stun > 0 || this._nearestFoeDist(f) < 230) return false;
      const gd = Math.hypot(gs.x - f.x, gs.y - f.y);
      f.dashTimer = Math.max(f.dashTimer, 0.1);
      if (gd > 30) { this._steer(f, { x: gs.x, y: gs.y }, 8 * dt); f.dashMult = 1.0; } else { f.dashMult = 0.35; this._steer(f, fm.P, 5 * dt); }
      return true;
    }
    const slot = fm.slots.get(f);
    if (!slot || f.stun > 0) return false;
    if (this._nearestFoeDist(f) < 130) return false;
    const d = Math.hypot(slot.x - f.x, slot.y - f.y);
    f.dashTimer = Math.max(f.dashTimer, 0.1);
    f.fmHoldT = d <= 70 ? (f.fmHoldT || 0) + dt : Math.max(0, (f.fmHoldT || 0) - dt * 0.5); // นับเวลาที่ถึงที่แล้ว (ตำแหน่งขยับตาม Guard เล็กน้อยไม่ทำให้นับใหม่)
    if (d > 36) {
      this._steer(f, { x: slot.x, y: slot.y }, 10 * dt);
      f.dashMult = d > 120 ? 1.6 : 1.0;
    } else {
      f.dashMult = 0.05; // ยืนนิ่ง
      this._steer(f, fm.P, 6 * dt); // หันหาผู้เล่น
    }
    f.fmHolding = true;
    return true;
  }

  // ---------- กองโจมตี (def.squad): Pillager กับ Vindicator สื่อสารกันจริง ----------
  // 1) Pillager เริ่มเล็งหน้าไม้ใส่ใคร -> ตะโกนเรียก Vindicator ทุกตัวให้พุ่งไปหาคนนั้น (_target ของ Vindicator ถูกบังคับ 4.5 วินาที)
  // 2) Vindicator โดนตี -> ร้องขอความช่วยเหลือ: Pillager ทุกตัวหันไปยิงคนที่อยู่ใกล้เขาที่สุดทันที (คูลดาวน์หน้าไม้เหลือ 0.3 วินาที)
  // def.squadRole: "caller" = ผู้เรียก (Pillager) | "rusher" = ผู้บุก (Vindicator)  ตั้งที่ roles ของหมวดใน waves.js
  _squad(dt) {
    if (!this.wave) return;
    const mem = this.fighters.filter((f) => f.team === 1 && f.hp > 0 && f.def.squad);
    if (!mem.length) { this.sqQ = []; return; }
    this.sqSayCd = Math.max(0, (this.sqSayCd || 0) - dt);
    const callers = mem.filter((f) => f.def.squadRole === "caller");
    const rushers = mem.filter((f) => f.def.squadRole === "rusher");
    const summoners = mem.filter((f) => f.def.squadRole === "summoner");
    const supports = mem.filter((f) => f.def.squadRole === "support"); // Enchanter: ยืนหลังกอง เสริมมนตร์ให้ตามสัญญาณ
    for (const f of mem) {
      if (f.focus) { f.focus.t -= dt; if (f.focus.t <= 0 || f.focus.target.hp <= 0) f.focus = null; }
    }
    // คำตอบรับที่รอพูด (หน่วงเล็กน้อยให้เหมือนได้ยินแล้วตอบ)
    this.sqQ = (this.sqQ || []).filter((q) => {
      q.t -= dt;
      if (q.t > 0) return true;
      if (q.f.hp > 0) this._say(q.f, q.text, "ack");
      return false;
    });
    const pick = (arr) => arr[Math.floor(this.rng() * arr.length)];
    const nearestTo = (list, o) => list.reduce((b, g) => (!b || Math.hypot(g.x - o.x, g.y - o.y) < Math.hypot(b.x - o.x, b.y - o.y) ? g : b), null);

    // (1) Pillager เริ่มเล็ง -> เรียก Vindicator
    for (const c of callers) {
      c.callCd = Math.max(0, (c.callCd || 0) - dt);
      if (!c.cast || c.cast.sk.shape !== "arrow" || c.cast.sqCalled) continue;
      c.cast.sqCalled = true;
      const tgt = this._target(c);
      if (!tgt || tgt.team === c.team || c.callCd > 0) continue;
      const near = rushers.filter((v) => !(v.focus && v.focus.target === tgt) && !v.fmHolding); // Vindicator ที่รออยู่ในแนวรบ ต้องรอ Guard เปิดทางก่อน
      if (!near.length) continue;
      c.callCd = 4;
      for (const v of near) v.focus = { target: tgt, t: 4.5, by: c };
      for (const s of summoners) { // Evoker ได้ยินสัญญาณเป้า: เล็งเป้าเดียวกันและรีบร่ายเขี้ยวตาม
        s.focus = { target: tgt, t: 4.5, by: c };
        const fi = s.skills.findIndex((k) => k.type === "fangs" && !k.ring);
        if (fi >= 0) s.cds[fi] = Math.min(s.cds[fi], 0.5);
        this.sqQ.push({ t: 0.7, f: s, text: pick(["เขี้ยวตามไป!", "รับทราบ ร่ายให้!", "ขังมันไว้!"]) });
      }
      for (const s of supports) { // Enchanter ได้ยินสัญญาณบุก: รีบเสกมนตร์เสริมพลังให้กองที่กำลังพุ่งเข้าไป
        const ei = s.skills.findIndex((k) => k.type === "enchant");
        if (ei >= 0) s.cds[ei] = Math.min(s.cds[ei], 0.4);
        this.sqQ.push({ t: 0.7, f: s, text: pick(["เสริมพลังให้เอง!", "มนตร์มาแล้ว!", "ไปเลย ข้าหนุนหลัง!"]) });
      }
      this.events.push({ type: "squadCall", x: c.x, y: c.y, tx: tgt.x, ty: tgt.y, to: near.map((v) => ({ x: v.x, y: v.y })) });
      if (this.sqSayCd <= 0) {
        this.sqSayCd = 1.2;
        this._say(c, pick(["เป้านั้น! บุกเลย!", "ตัวนั้นแหละ ไปเลย!", "จัดการมัน!"]), "plan");
        this.sqQ.push({ t: 0.45, f: nearestTo(near, tgt), text: pick(["ไปแล้ว!", "รับทราบ!", "ฮึ่ม!"]) });
      }
    }

    // (3) Evoker โดนบุกประชิด -> เรียกทุกตัวในกองมาล้อมเป้า (Pillager ยิง / Vindicator บุก) แล้วถอยไปร่าย
    for (const s of summoners.concat(supports)) {
      s.alertCd = Math.max(0, (s.alertCd || 0) - dt);
      if (s.alertCd > 0) continue;
      const foe = nearestTo(this._foes(s), s);
      if (!foe || Math.hypot(foe.x - s.x, foe.y - s.y) - foe.r > 200) continue;
      const helpers = mem.filter((g) => g !== s && !g.minion && g.def.squadRole !== "summoner" && g.def.squadRole !== "support");
      if (!helpers.length) continue;
      s.alertCd = 5;
      for (const g of helpers) {
        g.focus = { target: foe, t: 4, by: s };
        const i = g.skills.findIndex((k) => k.shape === "arrow");
        if (i >= 0) g.cds[i] = Math.min(g.cds[i], 0.3);
      }
      this.events.push({ type: "squadCall", x: s.x, y: s.y, tx: foe.x, ty: foe.y, to: helpers.map((g) => ({ x: g.x, y: g.y })), help: true });
      this._say(s, pick(s.def.squadRole === "support" ? ["มันมาถึงข้าแล้ว! ช่วยด้วย!", "ปกป้องผู้เสริมมนตร์ด้วย!", "ใครก็ได้ กันมันที!"] : ["มันเข้ามาแล้ว! ช่วยที!", "ปกป้องข้าด้วย!", "ล้อมมันไว้!"]), "warn");
      this.sqQ.push({ t: 0.5, f: nearestTo(helpers, s), text: pick(["มาแล้ว!", "รับทราบ!", "ฮึ่ม!"]) });
    }

    // (2) Vindicator โดนตี -> ขอความช่วยเหลือ
    for (const v of rushers) {
      if (v.sqHp === undefined) v.sqHp = v.hp;
      const lost = v.sqHp - v.hp;
      v.sqHp = v.hp;
      v.helpCd = Math.max(0, (v.helpCd || 0) - dt);
      if (lost <= 0 || v.helpCd > 0 || !callers.length) continue;
      const foe = nearestTo(this._foes(v), v);
      if (!foe) continue;
      v.helpCd = 3.5;
      for (const c of callers) {
        c.focus = { target: foe, t: 4, by: v };
        const i = c.skills.findIndex((k) => k.shape === "arrow");
        if (i >= 0) c.cds[i] = Math.min(c.cds[i], 0.3);
      }
      this.events.push({ type: "squadCall", x: v.x, y: v.y, tx: foe.x, ty: foe.y, to: callers.map((c) => ({ x: c.x, y: c.y })), help: true });
      if (this.sqSayCd <= 0) {
        this.sqSayCd = 1.2;
        this._say(v, pick(["ช่วยด้วย!", "โดนแล้ว ยิงให้ที!", "คนนี้แหละ!"]), "warn");
        this.sqQ.push({ t: 0.45, f: nearestTo(callers, v), text: pick(["ยิงให้!", "รับทราบ!", "เล็งแล้ว!"]) });
      }
    }
  }

  _teamwork(dt) {
    for (const f of this.fighters) {
      if (!f.def.teamwork || f.hp <= 0) continue;
      f.warnCd = Math.max(0, (f.warnCd || 0) - dt);
      f.sayCd = Math.max(0, (f.sayCd || 0) - dt);
      if (f.chem) { f.chemT -= dt; if (f.chemT <= 0) { f.chem--; f.chemT = 4; } }
      if (f.ackT > 0) { f.ackT -= dt; if (f.ackT <= 0 && f.ackText) { this._say(f, f.ackText, "ack"); f.ackText = null; } }
      const mate = this._mateOf(f);
      if (!mate) { f.yield = false; continue; }
      this._roles(f, mate, dt);
      // เพื่อนที่ถูกเตือน: หลบหลังหน่วงตอบสนองสั้นๆ
      if (f.dodgeQ) {
        const q = f.dodgeQ;
        q.t -= dt;
        if (q.t <= 0) {
          f.dodgeQ = null;
          if (f.stun <= 0 && !f.freezeT) {
            this._knock(f, q.nx, q.ny, q.power);
            if (q.kind === "d") q.ref.hit = true; else this._markEvaded(q.ref, f);
            this.events.push({ type: "teamDodge", x: f.x, y: f.y });
            this._say(f, "ขอบใจ!", "ack");
            this._chemUp(f, q.by);
          }
        }
        continue;
      }
      // เตือนเพื่อนที่กำลังจะโดน
      if (f.warnCd > 0 || f.stun > 0 || mate.dodgeQ || mate.stun > 0) continue;
      const th = this._allyThreat(mate);
      if (!th) continue;
      f.warnCd = 2;
      let nx = -th.dy, ny = th.dx;
      const rx = mate.x - th.ox, ry = mate.y - th.oy;
      let sign = (-th.dy * rx + th.dx * ry) >= 0 ? 1 : -1; // หนีออกจากแนวท่าไปทางที่เพื่อนยืนอยู่
      const room = (sg) => { const px = mate.x + nx * sg * 120, py = mate.y + ny * sg * 120; return Math.min(px, this.w - px, py, this.h - py); };
      if (room(sign) < mate.r * 2.2 && room(-sign) > room(sign)) sign = -sign;
      mate.dodgeQ = { t: 0.15, nx: nx * sign, ny: ny * sign, power: 560, kind: th.kind, ref: th.ref, by: f };
      this._say(f, "หลบ!", "warn");
      this.events.push({ type: "warn", x: f.x, y: f.y, tx: mate.x, ty: mate.y });
    }
  }

  // เพื่อนร่วมทีมที่ส่งบอลให้ f ได้เมื่อ f ขอ (ks.passOnRequest มีชื่อ f)
  _ballPasser(f) {
    return this.fighters.find((g) => g !== f && g.team === f.team && g.hp > 0 && !(g.def.staminaMax && g.exhausted) && g.skills.some((k) => k.type === "ballkick" && k.passOnRequest && k.passOnRequest.includes(f.def.name))) || null;
  }

  _chaseBall(f, ks, dt, c) {
    const b = this.balls[0];
    if (!b) return "none";
    const volley = this._volleyable(f, b, ks);
    if (b.hot && !volley) return "none";
    // เข้าไปหาบอลแบบคำนวณช่องว่าง (Hiori): ถ้าทางไปบอลเสี่ยงโดนท่าศัตรู ไม่วิ่งตรงเข้าไป
    // รอช่องว่างโดยถอยห่างจากศัตรู และขอให้เพื่อนร่วมทีมส่งบอลมาให้ (ถ้ามี) รอได้สูงสุด waitMax วินาที หมดเวลาก็ตัดสินใจเข้าไปเตะ
    if (ks.safeApproach && c && !volley && Math.hypot(b.x - f.x, b.y - f.y) > f.r + b.r + 6 && !this._routeSafe(f, ks)) {
      c.waitT = (c.waitT || 0) + dt;
      const passer = this._ballPasser(f);
      if (c.waitT < (ks.waitMax || 2.4) * (passer ? 1.3 : 1)) {
        if (passer) f.wantPass = 0.4;
        let near = null, nd = 1e9;
        for (const e of this._foes(f)) { const dd = Math.hypot(e.x - f.x, e.y - f.y); if (e.hp > 0 && dd < nd) { nd = dd; near = e; } }
        if (near) this._steer(f, { x: 2 * f.x - near.x, y: 2 * f.y - near.y }, 8 * dt); // ถอยห่างจากศัตรู
        f.dashTimer = 0;
        return "wait";
      }
    }
    this._steer(f, b, 14 * dt);
    f.dashTimer = 0.2;
    f.dashMult = ks.chaseSpeed || 2.4;
    // วอลเลย์: บอลพุ่งมาเร็ว ระยะเตะกว้างกว่าปกติ (บอลต้องผ่านวงนี้ก่อนจะชนตัว)
    return Math.hypot(b.x - f.x, b.y - f.y) <= f.r + b.r + (volley ? 30 : 6) ? "reach" : "chase";
  }

  // เพื่อนร่วมทีมที่ ks.passTo (รายชื่อ def.name) ที่ยังรับบอลได้ (ยังไม่ตาย ไม่หมดแรง)
  // ks.passTo = ส่งให้เสมอ / ks.passOnRequest = ส่งให้เมื่อเพื่อนขอบอล (g.wantPass) ไม่ส่งกลับให้คนที่เพิ่งส่งมา (except)
  _passMate(f, ks, except) {
    if (!ks.passTo && !ks.passOnRequest) return null;
    // passTo ส่งให้เสมอ (ส่งกลับให้คนที่เพิ่งส่งมาได้ = จังหวะ 1-2) / passOnRequest ส่งให้เมื่อขอ แต่ไม่ส่งกลับให้คนที่เพิ่งส่งมา (กันส่งเล่นกันไม่จบ)
    return this.fighters.find((g) => g !== f && g.team === f.team && g.hp > 0 && !(g.def.staminaMax && g.exhausted)
      && ((ks.passTo && ks.passTo.includes(g.def.name)) || (ks.passOnRequest && g !== except && ks.passOnRequest.includes(g.def.name) && g.wantPass > 0))) || null;
  }

  // ---------- เล็งโดยคำนึงถึงกำแพงแมพ ----------
  // จำลองลูกที่เตะออกไปทางมุม ang: เด้งกำแพงแมพ/ขอบสนามได้ไม่เกิน maxB ครั้ง แล้วดูว่าโดนเป้าหมายไหม -> {hit, bounces, len}
  _simShot(x, y, ang, target, rad, maxB) {
    let dx = Math.cos(ang), dy = Math.sin(ang), bounces = 0, len = 0;
    const W = this.w, H = this.h, hitR = target.r + rad * 0.5;
    for (let s = 0; s < 360; s++) {
      x += dx * 8; y += dy * 8; len += 8;
      if (Math.hypot(x - target.x, y - target.y) <= hitR) return { hit: true, bounces, len };
      let b = false;
      if (x < rad) { x = rad; dx = Math.abs(dx); b = true; } else if (x > W - rad) { x = W - rad; dx = -Math.abs(dx); b = true; }
      if (y < rad) { y = rad; dy = Math.abs(dy); b = true; } else if (y > H - rad) { y = H - rad; dy = -Math.abs(dy); b = true; }
      if (this.map && this._pointInWall(x, y, rad)) { // ชนกำแพงแมพ: ถอยกลับครึ่งก้าวแล้วสะท้อนตามแกนที่ชน
        x -= dx * 8; y -= dy * 8;
        if (this._pointInWall(x + dx * 8, y, rad)) dx = -dx;
        if (this._pointInWall(x, y + dy * 8, rad)) dy = -dy;
        if (this._pointInWall(x + dx * 8, y + dy * 8, rad)) { dx = -dx; dy = -dy; }
        b = true;
      }
      if (b && ++bounces > maxB) return { hit: false, bounces, len };
    }
    return { hit: false, bounces, len };
  }

  // มุมเตะที่ไม่ใส่กำแพง: ถ้ามุม ang (ที่เล็งไว้) ถึงเป้าได้อยู่แล้วก็ใช้เลย ไม่งั้นสแกนหามุมที่เด้งกำแพงแล้วถึงเป้า (เด้งน้อยที่สุด/สั้นที่สุด)
  // ไม่มีเลย = เตะไปทางจุดผ่านทางที่ _navPoint คำนวณ (อ้อมกำแพง) ไม่เตะใส่กำแพงตรงๆ
  _wallSafeAngle(b, target, ang, maxB) {
    if (!this.map) return ang;
    const rad = b.r;
    if (this.map && this.map.walls && this._simShot(b.x, b.y, ang, target, rad, maxB).hit) return ang;
    let best = null;
    for (let k = 0; k < 180; k++) {
      const a = (k / 180) * Math.PI * 2;
      const r = this._simShot(b.x, b.y, a, target, rad, maxB);
      if (!r.hit) continue;
      const sc = r.bounces * 1000 + r.len;
      if (!best || sc < best.sc) best = { a, sc };
    }
    if (best) return best.a;
    const np = this._navPoint(b, { x: target.x, y: target.y });
    return Math.atan2(np.y - b.y, np.x - b.x);
  }

  _kickBall(f, enemy, ks, speedMult, dmgMult, knockMult, meta) {
    const b = this.balls[0];
    if (!b) return;
    const cameFrom = b.passFrom; // คนที่ส่งบอลลูกนี้มาให้เรา (ถ้ามี)
    f.wantPass = 0; // ได้บอลแล้ว ไม่ต้องขออีก
    // เตะบอลที่เพื่อนส่งมาให้ (Hiori -> Isagi): ฟื้นพลังงาน (สตามินา)
    if (b.passFrom && b.passFrom.team === f.team && b.passFrom !== f) {
      if (f.def.staminaMax) {
        const gain = b.passRestore || 40;
        f.stamina = Math.min(f.def.staminaMax, f.stamina + gain);
        this.events.push({ type: "passRestore", x: f.x, y: f.y, gain });
      }
      if (f.def.teamwork) { this._say(f, "ยิงต่อ!", "plan"); this._chemUp(f, b.passFrom); }
    }
    b.passFrom = null;
    b.pass = false;
    // มีเพื่อนที่รับบอลได้ (Hiori อยู่ทีมเดียวกับ Isagi): ส่งบอลตรงให้เพื่อนแทนการเตะใส่ศัตรู
    const mate = this._passMate(f, ks, cameFrom);
    if (mate) {
      const psp = ks.passSpeed || 640;
      const pa = this._leadPoint(b, mate, psp);
      const pang = this._wallSafeAngle(b, mate, Math.atan2(pa.y - b.y, pa.x - b.x), 2); // ส่งบอลไม่ใส่กำแพง
      b.vx = Math.cos(pang) * psp;
      b.vy = Math.sin(pang) * psp;
      b.hot = true;
      b.pass = true;
      b.passTo = mate;
      b.passFrom = f;
      b.passRestore = ks.passRestore || 40;
      b.owner = f;
      b.meta = false;
      b.damage = 0;
      b.knock = 0;
      b.evadedBy = null;
      b.reflectCd = 0.2;
      this.events.push({ type: "kick", x: b.x, y: b.y, meta: false, volley: false, speed: Math.round(psp), pass: true });
      if (f.def.teamwork) { this._say(f, "ส่งให้" + mate.def.name + "!", "plan"); this._ackLater(mate, "รับแล้ว!", 0.3); }
      return;
    }
    // วอลเลย์: บอลที่มีแรงอยู่แล้ว (ความเร็วเดิมถึงเกณฑ์) เตะซ้ำจะ "ซ้อนแรง" -> เร็วกว่า เจ็บกว่า ผลักแรงกว่า
    const inSp = Math.hypot(b.vx, b.vy);
    const volley = inSp >= (ks.volleySpeed || 260);
    let speed = (ks.kickSpeed || 640) * speedMult;
    if (volley) {
      speed = Math.min(ks.volleyMaxSpeed || 1900, (speed + inSp * (ks.volleyAbsorb !== undefined ? ks.volleyAbsorb : 0.6)) * (ks.volleySpeedMult || 1.3));
      dmgMult *= ks.volleyDamageMult || 1.6;
      knockMult *= ks.volleyKnockMult || 1.4;
    }
    const fat = this._fatigue(f);
    if (fat > 0) { // เหนื่อย: เตะเบาลง เร็วลดลง
      speed *= 1 - (f.def.tiredKick !== undefined ? f.def.tiredKick : 0.3) * fat;
      dmgMult *= 1 - 0.35 * fat;
    }
    const kcost = (meta ? (ks.metaKickStamina !== undefined ? ks.metaKickStamina : 5) : 0) + (volley ? (ks.volleyStamina !== undefined ? ks.volleyStamina : 10) : 0);
    if (kcost) this._spendStamina(f, kcost);
    const aim = this._leadPoint(b, enemy, speed);
    let ang = Math.atan2(aim.y - b.y, aim.x - b.x);
    if (ks.bank) { // เตะชิ่งกำแพง (Hiori): เล็งให้บอลหลักเด้งกำแพงก่อนโดนศัตรู
      const ba = this._bankAim(b, enemy, ks.bank, b.r);
      if (ba !== null) ang = ba;
    }
    ang = this._wallSafeAngle(b, enemy, ang, ks.bank ? 3 : 2); // มีกำแพงขวาง: เตะชิ่งกำแพงให้ถึงศัตรู หรือเตะอ้อม ไม่เตะใส่กำแพงตรงๆ
    b.vx = Math.cos(ang) * speed;
    b.vy = Math.sin(ang) * speed;
    b.hot = true;
    b.owner = f;
    b.meta = meta;
    b.damage = Math.round((ks.damage || 12) * dmgMult);
    b.knock = (ks.knockback || 0) * knockMult;
    b.evadedBy = null;
    b.reflectCd = 0.2;
    this.events.push({ type: "kick", x: b.x, y: b.y, meta, volley, speed: Math.round(speed) });
  }

  // สะท้อนบอลของศัตรู: เจ้าของบอลเปลี่ยนเป็นคนปัด ส่งไปทาง (tx,ty) เร็วอย่างน้อย minSpeed
  _reflectBall(b, by, tx, ty, minSpeed) {
    if (b.reflectCd > 0) return;
    const sp = Math.max(minSpeed, Math.hypot(b.vx, b.vy));
    const ang = Math.atan2(ty - b.y, tx - b.x);
    b.vx = Math.cos(ang) * sp;
    b.vy = Math.sin(ang) * sp;
    b.owner = by;
    b.hot = true;
    b.evadedBy = null;
    b.reflectCd = 0.3;
    this.events.push({ type: "reflect", x: b.x, y: b.y });
  }

  // บอลชนกำแพงสี่เหลี่ยมของแมพ: ดันออกแล้วสะท้อนตามแนวผนัง (เหมือนเด้งขอบสนาม) บอลที่เตะอยู่ยังเป็นลูกอันตรายต่อ
  _ballWallBounce(b) {
    for (let it = 0; it < 3; it++) {
      let hit = false;
      for (const wl of this.map.walls) {
        const cx = Math.max(wl.x, Math.min(wl.x + wl.w, b.x));
        const cy = Math.max(wl.y, Math.min(wl.y + wl.h, b.y));
        const dx = b.x - cx, dy = b.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 >= b.r * b.r) continue;
        let nx, ny, pen;
        if (d2 > 1e-6) { const d = Math.sqrt(d2); nx = dx / d; ny = dy / d; pen = b.r - d; }
        else { // จุดศูนย์กลางอยู่ในกำแพง: ดันออกทางด้านที่ใกล้สุด
          const l = b.x - wl.x, r = wl.x + wl.w - b.x, t = b.y - wl.y, bt = wl.y + wl.h - b.y, m = Math.min(l, r, t, bt);
          if (m === l) { nx = -1; ny = 0; pen = l + b.r; } else if (m === r) { nx = 1; ny = 0; pen = r + b.r; }
          else if (m === t) { nx = 0; ny = -1; pen = t + b.r; } else { nx = 0; ny = 1; pen = bt + b.r; }
        }
        b.x += nx * pen; b.y += ny * pen;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) { b.vx -= 1.92 * vn * nx; b.vy -= 1.92 * vn * ny; } // สะท้อน เสียพลังงาน 8% เท่าขอบสนาม
        if (b.hot && vn < -120) this.events.push({ type: "bounce", x: b.x - nx * b.r, y: b.y - ny * b.r });
        hit = true;
      }
      if (!hit) break;
    }
  }

  // ---------- โล่ / ทุ่นระเบิด / ลูกระเบิด (Shielder, Bomber) ----------
  // โล่: กระสุนศัตรูที่เข้ามาในมุมโล่หน้าตัว (ระยะ shieldDist จากขอบตัว) แตกทันที ยกเว้นกระสุนปัดไม่ได้ (indestructible) และลูกลอยสูง (lob/hoop)
  _updateShields() {
    for (const f of this.fighters) {
      if (!(f.shieldT > 0) || f.hp <= 0) continue;
      const R = f.r + (f.shieldDist || 34);
      for (const p of this.projectiles) {
        if (p.owner.team === f.team || p.dead || p.indestructible || p.hoop || p.lob) continue;
        const dx = p.x - f.x, dy = p.y - f.y;
        if (Math.hypot(dx, dy) > R + p.r) continue;
        let da = Math.abs(Math.atan2(dy, dx) - f.shieldAng);
        if (da > Math.PI) da = Math.PI * 2 - da;
        if (da > f.shieldArc / 2) continue;
        p.dead = true;
        this.events.push({ type: "block", x: p.x, y: p.y });
      }
    }
  }

  _layMine(f, enemy, sk) {
    this.mines.push({
      owner: f, x: f.x, y: f.y, t: 0, arm: sk.arm !== undefined ? sk.arm : 0.9, r: sk.triggerR || 62, blast: sk.radius || 125,
      damage: this._out(f, sk.damage * this._dmgMult(f, enemy)), knockback: sk.knockback || 400, life: sk.life || 25, dead: false,
    });
    this.events.push({ type: "minePlant", x: f.x, y: f.y });
  }

  _blastAt(owner, x, y, R, damage, knockback) {
    this.events.push({ type: "explosion", x, y, r: R });
    for (const t of this._foes(owner)) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (t.hp <= 0 || t === this.eraser || d > R + t.r * 0.6) continue;
      const k = 1 - Math.min(1, Math.max(0, d - t.r) / (R + t.r)) * 0.5; // ขอบวงเหลือ 50%
      this._damage(t, Math.max(1, Math.round(damage * k)), x, y, true);
      this._knock(t, t.x - x, t.y - y, knockback * k);
      if (t.hp <= 0) this._noteKill(owner);
    }
  }

  _updateMines(dt) {
    if (!this.mines.length) return;
    for (const m of this.mines) {
      m.t += dt;
      if (m.t >= m.life) { m.dead = true; continue; }
      if (m.t < m.arm) continue; // ยังไม่ติดตั้งเสร็จ
      if (!this._foes(m.owner).some((g) => g.hp > 0 && g !== this.eraser && Math.hypot(g.x - m.x, g.y - m.y) <= m.r + g.r * 0.5)) continue;
      m.dead = true;
      this._blastAt(m.owner, m.x, m.y, m.blast, m.damage, m.knockback);
    }
    this.mines = this.mines.filter((m) => !m.dead);
  }

  _grenadeBlast(p) {
    this._blastAt(p.owner, p.x, p.y, p.splashR || 100, p.damage, p.knockback || 350);
  }

  _updateBalls(dt) {
    for (const b of this.balls) {
      if (!isFinite(b.x + b.y + b.vx + b.vy)) { // กันบั๊กเผื่อไว้: ค่าบอลเพี้ยน -> วางกลับกลางสนามเป็นบอลเปล่า
        b.x = this.w / 2; b.y = this.h / 2; b.vx = b.vy = 0; b.hot = false; b.owner = null; b.meta = false;
      }
      const d = dt * this._timeScale(b.x, b.y, b.owner);
      b.reflectCd = Math.max(0, b.reflectCd - dt);
      const sp = Math.hypot(b.vx, b.vy);
      b.rot += ((sp * d) / b.r) * (b.vx >= 0 ? 1 : -1);
      // ขยับเป็นก้าวเล็กๆ (ไม่เกินครึ่งรัศมีบอล) กันบอลเร็วๆ พุ่งทะลุกำแพงบาง แล้วเช็คกำแพงทุกก้าว
      const steps = this.map ? Math.max(1, Math.ceil((sp * d) / (b.r * 0.5))) : 1;
      for (let si = 0; si < steps; si++) {
        b.x += (b.vx * d) / steps;
        b.y += (b.vy * d) / steps;
        // เด้งกำแพงขอบสนาม
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.92; }
        if (b.x > this.w - b.r) { b.x = this.w - b.r; b.vx = -Math.abs(b.vx) * 0.92; }
        if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * 0.92; }
        if (b.y > this.h - b.r) { b.y = this.h - b.r; b.vy = -Math.abs(b.vy) * 0.92; }
        if (this.map) this._ballWallBounce(b); // กำแพงในแมพ (ป้อม Raid): บอลต้องเด้งออก ไม่ทะลุ
      }
      // ลูกที่เตะแล้วค่อยๆ ช้าลง บอลเปล่าหยุดเร็ว
      const drag = Math.exp(-(b.hot ? 0.2 : 1.3) * d);
      b.vx *= drag;
      b.vy *= drag;
      if (b.hot && Math.hypot(b.vx, b.vy) < 170) { b.hot = false; b.pass = false; b.owner = null; b.meta = false; b.evadedBy = null; }

      for (const f of this.fighters) {
        if (f.hp <= 0) continue;
        const dx = b.x - f.x;
        const dy = b.y - f.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        if (dist >= f.r + b.r) continue;
        const nx = dx / dist;
        const ny = dy / dist;
        if (b.hot && b.pass && f === b.passTo) { // ส่งถึงมือเพื่อน: หยุดบอลไว้ที่เท้า แล้วให้เตะต่อทันที
          b.hot = false; b.pass = false; b.owner = null; b.vx = 0; b.vy = 0;
          b.x = f.x + nx * (f.r + b.r);
          b.y = f.y + ny * (f.r + b.r);
          for (let i = 0; i < f.skills.length; i++) if (f.skills[i].type === "ballkick") f.cds[i] = 0;
          f.gcd = 0;
          this.events.push({ type: "passReceive", x: f.x, y: f.y });
          continue;
        }
        if (b.hot) {
          if (b.owner.team === f.team || this._evaded(b, f) || f === this.eraser) continue; // ทีมเดียวกับเจ้าของบอล/หลบไปแล้ว/อยู่นอกความจริง: ทะลุผ่าน
          if (b.pass) b.passFrom = null; // ศัตรูตัดบอลที่ส่งกัน: ไม่มีดาเมจ และไม่ได้ฟื้นพลังงาน
          else {
            this._damage(f, this._out(b.owner, b.damage), b.x - nx * b.r, b.y - ny * b.r);
            this._knock(f, b.vx, b.vy, b.knock);
          }
          b.pass = false;
          // บอลกระดอนออกจากตัวแล้วกลายเป็นบอลเปล่า
          const dot = b.vx * nx + b.vy * ny;
          b.vx = (b.vx - 2 * dot * nx) * 0.35;
          b.vy = (b.vy - 2 * dot * ny) * 0.35;
          b.x = f.x + nx * (f.r + b.r + 2);
          b.y = f.y + ny * (f.r + b.r + 2);
          b.hot = false;
          b.owner = null;
          b.meta = false;
          b.evadedBy = null;
        } else {
          // บอลเปล่า: ใครชนก็ดันบอลไป (ไม่มีดาเมจ) ศัตรูมาแย่งบอลที่เพื่อนส่งให้ = ไม่ได้ฟื้นพลังงาน
          if (b.passFrom && f.team !== b.passFrom.team) b.passFrom = null;
          b.x = f.x + nx * (f.r + b.r);
          b.y = f.y + ny * (f.r + b.r);
          const fs = Math.hypot(f.vx + f.knockX, f.vy + f.knockY);
          const push = Math.max(fs * 1.1, 150);
          b.vx = nx * push;
          b.vy = ny * push;
        }
      }
    }
  }

  // ---------- Meta Vision (Isagi) ----------
  // ทุกก้าว: จำลองอนาคต lookahead วินาที ถ้ากระสุน/คลื่น/การพุ่งของศัตรูจะโดนตัว ก็สไลด์หลบแล้วทำให้ท่านั้นพลาดเป้า
  // (เก็บจำนวนครั้งที่หลบใน c.dodges และพักสั้นๆ ระหว่างหลบ ถ้าท่ามาถี่เกินไปก็อาจโดนบ้าง)
  // ---------- สตามินา (Isagi) ----------
  // 0 = ไม่เหนื่อย ... 1 = เหนื่อยสุด (เริ่มเหนื่อยเมื่อสตามินาต่ำกว่า tiredBelow ของตัวละคร) หมดแรงนับเป็นอย่างน้อย 0.6
  _fatigue(f) {
    const d = f.def;
    if (!d.staminaMax) return 0;
    const fr = f.stamina / d.staminaMax;
    const tb = d.tiredBelow || 0.35;
    return Math.max(fr >= tb ? 0 : (tb - fr) / tb, f.exhausted ? 0.6 : 0);
  }

  _moveFatigue(f) {
    if (!f.def.staminaMax) return 1;
    return (1 - (f.def.tiredSlow !== undefined ? f.def.tiredSlow : 0.35) * this._fatigue(f)) * (f.exhausted ? 0.7 : 1);
  }

  _spendStamina(f, amount) {
    const d = f.def;
    if (!d.staminaMax || amount <= 0) return;
    f.stamina = Math.max(0, f.stamina - amount);
    f.staminaDelay = d.staminaRegenDelay !== undefined ? d.staminaRegenDelay : 1.2;
    if (f.stamina <= 0 && !f.exhausted) {
      f.exhausted = true;
      this.events.push({ type: "exhausted", x: f.x, y: f.y });
    } else if (!f.tiredShown && this._fatigue(f) > 0) {
      f.tiredShown = true;
      this.events.push({ type: "tired", x: f.x, y: f.y });
    }
  }

  _updateStamina(f, dt) {
    const d = f.def;
    f.staminaDelay = Math.max(0, f.staminaDelay - dt);
    if (f.staminaDelay <= 0) {
      // กำลังร่ายสกิลอยู่ฟื้นช้ากว่า (หอบ) ตอนหมดแรงนั่งพักฟื้นเร็วขึ้นนิดหน่อย
      const rate = (d.staminaRegen || 8) * (f.cast ? 0.5 : 1) * (f.exhausted ? 1.2 : 1);
      f.stamina = Math.min(d.staminaMax, f.stamina + rate * dt);
    }
    if (f.exhausted && f.stamina >= d.staminaMax * (d.exhaustRecover || 0.4)) {
      f.exhausted = false;
      this.events.push({ type: "staminaRecover", x: f.x, y: f.y });
    }
    if (f.tiredShown && this._fatigue(f) <= 0) f.tiredShown = false;
  }

  _metaMem(f) {
    if (!f.metaMem) f.metaMem = { level: 0, seen: {} };
    return f.metaMem;
  }

  _metaVision(f, enemy, sk, c, dt) {
    c.dodgeCd = Math.max(0, (c.dodgeCd || 0) - dt);
    c.threats = []; // ให้ตัววาดเอาไปวาดเส้น "อนาคตที่เห็น"
    // ระหว่าง Meta Vision ยังพุ่งเตะบอลได้ต่อเนื่อง และเตะแรงกว่าปกติ
    const ks = f.skills.find((k) => k.type === "ballkick");
    c.kickFlash = Math.max(0, (c.kickFlash || 0) - dt);
    f.frame = c.kickFlash > 0 ? "kick" : sk.frame || "idle";
    if (ks && f.kickCd <= 0 && !f.exhausted && !f.yield) {
      const st = this._chaseBall(f, ks, dt);
      if (st === "reach") {
        this._kickBall(f, enemy, ks, sk.kickSpeedMult || 1.5, sk.kickDamageMult || 1.8, sk.kickKnockMult || 1.6, true);
        f.kickCd = (sk.kickCd !== undefined ? sk.kickCd : 1) * (1 - (sk.adaptKick !== undefined ? sk.adaptKick : 0.4) * Math.min(1, this._metaMem(f).level / (sk.adaptMax || 10)));
        c.kickFlash = 0.25;
        f.dashTimer = 0;
      }
    }
    // ความจำการวิเคราะห์ (อยู่ตลอดการต่อสู้): ยิ่งอ่านท่าศัตรูได้มาก ad ยิ่งเข้าใกล้ 1 -> มองไกลขึ้น หลบถี่ขึ้น สไลด์ไกลขึ้น สวนเตะไวขึ้น
    const mem = this._metaMem(f);
    mem.cd = Math.max(0, (mem.cd || 0) - dt); // คูลดาวน์ระหว่างการปรับตัว (นับลงเรื่อยๆ)
    const adaptMax = sk.adaptMax || 10;
    const ad = Math.min(1, mem.level / adaptMax);
    const look = (sk.lookahead || 0.9) * (1 + (sk.adaptLook !== undefined ? sk.adaptLook : 0.5) * ad);
    const maxD = (sk.maxDodges !== undefined ? sk.maxDodges : 5) + Math.floor(ad * (sk.adaptDodges !== undefined ? sk.adaptDodges : 4));
    const threats = [];

    // กระสุนศัตรู: หาจุดที่เข้าใกล้ตัวมากที่สุดบนเส้นทางตรง
    for (const p of this.projectiles) {
      if (p.owner.team === f.team || p.dead || p.hoop || this._evaded(p, f)) continue;
      const ps = this._timeScale(p.x, p.y, p.owner);
      const sp = p.speed * ps;
      if (sp <= 0) continue;
      const rx = f.x - p.bx;
      const ry = f.y - p.by;
      const tc = (rx * p.dx + ry * p.dy) / sp; // เวลาที่เข้าใกล้ที่สุด
      if (tc < 0 || tc > look) continue;
      const cx = p.bx + p.dx * sp * tc - f.x;
      const cy = p.by + p.dy * sp * tc - f.y;
      if (Math.hypot(cx, cy) > f.r + p.r + (p.wobble || 0) + 10) continue;
      threats.push({ kind: "p", own: p.owner, label: p.skName || "กระสุน", ref: p, t: tc, dx: p.dx, dy: p.dy, side: p.dx * (f.y - p.by) - p.dy * (f.x - p.bx) });
      c.threats.push({ x: p.x, y: p.y, ex: p.bx + p.dx * sp * Math.min(look, tc + 0.15), ey: p.by + p.dy * sp * Math.min(look, tc + 0.15) });
    }
    // บอลที่ศัตรูเตะ/สะท้อนมา
    for (const b of this.balls) {
      if (!b.hot || b.owner.team === f.team || this._evaded(b, f)) continue;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp < 1) continue;
      if (ks && f.kickCd <= 0 && !f.exhausted && this._volleyable(f, b, ks)) continue; // พร้อมเตะ: จะวอลเลย์สวนแทนการหลบ
      const bdx = b.vx / sp;
      const bdy = b.vy / sp;
      const tc = ((f.x - b.x) * bdx + (f.y - b.y) * bdy) / sp;
      if (tc < 0 || tc > look) continue;
      const cx = b.x + bdx * sp * tc - f.x;
      const cy = b.y + bdy * sp * tc - f.y;
      if (Math.hypot(cx, cy) > f.r + b.r + 10) continue;
      threats.push({ kind: "b", own: b.owner, label: "บอลเตะ", ref: b, t: tc, dx: bdx, dy: bdy, side: bdx * (f.y - b.y) - bdy * (f.x - b.x) });
      c.threats.push({ x: b.x, y: b.y, ex: b.x + bdx * sp * Math.min(look, tc + 0.15), ey: b.y + bdy * sp * Math.min(look, tc + 0.15) });
    }
    // คลื่นเสียงของศัตรู: จะแผ่มาถึงตัวภายใน lookahead และตัวอยู่ในส่วนโค้ง
    for (const w of this.waves) {
      if (w.owner.team === f.team || w.hits.includes(f) || this._evaded(w, f)) continue;
      const dx = f.x - w.x;
      const dy = f.y - w.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      let da = Math.atan2(dy, dx) - w.ang;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      const slack = Math.asin(Math.min(1, f.r / dist));
      if (Math.abs(da) > w.halfArc + slack) continue;
      const tt = Math.max(0, (dist - f.r - w.r) / w.speed);
      if (tt > look || dist - f.r > w.maxR) continue;
      threats.push({ kind: "w", own: w.owner, label: w.skName || "คลื่น", ref: w, t: tt, dx: Math.cos(w.ang), dy: Math.sin(w.ang), side: da >= 0 ? 1 : -1 });
      c.threats.push({ x: w.x + Math.cos(w.ang) * w.r, y: w.y + Math.sin(w.ang) * w.r, ex: f.x, ey: f.y });
    }
    // ศัตรูกำลังง้างฟัน (slash) ที่ฟันถึงตัวเรา: เห็นอนาคตว่าจะโดนฟันภายใน lookahead
    for (const enemy of this._foes(f)) {
      const ec = enemy.cast;
      if (!ec || ec.sk.type !== "slash" || ec.fired || this._evaded(ec, f)) continue;
      const tt = Math.max(0, (ec.sk.fireDelay || 0) - ec.t);
      const dx = f.x - enemy.x;
      const dy = f.y - enemy.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      if (tt > look || dist - f.r > (ec.sk.reach || 100) + (ec.sk.step || 0) * tt) continue;
      threats.push({ kind: "s", own: enemy, label: ec.sk.name || "ฟัน", ref: ec, t: tt, dx: dx / dist, dy: dy / dist, side: 1 });
      c.threats.push({ x: enemy.x, y: enemy.y, ex: f.x, ey: f.y });
    }
    // ศัตรูกำลังพุ่งชน: ยังไม่ชนและกำลังพุ่งมาทางนี้
    for (const enemy of this._foes(f)) {
    const ec = enemy.cast;
    if (ec && ec.sk.type === "dash" && !ec.hit && enemy.dashTimer > 0) {
      const dx = f.x - enemy.x;
      const dy = f.y - enemy.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const sp = Math.hypot(enemy.vx, enemy.vy) || 1;
      const closing = (enemy.vx * dx + enemy.vy * dy) / (sp * dist); // 1 = พุ่งตรงมาที่เรา
      if (closing > 0.6 && (dist - f.r - enemy.r) / sp <= look) {
        threats.push({ kind: "d", own: enemy, label: ec.sk.name || "พุ่งชน", ref: ec, t: (dist - f.r - enemy.r) / sp, dx: enemy.vx / sp, dy: enemy.vy / sp, side: (enemy.vx / sp) * dy - (enemy.vy / sp) * dx });
        c.threats.push({ x: enemy.x, y: enemy.y, ex: f.x, ey: f.y });
      }
    }
    }

    if (!threats.length || c.dodgeCd > 0 || c.dodges >= maxD) return;
    // หลบต้องใช้แรง (ปรับตัวได้มาก = ประหยัดแรงขึ้น) ถ้าแรงไม่พอ/หมดแรง = หลบไม่ได้
    const dodgeCost = (sk.dodgeStamina !== undefined ? sk.dodgeStamina : 6) * (1 - (sk.adaptStamina !== undefined ? sk.adaptStamina : 0.4) * ad);
    if (f.def.staminaMax && (f.exhausted || f.stamina < dodgeCost)) {
      if (!c.failShown) { c.failShown = true; this.events.push({ type: "dodgeFail", x: f.x, y: f.y }); }
      return;
    }

    // หลบ: สไลด์ตั้งฉากกับทิศที่ท่ามา เลือกฝั่งที่ไม่ชนกำแพง (ไม่ชอบฝั่งที่อยู่ติดกำแพง)
    const first = threats.reduce((a, b) => (b.t < a.t ? b : a));
    let nx = -first.dy;
    let ny = first.dx;
    let sign = first.side >= 0 ? -1 : 1; // หนีไปฝั่งตรงข้ามกับที่ท่าเฉียดมาทางนั้น
    const margin = f.r * 2.2;
    const room = (sg) => {
      const px = f.x + nx * sg * 120;
      const py = f.y + ny * sg * 120;
      return Math.min(px, this.w - px, py, this.h - py);
    };
    if (room(sign) < margin && room(-sign) > room(sign)) sign = -sign;
    nx *= sign;
    ny *= sign;
    const power = (sk.dodgePower || 620) * (1 + (sk.adaptPower !== undefined ? sk.adaptPower : 0.4) * ad) * (1 - (f.def.tiredDodge !== undefined ? f.def.tiredDodge : 0.4) * this._fatigue(f));
    this._knock(f, nx, ny, power);
    // ท่าทั้งหมดที่เห็นว่าจะโดนในช่วงเวลาใกล้กัน (ภายใน 0.35 วินาทีจากท่าแรก) ถือว่าหลบพร้อมกัน
    for (const th of threats) {
      if (th.t - first.t > 0.35) continue;
      if (th.kind === "d") th.ref.hit = true; // การพุ่งพลาดเป้า (ถือว่าใช้ไปแล้ว)
      else this._markEvaded(th.ref, f);
    }
    // วิเคราะห์ท่าที่เพิ่งหลบ: ท่าใหม่ได้ความรู้ +2 ท่าที่เคยเห็นแล้ว +1
    // ยังอยู่ในคูลดาวน์ปรับตัว (analyzeCd) = หลบได้ตามปกติแต่ยังไม่ได้ความรู้เพิ่ม
    const learned = new Set();
    const canLearn = mem.cd <= 0;
    for (const th of threats) {
      if (!canLearn || th.t - first.t > 0.35 || !th.own || !th.own.def) continue;
      const key = th.own.def.name + "|" + th.label;
      if (learned.has(key)) continue;
      learned.add(key);
      const isNew = !mem.seen[key];
      mem.seen[key] = (mem.seen[key] || 0) + 1;
      mem.level = Math.min(adaptMax, mem.level + (isNew ? 2 : 1));
      this.events.push({ type: "metaAnalyze", x: f.x, y: f.y, text: th.label, isNew, level: mem.level, max: adaptMax });
    }
    if (learned.size) {
      mem.cdMax = sk.analyzeCd !== undefined ? sk.analyzeCd : 1.5;
      mem.cd = mem.cdMax;
    }
    this._spendStamina(f, dodgeCost);
    c.dodges++;
    c.dodgeCd = (sk.dodgeCd !== undefined ? sk.dodgeCd : 0.28) * (1 - (sk.adaptCd !== undefined ? sk.adaptCd : 0.6) * ad) * (1 + 0.8 * this._fatigue(f));
    this.events.push({ type: "dodge", x: f.x, y: f.y, nx, ny, left: maxD - c.dodges });
  }

  // มุมของอาวุธอันที่ k (ถ้าไม่ได้หมุนแยกกัน อาวุธทุกอันวางห่างเท่าๆ กันรอบ weaponAng)
  _bladeAng(f, k) {
    const wp = f.weapon;
    if (wp.speeds) return k === 0 ? f.weaponAng : f.bladeAng[k];
    return f.weaponAng + (k * Math.PI * 2) / (wp.count || 1);
  }

  // อันที่ 0 กำลังแทง (สกิล plungerstab)? ถ้าใช่ อันนั้นไม่หมุนและยื่น/หดตามท่า
  _stabbing(f) {
    return !!(f.cast && f.cast.sk.type === "plungerstab");
  }

  // ความยาวอาวุธอันที่ k (อันที่ 0 ยื่น/หดตามท่าแทง)
  _bladeLen(f, k) {
    return f.weapon.length + (k === 0 && this._stabbing(f) ? f.cast.ext || 0 : 0);
  }

  // กลับทิศหมุนของอาวุธอันที่ k (ถ้าไม่ได้หมุนแยกกัน = กลับทั้งชุด)
  _flipBlade(f, k) {
    if (f.weapon.speeds && k > 0) f.bladeDir[k] *= -1; else f.weaponDir *= -1;
  }

  // หมุนอาวุธไปข้างหน้า: แบบแยก (speeds) แต่ละอันหมุนด้วยความเร็วของตัวเอง ช้า/เร็วต่างกันเหมือนเข็มนาฬิกา
  _spinBlades(f, dt, mult, near) {
    const wp = f.weapon;
    if (!wp.speeds) { f.weaponAng += f.weaponDir * wp.spinSpeed * mult * near * dt; return; }
    const stab = this._stabbing(f);
    for (let k = 0; k < wp.speeds.length; k++) {
      if (k === 0 && stab) continue; // อันช้ากำลังแทง
      const d = wp.speeds[k] * mult * near * dt;
      if (k === 0) f.weaponAng += f.weaponDir * d; else f.bladeAng[k] += f.bladeDir[k] * d;
    }
  }

  _weaponShapes(f) {
    const wp = f.weapon;
    const n = wp.count || 1; // จำนวนใบ/อันที่หมุนรอบตัว (Plungerman = 2 วางห่างกันเท่าๆ กัน)
    const s0 = f.r * (wp.startRatio || 0.5);
    const head = wp.headRadius || 0;
    const shapes = [];
    for (let k = 0; k < n; k++) {
      const s1 = f.r + this._bladeLen(f, k);
      const rodEnd = head ? s1 - head : s1;
      const ang = this._bladeAng(f, k);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      shapes.push({ x1: f.x + ca * s0, y1: f.y + sa * s0, x2: f.x + ca * rodEnd, y2: f.y + sa * rodEnd, r: (wp.width || 8) / 2 });
      if (head) {
        const hx = f.x + ca * (s1 - head);
        const hy = f.y + sa * (s1 - head);
        shapes.push({ x1: hx, y1: hy, x2: hx, y2: hy, r: head });
      }
    }
    return shapes;
  }

  // จุดที่ใกล้กันที่สุดระหว่างเส้นตรงสองเส้น (ถ้าตัดกัน ระยะ = 0)
  _segClosest(s, t) {
    const d1x = s.x2 - s.x1, d1y = s.y2 - s.y1;
    const d2x = t.x2 - t.x1, d2y = t.y2 - t.y1;
    const den = d1x * d2y - d1y * d2x;
    if (Math.abs(den) > 1e-9) {
      const u = ((t.x1 - s.x1) * d2y - (t.y1 - s.y1) * d2x) / den;
      const v = ((t.x1 - s.x1) * d1y - (t.y1 - s.y1) * d1x) / den;
      if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
        const x = s.x1 + d1x * u, y = s.y1 + d1y * u;
        return { d: 0, ax: x, ay: y, bx: x, by: y };
      }
    }
    const onSeg = (px, py, g) => {
      const gx = g.x2 - g.x1, gy = g.y2 - g.y1;
      const l2 = gx * gx + gy * gy;
      const k = l2 ? Math.max(0, Math.min(1, ((px - g.x1) * gx + (py - g.y1) * gy) / l2)) : 0;
      return { x: g.x1 + gx * k, y: g.y1 + gy * k };
    };
    let best = null;
    const tryPt = (px, py, g, swap) => {
      const q = onSeg(px, py, g);
      const d = Math.hypot(px - q.x, py - q.y);
      if (!best || d < best.d) best = swap ? { d, ax: q.x, ay: q.y, bx: px, by: py } : { d, ax: px, ay: py, bx: q.x, by: q.y };
    };
    tryPt(s.x1, s.y1, t, false); tryPt(s.x2, s.y2, t, false);
    tryPt(t.x1, t.y1, s, true); tryPt(t.x2, t.y2, s, true);
    return best;
  }

  _weaponClash(a, b) {
    if (!a.weapon || !b.weapon || a.disarmed || b.disarmed || a.tridentAway > 0 || b.tridentAway > 0) return;
    if (a === this.eraser || b === this.eraser) return; // คนที่อยู่นอกความจริง อาวุธทะลุผ่านหมด
    if (a.clashCd > 0 || b.clashCd > 0 || a.hp <= 0 || b.hp <= 0) return;
    let hit = null;
    for (const sa of this._weaponShapes(a)) {
      for (const sb of this._weaponShapes(b)) {
        const c = this._segClosest(sa, sb);
        if (c.d <= sa.r + sb.r && (!hit || c.d < hit.d)) hit = c;
      }
    }
    if (!hit) return;
    for (const f of [a, b]) {
      f.weaponDir *= -1; // หมุนกลับทิศ แล้วดีดออกจากจุดชนเล็กน้อยกันติดกัน
      f.weaponAng += f.weaponDir * 0.35;
      if (f.weapon.speeds) for (let k = 1; k < f.bladeDir.length; k++) { f.bladeDir[k] *= -1; f.bladeAng[k] += f.bladeDir[k] * 0.35; }
      f.weaponCd = Math.max(f.weaponCd, 0.15); // โดนปัดไว้ ยังฟันโดนตัวไม่ได้ครู่หนึ่ง
      if (f.bladeCd) for (let k = 1; k < f.bladeCd.length; k++) f.bladeCd[k] = Math.max(f.bladeCd[k], 0.15);
      f.clashCd = 0.45;
      if (f.cast && f.cast.hr) f.cast.hr.struck = true; // กำลังพุ่งโจมตีอยู่ -> ถูกปัด ต้องถอย
    }
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    this._knock(a, -dx, -dy, 130);
    this._knock(b, dx, dy, 130);
    this.events.push({ type: "clash", x: (hit.ax + hit.bx) / 2, y: (hit.ay + hit.by) / 2 });
  }

  // สติแตกหนักจนทิ้งอาวุธ / หยิบกลับมา
  _updateDisarm(f) {
    if (!f.weapon) return;
    if (!f.disarmed && f.mind >= MIND_DROP) {
      f.disarmed = true;
      this.events.push({ type: "dropWeapon", x: f.x, y: f.y, ang: f.weaponAng });
    } else if (f.disarmed && f.mind <= MIND_PICKUP) {
      f.disarmed = false;
      this.events.push({ type: "pickWeapon", x: f.x, y: f.y });
    }
  }

  // ตัดเวลาแบบ "ลอบแทงด้านหลัง": วนรอบศัตรูไปอยู่ด้านหลัง (ฝั่งตรงข้ามกับที่ศัตรูหันหน้า) แล้วพุ่งเข้าแทง
  // แทงสำเร็จจากด้านหลัง = ดาเมจ x damageMult และใบ้สกิลศัตรู silence วินาที (ดูที่ _updateWeapon)
  _backstabRun(f, enemy, sk, c, dt) {
    const bs = sk.backstab;
    if (!c.hr) c.hr = { phase: "retreat", t: 0, struck: false }; // เริ่มด้วยการถอยหลังออกห่างก่อน
    const s = c.hr;
    s.t += dt;
    const ex = f.x - enemy.x;
    const ey = f.y - enemy.y;
    const d = Math.hypot(ex, ey) || 0.0001;
    const ux = ex / d;
    const uy = ey / d;
    const R = bs.orbitRadius || 150;
    const backAng = enemy.facing > 0 ? Math.PI : 0; // ทิศด้านหลังศัตรู (มองจากตัวศัตรู)
    let diff = backAng - Math.atan2(ey, ex);
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const tol = bs.angleTol || 0.5;
    let dx, dy;
    if (s.phase === "retreat") {
      // ถอยหลังออกจากศัตรูให้ได้ระยะวน (หรือถอยนานเกินไปเพราะติดกำแพง) แล้วค่อยวนไปด้านหลัง
      dx = ux;
      dy = uy;
      f.dashMult = bs.retreatSpeed || 2.0;
      if (d >= R * 0.92 || s.t >= (bs.retreatMax || 0.7)) { s.phase = "circle"; s.t = 0; }
    } else if (s.phase === "circle") {
      const dir = diff >= 0 ? 1 : -1; // วนไปทางที่สั้นที่สุด
      const corr = Math.max(-1, Math.min(1, ((R - d) / R) * 2.5));
      dx = -uy * dir + ux * corr;
      dy = ux * dir + uy * corr;
      f.dashMult = bs.orbitSpeed || 1.8;
      // ถึงด้านหลังแล้ว (หรือวนนานเกินไปเพราะติดกำแพง) -> พุ่งแทง
      if (Math.abs(diff) <= tol || s.t >= (bs.circleMax || 2.6)) { s.phase = "strike"; s.t = 0; s.struck = false; f.weaponCd = 0; }
    } else {
      dx = -ux;
      dy = -uy; // พุ่งเข้าหาศัตรู
      f.dashMult = bs.strikeSpeed || 2.4;
      // แทงแล้ว/โดนปัด/พุ่งนานเกิน หรือศัตรูหมุนตัวจนหลุดจากด้านหลัง -> ถอยออกแล้ววนไปแทงใหม่
      if (s.struck || s.t >= (bs.strikeMax || 0.5) || Math.abs(diff) > tol * 2.5) { s.phase = "retreat"; s.t = 0; }
    }
    const len = Math.hypot(dx, dy) || 1;
    const sp = Math.hypot(f.vx, f.vy) || f.def.speed;
    f.vx = (dx / len) * sp;
    f.vy = (dy / len) * sp;
    f.dashTimer = 1; // ให้ _move ใช้ dashMult ที่ตั้งไว้ (ตั้งใหม่ทุกก้าว)
  }

  // เร่งเวลาแบบ "วิ่งวน-โจมตี-หลบ": วนรอบศัตรูที่ระยะ orbitRadius แล้วพุ่งเข้าฟัน จากนั้นถอยออก แล้วเริ่มวนใหม่
  // ใช้เวลาจริงนับ phase (dt คือนาฬิกาของสกิล) ส่วนความเร็วเดินจริงถูกคูณ rate อยู่แล้วในลูปหลัก
  _hitAndRun(f, enemy, sk, c, dt) {
    const hr = sk.hitAndRun;
    if (!c.hr) c.hr = { phase: "orbit", t: 0, dir: this.rng() < 0.5 ? 1 : -1, struck: false, flip: 0 };
    const s = c.hr;
    s.t += dt;
    s.flip = Math.max(0, s.flip - dt);
    const ex = f.x - enemy.x;
    const ey = f.y - enemy.y;
    const d = Math.hypot(ex, ey) || 0.0001;
    const ux = ex / d; // ทิศจากศัตรูมาหาเรา
    const uy = ey / d;
    const R = hr.orbitRadius || 170;
    let dx, dy;

    // ชนขอบสนาม: กลับทิศวน กันติดกำแพง
    const atWall = f.x <= f.r + 2 || f.x >= this.w - f.r - 2 || f.y <= f.r + 2 || f.y >= this.h - f.r - 2;
    if (atWall && s.flip <= 0) { s.dir *= -1; s.flip = 0.5; }

    if (s.phase === "orbit") {
      // เส้นสัมผัสวงกลม + ดึงเข้า/ผลักออกให้อยู่ที่รัศมี R
      const corr = Math.max(-1, Math.min(1, (R - d) / R * 2.5));
      dx = -uy * s.dir + ux * corr;
      dy = ux * s.dir + uy * corr;
      f.dashMult = hr.orbitSpeed || 1.1;
      if (s.t >= (hr.orbitTime || 0.6)) { s.phase = "strike"; s.t = 0; s.struck = false; f.weaponCd = 0; }
    } else if (s.phase === "strike") {
      dx = -ux; dy = -uy; // พุ่งเข้าหาศัตรู
      f.dashMult = hr.strikeSpeed || 1.7;
      if (s.struck || s.t >= (hr.strikeMax || 0.45)) { s.phase = "retreat"; s.t = 0; s.dir *= -1; }
    } else {
      // หลบออก: ถอยหลังพร้อมเฉไปด้านข้างเล็กน้อย
      dx = ux + -uy * s.dir * 0.6;
      dy = uy + ux * s.dir * 0.6;
      f.dashMult = hr.retreatSpeed || 1.8;
      if (s.t >= (hr.retreatTime || 0.35) && d >= R * 0.85) { s.phase = "orbit"; s.t = 0; }
      else if (s.t >= (hr.retreatTime || 0.35) * 2) { s.phase = "orbit"; s.t = 0; }
    }
    const len = Math.hypot(dx, dy) || 1;
    const sp = Math.hypot(f.vx, f.vy) || f.def.speed;
    f.vx = (dx / len) * sp;
    f.vy = (dy / len) * sp;
    f.dashTimer = 1; // ให้ _move ใช้ dashMult ที่ตั้งไว้ (ถูกตั้งใหม่ทุกก้าว)
  }

  // จบการตัดเวลา: เวลากลับมา ศัตรูจำอะไรในช่วงที่ถูกตัดไม่ได้เลย ยืนงงไปครู่หนึ่ง
  // broken = true เมื่อผู้ใช้โจมตีจนเวลากลับมาก่อนครบกำหนด (แบบ King Crimson)
  _endTimeErase(f, enemy, broken) {
    const c = f.cast;
    if (!c || c.sk.type !== "timeerase") return;
    for (const g of c.dazedList || []) {
      if (g.hp <= 0) continue;
      g.stun = Math.max(g.stun, c.sk.afterStun !== undefined ? c.sk.afterStun : 0.6);
      this.events.push({ type: "confused", x: g.x, y: g.y });
    }
    if (broken) this.events.push({ type: "eraseBreak", x: f.x, y: f.y });
    f.cast = null;
    f.frame = "idle";
    f.dashTimer = 0;
    f.gcd = 0.25;
  }

  // ---------- ย้อนเวลา ----------
  _snapshot() {
    return {
      t: this.wt,
      fighters: this.fighters.map((f) => ({
        x: f.x, y: f.y, vx: f.vx, vy: f.vy, knockX: f.knockX, knockY: f.knockY, hp: f.hp, mind: f.mind,
      })),
      projectiles: this.projectiles.map((p) => ({ ...p })),
      waves: this.waves.map((w) => ({ ...w, hits: w.hits.slice() })),
      balls: this.balls.map((b) => ({ ...b })),
    };
  }

  _recordHistory(dt) {
    this._histAcc += dt;
    if (this.history.length && this._histAcc < 0.05) return;
    this._histAcc = 0;
    this.history.push(this._snapshot());
    const keep = 8; // เก็บย้อนหลังเผื่อไว้เกินที่สกิลย้อนได้
    while (this.history.length > 2 && this.history[0].t < this.wt - keep) this.history.shift();
  }

  // เสียเลือดไปอย่างน้อย sk.minGain ในช่วง sk.rewindSeconds วินาทีที่ผ่านมาหรือยัง
  _rewindWorthIt(f, sk) {
    if (!this.history.length) return false;
    const idx = this.fighters.indexOf(f);
    const goal = this.wt - (sk.rewindSeconds || 5);
    let old = this.history[0];
    for (let i = this.history.length - 1; i >= 0; i--) {
      if (this.history[i].t <= goal) { old = this.history[i]; break; }
    }
    return old.fighters[idx].hp - f.hp >= (sk.minGain !== undefined ? sk.minGain : 8);
  }

  _startRewind(f, sk) {
    this.rewind = { owner: f, t: 0, dur: sk.duration, back: sk.rewindSeconds || 5, t0: this.wt };
    for (const g of this.fighters) {
      if (g.team === f.team) continue;
      g.cast = null; // ศัตรูที่กำลังร่ายอยู่ถูกย้อนกลับไปด้วย
      g.frame = "idle";
      g.dashTimer = 0;
    }
    this.events.push({ type: "rewind", x: f.x, y: f.y });
  }

  _updateRewind(dt) {
    const r = this.rewind;
    r.t += dt;
    const prog = Math.min(1, r.t / r.dur);
    const target = Math.max(this.history[0].t, r.t0 - r.back * prog);
    let snap = this.history[0];
    for (let i = this.history.length - 1; i >= 0; i--) {
      if (this.history[i].t <= target) { snap = this.history[i]; break; }
    }
    this.fighters.forEach((f, i) => {
      const s = snap.fighters[i];
      if (!s) return; // ศัตรูที่เกิดหลังภาพถ่ายนี้ (โหมดคลื่น)
      f.x = s.x; f.y = s.y; f.vx = s.vx; f.vy = s.vy; f.knockX = s.knockX; f.knockY = s.knockY;
      f.hitFlash = Math.max(0, f.hitFlash - dt);
      // เลือดของคนใช้สกิลย้อนกลับไปด้วย (เลือดศัตรูไม่ถูกย้อน ดาเมจที่ทำไปแล้วยังอยู่)
      if (f === r.owner) { f.hp = Math.min(f.maxHp, s.hp); f.mind = s.mind; f.mindHold = 0; } // เลือดตัวเองย้อนกลับไปเท่ากับตอนนั้นเป๊ะๆ
    });
    this.projectiles = snap.projectiles.map((p) => ({ ...p }));
    this.waves = snap.waves.map((w) => ({ ...w, hits: w.hits.slice() }));
    this.balls = snap.balls.map((b) => ({ ...b }));

    if (prog >= 1) {
      this.wt = snap.t;
      this.history = this.history.filter((h) => h.t <= snap.t);
      this._histAcc = 0;
      r.owner.cast = null;
      r.owner.frame = "idle";
      r.owner.gcd = 0.25;
      this.rewind = null;
      this.events.push({ type: "rewindEnd", x: r.owner.x, y: r.owner.y });
    }
  }

  // ---------- อาวุธหมุน (ดาบคาตานะ) ----------
  _updateWeapon(f, enemy, dt) {
    const wp = f.weapon;
    const n = wp.count || 1;
    const s0 = f.r * (wp.startRatio || 0.5);
    const s1 = f.r + wp.length;
    const px = enemy.x - f.x;
    const py = enemy.y - f.y;
    // ใจร้อน (wp.rage): ยิ่งเลือดน้อย หมุนเร็วขึ้นและฟันซ้ำถี่ขึ้น (สูงสุด 1 + rage เท่า)
    const rage = 1 + (wp.rage || 0) * (1 - Math.max(0, f.hp) / f.maxHp);

    // เล็งแม่นขึ้น: ศัตรูเข้ามาในระยะ -> หมุนเร็วขึ้นเพื่อกวาดเข้าหา
    const near = Math.hypot(px, py) <= s1 + enemy.r + (wp.aimRange || 40);
    const striking = f.cast && f.cast.hr && f.cast.hr.phase === "strike";
    if (striking) f.weaponAng = Math.atan2(py, px); // กำลังพุ่งโจมตี: ชี้อาวุธไปที่ศัตรูตรงๆ
    else this._spinBlades(f, dt, rage, near ? wp.aimBoost || 1.8 : 1);
    f.weaponCd = Math.max(0, f.weaponCd - dt);
    if (n > 1) {
      if (!f.bladeCd) f.bladeCd = new Array(n).fill(0);
      for (let k = 1; k < n; k++) f.bladeCd[k] = Math.max(0, f.bladeCd[k] - dt);
    }
    // สไปก์ยืดออกเมื่อศัตรูอยู่ในระยะประชิด (wp.spike): ดาเมจ/แรงผลักเพิ่มตอนฟันโดนในระยะนี้ (วาดสไปก์ยื่นออกใน main.js)
    const real = enemy !== f && enemy.team !== f.team;
    f.spikeOut = !!(wp.spike && real && Math.hypot(px, py) <= wp.spike.range + enemy.r);

    const head = wp.headRadius || 0; // หัวอาวุธ (วงกลมที่ปลายก้าน) นับเป็นส่วนที่ฟัน/ปัดได้ด้วย
    const reachW = (wp.width || 8) / 2;
    const blades = [];
    for (let k = 0; k < n; k++) {
      const ang = this._bladeAng(f, k);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const bs1 = f.r + this._bladeLen(f, k);
      blades.push({ k, ca, sa, s1: bs1, hcx: ca * (bs1 - head), hcy: sa * (bs1 - head) });
    }

    // ปัดกระสุน/บอลของศัตรูด้วยทุกใบ
    for (const bl of blades) {
      for (const p of this.projectiles) {
        if (p.owner === f || p.owner.team === f.team || p.dead || p.indestructible || p.hoop) continue; // ไม่ปัดกระสุนเพื่อนร่วมทีม / ลูกบาสที่
        const qx = p.x - f.x;
        const qy = p.y - f.y;
        const tt = Math.max(s0, Math.min(bl.s1, qx * bl.ca + qy * bl.sa));
        const hitRod = Math.hypot(qx - bl.ca * tt, qy - bl.sa * tt) <= p.r + reachW + 3;
        const hitHead = head > 0 && Math.hypot(qx - bl.hcx, qy - bl.hcy) <= p.r + head + 2;
        if (hitRod || hitHead) {
          p.dead = true;
          this.events.push({ type: "deflect", x: p.x, y: p.y, effect: "parry" });
        }
      }
      for (const b of this.balls) {
        if (!b.hot || b.owner.team === f.team || b.reflectCd > 0) continue;
        const qx = b.x - f.x;
        const qy = b.y - f.y;
        const tt = Math.max(s0, Math.min(bl.s1, qx * bl.ca + qy * bl.sa));
        const hitRod = Math.hypot(qx - bl.ca * tt, qy - bl.sa * tt) <= b.r + reachW + 3;
        const hitHead = head > 0 && Math.hypot(qx - bl.hcx, qy - bl.hcy) <= b.r + head + 2;
        if (hitRod || hitHead) {
          const back = this._leadPoint(b, b.owner, Math.max(520, Math.hypot(b.vx, b.vy)));
          this._reflectBall(b, f, back.x, back.y, 520);
          this._flipBlade(f, bl.k);
        }
      }
    }
    for (const bl of blades) {
      if ((bl.k === 0 ? f.weaponCd : f.bladeCd[bl.k]) > 0) continue;
      if (bl.k === 0 && this._stabbing(f)) continue; // อันช้ากำลังแทง: ใช้ดาเมจของท่าแทงแทน
      for (const foe of this._foes(f)) {
        if (foe === this.eraser && !wp.timeless) continue; // ฟันคนที่อยู่นอกความจริงไม่โดน (ยกเว้นอาวุธ timeless)
        if (this._weaponHit(f, foe, wp, s0, bl.s1, bl.ca, bl.sa, head, bl.hcx, bl.hcy, reachW, bl.k, rage)) break; // ใบเดียวฟันโดนได้ทีละคนต่อครั้ง
      }
    }
  }

  _weaponHit(f, enemy, wp, s0, s1, ca, sa, head, hcx, hcy, reachW, k = 0, rage = 1) {
    const px = enemy.x - f.x;
    const py = enemy.y - f.y;
    const t = Math.max(s0, Math.min(s1, px * ca + py * sa)); // จุดบนใบดาบที่ใกล้ศัตรูที่สุด
    const dx = px - ca * t;
    const dy = py - sa * t;
    let hx = f.x + ca * t;
    let hy = f.y + sa * t;
    const rodHit = Math.hypot(dx, dy) <= enemy.r + reachW;
    const headHit = head > 0 && Math.hypot(px - hcx, py - hcy) <= enemy.r + head;
    if (!rodHit && !headHit) return false;
    if (!rodHit && headHit) { hx = f.x + hcx; hy = f.y + hcy; } // โดนที่หัวเข็มทิศ

    // ลอบแทงด้านหลังระหว่างตัดเวลา: ดาเมจคูณ damageMult และใบ้สกิลศัตรู
    const ce = f.cast && f.cast.sk.type === "timeerase" && f.cast.sk.backstab ? f.cast : null;
    const behind = ce && (f.x - enemy.x) * enemy.facing < -enemy.r * 0.3;
    let dmg = this._out(f, wp.damage);
    let kb = wp.knockback || 0;
    const spiked = !!(wp.spike && Math.hypot(px, py) <= wp.spike.range + enemy.r); // ฟันโดนตอนสไปก์ยืดออก
    if (spiked) { dmg = Math.round(dmg * wp.spike.mult * 10) / 10; kb *= wp.spike.knock || 1; }
    if (behind) {
      dmg = Math.round(dmg * (ce.sk.backstab.damageMult || 2));
      enemy.silence = Math.max(enemy.silence, ce.sk.backstab.silence || 2.5);
      if (enemy.cast) { enemy.cast = null; enemy.frame = "idle"; enemy.dashTimer = 0; } // ถูกใบ้กลางร่าย = สกิลถูกตัดทิ้ง
      this.events.push({ type: "backstab", x: hx, y: hy });
    }
    this._damage(enemy, dmg, hx, hy, true);
    if (wp.timeless) this._breakTime(enemy, f);
    this._knock(enemy, px, py, kb);
    this._flipBlade(f, k); // ฟันโดนแล้วหมุนกลับอีกทิศ (เฉพาะอันที่ฟันโดน)
    const cd = (wp.hitCooldown || 0.4) / rage;
    if (k === 0) f.weaponCd = cd; else f.bladeCd[k] = cd;
    if (f.cast && f.cast.hr) f.cast.hr.struck = true; // จบจังหวะพุ่งโจมตี -> ถอยออก
    this.events.push({ type: "slash", x: hx, y: hy, ang: Math.atan2(sa, ca) });
    if (spiked) this.events.push({ type: "spikeHit", x: hx, y: hy, ang: Math.atan2(sa, ca) });
    // ตัดเวลาอยู่แล้วโจมตี = เวลากลับมาทันที (แบบ King Crimson) ดาเมจนี้ยังโดนเต็ม
    if (f.cast && f.cast.sk.type === "timeerase") this._endTimeErase(f, enemy, true);
    return true;
  }

  // ผลักตัวละครตามทิศ (dx,dy) ตัวที่ถูกแช่แข็งไม่ถูกผลัก (ไม่งั้นแรงจะสะสมแล้วกระเด็นตอนเวลากลับมา)
  _knock(t, dx, dy, power) {
    if (!power) return;
    if (t.def && t.def.toughKnock) power *= 1 - t.def.toughKnock * (1 - Math.max(0, t.hp) / t.maxHp); // อึด: เลือดน้อยยิ่งกระเด็นยาก
    const len = Math.hypot(dx, dy) || 1;
    t.knockX += (dx / len) * power;
    t.knockY += (dy / len) * power;
  }

  // หมุนทิศความเร็วของ f เข้าหาศัตรู ไม่เกิน maxTurn เรเดียน
  _steer(f, enemy, maxTurn) {
    if (this.map && enemy !== f && (enemy.hp !== undefined || enemy.nav)) enemy = this._navPoint(f, enemy); // แผนที่มีกำแพง: เล็งไปจุดผ่านทางแทน
    const want = Math.atan2(enemy.y - f.y, enemy.x - f.x);
    const cur = Math.atan2(f.vy, f.vx);
    let diff = want - cur;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this._rotate(f, Math.max(-maxTurn, Math.min(maxTurn, diff)));
  }

  // ภาพตัวละครที่ถือปืนเล็ง (aimSprite {px, py, len} หน่วยเป็นเท่าของรัศมี): หมุนภาพรอบจุดจับปืน (px, py) ให้ลำกล้องชี้ทิศ ang
  // เก็บมุมที่ใช้วาดไว้ที่ f.aimA (มุมในพิกัดภาพที่หันขวา) แล้วคืนตำแหน่งปลายกระบอกในสนาม {x, y}
  _aimFromPivot(f, tx, ty, as) { // มุมจากมือจับปืนไปยังจุด (tx, ty): ลำกล้อง กระสุน และเป้าอยู่บนเส้นเดียวกัน
    const fd = tx >= f.x ? 1 : -1;
    return Math.atan2(ty - (f.y + as.py * f.r), tx - (f.x + fd * as.px * f.r));
  }
  _aimSpriteAt(f, ang, as) {
    const fd = Math.cos(ang) >= 0 ? 1 : -1;
    const pvx = f.x + fd * as.px * f.r, pvy = f.y + as.py * f.r; // จุดหมุน (มือจับปืน) ในสนาม
    f.facing = fd;
    let a = Math.atan2(Math.sin(ang), Math.abs(Math.cos(ang)));
    a = Math.max(-1.35, Math.min(1.35, a)); // ไม่ให้ตัวตะแคงเกิน ~77 องศา
    f.aimA = a;
    const wa = fd === 1 ? a : Math.PI - a; // มุมจริงในสนามของลำกล้อง
    return { x: pvx + Math.cos(wa) * as.len * f.r, y: pvy + Math.sin(wa) * as.len * f.r, ang: wa };
  }

  // ---------- ระเบิด (Creeper) ----------
  // ทุกคนฝั่งตรงข้ามในรัศมี sk.radius โดนดาเมจ + แรงระเบิดผลักออก (ยิ่งใกล้ยิ่งแรง) แล้วตัวเองตายไปกับระเบิด
  _explode(f, sk) {
    const R = sk.radius || 120;
    this.events.push({ type: "explosion", x: f.x, y: f.y, r: R });
    for (const t of this._foes(f)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (t === this.eraser || d > R + t.r * 0.6) continue;
      const k = 1 - Math.min(1, Math.max(0, d - t.r) / (R + t.r)) * 0.5; // ขอบวงเหลือ 50%
      this._damage(t, Math.max(1, Math.round(sk.damage * k)), f.x, f.y, true);
      this._knock(t, t.x - f.x, t.y - f.y, (sk.knockback || 300) * k);
    }
    f.exploded = true;
    f.fuse = 0;
    f.cast = null;
    this._damage(f, f.hp + 9999, f.x, f.y, false, true); // ตายไปกับระเบิด (ให้นับเป็นศัตรูที่ถูกกำจัดในคลื่น)
  }

  // ---------- เขี้ยว (Evoker) ----------
  // เรียงเขี้ยว count อันเป็นแนวตรงจากตัวร่ายไปหาเป้า ห่างกัน gap px เตือนก่อน warn วินาที แล้วโผล่ไล่กันทีละอัน (stagger) โดนแล้วดาเมจ+กระเด็น
  _fireFangs(f, enemy, sk) {
    if (sk.ring) { // วงกลมรอบตัวผู้ร่าย (หลายชั้น) โผล่พร้อมกัน + เรียกสมุนในจังหวะเดียวกัน
      for (const rg of sk.rings || [{ r: 80, n: 10 }]) {
        const off = this.rng() * Math.PI * 2;
        for (let i = 0; i < rg.n; i++) {
          const a = off + (i / rg.n) * Math.PI * 2;
          const x = f.x + Math.cos(a) * rg.r, y = f.y + Math.sin(a) * rg.r;
          if (x < 0 || x > this.w || y < 0 || y > this.h) continue;
          this.fangs.push({ owner: f, x, y, t: -((sk.warn || 0.5) + i * (sk.stagger || 0)), r: sk.fangR || 30, damage: sk.damage, knockback: sk.knockback || 0, hit: false, ang: a, ringFrom: f });
        }
      }
      this.events.push({ type: "fangRing", x: f.x, y: f.y });
      if (sk.spawnDef && this.fighters.filter((g) => g.owner === f && g.hp > 0).length + (sk.count || 1) <= (sk.max || sk.count || 1)) this._conjure(f, sk);
      return;
    }
    const a = Math.atan2(enemy.y - f.y, enemy.x - f.x);
    const n = sk.count || 6, gap = sk.gap || 46;
    for (let i = 0; i < n; i++) {
      const d = f.r + 24 + i * gap;
      const x = Math.max(8, Math.min(this.w - 8, f.x + Math.cos(a) * d));
      const y = Math.max(8, Math.min(this.h - 8, f.y + Math.sin(a) * d));
      this.fangs.push({ owner: f, x, y, t: -((sk.warn || 0.55) + i * (sk.stagger || 0.07)), r: sk.fangR || 30, damage: sk.damage, knockback: sk.knockback || 0, hit: false, ang: a });
    }
    this.events.push({ type: "fangCast", x: f.x, y: f.y, ang: a });
  }

  _updateFangs(dt) {
    for (const g of this.fangs) {
      const was = g.t;
      g.t += dt;
      if (was < 0 && g.t >= 0) this.events.push({ type: "fang", x: g.x, y: g.y });
      if (g.t >= 0 && !g.hit && g.owner.hp > 0) {
        g.hit = true;
        for (const t of this._foes(g.owner)) {
          if (t === this.eraser || Math.hypot(t.x - g.x, t.y - g.y) > g.r + t.r * 0.8) continue;
          this._damage(t, this._out(g.owner, g.damage), g.x, g.y, true);
          this._knock(t, t.x - g.x, t.y - g.y, g.knockback);
        }
      }
    }
    this.fangs = this.fangs.filter((g) => g.t < 0.5 && g.owner.hp > 0);
  }

  // ---------- รักษาระยะ (def.kite {keep, flee, strafe}) ----------
  _nearestFoeDist(f) {
    let d = Infinity;
    for (const g of this._foes(f)) d = Math.min(d, Math.hypot(g.x - f.x, g.y - f.y) - g.r);
    return d;
  }

  // ทิศหนีออกจากเป้า ผสมแรงผลักจากกำแพง/มุม (เข้าหาตรงกลางเมื่อใกล้ขอบ) กันถอยติดมุมแล้วถูกต้อน
  _awayVec(f, from) {
    let ax = f.x - from.x, ay = f.y - from.y;
    const l = Math.hypot(ax, ay) || 1;
    ax /= l; ay /= l;
    const m = 110;
    ax += Math.max(0, (m - f.x) / m) - Math.max(0, (f.x - (this.w - m)) / m);
    ay += Math.max(0, (m - f.y) / m) - Math.max(0, (f.y - (this.h - m)) / m);
    return { x: ax, y: ay };
  }

  // Enchanter: วิ่งเข้าหาเพื่อนร่วมทีมแทนศัตรู (เสกมนตร์ต้องอยู่ใกล้เพื่อน) เลือกเพื่อนที่ยังไม่ได้รับมนตร์และใกล้ที่สุดก่อน
  // ศัตรูเข้าประชิดเกิน fleeDist ถึงจะหนี (ใช้ _kite) / ถึงระยะ stay แล้วเดินตามเพื่อนช้าๆ ไม่ยืนนิ่ง
  _followAllies(f, dt) {
    const cfg = f.def.followAllies, k = f.def.kite;
    if (f.stun > 0) return;
    let nd = Infinity;
    for (const g of this._foes(f)) if (g.hp > 0) nd = Math.min(nd, Math.hypot(g.x - f.x, g.y - f.y));
    if (k && nd < (cfg.fleeDist || 170)) { this._kite(f, dt); return; } // ถูกประชิด: หนีก่อน
    const mates = this.fighters.filter((g) => g !== f && g.team === f.team && g.hp > 0 && !g.def.decoy && g.def.squadRole !== "support");
    if (!mates.length) { if (k && nd < Infinity) this._kite(f, dt); return; }
    let best = null, bs = Infinity;
    for (const g of mates) {
      const d = Math.hypot(g.x - f.x, g.y - f.y);
      const sc = d + (g.enchantT > 1.5 ? 400 : 0) + (g.minion ? 150 : 0); // ยังไม่ได้มนตร์ก่อน / ตัวหลักก่อนตัวเรียก
      if (sc < bs) { bs = sc; best = g; }
    }
    const d = Math.hypot(best.x - f.x, best.y - f.y), stay = cfg.stay || 110;
    if (d > stay) {
      this._steer(f, best, (cfg.turn || 7) * dt);
      if (d > stay * 2.4) { f.dashTimer = Math.max(f.dashTimer, 0.1); f.dashMult = cfg.run || 1.5; }
    }
  }

  _kite(f, dt) {
    const k = f.def.kite;
    let near = null, nd = Infinity;
    for (const g of this._foes(f)) { const d = Math.hypot(g.x - f.x, g.y - f.y); if (d < nd) { nd = d; near = g; } }
    if (!near) return;
    const turn = (ang, rate) => {
      const cur = Math.atan2(f.vy, f.vx);
      let diff = ang - cur;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this._rotate(f, Math.max(-rate, Math.min(rate, diff)));
    };
    if (k.behind && nd >= k.keep) { // ยืนหลังเพื่อน: จุดที่อยู่หลังเพื่อน (ตรงข้ามกับผู้เล่น) แต่ไม่ไกลเกิน maxDist เพื่อให้เขี้ยวยังถึง
      const al = this.fighters.filter((g) => g !== f && g.team === f.team && g.hp > 0 && !g.minion);
      if (al.length) {
        let cx = 0, cy = 0;
        for (const g of al) { cx += g.x; cy += g.y; }
        cx /= al.length; cy /= al.length;
        let ux = cx - near.x, uy = cy - near.y;
        const ul = Math.hypot(ux, uy) || 1;
        ux /= ul; uy /= ul;
        let px = cx + ux * 70, py = cy + uy * 70; // หลังเพื่อนอีกนิด
        let dx = px - near.x, dy = py - near.y, dl = Math.hypot(dx, dy) || 1;
        const want = Math.max(k.keep, Math.min(k.maxDist || k.keep * 1.15, dl));
        px = near.x + (dx / dl) * want; py = near.y + (dy / dl) * want;
        px = Math.max(f.r + 20, Math.min(this.w - f.r - 20, px)); py = Math.max(f.r + 20, Math.min(this.h - f.r - 20, py));
        if (Math.hypot(px - f.x, py - f.y) > 50) {
          turn(Math.atan2(py - f.y, px - f.x), (k.flee || 6) * 0.5 * dt);
          return;
        }
      }
    }
    if (nd < k.keep) { // เข้ามาใกล้เกินไป: ถอยออก (เร็วขึ้นยิ่งใกล้)
      const v = this._awayVec(f, near);
      turn(Math.atan2(v.y, v.x), (k.flee || 8) * dt);
      f.dashTimer = Math.max(f.dashTimer, 0.1);
      f.dashMult = 1 + 0.6 * (1 - nd / k.keep);
    } else if (nd < k.keep * 1.5) { // ระยะพอดี: วนรอบเป้า (ตั้งฉากกับแนวมองเป้า) ไม่ยืนนิ่งให้โดนเล็ง
      const side = (f.kiteSide = f.kiteSide || (this.rng() < 0.5 ? 1 : -1));
      const base = Math.atan2(f.y - near.y, f.x - near.x) + side * Math.PI / 2;
      const v = this._awayVec(f, { x: f.x - Math.cos(base) * 50, y: f.y - Math.sin(base) * 50 });
      turn(Math.atan2(v.y, v.x), (k.strafe || 1.2) * dt);
      if (this.rng() < dt * 0.25) f.kiteSide = -side; // นานๆ ครั้งเปลี่ยนทิศวน
    }
  }

  // อยู่ในเงา: Illusioner/ร่างเงาตอนสนามมืด ผู้เล่นล็อกเป้าไม่ได้ ยกเว้นอยู่ใกล้ (อยู่ในวงสว่าง ~150 px)
  _shadowed(g, from) {
    const d = this.darkness;
    if (!d || g.team === from.team || !(g === d.owner || g.owner === d.owner)) return false;
    if (from.def && from.def.blind) return false; // ตาบอด (Warden): ความมืดไม่มีผล ตรวจจับ/โจมตีคนในเงาได้ปกติ
    return Math.hypot(g.x - from.x, g.y - from.y) - g.r > (d.reveal || 150);
  }

  // ---------- ความมืด / วาร์ปเงา (Illusioner) ----------
  _updateDarkness(dt) {
    const d = this.darkness;
    if (!d) return;
    d.t += dt;
    if (d.t >= d.life || d.owner.hp <= 0) { this.darkness = null; this.events.push({ type: "darknessEnd" }); }
  }

  // วาร์ปหนีไปจุดที่ไกลผู้เล่นที่สุด ไม่โดนดาเมจชั่วครู่ แล้วยิงต่อทันที
  _shadowWarp(f, enemy, sk) {
    const ox = f.x, oy = f.y;
    if (sk.mode === "behind") { // วาร์ปไปด้านหลังเป้า (ฝั่งตรงข้ามกับที่ยืนอยู่) ชิดพอทุบถึง
      const a = Math.atan2(f.y - enemy.y, f.x - enemy.x) + Math.PI;
      const d = enemy.r + f.r + 30;
      f.x = Math.max(f.r, Math.min(this.w - f.r, enemy.x + Math.cos(a) * d));
      f.y = Math.max(f.r, Math.min(this.h - f.r, enemy.y + Math.sin(a) * d));
      f.phaseT = Math.max(f.phaseT || 0, sk.phase || 0.3);
      f.knockX = 0; f.knockY = 0;
      for (let i = 0; i < f.skills.length; i++) if (sk.then && f.skills[i].type === sk.then) f.cds[i] = Math.min(f.cds[i], 0.1); // ทุบทันทีหลังโผล่
      this.events.push({ type: "shadowWarp", x: ox, y: oy, tx: f.x, ty: f.y, ender: !!sk.ender });
      return;
    }
    // เลือกจุดโผล่จาก 16 จุดสุ่ม: ไกลผู้เล่นทุกคนมากที่สุด (สร้างระยะ) แต่ไม่ไกลเกิน 520 px และไม่ชิดกำแพง
    const foes = this._foes(f).filter((g) => g.team !== f.team);
    let best = null, bs = -Infinity;
    for (let i = 0; i < 16; i++) {
      const m = f.r + 40;
      const x = m + this.rng() * (this.w - m * 2), y = m + this.rng() * (this.h - m * 2);
      let dmin = Infinity;
      for (const g of foes) dmin = Math.min(dmin, Math.hypot(g.x - x, g.y - y));
      const score = Math.min(dmin, 420) - Math.hypot(x - ox, y - oy) * 0.15;
      if (score > bs) { bs = score; best = { x, y }; }
    }
    if (!best) best = { x: this.w - ox, y: this.h - oy };
    f.x = best.x; f.y = best.y;
    f.phaseT = Math.max(f.phaseT || 0, sk.phase || 0.35);
    f.knockX = 0; f.knockY = 0;
    for (let i = 0; i < f.skills.length; i++) if (f.skills[i].shape === "arrow") f.cds[i] = Math.min(f.cds[i], 0.25);
    this.events.push({ type: "shadowWarp", x: ox, y: oy, tx: f.x, ty: f.y, ender: !!sk.ender });
  }

  // ---------- เรียกสมุน/ภาพลวง (type "conjure") ----------
  // sk.spawnDef = def ของสมุน (waves.js ใส่ให้) count ตัว รอบตัวผู้ร่าย  สมุนอยู่ได้ sk.life วินาที ตัวที่ตายไม่นับเป็นศัตรูที่ฆ่าในคลื่น
  _conjure(f, sk) {
    if (!sk.spawnDef) return;
    const n = sk.count || 1;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + this.rng() * 0.8;
      const d = f.r + sk.spawnDef.radius + 8;
      const x = Math.max(sk.spawnDef.radius, Math.min(this.w - sk.spawnDef.radius, f.x + Math.cos(a) * d));
      const y = Math.max(sk.spawnDef.radius, Math.min(this.h - sk.spawnDef.radius, f.y + Math.sin(a) * d));
      const g = this._makeFighter(sk.spawnDef, x, y, a);
      g.team = f.team; g.idx = -1; g.skin = sk.spawnDef.skin; g.isEnemy = true;
      g.owner = f; g.minion = true; g.life = sk.life || 10;
      const tg = this._target(f); if (tg && tg.team !== f.team) g.focus = { target: tg, t: 6, by: f }; // สมุนที่เรียกมารู้เป้าทันที
      this.fighters.push(g);
      this.events.push({ type: "conjure", x, y, decoy: !!sk.spawnDef.decoy, color: sk.spawnDef.color });
    }
    this.events.push({ type: "conjureCast", x: f.x, y: f.y, decoy: !!sk.spawnDef.decoy });
  }

  // ---------- Enchanter ----------
  _enchantTargets(f, sk) {
    return this.fighters
      .filter((g) => g !== f && g.team === f.team && g.hp > 0 && !g.def.decoy && !(g.enchantT > 1.5) && Math.hypot(g.x - f.x, g.y - f.y) <= (sk.range || 500))
      .sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))
      .slice(0, sk.count || 3);
  }
  _castEnchant(f, sk) {
    const list = this._enchantTargets(f, sk);
    for (const g of list) {
      g.enchantT = sk.dur || 8;
      g.enchant = { dmg: sk.dmgMult || 1.4, taken: sk.takenMult || 0.7, speed: sk.speedMult || 1.25 };
    }
    this.events.push({ type: "enchant", x: f.x, y: f.y, targets: list.map((g) => ({ x: g.x, y: g.y })) });
    if (list.length) { // ประกาศให้พวกรู้ว่ากำลังเสริมพลัง แล้วพวกตอบรับ
      this._say(f, ["รับพลังไปซะ!", "มนตร์จงสถิต!", "ขอพรแห่งสมุดเวท!"][Math.floor(this.rng() * 3)], "plan");
      this._ackLater(list[0], ["ได้พลังแล้ว!", "รู้สึกแกร่งขึ้น!", "ขอบใจ!"][Math.floor(this.rng() * 3)], 0.5);
    }
  }

  // ---------- พลังจิต (Mage) ----------
  // 1) จับเป้า (สั่งสกิลอื่นไม่ได้) 2) เหวี่ยงไปมาตั้งฉากกับแนวมองจาก Mage 3) ปาลงกำแพง/ขอบสนามที่ใกล้ที่สุด โดนแล้วเจ็บ+สตั้น
  // ปัดไม่ได้ หลบไม่ได้ ถ้า Mage โดนสตั้น/ตายระหว่างท่า = ปล่อยเป้า
  _psychicRun(f, enemy, sk, c, dt) {
    const rel = () => { c.t = Math.max(c.t, sk.duration); c.target = null; };
    if (!c.target) {
      if (c.fired || c.t < (sk.fireDelay || 0)) return;
      if (enemy.hp <= 0 || enemy === this.eraser || Math.hypot(enemy.x - f.x, enemy.y - f.y) > (sk.maxRange || 560)) { c.fired = true; c.t = sk.duration; return; }
      c.fired = true;
      const t = enemy;
      c.target = t; c.ph = 0;
      c.cx = t.x; c.cy = t.y;
      const d = Math.hypot(t.x - f.x, t.y - f.y) || 1;
      c.ax = -(t.y - f.y) / d; c.ay = (t.x - f.x) / d; // แกนเหวี่ยง: ตั้งฉากกับแนว Mage -> เป้า
      t.cast = null; t.frame = "idle";
      this.events.push({ type: "psyGrab", x: t.x, y: t.y, fx: f.x, fy: f.y });
    }
    const t = c.target;
    if (!t) return;
    if (t.hp <= 0 || f.hp <= 0 || f.stun > 0) { c.target = null; return; }
    t.stun = Math.max(t.stun, 0.2); // ถูกจับ: ใช้สกิลไม่ได้ (ไม่แตะ vx/vy ของเป้า: เดิมเคยตั้งเป็น 0 แล้วเป้าค้างไม่เดินหลังหลุด ตอนนี้ใช้ knock หักล้างความเร็วเดิมแทน)
    const swingEnd = sk.duration - (sk.slamTime || 0.7);
    if (c.ph === 0) { // เหวี่ยงไปมา
      const amp = sk.swing || 190, w = sk.swingFreq || 3.4;
      const k = Math.sin((c.t - (sk.fireDelay || 0)) * w);
      const gx = c.cx + c.ax * amp * k, gy = c.cy + c.ay * amp * k;
      let kx = (gx - t.x) * 9, ky = (gy - t.y) * 9;
      const m = Math.hypot(kx, ky), cap = 900;
      if (m > cap) { kx *= cap / m; ky *= cap / m; }
      t.knockX = kx - t.vx; t.knockY = ky - t.vy;
      if (c.t >= swingEnd) { // เตรียมฟาด: หาจุดกำแพง/ขอบที่ใกล้ที่สุด
        c.ph = 1; c.slamT = 0;
        let best = Infinity, bx = t.x, by = t.y;
        const consider = (px, py) => { const d = Math.hypot(px - t.x, py - t.y); if (d < best) { best = d; bx = px; by = py; } };
        if (this.map && this.map.walls) for (const wl of this.map.walls) consider(Math.max(wl.x, Math.min(wl.x + wl.w, t.x)), Math.max(wl.y, Math.min(wl.y + wl.h, t.y)));
        consider(0, t.y); consider(this.w, t.y); consider(t.x, 0); consider(t.x, this.h);
        const d = Math.hypot(bx - t.x, by - t.y) || 1;
        c.sx = (bx - t.x) / d; c.sy = (by - t.y) / d;
        this.events.push({ type: "psyWind", x: t.x, y: t.y, dx: c.sx, dy: c.sy });
      }
    } else if (c.ph === 1) { // ฟาด
      c.slamT += dt;
      t.knockX = c.sx * (sk.slamSpeed || 1300) - t.vx; t.knockY = c.sy * (sk.slamSpeed || 1300) - t.vy;
      const hitWall = (this.map && this._pointInWall(t.x, t.y, t.r + 4)) || Math.min(t.x, this.w - t.x, t.y, this.h - t.y) <= t.r + 4;
      if (hitWall) {
        this._damage(t, this._out(f, sk.slamDamage || 14), t.x + c.sx * t.r, t.y + c.sy * t.r, true);
        if (sk.slamMind) this._hurtMind(t, sk.slamMind, t.x, t.y);
        t.stun = Math.max(t.stun, sk.slamStun || 0.8);
        t.knockX = -c.sx * 260; t.knockY = -c.sy * 260;
        this.events.push({ type: "psySlam", x: t.x + c.sx * t.r, y: t.y + c.sy * t.r, dx: c.sx, dy: c.sy });
        if (t.hp <= 0) this._noteKill(f);
        rel();
      } else if (c.slamT > 0.7) rel();
    }
  }

  // ---------- วาร์ปหนี (Illusioner) ----------
  // เลือดหมด = ไม่ตาย แต่วาร์ปออกจากสนามและออกจากการต่อสู้ (ไม่นับเป็นศัตรูที่ถูกฆ่า ภาพลวง/ความมืดของมันหายไปด้วย)
  _escape(f) {
    if (f.escaped) return;
    this._speak(f, ["ข้าจะกลับมา…!", "วันนี้พอแค่นี้!", "เจอกันใหม่!"][Math.floor(this.rng() * 3)]);
    f.escaped = true;
    f.dead = true;
    f.hp = 0;
    f.cast = null;
    f.frame = "idle";
    this.events.push({ type: "escape", x: f.x, y: f.y, color: f.def.color });
  }

  // ---------- ฉากปิดท้าย (Raid Captain เวฟ 25): เป่าแตร -> เรียก Royal Guard + Mage -> เผาสนาม ----------
  _tickFinale(dt) {
    for (const f of this.fighters) {
      const fin = f.def.finale;
      if (!fin || f.team !== 1 || f.hp <= 0) continue;
      const s = f.fin || (f.fin = { ph: 0, t: 0 });
      s.t += dt;
      if (s.ph === 0 && s.t >= fin.hornDelay) { // เป่าแตร
        s.ph = 1; s.t = 0;
        this._speak(f, "พี่น้อง Illager… ออกมา!");
        this.events.push({ type: "horn", x: f.x, y: f.y });
      } else if (s.ph === 1 && s.t >= fin.summonDelay) { // เรียกพวก
        s.ph = 2; s.t = 0;
        this._speak(f, "จุดระเบิด TNT! ทุกคนหลบ!", 2.0);
        const base = this.rng() * Math.PI * 2;
        fin.defs.forEach((d, k) => {
          const a = base + (k / fin.defs.length) * Math.PI * 2;
          const px = Math.max(60, Math.min(this.w - 60, f.x + Math.cos(a) * 130));
          const py = Math.max(60, Math.min(this.h - 60, f.y + Math.sin(a) * 130));
          this._spawnEnemy(Object.assign({}, d), { x: px, y: py });
        });
        this.events.push({ type: "summonGuard", x: f.x, y: f.y });
      } else if (s.ph === 2 && s.t >= fin.burnDelay) { // เผาสนาม
        s.ph = 3; s.t = 0;
        this._burnArena();
      }
    }
  }

  // เผาสนาม: กำแพง/เสา/ลัง/ประตูหายหมด เหลือพื้นที่โล่งกว้าง มีไฟล้อมรอบขอบสนาม
  _burnArena() {
    if (this.fireRing) return;
    const blasts = []; // จุดระเบิดตามกำแพงเดิม (ให้ตัววาดระเบิดไล่ทีละจุด): กำแพงยาวระเบิดทุก ~110 px
    if (this.map) {
      for (const wl of this.map.walls) {
        const long = Math.max(wl.w, wl.h), n = Math.max(1, Math.round(long / 110));
        for (let i = 0; i < n; i++) {
          const k = (i + 0.5) / n;
          blasts.push({ x: wl.w >= wl.h ? wl.x + wl.w * k : wl.x + wl.w / 2, y: wl.w >= wl.h ? wl.y + wl.h / 2 : wl.y + wl.h * k, s: wl.kind === "pillar" ? 1.3 : wl.kind === "crate" ? 0.7 : 1 });
        }
      }
      this.setMap(Object.assign({}, this.map, { walls: [], doors: [], burned: true }));
    }
    this.fireRing = { t: 0, width: 110, dps: 8, tick: 0 };
    this.events.push({ type: "burn", w: this.w, h: this.h, blasts: blasts.slice(0, 90), ox: this.fighters.find((g) => g.def.finale) ? this.fighters.find((g) => g.def.finale).x : this.w / 2, oy: this.fighters.find((g) => g.def.finale) ? this.fighters.find((g) => g.def.finale).y : this.h / 2 });
  }

  // หลบไฟ: เข้าใกล้แถบไฟขอบสนามก็เลี้ยวกลับเข้าใน ยิ่งใกล้/อยู่ในแถบแล้วยิ่งเลี้ยวไว (ไม่ทำตอนกำลังร่ายสกิล เพื่อไม่ให้ท่าเพี้ยน)
  _avoidFire(f, dt) {
    const F = this.fireRing, margin = F.width + 70;
    const dl = f.x - f.r * 0.4, dr = this.w - f.x - f.r * 0.4, dt_ = f.y - f.r * 0.4, db = this.h - f.y - f.r * 0.4;
    const edge = Math.min(dl, dr, dt_, db);
    if (edge >= margin) return;
    let nx = 0, ny = 0; // ทิศพาออกจากขอบที่ใกล้ (รวมหลายขอบตอนอยู่มุม)
    if (dl < margin) nx += (margin - dl) / margin;
    if (dr < margin) nx -= (margin - dr) / margin;
    if (dt_ < margin) ny += (margin - dt_) / margin;
    if (db < margin) ny -= (margin - db) / margin;
    const inside = edge < F.width, press = Math.min(1, (margin - edge) / margin);
    const heading = f.vx * nx + f.vy * ny;
    if (!inside && heading > 0) return; // กำลังเดินเข้าด้านในอยู่แล้ว
    this._steer(f, { x: f.x + nx * 200, y: f.y + ny * 200 }, (inside ? 14 : 5 + 7 * press) * dt);
  }

  // ไฟล้อมสนาม: ฝั่งผู้เล่นที่เข้าแถบไฟขอบสนามเสียเลือดเป็นจังหวะ (หน่วงช่วงแรก 1.2 วิ ให้เห็นไฟลามก่อน)
  _tickFire(dt) {
    for (const f of this.fighters) if (f.totemT > 0) f.totemT -= dt;
    const F = this.fireRing;
    if (!F) return;
    F.t += dt;
    F.tick -= dt;
    if (F.tick > 0 || F.t < 1.2) return;
    F.tick = 0.4;
    for (const f of this.fighters) {
      if (f.team !== 0 || f.hp <= 0) continue;
      const edge = Math.min(f.x, this.w - f.x, f.y, this.h - f.y) - f.r * 0.4;
      if (edge >= F.width) continue;
      this._damage(f, F.dps * 0.4, f.x, f.y, false, true);
      f.hitFlash = 0.15;
      this.events.push({ type: "fireHurt", x: f.x, y: f.y });
    }
  }

  // สมุนหมดเวลา / เจ้าของตาย (ภาพลวงหายไปด้วย) และตัวขี่ตายแล้วคนขี่กระโดดลงมาสู้ต่อ (def.dismountDef)
  _tickMinions(dt) {
    for (const f of this.fighters) {
      if (f.team !== 1) continue;
      if (f.hp > 0 && f.minion) {
        f.life -= dt;
        if (f.life <= 0 || (f.owner && f.owner.hp <= 0)) { // หมดเวลา หรือผู้เรียกตาย (Vex/ภาพลวงหายไปพร้อมเจ้าของ)
          f.hp = 0;
          this.events.push({ type: "conjure", x: f.x, y: f.y, decoy: !!f.def.decoy, color: f.def.color, vanish: true });
        }
      }
      if (f.hp <= 0 && f.def.dismountDef && !f.dismounted) {
        f.dismounted = true;
        const d = f.def.dismountDef;
        const g = this._makeFighter(d, f.x, f.y, this.rng() * Math.PI * 2);
        g.team = 1; g.idx = -1; g.skin = d.skin; g.isEnemy = true;
        g.cds = g.cds.map(() => 0.9);
        this.fighters.push(g);
        this.events.push({ type: "dismount", x: f.x, y: f.y, color: d.color, captain: !!d.captain });
      }
      if (f.hp <= 0 && f.def.rallyDefs && !f.rallied) { // กัปตันล้ม: เป่าแตรเรียกพวกวิ่งเข้ามาจากขอบสนาม
        f.rallied = true;
        const from = this.fighters.length;
        // แผนที่ป้อม: กองเสริมทั้งหมดโผล่ห้องเดียวกัน = ห้องที่ไกลจากจุดที่กัปตันตายที่สุด / แผนที่ปกติ: วิ่งเข้าจากขอบสนามเหมือนเดิม
        let far = null;
        if (this.map) {
          let bd = -1;
          for (const r of this.map.rooms) { if (r.kind !== "room") continue; const d = Math.hypot(r.x + r.w / 2 - f.x, r.y + r.h / 2 - f.y); if (d > bd) { bd = d; far = r; } }
        }
        f.def.rallyDefs.forEach((d, k) => this._spawnEnemy(Object.assign({}, d), far ? far.spawns[k % far.spawns.length] : { x: f.x, y: f.y }, far));
        for (let i = from; i < this.fighters.length; i++) { // กองเสริม = ตัวละครเสริม: แกร่งกว่า (เลือด x2 ดาเมจ x1.4 เร็วขึ้นเล็กน้อย) ไม่นับในโควตา/จำนวนที่เกิดในคลื่น แต่ต่อหลอด Raid และต้องกำจัดให้หมด
          const g = this.fighters[i];
          g.minion = true; g.reinforce = true; g.owner = null; g.life = Infinity;
          g.maxHp = Math.round(g.maxHp * 2); g.hp = g.maxHp;
          if (this.wave) this.wave.raidAdd = (this.wave.raidAdd || 0) + g.hp; // เลือดของกองเสริมต่อเข้าหลอด Raid
        }
        this.events.push({ type: "rally", x: f.x, y: f.y, n: f.def.rallyDefs.length, room: far ? far.id : null });
      }
    }
  }

  _fireProjectile(f, enemy, sk) {
    const spread = (sk.spread || 0) + 0.9 * (f.mind / 100); // สติเสีย -> เล็งเพี้ยน
    const hoopShot = !!(sk.toHoop && this.hoop); // ยิงเข้าแป้น (ไม่ได้เล็งศัตรูตรงๆ)
    let tx = hoopShot ? this.hoop.x : enemy.x;
    let ty = hoopShot ? this.hoop.y : enemy.y;
    if (sk.lead && f.def.speed && !hoopShot) {
      // เล็งนำหน้า: หาจุดที่ลูกบอลไปเจอศัตรูที่กำลังเคลื่อนที่ (วนคำนวณ 3 รอบพอ)
      const evx = (enemy.vx || 0) + (enemy.knockX || 0);
      const evy = (enemy.vy || 0) + (enemy.knockY || 0);
      for (let i = 0; i < 3; i++) {
        const tt = Math.hypot(tx - f.x, ty - f.y) / sk.projectileSpeed;
        tx = enemy.x + evx * tt;
        ty = enemy.y + evy * tt;
      }
      // ทำนายแล้วทะลุกำแพง -> เล็งไปที่ขอบสนามแทน
      tx = Math.max(10, Math.min(this.w - 10, tx));
      ty = Math.max(10, Math.min(this.h - 10, ty));
    }
    if (sk.bank && !hoopShot) { // เตะชิ่งกำแพง: เล็งให้บอลเด้งกำแพงแล้วไปโดนศัตรู (Hiori)
      const aim = this._bankAim(f, enemy, sk.bank, sk.projectileRadius || 15);
      if (aim) { tx = f.x + Math.cos(aim) * 200; ty = f.y + Math.sin(aim) * 200; }
    }
    let base = Math.atan2(ty - f.y, tx - f.x);
    if (sk.aimSprite) base = this._aimFromPivot(f, tx, ty, sk.aimSprite); // เล็งจากมือจับปืน ไม่ใช่กึ่งกลางตัว
    const shotDist = Math.hypot(tx - f.x, ty - f.y); // ระยะยิง (ถึงแป้น/ศัตรู) ใช้ตัดสินว่าเป็นช็อต 3 แต้มหรือไม่
    const three = !!sk.threeRange && shotDist >= sk.threeRange;
    const ang = base + (this.rng() - 0.5) * spread;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    let muzzle = f.r + 6;
    let x = f.x + dx * muzzle;
    let y = f.y + dy * muzzle;
    if (sk.aimSprite) { // ภาพที่ยกปืนเล็ง: กระสุนออกจากปลายกระบอกปืนในภาพจริง ไม่ใช่ขอบตัวละคร
      const m = this._aimSpriteAt(f, ang, sk.aimSprite);
      x = m.x; y = m.y;
    }
    this.projectiles.push({
      x,
      y,
      bx: x, // ตำแหน่งฐาน (ไม่รวมการส่ายซ้ายขวา)
      by: y,
      dx,
      dy,
      skName: sk.name,
      speed: sk.projectileSpeed,
      r: sk.projectileRadius,
      damage: this._out(f, (sk.threeRange && (hoopShot || !three) && sk.damageNear !== undefined ? sk.damageNear : sk.damage) * this._dmgMult(f, enemy)),
      stunOnHit: sk.stun || 0, // โดนแล้วสตันศัตรูกี่วินาที (Blossom)
      slowOnHit: sk.slowOnHit || null, // โดนแล้วชะลอศัตรู {dur, mult} และมีที่ปั๊มติดตัว (Plungerman)
      poison: sk.poison || 0, // โดนแล้วติดพิษกี่วินาที (ไม่ฆ่า)
      poisonDps: sk.poisonDps || 0,
      grenade: !!sk.grenade, // ลูกระเบิด (Bomber): ตกแล้วระเบิดสาดเป็นวง (ไม่ใช่ขวดยา)
      lob: !!sk.lob, // ปาเป็นวิถีโค้งลอยเหนือหัว ไม่ชนระหว่างทาง ตกแตกที่จุดที่เล็งไว้ แล้วระเบิดสาด (splashR) (ขวดยาของ Witch)
      lobT: shotDist / (sk.projectileSpeed || 400),
      splashR: sk.splashR || 0,
      lobH: Math.min(120, 40 + shotDist * 0.3), // ความสูงสุดของวิถี (ไว้วาด)
      landX: Math.max(0, Math.min(this.w, tx)), // จุดตก
      landY: Math.max(0, Math.min(this.h, ty)),
      potion: sk.potion || null,
      slowSplash: sk.slowOnHit || null,
      bleed: sk.bleed || 0, // โดนแล้วติดเลือดไหล/Wither กี่วินาที
      bleedDps: sk.bleedDps || 0,
      wither: !!sk.wither,
      soundPass: !!sk.soundPass, // เสียง (Luka): ทะลุกำแพงได้ แต่ดาเมจ/สติที่ทำลดลงครึ่งหนึ่งหลังผ่าน
      blue: !!sk.blue, // ธนูน้ำเงิน (Illusioner ร่างจริง): เรืองแสงน้ำเงิน ระเบิดสีน้ำเงิน
      blastSelf: !!sk.blastSelf, // ระเบิดโดนตัวที่โดนยิงด้วย (นอกเหนือดาเมจตรง)
      blastR: sk.blastR || 0, // ระเบิดตอนโดน: ศัตรูอื่นในรัศมี (px) โดนดาเมจ blastMult เท่าและกระเด็น
      blastMult: sk.blastMult || 0.6,
      flowers: sk.flowers || 0, // โดนแล้วดอกไม้ปรากฏรอบเป้าหมายกี่ดอก (Blossom)
      energyRefill: !!sk.energyRefill,
      flowerDist: sk.flowerDist || 64, // ดอกไม้อยู่ห่างจากจุดกึ่งกลางเป้าหมายกี่ px (ใกล้ตัวมาก ให้แทงทะลุไปเก็บได้)
      text: sk.texts ? sk.texts[Math.floor(this.rng() * sk.texts.length)] : null, // ข้อความบนกระสุนคำพูด
      mindDamage: sk.threeRange ? (hoopShot || !three ? sk.mindNear || 0 : sk.mindDamage) : sk.mindDamage || 0, // บั่นทอน (ลูกที่ไปโดนหน้าศัตรูระหว่างทาง = เบา)สติ/ความมั่นใจเท่าไรเมื่อโดน
      unblockable: !!sk.unblockable, // ปัดไม่ได้เลย: ดาบ/คลื่น/กระสุนอื่นไม่มีผล (Blossom)
      indestructible: !!sk.indestructible || !!sk.unblockable, // ปัดทิ้ง/ชนแล้วไม่แตก
      warpDone: [], // ตัวที่ถูกหอกวาร์ปเรียกมาแล้วในการปาครั้งนี้
      warp: sk.warp || null, // ตรีศูลที่ปา: โดนใครแล้วเรียกหอกวาร์ปมาแทงคนนั้น พอสิ้นสุดแล้ววาร์ปกลับมาหาเจ้าของ
      timeless: !!sk.timeless, // ไม่ได้รับผลของเวลา: ไม่ช้าลงในวงชะลอเวลา และทะลุมิติไปโดนคนที่ตัดเวลาได้ (ตรีศูล FuNx Prime)
      rip: !!sk.rip, // แหวกมิติ: หลบ (Meta Vision) ไม่ได้ และไม่โดนเกราะลดดาเมจ (Dimensional Trident ของ FuNx Prime)
      wrap: sk.wrap || 0, // หลุดขอบสนามแล้วทะลุมิติโผล่อีกฝั่ง (กี่ครั้ง) โดนซ้ำตัวเดิมได้อีก
      pierce: !!sk.pierce, // ทะลุเป้า: โดนแล้วบินต่อ โดนศัตรูแต่ละตัวได้ครั้งเดียวต่อลูก (โน้ต/คำพูดของ Luka)
      hits: [],
      hoop: hoopShot ? this.hoop : null,
      scoreMind: sk.mindDamage || 0, // ลงแป้น: ข่มขวัญศัตรูทุกคนเท่านี้ (3 แต้ม) / ครึ่งเดียวถ้า 2 แต้ม
      scoreDamage: three ? sk.damage || 0 : sk.damageNear || 0,
      shotT: shotDist / (sk.projectileSpeed || 400), // เวลาลอยถึงเป้า (ใช้วาดวิถีโค้งของลูกบาส)
      hoopT: hoopShot ? Math.max(0.05, (shotDist - this.hoop.r - (sk.projectileRadius || 20) * 0.6) / (sk.projectileSpeed || 400)) : 0, // เวลาที่ลูกถึงขอบห่วงจริง (ตอนนั้นลูกต้องอยู่สูงเท่าห่วงพอดี)
      shotDist,
      three, // ช็อต 3 แต้ม (ยิงจากไกล): ลงแล้วข่มขวัญหนัก
      shotNear: !!sk.threeRange && !three,
      owner: f,
      color: f.def.color,
      shape: sk.shape || "ball", // "ball" หรือ "note"
      noteKind: Math.floor(this.rng() * 3), // ให้ตัววาดเลือกหน้าตาโน้ตต่างๆ
      wobble: sk.wobble || 0, // ความกว้างการส่าย (px)
      wobbleFreq: sk.wobbleFreq || 10,
      knockback: sk.knockback || 0, // แรงผลักศัตรูตอนโดน (เช่นโน้ตของ Luka)
      bounces: sk.bounces || (sk.bank ? 3 : 0), // สะท้อนกำแพงได้อีกกี่ครั้ง (ลูกเตะของ Isagi / ลูกชิ่งของ Hiori)
      phase: this.rng() * Math.PI * 2,
      t: 0,
      spin: (this.rng() - 0.5) * 0.6,
    });
    if (sk.warp) {
      f.tridentAway++; // ตรีศูลออกจากมือ: อาวุธหาย + โล่ขึ้น จนกว่าจะถูกเรียกคืน
      this.events.push({ type: "tear", x: x + dx * 30, y: y + dy * 30, ang });
    }
    this.events.push({ type: "muzzle", x, y, sound: sk.sound || "shoot" });
  }

  // ---------- เตะหลอก/เตะจริง (feintkick): วิ่งไปที่ "บอลหลักบนสนาม" ทำท่าจะเตะแต่ไม่ได้เตะ (หลอก) แล้วเตะจริงใส่ศัตรูตรงๆ ทำซ้ำตาม pattern เช่น ["fake","real",...] ----------
  // ท่าหลอก: เหวี่ยงขาเฉยๆ บอลไม่ขยับ ทำให้ศัตรูเสียสติ/ความมั่นใจนิดหน่อย (fakeMind) / ท่าจริง: เตะตรงเข้าหาศัตรูไม่ชิ่ง (ใช้ค่า damage, kickSpeed ของท่านี้)
  // sk ใช้ค่าของ ballkick (chaseSpeed, kickSpeed, damage, knockback, volley*) + pattern, fakeMind
  _feintKickRun(f, enemy, sk, c, dt) {
    const pat = sk.pattern || ["fake", "real", "fake", "real"];
    if (c.fi === undefined) { c.fi = 0; c.wait = 0; c.flash = 0; }
    c.flash = Math.max(0, c.flash - dt);
    f.frame = c.flash > 0 ? "kick" : "idle";
    if (c.fi >= pat.length) { if (c.flash <= 0) c.t = sk.duration; return; } // เตะครบแล้ว: จบท่า
    if (c.wait > 0) { c.wait -= dt; return; } // เพิ่งเตะ/หลอก: ค้างท่านิดหนึ่ง
    const st = this._chaseBall(f, sk, dt, c); // บอลกำลังลอยอยู่ (และสวนวอลเลย์ไม่ได้) = "none" รอจนกว่าจะหยุด
    if (st === "none") f.dashTimer = 0;
    if (st === "reach") {
      const real = pat[c.fi] === "real";
      f.dashTimer = 0;
      c.kicked = true;
      c.fi++;
      c.flash = 0.3;
      if (real) {
        this._kickBall(f, enemy, Object.assign({}, sk, { bank: 0 }), 1, 1, 1, false); // เตะจริง: มีเพื่อน (Isagi) = ส่งให้ / ไม่มี = เตะตรงใส่ศัตรู
        c.wait = 0.25;
      } else { // หลอกว่าจะเตะ: เหวี่ยงขาแต่บอลไม่ขยับ
        if (enemy.team !== f.team && enemy.hp > 0 && sk.fakeMind) this._hurtMind(enemy, sk.fakeMind, enemy.x, enemy.y);
        const mate = this._passMate(f, sk, null); // มีเพื่อนให้ส่ง = หลอกส่งบอลด้วย (ทำท่าจะส่งให้เพื่อนแต่ไม่ได้ส่ง)
        this.events.push({ type: "feint", x: f.x, y: f.y, pass: !!mate, tx: mate ? mate.x : 0, ty: mate ? mate.y : 0 });
        if (mate && f.def.teamwork) { this._say(f, "หลอกส่ง…แล้วยิงเอง!", "plan"); this._ackLater(mate, "เข้าใจ!", 0.35); }
        c.wait = sk.feintPause !== undefined ? sk.feintPause : 0.35; // หยุดจังหวะหลอกก่อนเตะจริง
      }
    }
  }

  // ---------- เล็งลูกชิ่งกำแพง (bank shot) ----------
  // bank = จำนวนครั้งที่บอลเด้งกำแพงก่อนถึงศัตรู (เลข หรือรายการให้สุ่ม เช่น [1, 2])
  // หลักการ: สะท้อนตำแหน่งศัตรูข้ามกำแพงที่จะเด้ง (ภาพกระจก) แล้วเล็งตรงไปที่ภาพนั้น จากนั้นจำลองเส้นทางจริงเพื่อเช็คว่าเด้งครบจำนวนแล้วโดนจริง
  // คืนค่ามุมยิง (เรเดียน) สุ่มจากเส้นทางที่ใช้ได้ ไม่มีเส้นทางที่ใช้ได้ = null (ยิงตรงแทน)
  _bankAim(f, enemy, bank, rad) {
    const W = this.w, H = this.h;
    const n = Array.isArray(bank) ? bank[Math.floor(this.rng() * bank.length)] : bank;
    if (n <= 0) return null; // 0 = ยิงตรง ไม่ชิ่ง
    const refl = (p, wall) => (wall === 0 ? { x: 2 * rad - p.x, y: p.y } : wall === 1 ? { x: 2 * (W - rad) - p.x, y: p.y } : wall === 2 ? { x: p.x, y: 2 * rad - p.y } : { x: p.x, y: 2 * (H - rad) - p.y });
    const seqs = [];
    if (n <= 1) for (let a = 0; a < 4; a++) seqs.push([a]);
    else for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (a !== b) seqs.push([a, b]);
    const ok = [];
    for (const seq of seqs) {
      let t = { x: enemy.x, y: enemy.y };
      for (let i = seq.length - 1; i >= 0; i--) t = refl(t, seq[i]); // กำแพงแรกที่เด้งอยู่ท้ายสุดของการสะท้อน
      const ang = Math.atan2(t.y - f.y, t.x - f.x);
      // จำลองเส้นทางจริง
      let x = f.x, y = f.y, dx = Math.cos(ang), dy = Math.sin(ang), bounces = 0, good = false;
      for (let s = 0; s < 420; s++) {
        x += dx * 8; y += dy * 8;
        if (x < rad) { x = rad; dx = Math.abs(dx); bounces++; } else if (x > W - rad) { x = W - rad; dx = -Math.abs(dx); bounces++; }
        if (y < rad) { y = rad; dy = Math.abs(dy); bounces++; } else if (y > H - rad) { y = H - rad; dy = -Math.abs(dy); bounces++; }
        if (Math.hypot(x - enemy.x, y - enemy.y) <= enemy.r + rad * 0.5) { good = bounces === seq.length; break; }
        if (bounces > seq.length) break;
        if (this.map && this._pointInWall(x, y, rad)) break; // ชนกำแพงในแมพก่อนถึงศัตรู: เส้นทางนี้ใช้ไม่ได้
      }
      if (good) ok.push(ang);
    }
    return ok.length ? ok[Math.floor(this.rng() * ok.length)] : null;
  }

  _fireWave(f, enemy, sk) {
    const ang = Math.atan2(enemy.y - f.y, enemy.x - f.x);
    this.waves.push({
      x: f.x,
      y: f.y,
      ang,
      skName: sk.name,
      r: f.r * 0.6,
      r0: f.r * 0.6, // รัศมีเริ่มต้น ใช้คำนวณว่าคลื่นเดินทางมาไกลแค่ไหน
      speed: sk.waveSpeed,
      maxR: sk.waveRange,
      halfArc: ((sk.waveArcDeg || 80) * Math.PI) / 360, // ครึ่งหนึ่งของมุมกว้างของคลื่น
      damage: sk.damage, // ดาเมจเมื่อโดนที่ระยะใกล้
      soundPass: !!sk.soundPass, // เสียง (Luka): คลื่นผ่านกำแพงไปโดนได้ แต่ดาเมจลดครึ่ง
      damageFar: sk.damageFar !== undefined ? sk.damageFar : sk.damage, // ดาเมจเมื่อโดนที่ปลายระยะ
      stunNear: sk.stunNear || 0, // ติดสตั้นกี่วินาที ถ้าโดนในระยะใกล้
      stunRange: sk.stunRange !== undefined ? sk.stunRange : 0.35, // "ใกล้" = คลื่นเดินทางไม่เกินสัดส่วนนี้ของระยะทั้งหมด
      projectileEffect: sk.projectileEffect || "none", // "push" ผลักกระสุนศัตรู | "stop" ทำลายกระสุนศัตรู
      knockback: sk.knockback || 0,
      bleed: sk.bleed || 0, // โดนแล้วเลือดไหลกี่วินาที (bleedDps ต่อวินาที)
      bleedDps: sk.bleedDps || 0,
      wither: !!sk.wither,
      cdPenalty: sk.cdPenalty || 0, // โดนแล้วคูลดาวน์ทุกสกิลของศัตรูเพิ่มกี่วินาที (Greater Split: ทำลายสกิลศัตรู)
      style: sk.style || "", // รูปแบบการวาด: "sonicboom" = ลำแสงระเบิด | "roar" = วงคำรามรอบตัว | ไม่ใส่ = ส่วนโค้งปกติ
      mind: sk.waveMind || 0, // โดนคลื่นแล้วสติ/ความมั่นใจลดเท่านี้ (0-100)
      owner: f,
      color: sk.color || f.def.color,
      hits: [], // คนที่โดนคลื่นนี้ไปแล้ว (คลื่นลูกเดียวโดนคนเดียวกันได้ครั้งเดียว)
    });
    this.events.push({ type: "wave", x: f.x, y: f.y, sound: sk.sound || "wave", style: sk.style || "" });
  }

  // ---------- การเคลื่อนที่ ----------
  _move(f, dt) {
    const dashing = f.dashTimer > 0;
    if (dashing) f.dashTimer -= dt;
    const target = f.def.speed * (f.def.strongest ? f.def.strongest.speedMult : 1) * (dashing ? f.dashMult : 1) * (f.stun > 0 ? 0.25 : 1) * (f.slowT > 0 ? f.slowMult : 1) * (f.boostT > 0 ? 1.5 : 1) * (f.enchantT > 0 && f.enchant ? f.enchant.speed : 1) * (f.reinforce ? 1.12 : 1) * this._moveFatigue(f);
    const cur = Math.hypot(f.vx, f.vy) || 1;
    f.vx = (f.vx / cur) * target;
    f.vy = (f.vy / cur) * target;

    f.x += (f.vx + f.knockX) * dt;
    f.y += (f.vy + f.knockY) * dt;
    const decay = Math.exp(-5 * dt);
    f.knockX *= decay;
    f.knockY *= decay;

    if (f.x < f.r) { f.x = f.r; f.vx = Math.abs(f.vx); this._wallBounce(f); }
    if (f.x > this.w - f.r) { f.x = this.w - f.r; f.vx = -Math.abs(f.vx); this._wallBounce(f); }
    if (f.y < f.r) { f.y = f.r; f.vy = Math.abs(f.vy); this._wallBounce(f); }
    if (f.y > this.h - f.r) { f.y = this.h - f.r; f.vy = -Math.abs(f.vy); this._wallBounce(f); }
    if (this.map && f.def.name !== "Vex") this._wallPush(f); // Vex บินทะลุกำแพงได้
  }

  // ---------- แผนที่ใหญ่ (ป้อม Raid): กำแพง / นำทาง / เกิดในห้อง ----------
  setMap(map) {
    this.map = map;
    this._navG = {};
  }

  // วงกลมชนกำแพงสี่เหลี่ยม: ดันออก + สะท้อน/ไถลตามผนัง
  _wallPush(f) {
    for (let it = 0; it < 2; it++) {
      for (const wl of this.map.walls) {
        const cx = Math.max(wl.x, Math.min(wl.x + wl.w, f.x));
        const cy = Math.max(wl.y, Math.min(wl.y + wl.h, f.y));
        const dx = f.x - cx, dy = f.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 >= f.r * f.r) continue;
        let nx, ny, pen;
        if (d2 > 1e-6) { const d = Math.sqrt(d2); nx = dx / d; ny = dy / d; pen = f.r - d; }
        else {
          const l = f.x - wl.x, r = wl.x + wl.w - f.x, t = f.y - wl.y, b = wl.y + wl.h - f.y, m = Math.min(l, r, t, b);
          if (m === l) { nx = -1; ny = 0; pen = l + f.r; } else if (m === r) { nx = 1; ny = 0; pen = r + f.r; }
          else if (m === t) { nx = 0; ny = -1; pen = t + f.r; } else { nx = 0; ny = 1; pen = b + f.r; }
        }
        f.x += nx * pen; f.y += ny * pen;
        const vn = f.vx * nx + f.vy * ny;
        if (vn < 0) { f.vx -= 1.4 * vn * nx; f.vy -= 1.4 * vn * ny; }
        if (Math.hypot(f.vx, f.vy) < 1) { const a = Math.atan2(ny, nx) + (this.rng() - 0.5); f.vx = Math.cos(a); f.vy = Math.sin(a); }
        const kn = f.knockX * nx + f.knockY * ny;
        if (kn < 0) { f.knockX -= kn * nx; f.knockY -= kn * ny; }
      }
    }
  }

  // เส้นตรง (x0,y0)->(x1,y1) ตัดกำแพงหรือไม่ (ขยายกำแพงออก pad)
  _segBlocked(x0, y0, x1, y1, pad) {
    const dx = x1 - x0, dy = y1 - y0;
    for (const wl of this.map.walls) {
      let tmin = 0, tmax = 1, ok = true;
      const lo = [wl.x - pad, wl.y - pad], hi = [wl.x + wl.w + pad, wl.y + wl.h + pad];
      const o = [x0, y0], dd = [dx, dy];
      for (let a = 0; a < 2; a++) {
        if (Math.abs(dd[a]) < 1e-9) { if (o[a] < lo[a] || o[a] > hi[a]) { ok = false; break; } }
        else {
          let t1 = (lo[a] - o[a]) / dd[a], t2 = (hi[a] - o[a]) / dd[a];
          if (t1 > t2) { const q = t1; t1 = t2; t2 = q; }
          tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
          if (tmin > tmax) { ok = false; break; }
        }
      }
      if (ok) return true;
    }
    return false;
  }

  _navGrid(inf) {
    if (this._navG[inf]) return this._navG[inf];
    const C = 30, nx = Math.ceil(this.w / C), ny = Math.ceil(this.h / C);
    const blk = new Uint8Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = (i + 0.5) * C, y = (j + 0.5) * C;
      let b = x < inf || y < inf || x > this.w - inf || y > this.h - inf;
      if (!b) for (const wl of this.map.walls) if (x > wl.x - inf && x < wl.x + wl.w + inf && y > wl.y - inf && y < wl.y + wl.h + inf) { b = true; break; }
      blk[j * nx + i] = b ? 1 : 0;
    }
    return (this._navG[inf] = { C, nx, ny, blk });
  }

  // จุดที่ควรเดินไปเพื่อไปหา t: เห็นกันตรงๆ = ไปตรงๆ, ถูกกำแพงกั้น = หาทางด้วย BFS บนกริดแล้วดึงเส้นให้ตรงที่สุด
  _navPoint(f, t) {
    const c = f._nav;
    if (c && c.tm > this.time && Math.hypot(c.ex - t.x, c.ey - t.y) < 70) return c.p;
    const pad = f.r * 0.9;
    let res = t;
    if (this._segBlocked(f.x, f.y, t.x, t.y, pad)) {
      const g = this._navGrid(f.r > 34 ? 56 : 32);
      const free = (x, y) => { // เซลล์ว่างที่ใกล้จุดนี้สุด
        let ci = Math.max(0, Math.min(g.nx - 1, Math.floor(x / g.C))), cj = Math.max(0, Math.min(g.ny - 1, Math.floor(y / g.C)));
        if (!g.blk[cj * g.nx + ci]) return cj * g.nx + ci;
        for (let r = 1; r < 8; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          const i = ci + di, j = cj + dj;
          if (i >= 0 && j >= 0 && i < g.nx && j < g.ny && !g.blk[j * g.nx + i]) return j * g.nx + i;
        }
        return -1;
      };
      const s = free(f.x, f.y), e = free(t.x, t.y);
      if (s >= 0 && e >= 0) {
        const par = new Int32Array(g.nx * g.ny).fill(-2);
        const q = [e]; par[e] = -1;
        let found = s === e;
        for (let h = 0; h < q.length && !found; h++) {
          const u = q[h], ui = u % g.nx, uj = (u / g.nx) | 0;
          for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const i = ui + di, j = uj + dj;
            if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) continue;
            const v = j * g.nx + i;
            if (par[v] !== -2 || g.blk[v]) continue;
            par[v] = u; q.push(v);
            if (v === s) { found = true; break; }
          }
        }
        if (found) {
          let u = s, best = null;
          for (let k = 0; k < 60 && u >= 0; k++) {
            const px = ((u % g.nx) + 0.5) * g.C, py = (((u / g.nx) | 0) + 0.5) * g.C;
            if (k > 0 && !this._segBlocked(f.x, f.y, px, py, pad)) best = { x: px, y: py };
            u = par[u];
          }
          if (best) res = best;
        }
      }
    }
    f._nav = { p: res, ex: t.x, ey: t.y, tm: this.time + 0.2 + this.rng() * 0.1 };
    return res;
  }

  // เห็นกันตรงๆ ไหม (แคช 0.1 วิ ต่อคู่)
  _los(a, b) {
    const c = a._losC || (a._losC = new Map());
    const e = c.get(b);
    if (e && this.time - e.t < 0.1) return e.v;
    const v = !this._segBlocked(a.x, a.y, b.x, b.y, 0);
    c.set(b, { t: this.time, v });
    return v;
  }

  // ยุทธวิธีใช้กำแพงของฝั่งศัตรูสายยิง (Pillager/Evoker/Witch/Illusioner/กัปตัน): คืน true = จัดการการเดินเองแล้ว
  //   ใกล้พร้อมยิง (คูลดาวน์เหลือน้อย) -> "โผล่" ไปจุดที่เห็นเป้าในระยะ โดยชอบจุดที่มีหลังกำแพงอยู่ใกล้ๆ
  //   ยิงเสร็จ/เลือดน้อย/ถูกเข้าประชิด -> "หลบ" ไปจุดที่ผู้เล่นทุกคนมองไม่เห็น (หลังกำแพง/เสา) รอรีโหลด
  //   พวกขว้างขวดยา (Witch) ยืนหลังกำแพงแล้วขว้างข้ามกำแพงได้เลย
  _tactic(f, enemy, dt) {
    if (f.team !== 1 || f.minion && !f.reinforce || f.def.squadRole === "support" || f.def.name === "Vex") return false;
    const shoot = f.skills.map((k, i) => ({ k, i })).filter((o) => o.k.type === "projectile" || o.k.type === "fangs");
    if (!shoot.length) return false;
    if (f.stun > 0) return true;
    const heroes = this._foes(f).filter((g) => g.hp > 0);
    if (!heroes.length) return false;
    const T = f._tac || (f._tac = { t: 0, goal: null, mode: "peek" });
    T.t -= dt;
    if (T.t <= 0 || !T.goal) {
      T.t = 0.4 + this.rng() * 0.2;
      const lobOnly = shoot.every((o) => o.k.lob);
      const ready = shoot.some((o) => f.cds[o.i] <= 0.9 && !(o.k.energyCost && f.energy < o.k.energyCost));
      const nd = this._nearestFoeDist(f);
      const threatened = f.hp < f.maxHp * 0.45 || nd < 170;
      const rng = Math.max(...shoot.map((o) => o.k.maxRange || (o.k.lob ? 340 : 520)));
      const ideal = f.def.kite ? Math.min(rng, f.def.kite.keep * 1.2) : Math.min(rng, 380);
      T.mode = lobOnly ? "lob" : ready && !threatened ? "peek" : "cover";
      const hide = (x, y) => heroes.every((g) => this._segBlocked(x, y, g.x, g.y, 4)); // ทุกคนมองไม่เห็นจุดนี้
      const cands = [];
      for (let k = 0; k < 14; k++) for (const r of [90, 200, 320]) cands.push({ x: f.x + Math.cos((k / 14) * 6.283) * r, y: f.y + Math.sin((k / 14) * 6.283) * r });
      for (let k = 0; k < 12; k++) cands.push({ x: enemy.x + Math.cos((k / 12) * 6.283) * ideal, y: enemy.y + Math.sin((k / 12) * 6.283) * ideal });
      let best = null, bs = Infinity;
      for (const c of cands) {
        if (c.x < 70 || c.y < 70 || c.x > this.w - 70 || c.y > this.h - 70 || this._pointInWall(c.x, c.y, f.r + 10)) continue;
        const travel = Math.hypot(c.x - f.x, c.y - f.y) * (this._segBlocked(f.x, f.y, c.x, c.y, f.r * 0.9) ? 1.7 : 1);
        const d = Math.hypot(c.x - enemy.x, c.y - enemy.y);
        let sc = travel;
        if (T.mode === "peek") {
          if (this._segBlocked(c.x, c.y, enemy.x, enemy.y, 4)) continue; // ต้องเห็นเป้า
          sc += Math.abs(d - ideal) * 0.7;
          if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this._pointInWall(c.x + dx * 70, c.y + dy * 70, 0))) sc -= 60; // มีกำแพงอยู่ข้างๆ ไว้หลบต่อ
        } else if (T.mode === "lob") {
          if (!hide(c.x, c.y) || d > rng * 0.9 || d < 120) continue; // ซ่อนหลังกำแพง แต่ยังขว้างถึง
          sc += Math.abs(d - ideal) * 0.4;
        } else {
          if (!hide(c.x, c.y)) continue;
          if (threatened) sc -= Math.min(d, 400) * 0.5; // โดนบี้อยู่: ยิ่งไกลศัตรูยิ่งดี
        }
        if (sc < bs) { bs = sc; best = c; }
      }
      T.goal = best || null;
    }
    if (!T.goal) return false; // ไม่เจอจุดดีๆ: ใช้การเดินเข้าหาเป้าแบบเดิม
    const gd = Math.hypot(T.goal.x - f.x, T.goal.y - f.y);
    if (gd > 36) this._steer(f, { x: T.goal.x, y: T.goal.y, nav: true }, 5 * dt);
    else if (T.mode === "peek" && this._los(f, enemy)) this._steer(f, { x: f.x - (enemy.y - f.y), y: f.y + (enemy.x - f.x) }, 2 * dt); // ถึงที่แล้วขยับข้างๆ ไม่ยืนนิ่งให้โดนเล็ง
    return true;
  }

  // แผนที่ใหญ่: ตัวที่อยู่ไกล/ถูกกำแพงบังต้องเดินเข้าหาเป้าเอง (ไม่งั้นเด้งไปมาไม่เจอกัน)
  _hunt(f, enemy, dt) {
    if (f.stun > 0 || enemy === f) return;
    const d = Math.hypot(enemy.x - f.x, enemy.y - f.y);
    const los = this._los(f, enemy);
    const k = f.def.kite;
    if (!los || (!k && d > f.r + enemy.r + 230) || (k && d > k.keep * 1.7)) this._steer(f, enemy, 4 * dt);
  }

  // เกิดในห้องของป้อม (ห้องที่อยู่ห่างผู้เล่น) พร้อมโจมตีได้ทันที / at = เกิดรอบจุดนี้ (พวกที่กัปตันเรียก)
  _spawnInRoom(def, at, room) {
    const heroes = this.fighters.filter((f) => f.team === 0 && f.hp > 0);
    const near = (x, y) => heroes.reduce((m, h) => Math.min(m, Math.hypot(h.x - x, h.y - y)), Infinity);
    let rm = room || null, cx, cy;
    if (at) { cx = at.x; cy = at.y; }
    else {
      const rooms = this.map.rooms.filter((r) => r.kind === "room");
      let cand = rooms.filter((r) => near(r.x + r.w / 2, r.y + r.h / 2) > 420 && r.id !== this._lastRoom);
      if (!cand.length) cand = rooms.filter((r) => r.id !== this._lastRoom);
      rm = cand[Math.floor(this.rng() * cand.length)];
      this._lastRoom = rm.id;
      const sp = rm.spawns[Math.floor(this.rng() * rm.spawns.length)];
      cx = sp.x; cy = sp.y;
    }
    const n = def.pack || 1;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + this.rng();
      const rr = n > 1 || at ? def.radius * 2.4 : 0;
      let px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
      if (this._segBlocked(cx, cy, px, py, 0) || this._pointInWall(px, py, def.radius)) { px = cx; py = cy; }
      const tgt = heroes.length ? heroes.reduce((m, h) => (Math.hypot(h.x - px, h.y - py) < Math.hypot(m.x - px, m.y - py) ? h : m)) : { x: this.w / 2, y: this.h / 2 };
      const f = this._makeFighter(n > 1 ? Object.assign({}, def) : def, px, py, Math.atan2(tgt.y - py, tgt.x - px));
      f.team = 1; f.idx = -1; f.skin = def.skin; f.isEnemy = true;
      this.fighters.push(f);
      this.events.push({ type: "enemySpawn", x: px, y: py, boss: !!def.boss, room: rm ? rm.id : null });
    }
  }

  _pointInWall(x, y, r) {
    for (const wl of this.map.walls) if (x > wl.x - r && x < wl.x + wl.w + r && y > wl.y - r && y < wl.y + wl.h + r) return true;
    return false;
  }

  _wallBounce(f) {
    // สุ่มมุมนิดหน่อย กันบอลวนซ้ำเส้นทางเดิมไม่จบ
    this._rotate(f, (this.rng() - 0.5) * 0.25);
    // กันเด้งแนวนอน/แนวตั้งล้วนจนเกมค้าง
    const minComp = f.def.speed * 0.2;
    if (Math.abs(f.vx) < minComp) f.vx = minComp * (f.vx < 0 ? -1 : 1);
    if (Math.abs(f.vy) < minComp) f.vy = minComp * (f.vy < 0 ? -1 : 1);
  }

  _rotate(f, ang) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const nx = f.vx * c - f.vy * s;
    const ny = f.vx * s + f.vy * c;
    f.vx = nx;
    f.vy = ny;
  }

  // ตัวละครชนกัน: เด้งออกจากกันเฉยๆ ไม่มีดาเมจ ยกเว้นสกิลพุ่งชนที่ทำดาเมจเมื่อชนศัตรู
  _fighterCollision(a, b) {
    if ((a.cast && a.cast.sk.passThrough) || (b.cast && b.cast.sk.passThrough)) return; // Triple Threat: แทงพุ่งทะลุตัวศัตรูไป ไม่ชนกัน
    if (a === this.eraser || b === this.eraser) return; // คนที่ตัดเวลาอยู่นอกความจริง ตัวละครเดินทะลุกันได้
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const minDist = a.r + b.r;
    if (dist >= minDist) return;

    const nx = dx / dist;
    const ny = dy / dist;
    const overlap = minDist - dist;

    a.x -= (nx * overlap) / 2;
    a.y -= (ny * overlap) / 2;
    b.x += (nx * overlap) / 2;
    b.y += (ny * overlap) / 2;

    // เด้งออกจากกันตามแนวปะทะ (มวลเท่ากัน = สลับส่วนประกอบตามแนวนั้น)
    const va = a.vx * nx + a.vy * ny;
    const vb = b.vx * nx + b.vy * ny;
    a.vx += (vb - va) * nx;
    a.vy += (vb - va) * ny;
    b.vx += (va - vb) * nx;
    b.vy += (va - vb) * ny;
    this._rotate(a, (this.rng() - 0.5) * 0.3);
    this._rotate(b, (this.rng() - 0.5) * 0.3);

    if (a.team === b.team) return; // เพื่อนร่วมทีมชนกันแค่เด้ง ไม่มีดาเมจ
    this._dashHit(a, b, nx, ny);
    this._dashHit(b, a, -nx, -ny);
    this._ramHit(a, b, nx, ny);
    this._ramHit(b, a, -nx, -ny);
  }

  // ทิ้งอาวุธแล้ว: ใช้การชนตัวโจมตีแทน (ดาเมจ = ramDamage ของอาวุธ ไม่ใส่ = เท่าดาเมจอาวุธ)
  _ramHit(att, tgt, nx, ny) {
    if (!att.disarmed || att.ramCd > 0 || tgt.hp <= 0) return;
    const wp = att.weapon;
    att.ramCd = 0.6;
    this._damage(tgt, this._out(att, wp.ramDamage !== undefined ? wp.ramDamage : wp.damage), att.x + nx * att.r, att.y + ny * att.r, true);
    this._knock(tgt, nx, ny, wp.ramKnockback !== undefined ? wp.ramKnockback : wp.knockback || 0);
    if (att.cast && att.cast.hr) att.cast.hr.struck = true;
    this.events.push({ type: "ram", x: att.x + nx * att.r, y: att.y + ny * att.r });
  }

  // ทำลายการ์ด (Ravager พุ่งชน): เป้าหมายที่กำลังตั้งการ์ด (guardT จากสกิล / ยกบล็อก blockT / บล็อกพร้อมใช้) ถูกปลดการ์ด บล็อกใช้ซ้ำไม่ได้ทันที และสตั้น
  _breakGuard(tgt, sk) {
    const bl = tgt.def.block;
    const guarding = tgt.guardT > 0 || tgt.blockT > 0 || (bl && tgt.blockCd <= 0);
    if (!guarding) return false;
    tgt.guardT = 0;
    tgt.blockT = 0;
    if (bl) tgt.blockCd = Math.max(tgt.blockCd, bl.cd); // บล็อกอยู่ในคูลดาวน์: ดาเมจครั้งนี้จึงไม่ถูกลด
    tgt.stun = Math.max(tgt.stun, sk.guardBreakStun || 1.5);
    this.events.push({ type: "guardBreak", x: tgt.x, y: tgt.y });
    return true;
  }

  // สกิลพุ่ง: ชนศัตรูครั้งแรกในการพุ่งแต่ละครั้งเท่านั้นที่เป็นดาเมจ
  _dashHit(attacker, target, nx, ny) {
    const c = attacker.cast;
    if (!c || c.sk.type !== "dash" || c.hit) return;
    c.hit = true;
    const dsk = c.sk;
    // ตัวคูณดาเมจพิเศษ (Onrush): เป้าเลือดต่ำกว่า lowHpBelow = x lowHpMult, ฆ่าได้ครั้งก่อน = x killMult (chainMult)
    // ทุกตัวคูณรวมกับ E.G.O. แล้วถูกจำกัดที่ maxMult
    let mult = this._dmgMult(attacker, target);
    if (dsk.lowHpMult && target.hp < target.maxHp * (dsk.lowHpBelow || 0.5)) mult *= dsk.lowHpMult;
    if (dsk.killChain && attacker.chainMult > 1) mult *= attacker.chainMult;
    if (dsk.maxMult) mult = Math.min(dsk.maxMult, mult);
    if (dsk.killChain) attacker.chainMult = 1;
    if (dsk.breakGuard) this._breakGuard(target, dsk); // ทำลายการ์ดก่อนคิดดาเมจ จะได้ไม่ถูกลดดาเมจ
    this._damage(target, this._out(attacker, dsk.damage * mult), attacker.x + nx * attacker.r, attacker.y + ny * attacker.r, true);
    if (attacker.def.fxStyle) this.events.push({ type: "impact", x: attacker.x + nx * attacker.r, y: attacker.y + ny * attacker.r, ang: Math.atan2(ny, nx), power: dsk.damage * mult, fx: "dash", owner: attacker });
    if (target.hp <= 0) this._noteKill(attacker);
    if (dsk.killChain && target.hp <= 0) {
      // ฆ่าได้: ครั้งต่อไปดาเมจ x killMult แล้วพุ่งใส่ตัวต่อไปทันที (ไม่รอคูลดาวน์) ทำซ้ำได้ไม่จำกัด
      attacker.chainMult = dsk.killMult || 3;
      attacker.chainCount = (attacker.chainCount || 0) + 1;
      attacker.forceSkill = c.i;
      attacker.cast = null;
      attacker.frame = "idle";
      attacker.dashTimer = 0;
      attacker.gcd = 0;
      attacker.cds[c.i] = 0;
      this.events.push({ type: "onrushChain", x: attacker.x, y: attacker.y, count: attacker.chainCount, mult: attacker.chainMult });
      return;
    }
    const kb = c.sk.knockback || 0;
    this._knock(target, nx, ny, kb);
    attacker.combatT = 0;
    this._duelExtend(attacker, target);
    this._applyExtras(target, c.sk);
    if (c.sk.rechain) { // Onrush: โดนแล้วใช้ซ้ำได้ทันที
      attacker.cds[c.i] = Math.min(attacker.cds[c.i], c.sk.rechainCd || 0.8);
      attacker.gcd = 0;
    }
    if (c.sk.slowDuration) { // Lunge: ชะลอศัตรู
      target.slowT = Math.max(target.slowT, c.sk.slowDuration);
      target.slowMult = c.sk.slowMult !== undefined ? c.sk.slowMult : 0.3;
    }
    if (c.sk.heal) { // Lunge โดนฮีโร่ = ฟื้นเลือด
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + c.sk.heal);
      this.events.push({ type: "heal", x: attacker.x, y: attacker.y, amount: c.sk.heal });
    }
  }

  // ---------- บาสเกตบอล: ลงห่วง / dunk / ลูกตกพื้น ----------
  // ลงห่วง: ข่มขวัญศัตรูทุกคน + ดาเมจเลือด
  _scoreBasket(owner, mind, dmg) {
    for (const foe of this._foes(owner)) {
      if (foe.hp <= 0) continue;
      this._hurtMind(foe, mind, foe.x, foe.y);
      if (dmg) this._damage(foe, dmg, foe.x, foe.y);
    }
  }

  // ลูกบาสหลุดจากห่วงแล้วตกลงพื้น (ลงตาข่าย = ร่วงตรงๆ / ชนห่วง = เด้งออกด้านข้างก่อนตก)
  _dropBall(h, scored, r) {
    const side = this.rng() < 0.5 ? -1 : 1;
    this.looseBalls.push({
      x: h.x + (scored ? 0 : side * h.r * 0.9),
      y: h.y + 6,
      z: 58, // ความสูงจากพื้น (px) วาดเป็นระยะยกลูก
      vx: scored ? (this.rng() - 0.5) * 30 : side * (70 + this.rng() * 60),
      vy: scored ? 20 : 50 + this.rng() * 80,
      vz: scored ? 0 : 170 + this.rng() * 80,
      r: r || 20,
      t: 0,
      bounces: 0,
      rest: 0,
      spin: side,
    });
  }

  _updateLooseBalls(dt) {
    const G = 900;
    for (const b of this.looseBalls) {
      b.t += dt;
      if (b.rest > 0) { b.rest += dt; continue; }
      b.vz -= G * dt;
      b.z += b.vz * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); }
      if (b.x > this.w - b.r) { b.x = this.w - b.r; b.vx = -Math.abs(b.vx); }
      if (b.y > this.h - b.r) { b.y = this.h - b.r; b.vy = -Math.abs(b.vy); }
      if (b.z <= 0) {
        b.z = 0;
        const impact = -b.vz;
        if (impact > 60) this.events.push({ type: "floorBall", x: b.x, y: b.y, power: impact }); // เสียงเด้งพื้น (ตาบอดได้ยิน)
        b.bounces++;
        b.vz = impact * 0.5;
        b.vx *= 0.65;
        b.vy *= 0.65;
        if (b.bounces >= 4 || b.vz < 50) { b.vz = 0; b.vx = b.vy = 0; b.rest = 0.001; } // หยุดนิ่ง แล้วค่อยๆ จางหาย
      }
    }
    this.looseBalls = this.looseBalls.filter((b) => b.rest < 1.2);
  }

  // dunk / lay up: วิ่งเข้าไปใต้ห่วง กระโดด แล้วทำคะแนน (เกิดแทนการชู้ตเมื่อยืนใกล้แป้นมาก)
  _dunkRun(f, sk, c) {
    const h = this.hoop;
    const d = c.dunk;
    if (!h || !d) { c.t = sk.duration; return; }
    const tx = h.x;
    const ty = h.y + h.r + f.r * 0.5;
    const e = Math.min(1, c.t / 0.4);
    const ease = 1 - (1 - e) * (1 - e);
    f.x = d.sx + (tx - d.sx) * ease;
    f.y = d.sy + (ty - d.sy) * ease;
    const len = Math.hypot(tx - f.x, ty - f.y) || 1;
    f.vx = ((tx - f.x) / len) * 1 + (tx - d.sx >= 0 ? 0.01 : -0.01); // ให้ตัวหันไปทางแป้น (ความเร็วถูกปรับเป็นค่าปกติใน _move)
    f.vy = ((ty - f.y) / len) * 1;
    const peak = d.style === "dunk" ? 56 : 38;
    const u = Math.max(0, Math.min(1, (c.t - 0.25) / 0.5));
    f.lift = Math.sin(u * Math.PI) * peak;
    if (!d.done && c.t >= 0.55) {
      d.done = true;
      const base = d.style === "dunk" ? 0.95 : 0.82;
      const scored = this.rng() < base * (1 - 0.6 * (f.mind / 100));
      this.events.push({ type: "dunk", style: d.style, x: h.x, y: h.y });
      this.events.push({ type: "hoop", scored, three: false, dunk: d.style, x: h.x, y: h.y });
      if (scored) {
        const mind = d.style === "dunk" ? sk.mindDunk !== undefined ? sk.mindDunk : (sk.mindDamage || 0) * 0.7 : sk.mindLayup !== undefined ? sk.mindLayup : (sk.mindDamage || 0) * 0.5;
        const dmg = d.style === "dunk" ? (sk.dunkDamage !== undefined ? sk.dunkDamage : (sk.damageNear || 0) + 2) : sk.damageNear || 0;
        this._scoreBasket(f, mind, dmg);
      } else this.events.push({ type: "rim", x: h.x, y: h.y });
      this._dropBall(h, scored, 20);
    }
  }

  // ---------- กระสุน / โน้ต ----------
  // ---------- หอกวาร์ป (FuNx Prime) ----------
  // ตัวที่โดนตรีศูลที่ปา (ตัวละ 1 เล่มต่อการปา 1 ครั้ง ไม่จำกัดจำนวนตัว) จะถูกหอกวาร์ปโผล่ที่สุ่มรอบตัวแล้วพุ่งแทง
  // แทงเสร็จหอกวาร์ปพุ่งต่อไปหายเข้ากำแพง (ไม่กลับมา) พอหอกวาร์ปหายหมดทุกเล่ม ตรีศูลจริงถึงจะวาร์ปกลับมาหา FuNx
  // หอกวาร์ปไม่ทำให้เกิดหอกซ้ำ (ไม่ต่อโซ่)
  _warpSpawn(owner, target, w) {
    const a = this.rng() * Math.PI * 2;
    const d = w.minDist + this.rng() * (w.maxDist - w.minDist);
    const x = Math.max(20, Math.min(this.w - 20, target.x + Math.cos(a) * d));
    const y = Math.max(20, Math.min(this.h - 20, target.y + Math.sin(a) * d));
    owner.tridentAway++;
    this.spears.push({ owner, target, x, y, phase: "tele", t: 0, ang: Math.atan2(target.y - y, target.x - x), warp: w });
    this.events.push({ type: "rift", x, y, color: owner.def.color });
  }

  _updateSpears(dt) {
    for (const s of this.spears) {
      s.t += dt;
      const o = s.owner;
      if (o.hp <= 0) { s.phase = "gone"; continue; }
      if (s.phase === "tele" || s.phase === "strike" || s.phase === "stuck") {
        const t = s.target;
        if (t.hp <= 0) { s.phase = "exit"; s.t = 0; } // เป้าตายก่อนถึง (หอกวาร์ปทะลุมิติไปโดนคนที่ตัดเวลาได้): พุ่งต่อไปหายเข้ากำแพง
        else if (s.phase === "tele") {
          s.ang = Math.atan2(t.y - s.y, t.x - s.x);
          if (s.t >= s.warp.tele) { s.phase = "strike"; s.t = 0; }
        } else if (s.phase === "strike") {
          const dx = t.x - s.x, dy = t.y - s.y, dist = Math.hypot(dx, dy) || 1;
          s.ang = Math.atan2(dy, dx);
          const step = s.warp.speed * dt;
          if (dist <= t.r + 12 || dist <= step) {
            this._damage(t, this._out(o, s.warp.damage), t.x - (dx / dist) * t.r, t.y - (dy / dist) * t.r, true);
            this._breakTime(t, o);
            this._knock(t, dx, dy, s.warp.knockback || 0);
            this.events.push({ type: "slash", x: t.x, y: t.y, ang: s.ang });
            s.phase = "stuck"; s.t = 0;
          } else { s.x += (dx / dist) * step; s.y += (dy / dist) * step; }
          if (s.t > 1.2) { s.phase = "exit"; s.t = 0; }
        } else if (s.t >= 0.12) { s.phase = "exit"; s.t = 0; } // แทงแล้วค้างแวบเดียว ก่อนวาร์ปหายเข้ากำแพง
      } else if (s.phase === "exit") {
        // พุ่งตามทิศเดิมจนทะลุขอบสนาม = วาร์ปหายเข้ากำแพง
        const step = (s.warp ? s.warp.speed : 1400) * dt;
        s.x += Math.cos(s.ang) * step; s.y += Math.sin(s.ang) * step;
        if (s.x < 0 || s.x > this.w || s.y < 0 || s.y > this.h || s.t > 2) {
          this.events.push({ type: "rift", x: Math.max(0, Math.min(this.w, s.x)), y: Math.max(0, Math.min(this.h, s.y)), color: o.def.color });
          s.phase = "gone";
        }
      } else if (s.phase === "wait") {
        // ตรีศูลจริงรอที่สุดทางจนหอกวาร์ปของเจ้าของหายหมด แล้วค่อยวาร์ปกลับ
        if (!this.spears.some((q) => q !== s && q.owner === o && q.phase !== "gone" && !q.main)) {
          // เรียกคืน: ตรีศูลตัวต้นไม่บินกลับ แค่วาร์ปมาอยู่ในมือเลย (อาวุธกลับมือ โล่หาย)
          s.phase = "gone";
          this.events.push({ type: "rift", x: s.x, y: s.y, color: o.def.color });
          this.events.push({ type: "rift", x: o.x, y: o.y, color: o.def.color });
        }
      } else if (s.phase === "return") {
        const dx = o.x - s.x, dy = o.y - s.y, dist = Math.hypot(dx, dy) || 1;
        s.ang = Math.atan2(dy, dx);
        const step = 1700 * dt;
        if (dist <= o.r + 6 || dist <= step) { s.phase = "gone"; this.events.push({ type: "rift", x: o.x, y: o.y, color: o.def.color }); }
        else { s.x += (dx / dist) * step; s.y += (dy / dist) * step; }
      }
    }
    for (const s of this.spears) if (s.phase === "gone") s.owner.tridentAway = Math.max(0, s.owner.tridentAway - 1);
    this.spears = this.spears.filter((s) => s.phase !== "gone");
  }

  // ตรีศูลมิติฉีกเวลา: ตัวที่กำลังเร่งเวลา/ชะลอเวลา/ตัดเวลาอยู่ ถูกทำลายสกิลเวลานั้นทันที (และเลิกถูกเร่ง)
  _breakTime(t, by) {
    if (!t || t.hp <= 0 || !t.cast) { if (t) t.hasteT = 0; return; }
    const ty = t.cast.sk.type;
    t.hasteT = 0;
    if (ty === "timeerase") { this._endTimeErase(t, by, true); }
    else if (ty === "timeaccel" || ty === "timeslow") {
      t.cast = null; t.frame = "idle"; t.dashTimer = 0; t.gcd = 0.5;
      if (this.slower === t) this.slower = null;
    } else return;
    this.events.push({ type: "timeBreak", x: t.x, y: t.y });
  }

  // ---------- ปาดมิติวาร์ป/แดช 3 รอบ (FuNx Prime) ----------
  // ปาดมิติออกแล้วเข้าไปในรอยแยก: แดชได้สูงสุด dashes รอบ แต่ละรอบเลือกตามสถานการณ์
  //   dodge = มีกระสุน/คลื่น/การพุ่งของศัตรูกำลังมาถึง -> แดชหลบไปด้านข้าง
  //   retreat = ศัตรูอยู่ใกล้และเลือดน้อย (หรือเพิ่งโจมตีไปแล้ว) -> แดชถอยสร้างระยะห่าง
  //   warp = ปาดมิติแล้ววาร์ปไปประชิดด้านหลังศัตรู ฟันทันที (รอบแรกที่ไม่มีอะไรต้องหลบ)
  //   approach = ศัตรูไกล -> แดชเข้าหาแล้วแทงตอนถึง
  // ระหว่างแดช/วาร์ปเข้าเฟส (phaseT) ไม่โดนดาเมจ
  _incomingThreat(f, sk) {
    const horizon = (sk && sk.threatRange) || 300;
    let best = null, bt = Infinity;
    const consider = (px, py, vx, vy, rr) => { // ของที่กำลังพุ่งมาหา f: หาเวลาเข้าใกล้สุด + ระยะที่พลาด
      const sp = Math.hypot(vx, vy); if (sp < 40) return;
      const ux = vx / sp, uy = vy / sp, rx = f.x - px, ry = f.y - py;
      const along = rx * ux + ry * uy; if (along < 0 || along > horizon) return;
      const miss = Math.abs(rx * uy - ry * ux);
      if (miss > f.r + rr + 22) return;
      const tt = along / sp;
      if (tt < bt) { bt = tt; best = { ux, uy, side: Math.sign(rx * uy - ry * ux) || 1, t: tt }; }
    };
    for (const p of this.projectiles) {
      if (p.owner.team === f.team || p.dead || p.hoop) continue;
      consider(p.x, p.y, (p.dx || 0) * (p.speed || 0), (p.dy || 0) * (p.speed || 0), p.r || 10);
    }
    for (const g of this._foes(f)) { // ศัตรูกำลังพุ่งเข้าหา
      if (g.dashTimer > 0 && g !== this.eraser) consider(g.x, g.y, g.vx, g.vy, g.r);
    }
    return best;
  }

  _clampArena(f, x, y) {
    return [Math.max(f.r + 4, Math.min(this.w - f.r - 4, x)), Math.max(f.r + 4, Math.min(this.h - f.r - 4, y))];
  }

  _riftDashRun(f, enemy, sk, c, dt) {
    if (!c.rd) c.rd = { sp: Math.hypot(f.vx, f.vy) || f.def.speed, n: 0, mode: "wait", t: 0, wait: sk.openT || 0.22, opened: false, struckLast: false, log: [] };
    const R = c.rd, max = sk.dashes || 3;
    if (!R.opened) { R.opened = true; this.events.push({ type: "riftOpen", x: f.x, y: f.y, ang: Math.atan2(enemy.y - f.y, enemy.x - f.x), color: f.def.color }); } // ปาดมิติเปิดทาง
    f.weaponAng = Math.atan2(enemy.y - f.y, enemy.x - f.x);
    if (R.mode === "wait") {
      R.wait -= dt;
      if (R.wait > 0) return;
      if (R.n >= max || enemy.hp <= 0) { c.t = sk.duration; return; }
      this._riftDashPlan(f, enemy, sk, R);
    }
    if (R.mode === "dash") {
      R.t += dt;
      const k = Math.min(1, R.t / R.dur), e = k * k * (3 - 2 * k);
      const x = R.x0 + (R.x1 - R.x0) * e, y = R.y0 + (R.y1 - R.y0) * e;
      f.x = x; f.y = y; // ไม่แตะความเร็ว: ถ้าท่าโดนตัดกลางทางตัวก็ยังเคลื่อนที่ต่อ (เคยตั้ง 0 แล้วยืนนิ่งหลังวาร์ป)
      f.phaseT = Math.max(f.phaseT || 0, 0.08);
      if (R.t % 0.04 < dt) this.events.push({ type: "riftAfter", x, y, color: f.def.color });
      if (k >= 1) this._riftDashLand(f, enemy, sk, R);
    }
  }

  _riftDashPlan(f, enemy, sk, R) {
    const dx = enemy.x - f.x, dy = enemy.y - f.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    const th = this._incomingThreat(f, sk);
    const lowHp = f.hp < f.maxHp * 0.4;
    let kind;
    const sealed = enemy.silence > 0 || enemy.sealedT > 0;
    if (th) kind = "dodge";
    else if (sealed) kind = "warp"; // คอมโบกับ Yamin: ศัตรูถูกผนึกสกิล = วาร์ปเข้าฟันต่อเนื่อง ไม่ต้องถอย
    else if (R.n === 0 || (!R.struckLast && d <= (sk.farRange || 200))) kind = d > 90 || R.n === 0 ? "warp" : "approach";
    else if (d <= (sk.closeRange || 150) && (lowHp || R.struckLast)) kind = "retreat";
    else if (d > (sk.farRange || 200)) kind = "approach";
    else kind = "warp";
    R.kind = kind; R.t = 0; R.struck = false;
    R.x0 = f.x; R.y0 = f.y;
    let tx = f.x, ty = f.y;
    if (kind === "dodge") { // หลบไปด้านข้างของทิศที่ของพุ่งมา (ด้านที่มีที่ว่างมากกว่า)
      const nx = -th.uy, ny = th.ux, dist = sk.dodgeDist || 190;
      const a = this._clampArena(f, f.x + nx * dist * th.side, f.y + ny * dist * th.side);
      const b = this._clampArena(f, f.x - nx * dist * th.side, f.y - ny * dist * th.side);
      const da = Math.hypot(a[0] - f.x, a[1] - f.y), db = Math.hypot(b[0] - f.x, b[1] - f.y);
      [tx, ty] = da >= db * 0.8 ? a : b;
      R.dur = sk.dashT || 0.14;
    } else if (kind === "retreat") { // ถอยไปไกลจากศัตรู (ถ้าติดมุมให้ไถลไปด้านข้าง)
      const dist = sk.retreatDist || 260;
      let a = this._clampArena(f, f.x - ux * dist, f.y - uy * dist);
      if (Math.hypot(a[0] - f.x, a[1] - f.y) < dist * 0.5) a = this._clampArena(f, f.x - uy * dist, f.y + ux * dist);
      if (Math.hypot(a[0] - f.x, a[1] - f.y) < dist * 0.5) a = this._clampArena(f, f.x + uy * dist, f.y - ux * dist);
      [tx, ty] = a;
      R.dur = sk.dashT || 0.14;
    } else if (kind === "approach") { // แดชเข้าหาจนประชิด
      const stop = f.r + enemy.r + 22, go = Math.max(0, Math.min(d - stop, sk.approachDist || 300));
      [tx, ty] = this._clampArena(f, f.x + ux * go, f.y + uy * go);
      R.dur = sk.dashT || 0.14;
    } else { // warp: ปาดมิติ -> โผล่ด้านหลังศัตรู
      const off = f.r + enemy.r + 26;
      [tx, ty] = this._clampArena(f, enemy.x + ux * off, enemy.y + uy * off);
      if (Math.hypot(tx - enemy.x, ty - enemy.y) < off * 0.7) [tx, ty] = this._clampArena(f, enemy.x - uy * off, enemy.y + ux * off); // ติดกำแพง: โผล่ด้านข้างแทน
      R.dur = 0.06;
      R.warp = true;
      this.events.push({ type: "riftWarp", x1: f.x, y1: f.y, x2: tx, y2: ty, color: f.def.color });
    }
    R.x1 = tx; R.y1 = ty;
    R.mode = "dash";
    f.phaseT = Math.max(f.phaseT || 0, R.dur + 0.1);
    this.events.push({ type: "riftDash", x1: f.x, y1: f.y, x2: tx, y2: ty, kind, color: f.def.color, n: R.n + 1 });
  }

  _riftDashLand(f, enemy, sk, R) {
    R.mode = "wait"; R.n++; R.wait = sk.gap || 0.16; R.warp = false;
    R.struckLast = false;
    { // คืนความเร็ว: ลูกบอลเคลื่อนที่ด้วยความเร็วค้าง ถ้าไม่คืนจะยืนนิ่งหลังวาร์ป
      let dx = enemy.x - f.x, dy = enemy.y - f.y;
      if (R.kind === "retreat") { dx = -dx; dy = -dy; }
      else if (R.kind === "dodge") { dx = R.x1 - R.x0; dy = R.y1 - R.y0; }
      const l = Math.hypot(dx, dy) || 1;
      f.vx = (dx / l) * R.sp; f.vy = (dy / l) * R.sp;
    }
    if (R.kind === "warp" || R.kind === "approach") { // ประชิดแล้วฟัน/แทงทันที
      const dx = enemy.x - f.x, dy = enemy.y - f.y, d = Math.hypot(dx, dy) || 1;
      f.weaponAng = Math.atan2(dy, dx);
      const reach = f.r + enemy.r + (sk.strikeReach || 70);
      if (d <= reach && enemy.hp > 0 && enemy !== this.eraser && enemy !== this.phantom && enemy.def) { // ตอนศัตรูตัดเวลา เป้าอาจเป็นร่างลวง (phantom) ที่ไม่มี def: ห้ามฟัน (เคยทำให้เกมค้าง)
        const sealedHit = enemy.silence > 0 || enemy.sealedT > 0;
        const dmg = (R.kind === "warp" ? sk.warpDamage || 14 : sk.dashDamage || 9) * (sealedHit ? sk.sealedMult || 1.5 : 1);
        if (sealedHit) this.events.push({ type: "sealedStrike", x: enemy.x, y: enemy.y });
        this._damage(enemy, this._out(f, dmg), enemy.x - (dx / d) * enemy.r, enemy.y - (dy / d) * enemy.r, true);
        this._breakTime(enemy, f);
        this._knock(enemy, dx, dy, sk.knockback || 200);
        f.combatT = 0;
        R.struckLast = true;
        this.events.push({ type: "slash", x: enemy.x, y: enemy.y, ang: Math.atan2(dy, dx) });
        this.events.push({ type: "riftSlash", x: f.x, y: f.y, ang: Math.atan2(dy, dx), reach: Math.min(160, d + enemy.r + 50), arc: 70, color: f.def.color });
        if (enemy.hp <= 0) this._noteKill(f);
      }
    }
  }

  // ---------- หมุนตรีศูลแล้วแทงปาดมิติ (FuNx Prime ระยะใกล้) ----------
  // 1) spin: ถือตรีศูลไว้ตรงหน้าแล้วหมุน "รอบจุดกึ่งกลางของตรีศูล" เร็วมาก (ฟันคนที่โดนใบหมุน) พร้อมก้าวเข้าหาศัตรู
  // 2) wind: ง้างตรีศูลกลับไปด้านหลังตัว ปลายชี้ไปทางศัตรู   3) thrust: พุ่งแทงไปข้างหน้าเต็มแรง (ตัวพุ่งตามนิดหน่อย)
  // จบแทงแล้วปาดมิติออกเป็นแนวยาว: หลบไม่ได้ ไม่โดนเกราะ ฉีกกระสุนศัตรูในแนว และทำลายเวลาที่ถูกเร่ง/ชะลอ/ตัด
  _segDist(px, py, ax, ay, bx, by) { // ระยะจากจุด p ถึงเส้นตรง a-b
    const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l2));
    return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
  }

  _riftSlashRun(f, enemy, sk, c, dt) {
    const wp = f.weapon;
    const spinT = sk.spinT || 0.55, windT = sk.windT || 0.25, thrustT = sk.thrustT || 0.12;
    const tail = f.r * (wp.startRatio || 0.5) - 6, tip = f.r + wp.length + 16;
    const len = tip - tail, half = len / 2; // ความยาวตรีศูล + ครึ่งหนึ่ง (จุดหมุนอยู่ตรงกลาง)
    if (c.rs === undefined) { c.rs = { aim: Math.atan2(enemy.y - f.y, enemy.x - f.x), spin: f.weaponAng, hit: new Map(), thrustHit: [], done: false, dir: this.rng() < 0.5 ? -1 : 1 }; }
    const R = c.rs;
    const dx = enemy.x - f.x, dy = enemy.y - f.y, d = Math.hypot(dx, dy) || 1;
    const reach = sk.reach || 250;
    let phase = "spin", k = 0;
    if (c.t >= spinT + windT + thrustT) phase = "recover";
    else if (c.t >= spinT + windT) { phase = "thrust"; k = (c.t - spinT - windT) / thrustT; }
    else if (c.t >= spinT) { phase = "wind"; k = (c.t - spinT) / windT; }
    else k = c.t / spinT;
    if (phase === "spin" || phase === "wind") R.aim = Math.atan2(dy, dx); // เล็งตามศัตรูจนถึงจังหวะแทง
    const ux = Math.cos(R.aim), uy = Math.sin(R.aim);
    const ease = (x) => x * x * (3 - 2 * x);
    let cx, cy, ang;
    if (phase === "spin") {
      R.spin += R.dir * (sk.spinSpeed || 24) * dt; // หมุนรอบจุดกึ่งกลางของตรีศูล
      ang = R.spin;
      const front = f.r + half * 0.55;
      cx = f.x + ux * front; cy = f.y + uy * front;
      const stand = f.r + enemy.r + reach * 0.35; // ก้าวเข้าหาศัตรู
      if (sk.step && d > stand) {
        const mv = Math.min(sk.step * dt, d - stand);
        f.x = Math.max(f.r, Math.min(this.w - f.r, f.x + ux * mv));
        f.y = Math.max(f.r, Math.min(this.h - f.r, f.y + uy * mv));
      }
      if (!c.warned && k > 0.3) { c.warned = true; this.events.push({ type: "riftSpin", x: f.x, y: f.y, color: f.def.color }); }
    } else if (phase === "wind") {
      const e = ease(k);
      let da = R.aim - R.spin; // หมุนปลายเข้ามาชี้ทางศัตรูทางที่สั้นที่สุด
      da = Math.atan2(Math.sin(da), Math.cos(da));
      ang = R.spin + da * Math.min(1, e * 1.6);
      const front = f.r + half * 0.55, back = -(sk.windBack || 46); // จุดกึ่งกลางถอยไปด้านหลังตัว
      const off = front + (back - front) * e;
      cx = f.x + ux * off; cy = f.y + uy * off;
    } else if (phase === "thrust") {
      ang = R.aim;
      const e = k * k; // เร่งเข้า
      const back = -(sk.windBack || 46), fwd = reach - half; // ปลายตรีศูลสุดทางที่ระยะ reach
      const off = back + (fwd - back) * e;
      cx = f.x + ux * off; cy = f.y + uy * off;
      const mv = (sk.lunge || 520) * dt; // ตัวพุ่งตาม
      f.x = Math.max(f.r, Math.min(this.w - f.r, f.x + ux * mv));
      f.y = Math.max(f.r, Math.min(this.h - f.r, f.y + uy * mv));
      if (!R.thrustStarted) { R.thrustStarted = true; this.events.push({ type: "riftThrust", x: f.x, y: f.y, ang: R.aim, color: f.def.color }); }
    } else { // recover: ดึงตรีศูลกลับ (ยังชี้ไปข้างหน้า) แล้วคืนท่าเดิม
      ang = R.aim;
      const kk = Math.min(1, (c.t - spinT - windT - thrustT) / 0.15);
      const fwd = reach - half, off = fwd + ((f.r + half * 0.55) - fwd) * ease(kk);
      cx = f.x + ux * off; cy = f.y + uy * off;
    }
    f.riftPose = { cx, cy, ang, len, half, tail, dir: R.dir, k: phase === "thrust" ? 1 : phase === "wind" ? k : 0, phase };
    f.weaponAng = ang;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const ax = cx - ca * half, ay = cy - sa * half, bx = cx + ca * half, by = cy + sa * half; // ปลายหาง - ปลายหัวตรีศูล
    // ใบหมุนฟันคนที่โดน (ครั้งละคนต่อ 0.3 วิ) / ตอนแทง: ฟันครั้งเดียวต่อคน
    if (phase === "spin" || phase === "thrust") {
      for (const t of this._foes(f)) {
        if (t.hp <= 0) continue;
        if (this._segDist(t.x, t.y, ax, ay, bx, by) > t.r + 14) continue;
        if (phase === "spin") {
          if ((R.hit.get(t) || 0) > c.t) continue;
          R.hit.set(t, c.t + 0.3);
          this._damage(t, this._out(f, sk.spinDamage || 3), t.x, t.y, true);
          this._knock(t, t.x - cx, t.y - cy, 90);
        } else {
          if (R.thrustHit.includes(t)) continue;
          R.thrustHit.push(t);
          this._damage(t, this._out(f, sk.thrustDamage || 12), t.x, t.y, true);
          this._knock(t, ux, uy, sk.knockback || 220);
          this.events.push({ type: "slash", x: t.x, y: t.y, ang: R.aim });
        }
        this._breakTime(t, f);
        f.combatT = 0;
        if (t.hp <= 0) this._noteKill(f);
      }
    }
    // แทงเสร็จ: ปาดมิติออกเป็นแนวยาวตรงหน้า
    if (!R.done && phase === "recover") {
      R.done = true;
      const arc = ((sk.arcDeg || 60) * Math.PI) / 360;
      this.events.push({ type: "riftSlash", x: f.x, y: f.y, ang: R.aim, reach, arc: sk.arcDeg || 60, color: f.def.color });
      for (const t of this._foes(f)) {
        const tx = t.x - f.x, ty = t.y - f.y, dist = Math.hypot(tx, ty) || 0.0001;
        if (dist - t.r > reach) continue;
        let da = Math.atan2(ty, tx) - R.aim;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        if (Math.abs(da) > arc + Math.asin(Math.min(1, t.r / dist))) continue;
        this._damage(t, this._out(f, sk.damage), t.x - (tx / dist) * t.r, t.y - (ty / dist) * t.r, true);
        this._breakTime(t, f);
        this._knock(t, tx, ty, sk.knockback || 0);
        this.events.push({ type: "slash", x: t.x, y: t.y, ang: Math.atan2(ty, tx) });
        if (t.hp <= 0) this._noteKill(f);
      }
      for (const p of this.projectiles) { // ฉีกกระสุนศัตรูที่อยู่ในแนวปาด
        if (p.owner.team === f.team || p.dead || p.hoop || p.rip) continue;
        const qx = p.x - f.x, qy = p.y - f.y;
        if (Math.hypot(qx, qy) > reach + p.r) continue;
        let da = Math.atan2(qy, qx) - R.aim;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        if (Math.abs(da) <= arc + 0.15) p.dead = true;
      }
    }
  }

  // ---------- Yamin: วิญญาณอดีตคนรักของ FuNx Prime เสกกล่องผนึกสกิล ----------
  // Yamin ปรากฏออกจากรอยแยกมิติข้างตัว FuNx เสกกล่องหลายใบลอยวนรอบตัวเธอ แล้วกล่องพุ่งตามศัตรู
  // กล่องถึงเป้า = ดาเมจ + ผนึกสกิล (ใบ้ + คูลดาวน์เพิ่ม) + ฟื้นเลือด FuNx / ไม่ถึงเป้า = บินกลับมาหา FuNx ฟื้นเลือดน้อยลง
  _yaminRun(f, enemy, sk, c) {
    // ท่าเรียกใช้แค่แวบเดียว (ปล่อยให้ FuNx ใช้สกิลอื่นต่อได้) ส่วนการเสกกล่องทั้งหมดให้ตัววิญญาณจัดการเองใน _updateSpirits
    if (c.yamin) return;
    const side = f.x > this.w / 2 ? -1 : 1; // โผล่ข้างตัวที่อยู่ฝั่งกลางสนาม
    const vs = sk.linesVs && sk.linesVs[this._keyOf(enemy.def)];
    const lines = vs && vs.length && this.rng() < 0.8 ? vs : sk.lines || []; // บทพูดเฉพาะคู่ต่อสู้ (ถ้ามี) เป็นหลัก
    const text = lines.length ? lines[Math.floor(this.rng() * lines.length)] : "";
    const spirit = { owner: f, sk, x: f.x + side * (f.r + 64), y: f.y - f.r * 0.6, t: 0, life: (sk.stay || 2.6) + 0.5, side, boxes: 0, fadeSaid: false };
    c.yamin = spirit;
    this.spirits.push(spirit);
    this.events.push({ type: "rift", x: spirit.x, y: spirit.y, color: sk.color });
    this.events.push({ type: "yaminAppear", x: spirit.x, y: spirit.y, color: sk.color, text });
  }

  _yaminGuard(f, yg, x, y) {
    f.yaminGone = true; // Yamin ถูกลบไปจริงๆ: สกิล Yamin ใช้ไม่ได้อีก
    f.hp = Math.max(f.hp, f.maxHp * (yg.heal || 0.12));
    f.phaseT = Math.max(f.phaseT || 0, yg.iframe || 1.2);
    f.hitFlash = 0.3; f.hurtT = 0.3; f.combatT = 0;
    const sk = f.skills.find((k) => k.type === "yamin") || {};
    const side = f.x > this.w / 2 ? -1 : 1;
    // ถ้า Yamin ออกมาจากสกิลอยู่แล้ว ให้ใช้ตัวเดิม ไม่งั้นสร้างตัวใหม่ (ไม่เสกกล่อง)
    this.spirits = this.spirits.filter((s) => s.owner !== f || s.guard);
    this.seals = this.seals.filter((b) => b.owner !== f);
    const sp = { owner: f, sk, x: f.x + side * (f.r + 64), y: f.y - f.r * 0.6, t: 0, life: 2.1, side, boxes: 999, fadeSaid: false, guard: true };
    this.spirits.push(sp);
    this.events.push({ type: "yaminGuard", x: f.x, y: f.y, sx: sp.x, sy: sp.y, color: sk.color, text: sk.guardLine, fadeText: sk.guardFadeLine });
    for (const t of this._foes(f)) { // คลื่นมิติผลักศัตรูออกไป
      const d = Math.hypot(t.x - f.x, t.y - f.y) || 1;
      if (d < 320 + t.r && t !== this.eraser) this._knock(t, (t.x - f.x) / d, (t.y - f.y) / d, yg.push || 420);
    }
  }

  _keyOf(def) {
    if (!def || typeof CHARACTERS === "undefined") return null;
    if (def.__key) return def.__key;
    if (def.__base) return this._keyOf(def.__base);
    return Object.keys(CHARACTERS).find((k) => CHARACTERS[k] === def) || null;
  }

  _updateSpirits(dt) {
    for (const s of this.spirits) {
      s.t += dt;
      const o = s.owner, sk = s.sk;
      if (o.hp <= 0) { s.t = s.life; continue; }
      // ลอยตามเจ้าของ (ส่ายขึ้นลงเบาๆ)
      const tx = o.x + s.side * (o.r + 64), ty = o.y - o.r * 0.6 + Math.sin(s.t * 3) * 8;
      s.x += (tx - s.x) * Math.min(1, dt * 8);
      s.y += (ty - s.y) * Math.min(1, dt * 8);
      // เสกกล่องผนึกทีละใบตามจังหวะ (เจ้าของจะทำอะไรอยู่ก็เสกต่อได้)
      const n = sk.count || 3;
      while (s.boxes < n && s.t >= (sk.fireDelay || 0) + s.boxes * (sk.interval || 0.3) && s.t < s.life - 0.5) {
        const a = (s.boxes / n) * Math.PI * 2 + this.rng() * 0.6;
        this.seals.push({ owner: o, sk, spirit: s, x: s.x, y: s.y, phase: "conjure", t: 0, a, ang: a, target: null, spd: 0, r: sk.boxRadius || 17 });
        if (s.boxes === 0) this.events.push({ type: "sealCast", x: s.x, y: s.y, color: sk.color, text: sk.sealLine });
        s.boxes++;
      }
      if (s.t >= s.life - 0.5 && !s.fadeSaid) {
        s.fadeSaid = true;
        this.events.push({ type: "yaminFade", x: s.x, y: s.y, color: sk.color, text: s.guard ? sk.guardFadeLine : sk.fadeLine, last: !!s.guard });
      }
    }
    this.spirits = this.spirits.filter((s) => s.t < s.life);
  }

  _sealTarget(b) {
    let best = null, bd = Infinity;
    for (const g of this._foes(b.owner)) {
      if (g === this.eraser) continue; // อยู่นอกความจริงตอนตัดเวลา
      const d = Math.hypot(g.x - b.x, g.y - b.y);
      if (d < bd) { bd = d; best = g; }
    }
    return best;
  }

  _healBy(o, amount) {
    const h = Math.min(o.maxHp - o.hp, amount);
    if (h <= 0) return;
    o.hp += h;
    this.events.push({ type: "heal", x: o.x, y: o.y, amount: Math.round(h) });
  }

  _updateSeals(dt) {
    for (const b of this.seals) {
      const o = b.owner, sk = b.sk;
      b.t += dt;
      if (o.hp <= 0) { b.phase = "gone"; continue; }
      if (b.phase === "conjure") {
        // ลอยวนรอบ Yamin (ถ้าเธอหายไปแล้ว ลอยวนรอบ FuNx)
        const cx = b.spirit && this.spirits.includes(b.spirit) ? b.spirit.x : o.x, cy = b.spirit && this.spirits.includes(b.spirit) ? b.spirit.y : o.y;
        const k = Math.min(1, b.t / (sk.conjure || 0.45));
        const rad = 30 + 22 * Math.sin(k * Math.PI);
        b.a += dt * 7;
        b.x = cx + Math.cos(b.a) * rad;
        b.y = cy + Math.sin(b.a) * rad;
        if (b.t >= (sk.conjure || 0.45)) {
          b.target = this._sealTarget(b);
          if (!b.target) { b.phase = "return"; b.t = 0; continue; }
          b.phase = "fly"; b.t = 0;
          b.ang = Math.atan2(b.target.y - b.y, b.target.x - b.x);
          b.spd = (sk.boxSpeed || 620) * 0.5;
        }
      } else if (b.phase === "fly") {
        let t = b.target;
        if (!t || t.hp <= 0 || t === this.eraser) { t = b.target = this._sealTarget(b); }
        if (!t || b.t > (sk.flyMax || 3)) { b.phase = "return"; b.t = 0; continue; }
        // เลี้ยวเข้าหาเป้า + เร่งความเร็ว
        const want = Math.atan2(t.y - b.y, t.x - b.x);
        let d = want - b.ang;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        const turn = (sk.boxTurn || 5.5) * dt;
        b.ang += Math.max(-turn, Math.min(turn, d));
        b.spd = Math.min(sk.boxSpeed || 620, b.spd + 900 * dt);
        b.x += Math.cos(b.ang) * b.spd * dt;
        b.y += Math.sin(b.ang) * b.spd * dt;
        b.x = Math.max(0, Math.min(this.w, b.x));
        b.y = Math.max(0, Math.min(this.h, b.y));
        const dx = t.x - b.x, dy = t.y - b.y;
        if (Math.hypot(dx, dy) < t.r + b.r) {
          // ถึงเป้า: ดาเมจ + ผนึกสกิล + ฟื้นเลือด FuNx
          this._damage(t, this._out(o, sk.damage), b.x, b.y);
          this._knock(t, Math.cos(b.ang), Math.sin(b.ang), sk.knockback || 0);
          if (t.ccT <= 0 && t.hp > 0) {
            t.silence = Math.min(sk.sealCap || 4.5, Math.max(t.silence, 0) + (sk.seal || 1.8));
            if (t.cds && sk.cdAdd) for (let i = 0; i < t.cds.length; i++) t.cds[i] += sk.cdAdd;
            if (t.cast && t.cast.sk && !TIME_SKILLS.includes(t.cast.sk.type)) { t.cast = null; t.frame = "idle"; t.dashTimer = 0; } // ท่าที่กำลังร่ายถูกผนึกตัดทิ้ง
            t.sealedT = 1.2; // ให้ตัววาดโชว์กล่องล็อกบนหัว
          }
          this._healBy(o, sk.heal || 0);
          this.events.push({ type: "sealHit", x: b.x, y: b.y, color: sk.color, tx: o.x, ty: o.y });
          b.phase = "gone";
        }
      } else if (b.phase === "return") {
        // กลับมาหา FuNx: ถึงแล้วฟื้นเลือดให้น้อยลง
        const dx = o.x - b.x, dy = o.y - b.y, dist = Math.hypot(dx, dy) || 1;
        b.ang = Math.atan2(dy, dx);
        const step = 900 * dt;
        if (dist <= o.r + 8 || dist <= step) {
          this._healBy(o, sk.healReturn || 0);
          this.events.push({ type: "sealHit", x: o.x, y: o.y, color: sk.color, absorb: true });
          b.phase = "gone";
        } else { b.x += (dx / dist) * step; b.y += (dy / dist) * step; }
        if (b.t > 4) b.phase = "gone";
      }
    }
    this.seals = this.seals.filter((b) => b.phase !== "gone");
    for (const f of this.fighters) if (f.sealedT > 0) f.sealedT = Math.max(0, f.sealedT - dt);
  }

  // ระยะจากจุด (px,py) ถึงเส้นตรงจาก (ax,ay) ไป (bx,by)
  _segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const k = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
    return Math.hypot(px - (ax + dx * k), py - (ay + dy * k));
  }

  // ขวดยาแตก: ทุกคนฝั่งตรงข้ามในรัศมีสาดโดนดาเมจ + พิษ/ชะลอ ตามชนิดยา
  _potionSplash(p) {
    this.events.push({ type: "potionSplash", x: p.x, y: p.y, r: p.splashR, potion: p.potion });
    for (const t of this._foes(p.owner)) {
      if (t === this.eraser || Math.hypot(t.x - p.x, t.y - p.y) > p.splashR + t.r * 0.6) continue;
      this._damage(t, p.damage, p.x, p.y);
      this._applyExtras(t, p);
      if (p.slowSplash && t.ccT <= 0) {
        t.slowT = Math.max(t.slowT, p.slowSplash.dur);
        t.slowMult = Math.min(t.slowT > p.slowSplash.dur ? t.slowMult : 1, p.slowSplash.mult);
        t.slowDark = true; // ติดยาชะลอ: วาดควันดำเทารอบตัว
      }
      if (p.mindDamage) this._hurtMind(t, p.mindDamage, p.x, p.y);
    }
  }

  _updateProjectiles(dt) {
    for (const p of this.projectiles) {
      const ox = p.x, oy = p.y; // ตำแหน่งก่อนขยับ (ใช้เช็คกระสุนเร็วแบบลากเส้น กันทะลุตัว)
      const ps = p.timeless ? 1 : this._timeScale(p.x, p.y, p.owner); // อยู่ในวงชะลอเวลาของ Johan -> ช้าลง (ตรีศูลมิติไม่โดน)
      p.t += dt * ps;
      p.bx += p.dx * p.speed * dt * ps;
      p.by += p.dy * p.speed * dt * ps;
      // ส่ายตั้งฉากกับทิศที่เคลื่อนที่ (โน้ตลอยเป็นลอน)
      const off = p.wobble ? Math.sin(p.t * p.wobbleFreq + p.phase) * p.wobble : 0;
      p.x = p.bx - p.dy * off;
      p.y = p.by + p.dx * off;

      if (p.bounces > 0) {
        // สะท้อนกำแพง (ฐานตำแหน่ง bx,by) แล้วบอลยังอันตรายอยู่
        let bounced = false;
        if (p.bx < p.r) { p.bx = p.r; p.dx = Math.abs(p.dx); bounced = true; }
        else if (p.bx > this.w - p.r) { p.bx = this.w - p.r; p.dx = -Math.abs(p.dx); bounced = true; }
        if (p.by < p.r) { p.by = p.r; p.dy = Math.abs(p.dy); bounced = true; }
        else if (p.by > this.h - p.r) { p.by = this.h - p.r; p.dy = -Math.abs(p.dy); bounced = true; }
        if (bounced) {
          p.bounces--;
          p.x = p.bx;
          p.y = p.by;
          this.events.push({ type: "bounce", x: p.x, y: p.y });
        }
      }
      let hit = false;
      if (p.lob && !p.dead) { // ขวดลอยเหนือหัว: ถึงเวลาแล้วตกแตก สาดยา
        if (p.t >= p.lobT) { p.x = p.landX; p.y = p.landY; if (p.grenade) this._grenadeBlast(p); else this._potionSplash(p); p.dead = true; }
        continue;
      }
      if (p.hoop && !p.dead && Math.hypot(p.hoop.x - p.x, p.hoop.y - p.y) < p.hoop.r + p.r * 0.6) {
        // ถึงแป้นแล้ว: ลงหรือไม่ (ไกลกว่า = ลงยากกว่า สติเสียก็ยิ่งพลาด) ลง = ข่มขวัญศัตรูทุกคน
        p.dead = true;
        hit = true;
        const chance = (p.three ? 0.7 : 0.9) * (1 - 0.6 * (p.owner.mind / 100));
        const scored = this.rng() < chance;
        this.events.push({ type: "hoop", scored, three: p.three, x: p.hoop.x, y: p.hoop.y });
        if (scored) this._scoreBasket(p.owner, p.scoreMind * (p.three ? 1 : 0.5), p.scoreDamage);
        else this.events.push({ type: "rim", x: p.hoop.x, y: p.hoop.y }); // ชนห่วงแล้วเด้งออก
        this._dropBall(p.hoop, scored, p.r);
        continue;
      }
      if (this.map && !p.dead && p.soundPass && !p.hoop && !p.lob && this._segBlocked(ox, oy, p.x, p.y, 0)) { // เสียงทะลุกำแพง: ผ่านไปได้ แต่ดาเมจ/สติลดครึ่ง (ครั้งเดียวต่อลูก)
        if (!p.muffled) {
          p.muffled = true;
          p.damage = Math.max(1, Math.round(p.damage * 0.5));
          if (p.mindDamage) p.mindDamage = Math.max(1, Math.round(p.mindDamage * 0.5));
          this.events.push({ type: "soundMuffle", x: p.x, y: p.y });
        }
      } else if (this.map && !p.dead && this._segBlocked(ox, oy, p.x, p.y, 0)) { // กระสุนชนกำแพง (ลูกที่ลอยสูง lob/hoop ผ่านไปแล้วข้างบน)
        p.dead = true;
        this.events.push({ type: "projWall", x: p.x, y: p.y, dx: p.dx, dy: p.dy, color: p.color });
        continue;
      }
      for (const target of p.hoop ? [] : this._foes(p.owner)) { // ลูกชู้ตเข้าแป้นลอยเหนือหัวศัตรู ไม่โดนใครระหว่างทาง
        // หลบไปแล้ว (Meta Vision) / อยู่นอกความจริง (ตัดเวลา): กระสุนบินทะลุผ่านไป
        if ((!p.rip && this._evaded(p, target)) || (target === this.eraser && !p.timeless)) continue;
        if (p.pierce && p.hits.includes(target)) continue; // ทะลุผ่านตัวที่โดนไปแล้ว
        const reachD = target.r + p.r;
        const touched = p.speed > 700 ? this._segDist(target.x, target.y, ox, oy, p.x, p.y) < reachD : Math.hypot(target.x - p.x, target.y - p.y) < reachD;
        if (touched) {
          // เกราะ (Wither ตอนเลือดต่ำ): กระสุนโดนน้อยลง
          // เกราะ Wither กันได้เฉพาะ "กระสุน" (ดาบ พุ่งชน คลื่น ฯลฯ ไม่ลดดาเมจ)
          const armored = !p.rip && target.armor && target.def.armorProjMult !== undefined;
          this._damage(target, armored ? p.damage * target.def.armorProjMult : p.damage, p.x, p.y);
          this.events.push({ type: "projHit", x: p.x, y: p.y, dx: p.dx, dy: p.dy, shape: p.shape, blind: !!p.mindDamage, owner: p.owner }); // เอฟเฟกต์ตอนกระสุนโดนเป้า (ธนู Pillager / Illusioner)
          if (p.timeless) this._breakTime(target, p.owner); // ตรีศูลแหวกมิติ: ทำลายเวลาที่ถูกเร่ง/ชะลอ/ตัด
          if (armored) this.events.push({ type: "armorBlock", x: p.x, y: p.y });
          if (p.bleed) this._applyExtras(target, p);
          if (p.blastR) this._blast(p, target);
          if (p.mindDamage) this._hurtMind(target, p.mindDamage, p.x, p.y);
          // ถีบเบาๆ ตามทิศกระสุน
          target.x += p.dx * 6;
          target.y += p.dy * 6;
          this._knock(target, p.dx, p.dy, p.knockback);
          if (p.slowOnHit && target.ccT <= 0) {
            target.slowT = Math.max(target.slowT, p.slowOnHit.dur);
            target.slowMult = Math.min(target.slowT > p.slowOnHit.dur ? target.slowMult : 1, p.slowOnHit.mult);
            target.plungerT = Math.max(target.plungerT, p.slowOnHit.dur); // ที่ปั๊มติดตัว (วาดใน main.js)
            this.events.push({ type: "plungerStick", x: target.x, y: target.y });
          }
          if (p.stunOnHit) {
            target.stun = Math.max(target.stun, p.stunOnHit);
            this.events.push({ type: "dartStun", x: target.x, y: target.y });
          }
          this._duelExtend(p.owner, target);
          if (p.flowers) this._spawnFlowers(p.owner, target, p.flowers, p.flowerDist);
          if (p.energyRefill) p.owner.energy = p.owner.def.energyMax || p.owner.energy; // ปาโดนแล้วพร้อมแทงต่อทันที
          p.owner.combatT = 0;
          if (p.warp && !p.warpDone.includes(target)) { p.warpDone.push(target); this._warpSpawn(p.owner, target, p.warp); } // โดนตรีศูลแล้ว = หอกวาร์ป 1 เล่มพุ่งมาแทง (ตัวละ 1 เล่มต่อการปา 1 ครั้ง)
          if (p.pierce) { p.hits.push(target); continue; } // ทะลุไปโดนตัวถัดไปได้
          p.dead = true;
          hit = true;
          break;
        }
      }
      if (!hit && p.wrap > 0 && (p.bx < -10 || p.bx > this.w + 10 || p.by < -10 || p.by > this.h + 10)) {
        // ทะลุมิติ: โผล่อีกฝั่งของสนามแล้วบินต่อทิศเดิม (รีเซ็ตรายชื่อที่โดนไปแล้ว)
        // ตำแหน่งจริงคำนวณจากฐาน bx,by ทุกเฟรม ต้องย้ายที่ฐาน ไม่งั้นเฟรมถัดไปจะกลับไปนอกสนามแล้วถูกลบทิ้ง
        const out = { x: Math.max(0, Math.min(this.w, p.bx)), y: Math.max(0, Math.min(this.h, p.by)) };
        this.events.push({ type: "rift", x: out.x, y: out.y, color: p.color });
        if (p.bx < -10) p.bx = this.w - 2; else if (p.bx > this.w + 10) p.bx = 2;
        if (p.by < -10) p.by = this.h - 2; else if (p.by > this.h + 10) p.by = 2;
        p.x = p.bx; p.y = p.by;
        p.wrap--; p.hits = [];
        this.events.push({ type: "rift", x: Math.max(0, Math.min(this.w, p.bx)), y: Math.max(0, Math.min(this.h, p.by)), color: p.color });
      } else if (!hit && (p.x < -30 || p.x > this.w + 30 || p.y < -30 || p.y > this.h + 30)) p.dead = true;
    }
    // กระสุนของคนละฝ่ายชนกัน -> แตกทั้งคู่
    const ps = this.projectiles;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (p.dead) continue;
      for (let j = i + 1; j < ps.length; j++) {
        const q = ps[j];
        if (q.dead || q.owner.team === p.owner.team) continue;
        if (p.hoop || q.hoop || p.lob || q.lob) continue; // ลูกบาส/ขวดยาลอยสูงเหนือหัว ไม่ชนกระสุนที่บินติดพื้นลอยสูงเหนือหัว ไม่ชนกระสุนที่บินติดพื้น
        if (p.indestructible && q.indestructible) continue; // ทะลุผ่านกันไป
        if (Math.hypot(p.x - q.x, p.y - q.y) < p.r + q.r) {
          // ฝั่งที่ทำลายไม่ได้ (โน้ต) รอด อีกฝั่งแตกอย่างเดียว
          if (!p.indestructible) p.dead = true;
          if (!q.indestructible) q.dead = true;
          this.events.push({ type: "deflect", x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, effect: "clash" });
          break;
        }
      }
    }
    for (const p of this.projectiles) { // ตรีศูลที่ปาไปสุดทางแล้ว: ปักค้างที่ขอบสนาม รอเรียกคืน
      if (p.dead && p.warp && !p.homed) {
        p.homed = true;
        const o = p.owner;
        if (o.hp > 0) this.spears.push({ owner: o, target: null, x: Math.max(0, Math.min(this.w, p.bx)), y: Math.max(0, Math.min(this.h, p.by)), phase: "wait", t: 0, ang: Math.atan2(o.y - p.by, o.x - p.bx), main: true });
        else o.tridentAway = Math.max(0, o.tridentAway - 1);
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  // ---------- คลื่นเสียง ----------
  _updateWaves(dt) {
    for (const w of this.waves) {
      // ดูที่แนวหน้าคลื่น: ถ้าคลื่นของศัตรูเข้าไปในวงชะลอเวลา คลื่นจะแผ่ช้าลง
      const ws = this._timeScale(w.x + Math.cos(w.ang) * w.r, w.y + Math.sin(w.ang) * w.r, w.owner);
      w.r += w.speed * dt * ws;
      for (const t of this._foes(w.owner)) {
        if (w.hits.includes(t) || t === this.eraser || this._evaded(w, t)) continue; // โดนไปแล้ว / ตัดเวลาอยู่ / หลบไปแล้ว: คลื่นทะลุผ่านตัวไป
        {
          const dx = t.x - w.x;
          const dy = t.y - w.y;
          const dist = Math.hypot(dx, dy) || 0.0001;
          // ศัตรูอยู่ในมุมของคลื่นหรือไม่ (เผื่อขนาดตัวศัตรูด้วย)
          let da = Math.atan2(dy, dx) - w.ang;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          const slack = Math.asin(Math.min(1, t.r / dist));
          if (Math.abs(da) <= w.halfArc + slack && dist - t.r <= w.r) {
            w.hits.push(t);
            // ยิ่งคลื่นเดินทางไกล ดาเมจยิ่งลดลงเป็นเส้นตรง จากค่า damage ไปจนถึง damageFar
            const travel = Math.max(0, Math.min(1, (w.r - w.r0) / (w.maxR - w.r0)));
            let dmg = Math.max(1, Math.round(w.damage + (w.damageFar - w.damage) * travel));
            if (w.soundPass && this.map && this._segBlocked(w.x, w.y, t.x, t.y, 0)) { dmg = Math.max(1, Math.round(dmg * 0.5)); this.events.push({ type: "soundMuffle", x: t.x, y: t.y }); } // เสียงผ่านกำแพงมา: ดาเมจลดครึ่ง
            this._damage(t, this._out(w.owner, dmg * this._dmgMult(w.owner, t)), t.x - (dx / dist) * t.r, t.y - (dy / dist) * t.r);
            this._knock(t, dx, dy, w.knockback);
            this._applyExtras(t, w);
            if (w.mind) this._hurtMind(t, w.mind, t.x, t.y);
            if (w.style === "sonicboom") this.events.push({ type: "sonicHit", x: t.x, y: t.y, ang: w.ang });
            // โดนคลื่นในระยะใกล้ตัวผู้ปล่อย = ติดสตั้น (ขยับช้า ใช้สกิลไม่ได้)
            if (w.stunNear && travel <= w.stunRange) {
              t.stun = Math.max(t.stun, w.stunNear);
              this.events.push({ type: "waveStun", x: t.x, y: t.y });
            }
          }
        }
      }
    }
    this._waveVsProjectiles(dt);
    this.waves = this.waves.filter((w) => w.r < w.maxR);
  }

  // คลื่นเสียงปะทะกระสุนของ "ศัตรู" ที่เข้ามาในส่วนโค้ง: ผลักออกไป หรือทำลายทิ้ง (ตาม projectileEffect)
  _waveVsProjectiles(dt) {
    let changed = false;
    for (const w of this.waves) {
      if (w.projectileEffect === "none") continue;
      const band = w.speed * dt + 16; // ความหนาของแนวคลื่นที่ปะทะกระสุนได้
      for (const p of this.projectiles) {
      if (p.owner.team === w.owner.team || p.dead || p.hitByWave || p.unblockable || p.hoop) continue;
        const dx = p.x - w.x;
        const dy = p.y - w.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        if (Math.abs(d - w.r) > band + p.r) continue;
        let da = Math.atan2(dy, dx) - w.ang;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        if (Math.abs(da) > w.halfArc + 0.1) continue;

        p.hitByWave = true; // กระสุนลูกหนึ่งโดนคลื่นลูกเดียวกันได้ครั้งเดียว
        if (w.projectileEffect === "stop" && !p.indestructible) {
          p.dead = true;
          changed = true;
        } else {
          // ผลัก: เปลี่ยนทิศให้พุ่งออกจากตัวผู้ปล่อยคลื่น และช้าลง
          p.bx = p.x;
          p.by = p.y;
          p.wobble = 0;
          p.dx = dx / d;
          p.dy = dy / d;
          p.speed = Math.max(160, p.speed * 0.7);
        }
        this.events.push({ type: "deflect", x: p.x, y: p.y, effect: w.projectileEffect });
      }
    }
    // คลื่นเสียงโดนบอลที่ศัตรูเตะ: สะท้อนออกไปทางด้านหน้าคลื่น (ไปหาคนเตะ)
    for (const w of this.waves) {
      if (w.projectileEffect === "none") continue;
      for (const b of this.balls) {
        if (!b.hot || b.owner.team === w.owner.team || b.reflectCd > 0) continue;
        const dx = b.x - w.x;
        const dy = b.y - w.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        if (Math.abs(d - w.r) > w.speed * dt + 16 + b.r) continue;
        let da = Math.atan2(dy, dx) - w.ang;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        if (Math.abs(da) > w.halfArc + 0.1) continue;
        this._reflectBall(b, w.owner, b.x + (dx / d) * 100, b.y + (dy / d) * 100, 520);
      }
    }
    if (changed) this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  // ดาเมจที่ผู้โจมตีทำได้จริง: ความมั่นใจลด (mind สูง) ดาเมจลดสูงสุด 35%
  _out(f, dmg) {
    return Math.max(1, Math.round((dmg + this._fourBonus(f)) * (1 + 0.12 * (f.chem || 0)) * (1 - 0.35 * (f.mind / 100)) * (f.enchantT > 0 && f.enchant ? f.enchant.dmg : 1) * (f.reinforce ? 1.4 : 1)));
  }

  // Hatsu (def.fourPower): ดาเมจเพิ่มเมื่อมี "4" เกี่ยวข้อง (บวกแบบแบน ก่อนหักสติ)
  //   +4 เลือดตัวเอง <= 44 | +4 อีกชั้น เลือด <= 4 | +4 ถ้าในสนามมีใครเลือดเป็น 4 / 44 / 444 หรือมีกระสุนในสนามครบ 4 ลูกพอดี
  _fourBonus(f) {
    if (!f.def.fourPower) return 0;
    const p = f.def.fourPower;
    const is4 = (v) => { const r = Math.round(v); return r === 4 || r === 44 || r === 444; };
    let n = 0;
    if (f.hp <= 44) n += p;
    if (f.hp <= 4) n += p;
    if (this.fighters.some((g) => g.hp > 0 && is4(g.hp)) || this.projectiles.length === 4) n += p;
    if (n !== (f._four || 0)) {
      f._four = n;
      if (n > 0) this.events.push({ type: "four", x: f.x, y: f.y, bonus: n });
    }
    return n;
  }

  // แฮมสเตอร์หลุดมือ: ยกเลิกท่า วิ่งหนีออกจากศัตรู เด้งกำแพง ถ้าวิ่งชนศัตรูจะลดสติของศัตรู
  _dropHamster(f) {
    const sk = f.cast.sk;
    const foe = this._target(f);
    const hx = f.x + (f.facing || 1) * f.r * 0.95;
    const hy = f.y - f.r * 0.15;
    const away = foe ? Math.atan2(hy - foe.y, hx - foe.x) : this.rng() * Math.PI * 2;
    this.hamsters.push({
      x: hx, y: hy, ang: away, speed: sk.hamsterSpeed || 300, r: 14, t: 0,
      life: sk.hamsterLife || 6, mind: sk.hamsterMind || 25, damage: sk.hamsterDamage !== undefined ? sk.hamsterDamage : 1, owner: f, cd: {}, vx: 0, flip: 1,
    });
    f.cast = null;
    f.frame = "idle";
    f.gcd = 0.4;
    this.events.push({ type: "hamsterDrop", x: hx, y: hy });
  }

  // แฮมสเตอร์ที่หลุดลงพื้นล่อศัตรู: ตอนว่าง (ไม่ได้ร่ายสกิล) ศัตรูจะวิ่งไล่แฮมสเตอร์ตัวที่ใกล้สุดแทนการเข้าหาตัวจริง (ตาบอดไม่โดนล่อ)
  _chaseHamster(f, dt) {
    if (f.stun > 0 || f.def.blind || !this.hamsters.length) return false;
    let best = null;
    let bd = Infinity;
    for (const h of this.hamsters) {
      if (h.owner.team === f.team) continue;
      const d = Math.hypot(h.x - f.x, h.y - f.y);
      if (d < bd) { bd = d; best = h; }
    }
    if (!best) return false;
    this._steer(f, best, 6 * dt);
    f.dashTimer = Math.max(f.dashTimer, 0.1);
    f.dashMult = 1.3;
    return true;
  }

  _updateHamsters(dt) {
    for (const h of this.hamsters) {
      h.t += dt;
      h.ang += (this.rng() - 0.5) * 7 * dt; // ตื่นตกใจ วิ่งส่าย
      let vx = Math.cos(h.ang) * h.speed;
      let vy = Math.sin(h.ang) * h.speed;
      h.x += vx * dt;
      h.y += vy * dt;
      if (h.x < h.r) { h.x = h.r; h.ang = Math.PI - h.ang; }
      if (h.x > this.w - h.r) { h.x = this.w - h.r; h.ang = Math.PI - h.ang; }
      if (h.y < h.r) { h.y = h.r; h.ang = -h.ang; }
      if (h.y > this.h - h.r) { h.y = this.h - h.r; h.ang = -h.ang; }
      h.flip = Math.cos(h.ang) >= 0 ? 1 : -1;
      for (const k of Object.keys(h.cd)) h.cd[k] = Math.max(0, h.cd[k] - dt);
      this.fighters.forEach((g, gi) => {
        if (g.hp <= 0 || g.team === h.owner.team) return;
        if ((h.cd[gi] || 0) > 0) return;
        const d = Math.hypot(g.x - h.x, g.y - h.y);
        if (d < g.r + h.r) {
          h.cd[gi] = 1.4;
          this._hurtMind(g, h.mind, g.x, g.y); // ชนศัตรู: สติลด
          if (h.damage > 0) this._damage(g, h.damage, h.x, h.y); // และเสียเลือดนิดหน่อย (ปกติ 1)
          h.ang = Math.atan2(h.y - g.y, h.x - g.x) + (this.rng() - 0.5); // เด้งออก
          this.events.push({ type: "hamsterBump", x: h.x, y: h.y });
        }
      });
    }
    this.hamsters = this.hamsters.filter((h) => h.t < h.life);
  }

  _hurtMind(f, amount, x, y) {
    f.mind = Math.min(100, f.mind + amount);
    f.mindHold = MIND_HOLD;
    this.events.push({ type: "mind", x, y, amount });
    if (f.mind >= 100 && f.stun <= 0) {
      f.stun = 1.2; // สติแตก
      f.mind = 45;
      this.events.push({ type: "breakdown", x: f.x, y: f.y });
    }
  }

  // ---------- Red Mist (def.analyst): วิเคราะห์การโจมตีของศัตรู ทายท่าถัดไป แล้วเลือกท่าที่เหมาะสม ----------
  // ดูศัตรูร่ายท่าอะไรอยู่ (ท่าที่กำลังร่ายคือคำตอบแน่นอน) จำประวัติลำดับท่า (หลังท่า A มักตามด้วยท่า B) แล้วทายท่าถัดไป
  _observe() {
    for (const g of this.fighters) {
      const c = g.hp > 0 ? g.cast : null;
      if (!c) { g._seenCast = null; continue; }
      if (g._seenCast === c) continue;
      g._seenCast = c; // เพิ่งเริ่มร่ายท่าใหม่
      for (const a of this.fighters) if (a.def.analyst && a.hp > 0 && a.team !== g.team) this._noteCast(a, g, c.sk);
    }
  }

  _noteCast(a, g, sk) {
    if (!a.read) a.read = new Map();
    let m = a.read.get(g);
    if (!m) { m = { last: null, count: {}, trans: {} }; a.read.set(g, m); }
    const n = sk.name || sk.type;
    m.count[n] = (m.count[n] || 0) + 1;
    if (m.last) { const t = (m.trans[m.last] = m.trans[m.last] || {}); t[n] = (t[n] || 0) + 1; }
    m.last = n;
    if (this._threatDamage(sk) > 0 || this._threatKind(sk) !== "utility") {
      a.readAlert = 0.8; // อ่านท่าออกแล้ว: ช่วงสั้นๆ นี้หลบได้ง่ายขึ้น
      if (a.readT <= 0) {
        a.readT = 0.5;
        this.events.push({ type: "analyze", fighter: g, owner: a, name: n, kind: this._threatKind(sk), certain: true });
      }
    }
  }

  _threatKind(sk) {
    if (sk.type === "projectile" || sk.type === "ballkick" || sk.type === "feintkick") return "ranged";
    if (sk.type === "shockwave") return (sk.waveArcDeg || 0) >= 360 ? "aoe" : "ranged";
    if (["dash", "slash", "duel", "triplethreat", "katana", "timeerase", "plungerstab"].includes(sk.type)) return "melee";
    return "utility";
  }

  _threatDamage(sk) {
    return (sk.damage || 0) * (sk.count || 1);
  }

  // ทายท่าถัดไปของศัตรู g (มองจากฝั่ง a): ท่าที่กำลังร่าย = แน่นอน ไม่งั้นดูท่าที่ "พร้อมใช้ในเร็วๆ นี้" + ประวัติลำดับท่า
  _predictFoe(a, g) {
    if (g.cast && g.cast.sk) return { sk: g.cast.sk, certain: true, eta: Math.max(0, (g.cast.sk.fireDelay || 0) - g.cast.t) };
    if (!g.skills || !g.cds || g.stun > 0 || g.freezeT > 0 || !g.skills.length) return null; // ภาพลวงของ FuNx ตอนตัดเวลา ไม่มีสกิล
    const m = a.read && a.read.get(g);
    const dist = Math.hypot(g.x - a.x, g.y - a.y);
    let best = null;
    let bw = 0;
    let rank = 0;
    g.skills.forEach((k) => {
      const i = g.skills.indexOf(k);
      const wait = Math.max(0, g.cds[i]) + Math.max(0, g.gcd || 0);
      if (wait > 0.8) return; // ยังไม่พร้อมในเร็วๆ นี้
      const n = k.name || k.type;
      let w = 2 / (1 + rank++); // เกมเลือกท่าแรกที่พร้อม: ลำดับต้นๆ น่าจะถูกใช้ก่อน
      if (m) w += 3 * ((m.trans[m.last] || {})[n] || 0) + 0.6 * (m.count[n] || 0);
      if (k.maxRange && dist > k.maxRange) w *= 0.3;
      if (this._threatKind(k) === "utility" && !this._threatDamage(k)) w *= 0.5;
      if (w > bw) { bw = w; best = { sk: k, certain: false, eta: wait }; }
    });
    return best;
  }

  // ดาเมจที่คาดว่าจะได้จากท่านี้กับเป้านี้ (รวมตัวคูณ E.G.O./Strength/Red Mist/เป้าเลือดต่ำของ Onrush/เลือดไหล)
  _expectedDamage(f, sk, t) {
    let m = this._dmgMult(f, t);
    if (sk.grantsEgo && !f.ego && f.def.egoMult) m *= f.def.egoMult;
    if (sk.lowHpMult && t.hp < t.maxHp * (sk.lowHpBelow || 0.5)) m *= sk.lowHpMult;
    if (sk.maxMult) m = Math.min(sk.maxMult, m);
    let d = (sk.damage || 0) * m * (sk.count || 1);
    if (sk.bleed) d += sk.bleed * (sk.bleedDps || 2) * 0.8;
    return d;
  }

  // เลือกท่าจาก cands: ดาเมจคาดการณ์สูงสุดก่อน + โบนัสถ้าท่านั้นรับมือท่าที่ศัตรูกำลังจะใช้ได้ดี + ปิดฉากถ้าฆ่าได้
  _analystPick(f, enemy, cands) {
    const real = enemy && enemy !== f && enemy.team !== f.team && enemy.skills && enemy.cds;
    const pred = real ? this._predictFoe(f, enemy) : null;
    const kind = pred ? this._threatKind(pred.sk) : "utility";
    const inc = pred ? this._threatDamage(pred.sk) * (pred.certain ? 1 : 0.7) : 0;
    let best = -1;
    let bs = -Infinity;
    let top = -1; // ท่าที่ดาเมจสูงสุดล้วนๆ (ไว้เทียบว่าเลือกเพราะตอบโต้หรือไม่)
    let tb = -Infinity;
    for (const i of cands) {
      const sk = f.skills[i];
      const dmg = this._expectedDamage(f, sk, enemy);
      let s = dmg;
      if (dmg >= enemy.hp && real) s += 1000; // ฆ่าได้ = ปิดฉากก่อน
      if (dmg > tb) { tb = dmg; top = i; }
      if (pred && inc > 0) {
        if (sk.guard && (kind === "melee" || kind === "aoe")) s += inc * sk.guard.reduce * 1.3 + (f.def.retaliate ? f.def.retaliate.damage * 0.5 : 0); // ตั้งการ์ดรับท่าที่กำลังมา
        if (sk.projectileEffect === "stop" && (kind === "ranged" || kind === "aoe")) s += inc * 0.9; // ฟันทำลายกระสุน/คลื่น
        if (sk.cdPenalty) s += inc * (pred.certain ? 0.7 : 0.5); // บั่นทอนทุกสกิล: ท่าที่ทายไว้โดนแน่
        if (sk.breakOne && real) s += (inc * (pred.certain ? 0.6 : 0.5)) / Math.max(1, enemy.cds.length * 0.5); // ทำลายสกิลเดียวสุ่ม
      }
      if (s > bs) { bs = s; best = i; }
    }
    if (f.readT <= 0 && best >= 0) {
      f.readT = 0.5;
      if (pred && real) this.events.push({ type: "analyze", fighter: enemy, owner: f, name: pred.sk.name || pred.sk.type, kind, certain: pred.certain, next: true });
      this.events.push({ type: "rmPick", fighter: f, name: f.skills[best].name || f.skills[best].type, why: bs >= 1000 ? "finish" : best !== top ? "counter" : "max" });
    }
    return best;
  }

  // Strength: ฟาดโดนแล้วได้ชั้นพลังเพิ่ม (st.add ต่อครั้ง สูงสุด st.max) นาน st.dur วินาที ชั้นละ st.pct ของดาเมจ
  _gainStrength(f, st) {
    f.strength = Math.min(st.max, (f.strength || 0) + st.add);
    f.strengthT = st.dur;
    f.strengthPct = st.pct;
    this.events.push({ type: "strength", x: f.x, y: f.y, stacks: f.strength });
  }

  // Red Mist stacks (passive ตอน E.G.O.): ฆ่าศัตรูได้ +1 ชั้น (สูงสุด def.redMist.max)
  _noteKill(f) {
    const rm = f.def.redMist;
    if (!rm || !f.ego || (f.redMist || 0) >= rm.max) return;
    f.redMist = (f.redMist || 0) + 1;
    this.events.push({ type: "redMistStack", x: f.x, y: f.y, stacks: f.redMist });
  }

  // Retaliate (passive): โดนตีระยะประชิดแล้วสวนกลับด้วยฟันทันที (ศัตรูต้องอยู่ในระยะ reach) แล้วพัก cd วินาที
  _retaliate(f) {
    const rt = f.def.retaliate;
    let best = null;
    let bd = Infinity;
    for (const t of this._foes(f)) {
      if (t === this.eraser) continue;
      const d = Math.hypot(t.x - f.x, t.y - f.y) - t.r;
      if (d < bd) { bd = d; best = t; }
    }
    if (!best || bd > rt.reach) return; // ไกลเกิน (โดนกระสุน/ของระยะไกล) = สวนไม่ได้
    f.retaliateCd = rt.cd;
    const dx = best.x - f.x;
    const dy = best.y - f.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const hx = best.x - (dx / dist) * best.r;
    const hy = best.y - (dy / dist) * best.r;
    this.events.push({ type: "slashFx", x: f.x, y: f.y, ang: Math.atan2(dy, dx), arc: 70, reach: rt.reach, fx: "counter", color: f.def.color, owner: f });
    this.events.push({ type: "retaliate", x: f.x, y: f.y });
    this._damage(best, this._out(f, rt.damage * this._dmgMult(f, best)), hx, hy, true);
    this._knock(best, dx, dy, rt.knockback || 0);
    this.events.push({ type: "slash", x: hx, y: hy, ang: Math.atan2(dy, dx) });
    this.events.push({ type: "impact", x: hx, y: hy, ang: Math.atan2(dy, dx), power: rt.damage, fx: "counter", owner: f });
    if (best.hp <= 0) this._noteKill(f);
  }

  // ผลพ่วงของสกิล: เลือดไหล (bleed/bleedDps) และทำลายสกิลศัตรู (cdPenalty) ใช้ร่วมกันทั้งการพุ่งและคลื่น
  _applyExtras(t, src) {
    if (src.poison) { // พิษ (ต่างจาก bleed): ต่อเวลาถ้าโดนซ้ำ ไม่ฆ่าเป้า
      t.poisonT = Math.max(t.poisonT, src.poison);
      t.poisonDps = Math.max(t.poisonDps, src.poisonDps || 2);
      this.events.push({ type: "poison", x: t.x, y: t.y });
    }
    if (src.bleed) {
      t.bleedT = Math.max(t.bleedT, src.bleed);
      t.bleedDps = Math.max(t.bleedDps, src.bleedDps || 2);
      t.bleedKind = src.wither ? "wither" : "blood";
      this.events.push({ type: "bleed", x: t.x, y: t.y, kind: t.bleedKind });
    }
    if (src.cdPenalty) {
      for (let i = 0; i < t.cds.length; i++) t.cds[i] += src.cdPenalty;
      this.events.push({ type: "cdBreak", x: t.x, y: t.y });
    }
    if (src.breakOne && t.cds.length) { // Greater Split: Vertical: ทำลาย "สกิลเดียว" แบบสุ่ม (คูลดาวน์พุ่งเพิ่ม breakOne วินาที)
      t.cds[Math.floor(this.rng() * t.cds.length)] += src.breakOne;
      this.events.push({ type: "cdBreak", x: t.x, y: t.y });
    }
  }

  // ระเบิดของกระสุน (กะโหลก Wither): ศัตรูอื่นในรัศมี blastR โดนดาเมจและกระเด็น (ตัวที่โดนตรงไม่โดนซ้ำ)
  _blast(p, hitTarget) {
    this.events.push({ type: "explosion", x: p.x, y: p.y, r: p.blastR, blue: p.r > 20 || !!p.blue });
    if (p.blastSelf && hitTarget && !hitTarget.dead && hitTarget !== this.eraser) { // ระเบิดซ้ำที่ตัวที่โดนยิง
      this._damage(hitTarget, p.damage * p.blastMult, p.x, p.y);
      this._knock(hitTarget, p.dx, p.dy, p.knockback || 200);
    }
    for (const t of this._foes(p.owner)) {
      if (t === hitTarget || t.dead || t === this.eraser) continue;
      const d = Math.hypot(t.x - p.x, t.y - p.y);
      if (d > p.blastR + t.r) continue;
      // ระเบิดไม่ติด Wither (ติดเฉพาะโดนกะโหลกตรงๆ); เกราะ Wither กันกระสุนรวมถึงแรงระเบิดของกระสุน
      const mult = t.armor && t.def.armorProjMult !== undefined ? t.def.armorProjMult : 1;
      this._damage(t, p.damage * p.blastMult * mult, p.x, p.y);
      if (mult < 1) this.events.push({ type: "armorBlock", x: t.x, y: t.y });
      this._knock(t, (t.x - p.x) / (d || 1), (t.y - p.y) / (d || 1), p.knockback || 200);
    }
  }

  // Wither: เลือดลดถึง armorAt ครั้งแรก = เกราะขึ้น + ระเบิดรอบตัวครั้งเดียว (เหมือนตอน Wither ชาร์จใน Minecraft)
  _witherArmor(f) {
    f.armor = true;
    const b = f.def.armorBurst || {};
    this.events.push({ type: "witherArmor", x: f.x, y: f.y, r: b.radius || 300 });
    for (const t of this._foes(f)) {
      if (t.dead || t === this.eraser) continue;
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d > (b.radius || 300) + t.r) continue;
      this._damage(t, this._out(f, b.damage || 14), t.x, t.y); // ระเบิดตอนเกราะขึ้นไม่ติด Wither
      this._knock(t, (t.x - f.x) / (d || 1), (t.y - f.y) / (d || 1), b.knockback || 520);
    }
  }

  _damage(f, amount, x, y, melee, noEvent) {
    // โล่ของ FuNx (Prime): ตรีศูล/หอกวาร์ปยังอยู่นอกมือ = iframe ไม่โดนอะไรเลย
    if (f.tridentAway > 0 && f.def.tridentShield) {
      if (!noEvent) this.events.push({ type: "shieldBlock", x: f.x, y: f.y });
      return;
    }
    // แดชมิติ (riftdash): ช่วงเฟส/วาร์ปไม่โดนอะไรเลย
    if (f.phaseT > 0) {
      if (!noEvent) this.events.push({ type: "phaseDodge", x: f.x, y: f.y });
      return;
    }
    if (f.totemT > 0) return; // เพิ่งใช้ Totem / เพิ่งถูกชุบ: อมตะช่วงสั้นๆ
    if (f.enchantT > 0 && f.enchant && amount > 0) amount *= f.enchant.taken; // มนตร์ Enchanter: โดนดาเมจลด
    // Gentleman's Duel: ระหว่างดวล ดาเมจระยะใกล้ (แทง/ฟัน/พุ่งชน) ที่โดน Florentino ลดลง 50%
    if (melee && f.duel) amount *= 1 - (f.duel.resist || 0);
    // ป้องกันตัว (def.evade / def.block): ทำได้ตอนไม่ได้ใช้สกิล และไม่ใช้กับเลือดไหล
    if (!noEvent && !f.cast && !f.dead) {
      const ev = f.def.evade;
      if (ev && f.evadeCd <= 0 && this.rng() < ev.chance + (f.readAlert > 0 && f.def.analyst ? f.def.analyst.evadeBonus || 0 : 0)) { // หลบพ้น: ไม่เสียเลือด สไลด์หนี
        f.evadeT = ev.dur;
        f.evadeCd = ev.cd;
        const a = this.rng() * Math.PI * 2;
        this._knock(f, Math.cos(a), Math.sin(a), ev.slide || 0);
        this.events.push({ type: "evade", x: f.x, y: f.y });
        return;
      }
      const bl = f.def.block;
      if (bl && f.blockCd <= 0) { // ยกการ์ด: ลดดาเมจ
        amount *= 1 - bl.reduce;
        f.blockT = bl.dur;
        f.blockCd = bl.cd;
        this.events.push({ type: "block", x, y });
      }
    }
    if (!noEvent && f.shieldT > 0 && x !== undefined && y !== undefined) { // โล่ Shielder: โดนจากด้านหน้าลดดาเมจ
      let da = Math.abs(Math.atan2(y - f.y, x - f.x) - f.shieldAng);
      if (da > Math.PI) da = Math.PI * 2 - da;
      if (da <= f.shieldArc / 2 + 0.25) amount *= 1 - (f.shieldReduce || 0.5);
    }
    if (!noEvent && f.guardT > 0) amount *= 1 - f.guardReduce; // ตั้งการ์ดจากสกิล (Focus Spirit)
    // อึด (toughMax): ยิ่งเลือดน้อยยิ่งลดดาเมจที่โดน เลือดเต็ม = ไม่ลด -> เลือดหมด = ลด toughMax (เช่น 0.6 = ลด 60%) FuNx (Prime)
    if (f.def.toughMax) amount *= 1 - f.def.toughMax * (1 - Math.max(0, f.hp) / f.maxHp);
    // Yamin ปกป้อง: ดาเมจที่จะทำให้ตาย (ครั้งเดียวต่อแมตช์) Yamin โผล่มารับแทน ฟื้นเลือดบางส่วน ไม่โดนอะไรชั่วครู่ ผลักศัตรูออก แล้วเธอถูกลบไปจริงๆ
    const yg = f.def.yaminGuard;
    if (yg && !f.yaminGone && !noEvent && amount > 0 && f.hp > 0 && f.hp - amount <= 0) {
      this._yaminGuard(f, yg, x, y);
      return;
    }
    if (f.totems > 0 && !f.dead && amount > 0 && f.hp > 0 && f.hp - amount <= 0) { // Totem of Undying: กันตาย 1 ครั้ง ฟื้น 50%
      f.totems--;
      f.hp = Math.round(f.maxHp * 0.5);
      f.stun = 0; f.poisonT = 0; f.bleedT = 0; f.totemT = 1.2; f.hitFlash = 0.3;
      this.events.push({ type: "totemPop", x: f.x, y: f.y });
      return;
    }
    if (f.def.fleeOnDeath && !f.escaped && f.hp > 0 && amount > 0 && f.hp - amount <= 0) { // Illusioner: จะตายแล้ววาร์ปหนีออกจากสนามแทน
      this._escape(f);
      return;
    }
    if (!noEvent) f.hurtT = 0.3;
    // Kali (passive egoFloor): ก่อน E.G.O. ปรากฏ เลือดไม่ลดต่ำกว่าเส้น egoAt (ตายไม่ได้ ต้องเข้า E.G.O. ก่อน)
    const hpFloor = f.def.egoFloor && f.def.egoAt && !f.egoUsed ? Math.min(f.hp, f.maxHp * f.def.egoAt) : 0;
    f.hp = Math.max(hpFloor, f.hp - amount);
    f.hitFlash = 0.15;
    f.combatT = 0;
    this.events.push({ type: "hit", x, y, amount });
    // กำลังบีบแฮมสเตอร์แล้วโดนดาเมจ = ท่าถูกยกเลิก แฮมสเตอร์หลุดวิ่งหนี
    if (f.cast && f.cast.sk.type === "squeeze" && amount > 0) this._dropHamster(f);
    if (f.def.armorAt && !f.armor && f.hp > 0 && f.hp <= f.maxHp * f.def.armorAt) this._witherArmor(f);
    // The Red Mist: เลือดต่ำกว่า egoAt = E.G.O. ปรากฏ (ครั้งเดียว) ดาเมจแรงขึ้นและปลดล็อกท่าของ E.G.O.
    if (f.def.egoAt && !f.egoUsed && f.hp > 0 && f.hp <= f.maxHp * f.def.egoAt) {
      f.egoUsed = true;
      f.ego = true;
      f.stun = 0;
      f.silence = 0;
      f.mind = 0; // E.G.O. ปรากฏ = ฟื้นสติ/Stagger เต็ม
      f.mindHold = 0;
      this.events.push({ type: "ego", x: f.x, y: f.y });
    }
    // Retaliate: โดนตีจริง (ไม่ใช่เลือดไหล) แล้วสวนกลับ
    if (!noEvent && amount > 0 && f.def.retaliate && f.retaliateCd <= 0 && f.hp > 0 && f.stun <= 0 && f.freezeT <= 0 && f !== this.eraser) this._retaliate(f);
    if (f.hp <= 0 && !f.dead) {
      // ตายกลางแมตช์ (โหมดหลายคน): หยุดสกิล แล้วให้ตัววาดทำให้แตกกระจาย
      f.dead = true;
      // คู่ดวลของ Florentino ตาย = ได้พลังโจมตีถาวรเพิ่ม (สูงสุด 10 ครั้ง)
      for (const g of this.fighters) {
        if (g.duel && g.duel.target === f) {
          g.adStacks = Math.min(10, g.adStacks + 1);
          g.duel = null;
          this.events.push({ type: "adStack", x: g.x, y: g.y, stacks: g.adStacks });
        }
      }
      f.cast = null;
      f.frame = "idle";
      f.dashTimer = 0;
      this._lastDeath = f;
      const kl = this._killerOf(f);
      this.events.push({ type: "death", fighter: f, x: f.x, y: f.y, by: kl.by, skill: kl.skill });
    }
  }

  // ประมาณว่าใครเป็นคนปิดเกม: ศัตรูที่ใช้สกิลล่าสุด (ถ้าใช้ไม่เกิน 4 วินาทีก่อนหน้าถึงจะบอกชื่อสกิล)
  _killerOf(victim) {
    let best = null;
    for (const g of this.fighters) {
      if (g === victim || g.team === victim.team || g.lastSkillAt === undefined) continue;
      if (!best || g.lastSkillAt > best.lastSkillAt) best = g;
    }
    if (!best) return { by: null, skill: null };
    return { by: best, skill: this.time - best.lastSkillAt <= 4 ? best.lastSkillName : null };
  }

  _checkWinner() {
    // ผู้ชนะ = เลขทีมที่เหลือรอดทีมเดียว (1v1 / ffa เลขทีม = ลำดับผู้เล่น) ตายหมดพร้อมกัน = เสมอ
    const alive = this.fighters.filter((f) => f.hp > 0);
    const teamsAlive = [...new Set(alive.map((f) => f.team))];
    if (this.wave) {
      if (this.winner === null && !alive.some((f) => f.team === 0 && !f.ally)) {
        this.winner = 1; // ผู้เล่นตายหมด = ศัตรูชนะ (นับคลื่นที่ไปถึงจาก wave.n)
        this.wave.kills += this.fighters.filter((f) => f.team === 1 && f.hp <= 0).length;
      }
    } else if (!alive.length) this.winner = "draw";
    else if (teamsAlive.length === 1) this.winner = teamsAlive[0];
    if (this.winner !== null) {
      const koV = this._lastDeath || null;
      const koK = koV ? this._killerOf(koV) : { by: null, skill: null };
      this.events.push({ type: "ko", victim: koV, by: koK.by, skill: koK.skill });
      this.projectiles = []; // กระสุนและคลื่นที่ค้างอยู่หายไปพร้อมจบแมตช์
      this.balls = [];
      this.flowers = [];
      this.guests = [];
      this.spirits = [];
      this.seals = [];
      this.waves = [];
      this.hamsters = [];
      this.fangs = [];
      this.darkness = null;
      this.rewind = null;
      this.eraser = null;
      this.dazedList = [];
      this.slower = null;
      this.phantom = null;
      for (const f of this.fighters) {
        f.cast = null;
        f.frame = "idle";
        f.dashTimer = 0;
      }
    }
  }
}

// เลขเวอร์ชันของไฟล์นี้ (main.js ใช้ตรวจว่าโหลดไฟล์ครบและตรงกันหรือไม่)
if (typeof window !== "undefined") (window.BB_FILES = window.BB_FILES || {}).battle = 41;

if (typeof module !== "undefined") module.exports = { Battle, skillsOf };
