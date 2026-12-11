// battle-funxprime.js — กระสุน / FuNx Prime / Yamin
// ส่วนหนึ่งของ class Battle (แยกมาจาก battle.js เดิม) ต่อเมธอดเข้า Battle.prototype ผ่าน mixin()
// ต้องโหลดหลัง battle.js
mixin(Battle, class {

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
        const scored = !this._blinded(p.owner) && this.rng() < chance; // สนามมืด: ลูกบาสของ Solar ไม่ลงแน่นอน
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
});
