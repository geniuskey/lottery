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
    for (const e of battle.step()) {
      if (e.type !== 'hit') continue;
      const key = battle.round + '/' + e.p.ticket;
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
        const draw = new SeededDraw('devil-v2');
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
