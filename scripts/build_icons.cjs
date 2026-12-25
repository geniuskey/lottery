// Renders the 180px home-screen PNGs from the SVG icons.
// With Playwright and Chromium installed, run node scripts/build_icons.cjs
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const icons = path.join(root, 'assets', 'icons');
const jobs = fs.readdirSync(icons).filter(name => name.endsWith('.svg'))
  .map(name => [path.join(icons, name), path.join(icons, name.replace('.svg', '.png'))]);
jobs.push([path.join(root, 'favicon.svg'), path.join(root, 'apple-touch-icon.png')]);

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 180, height: 180 } });
    for (const [source, target] of jobs) {
      // iOS rounds the corners itself, so the PNG fills the whole square.
      const svg = fs.readFileSync(source, 'utf8').replace('rx="14"', 'rx="0"');
      await page.setContent(`<style>body{margin:0}svg{display:block;width:180px;height:180px}</style>${svg}`);
      await page.screenshot({ path: target });
    }
    console.log(`Rendered ${jobs.length} icons`);
  } finally {
    await browser.close();
  }
})();
