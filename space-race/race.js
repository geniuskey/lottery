// The simulation runs in fixed ticks. Only this file determines the finish order.
const SpaceRace = (() => {
  const dt = 1 / 60,
    length = 16800,
    max = 36,
    sprint = 1 - 1000 / length,
    pursuitTicks = Math.round(0.45 / dt);
  const speeds = { cinematic: 0.78, normal: 1, turbo: 1.3 },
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
  // FNV-1a of the complete race configuration, then Mulberry32 for course draws.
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
    const pace = speeds[speed];
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    // Shared objects occupy actual flight space. Boxes and rocks disappear on contact.
    const field = [];
    for (let band = 0; band < 14; band++) {
      for (const [kind, offset, count] of [
        ['boost', 490, 3],
        ['item', 870, 3],
        ['rock', 1220, densities[density]],
      ]) {
        for (let i = 0; i < count; i++) {
          const at = (band * 1150 + offset + (random() - 0.5) * 180) / length;
          const x = (i + 0.12 + random() * 0.76) / count;
          field.push({ kind, x, at, roll: random(), used: false });
        }
      }
    }
    field.sort((a, b) => a.at - b.at);
    const ships = roster.map((p) => {
      const x = (p.id + 0.5) / roster.length;
      return {
        ...p,
        x,
        vx: 0,
        aim: x,
        turn: 0,
        bump: 0,
        immune: 0,
        progress: 0,
        base: (415 + random() * 90) / length,
        phase: random() * Math.PI * 2,
        boost: 0,
        stun: 0,
        shield: 0,
        chargeTicks: 0,
        sling: 0,
        finished: false,
        finishTime: null,
        lastItem: null,
        events: [],
        lastPass: -1,
        rank: 0,
      };
    });
    const game = {
      ships,
      field,
      missileCount: 0,
      collisionCount: 0,
      seed,
      density,
      speed,
      hash: (hash >>> 0).toString(16).padStart(8, '0').toUpperCase(),
      order: ships.slice(),
      finishOrder: [],
      audit: [],
      projectiles: [],
      simTime: 0,
      checkpoint: 0,
      overdrive: false,
      impactCount: 0,
      boostCount: 0,
      itemUseCount: 0,
      itemHitCount: 0,
      itemBlockCount: 0,
      overtakeCount: 0,
      leadChanges: 0,
      step,
    };
    let ticks = 0,
      nextVolley = 1.35,
      events;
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
      const details = source ? { item: type, sourceId: source.id } : { item: 'HAZARD' };
      if (target.shield > 0 || target.immune > 0) {
        target.shield = 0;
        game.itemBlockCount++;
        log(target, 'item_block', details);
        return;
      }
      target.stun = delay;
      target.immune = delay + 0.65;
      target.vx = (target.x < 0.5 ? 1 : -1) * 0.14;
      target.boost = 0;
      if (source) game.itemHitCount++;
      log(target, source ? 'item_hit' : 'hazard', { ...details, delayMs: Math.round(delay * 1000) });
    }
    function accelerate(ship, duration) {
      ship.boost = Math.max(ship.boost, duration);
      game.boostCount++;
    }
    function launch(source, target) {
      if (!target || source.progress >= target.progress) return;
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
    function steer(s) {
      const elapsed = dt * pace;
      if (s.stun || s.bump) {
        // Bleed off a hit locally. Don't spring back to the old flight path.
        s.vx *= Math.exp(-5 * elapsed);
        s.turn = 0;
      } else {
        s.turn -= elapsed;
        if (s.turn <= 0) {
          // Cruise straight unless a nearby pickup warrants a course correction.
          const pickup = field.find(
            (o) =>
              !o.used &&
              o.kind !== 'rock' &&
              o.at > s.progress + 0.018 &&
              o.at < s.progress + 0.068 &&
              Math.abs(o.x - s.x) < 0.16,
          );
          s.aim = pickup && Math.abs(pickup.x - s.x) > 0.055 ? pickup.x : s.x;
          s.turn = 1.35 + random() * 0.85;
        }
        const desired = clamp((s.aim - s.x) * 2, -0.115, 0.115);
        s.vx += (desired - s.vx) * (1 - Math.exp(-8 * elapsed));
      }
      s.x += s.vx * elapsed;
      if (s.x < 0 || s.x > 1) {
        s.x = clamp(s.x, 0, 1);
        s.vx *= -0.25;
        s.turn = 0;
        log(s, 'ricochet');
      }
    }
    function collide(active) {
      const radius = Math.min(0.077, 1.2 / Math.max(1, ships.length));
      for (let i = 0; i < active.length; i++) {
        const a = active[i];
        if (a.finished || a.bump || a.stun) continue;
        for (let j = i + 1; j < active.length; j++) {
          const b = active[j];
          if (b.finished || b.bump || b.stun) continue;
          const dx = b.x - a.x,
            dy = (a.progress - b.progress) * length;
          if (Math.abs(dy) > 185 || Math.abs(dx) > radius) continue;
          if ((dx / radius) ** 2 + (dy / 185) ** 2 > 1 || (a.vx - b.vx) * dx < 0) continue;
          const closingSpeed = Math.abs(a.vx - b.vx);
          const sign = dx < 0 ? -1 : 1;
          const impulse = Math.min(0.2, 0.13 + closingSpeed * 0.3);
          a.vx = -sign * impulse;
          b.vx = sign * impulse;
          a.bump = b.bump = ships.length > 16 ? 0.75 : 0.52;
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
      if (item === 'SHIELD') ship.shield = 1.85;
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
    function finish(ship) {
      const rank = game.finishOrder.push(ship),
        count = (type) => ship.events.filter((e) => e.type === type).length;
      game.audit.push({
        rank,
        shipId: ship.id,
        label: ship.label,
        finishMs: Math.round(ship.finishTime * 1000),
        finishTime: ship.finishTime,
        hazards: count('hazard'),
        boosts: count('boost') + count('overdrive') + count('warp') + count('sling') + count('restart'),
        items: count('item_use'),
        hits: count('item_hit'),
        overtakes: ship.events.reduce((sum, e) => sum + (e.places || 0), 0),
      });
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
      for (const s of active) {
        for (const timer of ['stun', 'boost', 'shield', 'sling', 'immune', 'bump'])
          s[timer] = Math.max(0, s[timer] - dt);
        steer(s);
        if (!s.stun && s.immune > 0 && !s.restarting) {
          s.restarting = true;
          accelerate(s, 0.62);
          log(s, 'restart');
        }
        if (!s.immune) s.restarting = false;
        // A trailing pilot can bank a single pursuit burst in the final kilometre.
        // Stored charge survives a pass, but cannot be spent while stunned or leading.
        if (
          front >= sprint &&
          s.chargeTicks < pursuitTicks &&
          (front - s.progress) * length >= 30 &&
          !s.stun
        ) {
          if (++s.chargeTicks === pursuitTicks) {
            s.sling = 0.75;
            game.boostCount++;
            log(s, 'sling');
          }
        }
        const thrust = s.stun > 0 ? 0 : s.boost > 0 ? 1.88 : 1;
        // Ease in by distance so side-by-side ships do not swap ranks every tick.
        const gap = front - s.progress;
        const catchup = 1 + (game.overdrive ? Math.min(0.72, gap * 9) : Math.min(0.53, gap * 5.4));
        const wave = 1 + Math.sin(game.simTime * 2.4 + s.phase) * 0.105;
        const before = s.progress;
        const change =
          s.base *
          pace *
          dt *
          thrust *
          wave *
          catchup *
          (game.overdrive ? 1.18 : 1) *
          (s.sling && !s.stun ? 1.48 : 1);
        s.progress += change;
        if (s.progress >= 1) {
          s.finishTime = +(game.simTime - (dt * (s.progress - 1)) / change).toFixed(6);
          s.progress = 1;
          s.finished = true;
          finished.push(s);
          continue;
        }
        for (const o of field) {
          if (o.at > s.progress) break;
          if (o.used || o.at <= before || Math.abs(o.x - s.x) > (o.kind === 'rock' ? 0.064 : 0.084))
            continue;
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
      const targets = active.filter((s) => !s.finished).sort((a, b) => b.progress - a.progress);
      for (const [s, box] of boxes) if (!box.used) useItem(s, box, targets);
      // Fire from the pursuing pack at the actual leader, even in a two-ship race.
      if (game.simTime >= nextVolley && targets.length > 1) {
        const target = targets[0];
        const candidates = targets.filter((s) => !s.stun && s.progress < target.progress);
        if (candidates.length && !target.immune && target.progress < 0.963) {
          const shooter = candidates[Math.floor(random() * Math.min(6, candidates.length))];
          launch(shooter, target);
          nextVolley = game.simTime + (game.overdrive ? 1.45 : 2.05) + random() * 0.58;
        }
      }
      game.projectiles = game.projectiles.filter((p) => {
        if (p.target.finished) return false;
        p.elapsed += dt;
        if (p.elapsed < p.duration) return true;
        hit(p.target, 'MISSILE', 0.72, p.source);
        return false;
      });
      finished.sort((a, b) => a.finishTime - b.finishTime || a.id - b.id).forEach(finish);
      const oldLeader = game.order[0];
      game.order.sort((a, b) => b.progress - a.progress || a.finishTime - b.finishTime || a.id - b.id);
      const leader = game.order[0];
      if (ticks > 1 && leader !== oldLeader) {
        game.leadChanges++;
        log(leader, 'lead');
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
      game.checkpoint = [0.25, 0.5, 0.72].filter((at) => leader.progress >= at).length;
      if (!game.overdrive && game.checkpoint === 3) {
        game.overdrive = true;
        for (const s of ships)
          if (!s.finished) {
            accelerate(s, 0.6 + Math.min(0.85, (leader.progress - s.progress) * 6));
            log(s, 'overdrive');
          }
      }
      return events;
    }
    return game;
  }
  const items = { SHIELD: '실드', MISSILE: '미사일', TURBO: '터보', EMP: 'EMP', WARP: '워프' };
  return { create, parse, max, length, pursuitTicks, sprint, dt, colors, speeds, densities, items };
})();
if (typeof module !== 'undefined') module.exports = SpaceRace;
