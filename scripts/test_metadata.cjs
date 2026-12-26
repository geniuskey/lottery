const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const games = fs.readdirSync(root).filter((dir) => fs.existsSync(path.join(root, dir, 'index.html')));
const categories = ['레이싱', '서바이벌', '토너먼트', '보드게임', '회피게임', '액션', '퍼즐', '전략', '추첨'];
const fields = ['id', 'title', 'emoji', 'category', 'description', 'features', 'color', 'badge', 'version', 'updated', 'author', 'urls', 'license', 'copyright'];

for (const id of games) test(id + ' describes itself to search engines and messengers', () => {
  const html = fs.readFileSync(path.join(root, id, 'index.html'), 'utf8');
  const meta = JSON.parse(html.match(/@game-meta([\s\S]*?)@end-game-meta/)[1]);
  assert.deepEqual(fields.filter((field) => !(field in meta)), []);
  assert.equal(meta.id, id);
  assert.ok(categories.includes(meta.category), meta.category);

  const tags = new Map();
  for (const [tag] of html.slice(0, html.indexOf('</head>')).matchAll(/<meta\s[^>]*>/g)) {
    const key = tag.match(/(?:name|property)="([^"]+)"/)?.[1];
    if (!key) continue;
    assert.ok(!tags.has(key), key + ' appears twice');
    tags.set(key, tag.match(/content="([^"]*)"/)[1]);
  }
  const url = 'https://playpick.euiyun.com/' + id + '/';
  for (const key of ['description', 'author', 'keywords', 'og:title', 'og:description', 'og:image:alt']) assert.ok(tags.get(key), key);
  assert.match(tags.get('robots'), /^index, ?follow$/);
  assert.equal(tags.get('og:type'), 'website');
  assert.equal(tags.get('og:site_name'), 'PLAYPICK');
  assert.equal(tags.get('og:locale'), 'ko_KR');
  assert.equal(tags.get('og:url'), url);
  // A replaced picture gets a new address, so that messengers fetch it again.
  assert.equal(tags.get('og:image').replace(/\?v=\d+$/, ''), 'https://playpick.euiyun.com/assets/og/' + id + '.jpg');
  assert.equal(tags.get('twitter:image'), tags.get('og:image'));
  assert.equal(tags.get('twitter:card'), 'summary_large_image');
  assert.equal(html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/)[1], url);
  // Invented ratings break the search engines' rules.
  assert.ok(!html.includes('aggregateRating'));
});

test('every game is listed in the portal, the sitemap and the README', () => {
  const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
  const home = read('index.html'), sitemap = read('sitemap.xml'), readme = read('README.md');
  for (const id of games) {
    assert.ok(home.includes('href="./' + id + '/"'), id);
    assert.ok(sitemap.includes('<loc>https://playpick.euiyun.com/' + id + '/</loc>'), id);
    assert.ok(readme.includes('](./' + id + '/)'), id);
  }
});
