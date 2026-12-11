// battle-chars-a.js — Solar / Florentino / บอล Isagi
// ส่วนหนึ่งของ class Battle (แยกมาจาก battle.js เดิม) ต่อเมธอดเข้า Battle.prototype ผ่าน mixin()
// ต้องโหลดหลัง battle.js
mixin(Battle, class {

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
      for (const o of this._foes(f)) if (o.hp > 0 && !o.def.boss) o.freezeT = Math.max(o.freezeT, t.dur);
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
});
