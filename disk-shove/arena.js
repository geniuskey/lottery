const DiskArena = (() => {
  const canvas = document.getElementById('gameCanvas'),
    space = document.getElementById('space');
  const c = canvas.getContext('2d');
  const { tilt, ellipse, color, sprite, glove, INNER } = DiskArt;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2,
    SECTOR = TAU / DiskBattle.SECTORS,
    SANS = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let w,
    h,
    dpr,
    deckSize = 0,
    clock = 0,
    shake = 0,
    dusk = 0,
    flash = 0,
    cam = null,
    effects = [];
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(2, Math.max(1.25, devicePixelRatio || 1), 2100 / Math.max(w, h)) * Pace.quality;
    for (const layer of [canvas, space]) {
      layer.width = Math.round(w * dpr);
      layer.height = Math.round(h * dpr);
      layer.getContext('2d').scale(dpr, dpr);
    }
    DiskArt.sky(space.getContext('2d'), w, h);
    cam = null;
  }
  function reset() {
    effects = [];
    shake = dusk = flash = 0;
    cam = null;
  }

  // ------------------------------------------------------------ what happened
  const add = (type, seconds, o) => effects.push({ type, age: 0, seconds, ...o });
  function pop(text, x, y, tint = '#fff071', size = 34, seconds = 0.85) {
    // Two words at one spot would be unreadable, so the older one leaves.
    effects = effects.filter((e) => e.type !== 'pop' || Math.hypot(e.x - x, e.y - y) > 90);
    add('pop', seconds, { text, x, y, tint, size });
  }
  function event(e, game) {
    const few = game.players.length <= 16 || game.alive.length <= 12,
      final = game.phase !== 'battle';
    const rock = (v) => (shake = Math.max(shake, v));
    const p = e.p;
    switch (e.kind) {
      case 'hit': {
        if (reduced.matches || effects.length > 40) break;
        add('ring', 0.3, { x: e.x, y: e.y, size: e.heavy ? 82 : 46, tint: e.heavy ? '#ffed87' : '#adefff', heavy: e.heavy });
        if (e.heavy) rock(few ? 4 : 2);
        if (!few) break;
        if (e.both) pop('쾅!', e.x, e.y, '#ff8a5c', 44);
        else if (e.chain > 1) pop(e.chain > 2 ? e.chain + '연쇄!' : '연쇄!', e.x, e.y, '#8dfff2', 36);
        break;
      }
      case 'miss':
        if (few) pop('헛돌진!', p.x, p.y, '#8fdcff', 36);
        break;
      case 'kick':
        add('ring', 0.35, { x: e.x, y: e.y, size: 90, tint: '#ff7d6e', heavy: true });
        if (few) pop('퍽!', e.x, e.y, '#ff7d6e', 42);
        rock(5);
        break;
      case 'climb':
        if (few) pop('올라왔다!', p.x * 0.86, p.y * 0.86, '#7dffc4', 32);
        break;
      case 'saved':
        if (few) pop('살았다!', p.x * 0.8, p.y * 0.8, '#7dffc4', 32);
        break;
      case 'out':
        if (few) pop('탈락!', e.x, e.y, '#ff6a7d', final ? 50 : 38, 1);
        rock(final ? 9 : 6);
        break;
      case 'pulse':
        flash = 0.16;
        rock(5);
        break;
      case 'break':
        add('chunk', 1.5, { i: e.i, f: game.radius / DiskBattle.radius });
        rock(4);
        break;
      case 'final':
        for (let i = 0; i < DiskBattle.SECTORS; i++)
          if (!game.sectors[i].gone) add('chunk', 1.6, { i, f: e.from / DiskBattle.radius, wait: 0.25 + (i % 5) * 0.09 });
        rock(8);
        break;
      case 'smash':
        flash = 0.5;
        add('ring', 0.5, { x: e.x, y: e.y, size: 170, tint: '#fff3b0', heavy: true });
        pop('쾅!!', e.x, e.y, '#ffcf4a', 58, 0.6);
        rock(12);
        break;
      case 'win':
        if (!reduced.matches)
          for (let i = 0; i < 90; i++)
            add('paper', 2.6 + Math.random(), {
              x: Math.random(),
              y: -Math.random() * 0.5,
              s: 0.2 + Math.random() * 0.25,
              turn: Math.random() * 6,
              tint: color(i),
            });
        break;
    }
  }

  // ------------------------------------------------------------ pieces of the picture
  function chunk(e) {
    const t = e.age - (e.wait || 0);
    if (t < 0) return;
    const a = (e.i + 0.5) * SECTOR,
      ahead = Math.sin(a) > 0 ? 1 : 0.5;
    c.save();
    c.globalAlpha = clamp(1.6 - t * 1.25, 0, 1);
    c.scale(e.f, e.f);
    c.translate(Math.cos(a) * t * 70, Math.sin(a) * t * 40 + (t * t * 560 + 14) * ahead + (1 - ahead) * t * 120);
    c.rotate(Math.cos(a) * t * 0.25);
    c.fillStyle = '#15103c';
    for (const y of [44, 30, 15]) {
      c.save();
      c.translate(0, y);
      DiskArt.wedge(c, e.i, INNER + 3, 482);
      c.fill();
      c.restore();
    }
    DiskArt.wedge(c, e.i, INNER + 3, 482);
    c.fillStyle = '#2b2766';
    c.fill();
    c.lineWidth = 5;
    c.strokeStyle = '#ff7a3c';
    c.stroke();
    c.restore();
  }
  function floor(game) {
    const f = game.radius / DiskBattle.radius;
    c.save();
    c.scale(f, f);
    game.sectors.forEach((s, i) => {
      if (!s.warn) return;
      const blink = 0.45 + 0.4 * Math.sin(clock * (13 + 16 * (1.15 - s.warn)));
      DiskArt.wedge(c, i, INNER, 470);
      c.fillStyle = `rgba(255,70,40,${blink})`;
      c.fill();
      c.lineWidth = 4;
      c.strokeStyle = '#ffd08a';
      c.stroke();
      // Cracks run inwards from the rim.
      c.lineWidth = 3;
      c.strokeStyle = '#2b0716';
      c.beginPath();
      for (const o of [0.25, 0.6, 0.85]) {
        const a = (i + o) * SECTOR;
        for (let k = 0; k < 4; k++) {
          const r = 470 - k * 38,
            b = a + (k % 2 ? 0.03 : -0.02);
          c[k ? 'lineTo' : 'moveTo'](r * Math.cos(b), r * tilt * Math.sin(b));
        }
      }
      c.stroke();
    });
    c.restore();
    if (game.vortex) {
      const u = 1 - game.vortex / 1.75;
      c.save();
      c.scale(1, tilt);
      c.rotate(clock * -5);
      c.lineCap = 'round';
      for (let k = 0; k < 6; k++) {
        c.rotate(TAU / 6);
        c.beginPath();
        for (let i = 0; i <= 18; i++) {
          const r = (game.radius * 0.94 * i) / 18,
            a = i * 0.13;
          c.lineTo(r * Math.cos(a), r * Math.sin(a));
        }
        c.lineWidth = 16;
        c.strokeStyle = `rgba(88,232,255,${0.1 + 0.2 * u})`;
        c.stroke();
        c.lineWidth = 4;
        c.strokeStyle = `rgba(230,255,255,${0.25 + 0.4 * u})`;
        c.stroke();
      }
      c.restore();
      const r = 30 + 45 * u + 5 * Math.sin(clock * 30);
      ellipse(c, 0, 0, r, r * tilt, '#ecffffcc', '#58e8ff', 6);
    }
    if (game.pulse) {
      const r = Math.min(game.pulse, game.radius);
      ellipse(c, 0, 0, r, r * tilt, '#ff277022', '#ff3875', 17);
      ellipse(c, 0, 0, r, r * tilt, null, '#fff7c2', 5);
      if (r > 90) ellipse(c, 0, 0, r - 60, (r - 60) * tilt, null, '#ff6b9a77', 5);
    } else if (game.phase === 'battle' && game.due - game.tick < 48) {
      const r = 24 + (48 - (game.due - game.tick)) * 1.1;
      ellipse(c, 0, 0, r, r * tilt, '#ff4b8444', '#ff8fb4', 5);
      ellipse(c, 0, 0, r * 0.45, r * 0.45 * tilt, '#fff0f5cc');
    }
    if (game.phase !== 'battle') {
      const r = game.radius;
      c.globalAlpha = clamp(game.phaseTime, 0, 1) || 1;
      ellipse(c, 0, 0, r, r * tilt, null, '#ffb92e66', 20);
      ellipse(c, 0, 0, r, r * tilt, null, '#ffe9a6', 4);
      c.globalAlpha = 1;
    }
  }
  function arrow(p, strong) {
    const l = p.r * 1.1 + 150 * p.effort,
      a = p.r * 0.36;
    c.save();
    c.scale(1, tilt);
    c.translate(p.x, p.y);
    c.rotate(p.aim);
    c.globalAlpha = (strong ? 0.85 : 0.5) * clamp(p.effort * 3, 0, 1);
    const g = c.createLinearGradient(p.r, 0, l + 26, 0);
    g.addColorStop(0, '#ffffff00');
    g.addColorStop(1, color(p.id));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(p.r * 0.7, -a * 0.6);
    c.lineTo(l, -a * 0.8);
    c.lineTo(l, -a * 1.9);
    c.lineTo(l + 40, 0);
    c.lineTo(l, a * 1.9);
    c.lineTo(l, a * 0.8);
    c.lineTo(p.r * 0.7, a * 0.6);
    c.closePath();
    c.fill();
    c.restore();
  }
  const image = (p, face, sx = 1, sy = 1) => {
    const sw = p.r * 2.5 * sx,
      sh = p.r * 2.1875 * sy;
    c.drawImage(sprite(p.id, face), -sw / 2, -sh * 0.68, sw, sh);
  };
  function hanging(p, numbered) {
    // The fingers on the rim are drawn separately, over the platform.
    const worn = clamp(p.count / (p.count + Math.max(0, p.t) + 0.01), 0, 1),
      sway = reduced.matches ? 0 : Math.sin(clock * (5 + worn * 9) + p.id) * (0.1 + worn * 0.1);
    c.save();
    c.translate(p.sx, p.sy * tilt + (Math.sin(p.a) > 0 ? p.r * 0.5 : p.r * 0.08));
    c.rotate(sway + Math.cos(p.a) * 0.42);
    image(p, numbered ? 'number' : 'hang');
    c.restore();
    if (!numbered && !reduced.matches)
      for (const k of [0, 1]) {
        const u = (clock * 1.6 + k * 0.5 + p.id * 0.3) % 1;
        c.globalAlpha = 1 - u;
        ellipse(c, p.sx + (k ? 1 : -1) * p.r * (0.9 + u * 0.4), p.sy * tilt - p.r * (0.7 + u * 0.3) + u * u * 40, 3.5, 6, '#9eeaff');
        c.globalAlpha = 1;
      }
  }
  function fingers(p) {
    const worn = clamp(p.count / (p.count + Math.max(0, p.t) + 0.01), 0, 1),
      e = Math.hypot(p.sx, p.sy) - p.r * 0.5,
      gap = (p.r * 0.62) / Math.max(1, e),
      jitter = reduced.matches ? 0 : Math.sin(clock * 38 + p.id) * worn * 2.4;
    for (const s of [-1, 1]) {
      // One hand slips when the strength runs out.
      const slip = s > 0 && worn > 0.62 ? Math.abs(Math.sin(clock * 9)) * 16 : 0,
        a = p.a + s * gap,
        r = e - 5 + slip;
      glove(c, r * Math.cos(a) + jitter, r * Math.sin(a) * tilt, p.r / 34, Math.cos(p.a) * -0.5, color(p.id));
    }
  }
  function falling(p) {
    const t = p.t,
      ahead = Math.sin(p.a) > -0.15;
    if (t > 1.15) return;
    c.save();
    c.globalAlpha = clamp(3.4 - t * 3, 0, 1);
    c.translate(
      p.sx + Math.cos(p.a) * (30 + t * 130),
      p.sy * tilt + Math.sin(p.a) * t * 60 + (ahead ? t * t * 760 - t * 90 : t * t * 620 - t * 240),
    );
    c.rotate(reduced.matches ? 0 : (Math.cos(p.a) < 0 ? -1 : 1) * t * 5);
    const s = 1 - t * 0.35;
    image(p, 'scream', s, s);
    c.restore();
  }
  function disk(p, game, numbered) {
    const { sx: x, r, id } = p,
      y = p.sy * tilt,
      calm = reduced.matches;
    const dash = p.boost && p.state !== 'climb',
      hit = p.stun > 4;
    let lift = 0,
      angle = 0,
      dx = 0,
      dy = 0,
      face = numbered ? 'number' : hit ? 'hit' : dash ? 'dash' : 'idle';
    if (p.state === 'climb') {
      lift = Math.sin((1 - clamp(p.t / 0.34, 0, 1)) * Math.PI) * r * 0.9;
      if (!numbered) face = 'joy';
    }
    if (p.state === 'win') {
      const u = clamp((game.phaseTime - 0.8) * 4, 0, 1);
      lift = calm ? 0 : Math.abs(Math.sin(clock * 6 + p.slot)) * r * 0.55 * u;
      face = 'joy';
    }
    if (p.teeter) {
      angle = calm ? 0 : Math.sin(p.teeter * 15) * 0.2;
      face = 'fear';
    }
    if (p.effort > 0 && (p.state === 'charge' || p.state === 'hold')) {
      const back = p.effort * r * 0.3,
        shiver = calm ? 0 : Math.sin(clock * 55 + id) * p.effort * 2.2;
      dx = -Math.cos(p.aim) * back + shiver;
      dy = -Math.sin(p.aim) * back * tilt;
      if (!numbered) face = 'dash';
    }
    // Close to the edge without control: the face says so.
    if (!numbered && hit && Math.hypot(p.sx, p.sy) > game.radius * 0.78) face = 'fear';
    ellipse(c, x, y + 9, r * 0.98, r * 0.63, '#04071abc');
    if (p.effort > 0.05 && (p.state === 'charge' || p.state === 'hold')) {
      const k = r * (1.1 + 0.25 * p.effort);
      ellipse(c, x + dx, y + dy + 4, k, k * 0.66, null, color(id), 3 + 5 * p.effort);
    }
    if (dash && !calm) {
      c.save();
      c.translate(x, y);
      c.rotate(Math.atan2(p.vy * tilt, p.vx));
      const l = r * 2.7;
      const g = c.createLinearGradient(-l, 0, 0, 0);
      g.addColorStop(0, '#ffffff00');
      g.addColorStop(1, color(id));
      c.fillStyle = g;
      c.fillRect(-l, -r * 0.42, l, r * 0.84);
      c.fillRect(-l * 1.2, -r * 0.57, l * 1.2, r * 0.08);
      c.fillRect(-l * 0.9, r * 0.5, l * 0.9, r * 0.08);
      c.restore();
    }
    const recoil = hit && !calm ? Math.min(0.2, p.stun / 140) : 0;
    c.save();
    c.translate(x + dx, y + dy - lift);
    if (angle) c.rotate(angle);
    image(p, face, 1 + recoil, 1 - recoil);
    c.restore();
    if (numbered) return;
    const s = r / 34;
    if (p.state === 'win') {
      const wave = calm ? 0 : Math.sin(clock * 12) * 0.25;
      for (const k of [-1, 1]) glove(c, x + k * r * 1.22, y - lift - r * 0.95, s, k * 0.5 + wave, color(id));
      if (game.goal === 1) DiskArt.crown(c, x, y - lift - r * 1.42, s * 0.86);
    } else if (p.teeter && !calm)
      for (const k of [-1, 1])
        glove(c, x + k * r * 1.28, y - r * 0.3 + k * Math.sin(p.teeter * 19) * r * 0.55, s, k * 1.2, color(id));
  }
  // Every new font size costs milliseconds, so text keeps one size and is scaled.
  const TYPE = 20;
  function type(size, x, y, paint) {
    c.save();
    c.translate(x, y);
    c.scale(size / TYPE, size / TYPE);
    paint();
    c.restore();
  }
  const numbers = new Map();
  function number(id, size, x, y) {
    // The next larger of a few sizes, like the platform.
    const need = (size * cam.z * dpr) / TYPE,
      k = 1.2 ** Math.ceil(Math.log(need) / Math.log(1.2)),
      // The outline is four units wide at every size.
      key = id + '/' + k.toFixed(3) + '/' + Math.round(size);
    let image = numbers.get(key);
    if (!image) {
      if (numbers.size > 300) numbers.clear();
      image = document.createElement('canvas');
      image.width = Math.ceil(52 * k);
      image.height = Math.ceil(28 * k);
      const g = image.getContext('2d');
      g.scale(k, k);
      g.font = '900 ' + TYPE + 'px Arial';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = (4 * TYPE) / size;
      g.strokeStyle = '#ffffffad';
      g.fillStyle = '#0a0b29';
      g.strokeText(id + 1, 26, 14);
      g.fillText(id + 1, 26, 14);
      numbers.set(key, image);
    }
    const s = size / TYPE / k;
    c.drawImage(image, x - (26 * size) / TYPE, y - (14 * size) / TYPE, image.width * s, image.height * s);
  }
  function draws(game, dt) {
    for (const e of effects) {
      if (e.type === 'paper') continue;
      e.age += dt;
      const t = e.age / e.seconds;
      if (t >= 1) continue;
      if (e.type === 'ring') {
        c.save();
        c.translate(e.x, e.y * tilt);
        c.globalAlpha = 1 - t;
        ellipse(c, 0, 0, t * e.size, t * e.size * 0.8, null, e.tint, 6 - 5 * t);
        for (let i = 0; i < 9; i++) {
          c.rotate(TAU / 9);
          c.fillStyle = i % 2 ? '#fff' : '#ffad28';
          c.fillRect(8 + t * e.size * (0.68 + 0.34 * (i % 3)), -3, e.size * 0.35 * (1 - t), 6);
        }
        c.restore();
      } else if (e.type === 'pop') {
        const grow = reduced.matches ? 1 : t < 0.14 ? 0.4 + (t / 0.14) * 0.8 : 1.2 - clamp((t - 0.14) * 3, 0, 0.2),
          view = 1 / cam.z;
        c.save();
        c.globalAlpha = clamp((1 - t) * 4, 0, 1);
        const size = Math.max(e.size, 17 * view) * grow;
        c.font = `italic 900 ${TYPE}px ${SANS}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const half = (c.measureText(e.text).width * size) / TYPE / 2 + 8,
          left = cam.x + (-w / 2) * view + half,
          right = cam.x + (w / 2) * view - half;
        const x = clamp(e.x, left, Math.max(left, right)),
          y = Math.max(e.y * tilt - 62 - t * 26, cam.top + size + h * 0.13 * view);
        c.lineJoin = 'round';
        c.lineWidth = TYPE * 0.24;
        c.strokeStyle = '#1c0a38';
        c.fillStyle = e.tint;
        type(size, x, y, () => {
          c.strokeText(e.text, 0, 0);
          c.fillText(e.text, 0, 0);
        });
        c.restore();
      }
    }
    effects = effects.filter((e) => e.age < e.seconds);
  }
  function tags(players, game, numbered) {
    const scale = cam.z;
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    if (numbered) {
      // Keep the identifier on the disk, even in a sixty-player pile-up.
      const size = Math.max(11 / scale, players[0].r * 0.86);
      for (const p of players)
        number(p.id, size, p.sx, p.sy * tilt - p.r * 0.45 + (p.state === 'cling' && Math.sin(p.a) > 0 ? p.r * 0.5 : 0));
      return;
    }
    const boxes = [];
    const font = Math.max(13 / scale, Math.min(24, 26 / scale));
    const height = font * 1.42,
      limit = players.length <= 4 ? 10 : players.length <= 8 ? 6 : 4;
    const [left, right, bottom] = [cam.x - w / scale / 2, cam.x + w / scale / 2, cam.top + h / scale];
    c.font = '800 ' + TYPE + 'px ' + SANS;
    for (const p of players) {
      const text = Array.from(p.label).length > limit ? '#' + (p.id + 1) : p.label;
      const pips = game && game.phase === 'battle' ? game.grips : 0;
      const width = Math.ceil((c.measureText(text).width * font) / TYPE + font * (1 + pips * 0.42));
      const x = clamp(p.sx, left + width / 2 + 3, right - width / 2 - 3);
      const y0 = p.sy * tilt + (p.state === 'cling' && Math.sin(p.a) > 0 ? p.r * 0.5 : 0);
      const below = Math.min(y0 + p.r * 0.61 + height * 0.52, bottom - height * 0.6);
      const above = y0 - p.r * (p.state === 'win' ? 3.1 : 1.49) - height / 2;
      const blocked = (y) =>
        boxes.some((b) => Math.abs(x - b.x) < (width + b.width) / 2 + 2 && Math.abs(y - b.y) < height + 1);
      const coversFace = (y) =>
        players.some(
          (o) =>
            o !== p &&
            Math.abs(x - o.sx) < width / 2 + o.r * 0.43 &&
            Math.abs(y - o.sy * tilt + o.r * 0.46) < height / 2 + o.r * 0.26,
        );
      const y =
        p.state !== 'win' && (blocked(below) || coversFace(below))
          ? ([above, below, y0].find((v) => !blocked(v) && !coversFace(v)) ?? below)
          : below;
      boxes.push({ x, y, width });
      c.beginPath();
      c.roundRect(x - width / 2, y - height / 2, width, height, font * 0.29);
      c.fillStyle = p.state === 'cling' ? '#6d0f2bee' : '#080921ee';
      c.fill();
      c.lineWidth = Math.max(1 / scale, 2);
      c.strokeStyle = color(p.id);
      c.stroke();
      c.fillStyle = '#fff';
      type(font, x - pips * font * 0.21, y + font * 0.06, () => c.fillText(text, 0, 0));
      // One light for every time this disk may still catch the rim.
      for (let i = 0; i < pips; i++)
        ellipse(
          c,
          x + width / 2 - font * (0.42 + (pips - 1 - i) * 0.42),
          y,
          font * 0.13,
          font * 0.13,
          i < p.grip ? '#ffdc56' : '#4a4d72',
        );
    }
  }

  // ------------------------------------------------------------ camera
  const final = (game) => game.phase !== 'battle';
  function look(game, ready, dt) {
    const R = game.radius,
      f = R / DiskBattle.radius,
      base = Math.min(w / 1030, h / (ready ? 1020 : 914));
    let x = 0,
      y = 0,
      z = base * (1 + 0.42 * (1 - f)),
      speed = 4;
    if (game.phase !== 'battle') {
      z = Math.min(w / (R * 2 + 170), h / (R * 2 * tilt + 330));
      speed = 3;
      const near = game.alive.filter((p) => p.state === 'cling' || p.teeter || (p.breath && p.state === 'free' && Math.hypot(p.vx, p.vy) > 26));
      const lost = game.out.at(-1);
      if (game.phase === 'win') {
        const u = game.phaseTime;
        if (u < 0.45 && lost) [x, y] = [lost.x * 0.5, lost.y * 0.5];
        else {
          z *= game.goal === 1 ? 1.45 : 1.12;
          y = -game.alive[0].r * (game.goal === 1 ? 0.9 : 0.4);
        }
        speed = 5;
      } else if (near.length === 1) {
        [x, y] = [near[0].x * 0.55, near[0].y * 0.45];
        z *= 1.24;
        speed = 6;
      } else if (game.stage === 'rush' || game.slow < 1) {
        z *= 1.12;
        speed = 8;
      } else if (game.stage === 'aim') z *= 1 + 0.08 * clamp(game.pair[0].effort, 0, 1);
    }
    if (final(game)) {
      // Nobody who can still win may leave the picture, however close the camera gets.
      const seen = game.alive.map((p) => p.x),
        r = game.alive[0].r * 1.9,
        lo = Math.min(...seen) - r,
        hi = Math.max(...seen) + r;
      z = Math.min(z, w / (hi - lo));
      x = clamp(x, hi - w / 2 / z, lo + w / 2 / z);
    }
    const u = cam && !reduced.matches ? 1 - Math.exp(-dt * speed) : 1;
    cam ??= { x, y: y * tilt, z };
    cam.x += (x - cam.x) * u;
    cam.y += (y * tilt - cam.y) * u;
    cam.z += (z - cam.z) * u;
    if (Math.abs(cam.z - z) < z * 0.0005) cam.z = z;
    cam.center = ready ? 0.59 : 0.55;
    cam.top = cam.y - (h * cam.center) / cam.z;
  }
  function lights() {
    if (dusk < 0.01) return;
    c.fillStyle = `rgba(5,3,22,${0.6 * dusk})`;
    c.fillRect(0, 0, w, h);
    const y = h * cam.center + (0 - cam.y) * cam.z;
    for (const side of [-1, 1]) {
      const g = c.createLinearGradient(w * (0.5 + side * 0.42), 0, w * 0.5, y);
      g.addColorStop(0, `rgba(255,240,190,${0.3 * dusk})`);
      g.addColorStop(1, 'rgba(255,240,190,0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(w * (0.5 + side * 0.4), -5);
      c.lineTo(w * (0.5 + side * 0.44), -5);
      c.lineTo(w * 0.5 + side * w * 0.05 + w * 0.2, y);
      c.lineTo(w * 0.5 + side * w * 0.05 - w * 0.2, y);
      c.fill();
    }
  }
  function draw(game, ready, dt = 0, alpha = 1, moved = dt) {
    if (!w || !h) return;
    clock += dt;
    dusk += ((final(game) && game.phase !== 'done' ? 1 : 0) - dusk) * Math.min(1, dt * 2.2);
    look(game, ready, dt);
    for (const p of game.players) {
      p.sx = p.px + (p.x - p.px) * alpha;
      p.sy = p.py + (p.y - p.py) * alpha;
    }
    c.clearRect(0, 0, w, h);
    lights();
    c.save();
    shake = reduced.matches ? 0 : Math.max(0, shake - dt * 34);
    c.translate(w / 2 + shake * Math.sin(clock * 91), h * cam.center + shake * Math.cos(clock * 73));
    c.scale(cam.z, cam.z);
    c.translate(-cam.x, -cam.y);
    if (!reduced.matches) c.transform(1, game.lean.x * 0.0002, 0, 1 + game.lean.y * 0.00022, 0, 0);
    const f = game.radius / DiskBattle.radius,
      players = game.alive.slice().sort((a, b) => a.sy - b.sy),
      numbered = players.length > 12 || (players.length > 8 && cam.z < 0.6);
    const back = (p) => Math.sin(p.a) < -0.15;
    const hung = players.filter((p) => p.state === 'cling'),
      gone = game.out.filter((p) => p.t < 1.15);
    const pieces = effects.filter((e) => e.type === 'chunk');
    for (const e of pieces) if (Math.sin((e.i + 0.5) * SECTOR) < 0) chunk(e);
    for (const p of hung) if (back(p)) hanging(p, numbered);
    for (const p of gone) if (back(p)) falling(p);
    const m = c.getTransform(),
      size = m.a * f,
      rest = size === deckSize && !m.c && m.a === m.d,
      deck = DiskArt.deckWith(game.sectors, size, rest);
    deckSize = size;
    if (rest) {
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(deck, Math.round(m.e - 540 * size), Math.round(m.f - 360 * size));
      c.restore();
    } else c.drawImage(deck, -540 * f, -360 * f, 1080 * f, 790 * f);
    if (!ready) floor(game);
    for (const e of pieces) if (Math.sin((e.i + 0.5) * SECTOR) >= 0) chunk(e);
    for (const p of players)
      if (p.effort > 0 && (p.state === 'charge' || p.state === 'hold')) arrow(p, players.length < 14);
    for (const p of players) if (p.state !== 'cling') disk(p, game, numbered);
    for (const p of hung) if (!back(p)) hanging(p, numbered);
    for (const p of hung) fingers(p);
    for (const p of gone) if (!back(p)) falling(p);
    // Tags sit under the pops, so a caption is never hidden behind a name.
    tags(players, ready ? null : game, numbered);
    draws(game, dt * (moved && dt ? clamp(moved / dt, 0.35, 1) : 1));
    c.restore();
    for (const e of effects) {
      if (e.type !== 'paper') continue;
      e.age += dt;
      c.fillStyle = e.tint;
      c.fillRect(
        (e.x + Math.sin(e.turn + clock * 2) * 0.02) * w,
        (e.y + e.age * e.s) * h,
        9,
        6 * Math.sin(e.turn + clock * 8),
      );
    }
    if (flash > 0) {
      if (!reduced.matches) {
        c.fillStyle = `rgba(255,246,226,${flash})`;
        c.fillRect(0, 0, w, h);
      }
      flash = Math.max(0, flash - dt * 1.6);
    }
  }
  return { resize, reset, event, draw };
})();
