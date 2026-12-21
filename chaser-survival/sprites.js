// Cached pixel-art parts. The same masks appear on the field, scoreboard and podium.
const Sprites = (() => {
  const kits = [
    '971039 d51435 ff3437 ff7654 ffdba1',
    '8d410f e88907 ffb816 ffe664 fffff2',
    '13257b 1b5bdd 169bff 62eaff d1ffff',
    '06544c 079467 16d984 90ff9b eaffda',
    '4c168a 762bd1 ab5bff df9aff ffe1ff',
    '7b1645 d0277a ff579e ffa5d1 fff1fd',
    '933916 eb5016 ff8034 ffc15e fff4be',
    '125570 0b91a6 1adec8 85fff1 f0ffff',
    '544971 8794bd c9d8fa efedff ffffff',
    '365810 74a60d aee032 dffb65 ffffdd',
    '262660 3e40aa 606af7 91aeff b1faff',
  ].map((s) => s.split(' ').map((c) => '#' + c));
  const ink = '#0c0b22',
    cache = new Map();
  function tile(w, h, paint) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    function r(x, y, w, h, col) {
      ctx.fillStyle = col;
      ctx.fillRect(x, y, w, h);
    }
    function o(x, y, rx, ry, col) {
      for (let j = -ry; j <= ry; j++) {
        const dx = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.28)) ** 2));
        r(x - dx, y + j, dx * 2 + 1, 1, col);
      }
    }
    paint(r, o);
    return c;
  }
  // The blue-white tape and thumb stay legible even on the smallest fighter.
  const glove = tile(18, 20, (rect) => {
    const [deep, mid, base, light, glint] = kits[0];
    const palette = {
      '#': ink,
      1: deep,
      2: mid,
      3: base,
      4: light,
      5: glint,
      w: '#fff9df',
      b: '#9db6e7',
      s: '#45538c',
    };
    [
      '......#######.....',
      '....##4444333##...',
      '...#44555443333#..',
      '..#4454433333333#.',
      '..#4433333333333#.',
      '..#43333333333332#',
      '..#33333333333332#',
      '.###3333333333322#',
      '#443#333333332222#',
      '#4333#33332222221#',
      '#3322#2222222111#.',
      '.#2211222111122#..',
      '..#111111222211#..',
      '...#1122221111#...',
      '....###########...',
      '....#bwwwwwwwb#...',
      '....#bwwwwwwwb#...',
      '....#sbbbbbbbs#...',
      '....#122222221#...',
      '.....#########....',
    ].forEach((row, y) =>
      [...row].forEach((key, x) => {
        if (palette[key]) rect(x, y, 1, 1, palette[key]);
      }),
    );
  });

  // Composite the moving parts at native sprite resolution. The two surfaces
  // are reused for the one chaser, including his dash afterimages.
  function layer() {
    const c = document.createElement('canvas');
    c.width = 104;
    c.height = 80;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.translate(52, 60);
    return g;
  }
  const back = layer(),
    front = layer();
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => {
    t = Chase.clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };
  // Weight moves before the hand. The feet stay planted through contact and
  // the glove returns to the cheek before the shoulders settle.
  function pose(p, time, idle, sy, u, lag = 0) {
    const a = p.attack,
      type = a?.type,
      age = a ? a.age - lag : 0;
    const upper = type === 'upper',
      hook = type === 'hook',
      body = type === 'body',
      slam = type === 'slam';
    const rear = type === 'straight' || upper;
    const beat = Math.sin(time * 5);
    const moving = a ? 1 - ease(age / 5) + ease((age - a.end + 4) / 4) : 1;
    const walk = idle ? 0 : Math.sin(p.step) * moving;
    const load = a ? ease(age / a.load) : 0;
    const t = a ? Chase.clamp((age - a.load) / (a.contact - a.load), 0, 1) : 0;
    const after = a ? age - a.contact : 0;
    const drive = a ? ease((age - a.load + 3) / (a.contact - a.load + 2)) * (1 - ease((after - 2) / 14)) : 0;
    const coil = load * (1 - ease(t * 1.8));
    const swing = ease(t * t * 0.5 + t * 0.5);
    const ext = swing * (1 - ease((after - 1) / (type === 'jab' ? 8 : 12)));
    const arc = Math.sin(Math.PI * swing);
    const recoil = after > 0 ? Math.sin(Math.PI * Chase.clamp(after / 6, 0, 1)) : 0;
    const shift = (rear ? 6 : hook ? 5 : 3.5) * drive - (upper ? 4 : 3) * coil;
    const lean = (slam ? 0 : shift) + (p.dash ? 5 : idle ? 0 : 2.5) * moving;
    const bob =
      (p.charge ? 3 : 0) +
      beat * 0.65 -
      Math.abs(walk) * 2 +
      (upper ? 5 : slam ? -4 : body ? 3 : 2) * coil +
      (upper ? -3 : slam ? 5 : body ? 3 : 0) * drive +
      recoil;
    const arms = [];
    // A cross brings the far shoulder forward, with the opposite hand
    // folding in under the chin. Turn the torso ahead of the striking fist.
    const turn = rear ? (drive + ext) * 0.5 : 0;
    const cross = Math.sin(turn * Math.PI);
    for (const side of [-1, 1]) {
      const active = a && (slam || side === (rear ? -1 : 1));
      const sx = lean + side * 7 * (1 - 2 * turn);
      const shoulder = -18 + bob + (active ? coil * 2 - drive * 2 : 0);
      let x = sx + side * (8 + walk * 1.4),
        y = shoulder + 4 + side * (beat + walk * 2);
      let angle = -side * 0.18;
      if (slam) {
        x += side * (4 * coil - 1.5 * ext);
        y -= 16 * coil - 6 * ext;
        angle += side * (0.5 * coil + 2.7 * ext);
      } else if (active) {
        const dx = (Math.abs(a.nx) * a.reach) / u,
          dy = (a.ny * a.reach * sy) / (Chase.depth * u);
        const aim = Math.atan2(dy, dx);
        const endAngle = aim + Math.PI / 2 - (upper ? 1.05 : hook ? 0.34 : 0);
        const stopX = Math.max(lean + 6, dx - 5 * Math.sin(endAngle));
        const stopY = dy - 17 + 7 * Math.cos(endAngle) + (body ? 5 : upper ? -5 : 0);
        // Aim the knuckles at the contact point, arcing the elbow out for
        // a hook and scooping up from waist height for an uppercut.
        const windX = sx + side * (8 + walk * 1.4 - (hook ? 0 : 5) * coil) * (1 - 2 * turn);
        const windY = y + (upper ? 6 : body ? 3 : -2) * coil + 7 * cross;
        x = mix(windX, stopX, ext) + arc * (hook ? 7 : upper ? 8 : 0) - recoil * 2;
        y = mix(windY, stopY, ext) + arc * (upper ? 9 : hook ? -6 : rear ? 2 : 0);
        angle = mix(angle - side * coil * 0.32, endAngle, ext) + arc * (hook ? 0.48 : upper ? -0.42 : 0);
      } else if (a) {
        x += side * (-3 * coil - 16 * turn);
        y -= 3 * coil + 3 * drive - 3 * cross;
        angle += turn * 0.36;
      }
      const bend = rear && x !== sx ? Math.sign(x - sx) : side;
      const arm = Chase.armPose(sx, shoulder, x, y, bend);
      arms.push({ ...arm, angle, side, active });
    }
    return { lean, bob, walk, arms, drive, coil, ext };
  }
  function stamp(g, c, x, y, angle = 0) {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.rotate(angle);
    g.drawImage(c, -Math.floor(c.width / 2), -Math.floor(c.height / 2));
    g.restore();
  }
  function drawHand(g, arm) {
    g.save();
    g.translate(Math.round(arm.wx), Math.round(arm.wy));
    g.rotate(arm.angle);
    g.scale(arm.side, 1);
    g.drawImage(glove, -9, -16);
    g.restore();
  }
  function limb(g, x, y, ex, ey, wx, wy) {
    // Integer stamps give each joint the same stepped outline as the helmet.
    const steps = 5;
    for (const [r, color] of [
      [4, ink],
      [3, kits[0][0]],
      [2, kits[0][2]],
    ]) {
      g.fillStyle = color;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const left = Math.round(mix(x, ex, t)) - r,
          top = Math.round(mix(y, ey, t)) - r;
        g.fillRect(left, top, 2 * r, 2 * r);
        g.fillRect(Math.round(mix(ex, wx, t)) - r, Math.round(mix(ey, wy, t)) - r, 2 * r, 2 * r);
      }
    }
  }
  function blit(g, ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(g.canvas, -52, -60);
  }
  function drawBoss(ctx, p, u, sy, time, playing, trail) {
    const { head, body, boot } = get(-1);
    const { lean, bob, walk, arms, drive, coil, ext } = pose(p, time, !playing, sy, u);
    const a = p.attack;
    back.clearRect(-52, -60, 104, 80);
    front.clearRect(-52, -60, 104, 80);
    for (const side of [-1, 1]) {
      const step = side === 1 ? drive * 4 : 0;
      const x = side * (6 + walk * 8) + step;
      const y =
        -4 -
        Math.max(0, -side * Math.cos(p.step)) * Math.abs(walk) * 8 -
        (side < 0 ? drive * 2 : Math.sin(drive * Math.PI) * 2);
      limb(back, lean * 0.35, -11 + bob * 0.5, side * 5 + lean * 0.8, -8 + bob * 0.45, x, y);
      stamp(back, boot, x, y, side === -1 ? drive * 0.38 : 0);
    }
    stamp(back, body, lean * 0.65, -14 + bob * 0.8, (drive - coil) * 0.13);
    stamp(back, head, lean, -33 + bob, (drive - coil) * 0.085);
    const raised = ext > 0.38;
    for (const arm of arms) {
      const g = raised && arm.active ? front : back;
      limb(g, arm.sx, arm.sy, arm.ex, arm.ey, arm.wx, arm.wy);
    }
    for (const arm of arms) if (!arm.active) drawHand(back, arm);
    if (raised && trail && a.age <= a.contact + 1) {
      for (const lag of [3, 2]) {
        const previous = pose(p, time, false, sy, u, lag);
        front.globalAlpha = lag === 3 ? 0.16 : 0.29;
        for (const arm of previous.arms) if (arm.active) drawHand(front, arm);
      }
      front.globalAlpha = 1;
    }
    for (const arm of arms) if (arm.active) drawHand(raised ? front : back, arm);
    ctx.save();
    ctx.scale(p.dir * u, u);
    blit(back, ctx);
    ctx.restore();
    return raised ? arms : null;
  }
  function drawFront(ctx) {
    blit(front, ctx);
  }
  function get(id) {
    if (cache.has(id)) return cache.get(id);
    const boss = id === -1,
      kit = kits[boss ? 0 : 1 + (id % 10)];
    const [deep, mid, base, light, glint] = kit;
    const head = tile(39, 32, (r, o) => {
      const type = (id + Math.floor(id / 10)) % 5;
      for (const dir of [-1, 1]) {
        function stamp(rows, x, y) {
          const colors = [ink, deep, mid, base, light, glint, '#ffa81a', '#fff593', '#bf520f'];
          rows.forEach((row, j) =>
            [...row].forEach((v, i) => {
              if (v !== '.') r(19 + (x + i) * dir, y + j, 1, 1, colors[v]);
            }),
          );
        }
        if (boss)
          stamp(
            [
              '..........00',
              '.........070',
              '........0770',
              '.......07660',
              '.....0776660',
              '...007766680',
              '..0777666680',
              '.0766666680',
              '0866666880',
              '088888800',
            ],
            6,
            1,
          );
        else if (type === 0)
          stamp(['......00', '....0040', '..004540', '.0443340', '04332330', '03211320', '0211120'], 4, 4);
        else if (type === 1) stamp(['....000', '...0450', '..04330', '.043320', '0432200', '03200'], 5, 3);
        else if (type === 2) {
          o(19 + dir * 10, 10, 5, 5, ink);
          o(19 + dir * 10, 10, 4, 4, light);
          o(19 + dir * 10, 11, 3, 3, mid);
        } else if (type === 3)
          stamp(
            [
              '.0000',
              '045540',
              '043340',
              '043320',
              '043320',
              '043320',
              '043320',
              '032220',
              '032220',
              '032220',
            ],
            5,
            0,
          );
        else stamp(['...0000', '..045530', '.0433320', '0433220', '032220', '03220'], 7, 5);
      }
      o(19, 18, 14, 12, ink);
      o(19, 18, 12, 11, deep);
      o(19, 17, 12, 10, mid);
      o(19, 16, 12, 8, base);
      o(18, 12, 10, 4, light);
      o(20, 14, 10, 4, base);
      r(12, 10, 5, 1, glint);
      r(11, 11, 3, 1, glint);
      if (boss) {
        for (let i = 0; i < 5; i++) r(19 - i, 4 + i, 2 * i + 2, 1, i < 2 ? ink : mid);
        r(18, 7, 3, 3, light);
        r(19, 10, 1, 2, glint);
      } else {
        r(20, 8, 3, 5, glint);
        r(20, 13, 3, 1, light);
        r(19, 8, 1, 4, mid);
      }
      // Helmet ear piece and inset glass.
      r(4, 16, 6, 8, ink);
      r(5, 17, 4, 6, deep);
      r(5, 17, 3, 4, light);
      r(6, 18, 2, 3, base);
      o(21, 20, 10, 7, deep);
      o(21, 19, 10, 6, ink);
      r(12, 16, 19, 6, ink);
      r(14, 15, 15, 1, '#343257');
      r(13, 16, 3, 1, '#51496c');
      if (boss) {
        for (const side of [-1, 1]) {
          for (let i = 0; i < 7; i++) {
            const y = 14 + Math.floor(i * 0.7),
              x = 21 + side * (9 - i);
            r(x, y - 2, 1, 2, base);
            r(x, y, 1, 2, ink);
            r(x, y + 2, 1, Math.max(1, 22 - y - 2), '#ff7423');
            r(x, y + 2, 1, Math.max(1, 21 - y - 2), '#fff990');
          }
          r(21 + side * 6, 17, 1, 3, '#fff');
          r(21 + side * 5, 18, 1, 3, '#fff');
        }
        r(14, 23, 15, 3, ink);
        r(16, 25, 11, 2, ink);
        r(16, 23, 3, 2, '#fffadd');
        r(24, 23, 3, 2, '#fffadd');
        r(17, 25, 1, 1, 'white');
        r(25, 25, 1, 1, 'white');
        r(19, 25, 5, 1, '#f53353');
      } else {
        for (const x of [17, 26]) {
          r(x - 1, 18, 4, 5, deep);
          r(x, 17, 2, 7, base);
          r(x, 17, 2, 5, '#fbffff');
          r(x - 1, 18, 1, 4, light);
        }
        r(12, 22, 2, 1, '#ed7096');
        r(29, 22, 2, 1, '#ed7096');
        r(18, 27, 7, 1, light);
      }
    });
    const body = tile(23, 20, (r, o) => {
      if (boss) {
        o(11, 9, 11, 9, ink);
        o(11, 9, 9, 8, deep);
        o(11, 8, 9, 6, base);
        for (let side of [-1, 1]) {
          for (let i = 0; i < 7; i++) {
            r(11 + side * (i + 2), 11 - i, 2, 4, ink);
            r(11 + side * (i + 2), 11 - i, 1, 2, '#ffad38');
          }
        }
        o(11, 8, 5, 6, ink);
        for (let i = -4; i <= 4; i++) {
          const w = 4 - Math.abs(i);
          r(11 - w, 8 + i, 1 + w * 2, 1, '#ff6312');
          if (w) r(12 - w, 8 + i, w * 2 - 1, 1, '#ffef68');
        }
        r(11, 6, 1, 5, 'white');
        return;
      }
      o(11, 9, 9, 9, ink);
      o(11, 9, 7, 8, deep);
      o(11, 8, 7, 7, mid);
      o(13, 7, 5, 6, base);
      r(4, 11, 15, 4, ink);
      r(4, 11, 14, 1, '#53457b');
      r(11, 11, 5, 3, '#fff1a8');
      r(12, 12, 3, 2, '#ff9c23');
      r(10, 5, 7, 4, ink);
      r(12, 6, 4, 2, glint);
      r(3, 1, 16, 4, ink);
      r(4, 1, 14, 3, light);
      r(6, 3, 10, 1, base);
    });
    const boot = tile(15, 11, (r, o) => {
      r(2, 0, 9, 9, ink);
      o(8, 6, 6, 4, ink);
      r(1, 5, 12, 5, ink);
      r(3, 1, 6, 6, mid);
      r(3, 2, 6, 2, glint);
      r(3, 5, 9, 2, base);
      r(6, 4, 5, 2, base);
      r(2, 7, 11, 2, deep);
      r(4, 8, 9, 1, light);
      r(9, 5, 3, 1, glint);
    });
    const hand = boss
      ? null
      : tile(17, 17, (r, o) => {
          o(8, 8, 8, 8, ink);
          o(8, 8, 6, 6, deep);
          o(8, 7, 6, 5, mid);
          o(9, 6, 5, 4, base);
          r(6, 3, 5, 2, light);
          r(6, 3, 3, 1, glint);
          r(5, 4, 2, 2, light);
          r(2, 9, 6, 4, ink);
          r(3, 9, 4, 3, base);
          r(4, 9, 2, 1, light);
          r(5, 12, 3, 1, mid);
        });
    const art = { head, body, boot, hand, kit };
    cache.set(id, art);
    return art;
  }
  function portrait(c, id) {
    c.width = 39;
    c.height = 32;
    c.getContext('2d').drawImage(get(id).head, 0, 0);
  }
  function draw(ctx, p, u, sy, time, playing, win, trail = true) {
    if (p.id === -1) return drawBoss(ctx, p, u, sy, time, playing, trail);
    const { head, body, boot, hand, kit } = get(p.id);
    const idle = !playing || win;
    const phase = idle ? time * 4 + p.id * 1.2 : p.step;
    const stride = idle || p.stun ? 0 : Math.sin(phase);
    const bounce = idle ? Math.sin(phase) * 0.9 : Math.abs(stride) * 2;
    const ko = p.fall && trail;
    const lift = p.active && p.stun ? 8 * Math.sin((p.stun * Math.PI) / 14) : 0;
    const bob = -bounce - lift + (p.dash ? 2 : 0);
    const dir = p.dir;
    ctx.save();
    ctx.scale(dir * u, u);
    ctx.imageSmoothingEnabled = false;
    if (p.active && p.stun > 9 && p.stun % 3) ctx.globalAlpha *= 0.6;
    const lean = p.dash ? 7 : stride ? 4 : 0;
    function stamp(c, x, y, s = 1) {
      ctx.drawImage(
        c,
        Math.round(x - (c.width * s) / 2),
        Math.round(y - (c.height * s) / 2),
        c.width * s,
        c.height * s,
      );
    }
    function joint(x, y, tx, ty, thick) {
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(tx, ty);
      ctx.strokeStyle = ink;
      ctx.lineWidth = thick;
      ctx.stroke();
      ctx.lineWidth = thick - 3;
      ctx.strokeStyle = kit[1];
      ctx.stroke();
    }
    const flail = ko ? Math.sin(p.age * 0.39) * Math.min(1, Math.abs(p.fall.spin) / 8) : 0;
    const wave = ko ? flail * 2 : Math.sin(time * 10 + p.id) * 2;
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 4; i++) {
        const x = -8 - i * 4 + lean + j * 3,
          y = Math.round(-20 + bob + j * 2 + (wave + j * 2) * i * 0.7);
        ctx.fillStyle = ink;
        ctx.fillRect(x - 1, y - 1, 7, 5);
        ctx.fillStyle = kit[3 - j * 2];
        ctx.fillRect(x, y, 6, 3);
      }
    for (const side of [1, -1]) {
      if (ko) {
        const angle = side * 0.68 + flail * 0.57;
        const x = Math.sin(angle) * 10,
          y = -11 + Math.cos(angle) * 10;
        joint(0, -11, x, y, 7);
        stamp(boot, x, y, 0.9);
        continue;
      }
      const x = side * (idle ? 5 : 2 + stride * 9),
        y = -4 - lift - Math.max(0, -side * Math.cos(phase)) * Math.abs(stride) * 10;
      joint(0, bob - 11, x, y, 7);
      stamp(boot, x, y, 0.9);
    }
    stamp(body, lean * 0.5, -14 + bob);
    stamp(head, lean, -33 + bob);
    if (p.stun) {
      ctx.fillStyle = 'white';
      for (const x of [lean - 2, lean + 7])
        for (let j = -2; j <= 2; j++) {
          ctx.fillRect(x + j, Math.round(-30 + bob + j), 2, 1);
          ctx.fillRect(x + j, Math.round(-30 + bob - j), 2, 1);
        }
    }
    for (const side of [-1, 1]) {
      if (ko) {
        const angle = 0.46 + side * flail * 0.98;
        const x = side * (6 + 10 * Math.cos(angle)),
          y = -18 - 10 * Math.sin(angle);
        joint(side * 6, -18, x, y, 6);
        stamp(hand, x, y, 0.64);
        continue;
      }
      const x = win ? side * 14 : side * (10 - stride * 4) + lean * 0.5;
      const y = win ? -29 + bob * 2 : -14 + bob + stride * side * 5;
      joint(side * 6 + lean * 0.5, -18 + bob, x, y, 6);
      stamp(hand, x, y, 0.64);
    }
    ctx.restore();
  }
  return { get, portrait, draw, drawFront };
})();
