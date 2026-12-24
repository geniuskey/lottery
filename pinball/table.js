// Everything that is only looked at: the table, the balls, the camera. Reads the match, never
// changes it.
const Table = (() => {
  const canvas = document.getElementById('gameCanvas'),
    c = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const { W, H, CX, SIDE, FUNNEL, PIVOT, DRAIN, FLIPPER, POST, BOX, bumpers, pegs, pads, spinnerAt } = Pinball;
  const TAU = Math.PI * 2,
    SANS = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let w = 0,
    h = 0,
    clock = 0,
    cam = null,
    shake = 0,
    flash = 0,
    dusk = 0,
    effects = [],
    aim = 0,
    recoil = 0,
    kicker = 0;
  const lit = { bump: [0, 0, 0], pad: [0, 0], peg: new Map(), rail: [0, 0] };

  // ------------------------------------------------------------ small tools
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
    g.arc(x, y, r, 0, TAU);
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
  function path(g, points) {
    g.beginPath();
    for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  }

  // ------------------------------------------------------------ people
  const hues = [196, 344, 128, 42, 272, 18, 172, 312, 72, 222, 0, 150];
  const hue = (id, n) => (n > 12 ? Math.round((id * 137.5) % 360) : hues[id % 12]);
  const color = (id, n) => `hsl(${hue(id, n)} 95% 64%)`;
  const orbs = new Map();
  function orb(tone) {
    if (orbs.has(tone)) return orbs.get(tone);
    const image = sheet(128, 128),
      g = image.getContext('2d');
    g.translate(64, 64);
    const paint = (l, a = 1) => `hsl(${tone} 95% ${l}% / ${a})`;
    dot(g, 0, 0, 56, fade(g.createRadialGradient(-20, -24, 4, 0, 0, 58), paint(88), paint(64), paint(47), paint(25)));
    dot(g, 0, 0, 55, null, paint(90, 0.85), 4);
    g.save();
    g.beginPath();
    g.arc(0, 0, 50, 0, TAU);
    g.clip();
    glow(g, 14, 34, 42, '#ffffff', 0.32);
    g.restore();
    g.save();
    g.rotate(-0.6);
    g.beginPath();
    g.ellipse(-4, -37, 25, 9, 0, 0, TAU);
    g.fillStyle = '#ffffffd9';
    g.fill();
    g.restore();
    orbs.set(tone, image);
    return image;
  }
  let steelBall;
  function metal() {
    if (steelBall) return steelBall;
    steelBall = sheet(96, 96);
    const g = steelBall.getContext('2d');
    dot(g, 48, 48, 43, fade(g.createRadialGradient(34, 30, 3, 48, 48, 45), '#ffffff', '#c3ccd8', '#6f7b8d', '#e4ebf4', '#3b4456'));
    dot(g, 48, 48, 42, null, '#10131f', 5);
    return steelBall;
  }
  // Eyes and mouth; the mood follows from what is happening to the ball.
  function face(g, b, mood) {
    const r = b.r,
      v = Math.hypot(b.vx, b.vy) || 1,
      lx = clamp(b.vx / v, -1, 1) * r * 0.1,
      ly = clamp(b.vy / v, -1, 1) * r * 0.1;
    const ink = '#150c2e';
    g.lineCap = 'round';
    g.lineWidth = r * 0.13;
    g.strokeStyle = ink;
    for (const s of [-1, 1]) {
      const x = s * r * 0.33;
      if (mood === 'joy') {
        g.beginPath();
        g.arc(x, r * 0.02, r * 0.19, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
      } else if (mood === 'hit') {
        path(g, [x - s * r * 0.17, -r * 0.2, x + s * r * 0.1, -r * 0.05, x - s * r * 0.17, r * 0.1]);
        g.stroke();
      } else {
        const wide = mood === 'fear' ? 0.29 : 0.23;
        dot(g, x, -r * 0.06, r * wide, '#fff', ink, r * 0.08);
        dot(g, x + lx, -r * 0.06 + ly, r * (mood === 'fear' ? 0.09 : 0.12), ink);
      }
    }
    if (mood === 'joy') {
      g.beginPath();
      g.arc(0, r * 0.22, r * 0.3, 0, Math.PI);
      g.closePath();
      g.fillStyle = ink;
      g.fill();
    } else if (mood === 'fear') {
      g.beginPath();
      g.ellipse(0, r * 0.48, r * 0.17, r * 0.2 + r * 0.04 * Math.sin(clock * 30), 0, 0, TAU);
      g.fillStyle = ink;
      g.fill();
    } else {
      g.beginPath();
      g.arc(0, r * 0.26, r * 0.17, 0.2, Math.PI - 0.2);
      g.stroke();
    }
  }
  function portrait(node, id, n, mood = 'idle') {
    node.width = node.height = 88;
    const g = node.getContext('2d');
    g.drawImage(orb(hue(id, n)), 0, 0, 88, 88);
    g.translate(44, 46);
    face(g, { r: 38, vx: 0.5, vy: 0.2 }, mood);
  }
  function crown(g, x, y, s) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.lineJoin = 'round';
    path(g, [-15, 5, -18, -10, -8, -3, 0, -15, 8, -3, 18, -10, 15, 5]);
    g.closePath();
    g.lineWidth = 5;
    g.strokeStyle = '#3d1405';
    g.stroke();
    g.fillStyle = '#ffd23f';
    g.fill();
    dot(g, 0, 1, 2.4, '#ff3f7f');
    g.restore();
  }

  // ------------------------------------------------------------ the painted table
  const K = 2;
  let board;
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
  function paint() {
    board = sheet(W * K, H * K);
    const g = board.getContext('2d');
    g.scale(K, K);
    // Wooden cabinet with a gold trim, open at the bottom.
    const shape = (o) => {
      g.beginPath();
      g.roundRect(SIDE - 12 - o, 0 - o + 4, W - (SIDE - 12) * 2 + o * 2, H + 80, 58 + o);
    };
    shape(9);
    g.fillStyle = fade(g.createLinearGradient(0, 0, W, 0), '#271153', '#5b2a94', '#33176c', '#7b2670', '#2c0f4c');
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
    g.fillStyle = fade(g.createLinearGradient(0, 0, 0, H), '#1c1250', '#1a1b5c', '#241a63', '#351355', '#1a0830');
    g.fillRect(0, 0, W, H);
    glow(g, 40, 430, 330, '#0fa8d8', 0.55);
    glow(g, W - 40, 430, 330, '#e2259b', 0.5);
    glow(g, CX, 300, 280, '#7a4bff', 0.5);
    // Rays and rings under the bumpers.
    g.save();
    g.translate(CX, 340);
    for (let i = 0; i < 32; i++) {
      g.rotate(TAU / 32);
      path(g, [0, 0, 26, -560, -26, -560]);
      g.fillStyle = i % 2 ? '#ffffff08' : '#0000001c';
      g.fill();
    }
    g.restore();
    for (const [r, s, a] of [
      [205, 3, '#ffd36a55'],
      [196, 1.5, '#7ce9ff55'],
      [262, 1.5, '#ff83d844'],
    ]) {
      dot(g, CX, 350, r, null, a, s);
    }
    for (let i = 0; i < 24; i++) {
      const a = (i * TAU) / 24;
      if (i % 2) dot(g, CX + Math.cos(a) * 230, 350 + Math.sin(a) * 230, 3.5, '#ffd36a88');
      else star(g, CX + Math.cos(a) * 230, 350 + Math.sin(a) * 230, 7, '#ff8bdc66', a);
    }
    // Night sky print: stars, a moon and some clouds.
    let seed = 11;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 110; i++) dot(g, 40 + rand() * (W - 80), 20 + rand() * 640, 0.6 + rand() * 1.5, ['#fff', '#9fe8ff', '#ffc4ef'][i % 3] + '88');
    g.save();
    g.translate(668, 92);
    dot(g, 0, 0, 34, '#ffdf9a');
    dot(g, 14, -9, 30, '#1c1250');
    g.restore();
    const cloud = (x, y, s, tint) => {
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
    };
    cloud(130, 92, 1, '#3a2b85');
    cloud(172, 106, 0.7, '#4a37a0');
    cloud(702, 130, 0.8, '#5a2a80');
    // Printed words along the lower field.
    for (const [x, word, tint, turn] of [
      [188, 'PIN', '#5fe9ff', -0.36],
      [632, 'BALL', '#ff7fd0', 0.36],
    ]) {
      g.save();
      g.translate(x, 594);
      g.rotate(-turn * 0.4);
      g.font = 'italic 900 38px Arial';
      g.textAlign = 'center';
      g.globalAlpha = 0.34;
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
      [CX, 415, 17, '#ff5fae', 0],
      [150, 250, 13, '#49e4ff', 0.35],
      [670, 250, 13, '#ff6fd0', -0.35],
      [CX - 62, 655, 14, '#49e4ff', -0.3],
      [CX + 62, 655, 14, '#ff6fd0', 0.3],
    ])
      insert(g, x, y, r, tint, turn);
    star(g, CX, 628, 15, '#ffd36a77');
    dot(g, CX, 628, 24, null, '#ffd36a55', 2);
    // The two slingshot rails.
    tube(g, [58, 560, 52, 500, 52, 420, 58, 344], '#12c9e8', 26);
    tube(g, [W - 58, 560, W - 52, 500, W - 52, 420, W - 58, 344], '#f0329f', 26);
    g.restore();
    // Side walls.
    for (const [x, tint] of [
      [SIDE, '#5fe9ff'],
      [W - SIDE, '#ff7fd0'],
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
      dot(g, p.x, p.y, p.r + 2.4, p.x < CX ? '#1cb4d6' : '#d93a9c', '#0b0524', 1.5);
      dot(g, p.x, p.y, p.r - 0.5, fade(g.createRadialGradient(p.x - 2, p.y - 2.5, 0.5, p.x, p.y, p.r), '#fffbe6', '#ffd575', '#9a5d1b'));
    }
  }

  // ------------------------------------------------------------ moving parts
  function bumper(o, i, wild) {
    const f = lit.bump[i],
      r = o.r * (wild ? 1.3 : 1) + f * 3,
      star5 = i === 1;
    glow(c, o.x, o.y, r * (2 + f), f > 0.05 || wild ? '#ffd65c' : star5 ? '#ffb347' : i ? '#ff4fb0' : '#4fd6ff', 0.35 + f * 0.55 + (wild ? 0.25 + 0.2 * Math.sin(clock * 14 + i) : 0));
    dot(c, o.x + 4, o.y + 8, r + 8, '#04021299');
    dot(c, o.x, o.y + 3, r + 8, '#7d4c17');
    dot(c, o.x, o.y, r + 8, fade(c.createLinearGradient(o.x, o.y - r, o.x, o.y + r), '#ffe9a8', '#c98a2f', '#6f3f12'));
    dot(c, o.x, o.y, r + 3, f > 0.05 ? '#fffbe0' : '#f7f1ff');
    const base = f > 0.1 || wild ? ['#fff2a0', '#ffb52e', '#e4581c'] : star5 ? ['#ff9bd2', '#d92f86', '#7a1156'] : i ? ['#ffa0cf', '#ea3d8d', '#8a1454'] : ['#a3f1ff', '#2fa6e0', '#1b3f9e'];
    dot(c, o.x, o.y - 1, r, fade(c.createRadialGradient(o.x - r * 0.3, o.y - r * 0.4, 2, o.x, o.y, r), ...base));
    c.save();
    c.translate(o.x, o.y - 1);
    if (!star5) {
      // Checked cap.
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.clip();
      c.fillStyle = '#ffffff40';
      for (let k = 0; k < 6; k++) {
        c.rotate(TAU / 6);
        path(c, [0, 0, r * 1.1, -r * 0.3, r * 1.1, r * 0.3]);
        c.fill();
      }
      dot(c, 0, 0, r * 0.42, '#fff', '#2a1050', 2);
    }
    star(c, 0, 0.5, star5 ? r * 0.72 : r * 0.33, star5 ? '#ffd95e' : '#ff4f9f');
    c.restore();
  }
  function spinner(game) {
    const a = game.spin;
    c.save();
    c.translate(CX, spinnerAt.y);
    c.save();
    c.translate(3, 7);
    c.rotate(a);
    c.fillStyle = '#04021288';
    c.beginPath();
    c.roundRect(-spinnerAt.len, -6, spinnerAt.len * 2, 12, 6);
    c.fill();
    c.restore();
    c.rotate(a);
    c.beginPath();
    c.roundRect(-spinnerAt.len, -6, spinnerAt.len * 2, 12, 6);
    c.fillStyle = fade(c.createLinearGradient(-spinnerAt.len, 0, spinnerAt.len, 0), '#3fe0ff', '#fff6cf', '#ff5cc0');
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = '#2a0f52';
    c.stroke();
    c.rotate(-a);
    dot(c, 0, 0, 13, '#ffcf56', '#4a2208', 3);
    star(c, 0, 0, 8, '#8a2c10', a);
    c.restore();
  }
  function jumps(game) {
    const on = game.phase === 'play' && game.time < game.length;
    pads.forEach((p, i) => {
      c.save();
      c.translate(p.x, 634 + lit.pad[i] * 9);
      c.beginPath();
      c.roundRect(-46, 0, 92, 24, 10);
      c.fillStyle = '#0b0524';
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = '#d9a24a';
      c.stroke();
      const tint = on ? (i ? '#ff7fd0' : '#5fe9ff') : '#4a4570';
      if (on) glow(c, 0, 12, 60, tint, 0.25 + lit.pad[i] * 0.6);
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.strokeStyle = tint;
      for (let k = -1; k < 2; k++) {
        c.globalAlpha = on ? 0.55 + 0.45 * Math.sin(clock * 7 - Math.abs(k)) : 0.6;
        path(c, [k * 27 - 9, 16, k * 27, 8, k * 27 + 9, 16]);
        c.stroke();
      }
      c.restore();
    });
    // Arrows that run up the rails.
    for (const s of [0, 1]) {
      const x = s ? W - 55 : 55;
      for (let k = 0; k < 6; k++) {
        const u = (clock * 0.9 + k / 6) % 1;
        c.globalAlpha = Math.sin(u * Math.PI) * (0.65 + lit.rail[s] * 0.35);
        c.lineWidth = 5;
        c.lineCap = 'round';
        c.strokeStyle = '#fff';
        const y = 548 - u * 190;
        path(c, [x - 7, y + 6, x, y, x + 7, y + 6]);
        c.stroke();
      }
      c.globalAlpha = 1;
      if (lit.rail[s] > 0.02) glow(c, x, 440, 120, s ? '#ff7fd0' : '#5fe9ff', lit.rail[s] * 0.6);
    }
  }
  function cannon() {
    // A little castle; its gate is the cannon.
    c.save();
    c.translate(CX, 62);
    for (const [x, y, r] of [
      [-52, 10, 23],
      [52, 10, 23],
      [-30, -8, 25],
      [30, -8, 25],
      [0, -16, 32],
    ])
      dot(c, x, y, r, '#2c1c63', '#0b0524', 3);
    c.fillStyle = '#3c2a80';
    for (const [x, y, s] of [
      [-52, -12, 11],
      [52, -12, 11],
      [0, -48, 14],
    ]) {
      path(c, [x - s, y, x, y - s * 1.7, x + s, y]);
      c.fill();
    }
    for (const x of [-17, 17]) {
      const blink = Math.sin(clock * 0.9) > 0.985 ? 0.15 : 1;
      c.save();
      c.translate(x, -14);
      c.scale(1, blink);
      glow(c, 0, 0, 20, '#ffcf56', 0.7);
      dot(c, 0, 0, 6.5, '#ffe58c');
      dot(c, clamp(aim, -1, 1) * 2.5, 1.5, 2.6, '#3a1504');
      c.restore();
    }
    c.restore();
    c.save();
    c.translate(CX, 95);
    c.rotate(-aim);
    const back = recoil * 13;
    glow(c, 0, 50, 44, '#ffb648', 0.35 + recoil * 0.6);
    c.beginPath();
    c.roundRect(-20, 2 - back, 40, 58, 9);
    c.fillStyle = fade(c.createLinearGradient(-20, 0, 20, 0), '#8a5318', '#ffe08d', '#a8661f');
    c.fill();
    c.lineWidth = 3.5;
    c.strokeStyle = '#2a0f1e';
    c.stroke();
    c.fillStyle = '#ff4f9f';
    c.fillRect(-23, 43 - back, 46, 10);
    c.strokeRect(-23, 43 - back, 46, 10);
    dot(c, 0, 0, 27, fade(c.createRadialGradient(-7, -9, 2, 0, 0, 28), '#fff0b8', '#e8a23a', '#7c4514'), '#2a0f1e', 3.5);
    star(c, 0, 0, 15, '#a01f63', aim);
    c.restore();
  }
  // The drain is somebody's mouth. It opens as the pivots move apart.
  function maw(game) {
    const half = game.half - 6,
      open = clamp((game.half - 86) / 50, 0, 1),
      near = game.alive.reduce((m, b) => (b.state !== 'wait' && b.y > (m?.y ?? 0) ? b : m), null);
    c.save();
    for (const s of [-1, 1]) {
      // Aprons under the sloping rails.
      path(c, [CX + s * (W / 2 - SIDE), FUNNEL, CX + s * game.half, PIVOT, CX + s * half, H + 500, CX + s * (W / 2 - SIDE), H + 500]);
      c.closePath();
      c.fillStyle = fade(c.createLinearGradient(0, FUNNEL, 0, H), '#47206f', '#2c1152', '#180932');
      c.fill();
    }
    c.fillStyle = fade(c.createLinearGradient(0, PIVOT, 0, H), '#2a0a3a', '#7d1240', '#e03a4e');
    c.fillRect(CX - half, PIVOT + 6, half * 2, H - PIVOT + 500);
    glow(c, CX, H + 10, 130, '#ff5a4d', 0.35 + 0.25 * open + 0.08 * Math.sin(clock * 5));
    // Teeth.
    c.fillStyle = '#fff6e0';
    c.strokeStyle = '#2a0a28';
    c.lineWidth = 2.5;
    c.lineJoin = 'round';
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const y = PIVOT + 26 + i * 24,
          x = CX + s * half;
        path(c, [x, y - 10, x - s * (17 + 3 * Math.sin(clock * 6 + i)), y + 1, x, y + 12]);
        c.closePath();
        c.fill();
        c.stroke();
      }
    // Eyes on both aprons follow the lowest ball.
    for (const s of [-1, 1]) {
      const x = CX + s * (game.half + 70),
        y = 848,
        r = 19 + open * 3,
        dx = near ? near.x - x : 0,
        dy = near ? near.y - y : -1,
        d = Math.hypot(dx, dy) || 1;
      dot(c, x, y + 3, r + 6, '#140728');
      dot(c, x, y, r, fade(c.createRadialGradient(x, y - 6, 2, x, y, r), '#fffbe0', '#ffd95a', '#f08a2c'), '#2a0a28', 3);
      dot(c, x + (dx / d) * r * 0.42, y + (dy / d) * r * 0.42, r * 0.42, '#2a0a28');
      c.beginPath();
      c.moveTo(x - s * (r + 5), y - r * 0.2);
      c.lineTo(x + s * (r + 3), y - r - 5);
      c.lineWidth = 7;
      c.lineCap = 'round';
      c.strokeStyle = '#6f2fa0';
      c.stroke();
    }
    c.restore();
  }
  function rails(game) {
    for (const s of [-1, 1]) {
      const ends = [CX + s * (W / 2 - SIDE), FUNNEL, CX + s * game.half, PIVOT];
      c.lineCap = 'round';
      for (const [size, style] of [
        [17, '#0a0620'],
        [12, '#a8772f'],
        [7, '#ffdf94'],
        [2.4, s < 0 ? '#5fe9ff' : '#ff7fd0'],
      ]) {
        c.lineWidth = size;
        c.strokeStyle = style;
        path(c, ends);
        c.stroke();
      }
      for (let i = 1; i < 8; i++) {
        const u = i / 8,
          on = (Math.floor(clock * 6) + i) % 4 === 0;
        dot(c, ends[0] + (ends[2] - ends[0]) * u, ends[1] + (ends[3] - ends[1]) * u + 19, 4, on ? '#fff3b0' : '#c2417f', '#1a0730', 1.5);
      }
    }
  }
  function shield(game) {
    if (!game.shield) return;
    const y = DRAIN - 2,
      a = 0.7 + 0.3 * Math.sin(clock * 9),
      half = game.half - 4;
    c.save();
    c.lineCap = 'round';
    for (const [size, style] of [
      [22, `rgba(60,255,190,${0.16 * a})`],
      [11, `rgba(60,255,190,${0.5 * a})`],
      [4, '#eafff6'],
    ]) {
      c.lineWidth = size;
      c.strokeStyle = style;
      c.beginPath();
      for (let i = 0; i <= 12; i++) c.lineTo(CX - half + (half * i) / 6, y + Math.sin(i * 1.4 + clock * 13) * 2.4);
      c.stroke();
    }
    c.restore();
  }
  function flipper(game, f) {
    const at = game.pivot(f),
      end = game.tip(f),
      up = f.vel < -3,
      tired = game.dead ? 1 : 1 - game.power;
    const a = Math.atan2(end.y - f.y, end.x - at);
    const body = (o, dy) => {
      c.save();
      c.translate(at, f.y + dy);
      c.rotate(a);
      const l = FLIPPER.len;
      c.beginPath();
      c.arc(0, 0, 13 + o, Math.PI / 2, Math.PI * 1.5);
      c.lineTo(l, -6 - o);
      c.arc(l, 0, 6 + o, -Math.PI / 2, Math.PI / 2);
      c.closePath();
      c.restore();
    };
    if (up) glow(c, end.x, end.y, 46, '#ffd65c', 0.8);
    body(3, 7);
    c.fillStyle = '#04021299';
    c.fill();
    body(2.5, 0);
    c.fillStyle = tired > 0.9 ? '#5b5674' : '#e0287f';
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = '#2a0a28';
    c.stroke();
    body(-3.5, -1);
    c.fillStyle = tired > 0.9 ? '#9a96ad' : fade(c.createLinearGradient(at, f.y - 14, at, f.y + 14), '#fff6da', '#ffd99a', '#d98f58');
    c.fill();
    dot(c, at, f.y, 6, fade(c.createRadialGradient(at - 2, f.y - 2, 0.5, at, f.y, 6), '#fff', '#ffc94d', '#8a5116'), '#4a2208', 1.5);
  }
  // The last arena has a bare floor: no pins, no spinner.
  function cover(game) {
    const slope = (x) => FUNNEL + ((PIVOT - FUNNEL) * (CX - SIDE - Math.abs(CX - x))) / (CX - SIDE - game.half);
    c.save();
    c.globalAlpha = game.box;
    path(c, [BOX.left, BOX.top, BOX.right, BOX.top, BOX.right, slope(BOX.right), CX + game.half, PIVOT, CX - game.half, PIVOT, BOX.left, slope(BOX.left)]);
    c.closePath();
    c.fillStyle = fade(c.createLinearGradient(0, BOX.top, 0, PIVOT), '#22185e', '#3a1c6e', '#5b1a5c');
    c.fill();
    c.clip();
    c.translate(CX, 690);
    for (let i = 0; i < 24; i++) {
      c.rotate(TAU / 24);
      path(c, [0, 0, 24, -320, -24, -320]);
      c.fillStyle = i % 2 ? '#ffffff0b' : '#0000001a';
      c.fill();
    }
    star(c, 0, 0, 50, '#ffd36a20', clock * 0.15);
    dot(c, 0, 0, 74, null, '#ffd36a30', 3);
    dot(c, 0, 0, 84, null, '#5fe9ff22', 2);
    c.restore();
  }
  // Gates slide in and a post rises between the flippers.
  function chamber(game) {
    if (game.phase === 'play') return;
    const s = game.box;
    const mid = (BOX.left + BOX.right) / 2,
      reach = ((BOX.right - BOX.left) / 2) * s;
    c.lineCap = 'round';
    const bar = (points) => {
      for (const [size, style] of [
        [16, '#0a0620'],
        [12, '#b5762a'],
        [7, '#ffe39a'],
        [2.5, '#fff'],
      ]) {
        c.lineWidth = size;
        c.strokeStyle = style;
        path(c, points);
        c.stroke();
      }
    };
    bar([BOX.left, BOX.top, BOX.left + reach, BOX.top]);
    bar([BOX.right, BOX.top, BOX.right - reach, BOX.top]);
    for (const x of [BOX.left, BOX.right]) {
      const slope = FUNNEL + ((PIVOT - FUNNEL) * (Math.abs(CX - SIDE) - Math.abs(CX - x))) / (CX - SIDE - game.half);
      bar([x, BOX.top, x, BOX.top + (slope - BOX.top - 4) * s]);
    }
    if (s > 0.98 && game.phase !== 'win') {
      // How much strength the flippers have left.
      const left = game.dead ? 0 : 4 - game.weak;
      c.save();
      c.translate(mid, BOX.top + 27);
      c.font = `800 13px ${SANS}`;
      c.textAlign = 'right';
      c.textBaseline = 'middle';
      c.fillStyle = '#ffe9b8';
      c.fillText('플리퍼 힘', -8, 0);
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.roundRect(4 + i * 17, -6, 13, 12, 3);
        c.fillStyle = i < left ? ['#ff4d5e', '#ff9d3d', '#ffd84d', '#5cf0a0'][left - 1] : '#ffffff22';
        c.fill();
      }
      c.restore();
    }
    const y = POST.y + (1 - s) * 50;
    c.fillStyle = '#5b2a94';
    c.fillRect(POST.x - 4, y, 8, 80);
    c.fillStyle = '#ffdf94';
    c.fillRect(POST.x - 1.5, y, 3, 80);
    dot(c, POST.x, y, POST.r, fade(c.createRadialGradient(POST.x - 3, y - 3, 1, POST.x, y, POST.r), '#fff7d8', '#ffc94d', '#a2611b'), '#3a1504', 2);
  }

  // ------------------------------------------------------------ what happened
  const put = (type, seconds, o) => effects.length < 170 && effects.push({ type, age: 0, seconds, ...o });
  function sparks(x, y, tint, count, power = 1) {
    if (reduced.matches) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU,
        v = (90 + Math.random() * 230) * power;
      put('spark', 0.35 + Math.random() * 0.4, { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, tint, size: 1.8 + Math.random() * 2.6 });
    }
  }
  function pop(text, x, y, tint = '#ffe36a', size = 30, seconds = 0.9) {
    effects = effects.filter((e) => e.type !== 'pop' || Math.hypot(e.x - x, e.y - y) > 70);
    effects.push({ type: 'pop', age: 0, seconds, text, x, y, tint, size });
  }
  function event(e, game) {
    const few = game.alive.length <= 12,
      n = game.n,
      p = e.p,
      tint = p && !p.metal ? color(p.id, n) : '#dfe8f5';
    const rock = (v) => (shake = Math.max(shake, v));
    switch (e.kind) {
      case 'launch':
      case 'steel':
        recoil = 1;
        aim = game.aim;
        sparks(p.x, p.y, e.kind === 'steel' ? '#dfe8f5' : '#ffcd60', few ? 5 : 2);
        break;
      case 'peg':
        lit.peg.set(e.o, 1);
        break;
      case 'bump':
        lit.bump[bumpers.indexOf(e.o)] = 1;
        if (few) sparks(e.x, e.y, tint, 4);
        if (few && game.piece?.type === 'frenzy') pop('+200', e.x, e.y - 20, '#ffe36a', 20, 0.5);
        rock(few ? 2 : 1);
        break;
      case 'rail':
        lit.rail[p.x < CX ? 0 : 1] = 1;
        break;
      case 'pad':
        lit.pad[e.i] = 1;
        break;
      case 'knock':
        if (e.hard && few) {
          put('ring', 0.25, { x: e.x, y: e.y, size: 34, tint: '#fff' });
          rock(2.5);
        }
        break;
      case 'save':
        put('ring', 0.3, { x: p.x, y: p.y, size: 44, tint: '#ffd65c' });
        sparks(p.x, p.y, '#ffd65c', few ? 7 : 2);
        if (few && e.close) pop('세이브!', p.x, p.y - 40, '#ffe36a', 30);
        break;
      case 'shield':
        put('ring', 0.3, { x: p.x, y: DRAIN - 10, size: 50, tint: '#5cffc0' });
        break;
      case 'hole':
        kicker = 1;
        rock(4);
        break;
      case 'kick':
        sparks(CX, DRAIN - 20, '#ffb648', few ? 16 : 5, 1.5);
        put('ring', 0.4, { x: CX, y: DRAIN - 14, size: 80, tint: '#ffd65c' });
        if (few) pop('킥백!', CX + 135, 748, '#7dffc4', 40);
        rock(6);
        break;
      case 'recharge':
        flash = 0.3;
        rock(9);
        put('wave', 0.7, { x: CX, y: DRAIN, size: 900, tint: '#7dffc4' });
        break;
      case 'piece':
        flash = 0.14;
        break;
      case 'final':
        flash = 0.25;
        rock(8);
        break;
      case 'bumped':
        pop('툭!', p.x, p.y - 34, '#ff8a7a', 34);
        rock(5);
        break;
      case 'pop':
        put('ring', 0.35, { x: POST.x, y: POST.y - 14, size: 60, tint: '#7dffc4' });
        pop('튕겨 났다!', POST.x, POST.y - 70, '#7dffc4', 26);
        break;
      case 'out':
        sparks(p.x, H - 20, tint, few ? 18 : 6, 1.3);
        if (few || game.phase !== 'play') pop('탈락!', p.x + (p.x > (game.alive[0]?.x ?? 0) ? 120 : -120), 806, '#ff6f86', game.phase === 'play' ? 34 : 40, 1);
        rock(game.phase === 'play' ? 6 : 10);
        break;
      case 'win':
        flash = 0.35;
        if (!reduced.matches)
          for (let k = 0; k < 6; k++)
            setTimeout(() => sparks(CX + (Math.random() - 0.5) * 420, 580 + Math.random() * 90, `hsl(${Math.random() * 360} 95% 68%)`, 22, 1.2), 350 + k * 330);
        break;
    }
  }
  function fly(dt) {
    for (const e of effects) {
      e.age += dt;
      const t = e.age / e.seconds;
      if (t >= 1) continue;
      if (e.type === 'spark') {
        e.vy += 520 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        c.globalAlpha = 1 - t;
        dot(c, e.x, e.y, e.size * (1.2 - t * 0.6), e.tint);
      } else if (e.type === 'ring' || e.type === 'wave') {
        c.globalAlpha = (1 - t) * (e.type === 'wave' ? 0.7 : 1);
        dot(c, e.x, e.y, 6 + e.size * t, null, e.tint, e.type === 'wave' ? 26 * (1 - t) + 3 : 7 * (1 - t) + 1);
      }
    }
    c.globalAlpha = 1;
    for (const e of effects) {
      const t = e.age / e.seconds;
      if (e.type !== 'pop' || t >= 1) continue;
      const grow = reduced.matches ? 1 : t < 0.14 ? 0.4 + (t / 0.14) * 0.8 : 1.2 - clamp((t - 0.14) * 3, 0, 0.2),
        size = Math.max(e.size, 17 / cam.z) * grow;
      c.globalAlpha = clamp((1 - t) * 4, 0, 1);
      c.font = `italic 900 ${size}px ${SANS}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const half = c.measureText(e.text).width / 2 + 10,
        x = clamp(e.x, 30 + half, W - 30 - half);
      c.lineJoin = 'round';
      c.lineWidth = size * 0.26;
      c.strokeStyle = '#1b0838';
      c.fillStyle = e.tint;
      c.strokeText(e.text, x, e.y - t * 22);
      c.fillText(e.text, x, e.y - t * 22);
      c.globalAlpha = 1;
    }
    effects = effects.filter((e) => e.age < e.seconds);
  }

  // ------------------------------------------------------------ balls
  const trails = new Map();
  function trail(b, tint) {
    if (reduced.matches) return;
    let list = trails.get(b);
    if (!list) trails.set(b, (list = []));
    const last = list[0];
    if (last && Math.hypot(last[0] - b.dx, last[1] - b.dy) > 90) list.length = 0;
    list.unshift([b.dx, b.dy]);
    if (list.length > 9) list.pop();
    if (b.state !== 'free' || Math.hypot(b.vx, b.vy) < 180) return;
    c.lineCap = 'butt';
    c.strokeStyle = tint;
    for (let i = 1; i < list.length; i++) {
      c.globalAlpha = 0.5 - i * 0.05;
      c.lineWidth = b.r * 1.5 * (1 - i / 10);
      c.beginPath();
      c.moveTo(...list[i - 1]);
      c.lineTo(...list[i]);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  function ball(game, b, plain) {
    const joy = b.state === 'win',
      hop = joy && !reduced.matches ? Math.abs(Math.sin(clock * 6 + b.slot)) * 16 * clamp((game.phaseTime - 0.9) * 3, 0, 1) : 0,
      x = b.dx,
      y = b.dy - hop,
      r = b.r;
    c.save();
    if (b.state === 'hole') {
      // Shaking in the monster's throat until the spring lets go.
      c.translate(Math.sin(clock * 60) * 3, -4 + Math.cos(clock * 47) * 2);
    }
    dot(c, x + 4, b.dy + 7, r, '#04021277');
    c.drawImage(orb(hue(b.id, game.n)), x - r * 1.14, y - r * 1.14, r * 2.28, r * 2.28);
    if (!plain) {
      const doom = b.y > PIVOT - 6 || b.state === 'dance' || b.state === 'hole' || b.fell;
      c.translate(x, y);
      if (b.state === 'dance' && !reduced.matches) c.rotate(Math.sin((b.long - b.t) * 15) * 0.35);
      face(c, b, joy ? 'joy' : doom ? 'fear' : game.time - b.byAt < 0.25 ? 'hit' : 'idle');
    }
    c.restore();
    if (b.life > 0 && game.phase !== 'win') {
      // The gold ring is the one kick-back this ball still has.
      c.save();
      c.translate(x, y);
      c.rotate(clock * 2.4 + b.slot);
      c.lineWidth = 3;
      c.strokeStyle = '#ffd65c';
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.arc(0, 0, r + 5, (i * TAU) / 3, (i * TAU) / 3 + 1.55);
        c.stroke();
      }
      c.restore();
    }
  }
  function names(game, list, leader, plain) {
    const scale = cam.z;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (plain) {
      const size = Math.max(11 / scale, 15);
      c.font = `900 ${size}px Arial`;
      c.lineWidth = 4;
      c.lineJoin = 'round';
      c.strokeStyle = '#150a30';
      c.fillStyle = '#fff';
      for (const b of list) {
        c.strokeText(b.id + 1, b.dx, b.dy + 0.5);
        c.fillText(b.id + 1, b.dx, b.dy + 0.5);
      }
      return;
    }
    const font = Math.max(13 / scale, 17),
      height = font * 1.4,
      boxes = [],
      limit = list.length <= 4 ? 10 : 6;
    c.font = `800 ${font}px ${SANS}`;
    for (const b of list) {
      const full = Array.from(b.label),
        text = full.length > limit ? full.slice(0, limit - 3).join('') + '…' + full.slice(-2).join('') : b.label,
        width = c.measureText(text).width + font * 0.9;
      const x = clamp(b.dx, 30 + width / 2, W - 30 - width / 2);
      const free = (y) => boxes.every((o) => Math.abs(o.x - x) > (o.width + width) / 2 + 2 || Math.abs(o.y - y) > height + 1);
      const crowned = b === leader ? 13 : 0,
        above = b.dy - b.r - height * 0.62 - 6 - crowned,
        below = b.dy + b.r + height * 0.62 + 5;
      const first = b.y < 90 || b.state === 'win' ? [below, above] : [above, below];
      const y = b.state === 'win' ? below : (first.find(free) ?? first[0]);
      boxes.push({ x, y, width });
      c.beginPath();
      c.roundRect(x - width / 2, y - height / 2, width, height, font * 0.35);
      c.fillStyle = '#0d0628e6';
      c.fill();
      c.lineWidth = Math.max(1.4, 1.1 / scale);
      c.strokeStyle = color(b.id, game.n);
      c.stroke();
      c.fillStyle = '#fff';
      c.fillText(text, x, y + font * 0.06);
      if (b === leader && b.state !== 'win') crown(c, b.dx, b.dy - b.r - 7, 0.72);
    }
  }

  // ------------------------------------------------------------ camera and surroundings
  let backdrop;
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, Math.max(1.25, devicePixelRatio || 1), 2300 / Math.max(w, h));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!board) paint();
    backdrop = sheet(Math.ceil(w), Math.ceil(h));
    const g = backdrop.getContext('2d');
    g.fillStyle = fade(g.createLinearGradient(0, 0, 0, h), '#0b0728', '#1a0f45', '#2a1257', '#12062b');
    g.fillRect(0, 0, w, h);
    let seed = 5;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 150; i++) dot(g, rand() * w, rand() * h * 0.8, 0.4 + rand() * 1.3, i % 3 ? '#ffffff77' : '#a9d8ff99');
    glow(g, w * 0.08, h * 0.55, w * 0.3, '#0fa8d8', 0.35);
    glow(g, w * 0.92, h * 0.55, w * 0.3, '#e2259b', 0.35);
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1,
        x = w / 2 + side * (h * 0.44 + rand() * w * 0.3),
        y = h * (0.62 + rand() * 0.4),
        r = 26 + rand() * 56;
      dot(g, x, y, r, i % 3 ? '#21104a' : '#2d1763');
    }
    const room = (w - (h * W) / (H + 74)) / 2;
    if (room > 130) {
      monster(g, room * 0.46, h * 0.83, Math.min(room * 0.3, h * 0.11), '#5a3aa8', true);
      monster(g, w - room * 0.46, h * 0.83, Math.min(room * 0.3, h * 0.11), '#c04fb0', false);
    }
    cam = null;
  }
  // Two spectators from the cabinet art.
  function monster(g, x, y, r, tint, horns) {
    g.save();
    g.translate(x, y);
    g.scale(r / 50, r / 50);
    g.lineWidth = 4;
    g.lineJoin = 'round';
    g.strokeStyle = '#140830';
    const blob = (points, fill) => {
      path(g, points);
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      g.stroke();
    };
    if (horns)
      for (const s of [-1, 1]) {
        blob([s * 16, -40, s * 34, -72, s * 38, -30], '#ffe0a0');
        blob([s * 44, -8, s * 84, -34, s * 76, -6, s * 88, 8, s * 46, 22], '#40277f');
      }
    else for (const s of [-1, 1]) dot(g, s * 50, 6, 13, tint, '#140830', 4);
    g.beginPath();
    g.arc(0, 0, 50, Math.PI, 0);
    g.lineTo(50, 44);
    for (let i = 0; i < 4; i++) g.quadraticCurveTo(37 - i * 25, i % 2 ? 62 : 58, 25 - i * 25, 44);
    g.closePath();
    g.fillStyle = tint;
    g.fill();
    g.stroke();
    glow(g, -12, -22, 34, '#ffffff', 0.25);
    const look = horns ? 5 : -5;
    for (const s of [-1, 1]) {
      dot(g, s * 18, -8, 13, '#fffbe6', '#140830', 3);
      dot(g, s * 18 + look, -9, 6, '#140830');
      dot(g, s * 33, 12, 6, '#ff7fb066');
    }
    g.beginPath();
    g.arc(0, 12, 14, 0, Math.PI);
    g.closePath();
    g.fillStyle = '#3a0b2c';
    g.fill();
    g.stroke();
    if (horns) blob([-9, 12, -3, 12, -6, 20], '#fff');
    g.restore();
  }
  function look(game, dt, lobby) {
    // Room is kept at the top for the score panel.
    const fit = Math.min(w / (W + 14), h / (H + 74));
    let x = CX,
      y = (H - 62) / 2,
      z = fit,
      speed = 5;
    if (!lobby && game.phase !== 'play') {
      z = Math.min(w / 590, h / 440);
      y = 712;
      speed = 3;
      const doomed = game.phase === 'duel' && game.alive.find((b) => b.state === 'dance' || b.state === 'hole' || (b.close && b.y > PIVOT - 10));
      if (doomed) {
        z = Math.min(z * 1.2, w / 548);
        y = 752;
        x = CX + (doomed.x - CX) * 0.25;
        speed = 7;
      }
      if (game.phase === 'win') {
        z *= game.goal === 1 && game.phaseTime > 0.4 ? 1.3 : 1;
        y = game.goal === 1 && game.phaseTime > 0.4 ? 664 : 700;
      }
    }
    // Nothing of interest lies below the mouth.
    if (!lobby && game.phase !== 'play') y = Math.min(y, H + 14 - h / 2 / z);
    const u = cam && !reduced.matches ? 1 - Math.exp(-dt * speed) : 1;
    cam ??= { x, y, z };
    cam.x += (x - cam.x) * u;
    cam.y += (y - cam.y) * u;
    cam.z += (z - cam.z) * u;
  }
  function reset() {
    effects = [];
    shake = flash = dusk = aim = recoil = 0;
    lit.bump.fill(0);
    lit.pad.fill(0);
    lit.rail.fill(0);
    lit.peg.clear();
    trails.clear();
    cam = null;
  }
  const still = {
    alive: [],
    steel: [],
    flippers: [
      { dir: 1, y: PIVOT, angle: FLIPPER.rest, vel: 0 },
      { dir: -1, y: PIVOT, angle: FLIPPER.rest, vel: 0 },
    ],
    half: 88,
    power: 1,
    phase: 'play',
    shield: true,
    spin: 0,
    time: 0,
    length: 1,
    pivot: (f) => CX - f.dir * 88,
    tip: (f) => ({ x: CX - f.dir * 88 + Math.cos(f.angle) * FLIPPER.len * f.dir, y: f.y + Math.sin(f.angle) * FLIPPER.len }),
  };
  function draw(match, dt = 0, alpha = 1, crowd = []) {
    if (!w || !h) return;
    const lobby = !match,
      game = match || still;
    clock += dt;
    if (lobby) {
      still.spin = clock * 1.2;
      still.n = crowd.length;
      aim = Math.sin(clock * 0.8) * 0.7;
    }
    recoil = Math.max(0, recoil - dt * 7);
    lit.bump.forEach((v, i) => (lit.bump[i] = Math.max(0, v - dt * 5)));
    lit.pad.forEach((v, i) => (lit.pad[i] = Math.max(0, v - dt * 5)));
    lit.rail.forEach((v, i) => (lit.rail[i] = Math.max(0, v - dt * 3)));
    kicker = Math.max(0, kicker - dt * 2);
    const last = !lobby && game.phase !== 'play';
    dusk += ((last ? 1 : 0) - dusk) * Math.min(1, dt * 2.4);
    look(game, dt, lobby);
    c.drawImage(backdrop, 0, 0, w, h);
    c.save();
    shake = reduced.matches ? 0 : Math.max(0, shake - dt * 30);
    const tilt = game.piece?.type === 'tilt' && !reduced.matches ? game.lean / 980 : 0;
    c.translate(w / 2 + shake * Math.sin(clock * 91) + tilt * 11, h / 2 + shake * Math.cos(clock * 73));
    c.rotate(tilt * 0.035);
    c.scale(cam.z, cam.z);
    c.translate(-cam.x, -cam.y);
    c.drawImage(board, 0, 0, W, H);
    for (const [p, v] of lit.peg) {
      dot(c, p.x, p.y, p.r + 6 * v, `rgba(255,248,190,${v * 0.85})`);
      if (v - dt * 4 <= 0) lit.peg.delete(p);
      else lit.peg.set(p, v - dt * 4);
    }
    jumps(game);
    const wild = game.piece?.type === 'frenzy';
    bumpers.forEach((o, i) => bumper(o, i, wild));
    spinner(game);
    cannon();
    if (game.pull > 0) {
      // Rings that run into the mouth: it is sucking.
      for (let k = 0; k < 3; k++) {
        const u = 1 - ((clock * 1.4 + k / 3) % 1);
        c.globalAlpha = 0.5 * (1 - u);
        c.beginPath();
        c.ellipse(CX, 872 - u * 130, 40 + u * 170, 10 + u * 34, 0, 0, TAU);
        c.lineWidth = 4;
        c.strokeStyle = '#ff7a9a';
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    if (dusk > 0.01) {
      // Lights out above the last arena.
      c.fillStyle = `rgba(6,2,22,${0.66 * dusk})`;
      c.beginPath();
      c.rect(-900, -900, W + 1800, H + 1800);
      c.moveTo(BOX.left, BOX.top);
      c.lineTo(BOX.left, H + 100);
      c.lineTo(BOX.right, H + 100);
      c.lineTo(BOX.right, BOX.top);
      c.closePath();
      c.fill('evenodd');
      glow(c, CX, 730, 330, '#ffdf9a', 0.16 * dusk);
    }
    maw(game);
    if (last) cover(game);
    rails(game);
    chamber(game);
    for (const f of game.flippers) flipper(game, f);
    shield(game);
    const list = game.alive.filter((b) => b.state !== 'wait');
    for (const b of [...list, ...game.steel]) {
      b.dx = b.px + (b.x - b.px) * alpha;
      b.dy = b.py + (b.y - b.py) * alpha;
    }
    // The last arena is small: seven name tags would already cover it.
    const plain = list.length > (last ? 6 : 12);
    for (const b of list) trail(b, color(b.id, game.n));
    for (const b of game.steel) {
      trail(b, '#cfd8e6');
      dot(c, b.dx + 4, b.dy + 7, b.r, '#04021277');
      c.drawImage(metal(), b.dx - b.r * 1.12, b.dy - b.r * 1.12, b.r * 2.24, b.r * 2.24);
    }
    for (const b of list) ball(game, b, plain);
    if (!lobby) {
      // Fallen balls disappear down the throat.
      for (const b of game.out) {
        if (b.t > 0.6) continue;
        const r = b.r * (1 - b.t);
        c.globalAlpha = 1 - b.t / 0.6;
        c.drawImage(orb(hue(b.id, game.n)), CX + (b.x - CX) * (1 - b.t) - r, b.y + b.t * 60 - r, r * 2, r * 2);
        c.globalAlpha = 1;
      }
      const leader = list.length > 1 && game.time > 3 && game.phase === 'play' ? game.ranked()[0] : null;
      if (game.phase === 'win' && game.goal === 1) {
        const b = list[0];
        crown(c, b.dx, b.dy - b.r - 9 - Math.abs(Math.sin(clock * 6 + b.slot)) * 16 * clamp((game.phaseTime - 0.9) * 3, 0, 1), 1.05);
      }
      names(game, list, leader, plain);
    } else lobbyCrowd(crowd);
    fly(dt);
    c.restore();
    if (flash > 0) {
      if (!reduced.matches) {
        c.fillStyle = `rgba(255,246,226,${flash})`;
        c.fillRect(0, 0, w, h);
      }
      flash = Math.max(0, flash - dt * 1.4);
    }
  }
  // Before the start everybody floats above the table, so the roster can be checked.
  function lobbyCrowd(crowd) {
    const n = crowd.length;
    if (!n) return;
    const cols = Math.min(n, n > 24 ? 12 : n > 12 ? 8 : n > 4 ? Math.ceil(n / 2) : n),
      r = n > 24 ? 14 : 19,
      list = crowd.map((label, id) => {
        const row = Math.floor(id / cols),
          inRow = Math.min(cols, n - row * cols),
          x = CX + ((id % cols) - (inRow - 1) / 2) * Math.min(130, 640 / cols),
          y = (n > 12 ? 440 : 466) + row * (n > 12 ? 40 : 84) + Math.sin(clock * 2 + id) * 4;
        return { id, slot: id, label, x, y, dx: x, dy: y, r, vx: Math.sin(clock + id), vy: 0.3, state: 'free', life: 0, byAt: -9 };
      });
    c.fillStyle = '#0c0628a8';
    c.beginPath();
    c.roundRect(75, 407, W - 150, Math.ceil(n / cols) * (n > 12 ? 40 : 84) + (n > 12 ? 26 : 12), 26);
    c.fill();
    for (const b of list) ball(still, b, n > 12);
    names(still, list, null, n > 12);
  }
  return { resize, reset, event, draw, portrait, color, orb };
})();
