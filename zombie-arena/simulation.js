// Coordinates, movement and collision tests never depend on the screen or the audio clock.
// One step is 1/60 s. All chance comes from the generator passed in, and people only
// differ by the seat one shuffle gave them: names and input order are never looked at.
class Outbreak {
  static gate = { x: 28, y: -468 };

  constructor(names, zombieCount, goal, random) {
    this.random = random;
    this.goal = goal;
    this.keep = goal + 1; // Two people fight over the last antidote.
    this.count = names.length;
    this.tick = 0;
    this.real = 0;
    this.slow = 0;
    this.nextSlow = 0;
    this.pace = 1;
    this.radius = 500;
    this.infectedOrder = [];
    this.entities = [];
    this.events = [];
    this.vials = [];
    this.phase = 0;
    this.siege = null;
    this.duel = null;
    this.half = null;
    this.lastOut = -999;
    this.nextVial = 0;
    this.crowd = names.length > 14;
    // More zombies at the start make a shorter evening.
    this.main = 25 - zombieCount * 0.8 - Math.max(0, Math.min(4, (names.length - 8) * 0.4));
    this.siegeAt = (this.crowd ? 8.4 : 9.6) + random() * 1.4;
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
      const y = (row - (rows - 1) / 2) * Math.min(270, 490 / Math.max(1, rows - 1)) - 20;
      this.spawn(index, names[index], x + (row % 2 ? 1 : -1) * 26, y, false).seat = i;
    });
    const gates = [
      [-426, 10],
      [430, 0],
      [0, 435],
      [220, -375],
      [-220, -375],
    ];
    for (let i = 0; i < zombieCount; i++) {
      const z = this.spawn(i, '', ...gates[i], true);
      z.rest = 40 + i * 12; // Still climbing out of the ground.
      z.rising = true;
    }
  }

  spawn(index, name, x, y, isZombie) {
    const e = {
      index,
      name,
      x,
      y,
      z: 0,
      seat: 900 + this.entities.length,
      isZombie,
      type: index % 3,
      angle: this.random() * Math.PI * 2,
      facing: x > 0 ? -1 : 1,
      speed: 0,
      rest: 0,
      charge: 0,
      nextAttack: 200 + Math.floor(this.random() * 160),
      stamina: 1,
      tired: false,
      think: 0,
      infectedAt: 0,
      state: 'run',
      t: 0,
      poison: 0,
      full: 0,
      dose: 0,
      blame: null,
      shoves: 0,
      saves: 0,
      cures: 0,
    };
    this.entities.push(e);
    return e;
  }

  get time() {
    return this.tick / 60;
  }
  get tempo() {
    return this.slow ? this.pace : 1;
  }
  get humans() {
    return this.entities.filter((e) => !e.isZombie);
  }
  get left() {
    return this.count - this.infectedOrder.length;
  }
  emit(type, p, more) {
    this.events.push({ type, p, ...more });
  }
  // Slow motion is part of the match, so a replay slows down in the same places.
  slowdown(ticks, pace) {
    // Rarely enough to stay special.
    if (!this.duel && this.tick < this.nextSlow) return;
    this.nextSlow = this.tick + 200;
    this.slow = ticks;
    this.pace = pace;
  }
  between(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  // Too many people for the hour: struggles get harder. It counts heads, not faces.
  pressure() {
    let sick = 0;
    for (const e of this.entities) if (!e.isZombie && e.poison) sick++;
    const u = Math.max(0, Math.min(1, (this.time - 5) / (this.main - 8)));
    const want = this.count + (this.keep - 0.5 - this.count) * u ** (this.crowd ? 0.7 : 0.9);
    const late = Math.max(0, this.time - this.main) * 0.25;
    const off = (this.left - sick * 0.6 - want) / Math.max(1, this.count * 0.07);
    return Math.max(-1, Math.min(1.4, off)) + Math.min(2, late);
  }

  // ------------------------------------------------------------- the living
  // Look ahead in several directions. Reward clearance from pursuing zombies
  // and penalize running into the wall or directly through another survivor.
  escape(e, zombies, humans) {
    const goal = e.poison || e.greedy ? this.nearestVial(e) : null;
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
        if (!e.poison)
          for (const z of zombies) {
            if (z.rest > 30 || z.state !== 'run') continue;
            const dx = x - z.x,
              dy = y - z.y;
            clearance = Math.min(clearance, Math.sqrt(dx * dx + dy * dy));
          }
        const wall = Math.hypot(x, y) - this.radius + 46;
        let score = clearance - Math.max(0, wall) * 1.9 + Math.cos(a - e.angle) * 24 + this.random() * 30;
        if (goal) score -= Math.hypot(goal.x - x, goal.y - y) * (e.poison ? 2.6 : 1.1);
        for (const h of humans) {
          if (h !== e && (h.x - x) ** 2 + (h.y - y) ** 2 < 110 ** 2) score -= this.crowd ? 12 : 46;
        }
        if (score > best) {
          best = score;
          direction = a;
        }
      }
      e.angle = direction;
      e.running = zombies.some(
        (z) => z.rest < 25 && z.state === 'run' && (e.x - z.x) ** 2 + (e.y - z.y) ** 2 < 218 ** 2,
      );
    }
    if (goal && this.between(e, goal) < 120) e.angle = Math.atan2(goal.y - e.y, goal.x - e.x);
    if (e.stamina <= 0) e.tired = true;
    if (e.stamina >= 0.75) e.tired = false;
    const sprint = (e.running || goal) && !e.tired;
    e.stamina = Math.min(1, e.stamina + (sprint ? -0.005 : 0.009));
    const top = e.poison ? 150 + e.zeal : sprint ? 195 : e.tired ? 111 : 76;
    e.speed += (top - e.speed) * 0.18;
  }
  nearestVial(e) {
    let best = null,
      low = Infinity;
    for (const v of this.vials) {
      const d = this.between(e, v);
      if (v.t > 14 && d < low) {
        low = d;
        best = v;
      }
    }
    return best;
  }

  // --------------------------------------------------------------- the dead
  hunt(z, prey) {
    if (z.charge > 0) {
      z.charge--;
      z.speed = z.charge > 14 ? 0 : 345;
      if (z.charge === 14 && z.target && !z.target.isZombie) {
        z.angle = Math.atan2(z.target.y - z.y, z.target.x - z.x);
        this.dodge(z, z.target);
      }
      return;
    }
    let nearest = Infinity,
      target;
    for (const h of prey) {
      const dx = h.x - z.x,
        dy = h.y - z.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      // Seeing movement ahead keeps a zombie committed to the chase,
      // and the newly dead remember whose fault it was.
      const score =
        d *
        (Math.cos(z.angle) * dx + Math.sin(z.angle) * dy > 0 ? 0.76 : 1) *
        (z.blame === h ? 0.5 : 1);
      if (score < nearest) {
        nearest = score;
        target = h;
      }
    }
    if (!target) {
      z.speed *= 0.9;
      z.angle += 0.01;
      return;
    }
    if (z.name && target === z.blame && !z.spoke && this.between(z, target) < 240) {
      z.spoke = true;
      this.emit('friend', z, { rival: target });
    }
    const aim = Math.atan2(target.y - z.y, target.x - z.x);
    const delta = Math.atan2(Math.sin(aim - z.angle), Math.cos(aim - z.angle));
    z.angle += delta * 0.11;
    if (this.tick > z.nextAttack && nearest < 150 && Math.abs(delta) < 0.35) {
      z.charge = 35;
      z.target = target;
      z.nextAttack = this.tick + 150 + Math.floor(this.random() * 130);
      this.emit('lunge', z, { rival: target });
    }
    const late = Math.max(0, this.time - this.main);
    const pace =
      112 +
      Math.min(70, Math.max(0, this.time - 7) * 4) +
      24 * Math.max(-0.5, this.pressure()) +
      Math.min(60, late * 6);
    z.speed += (pace - z.speed) * 0.12;
  }
  dodge(z, p) {
    // The oldest trick there is: be faster than the person next to you.
    if (p.state !== 'run' || p.poison) return;
    const near = this.humans
      .filter((q) => q !== p && q.state === 'run' && !q.poison && this.between(p, q) < 125)
      .sort((a, b) => this.between(p, a) - this.between(p, b) || a.seat - b.seat)[0];
    if (!near || this.random() > (this.crowd ? 0.12 : 0.5)) return;
    const a = Math.atan2(z.y - near.y, z.x - near.x);
    near.state = 'shoved';
    near.t = 20;
    near.angle = a;
    near.speed = 210;
    near.blame = p;
    z.target = near;
    z.angle = Math.atan2(near.y - z.y, near.x - z.x);
    p.shoves++;
    p.angle = a + Math.PI;
    p.speed = 230;
    p.think = 16;
    this.emit('shove', p, { rival: near });
  }

  grab(z, h) {
    const few = !this.crowd || this.left <= 8;
    z.state = 'grab';
    z.charge = 0;
    z.speed = 0;
    z.hold = h;
    h.state = 'held';
    h.by = z;
    h.speed = 0;
    h.t = h.long = few ? 52 + Math.floor(this.random() * 30) : 20 + Math.floor(this.random() * 14);
    z.facing = h.x >= z.x ? 1 : -1;
    h.facing = -z.facing;
    // The outcome of the struggle, as a wobbling balance everyone can watch.
    let odds = 0.52 - 0.3 * this.pressure() + (this.time < 5 ? 1 : 0);
    if (this.left <= this.keep && !this.duel) odds = 1; // The last two always get their finale.
    if (this.left - this.sick <= this.keep) odds += 0.25;
    h.free = h.dose > 0 || this.random() < Math.max(0.05, odds);
    h.helper = null;
    if (few && this.random() < 0.3) {
      const friend = this.humans
        .filter((q) => q !== h && q.state === 'run' && !q.poison && this.between(q, h) < 260)
        .sort((a, b) => this.between(a, h) - this.between(b, h) || a.seat - b.seat)[0];
      if (friend) {
        friend.state = 'help';
        friend.t = 50;
        friend.friend = h;
        h.helper = friend;
        h.t = Math.max(h.t, 56);
      }
    }
    this.emit('grab', h, { by: z });
  }
  get sick() {
    let n = 0;
    for (const e of this.entities) if (!e.isZombie && e.poison) n++;
    return n;
  }
  struggle(h) {
    const z = h.by;
    h.t--;
    if (this.left <= 6 && h.t === 24) this.slowdown(16, 0.5);
    if (h.t > 0) return;
    h.state = 'run';
    z.state = 'run';
    z.hold = null;
    const a = Math.atan2(h.y - z.y, h.x - z.x);
    if (h.free) {
      if (h.dose) {
        h.dose = 0;
        this.emit('immune', h, { by: z });
      } else this.emit('shake', h, { by: z });
      h.saves++;
      this.knock(z, a + Math.PI, 72);
      h.angle = a;
      h.speed = 240;
      h.think = 20;
      h.stamina = Math.max(h.stamina, 0.6);
      return;
    }
    this.bite(h, z);
  }
  knock(z, angle, rest) {
    z.rest = z.down = rest;
    z.push = { x: Math.cos(angle) * 7, y: Math.sin(angle) * 7 };
    z.charge = 0;
    z.speed = 0;
    z.nextAttack = this.tick + 150;
  }
  bite(h, z) {
    const late = this.time > this.main + 2;
    h.poison = h.full = this.crowd && this.left > 8 ? 90 + Math.floor(this.random() * 60) : late ? 190 : 320;
    h.zeal = this.random() * 30;
    h.greedy = false;
    h.think = 0;
    h.speed = 200;
    h.blame ||= z.name ? z : null;
    h.state = 'run';
    z.rest = 34;
    z.nextAttack = this.tick + 130;
    this.nextVial = Math.min(this.nextVial, this.tick + 10);
    this.emit('bite', h, { by: z });
    if (this.left <= 6) this.slowdown(12, 0.45);
  }
  help(p) {
    const h = p.friend;
    if (--p.t <= 0 || h.state !== 'held') {
      p.state = 'run';
      return;
    }
    p.angle = Math.atan2(h.by.y - p.y, h.by.x - p.x);
    p.speed = 270;
    if (this.between(p, h.by) > 52) return;
    const z = h.by;
    z.state = h.state = 'run';
    z.hold = null;
    h.speed = 200;
    p.state = 'run';
    p.saves++;
    // No good deed goes unpunished: sometimes the teeth just change their mind.
    if (this.random() < 0.3 + 0.25 * Math.max(0, this.pressure()) && !p.dose && this.left > this.keep) {
      this.emit('swap', p, { rival: h, by: z });
      this.grab(z, p);
      p.helper = null;
      return;
    }
    this.knock(z, p.angle, 66);
    this.emit('rescue', p, { rival: h, by: z });
  }

  // ------------------------------------------------------------- antidotes
  stepVials() {
    for (const v of this.vials) v.t++;
    const sick = this.humans.filter((h) => h.poison);
    if (!sick.length || this.siege) return;
    const push = this.pressure();
    const most = Math.max(push > 1 ? 0 : 1, Math.floor(sick.length * (this.crowd ? 0.16 : 0.5)));
    if (this.vials.length < most && this.tick >= this.nextVial) {
      this.nextVial = this.tick + (this.crowd ? 45 : 300);
      const p = sick[Math.floor(this.random() * sick.length)];
      // Far enough to be a race, near enough to be a hope.
      const far = 290 + 130 * push + this.random() * 130;
      let best = null,
        low = Infinity;
      for (let i = 0; i < 8; i++) {
        const a = this.random() * Math.PI * 2,
          r = Math.sqrt(this.random()) * (this.radius - 60);
        const spot = { x: Math.cos(a) * r, y: Math.sin(a) * r };
        const off = Math.abs(this.between(spot, p) - far);
        if (off < low) {
          low = off;
          best = spot;
        }
      }
      const v = { ...best, t: 0 };
      this.vials.push(v);
      this.emit('vial', p, { x: v.x, y: v.y });
      // It would make a fine vaccine, too.
      const others = this.humans.filter((h) => !h.poison && !h.dose && h.state === 'run');
      if (others.length && this.random() < 0.62) {
        const q = others.sort((a, b) => this.between(a, v) - this.between(b, v) || a.seat - b.seat)[0];
        q.greedy = true;
        q.think = 0;
      }
    }
    if (!this.vials.length) return;
    for (const v of this.vials.slice()) {
      if (v.t < 14) continue;
      const near = this.humans
        .filter((h) => h.state === 'run' && (h.poison || h.greedy) && this.between(h, v) < 96)
        .sort((a, b) => this.between(a, v) - this.between(b, v) || a.seat - b.seat);
      if (!near.length) continue;
      const [p, q] = near;
      if (q && !v.fought && this.between(p, q) < 90) {
        // Elbows out. Either of them can lose his footing here.
        v.fought = true;
        const winner = this.random() < 0.5 ? p : q,
          loser = winner === p ? q : p;
        loser.state = 'shoved';
        loser.t = 34;
        loser.angle = Math.atan2(loser.y - winner.y, loser.x - winner.x);
        loser.speed = 190;
        loser.blame = winner;
        winner.shoves++;
        this.emit('elbow', winner, { rival: loser });
        continue;
      }
      if (this.between(p, v) > 34) continue;
      this.vials.splice(this.vials.indexOf(v), 1);
      if (p.poison) {
        p.poison = p.full = 0;
        p.cures++;
        this.emit('cure', p, {});
        if (this.left <= 6) this.slowdown(10, 0.5);
      } else {
        p.dose = 1;
        const victim = sick.filter((h) => this.between(h, p) < 330)[0];
        if (victim) victim.blame = p;
        this.emit('snatch', p, { rival: victim || null });
      }
      p.greedy = false;
      for (const h of this.humans) h.greedy = false;
    }
  }
  stepPoison(h) {
    if (!h.poison || h.state === 'held') return;
    const floor = this.siege || (this.left <= 6 && this.tick - this.lastOut < 80) || this.left <= this.keep || this.time < 8.6;
    const fast = this.time > this.main + 4 ? 3 : 1;
    if (h.poison <= fast) {
      // One goodbye at a time, once there are few enough to know everybody.
      if (floor) return;
      this.turn(h);
      return;
    }
    if (floor && h.poison < 70) return;
    h.poison -= fast;
    if (h.poison % 60 === 0 && h.poison <= 180 && this.left <= 8) this.emit('tick', h, { left: h.poison / 60 });
  }
  turn(h, more) {
    h.isZombie = true;
    h.state = 'run';
    h.poison = 0;
    h.rest = 55;
    h.down = 0;
    h.speed = 0;
    h.type = h.index % 3;
    h.infectedAt = this.tick;
    h.nextAttack = this.tick + 110;
    this.lastOut = this.tick;
    const place = this.left;
    this.infectedOrder.push({ name: h.name, time: this.time, index: h.index, x: h.x, y: h.y });
    if (h.blame && h.blame.isZombie) h.blame = null;
    if (!h.blame) {
      const list = this.humans;
      h.blame = list[Math.floor(this.random() * list.length)] || null;
    }
    this.emit('turn', h, { place, ...more });
    if (this.left <= 5) this.slowdown(20, 0.4);
  }

  // ------------------------------------------------------ set piece: the gate
  beginSiege() {
    const g = Outbreak.gate;
    const people = this.humans.sort((a, b) => a.x - b.x || a.seat - b.seat);
    this.siege = { phase: 'call', t: 0, hp: 1, hold: 215 + Math.floor(this.random() * 50), arm: 0 };
    this.vials = [];
    const wide = Math.min(11, Math.max(5, Math.ceil(people.length / 3)));
    const rows = Math.ceil(people.length / wide);
    const slots = people.map((_, i) => {
      const row = Math.floor(i / wide),
        n = Math.min(wide, people.length - row * wide);
      return { x: g.x + ((i % wide) - (n - 1) / 2) * Math.min(62, 420 / wide), y: g.y + 74 + row * (rows > 3 ? 42 : 56), row };
    });
    for (const p of people) {
      let k = 0,
        low = Infinity;
      slots.forEach((s, i) => {
        const d = Math.hypot(s.x - p.x, s.y - p.y);
        if (d < low) {
          low = d;
          k = i;
        }
      });
      [p.slot] = slots.splice(k, 1);
      if (p.state === 'held') p.by.state = 'run';
      p.state = 'gate';
      p.greedy = false;
    }
    for (const z of this.entities) {
      if (!z.isZombie) continue;
      z.state = 'leave';
      z.hold = null;
      z.charge = z.rest = z.down = 0;
      z.push = null;
    }
    this.emit('siege', people[0], { count: people.length });
  }
  stepSiege() {
    const S = this.siege,
      g = Outbreak.gate;
    S.t++;
    for (const z of this.entities) {
      if (!z.isZombie || z.state !== 'leave') continue;
      // They all want in, so first they all go out.
      z.angle = Math.atan2(g.y - 60 - z.y, g.x - z.x);
      z.speed = Math.hypot(g.y - 60 - z.y, g.x - z.x) < 30 ? 0 : 420;
      if (!z.speed) z.state = 'outside';
      this.walk(z);
    }
    for (const p of this.humans) {
      if (p.state !== 'gate') continue;
      const dx = p.slot.x - p.x,
        dy = p.slot.y - p.y,
        d = Math.hypot(dx, dy);
      if (d > 8) {
        p.angle = Math.atan2(dy, dx);
        p.speed = Math.min(330, 60 + d * 4);
        p.running = true;
        this.walk(p);
      } else {
        p.speed = 0;
        p.running = false;
        p.facing = p.x < g.x ? 1 : -1;
        p.push = S.phase === 'hold';
      }
    }
    if (S.phase === 'call') {
      if (S.t < 74) return;
      S.phase = 'hold';
      S.t = 0;
      const outside = this.entities.filter((z) => z.isZombie);
      for (const z of outside) z.state = 'outside';
      const extra = this.crowd ? 7 : 4;
      for (let i = 0; i < extra; i++) {
        const z = this.spawn(i + 1, '', 0, 0, true);
        z.state = 'outside';
        outside.push(z);
      }
      outside.forEach((z, i) => {
        z.x = g.x + ((i % 9) - (Math.min(9, outside.length) - 1) / 2) * 27;
        z.y = g.y - 34 - Math.floor(i / 9) * 24;
        z.rest = z.charge = 0;
        z.facing = z.x < g.x ? 1 : -1;
      });
      const old = outside.filter((z) => z.name);
      this.emit('hold', old[0] || null, {});
      return;
    }
    if (S.phase !== 'hold') return;
    S.hp = Math.max(0, 1 - S.t / S.hold);
    if (S.t % 40 === 20) this.emit('bang', null, { hp: S.hp });
    const front = this.humans.filter((p) => p.state === 'gate' && p.slot.row === 0);
    if (S.t === 66 && front.length > 1 && this.random() < 0.75) {
      // One of them decides that somebody else can hold the door.
      const p = front[Math.floor(this.random() * front.length)];
      p.state = 'run';
      p.push = false;
      p.think = 60;
      p.angle = Math.PI / 2 + (this.random() - 0.5) * 1.6;
      p.speed = 200;
      p.shoves++;
      S.hold -= 34;
      this.emit('desert', p, { rival: front.find((q) => q !== p) });
    }
    if (S.t === 126 && front.length) {
      const list = front.filter((p) => p.state === 'gate');
      if (list.length && this.left > this.keep) {
        const p = list[Math.floor(this.random() * list.length)];
        const free = p.dose || this.random() < 0.6 - 0.25 * this.pressure();
        this.emit('reach', p, { free });
        if (free) p.dose = 0;
        else {
          const z = this.entities.find((e) => e.isZombie);
          this.bite(p, z);
          p.state = 'gate';
        }
      }
    }
    if (S.t < S.hold) return;
    this.siege = null;
    this.broken = this.tick;
    this.emit('burst', null, {});
    this.slowdown(16, 0.4);
    const horde = this.entities.filter((z) => z.isZombie);
    horde.forEach((z, i) => {
      z.state = 'run';
      z.x = g.x + ((i % 9) - (Math.min(9, horde.length) - 1) / 2) * 34;
      z.y = g.y + 16 - Math.floor(i / 9) * 12;
      z.angle = Math.PI / 2;
      z.speed = 200;
      z.rest = Math.floor(i / 5) * 12 + 14;
      z.nextAttack = this.tick + 20 + Math.floor(this.random() * 90);
    });
    for (const p of this.humans) {
      p.push = false;
      if (p.state !== 'gate') continue;
      p.state = 'shoved';
      p.t = 24 + p.slot.row * 4;
      p.angle = Math.PI / 2 + (p.x - g.x) * 0.004 * -1 + (this.random() - 0.5) * 0.7;
      p.speed = 330;
      p.stamina = 1;
      p.tired = false;
    }
  }
  walk(e) {
    const vx = Math.cos(e.angle) * e.speed;
    if (Math.abs(vx) > 15) e.facing = Math.sign(vx);
    e.x += vx / 60;
    e.y += (Math.sin(e.angle) * e.speed) / 60;
  }

  // -------------------------------------------------------------- the finale
  beginDuel() {
    const all = this.humans.sort((p, q) => (q.poison ? 1 : 0) - (p.poison ? 1 : 0) || p.seat - q.seat);
    // Whoever is still running for his life takes part. The rest is decided by the seat.
    let pair = all.slice(0, 2);
    if (all.length > 2) {
      const list = all.slice();
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      list.sort((p, q) => (q.poison ? 1 : 0) - (p.poison ? 1 : 0));
      pair = list.slice(0, 2);
    }
    const [a, b] = pair.sort((p, q) => p.x - q.x || p.seat - q.seat);
    const rest = all.filter((p) => p !== a && p !== b);
    const side = this.random() < 0.5 ? -1 : 1;
    this.duel = {
      a,
      b,
      rest,
      side,
      phase: 'gather',
      t: 0,
      total: 0,
      start: this.tick,
      state: [a, b].map((p) => (p.poison ? -1 : p.dose ? 1 : 0)),
      pos: [0, 0],
      v: [0, 0],
      halt: [0, 0],
      pulled: [false, false],
      lead: null,
      vial: null,
      swing: 0,
    };
    this.vials = [];
    for (const p of all) {
      if (p.state === 'held') p.by.state = 'run';
      p.state = 'duel';
      p.running = p.tired = false;
      p.greedy = false;
      p.from = { x: p.x, y: p.y };
    }
    rest.forEach((p, i) => (p.to = { x: 28 + (i - (rest.length - 1) / 2) * 120, y: -478 }));
    const ring = this.entities.filter((z) => z.isZombie);
    const near = ring
      .sort((p, q) => Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y) || p.seat - q.seat)
      .slice(0, 22);
    ring.forEach((z) => {
      z.state = 'ring';
      z.hold = null;
      z.rest = z.charge = z.down = 0;
      z.push = null;
      z.post = null;
    });
    const spin = this.random() * Math.PI;
    near.forEach((z, i) => {
      const an = spin + (i * Math.PI * 2) / near.length;
      z.post = { a: an, r: 262 + (i % 3) * 42 };
    });
    this.duel.ring = near;
    this.emit('duel', a, { rival: b, safe: rest.length });
  }
  glide(p, x, y, left) {
    const dx = x - p.x,
      dy = y - p.y;
    p.x += dx / Math.max(1, left);
    p.y += dy / Math.max(1, left);
    p.speed = left > 2 && Math.hypot(dx, dy) > 4 ? 130 : 0;
    if (Math.abs(dx) > 3) p.facing = Math.sign(dx);
  }
  stepDuel() {
    const D = this.duel,
      { a, b } = D,
      pair = [a, b];
    D.t++;
    D.total++;
    const race = D.phase === 'race' || D.phase === 'reach';
    this.entities.forEach((z, i) => {
      if (!z.isZombie || z.state !== 'ring') return;
      if (!z.post) {
        // The back rows stay in the fog.
        const d = Math.hypot(z.x, z.y) || 1;
        if (d < 420) {
          z.x += (z.x / d) * 3;
          z.y += (z.y / d) * 3;
        }
        z.speed = 40;
        return;
      }
      const tight = race ? 1.15 : 1 - 0.1 * Math.min(1, D.total / 260);
      z.post.a += (i % 2 ? 1 : -1) * 0.0011;
      const x = Math.cos(z.post.a) * z.post.r * tight * (race ? 1.55 : 1),
        y = Math.sin(z.post.a) * z.post.r * tight;
      const dx = x - z.x,
        dy = y - z.y,
        d = Math.hypot(dx, dy);
      const step = Math.min(d, D.t < 60 && D.phase === 'gather' ? 7 : 2.6);
      if (d > 1) {
        z.x += (dx / d) * step;
        z.y += (dy / d) * step;
      }
      z.speed = d > 12 ? 90 : 20;
      z.facing = z.x < (a.x + b.x) / 2 ? 1 : -1;
    });
    for (const p of D.rest) {
      const left = 60 - D.total;
      if (left > 0) this.glide(p, p.to.x, p.to.y, left);
      else p.speed = 0;
    }
    for (const p of pair) if (p.poison > 20 && D.phase !== 'gather' && D.phase !== 'stand') p.poison--;
    if (D.phase === 'gather') {
      const left = 74 - D.t;
      this.glide(a, -30, 6, left);
      this.glide(b, 30, 6, left);
      if (left > 0) return;
      a.facing = -1;
      b.facing = 1;
      D.phase = 'stand';
      D.t = 0;
      D.waves = 2;
      D.next = 26;
      this.emit('stand', a, { rival: b });
    } else if (D.phase === 'stand') {
      if (D.swing > 0) D.swing--;
      for (const L of D.leaps || []) this.leap(L);
      D.leaps = (D.leaps || []).filter((L) => L.t < 60);
      if (D.t < D.next) return;
      if (D.waves > 0) {
        D.waves--;
        const p = pair[Math.floor(this.random() * 2)];
        this.launch(p, true);
        D.next = D.t + 46;
        return;
      }
      if (!D.both) {
        // One from each side, and only one shovel left between them.
        D.both = true;
        this.launch(a, false);
        this.launch(b, false);
        D.next = D.t + 27;
        return;
      }
      for (const p of pair) {
        p.poison = p.full = 540;
        p.dose = 0;
        p.from = { x: p.x, y: p.y };
      }
      this.emit('both', a, { rival: b });
      this.slowdown(26, 0.35);
      D.phase = 'fallen';
      D.t = 0;
    } else if (D.phase === 'fallen') {
      // Both land on one side of the yard. The only antidote lies on the other.
      const u = Math.min(1, D.t / 34);
      pair.forEach((p, i) => {
        const x = -D.side * 205,
          y = (i ? 1 : -1) * 92 + 24;
        p.x = p.from.x + (x - p.from.x) * u;
        p.y = p.from.y + (y - p.from.y) * u;
        p.z = Math.sin(u * Math.PI) * 60;
        p.facing = D.side;
        p.speed = 0;
        p.lying = D.t < 78;
      });
      if (D.t === 46) {
        D.vial = { x: D.side * 215, y: 24, z: 0, t: 0 };
        this.emit('last', a, { rival: b, x: D.vial.x, y: D.vial.y });
      }
      if (D.vial) D.vial.t++;
      if (D.t < 92) return;
      D.phase = 'race';
      D.t = 0;
      this.emit('race', a, { rival: b });
    } else if (D.phase === 'race') {
      D.vial.t++;
      const gap = D.pos[0] - D.pos[1];
      pair.forEach((p, i) => {
        const o = 1 - i;
        if (D.halt[i] > 0) {
          D.halt[i]--;
          p.speed = 0;
          p.lying = D.halt[i] > 8;
        } else {
          p.lying = false;
          const mine = i ? -gap : gap;
          D.v[i] += (this.random() - 0.5) * 0.0011;
          D.v[i] *= 0.95;
          D.pos[i] += Math.max(0.0008, 0.0041 + D.v[i] - mine * 0.0075);
          p.speed = 150;
          // The one behind has two free hands and nothing to lose.
          if (!D.pulled[i] && mine < -0.055 && D.pos[o] > 0.3 && D.pos[o] < 0.9 && this.random() < 0.09) {
            D.pulled[i] = true;
            D.halt[o] = 30;
            D.pos[o] -= 0.03;
            this.emit('pull', p, { rival: pair[o] });
          } else if (!D.trip && D.pos[i] > 0.42 && this.random() < 0.006) {
            D.trip = true;
            D.halt[i] = 26;
            this.emit('ankle', p, {});
          }
        }
        D.pos[i] = Math.min(0.965, D.pos[i]);
        p.x = D.side * (-205 + 384 * D.pos[i]);
        p.y = 24 + (i ? 1 : -1) * 92 * (1 - 0.35 * D.pos[i]);
        p.facing = D.side;
      });
      const lead = gap > 0.035 ? a : gap < -0.035 ? b : D.lead;
      if (lead !== D.lead) {
        this.emit('lead', lead, { rival: lead === a ? b : a, turn: !!D.lead });
        D.lead = lead;
      }
      if (Math.max(...D.pos) < 0.965) return;
      D.phase = 'reach';
      D.t = 0;
      D.edge = Math.max(-1, Math.min(1, gap * 5));
      pair.forEach((p) => (p.from = { x: p.x, y: p.y }));
      D.winner = this.random() < 0.5 + 0.24 * D.edge ? a : b;
      D.flick = D.vial.x;
      this.emit('reach2', a, { rival: b });
      this.slowdown(66, 0.5);
    } else if (D.phase === 'reach') {
      // Two hands, one bottle. It jumps out of both of them.
      const u = Math.min(1, D.t / 26);
      pair.forEach((p, i) => {
        p.lying = false;
        p.x = p.from.x + (D.vial.x - D.side * (i ? -34 : 34) * D.side - p.from.x) * u;
        p.y = p.from.y + (26 + (i ? 16 : -14) - p.from.y) * u;
        p.facing = p.x < D.vial.x ? 1 : -1;
        p.speed = 0;
        p.reach = D.t > 14;
      });
      const f = Math.max(0, D.t - 16) / 62;
      D.vial.z = Math.max(0, 4 * 205 * f * (1 - f)) + 24 * Math.min(1, D.t / 16);
      D.vial.x = D.flick + (f > 0.55 ? (D.winner.x - D.flick) * ((f - 0.55) / 0.45) : 0);
      D.vial.spin = D.t * 0.32;
      if (D.t < 78) return;
      const winner = D.winner,
        loser = winner === a ? b : a;
      D.phase = 'over';
      D.vial = null;
      winner.poison = winner.full = 0;
      winner.reach = false;
      winner.cures++;
      this.slowdown(10, 0.4);
      this.turn(loser, { last: true, rival: winner });
    }
  }
  launch(p, blocked) {
    const D = this.duel;
    const side = p === D.a ? -1 : 1;
    const used = new Set((D.leaps || []).map((L) => L.z));
    let z = null,
      low = Infinity;
    for (const e of D.ring) {
      if (used.has(e)) continue;
      const d = Math.hypot(e.x - side * 250, e.y);
      if (d < low) {
        low = d;
        z = e;
      }
    }
    if (!z) z = D.ring[0];
    if (!z) return;
    z.state = 'leap';
    (D.leaps ||= []).push({ z, p, side, blocked, t: 0, from: { x: z.x, y: z.y } });
    this.emit('leap', z, { rival: p });
  }
  leap(L) {
    const { z, p, side, blocked } = L;
    L.t++;
    const u = Math.min(1, L.t / 26);
    z.facing = -side;
    if (L.t <= 26) {
      z.x = L.from.x + (p.x + side * 34 - L.from.x) * u;
      z.y = L.from.y + (p.y - L.from.y) * u;
      z.z = Math.sin(u * Math.PI) * 70;
      z.biting = true;
      if (L.t === 20 && blocked) p.swing = 18;
      if (L.t === 26) {
        z.z = 0;
        z.biting = false;
        if (blocked) this.emit('smack', p, { by: z });
        else L.t = 60;
        if (!blocked) z.state = 'ring';
      }
      return;
    }
    const k = (L.t - 26) / 33;
    z.x = p.x + side * (34 + 230 * k);
    z.y = p.y;
    z.z = Math.sin(Math.min(1, k) * Math.PI) * 90;
    z.down = 20;
    if (L.t >= 59) {
      z.state = 'ring';
      z.z = 0;
      z.down = 0;
    }
  }

  // ------------------------------------------------------------------ a step
  advance() {
    this.events = [];
    this.tick++;
    this.real += 1 / 60 / this.tempo;
    if (this.slow) this.slow--;
    if (this.left <= this.goal) return true;
    if (!this.half && this.time >= (this.main + 12) / 2) this.half = this.safest();
    for (const e of this.entities) if (e.swing) e.swing--;
    if (this.duel) {
      this.stepDuel();
      return this.left <= this.goal;
    }
    // The fog keeps quiet until the gate is down, then it comes in waves.
    if (this.broken) {
      const since = (this.tick - this.broken) / 60 - 1.5;
      const wave = Math.floor(since / 5.5);
      if (since > 0 && wave !== this.phase - 1 && this.phase < 4) {
        this.phase = wave + 1;
        this.emit('fog', null, { wave: this.phase });
      }
      const u = Math.min(1, Math.max(0, since - Math.max(0, this.phase - 1) * 5.5) / 2.4);
      if (this.phase)
        this.radius = Math.min(this.radius, 500 - 72 * (this.phase - 1 + u * u * (3 - 2 * u)));
    }
    const humans = this.humans;
    const zombies = this.entities.filter((e) => e.isZombie);
    if (!this.siege && !this.broken && this.time >= this.siegeAt && this.left > 1) {
      const busy = humans.some((h) => h.state === 'held' || h.state === 'help' || (h.poison && !this.crowd));
      if (!busy || this.time > this.siegeAt + 4.5) this.beginSiege();
    }
    if (this.siege) this.stepSiege();
    const prey = humans.filter((h) => !h.poison && h.state !== 'held' && h.state !== 'gate');
    for (const e of this.entities) {
      if (e.push && e.push.x !== undefined) {
        e.x += e.push.x;
        e.y += e.push.y;
        e.push.x *= 0.9;
        e.push.y *= 0.9;
      }
      if (e.isZombie) {
        if (e.state !== 'run') continue;
        if (e.rest > 0) {
          e.rest--;
          if (!e.rest) {
            e.down = 0;
            e.rising = false;
            e.push = null;
          }
          continue;
        }
        this.hunt(e, prey);
      } else {
        if (e.state === 'gate') continue;
        if (e.state === 'held') {
          this.struggle(e);
          continue;
        }
        if (e.state === 'shoved') {
          e.speed *= 0.93;
          if (--e.t <= 0) {
            e.state = 'run';
            e.think = 0;
          }
        } else if (e.state === 'help') this.help(e);
        else this.escape(e, zombies, humans);
        if (e.state === 'held') continue;
      }
      this.walk(e);
    }
    for (const h of humans) this.stepPoison(h);
    this.stepVials();
    // Resolve crowd pressure before constraining everyone to the safe zone.
    // With few left there is room to stand apart, so that every face can be seen.
    const gap = this.entities.length > 40 ? 48 : this.entities.length > 22 ? 62 : 88;
    for (const group of [humans, zombies]) {
      for (let i = 0; i < group.length; i++) {
        const a = group[i];
        if (a.state === 'gate' || a.state === 'held' || a.state === 'outside' || a.state === 'leave' || a.state === 'grab') continue;
        for (let j = i + 1; j < group.length; j++) {
          const b = group[j],
            dx = b.x - a.x,
            dy = b.y - a.y;
          const dd = dx * dx + dy * dy;
          if (dd >= gap * gap || !dd || !['run', 'shoved'].includes(b.state)) continue;
          const push = (gap / Math.sqrt(dd) - 1) * (gap > 80 ? 0.12 : 0.2);
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
        }
      }
    }
    for (const e of this.entities) {
      if (e.state === 'outside' || e.state === 'leave' || e.state === 'gate') continue;
      const d = Math.hypot(e.x, e.y);
      const limit = this.radius - 18;
      if (d > limit) {
        e.x *= limit / d;
        e.y *= limit / d;
      }
    }
    if (!this.siege) this.contacts(prey, zombies);
    if (
      this.left <= this.keep &&
      this.time > 20 &&
      this.broken &&
      this.tick - this.broken > 150 &&
      this.tick - this.lastOut > 50 &&
      !this.humans.some((h) => h.state === 'held' || h.state === 'help')
    )
      this.beginDuel();
    return this.left <= this.goal;
  }
  contacts(prey, zombies) {
    const calm = this.time < 2.5 ? Infinity : 0;
    if (calm) return;
    // At most a few struggles at a time, or nobody can follow them.
    let open = (this.count > 30 ? 14 : this.count > 8 ? 6 : 2) - this.humans.filter((h) => h.state === 'held').length;
    // Start the round at another person every time, so that no seat is always first in line.
    for (let i = 0; i < prey.length && open > 0; i++) {
      const h = prey[(i + this.tick) % prey.length];
      if (h.isZombie || h.poison || h.state === 'held') continue;
      for (const z of zombies) {
        if (z.rest || z.state !== 'run' || (z.x - h.x) ** 2 + (z.y - h.y) ** 2 > 38 ** 2) continue;
        if (this.tick < (h.immune || 0)) continue;
        h.immune = this.tick + 150;
        this.grab(z, h);
        open--;
        break;
      }
    }
  }
  // Who looks best right now? Only used for the ranking and to measure how open a match is.
  safest() {
    const zombies = this.entities.filter((e) => e.isZombie);
    const room = (h) =>
      (h.poison ? -9999 : 0) +
      (h.dose ? 900 : 0) +
      Math.min(600, ...zombies.map((z) => this.between(z, h)));
    return this.humans.sort((p, q) => room(q) - room(p) || p.seat - q.seat)[0];
  }
}
if (typeof module !== 'undefined') module.exports = Outbreak;
