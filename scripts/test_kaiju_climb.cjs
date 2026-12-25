// node --test scripts/test_kaiju_climb.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');
const SeededDraw = require('../assets/seeded-draw.js');

// The game is a single HTML file, so take the simulation straight out of the page.
const html = fs.readFileSync(path.join(__dirname, '../kaiju-climb/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const Kaiju = new Function(source + '\nreturn Kaiju;')();

// A fixed key instead of a random one: these tests always see the same matches.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}

function play(count, options, key, watch, random = stream(key)) {
  const labels = Roster.labels(Array(count).fill('가'));
  const match = new Kaiju.Match(labels, options, random);
  const events = [];
  let wall = 0;
  while (match.phase !== 'done' && wall < 150) {
    match.step();
    wall += Kaiju.DT / match.slow;
    const fresh = match.events;
    events.push(...fresh);
    match.events = [];
    watch?.(match, fresh, wall);
  }
  return { match, events, wall };
}

const alive = match => match.players.filter(p => p.state !== 'out');

test('One seed replays one match, event for event', () => {
  for (const count of [2, 7, 40, 100]) {
    const once = () => {
      const { match, events } = play(count, { winners: 1, lives: 2, length: 'short' }, count);
      return JSON.stringify([events, match.result.map(p => [p.id, p.x, p.y, p.stats])]);
    };
    assert.equal(once(), once());
  }
});

test('Every setting ends in time with exactly as many winners as asked for', () => {
  for (const count of [2, 3, 6, 30, 100]) {
    for (const winners of [1, 2, 3, 5].filter(n => n < count)) {
      for (const [lives, length, limit] of [[1, 'short', 36], [2, 'normal', 50], [3, 'long', 62]]) {
        const name = `${count} players, ${winners} winners, ${lives} lives, ${length}`;
        const { match, events, wall } = play(count, { winners, lives, length }, winners * 7 + lives, m => {
          if (!m.players.every(p => Number.isFinite(p.x) && Number.isFinite(p.y))) assert.fail(`${name}: lost somebody at ${m.time.toFixed(2)}s`);
        });
        assert.equal(match.phase, 'done', name);
        assert.ok(wall <= limit, `${name}: ${wall.toFixed(1)}s`);
        assert.deepEqual(events.filter(e => e.type === 'win').map(e => e.id), match.result.slice(0, winners).map(p => p.id), name);
        assert.equal(new Set(match.result.map(p => p.id)).size, count, name);
        assert.deepEqual(match.result.map(p => p.rank), Array.from({ length: count }, (_, i) => i + 1), name);
        // Everybody else leaves once, and whoever leaves first is last.
        const out = events.filter(e => e.type === 'out');
        assert.deepEqual(out.map(e => e.place), Array.from({ length: count - winners }, (_, i) => count - i), name);
        assert.deepEqual(out.map(e => e.id), match.result.slice(winners).map(p => p.id).reverse(), name);
      }
    }
  }
});

test('The opening shuffle puts every name in every place equally often', () => {
  const count = 5, deals = 10000, seen = Array(count * count).fill(0);
  for (let i = 0; i < deals; i++) {
    const match = new Kaiju.Match(['a', 'b', 'c', 'd', 'e'], {}, stream(i));
    for (const p of match.players) seen[p.id * count + p.slot]++;
  }
  const mean = deals / count, chi = seen.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with sixteen degrees of freedom.
  assert.ok(chi < 39.25, `${seen.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('After the shuffle the match never looks at who somebody is', () => {
  for (const [count, winners, games] of [[6, 1, 60], [12, 3, 12], [40, 5, 3]]) {
    // Same match, but the draws used by the shuffle (the first n - 1) come from another stream.
    const bySlot = (game, other) => {
      const main = stream(game), swap = stream(other + game);
      let n = 0;
      const random = () => {
        const value = main(), instead = swap();
        return n++ < count - 1 ? instead : value;
      };
      const { match, events } = play(count, { winners, lives: 2, length: 'short' }, 0, null, random);
      const slot = id => id >= 0 ? match.byId[id].slot : id;
      const log = events.map(({ id, by, on, from, ...rest }) => ({ ...rest, id: slot(id), by: slot(by ?? -1), on: slot(on ?? -1), from: slot(from ?? -1) }));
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

test('Everybody wins equally often', () => {
  const count = 5, matches = 1500, wins = Array(count).fill(0);
  for (let i = 0; i < matches; i++) wins[play(count, { winners: 1, lives: 2, length: 'short' }, 9000 + i).match.result[0].id]++;
  const mean = matches / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with four degrees of freedom.
  assert.ok(chi < 18.47, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('The climb stays open until the last seconds', () => {
  const matches = 120;
  let half = 0, late = 0, changes = 0, first = Infinity;
  for (let i = 0; i < matches; i++) {
    let leader = null;
    const led = [];
    const { match, events, wall } = play(8, { winners: 1, lives: 2, length: 'normal' }, 500 + i, (m, fresh, now) => {
      if (leader === null && m.time >= m.T / 2) leader = m.leader;
      led.push([now, m.leader]);
      if (fresh.some(e => e.type === 'out')) first = Math.min(first, now);
    });
    const winner = match.result[0].id, end = wall - (match.time - match.winTime);
    half += leader === winner;
    late += led.findLast(([now]) => now <= end - 3)[1] === winner;
    changes += events.filter(e => e.type === 'lead').length;
  }
  assert.ok(changes / matches > 10, `${changes / matches} lead changes per match`);
  assert.ok(half / matches < .4, `half-time leader won ${half} of ${matches}`);
  assert.ok(late / matches < .75, `leader three seconds before the end won ${late} of ${matches}`);
  assert.ok(first > 5, `somebody was out after ${first.toFixed(1)}s`);
});

test('Nobody is out while they have a chance left', () => {
  for (const [count, games] of [[8, 60], [40, 12]]) {
    for (const lives of [1, 2, 3]) {
      for (let game = 0; game < games; game++) {
        const falls = Array(count).fill(0), name = `${count} players, ${lives} lives, game ${game}`;
        play(count, { winners: 1, lives, length: 'normal' }, 7000 + game, (m, fresh) => {
          for (const e of fresh) {
            if (e.type === 'off') { falls[e.id]++; assert.equal(e.out, falls[e.id] === lives, name); }
            if (e.type === 'out' && m.phase === 'climb') assert.equal(falls[e.id], lives, name);
          }
        });
      }
    }
  }
});

test('A small group reaches the head complete', () => {
  // Three snacks on top of the winners, two in a short match.
  for (const [winners, length, spare] of [[1, 'normal', 3], [2, 'long', 3], [1, 'short', 2], [5, 'short', 2]]) {
    for (let count = winners + 1; count <= winners + spare; count++) {
      for (let game = 0; game < 25; game++) {
        const { events } = play(count, { winners, lives: 1, length }, 4000 + game);
        assert.equal(events.find(e => e.type === 'feast').left, count, `${count} players, ${winners} winners, ${length}, game ${game}`);
      }
    }
  }
});

test('The sea only ever takes whoever is lowest', () => {
  let swept = 0;
  for (const [count, games] of [[8, 80], [40, 15], [100, 4]]) {
    for (let game = 0; game < games; game++) {
      play(count, { winners: 1, lives: 2, length: 'short' }, 2000 + game, (m, fresh) => {
        const gone = fresh.filter(e => e.type === 'swept').map(e => m.byId[e.id]);
        if (!gone.length) return;
        assert.equal(gone.length, 1);
        const lowest = Math.min(...alive(m).map(p => p.u));
        assert.ok(gone[0].u <= lowest, `${count} players, game ${game}: ${gone[0].u.toFixed(1)} went before ${lowest.toFixed(1)}`);
        swept++;
      });
    }
  }
  assert.ok(swept > 300, `${swept} swept`);
});

test('The monster eats exactly the ones too many', () => {
  let grabs = 0, misses = 0;
  for (const [count, winners, games] of [[2, 1, 60], [3, 1, 60], [8, 1, 120], [8, 3, 40], [30, 5, 15]]) {
    for (let game = 0; game < games; game++) {
      const name = `${count} players, ${winners} winners, game ${game}`;
      let falling = null, order = null;
      const { events } = play(count, { winners, lives: 2, length: 'short' }, 6000 + game, (m, fresh) => {
        for (const e of fresh) {
          if (e.type === 'toss') falling = e.id;
          if (e.type === 'switch') { assert.equal(e.id, falling, name); falling = e.on; grabs++; }
          // Whoever drops into the mouth is the one that everybody saw falling.
          if (e.type === 'gulp') { assert.equal(e.id, falling, name); falling = null; }
          if (e.type === 'snap') { assert.equal(e.id, falling, name); falling = null; misses++; }
        }
        // The board must not know about a grab before it happens.
        if (falling !== null && m.round?.stage === 'toss') {
          order = m.rank().filter(p => p.state !== 'out');
          assert.equal(order.at(-1).id, falling, name);
        }
      });
      assert.equal(events.filter(e => e.type === 'gulp').length, events.find(e => e.type === 'feast').left - winners, name);
    }
  }
  assert.ok(grabs > 60, `${grabs} grabs`);
  assert.ok(misses > 60, `${misses} misses`);
});

test('Everybody stays on the skin, whatever the monster does', () => {
  const spot = {};
  for (const [count, games] of [[8, 25], [60, 3]]) {
    for (let game = 0; game < games; game++) {
      let n = 0;
      play(count, { winners: 1, lives: 3, length: 'long' }, 8000 + game, m => {
        if (n++ % 6) return;
        // The outline that the page draws, from the tail to the nose.
        const skin = [];
        for (let k = 0; k <= Kaiju.Body.NOSE; k += .05) { Kaiju.Body.at(m.bones, k, spot); skin.push([spot.x, spot.y]); }
        for (const p of m.players) {
          const seated = p.state === 'perch';
          if (!seated && !(p.state === 'climb' && p.h <= 0)) continue;
          const gap = Math.min(...skin.map(([x, y]) => Math.hypot(p.x - x, p.y - y)));
          const reach = seated ? Kaiju.R + 60 : p.z * Kaiju.Body.deep(Kaiju.Body.param(p.u)) + Kaiju.R + 3;
          assert.ok(gap <= reach, `${count} players, game ${game}, ${m.phase} ${m.time.toFixed(1)}s: ${gap.toFixed(0)} away, ${reach.toFixed(0)} allowed`);
        }
      });
    }
  }
});

test('The first tail whip throws the last one to the front', () => {
  const matches = 200, count = 8;
  let ahead = 0, lead = 0;
  for (let i = 0; i < matches; i++) {
    let last = null, whip = 0;
    play(count, { winners: 1, lives: 2, length: 'normal' }, 11000 + i, (m, fresh) => {
      const thrown = fresh.filter(e => e.type === 'thrown').map(e => m.byId[e.id]);
      if (thrown.length && !whip) {
        whip = m.time;
        last = thrown.sort((a, b) => a.f.u - b.f.u)[0];
      }
      // Everybody has landed by then.
      if (whip && last && m.time > whip + 1.9) {
        const place = m.rank().indexOf(last);
        ahead += place < count / 2;
        lead += place === 0;
        last = null;
      }
    });
  }
  assert.ok(ahead / matches > .8, `the last one landed in the front half ${ahead} of ${matches} times`);
  assert.ok(lead / matches > .35, `the last one took the lead ${lead} of ${matches} times`);
});
