// The simulation runs in fixed ticks. Only this file determines the finish order.
const SpaceRace = (() => {
  const dt = 1 / 60,
    length = 16800,
    max = 36,
    // Fuel lasts until about here. The rest of the way is momentum only.
    dry = 1 - 2900 / length,
    // The blast doors start to close this far out, and never close completely.
    doors = 2300 / length,
    slit = 0.13;
  const speeds = { cinematic: 0.86, normal: 1, turbo: 1.22 },
    densities = { low: 1, medium: 2, high: 3 };
  const colors = [
    '#31ddff',
    '#ff6268',
    '#bd83ff',
    '#ffcc43',
    '#40f1af',
    '#ff70bd',
    '#598dff',
    '#ff904e',
    '#b7ec4c',
    '#63aaff',
    '#ff886e',
    '#9490ff',
  ];
  function parse(input) {
    const names = [];
    for (const raw of input.split(/[,\n]/)) {
      const [, base, quantity] = raw.trim().match(/^(.*?)(?:\*(\d+))?$/s);
      const name = Array.from(base.trim()).slice(0, 30).join('');
      if (!name) continue;
      for (let i = 0; i < Math.max(1, Number(quantity ?? 1)); i++) {
        names.push(name);
        if (names.length > max) return null;
      }
    }
    const seen = new Map(),
      used = new Set(names);
    return names.map((name, id) => {
      let label = name;
      if (names.indexOf(name) !== names.lastIndexOf(name)) {
        let n = seen.get(name) || 0;
        do {
          label = name + ' ' + ++n;
        } while (used.has(label));
        seen.set(name, n);
        used.add(label);
      }
      return { id, label, color: colors[id % colors.length] };
    });
  }
  // FNV-1a of the complete race configuration, then Mulberry32 for everything that happens.
  function create(roster, density, speed, seed) {
    let hash = 2166136261;
    for (const byte of new TextEncoder().encode(
      JSON.stringify([seed, density, speed, roster.map((s) => s.label)]),
    )) {
      hash = Math.imul(hash ^ byte, 16777619);
    }
    let key = hash;
    function random() {
      key = (key + 0x6d2b79f5) | 0;
      let n = Math.imul(key ^ (key >>> 15), 1 | key);
      n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    }
    const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const pace = speeds[speed],
      count = roster.length;
    // Only the launch pads are drawn by lot. From here on nobody knows who is who.
    const pads = roster.map((_, i) => i);
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [pads[i], pads[j]] = [pads[j], pads[i]];
    }
    // Three places everybody has to get through.
    const belt = { from: 0.2, to: 0.36 },
      hole = { x: 0.34 + random() * 0.32, at: 0.485, reach: 0.052, rx: 0.074, ry: 0.0108 },
      fort = { from: 0.585, to: 0.765, x: 0.5, at: 0, state: 'away', shots: [], left: 0, next: 0, ship: null };
    // Shared objects occupy actual flight space. Boxes and rocks disappear on contact.
    const field = [];
    const calm = (at) => at < 0.8 && !(at > belt.from && at < belt.to) && Math.abs(at - hole.at) > hole.reach + 0.004;
    for (let band = 0; band < 14; band++) {
      for (const [kind, offset, n] of [
        ['boost', 490, 3],
        ['item', 870, 3],
        ['rock', 1220, densities[density]],
      ]) {
        for (let i = 0; i < n; i++) {
          const at = (band * 1150 + offset + (random() - 0.5) * 180) / length;
          const x = (i + 0.12 + random() * 0.76) / n;
          const roll = random();
          if (calm(at)) field.push({ kind, x, at, roll, used: false, drift: 0 });
        }
      }
    }
    // The belt is a crowd of rocks, some of them crossing, with a few supplies in between.
    const rocks = 13 + 7 * densities[density] + Math.round(count / 3);
    for (let i = 0; i < rocks; i++)
      field.push({
        kind: 'rock',
        x: random(),
        at: belt.from + ((belt.to - belt.from) * (i + random())) / rocks,
        roll: random(),
        used: false,
        drift: random() < 0.55 ? (random() - 0.5) * 0.16 : 0,
      });
    for (let i = 0; i < 5; i++)
      field.push({ kind: i % 2 ? 'boost' : 'item', x: 0.08 + random() * 0.84, at: belt.from + 0.02 + i * 0.03, roll: random(), used: false, drift: 0 });
    field.sort((a, b) => a.at - b.at);
    const ships = roster.map((p, i) => {
      const x = (pads[i] + 0.5) / count;
      return {
        ...p,
        pad: pads[i],
        x,
        vx: 0,
        aim: x,
        turn: random() * 0.4,
        bump: 0,
        immune: 0,
        progress: 0,
        speed: 0,
        base: (392 + random() * 40) / length,
        form: 0,
        mood: 0,
        moodAt: 0,
        boost: 0,
        stun: 0,
        shield: 0,
        sling: 0,
        wake: null,
        blind: null,
        shove: 2 + random() * 4,
        line: null,
        lost: 0,
        dry: false,
        // Whoever leads has flown harder, so that tank empties first.
        fuel: dry + gauss() * 0.003,
        v: 0,
        gas: 0.02 + random() * 0.075,
        gasUsed: false,
        tank: true,
        hook: 0.03 + random() * 0.1,
        push: 0.3 + random() * 0.9,
        gate: (random() - 0.5) * 2,
        restarting: false,
        finished: false,
        finishTime: null,
        lastItem: null,
        events: [],
        lastPass: -1,
        rank: 0,
      };
    });
    ships.forEach((s) => (s.rank = s.pad + 1));
    const game = {
      ships,
      field,
      belt,
      hole,
      fort,
      missileCount: 0,
      collisionCount: 0,
      seed,
      density,
      speed,
      hash: (hash >>> 0).toString(16).padStart(8, '0').toUpperCase(),
      order: ships.slice().sort((a, b) => a.pad - b.pad),
      finishOrder: [],
      audit: [],
      projectiles: [],
      tanks: [],
      hooks: [],
      simTime: 0,
      checkpoint: 0,
      // cruise, belt, hole, fort, sprint, coast, dock
      stage: 'cruise',
      overdrive: false,
      coasting: false,
      opening: 0.5,
      slow: 1,
      crossedAt: 0,
      impactCount: 0,
      boostCount: 0,
      itemUseCount: 0,
      itemHitCount: 0,
      itemBlockCount: 0,
      overtakeCount: 0,
      leadChanges: 0,
      pushCount: 0,
      swallowed: 0,
      step,
    };
    let ticks = 0,
      nextVolley = 6.2,
      held = 0,
      events = [];
    function log(ship, type, details = {}) {
      const event = {
        type,
        timeMs: Math.round(game.simTime * 1000),
        progress: ship.progress,
        x: ship.x,
        ...details,
      };
      ship.events.push(event);
      events.push({ ship, ...event });
    }
    function hit(target, type, delay, source) {
      const details = source ? { item: type, sourceId: source.id } : { item: type };
      if (target.lost) return false;
      if (target.shield > 0 || target.immune > 0) {
        target.shield = 0;
        game.itemBlockCount++;
        log(target, 'item_block', details);
        return false;
      }
      target.stun = delay;
      target.immune = delay + 0.65;
      target.vx = (target.x < 0.5 ? 1 : -1) * 0.14;
      target.boost = target.sling = 0;
      if (source) game.itemHitCount++;
      log(target, source ? 'item_hit' : 'hazard', { ...details, delayMs: Math.round(delay * 1000) });
      return true;
    }
    function accelerate(ship, duration) {
      ship.boost = Math.max(ship.boost, duration);
      game.boostCount++;
    }
    function launch(source, target) {
      if (!target || source.progress >= target.progress || target.lost) return;
      const duration = clamp(0.55 + (target.progress - source.progress) * 1.4, 0.55, 0.9);
      game.projectiles.push({
        source,
        target,
        start: source.progress,
        x: source.x,
        elapsed: 0,
        duration,
        bend: (source.x < 0.5 ? 1 : -1) * (0.09 + random() * 0.15),
      });
      game.missileCount++;
      log(source, 'missile', {
        targetId: target.id,
        leader: !ships.some((s) => !s.finished && s.progress > target.progress),
      });
    }

    // ------------------------------------------------------------ pilots
    function steer(s, active) {
      const elapsed = dt * pace;
      if (s.stun || s.bump) {
        // Bleed off a hit locally. Don't spring back to the old flight path.
        s.vx *= Math.exp(-5 * elapsed);
        s.turn = 0;
        // A ship without an engine cannot resist the black hole.
        if (s.stun && Math.abs(s.progress - hole.at) < hole.reach) s.vx += (hole.x - s.x) * elapsed * 1.6;
      } else if (s.dry) {
        // Everybody has to squeeze through the same gap.
        const room = Math.max(0.02, game.opening - 0.05),
          aim = 0.5 + clamp(s.gate * Math.min(room, 0.34), -room, room);
        s.vx += (clamp((aim - s.x) * 1.5, -0.12, 0.12) - s.vx) * (1 - Math.exp(-2.6 * elapsed));
      } else {
        const zone = Math.abs(s.progress - hole.at) < hole.reach;
        if (zone && !s.line) {
          // The closer to the hole, the faster the way out. Those behind dare more.
          const dare = active.indexOf(s) / Math.max(1, active.length - 1);
          s.line = { side: s.x === hole.x ? (random() < 0.5 ? -1 : 1) : Math.sign(s.x - hole.x), near: 0.066 + 0.27 * random() ** (0.75 + dare * 0.9) };
        }
        if (zone && s.progress < hole.at + 0.008) {
          s.aim = clamp(hole.x + s.line.side * s.line.near, 0.02, 0.98);
          s.vx += (clamp((s.aim - s.x) * 3, -0.24, 0.24) - s.vx) * (1 - Math.exp(-6 * elapsed));
        } else {
          s.turn -= elapsed;
          const beam = fort.shots.find((b) => b.t < b.fire && b.t > b.fire - 0.42 && Math.abs(b.x - s.x) < 0.078);
          if (beam && !beam.seen.has(s)) {
            // One look at the crosshair, one chance to get out of it.
            beam.seen.add(s);
            if (random() < 0.7) {
              const side = s.x < 0.12 ? 1 : s.x > 0.88 ? -1 : Math.sign(s.x - beam.x) || 1;
              s.aim = clamp(beam.x + side * 0.15, 0.01, 0.99);
              s.turn = 0.5;
              s.dodge = 0.5;
            }
          }
          s.dodge = Math.max(0, (s.dodge || 0) - elapsed);
          if (!s.dodge) {
            const rock = field.find((o) => !o.used && o.kind === 'rock' && o !== s.blind && o.at > s.progress + 0.003 && o.at < s.progress + 0.026 && Math.abs(o.x + o.drift * 0.5 - s.x) < 0.085);
            if (rock) {
              s.blind = rock;
              if (random() < 0.76) {
                const near = rock.x + rock.drift * 0.5,
                  side = near < 0.13 ? 1 : near > 0.87 ? -1 : Math.sign(s.x - near) || (random() < 0.5 ? -1 : 1);
                s.aim = clamp(near + side * 0.13, 0.01, 0.99);
                s.turn = 0.45;
                s.dodge = 0.3;
              }
            }
          }
          if (s.turn <= 0) {
            // Cruise straight unless there is something to gain: supplies, or a wake to ride.
            const pickup = field.find(
              (o) =>
                !o.used &&
                o.kind !== 'rock' &&
                o.at > s.progress + 0.018 &&
                o.at < s.progress + 0.068 &&
                Math.abs(o.x - s.x) < 0.16,
            );
            const tow = active.find((o) => o !== s && !o.lost && !o.stun && o.progress > s.progress + 0.006 && o.progress < s.progress + 0.05 && Math.abs(o.x - s.x) < 0.2);
            s.aim = pickup && Math.abs(pickup.x - s.x) > 0.055 ? pickup.x : tow && random() < 0.55 ? tow.x : random() < 0.25 ? 0.06 + random() * 0.88 : s.x;
            s.turn = 0.9 + random() * 0.8;
          }
          const desired = clamp((s.aim - s.x) * (s.dodge ? 4.5 : 2), s.dodge ? -0.3 : -0.115, s.dodge ? 0.3 : 0.115);
          s.vx += (desired - s.vx) * (1 - Math.exp(-(s.dodge ? 14 : 8) * elapsed));
        }
      }
      s.x += s.vx * elapsed;
      if (s.x < 0 || s.x > 1) {
        s.x = clamp(s.x, 0, 1);
        s.vx *= -0.25;
        s.turn = 0;
        log(s, 'ricochet');
      }
    }
    // Wing against wing. Under power they knock each other sideways, without fuel the
    // one who pushes off gains exactly what the other loses.
    function collide(active) {
      const radius = Math.min(0.064, 1.15 / Math.max(1, count));
      for (let i = 0; i < active.length; i++) {
        const a = active[i];
        if (a.finished || a.bump || a.stun || a.lost) continue;
        for (let j = i + 1; j < active.length; j++) {
          const b = active[j];
          if (b.finished || b.bump || b.stun || b.lost) continue;
          const dx = b.x - a.x,
            dy = (a.progress - b.progress) * length;
          if (a.dry && b.dry) {
            if (Math.abs(dy) > 120 || Math.abs(dx) > radius * 1.35 || (a.push > 0 && b.push > 0)) continue;
            const by = a.push > 0 ? b : b.push > 0 ? a : random() < 0.42 ? a : b,
              on = by === a ? b : a,
              way = Math.sign(on.x - by.x) || (random() < 0.5 ? -1 : 1),
              power = 28 + random() * 26;
            by.v += power;
            on.v -= power * 0.9;
            by.vx = -way * 0.05;
            on.vx = way * 0.24;
            by.push = 0.75 + random() * 0.9;
            on.push = Math.max(on.push, 0.4);
            on.bump = 0.34;
            by.bump = 0.12;
            game.pushCount++;
            log(by, 'push', { otherId: on.id, x: (a.x + b.x) / 2, progress: (a.progress + b.progress) / 2 });
            break;
          }
          if (a.dry || b.dry) continue;
          const shove = Math.abs(dy) < 150 && Math.abs(dx) < 0.15 && (a.shove <= 0 || b.shove <= 0) && game.simTime > 3;
          if (!shove) {
            if (Math.abs(dy) > 185 || Math.abs(dx) > radius) continue;
            if ((dx / radius) ** 2 + (dy / 185) ** 2 > 1 || (a.vx - b.vx) * dx < 0) continue;
          }
          const closingSpeed = shove ? 0.3 : Math.abs(a.vx - b.vx);
          const sign = dx < 0 ? -1 : 1;
          const impulse = Math.min(0.2, 0.13 + closingSpeed * 0.3);
          if (shove) {
            const by = a.shove > 0 ? b : b.shove > 0 ? a : random() < 0.5 ? a : b,
              on = by === a ? b : a,
              way = by === a ? sign : -sign;
            by.shove = 4.2 + random() * 4.2;
            on.shove = Math.max(on.shove, 1);
            by.vx = way * 0.1;
            on.vx = way * 0.3;
            on.bump = 0.5;
            by.bump = 0.12;
            on.boost = 0;
            game.collisionCount++;
            log(by, 'collision', { otherId: on.id, shove: true, x: on.x, progress: on.progress, closingSpeed });
            break;
          }
          a.vx = -sign * impulse;
          b.vx = sign * impulse;
          a.bump = b.bump = count > 16 ? 0.75 : 0.52;
          game.collisionCount++;
          log(a, 'collision', {
            otherId: b.id,
            x: (a.x + b.x) / 2,
            progress: (a.progress + b.progress) / 2,
            closingSpeed,
          });
          break;
        }
      }
    }
    function useItem(ship, box, active) {
      const rank = active.indexOf(ship),
        ratio = rank / Math.max(1, active.length - 1);
      const pool =
        ratio < 0.26
          ? ['SHIELD', 'TURBO']
          : ratio > 0.64
            ? ['WARP', 'MISSILE', 'TURBO', 'WARP', 'EMP', 'SHIELD']
            : ['MISSILE', 'TURBO', 'EMP', 'SHIELD', 'WARP'];
      const item = pool[Math.floor(box.roll * pool.length)];
      box.used = true;
      box.type = item;
      ship.lastItem = item;
      game.itemUseCount++;
      log(ship, 'item_use', { item, boxProgress: box.at });
      if (item === 'TURBO') accelerate(ship, 1.1);
      if (item === 'SHIELD') ship.shield = 3.2;
      if (item === 'WARP') {
        // A fast dash keeps the ship on the course and preserves contact checks.
        accelerate(ship, 0.75);
        ship.sling = Math.max(ship.sling, 0.45);
        log(ship, 'warp', { item });
      }
      if (item === 'MISSILE') launch(ship, active[rank - 1]);
      if (item === 'EMP')
        for (const target of active.slice(Math.max(0, rank - 2), rank))
          if (target.progress > ship.progress) hit(target, item, 0.43, ship);
    }

    // ------------------------------------------------------------ set pieces
    function enter(stage) {
      game.stage = stage;
      log(game.order[0], 'stage', { stage });
    }
    function gravity(s) {
      const dy = s.progress - hole.at;
      if (Math.abs(dy) > hole.reach || s.lost) return 1;
      const close = s.line ? clamp(1 - (s.line.near - 0.06) / 0.28, 0, 1) : 0.3;
      if (((s.x - hole.x) / hole.rx) ** 2 + (dy / hole.ry) ** 2 < 1 && s.immune <= 0) {
        if (s.shield > 0) {
          s.shield = 0;
          s.immune = 0.6;
          s.vx = (Math.sign(s.x - hole.x) || 1) * 0.3;
          game.itemBlockCount++;
          log(s, 'item_block', { item: 'HOLE' });
        } else {
          s.lost = 1.25;
          s.stun = s.boost = s.sling = 0;
          game.swallowed++;
          log(s, 'swallow');
          return 0;
        }
      }
      if (dy > 0 && s.line && !s.line.done) {
        s.line.done = true;
        if (close > 0.25) {
          accelerate(s, 0.3 + close * 0.95);
          if (close > 0.62) log(s, 'slingshot');
        }
      }
      return 1 + 0.42 * close * (1 - Math.abs(dy) / hole.reach);
    }
    // Nobody knows where the other end of the hole is.
    function spit(s, front) {
      s.lost = 0;
      s.progress = clamp(front + (random() * 0.044 - 0.031), hole.at + 0.012, dry - 0.02);
      s.x = 0.08 + random() * 0.84;
      s.vx = 0;
      s.immune = 1;
      s.restarting = true;
      s.line = { done: true, side: 1, near: 0.4 };
      accelerate(s, 0.5);
      log(s, 'spit');
    }
    function fortress(active) {
      const lead = active[0].progress;
      if (fort.state === 'away') {
        if (lead < fort.from) return;
        fort.state = 'here';
        fort.at = lead + 0.09;
        fort.next = game.simTime + 1.1;
        fort.left = 5;
        enter('fort');
      }
      if (fort.state === 'gone') return;
      const near = lead + 0.043;
      if (fort.state === 'here') {
        fort.at += Math.max(0.6 * (400 / length) * pace, (near - fort.at) * 2.4 + 0.026 * pace) * dt;
        fort.at = Math.max(fort.at, lead + 0.034);
        if ((!fort.left && !fort.shots.length) || lead > fort.to) {
          fort.state = 'gone';
          fort.goneAt = game.simTime;
          fort.shots.length = 0;
          log(active[0], 'fort_down', { progress: fort.at, x: fort.x });
          return;
        }
      }
      if (fort.left && game.simTime >= fort.next && fort.shots.length < (count > 14 ? 2 : 1)) {
        const second = fort.shots.length && active.length > 2 ? 1 + Math.floor(random() * 2) : 0,
          target = active.filter((s) => !s.lost)[second] || active[0];
        // Follow the leader for a moment, hold still, fire.
        fort.shots.push({ target, x: target.x, t: 0, fire: 1.02, end: 1.36, fired: false, seen: new Set(), hits: 0 });
        fort.left--;
        fort.next = game.simTime + 1.5 + random() * 0.35;
        log(target, 'lock');
      }
      fort.shots = fort.shots.filter((b) => {
        b.t += dt;
        if (b.t < 0.6 && !b.target.finished) b.x += clamp(b.target.x - b.x, -0.7 * dt, 0.7 * dt);
        if (b.t >= b.fire) {
          if (!b.fired) {
            b.fired = true;
            log(b.target, 'beam', { x: b.x });
          }
          if (b.t < b.fire + 0.2)
            for (const s of active)
              if (!s.finished && !s.lost && s.progress < fort.at && Math.abs(s.x - b.x) < 0.046 && !b.seen.has(s.id)) {
                b.seen.add(s.id);
                if (hit(s, 'BEAM', 0.66)) b.hits++;
              }
        }
        if (b.t < b.end) return true;
        if (!b.hits) log(b.target, 'beam_miss', { x: b.x });
        return false;
      });
    }

    // ------------------------------------------------------------ out of fuel
    function coast(s, front, active) {
      if (!s.dry) {
        const place = active.indexOf(s) / Math.max(1, active.length - 1);
        if (s.progress < s.fuel + place * 0.016 && !game.crossedAt) return false;
        s.dry = true;
        s.v = 500 * (1 + gauss() * 0.014) * pace;
        s.boost = s.sling = s.shield = 0;
        s.wake = null;
        s.speed = Math.max(s.speed, s.v);
        log(s, 'dry');
        if (!game.coasting) {
          game.coasting = true;
          game.projectiles.length = 0;
          enter('coast');
        }
      }
      const left = 1 - s.progress,
        leading = s.progress >= front;
      s.push -= dt;
      s.v *= 1 - 0.035 * dt;
      if (!s.gasUsed && !s.stun && !game.crossedAt) {
        // One fire extinguisher per ship. The leader would rather keep it for later.
        const chased = active.some((o) => o !== s && o.progress < s.progress && s.progress - o.progress < 0.004);
        if (left < (leading ? (chased ? s.gas * 0.5 : 0.012) : s.gas) && left > 0.004) {
          s.gasUsed = true;
          s.v += 58 + random() * 26;
          s.puff = 0.7;
          log(s, 'gas');
        }
      }
      if (s.tank && !s.stun && left < 0.13 && left > 0.012) {
        // Drop the empty tank on whoever sits right behind.
        const below = active.find((o) => o !== s && !o.finished && o.progress < s.progress - 0.003 && s.progress - o.progress < 0.0125 && Math.abs(o.x - s.x) < 0.07);
        if (below && random() < dt * 1.5) {
          s.tank = false;
          s.v += 26;
          game.tanks.push({ x: s.x, progress: s.progress - 0.003, vx: (below.x - s.x) * 1.2, v: s.v - 260, by: s, on: below, age: 0 });
          log(s, 'tank', { otherId: below.id });
        }
      }
      if (s.hook && !leading && !s.stun && !game.crossedAt && left < s.hook && left > 0.016 && game.hooks.length < 3) {
        // A magnetic hook on the ship ahead: what the thrower gains, the other one loses.
        const prey = active.filter((o) => !o.finished && !o.lost && o.progress > s.progress + 0.0055 && o.progress < s.progress + (count > 12 ? 0.02 : 0.034) && Math.abs(o.x - s.x) < 0.42 && !game.hooks.some((k) => k.on === o)).at(-1);
        if (prey) {
          s.hook = 0;
          game.hooks.push({ by: s, on: prey, t: 0 });
          log(s, 'hook', { otherId: prey.id });
        }
      }
      s.puff = Math.max(0, (s.puff || 0) - dt);
      // Whoever is late gets a tow, so that nobody drifts forever.
      if (game.crossedAt) s.v = Math.max(s.v, 620 * pace);
      s.v = clamp(s.v, 240, 760);
      if (s.stun) return true;
      s.speed += (s.v - s.speed) * (1 - Math.exp(-3.4 * dt));
      return true;
    }
    function freight() {
      game.hooks = game.hooks.filter((k) => {
        k.t += dt;
        if (k.by.finished || k.on.finished || k.by.stun || k.t > 1.15 || k.on.progress - k.by.progress < 0.0035) return false;
        // The line has to get there first.
        if (k.t < 0.22) return true;
        k.by.v += 95 * dt;
        k.on.v -= 68 * dt;
        return true;
      });
      game.tanks = game.tanks.filter((t) => {
        t.age += dt;
        t.progress += (t.v * dt) / length;
        t.x += t.vx * dt;
        const s = ships.find((o) => o !== t.by && !o.finished && !o.lost && Math.abs(o.x - t.x) < 0.045 && Math.abs(o.progress - t.progress) < 0.004);
        if (s) {
          s.v -= 62;
          s.bump = 0.4;
          s.vx += (Math.sign(s.x - t.x) || 1) * 0.12;
          log(s, 'tank_hit', { otherId: t.by.id });
          return false;
        }
        return t.age < 2.4;
      });
    }

    function finish(ship) {
      const rank = game.finishOrder.push(ship),
        amount = (type) => ship.events.filter((e) => e.type === type).length;
      game.audit.push({
        rank,
        shipId: ship.id,
        label: ship.label,
        finishMs: Math.round(ship.finishTime * 1000),
        finishTime: ship.finishTime,
        hazards: amount('hazard'),
        boosts: amount('boost') + amount('overdrive') + amount('warp') + amount('slingshot') + amount('restart'),
        items: amount('item_use'),
        hits: amount('item_hit'),
        overtakes: ship.events.reduce((sum, e) => sum + (e.places || 0), 0),
      });
      if (rank === 1) {
        game.crossedAt = game.simTime;
        game.stage = 'dock';
      }
      log(ship, 'finish', { rank });
    }
    function step() {
      if (game.finishOrder.length === ships.length) return [];
      game.simTime = ++ticks * dt;
      events = [];
      const active = game.order.slice(game.finishOrder.length),
        finished = [],
        boxes = [];
      // Resolve all movement against the same ranking before applying attacks.
      const front = active[0].progress;
      for (const o of field)
        if (o.drift && !o.used) {
          o.x += o.drift * dt * pace;
          if (o.x < 0.02 || o.x > 0.98) o.drift = Math.abs(o.drift) * (o.x < 0.5 ? 1 : -1);
        }
      if (game.coasting && !game.crossedAt)
        // The doors race the leader to the line.
        game.opening = clamp(slit + ((0.5 - slit) * (1 - front)) / doors, slit, game.opening);
      for (const s of active) {
        for (const timer of ['stun', 'boost', 'shield', 'sling', 'immune', 'bump'])
          s[timer] = Math.max(0, s[timer] - dt);
        s.shove -= dt;
        if (s.lost) {
          if ((s.lost -= dt) <= 0) spit(s, front);
          continue;
        }
        steer(s, active);
        if (!s.stun && s.immune > 0 && !s.restarting) {
          s.restarting = true;
          if (!s.dry) accelerate(s, 0.62);
          log(s, 'restart');
        }
        if (!s.immune) s.restarting = false;
        const before = s.progress;
        let change;
        if (coast(s, front, active)) change = s.stun ? 0 : (s.speed * dt) / length;
        else {
          // Good and bad spells instead of a fixed order of strength.
          if ((s.moodAt -= dt) <= 0) {
            s.moodAt = 1 + random() * 1.6;
            s.mood = clamp(gauss() * 0.085, -0.17, 0.17);
          }
          s.form += (s.mood - s.form) * dt * 1.7;
          // Ride the wake of the ship ahead. Its light trail bends towards the follower.
          s.wake = null;
          for (const o of active) {
            if (o === s || o.lost || o.stun || o.progress < s.progress + 0.004) continue;
            if (o.progress - s.progress < 0.052 && Math.abs(o.x - s.x) < 0.052) s.wake = o;
          }
          const gap = front - s.progress;
          const thrust = s.stun > 0 ? 0 : s.boost > 0 ? 1.78 : 1;
          const rate =
            s.base *
            pace *
            thrust *
            (1 + s.form) *
            (1 + (s.wake ? 0.2 : 0) + Math.min(0.2, gap * 3.4)) *
            (game.overdrive ? 1.24 : 1) *
            (s.sling && !s.stun ? 1.4 : 1) *
            Math.min(1, 0.25 + game.simTime * 0.8) *
            gravity(s);
          if (s.lost) continue;
          s.speed = rate * length;
          change = rate * dt;
        }
        s.progress += change;
        if (s.progress >= 1) {
          if (Math.abs(s.x - 0.5) > game.opening - 0.012) {
            // Shoved out of the gap at the last moment: straight into the door.
            s.progress = 1 - 46 / length;
            s.speed = 60;
            s.v = Math.max(s.v - 40, 380);
            s.vx = Math.sign(0.5 - s.x) * 0.26;
            s.bump = 0.5;
            s.gate = 0;
            log(s, 'door', { progress: 1 });
            continue;
          }
          s.finishTime = +(game.simTime - (dt * (s.progress - 1)) / change).toFixed(6);
          s.progress = 1;
          s.finished = true;
          finished.push(s);
          continue;
        }
        for (const o of field) {
          if (o.at > s.progress) break;
          if (o.used || o.at <= before || Math.abs(o.x - s.x) > (o.kind === 'rock' ? 0.058 : 0.084)) continue;
          if (o.kind === 'boost') {
            accelerate(s, 0.52 + o.roll * 0.28);
            log(s, 'boost');
          } else if (o.kind === 'rock') {
            o.used = true;
            game.impactCount++;
            hit(s, 'HAZARD', 0.44 + o.roll * 0.24);
          } else boxes.push([s, o]);
        }
      }
      collide(active);
      freight();
      const targets = active.filter((s) => !s.finished && !s.lost).sort((a, b) => b.progress - a.progress || a.pad - b.pad);
      for (const [s, box] of boxes) if (!box.used) useItem(s, box, targets);
      // Fire from the pursuing pack at the actual leader, even in a two-ship race.
      if (game.simTime >= nextVolley && targets.length > 1) {
        const target = targets[0];
        const candidates = targets.filter((s) => !s.stun && s.progress < target.progress);
        const busy = game.stage === 'fort' || Math.abs(target.progress - hole.at) < hole.reach;
        if (candidates.length && !busy && !target.immune && target.progress < dry - 0.03) {
          const shooter = candidates[Math.floor(random() * Math.min(6, candidates.length))];
          launch(shooter, target);
          nextVolley = game.simTime + (game.overdrive ? 1.7 : 2.6) + random() * 0.9;
        }
      }
      game.projectiles = game.projectiles.filter((p) => {
        if (p.target.finished || p.target.lost) return false;
        p.elapsed += dt;
        if (p.elapsed < p.duration) return true;
        hit(p.target, 'MISSILE', 0.72, p.source);
        return false;
      });
      if (targets.length && !game.coasting) fortress(targets);
      finished.sort((a, b) => a.finishTime - b.finishTime || a.pad - b.pad).forEach(finish);
      const oldLeader = game.order[0];
      game.order.sort((a, b) => b.progress - a.progress || a.finishTime - b.finishTime || a.pad - b.pad);
      const leader = game.order[0];
      if (ticks > 1 && leader !== oldLeader && !game.crossedAt) {
        // Side by side the lead flickers. Count it once it has held for a moment.
        if (game.simTime - held > 0.25) {
          game.leadChanges++;
          log(leader, 'lead');
        }
        held = game.simTime;
      }
      game.order.forEach((s, i) => {
        const places = s.rank - i - 1;
        s.rank = i + 1;
        if (!s.finished && places > 0 && game.simTime - s.lastPass > 0.45) {
          s.lastPass = game.simTime;
          game.overtakeCount++;
          log(s, 'overtake', { places });
        }
      });
      const at = leader.progress;
      if (game.stage === 'cruise' && at > belt.from - 0.03 && at < belt.to) enter('belt');
      else if ((game.stage === 'belt' || game.stage === 'cruise') && at > hole.at - hole.reach - 0.035) enter('hole');
      game.checkpoint = [0.25, 0.5, 0.72].filter((mark) => at >= mark).length;
      if (!game.overdrive && at >= 0.765 && !game.coasting) {
        game.overdrive = true;
        enter('sprint');
        for (const s of ships)
          if (!s.finished && !s.lost) {
            accelerate(s, 0.6 + Math.min(0.85, (at - s.progress) * 9));
            log(s, 'overdrive');
          }
      }
      game.slow = tempo();
      return events;
    }
    // Presentation only: how fast the clock on the wall should run.
    function tempo() {
      const [first, second] = game.order;
      if (!first || !second) return 1;
      if (game.crossedAt) return game.simTime - game.crossedAt < 0.12 ? 0.2 : 1.15;
      if (game.stage === 'hole' && ships.some((s) => s.lost > 0.95)) return 0.55;
      if (fort.shots.some((b) => b.t > b.fire - 0.12 && b.t < b.fire + 0.14)) return 0.55;
      if (!game.coasting) return 1;
      const left = (1 - first.progress) * length,
        close = (first.progress - second.progress) * length < 130;
      return left < 170 ? 0.24 : left < 620 ? (close ? 0.36 : 0.6) : 0.9;
    }
    return game;
  }
  const items = { SHIELD: '실드', MISSILE: '미사일', TURBO: '터보', EMP: 'EMP', WARP: '워프' };
  return { create, parse, max, length, dry, doors, slit, dt, colors, speeds, densities, items };
})();
if (typeof module !== 'undefined') module.exports = SpaceRace;
