const assert = require('node:assert/strict');
const test = require('node:test');
const Chase = require('../chaser-survival/chase.js');

const roster = (count, name = (id) => '참가자 ' + id) =>
  Array.from({ length: count }, (_, id) => ({ id, label: name(id) }));

function simulate(count, goal, hp, seed) {
  const game = Chase.match(roster(count), goal, hp, seed);
  const log = [];

  while (game.alive.length > goal && game.time < 120) {
    const events = game.step();
    for (const { kind, p, type, damage, edge } of events) {
      const a = game.hunter.attack;
      const punch = type in Chase.punches && type !== 'stomp';
      if (punch && (kind === 'hit' || kind === 'ko' || kind === 'miss')) {
        assert.equal(a.age, a.contact);
        assert.equal(a.type, type);
        const origin = game.hunter;
        const slam = type === 'slam';
        const dx = p.x - origin.x - (slam ? 0 : a.nx * a.reach);
        const dy = (p.y - origin.y) * Chase.depth - (slam ? 0 : a.ny * a.reach);
        if (!a.last) assert.equal(Math.hypot(dx, dy) <= (slam ? Chase.slamRadius : 50), kind !== 'miss');
        if (!slam) assert.equal(a.target, p);
        if (kind === 'miss') assert.equal(damage, undefined);
        else assert.ok(damage > 0);
      }
      log.push([game.time, kind, p.id, type, damage, edge]);
    }
    for (const p of game.players) assert.ok(Number.isFinite(p.x + p.y + p.z + p.hp));
  }
  const time = game.time;
  assert.equal(game.alive.length, goal);
  assert.ok(game.alive.every((p) => p.hp > 0 && p.hp <= hp && p.active));
  assert.equal(game.out.length, count - goal);
  assert.equal(game.out.at(-1).koTime, time);
  game.out.forEach((p, i) => {
    assert.equal(p.rank, count - i);
    assert.equal(p.hp, 0);
    assert.ok(!i || game.out[i - 1].koTime <= p.koTime);
  });
  assert.equal(new Set([...game.winners(), ...game.out]).size, count);
  assert.deepEqual(game.step(), []);
  assert.equal(game.time, time);
  return { log, winners: game.winners().map((p) => p.id), real: game.real, time, game };
}

test('Replaying a seed reproduces every chase, hit, elimination and survivor', () => {
  for (const settings of [
    [2, 1, 3, 0],
    [6, 2, 5, 123],
    [12, 1, 7, 456],
    [60, 10, 10, 789],
  ]) {
    const [a, b] = [simulate(...settings), simulate(...settings)];
    assert.deepEqual([a.log, a.winners, a.real], [b.log, b.winners, b.real]);
  }
});

test('A successful dodge clears the entire attack', () => {
  const { log } = simulate(6, 1, 10, 1337);
  const misses = log.filter(([, kind]) => kind === 'miss');
  assert.ok(misses.length > 0);
  for (const [time, , id] of misses) {
    assert.ok(!log.some(([t, kind, player]) => t === time && player === id && ['hit', 'ko'].includes(kind)));
  }
});

test('A double-glove slam stops at the selected number of survivors even on simultaneous KOs', () => {
  const { log } = simulate(60, 10, 3, 425);
  const knockouts = log.filter(([, kind]) => kind === 'ko');
  assert.ok(knockouts.some(([time], i) => i > 0 && knockouts[i - 1][0] === time));
});

test('Upper arms and forearms keep fixed lengths in guard, at contact and beyond reach', () => {
  for (const side of [-1, 1]) {
    const sx = 7 * side,
      sy = -18;
    for (let angle = 0; angle < Math.PI * 2; angle += 0.11) {
      for (const radius of [0, 1, 7, 14, 15, 40, 200]) {
        const { ex, ey, wx, wy } = Chase.armPose(
          sx,
          sy,
          sx + radius * Math.cos(angle),
          sy + radius * Math.sin(angle),
          side,
        );
        assert.ok(Math.abs(Math.hypot(ex - sx, ey - sy) - Chase.armLength) < 1e-8);
        assert.ok(Math.abs(Math.hypot(wx - ex, wy - ey) - Chase.armLength) < 1e-8);
        assert.ok(Math.hypot(wx - sx, wy - sy) <= 2 * Chase.armLength);
      }
    }
  }
});
test('Small games open with light punches, share the attention and only hit one player per swing', () => {
  for (let seed = 1; seed < 60; seed++) {
    const { log } = simulate(6, 1, 10, seed);
    const chased = new Set();
    const contacts = new Set();
    let crowded = false;
    for (const [time, kind, id, type] of log) {
      if (kind === 'windup' && time < 7) {
        assert.ok(['jab', 'straight', 'body'].includes(type));
        chased.add(id);
      }
      if (kind === 'slam') crowded = true;
      if ((kind === 'hit' || kind === 'ko') && type !== 'slam') {
        assert.ok(!contacts.has(time));
        contacts.add(time);
      }
      if (kind === 'ko') assert.ok(time > 500 / 60, 'nobody leaves during the opening');
    }
    assert.ok(chased.size >= 2 || crowded);
  }
});

test('KO flight follows the strike, rebounds and settles without moving the race clock', () => {
  // Any knockout on the roof will do; the last one of a match leaves the roof altogether.
  let game, p;
  const flat = (q) => q && q.fall && !q.fall.drop && !q.fall.star && Math.abs(q.fall.vx) > 700;
  for (let seed = 1; !flat(p); seed++) {
    game = Chase.match(roster(6), 1, 3, seed);
    while (!game.out.length && game.tick < 6000) game.step();
    p = game.out[0];
  }
  const { x, y, koTime, rank, fall } = p;
  const winners = game.winners().map((q) => q.id);
  assert.ok(fall.vx * p.vx + fall.vy * p.vy > 0);
  const peaks = [0, 0];
  let reflected = false;
  for (let i = 0; i < Chase.koTicks; i++) {
    const vx = fall.vx,
      vy = fall.vy;
    game.stepFalls();
    assert.ok(fall.x >= game.bounds.left && fall.x <= game.bounds.right);
    assert.ok(fall.y >= game.bounds.top && fall.y <= game.bounds.bottom);
    assert.ok(fall.z >= 0 && Number.isFinite(fall.angle));
    if (fall.hits < 2) peaks[fall.hits] = Math.max(peaks[fall.hits], fall.z);
    if (fall.impact?.age === p.age && fall.impact.wall) {
      reflected = true;
      assert.ok(fall.vx * vx < 0 || fall.vy * vy < 0);
      assert.ok(Math.hypot(fall.vx, fall.vy) < Math.hypot(vx, vy));
    }
  }
  assert.ok(reflected);
  assert.ok(peaks[0] > peaks[1] && peaks[1] > 0);
  assert.equal(fall.hits, 2);
  assert.equal(fall.z, 0);
  assert.equal(fall.vz, 0);
  assert.equal(game.airborne.length, 0);
  assert.equal(game.time, koTime);
  assert.deepEqual([p.x, p.y, p.rank], [x, y, rank]);
  assert.deepEqual(
    game.winners().map((q) => q.id),
    winners,
  );
});

test('Simultaneous slam KOs exchange momentum only when close in height', () => {
  let game;
  for (let seed = 1; !game || game.airborne.length < 2; seed++) {
    game = Chase.match(roster(24), 1, 1, seed);
    while (game.airborne.length < 2 && game.tick < 1500 && !game.duel) game.step();
  }
  assert.ok(game.airborne.length >= 2);
  const [a, b] = game.airborne.map((p) => p.fall);
  for (const z of [150, 0]) {
    Object.assign(a, { x: 900, y: 500, z: 30, vx: 250, vy: 0, vz: 100 });
    Object.assign(b, { x: 935, y: 500, z: 30 + z, vx: -250, vy: 0, vz: 100 });
    game.stepFalls();
    assert.equal(a.vx + b.vx, 0);
    if (z) assert.equal(a.vx, 250);
    else assert.ok(a.vx < 0 && b.vx > 0);
  }
});

test('Every setting ends in time with a complete ranking', () => {
  for (let i = 0; i < 700; i++) {
    const count = 2 + ((i * 7) % 59);
    const goal = Math.min(count - 1, 1 + (i % 10));
    const { real } = simulate(count, goal, [3, 5, 7, 10][i % 4], 90000 + i);
    assert.ok(real > 28 && real < 59, `${count} players, ${goal} left, ${real.toFixed(1)} s`);
  }
});

test('The default match is long enough to be a story', () => {
  const all = Array.from({ length: 300 }, (_, i) => simulate(6, 1, 3, 500 + i).real).sort((a, b) => a - b);
  assert.ok(all[150] > 36 && all[150] < 48, 'median ' + all[150]);
  assert.ok(all[15] > 33 && all[285] < 53);
});

test('A match knows seats, never people', () => {
  // The same seed with other names and ids sends the same seat to victory.
  const seat = (names, seed) => {
    const game = Chase.match(names, 1, 3, seed);
    while (game.alive.length > 1) game.step();
    return [game.field.indexOf(game.alive[0]), game.time];
  };
  const odd = roster(6, (id) => 'zZ가'[id % 3] + id).map((p) => ({ ...p, id: 40 - p.id }));
  for (let seed = 0; seed < 40; seed++) assert.deepEqual(seat(roster(6), seed), seat(odd, seed));
});

test('Everybody wins equally often, and neither a lead nor full hearts decide the end', () => {
  const wins = Array(6).fill(0);
  const rounds = 3000;
  let led = 0,
    strong = 0,
    unequal = 0;
  for (let i = 0; i < rounds; i++) {
    const game = Chase.match(roster(6), 1, 3, (i * 2654435761) | 0);
    while (game.alive.length > 1) game.step();
    const [winner] = game.alive;
    wins[winner.id]++;
    if (game.half === winner) led++;
    assert.ok(game.duel, 'the last two always meet in the finale');
    const { a, b, hp } = game.duel;
    if (hp[0] !== hp[1]) {
      unequal++;
      if ((hp[0] > hp[1] ? a : b) === winner) strong++;
    }
  }
  const mean = rounds / 6;
  const chi = wins.reduce((sum, w) => sum + (w - mean) ** 2 / mean, 0);
  assert.ok(chi < 20.5, 'chi-square ' + chi.toFixed(1)); // p = 0.001 with 5 degrees of freedom
  assert.ok(led / rounds < 0.35, 'half-time leader ' + led / rounds);
  assert.ok(Math.abs(strong / unequal - 0.5) < 0.12, 'finale ' + strong / unequal);
});
