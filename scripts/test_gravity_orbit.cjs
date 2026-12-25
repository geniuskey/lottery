// node --test scripts/test_gravity_orbit.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../gravity-orbit/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const Orbit = new Function(source + '\nreturn Orbit;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const labels = Roster.labels(Array(count).fill('가'));
  const match = new Orbit.Match(labels, options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 150) {
    match.step();
    wall += Orbit.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events, wall };
}

test('The simulation uses neither the clock, the page nor Math.random by itself', () => {
  assert.doesNotMatch(source.replace('random = Math.random', ''), /Math\.random|Date|performance|document|window|innerWidth/);
});

test('One seed replays one match, event for event', () => {
  for (const count of [2, 7, 40, 100]) {
    const once = () => {
      const { match, events } = play(count, { winners: 1, fuel: 2, length: 'short' }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.x, p.y, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends within a minute, with the right winners and a full ranking', () => {
  for (const count of [2, 3, 6, 30, 100]) {
    for (const winners of [1, 2, 3, 10].filter(n => n < count)) {
      for (const [fuel, length] of [[1, 'short'], [2, 'normal'], [3, 'long']]) {
        const name = `${count} players, ${winners} winners, ${fuel} fuel, ${length}`;
        const { match, events, wall } = play(count, { winners, fuel, length }, winners * 7 + fuel);
        assert.equal(match.phase, 'done', name);
        assert.ok(wall < 60, `${name}: ${wall.toFixed(1)}s`);
        assert.equal(match.crowns.length, winners, name);
        assert.deepEqual(match.result.slice(0, winners).map(p => p.id), match.crowns, name);
        assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
        assert.ok(match.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)), name);
        // Whoever goes first is last; nobody is placed twice, and whoever lasted longer ranks higher.
        const places = events.filter(e => e.type === 'out').map(e => e.place);
        assert.deepEqual(places, Array.from({ length: count - winners }, (_, i) => count - i), name);
        const lost = match.result.slice(winners);
        assert.ok(lost.every((p, i) => !i || p.stats.time <= lost[i - 1].stats.time), name);
      }
    }
  }
});

test('Nobody goes early and the last six go one at a time', () => {
  for (let game = 0; game < 120; game++) {
    const count = [6, 7, 25, 100][game % 4], { match } = play(count, { winners: 1 + game % 3, fuel: 1 + game % 3 }, 4000 + game);
    assert.ok(match.gone[0].stats.time > match.T * .18, `game ${game}`);
    match.gone.forEach((p, i) => { if (count - i <= 6 && i) assert.ok(p.stats.time - match.gone[i - 1].stats.time > 1.4, `game ${game}`); });
  }
});

test('The opening shuffle puts every name in every slot equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) for (const p of new Orbit.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i)).players) seen[p.id * count + p.slot]++;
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
      const { match, events } = play(count, { winners, length: 'short' }, 0, null, random);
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

test('Everybody wins equally often, and nothing is settled before the end', () => {
  const count = 6, matches = 900, wins = Array(count).fill(0);
  let half = 0, higher = 0, outside = 0;
  for (let i = 0; i < matches; i++) {
    let lead, top, away;
    const { match } = play(count, { winners: 1 }, 9000 + i, m => {
      if (lead === undefined && m.time >= m.T / 2) lead = m.leader;
      if (top === undefined && m.phase === 'final') top = m.rank()[0].id;
      if (away === undefined && m.ring?.stage === 'spin') away = m.ring.crew[1 - m.lowest()];
    });
    const winner = match.result[0].id;
    wins[winner]++;
    half += lead === winner; higher += top === winner; outside += away === winner;
  }
  const mean = matches / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with five degrees of freedom.
  assert.ok(chi < 20.52, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
  assert.ok(half / matches < .35, `half-time leader won ${half} of ${matches}`);
  for (const n of [higher, outside]) assert.ok(n / matches > .4 && n / matches < .6, `finale favourite won ${n} of ${matches}`);
});
