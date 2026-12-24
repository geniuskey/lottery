// node --test scripts/test_punch_survival.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Boxing = require('../punch-survival/boxing.js');

const crew = (n) => Array.from({ length: n }, (_, id) => ({ id, name: 'p' + id, label: 'p' + id }));
// Fixed seeds: these tests always see the same matches.
const seedOf = (key) => Math.imul(key + 1, 0x9e3779b1) >>> 0;

function play(players, winners, mode, seed, watch) {
  const match = Boxing.match(players, winners, mode, seed);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 120) {
    events.push(...match.step());
    wall += Boxing.dt / match.slow;
    watch?.(match, wall);
  }
  return { match, events, wall };
}
// Events hold live boxers; keep only what identifies the moment.
const trace = (events, key) =>
  events.map(({ kind, b, f, type, n, block, crit, both }) => [kind, b?.[key], f?.[key], type, n, block, crit, both]);

test('One seed replays one match, blow for blow', () => {
  for (const n of [2, 6, 20, 36]) {
    const once = () => {
      const { match, events } = play(crew(n), 1, 'normal', seedOf(n));
      return JSON.stringify([trace(events, 'id'), match.audit, match.hitAudit]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends in time, with the right winners and a complete ranking', () => {
  let key = 100;
  for (const n of [2, 3, 4, 6, 7, 13, 36])
    for (const winners of [1, 2, 3, 5].filter((w) => w < n))
      for (const mode of Object.keys(Boxing.modes))
        for (let i = 0; i < 4; i++) {
          const name = `${n} players, ${winners} winners, ${mode}, seed ${key}`;
          const { match, events, wall } = play(crew(n), winners, mode, seedOf(key++));
          assert.equal(match.phase, 'done', name);
          assert.ok(wall < 66, `${name}: ${wall.toFixed(1)}s`);
          assert.equal(match.alive.length, winners, name);
          assert.ok(match.alive.every((f) => f.hp > 0 && f.rank === null), name);
          assert.deepEqual(
            match.audit.map((a) => a.rank),
            Array.from({ length: n - winners }, (_, k) => n - k),
            name,
          );
          assert.equal(new Set([...match.audit.map((a) => a.fighterId), ...match.alive.map((f) => f.id)]).size, n, name);
          assert.ok(match.fighters.every((f) => Number.isFinite(f.x) && Number.isFinite(f.y)), name);
          // Nobody is out without having been counted to ten.
          const counted = new Map();
          for (const e of events) {
            if (e.kind === 'down') counted.set(e.b.id, 0);
            if (e.kind === 'count') counted.set(e.b.id, e.n);
            if (e.kind === 'ko') assert.equal(counted.get(e.b.id), 10, name);
          }
          assert.equal(events.filter((e) => e.kind === 'final').length, 1, name);
          assert.equal(events.filter((e) => e.kind === 'win').length, 1, name);
        }
});

test('The opening is calm: nobody is out in the first tenth, and knocked down is not out', () => {
  let downs = 0,
    ups = 0;
  for (let i = 0; i < 60; i++) {
    let first = 0;
    const { events, wall } = play(crew(6), 1, 'normal', seedOf(400 + i), (m, t) => {
      if (!first && m.audit.length) first = t;
    });
    assert.ok(first > wall * 0.1, `${first} of ${wall}`);
    downs += events.filter((e) => e.kind === 'down').length;
    ups += events.filter((e) => e.kind === 'up').length;
  }
  assert.ok(ups / 60 > 2 && ups < downs, `${ups} of ${downs} got up`);
});

test('The opening shuffle puts everybody in every spot equally often', () => {
  const n = 5,
    deals = 10000,
    seen = Array(n * n).fill(0);
  for (let i = 0; i < deals; i++)
    for (const f of Boxing.match(crew(n), 1, 'normal', seedOf(i)).fighters) seen[f.id * n + f.slot]++;
  const mean = deals / n,
    chi = seen.reduce((sum, x) => sum + (x - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the match never looks at who somebody is', () => {
  // The same seed with other people, other ids and another order gives the same match by spot.
  for (const [n, winners, games] of [[6, 1, 30], [13, 3, 10], [36, 5, 3]])
    for (let i = 0; i < games; i++) {
      const plain = crew(n),
        odd = crew(n).map((p) => ({ id: p.id, name: '이름'.repeat(p.id % 9) + p.id, label: 'zz' + (n - p.id) }));
      const other = [...odd].reverse().map((p, id) => ({ ...p, id }));
      const run = (list) => {
        const { match, events } = play(list, winners, 'normal', seedOf(900 + i));
        return JSON.stringify([trace(events, 'slot'), match.ring.map((f) => [f.slot, f.rank, f.hp, f.x, f.y])]);
      };
      const first = run(plain);
      assert.equal(run(odd), first);
      assert.equal(run(other), first);
    }
});

test('Everybody wins equally often', () => {
  const n = 6,
    matches = 1200,
    wins = Array(n).fill(0);
  for (let i = 0; i < matches; i++) wins[play(crew(n), 1, 'mayhem', seedOf(5000 + i)).match.alive[0].id]++;
  const mean = matches / n,
    chi = wins.reduce((sum, x) => sum + (x - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with five degrees of freedom.
  assert.ok(chi < 20.52, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('The match stays open: neither the leader at half time nor the stronger finalist has won yet', () => {
  const matches = 300;
  let ahead = 0,
    strong = 0,
    double = 0;
  for (let i = 0; i < matches; i++) {
    const seed = seedOf(8000 + i),
      half = play(crew(6), 1, 'normal', seed).wall / 2;
    let leader = null,
      finalist = null;
    const { match, events } = play(crew(6), 1, 'normal', seed, (m, t) => {
      if (leader === null && t >= half) leader = m.ranked()[0].id;
      if (finalist === null && m.phase === 'bout') finalist = m.ranked()[0].id;
    });
    const winner = match.alive[0].id;
    ahead += leader === winner;
    strong += finalist === winner;
    double += events.some((e) => e.kind === 'clash' && e.both);
  }
  assert.ok(ahead / matches < 0.38, `half-time leader won ${ahead} of ${matches}`);
  assert.ok(strong / matches > 0.35 && strong / matches < 0.65, `stronger finalist won ${strong} of ${matches}`);
  assert.ok(double / matches > 0.3, `double knockdown in ${double} of ${matches}`);
});
