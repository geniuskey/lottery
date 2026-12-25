// node --test scripts/test_chestnut_survival.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../chestnut-survival/index.html'), 'utf8');
const Grove = new Function(html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1] + '\nreturn Grove;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const match = new Grove.Match(Roster.labels(Array(count).fill('가')), options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 120) {
    match.step();
    wall += Grove.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events, wall };
}

test('One seed replays one match, event for event', () => {
  for (const count of [2, 7, 25, 60]) {
    const once = () => {
      const { match, events } = play(count, { winners: 1 }, count);
      return JSON.stringify([events, match.result.map((p) => [p.id, p.x, p.z, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends in time with the right number alive', () => {
  for (const count of [2, 3, 6, 25, 60]) {
    for (const winners of [1, 2, 3, 5].filter((n) => n < count)) {
      for (const round of [0, 1, 2]) {
        const name = `${count} players, ${winners} winners, round ${round}`;
        const { match, events, wall } = play(count, { winners }, round * 100 + winners * 7 + count);
        assert.equal(match.phase, 'done', name);
        assert.ok(wall < 64, `${name}: ${wall.toFixed(1)}s`);
        assert.equal(match.crowns.length, winners, name);
        assert.deepEqual(new Set(match.result.slice(0, winners).map((p) => p.id)), new Set(match.crowns), name);
        assert.ok(match.crowns.every((id) => match.byId[id].hole >= 0), name);
        assert.equal(new Set(match.result.map((p) => p.id)).size, count, name);
        assert.ok(match.players.every((p) => Number.isFinite(p.x) && Number.isFinite(p.z)), name);
        // Whoever is out first is last; nobody is placed twice.
        const places = events.filter((e) => e.type === 'out').map((e) => e.place);
        assert.deepEqual(places, Array.from({ length: count - winners }, (_, i) => count - i), name);
      }
    }
  }
});

test('The last six leave one at a time, and nobody at the very start', () => {
  for (let game = 0; game < 120; game++) {
    const count = [6, 12, 40][game % 3], outs = [];
    play(count, { winners: 1 + (game % 2) }, 700 + game, (m) => {
      for (const p of m.gone.slice(outs.length)) outs.push({ time: m.time, left: count - outs.length, from: m.calm });
    });
    assert.ok(outs[0].time > outs[0].from, `game ${game}: first out at ${outs[0].time}`);
    outs.forEach((o, i) => { if (i && o.left < 6) assert.ok(o.time - outs[i - 1].time > 1, `game ${game}: two at once with ${o.left} left`); });
  }
});

test('The opening shuffle puts every name in every slot equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) for (const p of new Grove.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i)).players) seen[p.id * count + p.slot]++;
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the forest never looks at who somebody is', () => {
  for (const [count, winners, games] of [[6, 1, 40], [12, 3, 12], [40, 5, 4]]) {
    // Same match, but the draws used by the shuffle (the first n - 1) come from another stream.
    const bySlot = (game, other) => {
      const main = stream(game), swap = stream(other + game);
      let n = 0;
      const random = () => { const value = main(), instead = swap(); return n++ < count - 1 ? instead : value; };
      const { match, events } = play(count, { winners }, 0, null, random);
      const slot = (id) => (id >= 0 ? match.byId[id].slot : id);
      const log = events.map(({ id, by, on, rival, hit, ...rest }) => ({ ...rest, id: slot(id), by: slot(by ?? -1), on: slot(on ?? -1), rival: slot(rival ?? -1), hit: slot(hit ?? -1) }));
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
  for (let i = 0; i < matches; i++) wins[play(count, { winners: 1 }, 9000 + i).match.result[0].id]++;
  const mean = matches / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with five degrees of freedom.
  assert.ok(chi < 20.52, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('The match stays open until the giant bur lands', () => {
  const matches = 400;
  let caps = 0, capWins = 0, first = 0, late = 0;
  for (let i = 0; i < matches; i++) {
    let half = null, early = -1, last = -1;
    const { match } = play(6, { winners: 1 }, 500 + i, (m) => {
      if (half === null && m.time >= 19) half = m.up().filter((p) => p.cap).map((p) => p.id);
      if (m.phase !== 'final' || m.alive !== 2 || m.log.over) return;
      if (early < 0) early = m.log.taken[0];
      if (m.log.L - m.log.t > 1.2) last = m.log.taken[0];
    });
    caps += half.length;
    capWins += half.includes(match.crowns[0]);
    first += early === match.crowns[0];
    late += last === match.crowns[0];
  }
  assert.ok(capWins / caps < 0.4, `${capWins} of ${caps} hats at half time won`);
  assert.ok(first / matches > 0.38 && first / matches < 0.62, `first one in the last hole won ${first} of ${matches}`);
  assert.ok(late / matches > 0.35 && late / matches < 0.7, `inside just before the end won ${late} of ${matches}`);
});
