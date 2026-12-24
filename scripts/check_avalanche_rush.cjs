// With Playwright and Chromium installed, run node scripts/check_avalanche_rush.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };
const url = pathToFileURL(path.resolve(__dirname, '..', 'avalanche-rush', 'index.html')).href + '?qa';

async function check(browser, first, second) {
  const page = await browser.newPage({ viewport: first, locale: 'ko-KR' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/^https?:/, route => route.abort());
  await page.goto(url);
  const snapshot = () => page.evaluate(() => window.__AVALANCHE_QA__.snapshot());
  const skip = seconds => page.evaluate(n => window.__AVALANCHE_QA__.skip(n), seconds);

  // Lobby: default names, nothing sticking out, footer inside the panel.
  assert.equal(await page.inputValue('#participants'), '영수, 영호, 영식, 영철, 광수, 상철');
  assert.equal(await page.locator('#ranking li').count(), 6);
  assert.equal((await snapshot()).overflowX, 0);
  if (first === desktop) {
    const footer = await page.locator('.sidebar-footer').boundingBox();
    assert.ok(footer.y + footer.height <= first.height && footer.y > first.height - 110);
  }

  // Too many, too few, and as many winners as players are refused.
  for (const [names, winners] of [['참가자*101', '1'], ['혼자', '1'], ['가, 나, 다', '3']]) {
    await page.fill('#participants', names);
    await page.selectOption('#winners', winners);
    await page.click('#start');
    assert.equal((await snapshot()).running, false, names);
    assert.notEqual(await page.textContent('#toast'), '', names);
  }

  // Settings survive a reload.
  await page.fill('#participants', '공*98, 민수\n<b>영희</b>');
  await page.selectOption('#winners', '5');
  await page.selectOption('#lives', '3');
  await page.selectOption('#length', 'short');
  await page.reload();
  assert.equal(await page.inputValue('#participants'), '공*98, 민수\n<b>영희</b>');
  assert.equal(await page.locator('#ranking li').count(), 100);
  assert.deepEqual(await Promise.all(['#winners', '#lives', '#length'].map(id => page.inputValue(id))), ['5', '3', 'short']);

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
  await skip(120);

  const result = async () => {
    await page.waitForSelector('#result[open]');
    assert.deepEqual(errors, []);
    const { overflowX, ...rest } = await snapshot();
    assert.equal(overflowX, 0);
    return { ...rest, text: await page.evaluate(() => window.__AVALANCHE_QA__.resultText()), podium: await page.textContent('#podium') };
  };
  const once = await result();
  assert.equal(once.hash, hash);
  assert.equal(once.winners.length, 5);
  assert.equal(new Set(once.ranking.map(p => p.label)).size, 100);
  assert.deepEqual(once.ranking.slice(0, 5).map(p => p.label).sort(), [...once.winners].sort());
  assert.ok(once.ranking.some(p => p.label === '<b>영희</b>'));
  assert.equal(once.text.split('\n').filter(line => /^\d+\. /.test(line)).length, 100);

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
  console.log('Avalanche Rush passed, starting at', first);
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
