const assert = require('node:assert/strict');
const test = require('node:test');
const Battle = require('../disk-shove/battle.js');

test('Parsing keeps duplicate entries distinct and rejects excess entries', () => {
  assert.deepEqual(Battle.parse(' 영수*2 ,\n 영수 1,영희,영희'), [
    '영수 2',
    '영수 3',
    '영수 1',
    '영희 1',
    '영희 2',
  ]);
  assert.equal(Battle.parse('a*60').length, 60);
  assert.equal(Battle.parse('a*60,b'), null);
  assert.equal(Battle.parse('a*99999999999999999999999'), null);
  assert.deepEqual(Battle.parse(' ,\n '), []);
});

function simulate(names, goal, tempo, seed) {
  const game = Battle.create(names, goal, tempo, seed);
  const events = [];
  let shown = 0;
  while (game.phase !== 'done') {
    const before = game.alive.length;
    for (const e of game.step()) {
      if (e.kind === 'out') {
        assert.ok(Math.hypot(e.x, e.y) >= game.radius - Battle.BITE - 1e-3, 'people only fall over an edge');
        assert.ok(['fall'].includes(e.p.state));
        assert.equal(e.p.eliminatedAt, game.time);
      }
      events.push([game.tick, e.kind, e.p?.id, e.a, e.b].map((v) => v?.id ?? v));
    }
    shown += Battle.dt / game.slow;
    assert.ok(shown < 62, 'a match ends in about a minute');
    assert.ok(game.alive.length >= goal && game.alive.length <= before);
    assert.equal(game.alive.length + game.out.length, names.length);
    for (const p of game.alive) assert.ok(Number.isFinite(p.x + p.y + p.vx + p.vy + p.r));
  }
  const order = [...game.alive, ...game.out.slice().reverse()];
  assert.equal(new Set(order.map((p) => p.id)).size, names.length);
  assert.equal(game.alive.length, goal);
  order.forEach((p, i) => assert.equal(p.rank, i + 1));
  assert.ok(game.out.every((p, i) => !p.alive && (!i || game.out[i - 1].eliminatedAt <= p.eliminatedAt)));
  assert.deepEqual(game.step(), []);
  return { hash: game.hash, events, shown, slots: order.map((p) => p.slot), order: order.map((p) => p.id) };
}
const crowd = (n) => Battle.parse('참가자*' + n);

test('Replays reproduce every event and rank at all tempos', () => {
  for (const count of [2, 3, 6, 20, 36, 60]) {
    for (const tempo of ['rapid', 'standard', 'cinematic']) {
      for (const goal of new Set([1, Math.min(5, count - 1)])) {
        const run = () => simulate(crowd(count), goal, tempo, 123456);
        assert.deepEqual(run(), run());
      }
    }
  }
});

test('Names, their order and their length never reach the match', () => {
  for (const seed of [1, 77, 90210]) {
    const a = simulate(['가', '나', '다', '라', '마', '바'], 1, 'standard', seed),
      b = simulate(['Zoe', '아주아주 긴 이름', '1', '라', '가', '김'], 1, 'standard', seed);
    assert.deepEqual(a.events, b.events);
    assert.deepEqual(a.order, b.order);
    assert.notEqual(a.hash, b.hash, 'the code on the screen still covers the names');
  }
});

test('Every place in the list wins equally often', () => {
  const wins = Array(6).fill(0),
    N = 1500;
  for (let i = 0; i < N; i++) wins[simulate(crowd(6), 1, 'standard', 7000 + i).order[0]]++;
  const chi = wins.reduce((sum, w) => sum + (w - N / 6) ** 2 / (N / 6), 0);
  assert.ok(chi < 20.5, 'chi-square ' + chi.toFixed(1) + ' for 5 degrees of freedom');
});

test('A default match opens calmly, stays open and ends on the last platform', () => {
  const N = 300,
    times = [];
  let early = 0,
    half = 0;
  for (let i = 0; i < N; i++) {
    const { shown } = simulate(crowd(6), 1, 'standard', i);
    times.push(shown);
    const game = Battle.create(crowd(6), 1, 'standard', i);
    let t = 0,
      leader = null,
      first = 0,
      final = false;
    while (game.phase !== 'done') {
      for (const e of game.step()) {
        if (e.kind === 'out') first ||= t;
        if (e.kind === 'final') {
          final = true;
          assert.equal(e.left, 2);
        }
      }
      t += Battle.dt / game.slow;
      if (leader === null && t >= shown / 2) leader = game.ranked()[0];
    }
    assert.ok(final);
    if (first < shown * 0.1) early++;
    if (leader.alive) half++;
  }
  times.sort((a, b) => a - b);
  assert.ok(times[N >> 1] > 35 && times[N >> 1] < 50, 'median ' + times[N >> 1].toFixed(1));
  assert.equal(early, 0);
  assert.ok(half / N < 0.38, 'the leader at half-time won ' + ((100 * half) / N).toFixed(0) + '%');
});

test('Waves propagate from the center and impart momentum before ring-out', () => {
  for (const [tempo, first] of [
    ['rapid', 3],
    ['standard', 4.5],
    ['cinematic', 6],
  ]) {
    const game = Battle.create(['A', 'B', 'C', 'D', 'E', 'F'], 1, tempo, 1);
    game.players.forEach((p, i) => Object.assign(p, { x: i ? -360 : 60, y: i * 0.01, vx: 0, vy: 0 }));
    const [a, b] = game.players;
    const settle = () =>
      game.players.forEach((p) => p !== a && Object.assign(p, { x: -200 - p.id * 30, y: p.id * 60 - 200, vx: 0, vy: 0, cool: 9 }));
    settle();
    a.cool = 9;
    game.tick = first / Battle.dt - 1;
    for (let i = 0; i < 2; i++) game.lean[i ? 'x' : 'y'] = 0;
    assert.ok(game.step().some((e) => e.kind === 'pulse'));
    assert.equal(a.wave, 0);
    for (let i = 0; i < 5; i++) game.step();
    assert.equal(a.wave, 1);
    assert.ok(a.vx > 100);
    assert.equal(b.wave, 0);
    assert.equal(game.alive.length, 6);
  }
});

test('Whoever is pushed over the edge first catches the rim', () => {
  const game = Battle.create(['A', 'B', 'C', 'D'], 1, 'standard', 10);
  const p = game.players[2];
  Object.assign(p, { x: 0, y: -game.radius - 4, vx: 0, vy: 0 });
  const [e] = game.step().filter((e) => e.kind === 'cling');
  assert.equal(e.p, p);
  assert.equal(p.state, 'cling');
  assert.equal(p.grip, game.grips - 1);
  assert.equal(game.alive.length, 4);
});

test('The starting lineup fits inside the arena without overlapping', () => {
  for (let n = 2; n <= Battle.max; n++) {
    const game = Battle.create(Battle.parse('A*' + n), 1, 'standard', 42);
    for (const p of game.players) {
      assert.ok(Math.hypot(p.x, p.y) + p.r < game.radius);
      for (const other of game.players) {
        if (p !== other) assert.ok(Math.hypot(p.x - other.x, p.y - other.y) >= p.r + other.r);
      }
    }
  }
});
