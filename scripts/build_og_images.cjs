// Builds the 1200x630 share images in assets/og from the home cards and icons.
// With Playwright and Chromium installed and a network connection for the fonts,
// run node scripts/build_og_images.cjs [game-id ...]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'assets', 'og');
const url = file => pathToFileURL(path.join(root, file)).href;
const only = process.argv.slice(2);

// How far down the 3:2 art to crop, in percent. The default keeps the top.
const crop = {
  'pirate-roulette': 0,
  'fishing-derby': 40,
  'duck-race': 100,
  'claw-machine': 18,
  'tug-of-war': 70,
  'yutnori': 20,
  'mugunghwa': 85,
  'ladder-game': 100,
  'avalanche-rush': 45,
  'balloon-survival': 100,
  bingo: 25,
  bomb: 75,
  chair: 100,
  'chaser-survival': 85,
  'chestnut-survival': 100,
  'dart-tournament': 50,
  'devil-survival': 55,
  'disk-shove': 100,
  'gravity-orbit': 45,
  'group-rps': 55,
  'kaiju-climb': 28,
  'marble-olympics': 55,
  'neon-race': 100,
  'night-heist': 20,
  pinball: 85,
  'punch-survival': 55,
  roulette: 45,
  'school-dance': 45,
  'sky-dive': 50,
  'space-race': 60,
  'ufo-abduction': 85,
  'zombie-arena': 100
};

const html = ({ id, title, line, limit, art, icon }) => `<!doctype html><html lang="ko"><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&display=block">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable.min.css">
<style>
  * { box-sizing: border-box; margin: 0; }
  body { position: relative; width: 1200px; height: 630px; overflow: hidden; background: #101019; color: #fff; font-family: "Pretendard Variable"; }
  .art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% ${crop[id] ?? 0}%; }
  .shade { position: absolute; inset: 0; background: linear-gradient(transparent 42%, #0b0820b8 66%, #0b0820f5 88%); }
  .copy { position: absolute; left: 56px; right: 56px; bottom: 44px; display: flex; align-items: center; gap: 32px; }
  .icon { flex: none; width: 148px; height: 148px; border-radius: 33px; box-shadow: 0 0 0 5px #fff, 0 14px 34px #0009; }
  h1 { font: 400 88px/1.08 "Black Han Sans"; letter-spacing: -.01em; white-space: nowrap; text-shadow: 0 4px 18px #000a; }
  p { margin-top: 10px; font-size: 33px; font-weight: 650; letter-spacing: -.02em; white-space: nowrap; color: #e9e4ff; text-shadow: 0 2px 10px #000c; }
  .brand { position: absolute; top: 34px; left: 40px; padding: 11px 22px 12px; border-radius: 99px; background: #0b0820c7; font-size: 27px; font-weight: 900; font-style: italic; letter-spacing: -.02em; }
  .brand b { color: #b79dff; font-weight: inherit; }
  .limit { position: absolute; top: 34px; right: 40px; padding: 11px 22px 12px; border-radius: 99px; background: #ffe550; color: #1c1230; font-size: 27px; font-weight: 800; letter-spacing: -.02em; }
</style>
<img class="art" src="${art}"><div class="shade"></div>
<div class="brand">PLAY<b>PICK</b></div>${limit ? `<div class="limit">${limit}</div>` : ''}
<div class="copy"><img class="icon" src="${icon}"><div><h1>${title}</h1><p>${line}</p></div></div>`;

(async () => {
  const browser = await chromium.launch();
  const draft = path.join(out, '.draft.html');
  try {
    fs.mkdirSync(out, { recursive: true });
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.goto(url('index.html'), { waitUntil: 'domcontentloaded' });
    const games = await page.locator('.game-card').evaluateAll(cards => cards.map(card => ({
      id: card.getAttribute('href').split('/')[1],
      title: card.querySelector('h2').textContent.trim(),
      line: card.querySelector('p').textContent.trim(),
      limit: card.querySelector('.limit').textContent.trim(),
      art: card.querySelector('img').src
    })));
    const jobs = games.map(game => ({ ...game, icon: url(`assets/icons/${game.id}.svg`) }));
    jobs.push({
      id: 'home', title: '추첨을 게임처럼!', line: `이름만 입력하면 바로 시작하는 ${games.length}가지 무료 추첨 게임`,
      art: url('assets/home-cast.webp'), icon: url('favicon.svg')
    });
    for (const job of jobs.filter(job => !only.length || only.includes(job.id))) {
      fs.writeFileSync(draft, html(job));
      await page.goto(pathToFileURL(draft).href, { waitUntil: 'load' });
      const state = await page.evaluate(async text => {
        const loaded = await Promise.all(['88px "Black Han Sans"', '650 33px "Pretendard Variable"'].map(font => document.fonts.load(font, text)));
        await document.fonts.ready;
        return {
          fonts: loaded.every(faces => faces.length),
          images: [...document.images].every(image => image.naturalWidth),
          fits: [...document.querySelectorAll('h1, p')].every(node => node.getBoundingClientRect().right <= 1150)
        };
      }, job.title + job.line);
      assert.deepEqual(state, { fonts: true, images: true, fits: true }, job.id);
      await page.screenshot({ path: path.join(out, `${job.id}.jpg`), type: 'jpeg', quality: 86 });
      console.log(job.id);
    }
  } finally {
    fs.rmSync(draft, { force: true });
    await browser.close();
  }
})();
