// The view out of the window: the hall flies from planet to planet while numbers are called,
// falls towards a black hole when a card is one ball away, and sees a star explode at the end.
const Voyage = (() => {
  const canvas = document.getElementById('voyage'),
    c = canvas.getContext('2d'),
    reduced = matchMedia('(prefers-reduced-motion: reduce)'),
    TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let w = 0,
    h = 0,
    clock = 0,
    trip = 0.32,
    pull = 0,
    heat = 0,
    nova = 0;

  const stops = [
    { name: 'ring', sky: ['#0a0d36', '#2b1c80', '#10102e'], glow: '#7a4bff' },
    { name: 'candy', sky: ['#3a0b3f', '#8a1f6c', '#260a30'], glow: '#ff6fc0' },
    { name: 'ice', sky: ['#04233f', '#0f6a94', '#06203a'], glow: '#6ff0ff' },
    { name: 'jungle', sky: ['#04261f', '#127055', '#06231f'], glow: '#7dff9a' },
    { name: 'cheese', sky: ['#2c1a08', '#8f5c12', '#251408'], glow: '#ffd65c' },
    { name: 'lava', sky: ['#2a0710', '#8f2413', '#22060c'], glow: '#ff7a2a' },
  ];

  // ------------------------------------------------------------ planets
  const sprites = {};
  function halo(glow) {
    if (sprites[glow]) return sprites[glow];
    const image = document.createElement('canvas');
    image.width = image.height = 128;
    const g = image.getContext('2d'),
      f = g.createRadialGradient(64, 64, 19, 64, 64, 61);
    f.addColorStop(0, glow + '66');
    f.addColorStop(1, glow + '00');
    g.fillStyle = f;
    g.fillRect(0, 0, 128, 128);
    return (sprites[glow] = image);
  }
  function planet(name) {
    if (sprites[name]) return sprites[name];
    const image = document.createElement('canvas');
    image.width = image.height = 640;
    const g = image.getContext('2d');
    g.translate(320, 320);
    const R = 190;
    const disc = (x, y, r, fill) => {
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fillStyle = fill;
      g.fill();
    };
    const globe = (light, tone, dark) => {
      const f = g.createRadialGradient(-70, -80, 20, 0, 0, R);
      f.addColorStop(0, light);
      f.addColorStop(0.5, tone);
      f.addColorStop(1, dark);
      disc(0, 0, R, f);
    };
    const inside = (draw) => {
      g.save();
      g.beginPath();
      g.arc(0, 0, R, 0, TAU);
      g.clip();
      draw();
      const shade = g.createRadialGradient(-80, -90, 80, 0, 0, R * 1.08);
      shade.addColorStop(0.45, '#00000000');
      shade.addColorStop(1, '#05031acc');
      g.fillStyle = shade;
      g.fillRect(-R, -R, 2 * R, 2 * R);
      g.restore();
    };
    const ring = (front) => {
      g.save();
      g.rotate(-0.42);
      g.scale(1, 0.26);
      for (const [r, width, tint] of [
        [262, 26, '#ffb3ec'],
        [292, 12, '#a98bff'],
        [234, 10, '#fff0c8'],
      ]) {
        g.beginPath();
        g.arc(0, 0, r, front ? 0 : Math.PI, front ? Math.PI : TAU);
        g.lineWidth = width;
        g.strokeStyle = tint;
        g.stroke();
      }
      g.restore();
    };
    if (name === 'ring') {
      ring(false);
      globe('#ffc6f2', '#c257e0', '#5a24a8');
      inside(() => {
        for (const [y, tall, tint] of [
          [-120, 34, '#ffd9f655'],
          [-52, 22, '#7a2cc455'],
          [8, 44, '#ffd9f644'],
          [92, 26, '#7a2cc466'],
        ]) {
          g.fillStyle = tint;
          g.beginPath();
          g.ellipse(0, y, R * 1.1, tall, 0.06, 0, TAU);
          g.fill();
        }
      });
      ring(true);
    } else if (name === 'candy') {
      // A lollipop as big as a moon.
      g.fillStyle = '#fff4fb';
      g.save();
      g.rotate(0.5);
      g.fillRect(-13, 150, 26, 170);
      g.restore();
      globe('#fff', '#ff8fd0', '#d83c96');
      inside(() => {
        for (let i = 0; i < 8; i++) {
          g.beginPath();
          g.moveTo(0, 0);
          for (let k = 0; k <= 16; k++) {
            const a = (i * TAU) / 8 + k * 0.1,
              r = (k * R * 1.1) / 16;
            g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          for (let k = 16; k >= 0; k--) {
            const a = (i * TAU) / 8 + TAU / 16 + k * 0.1,
              r = (k * R * 1.1) / 16;
            g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          g.fillStyle = i % 2 ? '#ff4fa8' : '#ff9a3d';
          g.fill();
        }
      });
    } else if (name === 'ice') {
      globe('#f2ffff', '#7fdcf2', '#2478b8');
      inside(() => {
        g.fillStyle = '#ffffffcc';
        g.beginPath();
        g.moveTo(-200, -200);
        g.lineTo(200, -200);
        for (let i = 0; i <= 10; i++) g.lineTo(200 - i * 40, -96 + (i % 2 ? 30 : 0));
        g.fill();
        g.strokeStyle = '#ffffff99';
        g.lineWidth = 6;
        g.lineJoin = 'round';
        for (const line of [
          [-120, 10, -60, 40, -70, 90, -10, 120],
          [30, -20, 80, 20, 60, 70, 120, 100],
        ]) {
          g.beginPath();
          for (let i = 0; i < 8; i += 2) g.lineTo(line[i], line[i + 1]);
          g.stroke();
        }
      });
      g.fillStyle = '#c8f6ff';
      for (let i = 0; i < 7; i++) {
        const a = -0.4 + i * 0.32;
        g.save();
        g.rotate(a);
        g.beginPath();
        g.moveTo(-16, -R + 6);
        g.lineTo(0, -R - 44 - (i % 3) * 18);
        g.lineTo(16, -R + 6);
        g.fill();
        g.restore();
      }
    } else if (name === 'jungle') {
      // Palms on the horizon.
      for (const a of [-0.75, -0.2, 0.5, 1.05]) {
        g.save();
        g.rotate(a);
        g.strokeStyle = '#8a5a2c';
        g.lineWidth = 13;
        g.beginPath();
        g.moveTo(0, -R + 8);
        g.quadraticCurveTo(14, -R - 26, 4, -R - 58);
        g.stroke();
        g.fillStyle = '#39c46a';
        for (let i = 0; i < 5; i++) {
          g.save();
          g.translate(4, -R - 58);
          g.rotate(-1.5 + i * 0.75);
          g.beginPath();
          g.ellipse(0, -28, 11, 32, 0, 0, TAU);
          g.fill();
          g.restore();
        }
        g.restore();
      }
      globe('#c8fff0', '#2fb5a4', '#0b5a6c');
      inside(() => {
        g.fillStyle = '#4fd06a';
        for (const [x, y, rx, ry, a] of [
          [-90, -60, 88, 52, 0.4],
          [70, 30, 92, 66, -0.5],
          [-60, 120, 80, 36, 0.1],
          [100, -130, 60, 34, 0.3],
        ]) {
          g.beginPath();
          g.ellipse(x, y, rx, ry, a, 0, TAU);
          g.fill();
        }
      });
    } else if (name === 'cheese') {
      globe('#fffbd0', '#ffd23f', '#d48a14');
      inside(() => {
        for (const [x, y, r] of [
          [-90, -70, 38],
          [30, -110, 24],
          [90, -10, 46],
          [-40, 50, 32],
          [-120, 70, 22],
          [40, 120, 36],
          [-10, -20, 16],
        ]) {
          disc(x, y, r, '#c98212');
          disc(x + 4, y + 5, r * 0.86, '#a8630c');
        }
      });
      // A mouse has found it first.
      g.save();
      g.rotate(0.3);
      g.translate(0, -R - 22);
      disc(-24, -30, 17, '#c9cfe0');
      disc(24, -30, 17, '#c9cfe0');
      disc(-24, -30, 9, '#ffb3cd');
      disc(24, -30, 9, '#ffb3cd');
      disc(0, 0, 34, '#dfe4f2');
      disc(-12, -5, 5, '#1b1440');
      disc(12, -5, 5, '#1b1440');
      disc(0, 9, 6, '#ff7fa8');
      g.restore();
    } else {
      globe('#ffcf8a', '#c23a1a', '#4a0d12');
      inside(() => {
        g.lineJoin = 'round';
        for (const line of [
          [-190, -40, -110, -20, -80, -80, -10, -60, 30, -120, 110, -100],
          [-150, 90, -80, 60, -30, 100, 40, 40, 100, 70, 190, 20],
          [-10, -60, 10, 10, 40, 40],
        ])
          for (const [width, tint] of [
            [22, '#ff5a14'],
            [9, '#ffd35a'],
          ]) {
            g.beginPath();
            for (let i = 0; i < line.length; i += 2) g.lineTo(line[i], line[i + 1]);
            g.lineWidth = width;
            g.strokeStyle = tint;
            g.stroke();
          }
      });
    }
    return (sprites[name] = image);
  }

  // ------------------------------------------------------------ the picture
  const stars = Array.from({ length: 150 }, (_, i) => ({
    a: (i * 2.399) % TAU,
    d: ((i * 0.618) % 1) * 1.1 + 0.02,
    v: 0.5 + ((i * 7) % 10) / 10,
    tint: ['#ffffff', '#b8d8ff', '#ffd6f4'][i % 3],
  }));
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (const stop of stops) stop.sky = stop.sky.map(rgb);
  const dark = ['#050210', '#2a0a3c', '#05020f'].map(rgb),
    gold = ['#5a1e78', '#e07a2a', '#4a1560'].map(rgb);
  // A gradient from top to bottom in plain bars, one for every shade: much cheaper to fill.
  function backdrop(tones) {
    const { width, height } = canvas;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    for (const half of [0, 1]) {
      const from = tones[half],
        to = tones[half + 1],
        top = (half * height) / 2,
        n = Math.max(1, Math.ceil(2 * Math.max(...from.map((v, i) => Math.abs(v - to[i])))));
      for (let i = 0; i < n; i++) {
        const y = Math.round(top + (i * height) / 2 / n);
        c.fillStyle = 'rgb(' + mix(from, to, (i + 0.5) / n).map(Math.round) + ')';
        c.fillRect(0, y, width, Math.round(top + ((i + 1) * height) / 2 / n) - y);
      }
    }
    c.restore();
  }
  function resize() {
    const r = canvas.getBoundingClientRect(),
      dpr = Math.min(1.5, devicePixelRatio || 1) * Pace.quality;
    if (!r.width || !r.height) return;
    w = r.width;
    h = r.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  function draw() {
    if (!w) return;
    const at = Math.floor(trip) % stops.length,
      u = trip % 1,
      now = stops[at],
      next = stops[(at + 1) % stops.length],
      blend = clamp((u - 0.8) / 0.2, 0, 1),
      cx = w / 2,
      cy = h * (w > h ? 0.3 + 0.32 * pull : 0.24 + 0.16 * pull);
    backdrop(now.sky.map((tone, i) => mix(mix(mix(tone, next.sky[i], blend), dark[i], pull * (1 - nova)), gold[i], nova)));
    const span = Math.hypot(w, h) * 0.6;
    // Stars rush past, or are sucked in once the black hole has them.
    c.lineCap = 'round';
    for (const s of stars) {
      const out = (s.d + clock * 0.05 * s.v) % 1.1,
        d = pull > 0.5 ? 1.12 - out : out,
        a = s.a + (pull > 0.5 ? (1 - d) * 2.6 + clock * 0.2 : 0),
        x = cx + Math.cos(a) * d * span,
        y = cy + Math.sin(a) * d * span,
        tail = (0.012 + 0.05 * heat) * d;
      c.globalAlpha = clamp(d * 1.6, 0.15, 0.95);
      c.strokeStyle = s.tint;
      c.lineWidth = 0.8 + d * 1.8;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - Math.cos(a) * tail * span, y - Math.sin(a) * tail * span);
      c.stroke();
    }
    c.globalAlpha = 1;
    const small = Math.min(w, h * 1.2);
    if (pull < 0.98) {
      // Planets come up from the middle and slide away on alternating sides.
      const side = at % 2 ? -1 : 1,
        r = small * 0.045 * Math.exp(u * 3.1),
        x = cx + side * w * (0.12 + 0.52 * Math.pow(u, 1.4)),
        y = h * (0.12 + 0.34 * u * u),
        k = (r * 640) / 380;
      c.globalAlpha = (1 - pull) * clamp(u * 9, 0, 1) * clamp((1 - u) * 9, 0, 1);
      c.drawImage(halo(now.glow), x - r * 2, y - r * 2, r * 4, r * 4);
      c.save();
      c.translate(x, y);
      c.rotate(side * (0.25 - u * 0.5));
      c.drawImage(planet(now.name), -k / 2, -k / 2, k, k);
      c.restore();
      c.globalAlpha = 1;
    }
    if (pull > 0.02 && nova < 1) hole(cx, cy, small * (0.27 + 0.03 * Math.sin(clock * 5) * heat), pull * (1 - nova));
    if (nova > 0) burst(cx, cy, span);
  }
  function hole(x, y, r, alpha) {
    c.save();
    c.globalAlpha = alpha;
    c.translate(x, y);
    const f = c.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.6);
    f.addColorStop(0, heat > 0.8 ? '#ff5a3ab0' : '#b04bffa0');
    f.addColorStop(1, '#30105000');
    c.fillStyle = f;
    c.fillRect(-r * 2.6, -r * 2.6, r * 5.2, r * 5.2);
    c.rotate(-0.12);
    c.scale(1, 0.36);
    for (let i = 0; i < 26; i++) {
      const u = i / 26,
        d = r * (0.95 + u * 1.7),
        a = clock * (2.6 - u * 1.4) + i * 2.1;
      c.beginPath();
      c.arc(0, 0, d, a, a + 2.1 + (i % 3) * 0.5);
      c.lineWidth = r * 0.055 * (1.4 - u);
      c.strokeStyle = ['#ffe28a', '#ff8a3a', '#ff4fa0', '#a65cff'][Math.floor(u * 3.99)];
      c.globalAlpha = alpha * (0.85 - u * 0.6);
      c.stroke();
    }
    c.restore();
    c.save();
    c.globalAlpha = alpha;
    c.beginPath();
    c.arc(x, y, r * 0.72, 0, TAU);
    c.fillStyle = '#020008';
    c.fill();
    c.lineWidth = r * 0.05;
    c.strokeStyle = heat > 0.8 ? '#ffd0a0' : '#ffd9ff';
    c.stroke();
    c.restore();
  }
  function burst(x, y, span) {
    c.save();
    c.translate(x, y);
    c.rotate(clock * 0.16);
    for (let i = 0; i < 24; i++) {
      c.rotate(TAU / 24);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(span * 0.09, -span * 1.3);
      c.lineTo(-span * 0.09, -span * 1.3);
      c.fillStyle = i % 2 ? '#fff2a840' : '#ff8fd030';
      c.globalAlpha = nova;
      c.fill();
    }
    const r = span * (0.25 + 0.2 * nova);
    const f = c.createRadialGradient(0, 0, 0, 0, 0, r);
    f.addColorStop(0, '#fffbe0');
    f.addColorStop(0.3, '#ffd65caa');
    f.addColorStop(1, '#ff8a3a00');
    c.fillStyle = f;
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.restore();
    for (let i = 0; i < 3; i++) {
      const u = (clock * 0.5 + i / 3) % 1;
      c.globalAlpha = (1 - u) * 0.5 * nova;
      c.beginPath();
      c.arc(x, y, u * span, 0, TAU);
      c.lineWidth = 14 * (1 - u) + 2;
      c.strokeStyle = '#fff6c8';
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  // state: running, tense (a card is one ball away), hot (its first digit is out), won.
  function frame(dt, state) {
    const near = (from, to, speed) => from + (to - from) * Math.min(1, dt * speed);
    if (reduced.matches) {
      const key = [state.tense, state.won].join();
      if (key === frame.key) return;
      frame.key = key;
      pull = state.tense && !state.won ? 1 : 0;
      nova = state.won ? 1 : 0;
      return draw();
    }
    clock += dt * (1 + heat * 2.2);
    // The planets are painted one by one before the first ball.
    const blank = stops.find((stop) => !sprites[stop.name]);
    if (blank) planet(blank.name);
    if (state.running && !state.tense) trip += dt / 5.4;
    pull = near(pull, state.tense || state.won ? 1 : 0, 2.6);
    nova = near(nova, state.won ? 1 : 0, 3);
    heat = near(heat, state.hot ? 1 : state.tense ? 0.55 : state.running ? 0.35 : 0, 4);
    draw();
  }
  function reset() {
    trip = 0.32;
    pull = nova = heat = 0;
    frame.key = '';
    draw();
  }
  new ResizeObserver(resize).observe(canvas);
  Pace.watch(resize);
  return { frame, reset };
})();
