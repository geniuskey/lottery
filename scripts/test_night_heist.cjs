// node --test scripts/test_night_heist.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../night-heist/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const NightHeist = new Function(source + '\nreturn NightHeist;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const labels = Roster.labels(Array(count).fill('가'));
  const match = new NightHeist.Match(labels, options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 150) {
    match.step();
    wall += NightHeist.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events, wall };
}

test('One seed replays one match, event for event', () => {
  for (const count of [2, 7, 40, 100]) {
    const once = () => {
      const { match, events } = play(count, { winners: 1, lives: 2, length: 'short' }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.x, p.y, p.value, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends with a complete and honest ranking', () => {
  for (const count of [2, 3, 6, 30, 100]) {
    for (const winners of [1, 2, 3, 5].filter(n => n < count)) {
      for (const [lives, length] of [[1, 'short'], [2, 'normal'], [3, 'long']]) {
        const name = `${count} players, ${winners} winners, ${lives} lives, ${length}`;
        const { match, events, wall } = play(count, { winners, lives, length }, winners * 7 + lives);
        assert.equal(match.phase, 'done', name);
        assert.ok(wall < 70, `${name}: ${wall.toFixed(1)}s`);
        assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
        assert.deepEqual(match.result.map(p => p.rank), Array.from({ length: count }, (_, i) => i + 1), name);
        assert.ok(match.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.value)), name);
        assert.deepEqual(events.filter(e => e.type === 'win').map(e => e.ids), [match.result.slice(0, winners).map(p => p.id)], name);
        // The car has a seat for every winner and three more. Those who sit in it are ranked by what their loot is worth.
        const seats = Math.min(count, winners + 3), aboard = match.result.slice(0, seats);
        assert.ok(aboard.every((p, i) => p.cards && p.state !== 'out' && (!i || aboard[i - 1].value >= p.value)), name);
        // Whoever was caught first is last; nobody is placed twice, and nobody is caught once all fit into the car.
        const out = events.filter(e => e.type === 'out');
        assert.deepEqual(out.map(e => e.place), Array.from({ length: count - seats }, (_, i) => count - i), name);
        assert.deepEqual(match.result.slice(seats).map(p => p.id), out.map(e => e.id).reverse(), name);
      }
    }
  }
});

test('Nobody is sent home in the first five seconds', () => {
  // One chance only and a big crowd: this is where guards could be too quick.
  for (let game = 0; game < 150; game++) {
    const match = new NightHeist.Match(Roster.labels(Array(60).fill('가')), { winners: 1, lives: 1, length: 'short' }, stream(700 + game));
    while (match.time < 5) {
      match.step();
      match.events = [];
    }
    assert.equal(match.crew, 60, `game ${game}`);
  }
});

test('The opening shuffle puts every name in every slot equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) {
    const match = new NightHeist.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i));
    for (const p of match.players) seen[p.id * count + p.slot]++;
  }
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the match never looks at who somebody is', () => {
  for (const [count, winners, games] of [[6, 1, 60], [12, 3, 24], [40, 5, 6]]) {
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
      // `from` names somebody when the lead changes, and is an amount everywhere else.
      const log = events.map(e => ({ ...e, id: slot(e.id), by: slot(e.by ?? -1), from: e.type === 'lead' ? slot(e.from) : e.from, ids: e.ids?.map(slot) }));
      return { seating: match.players.map(p => p.id).join(), log: JSON.stringify([log, match.result.map(p => [p.slot, p.value])]) };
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

test('The night stays open: the best bag at half time settles little', () => {
  const matches = 120;
  let held = 0, late = 0, changes = 0;
  for (let i = 0; i < matches; i++) {
    let half = null;
    const lead = [];
    const { match } = play(8, { winners: 1, lives: 2, length: 'normal' }, 500 + i, m => {
      if (m.time < 0 || m.finishTime !== undefined) return;
      if (half === null && m.time >= m.T / 2) half = m.leader;
      lead.push(m.leader);
    });
    const winner = match.result[0].id;
    held += half === winner;
    late += lead.at(-180) === winner;
    changes += match.swaps;
  }
  assert.ok(held / matches < .4, `half-time leader won ${held} of ${matches}`);
  assert.ok(late / matches < .75, `leader three seconds before the end won ${late} of ${matches}`);
  assert.ok(changes / matches > 10, `${changes / matches} lead changes per match`);
});

test('The last piece on stage can still decide the night, and the promise about it is true', () => {
  for (const [count, winners, length] of [[8, 1, 'normal'], [12, 1, 'short'], [12, 3, 'normal'], [30, 5, 'long']]) {
    const games = 50;
    let open = 0;
    for (let game = 0; game < games; game++) {
      const { match, events } = play(count, { winners, lives: 2, length }, 7000 + game);
      const { id, need } = events.find(e => e.type === 'unveil' && e.last), { grade } = events.find(e => e.type === 'grade' && e.last);
      const won = match.result.slice(0, winners).some(p => p.id === id);
      assert.equal(won, need >= 0 && grade >= need, `${count} players, game ${game}`);
      open += need > 0;
    }
    assert.ok(open / games > .84, `${count} players, ${winners} winners: the last piece mattered in ${open} of ${games}`);
  }
});

test('No piece is ever in two bags, and every amount is what the bag holds', () => {
  for (const [count, winners, games] of [[2, 1, 60], [6, 1, 60], [12, 5, 40], [60, 3, 6]]) {
    for (let game = 0; game < games; game++) {
      const name = `${count} players, game ${game}`;
      let frame = 0;
      const { match } = play(count, { winners, lives: 1 + game % 3, length: ['short', 'normal'][game % 2] }, 3000 + game, m => {
        if (++frame % 7) return;
        const pieces = m.players.flatMap(p => p.bag);
        assert.equal(new Set(pieces).size, pieces.length, name);
        assert.ok(m.loose.every(it => !pieces.includes(it)), name);
        for (const p of m.players) {
          const face = p.bag.reduce((sum, it) => sum + it.value, 0), verdict = (p.cards || []).reduce((sum, c) => sum + (c && c.open ? c.worth - c.face : 0), 0);
          assert.equal(p.value, face + verdict, name);
        }
      });
      // The three best pieces of everybody aboard were appraised, and nothing else changed the order.
      for (const p of match.result.filter(p => p.cards)) {
        const best = p.bag.map(it => it.value).sort((a, b) => b - a).slice(0, 3), cards = p.cards.filter(Boolean);
        assert.deepEqual(cards.map(c => c.face).sort((a, b) => b - a), best, name);
        assert.ok(cards.every(c => c.open && c.worth === Math.round(c.face * NightHeist.GRADES[c.grade].mult)), name);
      }
    }
  }
});

test('A bag looks bigger the more it holds', () => {
  for (let value = 0; value < 2000; value += 10) assert.ok(NightHeist.girth(value + 10) > NightHeist.girth(value));
});
