// battle-wave-redmist.js — คลื่นเสียง / Red Mist
// ส่วนหนึ่งของ class Battle (แยกมาจาก battle.js เดิม) ต่อเมธอดเข้า Battle.prototype ผ่าน mixin()
// ต้องโหลดหลัง battle.js
mixin(Battle, class {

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
    return Math.max(1, Math.round((dmg + this._fourBonus(f)) * (1 + 0.12 * (f.chem || 0)) * (1 - 0.35 * (f.mind / 100)) * (f.enchantT > 0 && f.enchant ? f.enchant.dmg : 1) * (f.reinforce ? 1.4 : 1) * this._jwDmgMult(f) * (f.shadowPow || 1) * (f.bloodT > 0 ? f.bloodMult : 1) * (f.ambushT > 0 ? f.ambushMult : 1) * (f.domainT > 0 ? f.domainMult : 1) * (f.rageT > 0 ? f.rageDmg || 1 : 1)));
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

  // ---------- Sung Jin-Woo: ระบบเลเวล (เฉพาะโหมดคลื่น/Raid) เริ่ม Lv.0 ฆ่าศัตรู 1 ตัว = +1 เลเวล ----------
  // เลเวลช่วงหลัง (เกิน jwSoft) โตช้าลง เพื่อไม่ให้แรงจนล้นเมื่อฆ่าเยอะ
  _jwEff(lv, c) { return Math.min(lv, c.soft) + Math.max(0, lv - c.soft) * 0.3; }

  _jwDmgMult(f) {
    const c = f.def.jwLevel;
    return c && f.jwLv ? 1 + c.dmg * this._jwEff(f.jwLv, c) : 1;
  }

  // อาวุธตามเลเวล: คืน index ของ c.weapons ที่ใช้อยู่ (from มากสุดที่ <= lv)
  _jwWeaponIdx(c, lv) { let k = 0; c.weapons.forEach((w, i) => { if (lv >= w.from) k = i; }); return k; }

  // ชุดสกิล + อาวุธตามเลเวล (เฉพาะโหมดคลื่น): ต่ำกว่า unlock = ฟันธรรมดาอย่างเดียว / สกิลที่ปลดแล้ว (และยังไม่ถูก lock) ถึงใช้ได้
  // รอยฟันเปลี่ยนสีตามอาวุธ (c.weapons[].pals) สลับได้ทันทีแม้กำลังร่ายท่า (ท่าที่ร่ายอยู่ถือ def ของตัวเองจนจบ) คูลดาวน์ของท่าที่มีอยู่เดิมไม่ถูกรีเซ็ต
  _jwTier(f) {
    const c = f.def.jwLevel;
    if (!this.wave) return;
    const lv = f.jwLv || 0, all = skillsOf(f.def), base = all.find((sk) => sk.name === "ฟันธรรมดา");
    const wi = this._jwWeaponIdx(c, lv), wp = c.weapons[wi], pals = wp.pals;
    const open = all.filter((sk) => sk !== base && lv >= (c.unlock[sk.name] !== undefined ? c.unlock[sk.name] : 18) && !(c.lock[sk.name] !== undefined && lv >= c.lock[sk.name]));
    const fast = c.blitzAt !== undefined && lv >= c.blitzAt; // Lv.99+: เร็วกว่า Beru + วาร์ปเงาเป็น Blitz
    f.jwSpeed = fast ? c.speedMult || 1 : 1;
    const key = wi + ":" + open.map((sk) => sk.name).join("|") + (fast ? ":blitz" : "");
    if (f._jwKey === key) return;
    const old = {};
    if (f._jwKey !== undefined) f.skills.forEach((sk, i) => { old[sk.name] = f.cds[i]; });
    f._jwKey = key; f.jwWeapon = wp.name;
    // ฟันธรรมดา: มีดเล่มเดียว = ฟันครั้งเดียว / มีดคู่ = ฟันคู่ (ดาเมจรวมเท่าเดิม) / big (Kamish) = ฟันหนักขึ้น
    let basic;
    if (pals.length === 1) basic = Object.assign({}, base, { fx: "jw_slash@" + pals[0] }, wp.big ? { damage: base.damage * 1.3, reach: base.reach * 1.2, name: "ฟันธรรมดา (" + wp.name + ")" } : {});
    else basic = Object.assign({}, base, { name: "ฟันคู่ (" + wp.name + ")", damage: base.damage / pals.length, reach: base.reach * 1.1, combo: { hits: pals.length, every: 0.14, finalMult: 1, knock: 60, fxCycle: ["jw_rise@" + pals[0]], finalFx: "jw_cut@" + pals[pals.length - 1] } });
    // ท่าฟันรัว: ไล่รูปทรง cut/rise/cross/thrust สลับสีตามมีดแต่ละเล่ม ท่าปิดแกนขาวขอบแดง (ขาว+แดง) หรือสีมีดเล่มสุดท้าย
    const shapes = ["jw_cut", "jw_rise", "jw_cross", "jw_thrust"], cyc = [];
    for (const sh of shapes) for (const pl of pals) cyc.push(sh + "@" + pl);
    const finalFx = pals.includes("w") && pals.includes("r") ? "jw_final@x" : "jw_final@" + pals[pals.length - 1];
    const blitzed = (sk) => (fast && sk.type === "shadowwarp" ? Object.assign({}, sk, { name: "วาร์ป Blitz", blitz: true, anyFoe: true, farRange: 90, cooldown: 2.4, initialCooldown: 1.2, duration: 0.45, fireDelay: 0.1, phase: 0.25 }) : sk);
    const set = open.map(blitzed).map((sk) => (sk.type === "slash" && sk.combo ? Object.assign({}, sk, { combo: Object.assign({}, sk.combo, { fxCycle: cyc, finalFx }) }) : sk));
    f.skills = [basic].concat(set);
    f.cds = f.skills.map((sk, i) => (old[sk.name] !== undefined ? old[sk.name] : sk.initialCooldown !== undefined ? Math.min(sk.initialCooldown, 1.5 + i * 0.5) : 1 + i * 0.5));
  }

  // Bloodlust: ศัตรูที่ไม่ใช่บอสในระยะ (และยังไม่ติด)
  _bloodTargets(f, sk) {
    return this._foes(f).filter((g) => !g.def.boss && !(g.bloodT > 0) && Math.hypot(g.x - f.x, g.y - f.y) - g.r <= (sk.range || 460));
  }

  // ลดสถานะ: ดาเมจที่ทำ (_out) / ความเร็วเดิน / ความเร็วคูลดาวน์ (= ตีถี่) คูณ mult (0.5 = ลด 50%)
  _bloodlust(f, sk) {
    const hit = this._bloodTargets(f, sk);
    for (const g of hit) { g.bloodT = sk.debuffDur || 8; g.bloodMult = sk.mult !== undefined ? sk.mult : 0.5; }
    this.events.push({ type: "bloodlust", x: f.x, y: f.y, range: sk.range || 460, n: hit.length, owner: f });
  }

  // หายตัว: ศัตรูล็อกเป้า Jin-Woo ไม่ได้ (_target ข้ามตัวที่ vanishT > 0) วิ่งเร็วขึ้น
  _vanish(f, sk) {
    f.vanishT = sk.vanishDur || 3;
    f.vanishSpeed = sk.speedMult || 1.4;
    f.ambushMult = sk.ambushMult || 1.6;
    f.ambushDur = sk.ambushDur || 2.5;
    this.events.push({ type: "vanish", x: f.x, y: f.y, owner: f });
  }

  // โจมตีระหว่างหายตัว = โผล่ตัว + ซุ่มโจมตี (ดาเมจ x ambushMult ช่วง ambushDur วินาที)
  _vanishBreak(f) {
    f.vanishT = 0;
    f.ambushT = f.ambushDur || 2.5;
    this.events.push({ type: "vanishBreak", x: f.x, y: f.y, owner: f });
  }

  // ---------- วิญญาณ + Arise (ดึงวิญญาณ) ----------
  _dropSoul(g, v) {
    if (v.minion || v.ally || v.shadowSoldier || v.def.decoy) return; // สมุน/พันธมิตร/ภาพลวง ไม่ทิ้งวิญญาณ
    this.souls.push({ x: v.x, y: v.y, def: v.def, name: v.def.name, maxHp: v.maxHp, boss: !!v.def.boss, tries: 3, life: 25, t: 0, owner: g, color: v.def.color || "#8a4dff", r: v.r });
    if (this.souls.length > 24) this.souls.shift();
    this.events.push({ type: "soulDrop", x: v.x, y: v.y, color: v.def.color || "#8a4dff" });
  }

  // โอกาสดึงสำเร็จต่อครั้ง: ยิ่งศัตรูอ่อนแอ (เลือดสูงสุดน้อยเทียบกับ Jin-Woo) ยิ่งสูง
  _soulChance(f, so) {
    const p = Math.max(0.05, Math.min(0.92, 1 - so.maxHp / (f.maxHp * 1.1)));
    return so.boss ? p * 0.5 : p;
  }

  _shadowCount(f) { return this.fighters.filter((g) => g.shadowSoldier && !g.elite && g.owner === f && g.hp > 0).length; }
  _eliteAlive(f) { return this.fighters.some((g) => g.elite && g.owner === f && g.hp > 0); }

  // ทหารเงาธรรมดาที่อ่อนแอที่สุด (เลือดสูงสุดน้อยสุด เท่ากันเอาตัวที่เลือดเหลือน้อยกว่า)
  _weakestShadow(f) {
    let w = null;
    for (const g of this.fighters) {
      if (!g.shadowSoldier || g.elite || g.owner !== f || g.hp <= 0) continue;
      if (!w || g.maxHp < w.maxHp || (g.maxHp === w.maxHp && g.hp < w.hp)) w = g;
    }
    return w;
  }

  // วิญญาณที่ใกล้ที่สุดของ f ในระยะ (ยังเหลือโอกาส) ทหารเงาเต็มแล้ว = เอาเฉพาะวิญญาณที่แข็งกว่าตัวอ่อนแอสุด (จะฆ่าตัวนั้นทิ้งแล้วเปลี่ยน)
  _soulFor(f, sk) {
    const full = this._shadowCount(f) >= (sk.max || 29);
    const weak = full ? this._weakestShadow(f) : null;
    // เลือกวิญญาณที่ "เก่งที่สุด" (maxHp สูงสุด) ในระยะก่อน เท่ากันค่อยเอาตัวที่ใกล้กว่า
    let best = null, bd = Infinity;
    const rng = sk.range || 900;
    for (const so of this.souls) {
      if (so.owner !== f || so.tries <= 0) continue;
      if (full && !(weak && so.maxHp > weak.maxHp)) continue;
      const d = Math.hypot(so.x - f.x, so.y - f.y);
      if (d > rng) continue;
      if (!best || so.maxHp > best.maxHp || (so.maxHp === best.maxHp && d < bd)) { bd = d; best = so; }
    }
    return best;
  }

  // Arise ใช้ได้ไหม: เสก Elite (ยังไม่มี Elite + มีศัตรูให้สู้) หรือดึงวิญญาณ (มีวิญญาณ + ศัตรูไม่ประชิด)
  _ariseReady(f, sk) {
    if (!this._eliteAlive(f) && this._foes(f).length) return true;
    return !!this._soulFor(f, sk) && this._nearestFoeDist(f) >= (sk.calmRange || 130);
  }

  // ร่าย Arise (c = สถานะการร่าย): โหมด elite = เสก Elite / โหมด soul = ดึงวิญญาณ 1 ดวง สูงสุด 3 ครั้งต่อดวง ห่างกัน sk.gap วินาที
  _extractRun(f, sk, c) {
    if (c.mode === undefined) {
      c.mode = !this._eliteAlive(f) && this._foes(f).length ? "elite" : "soul";
      c.n = 0;
      if (c.mode === "soul") { c.soul = this._soulFor(f, sk); if (!c.soul) { c.t = sk.duration; return; } }
    }
    if (c.mode === "elite") {
      if (!c.done && c.t >= (sk.fireDelay || 0)) { c.done = true; this._riseElite(f, sk); }
      return;
    }
    const so = c.soul;
    if (!so || c.done || so.tries <= 0 || c.n >= 3) return;
    if (c.t < (sk.fireDelay || 0) + c.n * (sk.gap || 0.45)) return;
    c.n++; so.tries--;
    const ok = this.rng() < this._soulChance(f, so);
    this.events.push({ type: "extractTry", x: so.x, y: so.y, ox: f.x, oy: f.y, n: 3 - so.tries, ok, color: so.color });
    if (ok) { this._riseShadow(f, so, sk); this.souls = this.souls.filter((s) => s !== so); c.done = true; c.t = Math.max(c.t, sk.duration - 0.35); }
    else if (so.tries <= 0) { this.souls = this.souls.filter((s) => s !== so); this.events.push({ type: "soulLost", x: so.x, y: so.y, color: so.color }); c.done = true; c.t = Math.max(c.t, sk.duration - 0.35); }
  }

  // เสก Elite (ทีละตัวเดียว): สุ่ม role จาก sk.elites โผล่ด้านหลัง Jin-Woo เลือดเพิ่มตามเลเวล (+3%/เลเวล สูงสุด 30 เลเวล)
  _riseElite(f, sk) {
    if (typeof makeEnemyDef !== "function") return;
    const lv = f.jwLv === undefined ? Infinity : f.jwLv, pool = (sk.elites || [{ role: "igris", from: 0 }]).filter((e) => lv >= e.from); // Elite ที่เลเวลถึงแล้ว
    if (!pool.length) return;
    const role = pool[Math.floor(this.rng() * pool.length)].role;
    const def = makeEnemyDef("mc_ally", role, 1, false, true);
    const tg = this._target(f);
    const side = tg && tg.x < f.x ? 1 : -1;
    const x = Math.max(def.radius, Math.min(this.w - def.radius, f.x + side * (f.r + def.radius + 14)));
    const y = Math.max(def.radius, Math.min(this.h - def.radius, f.y));
    const g = this._makeFighter(Object.assign({}, def), x, y, side > 0 ? 0 : Math.PI);
    g.team = f.team; g.idx = -1; g.skin = def.skin; g.isEnemy = true;
    g.ally = true; g.minion = true; g.shadowSoldier = true; g.elite = true; g.owner = f; g.life = sk.eliteLife || 180;
    const hpM = 1 + 0.02 * Math.min(f.jwLv || 0, 100); // เลือด Elite +2%/เลเวล (สูงสุด Lv.100)
    g.maxHp = Math.round(g.maxHp * hpM); g.hp = g.maxHp;
    if (tg && tg.team !== f.team) g.focus = { target: tg, t: 6, by: f };
    g.cds = g.cds.map(() => 0.4);
    g.shadowPow = 1 + 0.008 * Math.min(f.jwLv || 0, 150);
    this._eliteWeapon(g, lv);
    this.fighters.push(g);
    this.events.push({ type: "arise", x, y, ox: f.x, oy: f.y, name: def.name, color: def.color, elite: true });
  }

  // Igris: ตั้งแต่ Lv.igrisSwordAt ได้ Demon King's Longsword (ฟันแรงขึ้น x1.6 ไกลขึ้น x1.25 รอยฟันสีม่วงแดง)
  _eliteWeapon(g, lv) {
    const c = g.owner && g.owner.def.jwLevel;
    if (!c || g.def.__key !== "mc_ally_igris" || g.dkSword || lv < c.igrisSwordAt) return;
    g.dkSword = true;
    g.skills = g.skills.map((sk) => (sk.type === "slash" ? Object.assign({}, sk, { name: sk.combo ? "ฟันรัว (Demon King's Longsword)" : "Demon King's Longsword", fx: "jw_slash@d", damage: sk.damage * 1.6, reach: sk.reach * 1.25, combo: sk.combo ? Object.assign({}, sk.combo, { fxCycle: ["jw_cut@d", "jw_cross@d"], finalFx: "jw_thrust@d" }) : sk.combo }) : sk));
  }

  // Monarch's Domain: ทหารเงา/Elite ของ f ในระยะที่ยังไม่ติดบัฟ
  _domainTargets(f, sk) {
    return this.fighters.filter((g) => g.shadowSoldier && g.owner === f && g.hp > 0 && !(g.domainT > 0) && Math.hypot(g.x - f.x, g.y - f.y) <= (sk.range || 520));
  }

  // ทหารเงาในระยะได้พลัง (ดาเมจ + ความถี่โจมตี) x sk.mult ชั่วครู่
  _domain(f, sk) {
    const hit = this._domainTargets(f, sk);
    for (const g of hit) { g.domainT = sk.buffDur || 10; g.domainMult = sk.mult || 1.5; }
    this.events.push({ type: "domain", x: f.x, y: f.y, range: sk.range || 520, n: hit.length, owner: f });
  }

  // วิญญาณกลายเป็นทหารเงา: ร่างเดิมของศัตรู (เลือดเต็ม สกิลเดิม) อยู่ฝั่งเดียวกับ Jin-Woo อยู่ได้ sk.shadowLife วินาที
  // เต็มแล้ว: ฆ่าตัวอ่อนแอสุดทิ้งก่อน
  _riseShadow(f, so, sk) {
    if (this._shadowCount(f) >= (sk.max || 29)) {
      const w = this._weakestShadow(f);
      if (w) { w.hp = 0; this.events.push({ type: "conjure", x: w.x, y: w.y, color: w.def.color, vanish: true }); }
    }
    const base = so.def;
    const def = Object.assign({}, base, { name: "Shadow " + base.name, color: "#6a3ad8", boss: false, finale: null, fleeOnDeath: false, squad: false, pack: 1 });
    const x = Math.max(so.r, Math.min(this.w - so.r, so.x)), y = Math.max(so.r, Math.min(this.h - so.r, so.y));
    const g = this._makeFighter(def, x, y, so.x < f.x ? 0 : Math.PI);
    g.team = f.team; g.idx = -1; g.skin = def.skin; g.isEnemy = true;
    g.ally = true; g.minion = true; g.shadowSoldier = true; g.owner = f; g.life = sk.shadowLife || 90;
    g.cds = g.cds.map(() => 0.5);
    const lvS = f.jwLv || 0; // ทหารเงาแข็งแกร่งขึ้นตามเลเวล: เลือด +1.5%/Lv (สูงสุด Lv.100) ดาเมจ +0.8%/Lv (สูงสุด Lv.150)
    g.maxHp = Math.round(g.maxHp * (1 + 0.015 * Math.min(lvS, 100))); g.hp = g.maxHp; g.shadowPow = 1 + 0.008 * Math.min(lvS, 150);
    this.fighters.push(g);
    this.events.push({ type: "shadowRise", x, y, ox: f.x, oy: f.y, name: def.name });
  }

  // วิญญาณจางหายตามเวลา
  _tickSouls(dt) {
    if (!this.souls.length) return;
    for (const so of this.souls) so.t += dt;
    this.souls = this.souls.filter((so) => so.t < so.life && so.owner.hp > 0);
  }

  // victim ตาย: Jin-Woo ที่อยู่คนละทีมกับเหยื่อได้เลเวล ถ้าเขาเป็นคนฆ่า (ใช้สกิลภายใน 3 วิ) หรือสู้คนเดียว (Igris ฆ่าก็นับ)
  _jwLevelUp(victim) {
    if (!this.wave || victim.def.decoy) return;
    for (const g of this.fighters) {
      const c = g.def.jwLevel;
      if (!c || g.hp <= 0 || g.team === victim.team || g === victim) continue;
      const solo = !this.fighters.some((o) => o !== g && o.team === g.team && !o.ally && o.hp > 0);
      const mine = g.lastSkillAt !== undefined && this.time - g.lastSkillAt <= 3;
      if (!solo && !mine) continue;
      g.jwLv = (g.jwLv || 0) + 1;
      this._dropSoul(g, victim); // ทิ้งวิญญาณศัตรูไว้ให้ Arise
      const eff = this._jwEff(g.jwLv, c);
      const base = g.def.__base ? g.def.__base.hp : g.def.hp;
      const newMax = Math.round(base + c.hp * eff);
      const gain = newMax - g.maxHp;
      g.maxHp = newMax;
      g.hp = Math.min(newMax, g.hp + Math.max(0, gain) + c.heal); // เพิ่มเลือดสูงสุด + ฟื้นเลือดเล็กน้อยทุกครั้งที่อัพ
      const wnew = c.weapons.find((w) => w.from === g.jwLv && w.from > 0); // เลเวลนี้เปลี่ยนอาวุธ
      const ariseSk = skillsOf(g.def).find((sk) => sk.type === "extract");
      const eliteNew = ariseSk && ariseSk.elites && typeof makeEnemyDef === "function" ? ariseSk.elites.filter((e) => e.from === g.jwLv).map((e) => makeEnemyDef("mc_ally", e.role, 1, false, true).name) : [];
      if (g.jwLv === c.igrisSwordAt) for (const e of this.fighters) if (e.elite && e.owner === g) this._eliteWeapon(e, g.jwLv); // Igris ที่เสกไว้อัปเกรดดาบทันที
      this.events.push({ type: "jwLevel", x: g.x, y: g.y, lv: g.jwLv, who: g, weapon: wnew ? wnew.name : null, pals: wnew ? wnew.pals : null, eliteNew, blitz: g.jwLv === c.blitzAt, replaced: Object.keys(c.lock).filter((n) => c.lock[n] === g.jwLv), unlocked: skillsOf(g.def).filter((sk) => sk.name !== "ฟันธรรมดา" && c.unlock[sk.name] === g.jwLv).map((sk) => sk.name) });
    }
  }

  // ---------- Dragon's Fear: ศัตรูที่ไม่ใช่บอสในระยะกลัวจนตัวแข็ง (สตั้น) ----------
  _fearTargets(f, sk) {
    return this._foes(f).filter((g) => !g.def.boss && g.hp > 0 && Math.hypot(g.x - f.x, g.y - f.y) - g.r <= (sk.range || 520));
  }
  _dragonFear(f, sk) {
    const hit = this._fearTargets(f, sk);
    for (const g of hit) g.stun = Math.max(g.stun || 0, sk.stunDur || 2.2);
    this.events.push({ type: "dragonFear", x: f.x, y: f.y, range: sk.range || 520, n: hit.length, owner: f });
  }

  // ---------- Elite ทำท่าตามจังหวะ Jin-Woo (ซิงก์) ----------
  // Blitz -> Beru วาร์ปตาม / ฟันรัว -> Igris ฟันรัวตาม / Ruler's Authority หรือ Dragon's Fear -> Tank คำรามสะเทือน + Tusk ยิงลูกไฟรัว
  _eliteSync(f, sk) {
    const tg = this._target(f);
    for (const g of this.fighters) {
      if (!g.elite || g.owner !== f || g.hp <= 0) continue;
      const key = g.def.__key, soon = (pred) => { for (let i = 0; i < g.skills.length; i++) if (pred(g.skills[i])) g.cds[i] = Math.min(g.cds[i], 0.15); };
      if (tg && tg.team !== f.team && (!g.focus || g.focus.target !== tg)) g.focus = { target: tg, t: 4, by: f };
      if (key === "mc_ally_beru" && sk.type === "shadowwarp") soon((s) => s.type === "shadowwarp");
      else if (key === "mc_ally_igris" && sk.type === "slash" && sk.combo) soon((s) => s.type === "slash" && s.combo);
      else if (key === "mc_ally_tank" && (sk.type === "telekinesis" || sk.type === "dragonfear")) soon((s) => s.type === "shockwave");
      else if (key === "mc_ally_tusk" && (sk.type === "telekinesis" || sk.type === "dragonfear")) soon((s) => s.type === "projectile" && s.count > 1);
    }
  }

  // ---------- Shadow Exchange: สลับที่กับทหารเงา ----------
  _swapPick(f, enemy, sk) {
    if (!enemy || enemy.hp <= 0) return null;
    const dme = Math.hypot(f.x - enemy.x, f.y - enemy.y);
    let best = null, bd = Infinity;
    for (const g of this.fighters) {
      if (g.hp <= 0 || !g.shadowSoldier || g.owner !== f) continue;
      const d = Math.hypot(g.x - enemy.x, g.y - enemy.y);
      if (d < bd) { bd = d; best = g; }
    }
    return best && bd <= dme - (sk.minGain || 120) ? best : null;
  }

  _shadowSwap(f, enemy, sk) {
    const s = this._swapPick(f, enemy, sk);
    if (!s) return;
    const ox = f.x, oy = f.y;
    f.x = s.x; f.y = s.y; s.x = ox; s.y = oy;
    f.phaseT = Math.max(f.phaseT || 0, sk.phase || 0.3);
    f.knockX = 0; f.knockY = 0; s.knockX = 0; s.knockY = 0;
    for (let i = 0; i < f.skills.length; i++) if (f.skills[i].type === "slash" && f.skills[i].combo) f.cds[i] = Math.min(f.cds[i], 0.1); // ฟันรัวต่อทันที
    this.events.push({ type: "shadowWarp", x: ox, y: oy, tx: f.x, ty: f.y, blitz: true, owner: f });
    this.events.push({ type: "jwSwap", x: ox, y: oy, tx: f.x, ty: f.y, owner: f });
  }

  // ---------- Ruler's Authority (Telekinesis ของ Jin-Woo) ----------
  // จับศัตรู 1 ตัว (ไม่จับตัวที่ถูกจับอยู่แล้ว) -> สุ่ม "กด" (ตรึงอยู่กับที่ สตั้น + ดาเมจต่อเนื่อง) หรือ "โยน" (ลอยขึ้นแล้วพุ่งออกไปชนกำแพง/ศัตรูอื่น)
  // บอส: กดได้อย่างเดียว และเวลาสั้นลง. Jin-Woo สตั้น/ตาย = ปล่อยเป้า
  _teleTarget(f, sk, enemy) {
    const ok = (g) => g && g.hp > 0 && g.team !== f.team && g !== this.eraser && !g.escaped && !(g.tkBy && g.tkBy !== f && g.tkBy.hp > 0) && Math.hypot(g.x - f.x, g.y - f.y) <= (sk.maxRange || 520);
    if (ok(enemy)) return enemy;
    let best = null, bd = Infinity;
    for (const g of this._foes(f)) { if (!ok(g)) continue; const d = Math.hypot(g.x - f.x, g.y - f.y); if (d < bd) { bd = d; best = g; } }
    return best;
  }

  _teleRun(f, enemy, sk, c, dt) {
    const rel = () => { if (c.target) c.target.tkBy = null; c.t = Math.max(c.t, sk.duration); c.target = null; };
    if (!c.target) {
      if (c.fired || c.t < (sk.fireDelay || 0)) return;
      c.fired = true;
      const t = this._teleTarget(f, sk, enemy);
      if (!t) { c.t = sk.duration; return; }
      c.target = t; t.tkBy = f;
      c.boss = !!(t.def && t.def.boss);
      c.mode = !c.boss && this.rng() < (sk.throwChance || 0.5) ? "throw" : "pin";
      c.ph = 0; c.pt = 0; c.tick = 0; c.cx = t.x; c.cy = t.y; c.hit = [];
      t.cast = null; t.frame = "idle";
      this.events.push({ type: "tkGrab", x: t.x, y: t.y, fx: f.x, fy: f.y, mode: c.mode });
    }
    const t = c.target;
    if (!t) return;
    if (t.hp <= 0 || f.hp <= 0 || f.stun > 0) { rel(); return; }
    t.stun = Math.max(t.stun, 0.2);
    const hold = () => { // ตรึงเป้าไว้ที่จุดเดียว (ไม่แตะ vx/vy ตรงๆ เหมือน _psychicRun)
      let kx = (c.cx - t.x) * 9, ky = (c.cy - t.y) * 9; const m = Math.hypot(kx, ky);
      if (m > 900) { kx *= 900 / m; ky *= 900 / m; }
      t.knockX = kx - t.vx; t.knockY = ky - t.vy;
    };
    c.pt += dt;
    if (c.mode === "pin") {
      hold();
      c.tick += dt;
      while (c.tick >= 0.4) { c.tick -= 0.4; this._damage(t, this._out(f, (sk.pinDps || 6) * 0.4), t.x, t.y, false); if (t.hp <= 0) { this._noteKill(f); rel(); return; } }
      if (c.pt >= (c.boss ? (sk.bossPinTime || 1.3) : (sk.pinTime || 2.4))) rel();
      return;
    }
    if (c.ph === 0) { // ลอยค้าง แล้วเล็งทิศโยน (จากตัว Jin-Woo ผ่านเป้าออกไป)
      hold();
      if (c.pt >= (sk.liftTime || 0.55)) {
        c.ph = 1; c.pt = 0;
        const d = Math.hypot(t.x - f.x, t.y - f.y) || 1;
        c.sx = (t.x - f.x) / d; c.sy = (t.y - f.y) / d;
        this.events.push({ type: "psyWind", x: t.x, y: t.y, dx: c.sx, dy: c.sy });
      }
      return;
    }
    const sp = sk.throwSpeed || 1500;
    t.knockX = c.sx * sp - t.vx; t.knockY = c.sy * sp - t.vy;
    for (const g of this._foes(f)) { // ชนศัตรูอื่นระหว่างทาง
      if (g === t || g.hp <= 0 || c.hit.includes(g)) continue;
      if (Math.hypot(g.x - t.x, g.y - t.y) > g.r + t.r) continue;
      c.hit.push(g);
      this._damage(g, this._out(f, sk.hitDamage || 9), g.x, g.y, true);
      g.knockX = c.sx * 500; g.knockY = c.sy * 500;
      if (g.hp <= 0) this._noteKill(f);
    }
    const hitWall = (this.map && this._pointInWall(t.x, t.y, t.r + 4)) || Math.min(t.x, this.w - t.x, t.y, this.h - t.y) <= t.r + 4;
    if (hitWall) {
      this._damage(t, this._out(f, sk.throwDamage || 20), t.x + c.sx * t.r, t.y + c.sy * t.r, true);
      t.stun = Math.max(t.stun, sk.throwStun || 1.0);
      t.knockX = -c.sx * 260; t.knockY = -c.sy * 260;
      this.events.push({ type: "tkSlam", x: t.x + c.sx * t.r, y: t.y + c.sy * t.r, dx: c.sx, dy: c.sy });
      if (t.hp <= 0) this._noteKill(f);
      rel();
    } else if (c.pt > 0.9) rel();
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
    this.events.push({ type: "explosion", x: p.x, y: p.y, r: p.blastR, blue: p.r > 20 || !!p.blue, fw: !!p.blue && p.r <= 20 }); // fw = ธนูพลุของ Illusioner (ใช้เล่นเสียง)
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
    if (f.def.damageReduce && amount > 0) amount *= 1 - f.def.damageReduce; // พาสซีฟลดดาเมจเลือดทุกชนิด (Knight) ดาเมจจิตใจเข้าทาง _addMind ไม่ผ่านตรงนี้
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
      f.totemUsed = (f.totemUsed || 0) + 1;
      f.hp = Math.round(f.maxHp * 0.5);
      f.stun = 0; f.poisonT = 0; f.bleedT = 0; f.totemT = 1.2; f.hitFlash = 0.3;
      this.events.push({ type: "totemPop", x: f.x, y: f.y, who: f });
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
      this._jwLevelUp(f);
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
      this.souls = [];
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
});
