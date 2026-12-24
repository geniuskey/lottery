// The whole match in fixed world coordinates (820 x 900) and fixed steps. Nothing in here
// knows names, screens or clocks: the page hands in a seeded generator and reads the events.
const Pinball = (() => {
  const dt = 1 / 120,
    W = 820,
    H = 900,
    CX = W / 2,
    SIDE = 25,
    FUNNEL = 670,
    PIVOT = 810,
    DRAIN = 878,
    WALL = 6,
    FLIPPER = { len: 58, r: 5.5, rest: 0.42, up: -0.62 },
    POST = { x: CX, y: 838, r: 9 },
    BOX = { left: 150, right: 670, top: 540 };
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const bumpers = [
    { x: 230, y: 380, r: 27 },
    { x: 410, y: 290, r: 27 },
    { x: 590, y: 380, r: 27 },
  ];
  const spinnerAt = { x: CX, y: 520, len: 74 };
  const pads = [
    { x: 225, dir: 1 },
    { x: 595, dir: -1 },
  ];
  const pegs = (() => {
    const list = [];
    for (let row = 0; row < 6; row++) {
      const y = 177 + row * 77;
      for (let col = 0; col < 8; col++) {
        const x = 55 + (col + (row % 2) * 0.5) * 94.7;
        const far = (o, d) => Math.hypot(x - o.x, y - o.y) > d;
        if (x > W - 45 || ((x < 110 || x > 710) && y > 310 && y < 565)) continue;
        if (bumpers.every((b) => far(b, b.r + 34)) && far(spinnerAt, spinnerAt.len + 24)) list.push({ x, y, r: 6 });
      }
    }
    return list;
  })();

  function create({ count: n, goal, speed = 1, manual = false, random }) {
    const wanted = clamp(goal, 1, n - 1),
      keep = wanted + 1,
      cuts = n - keep;
    const size = clamp(22 - n * 0.35, 9, 16);
    const lives = n > 24 ? 0 : 1;
    function shuffle(list) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    }
    // The only place where people meet the draw: who is loaded into the cannon when.
    const order = shuffle(Array.from({ length: n }, (_, i) => i));
    const line = order.map((id, slot) => ({
      id,
      slot,
      x: CX,
      y: 95,
      px: CX,
      py: 95,
      vx: 0,
      vy: 0,
      r: size,
      mass: 1,
      state: 'wait',
      t: 0,
      alive: true,
      life: lives,
      score: 0,
      saves: 0,
      shoves: 0,
      by: null,
      byAt: -9,
      asked: 0,
      boosted: 0,
      ghost: 0,
      dances: 0,
      close: 0,
      still: 0,
      sx: CX,
      sy: 95,
      tie: random(),
      out: null,
      rank: null,
    }));
    const balls = order.map((_, id) => line.find((b) => b.id === id));
    const length = (cuts >= 4 ? 1 : [0.42, 0.58, 0.74, 0.88][cuts]) * 26.5 * Math.pow(speed, -0.22);
    const kinds = shuffle(['frenzy', 'tilt', 'steel']);
    const pieces = (cuts > 2 ? [0.24, 0.45, 0.82] : cuts ? [0.28, 0.66] : [0.4]).map((at, i) => ({
      type: kinds[i],
      at: length * at + random() * 0.8,
    }));
    const flippers = [
      { side: 0, dir: 1, y: PIVOT, angle: FLIPPER.rest, vel: 0, state: 'rest', cool: 0, held: false },
      { side: 1, dir: -1, y: PIVOT, angle: FLIPPER.rest, vel: 0, state: 'rest', cool: 0, held: false },
    ];
    const game = {
      n,
      goal: wanted,
      manual,
      speed,
      length,
      lives,
      line,
      balls,
      alive: line.slice(),
      out: [],
      steel: [],
      flippers,
      tick: 0,
      time: 0,
      show: 0,
      slow: 1,
      phase: 'play',
      phaseTime: 0,
      half: 88, // half the distance between the flipper pivots
      power: 1,
      dead: false,
      shield: true,
      piece: null,
      prey: null,
      lean: 0,
      pull: 0,
      spin: 0,
      box: 0,
      weak: 0,
      waiting: n,
      score: 0,
      unstuck: 0,
      limit: 13,
      ranked,
      pivot,
      tip,
      hold,
      step,
    };
    let events = [],
      slowLeft = 0,
      loadIn = 0.35,
      steelIn = 0,
      recharged = cuts < 3,
      warned = false;
    const emit = (kind, o) => events.push({ kind, ...o });
    const tempo = (value, seconds) => {
      game.slow = value;
      slowLeft = seconds;
    };
    const add = (b, points) => {
      game.score += points;
      b.score += points * (game.piece?.type === 'frenzy' ? 2 : 1);
    };
    // Points decide, then a lot drawn at the start.
    function ranked() {
      return [...game.alive].sort((a, b) => b.score - a.score || a.tie - b.tie);
    }
    function pivot(f) {
      return CX - f.dir * game.half;
    }
    function tip(f) {
      return { x: pivot(f) + Math.cos(f.angle) * FLIPPER.len * f.dir, y: f.y + Math.sin(f.angle) * FLIPPER.len };
    }
    function hold(side, held) {
      flippers[side].held = held;
    }

    // The schedule counts heads and never looks at them.
    function lag() {
      const u = clamp((game.time - length * 0.17) / (length * 0.83), 0, 1),
        want = n - cuts * Math.pow(u, 1 + 0.4 / Math.max(1, cuts));
      return (game.alive.length - want) / Math.max(1, n * 0.06);
    }
    const late = () => game.time - length;

    // ------------------------------------------------------------ collisions
    function bounce(b, nx, ny, rest, boost = 0) {
      const dot = b.vx * nx + b.vy * ny;
      if (dot < 0) {
        b.vx -= (1 + rest) * dot * nx;
        b.vy -= (1 + rest) * dot * ny;
        b.vx += nx * boost;
        b.vy += ny * boost;
      }
    }
    function circle(b, o, r, rest, boost) {
      const dx = b.x - o.x,
        dy = b.y - o.y,
        reach = b.r + r,
        sq = dx * dx + dy * dy;
      if (sq >= reach * reach || !sq) return false;
      const d = Math.sqrt(sq);
      b.x = o.x + (dx / d) * reach;
      b.y = o.y + (dy / d) * reach;
      bounce(b, dx / d, dy / d, rest, boost);
      return true;
    }
    function segment(b, x1, y1, x2, y2, r, rest, surface) {
      const dx = x2 - x1,
        dy = y2 - y1,
        u = clamp(((b.x - x1) * dx + (b.y - y1) * dy) / (dx * dx + dy * dy), 0, 1),
        px = x1 + dx * u,
        py = y1 + dy * u;
      let nx = b.x - px,
        ny = b.y - py;
      const reach = b.r + r,
        sq = nx * nx + ny * ny;
      if (sq >= reach * reach) return false;
      const d = Math.sqrt(sq);
      if (d > 0.001) {
        nx /= d;
        ny /= d;
      } else {
        // Exactly on the line: leave upwards.
        const l = Math.sqrt(dx * dx + dy * dy);
        nx = (dy / l) * (dx > 0 ? 1 : -1);
        ny = (-dx / l) * (dx > 0 ? 1 : -1);
      }
      b.x = px + nx * reach;
      b.y = py + ny * reach;
      const [sx, sy] = surface ? surface(px, py) : [0, 0];
      b.vx -= sx;
      b.vy -= sy;
      bounce(b, nx, ny, rest);
      b.vx += sx;
      b.vy += sy;
      return true;
    }
    function pair(a, b) {
      const dx = b.x - a.x,
        dy = b.y - a.y,
        reach = a.r + b.r,
        sq = dx * dx + dy * dy;
      if (sq >= reach * reach || !sq) return;
      const d = Math.sqrt(sq),
        nx = dx / d,
        ny = dy / d;
      // A ball that balances on the post is knocked off by any touch.
      for (const [p, q] of [
        [a, b],
        [b, a],
      ])
        if (p.state === 'dance' && q.state === 'free') {
          p.state = 'free';
          p.t = 0;
          p.ghost = 0.5;
          p.vx = (p === b ? nx : -nx) * 90;
          p.vy = 60;
          p.fell = true;
          p.by = q;
          p.byAt = game.time;
          q.shoves++;
          q.vy = -Math.abs(q.vy) * 0.6 - 260;
          emit('bumped', { p, q });
          return;
        }
      if (a.state === 'dance' || b.state === 'dance') return;
      const over = reach - d,
        share = b.mass / (a.mass + b.mass);
      a.x -= nx * over * share;
      a.y -= ny * over * share;
      b.x += nx * over * (1 - share);
      b.y += ny * over * (1 - share);
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) return;
      const impulse = 1.9 * rel;
      a.vx -= impulse * share * nx;
      a.vy -= impulse * share * ny;
      b.vx += impulse * (1 - share) * nx;
      b.vy += impulse * (1 - share) * ny;
      if (rel < 230) return;
      a.by = b;
      b.by = a;
      a.byAt = b.byAt = game.time;
      emit('knock', { a, b, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, hard: rel > 520 });
    }

    // ------------------------------------------------------------ flippers
    // How likely the machine reacts to a ball that comes down on a flipper.
    function reaction() {
      if (game.phase === 'duel') return [0.98, 0.8, 0.52, 0.2][game.weak];
      if (game.piece?.type === 'tilt') return 0;
      return clamp(0.8 - 0.42 * lag(), 0.05, 0.97);
    }
    function flip(f, h) {
      if (f.cool > 0) f.cool -= h;
      if (game.dead) {
        f.vel = f.angle < 1.15 ? 2.5 : 0;
        f.angle = Math.min(1.15, f.angle + f.vel * h);
        f.state = 'rest';
        return;
      }
      const fast = 14 * game.power;
      if (game.manual) {
        const target = f.held && game.piece?.type !== 'tilt' ? FLIPPER.up : FLIPPER.rest,
          step = (target < f.angle ? fast : 6) * h,
          before = f.angle;
        f.angle = target < f.angle ? Math.max(target, f.angle - step) : Math.min(target, f.angle + step);
        f.vel = (f.angle - before) / h;
        f.state = f.held ? 'up' : 'rest';
        return;
      }
      if (f.state === 'rest' && f.cool <= 0) {
        const at = pivot(f),
          end = tip(f);
        for (const b of game.alive) {
          if (b.state !== 'free' || b.ghost > 0 || b.vy < -20 || game.time < b.asked) continue;
          const u = (b.x - at) / (end.x - at);
          if (u < -0.15 || u > 1.3) continue;
          const gap = f.y + (end.y - f.y) * clamp(u, 0, 1) - b.y;
          if (gap > 20 + b.vy * 0.036 || gap < -16) continue;
          b.asked = game.time + 0.4;
          if (random() < reaction()) {
            f.state = 'up';
            f.save = b;
            emit('flip', { side: f.side });
          } else {
            f.cool = 0.3;
            emit('miss', { side: f.side, p: b });
          }
          break;
        }
      }
      if (f.state === 'up') {
        f.vel = -fast;
        f.angle += f.vel * h;
        if (f.angle <= FLIPPER.up) {
          f.angle = FLIPPER.up;
          f.state = 'back';
        }
      } else if (f.state === 'back') {
        f.vel = 5.6;
        f.angle += f.vel * h;
        if (f.angle >= FLIPPER.rest) {
          f.angle = FLIPPER.rest;
          f.vel = 0;
          f.state = 'rest';
          f.cool = 0.08 + random() * 0.14;
        }
      } else f.vel = 0;
    }

    // ------------------------------------------------------------ one ball
    function devices(b) {
      if (game.phase !== 'play' || game.time < b.boosted || b.vy <= 0) return;
      if (b.y > 350 && b.y < 544 && (b.x < 88 || b.x > W - 88)) {
        b.vy = -890;
        b.vx = b.x < CX ? 200 : -200;
        emit('rail', { p: b });
      } else {
        if (late() > 0 || b.y < 634 - b.r || b.y > 648) return;
        const i = pads.findIndex((p) => Math.abs(p.x - b.x) < 44);
        if (i < 0) return;
        b.vy = -820;
        b.vx = pads[i].dir * 290;
        emit('pad', { p: b, i });
      }
      b.boosted = game.time + 0.65;
      add(b, 75);
    }
    function move(b, h, gravity, drag) {
      const duel = game.phase === 'duel';
      if (b.ghost > 0) b.ghost -= h;
      if (b.ghost < 0) b.ghost = 0;
      b.vy += gravity * h;
      b.vx += game.lean * h;
      if (game.pull && b.y > 430) {
        b.vy += game.pull * h;
        b.vx += clamp((CX - b.x) * 2, -1, 1) * game.pull * 0.6 * h;
      }
      if (game.piece?.type === 'frenzy') {
        // The bumpers keep everybody in the middle of the table.
        b.vx += clamp((CX - b.x) / 120, -1, 1) * 520 * h;
        b.vy += clamp((350 - b.y) / 120, -1.75, 0.4) * 760 * h;
      }
      b.vx *= drag;
      b.vy *= drag;
      const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (v > 1400) {
        b.vx *= 1400 / v;
        b.vy *= 1400 / v;
      }
      // Steel balls are drawn to whoever leads the table.
      if (b.metal && game.prey?.state === 'free') {
        const dx = game.prey.x - b.x,
          dy = game.prey.y - b.y,
          d = Math.sqrt(dx * dx + dy * dy) || 1;
        b.vx += (dx / d) * 1500 * h;
        b.vy += (dy / d) * 1100 * h;
      }
      b.x += b.vx * h;
      b.y += b.vy * h;
      devices(b);
      const [left, right, top] = duel ? [BOX.left, BOX.right, BOX.top] : [SIDE, W - SIDE, 0];
      if (b.x < left + WALL + b.r) {
        b.x = left + WALL + b.r;
        b.vx = Math.abs(b.vx) * 0.85;
      }
      if (b.x > right - WALL - b.r) {
        b.x = right - WALL - b.r;
        b.vx = -Math.abs(b.vx) * 0.85;
      }
      if (b.y < top + WALL + b.r) {
        b.y = top + WALL + b.r;
        b.vy = Math.abs(b.vy) * 0.82;
      }
      if (b.y > FUNNEL - b.r - 8) {
        const a = CX - game.half,
          z = CX + game.half;
        if (b.x < a) segment(b, SIDE, FUNNEL, a, PIVOT, WALL, 0.6);
        else if (b.x > z) segment(b, W - SIDE, FUNNEL, z, PIVOT, WALL, 0.6);
      }
      if (!duel) {
        for (const o of pegs) {
          if (Math.abs(b.x - o.x) > 26 || Math.abs(b.y - o.y) > 26) continue;
          if (circle(b, o, o.r, 0.82, 20 + random() * 40)) {
            add(b, 10);
            emit('peg', { o, p: b });
          }
        }
        const wild = game.piece?.type === 'frenzy';
        for (const o of bumpers) {
          const r = o.r * (wild ? 1.3 : 1);
          if (Math.abs(b.x - o.x) > 60 || Math.abs(b.y - o.y) > 60) continue;
          if (circle(b, o, r, 1, (380 + random() * 160) * (wild ? 1.35 : 1))) {
            add(b, 100);
            emit('bump', { o, p: b, x: b.x, y: b.y });
          }
        }
        const c = Math.cos(game.spin) * spinnerAt.len,
          s = Math.sin(game.spin) * spinnerAt.len,
          w = 1.6 + game.time * 0.03;
        if (
          segment(b, CX - c, spinnerAt.y - s, CX + c, spinnerAt.y + s, 5, 0.9, (x, y) => [
            -(y - spinnerAt.y) * w,
            (x - CX) * w,
          ])
        )
          add(b, 50);
      }
      if (b.ghost) return;
      for (const f of flippers) {
        const end = tip(f),
          at = pivot(f);
        if (b.y < f.y - 60) continue;
        const hit = segment(b, at, f.y, end.x, end.y, FLIPPER.r, 0.62, (x, y) => [
          -(y - f.y) * f.vel * f.dir,
          (x - at) * f.vel * f.dir,
        ]);
        if (hit && f.vel < -3) {
          if (b.alive && !b.metal && game.time > (b.savedAt || 0) + 0.5) {
            b.savedAt = game.time;
            b.saves++;
            add(b, 25);
            emit('save', { p: b, side: f.side, close: (b.x - at) / (end.x - at) > 0.74 });
          }
          // A tired flipper only just gets the ball over the drain.
          b.vy = Math.min(b.vy, -(duel ? 560 : 780) * (0.45 + 0.55 * game.power) - random() * 160);
          b.vx += (random() - 0.5) * 260;
        }
      }
      if (duel && b.y < POST.y && circle(b, POST, POST.r, 0.55, 0)) {
        if (!b.metal && b.dances < 3 && !b.fell && Math.abs(b.x - POST.x) < b.r + 5 && !game.alive.some((q) => q.state === 'dance')) {
          b.state = 'dance';
          b.dances++;
          b.t = 1.15 + random() * 0.45;
          b.long = b.t;
          b.vx = b.vy = 0;
          tempo(0.55, 9);
          emit('dance', { p: b });
        } else emit('post', { p: b });
      }
    }
    function dance(b, h) {
      b.t -= h;
      const u = 1 - b.t / b.long;
      b.x = POST.x + Math.sin(u * 15 + b.tie * 6) * (3 + 7 * u);
      b.y = POST.y - POST.r - b.r - Math.abs(Math.sin(u * 19)) * 9 * (1 - u * 0.6) + Math.abs(b.x - POST.x) * 0.3;
      if (b.t > 0) return;
      const side = b.x < POST.x ? -1 : 1;
      b.state = 'free';
      tempo(1, 0);
      // The longer the evening, the more often the post lets go.
      if (random() < clamp(0.24 + 0.5 * (game.phaseTime / game.limit), 0, 0.85)) {
        b.fell = true;
        b.ghost = 0.6;
        b.vx = side * 95;
        b.vy = 40;
        tempo(0.4, 0.7);
        emit('slip', { p: b });
      } else {
        b.vx = side * (90 + random() * 110);
        b.vy = -560 - random() * 110;
        emit('pop', { p: b });
      }
    }
    // Loose balls that come to rest somewhere are flicked back into play.
    function unstick(b) {
      b.still += dt;
      if (b.still < 0.3) return;
      const moved = Math.hypot(b.x - b.sx, b.y - b.sy);
      b.sx = b.x;
      b.sy = b.y;
      b.still = 0;
      b.lazy = moved < 7 ? (b.lazy || 0) + 1 : 0;
      if (b.lazy < 2) return;
      b.lazy = 0;
      b.vx = (b.x < CX ? 1 : -1) * (130 + random() * 90);
      b.vy = -330 - random() * 110;
      game.unstuck++;
      emit('unstick', { p: b });
    }

    // ------------------------------------------------------------ the drain
    function kick(b, up = 1) {
      b.state = 'free';
      b.x = clamp(b.x, CX - 22, CX + 22);
      b.y = DRAIN - 6;
      b.vy = -(1120 + random() * 130) * up;
      b.vx = (random() - 0.5) * 420;
      b.ghost = 0.24;
      b.asked = game.time + 0.5;
    }
    function drained(b) {
      if (b.metal) {
        game.steel = game.steel.filter((q) => q !== b);
        return;
      }
      const pushed = b.by && b.by.alive && !b.by.metal && game.time - b.byAt < 1.5 ? b.by : null;
      if (game.phase === 'play') {
        const safe = game.shield || game.waiting || game.alive.length <= keep;
        if (safe) {
          kick(b, 0.94);
          emit('shield', { p: b });
          return;
        }
        if (b.life > 0 && late() < 5) {
          b.life--;
          b.state = 'hole';
          b.t = 0.5;
          b.x = CX;
          b.y = DRAIN;
          b.vx = b.vy = 0;
          emit('hole', { p: b, q: pushed });
          return;
        }
      }
      if (game.alive.length <= wanted || game.shield) {
        kick(b, 0.64);
        if (game.shield) emit('shield', { p: b });
        return;
      }
      if (b.life > 0 && !game.dead) {
        b.life--;
        b.fell = false;
        b.state = 'hole';
        b.t = 0.85;
        b.x = CX;
        b.y = DRAIN;
        b.vx = b.vy = 0;
        emit('hole', { p: b, q: pushed });
        return;
      }
      lose(b, pushed);
    }
    function lose(b, q) {
      b.alive = false;
      b.state = 'out';
      b.t = 0;
      b.rank = game.alive.length;
      b.out = game.time;
      game.alive = game.alive.filter((p) => p !== b);
      game.out.push(b);
      if (q) q.shoves++;
      emit('out', { p: b, q });
    }

    // ------------------------------------------------------------ the evening
    function events_() {
      if (game.waiting) {
        loadIn -= dt;
        if (loadIn <= 0) {
          const b = line[n - game.waiting];
          game.waiting--;
          loadIn = Math.min(0.42, 3.4 / n);
          fire(b);
          emit('launch', { p: b, last: !game.waiting });
        }
      }
      const behind = lag();
      if (game.time > length * 0.2 && !game.waiting) {
        // The ball saver lights up while too many have fallen, and goes out again.
        const on = game.shield ? behind < -0.15 : behind < -0.9;
        if (on !== game.shield) {
          game.shield = on;
          emit('saver', { on });
        }
      }
      const u = clamp((game.time - length * 0.3) / (length * 0.7), 0, 1.3);
      game.half = 88 + 15 * u;
      if (!warned && u > 0.35) {
        warned = true;
        emit('wide', {});
      }
      game.pull = Math.max(0, behind > 1.2 ? 420 : 0, late() > 0 ? 300 + late() * 260 : 0);
      if (late() > 2.2 && !game.dead) {
        game.dead = true;
        emit('dead', {});
      }
      // Nothing holds for ever.
      if (late() > 9.5) {
        const low = game.alive.filter((b) => b.state === 'free').sort((a, b) => b.y - a.y || a.tie - b.tie)[0];
        if (low) lose(low, null);
      }
      if (!recharged && game.time > length * 0.63) {
        recharged = true;
        game.lean = 0;
        game.piece = game.prey = null;
        for (const b of game.alive) {
          b.life = Math.max(b.life, lives);
          if (b.state === 'hole') b.t = 0.01;
          if (b.state !== 'free') continue;
          b.vy = -760 - random() * 260;
          b.vx += (random() - 0.5) * 420;
          b.boosted = game.time + 0.5;
        }
        emit('recharge', { lives });
      }
      const next = pieces.find((p) => !p.done && game.time >= p.at);
      if (next && !game.piece && !game.waiting) {
        next.done = true;
        game.piece = { type: next.type, left: 3.6, side: random() < 0.5 ? 1 : -1 };
        steelIn = 0;
        if (next.type === 'steel') {
          game.piece.count = 5 + Math.floor(n / 9);
          game.prey = ranked()[0];
        }
        emit('piece', { type: next.type, p: game.prey });
      }
      const p = game.piece;
      if (!p) return;
      p.left -= dt;
      const u2 = 1 - p.left / 3.6;
      if (p.type === 'tilt') game.lean = p.side * Math.sin(u2 * TAU * 1.5) * 980;
      if (p.type === 'steel' && p.count) {
        steelIn -= dt;
        if (steelIn <= 0) {
          steelIn = 0.18;
          p.count--;
          const b = { metal: true, alive: true, r: 14, mass: 2.6, state: 'free', ghost: 0, t: 0, score: 0, boosted: 0, tie: 0, x: CX, y: 95, vx: 0, vy: 0 };
          game.steel.push(b);
          fire(b);
          emit('steel', { p: b });
        }
      }
      if (p.left <= 0) {
        game.piece = game.prey = null;
        game.lean = 0;
        emit('calm', { type: p.type });
      }
    }
    function fire(b) {
      const a = (random() - 0.5) * 1.9;
      b.x = b.px = CX + Math.sin(a) * 60;
      b.y = b.py = 95 + Math.cos(a) * 60;
      b.vx = Math.sin(a) * 640;
      b.vy = Math.cos(a) * 640;
      b.state = 'free';
      game.aim = a;
    }
    function finale() {
      game.phase = 'gather';
      game.phaseTime = 0;
      game.piece = game.prey = null;
      game.lean = game.pull = 0;
      game.dead = false;
      game.shield = true;
      // What is left of the evening is shared out over the fading flippers.
      game.limit = clamp(38.8 - game.time, 7, 13.5);
      game.steel = [];
      const list = [...game.alive].sort((a, b) => a.x - b.x || a.slot - b.slot),
        cols = Math.min(list.length, 12);
      list.forEach((b, i) => {
        const col = i % cols,
          row = Math.floor(i / cols);
        b.state = 'glide';
        b.from = { x: b.x, y: b.y };
        b.to = {
          x: cols === 2 ? CX + (col ? 130 : -130) : CX + ((col + 0.5) / cols - 0.5) * 430,
          y: 612 + row * 24,
        };
        b.vx = b.vy = 0;
        // Everybody who made it here starts even: one kick-back each.
        b.life = keep <= 6 ? 1 : 0;
        b.by = null;
      });
      emit('final', { left: list.length });
    }
    function duel() {
      const t = game.phaseTime,
        u = t / game.limit,
        weak = u > 0.82 ? 3 : u > 0.56 ? 2 : u > 0.3 ? 1 : 0;
      if (game.shield && t > 2.6) {
        game.shield = false;
        emit('saver', { on: false });
      }
      if (weak > game.weak) {
        game.weak = weak;
        game.power = [1, 0.84, 0.7, 0.55][weak];
        emit('weak', { n: weak });
      }
      const want = [110, 118, 128, 138][weak];
      game.half += (want - game.half) * dt * 3;
      if (u > 1 && !game.dead) {
        game.dead = true;
        emit('dead', {});
      }
      game.pull = u > 1 ? 500 : 0;
      // Hold the breath whenever somebody drops towards the open drain.
      if (game.slow === 1 && game.alive.length === keep)
        for (const b of game.alive)
          if (b.state === 'free' && !b.close && b.y > PIVOT + 8 && b.vy > 60 && Math.abs(b.x - CX) < game.half - 40 && !game.shield) {
            b.close = 1;
            tempo(0.38, 0.55);
            emit('close', { p: b });
          } else if (b.close && b.y < PIVOT - 60) b.close = 0;
      if (t > game.limit + 3) {
        const low = game.alive.filter((b) => b.state !== 'dance').sort((a, b) => b.y - a.y || a.tie - b.tie)[0] || game.alive[0];
        lose(low, null);
      }
    }
    function step() {
      events = [];
      if (game.phase === 'done') return events;
      game.tick++;
      game.time = game.tick * dt;
      game.phaseTime += dt;
      game.show += dt / game.slow;
      if (slowLeft > 0) {
        slowLeft -= dt / game.slow;
        if (slowLeft <= 0) game.slow = 1;
      }
      for (const b of line) {
        b.px = b.x;
        b.py = b.y;
        if (b.state === 'out') b.t += dt;
      }
      for (const b of game.steel) {
        b.px = b.x;
        b.py = b.y;
      }
      const playing = game.phase === 'play' || game.phase === 'duel';
      if (game.phase === 'play') events_();
      if (playing) {
        const rate = game.phase === 'duel' ? clamp(speed, 0.85, 1.2) : speed,
          h = (dt * rate) / 3,
          gravity = game.phase === 'duel' ? 900 : 900 * (1 + clamp((game.time - 8) * 0.025, 0, 0.5)),
          drag = Math.pow(0.999, h * 180);
        game.spin += (1.6 + game.time * 0.03) * dt * rate;
        for (const f of flippers) flip(f, dt * rate);
        for (let s = 0; s < 3; s++) {
          const all = game.steel.length ? [...game.alive, ...game.steel] : game.alive;
          const loose = all.filter((b) => b.state === 'free');
          for (const b of loose) move(b, h, gravity, drag);
          const hard = all.filter((b) => (b.state === 'free' && !b.ghost) || b.state === 'dance');
          for (let i = 0; i < hard.length; i++) for (let j = i + 1; j < hard.length; j++) pair(hard[i], hard[j]);
          // The lowest one is gone first when two drop together.
          const low = loose.filter((b) => b.state === 'free' && b.y > DRAIN + b.r);
          if (low.length > 1) low.sort((a, b) => b.y - a.y || a.tie - b.tie);
          for (const b of low) if (game.phase !== 'gather') drained(b);
        }
        for (const b of game.alive) {
          if (b.state === 'hole') {
            b.t -= dt;
            if (b.t <= 0) {
              kick(b, game.phase === 'duel' ? 0.66 : 1);
              emit('kick', { p: b });
            }
          } else if (b.state === 'dance') dance(b, dt * rate);
          else if (b.state === 'free') unstick(b);
        }
        for (const b of game.steel) unstick(b);
        if (game.phase === 'play') {
          if (!game.waiting && game.alive.length <= keep && (cuts > 0 || game.time > length)) finale();
        } else duel();
      }
      if (game.phase === 'gather') {
        const u = clamp(game.phaseTime / 1.5, 0, 1),
          s = u * u * (3 - 2 * u);
        game.box = s;
        game.half = game.half + (110 - game.half) * dt * 3;
        for (const f of flippers) {
          f.angle += (FLIPPER.rest - f.angle) * dt * 6;
          f.vel = 0;
          f.state = 'rest';
        }
        for (const b of game.alive) {
          b.x = b.from.x + (b.to.x - b.from.x) * s;
          b.y = b.from.y + (b.to.y - b.from.y) * s;
          b.r += (Math.max(b.r, Math.min(17, 90 / Math.sqrt(keep))) - b.r) * 0.03;
        }
        if (game.phaseTime > 2.2) {
          game.phase = 'duel';
          game.phaseTime = 0;
          for (const b of game.alive) {
            b.state = 'free';
            b.sx = b.x;
            b.sy = b.y;
            b.vx = (b.x < CX ? 1 : -1) * (120 + random() * 160);
            b.vy = -120 - random() * 120;
          }
          emit('fight', {});
        }
      }
      if (game.phase === 'duel' && game.alive.length <= wanted) {
        game.phase = 'win';
        game.phaseTime = 0;
        tempo(0.45, 0.6);
        const best = ranked();
        game.alive = best;
        best.forEach((b, i) => {
          b.rank = i + 1;
          b.state = 'win';
          b.from = { x: b.x, y: b.y };
          const cols = Math.min(best.length, 10);
          b.to = {
            x: CX + (((i % cols) + 0.5) / cols - 0.5) * Math.min(420, cols * 90),
            y: 690 - Math.floor(i / cols) * 34,
          };
        });
        game.finish = game.time;
        emit('win', { winners: best });
      }
      if (game.phase === 'win') {
        const u = clamp((game.phaseTime - 0.3) / 0.6, 0, 1),
          s = u * u * (3 - 2 * u);
        for (const b of game.alive) {
          b.x = b.from.x + (b.to.x - b.from.x) * s;
          b.y = b.from.y + (b.to.y - b.from.y) * s;
        }
        if (game.phaseTime > 2.6) {
          game.phase = 'done';
          emit('done', {});
        }
      }
      return events;
    }
    return game;
  }
  return { dt, W, H, CX, SIDE, FUNNEL, PIVOT, DRAIN, WALL, FLIPPER, POST, BOX, bumpers, pegs, pads, spinnerAt, create };
})();
if (typeof module !== 'undefined') module.exports = Pinball;
