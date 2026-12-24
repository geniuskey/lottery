// Feet are in world coordinates. Perspective shortens the floor's depth.
const Chase = (() => {
  const dt = 1 / 60,
    depth = 1.45;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const distance = (a, b) => Math.hypot(b.x - a.x, (b.y - a.y) * depth);
  const punches = {
    jab: { name: '잽', load: 8, swing: 6, recover: 19, power: 1 },
    straight: { name: '스트레이트', load: 11, swing: 7, recover: 22, power: 1 },
    hook: { name: '훅', load: 14, swing: 8, recover: 25, power: 2 },
    body: { name: '보디', load: 10, swing: 7, recover: 20, power: 1 },
    upper: { name: '어퍼컷', load: 15, swing: 9, recover: 26, power: 2 },
    slam: { name: '내려찍기', load: 18, swing: 9, recover: 23, power: 2 },
  };
  // Crates and fingers on the ledge get a downward blow of their own.
  punches.smash = { name: '상자 부수기', load: 22, swing: 8, recover: 22, power: 1 };
  punches.stomp = { name: '손가락 내려찍기', load: 40, swing: 8, recover: 24, power: 2 };
  const strikes = ['jab', 'straight', 'body', 'hook', 'upper'];
  const slamRadius = 265;
  const koTicks = 60;
  // The front of the roof has no railing.
  const rim = 757;
  // Horizontal impulse multiplier, upward velocity and angular velocity (radians/s).
  const launch = {
    jab: [0.67, 640, 11],
    straight: [0.86, 710, 10],
    body: [0.72, 550, 13],
    hook: [0.62, 760, 16],
    upper: [0.4, 925, 9],
    slam: [0.57, 785, 12],
    stomp: [0.4, 300, 6],
    bowl: [0.6, 820, 14],
  };

  // Only the KO body moves after contact. Original runner positions, timers and RNG
  // stay in the match, including during the last second after the clock stops.
  function launchKO(p, type, approachX, approachY) {
    const [force, lift, spin] = launch[type];
    const side = Math.sign(p.vx || p.dir);
    const curve = type === 'hook' ? side * 0.4 : 0;
    return {
      x: p.x,
      y: p.y,
      z: 0,
      vx: ((p.vx - curve * p.vy) * force + approachX * 0.24) / dt,
      vy: ((p.vy + curve * p.vx) * force + approachY * 0.24) / dt,
      vz: lift,
      angle: 0,
      spin: side * spin,
      hits: 0,
      impact: null,
    };
  }

  function fly(p) {
    const b = p.fall;
    p.age++;
    b.x += b.vx * dt;
    b.y += (b.vy * dt) / depth;
    b.angle += b.spin * dt;
    if (b.hits === 2) {
      const drag = Math.exp(-10 * dt);
      b.vx *= drag;
      b.vy *= drag;
      b.spin *= drag;
      return;
    }
    b.vz -= 2600 * dt;
    b.z += b.vz * dt;
    if (b.z <= 0) {
      b.z = 0;
      b.hits++;
      b.impact = { x: b.x, y: b.y, z: 0, age: p.age, wall: false };
      b.vz = b.hits === 1 ? -b.vz * 0.32 : 0;
      b.vx *= 0.55;
      b.vy *= 0.55;
      b.spin *= 0.52;
    }
  }

  function collide(a, b, diameter) {
    const dx = b.x - a.x,
      dy = (b.y - a.y) * depth,
      dz = b.z - a.z;
    const reachSq = diameter * diameter - dz * dz;
    const dSq = dx * dx + dy * dy;
    if (dSq >= reachSq) return;
    const d = Math.sqrt(dSq);
    const nx = d ? dx / d : 1,
      ny = d ? dy / d : 0;
    const push = (Math.sqrt(reachSq) - d) / 2;
    a.x -= nx * push;
    a.y -= (ny * push) / depth;
    b.x += nx * push;
    b.y += (ny * push) / depth;
    const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (closing <= 0) return;
    const impulse = 0.78 * closing;
    a.vx -= nx * impulse;
    a.vy -= ny * impulse;
    b.vx += nx * impulse;
    b.vy += ny * impulse;
  }

  function rebound(p, bounds) {
    const b = p.fall;
    const x = clamp(b.x, bounds.left, bounds.right);
    const y = clamp(b.y, bounds.top, bounds.bottom);
    if (x === b.x && y === b.y) return;
    const hitX = (b.x - x) * b.vx > 0;
    const hitY = (b.y - y) * b.vy > 0;
    b.x = x;
    b.y = y;
    if (!hitX && !hitY) return;
    if (hitX) b.vx *= -0.62;
    if (hitY) b.vy *= -0.62;
    b.spin *= hitX ? -0.78 : 0.87;
    b.impact = { x, y, z: b.z, age: p.age, wall: true };
  }
  // In sprite coordinates both arm segments keep a fixed length. Solve the elbow
  // on the outside of the guard, limiting the wrist to the reachable circle.
  const armLength = 7.5;
  function armPose(sx, sy, wx, wy, side) {
    const dx = wx - sx,
      dy = wy - sy,
      d = Math.hypot(dx, dy);
    const nx = d ? dx / d : side,
      ny = d ? dy / d : 0;
    const reach = clamp(d, 0.5, 2 * armLength - 0.03);
    const bend = side * Math.sqrt(armLength * armLength - (reach * reach) / 4);
    return {
      sx,
      sy,
      ex: sx + (nx * reach) / 2 - ny * bend,
      ey: sy + (ny * reach) / 2 + nx * bend,
      wx: sx + nx * reach,
      wy: sy + ny * reach,
    };
  }
  function generator(seed) {
    let x = seed | 0;
    return () => {
      x = (x + 0x6d2b79f5) | 0;
      let z = Math.imul(x ^ (x >>> 15), 1 | x);
      z ^= z + Math.imul(z ^ (z >>> 7), 61 | z);
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    };
  }
  const boss = () => ({
    id: -1,
    x: 600,
    y: 517,
    dir: 1,
    step: 0,
    dash: 0,
    charge: 0,
    roar: 0,
    tired: 0,
    search: 0,
    rage: 0,
    attack: null,
    target: null,
  });
  function lineup(names, hp) {
    const count = names.length;
    const cols = count <= 6 ? 1 : Math.ceil(Math.sqrt(count / 2.5));
    const rows = Math.ceil(count / (2 * cols));
    return names.map(({ id, label }, i) => {
      const side = i % 2 ? 1 : -1;
      const row = Math.floor(i / (2 * cols)),
        col = Math.floor(i / 2) % cols;
      const t = rows === 1 ? 0.5 : row / (rows - 1);
      const inner = cols === 2 ? 235 : cols === 3 ? 199 : 159;
      const spread =
        cols === 1 ? 280 + Math.sin(t * Math.PI) * 94 : inner + (col * (495 - inner)) / (cols - 1);
      return {
        id,
        label,
        x: 600 + side * spread,
        y: rows === 1 ? 528 : rows === 2 ? 436 + t * 208 : rows === 3 ? 392 + t * 293 : 342 + t * 353,
        dir: -side,
        hp,
        maxHp: hp,
        active: true,
        vx: 0,
        vy: 0,
        step: 0,
        state: 'run',
        t: 0,
        z: 0,
        dodges: 0,
        shoves: 0,
        saves: 0,
        age: 0,
      };
    });
  }
  function match(names, goal, hp, seed) {
    const random = generator(seed),
      hunter = boss(),
      players = lineup(names, hp);
    const count = players.length;
    // One shuffle decides who stands where. Everything below works on the
    // seats in `field`, so names, ids and input order can never matter.
    const spots = players.map(({ x, y, dir }) => ({ x, y, dir }));
    const field = [];
    for (const p of players) {
      let seat = Math.floor(random() * count);
      while (field[seat]) seat = (seat + 1) % count;
      field[seat] = p;
    }
    field.forEach((p, seat) => {
      Object.assign(p, spots[seat]);
      Object.assign(p, { tie: seat, side: random() < 0.5 ? -1 : 1, wander: 0, wind: 1, grudge: 0 });
      Object.assign(p, { dodgeAt: 0, shoveAt: 0, hideAt: 0, calm: 0, hung: false, crate: null });
    });
    const keep = goal + 1; // Two people fight for the last place.
    const mainTime = 19.6 + hp * 0.25 - clamp((count - 8) * 0.5, 0, 6.5);
    const unit = 0.55 * hp ** 0.6;
    const heal = Math.max(1, Math.round(hp / 4));
    const crowd = 9;
    const bounds = { left: 85, right: 1115, top: 310, bottom: 696 };
    const out = [],
      airborne = [],
      crates = [],
      items = [];
    let tick = 0,
      real = 0,
      slow = 0,
      pace = 1,
      alive = field.slice(),
      acceleration = 0,
      events = [],
      lock = 0,
      dashWait = 55,
      attacks = 0,
      misses = 0,
      breath = 0,
      rages = 0,
      rageWait = 690 + Math.floor(random() * 150),
      darkAt = 1000 + Math.floor(random() * 140),
      dark = 0,
      stock = 1,
      nextDrop = 760 + Math.floor(random() * 160),
      duel = null,
      half = null;

    const emit = (kind, p, more) => events.push({ kind, p, ...more });
    const free = (p) => p.active && p.state === 'run';
    // The match runs slower for a few ticks. It is part of the simulation, so a
    // replay slows down at exactly the same places.
    function slowdown(ticks, tempo) {
      if (!duel && tick * dt > mainTime + 5) return;
      slow = ticks;
      pace = tempo;
    }
    function contain(p) {
      p.x = clamp(p.x, bounds.left, bounds.right);
      p.y = clamp(p.y, bounds.top, bounds.bottom);
    }
    function move(p, vx, vy) {
      p.x += vx;
      p.y += vy / depth;
      if (Math.abs(vx) > 0.48) p.dir = Math.sign(vx);
      p.step += Math.hypot(vx, vy) * 0.042;
      contain(p);
    }
    function set(p, state, t = 0) {
      if (p.crate && state !== 'hide') {
        if (p.crate.guest === p) p.crate.guest = null;
        p.crate = null;
      }
      p.state = state;
      p.t = t;
      if (state === 'run') p.z = 0;
    }

    // How far the chaser is behind schedule, counted in lives. It only counts
    // heads and hearts, never whose they are.
    function pressure() {
      let left = 0;
      for (const p of alive) left += p.hp;
      const total = count * hp;
      const u = clamp((tick * dt - 4) / (mainTime - 7), 0, 1);
      const want = total + (keep * hp * 0.3 - total) * u ** 0.85;
      const late = Math.max(0, tick * dt - mainTime + 3) * 0.4;
      return clamp((left - want) / hp / Math.max(1, count * 0.035), -1, 1.6) + Math.min(3, late);
    }

    // ---------------------------------------------------------------- crates
    function place(z) {
      for (let tries = 0; tries < 30; tries++) {
        const x = bounds.left + 110 + random() * (bounds.right - bounds.left - 220);
        const y = bounds.top + 60 + random() * (bounds.bottom - bounds.top - 125);
        if (distance({ x, y }, hunter) < 150) continue;
        if (crates.some((c) => distance(c, { x, y }) < 190)) continue;
        crates.push({ x, y, z, look: crates.length % 2, guest: null });
        return;
      }
    }
    function burst(c, by) {
      const i = crates.indexOf(c);
      if (i < 0) return;
      crates.splice(i, 1);
      emit('crate', c, { x: c.x, y: c.y });
      const p = c.guest;
      if (p?.active) {
        const side = Math.sign(c.x - hunter.x) || p.side;
        set(p, 'shoved', 20);
        p.vx = side * 10;
        p.vy = -5;
        emit('found', p, { by });
      }
      if (items.length < 3 && random() < (pressure() > 0.6 ? 0.35 : 0.75)) items.push({ x: c.x, y: c.y, t: 0 });
    }
    function stockUp() {
      for (const c of crates) {
        if (!c.z) continue;
        c.z = Math.max(0, c.z - 13);
        if (!c.z) emit('thud', c);
      }
      if (tick < nextDrop || dark) return;
      nextDrop = tick + 640;
      const want = count > 14 ? 5 : 3;
      if (crates.length >= want) return;
      while (crates.length < want && stock < 30) {
        stock++;
        place(620 + 130 * crates.length);
        if (stock % 7 === 0) break;
      }
      emit('supply', hunter);
    }

    // --------------------------------------------------------------- runners
    function trip(p, ticks = 34) {
      set(p, 'trip', ticks);
      p.vx *= 0.9;
      p.vy *= 0.9;
    }
    function prizeFor(p) {
      // Somebody who is not being chased goes for a heart on the floor.
      let best = null,
        near = 390;
      for (const it of items) {
        const d = distance(p, it) - (p.hp < p.maxHp ? 90 : 0);
        if (d < near) {
          near = d;
          best = it;
        }
      }
      return best;
    }
    function pick(p) {
      const i = items.findIndex((it) => it.t > 12 && distance(p, it) < 34);
      if (i < 0) return;
      const [it] = items.splice(i, 1);
      const rival = alive.find((q) => q !== p && free(q) && q.prize === it && distance(p, q) < 105);
      const gain = Math.min(heal, p.maxHp - p.hp);
      p.hp += gain;
      p.wind = 1;
      p.grudge += 0.5;
      if (rival) {
        trip(rival, 26);
        rival.vx = Math.sign(rival.x - p.x || p.side) * 6;
      }
      emit('heart', p, { rival, gain });
    }
    function hideout(p, d) {
      if (p.hideAt > tick || d < 120 || d > 360 || p.wind > 0.72) return null;
      let best = null,
        near = 235;
      for (const c of crates) {
        if (c.z) continue;
        const own = distance(p, c);
        if (own < near && own < distance(hunter, c) + 20) {
          near = own;
          best = c;
        }
      }
      return best;
    }
    function sneak(p) {
      const c = p.crate;
      if (!c || !crates.includes(c)) return set(p, 'run');
      const dx = c.x - p.x,
        dy = (c.y - 24 - p.y) * depth,
        d = Math.hypot(dx, dy);
      if (d > 7) {
        const speed = Math.min(d, 6.4);
        move(p, (dx / d) * speed, (dy / d) * speed);
        if (p.t > 60) set(p, 'run');
        p.t++;
        if (d - speed > 7) return;
        if (c.guest && c.guest !== p) {
          // No room for two: the newcomer throws the first one out.
          const q = c.guest;
          set(q, 'shoved', 16);
          const a = Math.atan2((hunter.y - q.y) * depth, hunter.x - q.x);
          q.vx = Math.cos(a) * 9;
          q.vy = Math.sin(a) * 9;
          p.shoves++;
          if (hunter.target === p) aim(q);
          emit('evict', p, { rival: q });
        } else {
          emit('hide', p);
          if (hunter.target === p && !hunter.attack && !hunter.charge && !hunter.dash) {
            hunter.search = 50;
            emit('search', p);
          }
        }
        c.guest = p;
        p.t = 100;
        p.crouch = true;
        return;
      }
      p.crouch = true;
      if (hunter.target !== p && --p.t < 40) {
        p.hideAt = tick + 420;
        p.crouch = false;
        emit('escape', p);
        set(p, 'run');
      }
    }
    function flee(p) {
      const h = hunter;
      if (p.t > 0 && p.state !== 'hide' && p.state !== 'hang') p.t--;
      switch (p.state) {
        case 'dash':
        case 'slide':
          move(p, p.vx, p.vy);
          if (!p.t) {
            const was = p.state;
            set(p, duel ? 'mark' : 'run');
            // Showing off is free, but the chaser does not forget it.
            if (was === 'slide' && !duel && random() < 0.4) {
              set(p, 'taunt', 38);
              p.grudge += 1;
              emit('taunt', p);
            }
          }
          return;
        case 'stun':
        case 'trip':
        case 'shoved':
          move(p, p.vx, p.vy);
          p.vx *= 0.88;
          p.vy *= 0.88;
          if (!p.t) {
            if (p.state === 'shoved') trip(p, 24);
            else set(p, 'run');
            p.calm = tick + 45;
          }
          return;
        case 'shove':
          move(p, p.vx, p.vy);
        // falls through
        case 'taunt':
          if (!p.t) set(p, 'run');
          return;
        case 'hide':
          return sneak(p);
        case 'hang':
          return dangle(p);
        case 'fling':
          return fling(p);
      }
      const dx = p.x - h.x,
        dy = (p.y - h.y) * depth,
        d = Math.hypot(dx, dy) || 1;
      const hunted = p === h.target && !h.search && !h.tired && !dark;
      if (--p.wander <= 0) {
        p.wander = 35 + Math.floor(random() * 65);
        p.angle = random() * Math.PI * 2;
        p.side = random() < 0.5 ? -1 : 1;
      }
      let x = Math.cos(p.angle),
        y = Math.sin(p.angle);
      let quick = !dark && (d < 215 || hunted);
      if (hunted) p.wind = Math.max(0, p.wind - 0.0075);
      else p.wind = Math.min(1, p.wind + 0.006);
      if (hunted && tick > 240) {
        const c = hideout(p, d);
        if (c && random() < 0.08) {
          set(p, 'hide', 0);
          p.crate = c;
          p.crouch = false;
          p.hideAt = tick + 420;
          return;
        }
        // Legs give way when somebody has been chased for too long.
        if (d > 125 && d < 260 && p.wind < 0.45 && tick > p.calm && random() < 0.007) {
          trip(p);
          p.wind = 0.7;
          p.calm = tick + 260;
          emit('trip', p);
          return;
        }
      }
      p.prize = hunted || dark ? null : prizeFor(p);
      if (p.prize) {
        const it = p.prize;
        x = (it.x - p.x) / 60;
        y = ((it.y - p.y) * depth) / 60;
        const n = Math.max(1, Math.hypot(x, y));
        x /= n;
        y /= n;
        quick = true;
        if (d < 170) {
          x += (dx / d) * 0.7;
          y += (dy / d) * 0.7;
        }
      } else if (quick) {
        x = (dx - dy * p.side * 0.57) / d;
        y = (dy + dx * p.side * 0.57) / d;
      }
      // Turn along a wall before hitting it, leaving a route out of corners.
      const repel = (gap) => Math.max(0, 1 - gap / 85) * 1.65;
      if (!quick) {
        x += ((bounds.left + bounds.right) / 2 - p.x) * 0.0015;
        y += (503 - p.y) * 0.0018;
      }
      if (!p.prize) {
        x += repel(p.x - bounds.left) - repel(bounds.right - p.x);
        y += repel(p.y - bounds.top) - repel(bounds.bottom - p.y);
      }
      if (hunted && Math.abs(dx) < 70 && d < 195) x += p.side * 0.86;
      let speed = quick ? (hunted ? 4.2 + 1.7 * p.wind : 3.9) : dark ? 1.35 : 1.8;
      if (h.roar) speed *= 0.3;
      speed /= Math.max(0.3, Math.hypot(x, y));
      p.vx += (x * speed - p.vx) * 0.23;
      p.vy += (y * speed - p.vy) * 0.23;
      move(p, p.vx, p.vy);
      pick(p);
    }
    function solid(p, gap) {
      for (const c of crates) {
        if (c.z || p.crate === c) continue;
        const dx = p.x - c.x,
          dy = (p.y - c.y) * depth,
          d = Math.hypot(dx, dy) || 1;
        if (d >= gap) continue;
        // Slide round the box instead of getting stuck on it.
        const push = gap - d;
        p.x += (dx / d) * push - (dy / d) * push * 0.6 * (p.side || 1);
        p.y += ((dy / d) * push + (dx / d) * push * 0.6 * (p.side || 1)) / depth;
        contain(p);
      }
    }
    function separate() {
      // Reserve enough screen space for the helmets, including runners in adjacent lanes.
      const gap = clamp(300 / Math.sqrt(alive.length), 55, 118);
      for (let i = 0; i < alive.length; i++) {
        const a = alive[i];
        if (a.state !== 'run' && a.state !== 'stun') continue;
        for (let j = i + 1; j < alive.length; j++) {
          const b = alive[j];
          if (b.state !== 'run' && b.state !== 'stun') continue;
          const dx = b.x - a.x,
            dy = (b.y - a.y) * 0.91;
          if (dx * dx + dy * dy >= gap * gap) continue;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          const push = (gap / d - 1) * 0.5;
          if (dark && d < 52 && a.calm < tick && b.calm < tick && alive.length < crowd) {
            a.calm = b.calm = tick + 200;
            emit('bump', a, { rival: b });
          }
          a.x -= dx * push;
          a.y -= (dy * push) / 0.91;
          b.x += dx * push;
          b.y += (dy * push) / 0.91;
          contain(b);
        }
        contain(a);
      }
    }

    // ----------------------------------------------------------- the ledge
    function fling(p) {
      const f = p.flight;
      const u = 1 - p.t / f.ticks;
      p.x = f.x + (f.tx - f.x) * u;
      p.y = f.y + (f.ty - f.y) * u;
      p.z = 4 * f.high * u * (1 - u);
      if (p.t) return;
      p.z = 0;
      if (f.hang) {
        p.state = 'hang';
        p.t = 0;
        p.grip = 150 + Math.floor(random() * 50);
        emit('hang', p);
      } else {
        set(p, duel ? 'mark' : 'run');
        emit('land', p);
      }
    }
    function toss(p, tx, ty, ticks, high, hang) {
      set(p, 'fling', ticks);
      p.flight = { x: p.x, y: p.y, tx, ty, ticks, high, hang };
    }
    function dangle(p) {
      p.t++;
      if (duel) return;
      const a = hunter.attack;
      if (a?.type === 'stomp' && a.target === p) return;
      if (p.t < p.grip) return;
      p.saves++;
      p.wind = 1;
      p.calm = tick + 120;
      toss(p, p.x, 676, 18, 46, false);
      emit('climb', p);
    }
    function drop(p) {
      p.fall = { x: p.x, y: p.y, z: 0, vx: 0, vy: 0, vz: 0, angle: 0, spin: 0, hits: 0, impact: null, drop: 1 };
    }

    function stepFalls() {
      if (!airborne.length) return;
      const diameter = clamp(220 / Math.sqrt(alive.length), 32, 77);
      const bouncing = airborne.filter((p) => !p.fall.drop && !p.fall.star);
      for (const p of airborne) {
        const b = p.fall;
        if (b.drop) {
          // Down the front of the tower, into the lights of the street.
          p.age++;
          b.vz -= 0.36;
          b.z += b.vz;
          b.angle += 0.03 * p.side;
        } else if (b.star) {
          p.age++;
          const u = p.age / koTicks;
          b.x = b.fx + (b.tx - b.fx) * u;
          b.y = b.fy;
          b.z = b.tz * Math.sin((u * Math.PI) / 2);
          b.angle += 0.33 * p.side;
        } else fly(p);
      }
      for (let i = 0; i < bouncing.length; i++) {
        const p = bouncing[i];
        for (let j = i + 1; j < bouncing.length; j++) collide(p.fall, bouncing[j].fall, diameter);
        rebound(p, bounds);
      }
      while (airborne[0]?.age >= koTicks) airborne.shift();
    }

    // ----------------------------------------------------------- the chaser
    function aim(p) {
      hunter.target = p;
      lock = 125;
      breath = 0;
      hunter.search = 0;
    }
    function choose() {
      const h = hunter;
      const old = h.target;
      let best = null,
        low = Infinity;
      for (const p of alive) {
        if (p.state === 'hide' && p.crouch) continue;
        if (p.state === 'fling') continue;
        // Close is good, but a runner who made a fool of him, or who still
        // looks fresh, is worth a detour. That is what makes a lead fragile.
        let score = distance(h, p) + random() * 260 - p.grudge * 75 - (150 * p.hp) / p.maxHp;
        if (p === old && alive.length > 2) score += 170;
        if (p.state === 'hang') score -= 160;
        if (score < low) {
          low = score;
          best = p;
        }
      }
      return best || alive[Math.floor(random() * alive.length)];
    }
    function neighbour(p, reach) {
      let best = null,
        near = reach;
      for (const q of alive) {
        if (q === p || !free(q) || q === hunter.target) continue;
        const d = distance(p, q);
        if (d < near && distance(q, hunter) < 260) {
          near = d;
          best = q;
        }
      }
      return best;
    }
    function escapeRoute(p, turn, force, ticks, state) {
      p.vx = Math.cos(turn) * force;
      p.vy = Math.sin(turn) * force;
      set(p, state, ticks);
    }
    function dodge(p) {
      const angle = Math.atan2((p.y - hunter.y) * depth, p.x - hunter.x);
      const options = [angle + p.side * 1.35, angle - p.side * 1.35, angle];
      const room = (dir) =>
        Math.min(
          p.x + 132 * Math.cos(dir) - bounds.left,
          bounds.right - p.x - 132 * Math.cos(dir),
          (p.y - bounds.top) * depth + 132 * Math.sin(dir),
          (bounds.bottom - p.y) * depth - 132 * Math.sin(dir),
        );
      const turn = options.find((dir) => room(dir) >= 0) ?? options.sort((a, b) => room(b) - room(a))[0];
      escapeRoute(p, turn, 11, 12, 'dash');
    }
    function nerve(p, push) {
      let chance = 0.5 - 0.2 * push + 0.12 * (p.wind - 0.5) - (hunter.rage ? 0.08 : 0);
      if (tick < 420) chance += 0.25;
      if (p.state === 'trip') chance -= 0.18;
      if (p.dodgeAt > tick) chance -= 0.16;
      return clamp(chance - 0.03 * Math.max(0, tick * dt - mainTime), 0.03, 0.88);
    }
    function windup(p, dx, dy, d) {
      const push = pressure();
      if (p.state === 'hang') return stompAt(p, dx, dy, d);
      // In a crowd the double-glove slam clears some space.
      const slam = attacks % 3 === 2 && (alive.length >= crowd || (alive.length > keep + 1 && push > 1.2));
      const type = slam ? 'slam' : strikes[Math.floor(random() * (tick < 420 ? 3 : strikes.length))];
      const spec = punches[type];
      const speed = (alive.length >= crowd ? 0.76 : 1.25 - 0.22 * acceleration) * (hunter.rage ? 0.74 : 1);
      const rest = (hunter.rage ? 0.6 : 1) * (1 - 0.3 * clamp(push, 0, 1.6));
      const load = Math.ceil(spec.load * speed),
        contact = load + spec.swing;
      const a = {
        type,
        target: p,
        age: 0,
        load,
        contact,
        end: contact + Math.ceil(spec.recover * speed * rest),
        nx: dx / d,
        ny: dy / d,
        dir: hunter.dir,
        reach: alive.length >= crowd ? 74 : 92,
        evading: false,
        slide: false,
      };
      hunter.attack = a;
      attacks++;
      emit('windup', p, { type });
      if (slam) return;
      const q = tick > 300 && p.shoveAt < tick && free(p) ? neighbour(p, 178) : null;
      if (q && random() < 0.8) return shove(p, q, a);
      if (tick > 420 && !hunter.rage && alive.length > keep && alive.length < crowd && random() < 0.09) {
        // A feint: the glove stops short and somebody else is run down.
        a.fake = true;
        if (free(p)) {
          a.evading = true;
          dodge(p);
        }
        return;
      }
      if (random() > nerve(p, push)) return;
      if (p.state !== 'run' && p.state !== 'trip' && p.state !== 'taunt') return;
      a.evading = true;
      p.dodgeAt = tick + 155;
      if (p.state === 'run' && random() < 0.55 && d > 60) a.slide = true;
      else dodge(p);
    }
    function shove(p, q, a) {
      // He swings the other one round into the glove and takes that place himself.
      set(p, 'shove', 14);
      p.dir = Math.sign(q.x - p.x) || p.dir;
      p.vx = (q.x - p.x) / 17;
      p.vy = ((q.y - p.y) * depth) / 17;
      p.shoves++;
      p.shoveAt = tick + 330;
      p.grudge += 0.5;
      set(q, 'shoved', a.contact + 6);
      a.target = q;
      a.shoved = p;
      // The victim stumbles to exactly where the glove is going to be.
      q.vx = (hunter.x + a.nx * a.reach - q.x) / (a.contact * 0.62);
      q.vy = ((hunter.y - q.y) * depth + a.ny * a.reach) / (a.contact * 0.62);
      aim(q);
      emit('shove', p, { rival: q });
    }
    function stompAt(p, dx, dy, d) {
      const spec = punches.stomp;
      hunter.attack = {
        type: 'stomp',
        target: p,
        age: 0,
        load: spec.load,
        contact: spec.load + spec.swing,
        end: spec.load + spec.swing + spec.recover,
        nx: dx / d,
        ny: dy / d,
        dir: hunter.dir,
        reach: clamp(d, 40, 92),
        evading: random() < (duel ? 0.66 : 0.58 - 0.12 * pressure()),
      };
      emit('stomping', p, { type: 'stomp' });
    }
    function knockOut(p, type, approachX = 0, approachY = 0) {
      p.hp = 0;
      p.active = false;
      set(p, 'out');
      if (type === 'stomp') drop(p);
      else p.fall = launchKO(p, type, approachX, approachY);
      airborne.push(p);
      p.rank = alive.length;
      p.koTime = tick * dt;
      lastOut = tick;
      out.push(p);
      alive = alive.filter((q) => q !== p);
    }
    // Nobody leaves in the opening, and the last two always get their duel.
    // With six or fewer left, one attack takes one person: the others go down, but get up again.
    let lastOut = -999;
    const crowdedExit = () => !duel && alive.length <= 6 && tick - lastOut < (tick * dt > mainTime + 8 ? 55 : 75);
    const mercy = () => tick < 500 || (!duel && alive.length <= keep) || crowdedExit();
    function hurt(p, type, amount, angle, heavy, approachX, approachY, by) {
      const damage = Math.min(p.hp, amount);
      p.hp -= damage;
      p.grudge = 0;
      misses = 0;
      const lucky = !p.hp && crowdedExit();
      if (!p.hp && mercy()) p.hp = 1;
      const front = p.y > 560 && Math.sin(angle) > -0.35;
      const save = !p.hung && front && tick * dt < mainTime + 6 && alive.length <= 14 && !airborne.some((q) => q.fall.drop);
      if (save && (((!p.hp || lucky) && random() < 0.72) || (heavy && random() < 0.3 && !mercy()))) {
        p.hp = Math.max(1, p.hp);
        p.hung = true;
        toss(p, clamp(p.x + Math.cos(angle) * 90, 150, 1050), rim, 24, 70, true);
        emit('hit', p, { type, damage, heavy, edge: true, by });
        slowdown(10, 0.5);
        return;
      }
      const speed = heavy ? 21 : 15;
      const vx = Math.cos(angle) * speed,
        vy = Math.sin(angle) * speed;
      if (!p.hp) {
        p.vx = vx;
        p.vy = vy;
        const place = alive.length;
        knockOut(p, type, approachX, approachY);
        emit('ko', p, { type, damage, heavy, by, place });
        if (alive.length <= 5) slowdown(18, 0.4);
        return;
      }
      set(p, 'stun', lucky ? 34 : 16);
      p.vx = vx;
      p.vy = vy;
      p.wind = 0.85;
      emit('hit', p, { type, damage, heavy, by });
    }
    function rate(power) {
      const push = Math.max(0, pressure());
      const late = Math.max(0, tick * dt - mainTime) * 0.35;
      // Failsafe: long after the planned end one clean hit is enough.
      if (tick * dt > mainTime + 5) return hp;
      return Math.max(1, Math.floor(unit * (power === 2 ? 1.45 : 1) * (1 + push * 0.5 + late) + random()));
    }
    function strike(a) {
      const h = hunter;
      if (a.type === 'smash') {
        burst(a.target, h);
        return;
      }
      if (a.type === 'stomp') return crush(a);
      const slam = a.type === 'slam';
      // Contact is tested against the committed glove position, not the
      // target's new position after a sidestep.
      const x = h.x + a.nx * a.reach,
        y = h.y + (a.ny * a.reach) / depth;
      const hits = slam
        ? alive
            .filter((p) => p.state !== 'hang' && p.state !== 'fling' && distance(h, p) <= slamRadius)
            .sort((p, q) => distance(h, p) - distance(h, q) || p.tie - q.tie)
        : distance({ x, y }, a.target) <= 50
          ? [a.target]
          : [];
      if (slam) {
        emit('slam', h, { type: a.type });
        for (const c of crates.slice()) if (!c.z && distance(h, c) < slamRadius) burst(c, h);
      }
      if (!slam && !hits.includes(a.target)) {
        const p = a.target;
        p.dodges++;
        p.grudge += 1;
        misses++;
        const close = a.slide || distance({ x, y }, p) < 78;
        emit('miss', p, { type: a.type, slide: a.slide, close });
        if (a.slide && alive.length < crowd) slowdown(15, 0.42);
      }
      for (const p of hits) {
        if (alive.length === (duel ? goal : keep) && slam) break;
        const power = punches[a.type].power;
        // Not everybody in the circle feels the whole blow.
        if (slam && random() > 0.62 + 0.2 * pressure()) {
          set(p, 'stun', 14);
          const w = Math.atan2((p.y - h.y) * depth, p.x - h.x);
          p.vx = Math.cos(w) * 12;
          p.vy = Math.sin(w) * 12;
          continue;
        }
        const angle = Math.atan2((p.y - h.y) * depth, p.x - h.x);
        hurt(p, a.type, rate(power), angle, power >= 2, p.vx, p.vy, a.shoved);
      }
    }
    function crush(a) {
      const p = a.target;
      if (p.state !== 'hang') return;
      if (a.evading || (!duel && mercy())) {
        if (duel) return; // The duel stages its own rescue.
        p.saves++;
        p.t = Math.max(p.t, p.grip - 34);
        p.x = clamp(p.x + (p.x > 600 ? -1 : 1) * 74, 130, 1070);
        emit('hold', p);
        slowdown(14, 0.45);
        aim(choose());
        return;
      }
      const place = alive.length;
      knockOut(p, 'stomp');
      emit('ko', p, { type: 'stomp', heavy: true, damage: 1, place });
      slowdown(26, 0.4);
    }
    function advanceAttack(a) {
      a.age++;
      const h = hunter;
      if (a.type !== 'slam' && a.type !== 'stomp' && a.age <= a.contact) {
        const dx = a.target.x - h.x,
          dy = (a.target.y - h.y) * depth;
        const d = Math.hypot(dx, dy) || 1;
        // Step into range during the windup. Commit before the glove leaves guard.
        if (a.age <= a.load && !a.evading && !a.shoved && dx * a.dir >= 0) {
          a.nx = dx / d;
          a.ny = dy / d;
        }
        const reach = a.shoved ? 0 : clamp(dx * a.nx + dy * a.ny - a.reach, 0, a.age <= a.load ? 3.1 : 6.5);
        move(h, a.nx * reach, a.ny * reach);
      }
      if (a.age === a.load) {
        if (a.fake) {
          h.attack = null;
          const next = alive.filter((p) => p !== a.target && free(p));
          const p = next[Math.floor(random() * next.length)];
          if (!p) return;
          emit('fake', a.target, { rival: p });
          aim(p);
          dashWait = 0;
          charge(p, 12);
          return;
        }
        emit('swing', h, { type: a.type });
        if (a.slide && a.target.active) {
          // Under the glove and out behind him, a few ticks before it lands.
          const p = a.target;
          const angle = Math.atan2(-a.ny, -a.nx) + 0.16 * p.side;
          escapeRoute(p, angle, 13.5, 17, 'slide');
        }
      }
      if (a.age === a.contact) strike(a);
      if (a.age > a.contact + 3 && a.age <= a.contact + 12 && a.type !== 'slam' && a.type !== 'stomp') {
        // A short recovery step opens the guard and gives a cornered runner room.
        move(h, -a.nx * 3, -a.ny * 3);
        h.dir = a.dir;
      }
      if (a.age === a.end) {
        h.attack = null;
        lock = 0;
      }
    }
    function charge(p, wait) {
      const h = hunter;
      const dx = p.x - h.x,
        dy = (p.y - h.y) * depth,
        d = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 2) h.dir = Math.sign(dx);
      h.charge = wait;
      h.duration = Math.min(19, Math.max(3, Math.ceil((d - 86) / 17)));
      h.vx = (dx / d) * 17;
      h.vy = (dy / d) * 17;
      dashWait = Math.round(170 - 55 * acceleration);
      emit('charge', p);
    }
    function bowl() {
      // Whoever stands in the lane is bowled over.
      const h = hunter;
      for (const p of alive.slice()) {
        if (p === h.target || h.bowled.has(p) || !free(p) || distance(h, p) > 54) continue;
        h.bowled.add(p);
        const side = Math.sign((p.x - h.x) * -h.vy + (p.y - h.y) * depth * h.vx) || p.side;
        const angle = Math.atan2(h.vy, h.vx) + side * 1.1;
        if (alive.length > crowd && random() < 0.55 + 0.2 * pressure()) {
          hurt(p, 'bowl', rate(1), angle, false, 0, 0);
        } else {
          set(p, 'shoved', 14);
          p.vx = Math.cos(angle) * 10;
          p.vy = Math.sin(angle) * 10;
        }
        emit('bowl', p);
      }
      for (const c of crates.slice()) if (!c.z && distance(h, c) < 60) burst(c, h);
    }
    function mood() {
      const h = hunter;
      if (h.roar) {
        if (!--h.roar) h.rage = 215;
        return true;
      }
      if (h.rage && !--h.rage) {
        h.tired = 74;
        h.attack = null;
        h.charge = h.dash = 0;
        misses = 0;
        emit('tired', h);
      }
      if (h.tired) {
        h.tired--;
        return true;
      }
      const ripe = rages ? tick > rageWait + 760 && misses >= 2 : tick >= rageWait || (tick > 480 && misses >= 3);
      if (ripe && !h.rage && !h.attack && !h.charge && !h.dash && !dark && rages < 2 && tick * dt < mainTime + 1) {
        if (tick > darkAt - 90 && tick < darkAt + 400) return false;
        rages++;
        rageWait = tick;
        h.roar = 50;
        h.search = 0;
        emit('rage', h);
        return true;
      }
      return false;
    }
    function lurk() {
      // Lights out. He walks up behind somebody and waits for the light.
      const h = hunter,
        p = h.target;
      dark--;
      if (dark === 16) emit('flicker', h);
      const tx = p.x - p.dir * 108,
        dx = clamp(tx, bounds.left, bounds.right) - h.x,
        dy = (p.y - h.y) * depth,
        d = Math.hypot(dx, dy);
      if (d > 4) {
        const speed = Math.min(d, 5.6);
        move(h, (dx / d) * speed, (dy / d) * speed);
      }
      h.dir = Math.sign(p.x - h.x) || h.dir;
      if (dark) return;
      emit('lights', p);
      h.search = 0;
      h.pause = 24;
      p.vx = p.vy = 0;
      set(p, 'gasp', 24);
      slowdown(18, 0.45);
      lock = 125;
    }
    function hunt() {
      const h = hunter;
      dashWait--;
      if (dark) return lurk();
      if (h.pause && --h.pause) return;
      if (h.attack) return advanceAttack(h.attack);
      if (mood()) return;
      if (h.charge) {
        h.charge--;
        if (!h.charge) {
          h.dash = h.duration;
          h.bowled = new Set();
          emit('dash', h.target);
        }
        return;
      }
      if (h.dash) {
        move(h, h.vx, h.vy);
        bowl();
        h.dash--;
        if (h.dash && h.target.active && distance(h, h.target) > 103) return;
        h.dash = 0;
      }
      if (alive.length <= keep && tick >= 1380) return;
      if (tick * dt > mainTime + 9) darkAt = Infinity; // Too late for a break.
      if (tick >= darkAt && alive.length > keep && !h.rage && !alive.some((p) => p.state === 'hang')) {
        darkAt = Infinity;
        dark = 235;
        const list = alive.filter((p) => free(p));
        h.target = list[Math.floor(random() * list.length)] || choose();
        for (const p of alive) if (p.state === 'hide') set(p, 'run');
        emit('dark', h);
        return;
      }
      if (h.search) {
        h.search--;
        const c = h.target.crate;
        if (h.search % 15 === 0) h.dir *= -1;
        if (!c) h.search = 0;
        else if (distance(h, c) > 122) {
          const dx = c.x - h.x,
            dy = (c.y - h.y) * depth,
            d = Math.hypot(dx, dy);
          move(h, (dx / d) * 2.6, (dy / d) * 2.6);
        }
        if (h.search) return;
        if (c && random() < 0.52 + 0.15 * pressure()) {
          const dx = c.x - h.x,
            dy = (c.y - h.y) * depth,
            d = Math.hypot(dx, dy) || 1;
          h.dir = Math.sign(dx) || h.dir;
          const { load, swing, recover } = punches.smash;
          h.attack = {
            type: 'smash',
            target: c,
            age: 0,
            load,
            contact: load + swing,
            end: load + swing + recover,
            nx: dx / d,
            ny: dy / d,
            dir: h.dir,
            reach: 92,
          };
          emit('smash', h.target);
          return;
        }
        const hidden = h.target;
        aim(choose());
        if (h.target !== hidden) emit('lost', hidden, { rival: h.target });
        return;
      }
      if (h.target?.state === 'hide' && h.target.crouch) {
        h.search = 50;
        emit('search', h.target);
        return;
      }
      if (!h.target?.active || --lock <= 0 || h.target.state === 'fling') {
        const old = h.target;
        aim(choose());
        // A sudden glance across the roof is followed by a sprint.
        if (random() < 0.3) dashWait = Math.min(dashWait, 0);
        if (old && old.active && old !== h.target && distance(h, h.target) > 260) emit('turn', h.target);
      }
      const p = h.target,
        dx = p.x - h.x,
        dy = (p.y - h.y) * depth,
        d = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 2) h.dir = Math.sign(dx);
      if (d <= (alive.length >= crowd ? 100 : 116) && p.state !== 'hide' && p.state !== 'fling')
        return windup(p, dx, dy, d);
      if (d < 190) {
        if (++breath === 26) emit('breath', p);
      } else breath = Math.max(0, breath - 1);
      if (dashWait <= 0 && d > 224) return charge(p, Math.round(22 - 6 * acceleration));
      const push = clamp(pressure(), -1, 1.6);
      let speed = 5.3 + 1.2 * acceleration + 0.6 * push + Math.min(4, 0.3 * Math.max(0, tick * dt - mainTime - 6)) + (h.rage ? 1.5 : 0);
      if (count > 14) speed += 0.5;
      move(h, (dx / d) * speed, (dy / d) * speed);
    }

    // ------------------------------------------------------------ the finale
    // Two runners, the chaser between them. He looks from one to the other.
    const marks = { left: 372, right: 828, y: 566 };
    function walk(p, x, y, left) {
      const k = 1 / Math.max(1, left);
      const dx = (x - p.x) * k,
        dy = (y - p.y) * k * depth;
      p.x += dx;
      p.y += dy / depth;
      if (Math.abs(dx) > 0.4) p.dir = Math.sign(dx);
      p.step += Math.hypot(dx, dy) * 0.042;
    }
    function enter(phase, t) {
      duel.phase = phase;
      duel.t = t;
    }
    const other = (p) => (p === duel.a ? duel.b : duel.a);
    function beginDuel() {
      const pair = alive.slice().sort((p, q) => p.hp - q.hp || p.tie - q.tie);
      const two = pair.slice(0, 2).sort((p, q) => p.x - q.x || p.tie - q.tie);
      const rest = pair.slice(2);
      const h = hunter;
      Object.assign(h, { attack: null, charge: 0, dash: 0, rage: 0, tired: 0, roar: 0, search: 0, pause: 0 });
      duel = { a: two[0], b: two[1], rest, phase: '', t: 0, looks: [], sway: 0, drift: 0, lead: null, start: tick };
      duel.hp = [two[0].hp, two[1].hp];
      for (const c of crates.slice()) {
        c.guest = null;
        burst(c, h);
      }
      items.length = 0;
      for (const p of alive) {
        set(p, rest.includes(p) ? 'safe' : 'mark');
        p.vx = p.vy = 0;
      }
      h.target = null;
      enter('gather', 104);
      emit('duel', two[0], { rival: two[1], safe: rest.length });
    }
    function plan(turns, first, ratio) {
      let side = random() < 0.5 ? -1 : 1,
        t = first;
      duel.looks = [];
      for (let i = 0; i < turns; i++) {
        duel.looks.push({ side, t: Math.round(t) });
        t = Math.max(8, t * ratio);
        side *= -1;
      }
      enter('look', 0);
      duel.next = 0;
    }
    function gaze() {
      const h = hunter;
      if (duel.t-- > 0) return;
      const look = duel.looks[duel.next++];
      if (look) {
        duel.t = look.t;
        h.dir = look.side;
        h.target = look.side < 0 ? duel.a : duel.b;
        h.target.jolt = tick;
        emit('look', h.target, { left: duel.looks.length - duel.next });
        return;
      }
      swing(h.target, 'straight', 50);
      duel.first = h.target;
      enter('strike', 0);
      emit('chosen', h.target);
    }
    function swing(p, type, load) {
      const h = hunter,
        dx = p.x - h.x,
        dy = (p.y - h.y) * depth,
        d = Math.hypot(dx, dy) || 1;
      h.dir = Math.sign(dx) || h.dir;
      h.target = p;
      // Full hearts steady the legs a little, no more than that.
      const edge = (0.05 * (p.hp - other(p).hp)) / p.maxHp;
      const evading = random() < 0.6 + edge;
      h.attack = {
        type,
        target: p,
        age: 0,
        load,
        contact: load + punches[type].swing,
        end: load + punches[type].swing + 16,
        nx: dx / d,
        ny: dy / d,
        dir: h.dir,
        reach: 92,
        evading,
        slide: evading,
      };
      emit('windup', p, { type, long: load > 30 });
    }
    function stepSwing() {
      const h = hunter,
        a = h.attack,
        p = a.target;
      a.age++;
      if (a.age <= a.contact) {
        const dx = p.x - h.x,
          dy = (p.y - h.y) * depth;
        const step = clamp(dx * a.nx + dy * a.ny - a.reach, 0, a.age <= a.load ? 3.3 : 5);
        h.x += a.nx * step;
        h.y += (a.ny * step) / depth;
        h.step += step * 0.042;
      }
      if (a.age === a.load) {
        emit('swing', h, { type: a.type });
        if (a.slide) escapeRoute(p, Math.atan2(-a.ny, -a.nx) + (duel.phase === 'whip' ? 0.5 : 0.2), 12, 19, 'slide');
        slowdown(18, 0.36);
      }
      if (a.age === a.contact) {
        if (a.evading) {
          p.dodges++;
          emit('miss', p, { type: a.type, slide: true, close: true });
          duel.missed = true;
        } else {
          duel.missed = false;
          const damage = Math.max(0, p.hp - 1);
          p.hp = 1;
          p.hung = true;
          toss(p, clamp(p.x + a.nx * 70, 330, 870), rim, 34, 120, true);
          emit('hit', p, { type: a.type, damage: damage || 1, heavy: true, edge: true });
        }
      }
      return a.age >= a.end;
    }
    function stepDuel() {
      const h = hunter,
        { a, b } = duel;
      bounds.left += (300 - bounds.left) * 0.03;
      bounds.right = 1200 - bounds.left;
      bounds.top += (430 - bounds.top) * 0.03;
      for (const [i, p] of duel.rest.entries()) {
        const x = 600 + (i - (duel.rest.length - 1) / 2) * Math.min(96, 900 / duel.rest.length);
        if (Math.hypot(p.x - x, p.y - 322) > 3) walk(p, x, 322, 20);
        else p.dir = p.x > 600 ? -1 : 1;
      }
      for (const p of [a, b]) {
        if (!p.active) continue;
        if (p.state === 'fling' || p.state === 'slide' || p.state === 'hang') flee(p);
      }
      if (duel.phase === 'gather') {
        const t = duel.t--;
        walk(a, marks.left, marks.y, t);
        walk(b, marks.right, marks.y, t);
        walk(h, 600, marks.y - 14, t);
        if (t > 1) return;
        a.dir = 1;
        b.dir = -1;
        // A match that is already long goes straight to the last shove.
        if (duel.start * dt > 37) return enter('meet', 74);
        plan(5 + Math.floor(random() * 3), 30, 0.84);
        emit('stare', h);
      } else if (duel.phase === 'look') gaze();
      else if (duel.phase === 'strike') {
        if (!stepSwing()) return;
        h.attack = null;
        if (!duel.missed) return enter('march', 0);
        // Spin round without a pause: the other one is next.
        const p = other(duel.first);
        h.dir = Math.sign(p.x - h.x) || 1;
        h.target = p;
        emit('spin', p);
        enter('spin', 15);
      } else if (duel.phase === 'spin') {
        const p = h.target,
          dx = p.x - h.x,
          dy = (p.y - h.y) * depth,
          d = Math.hypot(dx, dy) || 1;
        if (d > 128) {
          const speed = Math.min(15, d - 126);
          h.x += (dx / d) * speed;
          h.y += ((dy / d) * speed) / depth;
          h.step += speed * 0.042;
          h.dash = 1;
          h.vx = (dx / d) * speed;
          h.vy = (dy / d) * speed;
        } else h.dash = 0;
        if (duel.t-- > 0 || d > 130) return;
        h.dash = 0;
        swing(p, 'hook', 18);
        enter('whip', 0);
      } else if (duel.phase === 'whip') {
        if (!stepSwing()) return;
        h.attack = null;
        if (!duel.missed) return enter('march', 0);
        emit('double', a, { rival: b });
        enter('meet', 74);
      } else if (duel.phase === 'march') {
        // Heavy steps towards ten fingers on the ledge.
        const p = h.target;
        duel.t++;
        if (p.state !== 'hang') return;
        const dx = p.x - h.x,
          dy = (680 - h.y) * depth,
          d = Math.hypot(dx, dy);
        const q = other(p);
        if (q.state === 'mark' && Math.abs(q.x - (q === a ? marks.left : marks.right)) > 4 && d > 40)
          walk(q, q === a ? marks.left : marks.right, marks.y, 24);
        q.dir = Math.sign(p.x - q.x) || q.dir;
        if (d > 6) {
          const speed = Math.min(d, 3.4);
          h.x += (dx / d) * speed;
          h.y += ((dy / d) * speed) / depth;
          h.step += speed * 0.05;
          if (Math.abs(dx) > 3) h.dir = Math.sign(dx);
          return;
        }
        stompAt(p, 0, 80, 80);
        Object.assign(h.attack, { load: 58, contact: 66, end: 92 });
        enter('stomp', 0);
      } else if (duel.phase === 'stomp') {
        const at = h.attack,
          p = at.target;
        at.age++;
        if (at.age === at.load) {
          emit('swing', h, { type: 'stomp' });
          slowdown(20, 0.32);
          if (at.evading) {
            // Over his shoulder, just before the glove comes down.
            p.saves++;
            toss(p, p === a ? 470 : 730, marks.y + 22, 34, 210, false);
            emit('vault', p);
          }
        }
        if (at.age === at.contact) {
          if (at.evading) emit('thump', p);
          else crush(at);
        }
        if (at.age < at.end) return;
        h.attack = null;
        enter('meet', 74);
      } else if (duel.phase === 'meet') {
        // Both end up in front of him, and only one of them fits out of the way.
        const t = duel.t--;
        if (t === 74) emit('meet', a, { rival: b });
        if (a.state === 'mark') walk(a, 554, 652, Math.min(t, 40));
        if (b.state === 'mark') walk(b, 646, 652, Math.min(t, 40));
        walk(h, 600, 512, t);
        if (t > 1) return;
        a.dir = 1;
        b.dir = -1;
        a.state = b.state = 'brawl';
        a.x = 554;
        b.x = 646;
        a.y = b.y = 652;
        const load = 150 + Math.floor(random() * 45);
        h.target = null;
        h.attack = {
          type: 'upper',
          target: a,
          age: 0,
          load,
          contact: load + 12,
          end: load + 34,
          nx: 0,
          ny: 1,
          dir: 1,
          reach: 92,
          last: true,
        };
        emit('brawl', a, { rival: b });
        enter('brawl', 0);
      } else if (duel.phase === 'brawl') {
        const at = h.attack;
        at.age++;
        if (at.age < at.load) {
          duel.drift += (random() - 0.5) * 0.011 - duel.sway * 0.0011;
          duel.drift *= 0.97;
          duel.sway = clamp(duel.sway + duel.drift, -1, 1);
          const x = 600 + duel.sway * 62;
          a.x = x - 46;
          b.x = x + 46;
          a.step += duel.drift * 2;
          b.step += duel.drift * 2;
          const lead = duel.sway > 0.22 ? a : duel.sway < -0.22 ? b : duel.lead;
          if (lead !== duel.lead) {
            emit('sway', lead, { rival: other(lead), turn: !!duel.lead });
            duel.lead = lead;
          }
          if (at.age === at.load - 62) emit('lastcall', h);
        }
        if (at.age === at.load) {
          // One last heave. Pushing better so far helps, but settles nothing.
          const p = random() < 0.5 + 0.3 * duel.sway ? a : b;
          const q = other(p);
          duel.winner = p;
          at.target = q;
          p.shoves++;
          set(p, 'heave', 40);
          set(q, 'shoved', 40);
          h.dir = at.dir = q === a ? -1 : 1;
          at.nx = 0;
          emit('heave', p, { rival: q });
          emit('swing', h, { type: 'upper' });
          slowdown(26, 0.2);
        }
        if (at.age > at.load && at.age <= at.contact) {
          const p = duel.winner,
            q = other(p),
            side = p === a ? -1 : 1;
          p.x += side * 7.5;
          q.x += (600 - q.x) * 0.3;
          q.y += (h.y + at.reach / depth - q.y) * 0.3;
        }
        if (at.age === at.contact) {
          const q = at.target;
          q.vx = (q === a ? -1 : 1) * 6;
          q.vy = 0;
          const place = alive.length;
          const x = q.x,
            y = q.y;
          knockOut(q, 'upper');
          q.fall = { x, y, z: 0, fx: x, fy: y, tx: x + (random() < 0.5 ? -1 : 1) * (160 + random() * 130), tz: y - 95, vx: 0, vy: 0, vz: 0, angle: 0, spin: 0, hits: 0, impact: null, star: 1 };
          emit('ko', q, { type: 'upper', heavy: true, damage: 1, by: duel.winner, place, last: true });
        }
      }
    }

    function step() {
      if (alive.length <= goal) return [];
      tick++;
      real += dt / (slow ? pace : 1);
      if (slow) slow--;
      events = [];
      acceleration = clamp((tick - 600) / 900, 0, 1);
      if (!half && tick >= (mainTime + 17) * 30) half = ranked()[0];
      stepFalls();
      if (duel) {
        stepDuel();
        return events;
      }
      if (tick === 1) {
        crates.length = 0;
        const want = count > 14 ? 4 : 3;
        while (crates.length < want && stock++ < 12) place(0);
      }
      // The fence closes gradually. Camera framing uses these same limits. The
      // front stays open: there is nothing there but the street.
      if ((alive.length <= 4 && tick >= 900) || tick * dt > mainTime - 6) {
        if (bounds.left === 85) emit('fence', hunter);
        bounds.left = Math.min(230, bounds.left + 0.4);
        bounds.right = 1200 - bounds.left;
        bounds.top = Math.min(396, bounds.top + 0.24);
        for (const c of crates.slice()) if (c.x < bounds.left || c.x > bounds.right || c.y < bounds.top + 10) burst(c, hunter);
        for (const it of items) it.x = clamp(it.x, bounds.left + 10, bounds.right - 10);
      }
      stockUp();
      for (const it of items) it.t++;
      while (items[0]?.t > 600) items.shift();
      for (const p of alive) flee(p);
      separate();
      for (const p of alive) if (free(p)) solid(p, 56);
      hunt();
      if (!hunter.attack && !hunter.dash) solid(hunter, 74);
      if (
        alive.length <= keep &&
        tick >= 1380 &&
        !hunter.attack &&
        !hunter.dash &&
        !hunter.charge &&
        !dark &&
        !alive.some((p) => p.state === 'hang' || p.state === 'fling')
      )
        beginDuel();
      return events;
    }
    const ranked = () =>
      alive.slice().sort((a, b) => b.hp - a.hp || distance(hunter, b) - distance(hunter, a) || a.tie - b.tie);
    return {
      step,
      stepFalls,
      airborne,
      players,
      field,
      hunter,
      out,
      bounds,
      crates,
      items,
      rim,
      get time() {
        return tick * dt;
      },
      get real() {
        return real;
      },
      get tempo() {
        return slow ? pace : 1;
      },
      get alive() {
        return alive;
      },
      get tick() {
        return tick;
      },
      get dark() {
        return dark;
      },
      get duel() {
        return duel;
      },
      get half() {
        return half;
      },
      winners: ranked,
    };
  }
  return { match, lineup, boss, dt, depth, punches, slamRadius, armLength, armPose, clamp, koTicks, rim };
})();
if (typeof module !== 'undefined') module.exports = Chase;
