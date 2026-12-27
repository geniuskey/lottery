// Static scenery and reusable sprites. The moving pieces share one projection.
const DiskArt = (() => {
  const tau = Math.PI * 2;
  const tilt = 0.64;
  function canvas(w, h) {
    const image = document.createElement('canvas');
    image.width = w;
    image.height = h;
    return image;
  }
  function gradient(g, ...colors) {
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function ellipse(c, x, y, rx, ry, fill, stroke, width = 1) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, tau);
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
  function polygon(c, color, ...points) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.closePath();
    c.fill();
  }
  function halo(c, x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function planet(c, x, y, r, rings) {
    c.save();
    c.translate(x, y);
    c.rotate(rings ? -0.4 : 0.4);
    c.scale(r / 100, r / 100);
    halo(c, 0, 0, 183, rings ? '#579affbb' : '#ff51c78c');
    function band(start) {
      for (const [size, color, width] of [
        [161, '#625bff', 21],
        [159, '#b2aeff', 10],
        [180, '#a792ff', 2],
        [140, '#ff83fc', 4],
      ]) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.ellipse(0, 0, size, size * 0.21, 0, start, start + Math.PI);
        c.stroke();
      }
    }
    if (rings) band(Math.PI);
    const colors = rings
      ? ['#87f6ff', '#4c78fc', '#6a39db', '#251069']
      : ['#ffed93', '#ff8057', '#da238b', '#550f89'];
    ellipse(c, 0, 0, 100, 100, gradient(c.createLinearGradient(10, -99, -15, 90), ...colors), colors[0], 1.5);
    c.save();
    c.clip();
    for (const [h, t] of [
      [-71, 4],
      [-56, 12],
      [-37, 3],
      [-25, 5],
      [12, 21],
      [41, 7],
      [60, 4],
    ]) {
      c.beginPath();
      c.moveTo(-120, h);
      c.quadraticCurveTo(0, h + 44, 120, h);
      c.lineTo(120, h + t);
      c.quadraticCurveTo(0, h + 44 + t, -120, h + t);
      c.fillStyle = '#fffffe20';
      c.fill();
    }
    ellipse(
      c,
      -35,
      34,
      120,
      120,
      gradient(c.createLinearGradient(65, -80, -43, 90), '#32115800', '#19045aab'),
    );
    c.restore();
    if (rings) band(0);
    c.restore();
  }
  function sky(c, w, h) {
    let seed = 23;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const unit = Math.min(w, h * 1.3);
    const horizon = h * 0.62;
    c.fillStyle = gradient(
      c.createLinearGradient(0, 0, 0, horizon),
      '#08092d',
      '#21105a',
      '#55209f',
      '#c535c9',
      '#ff749c',
    );
    c.fillRect(0, 0, w, horizon);
    halo(c, w * 0.12, h * 0.38, unit * 0.47, '#3745efa6');
    halo(c, w * 0.91, h * 0.48, unit * 0.49, '#fe198bc4');
    for (let i = 0; i < 480; i++) {
      const x = random() * w,
        y = random() * horizon,
        s = ((0.38 + random()) * unit) / 1000;
      c.globalAlpha = 0.35 + random() * 0.65;
      if (i % 15 === 0) {
        halo(c, x, y, s * 10, '#9acbff9e');
        polygon(
          c,
          '#fff',
          x,
          y - s * 6,
          x + s,
          y - s,
          x + s * 4,
          y,
          x + s,
          y + s,
          x,
          y + s * 6,
          x - s,
          y + s,
          x - s * 4,
          y,
          x - s,
          y - s,
        );
      } else ellipse(c, x, y, s, s, i % 2 ? '#fff' : '#89bcff');
    }
    c.globalAlpha = 1;
    for (const [u, v, size, color] of [
      [0.23, 0.15, 0.15, '#fe62ef'],
      [0.04, 0.31, 0.12, '#63faff'],
      [0.78, 0.23, 0.17, '#c98fff'],
      [0.92, 0.11, 0.08, '#ff5ccf'],
      [0.72, 0.085, 0.09, '#64cfff'],
      [0.08, 0.08, 0.07, '#a0adff'],
    ]) {
      const x = w * u,
        y = h * v,
        l = unit * size;
      polygon(
        c,
        gradient(c.createLinearGradient(x, y, x + l, y - l * 0.47), '#ffffff', color, color + '00'),
        x,
        y,
        x + l,
        y - l * 0.5,
        x + l,
        y - l * 0.46,
      );
      halo(c, x, y, l * 0.09, color + 'cc');
    }
    const compact = w < 625 && h > w * 0.62;
    planet(c, 0.119 * w, (compact ? 0.347 : 0.238) * h, unit * (compact ? 0.056 : 0.069), true);
    planet(c, 0.883 * w, (compact ? 0.344 : 0.258) * h, unit * (compact ? 0.038 : 0.045), false);
    for (let layer = 0; layer < 3; layer++) {
      let x = -0.12 * unit,
        y = horizon - h * 0.16;
      while (x < w) {
        const end = x + unit * (0.03 + random() * 0.097);
        const top = horizon - h * (0.08 + 0.15 * random() - 0.058 * layer);
        const base = (x + end) / 2 + unit * (random() - 0.5) * 0.18;
        const light = ['#b855d1', '#6925ae', '#2a1867'][layer];
        const dark = ['#7932b5', '#391580', '#150e48'][layer];
        polygon(c, dark, x, y, end, top, end, horizon + 1, x, horizon + 1);
        polygon(c, light, x, y, end, top, base, horizon);
        polygon(c, '#ff9ef64a', x, y, end, top, end, top + 2);
        x = end;
        y = top;
      }
    }
    c.fillStyle = gradient(c.createLinearGradient(0, horizon, 0, h), '#531385', '#1b0c50', '#08092b');
    c.fillRect(0, horizon, w, h - horizon);
    c.save();
    c.strokeStyle = '#9838ff88';
    c.lineWidth = 1.3;
    c.beginPath();
    for (let i = -24; i <= 24; i++) {
      c.moveTo(w * 0.5 + i * unit * 0.024, horizon);
      c.lineTo(w * 0.5 + i * unit * 0.14, h);
    }
    for (let i = 0; i <= 14; i++) {
      const y = horizon + (h - horizon) * (i / 14) ** 2.6;
      c.moveTo(0, y);
      c.lineTo(w, y);
    }
    c.stroke();
    c.restore();
    halo(c, w * 0.25, h * 0.76, unit * 0.3, '#0a7cff9c');
    halo(c, w * 0.77, h * 0.76, unit * 0.3, '#ff11bd81');
  }

  let deck;
  function platform() {
    if (deck) return deck;
    deck = canvas(2160, 1580);
    const c = deck.getContext('2d');
    c.scale(2, 2);
    c.translate(540, 360);
    const rim = gradient(
      c.createLinearGradient(-375, 0, 375, 0),
      '#17eeff',
      '#178fff',
      '#9e61ff',
      '#ff37de',
      '#ff285c',
    );
    const core = gradient(
      c.createLinearGradient(-375, 0, 375, 0),
      '#bcffff',
      '#9fffff',
      '#ffdeff',
      '#ffe1ff',
      '#ffbaba',
    );
    function ring(r, y, width, color, blur = 0, start = 0, end = tau) {
      c.beginPath();
      c.ellipse(0, y, r, r * tilt, 0, start, end);
      c.shadowColor = typeof color === 'string' ? color : '#863aff';
      c.shadowBlur = blur;
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
      c.shadowBlur = 0;
    }
    function disk(r, y, fill) {
      ellipse(c, 0, y, r, r * tilt, fill);
    }
    // The edge is built from stacked metallic panels, light pipes and vents.
    disk(468, 58, '#060526');
    ring(462, 59, 6, rim, 22);
    const wall = gradient(
      c.createLinearGradient(-490, 0, 490, 0),
      '#153c9c',
      '#211759',
      '#080b27',
      '#321453',
      '#481459',
    );
    for (let y = 48; y >= 0; y -= 3) disk(485, y, wall);
    ring(481, 40, 4, '#090a29');
    ring(482, 26, 18, '#070522');
    ring(482, 26, 10, rim, 18);
    ring(482, 26, 3, core);
    for (let i = 1; i < 12; i++) {
      const a = (i * Math.PI) / 12;
      for (let j = -1; j <= 1; j++) {
        const t = a + j * 0.018,
          x = 484 * Math.cos(t),
          y = 484 * tilt * Math.sin(t);
        const end = x - 8 * Math.sin(t),
          dx = 4.7 * Math.sin(t),
          dy = 4.7 * tilt * Math.cos(t);
        polygon(
          c,
          j ? '#444375' : '#090822',
          x - dx,
          y + dy,
          x + dx,
          y - dy,
          end + dx,
          y + 44 - dy,
          end - dx,
          y + 44 + dy,
        );
      }
    }
    disk(486, 0, '#101039');
    ring(483, 0, 5, '#8788ed');
    ring(476, 0, 4, rim);
    ring(462, 0, 17, '#2d2463');
    for (let i = 0; i < 24; i++) {
      const a = (i * tau) / 24,
        b = a + tau / 24;
      ring(462, 0, 15, '#0a0c2a', 0, a + 0.009, b - 0.009);
      ring(462, 0, 8, rim, 10, a + 0.024, b - 0.024);
      ring(462, 0, 3, core, 0, a + 0.024, b - 0.024);
    }
    ring(448, 0, 3, '#4f4590');
    const floor = gradient(c.createRadialGradient(0, 0, 30, 0, 0, 430), '#29255d', '#191944', '#0b1035');
    c.save();
    c.scale(1, tilt);
    ellipse(c, 0, 0, 430, 430, floor);
    c.clip();
    halo(c, -408, 0, 340, '#0173d5ad');
    halo(c, 408, 0, 340, '#ad176faa');
    c.strokeStyle = '#8aaafb1b';
    c.lineWidth = 1.3;
    c.beginPath();
    for (let i = -10; i <= 10; i++) {
      const x = i * 47;
      c.moveTo(x, -430);
      c.lineTo(x, 430);
      c.moveTo(-430, x);
      c.lineTo(430, x);
    }
    c.stroke();
    for (const r of [105, 116, 335, 394]) ellipse(c, 0, 0, r, r, null, '#9bafff42', r === 105 ? 4 : 2);
    for (let i = 0; i < 120; i++) {
      c.rotate(tau / 120);
      c.fillStyle = i % 5 ? '#a1a6ff70' : '#c7cfffaa';
      c.fillRect(-1.4, 399, 2.8, i % 5 ? 7 : 15);
    }
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      for (let j = 0; j < 3; j++) {
        const y = 372 - j * 22;
        polygon(c, '#a7adff66', -27, y, 0, y - 15, 27, y, 27, y + 10, 0, y - 5, -27, y + 10);
      }
    }
    polygon(c, '#909fff59', 12, -82, -57, 13, -11, 13, -27, 80, 57, -16, 11, -16, 35, -82);
    c.restore();
    ring(430, 0, 18, rim, 36);
    ring(430, 0, 8, rim, 10);
    ring(430, 0, 4, core);
    return deck;
  }

  // The same platform with pieces of its rim missing. The sprite is cut, then the solid body
  // is filled in from behind, so front notches show a wall and back notches show the sky.
  const SECTOR = tau / DiskBattle.SECTORS,
    INNER = DiskBattle.radius - DiskBattle.BITE;
  let broken = null,
    brokenKey;
  function wedge(c, i, inner = INNER, outer = 492) {
    c.beginPath();
    c.ellipse(0, 0, outer, outer * tilt, 0, i * SECTOR, (i + 1) * SECTOR);
    c.ellipse(0, 0, inner, inner * tilt, 0, (i + 1) * SECTOR, i * SECTOR, true);
    c.closePath();
  }
  // `need` is the size on the screen. The next larger of a few sizes is painted, so that a
  // moving camera does not repaint it all the time. At rest it is painted at just that size.
  function deckWith(sectors, need, exact) {
    let mask = 0,
      k = 2;
    while (k / 1.2 >= need && k > 0.3) k /= 1.2;
    if (exact) k = need;
    sectors.forEach((s, i) => (mask |= s.gone ? 1 << i : 0));
    if (mask + '/' + k === brokenKey) return broken;
    brokenKey = mask + '/' + k;
    broken = canvas(Math.ceil(1080 * k), Math.ceil(790 * k));
    const c = broken.getContext('2d');
    c.drawImage(platform(), 0, 0, broken.width, broken.height);
    if (!mask) return broken;
    c.setTransform(k, 0, 0, k, 540 * k, 360 * k);
    c.globalCompositeOperation = 'destination-out';
    const gone = sectors.flatMap((s, i) => (s.gone ? [i] : []));
    for (const i of gone) {
      const front = Math.sin((i + 0.5) * SECTOR) > 0;
      for (let y = 0; y <= (front ? 84 : 0); y += 6) {
        c.save();
        c.translate(0, y);
        wedge(c, i, INNER, 496);
        c.fill();
        c.restore();
      }
    }
    // Cutting the front also hits the neighbours' floor, so that is put back.
    c.globalCompositeOperation = 'source-over';
    c.save();
    c.beginPath();
    sectors.forEach((s, i) => {
      const r = s.gone ? INNER : 487;
      c.ellipse(0, 0, r, r * tilt, 0, i * SECTOR, (i + 1) * SECTOR);
    });
    c.closePath();
    c.clip();
    c.drawImage(platform(), -540, -360, 1080, 790);
    c.restore();
    c.globalCompositeOperation = 'destination-over';
    for (let y = 0; y <= 48; y += 3) {
      c.beginPath();
      sectors.forEach((s, i) => {
        const r = s.gone ? INNER : 484;
        c.ellipse(0, y, r, r * tilt, 0, i * SECTOR, (i + 1) * SECTOR);
      });
      c.closePath();
      c.fillStyle = y < 4 ? '#8a4a6e' : y > 30 ? '#0b0a26' : '#2a1c5c';
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    c.lineJoin = 'round';
    for (const [width, tint, blur] of [
      [9, '#ff5a2e', 20],
      [3, '#ffe2a8', 0],
    ]) {
      c.lineWidth = width;
      c.strokeStyle = c.shadowColor = tint;
      c.shadowBlur = (blur * k) / 2;
      for (const i of gone) {
        const [a, b] = [i * SECTOR, (i + 1) * SECTOR],
          at = (r, t) => [r * Math.cos(t), r * tilt * Math.sin(t)];
        c.beginPath();
        if (sectors[(i + 15) % 16].gone) c.moveTo(...at(INNER, a));
        else c.moveTo(...at(470, a));
        c.ellipse(0, 0, INNER, INNER * tilt, 0, a, b);
        if (!sectors[(i + 1) % 16].gone) c.lineTo(...at(470, b));
        c.stroke();
      }
      c.shadowBlur = 0;
    }
    return broken;
  }

  // Hue, saturation, lightness for the different disk finishes.
  const hues = [186, 346, 265, 40, 155, 215, 17, 309, 83, 235, 56, 170];
  const color = (id) => 'hsl(' + hues[id % hues.length] + ' 100% 65%)';
  const cache = new Map();
  // Faces that every disk shares, whatever its everyday look.
  function mood(c, face, line, ink) {
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(sign, 1);
      ellipse(c, 57, 5, 12, 6, '#ff6e99b0');
      if (face === 'joy') {
        line(20, -12, 28, -24, 37, -27, 46, -24, 53, -12);
      } else if (face === 'hang') {
        line(22, -34, 50, -25);
        line(24, -14, 49, -19);
        line(24, -20, 49, -12);
      } else if (face === 'dizzy') {
        line(24, -29, 48, -7);
        line(48, -29, 24, -7);
      } else {
        ellipse(c, 36, -20, 17, 19, '#fff', ink, 5);
        ellipse(c, 34, face === 'scream' ? -26 : -14, 6, 7, ink);
        if (face === 'fear') line(20, -43, 45, -50);
      }
      c.restore();
    }
    if (face === 'joy') {
      c.beginPath();
      c.moveTo(-24, -2);
      c.quadraticCurveTo(0, 6, 24, -2);
      c.quadraticCurveTo(20, 29, 0, 29);
      c.quadraticCurveTo(-20, 29, -24, -2);
      c.fillStyle = ink;
      c.fill();
      ellipse(c, 0, 20, 12, 7, '#ff749f');
    } else if (face === 'scream') {
      ellipse(c, 0, 14, 17, 18, ink);
      ellipse(c, 0, 23, 10, 6, '#ff749f');
    } else if (face === 'hang') {
      c.fillStyle = '#fff';
      c.strokeStyle = ink;
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(-19, 3, 38, 16, 6);
      c.fill();
      c.stroke();
      line(-7, 4, -7, 18);
      line(7, 4, 7, 18);
    } else line(-18, 12, -9, 6, 0, 12, 9, 6, 18, 12);
  }
  // A floating cartoon glove; (x, y) is the middle of the palm.
  function glove(c, x, y, s, angle = 0, tint = '#43f6ff') {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(s, s);
    c.lineWidth = 3;
    c.strokeStyle = '#140d34';
    c.fillStyle = tint;
    c.beginPath();
    c.roundRect(-8, 5, 16, 8, 3);
    c.fill();
    c.stroke();
    c.fillStyle = '#fff';
    c.beginPath();
    c.roundRect(-11, -11, 22, 19, 8);
    c.fill();
    c.stroke();
    c.lineWidth = 2;
    c.beginPath();
    for (const x of [-4, 3.5]) {
      c.moveTo(x, -10);
      c.lineTo(x, -3);
    }
    c.stroke();
    c.restore();
  }
  function crown(c, x, y, s) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.lineJoin = 'round';
    c.lineWidth = 4;
    c.strokeStyle = '#4a1d08';
    c.fillStyle = gradient(c.createLinearGradient(0, -28, 0, 10), '#fff3a1', '#ffc42e', '#e2790f');
    c.beginPath();
    for (const [px, py] of [
      [-30, 8],
      [-35, -20],
      [-17, -7],
      [0, -30],
      [17, -7],
      [35, -20],
      [30, 8],
    ])
      c.lineTo(px, py);
    c.closePath();
    c.stroke();
    c.fill();
    for (const [px, py, tint] of [
      [-16, 2, '#3fe7ff'],
      [0, 2, '#ff4f91'],
      [16, 2, '#3fe7ff'],
    ])
      ellipse(c, px, py, 4, 4, tint);
    c.restore();
  }
  function sprite(id, face = 'idle') {
    const key = (id % hues.length) + face;
    if (cache.has(key)) return cache.get(key);
    const image = canvas(256, 224),
      c = image.getContext('2d');
    c.translate(128, 125);
    const hue = hues[id % hues.length];
    const paint = (l, shift = 0) => 'hsl(' + (hue + shift) + ' 98% ' + l + '%)';
    const shade = hue < 75 || hue > 300 ? -14 : 17;
    const side = gradient(
      c.createLinearGradient(-100, 0, 100, 0),
      paint(33),
      paint(61),
      paint(49, shade),
      paint(31, shade),
      paint(50),
      paint(25, shade),
    );
    ellipse(c, 0, 15, 105, 70, '#080624', '#080624', 4);
    for (let y = 11; y >= -22; y -= 3) ellipse(c, 0, y, 102, 69, side);
    ellipse(c, 0, -21, 101, 69, paint(62), paint(88), 4);
    const cap = gradient(
      c.createLinearGradient(0, -89, 0, 47),
      paint(82),
      paint(59),
      paint(49, shade * 0.45),
    );
    ellipse(c, 0, -24, 94, 62, cap, paint(42, shade), 3);
    ellipse(c, -2, -28, 89, 57, null, '#ffffff6e', 2);
    c.save();
    c.rotate(-0.33);
    ellipse(c, -23, -79, 26, 6, '#ffffffcd');
    ellipse(c, -57, -72, 5, 4, '#ffffffde');
    c.restore();
    if (face === 'number') {
      cache.set(key, image);
      return image;
    }
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const ink = '#140d34';
    function line(...pts) {
      c.strokeStyle = ink;
      c.lineWidth = 6;
      c.beginPath();
      for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
      c.stroke();
    }
    const style = id % 6;
    const moods = { hang: 1, scream: 1, joy: 1, fear: 1, dizzy: 1 };
    if (moods[face]) mood(c, face, line, ink);
    else {
      for (const sign of [-1, 1]) {
        c.save();
        c.scale(sign, 1);
        ellipse(c, 57, 5, 12, 6, '#ff6e99b0');
        if (face === 'hit') line(47, -32, 25, -17, 47, -7);
        else if (face === 'dash' || style === 0 || style === 4) {
          ellipse(c, 35, -16, 10, 15, ink);
          ellipse(c, 37, -21, 3.5, 4, 'white');
          line(20, -20, 53, -37);
        } else if (style === 2) {
          polygon(c, ink, 0, -28, 65, -31, 56, -4, 26, 0, 11, -18, 0, -18);
          line(0, -27, 62, -29, 56, -7, 46, -2, 23, -3, 12, -20);
          polygon(c, '#a2deff', 31, -24, 42, -24, 27, -8, 21, -14);
        } else if (style === 3 || (style === 5 && sign === 1)) line(21, -12, 35, -26, 48, -12);
        else {
          ellipse(c, 35, -17, 11, 17, ink);
          ellipse(c, 37, -24, 4.5, 5, 'white');
        }
        c.restore();
      }
      if (face === 'hit') ellipse(c, 0, 10, 11, 13, ink);
      else if (style === 1 || style === 3 || style === 4) {
        ellipse(c, 0, 10, 17, 14, ink);
        ellipse(c, 0, 16, 10, 5, '#ff749f');
      } else {
        c.beginPath();
        c.moveTo(-15, 4);
        c.quadraticCurveTo(0, style === 2 ? 22 : 27, 17, style === 2 ? 0 : 4);
        c.strokeStyle = ink;
        c.lineWidth = 6;
        c.stroke();
      }
    }
    cache.set(key, image);
    return image;
  }
  function portrait(node, id) {
    node.width = 216;
    node.height = 192;
    const ctx = node.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sprite(id), -20, -16);
  }
  return { sky, platform, deckWith, wedge, INNER, tilt, sprite, portrait, color, ellipse, glove, crown };
})();
