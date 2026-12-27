// The five places the table can turn into: painted boards, surroundings, spectators and
// colours. Pins, bumpers and rails stay where they are, so the match never notices.
const Brush = (() => {
  const TAU = Math.PI * 2;
  function sheet(sw, sh) {
    const image = document.createElement('canvas');
    image.width = sw;
    image.height = sh;
    return image;
  }
  function fade(g, ...colors) {
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function dot(g, x, y, r, fill, stroke, width = 2) {
    g.beginPath();
    g.arc(x, y, Math.max(0, r), 0, TAU);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = width;
      g.stroke();
    }
  }
  function star(g, x, y, r, fill, turn = 0) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = turn - Math.PI / 2 + (i * Math.PI) / 5,
        d = i % 2 ? r * 0.46 : r;
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  }
  function glow(g, x, y, r, color, alpha = 1) {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, color);
    f.addColorStop(1, color.slice(0, 7) + '00');
    const before = g.globalAlpha;
    g.globalAlpha = before * alpha;
    g.fillStyle = f;
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.globalAlpha = before;
  }
  // The same light from a small image: far cheaper where it is needed in every frame.
  const halos = new Map();
  function halo(g, x, y, r, color, alpha = 1) {
    let image = halos.get(color);
    if (!image) {
      halos.set(color, (image = sheet(128, 128)));
      glow(image.getContext('2d'), 64, 64, 64, color);
    }
    const before = g.globalAlpha;
    g.globalAlpha = before * alpha;
    g.drawImage(image, x - r, y - r, r * 2, r * 2);
    g.globalAlpha = before;
  }
  function path(g, points) {
    g.beginPath();
    for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  }
  function gear(g, x, y, r, teeth, turn, fill, hole) {
    g.beginPath();
    for (let i = 0; i < teeth * 4; i++) {
      const a = turn + ((i - 0.5) * TAU) / (teeth * 4),
        d = i % 4 < 2 ? r : r * 0.82;
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    g.closePath();
    if (hole) {
      g.moveTo(x + r * hole, y);
      g.arc(x, y, r * hole, 0, TAU, true);
    }
    g.fillStyle = fill;
    g.fill();
  }
  return { TAU, sheet, fade, dot, star, glow, halo, path, gear };
})();

const Worlds = (() => {
  const { W, H, CX, SIDE, FUNNEL, pegs } = Pinball;
  const { TAU, sheet, fade, dot, star, glow, halo, path, gear } = Brush;
  const K = innerWidth < 600 ? 1.5 : 2;
  const chance = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const skins = {
    night: {
      sky: ['#1c1250', '#1a1b5c', '#241a63', '#351355', '#1a0830'],
      room: ['#0b0728', '#1a0f45', '#2a1257', '#12062b'],
      side: ['#0fa8d8', '#e2259b'],
      heart: '#7a4bff',
      rays: ['#ffffff08', '#0000001c'],
      ring: ['#ffd36a55', '#7ce9ff55', '#ff83d844'],
      rail: ['#12c9e8', '#f0329f'],
      wall: ['#5fe9ff', '#ff7fd0'],
      pin: ['#1cb4d6', '#d93a9c'],
      caps: [
        ['#a3f1ff', '#2fa6e0', '#1b3f9e'],
        ['#ff9bd2', '#d92f86', '#7a1156'],
        ['#ffa0cf', '#ea3d8d', '#8a1454'],
      ],
      words: ['PIN', 'BALL'],
      hill: ['#21104a', '#2d1763'],
      guests: ['bat', 'ghost'],
    },
    carnival: {
      sky: ['#8f1738', '#b72f45', '#d0592f', '#9c2350', '#45102f'],
      room: ['#2b0a24', '#571433', '#8a2a35', '#2c0a22'],
      side: ['#ffb12e', '#ff4f7a'],
      heart: '#ffce55',
      rays: ['#fff0c42e', '#6a0c2a4a'],
      ring: ['#fff2b0aa', '#ffd36a88', '#ffffff55'],
      rail: ['#ffb12e', '#ff3f6e'],
      wall: ['#ffe28a', '#ff9fb4'],
      pin: ['#ffd23f', '#ffffff'],
      caps: [
        ['#fff6c9', '#ffc22e', '#c9601a'],
        ['#ffffff', '#ff5a5a', '#a11237'],
        ['#fff6c9', '#ffc22e', '#c9601a'],
      ],
      words: ['×2', '×2'],
      hill: ['#4a1230', '#66193a'],
      guests: ['lion', 'popcorn'],
    },
    factory: {
      sky: ['#20303f', '#2c4858', '#33565e', '#263a47', '#111b24'],
      room: ['#0d151d', '#1a2a36', '#2c3e44', '#0c141b'],
      side: ['#ff9a2e', '#49c6d8'],
      heart: '#8fd3dc',
      rays: ['#ffffff05', '#00000016'],
      ring: ['#ffb34a77', '#a9dbe255', '#ffb34a44'],
      rail: ['#ff8f1f', '#ffd23f'],
      wall: ['#ffb34a', '#ffe28a'],
      pin: ['#9fb6c2', '#ff9a2e'],
      caps: [
        ['#f4fafc', '#9db4c0', '#3e5361'],
        ['#ffe0a0', '#ff8f1f', '#8a3b0c'],
        ['#f4fafc', '#9db4c0', '#3e5361'],
      ],
      words: ['STEEL', 'BALL'],
      hill: ['#1b2a35', '#263b47'],
      guests: ['robot', 'barrel'],
    },
    volcano: {
      sky: ['#250a14', '#4c1018', '#7d2113', '#541018', '#1f060e'],
      room: ['#12040a', '#33080f', '#6a1a0e', '#170509'],
      side: ['#ff5a1f', '#ff2a3f'],
      heart: '#ff7a2a',
      rays: ['#ffb04a10', '#00000026'],
      ring: ['#ff8a3a88', '#ffcf6a44', '#ff4a2a55'],
      rail: ['#ff4a1a', '#ffa51f'],
      wall: ['#ff8a3a', '#ffcf6a'],
      pin: ['#ff6a2a', '#ffb02e'],
      caps: [
        ['#ffd9a0', '#e2521c', '#58120d'],
        ['#fff2a8', '#ff8a1f', '#a5210c'],
        ['#ffd9a0', '#e2521c', '#58120d'],
      ],
      words: ['TILT', 'TILT'],
      hill: ['#2c0a10', '#431015'],
      guests: ['dragon', 'golem'],
    },
    sea: {
      sky: ['#1ca0b4', '#1180a6', '#0d5c92', '#0a3d72', '#05203f'],
      room: ['#063a55', '#07507a', '#0a3868', '#041a35'],
      side: ['#39ffd0', '#58a8ff'],
      heart: '#8ff5ff',
      rays: ['#ffffff12', '#00204012'],
      ring: ['#c8fff277', '#8ff5ff66', '#ffffff44'],
      rail: ['#1fe0ac', '#3f9dff'],
      wall: ['#8fffe0', '#a8d8ff'],
      pin: ['#ff8a6a', '#ffd6e6'],
      caps: [
        ['#fff0e0', '#ff9a6a', '#b04a3a'],
        ['#ffffff', '#ffb3d4', '#a8477f'],
        ['#fff0e0', '#ff9a6a', '#b04a3a'],
      ],
      words: ['UP', 'UP'],
      hill: ['#06385c', '#0a4a70'],
      guests: ['octopus', 'crab'],
    },
  };

  // ------------------------------------------------------------ prints on the boards
  const prints = {
    night(g, rand) {
      for (let i = 0; i < 110; i++) dot(g, 40 + rand() * (W - 80), 20 + rand() * 640, 0.6 + rand() * 1.5, ['#fff', '#9fe8ff', '#ffc4ef'][i % 3] + '88');
      dot(g, 668, 92, 34, '#ffdf9a');
      dot(g, 682, 83, 30, '#1c1250');
      cloud(g, 130, 92, 1, '#3a2b85');
      cloud(g, 172, 106, 0.7, '#4a37a0');
      cloud(g, 702, 130, 0.8, '#5a2a80');
    },
    carnival(g) {
      // The top of the tent with bunting under it.
      for (let i = 0; i < 16; i++) {
        const x = 20 + i * 49;
        g.fillStyle = i % 2 ? '#fff1cf' : '#e0304f';
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + 49, 0);
        g.lineTo(x + 49, 40);
        g.arc(x + 24.5, 40, 24.5, 0, Math.PI);
        g.closePath();
        g.fill();
      }
      g.fillStyle = '#00000022';
      g.fillRect(0, 0, W, 12);
      for (const s of [-1, 1]) {
        g.strokeStyle = '#ffe9b8aa';
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(CX + s * 90, 120);
        g.quadraticCurveTo(CX + s * 220, 210, CX + s * 385, 130);
        g.stroke();
        for (let i = 0; i < 7; i++) {
          const u = (i + 0.5) / 7,
            x = CX + s * ((1 - u) ** 2 * 90 + 2 * u * (1 - u) * 220 + u * u * 385),
            y = (1 - u) ** 2 * 120 + 2 * u * (1 - u) * 210 + u * u * 130;
          path(g, [x - 13, y - 1, x + 13, y - 1, x, y + 25]);
          g.closePath();
          g.fillStyle = ['#ffd23f', '#49d6e8', '#ffffff', '#7ddc6a'][i % 4];
          g.fill();
        }
        // Balloons on strings.
        for (const [dx, y, tint] of [
          [322, 285, '#ffd23f'],
          [292, 312, '#49d6e8'],
          [346, 322, '#ffffff'],
        ]) {
          const x = CX + s * dx;
          g.strokeStyle = '#ffffff66';
          g.lineWidth = 1.5;
          path(g, [x, y + 24, CX + s * 318, 412]);
          g.stroke();
          g.beginPath();
          g.ellipse(x, y, 19, 23, 0, 0, TAU);
          g.fillStyle = tint;
          g.globalAlpha = 0.8;
          g.fill();
          g.globalAlpha = 1;
          dot(g, x - 6, y - 8, 4.5, '#ffffffaa');
        }
      }
      // Wheel round the bumpers.
      g.save();
      g.translate(CX, 350);
      for (let i = 0; i < 12; i++) {
        g.rotate(TAU / 12);
        g.strokeStyle = '#ffe9b855';
        g.lineWidth = 4;
        path(g, [0, 60, 0, 200]);
        g.stroke();
        g.fillStyle = ['#ffd23f55', '#49d6e855', '#ffffff44'][i % 3];
        g.beginPath();
        g.roundRect(-16, 192, 32, 24, [4, 4, 12, 12]);
        g.fill();
      }
      g.restore();
    },
    factory(g) {
      // Riveted plates, pipes and warning stripes.
      g.strokeStyle = '#0c151c88';
      g.lineWidth = 4;
      for (const y of [150, 330, 510]) {
        path(g, [0, y, W, y]);
        g.stroke();
      }
      for (const x of [150, CX, 670]) {
        path(g, [x, 0, x, FUNNEL]);
        g.stroke();
      }
      for (const y of [150, 330, 510]) for (let x = 48; x < W - 30; x += 34) dot(g, x, y - 11, 2.4, '#c8dde455');
      gear(g, 205, 250, 122, 14, 0.1, '#ffffff10', 0.45);
      gear(g, 640, 268, 104, 12, 0.3, '#ffffff10', 0.45);
      gear(g, CX, 470, 128, 15, 0, '#ffb34a14', 0.5);
      for (const [y, tint, at] of [
        [70, '#4d6a78', 0],
        [104, '#a35a22', 1],
      ]) {
        for (const [a, b] of [
          [30, 300],
          [520, 790],
        ]) {
          g.fillStyle = fade(g.createLinearGradient(0, y - 12, 0, y + 12), '#d9e8ee', tint, '#16222b');
          g.fillRect(a, y - 11, b - a, 22);
          g.fillStyle = tint;
          for (const x of [a + 50 + at * 40, b - 70 - at * 30]) {
            g.fillRect(x, y - 16, 18, 32);
            g.strokeStyle = '#0d161d';
            g.lineWidth = 2;
            g.strokeRect(x, y - 16, 18, 32);
          }
        }
      }
      for (const s of [0, 1]) {
        g.save();
        g.beginPath();
        g.rect(s ? 500 : 110, 604, 210, 20);
        g.clip();
        g.fillStyle = '#ffc22e';
        g.fillRect(100, 604, 640, 20);
        g.fillStyle = '#14191d';
        for (let x = 80; x < 740; x += 36) {
          path(g, [x, 624, x + 18, 624, x + 38, 604, x + 20, 604]);
          g.closePath();
          g.fill();
        }
        g.restore();
      }
    },
    volcano(g, rand) {
      // A mountain that has had enough, and cracks full of lava.
      glow(g, CX, 170, 260, '#ff8a2a', 0.8);
      g.fillStyle = fade(g.createLinearGradient(0, 130, 0, 900), '#5a1a14', '#3c111b', '#2a0c16', '#1f060e');
      path(g, [CX - 62, 152, CX - 40, 162, CX - 12, 150, CX + 18, 163, CX + 60, 150, CX + 150, 330, CX + 235, 430, CX + 390, 640, CX + 420, 900, CX - 420, 900, CX - 390, 640, CX - 240, 440, CX - 150, 320]);
      g.closePath();
      g.fill();
      const lava = (points, width) => {
        g.lineCap = 'round';
        g.lineJoin = 'round';
        for (const [w, tint] of [
          [width + 9, '#7a1a08'],
          [width, '#ff5a14'],
          [width * 0.5, '#ffc44a'],
        ]) {
          g.lineWidth = w;
          g.strokeStyle = tint;
          path(g, points);
          g.stroke();
        }
      };
      lava([CX - 20, 158, CX - 48, 240, CX - 26, 300, CX - 92, 420, CX - 70, 480, CX - 120, 590], 15);
      lava([CX + 24, 160, CX + 40, 260, CX + 98, 330, CX + 84, 420, CX + 160, 520], 11);
      lava([CX - 26, 300, CX + 6, 380, CX - 8, 450], 7);
      dot(g, CX, 152, 0, null);
      g.beginPath();
      g.ellipse(CX, 154, 62, 13, 0, 0, TAU);
      g.fillStyle = '#ffd35a';
      g.fill();
      for (const [x, y, s] of [
        [CX - 60, 88, 1.3],
        [CX + 70, 74, 1.5],
        [CX + 150, 100, 1],
        [CX - 160, 104, 1.1],
      ])
        cloud(g, x, y, s, '#3a1620');
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const x = CX + s * (250 + i * 48),
            y = 300 + i * 90 + rand() * 40;
          lava([x, y, x + s * 14, y + 26, x - s * 6, y + 48, x + s * 18, y + 80], 4);
        }
    },
    sea(g, rand) {
      for (let i = 0; i < 6; i++) {
        const x = 60 + i * 140;
        path(g, [x, -10, x + 60, -10, x - 60 + i * 10, 660, x - 170 + i * 10, 660]);
        g.closePath();
        g.fillStyle = fade(g.createLinearGradient(0, 0, 0, 660), '#ffffff30', '#ffffff00');
        g.fill();
      }
      g.lineCap = 'round';
      for (const s of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const x = CX + s * (170 + i * 36),
            tall = 90 + rand() * 120;
          g.strokeStyle = ['#0f8a6a', '#12a57a', '#0b6f66'][i % 3];
          g.lineWidth = 11;
          g.beginPath();
          g.moveTo(x, 740);
          for (let k = 1; k < 8; k++) g.lineTo(x + Math.sin(k * 1.1 + i) * 13, 700 - (tall * k) / 7);
          g.stroke();
        }
        // Coral.
        for (const [dx, y, r, tint] of [
          [120, 640, 26, '#ff7a8a'],
          [320, 590, 32, '#ff9a5a'],
        ]) {
          const x = CX + s * dx;
          g.strokeStyle = tint;
          g.lineWidth = 9;
          for (let k = -2; k < 3; k++) {
            g.beginPath();
            g.moveTo(x, y + r);
            g.quadraticCurveTo(x + k * r * 0.3, y, x + k * r * 0.62, y - r + Math.abs(k) * 9);
            g.stroke();
          }
        }
      }
      // A whale passes at the top.
      g.save();
      g.translate(196, 122);
      g.fillStyle = '#0c4a7e';
      g.beginPath();
      g.moveTo(-105, 0);
      g.bezierCurveTo(-90, -62, 40, -62, 92, -8);
      g.lineTo(128, -34);
      g.lineTo(126, 2);
      g.lineTo(142, 24);
      g.lineTo(88, 14);
      g.bezierCurveTo(30, 54, -96, 50, -105, 0);
      g.fill();
      g.fillStyle = '#bfeaf5';
      g.beginPath();
      g.moveTo(-102, 8);
      g.bezierCurveTo(-60, 22, 0, 24, 58, 22);
      g.bezierCurveTo(10, 48, -88, 44, -102, 8);
      g.fill();
      dot(g, -66, -7, 5, '#fff');
      dot(g, -67, -6, 2.8, '#04203a');
      g.restore();
      for (let i = 0; i < 60; i++) dot(g, 40 + rand() * (W - 80), 20 + rand() * 640, 1.5 + rand() * 5, null, '#ffffff55', 1.3);
    },
  };
  function cloud(g, x, y, s, tint) {
    g.fillStyle = tint;
    g.beginPath();
    for (const [dx, dy, r] of [
      [-34, 4, 17],
      [-14, -9, 23],
      [14, -6, 26],
      [37, 6, 16],
    ])
      g.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
    g.rect(x - 38 * s, y + 4 * s, 80 * s, 17 * s);
    g.fill();
  }
  function tube(g, points, tint, width) {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const run = () => {
      g.beginPath();
      g.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 6) g.bezierCurveTo(...points.slice(i, i + 6));
      g.stroke();
    };
    for (const [size, style, blur] of [
      [width + 9, '#0a0620', 0],
      [width + 4, '#b98a3c', 0],
      [width, tint, 18],
      [width * 0.55, '#ffffff55', 0],
      [width * 0.18, '#ffffffcc', 0],
    ]) {
      g.lineWidth = size;
      g.strokeStyle = style;
      g.shadowColor = tint;
      g.shadowBlur = blur * K;
      run();
    }
    g.shadowBlur = 0;
  }
  function insert(g, x, y, r, tint, turn) {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    path(g, [0, -r, r * 0.86, r * 0.62, 0, r * 0.25, -r * 0.86, r * 0.62]);
    g.closePath();
    g.lineJoin = 'round';
    g.lineWidth = 5;
    g.strokeStyle = '#0b0722';
    g.stroke();
    g.fillStyle = tint;
    g.globalAlpha = 0.55;
    g.fill();
    g.globalAlpha = 1;
    g.lineWidth = 1.6;
    g.strokeStyle = '#ffe3a0aa';
    g.stroke();
    g.restore();
  }

  const boards = {};
  function board(name) {
    if (boards[name]) return boards[name];
    const skin = skins[name],
      image = (boards[name] = sheet(W * K, H * K)),
      g = image.getContext('2d');
    g.scale(K, K);
    // Wooden cabinet with a gold trim, open at the bottom.
    const shape = (o) => {
      g.beginPath();
      g.roundRect(SIDE - 12 - o, 0 - o + 4, W - (SIDE - 12) * 2 + o * 2, H + 80, 58 + o);
    };
    shape(9);
    g.fillStyle = fade(g.createLinearGradient(0, 0, W, 0), skin.sky[4], skin.hill[1], skin.sky[0], skin.hill[1], skin.sky[4]);
    g.fill();
    shape(3);
    g.fillStyle = '#d9a24a';
    g.fill();
    shape(0);
    g.fillStyle = '#0b0524';
    g.fill();
    g.save();
    shape(-7);
    g.clip();
    g.fillStyle = fade(g.createLinearGradient(0, 0, 0, H), ...skin.sky);
    g.fillRect(0, 0, W, H);
    glow(g, 40, 430, 330, skin.side[0], 0.55);
    glow(g, W - 40, 430, 330, skin.side[1], 0.5);
    glow(g, CX, 300, 280, skin.heart, 0.5);
    // Rays and rings under the bumpers.
    g.save();
    g.translate(CX, 340);
    for (let i = 0; i < 32; i++) {
      g.rotate(TAU / 32);
      path(g, [0, 0, 26, -560, -26, -560]);
      g.fillStyle = skin.rays[i % 2];
      g.fill();
    }
    g.restore();
    prints[name](g, chance(11));
    for (const [r, s, a] of [
      [205, 3, skin.ring[0]],
      [196, 1.5, skin.ring[1]],
      [262, 1.5, skin.ring[2]],
    ])
      dot(g, CX, 350, r, null, a, s);
    // Printed words along the lower field.
    for (const [x, word, tint, turn] of [
      [188, skin.words[0], skin.wall[0], -0.14],
      [632, skin.words[1], skin.wall[1], 0.14],
    ]) {
      g.save();
      g.translate(x, 590);
      g.rotate(-turn);
      g.font = 'italic 900 38px Arial';
      g.textAlign = 'center';
      g.globalAlpha = 0.5;
      g.lineWidth = 6;
      g.strokeStyle = '#0b0524';
      g.strokeText(word, 0, 0);
      g.fillStyle = tint;
      g.fillText(word, 0, 0);
      g.restore();
    }
    for (const [x, y, r, tint, turn] of [
      [300, 455, 15, '#ffcf56', -0.5],
      [520, 455, 15, '#ffcf56', 0.5],
      [CX, 415, 17, skin.wall[1], 0],
      [CX - 62, 655, 14, skin.wall[0], -0.3],
      [CX + 62, 655, 14, skin.wall[1], 0.3],
    ])
      insert(g, x, y, r, tint, turn);
    star(g, CX, 628, 15, '#ffd36a77');
    dot(g, CX, 628, 24, null, '#ffd36a55', 2);
    // The two slingshot rails.
    tube(g, [58, 560, 52, 500, 52, 420, 58, 344], skin.rail[0], 26);
    tube(g, [W - 58, 560, W - 52, 500, W - 52, 420, W - 58, 344], skin.rail[1], 26);
    g.restore();
    // Side walls.
    for (const [x, tint] of [
      [SIDE, skin.wall[0]],
      [W - SIDE, skin.wall[1]],
    ]) {
      g.lineCap = 'round';
      for (const [size, style] of [
        [15, '#0a0620'],
        [11, '#a8772f'],
        [6, '#ffdf94'],
        [2, tint],
      ]) {
        g.lineWidth = size;
        g.strokeStyle = style;
        path(g, [x, 64, x, FUNNEL]);
        g.stroke();
      }
    }
    // Brass pins with a rubber ring.
    for (const p of pegs) {
      dot(g, p.x + 3, p.y + 5, p.r + 3, '#05021499');
      dot(g, p.x, p.y, p.r + 2.4, skin.pin[p.x < CX ? 0 : 1], '#0b0524', 1.5);
      dot(g, p.x, p.y, p.r - 0.5, fade(g.createRadialGradient(p.x - 2, p.y - 2.5, 0.5, p.x, p.y, p.r), '#fffbe6', '#ffd575', '#9a5d1b'));
    }
    return image;
  }

  // ------------------------------------------------------------ behind the table
  let rooms = {},
    size = '';
  // Painted in the pixels of the screen, so it is copied and never scaled.
  function room(name, w, h, k) {
    if (size !== [w, h, k].join()) {
      size = [w, h, k].join();
      rooms = {};
    }
    if (rooms[name]) return rooms[name];
    const skin = skins[name],
      image = (rooms[name] = sheet(Math.round(w * k), Math.round(h * k))),
      g = image.getContext('2d', { alpha: false }),
      rand = chance(5);
    g.scale(k, k);
    g.fillStyle = fade(g.createLinearGradient(0, 0, 0, h), ...skin.room);
    g.fillRect(0, 0, w, h);
    if (name === 'sea')
      for (let i = 0; i < 9; i++) {
        const x = (w * (i + 0.5)) / 9;
        path(g, [x, 0, x + w * 0.04, 0, x - w * 0.05, h, x - w * 0.15, h]);
        g.closePath();
        g.fillStyle = '#ffffff0d';
        g.fill();
      }
    else for (let i = 0; i < 150; i++) dot(g, rand() * w, rand() * h * 0.8, 0.4 + rand() * 1.3, i % 3 ? '#ffffff77' : skin.wall[0] + '99');
    glow(g, w * 0.08, h * 0.55, w * 0.3, skin.side[0], 0.35);
    glow(g, w * 0.92, h * 0.55, w * 0.3, skin.side[1], 0.35);
    if (name === 'carnival')
      for (const s of [-1, 1]) {
        // Tents left and right.
        const x = w / 2 + s * (h * 0.44 + w * 0.13),
          b = h * 0.16;
        for (let i = 0; i < 6; i++) {
          path(g, [x, h * 0.42, x + (i - 3) * b * 0.5, h * 0.62, x + (i - 2) * b * 0.5, h * 0.62]);
          g.closePath();
          g.fillStyle = i % 2 ? '#6a1a38' : '#a8604f';
          g.fill();
          g.fillRect(x + (i - 3) * b * 0.42, h * 0.62, b * 0.43, h * 0.4);
        }
      }
    if (name === 'factory')
      for (let i = 0; i < 6; i++) {
        const s = i % 2 ? 1 : -1,
          x = w / 2 + s * (h * 0.46 + (i >> 1) * w * 0.09);
        g.fillStyle = '#16242e';
        g.fillRect(x - w * 0.02, h * (0.3 + ((i * 7) % 5) * 0.06), w * 0.04, h);
        for (let k = 0; k < 3; k++) dot(g, x + (k - 1) * 22, h * (0.24 + ((i * 7) % 5) * 0.06) - k * 24, 20 + k * 7, '#4a606b33');
      }
    if (name === 'volcano')
      for (const s of [-1, 1]) {
        const x = w / 2 + s * (h * 0.44 + w * 0.12);
        glow(g, x, h * 0.44, h * 0.2, '#ff7a2a', 0.7);
        path(g, [x - h * 0.05, h * 0.45, x + h * 0.05, h * 0.45, x + h * 0.26, h, x - h * 0.26, h]);
        g.closePath();
        g.fillStyle = '#2a0b12';
        g.fill();
        g.lineWidth = h * 0.016;
        g.strokeStyle = '#ff6a1f';
        g.lineJoin = 'round';
        path(g, [x, h * 0.45, x - h * 0.02, h * 0.56, x + h * 0.03, h * 0.66, x, h * 0.85]);
        g.stroke();
      }
    for (let i = 0; i < 26; i++) {
      const s = i % 2 ? 1 : -1,
        x = w / 2 + s * (h * 0.44 + rand() * w * 0.3),
        y = h * (0.72 + rand() * 0.34);
      dot(g, x, y, 26 + rand() * 56, skin.hill[i % 3 ? 0 : 1]);
    }
    return image;
  }

  // ------------------------------------------------------------ spectators
  const ink = '#140830';
  function blob(g, points, fill) {
    path(g, points);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.stroke();
  }
  // gaze: where the pupils look, -1 to 1. mood: idle, cheer or gasp.
  function eyes(g, gaze, mood, x = 18, y = -8, r = 13) {
    for (const s of [-1, 1]) {
      if (mood === 'cheer') {
        g.lineWidth = 5;
        g.lineCap = 'round';
        g.strokeStyle = ink;
        g.beginPath();
        g.arc(s * x, y + 4, r * 0.75, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
      } else {
        const wide = mood === 'gasp' ? 1.22 : 1;
        dot(g, s * x, y, r * wide, '#fffbe6', ink, 3);
        dot(g, s * x + gaze[0] * r * 0.42, y + gaze[1] * r * 0.42, r * (mood === 'gasp' ? 0.32 : 0.46), ink);
      }
    }
    g.lineWidth = 4;
    g.strokeStyle = ink;
  }
  function mouth(g, mood, y = 14, s = 1) {
    g.beginPath();
    if (mood === 'gasp') g.ellipse(0, y + 6, 9 * s, 12 * s, 0, 0, TAU);
    else {
      g.arc(0, y, (mood === 'cheer' ? 18 : 12) * s, 0, Math.PI);
      g.closePath();
    }
    g.fillStyle = '#3a0b2c';
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = ink;
    g.stroke();
    if (mood === 'cheer') {
      g.beginPath();
      g.arc(0, y + 12 * s, 8 * s, Math.PI, 0);
      g.fillStyle = '#ff6f8f';
      g.fill();
    }
  }
  function limbs(g, tint, up, x, y, width = 15) {
    g.lineCap = 'round';
    for (const s of [-1, 1]) {
      const ex = s * (x + 24),
        ey = y + 20 - up * 58;
      for (const [w, style] of [
        [width + 8, ink],
        [width, tint],
      ]) {
        g.lineWidth = w;
        g.strokeStyle = style;
        path(g, [s * x, y, ex, ey]);
        g.stroke();
      }
    }
    g.lineWidth = 4;
    g.strokeStyle = ink;
  }
  function skirt(g, tint) {
    g.beginPath();
    g.arc(0, 0, 50, Math.PI, 0);
    g.lineTo(50, 44);
    for (let i = 0; i < 4; i++) g.quadraticCurveTo(37 - i * 25, i % 2 ? 62 : 58, 25 - i * 25, 44);
    g.closePath();
    g.fillStyle = tint;
    g.fill();
    g.stroke();
  }
  const cast = {
    bat(g, gaze, mood, up, t) {
      for (const s of [-1, 1]) {
        blob(g, [s * 16, -40, s * 34, -72, s * 38, -30], '#ffe0a0');
        g.save();
        g.translate(s * 44, 6);
        g.rotate(s * (-up * 0.7 + Math.sin(t * 5) * 0.08));
        blob(g, [0, -14, s * 40, -40, s * 32, -12, s * 44, 2, 0, 16], '#40277f');
        g.restore();
      }
      skirt(g, '#6a45bd');
      glow(g, -12, -22, 34, '#ffffff', 0.25);
      eyes(g, gaze, mood);
      mouth(g, mood);
      blob(g, [-9, 14, -3, 14, -6, 22], '#fff');
    },
    ghost(g, gaze, mood, up) {
      limbs(g, '#c04fb0', up, 44, 10, 18);
      skirt(g, '#c04fb0');
      glow(g, -12, -22, 34, '#ffffff', 0.3);
      for (const s of [-1, 1]) dot(g, s * 33, 12, 6, '#ff7fb088');
      eyes(g, gaze, mood);
      mouth(g, mood);
    },
    lion(g, gaze, mood, up, t) {
      limbs(g, '#f0a83c', up, 38, 34);
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12 + Math.sin(t * 3) * 0.05;
        dot(g, Math.cos(a) * 46, Math.sin(a) * 46, 20, i % 2 ? '#c4541c' : '#e0702a', ink, 3);
      }
      dot(g, 0, 0, 46, '#ffc85a', ink, 4);
      eyes(g, gaze, mood, 17, -10, 11);
      dot(g, -8, 12, 11, '#fff0cf');
      dot(g, 8, 12, 11, '#fff0cf');
      mouth(g, mood, 15, 0.8);
      blob(g, [-7, 3, 7, 3, 0, 11], '#8a2c3c');
    },
    popcorn(g, gaze, mood, up, t) {
      limbs(g, '#ffffff', up, 38, 20);
      for (let i = 0; i < 9; i++) {
        const hop = mood === 'cheer' ? Math.abs(Math.sin(t * 9 + i)) * 26 : 0;
        dot(g, -40 + i * 10, -42 - (i % 3) * 10 - hop, 14, i % 2 ? '#fff6d0' : '#ffe08a', ink, 3);
      }
      blob(g, [-48, -38, 48, -38, 38, 56, -38, 56], '#fff4e4');
      for (const x of [-33, 0, 33]) {
        path(g, [x - 8, -36, x + 8, -36, x * 0.82 + 7, 54, x * 0.82 - 7, 54]);
        g.fillStyle = '#e0304f';
        g.fill();
      }
      eyes(g, gaze, mood, 17, -8, 12);
      mouth(g, mood, 14, 0.9);
    },
    robot(g, gaze, mood, up, t) {
      limbs(g, '#8aa3b0', up, 44, 24, 12);
      path(g, [0, -46, 0, -70]);
      g.stroke();
      dot(g, 0, -74, 8, Math.sin(t * 7) > 0 ? '#ff5a3a' : '#ffd23f', ink, 3);
      g.beginPath();
      g.roundRect(-50, -46, 100, 100, 16);
      g.fillStyle = fade(g.createLinearGradient(-50, -46, 50, 54), '#dcebf0', '#8fa9b6', '#56707e');
      g.fill();
      g.stroke();
      g.beginPath();
      g.roundRect(-38, -30, 76, 44, 12);
      g.fillStyle = '#12303c';
      g.fill();
      g.stroke();
      for (const s of [-1, 1]) {
        if (mood === 'cheer') {
          g.lineWidth = 6;
          g.strokeStyle = '#6fffe0';
          g.beginPath();
          g.arc(s * 17, -4, 9, Math.PI, 0);
          g.stroke();
        } else dot(g, s * 17 + gaze[0] * 5, -8 + gaze[1] * 5, mood === 'gasp' ? 11 : 8, '#6fffe0');
      }
      g.lineWidth = 4;
      g.strokeStyle = ink;
      g.beginPath();
      g.roundRect(-20, 24, 40, mood === 'idle' ? 10 : 18, 5);
      g.fillStyle = '#263b47';
      g.fill();
      g.stroke();
      for (let x = -12; x < 16; x += 8) {
        path(g, [x, 26, x, mood === 'idle' ? 32 : 40]);
        g.lineWidth = 2;
        g.strokeStyle = '#ffd23f';
        g.stroke();
      }
    },
    barrel(g, gaze, mood, up) {
      limbs(g, '#e8862a', up, 42, 14, 13);
      g.beginPath();
      g.roundRect(-44, -50, 88, 108, 14);
      g.fillStyle = fade(g.createLinearGradient(-44, 0, 44, 0), '#c95f17', '#ffab4a', '#a8460e');
      g.fill();
      g.stroke();
      for (const y of [-34, 42]) {
        g.fillStyle = '#5b2a10';
        g.fillRect(-46, y - 5, 92, 9);
        g.strokeRect(-46, y - 5, 92, 9);
      }
      // A yellow safety helmet.
      g.beginPath();
      g.arc(0, -48, 36, Math.PI, 0);
      g.closePath();
      g.fillStyle = '#ffd23f';
      g.fill();
      g.stroke();
      g.beginPath();
      g.roundRect(-46, -52, 92, 10, 5);
      g.fill();
      g.stroke();
      eyes(g, gaze, mood, 17, -10, 12);
      mouth(g, mood, 13, 0.9);
    },
    dragon(g, gaze, mood, up, t) {
      limbs(g, '#d8432a', up, 40, 26);
      for (const s of [-1, 1]) blob(g, [s * 20, -40, s * 44, -76, s * 46, -28], '#ffe0a0');
      for (let i = -1; i < 2; i++) blob(g, [i * 20 - 10, -46, i * 20, -68 + Math.abs(i) * 6, i * 20 + 10, -46], '#ffb02e');
      dot(g, 0, 0, 50, '#e8502f', ink, 4);
      g.beginPath();
      g.ellipse(0, 20, 33, 23, 0, 0, TAU);
      g.fillStyle = '#ffb27a';
      g.fill();
      g.stroke();
      for (const s of [-1, 1]) {
        dot(g, s * 11, 10, 3.5, ink);
        // Smoke, or a little fire when it gets exciting.
        if (mood === 'cheer') glow(g, s * 60, 6 + Math.sin(t * 20) * 5, 24, '#ffb02e', 0.9);
      }
      eyes(g, gaze, mood, 18, -16, 12);
      mouth(g, mood, 22, 0.8);
    },
    golem(g, gaze, mood, up, t) {
      limbs(g, '#5b4048', up, 44, 24, 20);
      blob(g, [-34, -50, 14, -58, 46, -34, 54, 10, 40, 52, -30, 56, -54, 24, -52, -22], '#5b4048');
      g.lineWidth = 5;
      g.strokeStyle = `hsl(${20 + 12 * Math.sin(t * 4)} 100% 58%)`;
      for (const line of [
        [-44, -20, -28, -34, -14, -52],
        [44, 0, 34, 20, 42, 40],
        [-40, 30, -22, 34, -16, 52],
      ]) {
        path(g, line);
        g.stroke();
      }
      g.lineWidth = 4;
      g.strokeStyle = ink;
      eyes(g, gaze, mood, 18, -10, 12);
      mouth(g, mood, 14, 0.95);
    },
    octopus(g, gaze, mood, up, t) {
      g.lineCap = 'round';
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const wave = Math.sin(t * 4 + i * 1.3 + s) * 9,
            lift = i === 2 ? up * 64 : 0;
          for (const [w, tint] of [
            [23, ink],
            [15, '#ff7f9f'],
          ]) {
            g.lineWidth = w;
            g.strokeStyle = tint;
            g.beginPath();
            g.moveTo(s * (10 + i * 13), 28);
            g.quadraticCurveTo(s * (18 + i * 22), 62 - lift * 0.4, s * (22 + i * 25) + wave, 66 - i * 12 - lift);
            g.stroke();
          }
        }
      g.lineWidth = 4;
      g.strokeStyle = ink;
      g.beginPath();
      g.ellipse(0, -10, 50, 52, 0, 0, TAU);
      g.fillStyle = '#ff7f9f';
      g.fill();
      g.stroke();
      glow(g, -16, -34, 30, '#ffffff', 0.4);
      for (const [x, y, r] of [
        [28, -44, 6],
        [36, -30, 4],
        [-32, -40, 5],
      ])
        dot(g, x, y, r, '#e0527a');
      eyes(g, gaze, mood, 18, -8, 13);
      mouth(g, mood, 14, 0.8);
    },
    crab(g, gaze, mood, up, t) {
      const snap = 0.25 + 0.25 * Math.abs(Math.sin(t * (mood === 'cheer' ? 12 : 3)));
      limbs(g, '#ff8a3a', up, 46, 14, 12);
      for (const s of [-1, 1]) {
        g.save();
        g.translate(s * 76, 30 - up * 62);
        g.rotate(s * 0.3);
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, 23, -Math.PI / 2 + snap, -Math.PI / 2 - snap + TAU);
        g.closePath();
        g.fillStyle = '#ff6a2a';
        g.fill();
        g.stroke();
        g.restore();
        path(g, [s * 18, -28, s * 20, -50]);
        g.stroke();
        for (let i = 0; i < 2; i++) {
          path(g, [s * 40, 36 + i * 10, s * (62 - i * 6), 52 + i * 8]);
          g.lineWidth = 8;
          g.stroke();
          g.lineWidth = 4;
        }
      }
      g.beginPath();
      g.ellipse(0, 12, 56, 42, 0, 0, TAU);
      g.fillStyle = '#ff8a3a';
      g.fill();
      g.stroke();
      glow(g, -18, -8, 30, '#ffffff', 0.35);
      eyes(g, gaze, mood, 20, -50, 13);
      mouth(g, mood, 10);
    },
  };
  // Two of them, left and right of the table, wherever there is room for them.
  function guests(g, name, w, h, t, look, mood, power) {
    const free = (w - (h * W) / (H + 74)) / 2;
    if (free < 130) return;
    const r = Math.min(free * 0.3, h * 0.12);
    skins[name].guests.forEach((kind, i) => {
      const x = i ? w - free * 0.46 : free * 0.46,
        y = h * 0.83,
        dx = look[0] - x,
        dy = look[1] - y,
        d = Math.hypot(dx, dy) || 1,
        hop = mood === 'cheer' ? Math.abs(Math.sin(t * 9 + i)) * r * 0.42 * power : Math.sin(t * 2 + i * 2) * r * 0.05;
      g.fillStyle = '#00000044';
      g.beginPath();
      g.ellipse(x, y + r * 1.28, r * 1.1, r * 0.18, 0, 0, TAU);
      g.fill();
      g.save();
      g.translate(x, y - hop);
      g.scale(r / 50, r / 50);
      g.lineWidth = 4;
      g.lineJoin = 'round';
      g.strokeStyle = ink;
      cast[kind](g, [dx / d, dy / d], mood, mood === 'cheer' ? power : mood === 'gasp' ? 0.75 * power : 0.06 + 0.04 * Math.sin(t * 2), t);
      g.restore();
    });
  }

  // ------------------------------------------------------------ what moves on the boards
  function live(g, name, t) {
    if (name === 'night') {
      const u = (t * 0.22) % 1;
      if (u < 0.18) {
        const k = u / 0.18,
          x = 700 - k * 420,
          y = 60 + k * 150;
        g.strokeStyle = '#ffffff';
        g.lineWidth = 3;
        g.lineCap = 'round';
        g.globalAlpha = Math.sin(k * Math.PI) * 0.8;
        path(g, [x, y, x + 80, y - 29]);
        g.stroke();
        g.globalAlpha = 1;
      }
    } else if (name === 'carnival') {
      for (let i = 0; i < 28; i++) {
        const a = (i * TAU) / 28,
          on = (i + Math.floor(t * 8)) % 4 < 2;
        dot(g, CX + Math.cos(a) * 262, 350 + Math.sin(a) * 262, 4, on ? '#fff6b8' : '#8a3a2a');
        if (on) halo(g, CX + Math.cos(a) * 262, 350 + Math.sin(a) * 262, 16, '#fff0a0', 0.6);
      }
      for (let i = 0; i < 34; i++) {
        const y = ((i * 97 + t * (70 + (i % 5) * 16)) % 640) + 40,
          x = 50 + ((i * 211) % 720) + Math.sin(t * 2 + i) * 14;
        g.save();
        g.translate(x, y);
        g.rotate(t * 3 + i);
        g.fillStyle = ['#ffd23f', '#49d6e8', '#ffffff', '#7ddc6a', '#ff8fb8'][i % 5];
        g.fillRect(-5, -3, 10, 6);
        g.restore();
      }
    } else if (name === 'factory') {
      gear(g, 160, 562, 66, 11, t * 0.9, '#0f1a2288', 0.42);
      gear(g, 262, 592, 42, 8, -t * 1.32 - 0.2, '#ffb34a55', 0.4);
      gear(g, 660, 562, 66, 11, -t * 0.9, '#0f1a2288', 0.42);
      gear(g, 558, 592, 42, 8, t * 1.32 + 0.2, '#ffb34a55', 0.4);
      for (let i = 0; i < 4; i++) {
        const u = (t * 0.5 + i / 4) % 1;
        g.globalAlpha = 0.24 * (1 - u);
        dot(g, (i % 2 ? 560 : 260) + u * (i % 2 ? 50 : -50), 128 + u * 70, 14 + u * 34, '#e8f4f8');
      }
      g.globalAlpha = 1;
    } else if (name === 'volcano') {
      // Fountain from the crater.
      for (let i = 0; i < 30; i++) {
        const u = (t * 0.75 + i / 30) % 1,
          s = ((i * 37) % 21) / 10 - 1;
        g.globalAlpha = 1 - u;
        dot(g, CX + s * u * 260, 150 - Math.sin(u * Math.PI * 0.9) * 105 + u * u * 230, 7 * (1 - u * 0.6), i % 3 ? '#ff7a1f' : '#ffe06a');
      }
      for (let i = 0; i < 22; i++) {
        const u = (t * (0.13 + (i % 4) * 0.03) + i * 0.37) % 1;
        g.globalAlpha = Math.sin(u * Math.PI) * 0.8;
        dot(g, 45 + ((i * 173) % 730) + Math.sin(t + i) * 18, 670 - u * 600, 2.6, '#ffb04a');
      }
      g.globalAlpha = 1;
    } else if (name === 'sea') {
      for (let i = 0; i < 30; i++) {
        const u = (t * (0.16 + (i % 5) * 0.045) + i * 0.41) % 1,
          r = 4 + ((i * 5) % 11);
        dot(g, 45 + ((i * 151) % 730) + Math.sin(t * 2 + i) * 12, 680 - u * 650, r, '#ffffff14', '#e8ffff88', 1.8);
      }
      // Fish swim across behind the pins.
      for (let i = 0; i < 5; i++) {
        const s = i % 2 ? 1 : -1,
          u = (t * (0.07 + i * 0.012) + i * 0.27) % 1,
          x = CX + s * (u * 2 - 1) * 460,
          y = 232 + i * 74 + Math.sin(t * 3 + i) * 8;
        if (x < 60 || x > W - 60) continue;
        g.save();
        g.translate(x, y);
        g.scale(s, 1);
        g.globalAlpha = 0.6;
        g.fillStyle = ['#ffd23f', '#ff8a6a', '#ffffff', '#ff9fd0', '#8fffe0'][i];
        g.beginPath();
        g.ellipse(0, 0, 21, 12, 0, 0, TAU);
        g.fill();
        path(g, [-16, 0, -33, -12 + Math.sin(t * 12 + i) * 4, -33, 12 + Math.sin(t * 12 + i) * 4]);
        g.fill();
        dot(g, 11, -3, 2.6, '#04203a');
        g.restore();
      }
      g.globalAlpha = 1;
    }
  }
  return { K, skins, board, room, guests, live, names: Object.keys(skins) };
})();
