const Stage = (() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2,
    ink = '#1b1033';
  const colors = [
    ['#ffcc40', '#ff852b'],
    ['#ff9ecc', '#ed468b'],
    ['#6eeaff', '#2786f7'],
    ['#7affb6', '#0dc69d'],
    ['#ceacff', '#9147ed'],
    ['#ff966a', '#f54e49'],
    ['#fff7ec', '#ecba9d'],
    ['#bef460', '#58be45'],
    ['#79acff', '#5851df'],
  ];

  function surface(w, h, scale = 1) {
    const image = document.createElement('canvas');
    image.width = Math.ceil(w * scale);
    image.height = Math.ceil(h * scale);
    const g = image.getContext('2d');
    g.scale(scale, scale);
    g.lineJoin = g.lineCap = 'round';
    return g;
  }

  // All detailed shapes are painted once, including the dancers' different poses.
  function sprite(paint) {
    const g = surface(128, 128, 2);
    g.translate(64, 0);
    function fill(color, line) {
      g.fillStyle = color;
      g.fill();
      if (line) {
        g.strokeStyle = ink;
        g.lineWidth = line;
        g.stroke();
      }
    }
    function oval(x, y, w, h, color, line, rotation = 0) {
      g.beginPath();
      g.ellipse(x, y, w, h, rotation, 0, tau);
      fill(color, line);
    }
    function box(x, y, w, h, r, color, line) {
      g.beginPath();
      g.roundRect(x, y, w, h, r);
      fill(color, line);
    }
    function gradient(y, h, ...stops) {
      const color = g.createLinearGradient(0, y, 0, y + h);
      stops.forEach((stop, i) => color.addColorStop(i / (stops.length - 1), stop));
      return color;
    }
    function star(x, y, r, color, line) {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * tau) / 10,
          size = i % 2 ? r * 0.53 : r;
        g.lineTo(x + Math.sin(a) * size, y - Math.cos(a) * size);
      }
      g.closePath();
      fill(color, line);
    }
    paint(g, oval, box, gradient, star, fill);
    return g.canvas;
  }

  const chair = sprite((g, oval, box, gradient, star) => {
    const gold = gradient(6, 79, '#fffed1', '#ffdf42', '#ff9c12', '#ffdf64');
    const red = gradient(18, 65, '#ff7491', '#ff285c', '#ae093b');
    for (const side of [-1, 1]) {
      box(side * 34 - 7, 79, 14, 42, 5, gradient(81, 40, '#a03918', '#ffbd20', '#ffed81'), 5);
      box(side * 22 - 5, 75, 10, 33, 3, '#cd6e20', 4);
    }
    box(-43, 10, 86, 75, 22, gold, 5);
    box(-35, 18, 70, 55, 16, red, 3);
    box(-29, 23, 36, 4, 2, '#fff9');
    star(0, 46, 18, '#920c34');
    star(0, 43, 18, gold, 2);
    box(-49, 69, 98, 28, 11, gold, 5);
    box(-47, 64, 94, 24, 11, gradient(65, 23, '#ffbec1', '#ff3854', '#ce0638'), 4);
    box(-38, 68, 58, 4, 2, '#ffe2da');
    for (const side of [-1, 1]) oval(39 * side, 16, 7, 7, gold, 3);
  });

  // left arm, right arm: x, y, rotation. Then eyes, mouth and how far the feet are lifted.
  const POSES = {
    idle: { arms: [34, 94, -0.65, 34, 94, -0.65], eyes: 'dot', mouth: 'smile' },
    left: { arms: [34, 103, -1.35, 34, 85, 0.05], feet: [-4, 4], eyes: 'dot', mouth: 'smile' },
    right: { arms: [34, 85, 0.05, 34, 103, -1.35], feet: [4, -4], eyes: 'dot', mouth: 'smile' },
    runLeft: { arms: [36, 100, -1.5, 38, 78, 0.8], feet: [-9, 6], eyes: 'keen', mouth: 'grit' },
    runRight: { arms: [38, 78, 0.8, 36, 100, -1.5], feet: [6, -9], eyes: 'keen', mouth: 'grit' },
    ko: { arms: [42, 85, 0.9, 42, 85, 0.9], feet: [-5, -5], wide: true, eyes: 'cross', mouth: 'open' },
    sit: { arms: [30, 101, -0.9, 30, 101, -0.9], feet: [2, 2], eyes: 'happy', mouth: 'grin' },
    push: { arms: [40, 82, 0.5, 40, 82, 0.5], feet: [-3, -3], wide: true, eyes: 'squeeze', mouth: 'grit' },
    wow: { arms: [42, 76, 0.7, 42, 76, 0.7], feet: [0, 0], eyes: 'wide', mouth: 'open' },
    cheer: { arms: [43, 60, 0.35, 43, 60, 0.35], feet: [-4, -4], eyes: 'happy', mouth: 'grin' },
    worry: { arms: [22, 88, -1.9, 22, 88, -1.9], eyes: 'wide', mouth: 'wave' },
    cry: { arms: [26, 80, -2.2, 26, 80, -2.2], feet: [-3, -3], wide: true, eyes: 'tears', mouth: 'open' },
    sly: { arms: [34, 98, -1, 34, 86, 0.1], eyes: 'sly', mouth: 'smirk' },
  };
  function animal(id, pose) {
    const { arms, feet = [0, 0], wide, eyes, mouth } = POSES[pose];
    const [light, dark] = colors[id % colors.length];
    const type = id % 6;
    return sprite((g, oval, box, gradient, star, fill) => {
      const fur = gradient(29, 68, '#fff', light, light, dark);
      const body = gradient(78, 38, light, dark);
      const cream = '#fff6e8';
      const eye = '#241634';
      for (const side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        oval(
          wide ? 24 : 17,
          115 + feet[side < 0 ? 0 : 1],
          13,
          8,
          type === 2 ? '#ffbe25' : dark,
          4,
        );
        if (type === 0 || type === 5) {
          g.beginPath();
          g.moveTo(12, 37);
          g.quadraticCurveTo(42, 2, 44, 21);
          g.lineTo(44, 57);
          g.closePath();
          fill(light, 4.5);
          g.beginPath();
          g.moveTo(22, 40);
          g.lineTo(38, 23);
          g.lineTo(38, 46);
          fill('#ff7981');
        } else if (type === 1) {
          oval(24, 32, 13, 29, light, 4, 0.27);
          oval(24, 31, 6, 21, '#ff548d', 0, 0.27);
        } else if (type === 2) {
          oval(7, 30, 7, 14, light, 3.5, 0.6);
        } else {
          oval(29, 36, 17, 17, light, 4);
          oval(29, 36, 10, 10, type === 3 ? cream : '#fe7eb2');
        }
        const k = side < 0 ? 0 : 3;
        if (arms[k + 1] > 74) oval(arms[k], arms[k + 1], 10, 16, light, 4, arms[k + 2]);
        g.restore();
      }
      oval(0, 94, 29, 23, body, 4);
      oval(0, 101, 18, 13, cream);
      // A softly squared head with a white rim and shaded chin.
      box(-46, 30, 92, 62, 29, fur, 4.5);
      box(-43, 33, 86, 53, 27, light);
      if (type === 2) {
        for (const side of [-1, 1]) oval(14 * side, 65, 22, 22, cream);
      }
      if (type === 0 || type === 5) {
        for (const side of [-1, 1]) {
          oval(39 * side, 59, 5, 2.5, dark);
          oval(39 * side, 68, 5, 2.5, dark);
        }
        for (const i of [-1, 0, 1]) oval(i * 10, 38, 3.4, i ? 5 : 8, dark);
      }
      oval(-22, 40, 8, 3, '#fffb', 0, -0.34);
      oval(-32, 46, 3, 2, '#fffb', 0, -0.55);
      if (type === 4 || type === 0) oval(0, 73, 16, 11, cream);
      for (const side of [-1, 1]) {
        const x = side * 17;
        oval(side * 27, 72, 8, 4, '#ff6686aa');
        g.strokeStyle = eye;
        g.lineWidth = 4;
        if (eyes === 'cross' || eyes === 'squeeze') {
          g.beginPath();
          g.moveTo(x + side * 5, 55);
          g.lineTo(x - side * 4, 61);
          g.lineTo(x + side * 5, 66);
          g.stroke();
        } else if (eyes === 'happy') {
          g.beginPath();
          g.arc(x, 64, 6, Math.PI * 1.08, Math.PI * 1.92);
          g.stroke();
        } else if (eyes === 'tears') {
          g.beginPath();
          g.arc(x, 57, 6, Math.PI * 0.1, Math.PI * 0.9);
          g.stroke();
          box(x - 4, 65, 8, 17, 4, '#7fe4ff', 1.5);
        } else {
          if (eyes === 'wide') oval(x, 60, 9.5, 11, '#fff', 2.5);
          oval(x + (eyes === 'sly' ? 2 : 0), 61, eyes === 'wide' ? 4.4 : 5.4, eyes === 'wide' ? 5.6 : 7.6, eye);
          oval(x - 1.3, 58, 2, 2.3, 'white');
          if (eyes === 'keen' || eyes === 'sly') {
            // Brows: down towards the nose for effort, flat for mischief.
            g.beginPath();
            g.moveTo(x + side * 9, eyes === 'keen' ? 49 : 54);
            g.lineTo(x - side * 7, 54);
            g.stroke();
          }
        }
      }
      g.strokeStyle = eye;
      g.lineWidth = 3;
      if (mouth === 'open') oval(0, 74, 6.5, 7.5, '#e44365', 3);
      else if (mouth === 'grit') {
        box(-10, 69, 20, 9, 4, '#fff', 3);
        g.beginPath();
        for (const x of [-4, 2]) {
          g.moveTo(x, 70);
          g.lineTo(x, 77);
        }
        g.lineWidth = 1.5;
        g.stroke();
      } else if (type === 2) oval(0, 71, 10, mouth === 'grin' ? 7 : 5, '#ffb917', 2);
      else if (mouth === 'grin') {
        g.beginPath();
        g.moveTo(-10, 69);
        g.quadraticCurveTo(0, 86, 10, 69);
        g.closePath();
        fill('#d8325c', 3);
      } else if (mouth === 'wave') {
        g.beginPath();
        g.moveTo(-9, 75);
        g.quadraticCurveTo(-5, 69, 0, 74);
        g.quadraticCurveTo(5, 79, 9, 73);
        g.stroke();
      } else if (mouth === 'smirk') {
        g.beginPath();
        g.moveTo(-6, 74);
        g.quadraticCurveTo(3, 79, 9, 69);
        g.stroke();
      } else {
        g.beginPath();
        g.moveTo(-8, 71);
        g.quadraticCurveTo(-5, 78, 0, 71);
        g.quadraticCurveTo(5, 78, 8, 71);
        g.stroke();
        if (type !== 3) oval(0, 69, 3.3, 2.4, eye);
      }
      if (mouth === 'wave') {
        g.beginPath();
        g.moveTo(40, 34);
        g.quadraticCurveTo(49, 46, 40, 48);
        g.quadraticCurveTo(32, 46, 40, 34);
        fill('#7fe4ff', 2);
      }
      box(-21, 91, 42, 8, 4, type % 2 ? '#7235d4' : '#f23260', 2.5);
      star(0, 99, 9, '#ffea40', 2.5);
      // Raised hands go in front of the head.
      for (const side of [-1, 1]) {
        const k = side < 0 ? 0 : 3;
        if (arms[k + 1] > 74) continue;
        g.save();
        g.scale(side, 1);
        oval(arms[k], arms[k + 1], 10, 16, light, 4, arms[k + 2]);
        g.restore();
      }
    });
  }

  const sprites = new Map();
  function dancer(id, pose = 'idle') {
    const key = (id % 18) + pose;
    if (!sprites.has(key)) sprites.set(key, animal(id, pose));
    return sprites.get(key);
  }

  function portrait(target, id) {
    target.width = target.height = 256;
    target.getContext('2d').drawImage(id == null ? chair : dancer(id), 0, 0);
  }

  let w, h, cx, cy, rx, ry, track, scale, shade;
  const disco = new Image();
  // The floor belongs under the track, so that both are drawn in one go.
  disco.onload = () => {
    if (!track) return;
    const g = track.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'destination-over';
    g.shadowBlur = 0;
    g.shadowColor = '#0000';
    g.globalAlpha = 1;
    g.drawImage(disco, 0, 0, track.width, track.height);
  };
  disco.src = 'disco.webp';
  const cam = { x: 0.5, y: 0.5, z: 1 };
  let fx = [],
    dim = 0,
    before = 0;
  const labels = new Map();
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    scale = Math.min(devicePixelRatio, 2, 1920 / Math.max(w, 1)) * Pace.quality;
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.scale(scale, scale);
    cx = w * 0.5;
    cy = h * 0.615;
    rx = w * 0.37;
    ry = h * 0.224;
    labels.clear();
    const g = surface(w, h, scale);
    const neon = g.createLinearGradient(cx - rx, cy, cx + rx, cy);
    neon.addColorStop(0, '#48faff');
    neon.addColorStop(0.5, '#c994ff');
    neon.addColorStop(1, '#ff56b6');
    g.shadowColor = '#7945ff';
    g.shadowBlur = 11;
    for (const k of [1.02, 1, 0.92]) {
      g.beginPath();
      g.ellipse(cx, cy, rx * k, ry * k, 0, 0, tau);
      g.strokeStyle = neon;
      g.globalAlpha = k === 1 ? 0.93 : 0.57;
      g.lineWidth = Math.max(1, w * (k === 1 ? 0.003 : 0.0015));
      if (k < 1) g.setLineDash([w * 0.011, w * 0.013]);
      g.stroke();
    }
    track = g.canvas;
    shade = null;
    if (disco.complete && disco.naturalWidth) disco.onload();
    // Looking for a font with notes takes a while, so it is done before the music starts.
    ctx.font = 'bold 21px sans-serif';
    ctx.measureText('♪♫');
  }

  function tag(p, size, short) {
    const key = [p.id, size, short, !!p.seat].join('.');
    if (labels.has(key)) return labels.get(key);
    const text = short ? String(p.id + 1) : p.label;
    const font = '800 ' + size + 'px -apple-system, "Apple SD Gothic Neo", sans-serif';
    ctx.font = font;
    const max = Math.min(w * 0.19, size * 6);
    const chars = Array.from(text.slice(0, 32));
    while (chars.length && ctx.measureText(chars.join('') + '…').width > max) chars.pop();
    const label = ctx.measureText(text).width <= max ? text : chars.join('') + '…';
    const width = Math.ceil(ctx.measureText(label).width + size * 1.25);
    const height = Math.ceil(size * 1.6);
    const g = surface(width, height, 2);
    g.fillStyle = '#100b28f5';
    g.lineWidth = Math.max(1, size * 0.1);
    g.strokeStyle = p.seat ? '#5cffe0' : colors[p.id % colors.length][0];
    g.beginPath();
    g.roundRect(1, 1, width - 2, height - 2, height * 0.32);
    g.fill();
    g.stroke();
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = p.seat ? '#69ffcd' : 'white';
    g.fillText(label, width / 2, height * 0.53);
    labels.set(key, g.canvas);
    return g.canvas;
  }

  function shadow(x, y, size, color) {
    ctx.beginPath();
    ctx.ellipse(x, y, size * 0.43, size * 0.1, 0, 0, tau);
    ctx.fillStyle = color;
    ctx.fill();
  }

  const puff = sprite((g, oval, box, gradient, star) => {
    oval(-29, 79, 22, 15, '#ffedf9');
    oval(-4, 65, 26, 24, '#fff');
    oval(27, 77, 25, 16, '#ebe1ff');
    star(39, 34, 16, '#ffda50', 3);
    oval(-44, 43, 7, 7, '#fff');
  });

  function drawFall(p, age, s) {
    const b = p.fall;
    const x = cx + b.x * rx,
      ground = cy + b.y * ry + s * 0.22;
    const air = b.z * Math.min(ry * 0.83, s * 1.75);
    const contact = b.hits ? Math.max(0, 1 - (age - b.landedAt) / 17) : 0;
    const squash = contact * contact * (b.hits === 1 ? 0.29 : 0.14);
    ctx.save();
    ctx.globalAlpha = Math.min(1, (Chairs.SETTLE_TICKS - age) / 22);
    shadow(x, ground, s * (1 - b.z * 0.65), '#09051b99');
    if (contact) {
      ctx.save();
      ctx.globalAlpha *= contact;
      const r = s * (0.65 - contact * 0.3);
      for (const side of [-1, 1]) {
        ctx.drawImage(puff, x + side * s * (0.92 - contact * 0.57) - r / 2, ground - r * 0.78, r, r);
      }
      ctx.restore();
    }
    // Compress along the floor normal, then rotate around the centre of mass.
    ctx.translate(x, ground - air);
    ctx.scale(1 + squash * 0.65, 1 - squash);
    ctx.translate(0, -s * 0.46);
    ctx.rotate(b.angle);
    ctx.drawImage(dancer(p.id, age > b.impact ? 'ko' : 'worry'), -s / 2, -s * 0.54, s, s);
    ctx.restore();
  }

  // ---------------------------------------------------------------- effects
  function react(e, game) {
    const p = e.id >= 0 ? game.players[e.id] : null;
    const add = (type, q, T, o = {}) => fx.push({ type, x: q.x, y: q.y, at: performance.now(), T: T * 1000, ...o });
    if (fx.length > 60) fx.shift();
    if (e.type === 'spill') for (const id of [e.id, e.on]) add('puff', game.players[id], 0.5);
    if (e.type === 'push') add('hit', p, 0.24, { side: p.face, big: e.long });
    else if (e.type === 'slip' || e.type === 'trip' || e.type === 'yank') add('puff', e.type === 'yank' ? game.players[e.on] : p, 0.45);
    else if (e.type === 'sit') add('ring', p, 0.35);
    else if (e.type === 'nudge') add('hit', game.players[e.on], 0.26, { side: 1 });
    else if (e.type === 'win') for (let i = 0; i < 70; i++) add('paper', { x: (i * 0.618) % 1, y: 0 }, 2.6, { i });
  }
  function effects(size, now, paper) {
    fx = fx.filter((e) => now - e.at < e.T);
    for (const e of fx) {
      if ((e.type === 'paper') !== paper) continue;
      const u = (now - e.at) / e.T,
        x = cx + e.x * rx,
        y = cy + e.y * ry;
      ctx.save();
      ctx.globalAlpha = 1 - u * u;
      if (e.type === 'hit') {
        const k = size * (e.big ? 0.62 : 0.5);
        ctx.translate(x, y - size * 0.25);
        ctx.fillStyle = '#fff6a0';
        ctx.strokeStyle = ink;
        ctx.lineWidth = size * 0.025;
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i * tau) / 16,
            d = k * (i % 2 ? 0.2 : 0.5) * (0.5 + u);
          ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (e.type === 'puff') {
        const k = size * 0.55 * (0.7 + 0.5 * u);
        for (const side of [-1, 1]) ctx.drawImage(puff, x + side * size * (0.25 + 0.5 * u) - k / 2, y - k * 0.55, k, k);
      } else if (e.type === 'ring') {
        ctx.strokeStyle = '#fffda2';
        ctx.lineWidth = size * 0.05;
        ctx.beginPath();
        ctx.ellipse(x, y - size * 0.1, size * (0.4 + 0.45 * u), size * (0.34 + 0.36 * u), 0, 0, tau);
        ctx.stroke();
      } else {
        const v = Math.max(0, u * 1.5 - (e.i % 9) * 0.05);
        ctx.fillStyle = ['#ffda45', '#fa4988', '#32fff1', '#ab8eff', '#fff'][e.i % 5];
        const q = w * 0.012;
        ctx.translate(e.x * w + Math.sin(v * 9 + e.i) * w * 0.02, v * h * 1.05 - q);
        ctx.rotate(v * 8 + e.i);
        ctx.fillRect(-q / 2, (-q / 2) * Math.cos(v * 20 + e.i), q, q * Math.cos(v * 20 + e.i));
      }
      ctx.restore();
    }
  }
  // Every new font size costs milliseconds, so text keeps one size and is scaled.
  function write(weight, family, size, x, y, paint) {
    ctx.save();
    ctx.font = weight + ' 21px ' + family;
    ctx.translate(x, y);
    ctx.scale(size / 21, size / 21);
    paint();
    ctx.restore();
  }
  function bang(text, x, y, size, color) {
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = ink;
    ctx.fillStyle = color;
    write('900', 'Anton, sans-serif', size * 0.42, x, y, () => {
      ctx.strokeText(text, 0, 0);
      ctx.fillText(text, 0, 0);
    });
    ctx.textAlign = 'start';
  }
  function dizzy(x, y, size, t) {
    for (let i = 0; i < 4; i++) {
      const a = t * 6 + (i * tau) / 4;
      ctx.fillStyle = i % 2 ? '#ffe45c' : '#fff';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * size * 0.36, y + Math.sin(a) * size * 0.1, size * 0.045, 0, tau);
      ctx.fill();
    }
  }

  // ---------------------------------------------------------------- camera
  function aim(game, size, dt) {
    let x = 0.5,
      y = 0.5,
      z = 1,
      rate = 3.5;
    const at = (p, k, zoom, up = 0.2) => {
      x = 0.5 + ((cx + p.x * rx) / w - 0.5) * k;
      y = 0.5 + ((cy + p.y * ry - size * up) / h - 0.5) * k;
      z = zoom;
    };
    const few = game.count <= 9,
      solo = game.seats.length === 1;
    if (!reduced.matches) {
      if (game.duel && (game.phase === 'rush' || game.phase === 'win')) {
        at(game.duel.seat, solo || game.phase === 'rush' ? 1 : 0.4, game.phase === 'win' ? (solo ? 1.9 : 1.15) : game.duel.edge ? 2.7 : game.duel.spill > 0 ? 1.95 : 2.3, game.phase === 'win' ? 0.55 : 0.4);
        rate = game.duel.edge ? 5 : 3;
      } else if (game.final && game.phase === 'dance') at({ x: 0, y: 0.25 }, 1, solo ? (game.hush ? 1.42 : 1.12 + 0.3 * (1 - game.tight)) : 1.08);
      else if (game.final && game.phase === 'rush') at({ x: 0, y: 0 }, 1, solo ? 1.55 : 1.15);
      else if (game.phase === 'rush' && few && game.fights.length) at(game.fights[0].seat, 0.75, 1.32);
      else if (game.phase === 'rush' && few) at({ x: 0, y: 0 }, 1, 1.1);
    }
    const k = dt > 0 ? 1 - Math.exp(-dt * rate) : 1;
    cam.x += (x - cam.x) * k;
    cam.y += (y - cam.y) * k;
    cam.z += (z - cam.z) * k;
    if (Math.abs(cam.z - z) < 0.0005) cam.z = z;
    const half = 0.5 / cam.z,
      hold = (v) => Math.max(half, Math.min(1 - half, v));
    return { x: hold(cam.x), y: hold(cam.y), z: cam.z };
  }

  function lights(game, now, music) {
    // Beams that sweep with the beat; they go out with the music.
    if (music <= 0.01) return;
    const beat = ((game.age / Chairs.HZ) * game.bpm) / 60;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const x = w * (0.1 + 0.16 * i),
        a = Math.sin(beat * 0.8 + i * 1.3) * 0.42,
        g = ctx.createLinearGradient(x, 0, x + Math.sin(a) * h, h);
      const c = ['255,70,170', '70,220,255', '255,215,70', '150,90,255', '80,255,190', '255,120,80'][i],
        level = (0.12 + 0.1 * Math.max(0, Math.cos(beat * Math.PI * 2 + i))) * music;
      g.addColorStop(0, `rgba(${c},${level})`);
      g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.012, 0);
      ctx.lineTo(x + w * 0.012, 0);
      ctx.lineTo(x + Math.sin(a) * h * 1.1 + w * 0.09, h);
      ctx.lineTo(x + Math.sin(a) * h * 1.1 - w * 0.09, h);
      ctx.fill();
    }
    ctx.restore();
  }

  const mix = (a, b, u) => a + (b - a) * u;
  // a: how far the clock is between two steps, so that slow motion glides.
  function draw(game, focusId, a = 1) {
    if (!w || !h) return;
    const now = performance.now(),
      dt = Math.min(0.1, (now - before) / 1000);
    before = now;
    const { count, phase, age, ticks } = game,
      time = ticks / Chairs.HZ,
      ready = phase === 'ready',
      dance = phase === 'dance',
      settling = phase === 'settle',
      win = phase === 'win' || phase === 'done',
      motion = !reduced.matches,
      hush = dance && game.hush > 0;
    const compact = count > Math.min(29, Math.max(10, Math.floor(ry / 6)));
    const size = Math.min(w * 0.153, h * 0.166) * Math.min(1, (7 / Math.max(count, 1)) ** 0.44) * (count > 22 ? 0.88 : 1);
    const chairSize = size * (count <= 8 ? 0.82 : 0.7);
    const beat = ((age / Chairs.HZ) * game.bpm) / 60;
    const shake = settling && motion ? Math.sin(age * 0.9) * Math.max(0, 1 - age / 21) * size * 0.04 : 0;
    const X = (p) => cx + mix(p.ox ?? p.x, p.x, a) * rx,
      Y = (p) => cy + mix(p.oy ?? p.y, p.y, a) * ry;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    const c = aim(game, size, dt);
    ctx.translate(w / 2, h / 2 + shake);
    ctx.scale(c.z, c.z);
    ctx.translate(-c.x * w, -c.y * h);
    // Without the camera the pictures of the full size are copied pixel by pixel.
    const still = c.z === 1;
    const copy = (image, y) => {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(image, 0, y);
      ctx.restore();
    };
    if (still) copy(track, Math.round(shake * scale));
    else ctx.drawImage(track, 0, 0, w, h);
    // House lights: up while the music plays, a single spot once it is quiet in the final.
    const want = ready ? 0 : hush ? 0.42 : game.final && !settling ? (dance ? 0.3 : win ? 0.32 : 0.62) : phase === 'rush' ? 0.16 : 0;
    dim += (want - dim) * Math.min(1, dt * 9);
    if (motion && dance && !hush) lights(game, now, 1);
    const focusSeat = game.duel?.seat || (game.seats.length === 1 && game.seats[0]) || { x: 0, y: 0 };
    if (dim > 0.02) {
      const fxX = cx + focusSeat.x * rx,
        fy = cy + focusSeat.y * ry,
        r = game.final ? size * 1.9 : w * 0.7;
      // Its strength is left to the canvas, so the picture lasts as long as the spot stays.
      const gloom = (g) => {
        const f = g.createRadialGradient(fxX, fy, r * 0.25, fxX, fy, r * 1.7);
        f.addColorStop(0, 'rgba(8,3,28,' + (game.final ? 0.04 : 0.48) + ')');
        f.addColorStop(1, 'rgb(8,3,28)');
        g.fillStyle = f;
        g.fillRect(-w, -h, 3 * w, 3 * h);
      };
      ctx.globalAlpha = dim * 1.25;
      if (still) {
        const key = [fxX, fy, r, game.final].join();
        if (shade?.key !== key) {
          const g = shade ? shade.g : surface(w, h, scale);
          g.clearRect(0, 0, w, h);
          gloom(g);
          shade = { key, g };
        }
        copy(shade.g.canvas, 0);
      } else gloom(ctx);
      ctx.globalAlpha = 1;
      if (game.final && !settling) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const beam = ctx.createLinearGradient(0, fy - h * 0.75, 0, fy);
        beam.addColorStop(0, 'rgba(255,240,190,' + dim * 0.34 + ')');
        beam.addColorStop(1, 'rgba(255,240,190,' + dim * 0.1 + ')');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(fxX - size * 0.2, fy - h * 0.8);
        ctx.lineTo(fxX + size * 0.2, fy - h * 0.8);
        ctx.lineTo(fxX + size * 1.25, fy + size * 0.1);
        ctx.ellipse(fxX, fy + size * 0.1, size * 1.25, size * 0.42, 0, 0, Math.PI);
        ctx.fill();
        ctx.restore();
      }
    }
    if (settling && motion && age < 24 && game.impacts) {
      ctx.save();
      const r = (Chairs.WAVE_SPEED * age) / Chairs.HZ;
      ctx.globalAlpha = 0.9 * (1 - age / 24);
      ctx.strokeStyle = '#fff19e';
      ctx.lineWidth = size * 0.052;
      for (const seat of game.impacts) {
        ctx.beginPath();
        ctx.ellipse(cx + seat.x * rx, cy + seat.y * ry, rx * r, ry * r, 0, 0, tau);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Chairs and people in one line, back to front.
    const things = game.seats.map((seat) => ({ seat, y: seat.y - 0.02 }));
    for (const p of game.players) {
      if (p.out && !(settling && p.out === game.round) && !(win && p.out === game.round)) continue;
      things.push({ p, y: (p.fall && settling ? p.fall.y : p.y) + (p.seat || p.state === 'push' ? 0.03 : 0) });
    }
    const front = (q) => q.p && q.p.id === focusId;
    things.sort((q, r) => !!front(q) - !!front(r) || q.y - r.y);
    const tags = [];
    for (const { seat, p } of things) {
      if (seat) {
        const x = cx + mix(seat.ox ?? seat.x, seat.x, a) * rx,
          y = cy + mix(seat.oy ?? seat.y, seat.y, a) * ry,
          s = chairSize * (game.final && !win && seat === focusSeat && motion ? 1.06 : 1);
        shadow(x, y + s * 0.34, s, '#090323a8');
        shadow(x, y + s * 0.29, s * 0.92, seat.fight ? '#ff5b93' : seat.owner ? '#23ffc6' : '#ffcc46');
        ctx.save();
        // The chair hops along under two people who are pushing.
        ctx.translate(x - (motion && seat.fight ? seat.fight.bal * s * 0.07 : 0), y + s * 0.3);
        ctx.rotate(motion ? seat.tilt || 0 : 0);
        ctx.drawImage(chair, -s / 2, -s * 0.94, s, s);
        ctx.restore();
        continue;
      }
      if (p.out && settling && motion) {
        drawFall(p, age, size);
        continue;
      }
      const focus = p.id === focusId && !p.out,
        rhythm = Math.sin(beat * tau + p.slot * 0.8),
        k = focus && compact ? 1.45 : 1;
      let x = X(p),
        y = Y(p),
        s = size * k,
        pose = 'idle',
        rot = 0,
        jump = 0,
        flip = p.face < 0 ? -1 : 1,
        squash = 0,
        extra = '';
      const seatDown = p.seat && !p.out;
      let bottom = y + s * 0.22;
      if (seatDown) {
        s = chairSize * 0.92 * k;
        const landed = motion ? Math.max(0, 1 - (time - p.satAt) * 3) : 0;
        bottom = y - 0.01 * s;
        pose = win ? 'cheer' : 'sit';
        squash = landed * 0.25;
        if (win && motion) {
          jump = Math.abs(Math.sin(now * 0.009 + p.slot)) * s * 0.2;
          rot = Math.sin(now * 0.006 + p.slot) * 0.09;
        }
        flip = 1;
      } else if (p.state === 'push') {
        const f = game.fights.find((o) => o.a === p || o.b === p);
        if (f) {
          const side = f.a === p ? -1 : 1,
            bal = f.bal + f.v * 0.05,
            losing = side < 0 ? bal : -bal;
          s = chairSize * 0.95 * k;
          // Hip against hip: both slide along with the balance, the weaker one hangs over the side.
          x += side * s * 0.27 - bal * s * 0.34;
          bottom = y + s * 0.02 + Math.max(0, losing - 0.3) * s * 0.24;
          rot = side * (0.1 + Math.max(0, losing) * 0.42) - (motion ? f.v * 0.05 : 0);
          pose = p.saved > 0 || losing > 0.62 ? 'wow' : losing < -0.45 ? 'sly' : 'push';
          flip = -side;
          if (motion) x += Math.sin(now * 0.05 + p.slot) * s * 0.012;
          if (p.saved > 0) extra = '!';
          if (f.spill > 0) {
            // Both on the floor; then a scramble back to the seat.
            const u = 1 - f.spill / Chairs.SPILL,
              out = u < 0.62 ? Math.min(1, u / 0.16) : 1 - (u - 0.62) / 0.38;
            x = X(p) + side * s * (0.27 + 0.62 * out);
            bottom = y + s * (0.02 + 0.26 * out);
            pose = u < 0.45 ? 'ko' : Math.sin(now * 0.03) > 0 ? 'runLeft' : 'runRight';
            rot = u < 0.45 ? side * 0.25 * (1 - out) : -side * 0.3;
            jump = u < 0.16 ? Math.sin((u / 0.16) * Math.PI) * s * 0.25 : u > 0.62 ? Math.sin(((u - 0.62) / 0.38) * Math.PI) * s * 0.3 : 0;
            extra = u < 0.45 ? 'stars' : '';
          }
        }
      } else if (dance || ready) {
        const moving = motion && !hush && p.state === 'dance';
        if (p.state === 'lunge') {
          pose = p.t < 0.34 ? 'runLeft' : 'wow';
          flip = p.target && p.target.x < p.x ? -1 : 1;
          rot = p.t < 0.34 ? 0.3 * flip : -0.12 * flip;
          if (p.t >= 0.34) extra = '!';
        } else if (p.state === 'down') {
          pose = 'ko';
          rot = 1.35 * Math.min(1, p.t / 0.2) * flip;
          bottom -= s * 0.1;
          extra = 'stars';
        } else if (p.state === 'reel') {
          pose = 'ko';
          rot = Math.sin(p.t * 22) * 0.3;
        } else if (hush) pose = 'worry';
        else {
          pose = ready ? (p.id % 2 ? 'left' : 'right') : rhythm > 0 ? 'left' : 'right';
          if (game.final) {
            pose = Math.sin(age * 0.02 + p.slot * 3) > 0.2 ? 'sly' : 'worry';
            flip = p.x > 0 ? -1 : 1;
          }
        }
        if (moving) {
          jump = Math.abs(rhythm) * s * 0.1;
          rot += rhythm * 0.14;
        }
        flip = p.state === 'dance' && !game.final ? 1 : flip;
      } else if (win) {
        pose = 'cry';
        squash = 0.1;
        bottom += s * 0.02;
      } else {
        const stride = Math.sin(time * 26 + p.slot);
        if (p.state === 'startle') {
          pose = 'wow';
          jump = motion ? Math.sin(Math.min(1, p.t / 0.22) * Math.PI) * s * 0.16 : 0;
          extra = '!';
        } else if (p.state === 'run') {
          pose = stride > 0 ? 'runLeft' : 'runRight';
          rot = 0.2 * flip + stride * 0.06;
          jump = motion ? Math.abs(stride) * s * 0.12 : 0;
        } else if (p.state === 'slide') {
          pose = 'wow';
          rot = 1.2 * flip;
          bottom -= s * 0.04;
        } else if (p.state === 'down') {
          pose = 'ko';
          const u = Math.min(1, p.t / 0.18);
          squash = 0.16;
          jump = motion ? Math.sin(u * Math.PI) * s * 0.2 : 0;
          rot = (1 - u) * 0.7 * -flip;
          extra = 'stars';
        } else pose = 'worry';
      }
      if (!seatDown && p.state !== 'push') shadow(x, bottom, s, '#08051aaa');
      if ((p.state === 'run' || p.state === 'slide') && phase === 'rush' && p.target && motion && count <= 20) {
        const angle = Math.atan2((p.target.y - p.y) * ry, (p.target.x - p.x) * rx),
          long = p.state === 'slide' ? 1.6 : 1;
        ctx.save();
        ctx.translate(x, y - s * (p.state === 'slide' ? -0.05 : 0.17));
        ctx.rotate(angle);
        ctx.lineCap = 'round';
        ctx.strokeStyle = p.state === 'slide' ? '#fff' : colors[p.id % colors.length][0];
        ctx.lineWidth = Math.max(2, s * 0.032);
        ctx.globalAlpha = 0.69;
        for (const i of [-1, 0, 1]) {
          ctx.beginPath();
          ctx.moveTo(-s * 0.3, s * 0.14 * i);
          ctx.lineTo(-s * (i === 0 ? 0.85 : 0.65) * long, s * 0.14 * i);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (focus) {
        ctx.beginPath();
        ctx.ellipse(x, bottom - s * 0.45, s * 0.65 + 4, s * 0.65 + 4, 0, 0, tau);
        ctx.fillStyle = '#ffdb3955';
        ctx.fill();
        ctx.strokeStyle = '#ffea54';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(x, bottom - jump);
      // Lying or leaning, everybody turns round the middle of the body.
      ctx.translate(0, -s * 0.4);
      ctx.rotate(motion ? rot : rot * 0.5);
      ctx.translate(0, s * 0.4);
      ctx.scale(flip * (1 + squash * 0.75), 1 - squash);
      ctx.drawImage(dancer(p.id, pose), -s / 2, -s, s, s);
      ctx.restore();
      if (dance && !hush && !game.final && count <= 15 && p.state === 'dance') {
        ctx.fillStyle = colors[p.id % colors.length][0];
        write('bold', 'sans-serif', Math.max(13, s * 0.27), x + s * 0.39, bottom - s * (0.82 + 0.11 * rhythm), () =>
          ctx.fillText(p.id % 2 ? '♪' : '♫', 0, 0),
        );
      }
      if (extra === '!' && count <= 24) bang('!', x + s * 0.34, bottom - s * 0.95 - jump, s, '#ff6b9a');
      else if (extra === 'stars' && motion) dizzy(x, bottom - s * (p.state === 'down' && dance ? 0.45 : 0.98), s, now / 1000);
      if (p.out && !win) continue;
      if (compact && !focus) continue;
      const short = count > 16 || (w < 650 && count > 9),
        image = tag(p, Math.max(focus ? 14 : 11, Math.round(Math.min(w * 0.035, size * 0.16))), short && !focus),
        tw = image.width / 2,
        th = image.height / 2;
      let tx = x - tw / 2,
        ty = (seatDown ? y + chairSize * 0.22 : y + s * 0.21) + 1;
      if (p.state === 'push') {
        const f = game.fights.find((o) => o.a === p || o.b === p);
        ty = y + chairSize * 0.24;
        if (f) tx = f.a === p ? cx + p.x * rx - tw - 2 : cx + p.x * rx + 2;
      }
      tags.push([image, Math.max(1, Math.min(w - tw - 1, tx)), ty, tw, th]);
    }
    effects(size, now, false);
    // Names on top of everybody.
    for (const t of tags) ctx.drawImage(...t);
    ctx.restore();
    effects(size, now, true);
  }
  // The state before a step.
  function keep(game) {
    for (const p of game.players) {
      p.ox = p.x;
      p.oy = p.y;
    }
    for (const s of game.seats) {
      s.ox = s.x;
      s.oy = s.y;
    }
  }
  function clear() {
    labels.clear();
    fx = [];
    dim = 0;
    Object.assign(cam, { x: 0.5, y: 0.5, z: 1 });
  }
  return { resize, draw, portrait, react, keep, clear };
})();
