// Each round is a sequence of integer-millisecond intervals. Nothing in the
// draw loop consumes the match RNG or decides where the fuse runs out.
const Relay = (() => {
  const speeds = {
    slow: { fuse: 8400, hold: 880, flight: 460 },
    normal: { fuse: 6100, hold: 580, flight: 365 },
    fast: { fuse: 4150, hold: 390, flight: 285 },
  };
  function match(players, target, speed, seed) {
    const pace = speeds[speed];
    function random() {
      let t = (seed = (seed + 0x6d2b79f5) >>> 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    const alive = players.map((p) => p.id),
      events = [],
      rounds = [];
    let time = 0;
    for (let n = 1; alive.length > target; n++) {
      const final = alive.length === target + 1;
      const rate = Math.max(0.44, 1 - (n - 1) * 0.066);
      const round = {
        n,
        alive: alive.slice(),
        rush: final || time >= 10000,
        fuseMs: Math.round(pace.fuse * rate * (0.86 + random() * 0.28)),
        holds: [],
        passes: [],
      };
      function add(kind, ms, id, to = null) {
        events.push({ kind, start: time, ms, id, to, round });
        time += ms;
      }
      let holder = Math.floor(random() * alive.length);
      add('launch', 490, null, alive[holder]);
      round.start = time;
      round.end = time + round.fuseMs;
      while (time < round.end) {
        const left = round.end - time;
        const urgency = Math.max(0.67, rate) * (left < 1750 ? 0.79 : 1);
        const flightMs = Math.round(pace.flight * Math.max(0.73, urgency));
        let holdMs = Math.round(pace.hold * urgency * (0.6 + random() * 0.8));
        // Always leave enough time to see the catch before an explosion.
        if (left - holdMs - flightMs < 290) holdMs = left;
        add('hold', holdMs, alive[holder]);
        round.holds.push({ holder: alive[holder], holdMs, remainingMs: round.end - time });
        if (time === round.end) break;
        const next = (holder + 1 + Math.floor(random() * (alive.length - 1))) % alive.length;
        round.passes.push({ from: alive[holder], to: alive[next], holdMs, flightMs });
        add('pass', flightMs, alive[holder], alive[next]);
        holder = next;
      }
      round.exploded = alive.splice(holder, 1)[0];
      round.timeMs = time;
      add('blast', final ? 1100 : 950, round.exploded);
      rounds.push(round);
    }
    return { events, rounds, durationMs: time, finishMs: rounds.at(-1).end };
  }
  return { match, speeds };
})();
