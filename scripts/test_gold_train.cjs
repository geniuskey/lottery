// node --test scripts/test_gold_train.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../gold-train/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const GoldTrain = new Function(source + '\nreturn GoldTrain;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const labels = Roster.labels(Array(count).fill('가'));
  const match = new GoldTrain.Match(labels, options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 150) {
    match.step();
    wall += GoldTrain.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events, wall };
}

test('One seed replays one match, event for event', () => {
  for (const count of [2, 7, 40, 100]) {
    const once = () => {
      const { match, events } = play(count, { gold: 1, lives: 2, length: 'short' }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.x, p.y, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends with exactly as many winners as gold bars', () => {
  for (const count of [2, 3, 6, 30, 100]) {
    for (const gold of [1, 2, 3, 5].filter(n => n < count)) {
      for (const [lives, length] of [[1, 'short'], [2, 'normal'], [3, 'long']]) {
        const name = `${count} players, ${gold} gold, ${lives} lives, ${length}`;
        const { match, events, wall } = play(count, { gold, lives, length }, gold * 7 + lives);
        assert.equal(match.phase, 'done', name);
        assert.ok(wall < 70, `${name}: ${wall.toFixed(1)}s`);
        // Every bar is locked in somebody's hands, and nobody holds two.
        assert.ok(match.bags.every(b => b.lock), name);
        assert.equal(events.filter(e => e.type === 'win').length, gold, name);
        assert.deepEqual(match.result.slice(0, gold).map(p => p.id).sort(), [...new Set(match.bags.map(b => b.holder))].sort(), name);
        assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
        assert.deepEqual(match.result.map(p => p.rank), Array.from({ length: count }, (_, i) => i + 1), name);
        assert.ok(match.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)), name);
        // Whoever fell first is last; nobody is placed twice.
        const places = events.filter(e => e.type === 'out').map(e => e.place);
        assert.deepEqual(places, Array.from({ length: places.length }, (_, i) => count - i), name);
      }
    }
  }
});

test('The opening shuffle puts every name in every slot equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) {
    const match = new GoldTrain.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i));
    for (const p of match.players) seen[p.id * count + p.slot]++;
  }
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the match never looks at who somebody is', () => {
  for (const [count, gold, games] of [[6, 1, 60], [12, 3, 12], [40, 5, 3]]) {
    // Same match, but the draws used by the shuffle (the first n - 1) come from another stream.
    const bySlot = (game, other) => {
      const main = stream(game), swap = stream(other + game);
      let n = 0;
      const random = () => {
        const value = main(), instead = swap();
        return n++ < count - 1 ? instead : value;
      };
      const { match, events } = play(count, { gold, lives: 2, length: 'short' }, 0, null, random);
      const slot = id => id >= 0 ? match.byId[id].slot : id;
      const log = events.map(({ id, by, on, from, ...rest }) => ({ ...rest, id: slot(id), by: slot(by ?? -1), on: slot(on ?? -1), from: slot(from ?? -1), lost: rest.lost?.map(([id, ...at]) => [slot(id), ...at]) }));
      return { seating: match.players.map(p => p.id).join(), log: JSON.stringify([log, match.result.map(p => p.slot)]) };
    };
    let moved = 0;
    for (let game = 0; game < games; game++) {
      const a = bySlot(game, 1000), b = bySlot(game, 2000);
      moved += a.seating !== b.seating;
      assert.equal(a.log, b.log);
    }
    assert.ok(moved > games * .9);
  }
});

test('Everybody wins equally often', () => {
  const count = 5, matches = 1500, wins = Array(count).fill(0);
  for (let i = 0; i < matches; i++) wins[play(count, { gold: 1, lives: 2, length: 'short' }, 9000 + i).match.result[0].id]++;
  const mean = matches / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with four degrees of freedom.
  assert.ok(chi < 18.47, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('The chase stays open: holding the gold at half time settles little', () => {
  const matches = 120;
  let held = 0, changes = 0;
  for (let i = 0; i < matches; i++) {
    let holder = null;
    const { match } = play(8, { gold: 1, lives: 2, length: 'normal' }, 500 + i, m => {
      if (holder === null && m.time >= m.T / 2) holder = m.bags[0].last;
    });
    held += holder === match.result[0].id;
    changes += match.swaps;
  }
  assert.ok(held / matches < .4, `half-time holder won ${held} of ${matches}`);
  assert.ok(changes / matches > 8, `${changes / matches} owners per match`);
});

test('Gold that has been won stays with its winner', () => {
  for (const [count, gold, games] of [[6, 1, 300], [6, 5, 300], [30, 5, 60]]) {
    for (let game = 0; game < games; game++) {
      const { match } = play(count, { gold, lives: 1 + game % 3, length: 'short' }, 3000 + game, m => {
        for (const bag of m.bags) if (bag.lock) {
          const winner = m.byId[bag.holder];
          assert.ok(winner && winner.bag === bag && winner.state === 'free', `${count} players, ${gold} gold, game ${game}`);
        }
      });
      // And they stand on the train at the end, not under it.
      assert.ok(match.bags.every(b => match.byId[b.holder].y > 80), `${count} players, ${gold} gold, game ${game}`);
    }
  }
});
