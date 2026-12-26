// With Playwright and Chromium installed, run node scripts/check_home.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const home = pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href;
const snapshot = {
  source: 'ga4', generatedAt: new Date().toISOString(),
  startDate: '2026-01-15', endDate: '2026-12-22', rankingStartDate: '2026-12-01',
  site: { totalUsers: 300, pageViews: 600 },
  games: { roulette: { activeUsers: 25, pageViews: 50 } }
};

async function check(browser, viewport, touch = false) {
  const page = await browser.newPage({ viewport, locale: 'ko-KR', isMobile: touch, hasTouch: touch });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let online = true;
  await page.route(/^https?:/, route => online && route.request().url().endsWith('/traffic.json')
    ? route.fulfill({ json: snapshot, headers: { 'Access-Control-Allow-Origin': '*' } })
    : route.abort());
  await page.goto(home);
  await page.locator('#lifetimeTraffic').waitFor({ timeout: 3000 });
  const links = () => page.locator('.game:visible a').evaluateAll(cards => cards.map(c => c.getAttribute('href')));
  const order = await links();
  assert.equal(new Set(order).size, 36);
  assert.equal(await page.locator('.game').count(), 36, 'every card has a tile of its own');
  assert.equal(await page.locator('#gameCount').innerText(), '36개');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.selectOption('#gameSort', 'popular');
  assert.equal((await links())[0], './roulette/');
  assert.equal(await page.locator('.card-badge:visible').count(), 1);
  // With a mouse the heart shows only on the card under the pointer or with the keyboard focus.
  const heart = page.locator('.game').first().locator('.save'), shown = async value => page.waitForFunction(
    ([node, wanted]) => getComputedStyle(node).opacity === wanted, [await heart.elementHandle(), value], { timeout: 3000 });
  await page.mouse.move(0, 0);
  await shown(touch ? '1' : '0');
  if (!touch) {
    await page.locator('.game').first().hover();
    await shown('1');
    await page.mouse.move(0, 0);
    await shown('0');
    await heart.focus();
    await page.keyboard.press('Shift+Tab');
    await shown('1');
  }
  await heart.click();
  await page.mouse.move(0, 0);
  // Favourites lead the list from the next ordering on, and do not move under the pointer.
  const last = page.locator('.game').last(), liked = await last.locator('a').getAttribute('href');
  await last.hover();
  await last.locator('.save').click();
  assert.equal(await page.locator('.game').last().locator('a').getAttribute('href'), liked);
  await page.selectOption('#gameSort', 'default');
  const first = order.filter(link => ['./roulette/', liked].includes(link));
  const led = [...first, ...order.filter(link => !first.includes(link))];
  assert.deepEqual(await links(), led);
  await page.selectOption('#gameSort', 'popular');
  assert.deepEqual((await links()).slice(0, 2), ['./roulette/', liked]);
  await page.selectOption('#players', '101');
  assert.deepEqual(await links(), ['./roulette/', './tornado-escape/', './group-rps/']);
  await page.click('[data-filter="race"]');
  assert.equal(await page.locator('#empty').isVisible(), true);
  assert.equal(await page.locator('#randomGame').isDisabled(), true);
  await page.click('#reset');
  await page.selectOption('#gameSort', 'default');
  assert.deepEqual(await links(), led);
  if (viewport.width < 680) await page.click('#openSearch');
  else await page.keyboard.press('/');
  await page.keyboard.type('UFO');
  assert.deepEqual(await links(), ['./ufo-abduction/']);
  await page.fill('#query', '다트토너먼트');
  assert.deepEqual(await links(), ['./dart-tournament/']);
  await page.fill('#query', '');
  await page.selectOption('#players', '401');
  online = false;
  await page.reload();
  assert.deepEqual(await links(), ['./group-rps/']);
  assert.equal(await page.locator('#lifetimeTraffic').isHidden(), true);
  await page.selectOption('#players', '0');
  assert.deepEqual(await links(), led);
  await page.selectOption('#players', '101');
  if (viewport.width < 680) await page.click('#openSearch');
  await page.fill('#query', '룰렛');
  assert.deepEqual(await links(), ['./roulette/']);
  const navigation = page.waitForRequest(request => request.isNavigationRequest());
  await page.route('**/roulette/', route => route.fulfill({ contentType: 'text/html', body: 'OK' }));
  await page.click('#randomGame');
  assert.equal((await navigation).url(), new URL('./roulette/', home).href);
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Home passed at', viewport);
}

(async () => {
  const browser = await chromium.launch();
  try {
    await check(browser, { width: 1440, height: 900 });
    await check(browser, { width: 390, height: 844 }, true);
  } finally {
    await browser.close();
  }
})();
