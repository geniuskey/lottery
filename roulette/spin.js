'use strict';
// Decides one spin and works out the whole motion before the wheel starts to move.
// The winner is drawn first, uniformly. The run of the wheel is drawn after it and does not know
// the winner: it only fixes how far the wheel turns, so the start of the coast is stretched until
// the pointer comes to rest on the drawn name. No page, clock or Math.random in here.
const Spin = (() => {
  const TAU = Math.PI * 2;
  const HZ = 240;
  // Lengths are in pins: the pointer stands between pin g and g + 1. It touches a pin GRIP before the
  // centre, is bent by it, and slips off GRIP behind the centre. In between lies a small hill.
  const GRIP = 0.16;
  const HILL = 1.1;
  const PEAK = 0.85;
  const DRAG = 0.4;
  const FRICTION = 0.4;
  const RAMP = 0.35;
  const FADE = 1.7;

  // Few names get several pins each, so that the last pins still pass one by one.
  const pinsPerName = (count) => (count >= 12 ? 1 : Math.ceil(16 / count));

  // The last pins, as a small physical model: drag, the hill at every pin and a faint tremor.
  function roll(speed, phase) {
    const bend = Math.PI / 2 / PEAK;
    const steep = (HILL * bend) / (2 * GRIP);
    const xs = [0.5];
    const gaps = [0];
    let x = 0.5,
      v = speed,
      gap = 0,
      still = 0;
    for (let i = 0; i < HZ * 20; i++) {
      const y = x - gap;
      let push = 0;
      if (y > 1 - GRIP) push = -steep * Math.sin((2 * bend * (y - 1 + GRIP)) / (2 * GRIP));
      else if (y < GRIP) push = steep * Math.sin((2 * bend * (GRIP - y)) / (2 * GRIP));
      if (push) push += 2.4 * Math.sin((i / HZ) * 31 + phase);
      // Dry friction only between the pins: on top of the hill it would let the wheel stick.
      // It grabs harder the slower the wheel turns, so the last swing dies soon.
      else push = -FRICTION * (1 + 3 * Math.max(0, 1 - Math.abs(v))) * Math.sign(v) * Math.min(1, Math.abs(v) * 20);
      v += (push - DRAG * v) / HZ;
      x += v / HZ;
      if (x - gap >= 1 + GRIP) gap++;
      else if (x - gap <= -GRIP) gap--;
      xs.push(x);
      gaps.push(gap);
      still = Math.abs(v) < 0.035 && x - gap > GRIP && x - gap < 1 - GRIP ? still + 1 : 0;
      if (still > HZ * 0.12) break;
    }
    return { xs, gaps };
  }

  // Look for the speed that just climbs the hill at pin `last`, then stay a hair below or above it.
  // The closer to it, the longer the wheel hangs there before it falls to either side.
  function finale(last, over, wish, phase) {
    let low = 0.5,
      high = 16;
    for (let i = 0; i < 46; i++) {
      const middle = (low + high) / 2;
      if (Math.max(...roll(middle, phase).gaps) >= last) high = middle;
      else low = middle;
    }
    let best = null;
    const attempt = (power) => {
      const speed = over ? high * (1 + 10 ** -power) : low * (1 - 10 ** -power);
      const run = roll(speed, phase);
      if (run.gaps.at(-1) !== (over ? last : last - 1)) return;
      const from = run.xs.findIndex((x) => x > last - 0.09);
      if (from < 0) return;
      let to = from;
      while (to < run.xs.length && run.xs[to] > last - 0.09 && run.xs[to] < last + GRIP) to++;
      const hang = (to - from) / HZ;
      // Prefer to stop well clear of both pins, so that nobody has to look twice.
      const middle = Math.abs(run.xs.at(-1) - run.gaps.at(-1) - 0.5);
      const cost = Math.abs(hang - wish) * 4 + Math.max(0, middle - 0.25);
      if (!best || cost < best.cost) best = { ...run, speed, from, to, cost, power };
    };
    for (let power = 1; power < 14; power += 0.5) attempt(power);
    const near = best.power;
    for (let i = -4; i <= 4; i++) if (i) attempt(near + i * 0.1);
    return best;
  }

  function pointerIndex(rotation, count) {
    if (!count) return -1;
    const angle = (((-rotation + Math.PI / count) % TAU) + TAU) % TAU;
    return Math.floor((angle * count) / TAU) % count;
  }

  function plan(count, coastMs, grand, random) {
    const index = Math.floor(random() * count);
    const over = random() < 0.5;
    const last = grand ? 5 + Math.floor(random() * 2) : 3;
    const wish = grand ? 1.3 + random() * 1.1 : 0.4 + random() * 0.4;
    const phase = random() * TAU;
    const turns = Math.round(coastMs / 1000) + Math.floor(random() * 2);
    const each = pinsPerName(count);
    const total = count * each;
    const slice = TAU / count;
    const pin = slice / each;
    const end = finale(last, over, wish, phase);

    // The pin in question stands between two names. The wheel turns clockwise, so numbers count down.
    const border = (((-index - (over ? 1 : 0)) % count) + count) % count;
    const edge = border * each + turns * total;
    const base = edge - last;
    const start = -each / 2;
    const coast = coastMs / 1000;
    const way = base + 0.5 - start;
    const tail = (coast - RAMP) / (FADE + 1);
    const top = (way - end.speed * (coast - RAMP - tail)) / (RAMP / 2 + tail);

    const durationMs = coastMs + (end.xs.length / HZ) * 1000;
    // Pins passed since the start, the gap the pointer stands in and the speed in pins per second.
    function at(ms) {
      const t = Math.max(0, ms / 1000);
      if (t < RAMP) {
        const x = start + (top * t * t) / RAMP / 2;
        return { x, gap: Math.floor(x), speed: (top * t) / RAMP };
      }
      if (t < coast) {
        const u = (t - RAMP) / (coast - RAMP);
        const x =
          start +
          (top * RAMP) / 2 +
          end.speed * (t - RAMP) +
          ((top - end.speed) * (coast - RAMP) * (1 - (1 - u) ** (FADE + 1))) / (FADE + 1);
        return { x, gap: Math.floor(x), speed: end.speed + (top - end.speed) * (1 - u) ** FADE };
      }
      const f = Math.min(end.xs.length - 1, (t - coast) * HZ);
      const i = Math.floor(f);
      const next = Math.min(end.xs.length - 1, i + 1);
      const x = end.xs[i] + (end.xs[next] - end.xs[i]) * (f - i);
      return { x: base + x, gap: base + end.gaps[i], speed: (end.xs[next] - end.xs[i]) * HZ };
    }
    const rotation = (x) => slice / 2 + x * pin;
    const names = (gap) => ((((-1 - Math.floor(gap / each)) % count) + count) % count);
    return {
      index,
      over,
      turns,
      each,
      durationMs,
      coastMs,
      hangFrom: coastMs + (end.from / HZ) * 1000,
      hangTo: coastMs + (end.to / HZ) * 1000,
      // Under the pointer while it hangs, and the one behind the pin.
      rivals: [names(edge - 1), names(edge)],
      edge,
      at,
      rotation,
      names,
      finalRotation: rotation(base + end.xs.at(-1)),
    };
  }
  return { plan, pointerIndex, pinsPerName, GRIP };
})();
if (typeof module !== 'undefined') module.exports = Spin;
