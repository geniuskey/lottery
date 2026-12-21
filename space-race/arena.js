// Cached artwork is drawn in local sprite coordinates, independent of the viewport.
const Arena = (() => {
  const sprites = new Map(),
    tau = 2 * Math.PI;

  function sprite(key, w, h, paint) {
    if (sprites.has(key)) return sprites.get(key);
    const canvas = document.createElement('canvas');
    canvas.width = w * 2;
    canvas.height = h * 2;
    const x = canvas.getContext('2d');
    x.scale(2, 2);
    paint(x);
    sprites.set(key, canvas);
    return canvas;
  }
  function gradient(x, x1, y1, x2, y2, ...colors) {
    const fill = x.createLinearGradient(x1, y1, x2, y2);
    colors.forEach((c, i) => fill.addColorStop(i / (colors.length - 1), c));
    return fill;
  }
  function shape(x, path, fill, stroke, width = 1) {
    const p = new Path2D(path);
    x.fillStyle = fill;
    x.fill(p);
    if (stroke) {
      x.strokeStyle = stroke;
      x.lineWidth = width;
      x.stroke(p);
    }
  }
  function rocket(color) {
    return sprite(color, 140, 80, (x) => {
      const ink = '#111733',
        metal = gradient(x, 0, 19, 0, 62, '#bbceef', '#fff', '#ebf4ff', '#9eb3d5', '#4a558a');
      const paint = gradient(x, 0, 15, 0, 62, '#fff', color, color, '#31396e');
      x.lineJoin = 'round';
      for (const flip of [false, true]) {
        x.save();
        if (flip) {
          x.translate(0, 80);
          x.scale(1, -1);
        }
        shape(x, 'M41 34 18 6Q34 4 45 10L79 26Z', paint, ink, 2);
        shape(x, 'M25 9L43 13L60 22L39 16Z', '#ffffffa0');
        shape(x, 'M24 31 16 20 30 20 54 29Z', color, ink, 1.6);
        shape(x, 'M30 31 9 28 6 35 30 37Z', '#5b73a3', ink, 2);
        x.restore();
      }
      shape(
        x,
        'M15 28 39 26 39 54 15 52Z',
        gradient(x, 0, 28, 0, 52, '#bcc6ef', '#374368', '#7486b1', '#232d52'),
        ink,
        2,
      );
      shape(x, 'M12 28H19V52H12Z', color, ink, 2);
      shape(x, 'M20 27 Q79 2 133 40 Q79 78 20 53Z', metal, ink, 2.5);
      shape(x, 'M21 28Q32 23 43 22L43 58Q32 57 21 52Z', paint);
      shape(x, 'M47 21L53 20 53 60 47 59Z', paint);
      shape(x, 'M102 25Q118 30 132 40Q119 49 102 55Q114 40 102 25Z', paint, ink, 1.1);
      shape(
        x,
        'M59 36 Q61 14 88 23Q98 27 103 37L63 39Z',
        gradient(x, 69, 21, 77, 39, '#afffff', '#43bbf6', '#184285', '#101936'),
        ink,
        2.6,
      );
      shape(x, 'M64 31Q67 22 82 25L76 28Z', '#fff');
      shape(x, 'M58 46 99 44 90 49 57 49Z', color);
      shape(x, 'M10 40 28 35 69 40 28 45Z', paint, ink, 1.5);
      x.shadowBlur = 10;
      x.shadowColor = color;
      x.fillStyle = 'white';
      x.fillRect(12, 30, 3, 20);
    });
  }
  function flame(color) {
    return sprite('fire' + color, 160, 52, (x) => {
      const g = gradient(x, 0, 0, 160, 0, color + '00', color + '80', color, '#ffffff');
      x.shadowBlur = 18;
      x.shadowColor = color;
      shape(x, 'M0 26 151 12Q167 26 151 40Z', g);
      shape(x, 'M47 26 153 20Q163 26 153 32Z', gradient(x, 47, 0, 155, 0, '#ffffff00', '#ffffff'));
      x.fillStyle = g;
      x.fillRect(35, 14, 116, 1.5);
      x.fillRect(13, 36, 133, 1);
    });
  }
  function object(kind) {
    return sprite(kind, 72, 72, (x) => {
      x.lineJoin = 'round';
      x.shadowBlur = 18;
      if (kind === 'boost') {
        x.shadowColor = '#00fdff';
        for (let i = 0; i < 3; i++) {
          x.globalAlpha = 0.44 + i * 0.28;
          shape(
            x,
            'M5 20H16L29 36 16 52H5L17 36Z',
            gradient(x, 5, 20, 23, 52, '#beffff', '#25faff', '#009cf7'),
            '#92ffff',
            1.4,
          );
          x.translate(17, 0);
        }
      } else if (kind === 'item') {
        x.shadowColor = '#ff9618';
        x.translate(36, 36);
        x.rotate(-0.13);
        shape(
          x,
          'M-14 -20H14Q20 -20 20 -14V14Q20 20 14 20H-14Q-20 20 -20 14V-14Q-20 -20 -14 -20',
          gradient(x, 0, -18, 0, 18, '#fff39b', '#ffb42e', '#f2770f'),
          '#ffe796',
          2,
        );
        x.shadowBlur = 0;
        shape(
          x,
          'M-15 -15H15V15H-15Z',
          gradient(x, 0, -16, 0, 18, '#ffbe31', '#ff8914'),
          '#cf5907',
          1.4,
        );
        x.font = '1000 31px Arial';
        x.textAlign = 'center';
        x.lineWidth = 2;
        x.strokeStyle = '#c35e07';
        x.strokeText('?', 0, 11);
        x.fillStyle = 'white';
        x.fillText('?', 0, 10);
      } else {
        x.shadowColor = '#ff694080';
        shape(
          x,
          'M10 35 17 19 28 11 46 12 59 24 64 39 55 55 36 62 17 55Z',
          gradient(x, 21, 10, 49, 60, '#ffc497', '#ad6c64', '#624258', '#342c49'),
          '#ffac77',
          1.5,
        );
        x.shadowBlur = 0;
        shape(x, 'M11 35 18 20 28 12 43 13 24 23Z', '#ffdfb7a0');
        shape(x, 'M18 54 34 53 56 42 60 30 63 39 54 54 36 61Z', '#352b48');
        for (const [u, v, r] of [
          [28, 29, 8],
          [45, 23, 4],
          [44, 43, 6],
          [22, 43, 3],
        ]) {
          x.beginPath();
          x.arc(u, v + 1, r, 0, tau);
          x.fillStyle = '#f4b190';
          x.fill();
          x.beginPath();
          x.arc(u, v, r, 0, tau);
          x.fillStyle = '#563647';
          x.fill();
        }
      }
    });
  }
  // Paint a small flipbook once. A pile-up only needs one blit per explosion.
  function explosion(frame) {
    return sprite('explosion' + frame, 180, 180, (x) => {
      x.translate(90, 90);
      const t = frame / 15,
        heat = 1 - t;
      const radius = 12 + Math.sqrt(t) * 72;
      const glow = x.createRadialGradient(0, 0, 0, 0, 0, radius);
      glow.addColorStop(0, '#fff8ae');
      glow.addColorStop(0.32, '#ff902e');
      glow.addColorStop(0.6, '#fc4117b0');
      glow.addColorStop(1, '#ff3d0000');
      x.fillStyle = glow;
      x.fillRect(-90, -90, 180, 180);
      for (let i = 0; i < 19; i++) {
        const a = i * 2.4,
          r = radius * (0.34 + (0.38 * (i % 4)) / 3);
        x.beginPath();
        x.arc(Math.cos(a) * r, Math.sin(a) * r, (7 + (i % 5) * 3) * (0.45 + heat), 0, tau);
        x.fillStyle = t > 0.68 ? '#653c3b95' : i % 3 ? '#ff49168f' : '#ffb520df';
        x.fill();
      }
      x.beginPath();
      for (let i = 0; i < 36; i++) {
        const a = (i * tau) / 36,
          r = (i % 2 ? 26 : 72 - (i % 7) * 5) * heat;
        x.lineTo(Math.sin(a) * r, Math.cos(a) * r);
      }
      x.fillStyle = frame < 6 ? '#fffddc' : '#ffcd4c';
      x.fill();
      x.strokeStyle = '#ffdc8c';
      x.lineWidth = 3 * heat;
      x.beginPath();
      x.arc(0, 0, radius, 0, tau);
      x.stroke();
    });
  }
  function create(canvas) {
    const x = canvas.getContext('2d'),
      reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const effects = [],
      sparks = [],
      trails = new Map(),
      tags = new Map();
    let w,
      h,
      dpr,
      camera = 0,
      span = 0,
      shake = 0,
      clock = 0;
    function resize() {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      dpr = Math.min(devicePixelRatio || 1, 2, 2200 / w);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      tags.clear();
    }
    function reset() {
      camera = span = clock = shake = 0;
      effects.length = sparks.length = 0;
      trails.clear();
      tags.clear();
    }
    function burst(e) {
      if (reduced.matches) return;
      const { type, ship } = e;
      const blast = type === 'hazard' || type === 'item_hit';
      const bump = type === 'collision' || type === 'ricochet';
      if (
        !blast &&
        !bump &&
        !['item_block', 'sling', 'restart', 'finish', 'warp', 'overdrive'].includes(type)
      )
        return;
      if (blast) shake = 2;
      const color = blast
        ? '#ff822f'
        : bump
          ? '#ffd977'
          : type === 'item_block'
            ? '#53fbff'
            : ship.color;
      const crash = type === 'collision' && e.closingSpeed > 0.2;
      if ((!bump || crash) && effects.length < 54)
        effects.push({ ...e, color, blast, crash, born: clock });
      const n = blast ? 27 : bump ? 7 : 10;
      for (let i = 0; i < n && sparks.length < 260; i++) {
        const a = (tau * i) / n,
          r = (blast ? 105 : 54) * (1 + Math.random() * 2);
        sparks.push({
          x: e.x,
          progress: e.progress,
          born: clock,
          ttl: (bump ? 0.12 : 0.26) + Math.random() * 0.26,
          vx: Math.cos(a) * r,
          vy: Math.sin(a) * r,
          color: i % 3 ? color : '#fff9c6',
        });
      }
    }
    function drawEffects(px, py, size, game) {
      x.save();
      for (let i = effects.length - 1; i >= 0; i--) {
        const e = effects[i],
          t = (clock - e.born) / (e.blast ? 0.57 : e.crash ? 0.24 : 0.38);
        if (t >= 1) {
          effects.splice(i, 1);
          continue;
        }
        const u = px(e.x),
          v = py(e.progress);
        x.globalAlpha = 1 - t * t;
        if (e.item === 'EMP' && e.sourceId !== undefined) {
          const source = game.ships[e.sourceId],
            sx = px(source.x),
            sy = py(source.progress);
          x.beginPath();
          x.moveTo(sx, sy);
          for (let j = 1; j < 15; j++)
            x.lineTo(
              sx + ((u - sx) * j) / 15 + Math.sin(j * 3 + clock * 45) * 12,
              sy + ((v - sy) * j) / 15,
            );
          x.lineTo(u, v);
          x.lineWidth = 5;
          x.strokeStyle = '#b362ff';
          x.stroke();
          x.lineWidth = 1.7;
          x.strokeStyle = '#fff';
          x.stroke();
        }
        if (e.blast || e.crash) {
          const d = size * (e.crash ? 1.18 : 2.5);
          x.drawImage(explosion(Math.floor(t * 16)), u - d / 2, v - d / 2, d, d);
        } else {
          x.strokeStyle = e.color;
          x.lineWidth = 3 * (1 - t);
          x.beginPath();
          x.arc(u, v, size * (0.32 + t * 0.74), 0, tau);
          x.stroke();
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i],
          age = clock - s.born;
        if (age >= s.ttl) {
          sparks.splice(i, 1);
          continue;
        }
        x.globalAlpha = 1 - age / s.ttl;
        x.fillStyle = s.color;
        x.fillRect(px(s.x) + s.vx * age, py(s.progress) + s.vy * age, 2.6, 5);
      }
      x.restore();
    }
    function gate(y, finish) {
      if (y < -5 || y > h) return;
      const c = finish ? '#ffda67' : '#a5a8ff';
      x.save();
      x.translate(0, y);
      x.fillStyle = gradient(x, 0, -20, 0, 20, c + '00', c + '33', c + '00');
      x.fillRect(0, -20, w, 40);
      x.fillStyle = c + '99';
      for (let i = 0; i < w; i += 8) x.fillRect(i, i % 16 ? -8 : 0, 8, 8);
      x.fillStyle = c;
      x.fillRect(0, -1, w, 2);
      x.beginPath();
      x.roundRect(w / 2 - 42, -12, 84, 24, 6);
      x.fillStyle = '#101632';
      x.fill();
      x.strokeStyle = c;
      x.stroke();
      x.font = 'bold 13px monospace';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = c;
      x.fillText(finish ? 'FINISH' : 'START', w / 2, 0);
      x.restore();
    }
    function drawField(game, px, py, size) {
      const icon = clamp(size * 0.72, 29, 57);
      for (const o of game.field) {
        if (o.used) continue;
        const y = py(o.at);
        if (y < -icon) break;
        if (y > h + icon) continue;
        x.save();
        x.translate(px(o.x), y);
        if (o.kind === 'boost') x.rotate(-Math.PI / 2);
        if (o.kind === 'rock' && !reduced.matches) x.rotate(o.roll * tau + clock * 0.85);
        x.drawImage(object(o.kind), -icon / 2, -icon / 2, icon, icon);
        x.restore();
      }
    }
    function missile(p, px, py, size) {
      const t = p.elapsed / p.duration,
        tx = px(p.target.x),
        ty = py(p.target.progress);
      const sx = px(p.x),
        sy = py(p.start);
      // Curved homing path pinned to the actual firing point and moving target.
      const path = (f) => [
        sx + (tx - sx) * f + p.bend * w * 0.6 * Math.sin(Math.PI * f),
        sy + (ty - sy) * f - Math.min(24, Math.abs(sy - ty) * 0.14) * Math.sin(Math.PI * f),
      ];
      const [u, v] = path(t),
        [ax, ay] = path(t - 0.01);
      x.save();
      x.translate(tx, ty);
      x.strokeStyle = '#ff4239';
      x.lineWidth = 2.5;
      const r = size * (0.7 - t * 0.2);
      x.beginPath();
      for (let j = 0; j < 4; j++) {
        x.moveTo(r * 0.54, -r);
        x.lineTo(r, -r);
        x.lineTo(r, -r * 0.54);
        x.rotate(Math.PI / 2);
      }
      x.stroke();
      if (size > 42) {
        x.font = '900 11px monospace';
        x.textAlign = 'center';
        x.fillStyle = '#ff5244';
        x.fillRect(-24, -r - 14, 48, 15);
        x.fillStyle = '#fff';
        x.fillText('LOCK', 0, -r - 3);
      }
      x.restore();
      x.save();
      x.lineWidth = 2;
      x.strokeStyle = '#ff804b';
      x.beginPath();
      for (let i = 0; i <= 14; i++) {
        const [a, b] = path(Math.max(0, t - 0.31 + (i * 0.31) / 14));
        x.lineTo(a, b);
      }
      x.stroke();
      x.translate(u, v);
      x.rotate(Math.atan2(v - ay, u - ax));
      const scale = clamp(size / 70, 0.61, 1);
      x.scale(scale, scale);
      x.shadowColor = '#ff5626';
      x.shadowBlur = 12;
      shape(x, 'M-37 0 -8 -5 -8 5Z', '#ffb62f');
      shape(x, 'M-15 -9 -3 -5 10 -5 19 0 10 5 -3 5 -15 9 -10 0Z', '#fff7df', '#9b2a24', 1.5);
      shape(x, 'M7 -5 19 0 7 5Z M-10 -6 -5 -5 -5 5 -10 6Z', '#ff3732');
      x.restore();
    }
    function trail(s, u, v, size, px, py) {
      if (reduced.matches) return;
      if (!trails.has(s.id)) trails.set(s.id, []);
      const points = trails.get(s.id);
      while (points.length && clock - points[0].t > 0.34) points.shift();
      if (!points.length || clock - points.at(-1).t >= 0.015)
        points.push({ x: s.x, p: s.progress, t: clock });
      if (points.length < 2) return;
      x.save();
      x.beginPath();
      for (const point of points) x.lineTo(px(point.x), py(point.p) + size * 0.32);
      x.lineTo(u, v + size * 0.32);
      x.lineWidth = size * (s.boost ? 0.15 : 0.08);
      x.lineCap = 'round';
      x.lineJoin = 'round';
      x.strokeStyle = gradient(x, u, v + size * 0.32, u, v + size * 1.6, s.color + 'd0', s.color + '00');
      x.stroke();
      x.restore();
    }
    function drawShip(point, size, px, py, time) {
      const { s, u, v } = point,
        stun = s.stun > 0,
        lit = s.boost || s.sling;
      const angle = reduced.matches ? 0 : clamp(s.vx * 0.7, -0.1, 0.1);
      if (time > 0.65 && !stun) trail(s, u, v, size, px, py);
      x.save();
      x.translate(u, v);
      if (stun && !reduced.matches) {
        for (let i = 0; i < 5; i++) {
          const a = (time * 2.8 + i * 0.2) % 1;
          x.fillStyle = 'rgba(126,133,164,' + 0.8 * (1 - a) + ')';
          x.beginPath();
          x.arc(
            Math.sin(i * 7) * a * size * 0.28,
            size * (0.2 + a * 0.92),
            size * (0.07 + a * 0.15),
            0,
            tau,
          );
          x.fill();
        }
      }
      x.rotate(angle - Math.PI / 2);
      if (!stun) {
        const d = size * (s.sling ? 2.15 : lit ? 1.6 : time ? 0.85 : 0.67);
        x.drawImage(
          flame(s.sling ? '#ffb423' : s.color),
          -size * 0.38 - d,
          -size * 0.18,
          d,
          size * 0.36,
        );
      }
      if (s.shield || (!stun && s.immune)) {
        x.beginPath();
        x.ellipse(0, 0, size * 0.57, size * 0.4, 0, 0, tau);
        x.fillStyle = '#20ebff28';
        x.strokeStyle = s.shield ? '#87ffff' : '#6fffc7';
        x.lineWidth = 2;
        x.fill();
        x.stroke();
      }
      x.globalAlpha = stun ? 0.68 : 1;
      x.drawImage(rocket(s.color), -size / 2, (-size * 2) / 7, size, (size * 4) / 7);
      x.restore();
    }
    // Put each tag near its own ship. Try alternate sides when the pack converges.
    function drawTags(points, size, compact) {
      const boxes = [],
        fs = compact ? 11 : w < 620 ? 12 : 16;
      x.font = 'bold ' + fs + 'px system-ui,sans-serif';
      x.textBaseline = 'middle';
      x.textAlign = 'center';
      const th = fs + (compact ? 4 : 9),
        maxWidth = compact ? Math.min(56, w / 6 - 4) : w < 620 ? 64 : 104;
      for (const { s, u, v } of points) {
        if (!tags.has(s.id)) {
          const chars = Array.from(s.label);
          let label = s.label;
          while (chars.length > 1 && x.measureText(label).width > maxWidth - 12) {
            chars.pop();
            label = chars.join('') + '…';
          }
          tags.set(s.id, {
            label,
            width: Math.min(maxWidth, Math.ceil(x.measureText(label).width + 13)),
          });
        }
        const tag = tags.get(s.id),
          broken = s.stun > 0;
        const text = broken && !compact ? tag.label + ' · 고장' : tag.label;
        const tw = tag.width + (broken && !compact ? fs * 3 : 0);
        const dy = size * 0.47 + th * 0.55,
          dx = size * 0.34 + tw * 0.5;
        let best,
          cost = Infinity;
        for (const [a, b] of [
          [0, dy],
          [0, -dy],
          [dx, 0],
          [-dx, 0],
          [dx, dy],
          [-dx, dy],
          [dx, -dy],
          [-dx, -dy],
          [0, dy + th + 2],
          [0, -dy - th - 2],
        ]) {
          const left = clamp(u + a - tw / 2, 2, w - tw - 2),
            top = clamp(v + b - th / 2, 1, h - th - 1);
          let score = 0;
          for (const other of boxes)
            if (
              left < other.right + 2 &&
              left + tw + 2 > other.left &&
              top < other.bottom + 2 &&
              top + th + 2 > other.top
            )
              score += 10;
          for (const p of points)
            if (
              Math.abs(p.u - left - tw / 2) < tw / 2 + size * 0.22 &&
              Math.abs(p.v - top - th / 2) < th / 2 + size * 0.34
            )
              score++;
          if (score < cost) {
            cost = score;
            best = { left, top, right: left + tw, bottom: top + th };
          }
          if (!score) break;
        }
        if (compact && cost >= 10 && s.rank > 3) continue;
        boxes.push(best);
        const { left, top } = best,
          c = broken ? '#ff785f' : s.rank === 1 ? '#ffdc69' : s.color;
        x.lineWidth = 1;
        x.strokeStyle = c;
        if (Math.abs(left + tw / 2 - u) > size * 0.3 || Math.abs(top + th / 2 - v) > dy + 2) {
          x.beginPath();
          x.moveTo(u, v);
          x.lineTo(left + tw / 2, top + th / 2);
          x.stroke();
        }
        x.beginPath();
        x.roundRect(left, top, tw, th, 6);
        x.fillStyle = broken ? '#521829f7' : '#080d22eb';
        x.fill();
        x.lineWidth = s.rank === 1 ? 2 : 1;
        x.stroke();
        x.fillStyle = s.rank === 1 ? '#ffe097' : 'white';
        x.fillText(text, left + tw / 2, top + th / 2, tw - 6);
      }
    }
    function draw(game, dt = 0, countdown = '', previous, alpha = 1) {
      if (!w || !h) return;
      clock += dt;
      const { ships, order, simTime: time } = game,
        n = ships.length;
      const mobile = w < 620;
      const perRow = mobile ? 6 : 12;
      const rows = Math.ceil(n / perRow) || 1;
      const spread = Math.max(0, 1 - time * 1.4);
      const columns = Math.ceil(n / rows) || 1;
      const launchSize = Math.min(
        mobile ? 58 : 96,
        h * 0.16,
        (w * 0.87) / columns,
        n > 20 ? 37 : n > 12 ? 55 : 100,
      );
      const size = launchSize * (1 - (1 - spread) * (mobile ? 0.18 : 0.1));
      const edge = size * 0.42 + 10,
        px = (t) => edge + t * (w - 2 * edge);
      const position = (s) =>
        !previous || s.finished
          ? s.progress
          : previous[s.id].progress + (s.progress - previous[s.id].progress) * alpha;
      const lead = n ? position(order[0]) : 0,
        tail = n ? position(order[n - 1]) : 0;
      // Follow the leaders upwards. Permit zooming out for disabled stragglers.
      const top = 0.345 - Math.max(0, lead - 0.91) * 0.93,
        bottom = 0.78;
      const wanted = Math.max((mobile ? 0.068 : 0.079) + spread * 0.029, (lead - tail) / (bottom - top));
      span = Math.max(wanted, span - dt * 0.024);

      camera = Math.min(tail, Math.max(camera, lead - span * (bottom - top)));
      const py = (p) => h * (bottom - (p - camera) / span);
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, w, h);
      x.save();
      x.translate(0, shake * Math.cos(clock * 48));
      shake = Math.max(0, shake - dt * 21);
      if (!reduced.matches) {
        for (let i = 0; i < 105; i++) {
          const speed = game.overdrive ? 1.65 : 1;
          const y = ((i * 137 + (camera * h * 5 + clock * 240) * (1 + (i % 4))) % (h + 110)) - 100;
          x.fillStyle = i % 4 ? '#a3beff56' : '#fff9';
          x.fillRect((i * 149) % w, y, i % 7 ? 1 : 2, time ? speed * (7 + (i % 6) * 6) : 2);
        }
      }
      for (let meters = 0; meters < SpaceRace.length; meters += 250) {
        const y = py(meters / SpaceRace.length);
        if (y < -10 || y > h + 10) continue;
        x.fillStyle = '#ceddff88';
        const mark = meters % 1000 ? 7 : 16;
        x.fillRect(0, y, mark, 2);
        x.fillRect(w - mark, y, mark, 2);
        if (meters && meters % 1000 === 0) {
          x.font = 'bold 11px monospace';
          x.textAlign = 'left';
          x.fillText(meters / 1000 + ' km', 6, y - 6);
        }
      }
      const rowHeight = Math.min(size + 27, (h * 0.56) / rows);
      gate(py(0) - size * 0.57 - spread * (rows - 1) * (rowHeight * 0.68 + 3), false);
      gate(py(1) - size * 0.45, true);
      const gridShift = spread * (rows - 1) * rowHeight * 0.68;
      drawField(game, px, (p) => py(p) - gridShift, size);
      const points = [];
      for (const s of order) {
        if (s.finished) continue;
        const gridX = ((Math.floor(s.id / rows) + 0.5) * w) / columns;
        const side = previous ? previous[s.id].x + (s.x - previous[s.id].x) * alpha : s.x;
        const u = gridX * spread + px(side) * (1 - spread),
          v = py(position(s)) + spread * ((s.id % rows) - (rows - 1) * 0.68) * rowHeight;
        points.push({ s, u, v });
      }
      for (let i = points.length - 1; i >= 0; i--) drawShip(points[i], size, px, py, time);
      drawEffects(px, py, size, game);
      for (const p of game.projectiles) missile(p, px, py, size);
      drawTags(points, size, n > 14);
      if (game.finishOrder.length) {
        const winner = game.finishOrder[0],
          cy = Math.max(19, py(1) - size * 0.45 - 39);
        const u = clamp(px(winner.x), Math.min(85, w / 2), w - Math.min(85, w / 2));
        x.save();
        x.font = '800 ' + (mobile ? 14 : 18) + 'px system-ui';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillStyle = '#211535';
        x.strokeStyle = '#ffde70';
        x.lineWidth = 1.5;
        x.beginPath();
        x.roundRect(u - 80, cy - 17, 160, 34, 12);
        x.fill();
        x.stroke();
        x.fillStyle = '#ffdf78';
        x.fillText('1위  ' + winner.label, u, cy, 144);
        x.restore();
      }
      x.restore();
      if (countdown) {
        x.fillStyle = '#03061765';
        x.fillRect(0, 0, w, h);
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.font = '1000 ' + Math.min(w * 0.24, 132) + 'px system-ui';
        x.fillStyle = 'white';
        x.shadowColor = '#875aff';
        x.shadowBlur = 26;
        x.fillText(countdown, w / 2, h * 0.43);
        const go = countdown === 'GO!';
        for (let i = 0; i < 3; i++) {
          x.fillStyle = go ? '#59ffcf' : i <= 3 - Number(countdown) ? '#ff4b51' : '#464566';
          x.shadowColor = x.fillStyle;
          x.beginPath();
          x.arc(w / 2 + (i - 1) * 30, h * 0.43 - Math.min(w * 0.16, 96), 8, 0, tau);
          x.fill();
        }
        x.shadowBlur = 0;
      }
    }
    return {
      draw,
      reset,
      burst,
      resize,
      get cameraY() {
        return camera * SpaceRace.length;
      },
    };
  }
  return { create, rocket };
})();
