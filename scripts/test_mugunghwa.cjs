// node --test scripts/test_mugunghwa.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../mugunghwa/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const Mugunghwa = new Function(source + '\nreturn Mugunghwa;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const match = new Mugunghwa.Match(Roster.labels(Array(count).fill('가')), options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 120) {
    match.step();
    wall += Mugunghwa.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events, wall };
}

test('The simulation draws every random number from its stream', () => {
  assert.doesNotMatch(source.replace('random = Math.random', ''), /Math\.random|Date|performance|document|window/);
});

test('One seed replays one match, event for event', () => {
  for (const count of [2, 7, 40, 100]) {
    const once = () => {
      const { match, events } = play(count, { winners: 1 }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.x, p.d, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends in time, with exactly the winners asked for and everybody ranked once', () => {
  for (const count of [2, 3, 4, 6, 10, 36, 100]) {
    for (const winners of [1, 2, 3, 5].filter(n => n < count)) {
      for (const temper of ['calm', 'normal', 'grumpy']) for (const course of ['short', 'long']) for (let game = 0; game < (count > 40 ? 1 : 4); game++) {
        const name = `${count} players, ${winners} winners, ${temper}, ${course}, game ${game}`;
        const { match, events, wall } = play(count, { winners, temper, course }, game * 31 + winners, m => {
          for (const p of m.players) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.d) && Number.isFinite(p.y), name);
        });
        assert.equal(match.phase, 'done', name);
        assert.ok(wall > 25 && wall < 62, `${name}: ${wall.toFixed(1)}s`);
        const touched = events.filter(e => e.type === 'touch').map(e => e.id);
        assert.equal(touched.length, winners, name);
        assert.deepEqual(match.result.slice(0, winners).map(p => p.id), touched, name);
        assert.ok(match.result.every((p, i) => (p.state === 'safe') === (i < winners)), name);
        assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
        assert.deepEqual(match.result.map(p => p.rank), Array.from({ length: count }, (_, i) => i + 1), name);
        // Whoever is carried off first is last, and keeps the place that was announced.
        for (const e of events) if (e.type === 'out') assert.equal(match.byId[e.id].rank, e.place, name);
        assert.equal(match.places.length, course === 'short' ? 3 : 4);
      }
    }
  }
});

test('More winners than participants are cut back', () => {
  const { match } = play(3, { winners: 5 }, 1);
  assert.equal(match.safe.length, 2);
  assert.equal(match.result.length, 3);
});

test('The opening shuffle puts every name in every slot equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) for (const p of new Mugunghwa.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i)).players) seen[p.id * count + p.slot]++;
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the match never looks at who somebody is', () => {
  for (const [count, winners, games] of [[2, 1, 15], [6, 1, 25], [12, 3, 10], [60, 5, 2]]) {
    // Same match, but the draws used by the shuffle (the first n - 1) come from another stream.
    const bySlot = (game, other) => {
      const main = stream(game), swap = stream(other + game);
      let n = 0;
      const random = () => { const value = main(), instead = swap(); return n++ < count - 1 ? instead : value; };
      const { match, events } = play(count, { winners }, 0, null, random);
      const slot = id => id >= 0 ? match.byId[id].slot : id;
      const log = events.map(({ id, ids, ...rest }) => ({ ...rest, id: slot(id), ids: ids?.map(slot) }));
      return { seating: match.players.map(p => p.id).join(), log: JSON.stringify([log, match.result.map(p => p.slot)]) };
    };
    let moved = 0;
    for (let game = 0; game < games; game++) {
      const a = bySlot(game, 1000), b = bySlot(game, 2000);
      moved += a.seating !== b.seating;
      assert.equal(a.log, b.log);
    }
    assert.ok(moved > games * .2);
  }
});

test('Everybody wins equally often', () => {
  const count = 5, matches = 1500, wins = Array(count).fill(0);
  for (let i = 0; i < matches; i++) wins[play(count, { winners: 1, course: i % 2 ? 'short' : 'long' }, 9000 + i).match.result[0].id]++;
  const mean = matches / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with four degrees of freedom.
  assert.ok(chi < 18.47, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('The end stays open: being first at the last gate settles little', () => {
  const matches = 300;
  let kept = 0, freed = 0;
  for (let i = 0; i < matches; i++) {
    let first = null;
    const { match } = play(10, { winners: 1 }, 500 + i, m => { if (first === null && m.phase === 'dash') first = m.rank()[0].id; });
    kept += first === match.result[0].id;
    freed += match.result[0].stats.freed > 0;
  }
  assert.ok(kept / matches < .5, `the one in front won ${kept} of ${matches}`);
  assert.ok(freed > 10, `${freed} winners had been caught before`);
});

test('At most all but one are held at a time, and nobody is caught twice at once', () => {
  for (const count of [2, 3, 6, 30]) for (let game = 0; game < 20; game++) {
    const { match } = play(count, { winners: 1, temper: 'grumpy' }, 700 + game, m => {
      assert.ok(m.players.some(p => p.state === 'free' || p.state === 'safe'));
      assert.equal(new Set(m.chain).size, m.chain.length);
      assert.equal(m.players.filter(p => p.state === 'held').length, m.chain.length);
    });
    assert.equal(match.safe.length, 1);
  }
});
