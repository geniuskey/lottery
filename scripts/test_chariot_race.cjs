// node --test scripts/test_chariot_race.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../chariot-race/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const ChariotRace = new Function(source + '\nreturn ChariotRace;')();
const { DT, METRE } = ChariotRace;

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const labels = Roster.labels(Array(count).fill('가'));
  const match = new ChariotRace.Match(labels, options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 150) {
    match.step();
    wall += DT / match.slow;
    const fresh = match.events;
    match.events = [];
    for (const e of fresh) events.push(e);
    watch?.(match, fresh);
  }
  return { match, events, wall };
}

test('One seed replays one race, event for event', () => {
  for (const count of [2, 7, 40, 100]) {
    const once = () => {
      const { match, events } = play(count, { winners: 1, lives: 2, length: 'short' }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.d, p.z, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends with exactly as many winners as asked for', () => {
  for (const count of [2, 3, 6, 30, 100]) {
    for (const winners of [1, 2, 3, 5].filter(n => n < count)) {
      for (const [lives, length] of [[1, 'short'], [2, 'normal'], [3, 'long']]) {
        const name = `${count} players, ${winners} winners, ${lives} lives, ${length}`;
        const { match, events, wall } = play(count, { winners, lives, length }, winners * 7 + lives);
        assert.equal(match.phase, 'done', name);
        assert.ok(wall < 70, `${name}: ${wall.toFixed(1)}s`);
        // The first chests over the line win, in that order, and nobody else is across it.
        const home = events.filter(e => e.type === 'cross');
        assert.deepEqual(home.map(e => e.place), Array.from({ length: winners }, (_, i) => i + 1), name);
        assert.deepEqual(match.result.slice(0, winners).map(p => p.id), home.map(e => e.id), name);
        assert.ok(match.result.every((p, i) => p.state === 'out' || (i < winners) === p.d >= match.goal), name);
        assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
        assert.deepEqual(match.result.map(p => p.rank), Array.from({ length: count }, (_, i) => i + 1), name);
        assert.ok(match.players.every(p => Number.isFinite(p.d) && Number.isFinite(p.z)), name);
        // Whoever fell first is last; nobody is placed twice.
        const places = events.filter(e => e.type === 'out').map(e => e.place);
        assert.deepEqual(places, Array.from({ length: places.length }, (_, i) => count - i), name);
        assert.deepEqual(match.result.slice(match.keep).map(p => p.id), events.filter(e => e.type === 'out').map(e => e.id).reverse(), name);
      }
    }
  }
});

test('Big crowds, every setting: each name is placed once, and whoever has left is left alone', () => {
  let key = 0;
  for (const winners of [1, 2, 3, 5]) for (const lives of [1, 2, 3]) for (const length of ['short', 'normal', 'long']) {
    for (let game = 0; game < 6; game++, key++) {
      const count = 30 + key * 37 % 71, name = `${count} players, ${winners} winners, ${lives} lives, ${length}, key ${key}`, gone = new Set();
      const { match } = play(count, { winners, lives, length }, key, (m, fresh) => {
        const before = new Set(gone);
        for (const e of fresh) {
          if (e.type === 'out') {
            assert.ok(!gone.has(e.id), `${name}: ${e.id} leaves twice`);
            assert.equal(e.place, count - gone.size, name);
            gone.add(e.id);
          } else if (e.type === 'net' && !e.hit) continue; // Already in the air when its target left.
          else for (const id of [e.id, e.on, e.by]) assert.ok(!before.has(id), `${name}: '${e.type}' about ${id}, who has left`);
        }
        assert.ok(m.crew === count - gone.size && m.crew >= m.keep, `${name}: ${m.crew} left`);
      });
      assert.equal(match.result.length, count, name);
      assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
      assert.deepEqual(match.result.map(p => p.rank), Array.from({ length: count }, (_, i) => i + 1), name);
    }
  }
});

test('A duel is over when one of the two is gone, and nobody leaves twice', () => {
  let duels = 0;
  for (let game = 0; game < 40; game++) {
    const { match, events } = play(40, { winners: 1, lives: 1 + game % 2, length: 'short' }, 700 + game, m => {
      if (!m.duel || m.duel.seen || m.crew <= m.keep + 2) return;
      const { a, b } = m.duel, [lost, stays] = game % 4 < 2 ? [a, b] : [b, a], crew = m.crew, rams = stays.stats.rams;
      m.duel.seen = true;
      duels++;
      // From the first moment on nothing else on the sand can hurt the two.
      assert.equal(m.strike(a, 'trap', -1, 99) || m.strike(b, 'trap', -1, 99), false);
      // Should one of them be gone all the same, he is gone once, and the other has not won anything.
      m.drop(lost, 'trap');
      m.drop(lost, 'wheel');
      assert.equal(m.wreck(lost, 'wheel', stays.id), false);
      assert.equal(m.crew, crew - 1);
      m.duels();
      assert.equal(m.duel, null);
      assert.equal(stays.stats.rams, rams);
      assert.ok(m.events.some(e => e.type === 'apart') && !m.events.some(e => e.type === 'settled'));
    });
    assert.equal(new Set(match.result.map(p => p.id)).size, 40);
    assert.equal(match.result.length, 40);
    const left = events.filter(e => e.type === 'out').map(e => e.id);
    assert.equal(new Set(left).size, left.length);
  }
  assert.ok(duels > 40, `${duels} duels`);
});

test('Winners plus three reach the last thirty metres, close together', () => {
  for (const [count, winners] of [[2, 1], [4, 1], [6, 3], [12, 1], [40, 5], [100, 2]]) {
    for (let game = 0; game < 12; game++) {
      const name = `${count} players, ${winners} winners, game ${game}`, keep = Math.min(count, winners + 3);
      let left = null, first = Infinity;
      play(count, { winners, lives: 1, length: 'short' }, 40 + game, (m, fresh) => {
        for (const e of fresh) if (e.type === 'out') first = Math.min(first, m.time);
        if (left === null && m.phase === 'crawl') {
          assert.equal(m.crew, keep, name);
          left = m.finalists.map(p => (m.goal - p.d) / METRE);
        }
      });
      assert.equal(left.length, keep, name);
      assert.ok(Math.min(...left) > 28 && Math.max(...left) < 36.5, `${name}: ${left.map(d => d.toFixed(1))}`);
      // Nobody has to leave right after the start, and a small field stays complete until the finale.
      assert.ok(first > (count <= keep ? 1e9 : 4.6), `${name}: first out at ${first}`);
    }
  }
});

test('The opening shuffle puts every name in every gate equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) {
    const match = new ChariotRace.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i));
    for (const p of match.players) seen[p.id * count + p.slot]++;
  }
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the race never looks at who somebody is', () => {
  for (const [count, winners, games] of [[6, 1, 60], [12, 3, 12], [40, 5, 3]]) {
    // Same race, but the draws used by the shuffle (the first n - 1) come from another stream.
    const bySlot = (game, other) => {
      const main = stream(game), swap = stream(other + game);
      let n = 0;
      const random = () => {
        const value = main(), instead = swap();
        return n++ < count - 1 ? instead : value;
      };
      const { match, events } = play(count, { winners, lives: 2, length: 'short' }, 0, null, random);
      const slot = id => id >= 0 ? match.byId[id].slot : id;
      const log = events.map(({ id, by, on, from, ...rest }) => ({ ...rest, id: slot(id), by: slot(by ?? -1), on: slot(on ?? -1), from: slot(from ?? -1) }));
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

test('The race stays open: leading at half time settles little', () => {
  const matches = 120;
  let early = 0, late = 0, changes = 0;
  for (let i = 0; i < matches; i++) {
    let half = null;
    const log = [], { match } = play(8, { winners: 1, lives: 2, length: 'normal' }, 500 + i, m => {
      if (m.phase === 'triumph' || m.phase === 'done') return;
      if (half === null && m.time >= m.T / 2) half = m.leader;
      log.push(m.leader);
    });
    early += half === match.result[0];
    late += log.at(-3 * 60) === match.result[0];
    changes += match.swaps;
  }
  assert.ok(early / matches < .4, `half-time leader won ${early} of ${matches}`);
  assert.ok(late / matches < .75, `leader three seconds before the end won ${late} of ${matches}`);
  assert.ok(changes / matches > 10, `${changes / matches} lead changes per race`);
});
