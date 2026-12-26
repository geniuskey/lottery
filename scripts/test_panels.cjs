// The side panel keeps to what the draw needs. Its look is up to each game.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const games = fs.readdirSync(root).filter((dir) => fs.existsSync(path.join(root, dir, 'index.html')));

for (const id of games) test(id, () => {
  const html = fs.readFileSync(path.join(root, id, 'index.html'), 'utf8');
  // Some games keep the heading in front of the panel, for their mobile layout.
  const start = Math.min(...['<aside', '<header class="brand"'].map((tag) => html.indexOf(tag)).filter((at) => at >= 0));
  const panel = html.slice(start, html.indexOf('</aside>')).replace(/<!--[\s\S]*?-->/g, '');
  assert.equal(panel.match(/<a class="home-link" href="\.\.\/"/g)?.length, 1, 'one way home');
  assert.ok(panel.indexOf('class="home-link"') < panel.indexOf('<h1'), 'the way home comes before the name');
  // The game enables this button when a result is ready.
  assert.equal(panel.match(/<button type="button" class="copy-result" id="copy\w*" disabled>/g)?.length, 1, 'one hidden copy button');
  assert.match(panel, /class="[^"]*\bdraw-board"/);
  assert.doesNotMatch(panel, /github\.com|buymeacoffee\.com/, 'project links belong below the game');
  // Emoji look different on every device. ▶ turns into one on iOS.
  assert.doesNotMatch(panel, /\p{Emoji_Presentation}|[▶↺]/u, 'emoji in the panel');
  assert.doesNotMatch(html, /참여자|실시간 랭킹/, 'other games say 참가자 and 실시간 순위');
  assert.doesNotMatch(panel, />\s*(READY|LIVE|FINAL)\s*</, 'the state of the draw is in Korean');
  assert.match(panel, /<textarea[^>]*>\s*영수, 영호, 영식, 영철, 광수, 상철<\/textarea\s*>/, 'every game starts with the same names');
  // On a phone the row with the start button moves to the bottom of the screen.
  assert.match(panel, /class="[^"]*\bstart-bar"(?:(?!<\/div>)[\s\S])*id="(start|startBtn|startButton)"/);
  assert.match(html, /assets\/about\.css">\s*<link rel="stylesheet" href="\.\.\/assets\/start-bar\.css" media="\(max-width: \d+px\) and \(min-height: 480px\)">/);
  assert.match(html.slice(html.indexOf('about:start')), /buymeacoffee\.com[\s\S]*github\.com/);
});
