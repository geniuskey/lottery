// All distances are in arena units. One step is 1/60 s, independent of the display.
class DevilBattle {
  static bounds = { x: 35, y: 284, w: 1130, h: 476 };

  constructor(names, hp, goal, random) {
    this.goal = goal;
    this.random = random;
    this.tick = 0;
    this.round = 0;
    this.pattern = 0;
    this.out = [];
    this.events = [];
    this.boss = {
      x: 600,
      y: 522,
      radius: 49,
      state: 'IDLE',
      stateTimer: 44,
      shake: 0,
      attack: 'dash',
      dashAngle: 0,
    };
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
        hitFlash: 0,
        jump: 0,
        roll: 0,
        wander: random() * Math.PI * 2,
        wanderTimer: 0,
        lastHit: 0,
      };
    });
  }

  get time() {
    return this.tick / 60;
  }
  get alive() {
    return this.players.filter((p) => p.alive);
  }
  get done() {
    return this.players.length - this.out.length <= this.goal;
  }

  prepare(alive, rebound = false) {
    const d = this.boss;
    const pressure = Math.min(
      1,
      Math.max(0, this.time - 10) / 23 + (this.out.length / this.players.length) * 0.35,
    );
    d.final = this.time >= 35;
    d.rebound = rebound && !d.final;
    d.attack = d.final
      ? 'wave'
      : d.rebound
        ? 'dash'
        : ['dash', 'fire', 'wave', 'dash', 'bolts'][this.pattern++ % 5];
    this.round++;
    d.target = alive[Math.floor(this.random() * alive.length)];
    d.state = 'AIMING';
    d.stateTimer = d.charge = d.rebound ? 34 : Math.round(74 - 34 * pressure);
    d.speed = 23 + pressure * 10;
    d.zones = [];
    d.wave = 0;
    d.shake = 0;
    const pool = alive.slice();
    // Leave a gap between thunderbolts, always including a lane near the target.
    if (d.attack === 'bolts') {
      const spacing = 244 - 44 * pressure;
      for (let i = -6; i <= 6; i++) {
        const x = d.target.x + i * spacing;
        if (x >= -60 && x <= 1260) d.zones.push({ x, radius: 65 + 9 * pressure });
      }
    }
    // Sampling without replacement avoids wasted duplicate fire circles.
    if (d.attack === 'fire') {
      const n = Math.min(9, alive.length, Math.max(2, Math.ceil(alive.length * 0.42)));
      for (let i = 0; i < n; i++) {
        const p = pool.splice(Math.floor(this.random() * pool.length), 1)[0];
        d.zones.push({ x: p.x, y: p.y, radius: 118 + pressure * 35 });
      }
    }
    for (const p of alive) {
      p.dodge = !d.final && this.random() < 0.75 - pressure * 0.5;
      p.reactAt = 10 + Math.floor(this.random() * 8);
      p.jumped = false;
    }
    d.dashAngle = Math.atan2(d.target.y - d.y, d.target.x - d.x);
    this.events.push({ type: 'aim' });
  }

  move(p) {
    const d = this.boss;
    if (p.hitFlash > 0) p.hitFlash--;
    if (p.roll > 0) p.roll--;
    if (p.jump > 0) p.jump--;
    if (--p.wanderTimer <= 0) {
      p.wander = this.random() * Math.PI * 2;
      p.wanderTimer = 22 + this.random() * 38;
      // Steer back into the arena instead of running in place against a wall.
      if (p.x < 140 || p.x > 1060 || p.y < 365 || p.y > 680)
        p.wander = Math.atan2(522 - p.y, 600 - p.x) + (this.random() - 0.5) * 1.9;
    }
    // Once the telegraph is fixed, roll normal to the lane or out of the nearest circle.
    if (p.dodge && d.state === 'AIMING' && d.stateTimer === p.reactAt && d.attack !== 'wave') {
      let angle;
      if (d.attack === 'dash') {
        const a = d.dashAngle,
          dx = p.x - d.x,
          dy = p.y - d.y;
        const side = dy * Math.cos(a) - dx * Math.sin(a);
        if (Math.abs(side) < 92 && dx * Math.cos(a) + dy * Math.sin(a) > 0)
          angle = a + ((side > 0 ? 1 : -1) * Math.PI) / 2;
      } else {
        let nearest = Infinity;
        for (const z of d.zones) {
          const dist = this.zoneDistance(p, z);
          if (dist <= z.radius + 20 && dist < nearest) {
            nearest = dist;
            angle = Math.atan2(p.y - (z.y ?? p.y), p.x - z.x);
          }
        }
      }
      if (angle !== undefined) {
        p.roll = 18;
        p.vx = Math.cos(angle) * 14;
        p.vy = Math.sin(angle) * 14;
      }
    }
    if (p.dodge && !p.jumped && d.state === 'WAVE' && Math.hypot(p.x - d.x, p.y - d.y) - d.wave < 115) {
      p.jumped = true;
      p.jump = 22;
    }
    const friction = p.hitFlash ? 0.86 : p.roll ? 0.94 : 0.9;
    p.vx = p.vx * friction + Math.cos(p.wander) * 0.29;
    p.vy = p.vy * friction + Math.sin(p.wander) * 0.29;
    p.x += p.vx;
    p.y += p.vy;
  }

  zoneDistance(p, zone) {
    return zone.y === undefined ? Math.abs(p.x - zone.x) : Math.hypot(p.x - zone.x, p.y - zone.y);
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

  recover() {
    const d = this.boss;
    d.state = 'RECOVERING';
    d.stateTimer = d.final ? 12 : Math.max(18, 43 - this.round * 2);
    d.shake = 0;
    this.events.push({ type: 'impact', attack: d.attack, zones: d.zones });
    if (!this.done && d.attack === 'dash' && !d.rebound && this.time >= 10 && this.time < 35)
      this.prepare(this.alive, true);
  }

  strike(alive) {
    const d = this.boss;
    // Nearest impact first. Instance order is independent of the input order via seeded slots.
    const hits = [];
    for (const p of alive) {
      if (p.lastHit === this.round) continue;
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
      p.hitFlash = 15;
      p.roll = 0;
      p.vx = 16 * Math.cos(angle);
      p.vy = 16 * Math.sin(angle);
      if (--p.hp === 0) {
        p.alive = false;
        p.outAt = this.time;
        this.out.push(p);
      }
      this.events.push({ type: 'hit', p });
      if (this.done) break;
    }
  }

  step() {
    this.events = [];
    if (this.done) return this.events;
    this.tick++;
    const d = this.boss,
      alive = this.alive;
    d.stateTimer--;
    if (d.state === 'IDLE' || d.state === 'RECOVERING') {
      // Return towards the centre before selecting the next direction.
      d.x += (600 - d.x) * 0.06;
      d.y += (522 - d.y) * 0.06;
      if (d.stateTimer <= 0) this.prepare(alive);
    } else if (d.state === 'AIMING') {
      if (d.stateTimer > 18) d.dashAngle = Math.atan2(d.target.y - d.y, d.target.x - d.x);
      if ([30, 18, 8].includes(d.stateTimer)) this.events.push({ type: 'beep' });
      d.shake = (1 - d.stateTimer / d.charge) * 6;
      if (d.stateTimer <= 0) {
        d.state = { dash: 'DASHING', fire: 'FIRE', bolts: 'FIRE', wave: 'WAVE' }[d.attack];
        d.shake = 0;
        this.events.push({ type: 'launch' });
      }
    }
    for (const p of alive) this.move(p);
    // Leave room for hats and nameplates, even as the crowd thins.
    const gap = alive.length > 32 ? 72 : alive.length > 12 ? 86 : 112;
    for (let i = 0; i < alive.length; i++) {
      const a = alive[i];
      for (let j = i + 1; j < alive.length; j++) {
        const b = alive[j],
          dx = b.x - a.x,
          dy = (b.y - a.y) * 0.78,
          min = gap;
        if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
        const distance = Math.hypot(dx, dy);
        if (distance >= min || distance === 0) continue;
        const push = ((min - distance) / distance) * 0.44;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
    for (const p of alive) {
      if (d.state === 'AIMING' || d.state === 'RECOVERING') {
        const dx = p.x - d.x,
          dy = p.y - d.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < 150) {
          const away = Math.min(7, 150 - dist) / dist;
          p.x += dx * away;
          p.y += dy * away;
        }
      }
      this.constrain(p);
    }
    if (d.state === 'DASHING') {
      d.x += Math.cos(d.dashAngle) * d.speed;
      d.y += Math.sin(d.dashAngle) * d.speed;
      const x = d.x,
        y = d.y;
      d.x = Math.max(84, Math.min(1116, x));
      d.y = Math.max(333, Math.min(711, y));
      this.strike(alive);
      if (x !== d.x || y !== d.y) this.recover();
    } else if (d.state === 'FIRE') {
      this.strike(alive);
      this.recover();
    } else if (d.state === 'WAVE') {
      d.wave += d.speed * 0.64;
      this.strike(alive);
      if (d.wave > Math.hypot(Math.max(d.x, 1200 - d.x), Math.max(d.y - 284, 760 - d.y)) + 36) this.recover();
    }
    return this.events;
  }
}
if (typeof module !== 'undefined') module.exports = DevilBattle;
