// node --test scripts/test_balloon_survival.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../balloon-survival/index.html'), 'utf8');
const Flight = new Function(html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1] + '\nreturn Flight;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const match = new Flight.Match(Roster.labels(Array(count).fill('가')), options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 120) {
    match.step();
    wall += Flight.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events, wall };
}

test('One seed replays one flight, event for event', () => {
  for (const count of [2, 7, 25, 60]) {
    const once = () => {
      const { match, events } = play(count, { winners: 1, wind: 'normal' }, count);
      return JSON.stringify([events, match.result.map((p) => [p.id, p.x, p.y, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends in time with the right number still in the sky', () => {
  for (const count of [2, 3, 6, 25, 60]) {
    for (const winners of [1, 2, 3, 5].filter((n) => n < count)) {
      for (const wind of ['calm', 'normal', 'strong']) {
        const name = `${count} players, ${winners} winners, ${wind}`;
        const { match, events, wall } = play(count, { winners, wind }, winners * 7 + count);
        assert.equal(match.phase, 'done', name);
        assert.ok(wall < 64, `${name}: ${wall.toFixed(1)}s`);
        assert.equal(match.crowns.length, winners, name);
        assert.deepEqual(new Set(match.result.slice(0, winners).map((p) => p.id)), new Set(match.crowns), name);
        assert.ok(match.crowns.every((id) => match.byId[id].gap > 0), name);
        assert.equal(new Set(match.result.map((p) => p.id)).size, count, name);
        assert.ok(match.players.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)), name);
        // Whoever touches the roofs first is last; nobody is placed twice.
        const places = events.filter((e) => e.type === 'out').map((e) => e.place);
        assert.deepEqual(places, Array.from({ length: count - winners }, (_, i) => count - i), name);
      }
    }
  }
});

test('The last six go down one at a time, and nobody at the very start', () => {
  for (let game = 0; game < 120; game++) {
    const count = [6, 12, 40][game % 3], outs = [];
    play(count, { winners: 1 + (game % 2), wind: ['calm', 'normal', 'strong'][game % 3] }, 700 + game, (m) => {
      for (const p of m.gone.slice(outs.length)) outs.push({ time: m.time, left: count - outs.length, T: m.T });
    });
    assert.ok(outs[0].time > outs[0].T * 0.2, `game ${game}: first out at ${outs[0].time}`);
    outs.forEach((o, i) => { if (i && o.left < 6) assert.ok(o.time - outs[i - 1].time > 1, `game ${game}: two at once with ${o.left} left`); });
  }
});

test('The opening shuffle puts every name in every slot equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) for (const p of new Flight.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i)).players) seen[p.id * count + p.slot]++;
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the flight never looks at who somebody is', () => {
  for (const [count, winners, games] of [[6, 1, 40], [12, 3, 12], [40, 5, 4]]) {
    // Same flight, but the draws used by the shuffle (the first n - 1) come from another stream.
    const bySlot = (game, other) => {
      const main = stream(game), swap = stream(other + game);
      let n = 0;
      const random = () => { const value = main(), instead = swap(); return n++ < count - 1 ? instead : value; };
      const { match, events } = play(count, { winners, wind: 'normal' }, 0, null, random);
      const slot = (id) => (id >= 0 ? match.byId[id].slot : id);
      const log = events.map(({ id, by, on, stray, from, ids, ...rest }) => ({ ...rest, id: slot(id), by: slot(by ?? -1), on: slot(on ?? -1), stray: slot(stray ?? -1), from: slot(from ?? -1), ids: ids?.map(slot) }));
      return { seating: match.players.map((p) => p.id).join(), log: JSON.stringify([log, match.result.map((p) => p.slot)]) };
    };
    let moved = 0;
    for (let game = 0; game < games; game++) {
      const a = bySlot(game, 1000), b = bySlot(game, 2000);
      moved += a.seating !== b.seating;
      assert.equal(a.log, b.log);
    }
    assert.ok(moved > games * 0.9);
  }
});

test('Everybody wins equally often', () => {
  const count = 6, matches = 1200, wins = Array(count).fill(0);
  for (let i = 0; i < matches; i++) wins[play(count, { winners: 1, wind: 'strong' }, 9000 + i).match.result[0].id]++;
  const mean = matches / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with five degrees of freedom.
  assert.ok(chi < 20.52, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('The flight stays open: flying highest decides nothing', () => {
  const matches = 240;
  let half = 0, last = 0, changes = 0;
  for (let i = 0; i < matches; i++) {
    let leader = null, start = null;
    const { match } = play(6, { winners: 1, wind: 'normal' }, 500 + i, (m) => {
      if (leader === null && m.time >= 19) leader = m.leader;
      if (start === null && m.phase === 'final') start = m.top().id;
    });
    half += leader === match.result[0].id;
    last += start === match.result[0].id;
    changes += match.swaps;
  }
  assert.ok(half / matches < 0.37, `half-time leader won ${half} of ${matches}`);
  assert.ok(last / matches < 0.5, `highest at the last descent won ${last} of ${matches}`);
  assert.ok(changes / matches > 8, `${changes / matches} new leaders per flight`);
});
