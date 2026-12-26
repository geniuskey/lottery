// node --test scripts/test_duck_race.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../duck-race/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const DuckRace = new Function(source + '\nreturn DuckRace;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const match = new DuckRace.Match(Roster.labels(Array(count).fill('가')), options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 150) {
    match.step();
    wall += DuckRace.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events, wall };
}

const chiSquare = (seen, mean) => seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);

test('One seed replays one match, event for event', () => {
  for (const count of [2, 7, 40, 100]) {
    const once = () => {
      const { match, events } = play(count, { winners: 1, length: 'normal' }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.x, p.y, p.z, p.cross, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends with exactly the requested winners and everybody ranked once', () => {
  for (const count of [2, 3, 6, 11, 36, 100]) {
    for (const winners of [1, 2, 3, 5, 10].filter(n => n < count)) {
      for (const length of ['short', 'normal', 'long']) {
        const name = `${count} ducks, ${winners} winners, ${length}`;
        const finite = m => m.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
        let sound = true, tick = 0;
        const { match, events, wall } = play(count, { winners, length }, winners * 7 + count, m => { if (tick++ % 20 === 0) sound &&= finite(m); });
        assert.equal(match.phase, 'done', name);
        assert.ok(sound && finite(match), name);
        assert.ok(wall > 25 && wall < 62, `${name}: ${wall.toFixed(1)}s`);
        assert.equal(match.champions.length, winners, name);
        // The photo shows the winners that the final table names, in the order of the finish line.
        assert.deepEqual(match.result.slice(0, winners).map(p => p.id), match.champions.map(p => p.id), name);
        assert.ok(match.champions.every((p, i) => p.cross && (!i || p.cross >= match.champions[i - 1].cross)), name);
        assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
        assert.deepEqual(match.result.map(p => p.rank), Array.from({ length: count }, (_, i) => i + 1), name);
        // Every place gets its scene. Only the short river has no beaver, as the help says.
        const scenes = new Set(events.filter(e => e.type === 'alert').map(e => e.what));
        for (const what of ['whirl', 'hippo', 'falls', 'boat', 'mother']) assert.ok(scenes.has(what), `${name}: ${what}`);
        assert.equal(scenes.has('beaver'), length !== 'short', name);
      }
    }
  }
});

test('The opening shuffle puts every name in every slot equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) {
    for (const p of new DuckRace.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i)).players) seen[p.id * count + p.slot]++;
  }
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  const chi = chiSquare(seen, deals / count);
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the match never looks at who somebody is', () => {
  for (const [count, winners, games] of [[6, 1, 40], [12, 3, 12], [40, 5, 3]]) {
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
      const names = new Set(['id', 'by', 'on', 'from']);
      const log = events.map(e => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, names.has(k) ? slot(v) : v])));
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
  const count = 5, matches = 1200, wins = Array(count).fill(0);
  for (let i = 0; i < matches; i++) wins[play(count, { winners: 1, length: 'short' }, 9000 + i).match.result[0].id]++;
  // 99.9th percentile of chi-square with four degrees of freedom.
  const chi = chiSquare(wins, matches / count);
  assert.ok(chi < 18.47, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('The race stays open to the harbour and ends close', () => {
  const matches = 120, gaps = [];
  let half = 0, changes = 0;
  for (let i = 0; i < matches; i++) {
    let leader = null;
    const { match } = play(8, { winners: 1, length: 'normal' }, 500 + i, m => {
      if (leader === null && m.front.x > m.course.goal / 2) leader = m.front.id;
    });
    half += leader === match.result[0].id;
    changes += match.leads;
    gaps.push(match.result[1].cross ? match.result[1].cross - match.result[0].cross : 9);
  }
  gaps.sort((a, b) => a - b);
  assert.ok(half / matches < .35, `half-way leader won ${half} of ${matches}`);
  assert.ok(changes / matches > 8, `${changes / matches} leaders per race`);
  assert.ok(gaps[matches >> 1] < .2 && gaps[Math.floor(matches * .9)] < .6, `gaps: ${gaps[matches >> 1].toFixed(3)} median, ${gaps[Math.floor(matches * .9)].toFixed(3)} at 90%`);
});
