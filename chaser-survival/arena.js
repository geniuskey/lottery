const Arena = (() => {
  const canvas = document.querySelector('#canvas'),
    ctx = canvas.getContext('2d');
  const bg = new Image();
  bg.src = 'rooftop.webp';
  const { clamp } = Chase;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const camera = { zoom: 1, x: 600, y: 400 };
  let width,
    sy,
    scale = 1,
    shake = 0,
    kick = 0,
    bursts = [];
  const css = (px) => (px * 1200) / width;
  function resize() {
    const box = canvas.getBoundingClientRect();
    width = box.width || 1;
    const pixel = Math.min(devicePixelRatio || 1, 2, 2500 / width);
    canvas.width = Math.round(width * pixel);
    canvas.height = Math.round(box.height * pixel);
    sy = (canvas.height / canvas.width) * 1.5;
  }
  function reset() {
    Object.assign(camera, { x: 600, y: 400, zoom: 1 });
    shake = kick = 0;
    bursts = [];
  }
  function unit(p, y = p.y) {
    const depth = 0.98 + (y - 475) * 0.00036;
    const size = p.id === -1 ? 4.23 * Math.max(0.69, scale) : 2.82 * scale;
    return size * depth * Math.min(1.19, sy);
  }
  function hit(e) {
    const { p, kind, heavy } = e;
    const ko = kind === 'ko',
      block = kind === 'miss';
    const strength = ko ? 1 : heavy ? 0.68 : block ? 0 : 0.32;
    if (!block) {
      shake = Math.max(shake, strength);
      kick = Math.sign(p.vx);
    }
    const u = Math.max(unit(p), 2.1);
    const drops = [];
    for (let i = 0; i < strength * 15; i++) {
      const angle = Math.random() * 6.28,
        v = 80 + Math.random() * 260;
      drops.push({ vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 110 });
    }
    // A single count is more legible than stacked labels on a group slam.
    const slamTime = ko && e.type === 'slam' ? p.koTime : null;
    const group = slamTime !== null && bursts.find((s) => s.slamTime === slamTime);
    if (group) group.label = 'K.O. ×' + ++group.count;
    bursts.push({
      x: p.x,
      y: p.y - (23 * u) / sy,
      u,
      ko,
      block,
      strength,
      drops,
      t: 0,
      slamTime,
      count: 1,
      label: group ? '' : ko ? 'K.O.!' : block ? 'DODGE!' : '−' + e.damage,
    });
  }
  const labelY = (t) => -49 - Math.min(36, t * 140);
  // Leave the centre transparent so the glove stays visible during hit-stop.
  const spark = document.createElement('canvas');
  spark.width = spark.height = 31;
  const pixels = spark.getContext('2d');
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 + 0.14;
    for (let j = 0; j < (i % 2 ? 5 : 9); j++) {
      const x = Math.round(15 + Math.cos(angle) * (6 + j));
      const y = Math.round(15 + Math.sin(angle) * (6 + j));
      pixels.fillStyle = j < 3 ? '#fffde2' : j < 5 ? '#ffe03a' : '#ff8b22';
      pixels.fillRect(x, y, j < 4 ? 2 : 1, j < 4 ? 2 : 1);
    }
  }
  function effects() {
    for (const s of bursts) {
      const { t, u, label, ko, block, drops, strength } = s;
      ctx.save();
      ctx.translate(s.x, s.y * sy);
      ctx.scale(u / 2.6, u / 2.6);
      if (!block && t < 0.14) {
        const r = (33 + strength * 27) * (1 + t * 4);
        ctx.globalAlpha = 1 - t / 0.14;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(spark, -r, -r, r * 2, r * 2);
      }
      ctx.globalAlpha = clamp(1 - t / 0.36, 0, 1);
      ctx.strokeStyle = '#e6fcff';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (const { vx, vy } of drops) {
        const x = vx * (t + 0.08),
          y = vy * (t + 0.08) + 480 * t * t;
        ctx.moveTo(x, y);
        ctx.lineTo(x + vx * 0.035, y + (vy + 960 * t) * 0.035);
      }
      ctx.stroke();
      if (!label) {
        ctx.restore();
        continue;
      }
      ctx.globalAlpha = clamp(1.6 - t * (ko ? 2.2 : 4), 0, 1);
      ctx.rotate(-0.12);
      ctx.font = 'italic ' + (ko ? 49 : 34) + 'px Anton';
      ctx.textAlign = 'center';
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#12132a';
      ctx.lineJoin = 'round';
      ctx.fillStyle = block ? '#b4ecff' : ko ? '#ff493a' : '#ffdf44';
      const top = labelY(t);
      ctx.strokeText(label, 0, top);
      ctx.fillText(label, 0, top);
      ctx.restore();
    }
  }

  function follow(game, dt, win) {
    const { bounds, alive } = game;
    const t = 1 - Math.exp(-dt * 4);
    const xs = win && alive.map((p) => p.x),
      ys = win && alive.map((p) => p.y);
    // During play the entire remaining field fits. Once frozen, frame the winners.
    const left = win ? Math.min(...xs) : bounds.left,
      right = win ? Math.max(...xs) : bounds.right;
    const top = win ? Math.min(...ys) : bounds.top,
      bottom = win ? Math.max(...ys) : bounds.bottom;
    const target = Math.min(win ? 1.92 : 1.4, 1160 / (right - left + 190), 680 / (bottom - top + 310));
    camera.zoom += (Math.max(1, target, camera.zoom) - camera.zoom) * t;
    const w = 600 / camera.zoom,
      h = 400 / camera.zoom;
    camera.x = clamp(camera.x + ((left + right) / 2 - camera.x) * t, w, 1200 - w);
    camera.y = clamp(camera.y + ((top + bottom) / 2 - 91 - camera.y) * t, h, 800 - h);
  }
  function names(actors, playing, hunter, frontArms) {
    const used = [],
      zoom = camera.zoom;
    const compact = actors.length > 36 || (actors.length > 10 && width < 740);
    const font = clamp((actors.length > 10 ? 15 : 20) * zoom, css(actors.length > 10 ? 10 : 12), css(20));
    const h = font * (compact ? 1.19 : 1.43);
    ctx.font = '800 ' + font + 'px -apple-system,system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const s of bursts) {
      if (!s.label) continue;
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
    const boss = {
      x: 600 + (hunter.x - camera.x) * zoom,
      base: (400 + (hunter.y - camera.y) * zoom) * sy,
      u: unit(hunter) * zoom,
    };
    const faces = positions.concat(boss);
    // Keep names off the striking glove, especially when punching down.
    if (frontArms) {
      for (const arm of frontArms) {
        if (!arm.active) continue;
        used.push({
          x: boss.x + hunter.dir * (arm.wx + 7 * Math.sin(arm.angle)) * boss.u,
          y: boss.base + (arm.wy - 7 * Math.cos(arm.angle)) * boss.u,
          w: boss.u * 18,
        });
      }
    }
    for (const { f, x, base, u } of positions) {
      const maxW = compact
        ? 1.99 * font
        : Math.min(actors.length > 6 ? 190 : 230, 1000 / Math.ceil(Math.sqrt(actors.length)));
      let text = compact ? String(f.id + 1) : f.label;
      if (!compact && ctx.measureText(text).width > maxW - font) {
        const suffix = text.match(/ \d+$/)?.[0] || '';
        const letters = Array.from(text.slice(0, text.length - suffix.length)).slice(0, 32);
        while (letters.length > 1 && ctx.measureText(letters.join('') + '…' + suffix).width > maxW - font)
          letters.pop();
        text = letters.join('') + '…' + suffix;
      }
      const w = compact
        ? maxW
        : Math.min(maxW, Math.max(ctx.measureText(text).width + font * 1.4, font * 3.5));
      const gap = h * 0.5 + font * (compact ? 0.16 : 0.35);
      const px = clamp(x, w / 2 + 5, 1195 - w / 2);
      let py = base + gap;
      if (playing) {
        // A label can move above the head if it would cover another face or name.
        const spots = [py, base - 48 * u - gap, py + h + 5, base - 48 * u - gap - h - 5];
        let best = Infinity;
        spots.forEach((y, i) => {
          if (y > 800 * sy - h * 0.67 || y < 125 * sy) return;
          let score = i;
          for (const a of used)
            if (Math.abs(a.x - px) < (w + a.w) / 2 + 2 && Math.abs(y - a.y) < h + 4) score += 25;
          for (const a of faces)
            if (Math.abs(a.x - px) < w / 2 + a.u * 10 && Math.abs(y - a.base + 30 * a.u) < h / 2 + a.u * 13)
              score += 12;
          if (score < best) {
            py = y;
            best = score;
          }
        });
      }
      py = Math.min(py, 800 * sy - h * 0.75);
      used.push({ x: px, y: py, w });
      ctx.fillStyle = f === hunter.target ? '#911332' : '#080820ed';
      ctx.beginPath();
      ctx.roundRect(px - w / 2, py - h / 2, w, h + 3, 5);
      ctx.fill();
      ctx.fillStyle = Sprites.get(f.id).kit[3];
      ctx.fillRect(px - w / 2 + 3, py - font * 0.32, 4, font * 0.65);
      ctx.fillStyle = '#fff';
      ctx.fillText(text, px + 2, py, w - 10);
      ctx.fillStyle = '#491626';
      ctx.fillRect(px - w / 2 + 3, py + h / 2, w - 6, 4);
      ctx.fillStyle = f.hp / f.maxHp > 0.5 ? '#45ef99' : f.hp / f.maxHp > 0.25 ? '#ffda47' : '#ff4548';
      ctx.fillRect(px - w / 2 + 3, py + h / 2, ((w - 6) * f.hp) / f.maxHp, 4);
    }
  }

  function ellipse(x, y, w, h, fill, stroke, line = 3) {
    ctx.beginPath();
    ctx.ellipse(x, y * sy, w, h * sy, 0, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = line;
      ctx.stroke();
    }
  }

  function drawKO(p, time) {
    const b = p.fall;
    const u = unit(p, b.y);
    const altitude = Math.min(sy, 1.2) * clamp(0.68 + (b.y - 310) / 820, 0.68, 1.1);
    const impact = b.impact;
    const since = impact ? p.age - impact.age : Infinity;
    const squash =
      impact && !impact.wall ? (b.hits === 1 ? 0.28 : 0.13) * Math.max(0, 1 - since / 7) ** 2 : 0;
    const base = b.y * sy - b.z * altitude;
    const pivot = u * (17 + 6 * Math.abs(Math.cos(b.angle)));
    ctx.save();
    ctx.globalAlpha = clamp((Chase.koTicks - p.age) / 11, 0, 1);
    if (since < 11) {
      const t = since / 11;
      ctx.save();
      ctx.translate(impact.x, impact.y * sy - impact.z * altitude - (impact.wall ? 19 * u : 0));
      ctx.globalAlpha *= 1 - t;
      if (impact.wall) {
        ctx.imageSmoothingEnabled = false;
        const r = (21 + 20 * t) * u;
        ctx.drawImage(spark, -r, -r, r * 2, r * 2);
      } else {
        const r = (16 + 23 * t) * u * (b.hits === 1 ? 1 : 0.67);
        ellipse(0, 0, r, r * 0.21, null, '#fff6c0', 1.5 * u);
        for (let i = 0; i < 10; i++) {
          const dir = i % 2 ? -1 : 1;
          ctx.fillStyle = i % 3 ? '#ffe273' : '#ff763e';
          ctx.fillRect(
            dir * (r + i * u * 0.7),
            -Math.sin(t * Math.PI) * (5 + ((i * 7) % 13)) * u,
            2 * u,
            2 * u,
          );
        }
      }
      ctx.restore();
    }
    ctx.translate(b.x, base);
    if (!b.hits && p.age > 1) {
      // Keep the streak on the current side of a wall after a ricochet.
      const lag = Math.min(5, p.age, since) * Chase.dt;
      const dx = -b.vx * lag,
        dy = (b.vz * altitude - (b.vy * sy) / Chase.depth) * lag;
      ctx.save();
      ctx.translate(0, -pivot);
      ctx.rotate(Math.atan2(dy, dx));
      ctx.globalAlpha *= 0.63;
      ctx.fillStyle = Sprites.get(p.id).kit[3];
      for (const i of [-1, 0, 1]) {
        ctx.fillRect(4 * u, (i * 7 - 1) * u, Math.hypot(dx, dy) * (i ? 0.75 : 1.15), 2 * u);
      }
      ctx.restore();
    }
    // Squash against the floor in world space, then rotate the articulated body.
    ctx.scale(1 + squash * 0.6, 1 - squash);
    ctx.translate(0, -pivot);
    ctx.rotate(b.angle);
    ctx.translate(0, 23 * u);
    Sprites.draw(ctx, p, u, sy, time, true, false);
    ctx.restore();
  }
  function markers(h, time) {
    if (h.target?.active) {
      const p = h.target,
        r = unit(p) * 17 + Math.sin(time * 10) * 3;
      ellipse(p.x, p.y, r, r * 0.46, '#ff174238', '#ff4263', 4);
      if (!h.attack) {
        const dx = p.x - h.x,
          dy = (p.y - h.y) * sy,
          d = Math.hypot(dx, dy);
        if (d > r + unit(h) * 20) {
          ctx.save();
          ctx.translate(h.x, h.y * sy);
          ctx.rotate(Math.atan2(dy, dx));
          ctx.strokeStyle = '#ff5179';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.setLineDash([9, 10]);
          ctx.moveTo(unit(h) * 19, 0);
          ctx.lineTo(d - r - 6, 0);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    if (h.charge) {
      const x = h.x + h.vx * h.duration,
        y = (h.y + (h.vy * h.duration) / Chase.depth) * sy;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(h.x, h.y * sy);
      ctx.lineTo(x, y);
      ctx.lineWidth = 48;
      ctx.strokeStyle = '#ff215253';
      ctx.stroke();
      ctx.setLineDash([13, 9]);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#ffb4a5';
      ctx.stroke();
      ctx.restore();
    }
    const a = h.attack;
    if (a?.type === 'slam') {
      const r = Chase.slamRadius;
      if (a.age < a.contact) {
        ellipse(h.x, h.y, r, r / Chase.depth, '#ff20531e', '#ff316eaa');
        const fill = (r * a.age) / a.contact;
        ellipse(h.x, h.y, fill, fill / Chase.depth, '#ff3c3238', '#ff5341', 6);
      } else if (a.age < a.contact + 12) {
        ctx.save();
        ctx.globalAlpha = 1 - (a.age - a.contact) / 12;
        ellipse(h.x, h.y, r, r / Chase.depth, '#ff822944', '#fff6a4', 9);
        ctx.restore();
      }
    }
  }
  // Keep the shrinking play area visible without obscuring the floor.
  function boundary({ left, right, top, bottom }, time) {
    if (left <= 85) return;
    const x = left - 47,
      y = (top - 18) * sy;
    const w = right - left + 94,
      h = (bottom - top + 36) * sy;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (left - 85) / 40);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 28);
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#ff225537';
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ff3169';
    ctx.stroke();
    ctx.setLineDash([36, 28]);
    ctx.lineDashOffset = -time * 90;
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffeeba';
    ctx.stroke();
    ctx.restore();
  }
  const idleBoss = Chase.boss();
  function draw(players, game, time, dt, win) {
    const alive = game?.alive || players;
    const elapsed = win ? time - game.time : 0;
    const hunterAlpha = 1 - 0.7 * clamp((elapsed - 0.15) / 0.36, 0, 1);
    // Recover the final glove visually while the simulation clock stays stopped.
    const hunter = win ? { ...game.hunter, attack: { ...game.hunter.attack } } : game?.hunter || idleBoss;
    if (win) hunter.attack.age += Math.floor(elapsed / Chase.dt);
    const compact = width < 740 && alive.length > 10;
    const target =
      clamp(Math.sqrt(7 / Math.max(1, alive.length)), 0.33, 1) *
      (compact ? 0.83 : 1) *
      (game && !win ? 0.86 : 1);
    scale = game ? scale + (target - scale) * Math.min(1, dt * 4) : target;
    // Don't zoom away from the last punch before the runner lands.
    if (game && !reduced.matches) follow(game, dt, win && elapsed >= 0.83);
    const dpr = canvas.width / 1200;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#111035';
    ctx.fillRect(0, 0, 1200, 800 * sy);
    ctx.save();
    const offset = reduced.matches ? 0 : shake * 10;
    ctx.translate(
      600 + kick * offset * Math.cos(shake * 11),
      400 * sy + offset * Math.sin(shake * 16) * 0.65,
    );
    const zoom = camera.zoom + offset * 0.002;
    ctx.scale(zoom, zoom);
    ctx.translate(-camera.x, -camera.y * sy);
    if (bg.naturalWidth) ctx.drawImage(bg, 0, 0, 1200, 800 * sy);
    if (reduced.matches) time = 0;
    if (game && !win) boundary(game.bounds, time);
    // Render the chased runner in front when the chaser would hide their helmet.
    const targetRunner = hunter.target;
    const priority =
      targetRunner?.active &&
      Math.abs(targetRunner.x - hunter.x) < unit(hunter) * 22 &&
      Math.abs(targetRunner.y - hunter.y) * sy < unit(hunter) * 36;
    const sorted = alive.concat(hunter).sort((a, b) => a.y - b.y);
    const falling = game?.airborne || [];
    if (priority) sorted.push(...sorted.splice(sorted.indexOf(targetRunner), 1));
    for (const p of sorted) {
      const u = unit(p);
      ellipse(p.x, p.y, u * 16, u * 3.4, '#07091d91');
    }
    if (!reduced.matches) {
      for (const p of falling) {
        const { x, y, z } = p.fall;
        const r = unit(p, y) * (1 - z / 330);
        ellipse(x, y, r * 17, r * 3.6, '#050623a8');
      }
    }
    if (game && !win) markers(hunter, time);
    let frontArms;
    for (const p of sorted) {
      const u = unit(p);
      ctx.save();
      ctx.translate(p.x, p.y * sy);
      if (p === hunter) {
        // A runner crossing behind the much larger chaser should stay visible.
        if (win) ctx.globalAlpha = hunterAlpha;
        else if (
          alive.some(
            (a) =>
              a !== targetRunner && Math.abs(a.x - p.x) < u * 22 && p.y > a.y && p.y - a.y < (u * 36) / sy,
          )
        )
          ctx.globalAlpha = 0.7;
      }
      if (p.dash && !reduced.matches && !win) {
        for (const lag of [5, 2.5]) {
          ctx.save();
          ctx.translate(-p.vx * lag, (-p.vy * lag * sy) / Chase.depth);
          ctx.globalAlpha = 0.24;
          Sprites.draw(ctx, p, u, sy, time, true, false);
          ctx.restore();
        }
      }
      const arms = Sprites.draw(ctx, p, u, sy, time, !!game, win && p.active, !reduced.matches);
      if (p === hunter) frontArms = arms;
      ctx.restore();
    }
    for (const p of falling) {
      if (reduced.matches) {
        if (p.age >= 18) continue;
        ctx.save();
        ctx.globalAlpha = 1 - p.age / 18;
        ctx.translate(p.x, p.y * sy);
        Sprites.draw(ctx, p, unit(p), sy, time, true, false, false);
        ctx.restore();
      } else drawKO(p, time);
    }
    if (frontArms) {
      const u = unit(hunter);
      ctx.save();
      ctx.translate(hunter.x, hunter.y * sy);
      ctx.scale(hunter.dir * u, u);
      ctx.globalAlpha = hunterAlpha;
      Sprites.drawFront(ctx);
      ctx.restore();
    }
    if (!game) {
      const font = Math.max(19, css(11));
      ctx.font = '900 ' + font + 'px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const y = hunter.y * sy + font * 1.32;
      ctx.fillStyle = '#b10c39';
      ctx.beginPath();
      ctx.roundRect(600 - font * 1.75, y - font * 0.74, font * 3.5, font * 1.48, 6);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText('술래', 600, y);
    }
    effects();
    ctx.restore();
    names(alive, !!game, hunter, frontArms);
    shake *= Math.exp(-dt * 17);
    for (const s of bursts) s.t += dt;
    bursts = bursts.filter((s) => s.t < (s.ko ? 0.75 : 0.43));
  }
  return { draw, resize, hit, reset };
})();
