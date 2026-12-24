const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

// The rules live in their own script inside the page. It has to run without any page around it.
const html = fs.readFileSync(path.join(__dirname, '../marble-olympics/index.html'), 'utf8');
const source = html.match(/<script id="simulation">([\s\S]*?)<\/script>/)[1];
const shell = { exports: {} };
new Function('module', source)(shell);
const Marbles = shell.exports;
const MAPS = ['chaos', 'pinball', 'funnel'];

function run(names, map, seed, first, watch) {
  const race = new Marbles.Race(names, map, seed >>> 0, first);
  let wall = 0;
  while (race.finished < names.length && race.time < 100) {
    const events = race.step();
    wall += Marbles.STEP / race.tempo;
    watch?.(race, events);
  }
  return { race, wall };
}
const crowd = (n) => Array.from({ length: n }, (_, i) => '구슬' + (i + 1));

test('The simulation uses no clock, no Math.random and no page', () => {
  const code = source.replace(/\/\/.*$/gm, '');
  assert.equal(code.match(/Math\.random|\b(Date|performance|document|window|innerWidth|navigator)\b/), null);
});

test('The same seed gives the same race, tick by tick', () => {
  for (const map of MAPS)
    for (const first of [true, false])
      for (const n of [2, 6, 31, 60]) {
        const trace = () => {
          const log = [];
          const { race } = run(crowd(n), map, 0xc0ffee, first, (r, events) => {
            for (const e of events) log.push(e.type + (e.b ? e.b.id : ''));
            if (r.ticks % 60 === 0) log.push(r.balls.map((b) => b.x + ',' + b.y).join());
          });
          return JSON.stringify([log, race.order().map((b) => [b.id, b.time])]);
        };
        assert.equal(trace(), trace());
      }
});

test('Names do not matter: other people with the same seed get the same race', () => {
  for (let i = 0; i < 12; i++) {
    const seed = i * 7919 + 3;
    const result = (names) => run(names, MAPS[i % 3], seed, i % 2 === 0).race.order().map((b) => b.id + ':' + b.time).join();
    assert.equal(result(['가', '나', '다', '라', '마', '바']), result(['Zoe', '하하하하하', '1', '바', '마', '철수']));
  }
});

test('Starting lanes are drawn by lot', () => {
  const lanes = Array(6).fill(0);
  for (let i = 0; i < 1800; i++) lanes[new Marbles.Race(crowd(6), 'chaos', i * 2654435, true).balls[0].slot]++;
  assert.ok(lanes.every((n) => n > 230 && n < 370), lanes.join());
});

test('Every race ends within a minute with one winner and a complete ranking', () => {
  for (let i = 0; i < 72; i++) {
    const n = 2 + ((i * 17) % 59),
      first = i % 2 === 0;
    const { race, wall } = run(crowd(n), MAPS[i % 3], Math.imul(i + 1, 2654435761), first, (r) => {
      for (const b of r.balls) if (!Number.isFinite(b.x + b.y + b.vx + b.vy)) assert.fail('lost marble');
    });
    const order = race.order();
    assert.equal(race.finished, n);
    assert.equal(new Set(order).size, n);
    assert.equal(order[0], race.winner);
    for (let k = 1; k < n; k++) assert.ok(first ? order[k - 1].time <= order[k].time : order[k - 1].time >= order[k].time);
    // Countdown and celebration add about four seconds.
    assert.ok(wall > 18 && wall < 57, n + ' marbles: ' + wall);
  }
});

test('Six marbles win equally often and half-time decides nothing', () => {
  for (const first of [true, false]) {
    const races = 240,
      wins = Array(6).fill(0);
    let half = 0;
    for (let i = 0; i < races; i++) {
      const leaders = [];
      let decided = 0;
      const { race } = run(crowd(6), MAPS[i % 3], Math.imul(i + 9, 2654435761), first, (r) => {
        if (r.ticks % 30 === 0 && !r.decided) leaders.push(r.order()[0]);
      });
      wins[race.winner.id]++;
      half += leaders[leaders.length >> 1] === race.winner;
    }
    const chi = wins.reduce((sum, n) => sum + (n - races / 6) ** 2 / (races / 6), 0);
    assert.ok(chi < 20.5, 'chi-square ' + chi);
    assert.ok(half / races < 0.35, 'half-time leader ' + half / races);
  }
});

test('The final two start their duel level', () => {
  let ahead = 0;
  for (let i = 0; i < 210; i++) {
    let leader;
    const { race } = run(crowd(6), MAPS[i % 3], Math.imul(i + 77, 2654435761), false, (r) => {
      if (r.duel && r.opened && !leader) leader = r.order()[0];
    });
    assert.ok(race.duel && leader);
    ahead += leader === race.winner;
  }
  assert.ok(ahead > 73 && ahead < 143, 'won by the one ahead: ' + ahead + '/210');
});

test('With a crowd only the first eight in the bowl can come first', () => {
  for (let i = 0; i < 9; i++) {
    const divers = [];
    const { race } = run(crowd(25), MAPS[i % 3], i * 977 + 5, true, (r, events) => {
      for (const e of events) if (e.type === 'dive') divers.push(e.b);
    });
    assert.ok(divers.slice(0, Marbles.FINALISTS).includes(race.winner));
  }
  const { race } = run(crowd(25), 'chaos', 5, false);
  assert.equal(race.quota, 25);
});

test('The sluice waits for the pack, and nobody passes it early', () => {
  for (const map of MAPS)
    run(crowd(20), map, 4242, true, (race) => {
      const gate = race.objects.find((o) => o.type === 'gate');
      if (!gate.open) assert.ok(race.balls.every((b) => b.y < gate.y + 5));
    });
});

test('Nothing falls in while the plug is up', () => {
  run(crowd(6), 'chaos', 99, false, (race, events) => {
    if (events.some((e) => e.type === 'drop')) assert.ok(race.opened || race.duel);
    if (!race.opened)
      for (const b of race.balls) if (b.bowl && !b.time && b.trail.length) assert.ok(race.depth(b) > Marbles.CAP - 5);
  });
});
