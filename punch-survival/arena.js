const Arena = (() => {
  const canvas = document.querySelector('#canvas'),
    ctx = canvas.getContext('2d');
  const bg = new Image(),
    back = document.createElement('canvas'),
    mat = back.getContext('2d');
  const { clamp } = Boxing;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const camera = { zoom: 1, x: 600, y: 400 };
  let width,
    height,
    sy,
    scale = 1,
    shake = 0,
    kick = 0,
    bursts = [],
    flashTime = 0,
    clockTime = 0,
    dark = 0,
    blink = 0,
    ropes = [],
    dust = [],
    views = new Map(),
    ref = null;
  const spot = document.createElement('canvas');
  // The whole ring at screen size, for the many frames in which the camera is at rest.
  const still = document.createElement('canvas');
  const mix = (a, b, t) => a + (b - a) * t;
  const css = (px) => (px * 1200) / width;
  function resize() {
    const box = canvas.getBoundingClientRect();
    width = box.width || 1;
    height = box.height || 1;
    const pixel = Math.min(devicePixelRatio || 1, 2, 2500 / width) * Pace.quality;
    canvas.width = Math.round(width * pixel);
    canvas.height = Math.round(height * pixel);
    still.width = 0;
    sy = (height / width) * 1.5;
    cacheRing();
  }
  // A plain copy when nothing is scaled.
  function backdrop(x, y, zoom) {
    const w = canvas.width,
      h = canvas.height;
    if (Math.abs(zoom - 1) < 0.001) {
      if (!still.width) {
        still.width = w;
        still.height = h;
        still.getContext('2d', { alpha: false }).drawImage(back, 0, 0, w, h);
      }
      ctx.drawImage(still, Math.round(x), Math.round(y));
      return;
    }
    ctx.drawImage(back, x, y, w * zoom, h * zoom);
  }
  function cacheRing() {
    if (!bg.naturalWidth) return;
    still.width = 0;
    back.width = 1536;
    back.height = 1024;
    mat.drawImage(bg, 0, 0, 1536, 1024);
    mat.scale(1.28, 1.28);
    mat.save();
    mat.translate(600, 537);
    mat.scale(1, 0.6);
    mat.globalAlpha = 0.24;
    mat.fillStyle = mat.strokeStyle = '#0c3061';
    for (const r of [156, 142, 107]) {
      mat.lineWidth = r === 156 ? 6 : 3;
      mat.beginPath();
      mat.arc(0, 0, r, 0, Math.PI * 2);
      mat.stroke();
    }
    mat.textAlign = 'center';
    mat.font = '27px Anton';
    const arc = 'PLAYPICK BOXING';
    for (let i = 0; i < arc.length; i++) {
      mat.save();
      mat.rotate((i - 7) * 0.16);
      mat.fillText(arc[i], 0, -114);
      mat.restore();
    }
    mat.font = 'bold 32px system-ui';
    mat.fillText('★   ★   ★', 0, 130);
    mat.transform(1, 0, -0.17, 1, 0, 0);
    mat.font = '106px Anton';
    mat.fillText('PP', -2, 46);
    for (const dir of [1, -1]) {
      mat.scale(dir, 1);
      for (let i = 0; i < 3; i++) mat.fillRect(119 + i * 10, -39 + i * 28, 143 - i * 36, 17);
    }
    mat.restore();
  }
  bg.onload = cacheRing;
  bg.src = 'ring.webp';
  document.fonts.ready.then(cacheRing);
  function reset() {
    Object.assign(camera, { x: 600, y: 400, zoom: 1 });
    shake = kick = dark = blink = clockTime = 0;
    bursts = [];
    ropes = [];
    dust = [];
    views = new Map();
    ref = { x: 600, y: 372, dir: 1, step: 0, walk: 0, bow: 0, swing: 0, raise: 0 };
    lost = 0;
    clashed = -9;
  }
  let lost = 0,
    clashed = -9;
  const view = (f) => {
    let v = views.get(f.id);
    if (!v) views.set(f.id, (v = { lie: 0, mood: '', moodTime: 0, crown: false, belt: false }));
    return v;
  };
  function mood(f, value, seconds) {
    Object.assign(view(f), { mood: value, moodTime: seconds });
  }
  function word(f, label, color, big = 26) {
    const u = unit(f);
    for (const s of bursts) if (s.id === f.id) s.label = '';
    bursts.push({ id: f.id, x: f.x, y: f.y - (38 * u) / sy, u, strength: 0, drops: [], t: 0, label, color, size: big, hold: 0.85 });
  }
  // Pixel squares in ring coordinates; `h` is height above the mat.
  function puff(x, y, count, speed, colors, up = 120, gravity = 420, life = 0.5) {
    if (reduced.matches) count = Math.ceil(count / 3);
    for (let i = 0; i < count && dust.length < 320; i++) {
      const a = Math.random() * Math.PI * 2,
        v = speed * (0.3 + Math.random() * 0.7);
      dust.push({
        x,
        y,
        h: 4 + Math.random() * 14,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * 0.4,
        vh: up * (0.3 + Math.random()),
        g: gravity,
        t: 0,
        life: life * (0.6 + Math.random() * 0.7),
        size: 3 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }
  const WHITE = ['#dff0ff', '#a9cdf5', '#ffffff'],
    FIRE = ['#fff3a6', '#ffb02c', '#ff4a1c'],
    GOLD = ['#ffe25a', '#ffb52e', '#fff7c8', '#ff5b60', '#58b7ff', '#61eaa9'];
  // Everything the match reports turns into something to see. Nothing here reaches the match.
  function event(e, crew) {
    const few = crew <= 14,
      b = e.b,
      small = few ? 1 : 0.4;
    switch (e.kind) {
      case 'hit':
        hit(e, few);
        if (e.type === 'rope') shake = Math.max(shake, 0.9 * small);
        break;
      case 'dodge':
        if (few) word(b, '휙!', '#9fe8ff', 25);
        break;
      case 'fling':
        puff(b.x, b.y, few ? 5 : 2, 90, WHITE, 60);
        break;
      case 'rope':
        ropes.push({ side: b.x < 600 ? -1 : 1, y: b.y, t: 0, id: b.id });
        if (few) word(b, '팅!', '#fff', 25);
        break;
      case 'daze':
        if (few) word(b, '비틀…', '#ffe25a', 25);
        break;
      case 'clinch':
        if (few) word(b, '꽉!', '#ffd9b0', 25);
        break;
      case 'break':
        if (few) word(b, '떨어져!', '#fff', 23);
        break;
      case 'burn':
        puff(b.x, b.y, 14, 120, FIRE, 260, 120, 0.7);
        word(b, '각성!', '#ffb02c', 34);
        break;
      case 'down':
        puff(b.x, b.y, few ? 14 : 5, 210, WHITE, 90);
        shake = Math.max(shake, 0.8 * small);
        for (const s of bursts) if (s.id === b.id) s.label = '';
        // The last clash has its own caption.
        if (few && clockTime - clashed > 0.2) word(b, '다운!', '#ff5a48', 42);
        break;
      case 'up':
        puff(b.x, b.y, few ? 16 : 5, 170, FIRE, 280, 160, 0.7);
        if (few) word(b, e.n === 9 ? '9에 일어났다!' : '일어났다!', '#7dffb2', 32);
        blink = Math.max(blink, few ? 0.18 : 0);
        break;
      case 'ko':
        if (few) {
          word(b, 'K.O.!', '#ff493a', 56);
          shake = 1;
        }
        break;
      case 'survived':
        word(b, '버텼다!', '#7dffb2', 34);
        break;
      case 'final':
        blink = 0.5;
        break;
      case 'clash': {
        clashed = clockTime;
        for (const s of bursts) s.label = '';
        const x = (e.a.x + e.b.x) / 2,
          y = (e.a.y + e.b.y) / 2;
        blink = 0.85;
        shake = 1;
        bursts.push({ id: -1, x, y: y - 95, u: unit(e.a) * 1.5, ko: true, strength: 2.2, drops: [], t: 0, label: '' });
        puff(x, y, 34, 420, [...FIRE, '#ffffff'], 380, 420, 0.8);
        break;
      }
      case 'win':
        for (const s of bursts) s.label = '';
        for (const v of views.values()) v.mood = '';
        lost = 0;
        break;
    }
  }
  function unit(f) {
    return 2.64 * scale * (0.93 + (f.y - 390) * 0.00048) * Math.min(sy, 1.16);
  }
  function hit(e, few) {
    const { b, f, block, crit, heavy, counter } = e;
    const strength = (heavy ? 0.75 : block ? 0.08 : 0.18) * (few ? 1 : 0.6);
    if (heavy || counter) for (const s of bursts) if (s.id === b.id) s.label = '';
    shake = Math.max(shake, strength * (few ? 0.8 : 0.35));
    kick = f.dir;
    const u = unit(b),
      x = b.x - f.dir * 5 * u,
      y = b.y - (38 * u) / sy;
    const drops = [];
    for (let i = 0; i < strength * 16 + 3; i++) {
      const angle = Math.random() * 4 - 2,
        v = 50 + Math.random() * 245;
      drops.push({ vx: f.dir * Math.cos(angle) * v, vy: Math.sin(angle) * v - 110 });
    }
    bursts.push({
      id: b.id,
      x,
      y,
      u,
      block,
      strength,
      drops,
      t: 0,
      label: !few
        ? ''
        : e.stray
          ? '엉뚱한 주먹!'
          : e.type === 'rope'
            ? '로프 펀치!'
            : counter
              ? '카운터!'
              : crit
                ? '정타!'
                : '',
      color: e.stray ? '#ffd9b0' : '#ffdf44',
      size: counter || e.type === 'rope' ? 32 : 26,
    });
  }
  const labelY = (t) => -49 - Math.min(36, t * 140);
  function effects() {
    for (const s of bursts) {
      const { t, u, label, ko, block, drops, strength } = s;
      ctx.save();
      ctx.translate(s.x, s.y * sy);
      ctx.scale(u / 2.6, u / 2.6);
      if (t < 0.14) {
        const r = (15 + strength * 32) * (1 + t * 3);
        ctx.globalAlpha = 1 - t / 0.14;
        ctx.fillStyle = block ? '#71d4ff' : '#ff971b';
        for (const m of [1, 0.62]) {
          ctx.beginPath();
          for (let i = 0; i < 24; i++) {
            const a = (i * Math.PI) / 12 + 0.14,
              d = (i % 2 ? 0.3 : i % 4 ? 0.73 : 1.2) * r * m;
            ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
          }
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fffde2';
        }
      }
      ctx.globalAlpha = clamp(1 - t / 0.36, 0, 1);
      ctx.strokeStyle = '#e6fcff';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (const { vx, vy } of drops) {
        const x = vx * t,
          y = vy * t + 480 * t * t;
        ctx.moveTo(x, y);
        ctx.lineTo(x + vx * 0.035, y + (vy + 960 * t) * 0.035);
      }
      ctx.stroke();
      if (label) {
        ctx.globalAlpha = clamp((s.hold ? 2.6 : 1.9) - t * 3.4, 0, 1);
        ctx.rotate(-0.12);
        ctx.font = 'italic 900 ' + (s.size || 26) + 'px Anton,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#12132a';
        ctx.lineJoin = 'round';
        ctx.fillStyle = s.color || '#ffdf44';
        const top = labelY(t);
        ctx.strokeText(label, 0, top);
        ctx.fillText(label, 0, top);
      }
      ctx.restore();
    }
  }
  // Where to look. The whole field while it is large, the fight when it is small, and the
  // body on the mat while the referee counts.
  function follow(game, alive, dt) {
    const crew = alive.length;
    let who = alive,
      sky = 94,
      wide = 340,
      tall = 315,
      top = 1.86,
      speed = 2.6;
    if (game.phase === 'walk') {
      wide = 400;
      top = 1.5;
    } else if (game.phase === 'win') {
      wide = 300;
      top = 2;
      sky = 122;
      speed = 4;
    } else if (game.pair) {
      who = game.pair;
      wide = game.pair[0].state === 'last' ? 250 : 330;
      top = 2.3;
      speed = game.pair[0].state === 'last' ? 7 : 3;
    } else if (game.hush) {
      who = alive.filter((f) => f.state === 'down' || f.state === 'rise');
      if (!who.length) who = alive;
      const n = Math.max(...who.map((f) => f.count));
      wide = 520 - clamp(n - 5, 0, 5) * 34;
      // Whoever waits at the edge belongs in the picture too.
      if (crew <= 3) {
        who = alive;
        wide = 360;
      }
      top = 1.6 + clamp(n - 5, 0, 5) * 0.12;
      sky = 80;
      speed = 3.2;
    } else if (game.phase === 'bout') {
      wide = 330;
      top = 1.95;
    } else if (game.marked && crew <= 14) who = alive.filter((f) => f === game.marked || f.gang);
    if (!who.length) return;
    const xs = who.map((f) => f.x),
      ys = who.map((f) => f.y);
    const l = Math.min(...xs),
      r = Math.max(...xs),
      t = Math.min(...ys),
      b = Math.max(...ys);
    const target = clamp(Math.min(1150 / (r - l + wide), 700 / (b - t + tall)), 1, top);
    // Close in slowly, back off quickly: nobody may leave the picture.
    const ease = 1 - Math.exp(-dt * (target < camera.zoom ? speed * 1.7 : speed));
    camera.zoom = mix(camera.zoom, target, ease);
    const w = 600 / camera.zoom,
      h = 400 / camera.zoom,
      pan = 1 - Math.exp(-dt * speed * 1.3);
    camera.x = clamp(mix(camera.x, (l + r) / 2, pan), w, 1200 - w);
    camera.y = clamp(mix(camera.y, (t + b) / 2 - sky, pan), h, 800 - h);
  }
  // The referee has no part in the match. He keeps out of the way and counts.
  function officiate(game, alive, dt) {
    const lying = alive.filter((f) => f.state === 'down').sort((a, b) => b.count - a.count),
      crew = alive.length;
    let x = 600,
      y = 366,
      face = 0,
      bow = 0,
      raise = 0;
    if (game.phase === 'win') {
      const f = game.wanted > 1 ? alive.reduce((a, b) => (a.x < b.x ? a : b)) : game.ranked()[0];
      x = f.x - 78;
      y = f.y - 12;
      face = 1;
      raise = 1;
    } else if (lying.length && crew <= 14) {
      const two = game.hush && lying.length > 1,
        f = lying[0];
      const off = two ? 195 : f.x > 640 ? -122 : 122;
      x = two ? (lying[0].x + lying[1].x) / 2 + off : f.x + off;
      y = two ? Math.min(lying[0].y, lying[1].y) - 60 : f.y - 26;
      face = -Math.sign(off);
      if (Math.hypot(ref.x - x, ref.y - y) < 46) {
        bow = 1;
        const part = f.count % 1;
        ref.swing = part < 0.22 ? part / 0.22 : Math.max(0, 1 - (part - 0.22) / 0.5);
      }
    } else if (game.phase === 'walk') y = 450;
    else if (alive.length) {
      // Circle behind the fight.
      const cx = alive.reduce((v, f) => v + f.x, 0) / crew;
      x = clamp(cx + Math.sin(clockTime * 0.5) * 150, 330, 870);
      y = Math.max(356, Math.min(...alive.map((f) => f.y)) - (game.phase === 'bout' ? 82 : 60));
      if (game.pair) x = 600;
    }
    y = clamp(y, 350, 700);
    const dx = x - ref.x,
      dy = y - ref.y,
      d = Math.hypot(dx, dy),
      v = Math.min(420, d * 5) * dt;
    if (d > 2) {
      ref.x += (dx / d) * Math.min(d, v);
      ref.y += (dy / d) * Math.min(d, v);
      ref.step += Math.min(200, d * 5) * 0.002 * dt * 60;
    }
    ref.walk = clamp(d / 40, 0, 1);
    ref.dir = face && d < 60 ? face : Math.abs(dx) > 24 ? Math.sign(dx) : ref.dir;
    ref.bow = mix(ref.bow, bow, 1 - Math.exp(-dt * 14));
    ref.raise = mix(ref.raise, d < 30 ? raise : 0, 1 - Math.exp(-dt * 9));
  }
  // Bent ropes: the strip of picture around the impact is pushed outwards and swings back.
  function flex() {
    const kx = back.width / 1200,
      ky = back.height / 800;
    for (const s of ropes) {
      const swing = Math.exp(-s.t * 6) * Math.cos(s.t * 24) * 30,
        top = s.y - 215,
        bottom = s.y - 10;
      for (let y = Math.max(200, top); y < Math.min(620, bottom); y += 5) {
        const u = (y - top) / (bottom - top),
          push = Math.sin(u * Math.PI) ** 2 * swing;
        if (Math.abs(push) < 0.6) continue;
        const edge = clamp((610 - y) * 0.58, 20, 230);
        const x = s.side < 0 ? 0 : 1200 - edge;
        ctx.drawImage(back, x * kx, y * ky, edge * kx, 5 * ky, x + s.side * push, y * sy, edge, 5 * sy + 0.5);
      }
    }
  }
  function lights(game, alive) {
    if (dark < 0.01) return;
    ctx.save();
    ctx.globalAlpha = dark;
    ctx.fillStyle = '#02040fb8';
    ctx.fillRect(0, 0, 1200, 800 * sy);
    const focus = game.pair || (game.hush ? alive.filter((f) => f.state === 'down') : alive);
    const seen = focus.length ? focus : alive;
    const x = seen.reduce((v, f) => v + f.x, 0) / seen.length,
      y = seen.reduce((v, f) => v + f.y, 0) / seen.length;
    lights.x = mix(lights.x ?? x, x, 0.08);
    lights.y = mix(lights.y ?? y, y, 0.08);
    const spread = Math.max(...seen.map((f) => Math.abs(f.x - x))) + 190;
    lights.r = mix(lights.r ?? spread, spread, 0.08);
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(lights.x, lights.y * sy);
    // Two beams from the rigs and the pool they make on the mat.
    for (const side of [-1, 1]) {
      const g = ctx.createLinearGradient(side * 430 - lights.x + 600, -430 * sy, 0, 0);
      g.addColorStop(0, '#9fc8ff40');
      g.addColorStop(1, '#9fc8ff08');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(600 + side * 430 - lights.x - 14, 60 * sy - lights.y * sy);
      ctx.lineTo(600 + side * 430 - lights.x + 14, 60 * sy - lights.y * sy);
      ctx.lineTo(lights.r * 0.95, 0);
      ctx.lineTo(-lights.r * 0.95, 0);
      ctx.fill();
    }
    ctx.scale(1, 0.42 * sy);
    ctx.drawImage(pool(), -lights.r * 1.25, -lights.r * 1.25, lights.r * 2.5, lights.r * 2.5);
    ctx.restore();
  }
  function pool() {
    if (spot.width === 256) return spot;
    spot.width = spot.height = 256;
    const c = spot.getContext('2d'),
      g = c.createRadialGradient(128, 128, 10, 128, 128, 126);
    g.addColorStop(0, '#7fb4ffb0');
    g.addColorStop(0.72, '#4c86dc80');
    g.addColorStop(0.86, '#3f74c838');
    g.addColorStop(1, '#3f74c800');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    return spot;
  }
  // A ring on the floor and arrows for whoever everybody is after.
  function target(f, time) {
    const u = unit(f),
      r = (30 + Math.sin(time * 9) * 3) * u;
    ctx.save();
    ctx.translate(f.x, f.y * sy);
    ctx.scale(1, 0.38);
    ctx.lineWidth = 3 * u;
    ctx.strokeStyle = '#ffcf32';
    ctx.setLineDash([12 * u, 7 * u]);
    ctx.lineDashOffset = -time * 60;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Numbers grow over the body on the mat; the referee's arm sets the beat.
  function counts(alive, game) {
    const lying = alive.filter((f) => f.state === 'down' && f.count >= 1);
    const shown = game.hush && lying.length > 1 ? [lying[0]] : lying;
    for (const f of shown) {
      const n = Math.min(10, Math.floor(f.count)),
        t = f.count % 1,
        two = shown !== lying,
        big = game.hush ? 1 : alive.length > 14 ? 0.42 : 0.62;
      const x = two ? game.hush.x : f.x,
        u = unit(f),
        y = f.y * sy - (two ? 52 : 47) * u;
      const size = u * 27 * big * (1 + Math.max(0, 0.7 - t * 4)) * (n > 6 ? 1.18 : 1);
      ctx.save();
      ctx.translate(x - (two ? 0 : (Math.sign(f.recoil) || 1) * -12 * u), y);
      ctx.scale(size / 100, size / 100);
      ctx.font = 'italic 400 100px Anton';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 20;
      ctx.strokeStyle = '#0a0f26';
      ctx.fillStyle = n > 8 ? '#ff4a3c' : n > 6 ? '#ffb52e' : '#fff';
      ctx.strokeText(n, 0, 0);
      ctx.fillText(n, 0, 0);
      ctx.restore();
    }
  }
  // Every new font size costs milliseconds, so names keep one size and are scaled.
  const TYPE = 20,
    widths = new Map();
  function measure(text) {
    if (!widths.has(text)) widths.set(text, ctx.measureText(text).width / TYPE);
    return widths.get(text);
  }
  function names(actors, playing) {
    const used = [],
      zoom = camera.zoom;
    const compact = actors.length > 10 && width < 620;
    const font = clamp((actors.length > 10 ? 14 : 18) * zoom, css(actors.length > 10 ? 10 : 12), css(20));
    const h = font * (compact ? 1.19 : 1.43);
    ctx.font = '800 ' + TYPE + 'px -apple-system,system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const s of bursts)
      if (s.label) {
        const unit = (s.u * zoom) / 2.6;
        used.push({
          x: 600 + (s.x - camera.x) * zoom,
          y: (400 + (s.y - camera.y) * zoom) * sy + (labelY(s.t) - 12) * unit,
          w: 115 * unit,
        });
      }
    const positions = actors.map((f) => ({
      f,
      x: 600 + (f.x - camera.x) * zoom,
      base: (400 + (f.y - camera.y) * zoom) * sy,
      u: unit(f) * zoom,
    }));
    for (const { f, x, base, u } of positions) {
      const maxW = compact ? 2.28 * font : Math.min(225, 1000 / Math.ceil(Math.sqrt(actors.length)));
      let text = compact ? String(f.id + 1) : f.label;
      if (!compact && measure(text) * font > maxW - font) {
        const letters = Array.from(text);
        const suffix = text.match(/ \d+$/)?.[0] || '';
        while (letters.length > 1 && measure(letters.join('') + '…' + suffix) * font > maxW - font)
          letters.pop();
        text = letters.join('') + '…' + suffix;
      }
      const w = compact
        ? maxW
        : Math.min(maxW, Math.max(measure(text) * font + font * 1.4, font * 3.65));
      const gap = h * 0.5 + font * (compact ? 0.16 : 0.35);
      const px = clamp(x, w / 2 + 5, 1195 - w / 2);
      let py = base + gap;
      if (playing) {
        // A label can move above the head if it would cover another face or name.
        const spots = [py, base - 56 * u - gap, py + h + 5, base - 56 * u - gap - h - 5];
        let best = Infinity;
        spots.forEach((y, i) => {
          if (y > 800 * sy - h * 0.67 || y < 125 * sy) return;
          let score = i;
          for (const a of used)
            if (Math.abs(a.x - px) < (w + a.w) / 2 + 2 && Math.abs(y - a.y) < h + 4) score += 25;
          for (const a of positions)
            if (Math.abs(a.x - px) < w / 2 + a.u * 10 && Math.abs(y - a.base + 40 * a.u) < h / 2 + a.u * 13)
              score += 12;
          if (score < best) {
            py = y;
            best = score;
          }
        });
      }
      py = Math.min(py, 800 * sy - h * 0.75);
      used.push({ x: px, y: py, w });
      ctx.fillStyle = '#060d22ed';
      ctx.beginPath();
      ctx.roundRect(px - w / 2, py - h / 2, w, h + 3, 5);
      ctx.fill();
      ctx.fillStyle = Fighters.get(f.id).p[3];
      ctx.fillRect(px - w / 2 + 3, py - font * 0.32, 4, font * 0.65);
      ctx.fillStyle = '#fff';
      ctx.save();
      ctx.translate(px + 2, py);
      ctx.scale(font / TYPE, font / TYPE);
      ctx.fillText(text, 0, 0, ((w - 10) * TYPE) / font);
      ctx.restore();
      ctx.fillStyle = '#491626';
      ctx.fillRect(px - w / 2 + 3, py + h / 2, w - 6, 4);
      // On the mat the bar shows how far somebody has got up again.
      const down = f.state === 'down';
      ctx.fillStyle = down ? '#ffb02c' : f.hp > 50 ? '#45ef99' : f.hp > 25 ? '#ffda47' : '#ff4548';
      ctx.fillRect(px - w / 2 + 3, py + h / 2, (w - 6) * (down ? f.effort : f.hp / 100), 4);
    }
  }
  // Reads the match between two steps, so slow motion stays smooth.
  function between(f, alpha) {
    if (f.px === undefined) return f;
    const q = Object.create(f);
    q.x = mix(f.px, f.x, alpha);
    q.y = mix(f.py, f.y, alpha);
    if (f.attack) q.attack = { ...f.attack, age: Math.max(0, f.attack.age - 1 + alpha) };
    return q;
  }
  function draw(players, time, dt, game, alpha = 1, simDt = dt) {
    const playing = !!game;
    clockTime += simDt;
    // A phone shows a small ring, so the boxers fill more of it.
    const drawn = playing ? players.map((f) => between(f, alpha)) : players;
    const alive = drawn.filter((f) => f.active);
    let desired = clamp(Math.sqrt(8 / Math.max(1, alive.length)), 0.5, 1);
    if (playing && game.phase === 'brawl') desired *= 0.88;
    if (!playing) {
      if (alive.length <= 2) desired = 1.38;
      else if (alive.length > 10) desired *= width < 620 ? 0.72 : 0.83;
    }
    scale = playing ? mix(scale, desired, Math.min(1, dt * 3)) : desired;
    if (playing) {
      if (!reduced.matches) follow(game, alive, dt);
      officiate(game, alive, simDt);
      for (const f of drawn) {
        const v = view(f),
          to = f.state === 'down' || f.state === 'out' ? 1 : 0;
        v.lie = mix(v.lie, to, 1 - Math.exp(-simDt * (to ? 11 : 18)));
        if (v.lie < 0.02) v.lie = 0;
        if ((v.moodTime -= simDt) < 0) v.mood = '';
        v.crown = game.marked?.id === f.id;
        v.belt = game.phase === 'win' && game.wanted === 1 && f.active;
      }
    }
    dark = mix(dark, playing && ['walk', 'bout', 'win'].includes(game.phase) ? 1 : 0, 1 - Math.exp(-dt * 2.4));
    const z = camera.zoom,
      dpr = canvas.width / 1200;
    const offset = reduced.matches ? 0 : shake * 9;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    ctx.translate(
      600 + kick * offset * Math.cos(shake * 11),
      400 * sy + offset * Math.sin(shake * 16) * 0.65,
    );
    const zoom = z * (1 + offset * 0.0025);
    ctx.scale(zoom, zoom);
    ctx.translate(-camera.x, -camera.y * sy);
    const at = ctx.getTransform();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (offset > 0.1 || !bg.naturalWidth) {
      // A shaken picture shows its edges.
      ctx.fillStyle = '#080e20';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (bg.naturalWidth) backdrop(at.e, at.f, zoom);
    ctx.setTransform(at);
    if (bg.naturalWidth) flex();
    flashTime += dt;
    if (!reduced.matches) {
      // The hotter it gets, the more cameras go off in the stands.
      const heat = playing && (game.hush || game.phase === 'win' || game.pair) ? 3 : 1;
      for (let i = 0; i < heat; i++) {
        const pace = 2.4 + i * 1.3,
          step = Math.floor(flashTime * pace) + i * 31,
          p = (flashTime * pace) % 1;
        ctx.globalAlpha = Math.max(0, 1 - p * 3);
        ctx.fillStyle = '#e6faff';
        ctx.font = '28px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('✦', 60 + ((step * 347) % 1080), (146 + ((step * 47) % 75)) * sy);
      }
      ctx.globalAlpha = 1;
    }
    if (playing) lights(game, alive);
    if (playing && game.marked) target(alive.find((f) => f.id === game.marked.id) || game.marked, clockTime);
    const sorted = drawn.filter((f) => f.age < 66).sort((a, b) => a.y - b.y);
    let judge = playing && alive.length <= 14;
    const showRef = () => {
      judge = false;
      ctx.save();
      ctx.translate(ref.x, ref.y * sy);
      Fighters.referee(ctx, ref, clockTime, unit(ref) * 1.04);
      ctx.restore();
    };
    for (const f of sorted) {
      if (judge && ref.y < f.y) showRef();
      ctx.save();
      ctx.translate(f.x, f.y * sy);
      if (!playing) Fighters.idle(ctx, f, reduced.matches ? 0 : time, unit(f));
      else Fighters.draw(ctx, f, clockTime, unit(f), sy, view(f));
      ctx.restore();
    }
    if (judge) showRef();
    for (const q of dust) {
      ctx.globalAlpha = clamp(2 - (q.t / q.life) * 2, 0, 1);
      ctx.fillStyle = q.color;
      ctx.fillRect(q.x, q.y * sy - q.h, q.size, q.size);
    }
    ctx.globalAlpha = 1;
    effects();
    if (playing) counts(alive, game);
    ctx.restore();
    if (playing && game.phase === 'win') confetti(simDt);
    names(alive, playing);
    if (blink > 0 && !reduced.matches) {
      ctx.fillStyle = 'rgba(235,245,255,' + blink * 0.8 + ')';
      ctx.fillRect(0, 0, 1200, 800 * sy);
    }
    blink = Math.max(0, blink - dt * 3.4);
    shake *= Math.exp(-dt * 13);
    for (const s of bursts) s.t += dt;
    bursts = bursts.filter((s) => s.t < (s.hold || (s.ko ? 0.75 : 0.5)));
    for (const s of ropes) s.t += simDt;
    ropes = ropes.filter((s) => s.t < 0.6);
    for (const q of dust) {
      q.t += simDt;
      q.x += q.vx * simDt;
      q.y += q.vy * simDt;
      q.vh -= q.g * simDt;
      q.h = Math.max(0, q.h + q.vh * simDt);
      q.vx *= 0.985;
    }
    dust = dust.filter((q) => q.t < q.life);
  }
  function confetti(dt) {
    lost += dt;
    if (reduced.matches) return;
    const count = 70;
    for (let i = 0; i < count; i++) {
      const u = lost * (0.42 + (i % 7) * 0.05) - (i % 10) * 0.06;
      if (u < 0 || u > 1.2) continue;
      ctx.fillStyle = GOLD[i % GOLD.length];
      const x = ((i * 397) % 1200) + Math.sin(i + lost * 4) * 26,
        w = 11 * Math.abs(Math.sin(i + lost * 7)) + 2;
      ctx.fillRect(x, u * 800 * sy - 20, w, 9);
    }
  }
  return { draw, resize, event, reset, mood, camera };
})();
