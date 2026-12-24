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
  const belt = rocks.filter((o) => o.at >= game.belt.from && o.at <= game.belt.to);
  assert.equal(belt.length, 13 + 7 * Race.densities[density] + Math.round(count / 3));
  assert.equal(game.itemUseCount, game.field.filter((o) => o.kind === 'item' && o.used).length);
  assert.equal(game.impactCount, rocks.filter((o) => o.used).length);
  assert.ok(game.missileCount > 0 && game.itemUseCount > 0);
  assert.equal(game.checkpoint, 3);
  assert.equal(game.projectiles.length + game.fort.shots.length, 0);
  assert.equal(game.stage, 'dock');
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
    Object.assign(s, { x: 0.48 + i * 0.04, dry: true, v: 500, speed: 500, progress: 0.9995 + i * 0.00001 });
  });
  g.coasting = true;
  while (g.finishOrder.length < 2 && g.simTime < 1) g.step();
  assert.deepEqual(
    g.finishOrder.map((s) => s.label),
    ['B', 'A'],
  );
  const gap = g.finishOrder[1].finishTime - g.finishOrder[0].finishTime;
  assert.ok(gap > 0 && gap < 0.001);
});

test('Starting pads are a seeded draw, not the order of the names', () => {
  const pads = [0, 0, 0, 0];
  for (let i = 0; i < 800; i++) {
    const g = Race.create(Race.parse('A,B,C,D'), 'low', 'normal', i.toString(16).padStart(8, '0'));
    assert.deepEqual(g.ships.map((s) => s.pad).sort(), [0, 1, 2, 3]);
    pads[g.ships[0].pad]++;
  }
  assert.ok(pads.every((n) => n > 150 && n < 250), pads.join());
});

test('Six pilots win equally often and the race stays open', () => {
  const races = 420,
    wins = Array(6).fill(0),
    clock = [];
  let half = 0,
    dry = 0;
  for (let i = 0; i < races; i++) {
    const g = Race.create(
      Race.parse('영수, 영호, 영식, 영철, 광수, 상철'),
      'medium',
      'normal',
      (i * 2654435 + 17).toString(16).toUpperCase().padStart(8, '0'),
    );
    let middle,
      empty,
      wall = 0;
    while (g.finishOrder.length < 6) {
      g.step();
      wall += Race.dt / g.slow;
      if (!middle && g.order[0].progress > 0.5) middle = g.order[0];
      if (!empty && g.coasting) empty = g.order[0];
    }
    wins[g.finishOrder[0].id]++;
    half += middle === g.finishOrder[0];
    dry += empty === g.finishOrder[0];
    clock.push(wall);
  }
  const chi = wins.reduce((sum, n) => sum + (n - races / 6) ** 2 / (races / 6), 0);
  assert.ok(chi < 20.5, 'chi-square ' + chi);
  assert.ok(half / races < 0.35, 'half-time leader ' + half / races);
  assert.ok(dry / races < 0.45, 'leader out of fuel ' + dry / races);
  assert.ok(Math.min(...clock) > 31 && Math.max(...clock) < 44, 'wall clock');
});

test('In a duel the first ship out of fuel is not the likely winner', () => {
  let ahead = 0;
  for (let i = 0; i < 300; i++) {
    const g = Race.create(Race.parse('A,B'), 'medium', 'normal', (i * 991 + 5).toString(16).padStart(8, '0'));
    while (!g.coasting) g.step();
    const first = g.order[0];
    while (!g.finishOrder.length) g.step();
    ahead += g.finishOrder[0] === first;
  }
  assert.ok(ahead > 105 && ahead < 195, 'won by the leader: ' + ahead + '/300');
});

test('No race exceeds a minute, whatever the settings', () => {
  for (let i = 0; i < 90; i++) {
    const n = 2 + ((i * 13) % 35);
    const g = Race.create(
      Race.parse('파일럿*' + n),
      ['low', 'medium', 'high'][i % 3],
      ['cinematic', 'normal', 'turbo'][Math.floor(i / 3) % 3],
      (i * 48271).toString(16).padStart(8, '0'),
    );
    let wall = 0;
    while (g.finishOrder.length < n && wall < 60) {
      g.step();
      wall += Race.dt / g.slow;
    }
    assert.equal(new Set(g.finishOrder).size, n);
    assert.ok(wall < 54, n + ' ships: ' + wall);
  }
});

test('Pushing off without fuel gives to one what it takes from the other', () => {
  const g = Race.create(Race.parse('A,B'), 'low', 'normal', 'BAD00001');
  const [a, b] = g.ships;
  Object.assign(a, { dry: true, v: 500, speed: 500, progress: 0.9, x: 0.47, push: 0, tank: false, hook: 0, gasUsed: true });
  Object.assign(b, { dry: true, v: 500, speed: 500, progress: 0.9, x: 0.53, push: 9, tank: false, hook: 0, gasUsed: true });
  g.coasting = true;
  const push = g.step().find((e) => e.type === 'push');
  assert.equal(push.ship, a);
  assert.equal(push.otherId, b.id);
  assert.ok(a.v > 520 && b.v < 480);
  assert.ok(b.vx > a.vx);
});

test('The black hole swallows a ship at its centre, throws it out again and spares a shield', () => {
  for (const shield of [0, 5]) {
    const g = Race.create(Race.parse('A,B'), 'low', 'normal', '0000BEEF');
    g.field.length = 0;
    const [a, b] = g.ships;
    Object.assign(a, { progress: g.hole.at - 0.001, x: g.hole.x, shield, stun: 0.01 });
    Object.assign(b, { progress: g.hole.at - 0.01, x: g.hole.x < 0.5 ? 0.95 : 0.05 });
    const types = [];
    for (let i = 0; i < 120; i++) for (const e of g.step()) if (e.ship === a) types.push(e.type);
    assert.equal(types.includes('swallow'), !shield);
    assert.equal(types.includes('spit'), !shield);
    assert.equal(a.lost, 0);
    assert.ok(a.progress > g.hole.at);
  }
});

test('The fortress only hits what is inside its beam', () => {
  let hits = 0;
  for (let i = 0; i < 12; i++) {
    const g = Race.create(Race.parse('A,B,C'), 'low', 'normal', '00C0FF' + (16 + i).toString(16));
    while (g.finishOrder.length < 3) {
      const beams = g.fort.shots.map((s) => s.x);
      for (const e of g.step())
        if (e.type === 'hazard' && e.item === 'BEAM') {
          hits++;
          assert.ok(beams.some((x) => Math.abs(x - e.x) < 0.05));
        }
    }
  }
  assert.ok(hits > 0);
});

test('Before the first arrival a ship outside the gap bounces off the doors', () => {
  const g = Race.create(Race.parse('A,B'), 'low', 'normal', 'ABCD1234');
  const [a, b] = g.ships;
  Object.assign(a, { dry: true, v: 500, speed: 500, progress: 0.9999, x: 0.1 });
  Object.assign(b, { dry: true, v: 500, speed: 500, progress: 0.98, x: 0.5 });
  g.coasting = true;
  const seen = [];
  for (let i = 0; i < 6; i++) seen.push(...g.step().map((e) => e.type));
  assert.ok(seen.includes('door'));
  assert.ok(!a.finished && a.progress < 1);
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
  front.base = 0.028;
  back.base = 0.018;
  for (let i = 0; i < 480 && !game.projectiles.length; i++) game.step();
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
