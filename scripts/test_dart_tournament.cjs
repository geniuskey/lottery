const {test} = require('node:test');
const assert = require('node:assert/strict');
const Darts = require('../dart-tournament/match.js');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

test('All wedges score clockwise from 20, including both multipliers and the bull', () => {
  const order = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
  for (const [i, points] of order.entries()) {
    for (const offset of [-.49,0,.49]) {
      const angle = (i+offset)*Math.PI/10;
      const at = r => Darts.scoreAt(r*Math.sin(angle),-r*Math.cos(angle)).score;
      assert.deepEqual([0,.06,.4,.58,.8,.96,1.01].map(at),[50,25,points,3*points,points,2*points,0]);
    }
  }
});

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const match = new Darts.Match(Roster.labels(Array(count).fill('선수')), options, random);
  const events = [];
  while (match.phase !== 'done' && match.time < 120) {
    match.step();
    events.push(...match.events);
    match.events = [];
    watch?.(match);
  }
  return { match, events };
}

test('One seed replays one match, dart for dart', () => {
  for (const count of [2, 3, 7, 40, 100]) {
    const once = () => {
      const { match, events } = play(count, { rounds: 3, speed: 'normal' }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.sum, p.throws, p.tieKey])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends within a minute with one champion and everybody placed once', () => {
  for (const count of [2, 3, 4, 5, 6, 13, 30, 100]) {
    for (const rounds of [1, 2, 3, 5]) {
      for (const speed of ['slow', 'normal', 'fast']) {
        const name = `${count} players, ${rounds} rounds, ${speed}`;
        const { match, events } = play(count, { rounds, speed }, count * 10 + rounds);
        assert.equal(match.phase, 'done', name);
        assert.ok(match.time < 60, `${name}: ${match.time.toFixed(1)}s`);
        assert.deepEqual(match.result.map(p => p.place), Array.from({ length: count }, (_, i) => i + 1), name);
        assert.equal(match.result[0], match.champion, name);
        assert.equal(match.champion.legs, match.target, name);
        assert.ok(match.result[1].legs < match.target, name);
        // Nobody leaves before the end of a round, and each cut leaves exactly the announced seats.
        let left = count;
        for (const e of events.filter(e => e.type === 'cut')) assert.equal(left -= e.ids.length, e.seats, name);
        assert.equal(left, 2, name);
        for (const e of events.filter(e => e.type === 'land')) {
          const hit = Darts.scoreAt(e.x, e.y);
          assert.equal(e.score, hit.score, name);
          assert.ok(Math.hypot(e.x, e.y) < 1.1, name);
        }
      }
    }
  }
});

test('The lit sectors tell the truth: a dart in one of them saves the thrower, any other does not', () => {
  let saved = 0, lost = 0;
  for (let i = 0; i < 250; i++) {
    play(6, { rounds: 3 }, 100 + i, match => {
      const turn = match.turn;
      if (turn?.stage !== 'settle' || turn.checked || turn.kind !== 'cut') return;
      turn.checked = true;
      const safe = match.standing.findIndex(p => p.id === turn.id) < match.line;
      if (turn.dart.gone || turn.dart.loot) return;
      assert.equal(safe, turn.lit.includes(Darts.region(turn.dart)));
      safe ? saved++ : lost++;
    });
  }
  assert.ok(saved > 200 && lost > 100, `${saved} saved, ${lost} lost`);
});

test('A stolen dart moves its points, all of them, to the thief', () => {
  let steals = 0;
  for (let i = 0; i < 120; i++) {
    play(8, { rounds: 3 }, 900 + i, match => {
      for (const p of match.players) {
        const darts = match.board.filter(d => d.id === p.id && !d.gone);
        assert.equal(p.total, darts.reduce((sum, d) => sum + d.score * d.boost + d.loot, 0));
      }
      steals = Math.max(steals, match.players.reduce((n, p) => n + p.steals, 0));
    });
  }
  assert.ok(steals > 2);
});

test('The opening shuffle puts every name in every slot equally often', () => {
  const count = 6, deals = 12000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) {
    const match = new Darts.Match(['a', 'b', 'c', 'd', 'e', 'f'], {}, stream(i));
    for (const p of match.players) seen[p.id * count + p.slot]++;
  }
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with 25 degrees of freedom.
  assert.ok(chi < 52.6, `chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the match never looks at who somebody is', () => {
  for (const [count, games] of [[2, 20], [6, 60], [40, 6], [100, 2]]) {
    // Same match, but the draws used by the shuffle (the first n - 1) come from another stream.
    const bySlot = (game, other) => {
      const main = stream(game), swap = stream(other + game);
      let n = 0;
      const random = () => {
        const value = main(), instead = swap();
        return n++ < count - 1 ? instead : value;
      };
      const { match, events } = play(count, { rounds: 3 }, 0, null, random);
      const slot = id => id >= 0 ? match.byId[id].slot : id;
      const keys = ['id', 'rival', 'heckler', 'from', 'victim', 'pushed', 'holder', 'first', 'second', 'loser', 'a', 'b'];
      const log = events.map(e => Object.fromEntries(Object.entries(e).map(([k, v]) =>
        [k, k === 'ids' ? v.map(slot) : keys.includes(k) && Number.isInteger(v) ? slot(v) : v])));
      return { seating: match.players.map(p => p.id).join(), log: JSON.stringify([log, match.result.map(p => p.slot)]) };
    };
    let moved = 0;
    for (let game = 0; game < games; game++) {
      const a = bySlot(game, 1000), b = bySlot(game, 2000);
      moved += a.seating !== b.seating;
      assert.equal(a.log, b.log);
    }
    assert.ok(moved >= games * .3);
  }
});

test('Everybody wins equally often, and nobody has won before the last dart', () => {
  const count = 6, matches = 3000, wins = Array(count).fill(0);
  let ahead = 0, favourite = 0, decided = 0;
  for (let i = 0; i < matches; i++) {
    const leaders = [];
    const { match, events } = play(count, { rounds: 3 }, 9000 + i, m => leaders.push(m.result[0].id));
    const winner = match.champion.id;
    wins[winner]++;
    ahead += leaders[leaders.length >> 1] === winner;
    favourite += events.find(e => e.type === 'final').b === winner;
    // The last throw of the match always had a chance to change its winner.
    const last = events.findLast(e => e.type === 'turn');
    decided += last.kind === 'chase' || last.need !== null && last.lit > 0;
  }
  const mean = matches / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with five degrees of freedom.
  assert.ok(chi < 20.5, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
  assert.ok(ahead / matches < .4, `half-time leader wins ${ahead / matches}`);
  assert.ok(Math.abs(favourite / matches - .5) < .15, `first seed wins ${favourite / matches}`);
  assert.ok(decided / matches > .9, `last dart decides in ${decided / matches}`);
});

test('Rank by total, bulls, triples, best dart and finally the draw key', () => {
  const players = Darts.roster(['a','b','c','d','e','f']);
  players[0].tieKey=50;
  players[1].best=60;
  players[2].triples=1;
  players[3].bulls=1;
  players[4].total=1;
  assert.deepEqual(Darts.rank(players).map(p=>p.label),['e','d','c','b','a','f']);
});
