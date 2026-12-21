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

  function animal(id, pose) {
    const stunned = pose === 2;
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
          stunned ? 24 : 17,
          stunned ? 110 : 115 + pose * side * 4,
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
        if (stunned) oval(42, 85, 10, 17, light, 4, 0.9);
        else oval(34, 94 - pose * side * 9, 10, 16, light, 4, pose * side * 0.7 - 0.65);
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
        if (stunned) {
          g.beginPath();
          g.moveTo(x + side * 5, 55);
          g.lineTo(x - side * 4, 61);
          g.lineTo(x + side * 5, 65);
          g.lineWidth = 4;
          g.strokeStyle = eye;
          g.stroke();
        } else {
          oval(x, 61, 5.4, 7.6, eye);
          oval(x - 1.3, 58, 2, 2.3, 'white');
        }
      }
      if (stunned) oval(0, 72, 6, 7, '#e44365', 3);
      else if (type === 2) oval(0, 71, 10, 5, '#ffb917', 2);
      else {
        g.strokeStyle = eye;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(-8, 71);
        g.quadraticCurveTo(-5, 78, 0, 71);
        g.quadraticCurveTo(5, 78, 8, 71);
        g.stroke();
        if (type !== 3) oval(0, 69, 3.3, 2.4, eye);
      }
      box(-21, 91, 42, 8, 4, type % 2 ? '#7235d4' : '#f23260', 2.5);
      star(0, 99, 9, '#ffea40', 2.5);
    });
  }

  const sprites = new Map();
  function dancer(id, pose = 0) {
    const key = (id % 18) * 4 + pose;
    if (!sprites.has(key)) sprites.set(key, animal(id, pose));
    return sprites.get(key);
  }

  function portrait(target, id) {
    target.width = target.height = 256;
    target.getContext('2d').drawImage(id == null ? chair : dancer(id), 0, 0);
  }

  let w, h, cx, cy, rx, ry, track, scale;
  const labels = new Map();
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    scale = Math.min(devicePixelRatio, 2, 1920 / Math.max(w, 1));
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
    ctx.drawImage(dancer(p.id, age > b.impact ? 2 : 0), -s / 2, -s * 0.54, s, s);
    ctx.restore();
  }

  function draw(game, focusId) {
    if (!w || !h) return;
    const { count, phase, age, ticks } = game;
    const time = ticks / Chairs.HZ;
    const ready = phase === 'ready',
      dance = phase === 'dance';
    const settling = phase === 'settle';
    const compact = count > Math.min(29, Math.max(10, Math.floor(ry / 6)));
    const size =
      Math.min(w * 0.153, h * 0.166) *
      Math.min(1, Math.sqrt(7 / Math.max(count, 1))) *
      (count > 22 ? 0.85 : 1);
    const chairSize = size * (count <= 8 ? 0.8 : 0.66);
    const beat = ((age / Chairs.HZ) * game.bpm) / 60;
    const motion = !reduced.matches;
    const shake =
      (phase === 'stop' || settling) && motion
        ? Math.sin(age * 0.9) * Math.max(0, 1 - age / 21) * size * 0.04
        : 0;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(0, shake);
    if (
      game.final &&
      game.seats.length === 1 &&
      motion &&
      (phase === 'rush' || settling || phase === 'done')
    ) {
      const zoom = 1 + 0.23 * (phase === 'rush' ? Math.min(1, age / 98) : 1);
      ctx.translate(cx, cy);
      ctx.scale(zoom, zoom);
      ctx.translate(-cx, -cy);
    }
    ctx.drawImage(track, 0, 0, w, h);
    if (settling && motion && age < 24) {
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
    if (!dance) {
      const pop =
        phase === 'stop' && motion
          ? Math.min(1, age / 15) + 0.15 * Math.sin(Math.min(1, age / 28) * Math.PI)
          : 1;
      for (const seat of game.seats) {
        const x = cx + seat.x * rx,
          y = cy + seat.y * ry;
        const s = chairSize * pop;
        shadow(x, y + s * 0.34, s, '#090323a8');
        shadow(x, y + s * 0.29, s * 0.92, seat.owner ? '#23ffc6' : '#ffcc46');
        ctx.drawImage(chair, x - s / 2, y - s * 0.64, s, s);
      }
    }

    const actors = game.players
      .filter((p) => !p.out || (settling && p.out === game.round))
      .sort((a, b) => (a.fall?.y ?? a.y) - (b.fall?.y ?? b.y));
    // Highlight one dancer in a packed room without covering everyone else with labels.
    const selected = actors.find((p) => p.id === focusId);
    if (selected) actors.push(...actors.splice(actors.indexOf(selected), 1));
    for (const p of actors) {
      const focus = p === selected && !p.out;
      if (p.out && motion) {
        drawFall(p, age, size);
        continue;
      }
      const x = cx + p.x * rx,
        y = cy + p.y * ry;
      const rhythm = Math.sin(beat * tau + p.id * 0.8);
      const run = phase === 'rush' && !p.seat;
      const stride = run ? Math.sin(time * 25) : rhythm;
      const moving = motion && (dance || run);
      const pose = moving ? Math.sign(stride) : ready ? (p.id % 2 ? 1 : -1) : 0;
      const jump = moving ? Math.abs(stride) * size * 0.1 : 0;
      const landed = p.seat && motion ? Math.max(0, 1 - (time - p.satAt) * 3) : 0;
      const s = (p.seat ? chairSize * 0.9 : size) * (focus && compact ? 1.45 : 1);
      const bottom = y + (p.seat ? -0.01 : 0.22) * s;
      ctx.globalAlpha = p.out ? Math.max(0, 1 - age / 48) : 1;
      if (!p.seat) shadow(x, bottom, s, '#08051aaa');
      if (run && p.target && motion && count <= 16) {
        const angle = Math.atan2((p.target.y - p.y) * ry, (p.target.x - p.x) * rx);
        ctx.save();
        ctx.translate(x, y - s * 0.17);
        ctx.rotate(angle);
        ctx.lineCap = 'round';
        ctx.strokeStyle = colors[p.id % colors.length][0];
        ctx.lineWidth = Math.max(2, s * 0.032);
        ctx.globalAlpha = 0.69;
        for (const i of [-1, 0, 1]) {
          ctx.beginPath();
          ctx.moveTo(-s * 0.22, s * 0.14 * i);
          ctx.lineTo(-s * (i === 0 ? 0.8 : 0.6), s * 0.14 * i);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (landed) {
        ctx.save();
        ctx.globalAlpha = landed;
        ctx.strokeStyle = '#fffda2';
        ctx.lineWidth = s * 0.05;
        ctx.beginPath();
        ctx.arc(x, y - s * 0.21, s * (1.05 - 0.55 * landed), 0, tau);
        ctx.stroke();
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
      ctx.rotate(moving ? stride * 0.14 : 0);
      ctx.scale(1 + landed * 0.19, 1 - landed * 0.25);
      ctx.drawImage(dancer(p.id, pose), -s / 2, -s, s, s);
      if (dance && count <= 15) {
        ctx.font = 'bold ' + Math.max(13, s * 0.27) + 'px sans-serif';
        ctx.fillStyle = colors[p.id % colors.length][0];
        ctx.fillText(p.id % 2 ? '♪' : '♫', s * 0.39, -s * (0.72 + 0.11 * rhythm));
      }
      ctx.restore();
      if (p.out || (compact && !focus)) continue;
      const short = count > 16 || (w < 650 && count > 9);
      const image = tag(
        p,
        Math.max(focus ? 14 : 11, Math.round(Math.min(w * 0.035, size * 0.16))),
        short && !focus,
      );
      const tw = image.width / 2,
        th = image.height / 2;
      const ty = y + (p.seat ? chairSize * 0.22 : s * 0.21);
      ctx.drawImage(image, Math.max(1, Math.min(w - tw - 1, x - tw / 2)), ty, tw, th);
    }
    ctx.restore();
  }
  return { resize, draw, portrait, clear: () => labels.clear() };
})();
