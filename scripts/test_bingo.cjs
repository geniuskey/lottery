const test = require('node:test');
const assert = require('node:assert/strict');
const Bingo = require('../bingo/bingo.js');

test('Expanded labels are distinct even when explicit names overlap generated ones', () => {
  assert.deepEqual(
    Bingo.parse('민수*2, 민수 1\n\n지연, 지연').map((p) => p.label),
    ['민수 2', '민수 3', '민수 1', '지연 1', '지연 2'],
  );
  assert.equal(Bingo.parse('선수*100').length, 100);
  assert.equal(Bingo.parse('선수*100, 선우'), null);
  assert.equal(Bingo.parse('선수*99999999999999'), null);
  assert.deepEqual(Bingo.parse(' , \n'), []);
});

function play(game) {
  while (game.draw()) assert.ok(game.called.length <= game.maxNumber);
  return game;
}

test('Same seed, roster and rules reproduce the deal, timing, draw order and results', () => {
  const run = (roster = 'A,B,C,D', max = 50, goal = 3, winners = 2, seed = 'AB12CD34') =>
    play(Bingo.create(Bingo.parse(roster), max, goal, winners, seed));
  const first = run();
  const replay = run();
  assert.deepEqual(first.boards, replay.boards);
  assert.deepEqual(first.audit, replay.audit);
  assert.deepEqual(first.winners, replay.winners);
  const variants = [
    run(),
    run('B,A,C,D'),
    run('A,B,C,E'),
    run(undefined, 75),
    run(undefined, 50, 4),
    run(undefined, 50, 3, 1),
    run(undefined, 50, 3, 2, 'AB12CD35'),
  ];
  assert.equal(new Set(variants.map((g) => g.hash)).size, variants.length);
});

// Count independently by walking the grid, including both diagonals and the free cell.
function countLines(board, extra = -1) {
  const scores = Array(12).fill(0);
  for (let i = 0; i < 25; i++) {
    if (!board.marked.has(i) && i !== extra) continue;
    const x = i % 5;
    const y = Math.floor(i / 5);
    scores[x]++;
    scores[5 + y]++;
    if (x === y) scores[10]++;
    if (x + y === 4) scores[11]++;
  }
  return scores.filter((n) => n === 5).length;
}

test('Every card, call, frozen winner and leaderboard stays consistent at all game sizes', () => {
  for (const count of [2, 6, 100]) {
    for (const max of [25, 50, 75, 100]) {
      for (const goal of [1, 2, 3, 4]) {
        const winners = Math.min(count - 1, 5);
        const game = Bingo.create(Bingo.parse('참가*' + count), max, goal, winners, '00ABC123');
        for (const b of game.boards) {
          assert.equal(b.grid[12], null);
          assert.equal(new Set(b.grid).size, 25);
          assert.ok(b.grid.every((n) => n === null || (n >= 1 && n <= max)));
        }
        const called = new Set();
        let time = 0;
        while (game.winners.length < winners) {
          const delay = game.delay();
          const call = game.draw();
          assert.equal(call.timeMs, (time += delay));
          assert.ok(!called.has(call.number) && call.number >= 1 && call.number <= max);
          called.add(call.number);
          for (const b of game.boards) {
            const draws = b.winnerRank ? game.called.slice(0, b.wonAt) : game.called;
            assert.deepEqual(
              [...b.marked],
              [12, ...draws.map((n) => b.grid.indexOf(n)).filter((i) => i >= 0)],
            );
            assert.equal(b.complete.length, countLines(b));
            if (b.winnerRank) assert.ok(b.complete.length >= goal);
          }
          assert.deepEqual(game.order.slice(0, game.winners.length), game.winners);
        }
        assert.equal(game.winners.length, winners);
        assert.equal(new Set(game.winners).size, winners);
        assert.equal(game.draw(), null);
      }
    }
  }
});

test('A single intersection can finish multiple lines and simultaneous qualifiers respect the cutoff', () => {
  let intersection = false,
    tied = false;
  for (let round = 0; round < 50 && !(intersection && tied); round++) {
    const game = Bingo.create(Bingo.parse('팀*12'), 25, 3, 1, String(round));
    while (!game.winners.length) {
      for (const b of game.boards) {
        const needed = b.grid.filter((_, i) => !b.marked.has(i) && countLines(b, i) >= 3);
        assert.deepEqual([...b.winningNumbers].sort(), needed.sort());
        if (needed.length && b.complete.length < 2) intersection = true;
      }
      const event = game.draw();
      if (event.qualifiers.length > 1) {
        tied = true;
        const candidates = game.boards.filter((b) => countLines(b) >= 3);
        candidates.sort(
          (a, b) => countLines(b) - countLines(a) || b.marked.size - a.marked.size || a.priority - b.priority,
        );
        assert.deepEqual(
          event.qualifiers,
          candidates.map((b) => b.id),
        );
        assert.deepEqual(event.winners, [candidates[0].id]);
      }
    }
  }
  assert.ok(intersection && tied);
});
