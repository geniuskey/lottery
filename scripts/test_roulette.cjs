// node --test scripts/test_roulette.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Spin = require('../roulette/spin.js');
const SeededDraw = require('../assets/seeded-draw.js');

// A fixed key instead of a random one: these tests always see the same spins.
function stream(key) {
  const draw = new SeededDraw('test');
  draw.key = Math.imul(key + 1, 0x9e3779b1);
  return draw.stream();
}
const chi = (counts) => {
  const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
  return counts.reduce((sum, n) => sum + (n - mean) ** 2 / mean, 0);
};

test('The motion uses neither the clock, the page nor Math.random', () => {
  const source = fs.readFileSync(path.join(__dirname, '../roulette/spin.js'), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(source, /Math\.random|Date|performance|document|window/);
});

test('The winner is the first number of the stream times the names, whatever the wheel does', () => {
  for (const count of [2, 3, 7, 12, 61, 400]) {
    for (let key = 0; key < 60; key++) {
      const spin = Spin.plan(count, [3000, 5000, 7000][key % 3], key % 2 === 0, stream(key));
      assert.equal(spin.index, Math.floor(stream(key)() * count));
    }
  }
});

test('The wheel always comes to rest on the drawn name, clear of the pins', () => {
  for (let key = 0; key < 1500; key++) {
    const count = [2, 3, 5, 8, 11, 12, 13, 40, 399, 400][key % 10];
    const coast = [3000, 5000, 7000][key % 3];
    const spin = Spin.plan(count, coast, key % 4 !== 0, stream(5000 + key));
    const end = spin.at(1e9);
    assert.equal(Spin.pointerIndex(spin.finalRotation, count), spin.index);
    assert.equal(spin.names(end.gap), spin.index);
    assert.ok(end.x - end.gap > Spin.GRIP && end.x - end.gap < 1 - Spin.GRIP);
    // It got there from the last pin between two names, over it or back from it.
    assert.equal(spin.rivals[spin.over ? 1 : 0], spin.index);
    assert.notEqual(spin.rivals[0], spin.rivals[1]);
    assert.equal(Spin.pointerIndex(spin.rotation(spin.edge - 0.01), count), spin.rivals[0]);
    assert.equal(Spin.pointerIndex(spin.rotation(spin.edge + 0.01), count), spin.rivals[1]);
    assert.ok(spin.hangTo - spin.hangFrom > 200 && spin.hangFrom > coast);
    assert.ok(spin.durationMs > coast + 1500 && spin.durationMs < coast + 8000, spin.durationMs + '');
  }
});

test('The motion starts at rest and never jumps', () => {
  for (let key = 0; key < 40; key++) {
    const count = [2, 8, 30, 400][key % 4];
    const spin = Spin.plan(count, 5000, true, stream(key));
    assert.ok(Math.abs(spin.rotation(spin.at(0).x)) < 1e-9);
    let last = spin.at(0);
    for (let ms = 5; ms <= spin.durationMs + 50; ms += 5) {
      const now = spin.at(ms);
      const step = Math.abs(now.x - last.x);
      assert.ok(step <= Math.max(Math.abs(now.speed), Math.abs(last.speed)) * 0.005 * 1.2 + 0.01, `${count} at ${ms}`);
      last = now;
    }
  }
});

test('Every name wins exactly its share, also when the wheel hangs on the last pin', () => {
  for (const [count, limit] of [[2, 10.83], [8, 24.32], [100, 148.23]]) {
    const spins = 3000;
    const wins = Array(count).fill(0);
    const seen = Array(count).fill(0);
    let over = 0;
    for (let i = 0; i < spins; i++) {
      const spin = Spin.plan(count, 5000, false, stream(100000 + i));
      wins[Spin.pointerIndex(spin.finalRotation, count)]++;
      seen[spin.rivals[1]]++;
      over += spin.over;
    }
    // 99.9th percentile of chi-square with count - 1 degrees of freedom.
    assert.ok(chi(wins) < limit, `${count}: ${chi(wins).toFixed(1)}`);
    assert.ok(chi(seen) < limit, `${count} waiting: ${chi(seen).toFixed(1)}`);
    // Falling over or rolling back is an even chance.
    assert.ok(Math.abs(over - spins / 2) < 3.3 * Math.sqrt(spins / 4), `${count} over ${over}`);
  }
});

test('Nothing gives the outcome away while the wheel hangs', () => {
  const pushed = { true: [], false: [] };
  let long = 0,
    over = 0;
  for (let key = 0; key < 1500; key++) {
    const spin = Spin.plan(8, 5000, true, stream(700000 + key));
    const hang = spin.hangTo - spin.hangFrom;
    if (hang > 600) pushed[spin.over].push(spin.at(spin.hangFrom + 300).x - spin.edge);
    if (hang > 1600) {
      long++;
      over += spin.over;
    }
  }
  // Up to the last moment both outcomes look alike: within a hundredth of a pin.
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  assert.ok(Math.abs(mean(pushed.true) - mean(pushed.false)) < 0.01);
  // Nor does it help to know that it hangs for long.
  assert.ok(Math.abs(over - long / 2) < 3.3 * Math.sqrt(long / 4), `${over} of ${long}`);
});
