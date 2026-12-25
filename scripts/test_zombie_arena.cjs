const test = require('node:test');
const assert = require('node:assert/strict');
const Outbreak = require('../zombie-arena/simulation.js');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

const people = (n) => Array.from({ length: n }, (_, i) => 'P' + i);
function mulberry(k) {
  return () => {
    k = (k + 0x6d2b79f5) | 0;
    let n = Math.imul(k ^ (k >>> 15), 1 | k);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

function run(settings, random) {
  const sim = new Outbreak(...settings, random);
  const [names, zombies, goal] = settings;
  const log = [];
  let radius = sim.radius,
    over = false;
  while (!over) {
    over = sim.advance();
    assert.ok(sim.tick <= 54 * 60, 'the match is stuck');
    assert.ok(sim.radius <= radius);
    radius = sim.radius;
    for (const e of sim.events) log.push([sim.tick, e.type, e.p?.index, e.rival?.index]);
    for (const e of sim.entities) assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y));
  }
  const winners = sim.humans.map((e) => e.name);
  assert.equal(winners.length, goal);
  // The horde at the gate brings a few strangers along.
  const strangers = sim.entities.filter((e) => !e.name).length;
  assert.equal(sim.entities.length, names.length + strangers);
  assert.ok(strangers >= zombies && strangers <= zombies + 7);
  assert.equal(sim.infectedOrder.length, names.length - goal);
  assert.deepEqual(new Set([...winners, ...sim.infectedOrder.map((e) => e.name)]), new Set(names));
  for (const [i, hit] of sim.infectedOrder.entries()) {
    assert.ok(i === 0 || hit.time >= sim.infectedOrder[i - 1].time);
    assert.equal(hit.name, names[hit.index]);
  }
  return { winners, infections: sim.infectedOrder, log, sim };
}

test('A replay reproduces all infections and the exact survivor count', () => {
  for (const [count, zombies, goal] of [
    [2, 1, 1],
    [6, 3, 1],
    [6, 5, 5],
    [60, 1, 1],
    [60, 5, 5],
  ]) {
    const names = Roster.labels(Array(count).fill('시민'));
    const draw = new SeededDraw('zombie-arena-v4');
    const settings = [names, zombies, goal];
    const hash = draw.prepare(settings);
    const a = run(settings, draw.start(settings));
    const b = run(settings, draw.start(settings, true));
    assert.deepEqual([b.winners, b.infections, b.log], [a.winners, a.infections, a.log]);
    assert.equal(draw.hash, hash);
  }
});

test('A bite starts a clock, and only its end turns a person', () => {
  for (let seed = 0; seed < 40; seed++) {
    const { log } = run([people(6), 3, 1], mulberry(seed));
    const sick = new Set();
    let duel = false;
    for (const [, type, p, rival] of log) {
      if (type === 'bite') sick.add(p);
      if (type === 'both') [p, rival].forEach((i) => sick.add(i));
      if (type === 'duel') duel = true;
      if (type === 'cure') assert.ok(sick.delete(p), 'only the bitten are cured');
      if (type === 'snatch') assert.ok(!sick.has(p), 'the healthy take it as a vaccine');
      if (type === 'turn') assert.ok(sick.delete(p), 'nobody turns without a bite');
    }
    assert.ok(duel, 'the last place is decided in the finale');
  }
});

test('With six or fewer left people turn one at a time, and nobody in the opening', () => {
  for (const [count, zombies] of [
    [6, 5],
    [14, 3],
    [60, 3],
  ])
    for (let seed = 0; seed < 60; seed++) {
      const { infections } = run([people(count), zombies, 1], mulberry(seed * 13 + count));
      assert.ok(infections[0].time > 8);
      for (let i = 1; i < count - 1; i++)
        if (count - i <= 6) assert.ok(infections[i].time - infections[i - 1].time > 1, 'two exits at once');
    }
});

test('Somebody held is either bitten or gets away, and a vaccine always saves', () => {
  const sim = new Outbreak(['A', 'B', 'C', 'D'], 1, 1, mulberry(3));
  sim.tick = 900;
  const [a] = sim.entities,
    z = sim.entities.at(-1);
  for (const h of sim.humans.slice(1)) h.x = 5000;
  a.dose = 1;
  sim.grab(z, a);
  assert.equal(a.state, 'held');
  assert.equal(z.state, 'grab');
  while (a.state === 'held') sim.struggle(a);
  assert.equal(a.poison, 0);
  assert.equal(a.dose, 0);
  assert.ok(z.rest > 0 && a.isZombie === false);
});

test('Mixed settings always end, and in time', () => {
  for (let seed = 0; seed < 700; seed++) {
    const random = mulberry(seed * 31 + 5);
    const n = 2 + Math.floor(random() * (seed % 5 ? 14 : 59));
    const goal = Math.min(n - 1, 1 + Math.floor(random() * 5));
    const { sim } = run([people(n), 1 + (seed % 5), goal], random);
    assert.ok(sim.real > 28 && sim.real < 56, `${n} people, ${sim.real.toFixed(1)} s`);
  }
});

test('Seats decide, not names, order or numbers', () => {
  for (let seed = 1; seed < 20; seed++) {
    const play = (names) => {
      const { sim, log } = run([names, 3, 1], mulberry(seed));
      return [sim.humans[0].index, log];
    };
    assert.deepEqual(play(['A', 'B', 'C', 'D', 'E', 'F']), play(['zz', 'yy', 'x', '9', 'C', 'A']));
  }
});

test('Six people win equally often, and neither the safest nor the healthy is sure of it', () => {
  const n = 6,
    matches = 3000,
    seat = Array(n).fill(0),
    entry = Array(n).fill(0);
  let leader = 0,
    ahead = 0,
    uneven = 0;
  for (let seed = 0; seed < matches; seed++) {
    const sim = new Outbreak(people(n), 3, 1, mulberry(seed * 7919 + 11));
    while (!sim.advance());
    const [winner] = sim.humans;
    seat[winner.seat]++;
    entry[winner.index]++;
    if (winner === sim.half) leader++;
    const [x, y] = sim.duel.state;
    if (x !== y) {
      uneven++;
      if ((x > y ? sim.duel.a : sim.duel.b) === winner) ahead++;
    }
  }
  const e = matches / n;
  const chi = entry.reduce((sum, v) => sum + (v - e) ** 2 / e, 0);
  assert.ok(chi < 20.5, 'chi-square ' + chi.toFixed(1)); // 5 degrees of freedom, p = 0.001
  // Some starting places are a little better than others. The shuffle hands them out.
  assert.ok(Math.max(...seat) / Math.min(...seat) < 1.6);
  assert.ok(leader / matches < 0.35, 'half-time ' + leader / matches);
  assert.ok(ahead / uneven < 0.65 && ahead / uneven > 0.35);
});
