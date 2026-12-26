// node --test scripts/test_fishing_derby.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../fishing-derby/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const FishingDerby = new Function(source + '\nreturn FishingDerby;')();

// A fixed key instead of a random one: these tests always see the same contests.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const match = new FishingDerby.Match(Roster.labels(Array(count).fill('가')), options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 100) {
    match.step();
    wall += FishingDerby.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events, wall };
}

test('The simulation has no source of chance or time of its own', () => {
  assert.doesNotMatch(source, /Math\.random|Date|performance|document|window/);
});

test('One seed replays one contest, event for event', () => {
  for (const count of [2, 7, 40, 100]) {
    const once = () => {
      const { match, events } = play(count, { winners: 1, length: 'short' }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.best, p.total, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends with the wanted winners, a full ranking and in time', () => {
  for (const count of [2, 3, 6, 11, 36, 100]) {
    for (const winners of [1, 2, 3, 5, 10].filter(n => n < count)) {
      for (const length of ['short', 'normal', 'long']) {
        const name = `${count} players, ${winners} winners, ${length}`;
        const { match, wall } = play(count, { winners, length }, winners * 7 + count, m => {
          for (const p of m.players) assert.ok(Number.isFinite(p.depth) && Number.isFinite(p.sway) && Number.isFinite(p.surge) && Math.abs(p.sway) < 6, name);
        });
        assert.equal(match.phase, 'done', name);
        assert.ok(wall > 20 && wall < 60, `${name}: ${wall.toFixed(1)}s`);
        assert.equal(match.players.filter(p => p.won).length, winners, name);
        assert.ok(match.result.slice(0, winners).every(p => p.won && p.best > 0), name);
        assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
        assert.deepEqual(match.result.map(p => p.rank), Array.from({ length: count }, (_, i) => i + 1), name);
        // Heaviest first, and the scale never shows the same weight for two people.
        const caught = match.result.map(p => p.best).filter(Boolean);
        assert.deepEqual(caught, [...caught].sort((a, b) => b - a), name);
        assert.equal(new Set(caught).size, caught.length, name);
      }
    }
  }
});

test('More winners than people are cut to one less than everybody', () => {
  assert.equal(play(3, { winners: 10, length: 'short' }, 5).match.result.filter(p => p.won).length, 2);
});

test('The opening shuffle puts every name in every seat equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) for (const p of new FishingDerby.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i)).players) seen[p.id * count + p.slot]++;
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the contest never looks at who somebody is', () => {
  for (const [count, winners, games] of [[6, 1, 40], [12, 3, 15], [40, 5, 5]]) {
    // Same contest, but the draws used by the shuffle (the first n - 1) come from another stream.
    const bySeat = (game, other) => {
      const main = stream(game), swap = stream(other + game);
      let n = 0;
      const random = () => {
        const value = main(), instead = swap();
        return n++ < count - 1 ? instead : value;
      };
      const { match, events } = play(count, { winners, length: 'normal' }, 0, null, random);
      const seat = id => id >= 0 ? match.byId[id].slot : id;
      const who = new Set(['id', 'by', 'on', 'from', 'hold', 'best']);
      const log = events.map(e => Object.fromEntries(Object.entries(e).map(([key, value]) => [key, who.has(key) ? seat(value) : value])));
      return { seating: match.players.map(p => p.id).join(), log: JSON.stringify([log, match.result.map(p => [p.slot, p.best])]) };
    };
    let moved = 0;
    for (let game = 0; game < games; game++) {
      const a = bySeat(game, 1000), b = bySeat(game, 2000);
      moved += a.seating !== b.seating;
      assert.equal(a.log, b.log);
    }
    assert.ok(moved > games * .9);
  }
});

test('Everybody wins equally often', () => {
  for (const [count, winners, matches, limit] of [[5, 1, 2000, 18.47], [6, 3, 1200, 20.52]]) {
    const wins = Array(count).fill(0);
    for (let i = 0; i < matches; i++) for (const p of play(count, { winners, length: 'short' }, 9000 + i).match.result.slice(0, winners)) wins[p.id]++;
    const mean = matches * winners / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
    // 99.9th percentile of chi-square with count - 1 degrees of freedom.
    assert.ok(chi < limit, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
  }
});

test('The bell leaves exactly one prize open, and the scale decides it', () => {
  let held = 0, games = 0, leaders = 0;
  for (const [count, winners] of [[2, 1], [3, 2], [6, 1], [6, 5], [10, 3], [30, 10]]) for (let i = 0; i < 60; i++) {
    let leader = null;
    const { match } = play(count, { winners, length: 'short' }, 500 + i, m => { if (m.shot.name === 'bell') leader ??= m.rank()[0].id; });
    const { ids, hold } = match.duel, won = new Set(match.result.slice(0, winners).map(p => p.id));
    assert.equal([...ids, hold].filter(id => won.has(id)).length, 1, `${count} players, ${winners} winners, game ${i}`);
    if (hold >= 0) { games++; held += won.has(hold); leaders += leader === match.result[0].id; }
  }
  assert.ok(held / games > .15 && held / games < .4, `the record held in ${held} of ${games}`);
  assert.ok(leaders / games < .5, `the leader at the bell stayed first in ${leaders} of ${games}`);
});

test('The lead changes hands, and thieves strike', () => {
  const matches = 100;
  let changes = 0, thefts = 0, gifts = 0;
  for (let i = 0; i < matches; i++) {
    const { match, events } = play(8, { winners: 1, length: 'normal' }, 700 + i);
    changes += match.changes;
    thefts += events.filter(e => e.type === 'lost').length;
    gifts += events.filter(e => e.type === 'gift').length;
    // Every theft is announced first.
    for (const [warning, how] of [['gull', 'gull'], ['monster', 'monster']]) {
      const at = events.findIndex(e => e.type === 'lost' && e.how === how);
      if (at >= 0) assert.ok(events.slice(0, at).some(e => e.type === warning && e.id === events[at].id));
    }
  }
  assert.ok(changes / matches > 3, `${changes / matches} new leaders per contest`);
  assert.ok(thefts / matches > 1.5 && gifts > 20);
});
