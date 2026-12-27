// Seven places along the course. Each one has its own sky, a landmark that sinks past
// the ships and something that moves. Nothing here touches the race.
const Scenery = (() => {
  const tau = 2 * Math.PI;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  // Where each place starts, as a share of the course. The line itself scrolls down the screen.
  const zones = [
    { id: 'launch', from: -1, edge: '#ffffff' },
    { id: 'belt', from: 0.158, edge: '#7dffd8' },
    { id: 'hole', from: 0.385, edge: '#ff8be8' },
    { id: 'war', from: 0.568, edge: '#ff8a4a' },
    { id: 'hyper', from: 0.742, edge: '#c9f6ff' },
    { id: 'ice', from: 0.852, edge: '#e6fbff' },
    { id: 'city', from: 0.952, edge: '#ffe08a' },
  ];
  zones.forEach((z, i) => (z.to = zones[i + 1]?.from ?? 1.06));

  function dice(seed) {
    let key = seed;
    return () => {
      key = (key + 0x6d2b79f5) | 0;
      let n = Math.imul(key ^ (key >>> 15), 1 | key);
      n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }
  // While this is a list, surfaces are painted later, one job at a time.
  let later = null;
  const dot = document.createElement('canvas').getContext('2d');
  function surface(w, h, scale, paint, solid = false) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const job = () => {
      const c = canvas.getContext('2d', { alpha: !solid });
      c.scale(scale, scale);
      c.lineJoin = c.lineCap = 'round';
      paint(c);
      // Browsers put the work off until the picture is used. Use it now.
      dot.drawImage(canvas, 0, 0, 1, 1);
    };
    if (later) later.push(job);
    else job();
    return canvas;
  }
  const backdrop = (w, h, scale, paint) => surface(w, h, scale, paint, true);
  // Soft colours look the same when painted at a quarter of the size.
  function soft(c, w, h, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(w / 4);
    canvas.height = Math.ceil(h / 4);
    const g = canvas.getContext('2d', { alpha: false });
    g.scale(canvas.width / w, canvas.height / h);
    paint(g);
    c.drawImage(canvas, 0, 0, w, h);
  }
  function fall(c, h, stops) {
    const g = c.createLinearGradient(0, 0, 0, h);
    stops.forEach(([t, color]) => g.addColorStop(t, color));
    return g;
  }
  function orb(c, x, y, r, stops, lx = -0.35, ly = -0.4) {
    const g = c.createRadialGradient(x + r * lx, y + r * ly, r * 0.05, x, y, r);
    stops.forEach(([t, color]) => g.addColorStop(t, color));
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
  }
  function mist(c, x, y, r, color, alpha) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    c.globalAlpha = alpha;
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.globalAlpha = 1;
  }
  function stars(c, w, h, n, roll, color = '#ffffff') {
    c.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const r = roll() < 0.12 ? 1.7 : 0.8;
      c.globalAlpha = 0.25 + roll() * 0.65;
      c.beginPath();
      c.arc(roll() * w, roll() * h, r, 0, tau);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  function path(c, points, fill, stroke, width) {
    c.beginPath();
    points.forEach(([x, y]) => c.lineTo(x, y));
    c.closePath();
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function cloud(c, x, y, s, light, shade) {
    for (const [fill, dy] of [[shade, s * 0.07], [light, 0]]) {
      c.fillStyle = fill;
      c.beginPath();
      for (const [a, b, r] of [[-0.42, 0.02, 0.17], [-0.2, -0.1, 0.24], [0.08, -0.14, 0.29], [0.33, -0.03, 0.21], [0.5, 0.05, 0.13]]) {
        c.moveTo(x + (a + r) * s, y + b * s + dy);
        c.arc(x + a * s, y + b * s + dy, r * s, 0, tau);
      }
      c.roundRect(x - s * 0.55, y - s * 0.02 + dy, s * 1.15, s * 0.19, s * 0.09);
      c.fill();
    }
  }

  // ------------------------------------------------------------ pictures, painted once per size
  const paint = {
    launch(w, h, k) {
      const tall = h * 2.5;
      const sky = backdrop(w, tall, k, (c) => {
        const roll = dice(7);
        c.fillStyle = fall(c, tall, [[0, '#071038'], [0.26, '#0c2a72'], [0.48, '#1d5cae'], [0.68, '#3f93cf'], [0.84, '#e58c86'], [0.94, '#ff9a5c'], [1, '#ffbf69']]);
        c.fillRect(0, 0, w, tall);
        stars(c, w, tall * 0.36, 130, roll);
        mist(c, w * 0.72, tall * 0.93, h * 0.75, '#fff0b0', 0.85);
        orb(c, w * 0.72, tall * 0.9, h * 0.085, [[0, '#fffbe2'], [0.8, '#ffe79a'], [1, '#ffd070']]);
        for (let i = 0; i < 15; i++) {
          const y = tall * (0.45 + (0.45 * i) / 15);
          cloud(c, roll() * w, y, h * (0.13 + roll() * 0.2), i > 8 ? '#ffd9c4' : '#cfe8fb', i > 8 ? '#e98d86' : '#8fbfe6');
        }
        // The spaceport the race leaves from.
        const g = tall - h * 0.2;
        c.fillStyle = '#7a4a78';
        c.beginPath();
        c.moveTo(0, tall);
        for (let i = 0; i <= 24; i++) c.lineTo((w * i) / 24, g - h * 0.035 * (1 + Math.sin(i * 0.9) + 0.5 * Math.sin(i * 2.3)));
        c.lineTo(w, tall);
        c.fill();
        for (const [x, s, flip] of [[0.07, 1, 1], [0.93, 1.1, -1], [0.27, 0.6, 1], [0.79, 0.62, -1]]) {
          const u = h * 0.0013 * s;
          c.save();
          c.translate(w * x, g + h * 0.04);
          c.scale(u * flip, u);
          c.strokeStyle = '#3d2350';
          c.lineWidth = 9;
          c.strokeRect(-26, -330, 52, 330);
          c.lineWidth = 5;
          c.beginPath();
          for (let i = 0; i < 6; i++) {
            c.moveTo(-26, -i * 55);
            c.lineTo(26, -55 - i * 55);
            c.moveTo(26, -i * 55);
            c.lineTo(-26, -55 - i * 55);
          }
          c.stroke();
          c.fillStyle = '#3d2350';
          c.fillRect(26, -300, 74, 13);
          c.fillRect(26, -190, 58, 13);
          c.fillRect(-7, -392, 14, 66);
          c.fillStyle = '#ff5a5a';
          c.beginPath();
          c.arc(0, -396, 11, 0, tau);
          c.fill();
          c.restore();
        }
        for (const [x, r, color] of [[0.17, 0.075, '#5b3568'], [0.62, 0.095, '#623a6e'], [0.45, 0.05, '#5b3568']]) {
          c.fillStyle = color;
          c.beginPath();
          c.arc(w * x, g + h * 0.05, h * r, Math.PI, 0);
          c.fill();
          c.fillStyle = '#ffd98a';
          for (let i = -2; i <= 2; i++) c.fillRect(w * x + i * h * r * 0.32 - 2, g + h * 0.02, 5, 5);
        }
        c.fillStyle = fall(c, tall, [[0, '#33204a'], [0.94, '#33204a'], [1, '#1b1130']]);
        c.fillRect(0, g + h * 0.045, w, h);
        for (let i = 0; i < 110; i++) {
          c.fillStyle = ['#ffd98a', '#ff8fb1', '#8fe6ff', '#ffffff'][i % 4];
          c.globalAlpha = 0.35 + roll() * 0.6;
          c.fillRect(roll() * w, g + h * (0.055 + roll() * 0.14), 3, 3);
        }
        c.globalAlpha = 1;
      });
      const near = surface(260, 130, 1.5, (c) => cloud(c, 128, 76, 210, '#ffffff', '#c3dcf2'));
      return { sky, tall, near };
    },
    belt(w, h, k) {
      const sky = backdrop(w, h, k, (c) => {
        const roll = dice(21);
        soft(c, w, h, (c) => {
          c.fillStyle = fall(c, h, [[0, '#04252e'], [0.4, '#0a4a4d'], [0.75, '#12695f'], [1, '#0a3d42']]);
          c.fillRect(0, 0, w, h);
          for (let i = 0; i < 11; i++) mist(c, roll() * w, roll() * h, h * (0.25 + roll() * 0.35), i % 3 ? '#23b48f' : '#d7e27a', 0.26);
        });
        stars(c, w, h, 90, roll, '#d8fff2');
        c.lineWidth = h * 0.012;
        for (let i = 0; i < 7; i++) {
          c.strokeStyle = i % 2 ? '#b8ffe014' : '#03161c30';
          c.lineWidth = h * (0.02 + roll() * 0.05);
          c.beginPath();
          c.ellipse(w * 0.5, h * 1.5, w * (0.7 + i * 0.12), h * (0.8 + i * 0.13), -0.24, Math.PI, 0);
          c.stroke();
        }
      });
      // A moon that was hit so hard that its core shows.
      const moon = surface(560, 560, k, (c) => {
        const roll = dice(5);
        mist(c, 280, 280, 260, '#ff8a3c', 0.45);
        orb(c, 280, 280, 150, [[0, '#ffc860'], [0.4, '#f0813a'], [0.8, '#a83a2a'], [1, '#7a2a2a00']], 0, 0);
        const cracks = [
          [[280, 290], [262, 250], [284, 222], [246, 184], [272, 150], [258, 118], [300, 84], [290, -20]],
          [[280, 290], [322, 268], [346, 288], [384, 252], [412, 282], [448, 262], [482, 300], [580, 290]],
          [[280, 290], [296, 336], [270, 366], [304, 404], [280, 440], [306, 470], [290, 580]],
          [[280, 290], [236, 302], [214, 280], [172, 316], [140, 294], [102, 326], [-20, 310]],
        ];
        const cuts = [
          [...cracks[0], [-20, -20], ...cracks[3].slice().reverse()],
          [...cracks[1], [580, -20], ...cracks[0].slice().reverse()],
          [...cracks[2], [580, 580], ...cracks[1].slice().reverse()],
          [...cracks[3], [-20, 580], ...cracks[2].slice().reverse()],
        ];
        [[-13, -10], [14, -11], [12, 13], [-12, 11]].forEach(([dx, dy], i) => {
          c.save();
          c.translate(dx, dy);
          c.beginPath();
          cuts[i].forEach(([x, y]) => c.lineTo(x, y));
          c.closePath();
          c.save();
          c.clip();
          orb(c, 280, 280, 196, [[0, '#d9f3d2'], [0.45, '#7fbfa2'], [0.8, '#3c7a74'], [1, '#1c4650']]);
          for (let j = 0; j < 15; j++) {
            const a = roll() * tau,
              d = Math.sqrt(roll()) * 175,
              r = 8 + roll() * 24;
            c.fillStyle = '#2b615f88';
            c.beginPath();
            c.arc(280 + Math.cos(a) * d, 280 + Math.sin(a) * d, r, 0, tau);
            c.fill();
            c.fillStyle = '#a8dcbd55';
            c.beginPath();
            c.arc(282 + Math.cos(a) * d, 284 + Math.sin(a) * d, r * 0.8, 0, tau);
            c.fill();
          }
          c.beginPath();
          c.arc(280, 280, 196, 0, tau);
          c.clip();
          c.strokeStyle = '#ffa04a';
          c.lineWidth = 5;
          c.beginPath();
          cuts[i].forEach(([x, y]) => c.lineTo(x, y));
          c.closePath();
          c.stroke();
          c.restore();
          c.restore();
        });
      });
      const rock = surface(90, 90, k, (c) => {
        path(c, [[10, 44], [20, 20], [44, 10], [70, 22], [82, 48], [66, 76], [36, 82], [16, 68]], '#06303a');
        path(c, [[16, 42], [24, 24], [44, 15], [62, 24], [40, 36]], '#1a6365');
      });
      return { sky, moon, rock };
    },
    hole(w, h, k) {
      const sky = backdrop(w, h, k, (c) => {
        const roll = dice(33);
        soft(c, w, h, (c) => {
          c.fillStyle = fall(c, h, [[0, '#12021f'], [0.5, '#2a0540'], [1, '#0c0118']]);
          c.fillRect(0, 0, w, h);
          for (let i = 0; i < 8; i++) mist(c, roll() * w, roll() * h, h * (0.2 + roll() * 0.3), i % 2 ? '#c4249a' : '#5a20d8', 0.28);
        });
        stars(c, w, h, 150, roll, '#ffd9f6');
      });
      const d = 900;
      const spiral = surface(d, d, k * 0.8, (c) => {
        const roll = dice(12);
        c.translate(d / 2, d / 2);
        mist(c, 0, 0, d / 2, '#ff4fc3', 0.5);
        for (let arm = 0; arm < 4; arm++)
          for (let i = 0; i < 260; i++) {
            const t = i / 260,
              a = (arm * tau) / 4 + t * 4.6 + (roll() - 0.5) * 0.5,
              r = 46 + t * (d / 2 - 90),
              size = 6 + (1 - Math.abs(t - 0.45)) * 24 * roll();
            c.globalAlpha = 0.2 * (1 - t) + 0.03;
            c.fillStyle = ['#ff5ec8', '#8b3cff', '#ff9bdf', '#5b2be0'][(arm + i) % 4];
            c.beginPath();
            c.ellipse(Math.cos(a) * r, Math.sin(a) * r, size * 3.4, size * 0.5, a + 1.8, 0, tau);
            c.fill();
          }
        c.globalAlpha = 1;
      });
      return { sky, spiral, d };
    },
    war(w, h, k) {
      const sky = backdrop(w, h, k, (c) => {
        const roll = dice(44);
        soft(c, w, h, (c) => {
          c.fillStyle = fall(c, h, [[0, '#23040c'], [0.45, '#5c0f16'], [0.8, '#8c2417'], [1, '#3c0a10']]);
          c.fillRect(0, 0, w, h);
          for (let i = 0; i < 15; i++) mist(c, roll() * w, roll() * h, h * (0.16 + roll() * 0.34), i % 3 ? '#1b0308' : '#ff6a2a', i % 3 ? 0.5 : 0.35);
        });
        stars(c, w, h, 45, roll, '#ffd7b0');
      });
      const planet = surface(520, 520, k, (c) => {
        const roll = dice(3);
        mist(c, 260, 260, 258, '#ff5a1f', 0.75);
        orb(c, 260, 260, 180, [[0, '#7a2a22'], [0.5, '#4a1218'], [1, '#1d060c']]);
        c.save();
        c.beginPath();
        c.arc(260, 260, 180, 0, tau);
        c.clip();
        for (const [color, width] of [['#d8431c', 6], ['#ffb84e', 2]]) {
          const again = dice(9);
          c.strokeStyle = color;
          c.lineWidth = width;
          for (let i = 0; i < 20; i++) {
            let x = 90 + again() * 340,
              y = 90 + again() * 340;
            c.beginPath();
            c.moveTo(x, y);
            for (let j = 0; j < 6; j++) c.lineTo((x += (again() - 0.5) * 62), (y += (again() - 0.5) * 62));
            c.stroke();
          }
        }
        for (let i = 0; i < 6; i++) mist(c, 110 + roll() * 300, 110 + roll() * 300, 34 + roll() * 30, '#ffcf6a', 0.85);
        c.restore();
      });
      // Battleships that lost.
      const wreck = surface(420, 170, k, (c) => {
        const ink = '#140308';
        path(c, [[6, 92], [60, 62], [150, 54], [176, 30], [204, 32], [206, 58], [226, 70], [212, 92], [232, 108], [208, 126], [60, 120]], '#3b1a22', ink, 5);
        path(c, [[250, 74], [270, 60], [330, 66], [346, 44], [364, 46], [366, 70], [412, 84], [404, 118], [262, 128], [274, 106], [254, 94]], '#331620', ink, 5);
        path(c, [[60, 62], [150, 54], [176, 30], [204, 32], [206, 46], [180, 46], [156, 68], [60, 74]], '#7a3a35');
        c.fillStyle = '#ffb65a';
        for (let i = 0; i < 9; i++) if (i % 4) c.fillRect(64 + i * 15, 88 + (i % 2) * 10, 7, 4);
        mist(c, 222, 88, 52, '#ff8a2a', 1);
        mist(c, 262, 98, 44, '#ffd36a', 0.9);
      });
      return { sky, planet, wreck };
    },
    hyper(w, h, k) {
      const sky = backdrop(w, h, k, (c) => {
        soft(c, w, h, (c) => {
          const g = c.createRadialGradient(w / 2, h * 0.1, 0, w / 2, h * 0.1, Math.hypot(w / 2, h));
          [[0, '#ffffff'], [0.06, '#b9f1ff'], [0.2, '#2fa8ff'], [0.48, '#1a3fd0'], [1, '#0a0f55']].forEach(([t, color]) => g.addColorStop(t, color));
          c.fillStyle = g;
          c.fillRect(0, 0, w, h);
        });
      });
      return { sky };
    },
    ice(w, h, k) {
      const sky = backdrop(w, h, k, (c) => {
        const roll = dice(66);
        c.fillStyle = fall(c, h, [[0, '#0b1f56'], [0.45, '#2a68b3'], [0.8, '#6db5dd'], [1, '#a5dcee']]);
        c.fillRect(0, 0, w, h);
        stars(c, w, h * 0.6, 110, roll);
        for (let j = 0; j < 3; j++) {
          const color = ['#7dffd0', '#9fb8ff', '#c7fff2'][j];
          for (let x = 0; x < w; x += 2) {
            const i = (45 * x) / w,
              y = h * (0.13 + j * 0.11) + Math.sin(i * 0.22 + j * 2) * h * 0.06,
              tall = h * (0.16 + 0.05 * Math.sin(i * 0.7 + j) + 0.02 * Math.sin(i * 3.1));
            const g = c.createLinearGradient(0, y - tall, 0, y);
            g.addColorStop(0, color + '00');
            g.addColorStop(1, color + '42');
            c.fillStyle = g;
            c.fillRect(x, y - tall, 2, tall);
          }
        }
      });
      const planet = surface(760, 520, k, (c) => {
        const ring = (from, to) => {
          c.save();
          c.translate(380, 260);
          c.rotate(-0.3);
          for (const [r, width, color] of [[350, 13, '#e9fbff'], [322, 26, '#a9d9f2'], [288, 15, '#ffffff'], [264, 9, '#8fc4ea']]) {
            c.strokeStyle = color + 'cc';
            c.lineWidth = width;
            c.beginPath();
            c.ellipse(0, 0, r, r * 0.27, 0, from, to);
            c.stroke();
          }
          c.restore();
        };
        ring(Math.PI, tau);
        orb(c, 380, 260, 190, [[0, '#ffffff'], [0.4, '#c5eefc'], [0.78, '#6fb4e4'], [1, '#2f69b4']]);
        c.save();
        c.beginPath();
        c.arc(380, 260, 190, 0, tau);
        c.clip();
        c.translate(380, 260);
        c.rotate(-0.3);
        for (const [y, t, color] of [[-120, 20, '#ffffff66'], [-64, 34, '#8ccbf066'], [6, 18, '#ffffff77'], [66, 40, '#5fa5dc55'], [130, 22, '#ffffff44']]) {
          c.fillStyle = color;
          c.beginPath();
          c.ellipse(0, y, 230, t, 0, 0, tau);
          c.fill();
        }
        c.restore();
        ring(0, Math.PI);
      });
      const crystal = surface(60, 90, k, (c) => {
        path(c, [[30, 4], [50, 30], [40, 84], [20, 84], [10, 30]], '#c9f3ffcc', '#ffffff', 2);
        path(c, [[30, 4], [30, 84], [20, 84], [10, 30]], '#ffffffaa');
        path(c, [[30, 4], [50, 30], [30, 38]], '#8fd4f7aa');
      });
      return { sky, planet, crystal };
    },
    city(w, h, k) {
      const sky = backdrop(w, h, k, (c) => {
        const roll = dice(77);
        c.fillStyle = fall(c, h, [[0, '#ffb45e'], [0.16, '#e0638a'], [0.42, '#6b2f92'], [0.75, '#24195f'], [1, '#110d38']]);
        c.fillRect(0, 0, w, h);
        mist(c, w / 2, 0, h * 0.6, '#fff1b5', 0.75);
        stars(c, w, h, 60, roll, '#ffe9c0');
        // The ring everybody lives on.
        for (const [r, width, color] of [[0.62, 0.05, '#3a1f63'], [0.62, 0.034, '#7a4a9e'], [0.5, 0.012, '#c987b8']]) {
          c.strokeStyle = color;
          c.lineWidth = h * width;
          c.beginPath();
          c.arc(w / 2, h * 0.02, h * r, 0, Math.PI);
          c.stroke();
        }
        c.fillStyle = '#ffe28c';
        for (let i = 0; i < 80; i++) {
          const a = (i / 80) * Math.PI;
          c.fillRect(w / 2 + Math.cos(a) * h * 0.62 - 1.5, h * 0.02 + Math.sin(a) * h * 0.62 - 1.5, 3.4, 3.4);
        }
      });
      // Towers grow out of both walls towards the lane in the middle.
      const tall = h * 1.7;
      const wall = surface(w * 0.3, tall, k, (c) => {
        const roll = dice(8);
        for (let layer = 0; layer < 2; layer++) {
          let y = 0;
          while (y < tall) {
            const t = h * (0.05 + roll() * 0.07),
              l = w * (layer ? 0.05 + roll() * 0.12 : 0.11 + roll() * 0.18);
            c.fillStyle = layer ? '#1c1244' : '#38246e';
            c.beginPath();
            c.roundRect(-20, y, l + 20, t - 4, 6);
            c.fill();
            c.fillStyle = layer ? '#ffd772' : '#ff9ac0';
            for (let a = 8; a < l - 8; a += 11) for (let b = 7; b < t - 12; b += 10) if (roll() < 0.42) c.fillRect(a, y + b, 5, 4);
            if (layer && roll() < 0.5) {
              c.fillStyle = ['#51f5ff', '#ff5fb0', '#8dff9a', '#ffd23f'][Math.floor(roll() * 4)];
              c.fillRect(l - 5, y + 3, 5, t - 10);
              mist(c, l, y + t / 2, t, c.fillStyle, 0.55);
            }
            y += t;
          }
        }
      });
      return { sky, wall, tall };
    },
  };

  // ------------------------------------------------------------ what moves. q runs from 0 to 1 through the place.
  const live = {
    launch(c, art, w, h, q, t) {
      const rise = clamp(q, 0, 1);
      c.drawImage(art.sky, 0, -(art.tall - h) * (1 - rise), w, art.tall);
      for (let i = 0; i < 7; i++) {
        const y = ((i * 0.37 + 0.1) % 1) * h * 2.6 - h * 2.4 + rise * h * 4.6,
          s = h * (0.34 + (i % 3) * 0.12);
        if (y < -s || y > h) continue;
        c.globalAlpha = 0.72;
        c.drawImage(art.near, ((i * 0.31 + 0.02) % 1) * (w + s) - s * 0.7, y, s, s / 2);
      }
      c.globalAlpha = 1;
    },
    belt(c, art, w, h, q, t) {
      c.drawImage(art.sky, 0, 0, w, h);
      const s = Math.max(w * 0.62, h * 0.72);
      c.save();
      c.translate(w * 0.77, h * (-0.12 + q * 1.05));
      c.rotate(-0.2 + q * 0.35);
      c.drawImage(art.moon, -s / 2, -s / 2, s, s);
      c.restore();
      for (let i = 0; i < 24; i++) {
        const near = 1 + (i % 4) * 0.7,
          d = 14 + (i % 4) * 11,
          y = ((i * 0.173 + q * near * 1.1) % 1) * (h + 120) - 60;
        c.save();
        c.translate(((i * 0.391) % 1) * w, y);
        c.rotate(i + t * 0.25 * (i % 2 ? 1 : -1));
        c.drawImage(art.rock, -d / 2, -d / 2, d, d);
        c.restore();
      }
    },
    hole(c, art, w, h, q, t, hole) {
      c.drawImage(art.sky, 0, 0, w, h);
      const s = Math.max(w, h) * 1.75,
        y = h * 0.5 + (hole.y - h * 0.5) * 0.55;
      c.save();
      c.translate(hole.x, y);
      c.rotate(t * 0.22);
      c.drawImage(art.spiral, -s / 2, -s / 2, s, s);
      c.restore();
      // Everything loose spirals in.
      c.lineWidth = 1.6;
      for (let i = 0; i < 60; i++) {
        const f = 1 - ((i * 0.618 + t * 0.19) % 1),
          r = f * s * 0.5,
          a = i * 2.4 - f * 3.2 + t * 0.2;
        c.globalAlpha = Math.min(1, f * 1.5) * 0.65;
        c.strokeStyle = i % 3 ? '#ffc4f2' : '#ffe3a8';
        c.beginPath();
        c.arc(hole.x, y, r, a, a + 0.05 + 0.16 * (1 - f));
        c.stroke();
      }
      c.globalAlpha = 1;
    },
    war(c, art, w, h, q, t) {
      c.drawImage(art.sky, 0, 0, w, h);
      const s = Math.max(w * 0.66, h * 0.74);
      c.drawImage(art.planet, w * 0.2 - s / 2, h * (-0.05 + q * 1.0) - s / 2, s, s);
      for (let i = 0; i < 5; i++) {
        const near = 0.8 + (i % 3) * 0.45,
          l = h * (0.24 + (i % 3) * 0.13),
          y = ((i * 0.29 + 0.1 + q * near) % 1.3) * h - h * 0.2;
        c.save();
        c.translate(w * ((i * 0.37 + 0.28) % 1), y);
        c.rotate(Math.sin(i * 5) * 0.5 + t * 0.02 * (i % 2 ? 1 : -1));
        c.drawImage(art.wreck, -l / 2, -l * 0.2, l, (l * 17) / 42);
        c.restore();
      }
      // A battle far away.
      for (let i = 0; i < 9; i++) {
        const beat = t * 0.9 + i * 0.37,
          n = Math.floor(beat),
          f = beat - n,
          roll = dice(n * 31 + i * 977);
        const x = roll() * w,
          y = roll() * h;
        if (i % 3 === 0) {
          if (f > 0.35) continue;
          c.strokeStyle = i % 2 ? '#7dffb0' : '#ff7a6a';
          c.globalAlpha = 0.6;
          c.lineWidth = 2;
          const a = roll() * tau,
            d = f * w * 1.3;
          c.beginPath();
          c.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
          c.lineTo(x + Math.cos(a) * (d + 70), y + Math.sin(a) * (d + 70));
          c.stroke();
        } else if (f < 0.5) mist(c, x, y, h * (0.03 + f * 0.13), i % 2 ? '#ffd08a' : '#ff8a4a', 0.9 * (1 - f * 2));
      }
      c.globalAlpha = 1;
    },
    hyper(c, art, w, h, q, t) {
      c.drawImage(art.sky, 0, 0, w, h);
      const cx = w / 2,
        cy = h * 0.1,
        far = Math.hypot(w / 2, h);
      c.save();
      c.lineCap = 'round';
      for (let i = 0; i < 110; i++) {
        const f = (i * 0.618 + t * (0.8 + (i % 5) * 0.16)) % 1,
          r = f * f * far,
          l = 8 + f * far * 0.26,
          a = i * 2.399;
        c.globalAlpha = Math.min(1, f * 2.2) * 0.8;
        c.strokeStyle = ['#ffffff', '#9fe9ff', '#c7b8ff', '#ffffff', '#6fd0ff'][i % 5];
        c.lineWidth = 0.8 + f * 3.4;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        c.lineTo(cx + Math.cos(a) * (r + l), cy + Math.sin(a) * (r + l));
        c.stroke();
      }
      for (let i = 0; i < 5; i++) {
        const f = (i / 5 + t * 0.55) % 1;
        c.globalAlpha = 0.45 * (1 - f);
        c.strokeStyle = '#d7f7ff';
        c.lineWidth = 2 + f * 14;
        c.beginPath();
        c.arc(cx, cy, f * f * far, 0, tau);
        c.stroke();
      }
      c.restore();
    },
    ice(c, art, w, h, q, t) {
      c.drawImage(art.sky, 0, 0, w, h);
      const s = Math.max(w * 0.95, h * 0.95);
      c.drawImage(art.planet, w * 0.74 - s / 2, h * (0.02 + q * 0.72) - s * 0.34, s, (s * 52) / 76);
      for (let i = 0; i < 22; i++) {
        const near = 0.5 + (i % 4) * 0.32,
          d = 9 + (i % 4) * 8,
          y = ((i * 0.217 + q * near) % 1) * (h + 100) - 50;
        c.save();
        c.translate(((i * 0.457) % 1) * w + Math.sin(t * 0.5 + i) * 8, y);
        c.rotate(i * 1.7 + t * 0.12);
        c.globalAlpha = 0.45 + 0.45 * Math.sin(t * 1.6 + i * 2) ** 2;
        c.drawImage(art.crystal, -d / 2, -d * 0.75, d, d * 1.5);
        c.restore();
      }
    },
    city(c, art, w, h, q, t) {
      c.drawImage(art.sky, 0, 0, w, h);
      // Searchlights welcome the first ship.
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const x = w * [0.1, 0.36, 0.64, 0.9][i],
          a = Math.sin(t * 0.8 + i * 1.7) * 0.4;
        c.save();
        c.translate(x, h * 1.04);
        c.rotate(a);
        c.fillStyle = fall(c, -h, [[0, '#ffe9a838'], [1, '#ffe9a800']]);
        path(c, [[-6, 0], [6, 0], [h * 0.12, -h], [-h * 0.12, -h]], c.fillStyle);
        c.restore();
      }
      c.restore();
      const y = -(art.tall - h) * (1 - clamp(q, 0, 1)),
        ww = w * 0.3;
      c.drawImage(art.wall, 0, y, ww, art.tall);
      c.save();
      c.translate(w, 0);
      c.scale(-1, 1);
      c.drawImage(art.wall, 0, y, ww, art.tall);
      c.restore();
      for (let i = 0; i < 26; i++) {
        const f = (i * 0.618 + t * (0.05 + (i % 3) * 0.03)) % 1,
          way = i % 2 ? f : 1 - f;
        c.fillStyle = i % 2 ? '#ffe9a0' : '#ff7fa8';
        c.fillRect(way * w, h * (0.12 + ((i * 0.37) % 0.8)), 6, 2.6);
      }
    },
  };

  function create(canvas) {
    const x = canvas.getContext('2d', { alpha: false }),
      art = new Map(),
      jobs = [];
    let w = 0,
      h = 0,
      k = 1;
    function resize() {
      const nw = canvas.clientWidth,
        nh = canvas.clientHeight;
      const size = Math.min(devicePixelRatio || 1, 1.5, 1700 / Math.max(nw, nh)) * Pace.quality;
      if (nw === w && nh === h && size === k) return;
      w = nw;
      h = nh;
      if (!w || !h) return;
      k = size;
      canvas.width = Math.round(w * k);
      canvas.height = Math.round(h * k);
      art.clear();
      jobs.length = 0;
    }
    const prepare = (i) => {
      const { id } = zones[i];
      if (art.has(id)) return;
      later = jobs;
      art.set(id, paint[id](w, h, k));
      later = null;
    };
    const get = (i) => {
      prepare(i);
      while (jobs.length) jobs.shift()();
      return art.get(zones[i].id);
    };
    // py turns a place on the course into a height on this canvas.
    function draw(py, time, hole) {
      if (!w || !h) return;
      // Slightly off k, so that pictures of the full size are copied pixel by pixel.
      x.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      const zero = py(0),
        perScreen = h / (zero - py(1)), // share of the course one screen covers
        middle = ((zero - h / 2) / h) * perScreen;
      let shown = 0;
      zones.forEach((z, i) => {
        const snap = (y) => (Math.round((y * canvas.height) / h) * h) / canvas.height,
          top = i === zones.length - 1 ? -1 : snap(py(z.to)),
          bottom = i ? snap(py(z.from)) : h + 1;
        if (top >= h || bottom <= 0) return;
        shown = i;
        const from = i ? z.from : 0;
        x.save();
        x.beginPath();
        x.rect(0, Math.max(0, top), w, Math.min(h, bottom) - Math.max(0, top));
        x.clip();
        live[z.id](x, get(i), w, h, clamp((middle - from) / (z.to - from), -0.4, 1.4), time, hole);
        x.restore();
      });
      // The border is a sheet of light everybody dives through.
      zones.forEach((z, i) => {
        const y = i ? py(z.from) : -99;
        if (y < -70 || y > h + 70) return;
        const g = x.createLinearGradient(0, y - 60, 0, y + 60);
        g.addColorStop(0, z.edge + '00');
        g.addColorStop(0.5, z.edge + 'e0');
        g.addColorStop(1, z.edge + '00');
        x.fillStyle = g;
        x.fillRect(0, y - 60, w, 120);
        x.fillStyle = '#ffffff';
        x.fillRect(0, y - 1.5, w, 3);
      });
      // Have the next place ready before it comes into sight, and forget the ones behind.
      if (shown + 1 < zones.length) prepare(shown + 1);
      jobs.shift()?.();
      for (const id of art.keys()) if (zones.findIndex((z) => z.id === id) < shown - 1) art.delete(id);
    }
    return { resize, draw };
  }
  return { create, zones, paint, live };
})();
