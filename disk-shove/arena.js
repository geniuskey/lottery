const DiskArena = (() => {
  const canvas = document.getElementById('gameCanvas'),
    space = document.getElementById('space');
  const c = canvas.getContext('2d');
  const { tilt, ellipse, color, sprite } = DiskArt;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let w,
    h,
    shake = 0,
    effects = [];
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, Math.max(1.5, devicePixelRatio || 1), 2100 / Math.max(w, h));
    for (const layer of [canvas, space]) {
      layer.width = Math.round(w * dpr);
      layer.height = Math.round(h * dpr);
      layer.getContext('2d').scale(dpr, dpr);
    }
    DiskArt.sky(space.getContext('2d'), w, h);
  }
  function reset() {
    effects = [];
    shake = 0;
  }
  function impact(e) {
    const out = e.kind === 'out';
    if (reduced.matches || (!out && !e.heavy && effects.length > 5)) return;
    if (!out && effects.length >= 14) return;
    shake = Math.max(shake, out ? 7 : e.heavy ? 3 : 0);
    effects.push({ ...e, age: 0, duration: out ? 0.64 : 0.28, angle: Math.atan2(e.y, e.x) });
  }
  function sparks(dt) {
    for (const e of effects) {
      e.age += dt;
      const t = e.age / e.duration;
      if (t >= 1) continue;
      const out = e.kind === 'out';
      c.save();
      c.translate(e.x, e.y * tilt);
      c.globalAlpha = 1 - t;
      if (out) {
        c.translate(Math.cos(e.angle) * t * 176, Math.sin(e.angle) * t * 120 + 240 * t * t - 120 * t);
        c.save();
        c.rotate(6 * t);
        const size = e.p.r * (1 + 0.5 * Math.sin(t * 5));
        c.drawImage(sprite(e.p.id, 'hit'), -1.25 * size, -1.1 * size, 2.5 * size, 2.2 * size);
        c.restore();
        c.font = 'italic 900 36px Arial';
        c.lineWidth = 8;
        c.strokeStyle = '#240b3a';
        c.fillStyle = '#fff071';
        c.textAlign = 'center';
        c.strokeText('OUT!', 0, -size);
        c.fillText('OUT!', 0, -size);
      } else {
        ellipse(c, 0, 0, t * 82, t * 65, null, e.heavy ? '#ffed87' : '#adefff', 6 - 5 * t);
        for (let i = 0; i < 9; i++) {
          c.rotate((2 * Math.PI) / 9);
          c.fillStyle = i % 2 ? '#fff' : '#ffad28';
          c.fillRect(8 + t * (55 + 28 * (i % 3)), -3, 29 * (1 - t), 6);
        }
      }
      c.restore();
    }
    effects = effects.filter((e) => e.age < e.duration);
  }
  function disk(p, numbered) {
    const { x, r, id, vx, vy } = p,
      y = p.y * tilt;
    const dash = p.boost && !reduced.matches,
      hit = p.stun > 4;
    ellipse(c, x, y + 9, r * 0.98, r * 0.63, '#04071abc');
    if (dash) {
      c.save();
      c.translate(x, y);
      c.rotate(Math.atan2(vy * tilt, vx));
      const l = r * 2.5;
      const g = c.createLinearGradient(-l, 0, 0, 0);
      g.addColorStop(0, '#ffffff00');
      g.addColorStop(1, color(id));
      c.fillStyle = g;
      c.fillRect(-l, -r * 0.42, l, r * 0.84);
      c.fillRect(-l * 1.2, -r * 0.57, l * 1.2, r * 0.08);
      c.fillRect(-l * 0.9, r * 0.5, l * 0.9, r * 0.08);
      c.restore();
    }
    const recoil = hit && !reduced.matches ? p.stun / 140 : 0;
    const sw = r * 2.5 * (1 + recoil),
      sh = r * 2.1875 * (1 - recoil);
    c.drawImage(
      sprite(id, numbered ? 'number' : hit ? 'hit' : dash ? 'dash' : 'idle'),
      x - sw / 2,
      y - sh * 0.68,
      sw,
      sh,
    );
  }
  function tags(players, scale, numbered) {
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    if (numbered) {
      // Keep the identifier on the disk, even in a sixty-player pile-up.
      c.font = '900 ' + Math.max(11 / scale, players[0].r * 0.86) + 'px Arial';
      c.lineWidth = 4;
      c.strokeStyle = '#ffffffad';
      c.fillStyle = '#0a0b29';
      for (const p of players) {
        const y = p.y * tilt - p.r * 0.45;
        c.strokeText(p.id + 1, p.x, y);
        c.fillText(p.id + 1, p.x, y);
      }
      return;
    }
    const boxes = [];
    const font = Math.max(13 / scale, players.length > 8 ? 20 : 24);
    const height = font * 1.42;
    c.font = '800 ' + font + 'px -apple-system, BlinkMacSystemFont, "Malgun Gothic", sans-serif';
    for (const p of players) {
      const text = Array.from(p.label).length > 4 ? '#' + (p.id + 1) : p.label;
      const width = Math.ceil(c.measureText(text).width + font * 1.14);
      const x = Math.max(-w / scale / 2 + width / 2 + 3, Math.min(p.x, w / scale / 2 - width / 2 - 3));
      const y0 = p.y * tilt;
      const below = y0 + p.r * 0.61 + height * 0.47;
      const above = y0 - p.r * 1.49 - height / 2;
      const blocked = (y) =>
        boxes.some((b) => Math.abs(x - b.x) < (width + b.width) / 2 + 2 && Math.abs(y - b.y) < height + 1);
      const coversFace = (y) =>
        players.some(
          (o) =>
            o !== p &&
            Math.abs(x - o.x) < width / 2 + o.r * 0.43 &&
            Math.abs(y - o.y * tilt + o.r * 0.46) < height / 2 + o.r * 0.26,
        );
      const y =
        blocked(below) || coversFace(below)
          ? ([above, below, y0].find((v) => !blocked(v) && !coversFace(v)) ?? below)
          : below;
      boxes.push({ x, y, width });
      c.beginPath();
      c.roundRect(x - width / 2, y - height / 2, width, height, font * 0.29);
      c.fillStyle = '#080921ee';
      c.fill();
      c.lineWidth = Math.max(1 / scale, 2);
      c.strokeStyle = color(p.id);
      c.stroke();
      c.fillStyle = '#fff';
      c.fillText(text, x, y + font * 0.06);
    }
  }
  function draw(game, ready, dt = 0) {
    if (!w || !h) return;
    c.clearRect(0, 0, w, h);
    const f = game.radius / DiskBattle.radius;
    const scale = Math.min(w / 1030, h / (ready ? 1020 : 914)) * (1 + 0.42 * (1 - f));
    c.save();
    shake = Math.max(0, shake - dt * 55);
    const center = ready ? 0.59 : 0.55;
    c.translate(w / 2 + shake * Math.sin(game.tick * 4), h * center + shake * Math.cos(game.tick * 3));
    c.scale(scale, scale);
    c.drawImage(DiskArt.platform(), -540 * f, -360 * f, 1080 * f, 790 * f);
    if (!ready) {
      if (game.pulse) {
        const r = game.pulse;
        ellipse(c, 0, 0, r, r * tilt, '#ff277029', '#ff3875', 15);
        ellipse(c, 0, 0, r, r * tilt, null, '#fff7c2', 5);
      } else if (game.nextWave - game.tick < 60) {
        const r = game.nextWave - game.tick + 24;
        ellipse(c, 0, 0, r, r * tilt, '#ff4b8422', '#ff6094', 5);
      }
    }
    const players = game.alive.slice().sort((a, b) => a.y - b.y);
    const numbered = players.length > 12 || (players.length > 8 && scale < 0.6);
    for (const p of players) disk(p, numbered);
    sparks(dt);
    tags(players, scale, numbered);
    c.restore();
  }
  return { resize, reset, impact, draw };
})();
