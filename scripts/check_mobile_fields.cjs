// With Playwright and Chromium installed, run node scripts/check_mobile_fields.cjs [game ...]
// iOS zooms the page into any focused field whose text is smaller than 16px.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const games = fs.readdirSync(root).filter(dir => fs.existsSync(path.join(root, dir, 'index.html')));
const pages = process.argv.length > 2 ? process.argv.slice(2) : ['home', ...games];
// Phone upright, phone on its side, tablet: layouts change with width, the rule must not.
const screens = [[390, 844], [844, 390], [820, 1180]];
const shots = process.env.SHOTS;

async function check(browser, name) {
  const file = path.join(root, name === 'home' ? '' : name, 'index.html');
  const problems = [];
  for (const [width, height] of screens) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
    const page = await context.newPage();
    await page.route(/^https?:/, route => route.abort());
    await page.goto(pathToFileURL(file).href);
    const { fields, small, wide } = await page.evaluate(() => {
      const fields = [...document.querySelectorAll('input, select, textarea')]
        .filter(field => !['checkbox', 'radio', 'range'].includes(field.type));
      return {
        fields: fields.length,
        small: fields.filter(field => parseFloat(getComputedStyle(field).fontSize) < 16)
          .map(field => `${field.tagName.toLowerCase()}#${field.id} ${getComputedStyle(field).fontSize}`),
        wide: document.documentElement.scrollWidth - document.documentElement.clientWidth
      };
    });
    if (!fields) problems.push(`${width}x${height}: no fields found`);
    if (small.length) problems.push(`${width}x${height}: under 16px: ${small.join(', ')}`);
    if (wide > 0) problems.push(`${width}x${height}: page is ${wide}px too wide`);
    if (shots) await page.screenshot({ path: path.join(shots, `${name}-${width}.png`) });
    await context.close();
  }
  return problems.map(problem => `${name} ${problem}`);
}

(async () => {
  const browser = await chromium.launch();
  try {
    const queue = [...pages], problems = [];
    await Promise.all(Array.from({ length: Math.min(6, os.availableParallelism()) }, async () => {
      while (queue.length) problems.push(...await check(browser, queue.shift()));
    }));
    assert.deepEqual(problems.sort(), []);
    console.log(`Mobile fields passed on ${pages.length} pages`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
