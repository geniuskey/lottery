// node --test scripts/test_claw_machine.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../claw-machine/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const ClawMachine = new Function(source + '\nreturn ClawMachine;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const match = new ClawMachine.Match(Roster.labels(Array(count).fill('가')), options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 150) {
    match.step();
    wall += ClawMachine.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events, wall };
}

test('The simulation takes chance and time from nowhere else', () => {
  assert.doesNotMatch(source, /Math\.random|Date|performance/);
});

test('One seed replays one match, event for event', () => {
  for (const count of [2, 7, 40, 100]) {
    const once = () => {
      const { match, events } = play(count, { gold: 1, grip: 'normal' }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.x, p.y, p.best, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends with exactly the requested winners and ranks everybody', () => {
  for (const count of [2, 3, 6, 10, 36, 100]) {
    for (const gold of [1, 2, 3, 4, 5].filter(n => n < count)) {
      for (const grip of ['weak', 'normal', 'strong']) {
        const name = `${count} dolls, ${gold} winners, ${grip}`;
        const { match, events, wall } = play(count, { gold, grip }, gold * 7 + grip.length, m => {
          assert.ok(m.players.every(p => Number.isFinite(p.x + p.y + p.a + p.vx + p.vy)), name);
          assert.equal(new Set(m.hang).size, m.hang.length, name);
        });
        assert.equal(match.phase, 'done', name);
        assert.ok(wall > 20 && wall < 64, `${name}: ${wall.toFixed(1)}s`);
        const wins = events.filter(e => e.type === 'win').map(e => e.id);
        assert.equal(new Set(wins).size, gold, name);
        // Prizes in the order they fell, then by the distance to the hole.
        assert.deepEqual(match.result.slice(0, gold).map(p => p.id), wins, name);
        assert.deepEqual(match.result.map(p => p.rank), Array.from({ length: count }, (_, i) => i + 1), name);
        assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
        const rest = match.result.slice(gold).map(p => p.best);
        assert.deepEqual(rest, [...rest].sort((a, b) => a - b), name);
        // Nobody wins twice, nobody comes back from the storeroom, and one prize is left for the last claw.
        assert.ok(events.filter(e => e.type === 'out').every(e => !wins.includes(e.id)), name);
        assert.ok(events.findLast(e => e.type === 'win').final, name);
      }
    }
  }
});

test('With one winner a match takes between 20 and 60 seconds', () => {
  for (const [count, games] of [[2, 60], [6, 60], [10, 40], [36, 12], [100, 5]]) {
    for (let i = 0; i < games; i++) {
      const { wall } = play(count, { gold: 1, grip: 'normal' }, 700 + i);
      assert.ok(wall > 20 && wall < 60, `${count} dolls, game ${i}: ${wall.toFixed(1)}s`);
    }
  }
});

test('The opening shuffle puts every name in every slot equally often', () => {
  const count = 5, deals = 6000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) for (const p of new ClawMachine.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i)).players) seen[p.id * count + p.slot]++;
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the match never looks at who somebody is', () => {
  for (const [count, gold, games] of [[6, 1, 40], [12, 3, 10], [40, 5, 3]]) {
    // Same match, but the draws used by the shuffle (the first n - 1) come from another stream.
    const bySlot = (game, other) => {
      const main = stream(game), swap = stream(other + game);
      let n = 0;
      const random = () => {
        const value = main(), instead = swap();
        return n++ < count - 1 ? instead : value;
      };
      const { match, events } = play(count, { gold, grip: 'normal' }, 0, null, random);
      const slot = id => id >= 0 ? match.byId[id].slot : -1;
      return { seating: match.players.map(p => p.id).join(), log: JSON.stringify([events.map(e => ({ ...e, id: slot(e.id), by: slot(e.by ?? -1) })), match.result.map(p => p.slot)]) };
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
  const count = 5, matches = 1000, wins = Array(count).fill(0);
  for (let i = 0; i < matches; i++) wins[play(count, { gold: 1, grip: 'strong' }, 9000 + i).match.result[0].id]++;
  const mean = matches / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with four degrees of freedom.
  assert.ok(chi < 18.47, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('The last grab stays open: whoever is caught first by the golden claw often loses', () => {
  const matches = 150;
  let kept = 0, near = 0;
  for (let i = 0; i < matches; i++) {
    const { match, events } = play(8, { gold: 1, grip: 'normal' }, 500 + i);
    const last = events.findLastIndex(e => e.type === 'scene');
    kept += events.slice(last).find(e => e.type === 'grab').id === match.result[0].id;
    // Somebody else touched the rim or hung on the claw before the prize fell.
    near += match.result.slice(1).filter(p => p.best < 3).length;
  }
  assert.ok(kept / matches < .45, `${kept} of ${matches}`);
  assert.ok(near / matches > 1, `${near / matches} near misses per match`);
});
