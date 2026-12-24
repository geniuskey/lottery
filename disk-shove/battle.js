// World coordinates are independent of the projection, screen size and frame rate. One step
// is always 1/60 second; `slow` only tells the screen how fast to play the steps.
const DiskBattle = (() => {
  const dt = 1 / 60,
    radius = 430,
    max = 60,
    version = '3.0.0';
  const TAU = Math.PI * 2,
    SECTORS = 16,
    BITE = 86; // how deep a broken piece of the rim reaches in
  const tempos = { rapid: 3, standard: 4.5, cinematic: 6 };
  const lengths = { rapid: 19, standard: 24.5, cinematic: 28 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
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
  // FNV-1a over any description.
  function digest(value) {
    let key = 2166136261;
    for (const byte of new TextEncoder().encode(JSON.stringify(value))) key = Math.imul(key ^ byte, 16777619);
    return key;
  }

  function create(names, goal, tempo, seed) {
    // The code on the screen covers the names too. The draw itself only knows how many there are.
    const hash = (digest([version, names, goal, tempo, seed]) >>> 0).toString(16).padStart(8, '0').toUpperCase();
    const n = names.length;
    let key = digest([version, n, goal, tempo, seed]);
    function random() {
      key = (key + 0x6d2b79f5) | 0;
      let v = Math.imul(key ^ (key >>> 15), 1 | key);
      v ^= v + Math.imul(v ^ (v >>> 7), 61 | v);
      return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
    }
    function shuffle(list) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    }
    const wanted = clamp(goal, 1, Math.max(1, n - 1)),
      keep = wanted + 1,
      cuts = n - keep;
    // Fewer disks are larger disks, so the fight stays dense until the end.
    const sizeFor = (count) => clamp(radius * Math.sqrt(0.2 / Math.max(1, count)), 25, 62);

    // Equally spaced slots in concentric rings.
    const rings =
      n <= 8
        ? [n]
        : n <= 20
          ? [Math.round(n / 3)]
          : n <= 36
            ? [Math.round(n / 6), Math.round(n / 3)]
            : [Math.round(n / 10), Math.round(n / 5), Math.round(n * 0.3)];
    if (n > 8) rings.push(n - rings.reduce((sum, k) => sum + k, 0));
    const slots = [];
    rings.forEach((count, i) => {
      const d = rings.length === 1 ? 273 : ((i + 1) * 350) / rings.length;
      for (let j = 0; j < count; j++) {
        const a = ((j + i * 0.45) * TAU) / count;
        slots.push({ x: Math.round(d * Math.cos(a)), y: Math.round(d * Math.sin(a)) });
      }
    });
    // The only place where people meet the draw. Afterwards the match runs over starting slots.
    const seats = shuffle(names.map((_, i) => i));
    const grips = n > 24 ? 1 : 2;
    const ring = seats.map((id, slot) => {
      const { x, y } = slots[slot],
        spin = (random() - 0.5) * 0.7;
      return {
        id,
        slot,
        label: names[id],
        x,
        y,
        px: x,
        py: y,
        r: sizeFor(n),
        vx: -x * 0.2 - y * spin,
        vy: -y * 0.2 + x * spin,
        state: 'free',
        t: 0,
        cool: 0.7 + random() * 1.6,
        turn: random() < 0.5 ? -1 : 1,
        aim: 0,
        target: null,
        by: null,
        credit: 0,
        boost: 0,
        stun: 0,
        grip: grips,
        a: 0,
        effort: 0,
        teeter: 0,
        hits: 0,
        shoves: 0,
        outs: 0,
        clings: 0,
        wave: 0,
        tie: random(),
        alive: true,
      };
    });
    const players = names.map((_, id) => ring[seats.indexOf(id)]);
    const length = (cuts >= 4 ? 1 : [0.36, 0.56, 0.72, 0.86][Math.max(0, cuts)]) * lengths[tempo];
    const interval = Math.round(tempos[tempo] / dt);
    const kinds = shuffle(['crumble', 'storm', 'tilt']);
    const pieces = (cuts > 2 ? [0.17, 0.42, 0.8] : cuts > 0 ? [0.25, 0.62] : [0.35]).map((at, i) => ({
      type: kinds[i],
      at: at * length + random() * 0.7,
      done: false,
    }));
    const game = {
      hash,
      seed,
      goal: wanted,
      tempo,
      length,
      grips,
      players,
      ring,
      alive: ring.slice(),
      out: [],
      tick: 0,
      time: 0,
      show: 0,
      slow: 1,
      phase: 'battle',
      phaseTime: 0,
      radius,
      sectors: Array.from({ length: SECTORS }, () => ({ warn: 0, gone: 0 })),
      lean: { x: 0, y: 0 },
      piece: null,
      vortex: 0,
      recharged: false,
      pair: null,
      round: 0,
      stage: '',
      impacts: 0,
      dashImpacts: 0,
      waves: 0,
      pulse: 0,
      nextWave: interval,
      due: interval, // tick of the next wave, whatever its cause
      ranked,
      edge,
      step,
    };
    let events = [],
      slowLeft = 0,
      stageTime = 0,
      storm = [],
      lean = null,
      holdUntil = 0;
    const emit = (kind, o) => events.push({ kind, ...o });
    const distance = (p) => Math.sqrt(p.x * p.x + p.y * p.y);
    const round = (v) => Math.round(v * 1e5) / 1e5;
    const tempoTo = (value, seconds) => {
      game.slow = value;
      slowLeft = seconds;
    };
    const free = (p) => p.state === 'free' || p.state === 'charge' || p.state === 'dash';
    // Grip left, then work done, then a lot drawn at the start.
    function ranked() {
      const now = (p) => p.grip - (p.state === 'cling' ? 0.5 : 0);
      return [...game.alive].sort((a, b) => now(b) - now(a) || b.outs - a.outs || b.shoves - a.shoves || a.tie - b.tie);
    }
    const sectorAt = (x, y) => Math.floor(((Math.atan2(y, x) + TAU) % TAU) / (TAU / SECTORS)) % SECTORS;
    function edge(x, y, soon = false) {
      const s = game.sectors[sectorAt(x, y)];
      return game.radius - (s.gone || (soon && s.warn) ? BITE * (game.radius / radius) : 0);
    }
    // The schedule counts heads; it never looks at them. Whoever hangs on counts as half gone.
    function lag(self) {
      const u = clamp((game.time - length * 0.22) / (length * 0.78), 0, 1),
        want = n - cuts * Math.pow(u, 1 + 1.6 / Math.max(1, cuts));
      const hanging = game.alive.filter((p) => p.state === 'cling' && p !== self).length;
      return (game.alive.length - hanging * 0.7 - want) / Math.max(1, n * 0.07);
    }
    const late = () => game.time > length + 2.5;
    // The first fifth is for warming up: people hang on, but nobody is lost yet.
    const calm = () => game.time > length * 0.22 && game.alive.length > keep;

    // ------------------------------------------------------------ attack
    function choose(p) {
      let best = Infinity,
        target = null;
      const first = game.alive.length > 2 && game.time > 5 ? ranked()[0] : null;
      for (const q of game.alive) {
        if (q === p || q.state === 'fall') continue;
        const d = Math.hypot(q.x - p.x, q.y - p.y),
          danger = distance(q) / edge(q.x, q.y);
        let score = d * (0.7 + random() * 0.6) * (1.45 - 0.6 * danger);
        if (q === first) score *= 0.62;
        if (q.state === 'cling') {
          // Kicking at fingers is mean, and it takes the kicker to the edge as well.
          if (d > 330 || !calm() || lag() < 0) continue;
          score *= 0.55;
        }
        if (score < best) {
          best = score;
          target = q;
        }
      }
      return target;
    }
    function begin(p) {
      p.target = choose(p);
      if (!p.target) {
        p.cool = 0.5;
        return;
      }
      p.state = 'charge';
      p.t = 0.42 + random() * 0.22;
      p.effort = 0;
      aimAt(p, p.target);
      emit('charge', { p, q: p.target });
    }
    function aimAt(p, q) {
      const lead = q.state === 'cling' ? 0 : 0.2;
      p.aim = Math.atan2(q.y + q.vy * lead - p.y, q.x + q.vx * lead - p.x);
    }
    function launch(p) {
      const q = p.target,
        speed = 540 + random() * 90;
      p.state = 'dash';
      p.t = 0.62;
      p.boost = 1;
      p.vx = Math.cos(p.aim) * speed;
      p.vy = Math.sin(p.aim) * speed;
      p.cool = (1.1 + random() * 1.5) * (game.alive.length > 16 ? 1.5 : 1);
      emit('dash', { p, q });
      // Sidestep: the charge goes on, straight for the rim.
      if (q?.alive && q.state === 'free' && !q.stun && random() < 0.32) {
        const s = random() < 0.5 ? 1 : -1,
          a = p.aim + (s * Math.PI) / 2;
        q.vx = Math.cos(a) * 430 - q.x * 0.35;
        q.vy = Math.sin(a) * 430 - q.y * 0.35;
        q.cool = Math.max(q.cool, 0.5);
        q.slip = 0.45;
        p.dodged = q;
      }
    }
    function drift(p) {
      const d = Math.max(1, distance(p)),
        rim = edge(p.x, p.y, true),
        nx = p.x / d,
        ny = p.y / d;
      if (p.stun > 0) p.stun--;
      if (p.slip > 0) p.slip -= dt;
      const out = p.vx * nx + p.vy * ny;
      if (p.state === 'charge') {
        p.t -= dt;
        p.effort = Math.min(1, p.effort + dt * 2.2);
        p.vx *= 0.93;
        p.vy *= 0.93;
        if (p.target?.alive) aimAt(p, p.target);
        if (p.t <= 0) launch(p);
      } else if (p.state === 'dash') {
        p.t -= dt;
        p.vx *= 0.996;
        p.vy *= 0.996;
        if (p.t <= 0) {
          p.state = 'free';
          p.boost = 0;
          p.dodged = null;
        }
      } else {
        // Nobody can brake while still dizzy from a hit.
        const near = Math.max(0, d / rim - 0.62);
        const pull = p.stun ? 0 : 40 + near * 900;
        const f = p.stun ? 0.987 : out > 60 && near > 0 ? 0.95 : 0.972;
        p.vx = p.vx * f - nx * pull * dt - ny * p.turn * (p.stun ? 0 : 58) * dt;
        p.vy = p.vy * f - ny * pull * dt + nx * p.turn * (p.stun ? 0 : 58) * dt;
        p.cool -= dt;
        const chargers = game.alive.filter((q) => q.state === 'charge').length;
        if (!p.stun && p.cool <= 0 && chargers < Math.max(2, game.alive.length * 0.34)) begin(p);
      }
      p.vx += game.lean.x * dt * (p.state === 'dash' ? 0.4 : 1);
      p.vy += game.lean.y * dt * (p.state === 'dash' ? 0.4 : 1);
      if (game.pulse && p.wave < game.waves && d <= game.pulse) {
        const push = (185 + 95 * clamp(lag() + 0.5, 0, 1.6)) * (0.6 + 0.5 * (d / game.radius));
        p.vx += nx * push;
        p.vy += ny * push;
        p.wave = game.waves;
        if (p.state !== 'dash') {
          p.state = 'free';
          p.stun = Math.max(p.stun, 15);
        }
        p.by = null;
      }
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > 720) {
        p.vx *= 720 / speed;
        p.vy *= 720 / speed;
      }
    }
    function collide(a, b) {
      const dx = b.x - a.x,
        dy = b.y - a.y,
        reach = a.r + b.r,
        sq = dx * dx + dy * dy;
      if (sq >= reach * reach) return;
      const d = Math.sqrt(sq),
        nx = d ? dx / d : 1,
        ny = d ? dy / d : 0;
      // Fingers on the rim are stepped on, not bounced off.
      if (a.state === 'cling' || b.state === 'cling') {
        const [h, k] = a.state === 'cling' ? [a, b] : [b, a];
        if (k.state === 'cling' || !calm() || !k.boost || Math.hypot(k.vx, k.vy) < 210 || game.phase !== 'battle') return;
        k.shoves++;
        k.boost = 0;
        k.state = 'free';
        // Overshooting after a kick is the price.
        k.vx *= 0.5;
        k.vy *= 0.5;
        k.stun = 10;
        k.cool = Math.max(k.cool, 0.8);
        h.by = k;
        emit('kick', { p: k, q: h, x: h.x, y: h.y });
        fall(h);
        return;
      }
      const offset = (reach - d) * 0.5;
      a.x -= nx * offset;
      a.y -= ny * offset;
      b.x += nx * offset;
      b.y += ny * offset;
      const speed = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (speed <= 0) return;
      const heavy = !!(a.boost || b.boost),
        both = !!(a.boost && b.boost);
      if (!heavy || both) {
        const impulse = speed * (both ? 0.98 : 0.92) + (both ? 60 : 0);
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;
        if (both) for (const p of [a, b]) {
          p.stun = 22;
          p.state = 'free';
          p.boost = 0;
          p.shoves++;
        }
        if (both) {
          a.by = b;
          b.by = a;
        }
      } else {
        // A charge hands nearly everything over to whoever stood in its way.
        const [k, q, s] = a.boost ? [a, b, 1] : [b, a, -1];
        const power = (395 + random() * 130) * clamp(0.95 + 0.3 * lag(), 0.5, 1.45);
        const ax = nx * s * 0.72 + Math.cos(k.aim) * 0.28,
          ay = ny * s * 0.72 + Math.sin(k.aim) * 0.28,
          l = Math.hypot(ax, ay) || 1;
        q.vx = q.vx * 0.25 + (ax / l) * power;
        q.vy = q.vy * 0.25 + (ay / l) * power;
        k.vx *= 0.24;
        k.vy *= 0.24;
        q.stun = 24;
        q.state = 'free';
        q.by = k;
        q.chain = 1;
        k.state = 'free';
        k.boost = 0;
        k.dodged = null;
        k.shoves++;
      }
      // A disk that was knocked away knocks others away.
      const [m, o] = Math.hypot(a.vx, a.vy) > Math.hypot(b.vx, b.vy) ? [b, a] : [a, b];
      const link = !heavy && speed > 190 && m.stun && m.by && m.by !== o;
      if (link) {
        o.by = m.by;
        o.stun = Math.max(o.stun, 17);
        o.chain = (m.chain || 1) + 1;
        if (o.state !== 'dash') o.state = 'free';
      }
      if (speed < 70 && !heavy) return;
      if (heavy) game.dashImpacts++;
      game.impacts++;
      a.hits++;
      b.hits++;
      const strong = heavy || link;
      emit('hit', {
        a: a.id,
        b: b.id,
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        heavy: strong,
        both,
        chain: link ? o.chain : 0,
        p: both ? a : heavy ? (b.by === a ? a : b) : m.by,
        q: both ? b : heavy ? (b.by === a ? b : a) : o,
      });
    }

    // ------------------------------------------------------------ on the rim
    function hold(p) {
      p.state = 'cling';
      p.a = Math.atan2(p.y, p.x);
      p.grip = Math.max(0, p.grip - 1);
      p.clings++;
      p.count = 0;
      p.effort = 0;
      p.boost = p.stun = 0;
      p.vx = p.vy = 0;
      p.t = game.phase === 'battle' ? (game.alive.length > 16 ? 0.75 : 1.05) + random() * 0.6 : 1.5 + random() * 0.7;
      if (p.dodged) p.by = null;
      emit(p.dodged ? 'miss' : 'cling', { p, q: p.dodged || p.by, left: p.grip });
      p.dodged = null;
    }
    function chance(p) {
      if (game.phase === 'battle') {
        if (!calm()) return 1;
        if (late()) return 0;
        return clamp(0.66 - 0.5 * lag(p), 0.04, 0.97);
      }
      // Climbing back costs another round of show, so late in the evening nobody does.
      return clamp((44 - game.show) / 8, 0, game.round < 2 ? 0.85 : 0.58);
    }
    function hang(p) {
      p.t -= dt;
      p.count += dt;
      const e = edge(Math.cos(p.a), Math.sin(p.a)) + p.r * 0.5;
      p.x = Math.cos(p.a) * e;
      p.y = Math.sin(p.a) * e;
      if (p.t > 0 || game.time < holdUntil) return;
      const spare = game.alive.length - wanted;
      if (spare <= 0 || (game.phase === 'battle' && game.alive.length <= keep) || random() < chance(p)) climb(p);
      else fall(p);
    }
    function climb(p) {
      const e = edge(Math.cos(p.a), Math.sin(p.a));
      p.state = 'climb';
      p.t = 0.34;
      p.from = { x: p.x, y: p.y };
      p.to = { x: Math.cos(p.a) * Math.max(0, e - p.r * 1.15), y: Math.sin(p.a) * Math.max(0, e - p.r * 1.15) };
      p.cool = 0.45 + random() * 0.5;
      emit('climb', { p });
    }
    function fall(p) {
      p.a = Math.atan2(p.y, p.x);
      p.state = 'fall';
      p.t = 0;
      p.alive = false;
      p.rank = game.alive.length;
      p.eliminatedAt = game.time;
      game.out.push(p);
      game.alive = game.alive.filter((q) => q !== p);
      if (p.by && p.by !== p) p.by.outs++;
      emit('out', { p, q: p.by, x: p.x, y: p.y });
    }

    // ------------------------------------------------------------ set pieces
    // Halfway through, the core pulls everybody in, gives them their grip back and blows them
    // out again. Whoever was hanging on is saved; whoever was ahead has to start over.
    function vortex() {
      if (cuts < 3) return;
      if (!game.recharged && game.time > length * 0.66) {
        game.recharged = true;
        if (game.piece?.type !== 'crumble') game.piece = lean = null;
        game.lean.x = game.lean.y = 0;
        storm = [];
        game.pulse = 0;
        game.vortex = 1.75;
        for (const p of game.alive) {
          if (p.state === 'cling') {
            climb(p);
            emit('saved', { p });
          }
          p.grip = grips;
        }
        emit('vortex', {});
      }
      if (!game.vortex) return;
      game.vortex -= dt;
      for (const p of game.alive) {
        if (p.state === 'climb') continue;
        const d = Math.max(30, distance(p));
        p.state = 'free';
        p.boost = 0;
        p.stun = 4;
        p.vx = p.vx * 0.965 - (p.x / d) * 940 * dt - (p.y / d) * 520 * dt;
        p.vy = p.vy * 0.965 - (p.y / d) * 940 * dt + (p.x / d) * 520 * dt;
      }
      if (game.vortex <= 0) {
        game.vortex = 0;
        game.nextWave = game.tick + interval;
        for (const p of game.alive) p.cool = 0.5 + random() * 1.1;
        wave();
      }
    }
    function setPiece() {
      const next = pieces.find((s) => !s.done && game.time >= s.at);
      if (!game.piece && next) {
        next.done = true;
        game.piece = { type: next.type, left: 3.4 };
        if (next.type === 'crumble') {
          // Pieces of the rim start to glow one after another, then drop.
          const start = Math.floor(random() * SECTORS),
            dir = random() < 0.5 ? 1 : -1;
          game.piece.queue = Array.from({ length: 8 }, (_, i) => ({
            i: (start + dir * (i + (i > 3 ? 3 : 0)) + SECTORS * 4) % SECTORS,
            at: game.time + 0.2 + i * 0.19,
          }));
        }
        if (next.type === 'storm') storm = [0.5, 1.45, 2.4].map((s) => game.tick + Math.round(s / dt));
        if (next.type === 'tilt') lean = { a: random() * TAU, t: 0, turn: random() < 0.5 ? 1 : -1 };
        emit('piece', { type: next.type });
      }
      const s = game.piece;
      if (s) {
        s.left -= dt;
        for (const q of s.queue || [])
          if (!q.done && game.time >= q.at && !game.sectors[q.i].gone) {
            q.done = true;
            game.sectors[q.i].warn = 1.15;
          }
        if (s.left <= 0) game.piece = null;
      }
      game.sectors.forEach((q, i) => {
        if (q.warn > 0) {
          q.warn -= dt;
          if (q.warn <= 0) {
            q.warn = 0;
            q.gone = game.time;
            emit('break', { i });
          }
        }
      });
      if (lean) {
        lean.t += dt;
        const u = lean.t / 3.4,
          g = 420 * Math.sin(clamp(u, 0, 1) * Math.PI * 2) * (u < 0.5 ? 1 : 1.12),
          a = lean.a + lean.turn * u * 0.8;
        game.lean.x = Math.cos(a) * g;
        game.lean.y = Math.sin(a) * g;
        if (u >= 1) {
          lean = null;
          game.lean.x = game.lean.y = 0;
        }
      }
      if (storm.length && game.tick >= storm[0]) {
        storm.shift();
        wave();
      } else if (game.tick >= game.nextWave) {
        game.nextWave += interval;
        if (!storm.length) wave();
      }
    }
    function wave() {
      game.waves++;
      game.pulse = 1;
      emit('pulse', { nth: game.waves });
    }

    // ------------------------------------------------------------ last platform
    const lastRadius = () => 212 + (keep - 2) * 42;
    function finale() {
      game.phase = 'gather';
      game.phaseTime = 0;
      game.piece = lean = null;
      game.lean.x = game.lean.y = 0;
      game.pulse = 0;
      storm = [];
      const line = [...game.alive].sort((a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x) || a.slot - b.slot),
        k = line.length,
        turn = k === 2 ? 0 : Math.atan2(line[0].y, line[0].x);
      line.forEach((p, i) => {
        if (p.state === 'cling') emit('saved', { p });
        // Two face each other from left and right, where a wide screen has its room.
        const left = k === 2 && (p.x < line[1 - i].x || (p.x === line[1 - i].x && !i));
        p.state = 'glide';
        p.from = { x: p.x, y: p.y };
        p.seat = k === 2 ? (left ? Math.PI : 0) : turn + (i * TAU) / k;
        p.vx = p.vy = p.stun = p.boost = p.effort = 0;
        p.grip = 1;
      });
      emit('final', { left: k, from: game.radius });
      game.from = game.radius;
    }
    const seat = (p, u = 0.66) => ({
      x: Math.cos(p.seat) * game.radius * u,
      y: Math.sin(p.seat) * game.radius * u,
    });
    function nextRound() {
      game.round++;
      game.stage = 'aim';
      stageTime = 0;
      const list = shuffle([...game.alive].sort((a, b) => a.slot - b.slot));
      game.pair = [list[0], list[1]];
      for (const p of game.alive) {
        p.state = 'hold';
        p.effort = 0;
        p.from = { x: p.x, y: p.y };
      }
      emit('aim', { a: game.pair[0], b: game.pair[1], nth: game.round });
    }
    function duel() {
      stageTime += dt;
      const [a, b] = game.pair || [];
      if (game.stage === 'aim') {
        const u = clamp(stageTime / 0.5, 0, 1),
          s = u * u * (3 - 2 * u);
        for (const p of game.alive) {
          const to = seat(p, game.pair.includes(p) ? 0.68 : 0.7);
          p.x = p.from.x + (to.x - p.from.x) * s;
          p.y = p.from.y + (to.y - p.from.y) * s;
          p.vx = p.vy = 0;
          if (game.pair.includes(p)) {
            p.effort = clamp((stageTime - 0.45) / 0.75, 0, 1);
            const o = p === a ? b : a;
            p.aim = Math.atan2(o.y - p.y, o.x - p.x);
          }
        }
        if (stageTime > 1.3) {
          game.stage = 'rush';
          stageTime = 0;
          for (const p of game.pair) {
            p.state = 'dash';
            p.boost = 1;
            p.vx = Math.cos(p.aim) * 470;
            p.vy = Math.sin(p.aim) * 470;
          }
          emit('go', { a, b });
        }
      } else if (game.stage === 'rush') {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < a.r + b.r + 26 && game.slow === 1) tempoTo(0.24, 0.6);
        if (d <= a.r + b.r || stageTime > 1.2) smash(a, b, d);
      } else if (game.stage === 'slide') {
        const flying = [a, b].filter((p) => p.alive && p.state === 'free');
        for (const p of flying) {
          const q = distance(p) / game.radius,
            v = Math.hypot(p.vx, p.vy);
          // Both close to the edge: everybody holds their breath.
          if (q > 0.72 && v > 40 && game.slow === 1 && !p.breath) {
            p.breath = true;
            tempoTo(0.4, 0.8);
          }
          if (v < 14 && q > 0.8 && !p.teeter && !p.steady) {
            p.teeter = 0.001;
            emit('teeter', { p });
          }
          if (p.teeter) {
            p.teeter += dt;
            p.vx = p.vy = 0;
            if (p.teeter > 1.05) {
              p.teeter = 0;
              p.steady = true;
              if (random() < 0.42 && game.alive.length > wanted) {
                const d = distance(p) || 1;
                p.vx = (p.x / d) * 130;
                p.vy = (p.y / d) * 130;
                p.tip = true;
                emit('tip', { p });
              } else {
                const d = distance(p) || 1;
                p.vx = (-p.x / d) * 90;
                p.vy = (-p.y / d) * 90;
                emit('steady', { p });
              }
            }
          }
        }
        const busy = game.alive.some(
          (p) =>
            p.state === 'cling' || p.state === 'climb' || p.teeter || (p.state === 'free' && Math.hypot(p.vx, p.vy) > 26),
        );
        if (!busy && stageTime > 0.7 && game.alive.length > wanted) nextRound();
      }
    }
    function smash(a, b, d) {
      const nx = (b.x - a.x) / (d || 1),
        ny = (b.y - a.y) / (d || 1);
      const room = game.radius;
      game.stage = 'slide';
      stageTime = 0;
      game.impacts++;
      game.dashImpacts++;
      // One share of the blow is common to both, the rest is luck. Every round hits harder.
      const base = [0.78, 0.93, 1.1, 1.3][Math.min(3, game.round - 1)] + (random() - 0.5) * 0.16;
      for (const [p, o, s] of [
        [a, b, -1],
        [b, a, 1],
      ]) {
        const reach = room * (base + (random() - 0.5) * 0.34);
        // Friction 0.955 per step: speed that rolls out after `reach`.
        const v = (reach - distance(p) * 0.4) * 60 * 0.045;
        p.vx = nx * s * v;
        p.vy = ny * s * v;
        p.state = 'free';
        p.boost = 0;
        p.stun = 20;
        p.by = o;
        p.breath = p.steady = p.tip = false;
        p.teeter = 0;
        p.shoves++;
        p.hits++;
      }
      tempoTo(0.2, 0.45);
      emit('smash', { a, b, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, nth: game.round });
    }
    function roll(p) {
      // On the last platform nobody steers: friction decides.
      if (p.state !== 'free' || p.teeter) return;
      p.vx *= p.tip ? 1.02 : 0.955;
      p.vy *= p.tip ? 1.02 : 0.955;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    function step() {
      events = [];
      if (game.phase === 'done' || n < 2) return events;
      game.tick++;
      game.time = game.tick * dt;
      game.phaseTime += dt;
      game.show += dt / game.slow;
      if (slowLeft > 0) {
        slowLeft -= dt / game.slow;
        if (slowLeft <= 0) game.slow = 1;
      }
      for (const p of ring) {
        p.px = p.x;
        p.py = p.y;
        if (p.state === 'fall') p.t += dt;
      }
      const size = sizeFor(game.phase === 'battle' ? game.alive.length : 6);
      for (const p of game.alive) p.r += (Math.min(size, game.radius * 0.36) - p.r) * 0.03;

      if (game.phase === 'battle') {
        const u = clamp((game.time - length * 0.15) / (length * 0.85), 0, 1.5);
        // Shrinks slowly all the time; overtime closes it for good.
        game.radius = Math.max(170, radius - 95 * u - Math.max(0, game.time - length) * 14);
        vortex();
        if (!game.vortex) setPiece();
        game.due = game.vortex ? Infinity : Math.min(storm[0] ?? Infinity, game.nextWave);
        if (game.pulse) game.pulse += 760 * dt;
      }
      for (const p of [...game.alive]) {
        if (!p.alive) continue;
        if (p.state === 'cling') hang(p);
        else if (p.state === 'climb') {
          p.t -= dt;
          const s = 1 - clamp(p.t / 0.34, 0, 1);
          p.x = p.from.x + (p.to.x - p.from.x) * s;
          p.y = p.from.y + (p.to.y - p.from.y) * s;
          p.vx = p.vy = 0;
          if (p.t <= 0) {
            p.state = 'free';
            p.vx = -Math.cos(p.a) * 120;
            p.vy = -Math.sin(p.a) * 120;
          }
        } else if (game.phase === 'battle') {
          drift(p);
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        } else if (game.phase === 'duel') {
          if (game.stage === 'rush' && p.state === 'dash') {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
          } else roll(p);
        }
      }
      if (game.pulse > game.radius) game.pulse = 0;
      if (game.phase === 'battle') {
        const list = game.alive.filter((p) => p.state !== 'climb');
        for (let i = 0; i < list.length; i++)
          for (let j = i + 1; j < list.length; j++) if (list[i].alive && list[j].alive) collide(list[i], list[j]);
      }
      // Over the edge. Whoever has grip left catches the rim; the others are gone.
      const over = game.alive.filter((p) => free(p) && distance(p) >= edge(p.x, p.y));
      if (over.length && (game.phase === 'battle' || game.stage === 'slide')) {
        over.sort((a, b) => a.tie - b.tie);
        for (const p of over) {
          const spare = game.alive.length - (game.phase === 'battle' ? keep : wanted);
          if (p.grip > 0 || spare <= 0 || (game.phase === 'battle' && (!calm() || lag(p) < 0))) hold(p);
          else fall(p);
        }
      }
      for (const p of game.alive) {
        p.x = round(p.x);
        p.y = round(p.y);
        p.vx = round(p.vx);
        p.vy = round(p.vy);
      }
      if (game.phase === 'battle') {
        if (game.alive.length <= keep && (cuts > 0 || game.time > length)) finale();
      } else if (game.phase === 'gather') {
        const u = clamp(game.phaseTime / 1.9, 0, 1),
          s = u * u * (3 - 2 * u);
        game.radius = game.from + (lastRadius() - game.from) * s;
        for (const p of game.alive) {
          const to = seat(p);
          p.x = p.from.x + (to.x - p.from.x) * s;
          p.y = p.from.y + (to.y - p.from.y) * s;
        }
        if (game.phaseTime > 0.5) for (const q of game.sectors) q.gone = q.warn = 0;
        if (game.phaseTime > 2.3) {
          game.phase = 'duel';
          game.phaseTime = 0;
          nextRound();
        }
      } else if (game.phase === 'duel') {
        duel();
        // The two on the rim must not leave together; one of them holds a moment longer.
        if (game.alive.length <= wanted) {
          game.phase = 'win';
          game.phaseTime = 0;
          game.pair = null;
          game.stage = '';
          tempoTo(0.5, 0.45);
          const order = ranked();
          order.forEach((p, i) => (p.rank = i + 1));
          game.alive = order;
          for (const p of order) {
            p.state = 'win';
            p.from = { x: p.x, y: p.y };
            p.teeter = p.effort = p.stun = 0;
            if (order.length > 1) p.seat = p.seat ?? 0;
          }
          emit('win', { winners: order });
        }
      } else if (game.phase === 'win') {
        const u = clamp((game.phaseTime - 0.25) / 0.7, 0, 1),
          s = u * u * (3 - 2 * u);
        for (const p of game.alive) {
          const to = wanted === 1 ? { x: 0, y: 0 } : seat(p, 0.45);
          p.x = p.from.x + (to.x - p.from.x) * s;
          p.y = p.from.y + (to.y - p.from.y) * s;
        }
        if (game.phaseTime > 2.5) {
          game.phase = 'done';
          emit('done', {});
        }
      }
      return events;
    }
    return game;
  }
  return { dt, radius, max, version, SECTORS, BITE, parse, create };
})();
if (typeof module !== 'undefined') module.exports = DiskBattle;
