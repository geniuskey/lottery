// With Playwright and Chromium installed, run node scripts/check_play.cjs [game ...]
// Every game takes over the list used last, gives its own back on request,
// and copies a finished draw together with its link. The panel leads home,
// and offers the result only once there is one.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const engine = require('playwright')[process.env.BROWSER || 'chromium']; // BROWSER=webkit stands in for Safari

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

async function check(browser, base, game) {
  // Every game gets a visitor of its own, with nothing stored.
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'ko-KR' });
  await context.addInitScript(() => {
    window.copied = '';
    window.events = [];
    window.gtag = (...event) => events.push(event);
    navigator.clipboard.writeText = async (text) => {
      if (window.blocked) throw Error('blocked');
      window.copied = text;
    };
    if (!location.search.includes('faulty')) return;
    // Safari now and then hands out audio with a sample rate of 0,
    // and a clock that is no number. No draw may stop over that.
    const Native = window.AudioContext, broken = new WeakSet();
    window.AudioContext = class extends Native {
      constructor(options) { super(options); broken.add(this); }
    };
    const rate = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'sampleRate');
    Object.defineProperty(BaseAudioContext.prototype, 'sampleRate', { ...rate, get() { return broken.has(this) ? 0 : rate.get.call(this); } });
    const clock = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime');
    let reads = 0;
    Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { ...clock, get() {
      return ++reads % 90 < 30 ? [NaN, Infinity][reads % 2] : clock.get.call(this);
    } });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route((url) => url.origin !== base, (route) => route.abort());
  const list = page.locator('textarea').first(), note = page.locator('.play-note');
  const open = async (query = '?qa') => {
    await page.goto(base + '/' + game + '/' + query);
    await page.waitForFunction(() => !document.querySelector('textarea').disabled);
    await page.waitForTimeout(350); // longer than any input delay
  };
  const shown = () => page.evaluate(() => {
    const copy = document.body.cloneNode(true);
    copy.querySelectorAll('script, style, textarea, .about, .play-note').forEach((el) => el.remove());
    return copy.textContent;
  });
  const draw = async (people) => {
    await page.evaluate((text) => {
      const field = document.querySelector('textarea');
      field.value = text;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#start, #startBtn, #startButton').click();
    }, people);
    // Games that hash the list first keep the button off for a moment.
    await page.clock.runFor(100);
    await page.waitForTimeout(100);
    await page.evaluate(() => {
      const field = document.querySelector('textarea'), button = document.querySelector('#start, #startBtn, #startButton');
      if (!field.matches(':disabled') && !field.readOnly && !field.closest('[inert]')) button.click();
    });
    const copy = () => page.evaluate(() => {
      document.querySelectorAll('[id^="copy"], [id^="resultCopy"]').forEach((el) => el.checkVisibility() && el.click());
      return window.copied;
    });
    let text = '';
    for (let i = 0; i < 60 && !text; i++) {
      await page.clock.runFor(3000);
      text = await copy();
    }
    return text;
  };
  const shared = () => page.evaluate(() => localStorage.getItem('playpick-roster'));

  await open();
  assert.equal(await note.count(), 0, 'announces a list on the first visit');
  const panelCopy = page.locator('.copy-result'), home = page.locator('.home-link');
  assert.equal(await panelCopy.isVisible(), false, 'offers a result before the draw');
  assert.equal(await home.evaluate((link) => link.href), base + '/', 'has no way home');
  assert.ok(await home.isVisible(), 'hides the way home');
  assert.equal(await shared(), null, 'shares the default list');
  const own = await list.inputValue();

  const party = '가람, 나래, 다솜*2';
  await page.evaluate((text) => localStorage.setItem('playpick-roster', text), party);
  await open();
  assert.equal(await list.inputValue(), party, 'ignores the list used last');
  assert.match(await note.innerText(), /4명/);
  await note.getByRole('button').click();
  assert.equal(await list.inputValue(), own, 'does not give its own list back');
  await open();
  assert.equal(await list.inputValue(), own, 'brings back a list that was turned down');

  await list.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('마루, 바다, 사랑');
  assert.equal(await shared(), '마루, 바다, 사랑', 'does not share what was typed');
  // Turning down one list says nothing about the next.
  await page.evaluate((text) => localStorage.setItem('playpick-roster', text), '하늘, 나래, 다솜*2');
  await page.clock.install();
  await open();
  // Somebody added right before the start still takes part.
  const late = await list.inputValue() + ', 막차';
  const before = await shown();
  if (game !== 'pinball') assert.ok(before.includes('나래'), 'takes the text but not the people'); // names appear at the start

  const text = await draw(late);
  assert.ok(text, 'has nothing to copy after three minutes');
  assert.ok(await panelCopy.isVisible(), 'offers no result in the panel after the draw');
  // Bingo and the roulette list the winner alone.
  if (!['bingo', 'roulette'].includes(game)) assert.ok(text.includes('막차'), 'leaves out who was added last');
  const link = 'https://playpick.euiyun.com/' + game + '/';
  assert.ok(text.endsWith('▶ ' + link), 'copies no link');
  assert.equal(text.split('http').length, 2, 'copies more than one link');
  assert.match(text, /하늘|나래|다솜|막차/, 'copies no names'); // some list the winner alone

  const events = await page.evaluate(() => window.events);
  const started = events.filter(([, name]) => name === 'draw_start');
  assert.equal(started.length, 1, 'counts ' + started.length + ' starts');
  assert.deepEqual(started[0][2], { participants: 5, item_id: game });
  assert.ok(events.some(([, name]) => name === 'share'), 'does not count copies');
  assert.doesNotMatch(JSON.stringify(events), /하늘|나래|다솜|막차/, 'measures a name');

  // Without the Clipboard API the older command has to work, even over an open dialog.
  await page.evaluate(() => {
    window.blocked = true;
    document.addEventListener('copy', () => { window.selected = document.activeElement.value; });
  });
  assert.equal(await page.evaluate(() => Play.copy('본문')), true, 'cannot copy without the Clipboard API');
  assert.equal(await page.evaluate(() => window.selected), '본문\n\n▶ ' + link);
  assert.deepEqual(errors, []);

  await open('?faulty');
  assert.ok(await draw(late), 'does not finish with faulty audio');
  assert.deepEqual(errors, []);
  await context.close();
}

(async () => {
  const wanted = process.argv.slice(2);
  const queue = wanted.length ? wanted : games.slice();
  const total = queue.length;
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await engine.launch({ executablePath: process.env.CHROMIUM_PATH });
  const failed = [];
  await Promise.all(Array.from({ length: Math.min(8, os.availableParallelism()) }, async () => {
    while (queue.length) {
      const game = queue.shift(), from = Date.now();
      await check(browser, base, game).catch((error) => failed.push(game + ': ' + error.message.replace(/\s+/g, ' ').slice(0, 300)));
      if (process.env.TIMES) console.log(game, ((Date.now() - from) / 1000).toFixed(1) + 's');
    }
  }));
  await browser.close();
  server.close();
  if (failed.length) throw new Error(failed.join('\n'));
  console.log('Lists carry over and results carry their link in ' + total + ' games.');
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
  server.close();
});
