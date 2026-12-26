// node --test scripts/test_ladder_game.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../ladder-game/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const Ladder = new Function(source + '\nreturn Ladder;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const labels = Roster.labels(Array(count).fill('가'));
  const match = new Ladder.Match(labels, options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 150) {
    match.step();
    wall += Ladder.DT / match.slow;
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events, wall };
}

test('One seed replays one match, event for event', () => {
  for (const count of [2, 7, 40, 100]) {
    const once = () => {
      const { match, events } = play(count, { winners: 1, length: 'short' }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.x, p.y, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends with exactly the requested winners and a complete ranking', () => {
  for (const count of [2, 3, 6, 10, 11, 12, 36, 44, 45, 100]) {
    for (const winners of [1, 2, 3, 4, 5].filter(n => n < count)) {
      for (const [length, tricks] of [['short', 'wild'], ['normal', 'normal'], ['long', 'calm']]) {
        const name = `${count} players, ${winners} winners, ${length}, ${tricks}`;
        const { match, events, wall } = play(count, { winners, length, tricks }, winners * 7 + count, m => {
          for (const p of m.players) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), name);
        });
        assert.equal(match.phase, 'done', name);
        assert.ok(wall > 20 && wall < 60, `${name}: ${wall.toFixed(1)}s`);
        assert.equal(match.result.length, count, name);
        assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
        assert.deepEqual(match.result.map(p => p.place), Array.from({ length: count }, (_, i) => i + 1), name);
        assert.deepEqual(match.result.map(p => p.state === 'safe'), match.result.map((_, i) => i < winners), name);
        assert.deepEqual(events.find(e => e.type === 'arrive').ids, match.result.slice(0, winners).map(p => p.id), name);
        // Nobody who fell at a gate is placed ahead of somebody who came through.
        const last = match.leg.carts.flatMap(c => c.members.map(p => p.id));
        assert.deepEqual(match.result.slice(0, last.length).map(p => p.id).sort(), last.sort(), name);
      }
    }
  }
});

test('Any number of people fits through the gates', () => {
  for (let count = Ladder.SOLO + 1; count <= 100; count++) for (let winners = 1; winners <= 5; winners++) {
    const plan = Ladder.gate(count, winners), [low, high] = plan ? Ladder.range(count, plan.lanes, plan.pass) : [];
    assert.ok(plan && low > winners && low < count && high <= (count <= Ladder.CROWD ? Ladder.SOLO : Ladder.CROWD), `${count} people, ${winners} winners`);
  }
});

test('It is a true ladder: following the lines from the top gives the result', () => {
  for (const [count, games] of [[2, 30], [6, 40], [10, 30], [30, 10], [100, 5]]) for (let game = 0; game < games; game++) {
    const name = `${count} players, game ${game}`;
    const { match } = play(count, { winners: 1 + game % Math.min(5, count - 1), length: 'normal', tricks: 'wild' }, 700 + game, m => {
      // One bucket to a lane at any time.
      assert.equal(new Set(m.leg.carts.map(c => c.lane)).size, m.leg.lanes, name);
    });
    for (const leg of match.legs) {
      // A pencil on paper: no moments, no buckets, only the order of what is met.
      const at = leg.carts.map(c => c.i);
      for (const it of leg.items) {
        for (let i = 0; i < at.length; i++) {
          if (it.type === 'twist') { if (at[i] >= it.a && at[i] <= it.b) at[i] = it.a + it.b - at[i]; }
          else if (it.type === 'belt') at[i] = (at[i] + it.dir * it.by + leg.lanes) % leg.lanes;
          else if (it.real) at[i] += at[i] === it.lane ? 1 : at[i] === it.lane + 1 ? -1 : 0;
        }
      }
      assert.deepEqual(leg.carts.map(c => c.lane), at, name);
      // A lane is never needed for two things at once.
      for (const [i, a] of leg.items.entries()) for (const b of leg.items.slice(i + 1)) {
        const lanes = o => o.type === 'belt' ? [0, leg.lanes - 1] : o.type === 'twist' ? [o.a, o.b] : [o.lane, o.lane + 1];
        const [p, q] = lanes(a), [r, s] = lanes(b), busy = a.type === 'twist' ? Ladder.TWIST : a.type === 'belt' ? Ladder.BELT + .6 : Ladder.CROSS + .46;
        if (p <= s && r <= q) assert.ok(b.t - a.t > busy - .001, `${name}: ${a.type} and ${b.type} ${(b.t - a.t).toFixed(2)}s apart`);
      }
    }
  }
});

test('The opening shuffle puts every name on every lane equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) {
    const match = new Ladder.Match(['a', 'b', 'c', 'd', 'e'], { length: 'short', tricks: 'calm' }, stream(i));
    for (const p of match.players) seen[p.id * count + p.cart.lane]++;
  }
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the match never looks at who somebody is', () => {
  for (const [count, winners, games] of [[6, 1, 40], [12, 3, 20], [60, 5, 4]]) {
    // Same match, but the draws used by the shuffle (the first n - 1) come from another stream.
    const bySlot = (game, other) => {
      const main = stream(game), swap = stream(other + game);
      let n = 0;
      const random = () => {
        const value = main(), instead = swap();
        return n++ < count - 1 ? instead : value;
      };
      const { match, events } = play(count, { winners, length: 'short' }, 0, null, random);
      const slots = list => list?.map(id => match.byId[id].slot);
      const log = events.map(({ ids, old, ...rest }) => ({ ...rest, ids: slots(ids), old: slots(old) }));
      return { seating: match.players.map(p => p.id).join(), log: JSON.stringify([log, match.result.map(p => p.slot)]) };
    };
    let moved = 0;
    for (let game = 0; game < games; game++) {
      const a = bySlot(game, 1000), b = bySlot(game, 2000);
      moved += a.seating !== b.seating;
      assert.equal(a.log, b.log);
    }
    assert.ok(moved > games * .9);
  }
});

test('Everybody wins equally often, with and without gates', () => {
  for (const [count, winners, matches] of [[5, 1, 1500], [13, 2, 1300]]) {
    const wins = Array(count).fill(0);
    for (let i = 0; i < matches; i++) for (const p of play(count, { winners, length: 'short' }, 9000 + i).match.result.slice(0, winners)) wins[p.id]++;
    const mean = matches * winners / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
    // 99.9th percentiles of chi-square with four and twelve degrees of freedom.
    assert.ok(chi < (count === 5 ? 18.47 : 32.91), `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
  }
});

test('The draw stays open until the last rung', () => {
  const matches = 300;
  let half = 0, late = 0, turns = 0;
  for (let i = 0; i < matches; i++) {
    let middle = null, end = null;
    const { match } = play(6, { winners: 1, length: 'normal' }, 500 + i, m => {
      if (middle === null && m.time > m.end / 2) middle = m.leg.holders[0].members[0].id;
      if (end === null && m.time > m.leg.spot - .1) end = m.leg.holders[0].members[0].id;
    });
    half += middle === match.result[0].id;
    late += end === match.result[0].id;
    turns += match.turns;
  }
  assert.ok(half / matches < .35, `the half-time leader won ${half} of ${matches}`);
  assert.ok(late / matches > .38 && late / matches < .62, `the leader before the last rung won ${late} of ${matches}`);
  assert.ok(turns / matches > 6, `${turns / matches} changes per match`);
});
