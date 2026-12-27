// With Playwright and Chromium installed, run node scripts/check_chariot_race.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };
const url = pathToFileURL(path.resolve(__dirname, '..', 'chariot-race', 'index.html')).href + '?qa';

async function check(browser, first, second) {
  const page = await browser.newPage({ viewport: first, locale: 'ko-KR' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/^https?:/, route => route.abort());
  await page.goto(url);
  const snapshot = () => page.evaluate(() => window.__CHARIOT_RACE_QA__.snapshot());
  const skip = seconds => page.evaluate(n => window.__CHARIOT_RACE_QA__.skip(n), seconds);

  // Lobby: default names, nothing sticking out, ranking down to the end of the panel.
  assert.equal(await page.inputValue('#participants'), '영수, 영호, 영식, 영철, 광수, 상철');
  assert.equal(await page.locator('#ranking li').count(), 6);
  assert.equal((await snapshot()).overflowX, 0);
  if (first === desktop) {
    const board = await page.locator('.draw-board').boundingBox();
    assert.ok(Math.abs(board.y + board.height - first.height) < 2, 'the ranking fills the panel');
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

  // The clock counts laps first and the metres on foot at the end.
  assert.match(await page.textContent('#clockLabel'), /^바퀴 \d\/2$/);
  await page.evaluate(() => window.__CHARIOT_RACE_QA__.skip(120, match => match.phase === 'crawl' && match.foot > 3));
  assert.equal(await page.textContent('#clockLabel'), '결승선까지');
  assert.match(await page.textContent('#clock'), /^\d+\.\dm$/);
  assert.equal(await page.textContent('#alive'), '8');
  await skip(120);

  const result = async () => {
    await page.waitForSelector('#result[open]');
    assert.deepEqual(errors, []);
    const { overflowX, ...rest } = await snapshot();
    assert.equal(overflowX, 0);
    return { ...rest, text: await page.evaluate(() => window.__CHARIOT_RACE_QA__.resultText()), podium: await page.textContent('#podium') };
  };
  const once = await result();
  assert.equal(once.hash, hash);
  assert.equal(once.winners.length, 5);
  assert.equal(new Set(once.ranking.map(p => p.label)).size, 100);
  assert.deepEqual(once.ranking.slice(0, 5).map(p => p.label), once.winners);
  assert.ok(once.ranking.some(p => p.label === '<b>영희</b>'));
  assert.equal(once.text.split('\n').filter(line => /^\d+\. /.test(line)).length, 100);

  // The same seed on the other screen size gives the same race.
  await page.setViewportSize(second);
  await page.click('#replay');
  // All the way the list agrees with itself: the first row leads and nobody behind is ahead.
  assert.deepEqual(await page.evaluate(() => {
    const QA = window.__CHARIOT_RACE_QA__, wrong = [];
    while (QA.match().phase !== 'done') {
      QA.skip(.4);
      const { phase, time } = QA.match(), rows = [...document.querySelectorAll('#ranking li')].sort((a, b) => a.querySelector('i').textContent - b.querySelector('i').textContent);
      const gaps = rows.map(row => row.querySelector('b').textContent).filter(text => /^-.*m$/.test(text)).map(text => parseFloat(text.slice(1)));
      if (gaps.some((gap, i) => !(gap >= 0) || gap < gaps[i - 1] - 1)) wrong.push(['gaps', phase, time, gaps.slice(0, 6).join(' ')]);
      if (!['ready', 'loose'].includes(phase) && !rows[0].classList.contains('gold')) wrong.push(['first row', phase, time]);
    }
    return wrong;
  }), []);
  assert.deepEqual(await result(), once);

  // A new race is a new draw; resetting stops it.
  await page.click('#again');
  // Changing the size of the canvas clears it. Nobody may see that, neither when a slow machine
  // gets a lower resolution nor when the window changes. The probes run after the loop and after the observer.
  const blank = await page.evaluate(() => new Promise(done => {
    const { stage } = window.__CHARIOT_RACE_QA__, { canvas, ctx } = stage, width = canvas.width / stage.quality, found = [];
    const probe = when => { if (!ctx.getImageData(0, canvas.height >> 1, canvas.width, 1).data.some((v, i) => i % 4 < 3 && v)) found.push(when); };
    let frames = 0;
    new ResizeObserver(() => probe('window')).observe(document.getElementById('game'));
    // Frames of a machine that is far too slow.
    for (let i = 0, now = performance.now() + 1e6; i < 60; i++) Pace.tick(now += i % 2 ? 45 : 65);
    requestAnimationFrame(function look() {
      probe('resolution');
      if (++frames === 4 && canvas.width >= width) found.push('resolution unchanged');
      if (frames === 5) document.getElementById('game').style.height = '420px';
      if (frames === 8) document.getElementById('game').style.height = '';
      if (frames < 12) requestAnimationFrame(look); else done(found);
    });
  }));
  assert.deepEqual(blank, []);
  await skip(6);
  assert.notEqual((await snapshot()).hash, hash);
  await page.click('#reset');
  const reset = await snapshot();
  assert.equal(reset.running, false);
  assert.equal(reset.phase, 'ready');
  assert.equal(reset.winners.length, 0);
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Chariot Race passed, starting at', first);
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
