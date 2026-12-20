const assert = require('node:assert/strict');
const test = require('node:test');
const Chase = require('../chaser-survival/chase.js');

function simulate(count, goal, hp, seed) {
  const roster = Array.from({ length: count }, (_, id) => ({ id, label: '참가자 ' + id }));
  const game = Chase.match(roster, goal, hp, seed);
  const log = [];

  while (game.alive.length > goal && game.time < 120) {
    const events = game.step();
    for (const { kind, p, type, damage } of events) {
      const a = game.hunter.attack;
      if (kind === 'hit' || kind === 'ko' || kind === 'miss') {
        assert.equal(a.age, a.contact);
        assert.equal(a.type, type);
        const origin = game.hunter;
        const slam = type === 'slam';
        const dx = p.x - origin.x - (slam ? 0 : a.nx * a.reach);
        const dy = (p.y - origin.y) * Chase.depth - (slam ? 0 : a.ny * a.reach);
        assert.equal(Math.hypot(dx, dy) <= (slam ? Chase.slamRadius : 50), kind !== 'miss');
        if (!slam) assert.equal(a.target, p);
        if (kind === 'miss') assert.equal(damage, undefined);
        else assert.ok(damage > 0);
      }
      log.push([game.time, kind, p.id, type, damage]);
    }
  }
  const time = game.time;
  assert.equal(game.alive.length, goal);
  assert.ok(game.alive.every((p) => p.hp > 0 && p.active));
  assert.equal(game.out.length, count - goal);
  assert.equal(game.out.at(-1).koTime, time);
  game.out.forEach((p, i) => {
    assert.equal(p.rank, count - i);
    assert.equal(p.hp, 0);
    assert.ok(!i || game.out[i - 1].koTime <= p.koTime);
  });
  assert.deepEqual(game.step(), []);
  assert.equal(game.time, time);
  return { log, winners: game.winners().map((p) => p.id) };
}

test('Replaying a seed reproduces every chase, hit, elimination and survivor', () => {
  for (const settings of [
    [2, 1, 3, 0],
    [6, 2, 5, 123],
    [12, 1, 7, 456],
    [60, 10, 10, 789],
  ]) {
    assert.deepEqual(simulate(...settings), simulate(...settings));
  }
});

test('A successful dodge clears the entire attack', () => {
  const { log } = simulate(6, 1, 10, 1337);
  const misses = log.filter(([, kind]) => kind === 'miss');
  assert.ok(misses.length > 0);
  for (const [time, , id] of misses) {
    assert.ok(!log.some(([t, kind, player]) => t === time && player === id && ['hit', 'ko'].includes(kind)));
  }
});

test('A double-glove slam stops at the selected number of survivors even on simultaneous KOs', () => {
  const { log } = simulate(60, 10, 3, 425);
  const knockouts = log.filter(([, kind]) => kind === 'ko');
  assert.ok(knockouts.some(([time], i) => i > 0 && knockouts[i - 1][0] === time));
});

test('Upper arms and forearms keep fixed lengths in guard, at contact and beyond reach', () => {
  for (const side of [-1, 1]) {
    const sx = 7 * side,
      sy = -18;
    for (let angle = 0; angle < Math.PI * 2; angle += 0.11) {
      for (const radius of [0, 1, 7, 14, 15, 40, 200]) {
        const { ex, ey, wx, wy } = Chase.armPose(
          sx,
          sy,
          sx + radius * Math.cos(angle),
          sy + radius * Math.sin(angle),
          side,
        );
        assert.ok(Math.abs(Math.hypot(ex - sx, ey - sy) - Chase.armLength) < 1e-8);
        assert.ok(Math.abs(Math.hypot(wx - ex, wy - ey) - Chase.armLength) < 1e-8);
        assert.ok(Math.hypot(wx - sx, wy - sy) <= 2 * Chase.armLength);
      }
    }
  }
});
test('Small games open with light punches, switch targets and only hit one player per swing', () => {
  const { log } = simulate(6, 1, 10, 1337);
  let lastTarget;
  const contacts = new Set();
  for (const [time, kind, id, type] of log) {
    assert.notEqual(type, 'slam');
    if (kind === 'windup' && time < 7) {
      assert.ok(['jab', 'straight', 'body'].includes(type));
      assert.notEqual(id, lastTarget);
      lastTarget = id;
    }
    if (kind === 'hit' || kind === 'ko') {
      assert.ok(!contacts.has(time));
      contacts.add(time);
    }
    if (kind === 'rush') assert.equal(time, 10);
  }
});
