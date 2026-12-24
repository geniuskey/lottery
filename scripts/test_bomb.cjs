// node --test scripts/test_bomb.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Relay = require('../bomb/relay.js');

const key = (i) => Math.imul(i + 1, 0x9e3779b1) >>> 0;
function play(count, options, seed, watch, random = Relay.stream(key(seed))) {
  const match = new Relay.Match(count, options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 150) {
    match.step();
    wall += Relay.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match, wall);
  }
  return { match, events, wall };
}

test('One seed replays one match, event for event', () => {
  for (const count of [2, 6, 13, 36]) {
    const once = () => {
      const { match, events } = play(count, { winners: 1, speed: 'fast' }, count);
      return JSON.stringify([events, match.result.map((p) => [p.id, p.x, p.y, p.passes, p.saves])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends in time with the right number of winners and a complete ranking', () => {
  for (const count of [2, 3, 4, 6, 9, 15, 23, 36])
    for (const winners of [1, 2, 3, 5].filter((n) => n < count))
      for (const speed of ['slow', 'normal', 'fast'])
        for (let game = 0; game < 12; game++) {
          const name = `${count} players, ${winners} winners, ${speed}, game ${game}`;
          const { match, events, wall } = play(count, { winners, speed }, game * 97 + count);
          assert.equal(match.phase, 'done', name);
          assert.ok(wall > 20 && wall < 60, `${name}: ${wall.toFixed(1)}s`);
          assert.equal(match.crowns.length, winners, name);
          assert.equal(new Set(match.result.map((p) => p.id)).size, count, name);
          assert.ok(match.players.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)), name);
          const places = events.filter((e) => e.type === 'out' || e.type === 'fall').map((e) => e.rank);
          assert.deepEqual(places, Array.from({ length: count - winners }, (_, i) => count - i), name);
          assert.deepEqual(match.result.slice(winners).map((p) => p.rank), [...places].reverse(), name);
          // The last one to go falls from the girder, never earlier.
          assert.equal(events.filter((e) => e.type === 'fall').length, 1, name);
        }
});

test('Nobody is thrown out by the first bombs', () => {
  for (let game = 0; game < 150; game++) {
    const count = [2, 6, 10, 36][game % 4];
    const { events } = play(count, {}, 400 + game);
    const second = events.findIndex((e) => (e.type === 'round' && e.n === 2) || e.type === 'shutter');
    assert.ok(events.slice(0, second).every((e) => e.type !== 'out'), `game ${game}`);
  }
});

test('The opening shuffle puts everybody in every place equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) for (const p of new Relay.Match(count, {}, Relay.stream(key(i))).players) seen[p.id * count + p.slot]++;
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the match never looks at who somebody is', () => {
  for (const [count, winners, games] of [[6, 1, 60], [12, 3, 20], [36, 5, 8]]) {
    // Same match, but the draws used by the shuffle (the first n - 1) come from another stream.
    const bySlot = (game, other) => {
      const main = Relay.stream(key(game)), swap = Relay.stream(key(other + game));
      let n = 0;
      const random = () => {
        const value = main(), instead = swap();
        return n++ < count - 1 ? instead : value;
      };
      const { match, events } = play(count, { winners }, 0, null, random);
      const slot = (id) => (id >= 0 ? match.byId[id].slot : id);
      const log = events.map(({ id, to, on, ids, ...rest }) => ({ ...rest, id: slot(id ?? -1), to: slot(to ?? -1), on: slot(on ?? -1), ids: ids?.map(slot) }));
      return { seating: match.players.map((p) => p.id).join(), log: JSON.stringify([log, match.result.map((p) => p.slot)]) };
    };
    let moved = 0;
    for (let game = 0; game < games; game++) {
      const a = bySlot(game, 1000), b = bySlot(game, 2000);
      moved += a.seating !== b.seating;
      assert.equal(a.log, b.log);
    }
    assert.ok(moved >= games * 0.9);
  }
});

test('Everybody wins equally often', () => {
  const count = 6, matches = 3000, wins = Array(count).fill(0);
  for (let i = 0; i < matches; i++) wins[play(count, {}, 9000 + i).match.result[0].id]++;
  const mean = matches / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with five degrees of freedom.
  assert.ok(chi < 20.52, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('It stays open: half-time state and the last blast do not decide it', () => {
  const matches = 500;
  let ahead = 0, near = 0, backs = 0;
  for (let i = 0; i < matches; i++) {
    const seen = [];
    const { match, events, wall } = play(6, {}, 20000 + i, (m, t) => {
      // In front: not singed, then most narrow escapes.
      const best = m.living().filter((p) => p.state === 'in').sort((a, b) => a.singed - b.singed || b.saves - a.saves || a.slot - b.slot)[0];
      seen.push([t, best ? best.id : -1]);
    });
    ahead += seen.find(([t]) => t >= wall / 2)[1] === match.result[0].id;
    near += events.find((e) => e.last).id === match.result[0].id;
    backs += events.filter((e) => e.type === 'back').length;
  }
  assert.ok(ahead / matches < 0.38, `half-time leader won ${ahead} of ${matches}`);
  assert.ok(near / matches > 0.35 && near / matches < 0.65, `nearest to the last blast won ${near} of ${matches}`);
  assert.ok(backs / matches > 0.8, `${backs / matches} climbed back per match`);
});
