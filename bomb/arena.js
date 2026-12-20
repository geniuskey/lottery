const Arena = (() => {
  const canvas = document.getElementById('canvas'),
    ctx = canvas.getContext('2d');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = 2 * Math.PI,
    clamp = (v) => Math.max(0, Math.min(1, v)),
    mix = (a, b, t) => a + (b - a) * t;
  let w,
    h,
    dpr,
    players = [],
    layouts = new Map();
  const glow = document.createElement('canvas');
  glow.width = glow.height = 128;
  const g = glow.getContext('2d'),
    grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, '#ffea80');
  grad.addColorStop(0.22, '#ff7720bb');
  grad.addColorStop(1, '#ff290000');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1, 2100 / w);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    layouts.clear();
  }
  function reset(list) {
    players = list;
    layouts.clear();
  }
  function layout(ids) {
    if (layouts.has(ids.length)) return layouts.get(ids.length);
    const n = ids.length,
      center = 0.553 * h;
    const slots = [];
    if (n <= 10) {
      const size = Math.min(
        w * (n <= 6 ? 0.134 : n <= 8 ? 0.114 : 0.094),
        h * (n <= 6 ? 0.164 : n <= 8 ? 0.132 : 0.102),
      );
      const rx = w * (n === 2 ? 0.243 : 0.317),
        ry = h * (n <= 6 ? 0.196 : 0.219);
      for (let i = 0; i < n; i++) {
        const a = n === 1 ? 0 : n === 2 ? i * Math.PI - Math.PI / 2 : (tau * (i + 0.5)) / n;
        slots.push({
          x: w / 2 + (n === 1 ? 0 : rx * Math.sin(a)),
          y: center - (n === 1 ? 0 : ry * Math.cos(a)),
          size,
        });
      }
    } else {
      // Reserve the middle for the lit bomb. Outer rows follow the platform rim.
      const rows = n <= 26 ? 4 : 5,
        pitch = (h * 0.545) / rows;
      // Even inner rows keep both players and their labels clear of the fuse.
      const across = rows === 4 ? 2 * Math.round((n + 4) / 8) : n < 30 ? 6 : 8;
      const middle = rows === 4 ? [across, across] : [across, n < 32 ? 6 : 8, across];
      const remaining = n - middle.reduce((a, b) => a + b);
      const counts = [Math.floor(remaining / 2), ...middle, Math.ceil(remaining / 2)];
      const size = Math.min(0.091 * w, pitch * 0.62, Math.max(12, (pitch - 17) / 1.17));
      counts.forEach((count, row) => {
        const outer = row === 0 || row === rows - 1;
        const y = center + (row - (rows - 1) / 2) * pitch;
        const gap = outer ? 0 : Math.min(0.107 * w, h * 0.091);
        const span = Math.min((outer ? 0.63 : 0.83) * w, (count - 1) * Math.max(33, size * 1.92) + gap);
        const step = (span - gap) / Math.max(1, count - 1);
        for (let j = 0; j < count; j++) {
          const offset = j < Math.floor(count / 2) ? 0 : gap;
          slots.push({ x: w / 2 - span / 2 + j * step + offset, y, size });
        }
      });
    }
    const positions = new Map(ids.map((id, i) => [id, slots[i]]));
    layouts.set(n, positions);
    return positions;
  }
  function shadow(x, y, s) {
    ctx.fillStyle = '#05082e80';
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.41, s * 0.09, 0, 0, tau);
    ctx.fill();
  }
  function shine(x, y, s, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(glow, x - s / 2, y - s / 2, s, s);
    ctx.restore();
  }
  function bomb(x, y, s, t, urgent, angle = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    shine(0, 0, s * 2.1, urgent ? 0.94 : 0.55);
    ctx.scale(s / 40, s / 40);
    ctx.drawImage(urgent && Math.sin(t * 26) > 0 ? Sprites.hotBomb : Sprites.bomb, -22, -31);
    ctx.translate(17, -28);
    shine(0, 0, 33 + 4 * Math.sin(t * 23));
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4 + t * 1.4,
        d = (i * 5 + t * 38) % 14;
      ctx.fillStyle = i % 2 ? '#fff691' : '#ff9521';
      ctx.fillRect(Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d), 1.1, 1.1);
    }
    ctx.fillStyle = '#fff79a';
    ctx.fillRect(-1, -7, 2, 14);
    ctx.fillRect(-7, -1, 14, 2);
    ctx.fillStyle = 'white';
    ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
  }
  function label(p, x, y, s, hot, numbered) {
    const px = Math.max(numbered ? 11 : 12, Math.min(s * 0.255, w * 0.017, 24));
    ctx.font = '900 ' + Math.round(px) + 'px -apple-system, "Apple SD Gothic Neo", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const limit = Math.max(25, Math.min(s * 1.5, w * 0.215));
    let name = numbered ? String(p.id + 1) : p.label;
    if (ctx.measureText(name).width > limit) name = '#' + (p.id + 1);
    const width = numbered ? px * 2.17 : Math.max(px * 2.5, ctx.measureText(name).width + px * 1.24),
      height = px * (numbered ? 1.25 : 1.43);
    ctx.fillStyle = hot ? '#ff5321' : '#080c24f5';
    ctx.beginPath();
    ctx.roundRect(x - width / 2, y, width, height, 4);
    ctx.fill();
    ctx.fillStyle = hot ? '#ffef52' : Sprites.get(p.id).base;
    ctx.fillRect(x - width / 2 + 3, y + 3, 3, height - 6);
    ctx.fillStyle = '#fff';
    ctx.fillText(name, x + 2, y + height * 0.54);
  }
  function burst(x, y, s, u) {
    const a = clamp(u / 0.76);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 1 - a ** 3;
    const r = s * (0.25 + 1.2 * Math.sqrt(a));
    shine(0, 0, r * 3, ctx.globalAlpha);
    ctx.lineWidth = 1 + s * 0.08 * (1 - a);
    ctx.strokeStyle = '#ffe586';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.2, 0, tau);
    ctx.stroke();
    for (let i = 0; i < 40; i++) {
      const angle = i * 2.4,
        d = r * (0.7 + ((i * 17) % 23) / 16);
      ctx.fillStyle = ['#ff6324', '#ffee5d', '#fff', '#291c31'][i % 4];
      const size = s * (0.04 + (i % 4) * 0.017) * (1 - a * 0.6);
      ctx.fillRect(d * Math.cos(angle), d * Math.sin(angle) + s * a * a, size, size);
    }
    for (let i = 0; i < 11; i++) {
      const angle = i * 2.4;
      const dx = Math.cos(angle) * r * 0.53,
        dy = Math.sin(angle) * r * 0.53 - s * a * 0.5;
      const size = r * (0.25 + (i % 3) * 0.06) * (1 - a);
      ctx.fillStyle = a < 0.53 ? '#e83b12' : '#33233d';
      ctx.beginPath();
      ctx.arc(dx, dy, size, 0, tau);
      ctx.fill();
      ctx.fillStyle = a < 0.53 ? '#ffd128' : '#74647b';
      ctx.beginPath();
      ctx.arc(dx, dy - size * 0.19, size * 0.77, 0, tau);
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.translate(x, y - s * (0.24 + 0.32 * a));
    ctx.rotate(-0.14);
    ctx.globalAlpha = clamp((0.94 - u) * 6);
    ctx.font = 'italic ' + Math.max(24, s * 0.64) + 'px Anton, sans-serif';
    ctx.lineWidth = s * 0.086;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#290d1e';
    ctx.fillStyle = '#fff39a';
    ctx.textAlign = 'center';
    ctx.strokeText('BOOM!', 0, 0);
    ctx.fillText('BOOM!', 0, 0);
    ctx.restore();
  }
  function draw(event, ms, finished = false) {
    if (!w || !h) return;
    const t = reduced.matches ? 0 : ms / 1000;
    const kind = event?.kind,
      u = event ? clamp((ms - event.start) / event.ms) : 0;
    const blast = kind === 'blast',
      round = event?.round;
    const ids = round?.alive || players.map((p) => p.id),
      pos = layout(ids);
    const hot = round && round.end - ms < 1450 && !blast;
    const shake = blast && !reduced.matches ? clamp(1 - u * 3) * w * 0.011 : 0;
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    canvas.style.transform = shake
      ? 'translate(' + shake * Math.sin(u * 112) + 'px,' + shake * Math.cos(u * 162) + 'px) scale(1.024)'
      : '';
    for (let i = 0; i < 54; i++) {
      const f = (i * 0.419 + t * 0.17) % 1;
      const x = w * (i % 2 === 0 ? 0.07 : 0.93) + w * 0.087 * Math.sin(i * 22 + t + f);
      const y = h * (0.98 - 0.95 * f);
      ctx.fillStyle = i % 3 ? '#ff9323' : '#ffe283';
      ctx.fillRect(x, y, Math.max(1, w / 620), Math.max(2, w / 410));
    }
    const cx = w / 2,
      cy = h * 0.55;
    const next = blast ? layout(ids.filter((id) => id !== event.id)) : null;
    const slide = finished ? 1 : reduced.matches ? Number(u > 0.7) : clamp((u - 0.41) / 0.57);
    const ease = slide * slide * (3 - 2 * slide);
    const active = kind === 'hold' ? event.id : event?.to;
    const size = Math.min(w * 0.13, h * 0.152);
    const numbered = ids.length - (blast && slide > 0.5 ? 1 : 0) > 10;
    const launchSize = size * (numbered ? 0.49 : ids.length > 6 ? 0.84 : 1);
    function grip(id) {
      const { x, y, size: s } = pos.get(id);
      const dir = x <= cx ? 1 : -1;
      return { x: x + dir * s * 0.58, y: y - s * 0.04, s: s * 0.55 };
    }
    for (const [id, slot] of pos) {
      if (blast && id === event.id) continue;
      const dest = next?.get(id) || slot;
      let x = mix(slot.x, dest.x, ease),
        y = mix(slot.y, dest.y, ease),
        s = mix(slot.size, dest.size, ease);
      const dir = x <= cx ? 1 : -1;
      const holding = kind === 'hold' && id === event.id;
      const throwing = kind === 'pass' && id === event.id;
      const recoil = reduced.matches
        ? 0
        : holding
          ? Math.sin(u * 11) * Math.exp(-u * 5)
          : throwing
            ? -Math.sin(u * Math.PI)
            : 0;
      const reach = holding ? 1 - 0.21 * clamp((u - 0.67) * 3) : throwing ? 1 - u : id === active ? u : 0;
      if (holding) {
        shine(x, y, s * 1.9, 0.92);
        const tip = y - s * 0.64 - 6 + Math.sin(t * 12) * 2;
        ctx.fillStyle = '#ffda2f';
        ctx.beginPath();
        ctx.moveTo(x - 7, tip - 9);
        ctx.lineTo(x + 7, tip - 9);
        ctx.lineTo(x, tip);
        ctx.fill();
      }
      shadow(x, y + s * 0.5, s);
      const lift =
        !reduced.matches && (throwing || finished) ? s * 0.11 * Math.abs(Math.sin(u * Math.PI)) : 0;
      Sprites.draw(
        ctx,
        id,
        x - dir * s * 0.125 * recoil,
        y - lift,
        s,
        dir,
        Math.sin(4 * t + id),
        { reach, scared: holding || id === active },
        (t + id * 0.8) % 3.4 < 0.1,
      );
      label(players[id], x, y + s * 0.54, s, holding, numbered);
    }
    if (!event) {
      shadow(cx, cy + launchSize * 0.54, launchSize);
      bomb(cx, cy + Math.sin(3 * t) * size * 0.038, launchSize, t, false, Math.sin(t * 2) * 0.07);
    } else if (blast) {
      const slot = pos.get(event.id);
      if (u < 0.94 && !finished) {
        const strength = Math.max(size * 0.62, slot.size);
        if (!reduced.matches && u < 0.75) {
          const sign = slot.x > cx ? 1 : -1;
          ctx.save();
          ctx.translate(slot.x + sign * w * 0.28 * u, slot.y - h * (1.36 * u - 1.95 * u * u));
          ctx.rotate(sign * 6 * u);
          ctx.globalAlpha = clamp(2.2 - 3 * u);
          Sprites.draw(ctx, event.id, 0, 0, slot.size * (1 - u), sign, 0, { scared: true }, true);
          ctx.restore();
        }
        burst(slot.x, slot.y, strength, u);
      }
    } else if (kind === 'hold') {
      const a = grip(event.id);
      bomb(a.x, a.y, a.s * (1 + 0.055 * Math.sin(t * 17)), t, hot);
    } else {
      const a = kind === 'launch' ? { x: cx, y: cy, s: launchSize } : grip(event.id);
      const b = grip(event.to);
      const arc = Math.min(h * 0.165, Math.hypot(b.x - a.x, b.y - a.y) * 0.39);
      const at = (v) => ({ x: mix(a.x, b.x, v), y: mix(a.y, b.y, v) - 4 * v * (1 - v) * arc });
      const point = at(u),
        s = mix(a.s, b.s, u) * (1 + 0.36 * Math.sin(Math.PI * u));
      if (!reduced.matches) {
        for (let i = 9; i > 0; i--) {
          const q = at(Math.max(0, u - i * 0.026));
          shine(q.x, q.y, s * (1.4 - i * 0.09), 0.96 - i * 0.09);
        }
      }
      shadow(point.x, mix(a.y, b.y, u) + s * 0.73, s);
      bomb(point.x, point.y, s, t, hot, reduced.matches ? 0 : Math.sign(b.x - a.x) * tau * u);
    }
    ctx.restore();
  }
  function pan(round, id) {
    return w ? layout(round.alive).get(id).x / w - 0.5 : 0;
  }
  return { resize, draw, reset, pan };
})();
