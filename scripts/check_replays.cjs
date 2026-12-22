// Run with Playwright and Chromium installed: node scripts/check_replays.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

async function open(browser, name) {
  const page = await browser.newPage({ viewport: desktop, locale: 'ko-KR' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.errors = errors;
  await page.route(/^https?:/, (route) => route.abort());
  const file = path.resolve(__dirname, '..', name, 'index.html');
  await page.goto(pathToFileURL(file).href + '?qa');
  return page;
}

async function setRange(page, id, value) {
  await page.locator('#' + id).evaluate((el, n) => {
    el.value = n;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

async function compareReplay(page, selector, snapshot) {
  const result = async () => {
    await page.waitForSelector(selector + '.show');
    assert.deepEqual(page.errors, []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    return page.evaluate(snapshot);
  };
  const first = await result();
  await page.setViewportSize(mobile);
  await page.click('#replay');
  assert.deepEqual(await result(), first);
  return first;
}

async function pinball(browser, mode, count, goal) {
  const page = await open(browser, 'pinball');
  await page.fill('#participants', '공*' + count);
  await page.selectOption('#mode', mode);
  await setRange(page, 'survivorCount', goal);
  await page.reload();
  assert.equal(await page.inputValue('#mode'), mode);
  assert.equal(await page.inputValue('#survivorCount'), String(goal));
  const hash = await page.textContent('#proof');
  await page.click('#startBtn');
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(80);
  await page.keyboard.up('ArrowLeft');
  const result = await compareReplay(page, '#gameOverOverlay', () => {
    const state = window.__PINBALL_QA__.snapshot();
    return {
      hash: document.querySelector('#proof').textContent,
      score: state.score,
      time: state.time,
      balls: state.balls,
      alive: state.alive,
      ranking: document.querySelector('#rankingsList').textContent,
    };
  });
  assert.equal(result.hash, hash);
  assert.equal(result.alive, goal);
  assert.equal(result.balls.length, count);
  assert.ok(result.time <= 45);
  assert.equal(await page.evaluate(() => tape.length), mode === 'manual' ? 2 : 0);
  await page.click('#confirmBtn');
  await page.click('#resetBtn');
  assert.equal(await page.locator('.ranking-item').count(), 0);
  await page.close();
}

async function zombie(browser) {
  const page = await open(browser, 'zombie-arena');
  await page.fill('#participants', '시민*60');
  await setRange(page, 'survivorCount', 5);
  await page.waitForTimeout(200);
  const hash = await page.textContent('#proof');
  // Advance the existing fixed-step loop without waiting for wall time.
  await page.evaluate(() => {
    const game = window.__zombieArenaGame;
    const start = game.start.bind(game);
    game.start = async (replay) => {
      await start(replay);
      for (let frame = 1; game.isRunning && frame <= 800; frame++) {
        cancelAnimationFrame(game.animationId);
        game.gameLoop(frame * 100);
      }
      return true;
    };
  });
  await page.click('#startBtn');
  const result = await compareReplay(page, '#winnerOverlay', () => {
    const game = window.__zombieArenaGame;
    return {
      hash: document.querySelector('#proof').textContent,
      winners: game.entities.filter((e) => !e.isZombie).map((e) => e.name),
      infected: game.infectedOrder,
      text: game.getResultText(),
    };
  });
  assert.equal(result.hash, hash);
  assert.equal(result.winners.length, 5);
  assert.equal(result.infected.length, 55);
  assert.equal(new Set([...result.winners, ...result.infected.map((p) => p.name)]).size, 60);
  await page.close();
}

async function roulette(browser) {
  const page = await open(browser, 'roulette');
  await page.fill('#participants', '참가자*401');
  await page.click('#startBtn');
  assert.equal(await page.evaluate(() => window.__ROULETTE_QA__.snapshot().running), false);
  await page.fill('#participants', '참가자*400');
  await page.click('#rosterBtn');
  await page.fill('#rosterSearch', '#400');
  assert.equal(await page.locator('#rosterList li').count(), 1);
  await page.click('#rosterClose');
  await page.selectOption('#winnerCount', '5');
  const hash = await page.textContent('#arenaProof');
  await page.click('#startBtn');
  const result = await compareReplay(page, '#resultOverlay', () => {
    const { winners, audit } = window.__ROULETTE_QA__.snapshot();
    return {
      winners,
      audit,
      hash: document.querySelector('#arenaProof').textContent,
      card: document.querySelector('#pointerStrip div:nth-child(2) span').textContent,
    };
  });
  assert.equal(result.hash, hash);
  assert.equal(result.card, result.winners.at(-1).label);
  assert.equal(new Set(result.winners.map((p) => p.id)).size, 5);
  result.audit.forEach((spin, i) => {
    assert.equal(spin.expectedIndex, spin.landedIndex);
    assert.equal(spin.contestants.length, 400 - i);
    assert.equal(spin.contestants[spin.landedIndex], result.winners[i].id);
  });
  await page.click('#resultCloseBtn');
  await page.click('#startBtn');
  await page.click('#resetBtn');
  assert.equal(await page.evaluate(() => window.__ROULETTE_QA__.snapshot().pendingTimers), 0);
  await page.close();
}

async function devil(browser) {
  const page = await open(browser, 'devil-survival');
  await page.fill('#participants', '기사*60');
  await page.selectOption('#startHP', '5');
  await page.selectOption('#winnerCount', '3');
  const hash = await page.textContent('#proof');
  const firstPlayer = page.locator('#rankingList .row').first();
  await firstPlayer.click();
  assert.equal(await firstPlayer.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.textContent('#proof'), hash);
  await page.click('#startBtn');
  const result = await compareReplay(page, '#winnerOverlay', () => window.__DEVIL_QA__.snapshot());
  assert.equal('HASH ' + result.hash, hash);
  assert.equal(result.alive.length, 3);
  assert.equal(result.out.length, 57);
  assert.ok(result.time < 50);
  await page.click('#confirm');
  await page.click('#startBtn');
  await page.click('#resetBtn');
  assert.equal(await page.evaluate(() => window.__DEVIL_QA__.snapshot().time), 0);
  await page.close();
}

async function ufo(browser) {
  const page = await open(browser, 'ufo-abduction');
  await page.fill('#participants', '우주인*101');
  await page.click('#start');
  assert.equal(await page.evaluate(() => window.__UFO_QA__.snapshot().running), false);
  await page.fill('#participants', '우주인*100');
  await page.selectOption('#winnerCount', '5');
  await page.selectOption('#speed', 'fast');
  await page.waitForFunction(() => document.querySelector('#count').textContent === '100 / 100');
  const hash = await page.textContent('#proof');
  await page.click('#start');
  const result = await compareReplay(page, '#result', () => window.__UFO_QA__.snapshot());
  assert.equal('HASH ' + result.hash, hash);
  assert.equal(result.winners.length, 5);
  assert.equal(result.abductionCount, 95);
  assert.equal(new Set([...result.abducted, ...result.winners.map((p) => p.id)]).size, 100);
  assert.deepEqual(result.abducted, result.fate.slice(0, 95));
  assert.ok(result.audit.every((a, i) => a.lockMs > 0 && a.groundAfter === 99 - i));
  assert.ok(result.simTime - result.audit.at(-1).timeMs / 1000 >= 0.999);
  await page.click('#resultClose');
  await page.click('#start');
  await page.click('#reset');
  const reset = await page.evaluate(() => window.__UFO_QA__.snapshot());
  assert.equal(reset.pendingTimers, 0);
  assert.equal(reset.animationActive, false);
  assert.equal(reset.abductionCount, 0);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    await pinball(browser, 'auto', 60, 59);
    await pinball(browser, 'manual', 6, 1);
    await zombie(browser);
    await roulette(browser);
    await devil(browser);
    await ufo(browser);
    console.log('Desktop and mobile replays matched for all five games.');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
