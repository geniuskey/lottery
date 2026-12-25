// node --test scripts/test_tornado_escape.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../tornado-escape/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const Tornado = new Function(source + '\nreturn Tornado;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const labels = Roster.labels(Array(count).fill('가'));
  const match = new Tornado.Match(labels, options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 150) {
    match.step();
    wall += Tornado.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events, wall };
}

test('One seed replays one match, event for event', () => {
  for (const count of [2, 7, 40, 200]) {
    const once = () => {
      const { match, events } = play(count, { winners: 1, lives: 2, length: 'short' }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.x, p.y, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends with the right number of winners, within a minute', () => {
  for (const count of [2, 3, 6, 12, 30, 100, 200]) {
    for (const winners of [1, 2, 3, 5, 10].filter(n => n < count)) {
      for (const [lives, length] of [[1, 'short'], [2, 'normal'], [3, 'long'], [3, 'short']]) {
        const name = `${count} players, ${winners} winners, ${lives} lives, ${length}`;
        const { match, events, wall } = play(count, { winners, lives, length }, winners * 7 + lives);
        assert.equal(match.phase, 'done', name);
        assert.ok(wall < 62, `${name}: ${wall.toFixed(1)}s`);
        assert.equal(match.crowns.length, winners, name);
        assert.deepEqual(match.result.slice(0, winners).map(p => p.id), match.crowns, name);
        assert.ok(match.start <= Math.max(winners + 3, Math.round(4 + count * .05)), name);
        // Winners, then whoever let go of the rope, then whoever the storm got.
        assert.match(match.result.map(p => p.state[0]).join(''), /^s+f*o*$/, name);
        assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
        assert.ok(match.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)), name);
        // Whoever goes first is last; nobody is placed twice, nobody is left out.
        const places = events.filter(e => e.type === 'out' || e.type === 'lost').map(e => e.place);
        assert.deepEqual(places, Array.from({ length: count - winners }, (_, i) => count - i), name);
      }
    }
  }
});

test('The opening shuffle puts every name in every slot equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) {
    const match = new Tornado.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i));
    for (const p of match.players) seen[p.id * count + p.slot]++;
  }
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the match never looks at who somebody is', () => {
  for (const [count, winners, games] of [[6, 1, 60], [12, 3, 12], [40, 5, 4], [200, 10, 2]]) {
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

test('The race stays open: neither the leader nor the first on the rope has won yet', () => {
  const matches = 150;
  let ahead = 0, first = 0, changes = 0;
  for (let i = 0; i < matches; i++) {
    let leader = null, top = null;
    const { match } = play(8, { winners: 1, lives: 2, length: 'normal' }, 500 + i, m => {
      if (leader === null && m.time >= m.T / 2) leader = m.leader;
      if (top === null && m.phase === 'rope' && m.best >= 0) top = m.best;
    });
    ahead += leader === match.result[0].id;
    first += top === match.result[0].id;
    changes += match.swaps + match.ropeSwaps;
  }
  assert.ok(ahead / matches < .35, `half-time leader won ${ahead} of ${matches}`);
  assert.ok(first / matches < .5, `first on the rope won ${first} of ${matches}`);
  assert.ok(changes / matches > 6, `${changes / matches} new leaders per match`);
});

test('A full house of 200 is thinned out on the way, not in one go at the rope', () => {
  for (const [lives, length] of [[1, 'normal'], [2, 'normal'], [3, 'long']]) {
    let late = 0;
    for (let game = 0; game < 4; game++) {
      const { match, events } = play(200, { winners: 1, lives, length }, 40 + game);
      late += (events.find(e => e.type === 'full')?.left ?? 0) / 4;
      // The rope is a finale: long enough to watch, short enough to stay tense.
      assert.ok(match.hold > 6 && match.hold < 26, `${match.hold.toFixed(1)}s on the rope`);
    }
    assert.ok(late < 60, `${late} without a place, ${lives} lives, ${length}`);
  }
});

test('Nobody is left behind by a set piece', () => {
  for (let game = 0; game < 240; game++) {
    const count = [2, 6, 10, 30][game % 4], winners = [1, 5, 1, 3][game % 4];
    const { match } = play(count, { winners, lives: 1 + game % 3, length: ['long', 'normal'][game % 5 ? 0 : 1] }, 3000 + game);
    assert.equal(match.phase, 'done', `${count} players, game ${game}`);
    assert.ok(match.players.every(p => ['safe', 'fell', 'out'].includes(p.state)), `${count} players, game ${game}`);
  }
});
