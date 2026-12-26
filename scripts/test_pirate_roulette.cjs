// node --test scripts/test_pirate_roulette.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../pirate-roulette/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const PirateRoulette = new Function(source + '\nreturn PirateRoulette;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const labels = Roster.labels(Array(count).fill('가'));
  const match = new PirateRoulette.Match(labels, options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 150) {
    match.step();
    wall += PirateRoulette.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events, wall };
}
// 99.9th percentile of chi-square.
const LIMIT = { 4: 18.47, 5: 20.52, 9: 27.88, 16: 39.25 };
function even(counts, degrees, name) {
  const mean = counts.reduce((a, b) => a + b, 0) / counts.length, chi = counts.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  assert.ok(chi < LIMIT[degrees], `${name}: ${counts.join(' ')} chi2=${chi.toFixed(2)}`);
}

test('One seed replays one match, event for event', () => {
  for (const count of [2, 7, 40, 100]) {
    const once = () => {
      const { match, events } = play(count, { winners: 1 }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.x, p.y, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends with exactly the requested winners and a complete ranking', () => {
  for (const count of [2, 3, 4, 6, 7, 10, 30, 100]) {
    for (const winners of [1, 2, 3, 5].filter(n => n < count)) {
      for (const [pace, twists] of [['fast', 'few'], ['normal', 'normal'], ['slow', 'many']]) {
        const name = `${count} players, ${winners} winners, ${pace}, ${twists}`;
        const { match, events, wall } = play(count, { winners, pace, twists }, winners * 7 + count, m => {
          assert.ok(m.alive.length >= winners, name);
          assert.ok(m.alive.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)), name);
        });
        assert.equal(match.phase, 'done', name);
        assert.ok(wall < 75, `${name}: ${wall.toFixed(1)}s`);
        assert.equal(match.alive.length, winners, name);
        assert.deepEqual(match.result.slice(0, winners).map(p => p.id).sort(), match.alive.map(p => p.id).sort(), name);
        assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
        assert.deepEqual(match.result.map(p => p.rank), Array.from({ length: count }, (_, i) => i + 1), name);
        // Whoever flew first is last; nobody is placed twice.
        const places = events.flatMap(e => e.type === 'burst' ? e.places : e.type === 'jump' && !e.saved ? [e.place] : []);
        assert.deepEqual(places, Array.from({ length: count - winners }, (_, i) => count - i), name);
      }
    }
  }
});

test('Too many winners for the list are limited', () => {
  for (const [count, winners] of [[2, 5], [3, 3], [4, 5]]) assert.equal(play(count, { winners }, 1).match.alive.length, count - 1);
});

test('A match at normal speed takes between twenty and sixty seconds', () => {
  for (const [count, winners] of [[2, 1], [3, 2], [6, 1], [6, 5], [10, 3], [36, 1], [100, 1], [100, 5]]) {
    for (let i = 0; i < 60; i++) {
      const { wall } = play(count, { winners }, 700 + i);
      assert.ok(wall > 19.5 && wall < 61, `${count} players, ${winners} winners, game ${i}: ${wall.toFixed(1)}s`);
    }
  }
});

test('The hidden slot is fixed before the first sword and every slot is as likely', () => {
  const slots = Array(5).fill(0), order = Array(5).fill(0);
  for (let i = 0; i < 1500; i++) {
    let round = 0, trap = null, stabs = 0;
    play(4, { winners: 1, twists: 'few' }, 20000 + i, m => {
      if (m.kind !== 'duel') return;
      if (m.round !== round) { round = m.round; trap = m.trap; if (round === 1) assert.equal(m.used.length, 0); }
      assert.equal(m.trap, trap);
      if (round === 1) stabs = m.used.length;
      // The captain jumps if and only if a sword is in that slot.
      if (m.phase === 'jump') assert.ok(m.used.some(u => u.hole === trap));
      else if (!['hold', 'move'].includes(m.phase)) assert.ok(!m.used.some(u => u.hole === trap));
      if (round === 1 && m.phase === 'jump' && m.t === 0) { slots[trap]++; order[stabs - 1]++; }
    });
  }
  even(slots, 4, 'slot');
  // The odds on the screen are the real ones: the first sword hits in one of five.
  assert.ok(Math.abs(order[0] / 1500 - .2) < .035, `first sword hits: ${order[0]} of 1500`);
});

test('The opening shuffle puts every name in every slot equally often', () => {
  const count = 5, seen = Array(count * count).fill(0);
  for (let i = 0; i < 10000; i++) for (const p of new PirateRoulette.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i)).players) seen[p.id * count + p.slot]++;
  even(seen, 16, 'seats');
});

test('After the shuffle the match never looks at who somebody is', () => {
  for (const [count, winners, games] of [[2, 1, 40], [6, 1, 60], [40, 5, 10]]) {
    // Same match, but the draws used by the shuffle (the first n - 1) come from another stream.
    const bySlot = (game, other) => {
      const main = stream(game), swap = stream(other + game);
      let n = 0;
      const random = () => { const value = main(), instead = swap(); return n++ < count - 1 ? instead : value; };
      const { match, events } = play(count, { winners }, 0, null, random);
      const slot = id => match.byId[id].slot, keys = ['id', 'by', 'target', 'from', 'next'];
      const log = events.map(e => ({ ...e, ...Object.fromEntries(keys.filter(k => k in e).map(k => [k, slot(e[k])])), lost: e.lost?.map(slot), ids: e.ids?.map(slot) }));
      return { seating: match.players.map(p => p.id).join(), log: JSON.stringify([log, match.result.map(p => p.slot)]) };
    };
    let moved = 0;
    for (let game = 0; game < games; game++) {
      const a = bySlot(game, 1000), b = bySlot(game, 2000);
      moved += a.seating !== b.seating;
      assert.equal(a.log, b.log);
    }
    assert.ok(moved > games * (count > 2 ? .9 : .3));
  }
});

test('Everybody wins equally often', () => {
  for (const [count, winners, matches, degrees] of [[5, 1, 2500, 4], [6, 5, 1500, 5], [10, 3, 1500, 9]]) {
    const wins = Array(count).fill(0);
    for (let i = 0; i < matches; i++) for (const p of play(count, { winners }, 50000 + i).match.result.slice(0, winners)) wins[p.id]++;
    even(wins, degrees, `${count} players, ${winners} winners`);
  }
});

test('Places change and the order is turned around', () => {
  let turned = 0;
  const matches = 80;
  for (let i = 0; i < matches; i++) {
    const { events } = play(8, { winners: 1 }, 300 + i);
    const kinds = new Set(events.filter(e => e.type === 'twisted').map(e => e.kind));
    turned += kinds.size > 1;
    assert.ok(new Set(events.filter(e => e.type === 'place').map(e => e.place)).size >= 4);
    // Every twist is announced before it happens.
    const log = events.filter(e => e.type.startsWith('twist')).map(e => e.type + e.kind);
    for (let k = 0; k < log.length; k += 2) assert.equal(log[k].replace('twist', 'twisted'), log[k + 1]);
  }
  assert.ok(turned > matches * .9, `${turned} of ${matches}`);
});

test('A swimming ring saves once, and the last barrel is final', () => {
  for (let i = 0; i < 200; i++) {
    const { events } = play(2, { winners: 1 }, 900 + i), saved = events.filter(e => e.type === 'jump' && e.saved).map(e => e.id);
    assert.equal(new Set(saved).size, saved.length);
    assert.ok(saved.length >= 1 && saved.length <= 2);
    assert.equal(events.filter(e => e.type === 'jump' && !e.saved).length, 1);
  }
});
