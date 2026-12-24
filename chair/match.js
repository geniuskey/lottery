// The simulation runs on a unit disk. Only the renderer knows about screen size.
const Chairs = (() => {
  const TAU = Math.PI * 2;
  const HZ = 120;
  const WAVE_SPEED = 6;
  const SETTLE_TICKS = Math.round(1.1 * HZ);
  const WIN = 2.7;
  const SPILL = 1.15;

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


  // How many are left after each round: a few even steps down to one more than the winners.
  function ladder(n, goal) {
    const floor = goal + 1,
      steps = Math.min(n - floor, goal > 5 ? 3 : 4),
      list = [];
    for (let k = 1; k <= steps; k++) {
      const left = Math.round(floor * (n / floor) ** (1 - k / steps));
      list.push(clamp(left, floor + steps - k, (list.at(-1) ?? n) - 1));
    }
    return list;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // seed is a number, or a function that already yields random numbers.
  function match(labels, goal, seed) {
    const rng = typeof seed === 'function' ? seed : random(seed),
      dt = 1 / HZ;
    const players = labels.map((label, id) => ({
      label,
      id,
      slot: id,
      out: 0,
      rank: 0,
      x: 0,
      y: 0,
      angle: 0,
      shift: 0,
      radius: 1,
      state: 'dance',
      t: 0,
      face: 1,
      seat: null,
      target: null,
      satAt: 0,
      won: 0,
      stood: 0,
      falls: 0,
    }));
    const game = {
      players,
      goal,
      alive: players.slice(),
      round: 0,
      ticks: 0,
      age: 0,
      events: [],
      fights: [],
      lost: [],
      seats: [],
      filled: 0,
      slow: 1,
      hush: 0,
      turn: 0,
      step,
      start,
    };
    const n0 = players.length;
    let direction = 1,
      duration = 0,
      plan = [],
      hushes = [],
      bump = 0;

    const emit = (type, o = {}) => game.events.push({ type, ...o });
    const pick = (list) => list[Math.floor(rng() * list.length)];
    const gap = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
    function phase(name) {
      game.phase = name;
      game.age = 0;
    }
    function set(p, state) {
      p.state = state;
      p.t = 0;
    }
    function spot(p) {
      const a = p.angle + p.shift + game.turn * (p.radius < 0.9 && !game.final ? -1 : 1),
        r = p.radius * game.tight;
      return [Math.cos(a) * r, Math.sin(a) * r];
    }
    function preview() {
      const n = n0,
        outer = n > 22 ? Math.ceil(n * 0.56) : n;
      game.count = n;
      game.bpm = 120;
      game.tight = 1;
      game.final = false;
      game.seats = seats(n < 2 ? 0 : Math.max(goal, n - 1 > 20 ? Math.round(n * 0.6) : n - 1), 0, 0);
      players.forEach((p, i) => {
        p.radius = i < outer ? 1 : 0.8;
        p.angle = i < outer ? (TAU * i) / outer : (TAU * (i - outer + 0.5)) / (n - outer);
        [p.x, p.y] = spot(p);
      });
      phase('ready');
    }

    function start() {
      // Only the places in the circle are shuffled. From here on nobody knows who is who.
      const order = players.slice();
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      order.forEach((p, i) => (p.slot = i));
      game.alive = order;
      plan = ladder(n0, goal);
      // Two people, one winner: one round to warm up, with a chair for each.
      if (!plan.length) plan = [n0];
      round();
    }

    // ------------------------------------------------------------ music plays
    function round() {
      const n = game.alive.length;
      game.round++;
      game.count = n;
      game.filled = 0;
      game.fights = [];
      game.lost = [];
      game.duel = null;
      game.warm = game.round === 1 && n === n0 && plan[0] === n;
      const count = plan.length ? plan.shift() : goal;
      game.final = count === goal && !game.warm;
      game.bpm = game.final ? 112 : Math.min(166, 122 + (game.round - 1) * 10);
      game.turn = 0;
      game.tight = 1;
      game.hush = 0;
      direction = rng() < 0.5 ? 1 : -1;
      game.direction = direction;
      game.seats = seats(count, rng() * TAU, game.final ? 0 : 0.1 + rng() * 0.2);
      if (count > 1) {
        // Off centre, so that nobody can tell which side is the better one.
        const bearing = rng() * TAU,
          shift = count < 6 ? 0.16 : count < 12 ? 0.09 : 0.04;
        for (const seat of game.seats) {
          seat.x += shift * Math.cos(bearing);
          seat.y += shift * Math.sin(bearing);
        }
      }
      game.seats.forEach((s, i) => Object.assign(s, { n: i, at: 0, fight: null, vx: 0, vy: 0, tilt: 0 }));
      const outer = n > 22 ? Math.ceil(n * 0.56) : n,
        spin = rng() * TAU;
      game.alive.forEach((p, i) => {
        p.slot = i;
        p.radius = i < outer ? 1 : 0.8;
        p.angle = spin + (i < outer ? (TAU * i) / outer : (TAU * (i - outer + 0.5)) / (n - outer));
        if (n <= 12 && n > 2) p.angle += ((rng() - 0.5) * 0.36 * TAU) / n;
        p.shift = 0;
        p.seat = p.target = null;
        p.satAt = 0;
        p.pace = 0.93 + rng() * 0.14;
        p.tries = 0;
        set(p, 'dance');
      });
      bump = 0.9 + rng() * 0.6;
      // The music may cut out for a moment without meaning it.
      const base = game.round === 1 ? 5.1 : game.final ? (goal > 2 ? 3 : 4.2) : 2.2;
      duration = base + rng() * (game.final ? 1.4 : 1.1);
      hushes = [];
      if (game.final && goal > 2) hushes = [1.4 + rng() * 0.8];
      else if (game.final) hushes = [1.2 + rng() * 0.6, 2.7 + rng() * 0.8].concat(rng() < 0.35 ? [4.2 + rng() * 0.4] : []);
      else if (game.round === 1) hushes = rng() < 0.4 ? [2.4 + rng() * 0.8] : [];
      else if (rng() < 0.62) hushes = [1 + rng() * 0.6];
      if (hushes.length) duration = Math.max(duration, hushes.at(-1) + 0.9 + rng() * 0.8);
      phase('dance');
      emit('round', { n: game.round, final: game.final, warm: game.warm, seats: count, count: n });
    }

    function follow(p, rate) {
      const [x, y] = spot(p);
      p.x += (x - p.x) * Math.min(1, rate * dt);
      p.y += (y - p.y) * Math.min(1, rate * dt);
    }
    function dance() {
      const now = game.age / HZ;
      if (game.hush > 0) {
        if ((game.hush -= dt) <= 0) {
          game.hush = 0;
          emit('resume');
        }
      } else {
        game.turn += (direction * dt * game.bpm) / 100;
        if (hushes.length && now >= hushes[0]) {
          hushes.shift();
          falseStop();
        }
        if (game.final) game.tight = 1 - 0.36 * Math.min(1, now / duration);
        if ((bump -= dt) <= 0 && !game.final) nudge();
      }
      for (const p of game.alive) {
        p.t += dt;
        p.shift *= 1 - 0.25 * dt;
        if (p.state === 'dance') follow(p, now < 0.6 ? 6 : 14);
        else if (p.state === 'lunge') {
          if (p.t < 0.34) {
            const s = p.target,
              d = gap(p, s) || 1;
            if (d > 0.17) {
              p.x += ((s.x - p.x) / d) * 1.05 * dt;
              p.y += ((s.y - p.y) / d) * 1.05 * dt;
            }
          } else if (p.t > 0.62) {
            // Embarrassed, back into the circle. Some do not manage it on their feet.
            const trip = rng() < 0.42;
            set(p, trip ? 'down' : 'dance');
            if (trip) {
              p.lie = 0.75;
              p.falls++;
              emit('trip', { id: p.id });
            }
          }
        } else if (p.state === 'down') {
          if (p.t > p.lie) set(p, 'dance');
        } else if (p.state === 'reel') {
          follow(p, 5);
          if (p.t > 0.5) set(p, 'dance');
        }
      }
      if (now >= duration && !game.hush) {
        phase('rush');
        for (const p of game.alive) {
          // Reaction times. Whoever is still on the floor has to get up first.
          p.wait = 0.16 + rng() * 0.3 + (p.state === 'down' ? Math.max(0.15, p.lie - p.t) : p.state === 'reel' ? 0.14 : 0);
          p.target = null;
          if (p.state !== 'down') set(p, 'startle');
        }
        emit('stop', { seats: game.seats.length });
      }
    }
    function falseStop() {
      game.hush = 0.62 + rng() * 0.3;
      let list = game.alive.filter((p) => p.state === 'dance' && rng() < (game.final ? 0.5 : 0.3));
      if (!list.length) list = [pick(game.alive)];
      for (const p of list) {
        p.target = nearest(p, game.seats);
        set(p, 'lunge');
      }
      emit('hush', { ids: list.map((p) => p.id) });
    }
    // A hip check in the circle: one gains a step, the other loses two.
    function nudge() {
      bump = 0.7 + rng() * 0.9;
      const list = game.alive.filter((p) => p.state === 'dance' && p.radius > 0.9);
      if (list.length < 3) return;
      const i = Math.floor(rng() * list.length),
        p = list[i],
        q = list[(i + (direction > 0 ? 1 : list.length - 1)) % list.length];
      if (p === q || gap(p, q) > 1.15) return;
      p.shift += direction * 0.12;
      q.shift += direction * (rng() < 0.5 ? 0.3 : -0.16);
      set(q, 'reel');
      emit('nudge', { id: p.id, on: q.id });
    }

    // ------------------------------------------------------------ music stops
    function nearest(p, list) {
      let best = null,
        far = Infinity;
      for (const s of list) {
        const d = (p.x - s.x) ** 2 + (p.y - s.y) ** 2;
        if (d < far) {
          far = d;
          best = s;
        }
      }
      return best;
    }
    const free = () => game.seats.filter((s) => !s.owner && !s.fight);
    function choose(p) {
      const open = free();
      if (open.length) {
        // Not everybody sees the best chair at once.
        p.target = open.length > 2 && rng() < 0.22 ? pick(open) : nearest(p, open);
        p.duel = false;
        return true;
      }
      // Nothing left: push somebody off, as long as the referee has not looked yet.
      const late = game.age / HZ > (game.final ? 9 : n0 > 14 ? 1.15 : 1.9);
      if (late || (p.tries > 0 && !game.final)) return false;
      const weak = game.seats.filter((s) => s.owner && !s.fight && (game.final || !s.held) && s.owner !== p);
      if (!weak.length) return game.seats.some((s) => s.fight);
      p.target = nearest(p, weak);
      p.duel = true;
      return true;
    }
    function sit(p, seat) {
      seat.owner = p;
      seat.at = game.age;
      p.seat = seat;
      p.satAt = game.ticks / HZ;
      p.x = seat.x;
      p.y = seat.y;
      set(p, 'sit');
      emit('sit', { id: p.id, left: free().length });
    }
    function squeeze(p, seat) {
      const q = seat.owner;
      // Whoever came from the left sits on the left.
      const [a, b] = p.x < seat.x ? [p, q] : [q, p];
      const last = game.final && !free().length && game.alive.every((o) => o === p || o.seat);
      const f = {
        seat,
        a,
        b,
        first: q,
        bal: (a === q ? -1 : 1) * 0.16,
        v: 0,
        t: 0,
        next: 0.25,
        long: last,
        min: last ? 3 + rng() * 1 : game.final ? 0.4 : 0.7,
        max: last ? 5.4 : game.final ? 1 : 1.7 + rng() * 0.6,
        edge: 0,
        // Half way through the last one both may land on the floor and have to climb back.
        spillAt: last && rng() < 0.55 ? 1.3 + rng() * 0.9 : 0,
        spill: 0,
      };
      seat.fight = f;
      seat.owner = q.seat = p.seat = null;
      p.tries++;
      p.x = q.x = seat.x;
      p.y = q.y = seat.y;
      set(p, 'push');
      set(q, 'push');
      game.fights.push(f);
      if (last) game.duel = f;
      emit(last ? 'duel' : 'squeeze', { id: p.id, on: q.id });
    }
    function arrive(p) {
      const s = p.target;
      if (s.fight) {
        choose(p);
        return;
      }
      if (s.owner) {
        // Only just taken, or the only way left.
        if (p.duel || (game.age - s.at < 0.5 * HZ && p.tries < 1 && rng() < 0.8)) {
          if (p.duel) s.held = true;
          squeeze(p, s);
        } else if (!choose(p)) set(p, 'stand');
        return;
      }
      const rival = game.alive.find((q) => q !== p && q.state === 'run' && q.target === s && gap(q, s) < 0.42 && gap(q, s) > 0.05);
      if (rival && !game.final && rng() < 0.3) {
        // Gone from under him.
        const dx = rival.x - s.x,
          dy = rival.y - s.y,
          d = Math.hypot(dx, dy) || 1;
        s.vx = (dx / d) * 1.5;
        s.vy = (dy / d) * 1.5;
        p.x = s.x;
        p.y = s.y;
        fall(p, 0.62);
        rival.pull = true;
        emit('yank', { id: rival.id, on: p.id });
        return;
      }
      if (p.pull) p.pull = false;
      sit(p, s);
    }
    function fall(p, lie) {
      p.seat = null;
      p.lie = lie;
      p.falls++;
      set(p, 'down');
    }

    function fight(f) {
      f.t += dt;
      const { a, b, seat } = f;
      if (f.edge) {
        // Both hang on by a hair. Slow motion; then one of them is on the floor.
        f.edge += dt;
        f.bal = Math.sin(f.edge * 19) * 0.55 + f.lean * Math.min(1, f.edge / 0.5) * 0.3;
        seat.tilt = Math.sin(f.edge * 15) * 0.2;
        if (f.edge > 0.52) settleFight(f, f.fate < 0 ? b : a);
        return;
      }
      if (f.spill > 0) {
        f.t -= dt;
        seat.tilt *= 1 - 5 * dt;
        if ((f.spill -= dt) <= 0) {
          f.spill = 0;
          f.bal = (rng() - 0.5) * 0.5;
          f.v = 0;
          f.next = 0.2;
          emit('again', { id: a.id, on: b.id });
        }
        return;
      }
      if (f.spillAt && f.t > f.spillAt) {
        f.spillAt = 0;
        f.spill = SPILL;
        f.v = 0;
        a.saved = b.saved = 0;
        emit('spill', { id: a.id, on: b.id });
        return;
      }
      if ((f.next -= dt) <= 0) {
        f.next = (f.long ? 0.3 : 0.22) + rng() * 0.2;
        const side = rng() < 0.5 ? -1 : 1,
          power = (f.long ? 1.0 : 1.15) + rng() * 1.1;
        f.v += side * power;
        const by = side < 0 ? a : b;
        // Negative balance is good for the left one.
        f.last = by;
        by.face = by === a ? 1 : -1;
        emit('push', { id: by.id, on: (by === a ? b : a).id, long: f.long });
      }
      f.bal += f.v * dt;
      f.v *= Math.exp(-3.2 * dt);
      seat.tilt = clamp(f.bal * 0.12 + f.v * 0.03, -0.24, 0.24);
      const over = Math.abs(f.bal) >= 1;
      if (over && f.t < f.min) {
        // Almost on the floor, and back up by the armrest.
        const who = f.bal < 0 ? b : a;
        f.bal = Math.sign(f.bal) * 0.97;
        f.v = -Math.sign(f.bal) * (1.5 + rng() * 0.8);
        who.saved = 0.6;
        emit('save', { id: who.id, on: (who === a ? b : a).id, long: f.long });
      } else if (f.long && (over || f.t > f.max || (f.t > f.min && Math.abs(f.bal) > 0.55 && rng() < dt * 2))) {
        f.lean = Math.sign(f.bal);
        // Being ahead helps a little, no more.
        f.fate = rng() < 0.5 - f.bal * 0.12 ? 1 : -1;
        f.bal *= 0.4;
        f.edge = dt;
        emit('edge', { id: a.id, on: b.id });
      } else if (!f.long && (over || f.t > f.max)) settleFight(f, f.bal < 0 ? b : a);
    }
    function settleFight(f, loser) {
      const winner = loser === f.a ? f.b : f.a,
        s = f.seat;
      s.fight = null;
      s.tilt = 0;
      game.fights.splice(game.fights.indexOf(f), 1);
      winner.won++;
      sit(winner, s);
      s.held = true;
      loser.x = s.x + (loser === f.a ? -1 : 1) * (f.long ? 0.36 : 0.17);
      loser.y = s.y + (f.long ? 0.14 : 0.05);
      fall(loser, 0.5);
      loser.tries = 0;
      emit('slip', { id: loser.id, by: winner.id, final: f.long });
    }

    function rush() {
      const now = game.age / HZ;
      for (const s of game.seats)
        if (s.vx || s.vy) {
          s.x = clamp(s.x + s.vx * dt, -0.85, 0.85);
          s.y = clamp(s.y + s.vy * dt, -0.85, 0.85);
          const k = Math.exp(-7 * dt);
          s.vx = Math.abs(s.vx) < 0.05 ? 0 : s.vx * k;
          s.vy = Math.abs(s.vy) < 0.05 ? 0 : s.vy * k;
        }
      const open = free().length;
      for (const p of game.alive) {
        p.t += dt;
        if (p.saved > 0) p.saved -= dt;
        if (p.state === 'sit' || p.state === 'push') continue;
        if ((p.wait -= dt) > 0) continue;
        if (p.state === 'down' && p.t < p.lie) continue;
        if (p.state !== 'run' && p.state !== 'slide') {
          if (!choose(p)) {
            if (p.state !== 'stand') set(p, 'stand');
            continue;
          }
          if (!p.target) continue;
          set(p, 'run');
        }
        const s = p.target;
        if (s.fight && !p.duel) {
          if (!choose(p)) set(p, 'stand');
          continue;
        }
        const d = gap(p, s),
          base = game.final ? 0.52 : 0.68 + 0.02 * game.round;
        if (p.state === 'run' && open === 1 && !s.owner && d > 0.3 && d < 0.62 && !game.final && rng() < dt * 4.5) {
          set(p, 'slide');
          emit('slide', { id: p.id });
        }
        const v = (p.state === 'slide' ? 1.75 : base * (p.duel ? 1.25 : 1)) * p.pace,
          step = v * dt;
        p.face = s.x >= p.x ? 1 : -1;
        if (d <= step + 0.015) arrive(p);
        else {
          p.x += ((s.x - p.x) / d) * step;
          p.y += ((s.y - p.y) / d) * step;
        }
      }
      for (const f of game.fights.slice()) fight(f);
      game.filled = game.seats.filter((s) => s.owner).length;
      // The whistle: every chair is taken and nobody is fighting or on the way.
      const busy = game.fights.length || game.alive.some((p) => ['run', 'slide'].includes(p.state)),
        full = game.filled === game.seats.length;
      if (full && !busy && game.alive.every((p) => p.seat || p.state === 'stand' || (game.final ? game.duel : now > 6))) whistle();
      else if (now > 13) {
        // Failsafe: hand out what is left in the order of the circle.
        for (const f of game.fights.slice()) settleFight(f, f.bal < 0 ? f.b : f.a);
        for (const s of free()) {
          const p = nearest(s, game.alive.filter((q) => !q.seat));
          if (p) sit(p, s);
        }
        whistle();
      }
    }
    function whistle() {
      game.time = game.ticks / HZ;
      game.lost = game.alive.filter((p) => !p.seat);
      game.alive = game.alive.filter((p) => p.seat);
      const place = game.alive.length;
      // Shared places for one round: the whistle blows for all of them at once.
      for (const p of game.lost) {
        p.out = game.round;
        p.rank = place + 1;
        p.target = nearest(p, game.seats);
      }
      if (game.final) {
        for (const p of game.alive) p.rank = 1;
        phase('win');
        emit('win', { ids: game.alive.map((p) => p.id), lost: game.lost.map((p) => p.id) });
        return;
      }
      game.impacts = [...new Set(game.lost.map((q) => q.target))];
      for (const q of game.lost) q.fall = knockout(q, 1);
      phase('settle');
      emit('whistle', { ids: game.lost.map((p) => p.id), left: place });
    }

    function tempo() {
      const f = game.duel;
      if (game.phase === 'win') return game.age < 0.25 * HZ ? 0.3 : 1;
      if (game.phase !== 'rush') return 1;
      if (f && f.edge) return 0.3;
      if (f && [f.a, f.b].some((p) => p.saved > 0.42)) return 0.4;
      return 1;
    }
    function step() {
      if (game.phase === 'done' || game.phase === 'ready') return;
      game.age++;
      game.ticks++;
      if (game.phase === 'dance') dance();
      else if (game.phase === 'rush') rush();
      else if (game.phase === 'settle') {
        for (const p of game.lost) tumble(p.fall, game.age);
        resolveFalls(game);
        if (game.age >= SETTLE_TICKS) round();
      } else if (game.age >= WIN * HZ) {
        phase('done');
        emit('done');
      }
      game.slow = tempo();
    }
    preview();
    return game;
  }
  return { match, roster, random, ladder, HZ, WAVE_SPEED, SETTLE_TICKS, SPILL };
})();
if (typeof module !== 'undefined') module.exports = Chairs;
