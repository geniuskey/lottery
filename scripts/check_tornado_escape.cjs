// With Playwright and Chromium installed, run node scripts/check_tornado_escape.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };
const url = pathToFileURL(path.resolve(__dirname, '..', 'tornado-escape', 'index.html')).href + '?qa';

async function check(browser, first, second) {
  const page = await browser.newPage({ viewport: first, locale: 'ko-KR' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/^https?:/, route => route.abort());
  // While `watch` is set, look at one row of pixels after every pass of the loop and every change of size.
  await page.addInitScript(() => {
    const look = kind => {
      if (!window.watch) return;
      const { canvas, ctx, cut } = window.__TORNADO_QA__.stage;
      const row = ctx.getImageData(0, canvas.height >> 1, canvas.width, 1).data;
      window.watch.push({ kind, width: canvas.width, empty: !row.some((value, i) => i % 4 < 3 && value), jump: kind === 'frame' && cut });
    };
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => request(now => { callback(now); look('frame'); });
    window.ResizeObserver = class extends ResizeObserver {
      constructor(callback) { super((...args) => { callback(...args); look('size'); }); }
    };
  });
  await page.goto(url);
  const snapshot = () => page.evaluate(() => window.__TORNADO_QA__.snapshot());
  const skip = seconds => page.evaluate(n => window.__TORNADO_QA__.skip(n), seconds);

  // Lobby: default names, nothing sticking out, ranking down to the end of the panel.
  assert.equal(await page.inputValue('#participants'), '영수, 영호, 영식, 영철, 광수, 상철');
  assert.equal(await page.locator('#ranking li').count(), 6);
  assert.equal((await snapshot()).overflowX, 0);
  if (first === desktop) {
    const board = await page.locator('.draw-board').boundingBox();
    assert.ok(Math.abs(board.y + board.height - first.height) < 2, 'the ranking fills the panel');
  }

  // Too many, too few, and as many winners as players are refused.
  for (const [names, winners] of [['참가자*201', '1'], ['혼자', '1'], ['가, 나, 다', '3']]) {
    await page.fill('#participants', names);
    await page.selectOption('#winners', winners);
    await page.click('#start');
    assert.equal((await snapshot()).running, false, names);
    assert.notEqual(await page.textContent('#toast'), '', names);
  }

  // Settings survive a reload.
  await page.fill('#participants', '공*198, 민수\n<b>영희</b>');
  await page.selectOption('#winners', '10');
  await page.selectOption('#lives', '3');
  await page.selectOption('#length', 'short');
  await page.reload();
  assert.equal(await page.inputValue('#participants'), '공*198, 민수\n<b>영희</b>');
  assert.equal(await page.locator('#ranking li').count(), 200);
  assert.deepEqual(await Promise.all(['#winners', '#lives', '#length'].map(id => page.inputValue(id))), ['10', '3', 'short']);

  // Cheering for somebody changes the view, not the draw.
  const hash = (await snapshot()).hash;
  const row = page.locator('#ranking button').nth(1);
  await row.click();
  assert.equal(await row.getAttribute('aria-pressed'), 'true');
  await page.click('#start');
  await skip(8);
  await page.click('#start');
  const paused = await snapshot();
  assert.equal(paused.paused, true);
  await page.waitForTimeout(150);
  assert.equal((await snapshot()).time, paused.time);
  await page.click('#start');

  // A new resolution or window size empties the canvas. Nobody may ever see that, and the camera stays where it is.
  await page.evaluate(() => {
    window.watch = [];
    // Frames of a machine that is far too slow.
    for (let i = 0, now = performance.now() + 1e6; i < 60; i++) Pace.tick(now += i % 2 ? 45 : 65);
  });
  await page.waitForFunction(() => window.watch.filter(seen => seen.kind === 'frame').length > 5);
  await page.setViewportSize(second);
  await page.waitForFunction(() => window.watch.some(seen => seen.kind === 'size'));
  await page.setViewportSize(first);
  await page.waitForFunction(() => window.watch.filter(seen => seen.kind === 'size').length > 1);
  const { watch, quality } = await page.evaluate(() => {
    const { watch } = window;
    window.watch = null;
    return { watch, quality: window.__TORNADO_QA__.stage.quality };
  });
  assert.ok(quality < 1, 'the resolution was never lowered');
  assert.deepEqual(watch.filter(seen => seen.empty || seen.jump), []);
  await skip(120);

  const result = async () => {
    await page.waitForSelector('#result[open]');
    assert.deepEqual(errors, []);
    const { overflowX, ...rest } = await snapshot();
    assert.equal(overflowX, 0);
    return { ...rest, text: await page.evaluate(() => window.__TORNADO_QA__.resultText()), podium: await page.textContent('#podium') };
  };
  const once = await result();
  assert.equal(once.hash, hash);
  assert.equal(once.winners.length, 10);
  assert.equal(new Set(once.ranking.map(p => p.label)).size, 200);
  assert.deepEqual(once.ranking.slice(0, 10).map(p => p.label).sort(), [...once.winners].sort());
  assert.ok(once.ranking.some(p => p.label === '<b>영희</b>'));
  assert.equal(once.text.split('\n').filter(line => /^\d+\. /.test(line)).length, 200);

  // The same seed on the other screen size gives the same match.
  await page.setViewportSize(second);
  await page.click('#replay');
  await skip(120);
  assert.deepEqual(await result(), once);

  // A new match is a new draw; resetting stops it.
  await page.click('#again');
  await skip(6);
  assert.notEqual((await snapshot()).hash, hash);
  await page.click('#reset');
  const reset = await snapshot();
  assert.equal(reset.running, false);
  assert.equal(reset.phase, 'ready');
  assert.equal(reset.winners.length, 0);
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Tornado Escape passed, starting at', first);
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    await Promise.all([check(browser, desktop, mobile), check(browser, mobile, desktop)]);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
