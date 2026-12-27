// Everything that is only looked at: the table, the balls, the camera. Reads the match, never
// changes it.
const Table = (() => {
  const canvas = document.getElementById('gameCanvas'),
    c = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const { W, H, CX, SIDE, FUNNEL, PIVOT, DRAIN, FLIPPER, POST, BOX, bumpers, pads, spinnerAt } = Pinball;
  const { TAU, sheet, fade, dot, star, glow, halo, path, gear } = Brush;
  const SANS = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let w = 0,
    h = 0,
    clock = 0,
    cam = null,
    grain = 1,
    zoom = 0,
    shake = 0,
    flash = 0,
    dusk = 0,
    effects = [],
    aim = 0,
    recoil = 0;
  const copies = new Map();
  const lit = { bump: [0, 0, 0], pad: [0, 0], peg: new Map(), rail: [0, 0] };

  // ------------------------------------------------------------ people
  const hues = [196, 344, 128, 42, 272, 18, 172, 312, 72, 222, 0, 150];
  const hue = (id, n) => (n > 12 ? Math.round((id * 137.5) % 360) : hues[id % 12]);
  const color = (id, n) => `hsl(${hue(id, n)} 95% 64%)`;
  // Everybody has a head of their own, so a ball is known without reading its name.
  const heads = {
    cat(g, paint) {
      for (const s of [-1, 1]) {
        spike(g, [s * 50, -22, s * 46, -74, s * 10, -50], paint(52));
        spike(g, [s * 42, -36, s * 41, -60, s * 24, -48], '#ffc4d6', 0);
      }
    },
    bear(g, paint) {
      for (const s of [-1, 1]) {
        dot(g, s * 38, -44, 19, paint(50), INK, 5);
        dot(g, s * 38, -44, 9, '#ffe0c4');
      }
    },
    bunny(g, paint) {
      for (const s of [-1, 1]) {
        g.save();
        g.translate(s * 20, -50);
        g.rotate(s * 0.22);
        for (const [rx, ry, tint, line] of [
          [13, 40, paint(62), 5],
          [6, 28, '#ffc4d6', 0],
        ]) {
          g.beginPath();
          g.ellipse(0, -8, rx, ry, 0, 0, TAU);
          g.fillStyle = tint;
          g.fill();
          if (line) stroke(g, line);
        }
        g.restore();
      }
    },
    horns(g) {
      for (const s of [-1, 1]) spike(g, [s * 16, -48, s * 46, -84, s * 44, -28], '#fff0c8');
    },
    robot(g) {
      g.beginPath();
      g.moveTo(0, -48);
      g.lineTo(0, -80);
      stroke(g, 7);
      dot(g, 0, -84, 11, '#ff4a5e', INK, 5);
    },
    sprout(g) {
      g.beginPath();
      g.moveTo(0, -48);
      g.lineTo(0, -70);
      stroke(g, 7);
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(s * 19, -78, 20, 11, s * -0.4, 0, TAU);
        g.fillStyle = '#6fe06a';
        g.fill();
        stroke(g, 5);
      }
    },
    punk(g) {
      for (let i = -2; i < 3; i++) spike(g, [i * 15 - 12, -44, i * 18, -92 + Math.abs(i) * 10, i * 15 + 12, -44], i % 2 ? '#ffe14a' : '#ff4f9f');
    },
    bow(g) {
      for (const s of [-1, 1]) spike(g, [0, -58, s * 42, -84, s * 42, -38], '#ff5a8f');
      dot(g, 0, -60, 11, '#ffb3cd', INK, 5);
    },
    helmet(g) {
      g.beginPath();
      g.arc(0, -26, 47, Math.PI, 0);
      g.closePath();
      g.fillStyle = '#ffc22e';
      g.fill();
      stroke(g, 5);
      g.fillStyle = '#fff3c4';
      g.fillRect(-8, -70, 16, 42);
    },
    party(g) {
      spike(g, [-30, -44, 0, -98, 30, -44], '#49d6e8');
      dot(g, 0, -96, 10, '#fff', INK, 4);
      dot(g, -8, -60, 5, '#ffe14a');
      dot(g, 9, -70, 5, '#ff4f9f');
    },
    unicorn(g, paint) {
      for (const s of [-1, 1]) spike(g, [s * 50, -20, s * 48, -62, s * 22, -48], paint(60));
      spike(g, [-13, -50, 0, -100, 13, -50], '#ffe9a8');
    },
    chick(g) {
      for (const [x, y, turn] of [
        [-15, -68, -0.5],
        [15, -68, 0.5],
        [0, -76, 0],
      ]) {
        g.beginPath();
        g.ellipse(x, y, 8, 20, turn, 0, TAU);
        g.fillStyle = '#ff7a4a';
        g.fill();
        stroke(g, 5);
      }
    },
  };
  const INK = '#150c2e',
    kinds = Object.keys(heads),
    FRONT = ['helmet', 'party', 'bow'];
  function stroke(g, width) {
    g.lineWidth = width;
    g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.stroke();
  }
  function spike(g, points, fill, line = 5) {
    path(g, points);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (line) stroke(g, line);
  }
  const orbs = new Map();
  function orb(tone, kind) {
    const key = tone + kind;
    if (orbs.has(key)) return orbs.get(key);
    const image = sheet(192, 192),
      g = image.getContext('2d');
    g.translate(96, 120);
    const paint = (l, a = 1) => `hsl(${tone} 95% ${l}% / ${a})`;
    if (!FRONT.includes(kind)) heads[kind](g, paint);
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
    if (FRONT.includes(kind)) heads[kind](g, paint);
    orbs.set(key, image);
    return image;
  }
  // A person as a ball of radius r around x, y.
  function stamp(g, id, n, x, y, r) {
    const s = r / 56.1;
    g.drawImage(orb(hue(id, n), kinds[id % 12]), x - 96 * s, y - 120 * s, 192 * s, 192 * s);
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
  function face(g, b, mood, r = b.r) {
    const v = Math.hypot(b.vx, b.vy) || 1,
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
    stamp(g, id, n, 44, 55, 30);
    g.translate(44, 55);
    face(g, { r: 30, vx: 0.5, vy: 0.2 }, mood);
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

  // ------------------------------------------------------------ the place the table is in
  // A set piece turns the whole table into another world; the new one spreads from a point.
  const PLACE = { frenzy: 'carnival', steel: 'factory', tilt: 'volcano' };
  let world = 'night',
    before = 'night',
    turn = 1,
    from = [CX, 350],
    warm = 0;
  function travel(name, x, y) {
    if (name === world) return;
    before = world;
    world = name;
    turn = reduced.matches ? 1 : 0;
    from = [x, y];
  }
  const painted = new Set();
  const reach = () => 40 + 1250 * turn * turn;

  // ------------------------------------------------------------ moving parts
  function bumper(o, i, wild) {
    const f = lit.bump[i],
      skin = Worlds.skins[world],
      r = o.r * (wild ? 1.3 : 1) + f * 3,
      star5 = i === 1;
    halo(c, o.x, o.y, r * (2 + f), f > 0.05 || wild ? '#ffd65c' : skin.caps[i][1], 0.35 + f * 0.55 + (wild ? 0.25 + 0.2 * Math.sin(clock * 14 + i) : 0));
    dot(c, o.x + 4, o.y + 8, r + 8, '#04021299');
    dot(c, o.x, o.y + 3, r + 8, '#7d4c17');
    dot(c, o.x, o.y, r + 8, fade(c.createLinearGradient(o.x, o.y - r, o.x, o.y + r), '#ffe9a8', '#c98a2f', '#6f3f12'));
    dot(c, o.x, o.y, r + 3, f > 0.05 ? '#fffbe0' : '#f7f1ff');
    const base = f > 0.1 || wild ? ['#fff2a0', '#ffb52e', '#e4581c'] : skin.caps[i];
    dot(c, o.x, o.y - 1, r, fade(c.createRadialGradient(o.x - r * 0.3, o.y - r * 0.4, 2, o.x, o.y, r), ...base));
    c.save();
    c.translate(o.x, o.y - 1);
    if (world === 'factory') gear(c, 0, 0, r * 0.78, 9, clock * (i % 2 ? -1.5 : 1.5), '#1b2a3566', 0.4);
    else if (world === 'volcano') {
      // Cracked rock with something hot below.
      c.strokeStyle = '#ffd35a';
      c.lineWidth = 3;
      c.lineJoin = 'round';
      for (let k = 0; k < 5; k++) {
        c.rotate(TAU / 5);
        path(c, [0, -r * 0.4, r * 0.14, -r * 0.62, -r * 0.05, -r * 0.92]);
        c.stroke();
      }
    } else if (world === 'sea') {
      c.strokeStyle = '#ffffffaa';
      c.lineWidth = 2.5;
      for (let k = -3; k < 4; k++) {
        path(c, [0, r * 0.75, k * r * 0.3, -r * 0.85 + Math.abs(k) * r * 0.13]);
        c.stroke();
      }
    } else if (!star5) {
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
    }
    if (!star5) dot(c, 0, 0, r * 0.42, '#fff', '#2a1050', 2);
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
    c.fillStyle = fade(c.createLinearGradient(-spinnerAt.len, 0, spinnerAt.len, 0), Worlds.skins[world].wall[0], '#fff6cf', Worlds.skins[world].wall[1]);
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
      const tint = on ? Worlds.skins[world].wall[i] : '#4a4570';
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
      if (lit.rail[s] > 0.02) glow(c, x, 440, 120, Worlds.skins[world].rail[s], lit.rail[s] * 0.6);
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
      c.fillStyle = fade(c.createLinearGradient(0, FUNNEL, 0, H), Worlds.skins[world].hill[1], Worlds.skins[world].hill[0], Worlds.skins[world].room[3]);
      c.fill();
    }
    c.fillStyle = fade(c.createLinearGradient(0, PIVOT, 0, H), '#2a0a3a', '#7d1240', '#e03a4e');
    c.fillRect(CX - half, PIVOT + 6, half * 2, H - PIVOT + 500);
    halo(c, CX, H + 10, 130, '#ff5a4d', 0.35 + 0.25 * open + 0.08 * Math.sin(clock * 5));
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
        [2.4, Worlds.skins[world].wall[s < 0 ? 0 : 1]],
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
    c.fillStyle = fade(c.createLinearGradient(0, BOX.top, 0, PIVOT), Worlds.skins[world].sky[4], Worlds.skins[world].sky[3], Worlds.skins[world].hill[1]);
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
  // Close-ups: the camera leans in on whoever matters for a second, and time slows down with it.
  let close = null,
    closes = 0,
    rested = 0,
    lean = 0;
  function focus(game, target, seconds, zoom, gap, slow = 0.5) {
    if (reduced.matches || game.manual || game.phase !== 'play' || closes > 7 || clock - rested < gap || close) return;
    close = { target, left: seconds, zoom, slow };
    closes++;
  }
  const pace = () => (close ? 1 - close.slow * lean : 1);
  // The two spectators beside the table.
  let mood = 'idle',
    thrill = 0;
  function feel(name, strength) {
    if (strength < thrill && name !== mood) return;
    mood = name;
    thrill = strength;
  }
  function event(e, game) {
    const few = game.alive.length <= 12,
      n = game.n,
      p = e.p,
      tint = p && !p.metal ? color(p.id, n) : '#dfe8f5';
    const rock = (v) => (shake = Math.max(shake, v));
    switch (e.kind) {
      case 'launch':
        if (game.waiting === n - 1) {
          rested = clock - 9;
          focus(game, { x: CX, y: 215 }, 1.5, 1.8, 0, 0);
        }
      // falls through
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
        if (game.piece?.type === 'frenzy') feel('cheer', 0.7);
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
        if (e.hard && few && e.a.metal !== e.b.metal) {
          const hit = e.a.metal ? e.b : e.a;
          pop('쾅!', hit.x, hit.y - 44, '#ffb02e', 34, 0.7);
          feel('gasp', 1);
          if (hit === game.prey) focus(game, hit, 0.8, 1.9, 1.6);
        }
        break;
      case 'save':
        put('ring', 0.3, { x: p.x, y: p.y, size: 44, tint: '#ffd65c' });
        sparks(p.x, p.y, '#ffd65c', few ? 7 : 2);
        if (few && e.close) {
          pop('세이브!', p.x, p.y - 40, '#ffe36a', 30);
          feel('cheer', 1);
          focus(game, p, 0.8, 1.7, 4);
        }
        break;
      case 'shield':
        put('ring', 0.3, { x: p.x, y: DRAIN - 10, size: 50, tint: '#5cffc0' });
        break;
      case 'hole':
        rock(4);
        feel('gasp', 1.2);
        // Long enough to wonder whether the spring still works.
        if (few) focus(game, { x: CX, y: 800 }, 1.25, 2, 3.2, 0.62);
        break;
      case 'kick':
        sparks(CX, DRAIN - 20, '#ffb648', few ? 16 : 5, 1.5);
        put('ring', 0.4, { x: CX, y: DRAIN - 14, size: 80, tint: '#ffd65c' });
        feel('cheer', 1.4);
        if (few) pop('킥백!', CX + 135, 748, '#7dffc4', 40);
        rock(6);
        break;
      case 'recharge':
        flash = 0.3;
        travel('sea', CX, DRAIN);
        feel('cheer', 1.6);
        rock(9);
        put('wave', 0.7, { x: CX, y: DRAIN, size: 900, tint: '#7dffc4' });
        break;
      case 'piece':
        flash = 0.14;
        rock(7);
        feel(e.type === 'frenzy' ? 'cheer' : 'gasp', 1.6);
        travel(PLACE[e.type], CX, e.type === 'steel' ? 95 : e.type === 'tilt' ? 640 : 350);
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
        feel('gasp', 1.4);
        if (few) focus(game, { x: CX, y: 790 }, 1, 1.8, 3.6);
        break;
      case 'win':
        flash = 0.35;
        feel('cheer', 4);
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
      c.font = `italic 900 ${TYPE}px ${SANS}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const half = (c.measureText(e.text).width * size) / TYPE / 2 + 10,
        x = clamp(e.x, 30 + half, W - 30 - half);
      c.lineJoin = 'round';
      c.lineWidth = TYPE * 0.26;
      c.strokeStyle = '#1b0838';
      c.fillStyle = e.tint;
      type(size, x, e.y - t * 22, () => {
        c.strokeText(e.text, 0, 0);
        c.fillText(e.text, 0, 0);
      });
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
      r = b.r * (plain ? 1.2 : 1.24 - 0.14 * dusk);
    c.save();
    if (b.state === 'hole') {
      // Shaking in the monster's throat until the spring lets go.
      c.translate(Math.sin(clock * 60) * 3, -4 + Math.cos(clock * 47) * 2);
    }
    dot(c, x + 4, b.dy + 7, r, '#04021277');
    stamp(c, b.id, game.n, x, y, r);
    if (b === game.prey) sight(x, y, r);
    if (!plain) {
      const doom = b.y > PIVOT - 6 || b.state === 'dance' || b.state === 'hole' || b.fell;
      c.translate(x, y);
      if (b.state === 'dance' && !reduced.matches) c.rotate(Math.sin((b.long - b.t) * 15) * 0.35);
      face(c, b, joy ? 'joy' : doom ? 'fear' : game.time - b.byAt < 0.25 ? 'hit' : b === game.prey ? 'fear' : 'idle', r);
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
  // The cross-hairs on the one the steel balls are after.
  function sight(x, y, r) {
    c.save();
    c.translate(x, y);
    c.rotate(clock * 1.6);
    const d = r + 15 + 3 * Math.sin(clock * 12);
    c.lineCap = 'round';
    for (const [w, tint] of [
      [8, '#2a0508'],
      [4, '#ff3b4e'],
    ]) {
      c.lineWidth = w;
      c.strokeStyle = tint;
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.arc(0, 0, d, (i * TAU) / 4 + 0.25, ((i + 1) * TAU) / 4 - 0.25);
        c.moveTo(Math.cos((i * TAU) / 4) * (d - 8), Math.sin((i * TAU) / 4) * (d - 8));
        c.lineTo(Math.cos((i * TAU) / 4) * (d + 8), Math.sin((i * TAU) / 4) * (d + 8));
        c.stroke();
      }
    }
    c.restore();
  }
  // Every new font size costs milliseconds, so text keeps one size and is scaled.
  const TYPE = 20,
    widths = new Map();
  function type(size, x, y, paint) {
    c.save();
    c.translate(x, y);
    c.scale(size / TYPE, size / TYPE);
    paint();
    c.restore();
  }
  function wide(text) {
    if (!widths.has(text)) widths.set(text, c.measureText(text).width / TYPE);
    return widths.get(text);
  }
  function names(game, list, leader, plain) {
    const scale = cam.z;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (plain) {
      const size = Math.max(11 / scale, 15);
      c.font = `900 ${TYPE}px Arial`;
      c.lineWidth = (4 * TYPE) / size;
      c.lineJoin = 'round';
      c.strokeStyle = '#150a30';
      c.fillStyle = '#fff';
      for (const b of list) {
        type(size, b.dx, b.dy + 0.5, () => {
          c.strokeText(b.id + 1, 0, 0);
          c.fillText(b.id + 1, 0, 0);
        });
      }
      return;
    }
    const font = Math.max(13 / scale, 17),
      height = font * 1.4,
      boxes = [],
      limit = list.length <= 4 ? 10 : 6;
    c.font = `800 ${TYPE}px ${SANS}`;
    for (const b of list) {
      const full = Array.from(b.label),
        text = full.length > limit ? full.slice(0, limit - 3).join('') + '…' + full.slice(-2).join('') : b.label,
        width = (wide(text) + 0.9) * font;
      const x = clamp(b.dx, 30 + width / 2, W - 30 - width / 2);
      const free = (y) => boxes.every((o) => Math.abs(o.x - x) > (o.width + width) / 2 + 2 || Math.abs(o.y - y) > height + 1);
      const crowned = b === leader ? 13 : 0,
        above = b.dy - b.r * 1.95 - height * 0.62 - 4 - crowned,
        below = b.dy + b.r * 1.24 + height * 0.62 + 6;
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
      type(font, x, y + font * 0.06, () => c.fillText(text, 0, 0));
      if (b === leader && b.state !== 'win') crown(c, b.dx, b.dy - b.r * 1.95 - 5, 0.72);
    }
  }

  // ------------------------------------------------------------ camera and surroundings
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, Math.max(1.25, devicePixelRatio || 1), 2300 / Math.max(w, h)) * Pace.quality;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    cam = null;
    grain = dpr;
    copies.clear();
    painted.clear();
  }
  function look(game, dt, lobby) {
    // Room is kept at the top for the score panel.
    const fit = Math.min(w / (W + 14), h / (H + 74));
    let x = CX,
      y = (H - 62) / 2,
      z = fit,
      speed = 5;
    if (close && (lobby || game.phase !== 'play')) close = null;
    if (close) {
      const b = close.target;
      z = fit * close.zoom;
      const hw = w / 2 / z,
        hh = h / 2 / z;
      x = hw * 2 > W ? CX : clamp(b.dx ?? b.x, hw - 10, W - hw + 10);
      y = clamp(b.dy ?? b.y, hh - 74, H + 14 - hh);
      speed = 9;
      close.left -= dt;
      if (close.left <= 0 || b.state === 'out') {
        close = null;
        rested = clock;
      }
    }
    lean += ((close ? 1 : 0) - lean) * Math.min(1, dt * 8);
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
    if (Math.abs(cam.z - z) < z * 0.001 && Math.hypot(cam.x - x, cam.y - y) * z < 0.3) cam = { x, y, z };
  }
  function reset() {
    effects = [];
    shake = flash = dusk = aim = recoil = closes = rested = lean = thrill = 0;
    close = null;
    mood = 'idle';
    world = before = 'night';
    turn = 1;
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
  // The board under the present transform. At rest it is copied from an image in screen
  // pixels.
  function lay(name) {
    const image = Worlds.board(name),
      m = c.getTransform();
    if (Math.abs(m.b) > m.a * 0.0005) return c.drawImage(image, 0, 0, W, H);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (H * m.a <= canvas.height) {
      let copy = copies.get(name);
      if (copy?.scale !== m.a && zoom === m.a) {
        const shown = Brush.sheet(Math.round(W * m.a), Math.round(H * m.a));
        shown.getContext('2d').drawImage(image, 0, 0, shown.width, shown.height);
        if (copies.size > 1) copies.delete(copies.keys().next().value);
        copies.set(name, (copy = { scale: m.a, image: shown }));
      }
      zoom = m.a;
      if (copy?.scale === m.a) {
        c.drawImage(copy.image, Math.round(m.e), Math.round(m.f));
        return c.restore();
      }
    }
    c.drawImage(image, m.e, m.f, W * m.a, H * m.a);
    c.restore();
  }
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
    turn = Math.min(1, turn + dt / 0.85);
    thrill = Math.max(0, thrill - dt);
    // The other places are painted one by one before they are needed.
    if ((warm += dt) > 0.35) {
      warm = 0;
      const next = Worlds.names[Worlds.names.findIndex((name) => !painted.has(name))];
      if (next) {
        painted.add(next);
        Worlds.board(next);
        Worlds.room(next, w, h, grain);
      }
    }
    const last = !lobby && game.phase !== 'play';
    dusk += ((last ? 1 : 0) - dusk) * Math.min(1, dt * 2.4);
    look(game, dt, lobby);
    const low = close?.target.state ? close.target : game.alive.reduce((m, b) => (b.state !== 'wait' && b.state !== 'out' && b.y > (m?.y ?? 0) ? b : m), null),
      view = (x, y) => [(x - cam.x) * cam.z + w / 2, (y - cam.y) * cam.z + h / 2],
      gaze = low ? view(low.x, low.y) : [w / 2 + Math.sin(clock * 0.7) * w * 0.2, h * 0.5],
      around = (name) => {
        c.save();
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.drawImage(Worlds.room(name, w, h, grain), 0, 0);
        c.restore();
        Worlds.guests(c, name, w, h, clock, gaze, thrill > 0 ? mood : 'idle', Math.min(1, thrill * 2));
      };
    // The new place spreads over the old one, surroundings and table alike.
    const spread = (old, fresh, x, y, r) => {
      if (turn < 1) {
        old();
        c.save();
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.clip();
        fresh();
        c.restore();
      } else fresh();
    };
    spread(() => around(before), () => around(world), ...view(...from), reach() * cam.z);
    c.save();
    shake = reduced.matches ? 0 : Math.max(0, shake - dt * 30);
    const tilt = game.piece?.type === 'tilt' && !reduced.matches ? game.lean / 980 : 0;
    c.translate(w / 2 + shake * Math.sin(clock * 91) + tilt * 20, h / 2 + shake * Math.cos(clock * 73));
    c.rotate(tilt * 0.06);
    c.scale(cam.z, cam.z);
    c.translate(-cam.x, -cam.y);
    const table = (name) => {
      lay(name);
      if (!reduced.matches) Worlds.live(c, name, clock);
    };
    spread(() => table(before), () => table(world), ...from, reach());
    if (turn < 1) {
      c.globalAlpha = 1 - turn;
      dot(c, ...from, reach(), null, Worlds.skins[world].rail[1], 30);
      dot(c, ...from, reach(), null, '#ffffff', 9);
      c.globalAlpha = 1;
    }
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
      halo(c, CX, 730, 330, '#ffdf9a', 0.16 * dusk);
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
        stamp(c, b.id, game.n, CX + (b.x - CX) * (1 - b.t), b.y + b.t * 60, r * 0.88);
        c.globalAlpha = 1;
      }
      const leader = list.length > 1 && game.time > 3 && game.phase === 'play' ? game.ranked()[0] : null;
      if (game.phase === 'win' && game.goal === 1) {
        const b = list[0];
        crown(c, b.dx, b.dy - b.r * 2.05 - 6 - Math.abs(Math.sin(clock * 6 + b.slot)) * 16 * clamp((game.phaseTime - 0.9) * 3, 0, 1), 1.05);
      }
      names(game, list, leader, plain);
    } else lobbyCrowd(crowd);
    fly(dt);
    c.restore();
    if (lean > 0.03 && !lobby) streaks();
    if (flash > 0) {
      if (!reduced.matches) {
        c.fillStyle = `rgba(255,246,226,${flash})`;
        c.fillRect(0, 0, w, h);
      }
      flash = Math.max(0, flash - dt * 1.4);
    }
  }
  // Comic speed lines round the edge of a close-up.
  function streaks() {
    const far = Math.hypot(w, h) * 0.56;
    c.save();
    c.translate(w / 2, h / 2);
    c.fillStyle = '#ffffff';
    c.globalAlpha = 0.34 * lean;
    for (let i = 0; i < 44; i++) {
      const a = (i * TAU) / 44 + Math.sin(i * 7.3 + Math.floor(clock * 14)) * 0.05,
        near = far * (0.74 + 0.16 * Math.abs(Math.sin(i * 3.7 + Math.floor(clock * 14))));
      path(c, [Math.cos(a) * near, Math.sin(a) * near, Math.cos(a - 0.018) * far, Math.sin(a - 0.018) * far, Math.cos(a + 0.018) * far, Math.sin(a + 0.018) * far]);
      c.fill();
    }
    c.restore();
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
  return { resize, reset, event, draw, pace, portrait, color, travel };
})();
