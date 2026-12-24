// node --test scripts/test_school_dance.cjs
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { Lesson, DT } = require('../school-dance/lesson.js');

function stream(seed) {
  let s = Math.imul(seed + 1, 0x9e3779b1) | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function play(count, goal, random, watch) {
  const lesson = new Lesson(count, goal, typeof random === 'number' ? stream(random) : random);
  const events = [];
  let wall = 0;
  while (lesson.phase !== 'done' && wall < 150) {
    lesson.step();
    wall += DT / lesson.slow;
    events.push(...lesson.events.splice(0));
    watch?.(lesson, wall);
  }
  return { lesson, events, wall };
}

test('Every class size and winner count ends in time with a complete ranking', () => {
  for (let count = 2; count <= 36; count++)
    for (let goal = 1; goal <= Math.min(10, count - 1); goal++)
      for (let seed = 0; seed < 3; seed++) {
        const name = `${count} pupils, ${goal} winners, seed ${seed}`;
        const { lesson, events, wall } = play(count, goal, count * 1000 + goal * 10 + seed);
        assert.equal(lesson.phase, 'done', name);
        assert.ok(wall < 60, `${name}: ${wall.toFixed(1)}s`);
        assert.equal(lesson.alive.length, goal, name);
        const ranks = lesson.pupils.map((p) => p.rank).sort((a, b) => a - b);
        assert.deepEqual(ranks, [...Array(goal).fill(1), ...Array.from({ length: count - goal }, (_, i) => goal + 1 + i)], name);
        assert.deepEqual([...lesson.order].sort((a, b) => a - b), Array.from({ length: count }, (_, i) => i), name);
        assert.equal(events.filter((e) => e.type === 'out').length, count - goal, name);
        assert.ok(lesson.pupils.every((p) => Number.isFinite(p.w)), name);
        // The finale is always a duel, and one of the two loses it.
        assert.equal(events.filter((e) => e.type === 'call').length, 1, name);
        assert.ok(lesson.pair.includes(lesson.duel.loser), name);
        assert.ok(!lesson.pupils.some((p) => p.reason === '시간 초과'), name);
      }
});

test('Nobody leaves without a warning before the last lesson, nor in the first fifth', () => {
  for (let seed = 0; seed < 400; seed++) {
    const cards = new Map();
    let kind = '', first = 0, now = 0;
    const { events } = play(6, 1, seed);
    for (const e of events) {
      if (e.type === 'round') kind = e.kind;
      if (e.type === 'call') kind = 'final';
      if (e.type === 'card') cards.set(e.i, true);
      if (e.type === 'right' && e.wiped) cards.delete(e.i);
      if (e.type === 'out' && !['strict', 'final'].includes(kind)) assert.ok(cards.get(e.i), `seed ${seed}`);
    }
    const { wall } = play(6, 1, seed, (lesson, t) => { now = t; if (!first && lesson.alive.length < 6) first = t; });
    assert.ok(first / wall > 0.2, `seed ${seed}: out after ${first.toFixed(1)}s of ${now.toFixed(1)}s`);
  }
});

test('A small class loses its pupils one look at a time', () => {
  const matches = 600;
  let pairs = 0;
  for (const count of [4, 6, 9, 36])
    for (let seed = 0; seed < (count === 6 ? matches : 100); seed++) {
      let start = count, now = count, worst = 0;
      const { events } = play(count, 1, 5000 + seed);
      for (const e of events) {
        if (e.type === 'out') now = e.left;
        if (e.type === 'turn' && !e.final || e.type === 'call') {
          if (start <= 6) worst = Math.max(worst, start - now);
          start = now;
        }
      }
      assert.ok(worst <= 2, `${count} pupils, seed ${seed}: ${worst} at once`);
      if (count === 6) pairs += worst === 2;
    }
  assert.ok(pairs / matches < 0.28, `two at once in ${pairs} of ${matches}`);
});

test('Replays reproduce every event', () => {
  for (const [count, goal, seed] of [[2, 1, 0], [6, 1, 7], [36, 1, 81], [36, 10, 4000]]) {
    const once = () => JSON.stringify([play(count, goal, seed).events, play(count, goal, seed).lesson.pupils]);
    assert.equal(once(), once());
  }
  assert.notDeepEqual(play(6, 1, 5).events, play(6, 1, 6).events);
});

test('After the seating nobody is treated by name or order of entry', () => {
  for (const [count, goal, matches] of [[6, 1, 40], [12, 3, 15], [36, 5, 5]]) {
    // Same lesson, but the draws of the seating plan (the first n - 1) come from another stream.
    const bySeat = (seed, other) => {
      const main = stream(seed), swap = stream(seed + other);
      let n = 0;
      const { lesson, events } = play(count, goal, () => {
        const value = main(), instead = swap();
        return n++ < count - 1 ? instead : value;
      });
      return { plan: lesson.order.join(), log: JSON.stringify([events, lesson.alive.map((p) => p.slot)]) };
    };
    let moved = 0;
    for (let i = 0; i < matches; i++) {
      const a = bySeat(i, 1000), b = bySeat(i, 2000);
      moved += a.plan !== b.plan;
      assert.equal(a.log, b.log);
    }
    assert.ok(moved >= matches * 0.9);
  }
});

test('Everybody wins equally often', () => {
  const count = 6, matches = 3000, wins = Array(count).fill(0);
  for (let i = 0; i < matches; i++) wins[play(count, 1, 40000 + i).lesson.alive[0].who]++;
  const mean = matches / count, chi = wins.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
  // 99.9th percentile of chi-square with five degrees of freedom.
  assert.ok(chi < 20.52, `${wins.join(' ')} chi2=${chi.toFixed(2)}`);
});

test('Being ahead is no guarantee, neither at half time nor in the finale', () => {
  const matches = 600;
  let ahead = 0, calm = 0, clean = 0, uneven = 0;
  for (let i = 0; i < matches; i++) {
    const seen = [];
    let cards, shaking;
    const { lesson, wall } = play(6, 1, 70000 + i, (l, t) => {
      seen.push([t, l.alive.slice().sort((a, b) => a.cards - b.cards || a.spots - b.spots || a.slot - b.slot)[0]]);
      if (l.phase === 'duel') {
        cards ??= l.pair.map((p) => p.cards);
        if (l.duel.stage === 'edge') shaking ??= [l.duel.wa, l.duel.wb];
      }
    });
    const winner = lesson.alive[0];
    ahead += seen.find(([t]) => t >= wall / 2)[1] === winner;
    calm += lesson.pair[shaking[0] < shaking[1] ? 0 : 1] === winner;
    if (cards[0] !== cards[1]) { uneven++; clean += lesson.pair[cards[0] < cards[1] ? 0 : 1] === winner; }
  }
  assert.ok(ahead / matches < 0.36, `half-time leader won ${ahead} of ${matches}`);
  assert.ok(calm / matches > 0.4 && calm / matches < 0.65, `calmer finalist won ${calm} of ${matches}`);
  assert.ok(clean / uneven > 0.35 && clean / uneven < 0.65, `finalist without a card won ${clean} of ${uneven}`);
});
