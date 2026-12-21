const assert = require('node:assert/strict');
const test = require('node:test');
const Battle = require('../disk-shove/battle.js');

test('Parsing keeps duplicate entries distinct and rejects excess entries', () => {
  assert.deepEqual(Battle.parse(' 영수*2 ,\n 영수 1,영희,영희'), [
    '영수 2',
    '영수 3',
    '영수 1',
    '영희 1',
    '영희 2',
  ]);
  assert.equal(Battle.parse('a*60').length, 60);
  assert.equal(Battle.parse('a*60,b'), null);
  assert.equal(Battle.parse('a*99999999999999999999999'), null);
  assert.deepEqual(Battle.parse(' ,\n '), []);
});

function simulate(count, goal, tempo, seed) {
  const game = Battle.create(Battle.parse('참가자*' + count), goal, tempo, seed);
  const events = [];
  while (game.alive.length > goal) {
    assert.ok(game.time < 38);
    const step = game.step();
    for (const e of step) {
      if (e.kind === 'out') {
        assert.ok(Math.hypot(e.x, e.y) >= game.radius - 1e-8);
        assert.equal(e.p.eliminatedAt, game.time);
      }
      events.push([game.tick, e.kind, e.x, e.y, e.p?.id]);
    }
    assert.ok(game.alive.length >= goal);
    assert.equal(game.alive.length + game.out.length, count);
  }
  const order = [...game.alive, ...game.out.slice().reverse()];
  assert.equal(new Set(order.map((p) => p.id)).size, count);
  order.forEach((p, i) => assert.equal(p.rank, i + 1));
  assert.ok(game.out.every((p, i) => !p.alive && (!i || game.out[i - 1].eliminatedAt <= p.eliminatedAt)));
  assert.deepEqual(game.step(), []);
  return [game.hash, events, order.map((p) => p.id)];
}

test('Replays reproduce every impact, wave and rank at all tempos', () => {
  for (const count of [2, 6, 20, 36, 60]) {
    for (const tempo of ['rapid', 'standard', 'cinematic']) {
      for (const goal of new Set([1, Math.min(5, count - 1)])) {
        const run = () => simulate(count, goal, tempo, 123456);
        assert.deepEqual(run(), run());
      }
    }
  }
});

test('Waves propagate from the center and impart momentum before ring-out', () => {
  for (const [tempo, first] of [
    ['rapid', 3],
    ['standard', 4.5],
    ['cinematic', 6],
  ]) {
    const game = Battle.create(['A', 'B'], 1, tempo, 1);
    const [a, b] = game.players;
    Object.assign(a, { x: 50, y: 0, vx: 0, vy: 0, dashAt: Infinity });
    Object.assign(b, { x: -350, y: 0, vx: 0, vy: 0, dashAt: Infinity });
    game.tick = first / Battle.dt - 1;
    assert.equal(game.step()[0].kind, 'pulse');
    assert.equal(a.wave, 0);
    for (let i = 0; i < 4; i++) game.step();
    assert.equal(a.wave, 1);
    assert.ok(a.vx > 0);
    assert.equal(b.wave, 0);
    assert.equal(game.alive.length, 2);
  }
});

test('Simultaneous exits respect the survivor count and distance tie-break', () => {
  const game = Battle.create(['A', 'B', 'C'], 2, 'standard', 10);
  game.players.forEach((p, i) => Object.assign(p, { x: [-440, 435, 80][i], y: 0, vx: 0, vy: 0 }));
  game.step();
  assert.deepEqual(
    game.out.map((p) => p.label),
    ['A'],
  );
  assert.deepEqual(
    game.alive.map((p) => p.label),
    ['C', 'B'],
  );
});

test('The starting lineup fits inside the arena without overlapping', () => {
  for (let n = 2; n <= Battle.max; n++) {
    const game = Battle.create(Battle.parse('A*' + n), 1, 'standard', 42);
    for (const p of game.players) {
      assert.ok(Math.hypot(p.x, p.y) + p.r < game.radius);
      for (const other of game.players) {
        if (p !== other) assert.ok(Math.hypot(p.x - other.x, p.y - other.y) >= p.r + other.r);
      }
    }
  }
});
