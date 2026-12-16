// battle-skills.js — สกิลทั่วไป: Plunger / Lightning Rush / Phase 2 / ฟัน
// ส่วนหนึ่งของ class Battle (แยกมาจาก battle.js เดิม) ต่อเมธอดเข้า Battle.prototype ผ่าน mixin()
// ต้องโหลดหลัง battle.js
mixin(Battle, class {

  // ---------- สกิล ----------
  _updateSkill(f, enemy, dt) {
    if (f.def.jwLevel) this._jwTier(f); // Jin-Woo: ชุดสกิล/อาวุธตามเลเวล (battle-wave-redmist.js)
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
      } else if (sk.type === "telekinesis") { // Jin-Woo: Ruler's Authority
        this._teleRun(f, enemy, sk, c, dt);
      } else if (sk.type === "psychic") { // Mage: พลังจิตจับศัตรูเหวี่ยงไปมา แล้วฟาดลงกำแพง
        this._psychicRun(f, enemy, sk, c, dt);
      } else if (sk.type === "dunk") {
        this._dunkRun(f, sk, c);
      } else if (sk.type === "shield") { // Shielder: ยกโล่หันหน้าหาศัตรูตลอดท่า (เดินช้าลง) ดู _updateShields
        f.shieldT = 0.2;
        f.shieldAng = Math.atan2(enemy.y - f.y, enemy.x - f.x);
        f.shieldReduce = sk.reduce !== undefined ? sk.reduce : 0.55;
        f.shieldReflect = !!sk.reflect;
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
      } else if (sk.type === "darkvolley") { // ไม้ตายร่างเงา 20 ตัวในความมืด (Illusioner ร่างจริง)
        if (!c.fired && c.t >= (sk.fireDelay || 0)) { c.fired = true; this._darkVolleyStart(f, sk); }
      } else if (sk.type === "dragonfear") { // Jin-Woo: Dragon's Fear
        if (!c.fired && c.t >= (sk.fireDelay || 0)) { c.fired = true; this._dragonFear(f, sk); }
      } else if (sk.type === "shadowswap") { // Jin-Woo: Shadow Exchange
        if (!c.fired && c.t >= (sk.fireDelay || 0)) { c.fired = true; this._shadowSwap(f, enemy, sk); }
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
      } else if (sk.type === "extract") { // Arise: ดึงวิญญาณศัตรูเป็นทหารเงา (Jin-Woo)
        this._extractRun(f, sk, c);
      } else if (sk.type === "domain") { // Monarch's Domain: บัฟทหารเงา (Jin-Woo)
        if (!c.fired && c.t >= (sk.fireDelay || 0)) { c.fired = true; this._domain(f, sk); }
      } else if (sk.type === "bloodlust") { // Bloodlust: ลดสถานะศัตรูในระยะ (Jin-Woo)
        if (!c.fired && c.t >= (sk.fireDelay || 0)) { c.fired = true; this._bloodlust(f, sk); }
      } else if (sk.type === "vanish") { // หายตัว (Jin-Woo)
        if (!c.fired && c.t >= (sk.fireDelay || 0)) { c.fired = true; this._vanish(f, sk); }
      } else if (sk.type === "arise") { // Arise: เรียกอัศวินเงามาช่วยสู้ (Jin-Woo)
        if (!c.fired && c.t >= (sk.fireDelay || 0)) { c.fired = true; this._arise(f, sk); }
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
      } else if (sk.type === "dash" && sk.windup) {
        this._knightThrustRun(f, enemy, sk, c, dt); // ง้างดาบถอยหลัง -> พุ่งแทงทั้งตัว (Knight)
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
      if (s2.type === "bloodlust" && this._bloodTargets(f, s2).length < (s2.minFoes || 1)) continue; // ไม่มีศัตรูในระยะที่ยังไม่ติด / มีแต่บอส
      if (s2.type === "telekinesis" && !this._teleTarget(f, s2, enemy)) continue; // ไม่มีศัตรูในระยะที่จับได้
      if (s2.type === "vanish" && (f.vanishT > 0 || !(f.hp < f.maxHp * (s2.useBelow || 0.6) || this._foes(f).filter((g) => Math.hypot(g.x - f.x, g.y - f.y) <= (s2.surroundRange || 260)).length >= (s2.surround || 2)))) continue; // หายตัวเมื่อเลือดน้อย/โดนล้อม
      if (s2.type === "domain" && (this._domainTargets(f, s2).length < (s2.minAllies || 2) || !this._foes(f).length)) continue; // ไม่มีทหารเงาให้บัฟ/ไม่มีศัตรู
      if (s2.type === "extract" && !this._ariseReady(f, s2)) continue; // Arise: ไม่มี Elite ให้เสก และไม่มีวิญญาณให้ดึง
      if (s2.type === "arise" && !this._ariseOk(f)) continue; // เรียกได้เฉพาะตอนสู้คนเดียว และยังไม่มีอัศวินเงาอยู่
      if (s2.type === "darkness" && this.darkness) continue; // มืดอยู่แล้ว
      if (s2.type === "darkvolley" && (this.darkness || !this._foes(f).length)) continue; // มืดอยู่แล้ว / ไม่มีศัตรู
      if (s2.type === "dragonfear" && this._fearTargets(f, s2).filter((g) => !(g.stun > 0.5)).length < (s2.minFoes || 1)) continue; // ศัตรูในระยะน้อยไป/ติดสตั้นอยู่แล้ว
      if (s2.type === "shadowswap" && !this._swapPick(f, enemy, s2)) continue; // ไม่มีเงาที่ใกล้ศัตรูกว่าเรา
      if (s2.type === "shadowwarp" && !s2.free && !(this.darkness && this.darkness.owner === f)) continue; // วาร์ปเงาได้เฉพาะในความมืดของตัวเอง (free = วาร์ปได้ตลอด เช่น Enderman)
      if (s2.farRange && this._nearestFoeDist(f) < s2.farRange) continue; // สกิลเข้าหา: ใช้เมื่อศัตรูอยู่ไกลพอ
      if (s2.type === "enchant" && !this._enchantTargets(f, s2).length) continue; // ไม่มีพวกเดียวกันให้เสริม (หรือเสริมอยู่แล้ว): ใช้ท่าอื่นแทน
      if (s2.type === "rage" && (f.rageT > 0 || this._nearestFoeDist(f) > (s2.useNear || 520))) continue; // คลั่งอยู่แล้ว / ศัตรูยังไกล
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
    if (f.vanishT > 0 && sk.type !== "vanish") this._vanishBreak(f); // โจมตี/ร่ายท่าอื่น = โผล่ตัว
    f.lastSkillName = sk.name || null; // ใช้บอกว่าสกิลไหนปิดเกม (kill cam / คำบรรยาย)
    f.lastSkillAt = this.time;
    if (f.def.jwLevel && this.wave) this._eliteSync(f, sk);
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
      if (sk.windup) { if (f.cast) f.cast.winding = true; f.dashMult = 0.6; } // ช่วงง้างดาบ: ยังไม่พุ่ง
      else this.events.push({ type: "dash", x: f.x, y: f.y });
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
    } else if (sk.type === "rage") {
      f.rageT = sk.buffTime || 6; f.rageDmg = sk.dmgMult || 1.3; f.rageSpeed = sk.speedMult || 1.3; f.rageSpin = sk.spinMult || 1.6;
      this.events.push({ type: "rageStart", x: f.x, y: f.y, r: f.r });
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

  // ---------- แทงดาบพุ่ง (Knight): ถอยหลังง้างดาบ windup วินาที (ชาร์จแสงที่ปลายดาบ ยังไม่มีดาเมจ) แล้วพุ่งแทงด้วยความเร็ว speedMult เท่า ----------
  _knightThrustRun(f, enemy, sk, c, dt) {
    const dx = enemy.x - f.x, dy = enemy.y - f.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
    f.dashTimer = Math.max(f.dashTimer, 0.1);
    if (c.stab) { // แทงโดนแล้ว: ปักดาบค้าง ไม่เด้ง
      f.dashMult = 0.02;
      f.vx = ux * 4; f.vy = uy * 4;
      f.frame = sk.hitFrame || sk.frame;
      return;
    }
    if (c.t < sk.windup) {
      c.winding = true;
      f.dashMult = 0.55;
      f.vx = -ux * f.def.speed * 0.55; f.vy = -uy * f.def.speed * 0.55; // ถอยหลังเบาๆ
      f.frame = "idle";
      return;
    }
    if (c.winding) { // ปล่อยตัว
      c.winding = false;
      f.dashMult = sk.speedMult;
      const sp = f.def.speed * sk.speedMult;
      f.vx = ux * sp; f.vy = uy * sp;
      f.frame = sk.frame;
      this.events.push({ type: "dash", x: f.x, y: f.y });
      this.events.push({ type: "thrustLaunch", x: f.x, y: f.y, ang: Math.atan2(uy, ux) });
    }
    this._steer(f, enemy, (sk.homing || 3) * dt);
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
    if (sk.combo) { this._slashCombo(f, enemy, sk, c, dt); return; }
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

  // ฟันรัว (sk.combo = {hits, every, finalMult}): ฟันถี่ๆ ติดกัน hits ครั้งห่างกัน every วินาที ตามติดเป้าตลอด
  // สลับฟันซ้าย/ขวาเป็นรอยไขว้ ทุกครั้งเบา (กระเด็นน้อย ไม่ผลักเป้าหลุด) ครั้งสุดท้ายแรง finalMult เท่า + เลือดไหล/แรงผลักเต็ม
  _slashCombo(f, enemy, sk, c, dt) {
    const cb = sk.combo;
    c.hitsDone = c.hitsDone || 0;
    c.nextHit = c.nextHit === undefined ? (sk.fireDelay || 0) : c.nextHit;
    if (c.hitsDone >= cb.hits) return;
    const dx = enemy.x - f.x, dy = enemy.y - f.y, d = Math.hypot(dx, dy) || 1;
    const stand = f.r + enemy.r + (sk.reach || 100) * 0.45;
    if (sk.step && d > stand) { // ตามติดเป้าไปฟันไป
      const mv = Math.min(sk.step * dt, d - stand);
      f.x = Math.max(f.r, Math.min(this.w - f.r, f.x + (dx / d) * mv));
      f.y = Math.max(f.r, Math.min(this.h - f.r, f.y + (dy / d) * mv));
    }
    if (c.t < c.nextHit) return;
    const last = c.hitsDone === cb.hits - 1;
    c.ang = Math.atan2(dy, dx) + (c.hitsDone % 2 ? 0.55 : -0.55) * (last ? 0 : 1); // ฟันสลับซ้ายขวา ครั้งสุดท้ายฟันตรง
    const pat = cb.fxCycle ? cb.fxCycle[c.hitsDone % cb.fxCycle.length] : sk.fx; // เอฟเฟกต์ไม่ซ้ำกัน: สลับรูปแบบรอยฟันตามครั้งที่
    const hit = last
      ? Object.assign({}, sk, { damage: sk.damage * (cb.finalMult || 2), fx: cb.finalFx || pat, fxN: c.hitsDone })
      : Object.assign({}, sk, { knockback: cb.knock || 30, bleed: 0, fx: pat, fxN: c.hitsDone });
    this._slashStrike(f, hit, c);
    c.fired = true;
    c.hitsDone++;
    c.nextHit += cb.every;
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
    this.events.push({ type: "slashFx", x: f.x, y: f.y, ang: c.ang, arc: sk.arcDeg || 100, reach, fx: sk.fx || "slash", n: sk.fxN || 0, color: f.def.color, owner: f });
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
});
