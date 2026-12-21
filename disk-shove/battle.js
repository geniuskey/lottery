// World coordinates are independent of the projection, screen size and frame rate.
const DiskBattle = (() => {
  const dt = 1 / 60,
    radius = 430,
    max = 60,
    version = '2.0.0';
  const tempos = { rapid: 3, standard: 4.5, cinematic: 6 };
  function parse(input) {
    const names = [];
    for (const token of input.split(/[,\n]/)) {
      const [, base, count] = token.trim().match(/^(.*?)(?:\*(\d+))?$/s);
      const name = base.trim();
      if (!name) continue;
      const copies = Math.max(1, Number(count ?? 1));
      if (names.length + copies > max) return null;
      for (let i = 0; i < copies; i++) names.push(name);
    }
    const used = new Set(names),
      seen = new Map();
    return names.map((name) => {
      if (names.indexOf(name) === names.lastIndexOf(name)) return name;
      let i = seen.get(name) || 0;
      while (used.has(name + ' ' + ++i)) {}
      seen.set(name, i);
      const label = name + ' ' + i;
      used.add(label);
      return label;
    });
  }

  function create(names, goal, tempo, seed) {
    // FNV-1a + Mulberry32, as in space-race. Effects never consume this stream.
    let key = 2166136261;
    const config = JSON.stringify([version, names, goal, tempo, seed]);
    for (const byte of new TextEncoder().encode(config)) key = Math.imul(key ^ byte, 16777619);
    const hash = (key >>> 0).toString(16).padStart(8, '0').toUpperCase();
    function random() {
      key = (key + 0x6d2b79f5) | 0;
      let n = Math.imul(key ^ (key >>> 15), 1 | key);
      n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    }

    // Allocate equally spaced slots in concentric rings, then draw lots for them.
    const n = names.length;
    const rings =
      n <= 8
        ? [n]
        : n <= 20
          ? [Math.round(n / 3)]
          : n <= 36
            ? [Math.round(n / 6), Math.round(n / 3)]
            : [Math.round(n / 10), Math.round(n / 5), Math.round(n * 0.3)];
    if (n > 8) rings.push(n - rings.reduce((sum, k) => sum + k, 0));
    const r = [0, 64, 49, 36, 27][rings.length];
    const slots = [];
    rings.forEach((count, i) => {
      const d = rings.length === 1 ? 273 : ((i + 1) * 350) / rings.length;
      for (let j = 0; j < count; j++) {
        const a = ((j + i * 0.45) * 2 * Math.PI) / count;
        slots.push({ x: Math.round(d * Math.cos(a)), y: Math.round(d * Math.sin(a)) });
      }
    });
    const players = names.map((label, id) => {
      const { x, y } = slots.splice(Math.floor(random() * slots.length), 1)[0];
      const spin = (random() - 0.5) * 0.7;
      return {
        id,
        label,
        x,
        y,
        r,
        vx: -x * 0.32 - y * spin,
        vy: -y * 0.32 + x * spin,
        dashAt: 32 + Math.floor(random() * 64),
        boost: 0,
        stun: 0,
        hits: 0,
        wave: 0,
        alive: true,
      };
    });
    const interval = tempos[tempo] / dt;
    const game = {
      hash,
      seed,
      goal,
      tempo,
      players,
      alive: players.slice(),
      out: [],
      tick: 0,
      time: 0,
      radius,
      impacts: 0,
      dashImpacts: 0,
      waves: 0,
      pulse: 0,
      nextWave: interval,
      step,
    };
    const distance = (p) => Math.sqrt(p.x * p.x + p.y * p.y);
    const round = (v) => Math.round(v * 1e5) / 1e5;
    function dash(p, heat) {
      const others = game.alive.filter((o) => o !== p);
      const target = others[Math.floor(random() * others.length)];
      const dx = target.x - p.x + target.vx * 0.18,
        dy = target.y - p.y + target.vy * 0.18;
      const scale = (330 + random() * 100 + heat * 90) / Math.max(1, Math.sqrt(dx * dx + dy * dy));
      p.vx = p.vx * 0.26 + dx * scale;
      p.vy = p.vy * 0.26 + dy * scale;
      p.boost = 23;
      p.dashAt = game.tick + Math.round((84 + random() * 65) / (1 + heat * 0.3));
    }
    function move(p, heat) {
      const d = Math.max(1, distance(p));
      if (p.stun > 0) p.stun--;
      if (p.boost > 0) p.boost--;
      if (game.pulse && p.wave < game.waves && d <= game.pulse) {
        const push = (130 + heat * 135) * (0.55 + d / game.radius);
        p.vx += (p.x / d) * push;
        p.vy += (p.y / d) * push;
        p.stun = 12;
        p.wave = game.waves;
        p.boost = 0;
      }
      if (!p.stun && game.tick >= p.dashAt) dash(p, heat);
      // Disks can brake near the edge unless a hit has stunned them.
      const pull = p.stun ? 0 : 36 + Math.max(0, d / game.radius - 0.65) * 720;
      const friction = p.stun || p.boost ? 0.992 : 0.979;
      p.vx = p.vx * friction - (p.x / d) * pull * dt;
      p.vy = p.vy * friction - (p.y / d) * pull * dt;
      const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (speed > 630) {
        p.vx *= 630 / speed;
        p.vy *= 630 / speed;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    function collide(a, b, events) {
      const dx = b.x - a.x,
        dy = b.y - a.y,
        sq = dx * dx + dy * dy;
      if (sq >= 4 * r * r) return;
      const d = Math.sqrt(sq),
        nx = d ? dx / d : 1,
        ny = d ? dy / d : 0;
      const offset = r - d * 0.5;
      a.x -= nx * offset;
      a.y -= ny * offset;
      b.x += nx * offset;
      b.y += ny * offset;
      const speed = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (speed <= 0) return;
      const heavy = !!(a.boost || b.boost);
      const impulse = speed * 0.94 + (heavy ? 84 : 0);
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      if (speed < 65 && !heavy) return;
      if (heavy) game.dashImpacts++;
      game.impacts++;
      a.stun = b.stun = heavy ? 16 : 7;
      a.boost = b.boost = 0;
      a.hits++;
      b.hits++;
      events.push({ kind: 'hit', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, heavy });
    }

    function step() {
      const events = [];
      if (game.alive.length <= goal) return events;
      const tick = ++game.tick,
        time = (game.time = tick * dt);
      if (tick === 600) events.push({ kind: 'rush' });
      const heat = Math.min(1, Math.max(0, (time - 10) / 17) + (1 - game.alive.length / n) * 0.6);
      game.radius = Math.max(1, radius - Math.max(0, time - 3) * 5 - Math.max(0, time - 10) ** 2 * 0.45);
      if (tick === game.nextWave) {
        game.waves++;
        game.nextWave += Math.round(interval / (1 + heat * 0.5));
        game.pulse = 1;
        events.push({ kind: 'pulse' });
      }
      if (game.pulse) game.pulse += 760 * dt;
      const alive = game.alive;
      for (const p of alive) move(p, heat);
      if (game.pulse > game.radius) game.pulse = 0;
      for (let i = 0; i < alive.length; i++)
        for (let j = i + 1; j < alive.length; j++) collide(alive[i], alive[j], events);
      const exits = [];
      for (const p of alive) {
        p.x = round(p.x);
        p.y = round(p.y);
        p.vx = round(p.vx);
        p.vy = round(p.vy);
        if (distance(p) >= game.radius) exits.push(p);
      }
      // On the last tick, the farthest disk exits first. Break exact ties by seeded lot.
      if (exits.length) {
        for (const p of exits) p.tie = random();
        exits.sort((a, b) => distance(b) - distance(a) || a.tie - b.tie);
        for (const p of exits.slice(0, alive.length - goal)) {
          p.alive = false;
          p.rank = n - game.out.length;
          p.eliminatedAt = time;
          game.out.push(p);
          events.push({ kind: 'out', p, x: p.x, y: p.y });
        }
        game.alive = alive.filter((p) => p.alive);
        if (game.alive.length === goal) {
          for (const p of game.alive) p.tie = random();
          game.alive.sort((a, b) => distance(a) - distance(b) || a.tie - b.tie);
          game.alive.forEach((p, i) => (p.rank = i + 1));
        }
      }
      return events;
    }
    return game;
  }
  return { dt, radius, max, version, parse, create };
})();
if (typeof module !== 'undefined') module.exports = DiskBattle;
