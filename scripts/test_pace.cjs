// Run with: node --test scripts/test_pace.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../assets/pace.js'), 'utf8');
const KEY = 'playpick-pace';

function open(store = {}, game = 'pinball', at = 1e12) {
  const marks = new Set();
  const Pace = vm.runInNewContext(source + '\nPace;', {
    location: { pathname: '/lottery/' + game + '/' },
    document: { addEventListener() {}, documentElement: { classList: { toggle: (name, on) => marks[on ? 'add' : 'delete'](name) } } },
    localStorage: { getItem: (key) => store[key] ?? null, setItem: (key, value) => { store[key] = value; } },
    Date: { now: () => at }
  });
  let now = 1000, resized = 0;
  Pace.watch(() => resized++);
  return {
    Pace, store, resized: () => resized, slow: () => marks.has('slow'),
    // cost: milliseconds from frame to frame, given the resolution
    run(seconds, cost) {
      for (const end = now + seconds * 1000; now < end;) { Pace.tick(now); now += cost(Pace.quality); }
    },
    pause(ms) { now += ms; }
  };
}
const vsync = (work) => Math.max(1, Math.ceil(work / 16.7)) * 16.7;

test('keeps full resolution on a fast machine', () => {
  for (const hz of [60, 120, 144]) {
    const game = open();
    game.run(20, () => 1000 / hz);
    assert.equal(game.Pace.quality, 1);
    assert.equal(game.resized(), 0);
    assert.equal(game.slow(), false);
  }
});

test('lowers the resolution within two seconds and stops when it is enough', () => {
  const game = open();
  game.run(2, (quality) => vsync(50 * quality * quality));
  assert.ok(game.Pace.quality < 1);
  assert.ok(game.slow(), 'the page is not told');
  game.run(10, (quality) => vsync(50 * quality * quality));
  assert.equal(game.Pace.quality, 0.55);
  assert.equal(game.Pace.low, true);
});

test('takes two steps at once when it is very slow', () => {
  const game = open();
  game.run(1.8, (quality) => vsync(150 * quality * quality));
  assert.equal(game.Pace.quality, 0.55);
  assert.equal(game.resized(), 1);
});

test('a hitch or a pause is no slow machine', () => {
  const game = open();
  for (let i = 0; i < 6; i++) {
    game.run(3, () => 16.7);
    game.pause(i % 2 ? 400 : 5000);
  }
  assert.equal(game.Pace.quality, 1);
});

test('a 30 Hz display keeps its sharp picture', () => {
  const game = open();
  game.run(30, () => 33.4);
  assert.equal(game.Pace.quality, 1);
  // It still notices when drawing gets slow on top of that.
  game.run(5, (quality) => 90 * quality);
  assert.ok(game.Pace.quality < 1);
});

test('remembers each game for some days', () => {
  const game = open();
  game.run(12, (quality) => vsync(200 * quality * quality));
  const { store } = game, slowest = game.Pace.quality;
  assert.ok(slowest < 1);
  assert.equal(open(store).Pace.quality, slowest);
  assert.equal(open(store, 'bingo').Pace.quality, 0.75, 'a new game starts one step down at most');
  assert.equal(open(store, 'pinball', 1e12 + 4 * 864e5).Pace.quality, 1, 'forgets after a while');
});

test('survives a broken or blocked storage', () => {
  for (const value of ['nonsense', '5', 'null', '{"pinball":[9,1000000000000]}', '{"pinball":null}'])
    assert.equal(open({ [KEY]: value }).Pace.quality, 1);
});

test('every game that draws on a canvas adapts', () => {
  const root = path.join(__dirname, '..');
  for (const game of fs.readdirSync(root).filter((dir) => fs.existsSync(path.join(root, dir, 'index.html')) && dir !== 'school-dance') /* drawn with SVG */) {
    const code = fs.readdirSync(path.join(root, game)).filter((file) => /\.(js|html)$/.test(file))
      .map((file) => fs.readFileSync(path.join(root, game, file), 'utf8')).join('\n');
    for (const part of ['../assets/pace.js', 'Pace.quality', 'Pace.watch(', 'Pace.tick('])
      assert.ok(code.includes(part), game + ' misses ' + part);
  }
});
