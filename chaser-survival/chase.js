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
  const strikes = ['jab', 'straight', 'body', 'hook', 'upper'];
  const slamRadius = 265;
  const koTicks = 60;
  // Horizontal impulse multiplier, upward velocity and angular velocity (radians/s).
  const launch = {
    jab: [0.67, 640, 11],
    straight: [0.86, 710, 10],
    body: [0.72, 550, 13],
    hook: [0.62, 760, 16],
    upper: [0.4, 925, 9],
    slam: [0.57, 785, 12],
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
        dash: 0,
        stun: 0,
        dodges: 0,
        age: 0,
      };
    });
  }
  function match(names, goal, hp, seed) {
    const random = generator(seed),
      hunter = boss(),
      players = lineup(names, hp);
    const spots = players.map(({ x, y, dir }) => ({ x, y, dir }));
    for (const p of players) {
      Object.assign(p, spots.splice(Math.floor(random() * spots.length), 1)[0]);
      p.tie = random();
      p.side = random() < 0.5 ? -1 : 1;
      p.cooldown = 0;
      p.wander = 0;
    }
    const out = [];
    const airborne = [];
    function stepFalls() {
      if (!airborne.length) return;
      const diameter = clamp(220 / Math.sqrt(alive.length), 32, 77);
      for (const p of airborne) fly(p);
      for (let i = 0; i < airborne.length; i++) {
        const p = airborne[i];
        for (let j = i + 1; j < airborne.length; j++) collide(p.fall, airborne[j].fall, diameter);
        rebound(p, bounds);
      }
      while (airborne[0]?.age >= koTicks) airborne.shift();
    }
    let tick = 0,
      alive = players.slice(),
      acceleration = 0,
      events = [],
      lock = 0,
      dashWait = 55,
      attacks = 0;
    const bounds = { left: 85, right: 1115, top: 310, bottom: 696 };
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
    function flee(p) {
      if (p.stun > 0 || p.dash > 0) {
        move(p, p.vx, p.vy);
        if (p.stun) {
          p.stun--;
          p.vx *= 0.86;
          p.vy *= 0.86;
        } else p.dash--;
        return;
      }
      const dx = p.x - hunter.x,
        dy = (p.y - hunter.y) * depth,
        d = Math.hypot(dx, dy) || 1;
      if (--p.wander <= 0) {
        p.wander = 35 + Math.floor(random() * 65);
        p.angle = random() * Math.PI * 2;
        p.side = random() < 0.5 ? -1 : 1;
      }
      let x = Math.cos(p.angle),
        y = Math.sin(p.angle);
      if (d < 255 || p === hunter.target) {
        x = (dx - dy * p.side * 0.57) / d;
        y = (dy + dx * p.side * 0.57) / d;
      }
      // Turn along a wall before hitting it, leaving a route out of corners.
      const repel = (gap) => Math.max(0, 1 - gap / 85) * 1.65;
      if (d > 255 && p !== hunter.target) {
        x += (600 - p.x) * 0.0015;
        y += (503 - p.y) * 0.0018;
      }
      x += repel(p.x - bounds.left) - repel(bounds.right - p.x);
      y += repel(p.y - bounds.top) - repel(bounds.bottom - p.y);
      if (p === hunter.target && Math.abs(dx) < 70 && d < 195) x += p.side * 0.86;
      const speed = (d < 255 || p === hunter.target ? 3.65 : 1.8) / Math.max(0.3, Math.hypot(x, y));
      p.vx += (x * speed - p.vx) * 0.23;
      p.vy += (y * speed - p.vy) * 0.23;
      move(p, p.vx, p.vy);
    }
    function separate() {
      // Reserve enough screen space for the helmets, including runners in adjacent lanes.
      const gap = clamp(327 / Math.sqrt(alive.length), 59, 138);
      for (let i = 0; i < alive.length; i++) {
        const a = alive[i];
        for (let j = i + 1; j < alive.length; j++) {
          const b = alive[j],
            dx = b.x - a.x,
            dy = (b.y - a.y) * 0.91;
          if (dx * dx + dy * dy >= gap * gap) continue;
          const push = (gap / (Math.sqrt(dx * dx + dy * dy) || 1) - 1) * 0.5;
          a.x -= dx * push;
          a.y -= (dy * push) / 0.91;
          b.x += dx * push;
          b.y += (dy * push) / 0.91;
        }
        contain(a);
      }
    }
    function dodge(p) {
      if (p.cooldown > tick || p.dash || p.stun || random() > 0.44 - 0.18 * acceleration) return;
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
      p.vx = Math.cos(turn) * 11;
      p.vy = Math.sin(turn) * 11;
      p.dash = 12;
      p.cooldown = tick + 155;
    }
    function windup(p, dx, dy, d) {
      // In a crowd the occasional double-glove slam clears some space.
      const type =
        alive.length >= 9 && attacks % 4 === 3
          ? 'slam'
          : strikes[Math.floor(random() * (tick < 420 ? 3 : strikes.length))];
      const spec = punches[type];
      const pace = alive.length >= 9 ? 0.76 : 1.18 - 0.25 * acceleration;
      const load = Math.ceil(spec.load * pace),
        contact = load + spec.swing;
      const reach = alive.length >= 9 ? 74 : 92;
      hunter.attack = {
        type,
        target: p,
        age: 0,
        load,
        contact,
        end: contact + Math.ceil(spec.recover * pace),
        nx: dx / d,
        ny: dy / d,
        dir: hunter.dir,
        reach,
      };
      attacks++;
      dodge(p);
      hunter.attack.evading = !!p.dash;
      events.push({ kind: 'windup', type, p });
    }
    function strike(a) {
      const h = hunter;
      const slam = a.type === 'slam';
      // Contact is tested against the committed glove position, not the
      // target's new position after a sidestep.
      const x = h.x + a.nx * a.reach,
        y = h.y + (a.ny * a.reach) / depth;
      const hits = slam
        ? alive
            .filter((p) => distance(h, p) <= slamRadius)
            .sort((p, q) => distance(h, p) - distance(h, q) || p.tie - q.tie)
        : distance({ x, y }, a.target) <= 50
          ? [a.target]
          : [];
      if (slam) events.push({ kind: 'slam', type: a.type, p: h });
      if (!hits.includes(a.target)) {
        a.target.dodges++;
        events.push({ kind: 'miss', type: a.type, p: a.target });
      }
      for (const p of hits) {
        if (alive.length === goal) break;
        const power = punches[a.type].power + Math.min(3, Math.floor(tick / 1500));
        const damage = Math.min(p.hp, power);
        p.hp -= damage;
        const angle = Math.atan2((p.y - h.y) * depth, p.x - h.x);
        p.dash = 0;
        p.stun = 14;
        const approachX = p.vx,
          approachY = p.vy;
        const speed = power >= 2 ? 22 : 15;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
        if (!p.hp) {
          p.active = false;
          p.fall = launchKO(p, a.type, approachX, approachY);
          airborne.push(p);
          p.rank = alive.length;
          p.koTime = tick * dt;
          out.push(p);
          alive = alive.filter((q) => q !== p);
        }
        events.push({ kind: p.active ? 'hit' : 'ko', p, type: a.type, damage, heavy: power >= 2 });
      }
    }
    function advanceAttack(a) {
      a.age++;
      if (a.type !== 'slam' && a.age <= a.contact) {
        const dx = a.target.x - hunter.x,
          dy = (a.target.y - hunter.y) * depth;
        const d = Math.hypot(dx, dy) || 1;
        // Step into range during the windup. Commit before the glove leaves guard.
        if (a.age <= a.load && !a.evading && dx * a.dir >= 0) {
          a.nx = dx / d;
          a.ny = dy / d;
        }
        const advance = clamp(dx * a.nx + dy * a.ny - a.reach, 0, a.age <= a.load ? 3.1 : 6.5);
        move(hunter, a.nx * advance, a.ny * advance);
      }
      if (a.age === a.load) events.push({ kind: 'swing', p: hunter, type: a.type });
      if (a.age === a.contact) strike(a);
      if (a.age > a.contact + 3 && a.age <= a.contact + 12 && a.type !== 'slam') {
        // A short recovery step opens the guard and gives a cornered runner room.
        move(hunter, -a.nx * 3, -a.ny * 3);
        hunter.dir = a.dir;
      }
      if (a.age === a.end) {
        hunter.attack = null;
        lock = 0;
      }
    }
    function hunt() {
      const h = hunter;
      dashWait--;
      if (h.attack) return advanceAttack(h.attack);
      if (h.charge) {
        h.charge--;
        if (!h.charge) {
          h.dash = h.duration;
          events.push({ kind: 'dash', p: h.target });
        }
        return;
      }
      if (h.dash) {
        move(h, h.vx, h.vy);
        h.dash--;
        if (h.dash && distance(h, h.target) > 103) return;
        h.dash = 0;
      }
      if (!h.target?.active || --lock <= 0) {
        const ambush = random() < 0.26;
        const candidates = tick < 420 && h.target?.active ? alive.filter((p) => p !== h.target) : alive;
        h.target = ambush
          ? candidates[Math.floor(random() * candidates.length)]
          : candidates.reduce((p, q) => (distance(h, p) < distance(h, q) ? p : q));
        lock = 120;
        if (ambush) dashWait = 0;
      }
      const p = h.target,
        dx = p.x - h.x,
        dy = (p.y - h.y) * depth,
        d = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 2) h.dir = Math.sign(dx);
      if (d <= (alive.length >= 9 ? 100 : 116)) return windup(p, dx, dy, d);
      if (dashWait <= 0 && d > 224) {
        h.charge = Math.round(20 - 6 * acceleration);
        h.duration = Math.min(19, Math.ceil((d - 86) / 17));
        h.vx = (dx / d) * 17;
        h.vy = (dy / d) * 17;
        dashWait = Math.round(150 - 48 * acceleration);
        events.push({ kind: 'charge', p });
        return;
      }
      const speed = 5.45 + 1.85 * acceleration;
      move(h, (dx / d) * speed, (dy / d) * speed);
    }
    function step() {
      if (alive.length <= goal) return [];
      tick++;
      events = [];
      acceleration = clamp((tick - 600) / 600, 0, 1);
      if (tick === 600) {
        events.push({ kind: 'rush', p: hunter });
      }
      // The final chase tightens gradually. Camera framing uses these same limits.
      if (alive.length <= 4 && tick >= 900) {
        bounds.left = Math.min(260, bounds.left + 0.43);
        bounds.right = 1200 - bounds.left;
        bounds.top = Math.min(388, bounds.top + 0.2);
        bounds.bottom = 1006 - bounds.top;
      }
      stepFalls();
      for (const p of alive) flee(p);
      separate();
      hunt();
      return events;
    }
    return {
      step,
      stepFalls,
      airborne,
      players,
      hunter,
      out,
      bounds,
      get time() {
        return tick * dt;
      },
      get alive() {
        return alive;
      },
      get tick() {
        return tick;
      },
      winners: () =>
        alive
          .slice()
          .sort((a, b) => b.hp - a.hp || distance(hunter, b) - distance(hunter, a) || a.tie - b.tie),
    };
  }
  return { match, lineup, boss, dt, depth, punches, slamRadius, armLength, armPose, clamp, koTicks };
})();
if (typeof module !== 'undefined') module.exports = Chase;
