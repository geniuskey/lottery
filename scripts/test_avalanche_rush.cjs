// node --test scripts/test_avalanche_rush.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../avalanche-rush/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const Avalanche = new Function(source + '\nreturn Avalanche;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const labels = Roster.labels(Array(count).fill('가'));
  const match = new Avalanche.Match(labels, options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 150) {
    match.step();
    wall += Avalanche.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events, wall };
}

test('One seed replays one match, event for event', () => {
  for (const count of [2, 7, 40, 100]) {
    const once = () => {
      const { match, events } = play(count, { winners: 1, lives: 2, length: 'short' }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.x, p.y, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends with the right number of winners, all of them on the ice', () => {
  for (const count of [2, 3, 6, 30, 100]) {
    for (const winners of [1, 2, 3, 5].filter(n => n < count)) {
      for (const [lives, length] of [[1, 'short'], [2, 'normal'], [3, 'long']]) {
        const name = `${count} players, ${winners} winners, ${lives} lives, ${length}`;
        const { match, events, wall } = play(count, { winners, lives, length }, winners * 7 + lives);
        assert.equal(match.phase, 'done', name);
        assert.ok(wall < 70, `${name}: ${wall.toFixed(1)}s`);
        assert.equal(match.crowns.length, winners, name);
        assert.deepEqual(match.result.slice(0, winners).map(p => p.id), match.crowns, name);
        assert.ok(match.result.slice(0, winners).every(p => p.state === 'ice' && p.x <= (match.edgeNow ?? match.edge)), name);
        // Closest to the drop first, then the fallen, then whoever the avalanche got.
        const ice = match.result.filter(p => p.state === 'ice');
        assert.ok(ice.every((p, i) => !i || p.x <= ice[i - 1].x), name);
        assert.equal(match.result.map(p => p.state[0]).join('').replace(/^i+f*o*$/, ''), '', name);
        assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
        assert.ok(match.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)), name);
        // Whoever goes first is last; nobody is placed twice.
        const places = events.filter(e => e.type === 'out' || e.type === 'over').map(e => e.place);
        assert.deepEqual(places, Array.from({ length: places.length }, (_, i) => count - i), name);
      }
    }
  }
});

test('The opening shuffle puts every name in every slot equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) {
    const match = new Avalanche.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i));
    for (const p of match.players) seen[p.id * count + p.slot]++;
  }
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the match never looks at who somebody is', () => {
  for (const [count, winners, games] of [[6, 1, 60], [12, 3, 12], [40, 5, 4]]) {
    // Same match, but the draws used by the shuffle (the first n - 1) come from another stream.
    const bySlot = (game, other) => {
      const main = stream(game), swap = stream(other + game);
      let n = 0;
      const random = () => {
        const value = main(), instead = swap();
        return n++ < count - 1 ? instead : value;
      };
      const { match, events } = play(count, { winners, lives: 2, length: 'short' }, 0, null, random);
      const slot = id => id >= 0 ? match.byId[id].slot : id;
      const log = events.map(({ id, by, on, ...rest }) => ({ ...rest, id: slot(id), by: slot(by ?? -1), on: slot(on ?? -1) }));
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
  for (let i = 0; i < matches; i++) wins[play(count, { winners: 1, lives: 2, length: 'short' }, 9000 + i).match.result[0].id]++;
  const mean = matches / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with four degrees of freedom.
  assert.ok(chi < 18.47, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('The race stays open: neither the leader nor the first to stop has won yet', () => {
  const matches = 150;
  let ahead = 0, first = 0, changes = 0;
  for (let i = 0; i < matches; i++) {
    let leader = null, stopped = null;
    const { match } = play(8, { winners: 1, lives: 2, length: 'normal' }, 500 + i, m => {
      if (leader === null && m.time >= m.T / 2) leader = m.leader;
      if (stopped === null && m.best >= 0) stopped = m.best;
    });
    ahead += leader === match.result[0].id;
    first += stopped === match.result[0].id;
    changes += match.swaps + match.iceSwaps;
  }
  assert.ok(ahead / matches < .35, `half-time leader won ${ahead} of ${matches}`);
  assert.ok(first / matches < .4, `first to stop won ${first} of ${matches}`);
  assert.ok(changes / matches > 6, `${changes / matches} new leaders per match`);
});

test('Nobody is left behind by a set piece', () => {
  // Two giant snowballs or yetis close together once stranded whoever was stuck to the first.
  for (let game = 0; game < 240; game++) {
    const count = [2, 6, 10, 30][game % 4], winners = [1, 5, 1, 3][game % 4];
    const { match } = play(count, { winners, lives: 1 + game % 3, length: ['long', 'normal'][game % 5 ? 0 : 1] }, 3000 + game);
    assert.equal(match.phase, 'done', `${count} players, game ${game}`);
    assert.ok(match.players.every(p => ['ice', 'fell', 'out'].includes(p.state)), `${count} players, game ${game}`);
  }
});
