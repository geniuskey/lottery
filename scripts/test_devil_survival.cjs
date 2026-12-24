const test = require('node:test');
const assert = require('node:assert/strict');
const Battle = require('../devil-survival/battle.js');
const SeededDraw = require('../assets/seeded-draw.js');

const people = (n) => Array.from({ length: n }, (_, i) => String(i));
function mulberry(k) {
  return () => {
    k = (k + 0x6d2b79f5) | 0;
    let n = Math.imul(k ^ (k >>> 15), 1 | k);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

function run(names, hp, goal, random) {
  const battle = new Battle(names, hp, goal, random);
  const hits = [];
  const history = new Set();
  while (!battle.done) {
    assert.ok(battle.time < 50);
    // A dash that ends at the wall may start the next attack within the same step, so its
    // hits belong to the round from before the step. The lava is a danger of its own.
    const round = battle.round;
    for (const e of battle.step()) {
      if (e.type !== 'hit') continue;
      if (['dash', 'fire', 'bolts', 'wave'].includes(e.cause)) {
        const key = round + '/' + e.p.ticket;
        assert.ok(!history.has(key), 'each player takes damage at most once per attack');
        history.add(key);
      }
      assert.ok(e.p.hp >= 0 && e.amount >= 0);
      hits.push([e.cause, e.p.ticket, battle.tick, e.p.hp]);
    }
  }
  assert.equal(battle.alive.length, goal);
  assert.equal(new Set([...battle.alive, ...battle.out]).size, names.length);
  assert.ok(battle.out.every((p, i) => p.hp === 0 && (!i || battle.out[i - 1].outAt <= p.outAt)));
  assert.deepEqual(battle.step(), []);
  return hits;
}

test('All HP options reach the survivor goal and reproduce hits at the same ticks', () => {
  for (const count of [2, 6, 60]) {
    const names = people(count);
    for (const hp of [1, 3, 5]) {
      for (const goal of new Set([1, Math.min(5, count - 1)])) {
        const draw = new SeededDraw('devil-v4');
        const config = [names, hp, goal];
        const original = run(...config, draw.start(config));
        assert.deepEqual(run(...config, draw.start(config, true)), original);
      }
    }
  }
});

test('Jumping clears a wave, and with few left one blow takes one wizard only', () => {
  const battle = new Battle(['A', 'B', 'C', 'D', 'E'], 1, 1, () => 0.99);
  const [a, b, c, d, e] = battle.players;
  battle.tick = 1200;
  Object.assign(battle.boss, { state: 'WAVE', wave: 150 });
  battle.round = 1;
  for (const p of battle.players) Object.assign(p, { x: 570, y: 420, shield: 0 });
  Object.assign(e, { x: 100, y: 700 });
  a.jump = 12;
  battle.strike(battle.players);
  assert.equal(battle.out.length, 1);
  assert.ok([b, c, d].includes(battle.out[0]));
  assert.ok(a.alive && a.lastHit === 0 && e.lastHit === 0);
});

test('Nobody leaves during the opening, and the last two always get their duel', () => {
  const early = new Battle(['A', 'B', 'C', 'D'], 1, 1, mulberry(4));
  early.harm(early.players[0], 1, 'fire');
  assert.equal(early.players[0].alive, true);
  const late = new Battle(['A', 'B'], 1, 1, mulberry(4));
  late.tick = 1500;
  late.harm(late.players[0], 1, 'fire');
  assert.equal(late.players[0].alive, true);
  for (let seed = 0; seed < 200; seed++) {
    const battle = new Battle(people(6), 3, 1 + (seed % 3), mulberry(seed));
    while (!battle.done) {
      battle.step();
      if (battle.out.length) assert.ok(battle.out[0].outAt >= 8);
    }
    assert.ok(battle.duel, 'the last place is decided in the duel');
    assert.equal(battle.out.at(-1), battle.duel.winner === battle.duel.a ? battle.duel.b : battle.duel.a);
  }
});

test('Lightning strikes only inside the vertical lanes, regardless of depth', () => {
  const battle = new Battle(['A', 'B', 'C'], 3, 1, () => 0.99);
  const [a, b, c] = battle.players;
  battle.bag = ['bolts'];
  battle.prepare(battle.alive);
  const d = battle.boss;
  assert.equal(d.attack, 'bolts');
  const center = d.target.x;
  Object.assign(a, { x: center, y: 370 });
  Object.assign(b, { x: center, y: 670 });
  c.x = center + 120;
  d.state = 'FIRE';
  battle.strike(battle.alive);
  assert.deepEqual(
    battle.players.map((p) => p.hp),
    [2, 2, 3],
  );
});

test('The second dash is telegraphed once, and every attack comes before one repeats', () => {
  const battle = new Battle(['A', 'B', 'C'], 5, 1, () => 0.4);
  battle.scenes = [];
  battle.tick = 700;
  battle.bag = ['fire', 'dash'];
  battle.prepare(battle.alive);
  const d = battle.boss;
  assert.equal(d.attack, 'dash');
  for (let i = 0; i < 170 && !d.rebound; i++) battle.step();
  assert.equal(d.rebound, true);
  assert.equal(d.state, 'AIMING');
  assert.equal(d.attack, 'dash');
  for (let i = 0; i < 260 && d.attack === 'dash'; i++) battle.step();
  assert.equal(d.attack, 'fire');
  assert.equal(d.rebound, false);
  const seen = [];
  for (let i = 0; i < 4; i++) {
    battle.prepare(battle.alive);
    seen.push(d.attack);
  }
  assert.deepEqual(seen.sort(), ['bolts', 'dash', 'fire', 'wave']);
});

test('Swapping trades places and nothing else', () => {
  const battle = new Battle(['A', 'B', 'C'], 3, 1, mulberry(8));
  const [a, b] = battle.players;
  const before = [a.x, a.y, b.x, b.y];
  battle.swap(a, b);
  assert.deepEqual([b.x, b.y, a.x, a.y], before);
  assert.deepEqual([a.hp, b.hp], [3, 3]);
});

test('The cursed skull changes hands on touch and hurts whoever holds it at the end', () => {
  let passes = 0,
    booms = 0;
  for (let seed = 0; seed < 60; seed++) {
    const battle = new Battle(people(6), 3, 1, mulberry(seed));
    while (!battle.done) {
      const holder = battle.skulls[0]?.p;
      for (const e of battle.step()) {
        if (e.type === 'pass') {
          passes++;
          assert.equal(e.p, holder);
          assert.notEqual(e.rival, holder);
        }
        if (e.type === 'boom') booms++;
      }
    }
  }
  assert.ok(booms > 40 && passes > booms);
});

test('All 60 players stay inside the hall, and nobody rests on a slab that is gone', () => {
  const draw = new SeededDraw('devil-v4');
  const config = [people(60), 5, 1];
  const battle = new Battle(...config, draw.start(config));
  while (!battle.duel && battle.time < 50) {
    battle.step();
    if (battle.duel) break;
    for (const p of battle.alive) {
      const { x, y, w, h } = Battle.bounds;
      if (p.state === 'toss') continue;
      assert.ok(p.x >= x + p.radius && p.x <= x + w - p.radius);
      assert.ok(p.y >= y + p.radius && p.y <= y + h - p.radius);
    }
  }
  assert.ok(battle.duel);
});

test('Mixed settings always end, and in time', () => {
  for (let seed = 0; seed < 700; seed++) {
    const random = mulberry(seed * 31 + 5);
    const n = 2 + Math.floor(random() * (seed % 5 ? 14 : 59));
    const goal = Math.min(n - 1, 1 + Math.floor(random() * 5));
    const battle = new Battle(people(n), [1, 3, 5][seed % 3], goal, random);
    while (!battle.done) {
      assert.ok(battle.time < 51, `seed ${seed} with ${n} players is stuck`);
      battle.step();
    }
    assert.equal(battle.alive.length, goal);
    assert.ok(battle.real < 55);
  }
});

test('Seats decide, not names, order or numbers', () => {
  for (let seed = 1; seed < 30; seed++) {
    const play = (names) => {
      const battle = new Battle(names, 3, 1, mulberry(seed));
      while (!battle.done) battle.step();
      return [battle.alive[0].ticket, battle.tick];
    };
    assert.deepEqual(play(['A', 'B', 'C', 'D', 'E', 'F']), play(['zz', 'zz', '', '9', 'C', 'A']));
  }
  // Swap two people's seats and the match is the same with the two people exchanged.
  const make = (flip) => {
    const battle = new Battle(people(6), 3, 1, mulberry(77));
    if (flip) {
      const [a, b] = battle.players;
      [a.name, b.name, a.ticket, b.ticket] = [b.name, a.name, b.ticket, a.ticket];
      battle.players.reverse();
    }
    while (!battle.done) battle.step();
    return [battle.alive[0].slot, battle.tick];
  };
  assert.deepEqual(make(true), make(false));
});

test('Six players win equally often, and neither the leader nor the duel is a foregone conclusion', () => {
  const n = 6,
    matches = 3000,
    seat = Array(n).fill(0),
    entry = Array(n).fill(0);
  let leader = 0,
    ahead = 0,
    uneven = 0;
  for (let seed = 0; seed < matches; seed++) {
    const battle = new Battle(people(n), 3, 1, mulberry(seed * 7919 + 11));
    while (!battle.done) battle.step();
    const [winner] = battle.alive;
    seat[winner.slot]++;
    entry[winner.ticket - 1]++;
    if (winner === battle.half) leader++;
    const [x, y] = battle.duel.hp;
    if (x !== y) {
      uneven++;
      if ((x > y ? battle.duel.a : battle.duel.b) === winner) ahead++;
    }
  }
  const e = matches / n;
  for (const list of [seat, entry]) {
    const chi = list.reduce((sum, v) => sum + (v - e) ** 2 / e, 0);
    assert.ok(chi < 20.5, 'chi-square ' + chi.toFixed(1)); // 5 degrees of freedom, p = 0.001
  }
  assert.ok(leader / matches < 0.35);
  assert.ok(ahead / uneven < 0.65 && ahead / uneven > 0.35);
});
