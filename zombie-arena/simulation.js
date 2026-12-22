// Coordinates, movement and collision tests never depend on the screen or the audio clock.
class Outbreak {
  constructor(names, zombieCount, goal, random) {
    this.random = random;
    this.goal = goal;
    this.tick = 0;
    this.radius = 500;
    this.infectedOrder = [];
    this.entities = [];
    this.phase = 0;
    // Shuffle start slots, keeping the participant's visual identity across rounds.
    const slots = names.map((_, i) => i);
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    const rows = Math.round(Math.sqrt(names.length / 1.6)) || 1;
    const cols = Math.ceil(names.length / rows);
    slots.forEach((index, i) => {
      const row = Math.floor(i / cols);
      const n = Math.min(cols, names.length - row * cols);
      const x = ((i % cols) - (n - 1) / 2) * Math.min(225, 570 / Math.max(1, cols - 1));
      const y = (row - (rows - 1) / 2) * Math.min(270, 490 / Math.max(1, rows - 1)) - 40;
      this.spawn(index, names[index], x + (row % 2 ? 1 : -1) * 26, y, false);
    });
    const gates = [
      [-426, 10],
      [430, 0],
      [0, 435],
      [220, -375],
      [-220, -375],
    ];
    for (let i = 0; i < zombieCount; i++) this.spawn(i, '', ...gates[i], true);
  }

  spawn(index, name, x, y, isZombie) {
    this.entities.push({
      index,
      name,
      x,
      y,
      isZombie,
      type: index % 3,
      angle: this.random() * Math.PI * 2,
      facing: x > 0 ? -1 : 1,
      speed: 0,
      rest: 0,
      charge: 0,
      nextAttack: 180 + Math.floor(this.random() * 220),
      stamina: 1,
      tired: false,
      think: 0,
      infectedAt: 0,
    });
  }

  get time() {
    return this.tick / 60;
  }
  get humans() {
    return this.entities.filter((e) => !e.isZombie);
  }

  // Look ahead in several directions. Reward clearance from pursuing zombies
  // and penalize running into the wall or directly through another survivor.
  escape(e, zombies, humans) {
    if (--e.think <= 0) {
      e.think = 7 + Math.floor(this.random() * 7);
      let best = -Infinity,
        direction = e.angle;
      const offset = (this.random() * Math.PI) / 6;
      for (let i = 0; i < 12; i++) {
        const a = offset + (i * Math.PI) / 6;
        const x = e.x + Math.cos(a) * 86,
          y = e.y + Math.sin(a) * 86;
        let clearance = 310;
        for (const z of zombies) {
          if (z.rest > 30) continue;
          const dx = x - z.x,
            dy = y - z.y;
          clearance = Math.min(clearance, Math.sqrt(dx * dx + dy * dy));
        }
        const wall = Math.hypot(x, y) - this.radius + 46;
        let score =
          clearance - Math.max(0, wall) * 1.9 + Math.cos(a - e.angle) * 24 + this.random() * 30;
        for (const h of humans) {
          if (h !== e && (h.x - x) ** 2 + (h.y - y) ** 2 < 60 ** 2) score -= 16;
        }
        if (score > best) {
          best = score;
          direction = a;
        }
      }
      e.angle = direction;
      e.running = zombies.some((z) => z.rest < 25 && (e.x - z.x) ** 2 + (e.y - z.y) ** 2 < 218 ** 2);
    }
    if (e.stamina <= 0) e.tired = true;
    if (e.stamina >= 0.75) e.tired = false;
    const sprint = e.running && !e.tired;
    e.stamina = Math.min(1, e.stamina + (sprint ? -0.005 : 0.009));
    e.speed += ((sprint ? 195 : e.tired ? 111 : 76) - e.speed) * 0.18;
  }

  hunt(z, humans) {
    if (z.charge > 0) {
      z.charge--;
      z.speed = z.charge > 14 ? 0 : 335;
      return;
    }
    let nearest = Infinity,
      target;
    for (const h of humans) {
      const dx = h.x - z.x,
        dy = h.y - z.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      // Seeing movement ahead keeps a zombie committed to the chase.
      const score = d * (Math.cos(z.angle) * dx + Math.sin(z.angle) * dy > 0 ? 0.76 : 1);
      if (score < nearest) {
        nearest = score;
        target = h;
      }
    }
    const aim = Math.atan2(target.y - z.y, target.x - z.x);
    const delta = Math.atan2(Math.sin(aim - z.angle), Math.cos(aim - z.angle));
    z.angle += delta * 0.11;
    if (this.tick > z.nextAttack && nearest < 140 && Math.abs(delta) < 0.35) {
      z.charge = 35;
      z.nextAttack = this.tick + 210 + Math.floor(this.random() * 160);
    }
    const pace =
      123 + Math.min(115, Math.max(0, this.time - 8) * 4) + Math.min(20, this.infectedOrder.length * 3);
    z.speed += (pace - z.speed) * 0.12;
  }

  advance() {
    this.tick++;
    this.phase = Math.min(5, Math.floor(this.time / 8));
    // A two-second contraction with a short breathing space between waves.
    const shrink = Math.min(1, (this.time - this.phase * 8) / 2);
    if (this.phase) this.radius = 500 - 94 * (this.phase - 1 + shrink * shrink * (3 - 2 * shrink));
    const humans = this.humans;
    const zombies = this.entities.filter((e) => e.isZombie);
    for (const e of this.entities) {
      if (e.rest > 0) {
        e.rest--;
        continue;
      }
      if (e.isZombie) this.hunt(e, humans);
      else this.escape(e, zombies, humans);
      const vx = Math.cos(e.angle) * e.speed;
      if (Math.abs(vx) > 15) e.facing = Math.sign(vx);
      e.x += vx / 60;
      e.y += (Math.sin(e.angle) * e.speed) / 60;
    }
    // Resolve crowd pressure before constraining everyone to the safe zone.
    for (const group of [humans, zombies]) {
      for (let i = 0; i < group.length; i++) {
        const a = group[i];
        for (let j = i + 1; j < group.length; j++) {
          const b = group[j],
            dx = b.x - a.x,
            dy = b.y - a.y;
          const dd = dx * dx + dy * dy;
          if (dd >= 48 * 48 || !dd) continue;
          const push = (48 / Math.sqrt(dd) - 1) * 0.22;
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
        }
      }
    }
    for (const e of this.entities) {
      const d = Math.hypot(e.x, e.y);
      const limit = this.radius - 18;
      if (d > limit) {
        e.x *= limit / d;
        e.y *= limit / d;
      }
    }
    let remaining = humans.length;
    for (const h of humans) {
      for (const z of zombies) {
        if (z.rest || (z.x - h.x) ** 2 + (z.y - h.y) ** 2 > 38 ** 2) continue;
        h.isZombie = true;
        h.rest = 55;
        h.speed = 0;
        h.type = z.type;
        h.infectedAt = this.tick;
        h.nextAttack = this.tick + 180;
        z.rest = 24;
        z.charge = 0;
        z.speed = 0;
        this.infectedOrder.push({ name: h.name, time: this.time, index: h.index, x: h.x, y: h.y });
        remaining--;
        break;
      }
      if (remaining === this.goal) break;
    }
    return remaining === this.goal;
  }
}
if (typeof module !== 'undefined') module.exports = Outbreak;
