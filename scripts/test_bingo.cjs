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
            // Stars are gifts, stolen cells are gone for good; everything else follows from the called numbers.
            const cells = new Set([12, ...draws.map((n) => b.grid.indexOf(n)).filter((i) => i >= 0), ...b.stars]);
            for (const i of b.lost) assert.ok(cells.delete(i) && !b.stars.has(i));
            assert.ok(b.lost.size <= 2);
            assert.deepEqual([...b.marked].sort(), [...cells].sort());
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
        const needed = b.grid.filter((_, i) => !b.marked.has(i) && !b.lost.has(i) && countLines(b, i) >= 3);
        assert.deepEqual([...b.winningNumbers].sort(), needed.sort());
        if (needed.length && b.complete.length < 2) intersection = true;
      }
      const event = game.draw();
      if (event.qualifiers.length > 1) {
        tied = true;
        const finished = game.boards.filter((b) => countLines(b) >= 3).map((b) => b.id);
        assert.deepEqual(event.qualifiers.slice().sort(), finished.sort());
        // Everybody who finished on this ball gets a different fresh number; the highest one wins.
        const extra = event.playoff;
        assert.deepEqual(extra.map((p) => p.id), event.qualifiers);
        assert.equal(new Set(extra.map((p) => p.number)).size, extra.length);
        const best = extra.reduce((a, b) => (b.number > a.number ? b : a));
        assert.deepEqual(event.winners, [best.id]);
      }
    }
  }
  assert.ok(intersection && tied);
});

const roster = (n) => Bingo.parse('참가*' + n);
const chi = (counts, expected) => counts.reduce((sum, n) => sum + (n - expected) ** 2 / expected, 0);

test('Special balls are announced before the draw and do what was announced', () => {
  const seen = { steal: 0, star: 0 };
  for (let round = 0; round < 60; round++) {
    const game = Bingo.create(roster(8), 50, 3, 1, 'special' + round);
    while (!game.winners.length) {
      const announced = game.special;
      const waiting = game.boards.some((b) => b.winningNumbers.length);
      const before = game.boards.map((b) => new Set(b.marked));
      const event = game.draw();
      assert.equal(event.special, announced);
      assert.ok(!waiting || !announced);
      if (announced === 'star') {
        assert.equal(event.gifts.length, 1);
        seen.star++;
      }
      if (event.stolen) {
        const { from, by, cell } = event.stolen;
        assert.ok(event.hits.includes(by) && from !== by);
        assert.ok(!game.boards[from].marked.has(cell));
        seen.steal++;
      }
      const grown = game.boards.filter((b) => b.marked.size > before[b.id].size + 1).length;
      assert.ok(announced ? grown <= 1 : grown === 0);
    }
  }
  assert.ok(seen.steal > 20 && seen.star > 20);
});

test('Numbers are uniform draws without replacement, also while cards are waiting', () => {
  const first = Array(50).fill(0);
  let expected = 0;
  let variance = 0;
  let decided = 0;
  for (let round = 0; round < 5000; round++) {
    const game = Bingo.create(roster(6), 50, 3, 1, 'uniform' + round);
    while (!game.winners.length) {
      const p = game.odds();
      const event = game.draw();
      if (event.call === 1) first[event.number - 1]++;
      if (!p) continue;
      expected += p;
      variance += p * (1 - p);
      decided += event.winners.length > 0;
    }
  }
  assert.ok(chi(first, 100) < 85.4, 'first ball'); // 49 degrees of freedom, p = 0.001
  assert.ok(Math.abs(decided - expected) < 3.3 * Math.sqrt(variance), 'reach balls ' + decided + ' / ' + expected);
});

test('Six cards win equally often, whatever their place in the list, and the lead stays open', () => {
  const wins = Array(6).fill(0);
  const named = Array(6).fill(0);
  let half = 0;
  const people = ['영수', '영호', '영식', '영철', '광수', '상철'];
  for (let round = 0; round < 6000; round++) {
    const names = people.map((_, i) => people[(i + round) % 6]);
    const run = () => Bingo.create(Bingo.parse(names.join()), 50, 3, 1, 'fair' + round);
    const game = play(run());
    wins[game.winners[0].id]++;
    named[people.indexOf(game.winners[0].label)]++;
    if (round >= 600) continue;
    const again = run();
    while (again.called.length < game.called.length / 2) again.draw();
    half += again.order[0].id === game.winners[0].id;
  }
  assert.ok(chi(wins, 1000) < 20.5, 'places ' + wins); // 5 degrees of freedom, p = 0.001
  assert.ok(chi(named, 1000) < 20.5, 'names ' + named);
  assert.ok(half / 600 < 0.35, 'half-time leader wins ' + half / 6 + '%');
});

test('The show lasts 35-50 seconds by default and always less than a minute', () => {
  const length = (n, max, goal, winners, seed) => {
    const game = play(Bingo.create(roster(n), max, goal, winners, seed));
    assert.equal(game.winners.length, winners);
    return (game.simulatedMs + (game.audit.at(-1).playoff ? game.pace().lead : 0) + 2500) / 1000;
  };
  const usual = Array.from({ length: 300 }, (_, i) => length(6, 50, 3, 1, 'time' + i)).sort((a, b) => a - b);
  assert.ok(usual[150] > 35 && usual[150] < 50, 'median ' + usual[150]);
  assert.ok(usual[285] < 55);
  for (let i = 0; i < 1500; i++) {
    const n = [2, 3, 6, 17, 40, 100][i % 6];
    const seconds = length(n, [25, 50, 75, 100][(i >> 1) % 4], 1 + (i % 4), Math.min(n - 1, 1 + (i % 5)), 'mix' + i);
    assert.ok(seconds < 60, seconds + ' s at ' + i);
  }
});
