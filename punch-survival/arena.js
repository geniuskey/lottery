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
    flashTime = 0;
  const mix = (a, b, t) => a + (b - a) * t;
  const css = (px) => (px * 1200) / width;
  function resize() {
    const box = canvas.getBoundingClientRect();
    width = box.width || 1;
    height = box.height || 1;
    const pixel = Math.min(devicePixelRatio || 1, 2, 2500 / width);
    canvas.width = Math.round(width * pixel);
    canvas.height = Math.round(height * pixel);
    sy = (height / width) * 1.5;
    cacheRing();
  }
  function cacheRing() {
    if (!bg.naturalWidth) return;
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
    shake = kick = 0;
    bursts = [];
  }
  function unit(f) {
    return 2.64 * scale * (0.93 + (f.y - 390) * 0.00048) * Math.min(sy, 1.16);
  }
  function hit(e) {
    const { b, f, kind, block, crit, heavy, counter } = e;
    const ko = kind === 'ko',
      strength = ko ? 1 : heavy ? 0.75 : block ? 0.08 : 0.18;
    // Collapse simultaneous hit and KO callouts on the same boxer.
    if (!ko && !b.active) return;
    for (const s of bursts) if (s.id === b.id) s.label = '';
    shake = Math.max(shake, strength);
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
      ko,
      block,
      strength,
      drops,
      t: 0,
      label: ko
        ? b.reason === 'RING OUT'
          ? 'OUT!'
          : 'K.O.!'
        : counter
          ? 'COUNTER'
          : crit
            ? 'HARD HIT'
            : block
              ? 'BLOCK'
              : '',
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
        ctx.globalAlpha = clamp(1.6 - t * (ko ? 2.2 : 4), 0, 1);
        ctx.rotate(-0.12);
        ctx.font = 'italic ' + (ko ? 56 : 26) + 'px Anton';
        ctx.textAlign = 'center';
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#12132a';
        ctx.lineJoin = 'round';
        ctx.fillStyle = block ? '#b4ecff' : ko ? '#ff493a' : '#ffdf44';
        const top = labelY(t);
        ctx.strokeText(label, 0, top);
        ctx.fillText(label, 0, top);
      }
      ctx.restore();
    }
  }
  function follow(alive, dt, win) {
    const xs = alive.map((f) => f.x),
      ys = alive.map((f) => f.y);
    const l = Math.min(...xs),
      r = Math.max(...xs),
      t = Math.min(...ys),
      b = Math.max(...ys);
    const target = Math.min(win ? 2.2 : 1.86, 1150 / (r - l + 340), 700 / (b - t + 315));
    const ease = 1 - Math.exp(-dt * 3.5);
    camera.zoom = mix(camera.zoom, Math.max(camera.zoom, target), ease);
    const w = 600 / camera.zoom,
      h = 400 / camera.zoom;
    camera.x = clamp(mix(camera.x, (l + r) / 2, ease), w, 1200 - w);
    camera.y = clamp(mix(camera.y, (t + b) / 2 - 94, ease), h, 800 - h);
  }
  function names(actors, playing) {
    const used = [],
      zoom = camera.zoom;
    const compact = actors.length > 10 && width < 620;
    const font = clamp((actors.length > 10 ? 14 : 18) * zoom, css(actors.length > 10 ? 10 : 12), css(20));
    const h = font * (compact ? 1.19 : 1.43);
    ctx.font = '800 ' + font + 'px -apple-system,system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const s of bursts)
      if (s.label) {
        const unit = (s.u * zoom) / 2.6;
        used.push({
          x: 600 + (s.x - camera.x) * zoom,
          y: (400 + (s.y - camera.y) * zoom) * sy + (labelY(s.t) - (s.ko ? 24 : 12)) * unit,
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
      if (!compact && ctx.measureText(text).width > maxW - font) {
        const letters = Array.from(text);
        const suffix = text.match(/ \d+$/)?.[0] || '';
        while (letters.length > 1 && ctx.measureText(letters.join('') + '…' + suffix).width > maxW - font)
          letters.pop();
        text = letters.join('') + '…' + suffix;
      }
      const w = compact
        ? maxW
        : Math.min(maxW, Math.max(ctx.measureText(text).width + font * 1.4, font * 3.65));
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
      ctx.fillText(text, px + 2, py, w - 10);
      ctx.fillStyle = '#491626';
      ctx.fillRect(px - w / 2 + 3, py + h / 2, w - 6, 4);
      ctx.fillStyle = f.hp > 50 ? '#45ef99' : f.hp > 25 ? '#ffda47' : '#ff4548';
      ctx.fillRect(px - w / 2 + 3, py + h / 2, ((w - 6) * f.hp) / 100, 4);
    }
  }
  function draw(players, time, dt, playing, win) {
    const alive = players.filter((f) => f.active);
    let desired = clamp(Math.sqrt(8 / Math.max(1, alive.length)), 0.5, 1);
    if (!playing) {
      if (alive.length <= 2) desired = 1.38;
      else if (alive.length > 10) desired *= width < 620 ? 0.72 : 0.83;
    }
    scale = playing ? mix(scale, desired, Math.min(1, dt * 3)) : desired;
    if (playing && !reduced.matches) follow(alive, dt, win);
    const z = camera.zoom,
      dpr = canvas.width / 1200;
    const offset = reduced.matches ? 0 : shake * 9;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#080e20';
    ctx.fillRect(0, 0, 1200, 800 * sy);
    ctx.save();
    ctx.translate(
      600 + kick * offset * Math.cos(shake * 11),
      400 * sy + offset * Math.sin(shake * 16) * 0.65,
    );
    const zoom = z * (1 + offset * 0.0025);
    ctx.scale(zoom, zoom);
    ctx.translate(-camera.x, -camera.y * sy);
    if (bg.naturalWidth) ctx.drawImage(back, 0, 0, 1200, 800 * sy);
    flashTime += dt;
    if (!reduced.matches) {
      const step = Math.floor(flashTime * 2.4),
        p = (flashTime * 2.4) % 1;
      ctx.globalAlpha = Math.max(0, 1 - p * 3);
      ctx.fillStyle = '#e6faff';
      ctx.font = '28px Arial';
      ctx.fillText('✦', 60 + ((step * 347) % 1080), (146 + ((step * 47) % 75)) * sy);
      ctx.globalAlpha = 1;
    }
    const sorted = players.filter((f) => f.age < 66).sort((a, b) => a.y - b.y);
    for (const f of sorted) {
      ctx.save();
      ctx.translate(f.x, f.y * sy);
      if (!playing) Fighters.idle(ctx, f, reduced.matches ? 0 : time, unit(f));
      else Fighters.draw(ctx, f, time, unit(f), sy, win && f.active && !f.attack);
      ctx.restore();
    }
    effects();
    ctx.restore();
    names(alive, playing);
    shake *= Math.exp(-dt * 17);
    for (const s of bursts) s.t += dt;
    bursts = bursts.filter((s) => s.t < (s.ko ? 0.75 : 0.43));
  }
  return { draw, resize, hit, reset, camera };
})();
