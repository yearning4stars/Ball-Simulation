// battle-teamwork.js — ปฏิกิริยาเคมี / แนวรบ Illager / กองโจมตี
// ส่วนหนึ่งของ class Battle (แยกมาจาก battle.js เดิม) ต่อเมธอดเข้า Battle.prototype ผ่าน mixin()
// ต้องโหลดหลัง battle.js
mixin(Battle, class {

  // ---------- ปฏิกิริยาเคมี (def.teamwork): เพื่อนร่วมทีมสื่อสารแผน + เตือนหลบท่าศัตรู + สะสม chem เพิ่มดาเมจ ----------
  _say(f, text, kind) {
    this.events.push({ type: "say", who: f, x: f.x, y: f.y, text, kind: kind || "plan" }); // who = คนพูด (ใช้เล่นเสียง Pillager ตอนสื่อสารกัน)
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
        const m = f.r + 110; // จุดรับบอลต้องห่างกำแพง (เดิมชิดกำแพงได้)
        if (px < m || py < m || px > this.w - m || py > this.h - m) continue;
        let sc = -Math.hypot(px - f.x, py - f.y) * 0.4 - Math.hypot(px - this.w / 2, py - this.h / 2) * 0.15;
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

  // จุดถอยห่างศัตรู: ทิศตรงข้ามศัตรู ผสมแรงผลักจากกำแพงและดึงเข้ากลางสนาม ไม่ให้ติดมุม/ชิดกำแพง
  _retreatPoint(f, foe) {
    let dx = f.x - foe.x, dy = f.y - foe.y;
    const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    const M = 160; // เริ่มผลักเมื่อห่างกำแพงน้อยกว่านี้
    const px = Math.max(0, 1 - f.x / M) - Math.max(0, 1 - (this.w - f.x) / M);
    const py = Math.max(0, 1 - f.y / M) - Math.max(0, 1 - (this.h - f.y) / M);
    dx += px * 2.2; dy += py * 2.2;
    const cx = this.w / 2 - f.x, cy = this.h / 2 - f.y, cl = Math.hypot(cx, cy) || 1;
    const edge = Math.max(Math.abs(px), Math.abs(py));
    dx += (cx / cl) * edge * 1.2; dy += (cy / cl) * edge * 1.2; // ติดกำแพงมาก = ดึงเข้ากลาง (ไม่ใช่วิ่งชนกำแพงต่อ)
    return { x: f.x + dx * 200, y: f.y + dy * 200 };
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
        if (near) this._steer(f, this._retreatPoint(f, near), 8 * dt); // ถอยห่างจากศัตรู (ไม่ถอยจนติดกำแพง)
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
});
