// battle-movement-map.js — เตะหลอก / เคลื่อนที่ / แผนที่ใหญ่ / บาสเกตบอล
// ส่วนหนึ่งของ class Battle (แยกมาจาก battle.js เดิม) ต่อเมธอดเข้า Battle.prototype ผ่าน mixin()
// ต้องโหลดหลัง battle.js
mixin(Battle, class {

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
    const target = f.def.speed * (f.def.strongest ? f.def.strongest.speedMult : 1) * (dashing ? f.dashMult : 1) * (f.stun > 0 ? 0.25 : 1) * (f.slowT > 0 ? f.slowMult : 1) * (f.boostT > 0 ? 1.5 : 1) * (f.enchantT > 0 && f.enchant ? f.enchant.speed : 1) * (f.reinforce ? 1.12 : 1) * (f.bloodT > 0 ? f.bloodMult : 1) * (f.vanishT > 0 ? f.vanishSpeed : 1) * (f.jwSpeed || 1) * (f.rageT > 0 ? f.rageSpeed || 1 : 1) * this._moveFatigue(f);
    if (f.def.avoidWalls && !dashing && !this.map) { // ไม่เดินเลียบ/ติดกำแพง: ค่อยๆ เบนทิศเดินออกจากกำแพงที่ใกล้ (Hiori/Isagi) ตอนไม่ได้พุ่งไปเตะบอล
      const M = 150;
      const px = Math.max(0, 1 - (f.x - f.r) / M) - Math.max(0, 1 - (this.w - f.x - f.r) / M);
      const py = Math.max(0, 1 - (f.y - f.r) / M) - Math.max(0, 1 - (this.h - f.y - f.r) / M);
      if (px || py) {
        const c0 = Math.hypot(f.vx, f.vy) || 1, k = Math.min(1, dt * 4);
        f.vx = (f.vx / c0 + px * k * 2.2) * c0;
        f.vy = (f.vy / c0 + py * k * 2.2) * c0;
      }
    }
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
    if (!c || c.sk.type !== "dash" || c.hit || c.winding) return; // ช่วงง้างดาบ (winding) ยังไม่นับว่าแทง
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
    if (dsk.dashFx === "knight") { // แทงปักค้างไว้: ไม่เด้งออกจากศัตรู (ยกเลิกแรงเด้งจากการชน) ยืนนิ่งท่าแทงสั้นๆ แล้วค่อยจบท่า
      c.stab = true;
      if (dsk.hitFrame) attacker.frame = dsk.hitFrame; // แทงโดนแล้วเปลี่ยนเป็นท่าฟัน
      c.t = dsk.duration - (dsk.stabHold || 0.35); // ปักค้างเต็มเวลา stabHold เสมอ
      attacker.vx = 0; attacker.vy = 0;
    }
    if (dsk.dashFx === "knight") this.events.push({ type: "knightPierce", x: attacker.x + nx * attacker.r, y: attacker.y + ny * attacker.r, ang: Math.atan2(ny, nx) });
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
});
