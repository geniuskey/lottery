const test = require('node:test');
const assert = require('node:assert/strict');
const SeededDraw = require('../assets/seeded-draw.js');

test('Numbering repeated names preserves existing literal names', () => {
  const names = ['영희', '영수', '영희 1', '영희', '영희 3', '영수'];
  assert.deepEqual(SeededDraw.labels(names), ['영희 2', '영수 1', '영희 1', '영희 4', '영희 3', '영수 2']);
});

test('Lobby previews and repeated replays start at the same point', () => {
  const draw = new SeededDraw('test');
  const settings = [['영희', '영수'], 1];
  const hash = draw.prepare(settings);
  assert.match(hash, /^[0-9A-F]{8}$/);
  const sample = (random) => Array.from({ length: 120 }, () => random());
  const preview = sample(draw.stream());
  assert.deepEqual(sample(draw.start(settings)), preview);
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(sample(draw.start(settings, true)), preview);
    assert.equal(draw.hash, hash);
  }
  assert.ok(preview.every((value) => value >= 0 && value < 1));
});

test('Each new run uses fresh randomness while replays reuse it', (t) => {
  let calls = 0;
  t.mock.method(globalThis.crypto, 'getRandomValues', (target) => target.fill(++calls));
  const draw = new SeededDraw('test');
  const settings = [['A', 'B', 'C'], 1];
  const hash = draw.prepare(settings);
  draw.start(settings);
  draw.start(settings, true);
  assert.equal(calls, 1);
  draw.start(settings);
  assert.equal(calls, 2);
  assert.notEqual(draw.hash, hash);
  draw.prepare([settings[0], 2]);
  assert.equal(calls, 3);
});
