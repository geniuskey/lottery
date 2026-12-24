const assert = require('node:assert/strict');
const test = require('node:test');
const Pinball = require('../pinball/machine.js');

// The same generator as assets/seeded-draw.js, started from a plain number.
function seeded(key) {
  return () => {
    key = (key + 0x6d2b79f5) | 0;
    let v = Math.imul(key ^ (key >>> 15), 1 | key);
    v ^= v + Math.imul(v ^ (v >>> 7), 61 | v);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}
const seed = (i) => Math.imul(i + 1, 2654435761);

function simulate(count, { goal = 1, speed = 1, manual = false, key = 1, press } = {}) {
  const game = Pinball.create({ count, goal, speed, manual, random: seeded(key) });
  const events = [],
    kicks = new Map();
  let shown = 0,
    refills = 0,
    first = 0,
    finalists = 0;
  while (game.phase !== 'done') {
    const before = game.alive.length;
    press?.(game);
    for (const e of game.step()) {
      events.push([game.tick, e.kind, e.p?.id, e.q?.id, e.a?.id, e.b?.id]);
      if (e.kind === 'recharge') refills++;
      if (e.kind === 'final') {
        refills++;
        finalists = e.left;
      }
      if (e.kind === 'kick') kicks.set(e.p.id, (kicks.get(e.p.id) || 0) + 1);
      if (e.kind === 'out') first ||= shown;
    }
    shown += Pinball.dt / game.slow;
    assert.ok(shown < 61, 'a match ends within a minute');
    assert.ok(game.alive.length >= goal && game.alive.length <= before);
    assert.equal(game.alive.length + game.out.length, count);
    for (const b of game.alive) assert.ok(Number.isFinite(b.x + b.y + b.vx + b.vy + b.r));
  }
  for (const times of kicks.values()) assert.ok(times <= 1 + refills, 'one kick-back per filling');
  const order = [...game.alive, ...game.out.slice().reverse()];
  assert.equal(game.alive.length, goal);
  assert.equal(finalists, goal + 1, 'the last drain is played by one ball too many');
  assert.equal(new Set(order.map((b) => b.id)).size, count);
  order.forEach((b, i) => assert.equal(b.rank, i + 1));
  assert.ok(game.out.every((b, i) => !b.alive && (!i || game.out[i - 1].out <= b.out)));
  assert.deepEqual(game.step(), []);
  return { events, shown, first, game, order: order.map((b) => b.id), scores: order.map((b) => b.score) };
}

test('A seed repeats every event, score and rank at every size and speed', () => {
  for (const count of [2, 3, 6, 13, 30, 60])
    for (const speed of [0.5, 1, 2])
      for (const goal of new Set([1, Math.min(5, count - 1)])) {
        const run = () => {
          const { events, order, scores } = simulate(count, { goal, speed, key: 4711 });
          return { events, order, scores };
        };
        assert.deepEqual(run(), run());
      }
});

test('A recorded manual match plays back exactly', () => {
  const tape = [],
    fingers = seeded(5);
  const live = simulate(6, {
    manual: true,
    key: 99,
    press(game) {
      if (fingers() > 0.03) return;
      const side = fingers() < 0.5 ? 0 : 1,
        held = !game.flippers[side].held;
      tape.push([game.tick, side, held]);
      game.hold(side, held);
    },
  });
  assert.ok(tape.length > 50);
  let at = 0;
  const again = simulate(6, {
    manual: true,
    key: 99,
    press(game) {
      while (at < tape.length && tape[at][0] === game.tick) game.hold(tape[at][1], tape[at++][2]);
    },
  });
  assert.deepEqual(again.events, live.events);
  assert.deepEqual(again.order, live.order);
});

test('The match never sees who anybody is: only the seed fills the cannon', () => {
  const { game } = simulate(8, { key: 3 });
  assert.deepEqual(
    game.line.map((b) => b.slot),
    [0, 1, 2, 3, 4, 5, 6, 7],
  );
  game.balls.forEach((b, id) => assert.equal(b.id, id));
  const firsts = Array(6).fill(0);
  for (let i = 0; i < 3000; i++) firsts[Pinball.create({ count: 6, goal: 1, random: seeded(seed(i)) }).line[0].id]++;
  const chi = firsts.reduce((sum, w) => sum + (w - 500) ** 2 / 500, 0);
  assert.ok(chi < 20.5, 'chi-square ' + chi.toFixed(1));
});

test('Every place in the list wins equally often', () => {
  const N = 800,
    wins = Array(6).fill(0);
  for (let i = 0; i < N; i++) wins[simulate(6, { key: seed(50000 + i) }).order[0]]++;
  const chi = wins.reduce((sum, w) => sum + (w - N / 6) ** 2 / (N / 6), 0);
  assert.ok(chi < 20.5, 'chi-square ' + chi.toFixed(1) + ' for 5 degrees of freedom');
});

test('A default match opens calmly, stays open and lasts well under a minute', () => {
  const N = 300,
    times = [];
  let half = 0;
  for (let i = 0; i < N; i++) {
    const { shown, first } = simulate(6, { key: seed(i) });
    times.push(shown);
    assert.ok(first > shown * 0.1, 'nobody leaves in the opening');
    const game = Pinball.create({ count: 6, goal: 1, random: seeded(seed(i)) });
    let t = 0;
    while (t < shown / 2) {
      game.step();
      t += Pinball.dt / game.slow;
    }
    const leader = game.ranked()[0];
    while (game.phase !== 'done') game.step();
    if (leader.alive) half++;
  }
  times.sort((a, b) => a - b);
  assert.ok(times[N >> 1] > 35 && times[N >> 1] < 50, 'median ' + times[N >> 1].toFixed(1));
  assert.ok(half / N < 0.4, 'the leader at half-time won ' + ((100 * half) / N).toFixed(0) + '%');
});

test('The ball saver returns everybody while it is lit', () => {
  const game = Pinball.create({ count: 6, goal: 1, random: seeded(8) });
  while (game.waiting) game.step();
  assert.ok(game.shield);
  const ball = game.alive[2];
  Object.assign(ball, { x: Pinball.CX, y: Pinball.DRAIN + 30, vx: 0, vy: 200, state: 'free' });
  assert.ok(game.step().some((e) => e.kind === 'shield' && e.p === ball));
  assert.ok(ball.vy < -500 && ball.alive && ball.life === 1, 'and costs no kick-back');
});

test('Without the saver a ball is kicked back once and then lost', () => {
  const game = Pinball.create({ count: 6, goal: 1, random: seeded(8) });
  while (game.shield) game.step();
  const ball = game.alive.find((b) => b.state === 'free' && b.life);
  const drop = () => Object.assign(ball, { x: Pinball.CX, y: Pinball.DRAIN + 30, vx: 0, vy: 200, state: 'free' });
  drop();
  assert.ok(game.step().some((e) => e.kind === 'hole' && e.p === ball));
  let kicked = false;
  for (let i = 0; i < 80 && !kicked; i++) kicked = game.step().some((e) => e.kind === 'kick' && e.p === ball);
  assert.ok(kicked && ball.alive && ball.life === 0);
  game.shield = false;
  drop();
  assert.ok(game.step().some((e) => e.kind === 'out' && e.p === ball));
  assert.equal(ball.rank, 6);
});

test('A ball at rest in a flipper joint is freed', () => {
  for (const side of [0, 1]) {
    const game = Pinball.create({ count: 6, goal: 1, manual: true, random: seeded(12) });
    while (game.shield) game.step();
    const ball = game.alive.find((b) => b.state === 'free'),
      f = game.flippers[side];
    Object.assign(ball, { x: game.pivot(f), y: f.y, vx: 0, vy: 0 });
    let moved = false;
    for (let i = 0; i < 360 && !moved; i++) {
      game.step();
      moved = Math.hypot(ball.x - game.pivot(f), ball.y - f.y) > 60;
    }
    assert.ok(moved);
  }
});
