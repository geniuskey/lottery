// node --test scripts/test_chair.cjs
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { roster, match, random, ladder, HZ } = require('../chair/match.js');

const key = (i) => Math.imul(i + 1, 0x9e3779b1) >>> 0;
function play(count, goal, seed, watch) {
  const game = match(Array.from({ length: count }, (_, id) => String(id)), goal, seed);
  const events = [];
  let wall = 0;
  game.start();
  while (game.phase !== 'done' && wall < 150) {
    game.step();
    wall += 1 / HZ / game.slow;
    events.push(...game.events);
    game.events = [];
    watch?.(game, wall);
  }
  return { game, events, wall };
}

test('Every group size and winner count finishes with a chair for every survivor', () => {
  for (let count = 2; count <= 60; count += count < 14 ? 1 : 5)
    for (let goal = 1; goal <= Math.min(10, count - 1); goal++) {
      const name = `${count} people, ${goal} winners`;
      const { game, events, wall } = play(count, goal, count * 71 + goal, (g) => {
        // Nobody shares an owned chair, and nobody owns two.
        for (const s of g.seats) if (s.owner) assert.equal(s.owner.seat, s, name);
      });
      assert.equal(game.phase, 'done', name);
      assert.ok(wall < 60, `${name}: ${wall.toFixed(1)}s`);
      assert.equal(game.alive.length, goal, name);
      assert.ok(game.alive.every((p) => p.seat && p.seat.owner === p && p.rank === 1), name);
      assert.equal(game.players.filter((p) => p.out).length, count - goal, name);
      assert.ok(game.players.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)), name);
      // After every whistle exactly as many are left as there were chairs.
      const rounds = events.filter((e) => e.type === 'round'), whistles = events.filter((e) => e.type === 'whistle');
      whistles.forEach((e, i) => assert.equal(e.left, rounds[i].seats, name));
      assert.equal(rounds.at(-1).seats, goal, name);
      assert.equal(rounds.at(-1).count, goal + 1, name);
      // The final always comes down to two people on one chair.
      assert.equal(events.filter((e) => e.type === 'duel').length, 1, name);
    }
});

test('The field shrinks in even steps to one more than the winners', () => {
  for (let count = 3; count <= 60; count++)
    for (let goal = 1; goal < Math.min(11, count - 1); goal++) {
      const list = ladder(count, goal);
      assert.equal(list.at(-1), goal + 1);
      list.forEach((n, i) => assert.ok(n < (list[i - 1] ?? count), `${count}/${goal}: ${list}`));
    }
});

test('Replays reproduce every event', () => {
  for (const [count, goal, seed] of [[2, 1, 0], [6, 1, 854], [60, 1, 81], [60, 10, 0xffffffff]]) {
    const once = () => {
      const { game, events } = play(count, goal, seed);
      return JSON.stringify([events, game.players.map((p) => [p.x, p.y, p.out, p.won])]);
    };
    assert.equal(once(), once());
  }
  assert.notDeepEqual(play(6, 1, 5).events, play(6, 1, 6).events);
});

test('After the shuffle nobody is treated by name or order of entry', () => {
  for (const [count, goal, games] of [[6, 1, 40], [12, 3, 15], [60, 5, 4]]) {
    // Same match, but the draws used by the shuffle (the first n - 1) come from another stream.
    const bySlot = (seed, other) => {
      const main = random(key(seed)), swap = random(key(seed + other));
      let n = 0;
      const seats = [];
      const { game, events } = play(count, goal, () => {
        const value = main(), instead = swap();
        return n++ < count - 1 ? instead : value;
      }, (g) => { if (!seats.length) g.alive.forEach((p, i) => (seats[p.id] = i)); });
      const slot = (id) => (id >= 0 ? seats[id] : id);
      return {
        seating: seats.join(),
        log: JSON.stringify([events.map(({ id, on, by, ids, lost, ...rest }) => ({ ...rest, id: slot(id ?? -1), on: slot(on ?? -1), by: slot(by ?? -1), ids: ids?.map(slot), lost: lost?.map(slot) })), game.alive.map((p) => slot(p.id))]),
      };
    };
    let moved = 0;
    for (let i = 0; i < games; i++) {
      const a = bySlot(i, 1000), b = bySlot(i, 2000);
      moved += a.seating !== b.seating;
      assert.equal(a.log, b.log);
    }
    assert.ok(moved >= games * 0.9);
  }
});

test('Everybody wins equally often', () => {
  const count = 6, matches = 3000, wins = Array(count).fill(0);
  for (let i = 0; i < matches; i++) wins[play(count, 1, key(40000 + i)).game.alive[0].id]++;
  const mean = matches / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with five degrees of freedom.
  assert.ok(chi < 20.52, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('It stays open, and the calm start stays calm', () => {
  const matches = 500;
  let ahead = 0, first = 0, early = 0;
  for (let i = 0; i < matches; i++) {
    const seen = [];
    let out = 0;
    const { game, events, wall } = play(6, 1, key(70000 + i), (g, t) => {
      // In front: most fights won, then fewest falls.
      seen.push([t, g.alive.slice().sort((a, b) => b.won - a.won || a.falls - b.falls || a.slot - b.slot)[0].id]);
      if (!out && g.alive.length < 6) out = t;
    });
    const winner = game.alive[0].id;
    ahead += seen.find(([t]) => t >= wall / 2)[1] === winner;
    first += events.find((e) => e.type === 'duel').on === winner;
    early += out / wall < 0.14;
  }
  assert.ok(ahead / matches < 0.4, `half-time leader won ${ahead} of ${matches}`);
  assert.ok(first / matches > 0.35 && first / matches < 0.65, `first on the last chair won ${first} of ${matches}`);
  assert.ok(early / matches < 0.05, `${early} of ${matches} lost somebody very early`);
});

test('Roster expansion handles repeats, blanks and oversized input', () => {
  assert.deepEqual(roster(' 민수*2, 영희\n민수,,  '), { labels: ['민수 1', '민수 2', '영희', '민수 3'], overflow: false });
  assert.equal(roster('사람*60').overflow, false);
  assert.deepEqual(roster('민수*2,민수 1').labels, ['민수 2', '민수 3', '민수 1']);
  const group = roster('이름*999999999999');
  assert.equal(group.labels.length, 60);
  assert.equal(group.overflow, true);
});

test('Knockouts leave race positions intact and lose height on the second bounce', () => {
  for (const count of [4, 6, 60]) {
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
      const lost = game.lost;
      game.step();
      if (game.phase === 'settle') continue;
      lost.forEach(({ fall: b }, i) => {
        assert.equal(b.hits, 2);
        assert.equal(b.vz, 0);
        assert.ok(heights[i][0] > heights[i][1] && heights[i][1] > 0);
      });
    }
  }
});
