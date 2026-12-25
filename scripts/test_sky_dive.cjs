// node --test scripts/test_sky_dive.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../sky-dive/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const SkyDive = new Function(source + '\nreturn SkyDive;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const labels = Roster.labels(Array(count).fill('가'));
  const match = new SkyDive.Match(labels, options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 150) {
    match.step();
    wall += SkyDive.DT / match.slow;
    watch?.(match);
    events.push(...match.events);
    match.events = [];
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

test('Every setting ends with exactly as many swimmers as winners', () => {
  for (const count of [2, 3, 6, 30, 100]) {
    for (const winners of [1, 2, 3, 5].filter(n => n < count)) {
      for (const [lives, length] of [[1, 'short'], [2, 'normal'], [3, 'long']]) {
        const name = `${count} players, ${winners} winners, ${lives} lives, ${length}`;
        const { match, events, wall } = play(count, { winners, lives, length }, winners * 7 + lives);
        assert.equal(match.phase, 'done', name);
        assert.ok(wall < 70, `${name}: ${wall.toFixed(1)}s`);
        const splashes = events.filter(e => e.type === 'splash');
        assert.deepEqual(splashes.map(e => e.place), Array.from({ length: winners }, (_, i) => i + 1), name);
        // The order of the splashes is the order of the winners.
        assert.deepEqual(splashes.map(e => e.id), match.result.slice(0, winners).map(p => p.id), name);
        assert.equal(events.filter(e => e.type === 'win').length, 1, name);
        assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
        assert.deepEqual(match.result.map(p => p.rank), Array.from({ length: count }, (_, i) => i + 1), name);
        assert.ok(match.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)), name);
        // Whoever dropped out first is last; nobody is placed twice, and nobody who dropped out is back.
        const out = events.filter(e => e.type === 'out');
        assert.deepEqual(out.map(e => e.place), Array.from({ length: out.length }, (_, i) => count - i), name);
        assert.deepEqual(out.map(e => e.id), match.result.slice(count - out.length).map(p => p.id).reverse(), name);
      }
    }
  }
});

test('Exactly the first ones through the safety line reach the city', () => {
  for (const [count, winners, games] of [[8, 1, 40], [20, 3, 20], [60, 5, 8], [100, 1, 5]]) {
    for (let game = 0; game < games; game++) {
      const name = `${count} players, ${winners} winners, game ${game}`;
      const { match, events } = play(count, { winners, lives: 1 + game % 3, length: 'short' }, 4000 + game);
      const city = events.find(e => e.type === 'city'), through = events.filter(e => e.type === 'pass').map(e => e.id);
      assert.ok(match.keep > winners && city.left <= match.keep, name);
      const finalists = match.result.slice(0, city.left).map(p => p.id);
      if (events.some(e => e.type === 'gate')) {
        assert.equal(city.left, match.keep, name);
        assert.deepEqual([...through].sort((a, b) => a - b), [...finalists].sort((a, b) => a - b), name);
      }
      // From the city on nobody is lost any more.
      assert.ok(!events.slice(events.indexOf(city)).some(e => e.type === 'out'), name);
    }
  }
});

test('A small group stays together until the finale', () => {
  for (const [count, winners] of [[2, 1], [3, 2], [4, 1], [8, 5]]) {
    for (let game = 0; game < 25; game++) {
      const { match, events } = play(count, { winners, lives: 1 + game % 3, length: ['short', 'normal', 'long'][game % 3] }, 6000 + game);
      assert.ok(count <= match.keep);
      assert.equal(events.filter(e => e.type === 'out').length, 0, `${count} players, ${winners} winners, game ${game}`);
    }
  }
});

test('At every moment the ranking lists everybody once, from the lowest up', () => {
  for (const [count, winners] of [[6, 1], [15, 3], [50, 5]]) {
    play(count, { winners, lives: 2, length: 'short' }, 70 + count, m => {
      if (m.phase === 'ready') return;
      const ranking = m.rank(), air = ranking.filter(p => p.state !== 'out' && p.state !== 'done');
      assert.equal(new Set(ranking.map(p => p.id)).size, count);
      for (let i = 1; i < air.length; i++) assert.ok(m.depth(air[i - 1]) >= m.depth(air[i]));
      assert.deepEqual(ranking.slice(0, m.landed.length), m.landed);
    });
  }
});

test('Nobody drops out in the first seconds', () => {
  for (const count of [6, 12, 40, 100]) {
    for (let game = 0; game < 12; game++) {
      play(count, { winners: 1, lives: 1, length: ['short', 'normal', 'long'][game % 3] }, 800 + game, m => {
        if (m.time < 4.5) assert.equal(m.gone.length, 0, `${count} players, game ${game}, ${m.time.toFixed(1)}s`);
      });
    }
  }
});

test('The opening shuffle puts every name in every place at the ramp equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) {
    const match = new SkyDive.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i));
    for (const p of match.players) seen[p.id * count + p.slot]++;
  }
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the match never looks at who somebody is', () => {
  for (const [count, winners, games] of [[6, 1, 60], [12, 3, 12], [40, 5, 3]]) {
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

test('The fall stays open: leading at half time settles little', () => {
  const matches = 120;
  let ahead = 0, late = 0, changes = 0;
  for (let i = 0; i < matches; i++) {
    let half = null;
    const lead = [];
    const { match } = play(8, { winners: 1, lives: 2, length: 'normal' }, 500 + i, m => {
      if (half === null && m.time >= m.T / 2) half = m.lead;
      lead.push(m.lead);
    });
    ahead += half === match.result[0].id;
    late += lead[lead.length - 1 - Math.round((3 + SkyDive.END) * 60)] === match.result[0].id;
    changes += match.swaps;
  }
  assert.ok(ahead / matches < .4, `half-time leader won ${ahead} of ${matches}`);
  assert.ok(late / matches < .75, `leader three seconds before the end won ${late} of ${matches}`);
  assert.ok(changes / matches > 10, `${changes / matches} lead changes per match`);
});
