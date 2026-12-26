// With Playwright and Chromium installed, run node scripts/check_start_bar.cjs [game ...]
// On a phone every game shows one start button on its first screen, in reach of a thumb,
// and leaves the introduction below the game uncovered.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const games = fs.readdirSync(root).filter((dir) => fs.existsSync(path.join(root, dir, 'index.html')));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = http.createServer((request, response) => {
  let file = path.join(root, decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
  if (file.endsWith(path.sep)) file += 'index.html';
  fs.readFile(file, (error, data) => {
    response.writeHead(error ? 404 : 200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    response.end(data);
  });
});
const START = '#start, #startBtn, #startButton';

async function check(browser, base, game) {
  const page = await browser.newPage({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
  await page.route((url) => url.origin !== base, (route) => route.abort());
  await page.goto(base + '/' + game + '/');
  await page.waitForFunction(() => !document.querySelector('textarea').disabled);
  const look = () => page.evaluate((selector) => {
    const button = document.querySelector(selector), box = button.getBoundingClientRect();
    const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    const names = [...document.querySelectorAll('button')].filter((el) => el.checkVisibility({ visibilityProperty: true }))
      .map((el) => el.textContent.trim()).filter((text) => text && text === button.textContent.trim());
    return { shown: button.checkVisibility({ visibilityProperty: true }), reachable: button.contains(top), bottom: innerHeight - box.bottom,
      height: box.height, clipped: button.scrollWidth > button.clientWidth, same: names.length, over: document.documentElement.scrollWidth - innerWidth };
  }, START);

  const first = await look();
  assert.ok(first.shown && first.reachable, 'the start button is covered');
  assert.ok(first.bottom >= 0 && first.bottom < 40, 'the start button is ' + first.bottom + 'px above the bottom');
  assert.ok(first.height >= 40, 'the start button is hard to hit');
  assert.ok(!first.clipped, 'the start button cuts its words');
  assert.equal(first.same, 1, 'the first screen shows several start buttons');
  assert.ok(first.over <= 0, 'the page scrolls sideways');

  // The last thing of the panel can be scrolled clear of the bar.
  const board = await page.evaluate(() => {
    scrollTo(0, document.querySelector('.about').offsetTop - innerHeight);
    return document.querySelector('.draw-board').getBoundingClientRect().bottom - document.querySelector('.start-bar').getBoundingClientRect().top;
  });
  assert.ok(board <= 1, 'the bar covers the end of the ranking');

  await page.evaluate(() => document.querySelector('.about').scrollIntoView());
  await page.waitForFunction(() => document.body.classList.contains('reading'));
  assert.equal((await look()).shown, false, 'the bar covers the introduction');
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForFunction(() => !document.body.classList.contains('reading'));
  assert.ok((await look()).reachable, 'the bar does not come back');

  // A wide screen keeps the button in the panel.
  await page.setViewportSize({ width: 1280, height: 800 });
  assert.equal(await page.locator('.start-bar').evaluate((bar) => getComputedStyle(bar).position), 'static');
  await page.close();
}

(async () => {
  const wanted = process.argv.slice(2);
  const queue = wanted.length ? wanted : games.slice();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const failed = [];
  await Promise.all(Array.from({ length: Math.min(6, os.availableParallelism()) }, async () => {
    while (queue.length) {
      const game = queue.shift();
      await check(browser, base, game).catch((error) => failed.push(game + ': ' + error.message.replace(/\s+/g, ' ').slice(0, 300)));
    }
  }));
  await browser.close();
  server.close();
  if (failed.length) throw new Error(failed.join('\n'));
  console.log('Phones keep one start button in reach.');
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
  server.close();
});
