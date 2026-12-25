// node --test scripts/test_lava_escape.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../lava-escape/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const LavaEscape = new Function(source + '\nreturn LavaEscape;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const labels = Roster.labels(Array(count).fill('가'));
  const match = new LavaEscape.Match(labels, options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 150) {
    match.step();
    wall += LavaEscape.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events, wall };
}

test('One seed replays one match, event for event', () => {
  for (const count of [2, 7, 40, 100]) {
    const once = () => {
      const { match, events } = play(count, { seats: 1, lives: 2, length: 'short' }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.x, p.y, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends with exactly as many escapees as seats', () => {
  for (const count of [2, 3, 6, 30, 100]) {
    for (const seats of [1, 2, 3, 5].filter(n => n < count)) {
      for (const [lives, length] of [[1, 'short'], [2, 'normal'], [3, 'long']]) {
        const name = `${count} players, ${seats} seats, ${lives} lives, ${length}`;
        const { match, events, wall } = play(count, { seats, lives, length }, seats * 7 + lives);
        assert.equal(match.phase, 'done', name);
        assert.ok(wall < 70, `${name}: ${wall.toFixed(1)}s`);
        assert.equal(match.boarded.length, seats, name);
        assert.equal(events.filter(e => e.type === 'board').length, seats, name);
        assert.deepEqual(match.result.slice(0, seats), match.boarded, name);
        assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
        assert.deepEqual(match.result.map(p => p.rank), Array.from({ length: count }, (_, i) => i + 1), name);
        assert.ok(match.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)), name);
        // Whoever fell first is last; nobody is placed twice.
        const places = events.filter(e => e.type === 'dead' && !e.late).map(e => e.place);
        assert.deepEqual(places, Array.from({ length: places.length }, (_, i) => count - i), name);
      }
    }
  }
});

test('The opening shuffle puts every name in every slot equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) {
    const match = new LavaEscape.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i));
    for (const p of match.players) seen[p.id * count + p.slot]++;
  }
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the match never looks at who somebody is', () => {
  for (const [count, seats, games] of [[6, 1, 60], [12, 3, 12], [40, 5, 3]]) {
    // Same match, but the draws used by the shuffle (all but the first of n) come from another stream.
    const bySlot = (game, other) => {
      const main = stream(game), swap = stream(other + game);
      let n = 0;
      const random = () => {
        const value = main(), instead = swap(), at = n++;
        return at > 0 && at < count ? instead : value;
      };
      const { match, events } = play(count, { seats, lives: 2, length: 'short' }, 0, null, random);
      const slot = id => id >= 0 ? match.byId[id].slot : id;
      const log = events.map(({ id, by, on, previous, ...rest }) => ({ ...rest, id: slot(id), by: slot(by ?? -1), on: slot(on ?? -1), previous: slot(previous ?? -1) }));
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
  for (let i = 0; i < matches; i++) wins[play(count, { seats: 1, lives: 2, length: 'short' }, 9000 + i).match.result[0].id]++;
  const mean = matches / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with four degrees of freedom.
  assert.ok(chi < 18.47, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('The race stays open: leading at half time settles little', () => {
  const matches = 120;
  let held = 0, changes = 0;
  for (let i = 0; i < matches; i++) {
    let leader = null;
    const { match } = play(8, { seats: 1, lives: 2, length: 'normal' }, 500 + i, m => {
      if (leader === null && m.time >= m.T / 2) leader = m.rank()[0].id;
    });
    held += leader === match.result[0].id;
    changes += match.leadChanges;
  }
  assert.ok(held / matches < .4, `half-time leader won ${held} of ${matches}`);
  assert.ok(changes / matches > 8, `${changes / matches} lead changes per match`);
});
