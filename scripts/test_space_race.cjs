const assert = require('node:assert/strict');
const test = require('node:test');
const Race = require('../space-race/race.js');

function simulate(count, density, speed, seed) {
  const game = Race.create(Race.parse('파일럿*' + count), density, speed, seed);
  assert.ok(game.ships.every((s) => s.progress === 0));
  while (game.finishOrder.length < count && game.simTime < 60) {
    game.step();
    assert.ok(game.ships.every((s) => s.x >= 0 && s.x <= 1));
  }
  assert.equal(game.finishOrder.length, count);
  const rocks = game.field.filter((o) => o.kind === 'rock');
  assert.equal(rocks.length, 14 * Race.densities[density]);
  assert.equal(game.itemUseCount, game.field.filter((o) => o.kind === 'item' && o.used).length);
  assert.equal(game.impactCount, rocks.filter((o) => o.used).length);
  assert.ok(game.missileCount > 0 && game.itemUseCount > 0);
  assert.equal(game.checkpoint, 3);
  assert.equal(game.projectiles.length, 0);
  assert.deepEqual(game.order, game.finishOrder);
  for (const [i, ship] of game.finishOrder.entries()) {
    assert.equal(ship.rank, i + 1);
    assert.ok(ship.finished && ship.progress === 1);
    assert.ok(!i || game.finishOrder[i - 1].finishTime <= ship.finishTime);
    assert.equal(game.audit[i].finishMs, Math.round(ship.finishTime * 1000));
    assert.equal(game.audit[i].shipId, ship.id);
    assert.equal(
      ship.events.filter((e) => e.type === 'restart').length,
      ship.events.filter((e) => e.type === 'hazard' || e.type === 'item_hit').length,
    );
  }
  assert.deepEqual(game.step(), []);
  return { hash: game.hash, audit: game.audit, events: game.ships.map((s) => s.events) };
}

test('Identical seeds replay every event and finish time', () => {
  for (const count of [2, 6, 36]) {
    for (const density of Object.keys(Race.densities)) {
      for (const speed of Object.keys(Race.speeds)) {
        const run = () => simulate(count, density, speed, 'A83C28FF');
        assert.deepEqual(run(), run());
      }
    }
  }
});

test('The course depends on seed, roster, order and race options', () => {
  const course = (names = 'A,B', density = 'low', speed = 'normal', seed = '12345678') =>
    Race.create(Race.parse(names), density, speed, seed);
  const variants = [
    course(),
    course('B,A'),
    course('C,B'),
    course('A,B', 'high'),
    course('A,B', 'low', 'turbo'),
    course('A,B', 'low', 'normal', '12345679'),
  ];
  assert.equal(new Set(variants.map((g) => g.hash)).size, variants.length);
  assert.equal(new Set(variants.map((g) => g.ships[0].base)).size, variants.length);
});

test('Duplicate names, repeated entries and excessive rosters', () => {
  assert.deepEqual(
    Race.parse(' 영수*2, 영호\n영수 , 영수 1').map((s) => s.label),
    ['영수 2', '영수 3', '영호', '영수 4', '영수 1'],
  );
  assert.deepEqual(Race.parse(', ,\n'), []);
  assert.equal(Race.parse('a*36').length, 36);
  assert.equal(Race.parse('a*36,b'), null);
  assert.equal(Race.parse('a*9999999999999'), null);
});

test('Two ships crossing within a tick are ranked by interpolated time', () => {
  const g = Race.create(Race.parse('A,B'), 'low', 'normal', 'ABCD1234');
  g.ships.forEach((s, i) => {
    s.progress = 0.9995 + i * 0.00001;
    s.base = 0.05;
    s.phase = 0;
  });
  g.step();
  assert.deepEqual(
    g.finishOrder.map((s) => s.label),
    ['B', 'A'],
  );
  const gap = g.finishOrder[1].finishTime - g.finishOrder[0].finishTime;
  assert.ok(gap > 0 && gap < 0.001);
});

test('Pursuit banks 27 eligible ticks and fires only once, with no charge while stunned', () => {
  const g = Race.create(Race.parse('선두,추격자'), 'low', 'normal', 'BAD00001');
  g.field.length = 0;
  const [lead, chaser] = g.ships;
  for (const ship of g.ships) {
    ship.base = 0.02;
  }
  lead.progress = Race.sprint - 0.0001;
  chaser.progress = lead.progress - 0.07;
  g.step();
  assert.equal(chaser.chargeTicks, 0);
  chaser.stun = 0.15;
  for (let i = 0; i < 7; i++) g.step();
  assert.equal(chaser.chargeTicks, 0);
  chaser.stun = 0;
  for (let i = 0; i < 26; i++) g.step();
  assert.equal(chaser.chargeTicks, 26);
  assert.equal(chaser.sling, 0);
  const fired = g.step().filter((e) => e.type === 'sling');
  assert.equal(fired.length, 1);
  assert.equal(fired[0].ship, chaser);
  assert.equal(chaser.sling, 0.75);
  for (let i = 0; i < 90; i++) g.step();
  assert.equal(chaser.sling, 0);
  assert.equal(chaser.events.filter((e) => e.type === 'sling').length, 1);
  assert.equal(lead.chargeTicks, 0);
});

test('A pursuit burst can turn into a last-moment winning pass', () => {
  const game = Race.create(Race.parse('A,B'), 'medium', 'normal', '00000000');
  game.field.length = 0;
  game.overdrive = true;
  const [leader, chaser] = game.ships;
  Object.assign(leader, { progress: 0.97, phase: 0, base: 0.028 });
  Object.assign(chaser, { progress: 0.9675, phase: 0, base: 0.028 });
  while (!game.finishOrder.length && game.simTime < 2) game.step();
  assert.equal(game.finishOrder[0], chaser);
  const burst = chaser.events.find((e) => e.type === 'sling');
  assert.ok(chaser.events.some((e) => e.type === 'lead' && e.timeMs > burst.timeMs));
});

test('Head-on contact separates the ships without throwing them across the course', () => {
  const game = Race.create(Race.parse('A,B'), 'medium', 'normal', '18A22BC2');
  const [a, b] = game.ships;
  Object.assign(a, { x: 0.48, vx: 0.25, aim: 0.75, turn: 0.6 });
  Object.assign(b, { x: 0.52, vx: -0.25, aim: 0.25, turn: 0.6 });
  assert.ok(game.step().some((e) => e.type === 'collision'));
  assert.ok(a.vx < 0 && b.vx > 0);
  for (let i = 0; i < 30; i++) game.step();
  assert.ok(b.x - a.x > 0.077 && b.x - a.x < 0.11);
  assert.ok(Math.abs(a.vx) < 0.02 && Math.abs(b.vx) < 0.02);
  assert.equal(game.collisionCount, 1);
});

test('Ships cruise straight and smoothly approach only nearby pickups', () => {
  const game = Race.create(Race.parse('A,B'), 'medium', 'turbo', '1510FFFF');
  const [a, b] = game.ships;
  game.field.splice(0, game.field.length,
    { kind: 'item', x: 0.49, at: 0.025, roll: 0.5 },
    { kind: 'boost', x: 0.38, at: 0.04, roll: 0.5 },
  );
  for (let i = 0; i < 75; i++) {
    game.step();
    assert.equal(b.x, 0.75);
    assert.ok(a.vx >= 0 && a.vx <= 0.115);
    assert.ok(a.x <= 0.38);
  }
  assert.ok(a.x > 0.35);
});

test('A rock can be missed, hit or blocked, and a damaged ship restarts', () => {
  for (const outcome of ['miss', 'hit', 'shield']) {
    const game = Race.create(Race.parse('A,B'), 'low', 'normal', 'ABCD1234');
    const ship = game.ships[0];
    const rock = {
      x: outcome === 'miss' ? 0.5 : ship.x,
      kind: 'rock',
      at: 0.0001,
      roll: 0.5,
      used: false,
    };
    game.field.splice(0, game.field.length, rock);
    if (outcome === 'shield') ship.shield = 1;
    game.step();
    assert.equal(rock.used, outcome !== 'miss');
    assert.equal(game.itemBlockCount, outcome === 'shield' ? 1 : 0);
    assert.equal(ship.stun > 0, outcome === 'hit');
    if (outcome === 'hit') {
      const stopped = ship.progress;
      for (let i = 0; i < 20; i++) game.step();
      assert.equal(ship.progress, stopped);
      for (let i = 0; i < 20; i++) game.step();
      assert.ok(ship.progress > stopped && ship.immune > 0 && ship.boost > 0);
    }
  }
});

test('A pursuing ship locks onto the leader and its missile disables the engine', () => {
  const game = Race.create(Race.parse('A,B'), 'medium', 'normal', 'FEDCBA98');
  game.field.length = 0;
  const [front, back] = game.ships;
  front.base = 0.041;
  back.base = 0.018;
  for (let i = 0; i < 100 && !game.projectiles.length; i++) game.step();
  const p = game.projectiles[0];
  assert.equal(p.source, back);
  assert.equal(p.target, front);
  assert.ok(p.start < front.progress);
  for (let i = 0; i < 60 && game.projectiles.length; i++) game.step();
  assert.ok(front.stun > 0);
  assert.ok(
    front.events.some((e) => e.type === 'item_hit' && e.item === 'MISSILE' && e.sourceId === back.id),
  );
});
