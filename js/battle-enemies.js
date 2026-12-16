// battle-enemies.js — ย้อนเวลา / อาวุธหมุน / ศัตรู Minecraft และ Illager / ฉากปิดท้าย
// ส่วนหนึ่งของ class Battle (แยกมาจาก battle.js เดิม) ต่อเมธอดเข้า Battle.prototype ผ่าน mixin()
// ต้องโหลดหลัง battle.js
mixin(Battle, class {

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
    const rage = (1 + (wp.rage || 0) * (1 - Math.max(0, f.hp) / f.maxHp)) * (f.rageT > 0 ? f.rageSpin || 1 : 1); // + โหมดคลั่ง (สกิล rage)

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
    if (!power || (t.def && t.def.boss)) return; // บอสไม่โดน Knockback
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
    if (d.volley) return false; // ไม้ตายร่างเงา: ฮีโร่ล็อกเป้าได้ทุกตัว (ตัวจริงปนอยู่ในร่างปลอม ไม่บอกว่าตัวไหน)
    if (from.def && from.def.blind) return false; // ตาบอด (Warden): ความมืดไม่มีผล ตรวจจับ/โจมตีคนในเงาได้ปกติ
    return Math.hypot(g.x - from.x, g.y - from.y) - g.r > (d.reveal || 150);
  }

  // ---------- ไม้ตายร่างเงา (Illusioner ร่างจริง) ----------
  _darkVolleyStart(f, sk) {
    if (!sk.spawnDef || this.darkness) return;
    const heroes = this.fighters.filter((g) => g.team !== f.team && g.hp > 0);
    const R = sk.spawnDef.radius || 20, n = sk.count || 20, clones = [];
    for (let i = 0; i < n; i++) {
      let x = f.x, y = f.y;
      for (let k = 0; k < 12; k++) { // กระจายรอบฮีโร่ (180-520px) ไม่ให้อยู่ในกำแพง
        const h = heroes.length ? heroes[Math.floor(this.rng() * heroes.length)] : f;
        const a = this.rng() * Math.PI * 2, d = 180 + this.rng() * 340;
        x = Math.max(R, Math.min(this.w - R, h.x + Math.cos(a) * d));
        y = Math.max(R, Math.min(this.h - R, h.y + Math.sin(a) * d));
        if (!this.map || !this._pointInWall(x, y, R)) break;
      }
      const g = this._makeFighter(sk.spawnDef, x, y, this.rng() * Math.PI * 2);
      g.team = f.team; g.idx = -1; g.skin = sk.spawnDef.skin; g.isEnemy = true;
      g.owner = f; g.minion = true; g.life = (sk.time || 3) + 1.5; g.volleyClone = true;
      g.cds = g.cds.map(() => 999);
      this.fighters.push(g);
      clones.push(g);
      this.events.push({ type: "conjure", x, y, decoy: true, color: sk.spawnDef.color });
    }
    this.darkness = { t: 0, life: (sk.time || 3) + 0.9, owner: f, volley: true };
    this.darkVolley = { owner: f, t: 0, time: sk.time || 3, hp: f.hp, clones };
    this._volleyFocus(f, clones); // ฮีโร่ไล่ตีร่างปลอมสุ่ม ตัวจริงไม่ถูกเปิดเผย
    this.events.push({ type: "conjureCast", x: f.x, y: f.y, decoy: true });
    this.events.push({ type: "darkness", x: f.x, y: f.y });
    this.events.push({ type: "volleyStart", x: f.x, y: f.y, time: sk.time || 3 });
  }
  // สุ่มเป้าให้ฮีโร่แต่ละคนจาก (ตัวจริง + ร่างเงา) แบบเท่าๆ กัน ไม่เลือกตัวจริงเป็นพิเศษ
  _volleyFocus(f, clones) {
    const pool = clones.filter((g) => g.hp > 0).concat([f]);
    for (const h of this.fighters) {
      if (h.team === f.team || h.hp <= 0) continue;
      if (h.focus && h.focus.volley && h.focus.target.hp > 0) continue; // ยังไล่ตัวเดิมอยู่
      h.focus = { target: pool[Math.floor(this.rng() * pool.length)], t: 1.5, by: f, volley: true };
    }
  }
  _tickDarkVolley(d, dt) {
    const v = this.darkVolley;
    if (!v || v.done) return;
    const f = v.owner;
    v.t += dt;
    const live = v.clones.filter((g) => g.hp > 0);
    this._volleyFocus(f, live); // เป้าตายแล้ว = สุ่มตัวต่อไป
    const vanish = (g) => { g.hp = 0; this.events.push({ type: "conjure", x: g.x, y: g.y, decoy: true, color: g.def.color, vanish: true }); };
    if (f.hp <= 0) { v.done = true; this.darkVolley = null; return; } // ตัวจริงตาย: _tickMinions เก็บร่างเงาเอง
    if (f.hp < v.hp - 0.001) { // ตีโดนตัวจริงทัน: ยกเลิกท่า ร่างเงาหายหมดโดยไม่ยิง
      v.done = true; this.darkVolley = null;
      for (const g of live) vanish(g);
      d.life = Math.min(d.life, d.t + 0.6);
      if (f.cast) { f.cast = null; f.frame = "idle"; f.gcd = 0.5; }
      this.events.push({ type: "volleyBreak", x: f.x, y: f.y });
      return;
    }
    if (v.t < v.time) return;
    v.done = true; this.darkVolley = null;
    d.life = Math.min(d.life, d.t + 0.9);
    for (const g of live) { // ครบเวลา: ทุกตัวยิงฮีโร่ที่ใกล้ที่สุดแล้วหายไป
      const tg = this._foes(g).sort((a, b) => Math.hypot(a.x - g.x, a.y - g.y) - Math.hypot(b.x - g.x, b.y - g.y))[0];
      if (tg) this._fireProjectile(g, tg, g.def.skills[0]);
      vanish(g);
    }
    if (f.cast) f.cast.t = Math.max(f.cast.t, f.cast.sk.duration - 0.35); // ปล่อยเสร็จ รีบจบท่า
    this.events.push({ type: "volleyFire", x: f.x, y: f.y });
  }

  // ---------- ความมืด / วาร์ปเงา (Illusioner) ----------
  _updateDarkness(dt) {
    const d = this.darkness;
    if (!d) return;
    d.t += dt;
    if (d.volley) this._tickDarkVolley(d, dt);
    if (d.t >= d.life || d.owner.hp <= 0) { this.darkness = null; this.events.push({ type: "darknessEnd" }); }
  }

  // วาร์ปหนีไปจุดที่ไกลผู้เล่นที่สุด ไม่โดนดาเมจชั่วครู่ แล้วยิงต่อทันที
  _shadowWarp(f, enemy, sk) {
    const ox = f.x, oy = f.y;
    if (sk.anyFoe) { // วาร์ปตามได้ทุกตัว (ทั้งแผนที่): สุ่มศัตรูตัวใดก็ได้ที่ยังมีชีวิต (Beru)
      const pool = this._foes(f).filter((g) => g.hp > 0 && g.team !== f.team && !(g.vanishT > 0));
      if (pool.length) enemy = pool[Math.floor(this.rng() * pool.length)];
    }
    if (sk.mode === "behind") { // วาร์ปไปด้านหลังเป้า (ฝั่งตรงข้ามกับที่ยืนอยู่) ชิดพอทุบถึง
      const a = Math.atan2(f.y - enemy.y, f.x - enemy.x) + Math.PI;
      const d = enemy.r + f.r + 30;
      f.x = Math.max(f.r, Math.min(this.w - f.r, enemy.x + Math.cos(a) * d));
      f.y = Math.max(f.r, Math.min(this.h - f.r, enemy.y + Math.sin(a) * d));
      f.phaseT = Math.max(f.phaseT || 0, sk.phase || 0.3);
      f.knockX = 0; f.knockY = 0;
      for (let i = 0; i < f.skills.length; i++) if (sk.then && f.skills[i].type === sk.then && (!sk.thenCombo || f.skills[i].combo)) f.cds[i] = Math.min(f.cds[i], 0.1); // ทุบทันทีหลังโผล่
      this.events.push({ type: "shadowWarp", x: ox, y: oy, tx: f.x, ty: f.y, ender: !!sk.ender, blitz: !!sk.blitz, owner: f });
      return;
    }
    // เลือกจุดโผล่จาก 16 จุดสุ่ม: ไกลผู้เล่นทุกคนมากที่สุด (สร้างระยะ) แต่ไม่ไกลเกิน 520 px และไม่ชิดกำแพง
    const foes = this._foes(f).filter((g) => g.team !== f.team);
    let best = null, bs = -Infinity;
    const N = sk.farthest ? 60 : 16;
    for (let i = 0; i < N; i++) {
      const m = f.r + 40;
      const x = m + this.rng() * (this.w - m * 2), y = m + this.rng() * (this.h - m * 2);
      let dmin = Infinity;
      for (const g of foes) dmin = Math.min(dmin, Math.hypot(g.x - x, g.y - y));
      const score = sk.farthest ? dmin : Math.min(dmin, 420) - Math.hypot(x - ox, y - oy) * 0.15; // farthest = ไกลผู้เล่นที่สุดเท่าที่หาได้
      if (score > bs) { bs = score; best = { x, y }; }
    }
    if (!best) best = { x: this.w - ox, y: this.h - oy };
    f.x = best.x; f.y = best.y;
    f.phaseT = Math.max(f.phaseT || 0, sk.phase || 0.35);
    f.knockX = 0; f.knockY = 0;
    for (let i = 0; i < f.skills.length; i++) if (f.skills[i].shape === "arrow") f.cds[i] = Math.min(f.cds[i], 0.25);
    this.events.push({ type: "shadowWarp", x: ox, y: oy, tx: f.x, ty: f.y, ender: !!sk.ender, blitz: !!sk.blitz, owner: f });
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

  // ---------- Arise (Jin-Woo): เรียกอัศวินเงา Igris ----------
  // "สู้คนเดียว" = ไม่มีเพื่อนร่วมทีมที่เป็นตัวละครจริงเหลืออยู่ (ไม่นับสมุน/พันธมิตร) และมีศัตรูให้สู้
  _ariseOk(f) {
    if (!this._foes(f).length) return false;
    if (this.fighters.some((g) => g !== f && g.team === f.team && g.hp > 0 && !g.minion)) return false;
    return !this.fighters.some((g) => g.arise && g.owner === f && g.hp > 0); // มีอยู่แล้ว 1 ตัว
  }

  _arise(f, sk) {
    if (typeof makeEnemyDef !== "function") return;
    const def = makeEnemyDef("mc_ally", sk.role || "igris", 1, false, true);
    const tg = this._target(f);
    const side = tg && tg.x < f.x ? 1 : -1; // โผล่ด้านหลังเจ้าของ (ฝั่งตรงข้ามศัตรู)
    const x = Math.max(def.radius, Math.min(this.w - def.radius, f.x + side * (f.r + def.radius + 14)));
    const y = Math.max(def.radius, Math.min(this.h - def.radius, f.y));
    const g = this._makeFighter(Object.assign({}, def), x, y, side > 0 ? 0 : Math.PI);
    g.team = f.team; g.idx = -1; g.skin = def.skin; g.isEnemy = true;
    g.ally = true; g.minion = true; g.arise = true; g.owner = f; g.life = sk.time || 45;
    if (tg && tg.team !== f.team) g.focus = { target: tg, t: 6, by: f };
    g.cds = g.cds.map(() => 0.4);
    this.fighters.push(g);
    this.events.push({ type: "arise", x, y, ox: f.x, oy: f.y, name: def.name, color: def.color });
  }

  // อัศวินเงาหายไปเมื่อหมดเวลา หรือเจ้าของตาย (ใช้ได้ทุกโหมด ไม่ใช่เฉพาะคลื่น)
  _tickArise(dt) {
    if (this._tickSouls) this._tickSouls(dt); // วิญญาณศัตรู (battle-wave-redmist.js)
    for (const f of this.fighters) {
      if (!(f.arise || f.shadowSoldier) || f.hp <= 0) continue;
      f.life -= dt;
      if (f.life <= 0 || !f.owner || f.owner.hp <= 0) {
        f.hp = 0;
        this.events.push({ type: "conjure", x: f.x, y: f.y, color: f.def.color, vanish: true });
      }
    }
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

  // สนามมืดของ Illusioner: ฝั่งตรงข้ามยิงแม่นยำ 0 (ไม้ตายร่างเงาไม่นับ ไม่งั้นฮีโร่จะตีตัวจริงยกเลิกท่าไม่ได้)
  _blinded(f) {
    const d = this.darkness;
    return !!(d && !d.volley && f.team !== d.owner.team);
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
    const ang = this._blinded(f) && !hoopShot ? this.rng() * Math.PI * 2 : base + (this.rng() - 0.5) * spread; // มืด = ยิงไปทิศสุ่ม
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
});
