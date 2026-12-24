// World coordinates are anchored at the feet. One step is always 1/60 second; `slow` only
// tells the screen how fast to play the steps, so slow motion never changes a match.
const Boxing = (() => {
  const dt = 1 / 60,
    clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const modes = {
    technical: { label: '테크니컬', tempo: 0.9, power: 0.9, defense: 0.44, length: 1.14 },
    normal: { label: '보통', tempo: 1, power: 1, defense: 0.31, length: 1 },
    mayhem: { label: '메이헴', tempo: 1.18, power: 1.2, defense: 0.19, length: 0.8 },
  };
  // Wind-up, travel and recovery are in ticks. A strike only lands at contact.
  const punches = {
    jab: { name: '잽', load: 3, travel: 5, recover: 10, power: 7, reach: 137 },
    cross: { name: '스트레이트', load: 6, travel: 6, recover: 13, power: 13, reach: 144 },
    hook: { name: '훅', load: 8, travel: 6, recover: 15, power: 17, reach: 120 },
    upper: { name: '어퍼컷', load: 9, travel: 6, recover: 16, power: 20, reach: 113 },
    // Thrown at the end of a flight off the ropes and of the last charge.
    rope: { name: '로프 반동 펀치', load: 1, travel: 4, recover: 18, power: 27, reach: 150 },
    last: { name: '마지막 일격', load: 1, travel: 6, recover: 40, power: 100, reach: 170 },
  };
  const COUNT = 0.36, // seconds per count in the brawl
    BOUT_COUNT = 0.57;
  function generator(seed) {
    let x = seed | 0;
    return () => {
      x = (x + 0x6d2b79f5) | 0;
      let z = Math.imul(x ^ (x >>> 15), 1 | x);
      z ^= z + Math.imul(z ^ (z >>> 7), 61 | z);
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    };
  }
  function places(n) {
    const cols = n <= 6 ? 2 : Math.ceil(Math.sqrt(n * 1.55)),
      rows = Math.ceil(n / cols);
    return Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / cols),
        count = Math.min(cols, n - row * cols);
      const t = rows === 1 ? 0.5 : row / (rows - 1),
        depth = rows === 2 ? 0.15 + 0.76 * t : t;
      const spread = cols === 2 ? (n === 2 ? 190 : 230 + Math.sin(Math.PI * t) * 104) : 330 + depth * 115;
      const x = count === 1 ? 600 : 600 + (((i % cols) * 2) / (count - 1) - 1) * spread;
      const y = rows === 1 ? 570 : rows >= 4 ? 361 + depth * 337 : 398 + depth * 288;
      return { x, y, dir: x > 600 ? -1 : 1 };
    });
  }
  const boxer = (p, spot) => ({
    ...p,
    ...spot,
    px: spot.x,
    py: spot.y,
    vx: 0,
    vy: 0,
    hp: 100,
    active: true,
    state: 'fight',
    t: 0,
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
    downs: 0,
    falls: 0,
    count: 0,
    effort: 0,
    fury: 0,
    glow: 0,
    mate: null,
  });
  const lineup = (players) => {
    const spots = places(players.length);
    return players.map((p, i) => boxer(p, spots[i]));
  };
  const distance = (a, b) => Math.hypot(b.x - a.x, (b.y - a.y) * 1.6);
  const side = (y) => Math.max(126, 227 - (y - 336) * 0.43);

  function match(players, winnerCount, intensity, seed) {
    const random = generator(seed),
      mode = modes[intensity],
      n = players.length,
      wanted = clamp(winnerCount, 1, Math.max(1, n - 1)),
      keep = wanted + 1;
    const shuffle = (list) => {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    };
    // The only place where people meet the draw. From here on the match runs over starting
    // spots, and never looks at a name, an id or the order in which somebody was typed in.
    const spots = places(n);
    const seats = shuffle(players.map((_, i) => i));
    const ring = seats.map((who, slot) => Object.assign(boxer(players[who], spots[slot]), { slot }));
    const fighters = seats.map((_, i) => ring[seats.indexOf(i)]);
    const opening = random() < 0.5 ? -1 : 1;
    for (const f of ring) {
      // One corner pressures, the other gives ground. Alternate lanes so pairs meet apart.
      const pressure = (f.y > 465 && f.y < 615 ? -1 : 1) * opening;
      f.pace = n <= 6 ? (f.dir === pressure ? 1.21 : 0.53) : 0.85 + random() * 0.32;
      f.cooldown = 4 + Math.floor(random() * 20);
      f.retarget = 0;
      f.lateral = random() < 0.5 ? -1 : 1;
      f.tie = random();
      f.grab = 5 + random() * 4;
    }
    const hitAudit = [],
      audit = [];
    // Length of the brawl. Few people need less time to get down to the title bout.
    const cuts = n - keep,
      length = (cuts >= 4 ? 22.6 - Math.min(2.2, cuts * 0.08) : [9, 13, 17, 20.5][cuts]) * mode.length;
    // Chasing the leader comes last, when being ahead is worth the most.
    const order = shuffle(['rope', 'rush']);
    order.push('mob');
    const pieces = (cuts > 2 ? [0.18, 0.48, 0.83] : cuts ? [0.24, 0.62] : [0.3]).map((at, i) => ({
      type: order[i],
      at: at * length + random() * 0.8,
    }));
    // A bell halfway: everybody gets breath back, and whoever lies on the floor is saved.
    const interval = cuts > 2 ? length * 0.76 : Infinity;
    let tick = 0,
      round = 1,
      alive = ring,
      events = [],
      phase = 'brawl',
      phaseTime = 0,
      slow = 1,
      slowLeft = 0,
      piece = null,
      marked = null,
      hush = null,
      ahead = null,
      initiative = null,
      swingAt = 0,
      charges = 0,
      nextCharge = 0,
      pair = null,
      show = 0,
      bouts = 0;
    const emit = (kind, o) => events.push({ kind, ...o });
    const tempo = (value, seconds) => {
      slow = value;
      slowLeft = seconds;
    };
    const size = () => clamp(Math.sqrt(8 / alive.length), 0.5, 1);
    const up = (f) => f.active && f.state !== 'down';
    const busy = (f) => f.state !== 'fight' && f.state !== 'daze';
    const ranked = () =>
      [...alive].sort(
        (a, b) => (b.state !== 'down') - (a.state !== 'down') || b.hp - a.hp || b.damage - a.damage || a.tie - b.tie,
      );
    // How many heads the schedule wants in the ring now. It counts people, never looks at them.
    function schedule() {
      const u = clamp((tick * dt - length * 0.2) / (length * 0.8), 0, 1);
      return n - cuts * Math.pow(u, 1 + 3.4 / Math.max(1, cuts));
    }
    // Those on the floor count as half gone, so the brawl does not run ahead of its clock.
    const late = () => tick * dt > length + 2.5;
    const lag = (self) =>
      (alive.length - alive.filter((f) => f.state === 'down' && f !== self).length * 0.75 - schedule()) /
      Math.max(1, n * 0.07);

    function pick(f) {
      let best = Infinity;
      f.target = null;
      for (const b of alive)
        if (f !== b && b.state !== 'down' && b.state !== 'rise') {
          // Face the opposite corner for the opening exchange. Later, pivot to nearby threats.
          const facing = Math.abs(f.y - b.y) < 35 && (b.x - f.x) * f.dir > 0;
          let bias = tick < 108 && n <= 6 && facing ? 0.24 : 1;
          if (b.state === 'daze') bias *= 0.6;
          if (b === ahead) bias *= round > 1 ? 0.3 : 0.55;
          if (f.gang && b === marked) bias *= 0.05;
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
      const hurry = (piece?.type === 'rush' ? 2.5 : 1) * (f.fury ? 1.4 : 1) * (initiative === f ? 1.9 : 1);
      const delay = f.combo ? 0 : Math.floor((17 + random() * 33) / (mode.tempo * hurry));
      f.cooldown = f.attack.end + delay;
      const care = piece?.type === 'rush' ? 0.4 : initiative && initiative !== b ? 1.5 : 1;
      if (
        b.state === 'fight' &&
        !b.attack &&
        !b.stun &&
        !b.guard &&
        !b.dodge &&
        (f.x - b.x) * b.dir > 0 &&
        random() < mode.defense * care * (b === ahead ? 0.5 : 1)
      ) {
        if (random() < 0.4) b.dodge = contact + 9;
        else b.guard = contact + 9;
      }
    }
    // Swing without the usual footwork: at the end of a flight.
    function lunge(f, b, type) {
      const spec = punches[type],
        contact = spec.load + spec.travel;
      f.attack = { type, b, age: 0, contact, end: contact + spec.recover, aimX: b.x - f.x, aimY: b.y - f.y };
      f.cooldown = f.attack.end + 14;
    }
    function strike(f, strikes) {
      const a = f.attack,
        b = a.b;
      a.age++;
      if (a.age <= a.contact) {
        a.aimX = b.x - f.x;
        a.aimY = b.y - f.y;
      }
      if (a.age === punches[a.type].load) emit('swing', { f, type: a.type });
      if (a.age === a.contact) strikes.push(f);
      if (a.age >= a.end) f.attack = null;
    }
    function walk(f, x, y, speed) {
      const dx = x - f.x,
        dy = y - f.y,
        d = Math.hypot(dx, dy),
        v = Math.min(speed, d * 5);
      f.vx += ((d ? (dx / d) * v : 0) - f.vx) * 0.2;
      f.vy += ((d ? (dy / d) * v : 0) - f.vy) * 0.2;
      return d;
    }
    function face(f, b) {
      if (Math.abs(b.x - f.x) > 5) f.dir = Math.sign(b.x - f.x);
    }
    function settle(f) {
      f.state = 'fight';
      f.t = 0;
      f.mate = null;
      f.cooldown = Math.max(f.cooldown, 8);
    }

    function spar(f, scale, strikes) {
      if (f.target && (!f.target.active || f.target.state === 'down')) f.target = null;
      if ((!f.target || --f.retarget <= 0) && !f.attack) pick(f);
      const b = f.attack?.b || f.target;
      if (!b) {
        // Everybody else is on the floor: walk to a neutral corner.
        walk(f, f.x < 600 ? 330 : 870, 470, 110);
        if (f.attack) f.attack = null;
        return;
      }
      const dx = b.x - f.x,
        dy = b.y - f.y,
        d = distance(f, b);
      if (!f.attack && !f.stun) face(f, b);
      if (f.attack) strike(f, strikes);
      const speedUp = mode.tempo * (piece?.type === 'rush' ? 1.3 : 1) * (f.fury ? 1.25 : 1);
      if (f.stun) {
        f.vx *= 0.86;
        f.vy *= 0.86;
        return;
      }
      const aim = dx === 0 ? f.dir : Math.sign(dx);
      const gap = (dx * aim) / scale,
        staging = Math.abs(dy) > 48 * scale;
      const speed = speedUp * 205 * (tick < 105 ? f.pace : f.gang && b === marked ? 1.35 : 1);
      // Circle at the edge of reach during recovery, then step in on the front foot.
      const waiting = f.cooldown > 10;
      const range = waiting ? 130 : staging ? 108 : 98;
      let vx = clamp((gap - range) * 6, -140, speed) * aim;
      let vy = clamp(dy * (waiting ? 2 : 6), -speed * 0.72, speed * 0.72) + f.lateral * (waiting ? 62 : 21);
      if (f.dodge || f.guard || f.attack) {
        vx = f.dodge ? -aim * 98 : f.attack && f.attack.age > f.attack.contact ? -aim * 38 : 0;
        vy = 0;
      } else if (
        !f.cooldown &&
        !busy(f) &&
        b.state !== 'rise' &&
        d < 125 * scale &&
        gap > 42 &&
        Math.abs(dy) < 35 * scale
      )
        windup(f, b, d / scale);
      if (f.x < 190) vx += 65;
      if (f.x > 1010) vx -= 65;
      if (f.y < 364) vy += 56;
      if (f.y > 698) vy -= 56;
      f.vx += (vx - f.vx) * 0.19;
      f.vy += (vy - f.vy) * 0.19;
      // Worn out and cornered: hold on to whoever is hitting.
      f.grab -= dt;
      if (
        f.grab <= 0 &&
        f.hp < 38 &&
        !f.fury &&
        !f.attack &&
        d < 105 * scale &&
        b.state === 'fight' &&
        !b.attack &&
        !b.fury &&
        piece?.type !== 'rush' &&
        !(marked && f.gang)
      ) {
        f.grab = 5 + random() * 5;
        if (random() < 0.62) {
          for (const [x, y] of [
            [f, b],
            [b, x0(f)],
          ]) {
            x.state = 'clinch';
            x.mate = y;
            x.t = 1.25;
            x.attack = null;
            x.guard = x.dodge = 0;
          }
          emit('clinch', { f, b });
        }
      }
    }
    const x0 = (f) => f;

    function act(f, scale, strikes) {
      for (const k of ['guard', 'dodge', 'hit', 'stun', 'cooldown']) if (f[k] > 0) f[k]--;
      f.fury = Math.max(0, f.fury - dt);
      if (f.breath > 0) {
        f.breath -= dt;
        f.hp += Math.max(0, f.rest - f.hp) * 0.09;
      }
      f.t -= dt;
      const far = side(f.y) - 34;
      switch (f.state) {
        case 'fight':
          if (hush) {
            // Somebody is being counted out. The others wait, and one of them celebrates too early.
            f.attack = null;
            // A larger audience spreads out along both sides.
            const from = hush.x,
              crowd = alive.filter((q) => q.state === 'fight'),
              i = crowd.indexOf(f),
              left = crowd.length > 2 ? i % 2 : f.x < from,
              away = crowd.length > 2 ? 235 + (i >> 1) * 48 : 215,
              y = crowd.length > 2 ? 420 + ((i >> 1) * 230) / Math.max(1, (crowd.length - 1) >> 1) : clamp(f.y, 430, 640);
            walk(f, clamp(from + (left ? -away : away), 230, 970), y, crowd.length > 2 ? 240 : 150);
            face(f, hush);
          } else spar(f, scale, strikes);
          break;
        case 'daze': {
          const wobble = tick * 0.11 + f.tie * 6;
          f.vx += (Math.sin(wobble) * 105 - f.vx) * 0.08;
          f.vy += (Math.cos(wobble * 0.7) * 46 - f.vy) * 0.08;
          if (f.t <= 0) {
            settle(f);
            emit('clear', { b: f });
          }
          break;
        }
        case 'clinch': {
          const b = f.mate;
          if (!b?.active || b.state !== 'clinch') {
            settle(f);
            break;
          }
          face(f, b);
          f.vx = (b.x - f.dir * 50 * scale - f.x) * 4;
          f.vy = (b.y - f.y) * 4;
          if (f.hp < b.hp) f.hp = Math.min(48, f.hp + 9 * dt);
          if (f.t <= 0) {
            for (const q of [f, b]) {
              settle(q);
              q.vx = -q.dir * 260;
              q.cooldown = 14 + Math.floor(random() * 22);
            }
            emit('break', { f, b });
          }
          break;
        }
        case 'fling':
          f.vy *= 0.95;
          f.vx *= 0.992;
          if (f.x < far || f.x > 1200 - far) {
            f.x = clamp(f.x, far, 1200 - far);
            f.state = 'load';
            f.t = 0.17;
            f.side = f.x < 600 ? -1 : 1;
            f.vx = f.vy = 0;
            emit('rope', { b: f });
          } else if (f.t <= 0) settle(f);
          break;
        case 'dash': {
          const goal = f.side < 0 ? far - 4 : 1204 - far;
          f.dir = f.side;
          f.vx += (f.side * 430 - f.vx) * 0.15;
          f.vy *= 0.9;
          if ((goal - f.x) * f.side < 4) {
            f.state = 'load';
            f.t = 0.17;
            f.vx = f.vy = 0;
            emit('rope', { b: f });
          }
          break;
        }
        case 'load':
          f.x = f.side < 0 ? far - Math.sin((f.t / 0.17) * Math.PI) * 16 : 1200 - far + Math.sin((f.t / 0.17) * Math.PI) * 16;
          f.dir = -f.side;
          if (f.t <= 0) {
            f.state = 'spring';
            f.t = 1.15;
            f.vx = -f.side * 640;
            // Everybody who flies aims at somebody in the way, preferably at the same height.
            let best = Infinity;
            f.target = null;
            for (const b of alive)
              if (b !== f && b.state !== 'down' && b.state !== 'rise' && (b.x - f.x) * f.dir > 60) {
                const d = Math.abs(b.y - f.y) * 2 + Math.abs(b.x - f.x) * 0.5 + random() * 120;
                if (d < best) {
                  best = d;
                  f.target = b;
                }
              }
            emit('spring', { b: f });
          }
          break;
        case 'spring': {
          const b = f.target;
          if (f.attack) {
            strike(f, strikes);
            if (!f.attack || f.attack.age > f.attack.contact) f.vx *= 0.86;
            if (!f.attack) settle(f);
            break;
          }
          if (b?.active && b.state !== 'down') f.vy += (clamp((b.y - f.y) * 5, -260, 260) - f.vy) * 0.2;
          if (b?.active && b.state !== 'down' && Math.abs(b.x - f.x) < 150 * scale + 40 && Math.abs(b.y - f.y) < 62 * scale) {
            lunge(f, b, 'rope');
            if (b.state === 'fight' && !b.attack && random() < 0.24) b.dodge = 15;
          } else if (f.t <= 0 || (f.x - 600) * f.dir > 330) settle(f);
          break;
        }
        case 'rise':
          f.vx *= 0.8;
          f.vy *= 0.8;
          f.effort = 1;
          if (f.t <= 0) {
            settle(f);
            f.target = null;
          }
          break;
        case 'walk':
          if (walk(f, f.goal.x, f.goal.y, 330) < 12) f.dir = f.goal.x < 600 ? 1 : -1;
          else if (Math.abs(f.vx) > 20) f.dir = Math.sign(f.vx);
          break;
        case 'charge':
          if (walk(f, f.goal.x, f.goal.y, 260) < 60) f.glow = Math.min(1, f.glow + dt * 1.15);
          f.dir = f.goal.x < f.mate.goal.x ? 1 : -1;
          break;
        case 'last':
          if (f.attack) {
            strike(f, strikes);
            f.vx *= f.attack && f.attack.age > f.attack.contact ? 0.8 : 1;
          } else {
            f.vx = f.dir * 520;
            f.vy = (f.mate.y - f.y) * 4;
            if (Math.abs(f.mate.x - f.x) < 190) lunge(f, f.mate, 'last');
          }
          break;
        case 'watch':
          walk(f, f.goal.x, f.goal.y, 200);
          if (pair) f.dir = f.x < (pair[0].x + pair[1].x) / 2 ? 1 : -1;
          break;
        case 'win':
          if (alive.length > 1) walk(f, f.goal.x, f.goal.y, 260);
          else {
            f.vx *= 0.85;
            f.vy *= 0.85;
          }
          break;
      }
    }
    function glide(f) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.speed = Math.hypot(f.vx, f.vy);
      if (!f.stun) f.step += Math.min(200, f.speed) * 0.002;
      const loose = f.state === 'fling' || f.state === 'load' || f.state === 'dash' || f.state === 'spring' ? 40 : 0;
      const left = side(f.y) - loose;
      f.x = clamp(f.x, left, 1200 - left);
      f.y = clamp(f.y, 345, 710);
    }
    function separate(scale) {
      for (let i = 0; i < alive.length; i++)
        for (let j = i + 1; j < alive.length; j++) {
          const a = alive[i],
            b = alive[j];
          if (a.mate === b && a.state !== 'fight') continue;
          // Rivals stand toe to toe; everybody else leaves them room.
          const rivals = a.target === b || b.target === a || a.attack?.b === b || b.attack?.b === a;
          const wide = a.state === 'down' || b.state === 'down' ? 104 : rivals ? 84 : 122,
            d = distance(a, b);
          if (d >= wide * scale) continue;
          const factor = (wide * scale - d) / 2 / Math.max(d, 0.01);
          const dx = d ? (b.x - a.x) * factor : 1,
            dy = (b.y - a.y) * factor;
          // A body on the floor stays where it is; the others step round it.
          const wa = a.state === 'down' ? 0 : b.state === 'down' ? 1 : 1,
            wb = b.state === 'down' ? 0 : 1;
          a.x -= dx * wa;
          b.x += dx * wb;
          a.y -= dy * wa;
          b.y += dy * wb;
        }
    }

    function record(f, b, type, damage, before, crit, block) {
      const time = tick * dt;
      hitAudit.push({
        hitNo: hitAudit.length + 1,
        time,
        hitMs: Math.round(time * 1000),
        attackerId: f.id,
        targetId: b.id,
        damage,
        hpBefore: before,
        hpAfter: b.hp,
        crit,
        type,
        block,
      });
    }
    function connect(f, scale) {
      const a = f.attack;
      if (!a) return;
      const spec = punches[a.type];
      let b = a.b,
        stray = false;
      if (!b.active || b.state === 'down' || b.state === 'rise') return;
      if (b.dodge && a.type !== 'last') {
        emit('dodge', { f, b, type: a.type });
        // The fist is still under way. Whoever stood behind takes it instead.
        const other = alive.find(
          (q) =>
            q !== f &&
            q !== b &&
            q.state !== 'down' &&
            q.state !== 'rise' &&
            (q.x - f.x) * f.dir > 0 &&
            distance(f, q) < (spec.reach + 42) * scale &&
            Math.abs(q.y - f.y) < 48 * scale,
        );
        if (!other) {
          // Leaning into thin air invites the counter.
          b.cooldown = Math.min(b.cooldown, 3);
          b.dodge = Math.min(b.dodge, 3);
          return;
        }
        stray = true;
        a.b = b = other;
        other.target = f;
      } else if (distance(f, b) > spec.reach * scale * 1.06 || (b.x - f.x) * f.dir < 0) return;
      a.aimX = b.x - f.x;
      a.aimY = b.y - f.y;
      const flying = a.type === 'rope',
        block = !stray && !flying && b.guard > 0 && (f.x - b.x) * b.dir > 0;
      const counter = !block && !stray && !!b.attack && b.attack.age < b.attack.contact - 1;
      const crit = !block && (counter || random() < 0.1);
      const heat = phase === 'brawl' ? clamp(1 + 0.42 * lag(), 0.5, 2.8) * (late() ? 1.4 : 0.74) : 0.98;
      const power =
        spec.power *
        (0.84 + random() * 0.32) *
        mode.power *
        heat *
        (f.fury ? 1.45 : 1) *
        (b.state === 'daze' ? 1.3 : 1) *
        (b === marked ? 0.6 : b === ahead ? (round > 1 ? 1.45 : 1.15) : 1) *
        (piece?.type === 'rush' ? 1.12 : 1) *
        (crit ? 1.45 : block ? 0.14 : 1);
      const before = b.hp;
      b.hp = Math.max(0, b.hp - power);
      b.lastHit = f;
      f.punches++;
      b.hits++;
      f.damage += before - b.hp;
      const heavy = !block && (spec.power >= 17 || crit);
      const shove = (block ? 68 : 80 + Math.min(34, power) * (heavy ? 15 : 9)) * (1 + (100 - b.hp) * 0.003) * scale;
      b.vx = f.dir * shove;
      b.vy = clamp((b.y - f.y) / scale / 60, -0.55, 0.55) * shove;
      b.hit = block ? 5 : heavy ? 14 : 9;
      b.recoil = f.dir * (block ? 0.25 : heavy ? 1 : 0.62);
      b.stun = block ? 3 : heavy ? 11 : 6;
      b.lift = (a.type === 'upper' || flying) && !block ? 1 : 0;
      if (counter) {
        b.attack = null;
        b.cooldown = b.stun + 9;
      }
      if (b.state === 'clinch') {
        b.mate.state = 'fight';
        settle(b);
      }
      record(f, b, a.type, before - b.hp, before, crit, block);
      emit('hit', { f, b, type: a.type, block, crit, counter, heavy, stray, damage: power });
      if (!b.hp || block || busy(b)) return;
      const roll = random();
      if ((heavy || flying) && b.hp < 86 && roll < (flying ? 0.5 : 0.3) && phase !== 'win') {
        // Off the feet and into the ropes, which throw everybody back.
        b.state = 'fling';
        b.t = 1;
        b.attack = null;
        b.vx = f.dir * 690;
        b.vy *= 0.4;
        emit('fling', { f, b });
      } else if (heavy && b.hp < 58 && roll > 0.55 && b.state !== 'daze') {
        b.state = 'daze';
        b.t = 1 + random() * 0.7;
        b.attack = null;
        b.guard = b.dodge = 0;
        emit('daze', { f, b });
      }
    }

    // ------------------------------------------------------------ on the floor
    function drop(f, by) {
      f.state = 'down';
      f.hp = 0;
      f.downs++;
      f.falls++;
      f.count = 0;
      f.effort = 0;
      f.plan = f.tries = null;
      f.fake = 4 + Math.floor(random() * 3);
      f.attack = f.mate = null;
      f.fury = f.glow = f.guard = f.dodge = f.stun = 0;
      f.gang = false;
      f.by = by;
      emit('down', { b: f, f: by, nth: f.downs });
    }
    function chance(f) {
      if (phase === 'brawl') {
        const u = tick * dt < length * 0.22;
        if (u) return 1;
        if (late()) return 0;
        return clamp(0.42 - 0.5 * lag(f) - (f.downs - 1) * 0.12 + (n <= 10 ? 0.05 : -0.04), 0.03, 0.95);
      }
      // Getting up again costs another ten seconds of show, so late in the evening nobody does.
      const hope = clamp((44.4 - show) / 7, 0, 1);
      if (charges > 2) return 0;
      return (charges ? 0.24 : f.boutDowns < 2 ? 0.52 : 0.26) * hope;
    }
    function rise(f, at) {
      f.plan = null;
      f.state = 'rise';
      f.t = 0.5;
      f.effort = 1;
      f.hp = phase === 'brawl' ? 76 - (at - 7) * 6 - (f.downs - 1) * 5 : 50 - (at - 7) * 4;
      f.hp = Math.max(26, f.hp);
      f.fury = 3.6;
      f.cooldown = 6;
      emit('up', { b: f, n: at });
    }
    function counting(f) {
      const pace = phase === 'brawl' ? COUNT * (alive.length > 14 ? 0.8 : 1) : BOUT_COUNT,
        old = Math.floor(f.count);
      f.vx *= 0.9;
      f.vy *= 0.9;
      f.count += dt / pace;
      const now = Math.floor(f.count);
      // The body follows the will: push up, tremble, and either stand or fall back.
      const goal = f.plan === 'up' ? 1 : f.plan === 'fake' ? f.reach : 0;
      f.effort += clamp(goal - f.effort, -dt * 3.4, (dt / pace) * (f.plan === 'up' ? 1.5 : 0.95));
      if (f.plan === 'fake' && f.count >= f.until) {
        f.plan = null;
        emit('slump', { b: f });
      }
      if (f.plan === 'up' && f.count >= f.until) {
        rise(f, Math.min(9, now));
        return;
      }
      if (now === old) return;
      emit('count', { b: f, n: now });
      if (now === f.fake && !f.plan) {
        f.plan = 'fake';
        f.reach = 0.45 + random() * 0.35;
        f.until = f.count + 1.1 + random() * 0.6;
        emit('try', { b: f });
      } else if (now >= 7 && now <= 9 && f.plan !== 'up') {
        if (random() < chance(f)) {
          f.plan = 'up';
          f.until = now + 0.86;
          emit('try', { b: f });
        } else if (now < 9 && f.plan !== 'fake' && random() < 0.5) {
          f.plan = 'fake';
          f.reach = 0.5 + random() * 0.4;
          f.until = f.count + 0.7 + random() * 0.25;
          emit('try', { b: f });
        }
      }
    }
    function floor() {
      const lying = alive.filter((f) => f.state === 'down');
      for (const f of lying) counting(f);
      // Two bodies, one place too many: whoever cannot be spared gets up at the very last moment.
      const nine = lying.filter((f) => f.state === 'down' && f.count >= 9.12 && f.plan !== 'up' && !f.judged);
      let spare = alive.length - wanted;
      if (nine.length > spare) {
        const pool = shuffle([...nine]);
        while (pool.length > spare) {
          const f = pool.pop();
          f.plan = 'up';
          f.until = 9.94;
          emit('try', { b: f });
        }
      }
      const out = lying.filter((f) => f.state === 'down' && f.count >= 10).sort((a, b) => a.tie - b.tie);
      for (const f of out) {
        if (alive.length <= wanted || (phase === 'brawl' && alive.length <= keep)) {
          rise(f, 9);
          continue;
        }
        f.active = false;
        f.state = 'out';
        f.rank = alive.length;
        f.koTime = tick * dt;
        f.reason = 'KO';
        f.by.kos++;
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
          downs: f.falls,
        });
        alive = alive.filter((q) => q !== f);
        emit('ko', { b: f, f: f.by });
        if (alive.length <= 7 && phase === 'brawl') tempo(0.6, 0.25);
      }
    }

    // ------------------------------------------------------------ brawl
    function secondRound() {
      if (round > 1 || tick * dt < interval) return;
      if (piece) endPiece(false);
      round = 2;
      for (const f of alive) {
        if (f.state === 'down') {
          rise(f, 9);
          emit('saved', { b: f });
        } else if (f.state !== 'rise') {
          settle(f);
          f.vx = f.x < 600 ? -240 : 240;
        }
        f.attack = null;
        f.fury = 0;
        f.cooldown = 34 + Math.floor(random() * 30);
        f.rest = Math.max(f.hp, 74 + f.hp * 0.08);
        f.breath = 0.9;
      }
      emit('round', { nth: 2, left: alive.length });
    }
    function endPiece(beaten) {
      if (piece.type === 'mob') {
        for (const f of ring) f.gang = false;
        if (!beaten) {
          marked.fury = 3;
          emit('survived', { b: marked });
        }
        marked = null;
      }
      piece = null;
    }
    function setPiece() {
      const next = pieces.find((p) => !p.done && tick * dt >= p.at);
      if (!piece && next && !hush) {
        next.done = true;
        const able = alive.filter(up);
        if (able.length < 2 || (next.type === 'mob' && able.length < 3)) return;
        piece = { type: next.type, left: next.type === 'rope' ? 2.2 : next.type === 'mob' ? 4.4 : 3.6 };
        if (next.type === 'mob') {
          marked = ranked()[0];
                const near = able
            .filter((f) => f !== marked)
            .sort((a, b) => distance(a, marked) - distance(b, marked));
          for (const f of near.slice(0, 5)) {
            f.gang = true;
            f.target = marked;
            f.retarget = 200;
          }
        }
        if (next.type === 'rope') {
          // Everybody runs to the nearest ropes and comes back twice as fast.
          for (const f of able)
            if (f.state === 'fight' || f.state === 'daze' || f.state === 'clinch') {
              if (able.length > 12 && random() < 0.45) continue;
              f.mate = f.attack = null;
              f.state = 'dash';
              f.guard = f.dodge = 0;
              f.side = f.x < 600 ? -1 : 1;
            }
          for (const f of able) if (f.state === 'clinch') settle(f);
        }
        emit('piece', { type: next.type, b: marked });
      }
      if (!piece) return;
      piece.left -= dt;
      const beaten = piece.type === 'mob' && (!marked.active || marked.state === 'down');
      if (piece.left <= 0 || beaten) endPiece(beaten);
    }
    function desperate() {
      if (round < 2 || tick % 100) return;
      const last = ranked().filter(up).at(-1);
      if (!last || last.hp > 45 || last.fury || last.lit || last === ahead || alive.length > 14) return;
      last.lit = true;
      last.fury = 3.2;
      emit('burn', { b: last });
    }
    function finale() {
      ahead = null;
      phase = 'walk';
      phaseTime = 0;
      piece = marked = null;
      const saved = alive.filter((f) => f.state === 'down');
      for (const f of saved) emit('saved', { b: f });
      // Neighbours stay neighbours; two go to the corner they are closer to.
      const line = [...alive].sort((a, b) => a.x - b.x || a.slot - b.slot);
      line.forEach((f, i) => {
        const a = Math.PI * (1 - i / (line.length - 1));
        f.goal =
          line.length === 2
            ? { x: i ? 850 : 350, y: 520 }
            : { x: 600 + Math.cos(a) * 270, y: 545 + (i % 2 ? 85 : -65) * Math.sin(a) + (line.length === 3 ? 0 : 10) };
        f.state = 'walk';
        f.attack = f.mate = null;
        f.guard = f.dodge = f.stun = f.fury = f.effort = 0;
        f.gang = false;
        f.boutDowns = 0;
        // The break brings both back to nearly the same strength.
        f.rest = 76 + f.hp * 0.08;
        f.downs = 0;
      });
      emit('final', { left: alive.length });
    }

    // ------------------------------------------------------------ title bout
    function bout() {
      bouts += dt;
      const lying = alive.filter((f) => f.state === 'down');
      if (lying.length) {
        if (!hush) {
          for (const f of alive) f.attack = null;
          initiative = null;
          tempo(0.3, 0.55);
        }
        hush = lying.length > 1 ? { x: (lying[0].x + lying[1].x) / 2 } : lying[0];
        return;
      }
      if (hush) {
        // The one who watched has cooled down; the one who got up burns.
        hush = null;
        swingAt = bouts + 1.5;
        nextCharge = bouts + 2.1;
        for (const f of alive) {
          if (f.state === 'watch') settle(f);
          if (!f.fury) f.hp = Math.min(f.hp, 58);
          else initiative = f;
        }
      }
      if (pair) return;
      if (bouts > swingAt) {
        swingAt = bouts + 1.2 + random() * 1.1;
        const list = alive.filter((f) => f !== initiative);
        initiative = list[Math.floor(random() * list.length)];
        emit('turn', { b: initiative });
      }
      const calm = alive.every((f) => f.state === 'fight' || f.state === 'daze'),
        low = [...alive].sort((a, b) => a.hp - b.hp || a.tie - b.tie);
      if (calm && bouts > nextCharge && (low[alive.length > 2 ? 1 : 0].hp < 46 || bouts > 9) && (bouts > 5 || charges)) charge(low);
    }
    function charge(low) {
      charges++;
      initiative = null;
      pair = [low[0], low[1]].sort((a, b) => a.x - b.x);
      phaseTime = 0;
      for (const f of alive) {
        f.attack = null;
        f.guard = f.dodge = f.stun = f.fury = 0;
        f.state = pair.includes(f) ? 'charge' : 'watch';
        f.glow = 0;
      }
      pair.forEach((f, i) => {
        f.mate = pair[1 - i];
        f.goal = { x: i ? 775 : 425, y: 540 };
      });
      alive
        .filter((f) => !pair.includes(f))
        .forEach((f, i) => (f.goal = { x: i % 2 ? 930 : 270, y: i < 2 ? 420 : 640 }));
      emit('charge', { a: pair[0], b: pair[1], nth: charges });
    }
    function clash() {
      if (!pair) return;
      const [a, b] = pair;
      if (a.state === 'charge' && ((phaseTime > 1.25 && a.glow >= 1 && b.glow >= 1) || phaseTime > 2.6)) {
        a.state = b.state = 'last';
        emit('go', { a, b });
      }
      // Two chargers always meet; the clock is only a safety net.
      const missed = a.state === 'last' && phaseTime > 3.4;
      const near = missed || (a.attack?.type === 'last' && b.attack?.type === 'last');
      if (near && !pair.slowed) {
        pair.slowed = true;
        tempo(0.22, 0.55);
      }
      if (!near || (!missed && a.attack.age < a.attack.contact)) return;
      // Both swing at once. Usually both land; sometimes one slips under it.
      const roll = random(),
        edge = clamp((a.hp - b.hp) * 0.0012, -0.04, 0.04);
      const both = roll < 0.62,
        aWins = random() < 0.5 + edge;
      const falls = both ? [a, b] : [aWins ? b : a];
      for (const f of falls) {
        const by = f.mate,
          before = f.hp;
        f.hp = 0;
        f.hits++;
        by.punches++;
        by.damage += before;
        f.recoil = by.dir;
        f.hit = 14;
        f.vx = by.dir * 330;
        f.vy = 0;
        f.lastHit = by;
        record(by, f, 'last', before, before, true, false);
      }
      emit('clash', { a, b, both, f: both ? null : falls[0].mate, b2: both ? null : falls[0] });
      for (const f of pair) {
        f.glow = 0;
        if (falls.includes(f)) {
          f.boutDowns++;
          drop(f, f.mate);
        } else {
          f.dodge = 14;
          settle(f);
          f.hp = Math.min(f.hp, 45);
        }
      }
      for (const f of alive) if (f.state === 'watch') settle(f);
      hush = falls.length > 1 ? { x: (a.x + b.x) / 2 } : falls[0];
      tempo(0.16, 0.7);
      pair = null;
    }

    function step() {
      tick++;
      phaseTime += dt;
      show += dt / slow;
      events = [];
      if (slowLeft > 0) {
        slowLeft -= dt / slow;
        if (slowLeft <= 0) slow = 1;
      }
      const scale = size();
      for (const f of ring) {
        f.px = f.x;
        f.py = f.y;
        if (!f.active && f.age < 66) f.age++;
      }
      if (phase === 'done') return events;
      const strikes = [];
      if (phase === 'brawl') {
        secondRound();
        setPiece();
        // Being in front is dangerous: the leader is hit more often, and drops the guard.
        ahead = alive.length > 2 && tick > 300 ? ranked()[0] : null;
        desperate();
      }
      for (const f of alive) if (f.state !== 'down') act(f, scale, strikes);
      if (phase === 'bout') {
        // The last charge is settled for both at the same instant, not one after the other.
        clash();
        for (const f of strikes) if (f.attack?.type !== 'last') connect(f, scale);
      } else for (const f of strikes) connect(f, scale);
      for (const f of alive) glide(f);
      separate(scale);
      if (phase === 'brawl' || phase === 'bout') {
        for (const f of alive)
          if (!f.hp && f.state !== 'down') {
            if (phase === 'bout') f.boutDowns++;
            drop(f, f.lastHit);
          }
        floor();
      }
      if (phase === 'brawl') {
        // The bell for the title bout saves whoever is still on the floor.
        if (alive.length <= keep && (cuts || tick * dt > length) && !alive.some((f) => f.state === 'rise')) finale();
      } else if (phase === 'walk') {
        for (const f of alive) f.hp += (f.rest - f.hp) * 0.045;
        if (phaseTime > 2.4) {
          phase = 'bout';
          for (const f of alive) {
            settle(f);
            f.target = null;
            f.hp = f.rest;
            f.grab = 5 + random() * 4;
          }
          swingAt = 0.2;
          emit('fight', {});
        }
      } else if (phase === 'bout') {
        if (alive.length > wanted) bout();
        else {
          phase = 'win';
          phaseTime = 0;
          hush = pair = null;
          tempo(0.5, 0.5);
          for (const f of alive) {
            f.state = 'win';
            f.attack = null;
            f.hp = Math.max(1, f.hp);
            f.effort = f.glow = f.fury = 0;
          }
          // Several winners line up, so that each of them can be seen.
          [...alive]
            .sort((a, b) => a.x - b.x || a.slot - b.slot)
            .forEach((f, i) => (f.goal = { x: 600 + (i - (wanted - 1) / 2) * 172, y: 560 }));
          emit('win', { winners: ranked() });
        }
      } else if (phase === 'win' && phaseTime > 2.5) {
        phase = 'done';
        emit('done', {});
      }
      return events;
    }
    return {
      fighters,
      ring,
      audit,
      hitAudit,
      length,
      step,
      size,
      ranked,
      get alive() {
        return alive;
      },
      get time() {
        return tick * dt;
      },
      get phase() {
        return phase;
      },
      get round() {
        return round;
      },
      get phaseTime() {
        return phaseTime;
      },
      get slow() {
        return slow;
      },
      get piece() {
        return piece?.type || null;
      },
      get marked() {
        return marked;
      },
      get hush() {
        return hush;
      },
      get pair() {
        return pair;
      },
      get bout() {
        return bouts;
      },
      get wanted() {
        return wanted;
      },
    };
  }
  return { match, lineup, modes, punches, clamp, dt };
})();
if (typeof module !== 'undefined') module.exports = Boxing;
