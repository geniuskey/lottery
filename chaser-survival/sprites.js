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
      slam = type === 'slam' || type === 'smash' || type === 'stomp';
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
      (p.tired ? 6 : 0) +
      (p.roar ? -2 + Math.sin(time * 50) : 0) +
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
      if (p.roar && !a) {
        // Both gloves thrown wide while he bellows at the sky.
        x += side * 4;
        y -= 15 + Math.sin(time * 42 + side) * 1.5;
        angle += side * 0.7;
      } else if (p.tired && !a) {
        x -= side * 3;
        y += 13;
        angle += side * 2.6;
      } else if (p.sneak && !a) {
        y -= 9;
        x += side * 1;
      }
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
    const { body, boot } = get(-1);
    const wild = p.rage || p.roar || p.attack?.last || p.attack?.type === 'stomp';
    const head = face(-1, p.tired ? 'tired' : wild ? 'mad' : 'calm');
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
  const masks = new Map();
  function face(id, look) {
    const key = id + look;
    if (!masks.has(key)) masks.set(key, helmet(id, look));
    return masks.get(key);
  }
  function helmet(id, look) {
    const boss = id === -1,
      kit = kits[boss ? 0 : 1 + (id % 10)];
    const [deep, mid, base, light, glint] = kit;
    return tile(39, 32, (r, o) => {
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
      if (boss && look === 'tired') {
        for (const x of [12, 25]) {
          r(x, 18, 7, 2, '#ff7423');
          r(x + 1, 18, 5, 1, '#fff990');
        }
        r(16, 23, 12, 4, ink);
        r(18, 24, 8, 2, '#7b1430');
        r(20, 25, 4, 4, '#ff7a9c');
        return;
      }
      if (boss) {
        const mad = look === 'mad';
        for (const side of [-1, 1]) {
          for (let i = 0; i < 7; i++) {
            const y = 14 + Math.floor(i * 0.7),
              x = 21 + side * (9 - i);
            r(x, y - 2, 1, 2, base);
            r(x, y, 1, 2, ink);
            r(x, y + 2, 1, Math.max(1, 22 - y - 2), mad ? '#ff3b1f' : '#ff7423');
            r(x, y + 2, 1, Math.max(1, 21 - y - 2), mad ? '#fffef0' : '#fff990');
          }
          r(21 + side * 6, 17, 1, 3, '#fff');
          r(21 + side * 5, 18, 1, 3, '#fff');
        }
        if (mad) {
          // Mouth wide open, with the furnace showing behind the fangs.
          r(12, 22, 18, 7, ink);
          r(14, 24, 14, 4, '#ff5a1c');
          r(16, 25, 10, 2, '#ffe25e');
          for (const x of [14, 19, 25]) r(x, 23, 3, 2, '#fffadd');
          for (const x of [16, 23]) r(x, 27, 3, 2, '#fffadd');
          return;
        }
        r(14, 23, 15, 3, ink);
        r(16, 25, 11, 2, ink);
        r(16, 23, 3, 2, '#fffadd');
        r(24, 23, 3, 2, '#fffadd');
        r(17, 25, 1, 1, 'white');
        r(25, 25, 1, 1, 'white');
        r(19, 25, 5, 1, '#f53353');
        return;
      }
      for (const [x, side] of [
        [17, -1],
        [26, 1],
      ]) {
        if (look === 'scared') {
          // Wide open, with the pupils lost in the middle.
          r(x - 2, 16, 6, 8, deep);
          r(x - 1, 16, 4, 8, '#fbffff');
          r(x - 2, 17, 6, 6, '#fbffff');
          r(x, 19, 2, 2, ink);
        } else if (look === 'happy') {
          r(x - 2, 20, 2, 2, '#fbffff');
          r(x - 1, 18, 2, 2, '#fbffff');
          r(x, 17, 2, 2, '#fbffff');
          r(x + 1, 18, 2, 2, '#fbffff');
          r(x + 2, 20, 2, 2, '#fbffff');
        } else if (look === 'hurt') {
          for (let i = 0; i < 4; i++) {
            const inner = side < 0 ? x - 1 + i : x + 2 - i;
            r(inner, 17 + i, 2, 1, '#fbffff');
            r(inner, 23 - i, 2, 1, '#fbffff');
          }
        } else if (look === 'grit') {
          for (let i = 0; i < 5; i++) {
            const inner = side < 0 ? x - 2 + i : x + 3 - i;
            const top = 16 + Math.floor(i * 0.7);
            r(inner, top, 1, 23 - top, '#fbffff');
          }
        } else {
          r(x - 1, 18, 4, 5, deep);
          r(x, 17, 2, 7, base);
          r(x, 17, 2, 5, '#fbffff');
          r(x - 1, 18, 1, 4, light);
        }
      }
      r(12, 22, 2, 1, '#ed7096');
      r(29, 22, 2, 1, '#ed7096');
      if (look === 'scared') {
        r(20, 24, 4, 3, '#fbffff');
        r(21, 24, 2, 2, '#b2305a');
      } else if (look === 'happy') {
        r(19, 23, 6, 1, '#fbffff');
        r(20, 24, 4, 2, '#ff6f8f');
      }
      r(18, 28, 7, 1, light);
    });
  }
  function get(id) {
    if (cache.has(id)) return cache.get(id);
    const boss = id === -1,
      kit = kits[boss ? 0 : 1 + (id % 10)];
    const [deep, mid, base, light, glint] = kit;
    const head = face(id, 'calm');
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
  const looks = {
    gasp: 'scared',
    trip: 'hurt',
    stun: 'hurt',
    shoved: 'scared',
    shove: 'grit',
    slide: 'grit',
    dash: 'grit',
    taunt: 'happy',
    hide: 'scared',
    hang: 'scared',
    fling: 'scared',
    brawl: 'grit',
    heave: 'grit',
    win: 'happy',
    safe: 'happy',
  };
  function expression(p, win) {
    if (win) return 'happy';
    if (!p.active && p.fall) return 'hurt';
    if (p.look) return p.look;
    return looks[p.state] || 'calm';
  }
  // Every pose is the same small set of parts: two boots, a body, a head, two hands.
  function stance(p, time, playing, win) {
    const state = win ? 'win' : playing ? p.state : 'idle';
    const s = Math.sin,
      beat = s(time * 4 + p.tie * 1.2);
    const q = { spin: 0, lift: 0, lean: 0, body: 0, feet: [], hands: [], cape: 0 };
    const step = s(p.step),
      swing = -Math.cos(p.step);
    const run = (lean) => {
      q.lift = Math.abs(step) * 2;
      q.lean = lean;
      q.feet = [1, -1].map((k) => [k * (2 + step * 9), -4 - Math.max(0, k * swing) * Math.abs(step) * 10]);
      q.hands = [-1, 1].map((k) => [k * (10 - step * 4) + lean * 0.5, -14 + step * k * 5 - q.lift]);
    };
    const stand = (wide = 5) => {
      q.lift = Math.max(0, beat * 0.9);
      q.feet = [
        [wide, -4],
        [-wide, -4],
      ];
      q.hands = [-1, 1].map((k) => [k * 10, -14 - q.lift]);
    };
    if (state === 'run' || state === 'hide') {
      run(Math.abs(p.vx) + Math.abs(p.vy) > 1 ? 4 : 1);
      if (p.state === 'hide' && p.crouch) {
        // Knees up, hands on the helmet, only the eyes above the box.
        q.lift = -4 + s(time * 30) * 0.5;
        q.lean = 0;
        q.feet = [
          [5, -3],
          [-5, -3],
        ];
        q.hands = [
          [-13, -30],
          [13, -30],
        ];
      }
    } else if (state === 'dash') {
      run(7);
      q.lift -= 2;
    } else if (state === 'slide') {
      q.spin = -1.02;
      q.lift = -2;
      q.feet = [
        [6, 0],
        [1, -4],
      ];
      q.hands = [
        [-13, -26],
        [12, -24],
      ];
      q.cape = 1;
    } else if (state === 'trip') {
      const down = Math.min(1, p.t / 9);
      q.spin = 1.25 * down;
      q.lift = -3 * down;
      q.feet = [
        [6, -3 + s(time * 16) * 2],
        [-5, -3 - s(time * 16) * 2],
      ];
      q.hands = [
        [-9, -40],
        [11, -42],
      ];
    } else if (state === 'gasp') {
      stand(8);
      q.lift = 7 * s((Math.PI * p.t) / 24);
      q.hands = [
        [-15, -31 - q.lift],
        [15, -31 - q.lift],
      ];
    } else if (state === 'stun' || state === 'shoved') {
      const air = Math.min(1, p.t / 14);
      q.lift = 8 * s(Math.PI * air);
      q.spin = (state === 'shoved' ? 0.42 : -0.3) * air;
      q.feet = [
        [8, -5 - q.lift * 0.6],
        [-7, -3 - q.lift],
      ];
      q.hands = [-1, 1].map((k) => [k * 15, -24 + s(time * 24 + k) * 5 - q.lift]);
    } else if (state === 'shove' || state === 'heave') {
      stand(9);
      q.lean = 6;
      q.feet = [
        [2, -4],
        [-13, -4],
      ];
      q.hands = [
        [17, -20],
        [20, -14],
      ];
    } else if (state === 'taunt') {
      const hop = Math.abs(s(time * 11));
      stand(6);
      q.lift = hop * 8;
      q.feet = q.feet.map(([x, y], i) => [x, y - q.lift * (i ? 1 : 0.7)]);
      q.hands = [
        [-12, -14 - q.lift],
        [15, -34 - q.lift + s(time * 22) * 3],
      ];
    } else if (state === 'hang') {
      // The origin is the ledge itself; everything else is below the fingers.
      const slip = p.t % 74 > 48;
      const sway = s(time * 5) * 3;
      q.lift = -46;
      q.lean = sway * 0.5;
      q.feet = [
        [5 + sway * 2, 41 + s(time * 11) * 4],
        [-5 + sway * 2, 41 - s(time * 11) * 4],
      ];
      q.hands = [
        [-10, 0],
        slip ? [15 + sway, 14 + s(time * 19) * 6] : [10, 0],
      ];
      q.cape = -1;
    } else if (state === 'brawl') {
      // Shoulder against shoulder, boots slipping on the steel.
      q.lift = -2 + s(time * 26) * 0.7;
      q.lean = 9;
      q.feet = [
        [-3 + s(time * 13) * 2, -4],
        [-14 - s(time * 13) * 2, -4],
      ];
      q.hands = [
        [17, -24],
        [18, -15],
      ];
    } else if (state === 'mark') {
      if (Math.abs(p.stride) > 0.25) run(4);
      else {
        // Knees bent, weight on the toes.
        stand(8);
        q.lift = -3 + beat;
        q.lean = 3;
        q.hands = [
          [-9, -18 - q.lift],
          [13, -20 - q.lift],
        ];
      }
    } else if (state === 'win' || state === 'safe') {
      const hop = Math.abs(s(time * (state === 'win' ? 7 : 5) + p.tie));
      stand();
      q.lift = hop * (state === 'win' ? 12 : 4);
      q.feet = q.feet.map(([x, y]) => [x, y - q.lift * 0.85]);
      q.hands = [-1, 1].map((k) => [k * 14, -31 - q.lift - hop * 3]);
    } else stand();
    return q;
  }
  function draw(ctx, p, u, sy, time, playing, win, trail = true) {
    if (p.id === -1) return drawBoss(ctx, p, u, sy, time, playing, trail);
    const { body, boot, hand, kit } = get(p.id);
    const head = face(p.id, playing || win ? expression(p, win) : 'calm');
    const ko = p.fall && !win;
    ctx.save();
    ctx.scale((p.dir || 1) * u, u);
    ctx.imageSmoothingEnabled = false;
    if (p.active && p.state === 'stun' && p.t > 9 && p.t % 3) ctx.globalAlpha *= 0.6;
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
    let q;
    if (ko) {
      // Arms and legs keep flailing around the tumbling body.
      const spin = p.fall.drop ? 9 : p.fall.star ? 6 : p.fall.spin;
      const flail = Math.sin(p.age * 0.39) * Math.min(1, Math.abs(spin) / 8);
      q = { spin: 0, lift: 0, lean: 0, body: 0, cape: 0, wave: flail * 2 };
      q.feet = [1, -1].map((k) => {
        const angle = k * 0.68 + flail * 0.57;
        return [Math.sin(angle) * 10, -11 + Math.cos(angle) * 10];
      });
      q.hands = [-1, 1].map((k) => {
        const angle = 0.46 + k * flail * 0.98;
        return [k * (6 + 10 * Math.cos(angle)), -18 - 10 * Math.sin(angle)];
      });
    } else q = stance(p, time, playing, win);
    const bob = -q.lift,
      lean = q.lean;
    if (q.spin) {
      ctx.translate(0, -8);
      ctx.rotate(q.spin);
      ctx.translate(0, 8);
    }
    const wave = q.wave ?? Math.sin(time * 10 + (p.tie || 0)) * 2;
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 4; i++) {
        const up = q.cape < 0;
        const x = up ? -6 + j * 9 + wave * i * 0.5 : -8 - i * 4 + lean + j * 3,
          y = Math.round(up ? -26 + bob - i * 4 : -20 + bob + j * 2 + (wave + j * 2) * i * 0.7);
        ctx.fillStyle = ink;
        ctx.fillRect(x - 1, y - 1, 7, 5);
        ctx.fillStyle = kit[3 - j * 2];
        ctx.fillRect(x, y, 6, 3);
      }
    for (const [x, y] of q.feet) {
      joint(0, bob - 11, x, y, 7);
      stamp(boot, x, y, 0.9);
    }
    stamp(body, lean * 0.5, -14 + bob);
    stamp(head, lean, -33 + bob);
    q.hands.forEach(([x, y], i) => {
      joint((i ? 6 : -6) + lean * 0.5, -18 + bob, x, y, 6);
      stamp(hand, x, y, 0.64);
    });
    ctx.restore();
  }

  // ------------------------------------------------------------------ things
  // Cargo box: the only cover on the roof. Two paint jobs, one shape.
  const boxes = [
    ['#14304f', '#1f5f8c', '#2f9cc4', '#8df1ff'],
    ['#4a1746', '#8c2a72', '#d1489b', '#ffb3e2'],
  ].map(([deep, mid, base, glow]) =>
    tile(30, 32, (r) => {
      r(1, 0, 28, 32, ink);
      r(0, 1, 30, 30, ink);
      r(2, 1, 26, 8, mid);
      r(3, 2, 24, 5, base);
      r(4, 2, 22, 1, glow);
      r(2, 9, 26, 21, deep);
      r(4, 11, 22, 17, mid);
      r(5, 12, 20, 15, deep);
      for (let i = 0; i < 15; i++) {
        r(5 + i, 12 + i, 3, 1, base);
        r(24 - i - 2, 12 + i, 3, 1, base);
      }
      for (const [x, y] of [
        [2, 9],
        [25, 9],
        [2, 27],
        [25, 27],
      ]) {
        r(x, y, 3, 3, '#ffcf4d');
        r(x + 1, y + 1, 1, 1, '#7c4a12');
      }
      r(12, 17, 6, 6, ink);
      r(13, 18, 4, 4, glow);
      r(14, 18, 2, 1, '#fff');
    }),
  );
  const heart = tile(17, 16, (r) => {
    [
      '..000....000..',
      '.03330..03330.',
      '0344330033330.',
      '03443333333310',
      '03433333333310',
      '0333333333310.',
      '.03333333310..',
      '..033333310...',
      '...0333310....',
      '....03310.....',
      '.....010......',
    ].forEach((row, y) =>
      [...row].forEach((k, x) => {
        if (k !== '.') r(x + 1, y + 2, 1, 1, [ink, '#a3123f', '', '#ff3d68', '#ffd3de'][k]);
      }),
    );
  });
  // The front of the tower, seen when somebody hangs from the ledge.
  const tower = tile(400, 90, (r) => {
    r(0, 0, 400, 90, '#120f33');
    for (let i = 0; i < 25; i++) {
      const x = i * 16;
      r(x, 0, 2, 90, '#1d1850');
      for (let j = 0; j < 6; j++) {
        const y = 4 + j * 15,
          k = (i * 7 + j * 13 + i * j) % 11;
        r(x + 4, y, 10, 10, '#0a0922');
        const lit = k < 2 ? '#ffd46b' : k === 3 ? '#4fdcff' : k === 5 ? '#ff5fb6' : '#241d5e';
        r(x + 5, y + 1, 8, 8, lit);
        r(x + 9, y + 1, 1, 8, '#0a0922');
        if (k < 6) r(x + 5, y + 6, 8, 3, 'rgba(8,6,30,.35)');
      }
      if (i % 5 === 2) r(x - 1, 0, 3, 90, i % 2 ? '#ff4aa0' : '#2fd0ff');
    }
  });
  return { get, face, portrait, draw, drawFront, boxes, heart, tower };
})();
