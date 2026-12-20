// World coordinates are anchored at the feet. One step is always 1/60 second.
const Boxing = (() => {
  const dt = 1 / 60,
    clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const modes = {
    technical: { label: '테크니컬', tempo: 0.9, power: 0.86, defense: 0.45 },
    normal: { label: '보통', tempo: 1, power: 1, defense: 0.31 },
    mayhem: { label: '메이헴', tempo: 1.18, power: 1.22, defense: 0.19 },
  };
  // Wind-up, travel and recovery are in ticks. A strike only lands at contact.
  const punches = {
    jab: { name: '잽', load: 3, travel: 5, recover: 10, power: 8, reach: 137 },
    cross: { name: '스트레이트', load: 6, travel: 6, recover: 13, power: 15, reach: 144 },
    hook: { name: '훅', load: 8, travel: 6, recover: 15, power: 19, reach: 120 },
    upper: { name: '어퍼컷', load: 9, travel: 6, recover: 16, power: 22, reach: 113 },
  };
  function generator(seed) {
    let x = seed | 0;
    return () => {
      x = (x + 0x6d2b79f5) | 0;
      let z = Math.imul(x ^ (x >>> 15), 1 | x);
      z ^= z + Math.imul(z ^ (z >>> 7), 61 | z);
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    };
  }
  function lineup(players) {
    const n = players.length,
      cols = n <= 6 ? 2 : Math.ceil(Math.sqrt(n * 1.55)),
      rows = Math.ceil(n / cols);
    return players.map((p, i) => {
      const row = Math.floor(i / cols),
        count = Math.min(cols, n - row * cols);
      const t = rows === 1 ? 0.5 : row / (rows - 1),
        depth = rows === 2 ? 0.15 + 0.76 * t : t;
      const spread = cols === 2 ? (n === 2 ? 190 : 230 + Math.sin(Math.PI * t) * 104) : 330 + depth * 115;
      const x = count === 1 ? 600 : 600 + (((i % cols) * 2) / (count - 1) - 1) * spread;
      const y = rows === 1 ? 570 : rows >= 4 ? 361 + depth * 337 : 398 + depth * 288;
      return {
        ...p,
        x,
        y,
        dir: x > 600 ? -1 : 1,
        vx: 0,
        vy: 0,
        hp: 100,
        active: true,
        rank: null,
        koTime: null,
        reason: null,
        age: 0,
        step: 0,
        speed: 0,
        attack: null,
        guard: 0,
        dodge: 0,
        hit: 0,
        stun: 0,
        lift: 0,
        recoil: 0,
        punches: 0,
        hits: 0,
        damage: 0,
        kos: 0,
        combo: 0,
      };
    });
  }
  const distance = (a, b) => Math.hypot(b.x - a.x, (b.y - a.y) * 1.6);
  function match(players, winnerCount, intensity, seed) {
    const random = generator(seed),
      mode = modes[intensity],
      fighters = lineup(players);
    // Shuffle starting positions independently of the player IDs.
    const opening = random() < 0.5 ? -1 : 1;
    const spots = fighters.map(({ x, y, dir }) => ({ x, y, dir }));
    for (const f of fighters) {
      Object.assign(f, spots.splice(Math.floor(random() * spots.length), 1)[0]);
      // One corner pressures, the other gives ground. Alternate lanes so pairs meet apart.
      const pressure = (f.y > 465 && f.y < 615 ? -1 : 1) * opening;
      f.pace = fighters.length <= 6 ? (f.dir === pressure ? 1.21 : 0.53) : 0.85 + random() * 0.32;
      f.cooldown = 4 + Math.floor(random() * 20);
      f.retarget = 0;
      f.lateral = random() < 0.5 ? -1 : 1;
      f.tie = random();
    }
    const hitAudit = [],
      audit = [];
    let tick = 0,
      rush = false,
      alive = fighters,
      events = [];
    const size = () => clamp(Math.sqrt(8 / alive.length), 0.5, 1);
    function pick(f) {
      let best = Infinity;
      for (const b of alive)
        if (f !== b) {
          // Face the opposite corner for the opening exchange. Later, pivot to nearby threats.
          const facing = Math.abs(f.y - b.y) < 35 && (b.x - f.x) * f.dir > 0;
          const bias = tick < 108 && fighters.length <= 6 && facing ? 0.24 : 1;
          const d = distance(f, b) * (1 + 0.32 * random()) * (b.target === f ? 0.83 : 1) * bias;
          if (d < best) {
            f.target = b;
            best = d;
          }
        }
      f.retarget = 38 + Math.floor(random() * 60);
      f.lateral = random() < 0.5 ? -1 : 1;
    }
    function windup(f, b, d) {
      const roll = random();
      let type = roll < 0.34 ? 'jab' : roll < 0.65 ? 'cross' : roll < 0.86 ? 'hook' : 'upper';
      if (f.combo) type = random() < 0.68 ? 'cross' : 'hook';
      if (d > punches[type].reach) type = roll < 0.58 ? 'jab' : 'cross';
      const spec = punches[type],
        contact = spec.load + spec.travel;
      f.attack = { type, b, age: 0, contact, end: contact + spec.recover, aimX: b.x - f.x, aimY: b.y - f.y };
      f.combo = type === 'jab' && random() < 0.68 ? 1 : 0;
      const delay = f.combo ? 0 : Math.floor((13 + random() * 28) / (mode.tempo * (rush ? 1.6 : 1)));
      f.cooldown = f.attack.end + delay;
      if (
        !b.attack &&
        !b.stun &&
        !b.guard &&
        !b.dodge &&
        (f.x - b.x) * b.dir > 0 &&
        random() < mode.defense
      ) {
        if (random() < 0.28) b.dodge = contact + 9;
        else b.guard = contact + 9;
      }
    }
    function move(f, scale, strikes) {
      if (!f.target?.active || (--f.retarget <= 0 && !f.attack)) pick(f);
      const b = f.attack?.b || f.target,
        dx = b.x - f.x,
        dy = b.y - f.y,
        d = distance(f, b);
      for (const k of ['guard', 'dodge', 'hit', 'stun', 'cooldown']) if (f[k] > 0) f[k]--;
      if (!f.attack && !f.stun && Math.abs(dx) > 5) f.dir = Math.sign(dx);
      if (f.attack) {
        const a = f.attack;
        a.age++;
        if (a.age <= a.contact) {
          a.aimX = dx;
          a.aimY = dy;
        }
        if (a.age === punches[a.type].load) events.push({ kind: 'swing', f, type: a.type });
        if (a.age === a.contact) strikes.push(f);
        if (a.age >= a.end) f.attack = null;
      }
      const tempo = mode.tempo * (rush ? 1.27 : 1);
      if (!f.stun) {
        const aim = dx === 0 ? f.dir : Math.sign(dx);
        const gap = (dx * aim) / scale,
          staging = Math.abs(dy) > 48 * scale;
        const speed = tempo * 211 * (tick < 105 ? f.pace : 1);
        // Circle at the edge of reach during recovery, then step in on the front foot.
        const waiting = f.cooldown > 10;
        const range = waiting ? 130 : staging ? 108 : 98;
        let vx = clamp((gap - range) * 6, -140, speed) * aim;
        let vy = clamp(dy * (waiting ? 2 : 6), -speed * 0.72, speed * 0.72) + f.lateral * (waiting ? 62 : 21);
        if (f.dodge || f.guard || f.attack) {
          vx = f.dodge ? -aim * 98 : f.attack && f.attack.age > f.attack.contact ? -aim * 38 : 0;
          vy = 0;
        } else if (!f.cooldown && d < 125 * scale && gap > 42 && Math.abs(dy) < 35 * scale)
          windup(f, b, d / scale);
        if (f.x < 190) vx += 65;
        if (f.x > 1010) vx -= 65;
        if (f.y < 364) vy += 56;
        if (f.y > 698) vy -= 56;
        f.vx += (vx - f.vx) * 0.19;
        f.vy += (vy - f.vy) * 0.19;
      } else {
        f.vx *= 0.86;
        f.vy *= 0.86;
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.speed = Math.hypot(f.vx, f.vy);
      if (!f.stun) f.step += Math.min(200, f.speed) * 0.002;
    }
    function separate(scale) {
      for (let i = 0; i < alive.length; i++)
        for (let j = i + 1; j < alive.length; j++) {
          const a = alive[i],
            b = alive[j],
            d = distance(a, b);
          if (d >= 82 * scale) continue;
          const factor = (82 * scale - d) / 2 / Math.max(d, 0.01);
          const dx = d ? (b.x - a.x) * factor : 1,
            dy = (b.y - a.y) * factor;
          a.x -= dx;
          b.x += dx;
          a.y -= dy;
          b.y += dy;
        }
    }
    function connect(f, scale) {
      const a = f.attack,
        b = a.b,
        spec = punches[a.type];
      if (!b.active || b.dodge || distance(f, b) > spec.reach * scale || (b.x - f.x) * f.dir < 0) return;
      a.aimX = b.x - f.x;
      a.aimY = b.y - f.y;
      const block = b.guard > 0 && (f.x - b.x) * b.dir > 0;
      const counter = !block && b.attack && b.attack.age < b.attack.contact - 1;
      const crit = !block && (counter || random() < 0.115);
      const power =
        spec.power *
        (0.84 + random() * 0.32) *
        mode.power *
        (rush ? 1.38 : 1) *
        (crit ? 1.4 : block ? 0.14 : 1);
      const hpBefore = b.hp;
      b.hp = Math.max(0, b.hp - power);
      b.lastHit = f;
      f.punches++;
      b.hits++;
      f.damage += hpBefore - b.hp;
      const heavy = power >= 17;
      const force = (block ? 68 : 80 + power * (heavy ? 17 : 10)) * (1 + (100 - b.hp) * 0.003) * scale;
      b.vx = f.dir * force;
      b.vy = clamp((b.y - f.y) / scale / 60, -0.55, 0.55) * force;
      b.hit = block ? 5 : heavy ? 14 : 9;
      b.recoil = f.dir * (block ? 0.25 : heavy ? 1 : 0.62);
      b.stun = block ? 3 : heavy ? 10 : 6;
      b.lift = a.type === 'upper' && !block ? 1 : 0;
      if (counter) {
        b.attack = null;
        b.cooldown = b.stun + 9;
      }
      const time = tick * dt;
      hitAudit.push({
        hitNo: hitAudit.length + 1,
        time,
        hitMs: Math.round(time * 1000),
        attackerId: f.id,
        targetId: b.id,
        damage: hpBefore - b.hp,
        hpBefore,
        hpAfter: b.hp,
        crit,
        type: a.type,
        block,
      });
      events.push({ kind: 'hit', f, b, type: a.type, block, crit, counter, heavy, damage: power });
    }
    function knockouts() {
      const out = [];
      for (const f of alive) {
        const left = Math.max(126, 227 - (f.y - 336) * 0.43);
        const beyond = f.x < left || f.x > 1200 - left || f.y < 335 || f.y > 726;
        if (!f.hp || (beyond && f.stun && f.lastHit)) out.push(f);
        else {
          f.x = clamp(f.x, left, 1200 - left);
          f.y = clamp(f.y, 345, 710);
        }
      }
      // Resolve simultaneous contacts together. Seeded tie-breaks ignore input order.
      out.sort((a, b) => a.hp - b.hp || a.tie - b.tie);
      let n = alive.length;
      for (const f of out) {
        if (n <= winnerCount) {
          f.hp = Math.max(f.hp, 1);
          continue;
        }
        f.active = false;
        f.rank = n--;
        f.koTime = tick * dt;
        f.reason = f.hp ? 'RING OUT' : 'HEALTH KO';
        f.lastHit.kos++;
        f.attack = null;
        audit.push({
          order: audit.length + 1,
          fighterId: f.id,
          label: f.label,
          rank: f.rank,
          koTime: f.koTime,
          koMs: Math.round(f.koTime * 1000),
          reason: f.reason,
          hp: f.hp,
          punches: f.punches,
          hits: f.hits,
          damage: f.damage,
        });
        events.push({ kind: 'ko', b: f, f: f.lastHit });
      }
      if (out.length) alive = alive.filter((f) => f.active);
    }
    function step() {
      tick++;
      events = [];
      const scale = size();
      for (const f of fighters)
        if (!f.active && f.age < 66) {
          f.age++;
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.vx *= 0.91;
          f.vy *= 0.91;
        }
      if (alive.length > winnerCount) {
        rush = tick >= 600 || (alive.length <= winnerCount + 1 && tick >= 300);
        const strikes = [];
        for (const f of alive) move(f, scale, strikes);
        separate(scale);
        for (const f of strikes) connect(f, scale);
        knockouts();
      } else
        for (const f of alive) {
          if (f.attack && ++f.attack.age >= f.attack.end) f.attack = null;
          f.hit = Math.max(0, f.hit - 1);
          f.speed = 0;
        }
      return events;
    }
    return {
      fighters,
      audit,
      hitAudit,
      step,
      size,
      get alive() {
        return alive;
      },
      get time() {
        return tick * dt;
      },
      get rush() {
        return rush;
      },
    };
  }
  return { match, lineup, modes, punches, clamp, dt };
})();
if (typeof module !== 'undefined') module.exports = Boxing;
