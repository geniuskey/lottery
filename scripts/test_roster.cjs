// node --test scripts/test_roster.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Roster = require('../assets/roster.js');

const root = path.join(__dirname, '..');
const labels = (text, max = 60) => Roster.parse(text, max).labels;

test('Commas and line breaks separate names, blanks are skipped', () => {
  assert.deepEqual(labels(' 영수, 영희\r\n\n민수,,  ，철수'), ['영수', '영희', '민수', '철수']);
  assert.deepEqual(Roster.parse(' , \n', 60), { names: [], labels: [], total: 0, overflow: false });
});

test('이름*n adds n people, and zero adds nobody', () => {
  assert.deepEqual(labels('철수*3'), ['철수 1', '철수 2', '철수 3']);
  assert.deepEqual(labels('철수 * 2, 영희*1'), ['철수 1', '철수 2', '영희']);
  assert.deepEqual(Roster.parse('가, 나, 다*0', 60), { names: ['가', '나'], labels: ['가', '나'], total: 2, overflow: false });
  assert.deepEqual(labels('*3, 별*, A*B*2'), ['별*', 'A*B 1', 'A*B 2']);
});

test('Nobody shares a label, even with a name that looks numbered', () => {
  assert.deepEqual(labels('민수*2, 민수 1'), ['민수 2', '민수 3', '민수 1']);
  assert.deepEqual(labels('민수 1, 민수 1, 민수, 민수'), ['민수 1 1', '민수 1 2', '민수 2', '민수 3']);
  const names = ['영희', '영수', '영희 1', '영희', '영희 3', '영수'];
  assert.deepEqual(Roster.labels(names), ['영희 2', '영수 1', '영희 1', '영희 4', '영희 3', '영수 2']);
  assert.equal(new Set(labels('참가자*600, 참가자 7', 601)).size, 601);
});

test('A full roster passes and one more person is reported, never dropped in silence', () => {
  const full = Roster.parse('선수*60', 60);
  assert.equal(full.overflow, false);
  assert.equal(full.labels.length, 60);
  for (const [text, total] of [['선수*60, 선우', 61], ['선우, 선수*60', 61], ['선수*99999999999999', 99999999999999]]) {
    const over = Roster.parse(text, 60);
    assert.equal(over.overflow, true);
    assert.equal(over.total, total);
    assert.equal(over.labels.length, 60);
  }
});

test('Long names are cut between characters and still told apart', () => {
  const long = '😀'.repeat(40);
  assert.deepEqual(Roster.parse(long, 60).names, ['😀'.repeat(32)]);
  assert.deepEqual(labels('가'.repeat(32) + '나, ' + '가'.repeat(32) + '다'), ['가'.repeat(32) + ' 1', '가'.repeat(32) + ' 2']);
});

// A private copy of the parser is how the games drifted apart before.
test('Every game reads its list with the shared parser and looks at overflow', () => {
  const games = fs.readdirSync(root).filter((name) => fs.existsSync(path.join(root, name, 'index.html')));
  assert.ok(games.length >= 24);
  for (const game of games) {
    const html = fs.readFileSync(path.join(root, game, 'index.html'), 'utf8');
    const scripts = fs.readdirSync(path.join(root, game)).filter((file) => file.endsWith('.js'));
    const code = [html, ...scripts.map((file) => fs.readFileSync(path.join(root, game, file), 'utf8'))].join('\n');
    assert.equal(html.split('src="../assets/roster.js"').length, 2, game + ' loads the parser once');
    assert.match(code, /Roster\.parse\(/, game);
    assert.match(code, /\boverflow\b/, game + ' checks overflow');
    assert.doesNotMatch(code, /\.split\(\/\[[^\]]*,[^\]]*\\n|\.split\(\/\[\\n,/, game + ' has its own parser');
  }
});
