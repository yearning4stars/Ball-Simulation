// battle-aim-isagi.js — เล็ง / โล่-ระเบิด / Meta Vision / สตามินา
// ส่วนหนึ่งของ class Battle (แยกมาจาก battle.js เดิม) ต่อเมธอดเข้า Battle.prototype ผ่าน mixin()
// ต้องโหลดหลัง battle.js
mixin(Battle, class {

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
        if (f.shieldReflect && !p.noReflect) { // สะท้อนกลับ: กระจกเงาตามแนวตั้งฉากโล่ แล้วกระสุนเป็นของผู้ยกโล่ (ไปโดนศัตรูเดิม)
          const nx = Math.cos(f.shieldAng), ny = Math.sin(f.shieldAng), dot = p.dx * nx + p.dy * ny;
          if (dot < 0) { p.dx -= 2 * dot * nx; p.dy -= 2 * dot * ny; } else { p.dx = nx; p.dy = ny; }
          const L = Math.hypot(p.dx, p.dy) || 1; p.dx /= L; p.dy /= L;
          p.owner = f;
          p.bx = p.x; p.by = p.y; p.reflected = true;
          p.t = Math.min(p.t, 0.2);
          this.events.push({ type: "block", x: p.x, y: p.y, style: f.def.shieldStyle || "", owner: f, reflect: true, ang: Math.atan2(p.dy, p.dx) });
          continue;
        }
        p.dead = true;
        this.events.push({ type: "block", x: p.x, y: p.y, style: f.def.shieldStyle || "", owner: f });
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
});
