// The simulation runs on a unit disk. Only the renderer knows about screen size.
const Chairs = (() => {
  const TAU = Math.PI * 2;
  const HZ = 120;
  const WAVE_SPEED = 6;
  const SETTLE_TICKS = Math.round(1.1 * HZ);

  // Separate bodies for the knockout leave race positions and the seeded draw untouched.
  function knockout(p, speed) {
    const dx = p.x - p.target.x,
      dy = p.y - p.target.y;
    const distance = Math.hypot(dx, dy);
    const nx = distance ? dx / distance : Math.cos(p.angle);
    const ny = distance ? dy / distance : Math.sin(p.angle);
    return {
      x: p.x,
      y: p.y,
      z: 0,
      vx: -nx * speed,
      vy: -ny * speed,
      vz: 0,
      angle: 0,
      spin: 0,
      hits: 0,
      landedAt: -1,
      impact: Math.ceil((distance * HZ) / (WAVE_SPEED + speed)),
    };
  }

  function tumble(body, tick) {
    const dt = 1 / HZ;
    if (tick === body.impact + 1) {
      // Reverse the incoming velocity and add a sideways kick for off-centre hits.
      const speed = Math.hypot(body.vx, body.vy);
      const nx = -body.vx / speed,
        ny = -body.vy / speed;
      const offset = body.x * ny - body.y * nx;
      const kick = 0.93 + 0.65 * speed;
      body.vx = nx * kick - ny * offset;
      body.vy = ny * kick + nx * offset;
      body.vz = 3.35 + 0.5 * speed;
      body.spin = Math.sign(body.vx || ny) * (9 + 1.7 * speed);
    }
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    if (tick <= body.impact) return;

    body.angle += body.spin * dt;
    if (body.hits === 2) {
      const friction = Math.exp(-11 * dt);
      body.vx *= friction;
      body.vy *= friction;
      body.spin *= friction;
      return;
    }
    body.vz -= 14 * dt;
    body.z += body.vz * dt;
    if (body.z <= 0) {
      body.z = 0;
      body.landedAt = tick;
      body.hits++;
      body.vz = body.hits === 1 ? -body.vz * 0.34 : 0;
      body.vx *= 0.58;
      body.vy *= 0.58;
      body.spin *= 0.56;
    }
  }

  function resolveFalls(game) {
    const diameter = 0.32 * Math.min(1, Math.sqrt(7 / game.count));
    for (let i = 0; i < game.lost.length; i++) {
      const a = game.lost[i].fall;
      if (game.age <= a.impact) continue;
      for (let j = i + 1; j < game.lost.length; j++) {
        const b = game.lost[j].fall;
        if (game.age <= b.impact) continue;
        // The horizontal contact radius shrinks as one dancer vaults over another.
        const dx = b.x - a.x,
          dy = b.y - a.y,
          dz = b.z - a.z;
        const reachSq = diameter * diameter - dz * dz;
        const dSq = dx * dx + dy * dy;
        if (dSq >= reachSq) continue;
        const d = Math.sqrt(dSq);
        const nx = d ? dx / d : 1,
          ny = d ? dy / d : 0;
        const push = (Math.sqrt(reachSq) - d) * 0.5;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (closing <= 0) continue;
        // Equal masses, restitution 0.6. Tangential momentum is unchanged.
        const impulse = 0.8 * closing;
        a.vx -= nx * impulse;
        a.vy -= ny * impulse;
        b.vx += nx * impulse;
        b.vy += ny * impulse;
      }
      // Reflect the outward component at the edge of the dance floor.
      const radius = Math.hypot(a.x, a.y);
      if (radius > 1) {
        a.x /= radius;
        a.y /= radius;
        const normal = Math.max(0, a.x * a.vx + a.y * a.vy);
        a.vx -= 1.32 * normal * a.x;
        a.vy -= 1.32 * normal * a.y;
      }
    }
  }

  function roster(text) {
    const names = [];
    let overflow = false;
    for (const token of text.split(/[,\n]/)) {
      const [, raw, count = '1'] = token.trim().match(/^(.*?)(?:\*(\d+))?$/s);
      const name = raw.trim();
      if (!name) continue;
      if (+count > 60 - names.length) overflow = true;
      for (let i = 0; i < +count && names.length < 60; i++) names.push(name);
    }
    const totals = new Map(),
      seen = new Map(),
      used = new Set();
    for (const name of names) totals.set(name, (totals.get(name) || 0) + 1);
    const labels = names.map((name) => {
      if (totals.get(name) === 1) return name;
      let number = seen.get(name) || 0;
      let label;
      do {
        label = name + ' ' + ++number;
      } while (totals.has(label) || used.has(label));
      seen.set(name, number);
      used.add(label);
      return label;
    });
    return { labels, overflow };
  }

  function random(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let v = Math.imul(seed ^ (seed >>> 15), seed | 1);
      v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
      return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Concentric rings leave space between seats even in the largest game.
  function seats(count, angle, offset) {
    const result = [];
    const rings = count <= 8 ? 1 : count <= 20 ? 2 : count <= 38 ? 3 : 4;
    const radius = count === 1 ? offset : count < 5 ? 0.41 : count < 9 ? 0.5 : 0.59;
    for (let ring = rings; ring; ring--) {
      const n = Math.round(((count - result.length) * (2 * ring - 1)) / (ring * ring));
      const r = n === 1 && count > 1 ? 0 : (radius * (ring - 0.5)) / (rings - 0.5);
      for (let i = 0; i < n; i++) {
        const a = angle + (TAU * i) / n;
        result.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, owner: null });
      }
    }
    return result;
  }

  function match(labels, goal, seed) {
    const rng = random(seed);
    const players = labels.map((label, id) => ({ label, id, out: 0, x: 0, y: 0 }));
    const game = {
      players,
      goal,
      alive: players.slice(),
      round: 0,
      ticks: 0,
      step,
      start: () => round(false),
    };
    let direction, duration;

    function phase(name) {
      game.phase = name;
      game.age = 0;
    }

    function round(preview) {
      const n = game.alive.length;
      game.round++;
      game.count = n;
      game.filled = 0;
      game.bpm = Math.min(174, 120 + (game.round - 1) * 9);
      const count = n < 2 ? 0 : Math.max(goal, Math.round(n * 0.7));
      game.final = count === goal;
      direction = preview || rng() < 0.5 ? 1 : -1;
      game.seats = seats(count, preview ? 0 : rng() * TAU, preview ? 0 : 0.13 + rng() * 0.25);
      // Shift the cluster to break rotational symmetry. Everyone still runs at the same speed.
      if (!preview && count > 1) {
        const bearing = rng() * TAU;
        const shift = count < 6 ? 0.2 : count < 12 ? 0.1 : 0.04;
        for (const seat of game.seats) {
          seat.x += shift * Math.cos(bearing);
          seat.y += shift * Math.sin(bearing);
        }
      }
      const order = game.alive.slice();
      if (!preview && game.round === 1) {
        order.sort((a, b) => a.slot - b.slot);
      } else if (!preview || n > 22) {
        for (let i = n - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          [order[i], order[j]] = [order[j], order[i]];
        }
      }
      const outer = n > 22 ? Math.ceil(n * 0.56) : n;
      order.forEach((p, i) => {
        p.slot = i;
        p.priority = preview ? 0 : rng();
        p.fromX = p.x;
        p.fromY = p.y;
        p.radius = i < outer ? 1 : 0.8;
        p.angle = i < outer ? (TAU * i) / outer : (TAU * (i - outer + 0.5)) / (n - outer);
        if (!preview && n <= 10) p.angle += ((rng() - 0.5) * 0.42 * TAU) / n;
        p.seat = p.target = null;
        p.satAt = 0;
        if (preview) dance(p, 1);
      });
      duration = Math.round(((6 + rng() * 2) * HZ * 60) / game.bpm);
      phase(preview ? 'ready' : 'dance');
    }

    function dance(p, blend) {
      const a = p.angle + (((direction * (p.radius === 1 ? 1 : -1) * (game.age || 0)) / HZ) * game.bpm) / 100;
      p.x = p.fromX + (Math.cos(a) * p.radius - p.fromX) * blend;
      p.y = p.fromY + (Math.sin(a) * p.radius - p.fromY) * blend;
    }

    function nearest(p) {
      let best = Infinity;
      for (const seat of game.seats) {
        if (seat.owner) continue;
        const d = (p.x - seat.x) ** 2 + (p.y - seat.y) ** 2;
        if (d < best) {
          p.target = seat;
          best = d;
        }
      }
    }

    function rush() {
      // Slow the last sprint as the leading dancer approaches the final chair.
      const speed = game.final ? 1 - 0.56 * Math.min(1, game.age / HZ) : game.bpm / 120;
      const distance = speed / HZ;
      const arrivals = [];
      for (const p of game.alive) {
        if (p.seat) continue;
        if (!p.target || p.target.owner) nearest(p);
        const dx = p.target.x - p.x,
          dy = p.target.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d <= distance) {
          arrivals.push({ p, fraction: d / distance });
        } else {
          p.x += (dx / d) * distance;
          p.y += (dy / d) * distance;
        }
      }
      // Resolve the actual crossing time within the tick before applying a seeded tie break.
      arrivals.sort((a, b) => a.fraction - b.fraction || a.p.priority - b.p.priority);
      for (const { p, fraction } of arrivals) {
        if (p.target.owner) continue;
        p.seat = p.target;
        p.seat.owner = p;
        p.x = p.seat.x;
        p.y = p.seat.y;
        p.satAt = (game.ticks - 1 + fraction) / HZ;
        game.filled++;
        if (game.filled === game.seats.length) {
          game.time = p.satAt;
          game.lost = game.alive.filter((q) => !q.seat);
          game.impacts = [...new Set(game.lost.map((q) => q.target))];
          for (const q of game.lost) {
            q.out = game.round;
            q.fall = knockout(q, speed);
          }
          game.alive = game.alive
            .filter((q) => q.seat)
            .sort((a, b) => a.satAt - b.satAt || a.priority - b.priority);
          phase('settle');
        }
      }
    }

    function step() {
      if (game.phase === 'done' || game.phase === 'ready') return;
      game.age++;
      game.ticks++;
      if (game.phase === 'dance') {
        const blend = 1 - Math.max(0, 1 - game.age / (HZ * 0.65)) ** 3;
        for (const p of game.alive) dance(p, blend);
        if (game.age >= duration) phase('stop');
      } else if (game.phase === 'stop') {
        if (game.age >= (game.final ? 90 : 60)) phase('rush');
      } else if (game.phase === 'rush') {
        rush();
      } else {
        for (const p of game.lost) tumble(p.fall, game.age);
        resolveFalls(game);
        if (game.age >= SETTLE_TICKS) {
          if (game.final) phase('done');
          else round(false);
        }
      }
    }
    round(true);
    game.round = 0;
    return game;
  }
  return { match, roster, HZ, WAVE_SPEED, SETTLE_TICKS };
})();
if (typeof module !== 'undefined') module.exports = Chairs;
