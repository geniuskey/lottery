// All distances are in arena units. One step is 1/60 s, independent of the display.
// Everything random comes from the generator passed in, and everything below works on
// seats handed out by one shuffle, so names and input order never matter.
class DevilBattle {
  static bounds = { x: 35, y: 284, w: 1130, h: 476 };
  // The hall is paved with big slabs. They are what breaks away into the lava.
  static grid = { cols: 10, rows: 5, w: 113, h: 95.2 };
  static pillars = [
    { x: 318, y: 620 },
    { x: 882, y: 620 },
  ];

  constructor(names, hp, goal, random) {
    this.goal = goal;
    this.earliest = names.length > goal + 1 ? 20 : 25; // No duel before the evening has begun.
    this.keep = goal + 1; // Two wizards duel for the last place.
    this.random = random;
    this.tick = 0;
    this.real = 0;
    this.slow = 0;
    this.pace = 1;
    this.round = 0;
    this.pattern = 0;
    this.bag = [];
    this.out = [];
    this.events = [];
    this.skulls = [];
    this.safe = null;
    this.duel = null;
    this.half = null;
    this.lastOut = -999;
    this.phase = 1;
    this.main = 22 + hp * 0.8 - Math.max(0, Math.min(7.5, (names.length - 6) * 0.9));
    this.tiles = Array.from({ length: 50 }, () => ({ warn: 0, gone: 0 }));
    this.boss = {
      x: 600,
      y: 522,
      radius: 49,
      state: 'IDLE',
      stateTimer: 60,
      shake: 0,
      attack: 'dash',
      dashAngle: 0,
    };
    // The story of a match. Each scene waits until the devil has finished his attack.
    this.scenes = [
      { at: 8.4 + random() * 0.9, type: 'crumble', ring: 0.5 },
      { at: 10.6 + random(), type: 'curse' },
      { at: 17.2 + random() * 0.8, type: 'crumble', ring: 1 },
      { at: 18.6 + random(), type: 'hellfire' },
    ];
    const slots = names.map((_, i) => i);
    this.players = names.map((name, i) => {
      const slot = slots.splice(Math.floor(random() * slots.length), 1)[0];
      // Start in two flanking rows, then fill the back and front of the hall.
      const side = slot % 2 ? 1 : -1;
      const row = Math.floor(slot / 2);
      const count = Math.ceil((names.length - (slot % 2)) / 2);
      let x, y;
      if (names.length <= 8) {
        const t = count === 1 ? 0.5 : row / (count - 1);
        x = 600 + side * (305 + 142 * Math.sin(t * Math.PI));
        y = 349 + t * 344;
      } else {
        const rows = Math.min(5, Math.ceil(count / 2) + 1);
        const cols = Math.ceil(count / rows);
        x = 600 + side * (510 - (row % cols) * (420 / cols));
        y = 330 + Math.floor(row / cols) * (388 / Math.max(1, Math.ceil(count / cols) - 1));
      }
      return {
        name,
        ticket: i + 1,
        alive: true,
        hp,
        maxHp: hp,
        radius: names.length > 32 ? 24 : names.length > 12 ? 32 : 46,
        x,
        y,
        slot,
        vx: 0,
        vy: 0,
        z: 0,
        hitFlash: 0,
        jump: 0,
        roll: 0,
        state: 'run',
        t: 0,
        flight: null,
        shield: 1,
        bubble: 0,
        burn: 0,
        cast: 0,
        swapAt: 0,
        blinkAt: 0,
        wander: 0,
        wanderTimer: 0,
        lastHit: 0,
        swaps: 0,
        blocks: 0,
        passes: 0,
      };
    });
    this.field = this.players.slice().sort((a, b) => a.slot - b.slot);
    for (const p of this.field) p.wander = random() * Math.PI * 2;
  }

  get time() {
    return this.tick / 60;
  }
  get tempo() {
    return this.slow ? this.pace : 1;
  }
  get alive() {
    return this.field.filter((p) => p.alive);
  }
  get left() {
    return this.players.length - this.out.length;
  }
  get done() {
    return this.left <= this.goal;
  }
  emit(type, more) {
    this.events.push({ type, ...more });
  }
  // Slow motion belongs to the match, so a replay slows down in the same places.
  slowdown(ticks, pace) {
    this.slow = ticks;
    this.pace = pace;
  }
  leaders() {
    return this.alive.sort((a, b) => b.hp - a.hp || a.slot - b.slot);
  }

  // How far the devil is behind schedule, in lives. He counts hearts, not whose they are.
  pressure() {
    const max = this.players[0].maxHp,
      count = this.players.length;
    let hearts = 0;
    for (const p of this.field) hearts += p.hp;
    const u = Math.max(0, Math.min(1, (this.time - 3) / (this.main - 6)));
    const want = max * (count + (this.keep * 0.45 - count) * u ** 0.75);
    const late = Math.max(0, this.time - this.main + 1) * 0.3;
    return Math.max(-1, Math.min(1.5, (hearts - want) / max / Math.max(1, count * 0.05))) + Math.min(2, late);
  }

  // ----------------------------------------------------------------- the floor
  tileAt(x, y) {
    const { cols, rows, w, h } = DevilBattle.grid,
      b = DevilBattle.bounds;
    const c = Math.max(0, Math.min(cols - 1, Math.floor((x - b.x) / w)));
    const r = Math.max(0, Math.min(rows - 1, Math.floor((y - b.y) / h)));
    return r * cols + c;
  }
  tileSpot(i) {
    const { cols, w, h } = DevilBattle.grid,
      b = DevilBattle.bounds;
    return { x: b.x + ((i % cols) + 0.5) * w, y: b.y + (Math.floor(i / cols) + 0.5) * h };
  }
  firm(x, y) {
    const t = this.tiles[this.tileAt(x, y)];
    return !t.gone;
  }
  nearestFirm(x, y, calm = true) {
    let best = null,
      low = Infinity;
    this.tiles.forEach((t, i) => {
      if (t.gone || (calm && t.warn)) return;
      const s = this.tileSpot(i);
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < low) {
        low = d;
        best = s;
      }
    });
    return best || (calm ? this.nearestFirm(x, y, false) : { x: 600, y: 522 });
  }
  crumble(share) {
    // Only the outer ring goes: corners first, then whatever the dice pick.
    const { cols, rows } = DevilBattle.grid;
    const ring = [];
    this.tiles.forEach((t, i) => {
      const c = i % cols,
        r = Math.floor(i / cols);
      if (t.gone || t.warn) return;
      const edgeX = c === 0 || c === cols - 1,
        edgeY = r === 0 || r === rows - 1;
      if (edgeX || edgeY) ring.push({ t, i, rank: (edgeX && edgeY ? 0 : 1) + this.random() });
    });
    ring.sort((a, b) => a.rank - b.rank);
    const n = Math.round(ring.length * share);
    const lead = this.left > 14 ? 105 : 72;
    ring.slice(0, n).forEach(({ t }, k) => (t.warn = lead + Math.floor((k * 60) / Math.max(1, n))));
    this.phase++;
    this.emit('crumble', { phase: this.phase });
  }
  stepTiles() {
    this.tiles.forEach((t, i) => {
      if (t.gone) t.gone++;
      if (!t.warn || --t.warn) return;
      t.gone = 1;
      this.emit('fall', { tile: i, ...this.tileSpot(i) });
    });
  }

  // --------------------------------------------------------------- the attacks
  chosen(alive) {
    // Strong souls taste better: whoever has the most hearts is looked at first.
    let sum = 0;
    const weight = (p) => 1 + (1.6 * p.hp) / p.maxHp;
    for (const p of alive) sum += weight(p);
    let r = this.random() * sum;
    for (const p of alive) if ((r -= weight(p)) <= 0) return p;
    return alive.at(-1);
  }
  prepare(alive, rebound = false) {
    const d = this.boss;
    const speed = Math.max(0, Math.min(1, (this.time - 9) / 18));
    const push = this.pressure();
    d.final = this.time >= this.main + 8;
    d.rebound = rebound && !d.final;
    if (d.final) d.attack = 'wave';
    else if (d.rebound) d.attack = 'dash';
    else {
      if (!this.bag.length) {
        // Every attack comes once before any of them comes again.
        this.bag = ['dash', 'fire', 'wave', 'bolts'];
        for (let i = 3; i > 0; i--) {
          const j = Math.floor(this.random() * (i + 1));
          [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
        }
        if (this.bag.at(-1) === d.attack) this.bag.reverse();
      }
      d.attack = this.bag.pop();
      this.pattern++;
    }
    this.round++;
    const ground = alive.filter((p) => p.state === 'run');
    d.target = this.chosen(ground.length ? ground : alive);
    d.state = 'AIMING';
    d.stateTimer = d.charge = d.rebound ? 32 : Math.round((d.final ? 34 : 72) - 26 * speed - 8 * Math.max(0, push));
    d.speed = 22 + speed * 10;
    d.zones = [];
    d.wave = 0;
    d.shake = 0;
    // Leave a gap between thunderbolts, always including a lane near the target.
    if (d.attack === 'bolts') {
      const spacing = 244 - 44 * speed;
      for (let i = -6; i <= 6; i++) {
        const x = d.target.x + i * spacing;
        if (x >= -60 && x <= 1260) d.zones.push({ x, radius: 65 + 9 * speed });
      }
    }
    // Sampling without replacement avoids wasted duplicate fire circles.
    if (d.attack === 'fire') {
      const pool = alive.slice();
      const n = Math.min(9, alive.length, Math.max(2, Math.ceil(alive.length * 0.45)));
      for (let i = 0; i < n; i++) {
        const p = this.chosen(pool);
        pool.splice(pool.indexOf(p), 1);
        d.zones.push({ x: p.x, y: p.y, radius: 112 + speed * 30 });
      }
    }
    for (const p of alive) {
      p.dodge = this.random() < (d.final ? (this.left > 12 ? 0.55 : 0) : 1) * Math.max(d.final ? 1 : 0.04, Math.min(0.92, 0.6 - push * 0.3 + (this.time < 6 ? 0.15 : 0)));
      p.reactAt = 11 + Math.floor(this.random() * 9);
      p.jumped = false;
    }
    d.dashAngle = Math.atan2(d.target.y - d.y, d.target.x - d.x);
    this.emit('aim');
  }

  zoneDistance(p, zone) {
    return zone.y === undefined ? Math.abs(p.x - zone.x) : Math.hypot(p.x - zone.x, p.y - zone.y);
  }
  // Is somebody standing where the announced attack will land? Returns the way out.
  danger(p) {
    const d = this.boss;
    if (d.state !== 'AIMING') return null;
    if (d.attack === 'dash') {
      const a = d.dashAngle,
        dx = p.x - d.x,
        dy = p.y - d.y;
      const side = dy * Math.cos(a) - dx * Math.sin(a);
      if (Math.abs(side) < 92 && dx * Math.cos(a) + dy * Math.sin(a) > 0)
        return { angle: a + ((side > 0 ? 1 : -1) * Math.PI) / 2, gap: 110 - Math.abs(side) };
      return null;
    }
    if (d.attack === 'wave') return null;
    let way = null,
      nearest = Infinity;
    for (const z of d.zones) {
      const dist = this.zoneDistance(p, z);
      if (dist <= z.radius + 16 && dist < nearest) {
        nearest = dist;
        way = { angle: Math.atan2(p.y - (z.y ?? p.y), p.x - z.x), gap: z.radius + 40 - dist };
      }
    }
    return way;
  }
  react(p) {
    const way = this.danger(p);
    if (!way) return;
    if (p.dodge) {
      let { angle } = way;
      const tx = p.x + Math.cos(angle) * 150,
        ty = p.y + Math.sin(angle) * 150;
      if (p.blinkAt < this.tick && this.random() < 0.3) return this.blink(p, tx, ty);
      // Never roll into the lava while there is another side to roll to.
      if (!this.inside(tx, ty) || !this.firm(tx, ty)) {
        const bx = p.x - Math.cos(angle) * way.gap * 2.2,
          by = p.y - Math.sin(angle) * way.gap * 2.2;
        if (this.inside(bx, by) && this.firm(bx, by) && p.blinkAt < this.tick) return this.blink(p, bx, by);
      }
      p.roll = 18;
      p.vx = Math.cos(angle) * 14;
      p.vy = Math.sin(angle) * 14;
      return;
    }
    // Too late to run. A quick spell can still make it somebody else's problem.
    if (p.swapAt < this.tick && this.random() < 0.42) {
      const free = this.field.filter(
        (q) => q.alive && q !== p && q.state === 'run' && !this.danger(q) && q.swapAt < this.tick + 200,
      );
      const near = free.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (near) this.swap(p, near);
    }
  }
  inside(x, y) {
    const b = DevilBattle.bounds;
    return x > b.x + 40 && x < b.x + b.w - 40 && y > b.y + 40 && y < b.y + b.h - 40;
  }
  blink(p, x, y) {
    const b = DevilBattle.bounds;
    const to = this.inside(x, y) && this.firm(x, y) ? { x, y } : this.nearestFirm(x, y);
    this.emit('blink', { p, x: p.x, y: p.y });
    p.x = Math.max(b.x + p.radius, Math.min(b.x + b.w - p.radius, to.x));
    p.y = Math.max(b.y + p.radius, Math.min(b.y + b.h - p.radius, to.y));
    p.vx = p.vy = 0;
    p.blinkAt = this.tick + 420;
    p.cast = 16;
  }
  swap(p, q) {
    this.emit('swap', { p, rival: q, x: p.x, y: p.y, x2: q.x, y2: q.y });
    [p.x, q.x] = [q.x, p.x];
    [p.y, q.y] = [q.y, p.y];
    p.vx = p.vy = q.vx = q.vy = 0;
    q.dodge = false;
    q.roll = 0;
    p.swapAt = this.tick + 400;
    q.swapAt = Math.max(q.swapAt, this.tick + 120);
    p.cast = q.cast = 18;
    q.startled = 24;
    p.swaps++;
  }

  // ---------------------------------------------------------------- the wizards
  steer(p, x, y, power) {
    const d = Math.hypot(x, y) || 1;
    p.vx += (x / d) * power;
    p.vy += (y / d) * power;
  }
  move(p) {
    const d = this.boss;
    if (p.hitFlash > 0) p.hitFlash--;
    if (p.roll > 0) p.roll--;
    if (p.jump > 0) p.jump--;
    if (p.bubble > 0) p.bubble--;
    if (p.burn > 0) p.burn--;
    if (p.cast > 0) p.cast--;
    if (p.startled > 0) p.startled--;
    if (p.state === 'toss') return this.fly(p);
    if (--p.wanderTimer <= 0) {
      p.wander = this.random() * Math.PI * 2;
      p.wanderTimer = 22 + this.random() * 38;
      // Steer back into the arena instead of running in place against a wall.
      const rim = this.phase > 1 ? 113 : 0;
      if (p.x < 140 + rim || p.x > 1060 - rim || p.y < 365 + rim * 0.5 || p.y > 680 - rim * 0.5)
        p.wander = Math.atan2(522 - p.y, 600 - p.x) + (this.random() - 0.5) * 1.9;
    }
    if (d.state === 'AIMING' && d.stateTimer === p.reactAt && !p.hitFlash) this.react(p);
    if (p.dodge && !p.jumped && d.state === 'WAVE' && Math.hypot(p.x - d.x, p.y - d.y) - d.wave < 115) {
      p.jumped = true;
      p.jump = 22;
    }
    let drive = 0.29;
    const tile = this.tiles[this.tileAt(p.x, p.y)];
    if (tile.warn && !p.hitFlash && tile.warn < 50 + (p.slot % 5) * 5) {
      // The slab is shaking: off it, now.
      const s = this.nearestFirm(p.x, p.y);
      this.steer(p, s.x - p.x, s.y - p.y, 0.75);
      drive = 0;
    } else if (d.state === 'CURSE' && !p.hitFlash) drive = this.panic(p);
    else if (d.state === 'HELLFIRE' && !p.hitFlash) drive = this.gather(p);
    const friction = p.hitFlash ? 0.86 : p.roll ? 0.94 : 0.9;
    p.vx = p.vx * friction + Math.cos(p.wander) * drive;
    p.vy = p.vy * friction + Math.sin(p.wander) * drive;
    if (!p.roll && !p.hitFlash) this.brake(p);
    p.x += p.vx;
    p.y += p.vy;
  }
  brake(p) {
    // On their own feet nobody walks off the edge. A blow is another matter.
    const reach = 34;
    const ahead = (x, y) => !this.inside(x, y) || this.firm(x, y);
    const sx = Math.sign(p.vx) * reach,
      sy = Math.sign(p.vy) * reach;
    if (!this.firm(p.x, p.y)) return;
    if (!ahead(p.x + sx, p.y)) p.vx *= -0.3;
    if (!ahead(p.x, p.y + sy)) p.vy *= -0.3;
  }
  toss(p, x, y, ticks, high) {
    p.state = 'toss';
    p.flight = { x: p.x, y: p.y, tx: x, ty: y, ticks, high };
    p.t = ticks;
    p.vx = p.vy = p.roll = p.jump = 0;
  }
  fly(p) {
    const f = p.flight;
    const u = 1 - --p.t / f.ticks;
    p.x = f.x + (f.tx - f.x) * u;
    p.y = f.y + (f.ty - f.y) * u;
    p.z = 4 * f.high * u * (1 - u);
    if (p.t > 0) return;
    p.z = 0;
    p.state = this.duel ? 'mark' : 'run';
    this.emit('land', { p });
  }
  lava(p) {
    // Hot feet: a bath in the lava costs a heart and throws the bather back out.
    if (p.state !== 'run' || p.jump || this.firm(p.x, p.y)) return;
    if (this.boss.state === 'DASHING' && p.roll) return;
    const s = this.nearestFirm(p.x, p.y);
    p.burn = 110;
    this.emit('lava', { p, x: p.x, y: p.y });
    this.harm(p, 1, 'lava');
    if (p.alive) this.toss(p, s.x + (600 - s.x) * 0.2 + (this.random() - 0.5) * 50, s.y + (522 - s.y) * 0.3 + (this.random() - 0.5) * 40, 38, 150);
  }

  constrain(p) {
    for (const axis of ['x', 'y']) {
      const bounds = DevilBattle.bounds;
      const low = bounds[axis] + p.radius,
        high = bounds[axis] + (axis === 'x' ? bounds.w : bounds.h) - p.radius;
      if (p[axis] < low || p[axis] > high) {
        p[axis] = Math.max(low, Math.min(high, p[axis]));
        p['v' + axis] *= -0.72;
      }
    }
  }

  // ------------------------------------------------------------ taking a hit
  // When it takes too long, or the hall stays too full, his blows count double and more.
  get rage() {
    return this.time > this.main - 1 || (this.time > 7 && this.left > 14 && this.pressure() > 0.3);
  }
  get blow() {
    return !this.rage ? 1 : this.left > 14 ? Math.ceil(this.players[0].maxHp / 2) : 2;
  }
  // Nobody leaves in the opening, and the last two always get their duel.
  get mercy() {
    return this.time < 8 || (!this.duel && this.left <= this.keep);
  }
  harm(p, amount, cause) {
    // With few left, one blow takes one wizard at most. Everybody deserves an exit of their own.
    const spare = this.mercy || (this.left <= 6 && !this.duel && this.tick - this.lastOut < 75);
    if (p.hp <= amount && spare) amount = p.hp - 1;
    p.hp -= amount;
    p.hitFlash = 15;
    p.roll = 0;
    if (!p.hp) {
      p.alive = false;
      p.outAt = this.time;
      this.lastOut = this.tick;
      p.cause = cause;
      p.place = this.left;
      this.out.push(p);
      if (this.left <= 5) this.slowdown(16, 0.4);
    }
    this.emit('hit', { p, amount, cause, place: p.place });
  }
  guard(p) {
    // One bubble each. The spell is quick, but not always quick enough.
    const last = p.hp === 1;
    if (!p.shield || this.boss.final) return false;
    if (this.random() > (last ? 0.5 : 0.22) && !(p.hp === 1 && this.mercy)) return false;
    p.shield = 0;
    p.bubble = 40;
    p.blocks++;
    p.hitFlash = 8;
    this.emit('shield', { p });
    if (this.left <= 6) this.slowdown(10, 0.5);
    return true;
  }
  strike(alive) {
    const d = this.boss;
    // Nearest impact first. Instance order is independent of the input order via seeded slots.
    const hits = [];
    for (const p of alive) {
      if (p.lastHit === this.round || p.state === 'toss') continue;
      let distance = Math.hypot(p.x - d.x, p.y - d.y);
      let angle = Math.atan2(p.y - d.y, p.x - d.x);
      if (d.state === 'WAVE') {
        if (p.jump > 0 || Math.abs(distance - d.wave) > p.radius + 10) continue;
      } else if (d.state === 'FIRE') {
        let depth = Infinity;
        for (const z of d.zones) {
          const offset = this.zoneDistance(p, z) - z.radius;
          if (offset < depth) {
            depth = offset;
            angle = Math.atan2(p.y - (z.y ?? p.y), p.x - z.x);
          }
        }
        if (depth > 0) continue;
        distance = depth;
      } else {
        if (distance > d.radius + p.radius) continue;
        angle = d.dashAngle;
      }
      hits.push({ p, angle, distance });
    }
    hits.sort((a, b) => a.distance - b.distance || a.p.slot - b.p.slot);
    for (const { p, angle } of hits) {
      p.lastHit = this.round;
      const force = this.guard(p) ? 9 : 16;
      p.vx = force * Math.cos(angle);
      p.vy = force * Math.sin(angle);
      if (force > 9) this.harm(p, Math.min(p.hp, this.blow), d.attack);
      if (this.done || (this.left <= this.keep && p.hp === 0)) break;
    }
  }
  recover() {
    const d = this.boss;
    d.state = 'RECOVERING';
    d.stateTimer = d.final ? 12 : Math.max(16, 40 - this.round * 2);
    d.shake = 0;
    this.emit('impact', { attack: d.attack, zones: d.zones });
    if (this.left <= this.keep || d.attack !== 'dash' || d.final) return;
    if (!d.rebound && this.time >= 10 && this.random() < 0.55) return this.prepare(this.alive, true);
    // Head first into the wall. For once it is his turn to suffer.
    if (this.random() < 0.5) this.dizzy();
  }
  dizzy() {
    const d = this.boss;
    d.state = 'STUNNED';
    d.stateTimer = 80;
    this.emit('stun', {});
  }
  revenge() {
    // The closest wizards take their shot. The one worst off drinks the soul.
    const d = this.boss;
    const near = this.alive
      .filter((p) => p.state === 'run')
      .sort((a, b) => Math.hypot(a.x - d.x, a.y - d.y) - Math.hypot(b.x - d.x, b.y - d.y) || a.slot - b.slot)
      .slice(0, 3);
    if (!near.length) return;
    for (const p of near) p.cast = 34;
    const p = near.reduce((a, b) => (b.hp < a.hp ? b : a));
    this.emit('zap', { list: near });
    if (p.hp < p.maxHp) {
      p.hp++;
      this.emit('heal', { p });
    } else if (!p.shield) {
      p.shield = 1;
      this.emit('rearm', { p });
    }
  }

  // ------------------------------------------------- set piece: the cursed skull
  curse() {
    const d = this.boss;
    const alive = this.alive.filter((p) => p.state === 'run');
    const n = Math.min(6, Math.max(1, Math.round(alive.length / 9)));
    d.state = 'CURSE';
    d.stateTimer = d.charge = 370;
    this.skulls = [];
    for (let i = 0; i < n && alive.length > 1; i++) {
      const p = this.chosen(alive);
      alive.splice(alive.indexOf(p), 1);
      this.skulls.push({ p, cool: 40, passed: 0 });
    }
    this.emit('curse', { p: this.skulls[0].p, count: n });
  }
  panic(p) {
    const skull = this.skulls.find((s) => s.p === p);
    if (skull) {
      let near = null,
        low = Infinity;
      for (const q of this.field) {
        if (!q.alive || q === p || q === skull.from || this.skulls.some((s) => s.p === q)) continue;
        const dist = Math.hypot(q.x - p.x, q.y - p.y);
        if (dist < low) {
          low = dist;
          near = q;
        }
      }
      if (!near) return 0.29;
      this.steer(p, near.x - p.x, near.y - p.y, 0.52);
      // A swap lands him right next to the victim's friends.
      return 0;
    }
    let flee = 0;
    for (const s of this.skulls) {
      const dx = p.x - s.p.x,
        dy = p.y - s.p.y,
        dist = Math.hypot(dx, dy);
      if (dist > 250) continue;
      flee = 1;
      const turn = p.slot % 2 ? 1 : -1;
      let ax = dx - dy * 0.5 * turn,
        ay = dy + dx * 0.5 * turn;
      const l = Math.hypot(ax, ay) || 1;
      ax = ax / l + (600 - p.x) / 520;
      ay = ay / l + (522 - p.y) / 240;
      this.steer(p, ax, ay, 0.44);
      if (dist < 82 && p.blinkAt < this.tick && this.random() < 0.05) {
        const spot = this.nearestFirm(1200 - p.x, 1044 - p.y);
        this.blink(p, spot.x, spot.y);
      }
    }
    return flee ? 0 : 0.29;
  }
  stepCurse(alive) {
    const d = this.boss;
    d.x += (600 - d.x) * 0.05;
    d.y += (372 - d.y) * 0.05;
    const left = d.stateTimer;
    if (left > 0 && left <= 180 && left % 30 === 0) this.emit('beep', { left });
    for (const s of this.skulls) {
      if (!s.p.alive) {
        s.p = this.chosen(alive.filter((p) => !this.skulls.some((k) => k.p === p)));
        s.cool = 20;
      }
      if (--s.cool > 0) continue;
      s.from = null;
      for (const q of alive) {
        if (q === s.p || q.state !== 'run' || this.skulls.some((k) => k.p === q)) continue;
        if (Math.hypot(q.x - s.p.x, q.y - s.p.y) > 74) continue;
        const from = s.p;
        from.passes++;
        s.p = q;
        s.from = from;
        s.cool = 34;
        q.startled = 20;
        q.vx *= 0.3;
        q.vy *= 0.3;
        this.steer(from, from.x - q.x, from.y - q.y, 7);
        this.emit('pass', { p: from, rival: q, left });
        if (left < 60 && this.left <= 8) this.slowdown(12, 0.45);
        break;
      }
    }
    if (left === 26 && this.left <= 14) this.slowdown(24, 0.5);
    if (left > 0) return;
    for (const { p } of this.skulls) {
      if (!p.alive || this.done) continue;
      this.round++;
      this.emit('boom', { p, x: p.x, y: p.y });
      if (!this.guard(p)) this.harm(p, Math.min(2, p.hp), 'curse');
      for (const q of alive) {
        const dx = q.x - p.x,
          dy = q.y - p.y,
          dist = Math.hypot(dx, dy);
        if (q === p || !q.alive || dist > 190) continue;
        q.vx += (dx / dist) * 13;
        q.vy += (dy / dist) * 13;
        q.hitFlash = 8;
      }
    }
    this.skulls = [];
    d.state = 'RECOVERING';
    d.stateTimer = 40;
  }

  // -------------------------------------------- set piece: one circle, too many hats
  hellfire() {
    const d = this.boss;
    const n = this.left;
    const spots = [];
    this.tiles.forEach((t, i) => {
      if (t.gone || t.warn) return;
      const s = this.tileSpot(i);
      if (Math.abs(s.x - 600) < 330 && Math.abs(s.y - 522) < 60) spots.push(s);
    });
    const at = spots[Math.floor(this.random() * spots.length)] || { x: 600, y: 522 };
    // Always a little too small for everybody who is left.
    const each = n > 32 ? 45 : n > 12 ? 53 : 69;
    this.safe = { x: at.x, y: at.y, r: Math.min(195, Math.max(74, 0.46 * each * Math.sqrt(n))) };
    d.state = 'HELLFIRE';
    d.stateTimer = d.charge = 262;
    this.round++;
    this.emit('hellfire', {});
  }
  gather(p) {
    const s = this.safe;
    const dx = s.x - p.x,
      dy = s.y - p.y,
      dist = Math.hypot(dx, dy);
    p.in = dist < s.r;
    if (this.boss.stateTimer > this.boss.charge - 14 - p.slot % 14) return 0.2;
    if (dist > s.r * 0.55) this.steer(p, dx, dy, 0.42);
    return 0.12;
  }
  stepHellfire(alive) {
    const d = this.boss,
      s = this.safe,
      left = d.stateTimer;
    d.x += (600 - d.x) * 0.06;
    d.y += (338 - d.y) * 0.06;
    if (left > 0 && left <= 120 && left % 30 === 0) this.emit('beep', { left });
    if (left > 0 && left < 190 && left % (this.left > 14 ? 9 : 20) === 0) {
      // Whoever is inside makes room for himself with a gust of wind.
      const inside = alive.filter((p) => p.state === 'run' && p.in && !p.hitFlash && Math.hypot(p.x - s.x, p.y - s.y) < s.r);
      if (inside.length > 1 && this.random() < 0.72) {
        const p = inside[Math.floor(this.random() * inside.length)];
        const q = inside
          .filter((o) => o !== p)
          .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y) || a.slot - b.slot)[0];
        const a = Math.atan2(q.y - s.y + (q.y - p.y), q.x - s.x + (q.x - p.x));
        const force = 11 + s.r * 0.04;
        q.vx = Math.cos(a) * force;
        q.vy = Math.sin(a) * force;
        q.hitFlash = 12;
        p.cast = 18;
        p.swaps++;
        this.emit('gust', { p, rival: q, left });
        if (left < 45 && this.left <= 8) this.slowdown(14, 0.45);
      }
    }
    if (left > 0) return;
    this.emit('inferno', { ...s });
    const hits = alive
      .map((p) => ({ p, far: Math.hypot(p.x - s.x, p.y - s.y) }))
      .filter(({ p, far }) => far > s.r + 6 && p.state !== 'toss')
      .sort((a, b) => b.far - a.far || a.p.slot - b.p.slot);
    for (const { p } of hits) {
      if (!this.guard(p)) {
        this.harm(p, Math.min(p.hp, this.blow), 'hellfire');
        p.burn = 90;
      }
      if (this.left <= this.keep && !p.alive) break;
    }
    this.safe = null;
    d.state = 'RECOVERING';
    d.stateTimer = 36;
  }

  // -------------------------------------------------------------- the finale
  // Two pillars in a sea of lava, two staffs, one beam against the other.
  beginDuel() {
    const pair = this.alive.sort((a, b) => a.hp - b.hp || a.slot - b.slot);
    const [a, b] = pair.slice(0, 2).sort((p, q) => p.x - q.x || p.slot - q.slot);
    const d = this.boss;
    Object.assign(d, { state: 'SINK', stateTimer: 0, shake: 0, zones: [], target: null });
    this.duel = {
      a,
      b,
      rest: pair.slice(2),
      hp: [a.hp, b.hp],
      phase: 'break',
      t: 0,
      c: 0,
      v: 0,
      lead: null,
      surge: 0,
      spent: new Set(),
      start: this.tick,
      meddle: 0,
      rise: 0,
    };
    const { pillars } = DevilBattle;
    const keep = new Set();
    for (const s of pillars) keep.add(this.tileAt(s.x, s.y));
    this.pillars = [...keep];
    // Everything else goes, from the walls inwards.
    this.tiles.forEach((t, i) => {
      if (keep.has(i)) t.warn = 0;
      else if (!t.gone) t.warn = 24 + Math.floor(this.random() * 52);
    });
    for (const p of pair) {
      p.burn = p.hitFlash = p.roll = p.jump = 0;
      p.lastHit = 0;
    }
    const spots = pillars.map((s) => this.tileSpot(this.tileAt(s.x, s.y)));
    this.toss(a, spots[0].x, spots[0].y, 62, 170);
    this.toss(b, spots[1].x, spots[1].y, 62, 170);
    this.duel.rest.forEach((p, i, list) => {
      this.toss(p, 600 + (i - (list.length - 1) / 2) * 110, 262, 60, 150);
    });
    this.emit('duel', { p: a, rival: b, safe: this.duel.rest.length });
  }
  stepDuel() {
    const D = this.duel,
      { a, b } = D,
      d = this.boss;
    D.t++;
    for (const p of [a, b, ...D.rest]) {
      if (p.cast) p.cast--;
      if (p.bubble) p.bubble--;
      if (p.state === 'toss') this.fly(p);
    }
    if (D.phase === 'break') {
      d.y += 9;
      if (D.t === 74) {
        d.state = 'RISING';
        this.emit('rise', {});
      }
      if (D.t > 74) D.rise = Math.min(1, D.rise + 1 / 46);
      if (D.t < 150) return;
      D.phase = 'ready';
      D.t = 0;
      a.vx = 0.2;
      b.vx = -0.2;
      this.emit('ready', { p: a, rival: b });
    } else if (D.phase === 'ready') {
      if (D.t < 52) return;
      D.phase = 'beam';
      D.t = 0;
      D.limit = 330 + Math.floor(this.random() * 90);
      D.meddle = 110 + Math.floor(this.random() * 110);
      // Full hearts give a slightly steadier hand to begin with.
      D.c = (0.12 * (a.hp - b.hp)) / a.maxHp;
      this.emit('beam', { p: a, rival: b });
    } else if (D.phase === 'beam') {
      a.cast = b.cast = 9;
      // c is where the beams meet: +1 is at the feet of b, -1 at the feet of a.
      const heat = 0.8 + D.t / D.limit;
      D.v += (this.random() - 0.5) * 0.0088 * heat;
      D.v *= 0.965;
      if (D.surge) {
        D.surge--;
        D.v += D.push * 0.00115;
      }
      D.c += D.v;
      const loser = D.c > 0 ? b : a;
      if (Math.abs(D.c) > 0.66 && !D.spent.has(loser) && !D.surge && this.random() < 0.055) {
        // With their back to the lava everybody finds something extra, once.
        D.spent.add(loser);
        D.surge = 46 + Math.floor(this.random() * 26);
        D.push = loser === a ? 1 : -1;
        this.emit('surge', { p: loser, rival: loser === a ? b : a });
      }
      if (D.t === D.meddle) {
        // The devil does not like to be a spectator.
        const p = this.random() < 0.5 ? a : b;
        D.v += (p === a ? -1 : 1) * 0.013;
        this.emit('meddle', { p, rival: p === a ? b : a });
      }
      const lead = D.c > 0.25 ? a : D.c < -0.25 ? b : D.lead;
      if (lead !== D.lead) {
        this.emit('lead', { p: lead, rival: lead === a ? b : a, turn: !!D.lead });
        D.lead = lead;
      }
      if (Math.abs(D.c) >= 1) return this.blast(D.c > 0 ? a : b, false);
      if (D.t === D.limit - 70) this.emit('overload', {});
      if (D.t >= D.limit) {
        // Too much magic in one place. Nobody can see a thing.
        D.phase = 'smoke';
        D.t = 0;
        D.verdict = this.random() < 0.5 + 0.32 * D.c ? a : b;
        this.slowdown(20, 0.3);
        this.emit('burst', { x: this.clash(), y: a.y - 40 });
      }
    } else if (D.phase === 'smoke') {
      if (D.t < 62) return;
      this.blast(D.verdict, true);
    }
  }
  clash() {
    const { a, b, c } = this.duel;
    return (a.x + b.x) / 2 + c * ((b.x - a.x) / 2 - 58);
  }
  blast(winner, hidden) {
    const D = this.duel;
    const p = winner === D.a ? D.b : D.a;
    D.phase = 'over';
    D.winner = winner;
    this.harm(p, p.hp, hidden ? 'smoke' : 'beam');
    this.slowdown(24, 0.3);
    this.emit('blast', { p, rival: winner, hidden });
  }

  // --------------------------------------------------------------------- a step
  step() {
    this.events = [];
    if (this.done) return this.events;
    this.tick++;
    this.real += 1 / 60 / this.tempo;
    if (this.slow) this.slow--;
    if (!this.half && this.time >= (this.main + 17) / 2) this.half = this.leaders()[0];
    this.stepTiles();
    if (this.duel) {
      this.stepDuel();
      return this.events;
    }
    const d = this.boss,
      alive = this.alive;
    d.stateTimer--;
    if (d.state === 'IDLE' || d.state === 'RECOVERING') {
      // Return towards the centre before selecting the next direction.
      d.x += (600 - d.x) * 0.06;
      d.y += (522 - d.y) * 0.06;
      if (d.stateTimer <= 0) this.next(alive);
    } else if (d.state === 'STUNNED') {
      if (d.stateTimer === 50) this.revenge();
      if (d.stateTimer <= 0) d.state = 'IDLE';
    } else if (d.state === 'CURSE') this.stepCurse(alive);
    else if (d.state === 'HELLFIRE') this.stepHellfire(alive);
    else if (d.state === 'AIMING') {
      if (d.stateTimer > 20) d.dashAngle = Math.atan2(d.target.y - d.y, d.target.x - d.x);
      if ([30, 18, 8].includes(d.stateTimer)) this.emit('beep', {});
      d.shake = (1 - d.stateTimer / d.charge) * 6;
      if (d.stateTimer <= 0) {
        d.state = { dash: 'DASHING', fire: 'FIRE', bolts: 'FIRE', wave: 'WAVE' }[d.attack];
        d.shake = 0;
        this.emit('launch', {});
      }
    }
    for (const p of alive) this.move(p);
    // Leave room for hats and nameplates, even as the crowd thins.
    const wide = alive.length > 32 ? 72 : alive.length > 12 ? 86 : 112;
    const cramped = d.state === 'HELLFIRE' ? 0.62 : d.state === 'CURSE' ? 0.5 : 1;
    const gap = wide * cramped;
    for (let i = 0; i < alive.length; i++) {
      const a = alive[i];
      if (a.state === 'toss') continue;
      for (let j = i + 1; j < alive.length; j++) {
        const b = alive[j],
          dx = b.x - a.x,
          dy = (b.y - a.y) * 0.78;
        if (b.state === 'toss' || Math.abs(dx) >= gap || Math.abs(dy) >= gap) continue;
        const distance = Math.hypot(dx, dy);
        if (distance >= gap || distance === 0) continue;
        const push = ((gap - distance) / distance) * 0.3;
        this.nudge(a, -dx * push, -dy * push);
        this.nudge(b, dx * push, dy * push);
      }
    }
    for (const p of alive) {
      if (p.state === 'toss') continue;
      if (['AIMING', 'RECOVERING', 'CURSE'].includes(d.state)) {
        const dx = p.x - d.x,
          dy = p.y - d.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < 150) {
          const away = Math.min(7, 150 - dist) / dist;
          this.nudge(p, dx * away, dy * away);
        }
      }
      this.constrain(p);
      if (p.alive) this.lava(p);
      if (this.left <= this.keep && !p.alive) break;
    }
    if (d.state === 'DASHING') {
      d.x += Math.cos(d.dashAngle) * d.speed;
      d.y += Math.sin(d.dashAngle) * d.speed;
      const x = d.x,
        y = d.y;
      d.x = Math.max(84, Math.min(1116, x));
      d.y = Math.max(333, Math.min(711, y));
      this.strike(alive.filter((p) => p.alive));
      if (x !== d.x || y !== d.y) this.recover();
    } else if (d.state === 'FIRE') {
      this.strike(alive.filter((p) => p.alive));
      this.recover();
    } else if (d.state === 'WAVE') {
      d.wave += d.speed * 0.64;
      this.strike(alive.filter((p) => p.alive));
      if (d.wave > Math.hypot(Math.max(d.x, 1200 - d.x), Math.max(d.y - 284, 760 - d.y)) + 36) this.recover();
    }
    if (
      this.left <= this.keep &&
      this.time > this.earliest &&
      ['IDLE', 'RECOVERING'].includes(d.state) &&
      this.alive.every((p) => p.state === 'run')
    )
      this.beginDuel();
    return this.events;
  }
  nudge(p, x, y) {
    // Being jostled is not a reason to fall in.
    if (!this.inside(p.x + x, p.y + y) || this.firm(p.x + x, p.y + y) || !this.firm(p.x, p.y)) {
      p.x += x;
      p.y += y;
    }
  }
  next(alive) {
    const scene = this.scenes[0];
    // Two people alone in the hall have nobody to lose, so they get the whole show as well.
    if (scene && this.time >= scene.at && (this.left > this.keep || this.players.length === this.keep)) {
      if (scene.type === 'curse' && alive.filter((p) => p.state === 'run').length < 2) return this.prepare(alive);
      this.scenes.shift();
      if (scene.type === 'crumble') {
        this.crumble(scene.ring);
        this.boss.state = 'IDLE';
        this.boss.stateTimer = this.left > 14 ? 105 : 82;
      } else if (scene.type === 'curse') this.curse();
      else this.hellfire();
      return;
    }
    if (this.left <= this.keep && this.time > this.earliest) return;
    this.prepare(alive);
  }
}
if (typeof module !== 'undefined') module.exports = DevilBattle;
