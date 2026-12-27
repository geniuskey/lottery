const Arena = (() => {
  const canvas = document.querySelector('#canvas'),
    ctx = canvas.getContext('2d');
  const bg = new Image();
  bg.src = 'rooftop.webp';
  const { clamp } = Chase;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const camera = { zoom: 1, x: 600, y: 400 };
  let width,
    sy,
    scale = 1,
    shake = 0,
    kick = 0,
    flash = 0,
    gloom = 0,
    tint = 0,
    spot = 0,
    breathAt = 0,
    bursts = [],
    chips = [];
  const abyss = 1060; // The world goes on below the picture: a tower front and the street.
  // The roof at the size of the canvas: with the whole of it in view it is copied as it is.
  const roof = document.createElement('canvas');
  const veils = new Map(),
    widths = new Map();
  const css = (px) => (px * 1200) / width;
  function resize() {
    const box = canvas.getBoundingClientRect();
    width = box.width || 1;
    const pixel = Math.min(devicePixelRatio || 1, 2, 2500 / width) * Pace.quality;
    canvas.width = Math.round(width * pixel);
    canvas.height = Math.round(box.height * pixel);
    sy = (canvas.height / canvas.width) * 1.5;
    roof.width = 0;
    widths.clear(); // The font may have arrived since.
    for (const color of ['#ff1230', '#04031c']) veils.set(color, veil(color));
  }
  function reset() {
    Object.assign(camera, { x: 600, y: 400, zoom: 1 });
    shake = kick = flash = gloom = tint = spot = 0;
    bursts = [];
    chips = [];
  }
  function unit(p, y = p.y) {
    const depth = 0.98 + (Math.min(y, 757) - 475) * 0.00036;
    const size = p.id === -1 ? 4.23 * Math.max(0.69, scale) : 2.82 * scale;
    return size * depth * Math.min(1.19, sy);
  }
  function hit(e) {
    const { p, kind, heavy } = e;
    if (kind === 'ko' && e.type === 'stomp') return say('떨어진다!', p, '#ff7b6b', 38, 1.1);
    const ko = kind === 'ko',
      block = kind === 'miss';
    const strength = ko ? 1 : heavy ? 0.68 : block ? 0 : 0.32;
    if (!block) {
      shake = Math.max(shake, strength);
      kick = Math.sign(p.vx);
    }
    const u = Math.max(unit(p), 2.1);
    const drops = [];
    for (let i = 0; i < strength * 15; i++) {
      const angle = Math.random() * 6.28,
        v = 80 + Math.random() * 260;
      drops.push({ vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 110 });
    }
    // A single count is more legible than stacked labels on a group slam.
    const slamTime = ko && e.type === 'slam' ? p.koTime : null;
    const group = slamTime !== null && bursts.find((s) => s.slamTime === slamTime);
    if (group) group.label = 'K.O. ×' + ++group.count;
    bursts.push({
      x: p.x,
      y: p.y - (23 * u) / sy,
      u,
      ko,
      block,
      strength,
      drops,
      t: 0,
      slamTime,
      count: 1,
      label: group ? '' : ko ? 'K.O.!' : block ? (e.slide ? 'SLIDE!' : 'DODGE!') : '−' + e.damage,
    });
  }
  // Short words over somebody's head. Korean needs the pixel font.
  function say(text, p, color = '#b4ecff', size = 30, life = 0.75, up = 0) {
    if (bursts.some((s) => s.text && s.label === text && s.t < 0.35)) return;
    if (bursts.length > 14) return;
    bursts.push({
      x: p.x,
      y: p.y - ((23 * Math.max(unit(p), 1.6)) / sy) - up,
      u: Math.max(unit(p), 1.7),
      drops: [],
      strength: 0,
      block: true,
      text: true,
      t: 0,
      life,
      size,
      color,
      label: text,
    });
  }
  // Pixel debris: splinters, dust, steam, sweat, sparks.
  function spray(x, y, count, colors, { speed = 200, up = 160, g = 620, life = 0.6, size = 6 } = {}) {
    if (reduced.matches) return;
    for (let i = 0; i < count && chips.length < 320; i++) {
      const a = Math.random() * Math.PI * 2,
        v = speed * (0.3 + Math.random() * 0.7);
      chips.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * 0.55 - up * (0.4 + Math.random()),
        g,
        life: life * (0.6 + Math.random() * 0.8),
        t: 0,
        size: size * (0.6 + Math.random() * 0.8),
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }
  const wood = ['#2f9cc4', '#8df1ff', '#1f5f8c', '#d1489b', '#ffcf4d'],
    steam = ['#ffffffb0', '#e9d9ffa0', '#ffc9d8a0'];
  // Everything the match reports that is not a punch landing on somebody.
  function show(e, game) {
    const { p, kind, rival } = e;
    const few = game.alive.length <= 14;
    const h = game.hunter;
    const jolt = (v, k = 0) => {
      shake = Math.max(shake, v);
      if (k) kick = k;
    };
    switch (kind) {
      case 'crate':
        spray(e.x, e.y - 40, 16, wood, { speed: 330, up: 240, size: 9, life: 0.8 });
        jolt(0.4);
        break;
      case 'found':
        if (few) say('들켰다!', p, '#ffb14d', 32, 0.8);
        break;
      case 'thud':
        spray(p.x, p.y, 10, steam, { speed: 240, up: 40, g: 0, size: 9, life: 0.45 });
        jolt(0.25);
        break;
      case 'shove':
        if (few) say('너 먼저!', p, '#8dffcf', 32, 0.85);
        spray(rival.x, rival.y - 40, 5, ['#fff', '#8dffcf'], { speed: 180, size: 6, life: 0.35 });
        break;
      case 'evict':
        if (few) say('나가!', p, '#8dffcf', 34, 0.85);
        break;
      case 'heave':
        say('밀었다!!', p, '#8dffcf', 34, 0.8, 30);
        break;
      case 'fake':
        say('속임수!', h, '#ffdf44', 38, 0.8);
        break;
      case 'taunt':
        if (few) say('메롱~', p, '#ffe95e', 28, 0.8);
        break;
      case 'trip':
        say('꽈당!', p, '#ffb14d', 32, 0.75);
        spray(p.x, p.y, 7, steam, { speed: 170, up: 40, g: 0, size: 8, life: 0.4 });
        break;
      case 'heart':
        if (few) say(e.gain ? 'HP +' + e.gain : '힘이 난다!', p, '#ff8fb0', 30, 0.85);
        spray(p.x, p.y - 40, 9, ['#ff3d68', '#ffd3de', '#fff'], { speed: 150, size: 6, life: 0.5 });
        break;
      case 'hang':
        say('매달렸다!', p, '#ffe95e', 34, 1, 40);
        jolt(0.3);
        break;
      case 'climb':
        say('올라왔다!', p, '#7dffb2', 32, 0.9);
        break;
      case 'vault':
        say('뛰어넘었다!!', p, '#7dffb2', 38, 1, 40);
        break;
      case 'hold':
        say('한 손으로 버텼다!', p, '#ffe95e', 30, 1, 40);
        jolt(0.6);
        spray(p.x, p.y, 10, ['#ffcf4d', '#fff', '#ff763e'], { speed: 260, up: 120 });
        break;
      case 'thump':
        jolt(0.9);
        spray(h.x, 750, 16, ['#ffcf4d', '#fff', '#ff763e'], { speed: 320, up: 160, size: 8 });
        break;
      case 'bump':
        say('으악?!', p, '#c7bcff', 28, 0.8);
        break;
      case 'bowl':
        if (few || Math.random() < 0.4) say('비켜!', p, '#ffb14d', 28, 0.6);
        break;
      case 'rage':
        flash = 0.5;
        jolt(1);
        spray(h.x, h.y - 130, 26, ['#ff5a1c', '#ffe25e', '#ff2d2d'], { speed: 380, up: 220, size: 9, life: 0.8 });
        break;
      case 'tired':
        say('헥헥…', h, '#c9d8ff', 32, 1);
        break;
      case 'lost':
        say('어디 갔지?', h, '#ffdf44', 32, 0.9);
        break;
      case 'lights':
        flash = 0.75;
        say('!!!', p, '#ff5a4a', 58, 0.8);
        break;
      case 'chosen':
        jolt(0.3);
        break;
      case 'look':
        p.jump = 0.2;
        break;
      case 'sway':
        spray((p.x + rival.x) / 2, p.y - 50, 7, ['#fff', '#ffe95e', '#8dffcf'], { speed: 220, size: 7, life: 0.35 });
        jolt(0.25);
        break;
      case 'win':
        flash = 0.4;
        for (const q of game.alive.slice(0, 4))
          spray(q.x, q.y - 80, 46, ['#ffe95e', '#ff579e', '#62eaff', '#90ff9b', '#fff'], { speed: 420, up: 380, g: 560, size: 9, life: 1.8 });
        break;
    }
  }
  const labelY = (t) => -49 - Math.min(36, t * 140);
  // Leave the centre transparent so the glove stays visible during hit-stop.
  const spark = document.createElement('canvas');
  spark.width = spark.height = 31;
  const pixels = spark.getContext('2d');
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 + 0.14;
    for (let j = 0; j < (i % 2 ? 5 : 9); j++) {
      const x = Math.round(15 + Math.cos(angle) * (6 + j));
      const y = Math.round(15 + Math.sin(angle) * (6 + j));
      pixels.fillStyle = j < 3 ? '#fffde2' : j < 5 ? '#ffe03a' : '#ff8b22';
      pixels.fillRect(x, y, j < 4 ? 2 : 1, j < 4 ? 2 : 1);
    }
  }
  function effects() {
    for (const s of bursts) {
      const { t, u, label, ko, block, drops, strength } = s;
      ctx.save();
      ctx.translate(s.x, s.y * sy);
      ctx.scale(u / 2.6, u / 2.6);
      if (!block && t < 0.14) {
        const r = (33 + strength * 27) * (1 + t * 4);
        ctx.globalAlpha = 1 - t / 0.14;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(spark, -r, -r, r * 2, r * 2);
      }
      ctx.globalAlpha = clamp(1 - t / 0.36, 0, 1);
      ctx.strokeStyle = '#e6fcff';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (const { vx, vy } of drops) {
        const x = vx * (t + 0.08),
          y = vy * (t + 0.08) + 480 * t * t;
        ctx.moveTo(x, y);
        ctx.lineTo(x + vx * 0.035, y + (vy + 960 * t) * 0.035);
      }
      ctx.stroke();
      if (!label) {
        ctx.restore();
        continue;
      }
      ctx.globalAlpha = s.text ? clamp((s.life - t) * 6, 0, 1) : clamp(1.6 - t * (ko ? 2.2 : 4), 0, 1);
      if (!s.text) ctx.rotate(-0.12);
      else {
        const pop = Math.min(1, t * 11);
        ctx.scale(0.5 + 0.5 * pop, 0.5 + 0.5 * pop);
      }
      // Every new font size costs milliseconds, so there is one and the text is scaled.
      ctx.font = s.text ? '40px Galmuri' : 'italic 40px Anton';
      ctx.textAlign = 'center';
      const k = (s.text ? s.size : ko ? 49 : 34) / 40;
      ctx.lineWidth = 7 / k;
      ctx.strokeStyle = '#12132a';
      ctx.lineJoin = 'round';
      ctx.fillStyle = s.color ? s.color : block ? '#b4ecff' : ko ? '#ff493a' : '#ffdf44';
      ctx.translate(0, labelY(t));
      ctx.scale(k, k);
      ctx.strokeText(label, 0, 0);
      ctx.fillText(label, 0, 0);
      ctx.restore();
    }
  }

  // What the picture should show right now: a box around everybody who matters.
  function aim(game, win, late) {
    const { bounds, alive, hunter: h, duel } = game;
    if (win) {
      const lost = game.out.at(-1);
      if (lost?.fall && lost.age < 34) return lost.fall.star ? { x: 600, y: 330, zoom: 1.02, rate: 7 } : { x: lost.x, y: 800, zoom: 1.5, rate: 5 };
      const near = duel && late < 1.9 ? [duel.a, duel.b].filter((p) => p.active) : alive;
      const xs = near.map((p) => p.x),
        ys = near.map((p) => p.y);
      const wide = Math.max(...xs) - Math.min(...xs),
        tall = Math.max(...ys) - Math.min(...ys);
      return {
        x: (Math.max(...xs) + Math.min(...xs)) / 2,
        y: (Math.max(...ys) + Math.min(...ys)) / 2 - 75,
        zoom: Math.min(2.25, 1160 / (wide + 190), 680 / (tall + 310)),
        rate: 5,
      };
    }
    const hanging = alive.filter((p) => p.state === 'hang' || (p.state === 'fling' && p.flight.hang));
    if (duel) {
      const { a, b, phase } = duel;
      if (phase === 'brawl') {
        const u = clamp(h.attack.age / h.attack.load, 0, 1);
        return { x: 600 + duel.sway * 30, y: 522 - 8 * u, zoom: 1.6 + 0.4 * u, rate: 3 };
      }
      if (hanging.length) {
        const p = hanging[0];
        const top = h.y - 200,
          bottom = 925;
        return { x: (p.x * 2 + h.x) / 3, y: (top + bottom) / 2, zoom: Math.min(1.85, 800 / (bottom - top)), rate: 3.4 };
      }
      const left = Math.min(a.x, b.x, h.x),
        right = Math.max(a.x, b.x, h.x);
      const close = phase === 'strike' ? 0.18 * clamp(h.attack.age / h.attack.load, 0, 1) : 0;
      const pull = h.target && (phase === 'strike' || phase === 'look') ? (h.target.x - 600) * 0.16 : 0;
      return {
        x: (left + right) / 2 + pull,
        y: 505,
        zoom: Math.min(1.78, 1160 / (right - left + 210)) + close,
        rate: 3.4,
      };
    }
    // The hunt itself: lean towards the pair that matters without losing the others.
    const p = h.target;
    const small = width < 740 && alive.length <= 8;
    const limit = game.dark ? 1.25 : alive.length > 20 ? 1 : alive.length > 8 ? 1.12 : small ? 1.55 : 1.34;
    if (!p?.active && !hanging.length) return { x: 600, y: 400, zoom: 1, rate: 2 };
    const list = p?.active ? [h, p] : [h];
    const box = list.concat(hanging.slice(0, 1));
    const xs = box.map((q) => q.x),
      ys = box.map((q) => q.y);
    const left = Math.min(...xs),
      right = Math.max(...xs),
      top = Math.min(...ys),
      bottom = Math.max(...ys);
    const zoom = Math.min(limit, 1160 / (right - left + 330), 700 / (bottom - top + 300));
    const pull = clamp((zoom - 1) * 3.4, 0, 0.8);
    return {
      x: 600 + ((left + right) / 2 - 600) * pull,
      y: hanging.length ? Math.max(470, bottom - 190) : 400 + ((top + bottom) / 2 - 80 - 400) * pull,
      zoom,
      rate: 1.9,
    };
  }
  function follow(game, dt, win, late) {
    const to = aim(game, win, late);
    const t = 1 - Math.exp(-dt * to.rate);
    const zoom = Math.max(1, to.zoom);
    camera.zoom += (zoom - camera.zoom) * t;
    if (Math.abs(camera.zoom - zoom) < 0.0004) camera.zoom = zoom;
    const w = 600 / camera.zoom,
      h = 400 / camera.zoom;
    camera.x = clamp(camera.x + (to.x - camera.x) * t, w, 1200 - w);
    camera.y = clamp(camera.y + (to.y - camera.y) * t, h, abyss - 30 - h);
  }
  function names(actors, game, hunter, frontArms) {
    const playing = !!game;
    const used = [],
      zoom = camera.zoom;
    const compact = actors.length > 36 || (actors.length > 10 && width < 740);
    const font = clamp((actors.length > 10 ? 15 : 20) * zoom, css(actors.length > 10 ? 10 : 12), css(20));
    const h = font * (compact ? 1.19 : 1.43);
    // One size of type, scaled: the camera changes the size all the time.
    const wide = (text) => {
      if (!widths.has(text)) widths.set(text, ctx.measureText(text).width);
      return (widths.get(text) * font) / 20;
    };
    ctx.font = '20px Galmuri,-apple-system,system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const s of bursts) {
      if (!s.label) continue;
      const unit = (s.u * zoom) / 2.6;
      used.push({
        x: 600 + (s.x - camera.x) * zoom,
        y: (400 + (s.y - camera.y) * zoom) * sy + (labelY(s.t) - (s.ko ? 24 : 12)) * unit,
        w: 115 * unit,
      });
    }
    const positions = actors.map((f) => ({
      f,
      x: 600 + (f.x - camera.x) * zoom,
      base: (400 + (f.y - camera.y) * zoom) * sy,
      u: unit(f) * zoom,
    }));
    const boss = {
      x: 600 + (hunter.x - camera.x) * zoom,
      base: (400 + (hunter.y - camera.y) * zoom) * sy,
      u: unit(hunter) * zoom,
    };
    const faces = positions.concat(boss);
    // Keep names off the striking glove, especially when punching down.
    if (frontArms) {
      for (const arm of frontArms) {
        if (!arm.active) continue;
        used.push({
          x: boss.x + hunter.dir * (arm.wx + 7 * Math.sin(arm.angle)) * boss.u,
          y: boss.base + (arm.wy - 7 * Math.cos(arm.angle)) * boss.u,
          w: boss.u * 18,
        });
      }
    }
    for (const { f, x, base, u } of positions) {
      if (x < -40 || x > 1240) continue;
      // Those who are already through stand behind the scoreboard.
      if (f.state === 'safe' && base - 60 * u < 130 * sy) continue;
      const maxW = compact
        ? 1.99 * font
        : Math.min(actors.length > 6 ? 190 : 230, 1000 / Math.ceil(Math.sqrt(actors.length)));
      let text = compact ? String(f.id + 1) : f.label;
      if (!compact && wide(text) > maxW - font) {
        const suffix = text.match(/ \d+$/)?.[0] || '';
        const letters = Array.from(text.slice(0, text.length - suffix.length)).slice(0, 32);
        while (letters.length > 1 && wide(letters.join('') + '…' + suffix) > maxW - font)
          letters.pop();
        text = letters.join('') + '…' + suffix;
      }
      const w = compact
        ? maxW
        : Math.min(maxW, Math.max(wide(text) + font * 1.4, font * 3.5));
      const gap = h * 0.5 + font * (compact ? 0.16 : 0.35);
      const px = clamp(x, w / 2 + 5, 1195 - w / 2);
      let py = base + gap;
      if (playing) {
        // A label can move above the head if it would cover another face or name.
        const hung = f.state === 'hang' || f.state === 'fling';
        const over = f.state === 'hide' ? 40 : 48;
        const spots = hung
          ? [base - 9 * u - gap, base - 9 * u - gap - h - 5]
          : [py, base - over * u - gap, py + h + 5, base - over * u - gap - h - 5];
        let best = Infinity;
        spots.forEach((y, i) => {
          if (y > 800 * sy - h * 0.67 || y < (game.duel ? 60 : 105) * sy) return;
          let score = i;
          for (const a of used)
            if (Math.abs(a.x - px) < (w + a.w) / 2 + 2 && Math.abs(y - a.y) < h + 4) score += 25;
          for (const a of faces)
            if (Math.abs(a.x - px) < w / 2 + a.u * 10 && Math.abs(y - a.base + 30 * a.u) < h / 2 + a.u * 13)
              score += 12;
          if (score < best) {
            py = y;
            best = score;
          }
        });
      }
      py = Math.min(py, 800 * sy - h * 0.75);
      used.push({ x: px, y: py, w });
      ctx.fillStyle = f === hunter.target ? '#911332' : '#080820ed';
      ctx.beginPath();
      ctx.roundRect(px - w / 2, py - h / 2, w, h + 3, 5);
      ctx.fill();
      ctx.fillStyle = Sprites.get(f.id).kit[3];
      ctx.fillRect(px - w / 2 + 3, py - font * 0.32, 4, font * 0.65);
      ctx.fillStyle = '#fff';
      ctx.save();
      ctx.translate(px + 2, py);
      ctx.scale(font / 20, font / 20);
      ctx.fillText(text, 0, 0, ((w - 10) * 20) / font);
      ctx.restore();
      ctx.fillStyle = '#491626';
      ctx.fillRect(px - w / 2 + 3, py + h / 2, w - 6, 4);
      ctx.fillStyle = f.hp / f.maxHp > 0.5 ? '#45ef99' : f.hp / f.maxHp > 0.25 ? '#ffda47' : '#ff4548';
      ctx.fillRect(px - w / 2 + 3, py + h / 2, ((w - 6) * f.hp) / f.maxHp, 4);
    }
  }

  function ellipse(x, y, w, h, fill, stroke, line = 3) {
    ctx.beginPath();
    ctx.ellipse(x, y * sy, w, h * sy, 0, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = line;
      ctx.stroke();
    }
  }

  // A little cross of light where somebody vanished in the sky.
  function twinkle(x, y, t, size) {
    const r = size * Math.sin(Math.PI * clamp(t, 0, 1));
    ctx.fillStyle = '#fffbd6';
    ctx.fillRect(x - r, y - r * 0.09, r * 2, r * 0.18);
    ctx.fillRect(x - r * 0.09, y - r, r * 0.18, r * 2);
    ctx.fillRect(x - r * 0.24, y - r * 0.24, r * 0.48, r * 0.48);
  }
  // Two ways to leave for good: down the tower, or up over the skyline.
  function drawExit(p, time) {
    const b = p.fall,
      t = p.age / Chase.koTicks;
    const far = b.drop ? 1 - 0.62 * t : 1 - 0.86 * Math.sin((t * Math.PI) / 2);
    const u = unit(p, b.y) * Math.max(0.08, far);
    const x = b.x,
      y = b.y * sy - b.z * sy + (b.drop ? 60 : 0);
    if (b.star && t > 0.82) return twinkle(x, y, (t - 0.82) / 0.18, 70);
    ctx.save();
    if (b.star) {
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = Sprites.get(p.id).kit[3];
      for (let i = 1; i < 9; i++) {
        const back = Math.max(0, t - i * 0.022),
          v = Math.sin((back * Math.PI) / 2);
        const w = 26 * u * 0.4 * (1 - i / 10);
        ctx.fillRect(b.fx + (b.tx - b.fx) * back - w / 2, (b.fy - b.tz * v) * sy - w, w, w);
      }
      ctx.globalAlpha = 1;
    } else ctx.globalAlpha = clamp((1 - t) * 4, 0, 1);
    ctx.translate(x, y);
    ctx.translate(0, -20 * u);
    ctx.rotate(b.angle);
    ctx.translate(0, 20 * u);
    Sprites.draw(ctx, p, u, sy, time, true, false);
    ctx.restore();
  }
  function drawKO(p, time) {
    const b = p.fall;
    if (b.drop || b.star) return drawExit(p, time);
    const u = unit(p, b.y);
    const altitude = Math.min(sy, 1.2) * clamp(0.68 + (b.y - 310) / 820, 0.68, 1.1);
    const impact = b.impact;
    const since = impact ? p.age - impact.age : Infinity;
    const squash =
      impact && !impact.wall ? (b.hits === 1 ? 0.28 : 0.13) * Math.max(0, 1 - since / 7) ** 2 : 0;
    const base = b.y * sy - b.z * altitude;
    const pivot = u * (17 + 6 * Math.abs(Math.cos(b.angle)));
    ctx.save();
    ctx.globalAlpha = clamp((Chase.koTicks - p.age) / 11, 0, 1);
    if (since < 11) {
      const t = since / 11;
      ctx.save();
      ctx.translate(impact.x, impact.y * sy - impact.z * altitude - (impact.wall ? 19 * u : 0));
      ctx.globalAlpha *= 1 - t;
      if (impact.wall) {
        ctx.imageSmoothingEnabled = false;
        const r = (21 + 20 * t) * u;
        ctx.drawImage(spark, -r, -r, r * 2, r * 2);
      } else {
        const r = (16 + 23 * t) * u * (b.hits === 1 ? 1 : 0.67);
        ellipse(0, 0, r, r * 0.21, null, '#fff6c0', 1.5 * u);
        for (let i = 0; i < 10; i++) {
          const dir = i % 2 ? -1 : 1;
          ctx.fillStyle = i % 3 ? '#ffe273' : '#ff763e';
          ctx.fillRect(
            dir * (r + i * u * 0.7),
            -Math.sin(t * Math.PI) * (5 + ((i * 7) % 13)) * u,
            2 * u,
            2 * u,
          );
        }
      }
      ctx.restore();
    }
    ctx.translate(b.x, base);
    if (!b.hits && p.age > 1) {
      // Keep the streak on the current side of a wall after a ricochet.
      const lag = Math.min(5, p.age, since) * Chase.dt;
      const dx = -b.vx * lag,
        dy = (b.vz * altitude - (b.vy * sy) / Chase.depth) * lag;
      ctx.save();
      ctx.translate(0, -pivot);
      ctx.rotate(Math.atan2(dy, dx));
      ctx.globalAlpha *= 0.63;
      ctx.fillStyle = Sprites.get(p.id).kit[3];
      for (const i of [-1, 0, 1]) {
        ctx.fillRect(4 * u, (i * 7 - 1) * u, Math.hypot(dx, dy) * (i ? 0.75 : 1.15), 2 * u);
      }
      ctx.restore();
    }
    // Squash against the floor in world space, then rotate the articulated body.
    ctx.scale(1 + squash * 0.6, 1 - squash);
    ctx.translate(0, -pivot);
    ctx.rotate(b.angle);
    ctx.translate(0, 23 * u);
    Sprites.draw(ctx, p, u, sy, time, true, false);
    ctx.restore();
  }
  function markers(h, time) {
    if (h.target?.active && !h.search && !['hang', 'fling'].includes(h.target.state)) {
      const p = h.target,
        r = unit(p) * 17 + Math.sin(time * 10) * 3;
      ellipse(p.x, p.y, r, r * 0.46, '#ff174238', '#ff4263', 4);
      if (!h.attack) {
        const dx = p.x - h.x,
          dy = (p.y - h.y) * sy,
          d = Math.hypot(dx, dy);
        if (d > r + unit(h) * 20) {
          ctx.save();
          ctx.translate(h.x, h.y * sy);
          ctx.rotate(Math.atan2(dy, dx));
          ctx.strokeStyle = '#ff5179';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.setLineDash([9, 10]);
          ctx.moveTo(unit(h) * 19, 0);
          ctx.lineTo(d - r - 6, 0);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    if (h.charge) {
      const x = h.x + h.vx * h.duration,
        y = (h.y + (h.vy * h.duration) / Chase.depth) * sy;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(h.x, h.y * sy);
      ctx.lineTo(x, y);
      ctx.lineWidth = 48;
      ctx.strokeStyle = '#ff215253';
      ctx.stroke();
      ctx.setLineDash([13, 9]);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#ffb4a5';
      ctx.stroke();
      ctx.restore();
    }
    const a = h.attack;
    if (a?.type === 'slam') {
      const r = Chase.slamRadius;
      if (a.age < a.contact) {
        ellipse(h.x, h.y, r, r / Chase.depth, '#ff20531e', '#ff316eaa');
        const fill = (r * a.age) / a.contact;
        ellipse(h.x, h.y, fill, fill / Chase.depth, '#ff3c3238', '#ff5341', 6);
      } else if (a.age < a.contact + 12) {
        ctx.save();
        ctx.globalAlpha = 1 - (a.age - a.contact) / 12;
        ellipse(h.x, h.y, r, r / Chase.depth, '#ff822944', '#fff6a4', 9);
        ctx.restore();
      }
    }
  }
  // The electric fence closes in from three sides. The front stays open.
  function boundary({ left, right, top }, time) {
    if (left <= 85) return;
    const l = left - 47,
      e = right + 47,
      y = (top - 18) * sy,
      foot = 752 * sy;
    const line = () => {
      ctx.beginPath();
      ctx.moveTo(l - 34, foot);
      ctx.lineTo(l, y + 26);
      ctx.quadraticCurveTo(l + 2, y, l + 30, y);
      ctx.lineTo(e - 30, y);
      ctx.quadraticCurveTo(e - 2, y, e, y + 26);
      ctx.lineTo(e + 34, foot);
      ctx.stroke();
    };
    ctx.save();
    ctx.globalAlpha = Math.min(1, (left - 85) / 40);
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#ff225537';
    line();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ff3169';
    line();
    ctx.setLineDash([36, 28]);
    ctx.lineDashOffset = -time * 90;
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffeeba';
    line();
    ctx.restore();
  }
  function box(c) {
    const u = 3 * clamp(0.8 + (c.y - 310) / 1500, 0.8, 1.05) * Math.min(1.15, sy);
    const art = Sprites.boxes[c.look];
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(art, c.x - 15 * u, c.y * sy - 30 * u - c.z * sy, 30 * u, 32 * u);
  }
  function backdrop(zoom) {
    if (bg.naturalWidth && zoom === 1) {
      if (!roof.width) {
        roof.width = canvas.width;
        roof.height = canvas.height;
        roof.getContext('2d', { alpha: false }).drawImage(bg, 0, 0, roof.width, roof.height);
      }
      const m = ctx.getTransform();
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(roof, Math.round(m.e), Math.round(m.f));
      ctx.restore();
    } else if (bg.naturalWidth) ctx.drawImage(bg, 0, 0, 1200, 800 * sy);
    if (camera.y + 400 / camera.zoom < 798) return;
    // Below the ledge: windows of the tower, fading into the light of the street.
    ctx.imageSmoothingEnabled = false;
    const top = 800 * sy;
    ctx.drawImage(Sprites.tower, 0, top - 1, 1200, 270 * sy);
    const g = ctx.createLinearGradient(0, top, 0, abyss * sy);
    g.addColorStop(0, '#05041aa0');
    g.addColorStop(0.35, '#1a0f4a60');
    g.addColorStop(1, '#a92bb0e0');
    ctx.fillStyle = g;
    ctx.fillRect(0, top - 1, 1200, 270 * sy);
  }
  // Glowing eyes are all that is left when the lights go out.
  function eyes(p, u, color, wide) {
    ctx.save();
    ctx.translate(p.x, p.y * sy);
    ctx.scale((p.dir || 1) * u, u);
    ctx.fillStyle = color;
    if (wide) {
      // Slanted slits, as on his mask.
      for (const k of [-1, 1])
        for (let i = 0; i < 7; i++) ctx.fillRect(2 + k * (9 - i), -34 + Math.floor(i * 0.7), 1, 7 - Math.floor(i * 0.7));
    } else for (const x of [-2, 7]) ctx.fillRect(x, -32, 3, 6);
    ctx.restore();
  }
  function veil(color) {
    const image = document.createElement('canvas');
    image.width = canvas.width;
    image.height = canvas.height;
    const g = image.getContext('2d');
    g.scale(image.width / 128, image.height / 128);
    const v = g.createRadialGradient(64, 66, 26, 64, 64, 88);
    v.addColorStop(0, color + '00');
    v.addColorStop(1, color + 'ee');
    g.fillStyle = v;
    g.fillRect(0, 0, 128, 128);
    return image;
  }
  function vignette(color, strength) {
    if (strength < 0.02) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = Math.min(1, strength);
    ctx.drawImage(veils.get(color), 0, 0);
    ctx.restore();
  }
  const idleBoss = Chase.boss();
  function draw(players, game, time, dt, win) {
    const alive = game?.alive || players;
    const duel = game?.duel;
    const elapsed = win ? time - game.time : 0;
    // Recover the final glove visually while the simulation clock stays stopped.
    const hunter = win ? { ...game.hunter } : game?.hunter || idleBoss;
    if (win) {
      const a = game.hunter.attack;
      const age = a ? a.age + Math.floor(elapsed / Chase.dt) : 0;
      hunter.attack = a && age < a.end ? { ...a, age } : null;
      if (!hunter.attack) Object.assign(hunter, { tired: 1, rage: 0, target: null });
    }
    const compact = width < 740 && alive.length > 10;
    const target =
      clamp(Math.sqrt(7 / Math.max(1, alive.length)), 0.33, 1) * (compact ? 0.83 : 1) * (game && !win ? 0.86 : 1);
    scale = game ? scale + (target - scale) * Math.min(1, dt * 4) : target;
    if (game && !reduced.matches) follow(game, dt, win, elapsed);
    const ease = Math.min(1, dt * 5);
    // The dark falls at once and flickers before it lifts.
    const black = game?.dark ? (game.dark < 16 && game.dark % 6 < 3 ? 0.25 : 0.9) : 0;
    gloom += (black - gloom) * Math.min(1, dt * (black > gloom ? 9 : 22));
    tint += ((hunter.rage || hunter.roar ? 0.55 : hunter.attack?.last ? 0.5 : 0) - tint) * ease;
    spot += ((duel ? 1 : 0) - spot) * ease * 0.6;
    const dpr = canvas.width / 1200;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#111035';
    ctx.fillRect(0, 0, 1200, 800 * sy);
    ctx.save();
    const offset = reduced.matches ? 0 : shake * 10;
    ctx.translate(
      600 + kick * offset * Math.cos(shake * 11),
      400 * sy + offset * Math.sin(shake * 16) * 0.65,
    );
    const zoom = camera.zoom + (offset > 0.3 ? offset * 0.002 : 0);
    ctx.scale(zoom, zoom);
    ctx.translate(-camera.x, -camera.y * sy);
    backdrop(zoom);
    if (reduced.matches) time = 0;
    if (spot > 0.02) {
      // House lights down, spotlights on whoever is still in it.
      ctx.fillStyle = `rgba(6,4,30,${0.52 * spot})`;
      ctx.fillRect(0, 0, 1200, abyss * sy);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = spot;
      for (const p of (win ? alive.filter((q) => q === duel?.a || q === duel?.b) : [duel?.a, duel?.b]).filter((q) => q?.active)) {
        const y = Math.min(p.y, 740);
        ellipse(p.x, y, 92, 38, '#5f7dff55');
        ellipse(p.x, y, 66, 26, '#a8c4ff44');
        ctx.beginPath();
        ctx.moveTo(p.x - 20, (y - 640) * sy);
        ctx.lineTo(p.x + 20, (y - 640) * sy);
        ctx.lineTo(p.x + 90, y * sy);
        ctx.lineTo(p.x - 90, y * sy);
        ctx.fillStyle = '#7f9cff14';
        ctx.fill();
      }
      if (!win) ellipse(hunter.x, hunter.y, 128, 52, '#ff305544');
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    if (game && !win) boundary(game.bounds, time);
    // Render the chased runner in front when the chaser would hide their helmet.
    const targetRunner = hunter.target;
    const priority =
      targetRunner?.active &&
      targetRunner.state !== 'hide' &&
      Math.abs(targetRunner.x - hunter.x) < unit(hunter) * 22 &&
      Math.abs(targetRunner.y - hunter.y) * sy < unit(hunter) * 36;
    const things = game && !win ? game.crates.map((c) => ({ crate: c, x: c.x, y: c.y })) : [];
    const sorted = alive.concat(hunter, things).sort((a, b) => a.y - b.y);
    const falling = game?.airborne || [];
    if (priority) sorted.push(...sorted.splice(sorted.indexOf(targetRunner), 1));
    for (const p of sorted) {
      if (p.crate && !p.state) {
        const near = 1 - Math.min(1, p.crate.z / 900);
        ellipse(p.x, p.y, 46 * near, 15 * near, '#07091d91');
        continue;
      }
      if (p.state === 'hang') continue;
      const u = unit(p),
        high = 1 - Math.min(0.6, (p.z || 0) / 260);
      ellipse(p.x, Math.min(p.y, 757), u * 16 * high, u * 3.4 * high, '#07091d91');
    }
    if (!reduced.matches) {
      for (const p of falling) {
        if (p.fall.drop || p.fall.star) continue;
        const { x, y, z } = p.fall;
        const r = unit(p, y) * (1 - z / 330);
        ellipse(x, y, r * 17, r * 3.6, '#050623a8');
      }
    }
    if (game && !win) {
      markers(hunter, time);
      for (const it of game.items) {
        const u = 2.6 * (it.t > 500 && it.t % 16 < 7 ? 0.7 : 1);
        ellipse(it.x, it.y, 24, 8, '#ff3d6855');
        ctx.imageSmoothingEnabled = false;
        const y = it.y * sy - 22 * u + Math.sin(time * 5 + it.x) * 5;
        ctx.drawImage(Sprites.heart, it.x - 8.5 * u, y, 17 * u, 16 * u);
      }
    }
    let frontArms;
    for (const p of sorted) {
      if (p.crate && !p.state) {
        box(p.crate);
        continue;
      }
      const u = unit(p);
      if (p !== hunter) {
        p.stride = p.step - (p.seen ?? p.step);
        p.seen = p.step;
        p.jump = Math.max(0, (p.jump || 0) - dt);
        p.look = duel && p.state === 'mark' && hunter.target === p ? 'scared' : hunter.target === p && p.state === 'run' && game && !game.dark ? (p.wind < 0.55 ? 'scared' : 'grit') : null;
      }
      ctx.save();
      ctx.translate(p.x, p.y * sy - (p.z || 0) * sy - Math.sin(((p.jump || 0) / 0.2) * Math.PI) * 14);
      if (p.state === 'fling') {
        ctx.translate(0, -20 * u);
        ctx.rotate((p.flight.hang ? 1 : -1) * (1 - p.t / p.flight.ticks) * Math.PI * 2 * (p.dir || 1));
        ctx.translate(0, 20 * u);
      }
      if (p === hunter && !win) {
        // A runner crossing behind the much larger chaser should stay visible.
        if (
          alive.some(
            (a) =>
              a !== targetRunner && Math.abs(a.x - p.x) < u * 22 && p.y > a.y && p.y - a.y < (u * 36) / sy,
          )
        )
          ctx.globalAlpha = 0.7;
      }
      if ((p === hunter ? p.dash : p.state === 'dash' || p.state === 'slide') && !reduced.matches && !win) {
        for (const lag of [5, 2.5]) {
          ctx.save();
          ctx.translate(-p.vx * lag, (-p.vy * lag * sy) / Chase.depth);
          ctx.globalAlpha = 0.24;
          Sprites.draw(ctx, p, u, sy, time, true, false);
          ctx.restore();
        }
      }
      const arms = Sprites.draw(ctx, p, u, sy, time, !!game, win && p.active, !reduced.matches);
      if (p === hunter) frontArms = arms;
      ctx.restore();
    }
    for (const p of falling) {
      if (reduced.matches) {
        if (p.age >= 18) continue;
        ctx.save();
        ctx.globalAlpha = 1 - p.age / 18;
        ctx.translate(p.x, p.y * sy);
        Sprites.draw(ctx, p, unit(p), sy, time, true, false, false);
        ctx.restore();
      } else drawKO(p, time);
    }
    if (frontArms) {
      const u = unit(hunter);
      ctx.save();
      ctx.translate(hunter.x, hunter.y * sy);
      ctx.scale(hunter.dir * u, u);
      Sprites.drawFront(ctx);
      ctx.restore();
    }
    if (!game) {
      const font = Math.max(19, css(11));
      ctx.font = '900 ' + font + 'px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const y = hunter.y * sy + font * 1.32;
      ctx.fillStyle = '#b10c39';
      ctx.beginPath();
      ctx.roundRect(600 - font * 1.75, y - font * 0.74, font * 3.5, font * 1.48, 6);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText('술래', 600, y);
    } else if (!win) emotions(game, hunter, time, dt);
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
    if (gloom > 0.02) {
      ctx.fillStyle = `rgba(3,2,16,${gloom})`;
      ctx.fillRect(0, -200, 1200, (abyss + 200) * sy);
      for (const p of alive) eyes(p, unit(p), '#dffcff', false);
      const u = unit(hunter);
      const ex = hunter.x + hunter.dir * 2 * u,
        ey = hunter.y * sy - 31 * u,
        glow = ctx.createRadialGradient(ex, ey, 2, ex, ey, 24 * u);
      glow.addColorStop(0, '#ff4a1c70');
      glow.addColorStop(1, '#ff4a1c00');
      ctx.fillStyle = glow;
      ctx.fillRect(ex - 24 * u, ey - 24 * u, 48 * u, 48 * u);
      eyes(hunter, u, '#ffb03a', true);
    }
    effects();
    ctx.restore();
    if (!reduced.matches) {
      vignette('#ff1230', tint * (0.8 + 0.2 * Math.sin(time * 14)));
      vignette('#04031c', spot * 0.8);
      if (flash > 0.01) {
        ctx.fillStyle = `rgba(255,250,235,${flash})`;
        ctx.fillRect(0, 0, 1200, 800 * sy);
      }
    }
    flash *= Math.exp(-dt * 7);
    if (gloom < 0.4) names(alive, game, hunter, frontArms);
    shake *= Math.exp(-dt * 17);
    for (const s of bursts) s.t += dt;
    bursts = bursts.filter((s) => s.t < (s.life || (s.ko ? 0.75 : 0.43)));
  }
  // Steam, sweat and question marks: how everybody feels about it.
  function emotions(game, h, time, dt) {
    if (reduced.matches) return;
    const u = unit(h);
    const top = h.y - (42 * u) / sy;
    if (h.rage || h.attack?.last) {
      if (Math.random() < dt * 26)
        spray(h.x + (Math.random() < 0.5 ? -1 : 1) * 11 * u, top, 1, ['#ff5a1c', '#ffe25e', '#ff2d2d'], { speed: 60, up: 190, g: -160, size: 10, life: 0.6 });
    } else if (h.tired && Math.random() < dt * 9) spray(h.x + h.dir * 13 * u, top + 60, 1, steam, { speed: 50, up: 40, g: -70, size: 11, life: 0.7 });
    if (h.search) {
      ctx.font = 34 * Math.max(1, scale) + 'px Galmuri';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#12132a';
      ctx.fillStyle = '#ffdf44';
      const y = top * sy - 26 + Math.sin(time * 9) * 5;
      ctx.strokeText('?', h.x + h.dir * 16, y);
      ctx.fillText('?', h.x + h.dir * 16, y);
    }
    const p = h.target;
    if (!p?.active || game.dark) return;
    const close = Math.hypot(p.x - h.x, (p.y - h.y) * Chase.depth) < 190;
    if (close && !h.attack && p.state === 'run' && time - breathAt > 0.3) {
      // His breath on the runner's neck.
      breathAt = time;
      const side = Math.sign(p.x - h.x) || 1;
      for (const k of [0, 1])
        chips.push({ x: h.x + side * 14 * u, y: h.y - (25 * u) / sy + k * 8, vx: side * (120 + 60 * k), vy: -14, g: -30, t: 0, life: 0.5, size: 13, color: '#ffffff90' });
    }
    if ((p.wind < 0.6 || game.duel) && Math.random() < dt * 9)
      spray(p.x, p.y - (42 * unit(p)) / sy, 1, ['#7fe6ff', '#d8fbff'], { speed: 90, up: 130, size: 7, life: 0.5 });
  }
  return { draw, resize, hit, show, reset };
})();
