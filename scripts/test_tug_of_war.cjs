// node --test scripts/test_tug_of_war.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../tug-of-war/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const Tug = new Function(source + '\nreturn Tug;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const labels = Roster.labels(Array(count).fill('가'));
  const match = new Tug.Match(labels, options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 150) {
    match.step();
    wall += Tug.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events, wall };
}

test('The simulation uses no randomness and no clock of its own', () => {
  assert.doesNotMatch(source, /Math\.random|Date|performance|setTimeout|document|window/);
});

test('One seed replays one match, event for event', () => {
  for (const count of [2, 7, 40, 100]) {
    const once = () => {
      const { match, events } = play(count, { winners: 1, length: 'short' }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.x, p.z, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Halves go on, quarters from a crowd, never fewer than the winners', () => {
  const pools = (count, winners) => Tug.plan(count, winners).map(r => r.from + '-' + r.to).join(' ');
  assert.equal(pools(100, 1), '100-25 25-7 7-4 4-2 2-1');
  assert.equal(pools(10, 1), '10-5 5-3 3-2 2-1');
  assert.equal(pools(6, 5), '6-5');
  for (let count = 2; count <= 100; count++) for (let winners = 1; winners <= Math.min(5, count - 1); winners++) {
    const rounds = Tug.plan(count, winners);
    assert.equal(rounds.at(-1).to, winners);
    assert.ok(rounds.length <= 5 && rounds.every(r => r.to < r.from));
  }
});

test('Every setting ends with exactly the requested winners and a complete ranking', () => {
  for (const count of [2, 3, 4, 5, 6, 7, 10, 16, 17, 20, 36, 65, 99, 100]) {
    for (const winners of [1, 2, 3, 4, 5].filter(n => n < count)) {
      for (const length of ['short', 'normal', 'long']) for (let game = 0; game < 2; game++) {
        const name = `${count} players, ${winners} winners, ${length}, ${game}`;
        const { match, events, wall } = play(count, { winners, length }, count * 31 + winners * 7 + game, m => {
          // Both sides always pull with equally many, a helper included.
          if (m.phase === 'pull') assert.equal(m.team(-1).length, m.team(1).length, name);
          for (const p of m.line) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z), name);
        });
        assert.equal(match.phase, 'done', name);
        assert.ok(wall > 16 && wall < 78, `${name}: ${wall.toFixed(1)}s`);
        assert.deepEqual(match.result.map(p => p.place), Array.from({ length: count }, (_, i) => i + 1), name);
        assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
        const win = events.filter(e => e.type === 'win');
        assert.equal(win.length, 1, name);
        assert.deepEqual(win[0].ids, match.result.slice(0, winners).map(p => p.id), name);
        // Whoever fell first is last; nobody is placed twice.
        assert.deepEqual(events.filter(e => e.type === 'out').map(e => e.place), Array.from({ length: count - winners }, (_, i) => count - i), name);
        // Winners stand on dry ground.
        assert.ok(match.result.slice(0, winners).every(p => p.state !== 'pit'), name);
      }
    }
  }
});

test('At the default length a match takes 20 to 62 seconds', () => {
  for (const count of [2, 6, 10, 36, 65, 100]) {
    let sum = 0;
    for (let game = 0; game < 25; game++) {
      const { wall } = play(count, { winners: 1, length: 'normal' }, 700 + game);
      sum += wall;
      assert.ok(wall > 20 && wall < 62, `${count} players: ${wall.toFixed(1)}s`);
    }
    assert.ok(sum / 25 < 58, `${count} players: ${(sum / 25).toFixed(1)}s on average`);
  }
});

test('Everything that turns a pull around is announced first', () => {
  const seen = new Set();
  for (let game = 0; game < 40; game++) {
    let open = null;
    for (const e of play(10, { winners: 1, length: 'long' }, 60 + game).events) {
      if (e.type === 'alert') open = e;
      if (e.type === 'act') { assert.ok(open && open.kind === e.kind && open.side === e.side && open.id === e.id); seen.add(e.kind); }
    }
  }
  assert.deepEqual([...seen].sort(), ['cramp', 'elephant', 'fire', 'granny', 'shoe', 'sneeze']);
});

test('The opening shuffle puts every name in every slot equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) for (const p of new Tug.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i)).players) seen[p.id * count + p.slot]++;
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the match never looks at who somebody is', () => {
  for (const [count, winners, games] of [[6, 1, 40], [13, 3, 12], [40, 5, 4]]) {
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
      const log = events.map(({ id, ids, ...rest }) => ({ ...rest, id: slot(id ?? -1), ids: ids?.map(slot) }));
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
  // Odd numbers, spare places and crowds with a second pit: the cases with special rules.
  for (const [count, winners, matches] of [[5, 1, 1500], [7, 3, 900], [21, 2, 700]]) {
    const wins = Array(count).fill(0);
    for (let i = 0; i < matches; i++) for (const p of play(count, { winners, length: 'short' }, 9000 + i).match.result.slice(0, winners)) wins[p.id]++;
    const mean = matches * winners / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
    // Above the 99.9th percentile of chi-square with count - 1 degrees of freedom.
    assert.ok(chi < { 5: 18.47, 7: 22.46, 21: 45.31 }[count], `${count}: ${wins.join(' ')} chi2=${chi.toFixed(2)}`);
  }
});

test('The final stays open until the end', () => {
  const matches = 300;
  let half = 0, last = 0, holds = 0;
  for (let i = 0; i < matches; i++) {
    let middle = 0, late = 0;
    const { match, events } = play(2, { winners: 1, length: 'normal' }, 500 + i, m => {
      if (m.phase !== 'pull') return;
      if (m.t < m.T / 2) middle = Math.sign(m.q);
      if (m.t < m.T) late = Math.sign(m.q);
    });
    half += middle === -match.loser;
    last += late === -match.loser;
    holds += events.some(e => e.type === 'hold');
  }
  assert.ok(half / matches < .68, `whoever led at half time won ${half} of ${matches}`);
  assert.ok(last / matches < .75, `whoever led before the last heave won ${last} of ${matches}`);
  assert.ok(holds / matches > .7, `${holds} of ${matches} matches had an escape at the edge`);
});
