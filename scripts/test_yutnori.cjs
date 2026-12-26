// node --test scripts/test_yutnori.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../yutnori/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const Yut = new Function(source + '\nreturn Yut;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const match = new Yut.Match(Roster.labels(Array(count).fill('가')), options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 150) {
    match.step();
    wall += Yut.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events, wall };
}

test('The rules have no clock and no dice of their own', () => {
  assert.doesNotMatch(source, /Math\.random|Date|performance|document|window/);
});

test('The board has 29 stations and the usual short cuts', () => {
  assert.equal(Yut.SPOT.length, 29);
  assert.equal(Yut.LEFT[Yut.MAT], 20);
  assert.deepEqual([5, 10, 15, Yut.ROOM, Yut.GATE].map(node => Yut.LEFT[node]), [11, 6, 5, 3, 0]);
  assert.deepEqual(Yut.walk(Yut.MAT, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(Yut.walk(4, 3), [5, 6, 7], 'passing a corner stays outside');
  assert.deepEqual(Yut.walk(5, 5), [20, 21, 22, 23, 24], 'through the room without stopping');
  assert.deepEqual(Yut.walk(10, 5), [25, 26, 22, 27, 28]);
  assert.deepEqual(Yut.walk(Yut.ROOM, 5), [27, 28, 0, Yut.HOME], 'one step past the gate is home');
  assert.deepEqual(Yut.walk(18, 3, false), [19, 18, 17], 'a closed gate turns pieces back');
});

test('The sticks fall as often as the help text says', () => {
  const match = new Yut.Match(['a', 'b'], { back: true }, stream(1)), throws = 60000, seen = {};
  for (let i = 0; i < throws; i++) { const { v, flat } = match.roll(); seen[v] = (seen[v] || 0) + 1; assert.equal(flat.length, 4); }
  const share = { '-1': .0384, 1: .1152, 2: .3456, 3: .3456, 4: .1296, 5: .0256 };
  for (const [v, p] of Object.entries(share)) assert.ok(Math.abs(seen[v] / throws - p) < .008, `${v}: ${seen[v] / throws}`);
  match.back = false;
  for (let i = 0; i < 3000; i++) assert.ok(match.roll().v > 0, 'no step back when it is switched off');
});

test('One seed replays one match, event for event', () => {
  for (const count of [2, 7, 40, 100]) {
    const once = () => {
      const { match, events } = play(count, { win: 1, back: true }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.best, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends with exactly the winners asked for and a complete ranking', () => {
  for (const count of [2, 3, 6, 10, 36, 100]) for (const win of [1, 2, 3, 4, 5].filter(n => n < count)) for (const back of [true, false]) for (const pace of [1, 1.3]) for (let game = 0; game < 4; game++) {
    const name = `${count} players, ${win} winners, back ${back}, pace ${pace}, game ${game}`;
    const { match, events, wall } = play(count, { win, back, pace }, game * 97 + win * 7 + count, m => {
      for (const g of m.groups) if (!Number.isFinite(g.x + g.y + g.z)) assert.fail(name);
      if (m.winners.length > win) assert.fail(name);
    });
    assert.equal(match.phase, 'done', name);
    assert.ok(wall > 20 && wall < 65, `${name}: ${wall.toFixed(1)}s`);
    assert.equal(match.winners.length, win, name);
    assert.deepEqual(events.filter(e => e.type === 'home').map(e => e.id), match.result.slice(0, win).map(p => p.id), name);
    assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
    assert.deepEqual(match.result.map(p => p.rank), Array.from({ length: count }, (_, i) => i + 1), name);
    if (!back) assert.ok(match.players.every(p => !p.stats.back), name);
    // The gate stays shut until the palace.
    const open = events.findIndex(e => e.type === 'open');
    assert.ok(open > 0 && events.findIndex(e => e.type === 'home') > open, name);
  }
});

test('Matches mostly take 30 to 60 seconds', () => {
  for (const count of [2, 10, 100]) {
    const walls = Array.from({ length: 60 }, (_, i) => play(count, { win: 1 }, 700 + i).wall).sort((a, b) => a - b);
    assert.ok(walls[6] > 25 && walls[30] > 35 && walls[30] < 52 && walls[56] < 60, walls.map(w => w.toFixed(0)).join(' '));
  }
});

test('Asking for as many winners as people leaves one without a prize', () => {
  assert.equal(new Yut.Match(['a', 'b', 'c'], { win: 5 }, stream(3)).win, 2);
});

test('A station never holds two pieces at rest, and nobody gets lost', () => {
  for (const count of [6, 40]) for (let game = 0; game < 25; game++) play(count, { win: 1 }, 50 + game, m => {
    if (m.phase !== 'call' && m.phase !== 'fly') return;
    const at = m.groups.filter(g => g.node !== Yut.MAT).map(g => g.node);
    assert.equal(new Set(at).size, at.length);
    assert.equal(m.groups.reduce((sum, g) => sum + g.members.length, 0), count);
  });
});

test('The opening shuffle puts every name in every slot equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) for (const p of new Yut.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i)).players) seen[p.id * count + p.slot]++;
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the match never looks at who somebody is', () => {
  for (const [count, win, games] of [[6, 1, 40], [12, 3, 10], [40, 5, 3]]) {
    let moved = 0;
    for (let game = 0; game < games; game++) {
      // Same match, but the draws used by the shuffle (the first n - 1) come from another stream.
      const bySlot = other => {
        const main = stream(game), swap = stream(other + game);
        let n = 0;
        const { match, events } = play(count, { win }, 0, null, () => { const value = main(), instead = swap(); return n++ < count - 1 ? instead : value; });
        const slot = id => id >= 0 ? match.byId[id].slot : id, people = new Set(['id', 'on', 'other']), lists = new Set(['ids', 'lost', 'safe', 'under']);
        const log = JSON.stringify(events, (key, value) => people.has(key) && Number.isInteger(value) ? slot(value) : lists.has(key) ? value.map(slot) : value);
        return { seating: match.players.map(p => p.id).join(), log: log + match.result.map(p => p.slot) };
      };
      const a = bySlot(1000), b = bySlot(2000);
      moved += a.seating !== b.seating;
      assert.equal(a.log, b.log);
    }
    assert.ok(moved > games * .9);
  }
});

test('Everybody wins equally often', () => {
  for (const [count, win, matches, limit] of [[5, 1, 2500, 18.47], [3, 2, 1200, 13.82]]) {
    const wins = Array(count).fill(0);
    for (let i = 0; i < matches; i++) for (const p of play(count, { win }, 9000 + i).match.winners) wins[p.id]++;
    // Limits are the 99.9th percentiles for four and two degrees of freedom.
    const mean = matches * win / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
    assert.ok(chi < limit, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
  }
});

test('The match stays open: leading when the gate opens decides little', () => {
  let held = 0, turns = 0;
  const matches = 200;
  for (let i = 0; i < matches; i++) {
    let leader = null;
    const { match, events } = play(8, { win: 1 }, 500 + i, m => { if (m.open && leader === null) leader = m.leader; });
    held += leader === match.result[0].id;
    turns += events.filter(e => e.type === 'lead').length;
  }
  assert.ok(held / matches < .55, `the leader at the gate won ${held} of ${matches}`);
  assert.ok(turns / matches > 5, `${turns / matches} leaders per match`);
});
