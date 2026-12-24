const test = require('node:test');
const assert = require('node:assert/strict');
const Battle = require('../devil-survival/battle.js');
const SeededDraw = require('../assets/seeded-draw.js');

function run(names, hp, goal, random) {
  const battle = new Battle(names, hp, goal, random);
  const hits = [];
  const history = new Set();
  while (!battle.done) {
    assert.ok(battle.time < 50);
    // A dash that ends at the wall may start the next attack within the same step,
    // so its hits belong to the round from before the step.
    const round = battle.round;
    for (const e of battle.step()) {
      if (e.type !== 'hit') continue;
      const key = round + '/' + e.p.ticket;
      assert.ok(!history.has(key), 'each player takes damage at most once per attack');
      history.add(key);
      hits.push([key, battle.tick, e.p.hp]);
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
    const names = Array.from({ length: count }, (_, i) => String(i));
    for (const hp of [1, 3, 5]) {
      for (const goal of new Set([1, Math.min(5, count - 1)])) {
        const draw = new SeededDraw('devil-v3');
        const config = [names, hp, goal];
        const original = run(...config, draw.start(config));
        assert.deepEqual(run(...config, draw.start(config, true)), original);
      }
    }
  }
});

test('Jumping clears a wave, and simultaneous impacts preserve the last survivor', () => {
  const battle = new Battle(['A', 'B', 'C'], 1, 1, () => 0);
  const [a, b, c] = battle.players;
  Object.assign(battle.boss, { state: 'WAVE', wave: 150 });
  battle.round = 1;
  for (const p of [a, b, c]) Object.assign(p, { x: 570, y: 420 });
  a.jump = 12;
  battle.strike(battle.players);
  assert.deepEqual(battle.alive, [a]);
  assert.equal(battle.out.length, 2);
});

test('Lightning strikes only inside the vertical lanes, regardless of depth', () => {
  const battle = new Battle(['A', 'B', 'C'], 3, 1, () => 0);
  const [a, b, c] = battle.players;
  battle.pattern = 4;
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

test('The second dash is telegraphed once and does not skip the next attack', () => {
  const battle = new Battle(['A', 'B', 'C'], 5, 1, () => 0.4);
  battle.tick = 600;
  battle.prepare(battle.alive);
  const d = battle.boss;
  assert.equal(d.attack, 'dash');
  for (let i = 0; i < 170 && !d.rebound; i++) battle.step();
  assert.equal(d.rebound, true);
  assert.equal(d.state, 'AIMING');
  assert.equal(d.attack, 'dash');
  for (let i = 0; i < 160 && battle.round === 2; i++) battle.step();
  assert.equal(d.attack, 'fire');
  assert.equal(d.rebound, false);
});

test('All 60 players stay inside the playable floor during knockback and evasion', () => {
  const names = Array.from({ length: 60 }, (_, i) => String(i));
  const draw = new SeededDraw('devil-v3');
  const config = [names, 5, 1];
  const battle = new Battle(...config, draw.start(config));
  while (!battle.done && battle.time < 50) {
    battle.step();
    for (const p of battle.alive) {
      const { x, y, w, h } = Battle.bounds;
      assert.ok(p.x >= x + p.radius && p.x <= x + w - p.radius);
      assert.ok(p.y >= y + p.radius && p.y <= y + h - p.radius);
    }
  }
  assert.ok(battle.done);
});
