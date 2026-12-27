// Project the fixed battle onto the floor. Only the floor stretches on tall screens.
// Reads the battle, never changes it: nothing in here can influence who wins.
const DevilArena = (() => {
  const canvas = document.getElementById('gameCanvas'),
    ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = 2 * Math.PI,
    { boss, titan, robes, char, skull, hats, lava, palettes } = DevilSprites;
  const castle = new Image();
  castle.src = 'castle.webp';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const camera = { x: 600, y: 450, zoom: 1 };
  let width = 1200,
    sy = 1,
    pixel = 1,
    shake = 0,
    flash = 0,
    flashColor = '255,240,215',
    dusk = 0,
    heat = 0,
    effects = [],
    chips = [],
    words = [],
    slabs = [],
    lost = [],
    labels = new Map();
  const accents = { dash: '#ff4546', fire: '#ff9d28', bolts: '#55ecff', wave: '#ce7aff' };
  function resize() {
    const box = canvas.getBoundingClientRect();
    width = Math.max(1, box.width);
    pixel = (Math.min(2, devicePixelRatio, 2100 / width) * Pace.quality * width) / 1200;
    canvas.width = Math.round(1200 * pixel);
    canvas.height = Math.round((box.height * 1200 * pixel) / width);
    sy = canvas.height / (900 * pixel);
    labels.clear();
  }
  function reset() {
    effects = [];
    chips = [];
    words = [];
    slabs = [];
    lost = [];
    shake = flash = dusk = heat = 0;
    Object.assign(camera, { x: 600, y: 450, zoom: 1 });
    labels.clear();
  }
  const kit = (p) => palettes[(p.ticket - 1) % palettes.length];

  // ------------------------------------------------------------- small things
  // Small radial light textures are reused for the braziers, fire and eyes.
  const lights = {};
  function glow(x, y, w, h, color) {
    if (!lights[color]) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d'),
        paint = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      paint.addColorStop(0, color);
      paint.addColorStop(1, color + '00');
      g.fillStyle = paint;
      g.fillRect(0, 0, 128, 128);
      lights[color] = c;
    }
    ctx.drawImage(lights[color], x - w / 2, y - h / 2, w, h);
  }
  function oval(x, y, w, h, fill, line, thick = 3) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0, w), Math.max(0, h), 0, 0, tau);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (line) {
      ctx.strokeStyle = line;
      ctx.lineWidth = thick;
      ctx.stroke();
    }
  }
  function spray(x, y, count, colors, { speed = 200, up = 160, g = 620, life = 0.6, size = 7 } = {}) {
    if (reduced.matches) return;
    for (let i = 0; i < count && chips.length < 420; i++) {
      const a = Math.random() * tau,
        v = speed * (0.3 + Math.random() * 0.7);
      chips.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * 0.55 - up * (0.4 + Math.random()),
        g,
        t: 0,
        life: life * (0.6 + Math.random() * 0.8),
        size: size * (0.6 + Math.random() * 0.8),
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }
  function say(text, x, y, color = '#fff', size = 32, life = 0.9) {
    if (words.some((w) => w.text === text && w.t < 0.35)) return;
    if (words.length > 9) words.shift();
    words.push({ text, x, y, color, size, life, t: 0 });
  }
  const fire = ['#ff5126', '#ffbd32', '#fffee4', '#ff7a14'],
    magic = ['#a8f6ff', '#fff', '#d7a6ff'];

  // ------------------------------------------------------------- the hall
  const cell = DevilBattle.grid,
    area = DevilBattle.bounds;
  // Edge slabs reach out to the walls of the picture.
  function slab(i) {
    const c = i % cell.cols,
      r = Math.floor(i / cell.cols);
    const x = c === 0 ? -20 : area.x + c * cell.w,
      y = r === 0 ? 247 : area.y + r * cell.h;
    const x2 = c === cell.cols - 1 ? 1220 : area.x + (c + 1) * cell.w,
      y2 = r === cell.rows - 1 ? 807 : area.y + (r + 1) * cell.h;
    return { x, y, w: x2 - x, h: y2 - y };
  }
  const chance = (n) => {
    const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
    return v - Math.floor(v);
  };
  let boiling = null;
  function ground(b, t) {
    if (castle.naturalWidth) ctx.drawImage(castle, 0, 0, 1200, 900 * sy);
    const { cols, rows } = cell;
    const tiles = b.tiles;
    const holes = [];
    tiles.forEach((v, i) => v.gone && holes.push(i));
    if (holes.length) {
      boiling ||= ctx.createPattern(lava, 'repeat');
      boiling.setTransform(new DOMMatrix([4.4, 0, 0, 3.4 * sy, Math.sin(t * 0.5) * 40 + t * 9, t * 14]));
      ctx.fillStyle = boiling;
      for (const i of holes) {
        const s = slab(i);
        ctx.fillRect(s.x, s.y * sy, s.w + 0.6, s.h * sy + 0.6);
      }
      // What is left of the floor gets a broken edge and a side to look at.
      const deep = b.duel ? 74 : 26;
      const open = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows && tiles[r * cols + c].gone;
      for (const i of holes) {
        const c = i % cols,
          r = Math.floor(i / cols),
          s = slab(i),
          y = s.y * sy,
          h = s.h * sy;
        if (!open(c, r - 1)) {
          const d = r === 0 ? 14 : deep;
          ctx.fillStyle = '#1b1128';
          ctx.fillRect(s.x, y, s.w + 0.6, d);
          for (let k = 0; k < 6; k++) {
            const w = s.w / 6,
              drop = d + Math.round(chance(i * 9 + k) * 4) * 4;
            ctx.fillStyle = k % 2 ? '#2c1d3d' : '#34234a';
            ctx.fillRect(s.x + k * w, y, w - 3, drop);
            ctx.fillStyle = '#ff6a1c66';
            ctx.fillRect(s.x + k * w, y + drop - 6, w - 3, 6);
          }
          ctx.fillStyle = '#5b4673';
          ctx.fillRect(s.x, y - 3, s.w + 0.6, 4);
        }
        for (const [side, at] of [
          [-1, s.x],
          [1, s.x + s.w],
        ]) {
          if (open(c + side, r) || c + side < 0 || c + side >= cols) continue;
          for (let k = 0; k < 6; k++) {
            const w = 5 + Math.round(chance(i * 7 + k + side) * 4) * 5;
            ctx.fillStyle = k % 2 ? '#2a1c3a' : '#3a2a50';
            ctx.fillRect(side < 0 ? at : at - w, y + (k * h) / 6, w, h / 6 - 2);
          }
        }
        if (!open(c, r + 1) && r + 1 < rows) {
          ctx.fillStyle = '#4a375f';
          for (let k = 0; k < 7; k++) {
            const w = s.w / 7,
              tall = 4 + Math.round(chance(i * 5 + k) * 3) * 4;
            ctx.fillRect(s.x + k * w, y + h - tall, w - 2, tall);
          }
        }
      }
      // Glow from below.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.2 + 0.05 * Math.sin(t * 3);
      for (const i of holes) {
        const s = slab(i);
        glow(s.x + s.w / 2, (s.y + s.h / 2) * sy, s.w * 2.1, s.h * 2.3 * sy, '#ff5a14');
      }
      ctx.restore();
    }
    // Slabs about to go: glowing cracks, and they tremble.
    tiles.forEach((v, i) => {
      if (!v.warn || v.gone || v.warn > 110) return;
      const s = slab(i);
      const j = reduced.matches ? 0 : Math.sin(t * 70 + i) * 3;
      const x = s.x + j,
        y = s.y * sy,
        h = s.h * sy;
      const k = clamp(1 - v.warn / 100, 0.15, 1);
      ctx.fillStyle = `rgba(255,70,10,${0.12 + 0.34 * k})`;
      ctx.fillRect(x + 3, y + 3, s.w - 6, h - 6);
      ctx.strokeStyle = k > 0.6 ? '#ffe27a' : '#ff8a2a';
      ctx.lineWidth = 3 + 4 * k;
      ctx.beginPath();
      let px = x + s.w * (0.2 + 0.6 * chance(i)),
        py = y + 6;
      ctx.moveTo(px, py);
      for (let n = 1; n < 6; n++) {
        px = clamp(px + (chance(i * 3 + n) - 0.5) * 70, x + 8, x + s.w - 8);
        py = y + (h * n) / 5.4;
        ctx.lineTo(px, py);
        if (n % 2) {
          ctx.lineTo(clamp(px + (chance(i + n * 5) - 0.5) * 90, x + 8, x + s.w - 8), py + 8);
          ctx.moveTo(px, py);
        }
      }
      ctx.stroke();
    });
    for (const f of slabs) {
      const u = f.t / 0.7;
      ctx.save();
      ctx.globalAlpha = 1 - u * u;
      ctx.translate(f.x + f.w / 2, (f.y + f.h / 2) * sy + u * u * 60);
      ctx.rotate(f.spin * u);
      ctx.scale(1 - 0.35 * u, 1 - 0.35 * u);
      const iw = castle.naturalWidth / 1200,
        ih = castle.naturalHeight / 900;
      const sx = clamp(f.x, 0, 1200),
        w = Math.min(1200, f.x + f.w) - sx;
      if (iw) ctx.drawImage(castle, sx * iw, f.y * ih, w * iw, f.h * ih, -f.w / 2, (-f.h / 2) * sy, f.w, f.h * sy);
      ctx.restore();
    }
  }
  function ambience(t) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.26 + Math.sin(t * 8) * 0.08;
    for (const x of [48, 1152]) glow(x, 124 * sy, 209, 195, '#ff711e');
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < 70; i++) {
      const f = (i * 0.618 + t * (0.07 + (i % 4) * 0.018)) % 1;
      const x = ((i * 137) % 1200) + Math.sin(t * 2 + i) * 16;
      const y = (875 - f * 560) * sy;
      ctx.fillStyle = i % 3 ? '#ff5c19' : '#ffb239';
      const r = (1 - f) * ((i % 4) + 2);
      ctx.fillRect(x, y, r, r * 1.5);
    }
    ctx.restore();
  }

  // ------------------------------------------------------------- telegraphs
  function attack(d, t) {
    const progress = 1 - d.stateTimer / d.charge;
    const col = accents[d.attack];
    ctx.save();
    ctx.scale(1, sy);
    ctx.beginPath();
    ctx.rect(0, 245, 1200, 563);
    ctx.clip();
    if (d.state === 'WAVE' || d.attack === 'wave') {
      const r = d.state === 'WAVE' ? d.wave : 150 - 96 * progress;
      oval(d.x, d.y, r, r, col + '1a', col + '66', 38);
      oval(d.x, d.y, r, r, null, col, 18);
      oval(d.x, d.y, r, r, null, '#ffefff', 6);
      oval(d.x, d.y, Math.abs(r - 28), Math.abs(r - 28), null, col);
    } else if (d.attack === 'dash') {
      const r = d.radius;
      ctx.translate(d.x, d.y);
      ctx.rotate(d.dashAngle);
      ctx.fillStyle = d.stateTimer <= 18 ? '#ff26178f' : '#ff17464d';
      ctx.fillRect(0, -r, 1300, r * 2);
      ctx.strokeStyle = '#ff6247';
      ctx.lineWidth = 5;
      ctx.strokeRect(0, -r, 1300, r * 2);
      ctx.strokeStyle = '#ffe38e';
      ctx.lineWidth = 8;
      ctx.beginPath();
      for (let x = (t * 275) % 88; x < 1300; x += 88) {
        ctx.moveTo(x, -27);
        ctx.lineTo(x + 23, 0);
        ctx.lineTo(x, 27);
      }
      ctx.stroke();
    } else
      for (const { x, y, radius: r } of d.zones) {
        if (d.attack === 'fire') {
          oval(x, y, r, r, '#ff4b1947', col, 4);
          oval(x, y, r * progress, r * progress, '#ff551c54', '#ffda55', 5);
          ctx.strokeStyle = '#fff3a2';
          ctx.lineWidth = 4;
          ctx.beginPath();
          for (let j = 0; j < 4; j++) {
            const a = (j * tau) / 4 + t * 1.4;
            ctx.arc(x, y, r - 13, a, a + 1);
            ctx.stroke();
            ctx.beginPath();
          }
        } else {
          ctx.fillStyle = '#13c4ff38';
          ctx.fillRect(x - r, 245, 2 * r, 563);
          ctx.strokeStyle = col;
          ctx.lineWidth = 3;
          ctx.strokeRect(x - r, 245, 2 * r, 563);
          ctx.fillStyle = '#9bffff52';
          ctx.fillRect(x - r * progress, 245, 2 * r * progress, 563);
        }
      }
    ctx.restore();
    if (d.attack === 'fire' && progress > 0.45) {
      for (const z of d.zones) {
        const h = (1 - progress) * 820;
        const x = z.x + h * 0.42,
          y = (z.y - h) * sy;
        for (let i = 5; i >= 0; i--) {
          const r = 31 - i * 5;
          oval(x + 9 * i, y - i * 21, r, r, i === 0 ? '#fffbb8' : i < 3 ? '#ffbc1b' : '#ff401b');
        }
        glow(x, y, 148, 148, '#ff801c');
      }
    }
  }
  // One circle of holy light. Everything else is going to burn.
  function sanctuary(b, t) {
    const s = b.safe,
      d = b.boss;
    if (!s) return;
    const u = 1 - d.stateTimer / d.charge;
    ctx.save();
    ctx.scale(1, sy);
    ctx.beginPath();
    ctx.rect(-40, 245, 1280, 563);
    ctx.arc(s.x, s.y, s.r, 0, tau, true);
    ctx.fillStyle = `rgba(255,40,10,${0.12 + 0.4 * u * u + (d.stateTimer < 50 && d.stateTimer % 10 < 5 ? 0.14 : 0)})`;
    ctx.fill();
    oval(s.x, s.y, s.r, s.r, '#ffe98a2e', '#fff6c8', 7);
    ctx.setLineDash([26, 16]);
    ctx.lineDashOffset = -t * 60;
    oval(s.x, s.y, s.r - 14, s.r - 14, null, '#ffd54f', 5);
    ctx.setLineDash([]);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5;
    glow(s.x, s.y, s.r * 2.5, s.r * 2.5, '#ffe28a');
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.13 + 0.05 * Math.sin(t * 6);
    ctx.fillStyle = '#fff2b5';
    ctx.beginPath();
    ctx.moveTo(s.x - s.r * 0.35, 0);
    ctx.lineTo(s.x + s.r * 0.35, 0);
    ctx.lineTo(s.x + s.r, s.y * sy);
    ctx.lineTo(s.x - s.r, s.y * sy);
    ctx.fill();
    ctx.restore();
  }

  // ------------------------------------------------------------- what happened
  function goodbye(p, vx, high = 260, delay = 0) {
    lost.push({ p, x: p.x, y: p.y, vx, high, t: -delay, spin: (vx < 0 ? -1 : 1) * (7 + Math.random() * 4) });
  }
  function contact(e, b) {
    const d = b.boss,
      { p, rival } = e,
      few = b.left <= 14;
    const quake = (v) => (shake = Math.max(shake, v));
    if (e.type === 'hit') {
      const { x, y, alive } = p;
      effects.push({ x, y, age: 0, type: 'hit', ko: !alive, amount: e.amount, quiet: e.cause === 'lava' && !e.amount });
      quake(alive ? 5 : 10);
      if (!alive && !b.duel) goodbye(p, clamp(p.vx * 14, -260, 260) || 60);
      if (!alive) spray(x, y - 20, 14, [kit(p)[2], kit(p)[3], '#fff', '#393142'], { speed: 260, up: 240 });
    } else if (e.type === 'launch' && d.attack === 'wave') quake(10);
    else if (e.type === 'impact' && e.attack !== 'wave') {
      quake(7);
      const zones = e.attack === 'dash' ? [{ x: d.x, y: d.y, radius: 98 }] : e.zones;
      for (const zone of zones) effects.push({ ...zone, type: e.attack, age: 0 });
    } else if (e.type === 'fall') {
      slabs.push({ ...slab(e.tile), t: 0, spin: (Math.random() - 0.5) * 0.5 });
      spray(e.x, e.y + 20, 7, fire, { speed: 150, up: 260, size: 9 });
      quake(4);
    } else if (e.type === 'crumble') quake(12);
    else if (e.type === 'shield') {
      if (few) say('막았다!', p.x, p.y - 70, '#8ff4ff', 34);
      spray(p.x, p.y - 20, 12, magic, { speed: 280, up: 100 });
    } else if (e.type === 'blink') {
      effects.push({ x: e.x, y: e.y, age: 0, type: 'warp', color: kit(p)[3] });
      effects.push({ x: p.x, y: p.y, age: 0, type: 'warp', color: kit(p)[3] });
    } else if (e.type === 'swap') {
      effects.push({ x: e.x, y: e.y, x2: e.x2, y2: e.y2, age: 0, type: 'swap', color: kit(p)[3], other: kit(rival)[3] });
      if (few) say('바꿔치기!', p.x, p.y - 74, '#ffe36b', 32);
    } else if (e.type === 'lava') {
      spray(e.x, e.y, 16, fire, { speed: 230, up: 330, size: 10, life: 0.8 });
      if (few) say('앗 뜨거!!', e.x, e.y - 60, '#ffb14d', 34);
    } else if (e.type === 'pass') {
      effects.push({ x: p.x, y: p.y, x2: rival.x, y2: rival.y, age: 0, type: 'swap', color: '#d95bff', other: '#fff' });
      if (few) say('너 가져!', p.x, p.y - 80, '#e3a1ff', 34);
      quake(4);
    } else if (e.type === 'boom') {
      effects.push({ x: e.x, y: e.y, age: 0, type: 'boom', radius: 170 });
      spray(e.x, e.y - 20, 34, ['#d95bff', '#fff', '#7a2bd0', '#ffb8ff'], { speed: 460, up: 260, size: 11, life: 0.9 });
      flash = 0.4;
      flashColor = '226,150,255';
      quake(16);
    } else if (e.type === 'gust') {
      if (few) say('비켜!', p.x, p.y - 74, '#c9fff2', 32);
      effects.push({ x: p.x, y: p.y, x2: rival.x, y2: rival.y, age: 0, type: 'gust' });
    } else if (e.type === 'inferno') {
      effects.push({ x: e.x, y: e.y, radius: e.r, age: 0, type: 'inferno' });
      flash = 0.5;
      flashColor = '255,170,80';
      quake(18);
    } else if (e.type === 'stun') {
      say('쿵!!', d.x, d.y - 110, '#ffe36b', 48);
      quake(16);
      spray(d.x, d.y - 40, 16, ['#8d7f92', '#574b60', '#ffe36b'], { speed: 320, up: 200, size: 10 });
    } else if (e.type === 'zap') {
      for (const q of e.list) effects.push({ x: q.x, y: q.y - 40, x2: d.x, y2: d.y - 30, age: 0, type: 'ray', color: kit(q)[3] });
      say('역공!', d.x, d.y - 120, '#8ff4ff', 40);
      quake(8);
    } else if (e.type === 'heal') {
      effects.push({ x: d.x, y: d.y - 30, x2: p.x, y2: p.y - 20, age: 0, type: 'soul' });
      say('HP +1', p.x, p.y - 74, '#ff8fb0', 34, 1.2);
    } else if (e.type === 'rearm') say('방패 충전!', p.x, p.y - 74, '#8ff4ff', 30, 1.1);
    else if (e.type === 'rise') {
      quake(20);
      spray(600, 560, 60, fire, { speed: 420, up: 620, size: 14, life: 1.2 });
      flash = 0.35;
      flashColor = '190,110,255';
    } else if (e.type === 'surge') {
      say('으아아아!!', p.x, p.y - 96, '#ffe36b', 44, 1.1);
      quake(10);
      spray(p.x, p.y - 30, 26, [kit(p)[3], kit(p)[4], '#fff'], { speed: 320, up: 260, size: 9 });
    } else if (e.type === 'meddle') {
      effects.push({ x: 600, y: 400, x2: p.x, y2: p.y, age: 0, type: 'spit' });
      say('훼방!', 600, 330, '#e3a1ff', 38);
    } else if (e.type === 'lead') quake(6);
    else if (e.type === 'burst') {
      effects.push({ x: e.x, y: e.y, age: 0, type: 'nova' });
      flash = 1;
      flashColor = '255,255,255';
      quake(24);
    } else if (e.type === 'blast') {
      if (!e.hidden) {
        goodbye(p, p === b.duel.a ? -250 : 250, 330);
        flash = 0.5;
        quake(20);
        spray(p.x, p.y - 30, 36, [kit(rival)[3], '#fff', kit(rival)[2]], { speed: 520, up: 200, size: 11, life: 0.9 });
      } else goodbye(p, 0, 0);
    } else if (e.type === 'win')
      for (const q of b.alive.slice(0, 5))
        spray(q.x, q.y - 70, 46, ['#ffe36b', '#ff96ca', '#52edff', '#81ffad', '#fff'], { speed: 420, up: 380, g: 540, size: 10, life: 1.8 });
  }
  function bolt(x1, y1, x2, y2, color, thick, seed) {
    // Broken line of square blocks, brighter in the middle.
    const n = 12;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    for (let j = 1; j < n; j++) {
      const u = j / n;
      ctx.lineTo(x1 + (x2 - x1) * u + (chance(seed + j) - 0.5) * 24, y1 + (y2 - y1) * u + (chance(seed + j * 3) - 0.5) * (22 + thick * 1.1));
    }
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = thick;
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = thick * 0.36;
    ctx.stroke();
  }
  const lives = { hit: 0.78, warp: 0.42, swap: 0.5, gust: 0.32, inferno: 0.75, boom: 0.6, ray: 0.5, soul: 0.7, spit: 0.4, nova: 0.9 };
  function impact(f, crowded) {
    const { x, y, age: a, type, ko, radius } = f;
    const life = lives[type] || 0.38,
      u = a / life;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - u ** 2);
    if (type === 'bolts') {
      ctx.fillStyle = '#60edff80';
      ctx.fillRect(x - radius, 245 * sy, radius * 2, 563 * sy);
      ctx.beginPath();
      ctx.moveTo(x, 180 * sy);
      for (let j = 0; j < 17; j++)
        ctx.lineTo(x + Math.sin(j * 19.9 + Math.floor(25 * a)) * 40, (200 + j * 38) * sy);
      ctx.strokeStyle = '#2fd7ff';
      ctx.lineWidth = 26;
      ctx.stroke();
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 9;
      ctx.stroke();
    } else if (type === 'warp') {
      // A ring of runes folding in on itself.
      for (let j = 0; j < 14; j++) {
        const an = (j * tau) / 14 + a * 9,
          r = 58 * (1 - u) + 6;
        ctx.fillStyle = j % 2 ? f.color : '#fff';
        ctx.fillRect(x + Math.cos(an) * r - 5, y * sy + Math.sin(an) * r * 0.6 - 34 * u - 5, 10, 10);
      }
    } else if (type === 'swap') {
      const mx = (x + f.x2) / 2,
        my = ((y + f.y2) / 2) * sy - 110;
      for (const [x1, y1, x2, y2, col] of [
        [x, y, f.x2, f.y2, f.color],
        [f.x2, f.y2, x, y, f.other],
      ])
        for (let j = 0; j < 9; j++) {
          const v = clamp(u * 1.5 - j * 0.05, 0, 1),
            w = 1 - v;
          ctx.fillStyle = j ? col : '#fff';
          const s = 15 - j;
          ctx.fillRect(w * w * x1 + 2 * w * v * mx + v * v * x2 - s / 2, (w * w * y1 + v * v * y2) * sy + 2 * w * v * my - s / 2, s, s);
        }
    } else if (type === 'gust') {
      const an = Math.atan2((f.y2 - y) * sy, f.x2 - x);
      ctx.translate(x, y * sy - 20);
      ctx.rotate(an);
      ctx.strokeStyle = '#d8fff6';
      ctx.lineWidth = 7;
      ctx.lineCap = 'square';
      for (const k of [-1, 0, 1]) {
        ctx.beginPath();
        ctx.arc(20 + 130 * u, k * 24, 26, -1, 1);
        ctx.stroke();
      }
    } else if (type === 'ray') bolt(x, y * sy, f.x2, f.y2 * sy, f.color, 15, Math.floor(a * 40));
    else if (type === 'soul') {
      const w = 1 - u;
      const px = x * w + f.x2 * u,
        py = (y * w + f.y2 * u) * sy - Math.sin(u * Math.PI) * 90;
      ctx.globalAlpha = 1;
      glow(px, py, 90, 90, '#ff5f8f');
      ctx.fillStyle = '#fff';
      ctx.fillRect(px - 8, py - 8, 16, 16);
      ctx.fillStyle = '#ff5f8f';
      ctx.fillRect(px - 5, py - 5, 10, 10);
    } else if (type === 'spit') {
      const w = 1 - u;
      ctx.globalAlpha = 1;
      const px = x * w + f.x2 * u,
        py = (y * w + f.y2 * u) * sy - Math.sin(u * Math.PI) * 60;
      glow(px, py, 130, 130, '#b04bff');
      oval(px, py, 20, 20, '#f3d0ff');
    } else if (type === 'inferno') {
      // Pillars of fire wherever the circle is not.
      for (let j = 0; j < 90; j++) {
        const px = (j * 137.5) % 1200,
          py = 262 + ((j * 71) % 530);
        if (Math.hypot(px - x, py - y) < radius + 26) continue;
        const h = (70 + (j % 5) * 26) * Math.sin(Math.min(1, u * 1.6 + (j % 7) * 0.05) * Math.PI);
        if (h <= 0) continue;
        for (const [w, col, k] of [
          [40, '#ff3d12', 1],
          [26, '#ff9a1e', 0.74],
          [12, '#fff0a0', 0.46],
        ]) {
          ctx.fillStyle = col;
          ctx.fillRect(px - w / 2, py * sy - h * k, w, h * k);
        }
      }
    } else if (type === 'nova') {
      const px = x,
        py = y * sy;
      glow(px, py, 1500 * u + 200, 1300 * u + 200, '#ffffff');
      oval(px, py, 900 * u, 620 * u, null, '#fff', 30 * (1 - u) + 2);
    } else {
      ctx.translate(x, y * sy);
      if (type !== 'hit') {
        const r = radius * (0.45 + 1.9 * a);
        const purple = type === 'boom';
        oval(0, 0, r, r * sy, purple ? '#b13bff55' : '#ff470944', purple ? '#ffc4ff' : '#ffb522', 10);
        glow(0, -35, r * 2, r * 2, purple ? '#c04bff' : '#ff6521');
      }
      for (let j = 0; j < (type === 'hit' ? (crowded ? 4 : 10) : 21); j++) {
        const v = (type === 'hit' ? 165 : 290) + (j % 5) * 48;
        ctx.fillStyle = ['#ff5126', '#ffbd32', '#fffee4'][j % 3];
        ctx.fillRect(Math.cos(j * 2.4) * a * v, Math.sin(j * 2.4) * a * v - 220 * a + 460 * a * a, 7, 12);
      }
      if (type === 'hit' && !crowded && !f.quiet) {
        const text = ko ? 'K.O.' : f.amount ? '−' + f.amount : '버텼다!';
        ctx.font = '900 ' + Math.max(32, 15000 / width) + 'px Arial, Galmuri, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 8;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#2a0920';
        ctx.fillStyle = ko ? '#ff6b53' : '#ffeb92';
        ctx.strokeText(text, 0, -48 - a * 85);
        ctx.fillText(text, 0, -48 - a * 85);
      }
    }
    ctx.restore();
    return a < life;
  }

  // ------------------------------------------------------------- the devil
  function demon(b, t, ready, finished) {
    const d = b.boss;
    if (b.duel) return finished ? imp(b, t) : null;
    const aim = d.state === 'AIMING',
      dash = d.state === 'DASHING',
      stun = d.state === 'STUNNED',
      chant = d.state === 'CURSE' || d.state === 'HELLFIRE';
    const u = (ready ? 4.9 : 3.64) * Math.min(1.15, sy);
    const pose = stun ? 4 : Math.round(2 + 2 * Math.sin(t * (aim || chant ? 12 : 5)));
    const sprite = boss[Number(aim || dash || chant)][pose];
    const x = d.x,
      y = d.y * sy;
    ctx.save();
    oval(x, y + u * 15, u * 22, u * 6, '#11071bb8');
    if (dash && !reduced.matches) {
      for (let i = 4; i > 0; i--) {
        ctx.globalAlpha = 0.5 - i * 0.1;
        ctx.drawImage(
          sprite,
          x - i * 32 * Math.cos(d.dashAngle) - 35 * u,
          y - i * 32 * Math.sin(d.dashAngle) * sy - 30 * u,
          u * 70,
          u * 50,
        );
      }
      ctx.globalAlpha = 1;
    }
    const windup = aim ? 1 - d.stateTimer / d.charge : 0;
    const slam = aim && d.attack === 'wave' && !reduced.matches ? Math.sin(windup * windup * Math.PI) * 95 : 0;
    ctx.translate(x + (!reduced.matches ? Math.sin(t * 123) * d.shake : 0), y + (stun ? u * 6 : Math.sin(t * 4) * 6 - slam));
    if (dash) ctx.rotate(0.23 * Math.cos(d.dashAngle));
    if (stun) ctx.rotate(0.24 + 0.06 * Math.sin(t * 6));
    ctx.scale(u, u);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= 0.6;
    if (!stun) glow(0, -6, 72, 61, aim ? accents[d.attack] : d.state === 'CURSE' ? '#c04bff' : '#ff3128');
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(sprite, -35, -30);
    ctx.globalCompositeOperation = 'lighter';
    if (!stun)
      for (const side of [-1, 1]) {
        glow(side * 5, aim ? -10 : -12, 11, 7, '#ff6c05');
        if (aim) glow(side * 15, -6, 17, 16, accents[d.attack]);
      }
    ctx.globalCompositeOperation = 'source-over';
    if (stun)
      for (let i = 0; i < 4; i++) {
        const an = t * 5 + (i * tau) / 4;
        ctx.fillStyle = i % 2 ? '#ffe36b' : '#fff';
        ctx.fillRect(Math.cos(an) * 17 - 1.5, -32 + Math.sin(an) * 4, 3, 3);
      }
    ctx.restore();
  }
  // Once the match is over there is not much left of him.
  function imp(b, t) {
    const w = b.duel.winner;
    if (!w) return;
    const u = 1.15,
      x = 600 + Math.sin(t * 2) * 30,
      hop = Math.abs(Math.sin(t * 9)) * 16;
    const s = boss[0][Math.round(2 + 2 * Math.sin(t * 16))];
    ctx.drawImage(s, x - 35 * u, 560 * sy - 30 * u - hop, 70 * u, 50 * u);
    ctx.fillStyle = '#d9c7b0';
    ctx.fillRect(x + 24, 560 * sy - 52 - hop, 4, 46);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + 28, 560 * sy - 52 - hop + Math.sin(t * 14) * 2, 26, 18);
  }
  function giant(b, t) {
    const D = b.duel;
    if (!D.rise) return;
    const u = 8.6 * Math.min(1.1, sy),
      up = 1 - (1 - D.rise) ** 3;
    const roar = D.phase === 'break' || D.phase === 'smoke' || (D.phase === 'beam' && Math.abs(D.t - D.meddle) < 24);
    const s = titan[Number(roar)][Math.round(2 + 2 * Math.sin(t * 3.4))];
    const x = 600 + (reduced.matches ? 0 : Math.sin(t * 1.3) * 10),
      base = 560 * sy,
      top = base - u * 45 * up;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, -200, 1200, 200 + base);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.65;
    glow(x, top + u * 20, u * 90, u * 74, '#7a2bff');
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(s, x - 35 * u, top, 70 * u, 50 * u);
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) glow(x + side * 5 * u, top + (roar ? 20 : 18) * u, 13 * u, 8 * u, '#ff5cf0');
    ctx.restore();
    // Where he breaks the surface.
    for (let i = 0; i < 26; i++) {
      const px = x + (i - 12.5) * 17 * (u / 8.6),
        h = 10 + 16 * Math.abs(Math.sin(t * 5 + i * 1.7));
      ctx.fillStyle = i % 3 ? '#ff9a1e' : '#fff0a0';
      ctx.fillRect(px, base - h * 0.6, 15, h);
    }
  }

  // ------------------------------------------------------------- wizards
  function nameplate(p, compact) {
    const key = p.ticket + ':' + compact;
    if (labels.has(key)) return labels.get(key);
    const c = document.createElement('canvas');
    const g = c.getContext('2d');
    const font = Math.max(compact ? 16 : 23, ((compact ? 10 : 12) * 1200) / width);
    const style = '800 ' + font + 'px -apple-system, "Apple SD Gothic Neo", sans-serif';
    const chars = Array.from(p.name);
    const text = compact ? String(p.ticket) : chars.length > 7 ? chars.slice(0, 6).join('') + '…' : p.name;
    g.font = style;
    const w = Math.ceil(Math.min(g.measureText(text).width, font * 6) + font * 0.8),
      h = Math.ceil(font * 1.4);
    c.width = w * 2;
    c.height = h * 2;
    g.scale(2, 2);
    g.fillStyle = '#110b20ed';
    g.beginPath();
    g.roundRect(0, 0, w, h, 5);
    g.fill();
    g.font = style;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'white';
    g.fillText(text, w / 2, h * 0.54, w - font * 0.6);
    labels.set(key, c);
    return c;
  }
  function flames(x, y, size, t, seed) {
    for (let i = 0; i < 5; i++) {
      const h = size * (5 + 5 * Math.abs(Math.sin(t * 13 + i * 2 + seed)));
      const px = x + (i - 2) * size * 4;
      ctx.fillStyle = i % 2 ? '#ff5a18' : '#ffb52e';
      ctx.fillRect(px - size * 1.6, y - h, size * 3.2, h);
      ctx.fillStyle = '#fff0a0';
      ctx.fillRect(px - size * 0.6, y - h * 0.5, size * 1.3, h * 0.5);
    }
  }
  function mage(p, t, ready, size, marked, b) {
    const x = p.x,
      y = p.y * sy;
    const duel = b.duel && !ready;
    const still = ready || (duel && p.state !== 'toss');
    const phase = t * (still ? 3.8 : 16) + p.ticket * 2;
    const stride = still ? 1 : Math.round(Math.sin(phase) + 1);
    const cheer = b.done && !ready;
    const sooty = !cheer && (p.burn > 40 || p.hitFlash > 5);
    const sprite = (sooty ? char : robes[(p.ticket - 1) % robes.length])[stride];
    const lift = Math.sin((p.jump * Math.PI) / 22) * 85 + p.z * sy + (cheer ? Math.abs(Math.sin(t * 8 + p.slot)) * 34 : 0);
    const h = size * 30;
    const face = duel && b.duel.b === p ? -1 : duel && b.duel.a === p ? 1 : p.vx < -0.1 || (ready && p.x > 600) ? -1 : 1;
    ctx.save();
    if (p.jump) glow(x, y + h * 0.42, size * 35, size * 8, kit(p)[3]);
    if (p.state !== 'toss' || p.z < 40)
      oval(x, y + h * 0.45, size * 12, size * 3, '#0c051ac2', marked ? '#ff4b44' : null, 5);
    if (p.roll && !reduced.matches) {
      for (let i = 3; i > 0; i--) {
        ctx.globalAlpha = (4 - i) * 0.09;
        ctx.drawImage(sprite, x - 11 * size - i * p.vx * 2, y - h * 0.5 - i * p.vy * 2 * sy, 22 * size, h);
      }
      ctx.globalAlpha = 1;
    }
    ctx.translate(x, y - lift + (still && !cheer ? Math.sin(phase) * size * 0.5 : Math.sin(phase) * size));
    if (marked) {
      glow(0, 0, h * 1.5, h * 1.5, '#ff4534');
      ctx.fillStyle = '#fff488';
      ctx.beginPath();
      ctx.moveTo(-13, -h * 0.79);
      ctx.lineTo(13, -h * 0.79);
      ctx.lineTo(0, -h * 0.61);
      ctx.fill();
    }
    ctx.save();
    if (p.roll && !reduced.matches) ctx.rotate(tau * (p.roll / 18) * Math.sign(-p.vx || 1));
    if (p.state === 'toss' && !reduced.matches && p.flight.high < 170) ctx.rotate(tau * (1 - p.t / p.flight.ticks) * face);
    if (p.hitFlash > 0) ctx.rotate(-p.vx * 0.024);
    if (duel && b.duel.phase === 'beam' && !cheer) {
      // Leaning into it, boots sliding back when things go badly.
      const strain = (b.duel.a === p ? -1 : 1) * b.duel.c;
      ctx.rotate(face * (0.12 - 0.2 * Math.max(0, strain)));
      ctx.translate(Math.sin(t * 50) * 2 * Math.max(0.3, strain), 0);
    }
    ctx.scale(face, 1);
    if (!reduced.matches && p.hitFlash % 6 > 3) ctx.globalAlpha = 0.5;
    const casting = p.cast > 0 || cheer || (duel && ['ready', 'beam'].includes(b.duel.phase) && p.state !== 'toss');
    if (casting) {
      // The staff only comes out when there is a spell to cast.
      const up = cheer ? -9 : 0;
      ctx.fillStyle = '#100c21';
      ctx.fillRect(size * 8, size * (-7 + up), size * 3.4, size * 20);
      ctx.fillStyle = '#a86a35';
      ctx.fillRect(size * 9, size * (-6 + up), size * 1.4, size * 18);
      ctx.fillStyle = '#100c21';
      ctx.fillRect(size * 7, size * (-12 + up), size * 5.4, size * 6);
      ctx.fillStyle = kit(p)[3];
      ctx.fillRect(size * 8, size * (-11 + up), size * 3.4, size * 4);
      ctx.fillStyle = '#fff';
      ctx.fillRect(size * 8, size * (-11 + up), size * 1.6, size * 1.8);
    }
    ctx.drawImage(sprite, -size * 11, -h * 0.5, size * 22, h);
    if (casting) {
      ctx.globalCompositeOperation = 'lighter';
      glow(size * 9.6, size * (-9 + (cheer ? -9 : 0)), size * 26, size * 26, kit(p)[3]);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    if (p.burn && !cheer) flames(0, h * 0.42, size, t, p.slot);
    if (p.bubble) {
      const k = p.bubble / 40;
      ctx.globalAlpha = Math.min(1, k * 1.6);
      const r = size * (15 + (1 - k) * 9);
      oval(0, 0, r, r * 1.12, '#7fe9ff33', '#c9fbff', 5);
      ctx.fillStyle = '#fff';
      ctx.fillRect(-r * 0.55, -r * 0.7, size * 3, size * 3);
      ctx.fillRect(-r * 0.7, -r * 0.45, size * 2, size * 2);
      ctx.globalAlpha = 1;
    }
    if (p.startled) {
      ctx.fillStyle = '#ffe36b';
      ctx.strokeStyle = '#2a0920';
      ctx.lineWidth = 6;
      ctx.font = size * 11 + 'px Galmuri';
      ctx.textAlign = 'center';
      ctx.strokeText('!', 0, -h * 0.62);
      ctx.fillText('!', 0, -h * 0.62);
    }
    const curse = b.skulls.find((s) => s.p === p);
    if (curse) {
      const left = b.boss.stateTimer,
        fast = left < 120;
      const s = Math.max(2.4, size) * (1 + 0.14 * Math.sin(t * (fast ? 30 : 12)));
      glow(0, 0, h * 1.9, h * 1.9, '#b03bff');
      ctx.drawImage(skull, -7.5 * s, -h * 0.5 - 17 * s, 15 * s, 15 * s);
      if (b.left <= 24) {
        ctx.font = Math.max(30, size * 12) + 'px Galmuri';
        ctx.textAlign = 'center';
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#1c0a2e';
        ctx.fillStyle = fast ? '#ff6b6b' : '#fff';
        const n = Math.max(1, Math.ceil(left / 60));
        ctx.strokeText(n, 11 * s, -h * 0.5 - 5 * s);
        ctx.fillText(n, 11 * s, -h * 0.5 - 5 * s);
      }
    }
    ctx.restore();
  }
  function farewell(t, dt, size) {
    for (const f of lost) {
      f.t += dt;
      if (f.t < 0) continue;
      const u = Math.min(1, f.t / 0.75);
      const x = f.x + f.vx * u,
        ground = f.y + 30 * u;
      const y = ground * sy - 4 * f.high * u * (1 - u);
      const s = Math.max(2, size);
      if (u < 1 && f.high) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(f.spin * u);
        ctx.drawImage(char[1], -11 * s, -15 * s, 22 * s, 30 * s);
        ctx.restore();
        continue;
      }
      if (!f.done) {
        f.done = true;
        if (f.high) spray(x, ground, 12, fire, { speed: 200, up: 280, size: 9 });
      }
      // All that comes back up is the hat.
      const k = Math.min(1, (f.t - 0.75) / (f.keep ? 60 : 1.3));
      ctx.save();
      ctx.globalAlpha = 1 - k ** 3;
      ctx.translate(x, ground * sy + 14 + Math.sin(t * 3 + f.x) * 5);
      ctx.rotate(Math.sin(t * 2 + f.x) * 0.16);
      ctx.drawImage(hats[(f.p.ticket - 1) % hats.length], -11 * s, -10 * s, 22 * s, 13 * s);
      ctx.restore();
    }
    lost = lost.filter((f) => f.t < 0.75 + (f.keep ? 60 : 1.3));
  }
  function tag(p, size, compact, focus, finished, b) {
    if (focus || finished) {
      const r = size * 14 + 10;
      oval(p.x, p.y * sy, r, r * 1.3, null, '#ffcf37', 6);
      ctx.fillStyle = '#ffe85c';
      ctx.font = '900 ' + Math.max(28, 17000 / width) + 'px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(finished ? '♛' : '★', p.x, p.y * sy - r * (finished ? 2.1 : 1.4));
    }
    const plate = nameplate(p, compact);
    const k = 1 / Math.max(1, camera.zoom * 0.8);
    const w = (plate.width / 2) * k,
      h = (plate.height / 2) * k;
    const x = clamp(p.x - w / 2, 4, 1196 - w);
    const base = p.y * sy - (p.state === 'toss' ? p.z * sy : 0);
    const y = Math.min(820 * sy - h, base + size * 16);
    ctx.drawImage(plate, x, y, w, h);
    if (finished) return;
    const length = Math.max(39, size * 20, ((compact ? 14 : 21) * 1200) / width) * k,
      left = p.x - length / 2;
    const top = base - size * 16 - 9 - (b.skulls.some((s) => s.p === p) ? 0 : 0);
    ctx.fillStyle = '#10091f';
    ctx.fillRect(left - 3, top - 3, length + 6, 13);
    ctx.fillStyle = p.hp / p.maxHp > 0.5 ? '#55ffc3' : p.hp > 1 ? '#ffcd47' : '#ff5863';
    const seg = length / p.maxHp;
    for (let i = 0; i < p.hp; i++) ctx.fillRect(left + i * seg, top, seg - 2, 7);
  }

  // ------------------------------------------------------------- the last duel
  function beams(b, t, size) {
    const D = b.duel;
    if (D.phase !== 'beam') return;
    const { a, b: z } = D,
      x = b.clash(),
      y = a.y * sy - size * 9;
    const x1 = a.x + size * 10,
      x2 = z.x - size * 10;
    const heatNow = 0.6 + (0.9 * D.t) / D.limit;
    const seed = Math.floor(t * 30);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5;
    for (const [from, to, p] of [
      [x1, x, a],
      [x, x2, z],
    ])
      for (let k = 0; k < 5; k++) glow(from + ((to - from) * (k + 0.5)) / 5, y, 170, 90 * heatNow, kit(p)[2]);
    ctx.restore();
    // The one who is surging pushes a thicker beam.
    const boost = (p) => (D.surge && D.push === (p === a ? 1 : -1) ? 1.7 : 1);
    bolt(x1, y, x, y, kit(a)[3], 26 * heatNow * boost(a), seed);
    bolt(x2, y, x, y, kit(z)[3], 26 * heatNow * boost(z), seed + 50);
    const r = 30 + 46 * (D.t / D.limit) + Math.sin(t * 40) * 6;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.75;
    glow(x, y, r * 4.4, r * 4.4, '#ffffff');
    ctx.restore();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 3);
    ctx.fillStyle = '#fff';
    for (let k = 0; k < 8; k++) {
      ctx.rotate(tau / 8);
      ctx.fillRect(0, -5, r * (k % 2 ? 1.5 : 1), 10);
    }
    oval(0, 0, r * 0.62, r * 0.62, '#fff');
    ctx.restore();
    if (!reduced.matches && Math.random() < 0.7) spray(x, y / sy, 2, [kit(a)[3], kit(z)[3], '#fff'], { speed: 420, up: 120, size: 9, life: 0.5 });
  }
  function smoke(b, t) {
    const D = b.duel;
    const thick = D.phase === 'smoke' ? 1 : D.verdict ? clamp(1 - (fog += 0.02), 0, 1) : 0;
    if (D.phase === 'smoke') fog = 0;
    if (thick <= 0) return;
    for (let i = 0; i < 64; i++) {
      const side = i % 3,
        cx = side === 2 ? 600 : b.duel.a.x + (side ? 1 : 0) * (b.duel.b.x - b.duel.a.x);
      const x = cx + (chance(i) - 0.5) * (side === 2 ? 520 : 330) + Math.sin(t * 1.2 + i) * 22,
        y = 610 * sy - chance(i * 3) * 230 + 40 - (1 - thick) * 120;
      const r = (52 + chance(i * 7) * 60) * (0.6 + 0.4 * thick) * Math.min(1, (D.phase === 'smoke' ? D.t : 60) / 9);
      ctx.globalAlpha = thick * 0.94;
      ctx.fillStyle = ['#d9cfe6', '#b9a9cf', '#8f7cab', '#f2ecf8'][i % 4];
      // Square puffs, like everything else in the hall.
      ctx.fillRect(x - r, y - r * 0.6, r * 2, r * 1.2);
      ctx.fillRect(x - r * 0.6, y - r, r * 1.2, r * 2);
    }
    ctx.globalAlpha = 1;
  }
  let fog = 0;

  // ------------------------------------------------------------- the camera
  function aim(b, ready, finished) {
    const d = b.boss,
      D = b.duel,
      few = b.left <= 9;
    if (ready) return { x: 600, y: 450, zoom: 1, rate: 6 };
    if (finished) {
      const list = D ? [D.winner] : b.alive;
      const xs = list.map((p) => p.x),
        ys = list.map((p) => p.y);
      const since = b.after || 0;
      if (D && since < 0.9) return { x: lerp(D.winner.x, (D.a.x + D.b.x) / 2, 0.75), y: 560, zoom: 1.3, rate: 5 };
      return { x: xs[0], y: ys[0] - 45, zoom: 2.1, rate: 4.5 };
    }
    if (D) {
      if (D.phase === 'break') return { x: 600, y: 470, zoom: 1.12, rate: 3 };
      if (D.phase === 'ready') return { x: 600, y: 500, zoom: 1.3, rate: 3 };
      const u = D.phase === 'beam' ? D.t / D.limit : 1;
      return { x: 600 + D.c * 55, y: 520, zoom: 1.3 + 0.16 * u + 0.08 * Math.abs(D.c), rate: 3 };
    }
    if (d.state === 'STUNNED') return { x: d.x, y: d.y - 20, zoom: few ? 1.45 : 1.2, rate: 4 };
    if (d.state === 'CURSE' && b.skulls.length && few) {
      const p = b.skulls[0].p;
      return { x: lerp(600, p.x, 0.75), y: lerp(480, p.y, 0.7), zoom: 1.36 + (d.stateTimer < 60 ? 0.24 : 0), rate: 2.6 };
    }
    if (d.state === 'HELLFIRE' && b.safe) {
      const s = b.safe;
      return { x: lerp(600, s.x, 0.8), y: lerp(480, s.y, 0.6), zoom: few ? 1.28 + (d.stateTimer < 80 ? 0.2 : 0) : 1.1, rate: 2.4 };
    }
    if (d.state === 'DASHING' && few) return { x: lerp(600, d.x, 0.4), y: lerp(450, d.y, 0.4), zoom: 1.16, rate: 3 };
    if (few && d.attack === 'dash' && d.state === 'AIMING')
      return { x: lerp(600, (d.x + d.target.x) / 2, 0.5), y: lerp(460, (d.y + d.target.y) / 2, 0.5), zoom: 1.14, rate: 2 };
    return { x: 600, y: 462, zoom: few ? 1.05 : 1, rate: 2 };
  }
  const lerp = (a, b, u) => a + (b - a) * u;
  function follow(b, ready, finished, dt) {
    const to = aim(b, ready, finished);
    const u = 1 - Math.exp(-dt * to.rate);
    camera.zoom += (to.zoom - camera.zoom) * u;
    const w = 600 / camera.zoom,
      h = 450 / camera.zoom;
    camera.x = clamp(camera.x + (to.x - camera.x) * u, w, 1200 - w);
    camera.y = clamp(camera.y + (to.y - camera.y) * u, h, 900 - h);
  }

  const veil = document.createElement('canvas');
  veil.width = veil.height = 128;
  function vignette(color, strength) {
    if (strength < 0.02) return;
    const g = veil.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    const v = g.createRadialGradient(64, 68, 28, 64, 64, 88);
    v.addColorStop(0, color + '00');
    v.addColorStop(1, color + 'ee');
    g.fillStyle = v;
    g.fillRect(0, 0, 128, 128);
    ctx.globalAlpha = Math.min(1, strength);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(veil, 0, 0, 1200, 900 * sy);
    ctx.globalAlpha = 1;
  }

  function draw(b, ready, finished, t, dt, focus) {
    const real = t;
    if (reduced.matches) t = 0;
    const alive = b.alive.sort((p, q) => p.y - q.y);
    const d = b.boss,
      D = ready ? null : b.duel;
    const n = D ? 2 : alive.length;
    const size =
      (n > 32 ? 1.48 : n > 12 ? 2.05 : n > 8 ? 2.6 : ready ? 3.86 : 3.02) * Math.min(1.21, sy);
    const compact = alive.length > (width < 620 ? 8 : 13);
    const target = alive.find((p) => p.ticket === focus);
    const crowd = alive.filter((p) => p !== target);
    follow(b, ready, finished, dt);
    ctx.setTransform(pixel, 0, 0, pixel, 0, 0);
    ctx.clearRect(0, 0, 1200, 900 * sy);
    ctx.imageSmoothingEnabled = false;
    shake = Math.max(0, shake - dt * 41);
    ctx.save();
    ctx.translate(600, 450 * sy);
    if (!reduced.matches) ctx.translate(Math.sin(128 * real) * shake, Math.cos(99 * real) * shake);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y * sy);
    ground(b, t);
    ambience(t);
    for (const f of slabs) f.t += dt;
    slabs = slabs.filter((f) => f.t < 0.7);
    if (D) {
      dusk += (0.5 - dusk) * Math.min(1, dt * 2);
      ctx.fillStyle = `rgba(16,4,38,${dusk})`;
      ctx.fillRect(0, 0, 1200, 900 * sy);
      ctx.fillStyle = '#000';
      if (!finished) giant(b, t);
    } else dusk = 0;
    if (!finished && d.state === 'HELLFIRE') sanctuary(b, t);
    if (!finished && !D && ['AIMING', 'DASHING', 'WAVE'].includes(d.state)) attack(d, t);
    for (const f of effects) f.age += dt;
    const under = (f) => !['hit', 'swap', 'gust', 'ray', 'soul', 'spit', 'nova', 'boom'].includes(f.type);
    effects = effects.filter((f) => !under(f) || impact(f, compact));
    if (!D || finished) demon(b, t, ready, finished);
    const marked = !finished && !D && d.state === 'AIMING' && d.attack === 'dash' ? d.target : null;
    const veiled = D && D.phase === 'smoke' && D.t > 5;
    farewell(t, dt, size);
    for (const p of crowd) {
      if (veiled && (p === D.a || p === D.b)) continue;
      mage(p, t, ready, D && p !== D.a && p !== D.b ? size * 0.66 : size, marked === p, b);
    }
    if (D && !finished) beams(b, t, size);
    ctx.imageSmoothingEnabled = true;
    const rowOnly = (p) => D && p !== D.a && p !== D.b;
    for (const p of crowd) if (!veiled && !rowOnly(p)) tag(p, size, compact && !D, false, finished, b);
    if (target && !(veiled && !rowOnly(target))) {
      ctx.imageSmoothingEnabled = false;
      mage(target, t, ready, rowOnly(target) ? size * 0.66 : size, marked === target, b);
      ctx.imageSmoothingEnabled = true;
      if (!rowOnly(target)) tag(target, size, false, true, finished, b);
    }
    ctx.imageSmoothingEnabled = false;
    effects = effects.filter((f) => under(f) || impact(f, compact));
    if (D) smoke(b, t);
    for (const c of chips) {
      c.t += dt;
      c.vy += c.g * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      ctx.globalAlpha = clamp((1 - c.t / c.life) * 2, 0, 1);
      ctx.fillStyle = c.color;
      ctx.fillRect(c.x - c.size / 2, c.y * sy - c.size / 2, c.size, c.size);
    }
    ctx.globalAlpha = 1;
    chips = chips.filter((c) => c.t < c.life);
    ctx.lineJoin = 'round';
    ctx.textAlign = 'center';
    for (const w of words) {
      w.t += dt;
      const pop = Math.min(1, w.t * 11),
        s = (Math.max(w.size, (w.size * 520) / width) * (0.5 + 0.5 * pop)) / Math.sqrt(camera.zoom);
      ctx.globalAlpha = clamp((w.life - w.t) * 6, 0, 1);
      ctx.font = s + 'px Galmuri, sans-serif';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#1c0a22';
      ctx.fillStyle = w.color;
      const x = clamp(w.x, camera.x - 540 / camera.zoom, camera.x + 540 / camera.zoom),
        y = w.y * sy - Math.min(30, w.t * 120);
      ctx.strokeText(w.text, x, y);
      ctx.fillText(w.text, x, y);
    }
    ctx.globalAlpha = 1;
    words = words.filter((w) => w.t < w.life);
    ctx.restore();
    heat += ((d.state === 'HELLFIRE' ? 0.45 * (1 - d.stateTimer / d.charge) : d.final && !D ? 0.5 : 0) - heat) * Math.min(1, dt * 6);
    if (!reduced.matches) {
      vignette('#ff2a08', heat);
      vignette(d.state === 'CURSE' ? '#3b0a66' : '#0c0320', d.state === 'CURSE' ? 0.8 : dusk * 1.5);
      if (flash > 0.01) {
        ctx.fillStyle = `rgba(${flashColor},${flash})`;
        ctx.fillRect(0, 0, 1200, 900 * sy);
      }
    }
    flash *= Math.exp(-dt * 6);
  }
  return { resize, reset, contact, draw, accents };
})();
