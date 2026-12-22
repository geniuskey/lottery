const test = require('node:test');
const assert = require('node:assert/strict');
const Outbreak = require('../zombie-arena/simulation.js');
const SeededDraw = require('../assets/seeded-draw.js');

function run(settings, random) {
  const sim = new Outbreak(...settings, random);
  const [names, zombies, goal] = settings;
  let radius = sim.radius;
  while (!sim.advance()) {
    assert.ok(sim.tick <= 42 * 60);
    assert.ok(sim.radius <= radius);
    radius = sim.radius;
  }
  const winners = sim.humans.map((e) => e.name);
  assert.equal(winners.length, goal);
  assert.equal(sim.entities.length, names.length + zombies);
  assert.equal(sim.infectedOrder.length, names.length - goal);
  assert.deepEqual(new Set([...winners, ...sim.infectedOrder.map((e) => e.name)]), new Set(names));
  for (const [i, hit] of sim.infectedOrder.entries()) {
    assert.ok(i === 0 || hit.time >= sim.infectedOrder[i - 1].time);
    assert.equal(hit.name, names[hit.index]);
  }
  return { winners, infections: sim.infectedOrder };
}

test('A replay reproduces all infections and the exact survivor count', () => {
  for (const [count, zombies, goal] of [
    [2, 1, 1],
    [6, 3, 1],
    [6, 5, 5],
    [60, 1, 1],
    [60, 5, 5],
  ]) {
    const names = SeededDraw.labels(Array(count).fill('시민'));
    const draw = new SeededDraw('zombie-arena-v3');
    const settings = [names, zombies, goal];
    const hash = draw.prepare(settings);
    const result = run(settings, draw.start(settings));
    assert.deepEqual(run(settings, draw.start(settings, true)), result);
    assert.equal(draw.hash, hash);
  }
});

test('Simultaneous bites stop at the requested number of survivors', () => {
  const sim = new Outbreak(['A', 'B', 'C'], 3, 2, () => 0.5);
  for (const e of sim.entities) {
    e.x = e.index * 60;
    e.y = 0;
  }
  assert.equal(sim.advance(), true);
  assert.equal(sim.humans.length, 2);
  assert.equal(sim.infectedOrder.length, 1);
  assert.equal(sim.infectedOrder[0].time, 1 / 60);
});
