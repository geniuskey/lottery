// With Playwright and Chromium installed, run node scripts/check_rosters.cjs [game ...]
// Starts every game with one person too many, a full list and look-alike names.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const engine = require('playwright')[process.env.BROWSER || 'chromium']; // BROWSER=webkit stands in for Safari

const root = path.resolve(__dirname, '..');
const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const limits = new Map([...home.matchAll(/href="\.\/([a-z0-9-]+)\/"[\s\S]*?class="limit"[\s\S]*?<span>(\d+)/g)].map((m) => [m[1], Number(m[2])]));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };

// Some games fetch their artwork, which file: URLs do not allow.
const server = http.createServer((request, response) => {
  let file = path.join(root, decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
  if (file.endsWith(path.sep)) file += 'index.html';
  fs.readFile(file, (error, data) => {
    response.writeHead(error ? 404 : 200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    response.end(data);
  });
});

async function check(browser, base, game, max) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, locale: 'ko-KR' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route((url) => url.origin !== base, (route) => route.abort());
  const button = page.locator('#start, #startBtn, #startButton').first();
  // A running game locks the list.
  const running = () => page.locator('textarea').first().evaluate((el) => el.matches(':disabled') || el.readOnly || !!el.closest('[inert]'));
  const load = async (text) => {
    await page.goto(base + '/' + game + '/');
    await page.waitForFunction(() => !document.querySelector('textarea').disabled);
    await page.locator('textarea').first().fill(text);
    await page.waitForTimeout(350); // longer than any input delay
  };
  const press = async () => {
    if (await button.isEnabled()) await button.evaluate((el) => el.click());
    await page.waitForTimeout(350);
  };
  const people = Array.from({ length: max }, (_, i) => '참가' + (i + 1));

  await load([...people, '마지막사람'].join('\n'));
  const text = await page.evaluate(() => document.body.innerText);
  const told = /초과|\d\+ ?\/|최대 \d+[명개]까지/.test(text) || text.includes(max + 1 + ' / ' + max);
  assert.ok(told, 'says nothing about the extra person');
  // 상철 is only in the default list, while hints also mention 영수.
  assert.ok(!text.includes('상철'), 'still shows the default list');
  await press();
  assert.equal(await running(), false, 'starts without the last person');

  await load(people.join('\n'));
  await press();
  assert.equal(await running(), true, 'refuses a full list');

  await load('민수*2, 민수 1, 없음*0');
  await press();
  assert.equal(await running(), true, 'refuses look-alike names');
  // Marbles are told apart by their number instead.
  if (game !== 'marble-olympics') {
    const shown = await page.evaluate(() => {
      const copy = document.body.cloneNode(true);
      copy.querySelectorAll('script, style').forEach((el) => el.remove());
      return copy.textContent;
    });
    for (const label of ['민수 1', '민수 2', '민수 3']) assert.ok(shown.includes(label), label + ' is missing');
  }
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  const wanted = process.argv.slice(2);
  const queue = [...limits].filter(([game]) => !wanted.length || wanted.includes(game));
  assert.ok(queue.length && queue.length >= wanted.length, 'unknown game');
  const total = queue.length;
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await engine.launch({ executablePath: process.env.CHROMIUM_PATH });
  const failed = [];
  await Promise.all(Array.from({ length: Math.min(6, os.availableParallelism()) }, async () => {
    while (queue.length) {
      const [game, max] = queue.shift();
      await check(browser, base, game, max).catch((error) => failed.push(game + ': ' + error.message));
    }
  }));
  await browser.close();
  server.close();
  if (failed.length) throw new Error(failed.join('\n'));
  console.log('Rosters passed in ' + total + ' games.');
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
  server.close();
});
