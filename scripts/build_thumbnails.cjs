// Builds the home card pictures from the art of the games themselves, so that a card
// never shows anybody or anything the game does not have. The scenes are in thumbnail_scenes.cjs.
// The id home stands for the banner, which is in banner_scene.cjs.
// With Playwright, Chromium and sharp installed, run node scripts/build_thumbnails.cjs [game-id ...]
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const sharp = require('sharp');
const scenes = require('./thumbnail_scenes.cjs');
const banner = require('./banner_scene.cjs');

const root = path.resolve(__dirname, '..');
const out = process.env.OUT || path.join(root, 'assets', 'thumbnails');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };

// Art lives inside closures. Each one gets a way in, and may be painted finer than on the stage.
function open(id, file, code) {
  const { patch = {} } = scenes[id];
  for (const [from, to] of patch[file] || []) {
    if (!code.includes(from)) throw new Error(file + ' no longer has ' + from);
    code = code.replaceAll(from, () => to);
  }
  // const Name = (() => { ... return what it exports; })(); becomes reachable as $Name.
  return code.replace(/\nconst (\w+) = \(\(\) => \{\n[\s\S]*?\n\}\)\(\);/g, (module, name) => {
    const at = module.lastIndexOf('\n  return ');
    return at < 0 ? module : module.slice(0, at + 1) + `  globalThis.$${name} = (code) => eval(code);\n` + module.slice(at + 1);
  });
}

const server = http.createServer((request, response) => {
  let file = path.join(root, decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
  if (file.endsWith(path.sep)) file += 'index.html';
  fs.readFile(file, (error, data) => {
    const [id, name, ...deeper] = path.relative(root, file).split(path.sep);
    if (!error && scenes[id] && !deeper.length && /\.(html|js)$/.test(name)) data = open(id, name, '\n' + data);
    response.writeHead(error ? 404 : 200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    response.end(data);
  });
});

// Paints one scene on the page of its game and returns it as a PNG.
async function paint(browser, base, id, { draw, dom }) {
  const page = await browser.newPage({ viewport: { width: 960, height: 640 }, deviceScaleFactor: 2, locale: 'ko-KR' });
  page.on('pageerror', (error) => console.error(id, error.message));
  await page.route((url) => url.origin !== base, (route) => route.abort());
  await page.goto(base + '/' + id + '/', { waitUntil: 'load' });
  await page.waitForTimeout(500);
  // Games drawn with elements instead of a canvas are arranged on the page and photographed.
  const image = dom ? (await page.evaluate(dom), await page.waitForTimeout(400), await page.screenshot()) : Buffer.from((await page.evaluate(async (scene) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    canvas.height = 1280;
    const c = canvas.getContext('2d');
    c.scale(2, 2);
    c.lineJoin = c.lineCap = 'round';
    c.imageSmoothingQuality = 'high';
    const load = async (src) => { const image = new Image(); image.src = src; await image.decode(); return image; };
    // A soft light, added to what is below it.
    const glow = (x, y, r, color, alpha = 1) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color); g.addColorStop(1, color.slice(0, 7) + '00');
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = alpha; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore();
    };
    const dim = (color, inner = 0.45) => {
      const g = c.createRadialGradient(480, 330, 640 * inner, 480, 330, 640);
      g.addColorStop(0, color.slice(0, 7) + '00'); g.addColorStop(1, color);
      c.fillStyle = g; c.fillRect(0, 0, 960, 640);
    };
    // Draws with the origin moved to x, y.
    const at = (x, y, scale, paint, turn = 0, flip = 1) => { c.save(); c.translate(x, y); c.rotate(turn); c.scale(scale * flip, scale); paint(c); c.restore(); };
    await (0, eval)('(' + scene + ')')({ c, load, glow, dim, at });
    return canvas.toDataURL('image/png');
  }, draw.toString())).split(',')[1], 'base64');
  await page.close();
  return image;
}

async function build(browser, base, id) {
  if (id === 'home') return buildBanner(browser, base);
  const image = await paint(browser, base, id, scenes[id]), name = scenes[id].name || id;
  fs.mkdirSync(path.join(out, 'small'), { recursive: true });
  await sharp(image).resize(960, 640).webp({ quality: 82 }).toFile(path.join(out, name + '.webp'));
  await sharp(image).resize(640, 427).webp({ quality: 76 }).toFile(path.join(out, 'small', name + '.webp'));
}

async function buildBanner(browser, base) {
  const cuts = [];
  for (let i = 0; i < banner.length; i += 4) {
    cuts.push(...await Promise.all(banner.slice(i, i + 4).map(async ({ game, draw, ...place }) => {
      const image = await sharp(await paint(browser, base, game, { draw })).trim({ background: '#0000', threshold: 1 }).png().toBuffer();
      return { ...place, src: 'data:image/png;base64,' + image.toString('base64') };
    })));
  }
  const page = await browser.newPage({ viewport: { width: 1440, height: 720 }, deviceScaleFactor: 2 });
  await page.setContent(`<style>
    body { margin: 0; height: 720px; overflow: hidden; background:
      radial-gradient(circle at 50% 52%, #b98bff, #8a45f6 30%, #6a2be400 62%),
      repeating-conic-gradient(from 4deg at 50% 52%, #ffffff12 0 9deg, #fff0 9deg 20deg), #5b1fd6; }
    img { position: absolute; transform: translate(-50%, -50%) rotate(var(--turn)); filter: drop-shadow(0 10px 12px #22046699); }
  </style>` + cuts.map(({ src, x, y, height, turn = 0 }) => `<img src="${src}" style="left:${x}px;top:${y}px;height:${height}px;--turn:${turn}rad">`).join(''));
  await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode())));
  const image = await page.screenshot();
  await page.close();
  const assets = process.env.OUT || path.join(root, 'assets');
  await sharp(image).resize(1440, 720).webp({ quality: 82 }).toFile(path.join(assets, 'home-cast.webp'));
  await sharp(image).resize(960, 480).webp({ quality: 78 }).toFile(path.join(assets, 'home-cast-960.webp'));
}

(async () => {
  const only = process.argv.slice(2);
  const jobs = ['home', ...Object.keys(scenes)].filter((id) => !only.length || only.includes(id));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (jobs.length) {
      const id = jobs.shift();
      await build(browser, base, id).catch((error) => { console.error(id + ': ' + error.message); process.exitCode = 1; });
    }
  }));
  await browser.close();
  server.close();
})();
