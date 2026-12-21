const assert = require('node:assert/strict');
const test = require('node:test');
const { roster, match, HZ } = require('../chair/match.js');

function simulate(count, goal, seed) {
  const labels = Array.from({ length: count }, (_, id) => String(id));
  const game = match(labels, goal, seed);
  const log = [];
  game.start();
  while (game.phase !== 'done' && game.ticks < HZ * 120) {
    const phase = game.phase;
    game.step();
    if (phase === 'rush' && game.phase === 'settle') {
      assert.equal(game.alive.length, Math.max(goal, Math.round(game.count * 0.7)));
      assert.equal(game.alive.length, game.seats.length);
      assert.equal(new Set(game.seats.map((s) => s.owner)).size, game.seats.length);
      for (const p of game.alive) {
        assert.equal(p.seat.owner, p);
        assert.ok(p.satAt > 0 && p.satAt <= game.time);
        assert.equal(p.x, p.seat.x);
        assert.equal(p.y, p.seat.y);
      }
      assert.ok(game.lost.length);
      assert.ok(game.lost.every((p) => !p.seat && p.out === game.round));
      log.push(game.alive.map((p) => [p.id, p.satAt]));
    }
  }
  assert.equal(game.phase, 'done');
  assert.equal(game.alive.length, goal);
  assert.equal(game.players.filter((p) => p.out).length, count - goal);
  assert.equal(log.length, game.round);
  return log;
}

test('All supported group sizes and winner counts finish with a seat for every survivor', () => {
  for (let count = 2; count <= 60; count++) {
    for (let goal = 1; goal <= Math.min(10, count - 1); goal++) {
      simulate(count, goal, count * 71 + goal);
    }
  }
});

test('Replays reproduce every arrival and elimination', () => {
  for (const [count, goal, seed] of [
    [2, 1, 0],
    [6, 1, 854],
    [60, 1, 81],
    [60, 10, 0xffffffff],
  ]) {
    assert.deepEqual(simulate(count, goal, seed), simulate(count, goal, seed));
  }
  assert.notDeepEqual(simulate(6, 1, 5), simulate(6, 1, 6));
});

test('Same-tick claims favor the earlier arrival regardless of input order', () => {
  const game = match(['A', 'B'], 1, 47);
  game.start();
  while (game.phase !== 'rush') game.step();
  const seat = game.seats[0];
  game.players.forEach((p, i) => {
    p.x = seat.x + (i === 0 ? 0.8 : 0.2) / HZ;
    p.y = seat.y;
  });
  game.step();
  assert.equal(seat.owner.label, 'B');
  assert.equal(game.alive.length, 1);
});

test('Roster expansion handles repeats, blanks and oversized input', () => {
  assert.deepEqual(roster(' 민수*2, 영희\n민수,,  '), {
    labels: ['민수 1', '민수 2', '영희', '민수 3'],
    overflow: false,
  });
  assert.equal(roster('사람*60').overflow, false);
  assert.deepEqual(roster('민수*2,민수 1').labels, ['민수 2', '민수 3', '민수 1']);
  const group = roster('이름*999999999999');
  assert.equal(group.labels.length, 60);
  assert.equal(group.overflow, true);
});

test('Knockouts leave race positions intact and lose height on the second bounce', () => {
  for (const count of [2, 6, 60]) {
    const game = match(Array(count).fill('player'), 1, 854);
    game.start();
    while (game.phase !== 'settle') game.step();
    const starts = game.lost.map(({ x, y }) => [x, y]);
    const heights = game.lost.map(() => [0, 0]);
    while (game.phase === 'settle') {
      game.lost.forEach((p, i) => {
        const b = p.fall;
        assert.deepEqual([p.x, p.y], starts[i]);
        assert.ok(Math.hypot(b.x, b.y) <= 1.000001);
        assert.ok(b.z >= 0);
        if (b.hits < 2) heights[i][b.hits] = Math.max(heights[i][b.hits], b.z);
        if (game.age === b.impact + 1) assert.ok(b.vz > 0);
        if (game.age === b.landedAt) assert.equal(b.z, 0);
      });
      game.step();
    }
    game.lost.forEach(({ fall: b }, i) => {
      assert.equal(b.hits, 2);
      assert.equal(b.z, 0);
      assert.equal(b.vz, 0);
      assert.ok(heights[i][0] > heights[i][1] && heights[i][1] > 0);
      assert.ok(Math.abs(b.angle) > Math.PI);
    });
  }
});
