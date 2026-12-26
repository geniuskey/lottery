// One scene per game for build_thumbnails.cjs. Everything on it comes from the game: its own
// drawing functions, backgrounds and characters, only larger and closer together than in a match.
// Cards crop the picture to 16:9, share images to its upper part: keep faces near the middle.
/* global Sprites, Stage, DiskArt, Cast, Fighters, Boxing, Chase, DevilSprites, actors, Art, Arena, People, Pinball, Table, Show, Venues, Darts,
   landscape, trackTile, drumArt, barArt, marble, ballColor, NeonRace, $Stage, $Arena, $Table, $Forest */
module.exports = {
  bomb: {
    draw: async ({ c, load, glow, dim }) => {
      const bg = await load('foundry.webp');
      c.drawImage(bg, bg.width * 0.14, bg.height * 0.02, bg.width * 0.72, bg.width * 0.48, 0, 0, 960, 640);
      dim('#0a0420c0');
      c.imageSmoothingEnabled = false;
      const shadow = (x, y, s) => { c.fillStyle = '#05082e90'; c.beginPath(); c.ellipse(x, y, s * 0.46, s * 0.1, 0, 0, 7); c.fill(); };
      for (const [id, x, y, s, dir, pose] of [
        [4, 118, 262, 190, 1, { name: 'gasp', scared: true }], [1, 842, 262, 190, -1, { name: 'gasp', scared: true }],
        [3, 205, 430, 270, 1, { name: 'gasp', scared: true, tilt: -0.12 }], [0, 755, 430, 270, -1, { name: 'gasp', scared: true, tilt: -0.12 }],
      ]) { shadow(x, y + s * 0.58, s); Sprites.draw(c, id, x, y, s, dir, 0, pose, false); }
      shadow(480, 566, 310);
      Sprites.draw(c, 2, 480, 408, 300, 1, 0, { name: 'rim', scared: true }, false);
      glow(480, 200, 330, '#ff8a2a', 0.75);
      c.save(); c.translate(480, 218); c.scale(4.6, 4.6); c.drawImage(Sprites.hotBomb, -22, -31); c.restore();
      glow(558, 89, 150, '#fff0a0', 0.95);
      for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 26 + (i * 37) % 80; c.fillStyle = i % 2 ? '#fff691' : '#ff9521'; c.fillRect(558 + Math.cos(a) * d, 89 + Math.sin(a) * d, 8, 8); }
    },
  },
  chair: {
    patch: { 'stage.js': [['surface(128, 128, 2)', 'surface(128, 128, 9)']] },
    draw: async ({ c, load, glow, dim, at }) => {
      const bg = await load('disco.webp');
      c.drawImage(bg, bg.width * 0.12, 0, bg.width * 0.76, bg.width * 0.76 / 1.5, 0, 0, 960, 640);
      dim('#14063ab0');
      const dancer = $Stage('dancer'), chair = $Stage('chair');
      const put = (image, x, y, s, turn = 0, shade = true) => {
        if (shade) { c.fillStyle = '#0a023890'; c.beginPath(); c.ellipse(x, y, s * 0.4, s * 0.09, 0, 0, 7); c.fill(); }
        at(x, y, s, () => c.drawImage(image, -0.5, -0.96, 1, 1), turn);
      };
      put(dancer(4, 'worry'), 150, 330, 240); put(dancer(3, 'wow'), 815, 330, 240);
      glow(480, 420, 380, '#ffcf4a', 0.5);
      put(chair, 480, 590, 370);
      put(dancer(2, 'push'), 372, 500, 340, -0.1, false);
      put(dancer(1, 'push'), 588, 500, 340, 0.1, false);
      put(dancer(0, 'runRight'), 120, 612, 300, 0.12);
      put(dancer(5, 'runLeft'), 846, 612, 300, -0.12);
    },
  },
  'disk-shove': {
    patch: { 'art.js': [["const image = canvas(256, 224),\n      c = image.getContext('2d');", "const image = canvas(1024, 896),\n      c = image.getContext('2d');\n    c.scale(4, 4);"]] },
    draw: ({ c, glow, at }) => {
      DiskArt.sky(c, 960, 640);
      const deck = DiskArt.platform();
      c.drawImage(deck, -330, -80, 1620, 1620 * deck.height / deck.width);
      const disk = (id, face, x, y, s, turn = 0) => {
        c.fillStyle = '#04071aa0'; c.beginPath(); c.ellipse(x, y + s * 0.13, s * 0.42, s * 0.27, 0, 0, 7); c.fill();
        at(x, y, s / 256, () => c.drawImage(DiskArt.sprite(id, face), -128, -125, 256, 224), turn);
      };
      const trail = (x, y, l, h, color) => { const g = c.createLinearGradient(x - l, 0, x, 0); g.addColorStop(0, color.slice(0, 7) + '00'); g.addColorStop(1, color); c.fillStyle = g; c.fillRect(x - l, y - h / 2, l, h); c.fillRect(x - l * 1.1, y - h * 0.72, l * 0.8, h * 0.1); c.fillRect(x - l * 0.9, y + h * 0.66, l * 0.7, h * 0.1); };
      disk(4, 'idle', 500, 215, 190); disk(5, 'fear', 806, 268, 200, 0.18);
      trail(330, 420, 330, 190, '#38d8ffcc');
      disk(0, 'dash', 330, 408, 400, -0.06);
      disk(3, 'hit', 662, 412, 390, 0.14);
      glow(500, 400, 170, '#fff3a0', 0.95);
      c.fillStyle = '#fff8c8';
      for (let i = 0; i < 12; i++) at(500, 400, 1, () => { c.beginPath(); c.moveTo(34, -7); c.lineTo(i % 2 ? 96 : 134, 0); c.lineTo(34, 7); c.fill(); }, i * Math.PI / 6 + 0.2);
    },
  },
  'group-rps': {
    draw: ({ c, glow, at }) => {
      const g = c.createLinearGradient(0, 0, 960, 0);
      g.addColorStop(0, '#1b2f9a'); g.addColorStop(0.499, '#141f6c'); g.addColorStop(0.501, '#6d1450'); g.addColorStop(1, '#a81f63');
      c.fillStyle = g; c.fillRect(0, 0, 960, 640);
      c.fillStyle = '#ffffff0d'; for (let i = 0; i < 16; i++) at(480, 250, 1, () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(900, -70); c.lineTo(900, 70); c.fill(); }, i * Math.PI / 8);
      const f = c.createLinearGradient(0, 380, 0, 640); f.addColorStop(0, '#070a2600'); f.addColorStop(1, '#070a26e8'); c.fillStyle = f; c.fillRect(0, 380, 960, 260);
      glow(480, 220, 330, '#5570ff', 0.5);
      at(480, 400, 1.62, () => Cast.referee(c, 'calm', 1));
      at(262, 178, 1.12, () => Cast.hand(c, 0, '#ffc640'), -0.2);
      at(698, 178, 1.12, () => Cast.hand(c, 0, '#ffc640'), 0.2, -1);
      const paper = 1, scissors = 2, rock = 0;
      for (const [id, x, y, s, move, mood] of [[5, 132, 612, 1.3, paper, 'joy'], [2, 372, 622, 1.42, scissors, 'shock'], [0, 602, 622, 1.42, paper, 'fierce'], [6, 806, 612, 1.3, rock, 'worry']])
        at(x, y, s, () => Cast.animal(c, Cast.look(id), { mood, t: 1, main: { move, x: 70, y: -96, size: 0.55, turn: 0.12 } }));
    },
  },
  'devil-survival': {
    name: 'devil-chase',
    draw: async ({ c, load, glow, dim }) => {
      const bg = await load('castle.webp');
      c.drawImage(bg, bg.width * 0.14, 0, bg.width * 0.72, bg.width * 0.48, 0, 0, 960, 640);
      dim('#180310b8');
      c.imageSmoothingEnabled = false;
      glow(480, 250, 430, '#ff3a18', 0.7);
      const boss = DevilSprites.boss[1][3];
      const u = 11; c.drawImage(boss, 480 - boss.width * u / 2, 275 - boss.height * u / 2 - 18, boss.width * u, boss.height * u);
      glow(430, 150, 60, '#ff8a10', 0.8); glow(530, 150, 60, '#ff8a10', 0.8);
      const mage = (id, x, y, s, flip, turn) => {
        const image = DevilSprites.robes[id][2];
        c.fillStyle = '#0c051ac8'; c.beginPath(); c.ellipse(x, y + image.height * s * 0.47, s * 13, s * 3.4, 0, 0, 7); c.fill();
        const kit = DevilSprites.palettes[id];
        c.save(); c.translate(x, y); c.rotate(turn); c.scale(flip * s, s);
        const box = (color, ...r) => { c.fillStyle = color; c.fillRect(...r); };
        box('#100c21', 8, -7, 3.4, 20); box('#a86a35', 9, -6, 1.4, 18); box('#100c21', 7, -12, 5.4, 6); box(kit[3], 8, -11, 3.4, 4); box('#fff', 8, -11, 1.6, 1.8);
        c.drawImage(image, -image.width / 2, -image.height / 2); c.restore();
        glow(x + flip * 10 * s, y - 9 * s, 13 * s, kit[3], 0.75);
      };
      mage(1, 178, 440, 9.5, 1, -0.06); mage(3, 782, 440, 9.5, -1, 0.06); mage(2, 368, 540, 6.5, -1, -0.1); mage(4, 600, 540, 6.5, 1, 0.1);
    },
  },
  'punch-survival': {
    draw: async ({ c, load, glow, dim }) => {
      const bg = await load('ring.webp');
      c.drawImage(bg, bg.width * 0.1, bg.height * 0.06, bg.width * 0.8, bg.width * 0.8 / 1.5, 0, 0, 960, 640);
      dim('#040a24b0');
      // Real matches, until one uppercut sends somebody flying.
      let blow;
      for (let round = 1; !blow && round < 60; round++) {
        const match = Boxing.match(Boxing.lineup(['a', 'b', 'c', 'd', 'e', 'f']), 1, Object.keys(Boxing.modes)[0], 'card-' + round);
        for (let i = 0; !blow && i < 2400; i++) blow = match.step().find((e) => e.kind === 'hit' && !e.block && e.f.attack && ['upper', 'cross', 'hook'].includes(e.type));
      }
      const { f, b } = blow;
      const put = (who, x, y, unit, dir, mood) => { c.save(); c.translate(x, y); Fighters.draw(c, { ...who, dir }, 0.4, unit, 1, { mood }); c.restore(); };
      glow(560, 300, 380, '#ffdc50', 0.55);
      put({ ...f, id: 1 }, 372, 590, 8.4, 1);
      put({ ...b, id: 3, hit: 14, recoil: 1 }, 640, 560, 8.4, -1);
      c.fillStyle = '#fff6b0';
      for (let i = 0; i < 14; i++) { c.save(); c.translate(548, 232); c.rotate(i * Math.PI / 7); c.fillRect(48, -5, i % 2 ? 44 : 80, 10); c.restore(); }
    },
  },
  'chaser-survival': {
    draw: async ({ c, load, glow, dim }) => {
      const bg = await load('rooftop.webp');
      c.drawImage(bg, bg.width * 0.1, 0, bg.width * 0.8, bg.width * 0.8 / 1.5, 0, 0, 960, 640);
      dim('#080420b0');
      let shot;
      for (let round = 1; !shot && round < 60; round++) {
        const match = Chase.match(Chase.lineup(['a', 'b', 'c', 'd', 'e', 'f'], 3), 1, 3, 'card-' + round);
        for (let i = 0; !shot && i < 2400; i++) { match.step(); const h = match.hunter || match.boss; if (h?.attack && !h.attack.last && h.attack.age === h.attack.contact - 3 && h.attack.type !== 'stomp') shot = { h: structuredClone(h), all: structuredClone(match.players) }; }
      }
      const put = (who, x, y, u) => { c.fillStyle = '#04021ca0'; c.beginPath(); c.ellipse(x, y, 15 * u, 3.6 * u, 0, 0, 7); c.fill(); c.save(); c.translate(x, y); Sprites.draw(c, who, u, 1, 0.3, true, false, false); if (who.id === -1) Sprites.drawFront(c); c.restore(); };
      const runner = (id, dir, step, state = 'run') => ({ ...shot.all[0], id, dir, step, state, active: true, fall: null, vx: dir * 200, vy: 0, t: 3, look: 'scared' });
      glow(400, 260, 400, '#ff3a50', 0.5);
      put({ ...shot.h, dir: 1, rage: true }, 310, 565, 10);
      put(runner(3, 1, 4.4), 846, 440, 5.8); put(runner(1, 1, 1.4), 680, 590, 7.4);
    },
  },
  'zombie-arena': {
    draw: async ({ c, load, glow, dim }) => {
      const bg = await load('cemetery.webp');
      c.drawImage(bg, bg.width * 0.1, bg.height * 0.02, bg.width * 0.9, bg.width * 0.6, 0, 0, 960, 640);
      dim('#0a0420b0');
      c.imageSmoothingEnabled = false;
      const put = (sprite, x, y, s, flip = 1, turn = 0) => {
        c.fillStyle = '#05021aa8'; c.beginPath(); c.ellipse(x, y, s * 0.3, s * 0.07, 0, 0, 7); c.fill();
        c.save(); c.translate(x, y); c.scale(flip, 1); c.rotate(turn); c.drawImage(sprite, -s / 2, -s * 0.96, s, s); c.restore();
      };
      put(actors.pose(1, true, 2, 'hungry'), 300, 330, 230); put(actors.pose(2, true, 5, 'bite'), 660, 330, 230, -1);
      glow(480, 420, 330, '#9dff6a', 0.22);
      put(actors.pose(0, true, 1, 'bite'), 150, 560, 380, 1, 0.12); put(actors.pose(1, true, 6, 'bite'), 822, 560, 380, -1, 0.12);
      put(actors.pose(1, false, 2, 'panic'), 384, 620, 330, 1, -0.05); put(actors.pose(3, false, 5, 'grit'), 590, 620, 330);
      c.save(); c.translate(690, 500); c.rotate(0.35); c.drawImage(actors.shovel, -32, -128, 64, 144); c.restore();
    },
  },
  'ufo-abduction': {
    draw: ({ c }) => {
      globalThis.scene = c;
      $Stage('x = globalThis.scene');
      const race = { phase: 'race', winners: 1, byId: [], ships: [] };
      const ship = { x: 600, no: 0, vx: 0, lx: 600, lz: 0, r: 150, state: 'hold', hold: 1 };
      c.save(); c.scale(0.8, 0.8);
      c.drawImage($Stage('background'), 0, 0, 1200, 800);
      c.save(); c.translate(600, 165); c.scale(1.5, 1.5); c.translate(-600, -150);
      globalThis.args = [ship, race]; $Stage('cone(...globalThis.args)'); $Stage('ship(...globalThis.args)');
      c.restore();
      const figure = (...args) => { globalThis.args = args; $Stage('figure(...globalThis.args)'); };
      const shade = (x, y, r) => { c.fillStyle = 'rgba(1,7,28,.5)'; c.beginPath(); c.ellipse(x, y, r * 0.95, r * 0.22, 0, 0, 7); c.fill(); };
      figure(600, 480, 84, '#ffd13e', { hands: [[-1.2, -1.1], [1.25, -1.05]], feet: [[-0.7, 1.25], [0.6, 1.35]], mood: 'scared', turn: 0.16, t: 1.2 });
      const run = (x, y, r, tint, d) => { shade(x, y + r * 1.35, r); figure(x, y, r, tint, { hands: [[-1.35, d > 0 ? 0.3 : -0.8], [1.35, d > 0 ? -0.8 : 0.3]], feet: [[-0.85, 1.15], [0.8, 1.3]], mood: 'scared', turn: d * 0.14, t: 0.4 }); };
      run(205, 590, 92, '#4f92ff', -1); run(1000, 590, 92, '#6de457', 1); run(385, 672, 68, '#ff5fa7', -1); run(815, 676, 68, '#ff9239', 1);
      c.restore();
    },
  },
  'space-race': {
    patch: { 'arena.js': [['canvas.width = w * 2;\n    canvas.height = h * 2;', 'canvas.width = w * 9;\n    canvas.height = h * 9;'], ["const x = canvas.getContext('2d');\n    x.scale(2, 2);", "const x = canvas.getContext('2d');\n    x.scale(9, 9);"]] },
    draw: ({ c, glow, dim }) => {
      // The black hole stretch of the course, with three pilots on their way past it.
      Scenery.live.hole(c, Scenery.paint.hole(960, 640, 2), 960, 640, 0.5, 3, { x: 480, y: 40 });
      dim('#0a021cb0');
      const art = (name, ...args) => { globalThis.args = args; return $Arena(name + '(...globalThis.args)'); };
      c.drawImage(art('blackHole'), 130, -290, 700, 700);
      const rock = (x, y, s, turn) => { c.save(); c.translate(x, y); c.rotate(turn); c.drawImage(art('object', 'rock'), -s / 2, -s / 2, s, s); c.restore(); };
      rock(872, 96, 130, 0.5); rock(80, 120, 110, 2);
      const fly = (id, x, y, s, turn, mood, fire = 1) => {
        const color = SpaceRace.colors[id];
        glow(x, y, s * 0.6, color + 'ff', 0.3);
        c.save(); c.translate(x, y); c.rotate(turn);
        c.save(); c.rotate(-Math.PI / 2); c.drawImage(art('flame', color), -s * 0.38 - s * fire, -s * 0.2, s * fire, s * 0.4); c.restore();
        art('model', c, { id, color }, s, mood, -Math.PI / 2); c.restore();
      };
      fly(0, 190, 370, 370, -0.16, 'scared'); fly(2, 772, 370, 370, 0.16, 'push'); fly(1, 480, 330, 470, 0.05, 'happy');
    },
  },
  'dart-tournament': {
    draw: async ({ c, glow, at }) => {
      c.drawImage(Venues.hall('ship', 960, 640), 0, 0, 960, 640);
      Venues.live(c, 'ship', 960, 640, 3);
      at(335, 323, 0.59, () => { Venues.rim(c, 'ship', 1); c.drawImage(Venues.board('ship', $Arena('makeBoard()'), Darts, $Arena('R')), -500, -500, 1000, 1000); });
      const show = Object.create(Arena.prototype);
      Object.assign(show, { ctx: c, dart: document.getElementById('dartSprite'), sprites: new Map() });
      // The game keeps its darts small. Here the same picture is used at its full size.
      const plain = $Arena('surface');
      show.sprite = function (id) {
        const g = plain(400, 600), { color } = People.look(id), r = [0, 0, 400, 600];
        g.drawImage(this.dart, ...r); g.globalCompositeOperation = 'hue'; g.fillStyle = color; g.fillRect(...r);
        g.globalCompositeOperation = 'destination-in'; g.drawImage(this.dart, ...r);
        const half = plain(200, 300); half.canvas.width = 400; half.canvas.height = 600; half.drawImage(g.canvas, ...r);
        return half.canvas;
      };
      show.drawDart = function (id, x, y, size) {
        c.save(); c.translate(x, y); c.rotate($Arena('TWO_OCLOCK - DART_AXIS')); c.scale(size / 600, size / 600); c.shadowColor = '#000b'; c.shadowBlur = 26; c.shadowOffsetX = 14; c.shadowOffsetY = 22; c.drawImage(this.sprite(id), -21, -592); c.restore();
      };
      show.drawDart(3, 300, 196, 200); show.drawDart(5, 372, 380, 200);
      glow(335, 323, 90, '#ffe27a', 0.9);
      show.drawDart(1, 335, 323, 250);
      at(808, 652, 2.35, () => People.bust(c, People.look(1), { pose: 'throw', mood: 'grin', k: 0.3, time: 1 }));
    },
  },
  pinball: {
    patch: { 'worlds.js': [['const K = innerWidth < 600 ? 1.5 : 2;', 'const K = 4;']], 'table.js': [['names(game, list, leader, plain);', '']] },
    draw: ({ c }) => {
      const stage = document.getElementById('gameCanvas');
      stage.style.cssText = 'position:fixed;inset:0;width:960px;height:640px;max-width:none;max-height:none';
      Table.resize();
      let seed = 7;
      const match = Pinball.create({ count: 6, goal: 1, speed: 1, manual: false, random: () => (seed = (seed * 16807) % 2147483647) / 2147483647 });
      for (let i = 0; i < 700; i++) match.step();
      const spots = [[290, 612, 5, -3], [535, 622, -4, -5], [412, 535, 1, 4], [190, 520, 5, 2], [635, 512, -5, 3], [415, 700, 0, -6]];
      match.balls.forEach((b, i) => Object.assign(b, { r: 37, x: spots[i][0], y: spots[i][1], px: spots[i][0], py: spots[i][1], vx: spots[i][2], vy: spots[i][3], state: 'free', fell: false, life: i % 2, byAt: -9 }));
      match.alive.length = 0; match.alive.push(...match.balls); match.out.length = 0; match.steel.length = 0;
      match.flippers.forEach((f) => { f.a = Pinball.FLIPPER.up; });
      $Table("cam = { x: CX, y: 610, z: 1.28 }; effects = []; world = before = 'sea'; turn = 1; clock = 3");
      Table.draw(match, 0, 1);
      c.drawImage(stage, 0, 0, 960, 640);
    },
  },
  'gravity-orbit': {
    draw: ({ c, glow }) => {
      const { far, near } = Art.background(1920, 1280);
      c.drawImage(far, 0, 0, 960, 640); c.drawImage(near, 0, 0, 960, 640);
      const put = (image, size, flat) => { c.save(); c.translate(480, 330); c.scale(1, flat); c.drawImage(image, -size / 2, -size / 2, size, size); c.restore(); };
      c.save(); c.globalCompositeOperation = 'lighter'; put(Art.haloSprite(), 1060, 0.8); put(Art.diskSprite(0), 900, 0.68); put(Art.diskSprite(1), 860, 0.68); c.restore();
      put(Art.coreSprite(), 400, 0.8);
      glow(480, 330, 420, '#ff7a3a', 0.16);
      const crew = (id, x, y, s, turn, o) => { c.save(); c.translate(x, y); c.rotate(turn); c.scale(s, s); Art.astro(c, Art.look(id), { t: 1.1, ...o }); c.restore(); };
      // One holds on to the leg of the other above the hole.
      crew(1, 512, 330, 4.5, 0.42, { mood: 'scared', arms: [-2.2, -1.1], reach: 16, legs: [0.5, -0.35], long: 0.25 });
      crew(0, 214, 268, 5.4, -0.3, { mood: 'fierce', jet: 1, arms: [2.6, 0.2], reach: 15 });
      crew(4, 780, 246, 5, 0.34, { mood: 'happy', jet: 0.9, dir: -1, arms: [-2.6, -0.5], reach: 14 });
      crew(6, 742, 520, 4, -0.5, { mood: 'pain', dir: -1, arms: [-2.8, -0.4] });
      crew(2, 262, 540, 3.7, 0.6, { mood: 'scared', arms: [-2.3, -0.8] });
    },
  },
  'balloon-survival': {
    patch: { 'index.html': [
      ["surface(444, 444), g = c.getContext('2d'), path = new Path2D(shell);\n    g.scale(3, 3)", "surface(1332, 1332), g = c.getContext('2d'), path = new Path2D(shell);\n    g.scale(9, 9)"],
      ["surface(156, 156), g = c.getContext('2d'); g.scale(3, 3)", "surface(468, 468), g = c.getContext('2d'); g.scale(9, 9)"],
      ["surface(180, 210); const g = rig.getContext('2d'); g.scale(3, 3)", "surface(540, 630); const g = rig.getContext('2d'); g.scale(9, 9)"],
      ["surface(150, 100); const g = crate.getContext('2d'); g.scale(3, 3)", "surface(450, 300); const g = crate.getContext('2d'); g.scale(9, 9)"],
    ] },
    draw: ({ c, glow }) => {
      c.drawImage(Art.sky(960, 640, 2), 0, 0, 960, 640);
      for (const near of [false, true]) c.drawImage(Art.distance(960, 640, 2, near), -140, 0, 1248, 640);
      const ride = (k, x, y, s, turn, mood, act, hole) => {
        c.save(); c.translate(x, y); c.rotate(turn); c.scale(s, s);
        if (hole) { c.fillStyle = '#ffffff40'; for (const [a, b, r] of [[-62, -40, 12], [-80, -54, 9], [-96, -62, 6]]) { c.beginPath(); c.arc(a, b, r, 0, 7); c.fill(); } }
        c.drawImage(Art.envelopes[k], -74, -74, 148, 148);
        if (hole) { Art.tear(c, 0); Art.tear(c, 3); Art.plaster(c, 5); }
        c.drawImage(Art.rigging(), -30, 64, 60, 70);
        Art.pilot(c, k, mood, 0, 98);
        if (act) for (const q of [-1, 1]) Art.arm(c, k, q * 11, 106, q * 23, 84);
        c.drawImage(Art.basket(), -25, 104, 50, 100 / 3);
        if (!act) for (const q of [-1, 1]) Art.paw(c, k, q * 12, 109);
        c.restore();
      };
      ride(3, 120, 238, 1.15, 0.08, 'calm'); ride(0, 846, 236, 1.2, -0.06, 'worry');
      glow(480, 240, 380, '#ffb06a', 0.2);
      ride(4, 336, 248, 2.35, -0.1, 'joy', true); ride(1, 660, 268, 2.2, 0.16, 'shock', true, true);
    },
  },
  'chestnut-survival': {
    draw: async ({ c, load, glow, dim }) => {
      for (let i = 0; i < 100 && !$Forest('art.leaf && art.look && art.stride3 && cap'); i++) await new Promise((done) => setTimeout(done, 100));
      const art = $Forest('art');
      c.drawImage(await load('art/grove.webp'), 0, -30, 960, 700);
      dim('#1a0702a8');
      const put = (image, x, y, h, turn = 0, flip = 1, shade = true) => {
        const w = h * image.width / image.height;
        if (shade) { c.fillStyle = '#1a080280'; c.beginPath(); c.ellipse(x, y + h * 0.47, w * 0.42, h * 0.07, 0, 0, 7); c.fill(); }
        c.save(); c.translate(x, y); c.rotate(turn); c.scale(flip, 1); c.drawImage(image, -w / 2, -h / 2, w, h); c.restore();
      };
      put(art.look[3], 118, 372, 230, 0, 1); put(art.stand[4], 858, 372, 230, 0, -1);
      put(art.stride0[0], 268, 490, 250, -0.06, -1); put(art.stride3[1], 712, 496, 250, 0.06, 1);
      const drop = (x, y, s, turn) => {
        const g = c.createLinearGradient(x + s * 0.5, y - s * 1.7, x, y); g.addColorStop(0, '#fff0b000'); g.addColorStop(1, '#fff0b0a0');
        c.fillStyle = g; c.beginPath(); c.moveTo(x - s * 0.42, y - s * 0.1); c.lineTo(x + s * 0.4, y - s * 1.7); c.lineTo(x + s * 0.75, y - s * 1.6); c.lineTo(x + s * 0.42, y + s * 0.15); c.fill();
        put(art.burr, x, y, s, turn, 1, false);
      };
      glow(490, 300, 260, '#ffcf6a', 0.4);
      drop(488, 268, 250, 0.4); drop(240, 176, 130, 1.4); drop(738, 150, 120, 2.2);
      put(art.leaf, 380, 120, 46, 0.7, 1, false); put(art.leaf, 600, 520, 54, 2, 1, false); put(art.leaf, 60, 180, 44, 3, 1, false); put(art.leaf, 910, 250, 48, 1.2, 1, false);
    },
  },
  'marble-olympics': {
    draw: ({ c, glow }) => {
      landscape(c, 'chaos', 960, 640);
      c.save(); c.translate(480, 320); c.rotate(-0.07); c.scale(1.18, 1.18); c.translate(-500, -400);
      for (let y = -200; y < 1000; y += 400) { c.save(); c.translate(0, y); trackTile(c, 'chaos'); c.restore(); }
      const put = (x, y, s, turn, paint) => { c.save(); c.translate(x, y); c.rotate(turn); c.scale(s, s); paint(); c.restore(); };
      put(262, 282, 1.35, 0.42, () => barArt(c, 120, false, false)); put(768, 238, 1.35, -0.4, () => barArt(c, 110, false, true));
      put(505, 560, 1.4, -0.14, () => barArt(c, 150, true, false));
      put(210, 560, 1.7, 0, () => drumArt(c, 0)); put(815, 545, 1.7, 0, () => drumArt(c, 1));
      const roll = (id, x, y, r, dx, dy) => {
        c.save(); c.globalAlpha = 0.16; c.fillStyle = ballColor(id);
        for (let i = 1; i < 7; i++) { c.beginPath(); c.arc(x - dx * i, y - dy * i, r * (1 - i * 0.1), 0, 7); c.fill(); }
        c.restore();
        put(x, y, 1, 0, () => marble(c, id, r));
      };
      roll(3, 640, 170, 48, 4, 22); roll(4, 350, 205, 48, 16, 12); roll(2, 700, 372, 62, 14, 20);
      roll(1, 372, 400, 74, -10, 26); roll(0, 535, 366, 90, 6, 30);
      c.restore();
      glow(490, 300, 330, '#ff4fd0', 0.12);
    },
  },
  'neon-race': {
    patch: { 'index.html': [['const R = 2;\n                const S = {', 'const R = 7;\n                const S = {']] },
    draw: ({ c, glow }) => {
      const race = Object.create(NeonRace.prototype), stage = document.createElement('canvas');
      stage.width = 1200; stage.height = 800;
      Object.assign(race, { canvas: stage, ctx: stage.getContext('2d'), trackTop: 300, trackBottom: 800, cameraX: 260, colors: ['#ff007f', '#00f2ff', '#bc13fe', '#ffdd00', '#39ff14', '#ff4d00'] });
      race.initBackground();
      const g = race.ctx, horizon = race.horizonY;
      g.drawImage(race.skyCache, 0, 0);
      for (const layer of race.skylineLayers) race.drawTiled(layer.canvas, layer.parallax, horizon);
      g.drawImage(race.roadCache, 0, horizon);
      c.drawImage(stage, 0, 0, 960, 640);
      c.save(); c.globalAlpha = 0.5; c.fillStyle = '#ffffff'; for (const [x, y, w] of [[40, 300, 190], [700, 330, 240], [330, 590, 210], [10, 470, 130], [820, 520, 130]]) c.fillRect(x, y, w, 3); c.restore();
      race.getEmojiSprite = (emoji) => { const s = document.createElement('canvas'); s.width = s.height = 288; const x = s.getContext('2d'); x.font = '216px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(emoji, 144, 162); return s; };
      const colors = Object.keys(race.sprites.cars), models = Object.keys(race.sprites.cars[colors[0]]);
      const drive = (color, model, emoji, x, y, s, turn = 0) => {
        c.save(); c.translate(x, y); c.rotate(turn); c.scale(s, s);
        const flame = race.sprites.flames[colors[color]] || Object.values(race.sprites.flames)[0];
        c.save(); c.globalCompositeOperation = 'lighter'; c.drawImage(flame, -98, -13, 58, 26); c.restore();
        race.drawCar(c, { color: colors[color], model: models[model % models.length], emoji }); c.restore();
      };
      drive(3, 1, '🦊', 330, 300, 2.7, -0.05); drive(2, 2, '🐰', 742, 326, 2.9, 0.05); drive(5, 0, '🐼', 196, 512, 3, 0.03);
      glow(650, 468, 260, '#ff4fd0', 0.25);
      drive(0, 0, '🦁', 660, 476, 4.4, -0.06);
    },
  },
  roulette: {
    dom: () => {
      const style = document.createElement('style');
      style.textContent = `.about, .readout, .marquee, #expand, #arenaProof, #arenaTitle { display: none !important }
        #gameArea { position: fixed !important; inset: 0 !important; height: 640px !important; width: 960px !important; border-radius: 0 !important; z-index: 99 }
        #wheelMachine { width: 550px; top: 54.5% }`;
      document.head.append(style);
      document.body.classList.add('expanded');
    },
  },
  bingo: {
    dom: async () => {
      const wait = (ms) => new Promise((done) => setTimeout(done, ms)), $ = (id) => document.getElementById(id);
      $('startBtn').click();
      await wait(9000);
      const scene = document.createElement('div'), machine = document.querySelector('.machine').cloneNode(true);
      const drum = machine.querySelector('canvas'); drum.getContext('2d').drawImage($('drum'), 0, 0);
      const boards = [...document.querySelectorAll('.board')].slice(0, 3).map((b) => b.cloneNode(true));
      scene.style.cssText = 'position:fixed;inset:0;z-index:999;background:#170a45;overflow:hidden';
      const layer = (z) => { const node = document.createElement('canvas'); node.width = 1920; node.height = 1280; node.style.cssText = 'position:absolute;inset:0;width:960px;height:640px;z-index:' + z; scene.append(node); const g = node.getContext('2d'); g.scale(2, 2); return g; };
      layer(0).drawImage($('voyage'), 0, 0, 960, 640);
      machine.style.cssText = 'position:absolute;left:296px;top:-22px;width:368px;height:292px;transform:none;margin:0';
      scene.append(machine);
      boards.forEach((b, i) => { b.style.cssText += ';position:absolute;transition:none;opacity:1;filter:none;' + ['left:20px;top:290px;width:300px;height:330px;transform:rotate(-7deg)', 'left:640px;top:290px;width:300px;height:330px;transform:rotate(7deg)', 'left:310px;top:264px;width:340px;height:372px;z-index:2'][i]; scene.append(b); });
      const g = layer(5);
      Show.pirate(g, 196, 214, 176, 1, { tilt: -0.12 });
      Show.whale(g, 762, 190, 158, 1, -1);
      document.body.append(scene);
    },
  },
  'pirate-roulette': {
    draw: async ({ c, glow, at }) => {
      const view = Art.view('storm');
      c.fillStyle = '#ffd35c'; c.fillRect(0, 0, 960, 640);
      c.save(); c.translate(520, 300); c.fillStyle = '#ffb03a'; for (let i = 0; i < 20; i++) { c.rotate(Art.TAU / 20); c.beginPath(); c.moveTo(0, 0); c.lineTo(-90, -900); c.lineTo(90, -900); c.fill(); } c.restore();
      at(520, 560, 1, () => { Art.wave(c, -110, 1, '#1f8b98', Art.INK, 60, 190, 60); Art.wave(c, -50, 3, '#35b3b0', Art.INK, 46, 150, -80); });
      c.drawImage(view.deck, 330, 655, 940, 400, 0, 450, 960, 408);
      glow(520, 330, 420, '#fff3a8', 0.7);
      const crew = (id, x, y, s, o) => at(x, y, s, () => Art.sailor(c, Art.look(id), { t: 1.4, still: true, ...o }));
      crew(1, 128, 560, 2.5, { mood: 'shock', pose: 'cower', dir: 1 });
      crew(5, 858, 596, 2.35, { mood: 'shock', pose: 'cower', dir: -1 });
      at(500, 640, 1.42, () => {
        Art.barrelBack(c); Art.barrel(c, 'tavern');
        for (let i = 0; i < 7; i++) { const h = Art.hole(i, 7); Art.slot(c, h.x, h.y, i === 1 ? 'trap' : 'free', 1); }
        for (const [i, side, id] of [[0, -1, 1], [1, 1, 8], [3, 1, 5], [4, -1, 3], [6, 1, 9]]) { const h = Art.hole(i, 7); Art.stuck(c, h.x, h.y, side, Art.look(id).color, 1.15); }
      });
      const chips = ['#c98142', '#8c4a2c', '#ffe2a6', '#e0a93b'];
      for (let i = 0; i < 22; i++) { const a = -Math.PI * (0.04 + i / 21 * 0.92), d = 170 + (i * 67) % 130; at(500 + Math.cos(a) * d, 420 + Math.sin(a) * d * 0.62, 1, () => { if (i % 3) { c.beginPath(); c.rect(-15, -6, 30, 12); Art.ink(c, chips[i % 4], 3.4); } else { Art.star(c, 0, 0, 17); Art.ink(c, '#fff3a8', 3.4); } }, i * 1.7); }
      crew(0, 762, 372, 2.2, { mood: 'shock', pose: 'fly', dir: -1, t: 0.9 });
      Art.tentacle(c, 540, 320, 640, 190, 690, 372, 826, 322, 44, 15, Art.light(Art.CAPTAIN.skin, 0.1), -1);
      at(490, 362, 1.95, () => Art.octopus(c, Art.CAPTAIN, { mood: 'glee', arms: 'fly', t: 0.35, tip: -0.08, still: true }), -0.07);
    },
  },
  'ladder-game': {
    draw: ({ c, glow, dim, at }) => {
      const V = (i) => Art.look(i), rail = (x, gold) => { for (const [w, color] of [[27, Art.INK], [17, gold ? '#ffc21a' : '#a6cf4c'], [5, gold ? '#fff2a0' : '#d9f08a']]) { c.beginPath(); c.moveTo(x - (w === 5 ? 4 : 0), -10); c.lineTo(x - (w === 5 ? 4 : 0), 650); Art.line(c, color, w); } };
      c.drawImage(Art.tile(0, false), -200, -500, 1250, 1250);
      c.drawImage(Art.tile(0, true), -330, -640, 1500, 1500);
      const g = c.createLinearGradient(360, 0, 600, 0); g.addColorStop(0, '#ffdc4600'); g.addColorStop(0.5, '#ffe45cd0'); g.addColorStop(1, '#ffdc4600');
      c.fillStyle = g; c.fillRect(360, 0, 240, 640);
      rail(190); rail(480, true); rail(770);
      at(480, 190, 1.34, () => Art.goat(c, { t: 0.4, open: 0.8, gx: 0, gy: 0.9 }));
      glow(480, 420, 300, '#ffe45c', 0.4);
      at(335, 276, 2, () => Art.rung(c, 0, 145));
      const ride = (i, x, y, s, turn, mood, arms, gx, gy) => at(x, y, s, () => { Art.hanger(c); Art.pulley(c, 0.1); at(0, -7, 1, () => Art.veggie(c, V(i), { mood, arms, gx, gy, t: 0.5, id: i })); Art.bucket(c, V(i).paint); }, turn);
      ride(1, 168, 448, 2.4, 0.1, 'shock', 1, 0.4, -0.8);
      ride(4, 794, 444, 2.4, -0.08, 'fear', 0, -0.6, -0.9);
      ride(0, 480, 476, 2.6, -0.05, 'joy', 1, 0, 0);
      for (const [x, y, r, color] of [[306, 352, 0.4, '#8fdc62'], [655, 340, -0.7, '#ffb43c'], [332, 560, 1.4, '#8fdc62'], [642, 556, 2.2, '#5cba49'], [64, 280, -0.5, '#ffd23a'], [900, 268, 0.8, '#8fdc62']]) at(x, y, 1, () => Art.leaf(c, 0, 0, 13, 44, 0, color), r);
      dim('#0b3f5890', 0.62);
    },
  },
  'duck-race': {
    draw: ({ c, glow, dim, at }) => {
      const V = (i) => Art.look(i), place = Art.PLACES[2];
      c.drawImage(Art.tile(1.8, place.far), -150, -330, 1380, 690);
      c.drawImage(Art.tile(1.8, place.mid), -330, -370, 1500, 750);
      glow(420, 150, 460, '#fbffc0', 0.55);
      const g = c.createLinearGradient(0, 290, 0, 640); place.water.forEach((color, i) => g.addColorStop(i / 2, color));
      c.fillStyle = g; c.fillRect(0, 312, 960, 328); Art.ink(c, 'M-10 312H970', 5);
      const net = c.createPattern(Art.net(256, 24, 5, '#ffffff'), 'repeat'); net.setTransform(new DOMMatrix([1.7, 0, 0, 0.72, 60, 300]));
      c.globalAlpha = 0.42; c.fillStyle = net; c.fillRect(0, 312, 960, 328); c.globalAlpha = 1;
      const swirl = (x, y, w) => { c.strokeStyle = '#ffffffd0'; c.lineWidth = 6; c.beginPath(); c.ellipse(x, y, w, w * 0.2, 0, 0.1, 3.05); c.stroke(); };
      const duck = (i, x, y, s, o, turn = 0) => { at(x, y, s, () => Art.duck(c, V(i), o), turn); swirl(x, y, 47 * s); };
      const hippo = { open: 1, mood: 'wide' };
      at(690, 470, 1.72, () => Art.hippo(c, 'back', hippo));
      duck(4, 590, 448, 1.9, { mood: 'shock', open: 2, a: 0.95 }, -0.12);
      at(690, 470, 1.72, () => Art.hippo(c, 'front', hippo));
      swirl(712, 480, 292);
      for (let i = 0; i < 8; i++) { c.strokeStyle = '#ffffffb0'; c.lineWidth = 6; const y = 380 + i * 26; c.beginPath(); c.moveTo(20 + (i * 61) % 110, y + 24); c.quadraticCurveTo(250, y + 10, 420 + (i * 37) % 60, 420 + (y - 420) * 0.6); c.stroke(); }
      duck(1, 118, 446, 1.95, { mood: 'fear', open: 2 }, -0.05);
      duck(2, 548, 618, 2.2, { mood: 'effort', open: 1, a: 1.15 }, 0.05);
      duck(0, 300, 596, 3.3, { mood: 'shock', open: 2, a: 0.9 }, -0.07);
      for (let i = 0; i < 30; i++) { const x = 90 + (i * 173) % 560, y = 330 + (i * 97) % 260, r = 4 + (i * 7) % 9; Art.dot(c, x, y, r, '#ffffff'); Art.dot(c, x + r * 0.2, y + r * 0.2, r * 0.6, '#a8ecf6'); }
      dim('#0a4a4290', 0.66);
    },
  },
  'claw-machine': {
    draw: ({ c, glow, dim, at }) => {
      const { doll, look, claw, felt, box, star } = $Art('({ doll, look, claw, felt, box, star })');
      const g = c.createRadialGradient(480, 260, 40, 480, 300, 640); g.addColorStop(0, '#c9fff2'); g.addColorStop(0.45, '#4fd0c6'); g.addColorStop(1, '#0c6b78');
      c.fillStyle = g; c.fillRect(0, 0, 960, 640);
      c.fillStyle = '#ffffff24'; for (let i = 0; i < 16; i++) at(480, 260, 1, () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(900, -90); c.lineTo(900, 90); c.fill(); }, i * Math.PI / 8);
      dim('#063a48b0', 0.55);
      const put = (id, x, y, s, turn, pose) => at(x, y, s, () => doll(c, look(id), pose), turn);
      for (const [id, x, y] of [[9, 60, 470], [8, 900, 470], [11, 300, 520], [10, 668, 520]]) put(id, x, y, 2.5, 0, { mood: 'want', arms: 'up', gaze: [x < 480 ? 0.7 : -0.7, -0.8], t: id });
      for (const x of [150, 810]) glow(x, 420, 190, '#ffffff', 0.18);
      glow(480, 250, 300, '#fff2a0', 0.75);
      at(480, 178, 2.35, () => claw(c, 0.3, 0));
      put(1, 470, 452, 2.9, 0.1, { mood: 'grit', arms: 'cling', legs: 'kick', t: 1.2 });
      put(0, 480, 262, 3.1, 0, { mood: 'happy', arms: 'up', legs: 'dangle', t: 0.3 });
      at(480, 178, 2.35, () => claw(c, 0.3, 1));
      put(5, 196, 318, 3.25, -0.24, { mood: 'want', arms: 'cling', legs: 'dangle', gaze: [0.8, -0.4], t: 0.4 });
      put(6, 770, 318, 3.25, 0.24, { mood: 'angry', arms: 'cling', legs: 'dangle', gaze: [-0.8, -0.4], t: 0.9 });
      for (const [id, x, s] of [[4, 150, 3], [3, 812, 3], [2, 634, 2.7], [7, 322, 2.7]]) put(id, x, 582, s, 0, { mood: 'shock', arms: 'up', gaze: [x < 480 ? 0.7 : -0.7, -0.9], t: id });
      const colors = [[255, 150, 190], [255, 226, 120], [150, 226, 255], [190, 240, 170], [214, 176, 255]];
      for (let i = 0; i < 17; i++) felt(c, box(i * 60 - 36, 606 + (i % 3) * 6, 78, 78, 39), colors[(i * 3) % 5], { line: 6, dx: -7, dy: -8 });
      for (const [x, y, r] of [[340, 130, 18], [628, 118, 15], [306, 240, 11], [664, 236, 12]]) star(c, x, y, r, '#fff2a0', 0.3, 6);
    },
  },
  'tug-of-war': {
    draw: ({ c, glow, at }) => {
      const view = { x0: -330, x1: 330, y0: -380, y1: 90, cx: 0 };
      at(480, 500, 1.6, () => { Art.backdrop(c, 'jelly', view, 1); Art.ground(c, 'jelly', view, 1); });
      at(480, 480, 2.6, () => Art.pit(c, 'jelly', 0, 74, 0.8, 0.6));
      glow(480, 330, 330, '#ff9ad0', 0.3);
      at(480, 500, 1, () => {
        const grip = -46, rope = Stage.prototype;
        const crew = [
          [5, -448, 2.75, { dir: 1, lean: 0.42, team: -1, mood: 'grit', red: 0.9 }],
          [0, -250, 3.1, { dir: 1, lean: -0.08, team: -1, mood: 'shock', red: 0.3 }],
          [4, 452, 2.75, { dir: -1, lean: 0.5, team: 1, mood: 'grit', red: 0.9 }],
          [1, 262, 3.1, { dir: -1, lean: 0.5, team: 1, mood: 'grit', red: 0.8 }],
        ];
        at(392, -34, 2.9, () => Art.elephant(c, { dir: -1, t: 0.4, grip }));
        for (const [id, x, s, o] of crew) at(x, 0, s, () => Art.person(c, Art.look(id), { mode: 'pull', grip, t: 0.3, ...o }));
        const line = []; for (let i = 0; i <= 60; i++) line.push([-510 + i * 17, -140 + Math.sin(i * 1.1) * 5]);
        rope.rope.call({ roll: 0 }, c, line, 2.7);
        for (const [id, x, s, o] of crew) at(x, 0, s, () => Art.fists(c, Art.look(id), o.dir, o.lean, grip));
        c.save(); c.beginPath(); c.rect(-300, -500, 600, 552); c.clip();
        at(6, 112, 3.1, () => Art.person(c, Art.look(3), { dir: 1, mode: 'hang', mood: 'strain', team: -1, red: 0.9, t: 0.3, grip: -81 }));
        c.restore();
        for (const [r, w] of [[92, 9], [118, 6]]) { c.beginPath(); c.ellipse(6, 56, r, r * 0.17, 0, 0, Art.TAU); c.strokeStyle = '#ffc4da'; c.lineWidth = w; c.stroke(); }
        for (let i = 0; i < 13; i++) { const a = -Math.PI * (0.3 + i / 12 * 0.34), d = 272 + (i * 53) % 120; at(Math.cos(a) * d * 0.8, Math.sin(a) * d, 1, () => { c.beginPath(); c.ellipse(0, 0, 13 + (i * 5) % 12, 10 + (i * 3) % 7, 0, 0, Art.TAU); c.fillStyle = Art.PIT.jelly.main; c.fill(); Art.line(c, 5, Art.INK); }, a); }
      });
    },
  },
  'yutnori': {
    draw: ({ c, glow, dim, at }) => {
      const back = $Places('backdrop(0, 2)'), look = (id) => $Art('look(' + id + ')');
      c.drawImage(back, -845, -442, 2650, 2650 * 640 / 2100);
      const g = c.createLinearGradient(0, 350, 0, 640); g.addColorStop(0, '#e9cf98'); g.addColorStop(1, '#c08a3e');
      c.fillStyle = g; c.fillRect(0, 350, 960, 290);
      // The corner of the board they are running across.
      c.fillStyle = '#c8402f'; c.beginPath(); c.moveTo(90, 392); c.lineTo(870, 392); c.lineTo(1180, 660); c.lineTo(-220, 660); c.fill();
      c.fillStyle = '#f7eacb'; c.beginPath(); c.moveTo(116, 404); c.lineTo(844, 404); c.lineTo(1120, 660); c.lineTo(-160, 660); c.fill();
      c.strokeStyle = '#7a4a34'; c.lineWidth = 6; c.setLineDash([20, 16]); c.beginPath(); c.moveTo(150, 436); c.lineTo(820, 436); c.moveTo(170, 436); c.lineTo(620, 660); c.moveTo(800, 436); c.lineTo(340, 660); c.stroke(); c.setLineDash([]);
      for (const [x, y, r, color] of [[165, 436, 38, '#e0941a'], [320, 436, 26, '#fffaf0'], [480, 436, 26, '#fffaf0'], [640, 436, 26, '#fffaf0'], [800, 436, 38, '#2f6fc0'], [480, 590, 62, '#7b4bb3']]) for (const [k, fill] of [[1, '#4a2a1e'], [0.88, color], [0.66, '#fff6dc']]) { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, r * k, r * k * 0.5, 0, 0, 7); c.fill(); }
      dim('#3a120a80', 0.6);
      const shade = (x, y, r) => { c.fillStyle = '#3a160a66'; c.beginPath(); c.ellipse(x, y, r, r * 0.24, 0, 0, 7); c.fill(); };
      const who = (id, x, y, s, mood, arms, turn, flip = 1) => { shade(x, y, s * 34); at(x, y - 10, s, () => $Art('figure')(c, look(id), { mood, arms }), turn, flip); };
      glow(500, 250, 300, '#ffe9a0', 0.26);
      shade(730, 560, 240);
      at(735, 560, 3.05, () => $Art('tiger')(c, { t: 0.05, mood: 'bite' }), 0.03, -1);
      who(3, 118, 556, 2.75, 'shock', 'out', -0.12);
      who(0, 338, 606, 3.55, 'shock', 'up', -0.1);
      for (const [x, y, yaw, tilt, roll, mark, s] of [[508, 92, -0.5, 0.5, 3.3, 1, 1], [640, 60, 0.7, 0.7, 0.2, 0, 0.9], [182, 88, 0.9, 0.4, 3.0, 0, 0.95], [860, 116, -0.9, 0.5, 6.1, 0, 0.9]]) $Art('stick')(c, x, y, 178 * s, 22 * s, yaw, tilt, roll, mark);
    },
  },
  'fishing-derby': {
    draw: ({ c, glow, at }) => {
      const S = 2.35, X = 480, Y = 470, t = 1.1;
      const v = { l: -X / S, r: X / S, top: -Y / S, bottom: (640 - Y) / S, cx: 0, hz: 74 };
      at(X, Y, S, () => {
        Waters.above(c, 'reef', v, t);
        at(-132, -26, 0.72, () => Art.angler(c, Art.look(6), { state: 'robbed', mood: 'shock', t: 0.2 }));
        at(150, -24, 0.72, () => Art.angler(c, Art.look(7), { state: 'cheer', mood: 'wow', t: 0.1 }));
        Waters.swell(c, 'reef', -20, 0.8, v, t);
        Waters.below(c, 'reef', v, t);
      });
      glow(612, 240, 330, '#ffe27a', 0.75);
      const puff = (x, y, s) => at(x, y, s, () => { for (const [dx, h, w] of [[-34, 46, 13], [-17, 74, 15], [0, 92, 17], [18, 70, 15], [36, 44, 13]]) { c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(dx - w, 10); c.quadraticCurveTo(dx * 1.2 - w * 0.4, -h * 0.5, dx * 1.7, -h); c.quadraticCurveTo(dx * 1.2 + w * 0.7, -h * 0.45, dx + w, 10); c.fill(); } });
      puff(640, 470, 2);
      c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(640, 488, 118, 13, 0, 0, Math.PI * 2); c.fill();
      const look = Art.look(3), pose = { state: 'fight', pull: 0.7, mood: 'wow', t: 0.5 }, tip = Art.tip(pose), k = 2.5, bx = 330, by = 462;
      const mouth = [742, 118], from = [bx + tip.x * k, by + tip.y * k];
      for (const [color, width] of [['#17203f', 9], ['#ffffff', 4]]) { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(...from); c.quadraticCurveTo(from[0] + 60, 30, ...mouth); c.stroke(); }
      at(bx, by, k, () => Art.angler(c, look, pose));
      at(mouth[0], mouth[1], 1, () => { c.translate(-184, 0); Art.fish(c, 'carp', 368, 0.35, 'shock'); }, -0.72);
      for (const [x, y, s, a] of [[556, 300, 11, 0.5], [600, 372, 15, -0.4], [820, 330, 13, 0.6], [862, 250, 9, 0.8], [520, 392, 9, -0.7], [790, 408, 16, 0.3], [724, 420, 10, 0]]) at(x, y, s, () => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, 0.8, 0, Math.PI); c.quadraticCurveTo(-0.7, -0.9, 0, -2); c.quadraticCurveTo(0.7, -0.9, 0.8, 0); c.fill(); }, a);
      at(X, Y, S, () => Waters.swell(c, 'reef', 2, 1, v, t, true));
      at(150, 118, 1.5, () => Art.gull(c, 0.1, { flap: 0.8 }));
    },
  },
  'mugunghwa': {
    draw: ({ c, glow, at }) => {
      const kid = (n, x, y, s, pose, mood, more = {}) => at(x, y, s, () => Art.child(c, Art.look(n), { pose: Art.FREEZE[pose], mood, t: 0.3, sweat: 0.6, ...more }));
      const tree = Art.trunk('alley');
      at(-80, -90, 1, () => Art.panorama(c, 1120, 560, 'alley'));
      c.fillStyle = '#e0a062'; c.fillRect(0, 430, 960, 210);
      at(900, 640, 1.35, () => c.drawImage(tree.canvas, tree.x, tree.y, tree.w, tree.h));
      glow(560, 250, 430, '#fff0b0', 0.85);
      at(585, 760, 2.45, () => Art.goblin(c, { view: 'front', mood: 'spot', t: 0.4, gaze: -0.6 }));
      kid(0, 95, 575, 2.5, 5, 'kiss');
      kid(3, 880, 600, 2.7, 6, 'shock');
      kid(2, 312, 632, 3.3, 1, 'cross');
      at(299, 433, 1.45, () => Art.butterfly(c, 0.1));
    },
  },
  'school-dance': {
    dom: async () => {
      const wait = (ms) => new Promise((done) => setTimeout(done, ms));
      const style = document.createElement('style');
      style.textContent = `.sidebar, .about, .toolbar, .student-name, .copyright { display: none !important }
        .game-area { position: fixed !important; inset: 0 !important; width: 960px !important; height: 640px !important; z-index: 99 }`;
      document.head.append(style);
      const list = document.querySelector('textarea');
      list.value = '영수, 영호, 영식, 영철';
      list.dispatchEvent(new Event('input', { bubbles: true }));
      await wait(600);
      document.getElementById('startBtn').click();
      for (let i = 0; i < 150 && document.querySelectorAll('.dancing').length < 4; i++) await wait(100);
    },
  },
};
