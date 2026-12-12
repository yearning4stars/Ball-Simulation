// battle-waves.js — โหมดคลื่น + อัพเกรดหลังคลื่น
// ส่วนหนึ่งของ class Battle (แยกมาจาก battle.js เดิม) ต่อเมธอดเข้า Battle.prototype ผ่าน mixin()
// ต้องโหลดหลัง battle.js
mixin(Battle, class {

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
    for (const f of this.fighters) { // พันธมิตรตาย: ต้องรออีก 3 คลื่นถึงจะกลับมา
      if (!f.ally || f.arise || f.shadowSoldier || f.hp > 0 || f.respawnQueued) continue; // อัศวินเงา (arise) ไม่กลับมาเกิดเอง ต้องเรียกใหม่
      f.respawnQueued = true;
      const role = String((f.def && f.def.__key) || "").replace("mc_ally_", "");
      (W.allyBack = W.allyBack || []).push({ role, at: W.n + ALLY_RESPAWN_WAVES });
      this.events.push({ type: "allyDown", x: f.x, y: f.y, name: f.def.name, at: W.n + ALLY_RESPAWN_WAVES });
    }
    if (W.beacon && W.beaconPos) { // Beacon กลางแมพ: ยิ่งอยู่ใกล้ยิ่งฟื้นเลือดเร็ว (3%/วิ ที่ตัวบีคอน ลดเป็น 0 ที่ขอบวง)
      for (const f of this.fighters) {
        if (f.team !== 0 || f.ally || f.hp <= 0) continue;
        const s = Math.max(0, 1 - Math.hypot(f.x - W.beaconPos.x, f.y - W.beaconPos.y) / W.beaconRange);
        f.beaconS = s; // ความแรงบัฟตอนนี้ 0-1 (ไว้วาดเส้นเชื่อม/ประกาย)
        if (s > 0) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.03 * W.beacon * s * dt);
      }
    }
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
    const pool = ["golem", "wolves", "bees", "revive", "totem", "apple", "beacon"].filter((id) => id !== "revive" || heroes.some((f) => f.hp <= 0));
    // สุ่มแบบถ่วงน้ำหนักตามระดับ (Common ออกบ่อย Legendary ออกยาก) ไม่ซ้ำกัน 3 อย่าง; เล่นลึกขึ้นของดีออกง่ายขึ้น (ดู UPGRADE_TIERS ใน waves.js)
    const wt = (id) => { const t = UPGRADE_TIERS[UPGRADES[id].tier] || UPGRADE_TIERS.common; return t.w + t.grow * W.n; };
    const offer = [];
    while (offer.length < 3 && pool.length) {
      let r = this.rng() * pool.reduce((a, id) => a + wt(id), 0), k = 0;
      for (; k < pool.length - 1; k++) { r -= wt(pool[k]); if (r <= 0) break; }
      offer.push(pool.splice(k, 1)[0]);
    }
    W.offer = offer;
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
    } else if (id === "apple") { // Enchanted Golden Apple: เลือดสูงสุด +50% ฟื้นเลือด + ชุบเพื่อนที่ตายเต็มเลือด
      for (const f of heroes) {
        if (f.hp <= 0) { this._revive(f, 1, cx, cy); }
        const gain = Math.round(f.maxHp * 0.5);
        f.maxHp += gain; f.hp = f.maxHp;
      }
      this.events.push({ type: "appleGrant", list: heroes.map((f) => ({ x: f.x, y: f.y })) });
    } else if (id === "beacon") {
      const W = this.wave;
      W.beacon = (W.beacon || 0) + 1;
      if (!W.beaconPos) { // วางกลางแมพครั้งแรก (เลือกซ้ำ = ตัวเดิมแรงขึ้น) ถ้าตรงกับกำแพงให้ขยับหาที่โล่งใกล้ๆ
        const mw = this.map ? this.map.w : this.w, mh = this.map ? this.map.h : this.h;
        W.beaconPos = { x: mw / 2, y: mh / 2 };
        W.beaconRange = Math.max(450, 0.35 * Math.min(mw, mh));
        if (this.map && this.map.walls) {
          search: for (let r = 0; r <= 420; r += 30) for (let k = 0; k < (r ? 12 : 1); k++) {
            const a = (k / 12) * Math.PI * 2, x = mw / 2 + Math.cos(a) * r, y = mh / 2 + Math.sin(a) * r;
            if (!this._pointInWall(x, y, 50)) { W.beaconPos = { x, y }; break search; }
          }
        }
      }
      this.events.push({ type: "beaconPlace", x: W.beaconPos.x, y: W.beaconPos.y, range: W.beaconRange, n: W.beacon });
    } else if (id === "totem") {
      for (const f of heroes) { f.totems = (f.totems || 0) + 1; f.totemGot = (f.totemGot || 0) + 1; } // คนละ 1 ครั้ง (เลือกซ้ำ = เพิ่มอีก 1 รอบ) ตัวที่ถูกชุบทีหลังก็ได้
      this.events.push({ type: "totemGrant", list: alive.map((f) => ({ x: f.x, y: f.y })) });
    }
  }

  // เริ่มคลื่นใหม่: พันธมิตรที่ตายไปแล้วจะกลับมาเกิดใหม่ "อีก 3 คลื่นถัดไป" นับจากคลื่นที่ตาย (ตายคลื่น 5 -> กลับมาตอนเริ่มคลื่น 8)
  // รายการรอเกิดอยู่ใน W.allyBack = [{ role, at }] (ถูกใส่ใน _tickSurvival ตอนจับได้ว่าพันธมิตรตาย)
  _refillAllies() {
    const W = this.wave;
    if (!W || !W.allyBack || !W.allyBack.length) return;
    const alive = this.fighters.filter((f) => f.team === 0 && !f.ally && f.hp > 0);
    if (!alive.length) return;
    const cx = alive.reduce((s, f) => s + f.x, 0) / alive.length, cy = alive.reduce((s, f) => s + f.y, 0) / alive.length;
    const due = W.allyBack.filter((q) => q.at <= W.n);
    W.allyBack = W.allyBack.filter((q) => q.at > W.n);
    for (const q of due) this._spawnAllies(q.role, 1, cx, cy);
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
});
