// node --test scripts/test_neon_race.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../neon-race/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const Neon = new Function(source + '\nreturn Neon;')();

// A fixed key instead of a random one: these tests always see the same races.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(names, options, key, watch, random = stream(key)) {
  const race = new Neon.Race(typeof names === 'number' ? Array.from({ length: names }, (_, i) => 'p' + i) : names, options, random);
  const events = [];
  let wall = 0;
  while (race.phase !== 'done' && wall < 150) {
    race.step();
    wall += Neon.DT / race.slow;
    events.push(...race.events);
    race.events = [];
    watch?.(race);
  }
  return { race, events, wall };
}

test('The simulation never touches the page, the clock or Math.random', () => {
  assert.doesNotMatch(source, /document|window|performance|Date\b|innerWidth/);
  assert.equal((source.match(/Math\.random/g) || []).length, 1); // default argument only
});

test('One seed replays one race, event for event', () => {
  for (const count of [2, 6, 60]) {
    const once = () => {
      const { race, events } = play(count, { length: 10000, density: 60 }, count);
      return JSON.stringify([events, race.result.map(p => [p.name, p.x, p.y, p.finishTime])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends in time with a complete ranking and a winner over the line', () => {
  let key = 0;
  for (const count of [2, 3, 6, 25, 60]) for (const length of [3000, 10000, 30000]) for (const density of [20, 100]) {
    const name = `${count} cars, ${length}, density ${density}`;
    const { race, events, wall } = play(count, { length, density }, key++);
    assert.equal(race.phase, 'done', name);
    assert.ok(wall < 57.7, `${name}: ${wall.toFixed(1)} s`); // plus 2.25 s of countdown
    assert.ok(wall > 24, `${name}: ${wall.toFixed(1)} s`);
    assert.equal(new Set(race.result.map(p => p.name)).size, count, name);
    assert.ok(race.players.every(p => [p.x, p.y, p.vx, p.vy, p.heat].every(Number.isFinite)), name);
    assert.ok(race.result[0].finished && race.result[0] === race.winner, name);
    race.result.slice(1).forEach((p, i) => {
      const q = race.result[i];
      assert.ok(q.finished && (!p.finished || q.finishTime <= p.finishTime) || !p.finished && q.x >= p.x, name);
    });
    assert.equal(events.filter(e => e.type === 'win').length, 1, name);
    assert.equal(events.filter(e => e.type === 'final').length, 1, name);
  }
});

test('The grid shuffle puts every name in every place equally often', () => {
  const count = 5, deals = 6000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) for (const p of new Neon.Race([0, 1, 2, 3, 4], {}, stream(i)).players) seen[p.name * count + p.index]++;
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the race never looks at who somebody is', () => {
  const swap = ['가', '나 1', 'Zoe', '다', '나 2', '아주 긴 이름'];
  for (let game = 0; game < 20; game++) {
    const run = names => { const { race, events } = play(names, {}, 300 + game); return JSON.stringify([events, race.result.map(p => p.index)]); };
    assert.equal(run(6), run(swap));
  }
});

test('Everybody wins equally often', () => {
  const count = 6, races = 900, wins = Array(count).fill(0);
  for (let i = 0; i < races; i++) wins[play([0, 1, 2, 3, 4, 5], { length: 3000 }, 9000 + i).race.result[0].name]++;
  const mean = races / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with five degrees of freedom.
  assert.ok(chi < 20.52, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('The race stays open, and the finish is close', () => {
  const races = 240;
  let half = 0, last = 0, final = 0, changes = 0;
  const gaps = [];
  for (let i = 0; i < races; i++) {
    let order = null, ahead = null;
    const { race } = play(6, {}, 500 + i, r => {
      if (!order && r.head.x > (r.start + r.length) / 2) order = r.standings();
      if (!ahead && r.phase === 'final') ahead = r.head;
    });
    half += order[0] === race.winner;
    last += order[5] === race.winner;
    final += ahead === race.winner;
    changes += race.changes;
    gaps.push(race.result[1].finishTime - race.result[0].finishTime);
  }
  gaps.sort((a, b) => a - b);
  assert.ok(half / races < .3, `half-time leader won ${half} of ${races}`);
  assert.ok(last / races > .06, `last at half time won ${last} of ${races}`);
  assert.ok(final / races < .42, `first into the last straight won ${final} of ${races}`);
  assert.ok(changes / races > 9, `${changes / races} new leaders per race`);
  assert.ok(gaps[races / 2] < .1, `median margin ${gaps[races / 2]}`);
});

test('A duel of two is not decided before the last straight', () => {
  const races = 300;
  let final = 0;
  for (let i = 0; i < races; i++) {
    let ahead = null;
    const { race } = play(2, {}, 4000 + i, r => { if (!ahead && r.phase === 'final') ahead = r.head; });
    final += ahead === race.winner;
  }
  assert.ok(final / races < .67, `first into the last straight won ${final} of ${races}`);
});
