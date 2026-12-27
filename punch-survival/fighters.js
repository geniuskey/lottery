// Original pixel sprites. Each body part is cached once per kit, then articulated
// around the hip, shoulder, elbow and wrist using the simulation's contact tick.
const Fighters = (() => {
  const kits = [
    '780f29 c61025 fa3033 ff8570',
    '112673 164acf 268cff 90deff',
    '7f380b df7706 ffc019 fff596',
    '40147e 7820c4 b059ff efb4ff',
    '06504c 06805f 0cd78e 87ffcd',
    '871453 d31b77 ff55a4 ffbfdf',
    '7d220e d74609 ff7326 ffd288',
    '043659 087998 00cddf 92ffff',
  ];
  const skins = [
    '80342e c35c39 f39658 ffc883 ffe6af',
    '702932 ad4933 e77a49 ffb578 ffdfa3',
    '411c28 76312b a74d2e de7847 fdac66',
    '792e34 b95038 ec8854 ffc089 ffe3b5',
    '5a2330 933b28 cd6636 f09452 fdc580',
    '842c3b c6543e f68d62 ffbf8b ffe6bd',
  ];
  const hair = [
    '111020 282238 4a4054 696173',
    '752f0b b7600c f7ab20 ffe373',
    '14111f 241c2f 403347 55435b',
    '4e1724 91242a d4442a ff7943',
    '0f162b 172747 334372 5777a6',
    '342237 71403b a55a3d e28a5b',
  ];
  const glove = [
    '....#######....',
    '..##3444433##..',
    '.#34444333332#.',
    '.#34433333332#.',
    '#2433333333321#',
    '#2333333333321#',
    '#2333333333221#',
    '#12333##332211#',
    '.#122#4322211#.',
    '.#112#332211#..',
    '..###12211##...',
    '..#ww####B#....',
    '..#BwwwwwB#....',
    '..#1222221#....',
    '...#######.....',
  ];
  const face = [
    '..#abbbccccbbbbbaa#..',
    '.#abbcccbbbbbaaaaaa#.',
    '.#abbbbbbaaaaabbbaa#.',
    '#abbbaaaabbcccbbaaa#.',
    '#abbaaaabbbaaaaaaaa#.',
    '#abaaaaaaasssssssaa#.',
    '#aa1112223333333321#.',
    '#a12233333444444432#.',
    '#a2233wwwwwwwwwww32#.',
    '#aaasssmmmmmmmmmmms#.',
    '.#aasml####lll##lls#.',
    '.###smhhl###l##llms#.',
    '#mmsamlwwww##www#ms#.',
    '#lsmsmlwww#khlw#kls#.',
    '#msmsmhhww##hhl##lm#.',
    '.#ssmmllllllhhlllmm#.',
    '..##smmmmmmlmmhmmms#.',
    '...#ssmmlhhhhhlllms#.',
    '....#ssmlld####lls#..',
    '.....#ssmmlhhhlms#...',
    '......##ssmmmmss#....',
    '........########.....',
  ];
  const styles = [
    [
      '.....##.....##.......',
      '....#bc##.##bc#......',
      '...#abbcc#bbccb##....',
      '..#abbbbccbbccbbb###.',
      '..#bbbbbbccbbbbbbc#..',
    ],
    [
      '.........#####...##..',
      '.....####ccccc###c#..',
      '....#bccdddccccccc#..',
      '...#bccddccccccccb#..',
      '..#bcccccccccbbbbb#..',
    ],
    [
      '....###.####.###.....',
      '..##bbb#bbbb#bbb##...',
      '.#bbcbbbbbccbbbcbb#..',
      '#bbbbaabbbbbaabbbbb#.',
      '#bbaabbbbaabbbbbaab#.',
    ],
    [
      '........######.......',
      '.......#bccccc###....',
      '......#bcccddcccb#...',
      '.....#bbcccccccbb#...',
      '.....#abbbcccbbba#...',
    ],
    [
      '.....................',
      '.....#############...',
      '....#bbccccccccccb#..',
      '...#abbbbbbbbbbbba#..',
      '...#abbbbbbbbbbbba#..',
    ],
    [
      '..###.....###........',
      '.#bbb##.##bcc###.....',
      '#bccbbb#bcccdccc##...',
      '#bbbbb#bccccccbbbc#..',
      '.#aaa#abbccccbbbbbb#.',
    ],
  ];
  const torso = [
    '......#######......',
    '...###ssmmms###....',
    '..#mlmssmmmsmll##..',
    '.#lhhlmssssmllhhl#.',
    '#lhhlmllmmlllhhhlm#',
    '#llmmlllhmlhhhlllm#',
    '#mmmlllhhmlhhlllmms#',
    '#smmlllllmlllllmms#',
    '.#ssmmmmmssmmmmms#.',
    '..#smsmllmlhhlms#..',
    '...#smlllmlllmm#...',
    '...#smmmsmsmmms#...',
    '...#smlllmlllms#...',
    '....#smmmsmmms#....',
    '....##########.....',
  ];
  const trunks = [
    '..##############...',
    '..#BBwwwwwwwwwB#...',
    '..#BwwwB##BwwwB#...',
    '.#11111111111111#..',
    '.#w323333222333w#..',
    '.#B323332223333w#..',
    '#Bw2233221222333w#.',
    '#Bw2222211222233w#.',
    '#B322211##122222w#.',
    '#w21111#..#11111w#.',
    '#BBBBBB#..#BBBBBB#.',
    '.######....######..',
  ];
  const boot = [
    '.######.....',
    '#1222w1#....',
    '#133ww2#....',
    '#13w332#....',
    '#122ww2##...',
    '#12222332##.',
    '#1112222221#',
    '#BwwwwwwwwB#',
    '.##########.',
  ];
  const cache = new Map();
  function sprite(rows, p) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(...rows.map((r) => r.length));
    canvas.height = rows.length;
    const ctx = canvas.getContext('2d');
    rows.forEach((row, y) =>
      [...row].forEach((key, x) => {
        if (key !== '.') {
          ctx.fillStyle = p[key];
          ctx.fillRect(x, y, 1, 1);
        }
      }),
    );
    return canvas;
  }
  function get(i) {
    if (cache.has(i)) return cache.get(i);
    const s = i % skins.length;
    const p = { '#': '#090d20', w: '#fffcec', B: '#acbed6', k: '#111028' };
    function paint(keys, values) {
      values.split(' ').forEach((v, i) => (p[keys[i]] = '#' + v));
    }
    paint('1234', kits[i % kits.length]);
    paint('zsmlh', skins[s]);
    paint('abcd', hair[s]);
    const head = [...styles[s], ...face];
    if (s === 3) {
      head[5] = '..##aabbcccccbbbaa##.';
      head[6] = '.#abbbabcddcbbaabbaa#';
      head[7] = '.#aaaasabbcbbaassaaa#';
      head[8] = '#aasmmmsaaaaassmmmss#';
      head[9] = '#asmlllhhhhhhllllms#.';
    }
    // Expressions are small patches on the same head.
    const face2 = (...patches) => {
      const rows = head.slice();
      for (const [y, x, text] of patches)
        rows[y] = rows[y].slice(0, x) + text + rows[y].slice(x + text.length);
      return rows;
    };
    const hurt = head.slice();
    hurt[17] = '#mmsaml####ll###lms#.';
    hurt[18] = '#lsmsmllllllhhlllms#.';
    hurt[19] = '#msmsmhhhhhlhhlllmm#.';
    hurt[23] = '....#ssmll#wwww#ms#..';
    const calm = [15, 6, 'lllllllllll'];
    const joy = face2(
      calm,
      [15, 7, '####'],
      [15, 13, '###'],
      [16, 4, 'smhhhhhlhhhll'],
      [17, 6, 'l####ll###l'],
      [18, 6, '#llll##lll#'],
      [19, 6, 'hhhhhhlhhll'],
      [22, 8, '########'],
      [23, 8, '#wwwww#'],
      [24, 9, '#111#'],
    );
    const dizzy = face2(
      calm,
      [16, 4, 'smh#h#hl#l#ll'],
      [17, 6, 'lh#hhll#lll'],
      [18, 6, 'l#h#hl#l#ll'],
      [19, 6, 'hhhhhhlhhll'],
      [22, 9, '#####'],
      [23, 9, '#111#'],
      [24, 9, '###'],
    );
    const kit = {
      p,
      head: sprite(head, p),
      hurt: sprite(hurt, p),
      joy: sprite(joy, p),
      dizzy: sprite(dizzy, p),
      shirt: sprite(torso, p),
      glove: sprite(glove, p),
      boot: sprite(boot, p),
      trunks: sprite(trunks, p),
    };
    cache.set(i, kit);
    return kit;
  }
  function portrait(c, id, icon = false) {
    const k = get(id),
      ctx = c.getContext('2d');
    c.width = c.height = icon ? 19 : 29;
    if (icon) {
      ctx.translate(9, 9);
      ctx.rotate(0.28);
      ctx.drawImage(k.glove, -7, -7);
    } else {
      ctx.drawImage(k.head, 2, 1);
      ctx.drawImage(k.glove, 14, 15);
    }
  }
  const clamp = Boxing.clamp;
  const FLAT = 0.25,
    KNEEL = 0.62;
  // Everything a drawing needs to know, in sprite pixels around the feet, facing right.
  // `lean` tips the upper body over the hips; hands and feet are where they are.
  function pose(f, time, unit, sy, mood) {
    const a = f.attack,
      spec = a && Boxing.punches[a.type],
      age = a?.age || 0;
    const running = f.state === 'dash' || f.state === 'spring';
    const walk = Math.min(1, f.speed / 130),
      stride = Math.sin(f.step * (running ? 1.5 : 1)) * walk * (running ? 1.5 : 1);
    const beat = Math.sin(time * 8 + f.id * 1.9);
    const hit = Math.sin(clamp(f.hit / 16, 0, 1) * Math.PI * 0.58);
    const sway = hit * f.recoil * f.dir,
      guard = Math.min(f.guard / 4, 1),
      slip = Math.min(f.dodge / 5, 1);
    let load = 0,
      extend = 0,
      arc = 0;
    if (a) {
      const travel = clamp((age - spec.load) / spec.travel, 0, 1);
      load = Math.min(1, age / spec.load) * (1 - travel);
      extend = travel * travel * (1 - Math.pow(clamp((age - a.contact) / spec.recover, 0, 1), 1.45));
      arc = Math.sin(Math.PI * extend);
    }
    const hook = a?.type === 'hook',
      upper = a?.type === 'upper',
      big = a?.type === 'last' || a?.type === 'rope',
      rear = a?.type === 'cross' || upper || big || f.state === 'charge' || f.state === 'last' || f.state === 'spring';
    const weight = extend * (rear ? 8 : 5) - load * 3;
    const bx = weight + sway * 5 - slip * 4 + beat * 0.9;
    const by = beat * 1.2 - Math.abs(stride) * 1.7 + load * (upper ? 5 : 2) - extend * (upper ? 3 : 0);
    const p = {
      bx,
      by,
      hx: bx + 2 + sway * 4 - slip * 4 + guard,
      hy: by - 42 - hit * f.lift * 5 + guard * 2,
      extend,
      stride,
      rear,
      lean: 0,
      hipX: 0,
      hipY: 0,
      nod: 0,
      up: 0,
      face: (f.hit > 3 && !f.guard) ? 'hurt' : 'head',
      free: [false, false],
      feet: null,
      knees: null,
    };
    p.hands = [0, 1].map((index) => {
      const attack = a && rear === !!index;
      const x = bx + (index ? -4 : 15) + (index ? guard * 5 : -guard * 3);
      const y = by + (index ? -28 : -33) - guard * 9 + (index ? beat : -beat) * 1.4;
      if (!attack) return { x, y };
      // Target the other boxer's chin in screen space, even while stepping diagonally.
      const tx = clamp((a.aimX * f.dir) / unit - 7, 15, big ? 54 : 49);
      const ty = -38 + clamp((a.aimY * sy) / unit, -19, 19);
      return {
        x: x + (tx - x) * extend - load * 4 + arc * (hook ? 5 : upper ? 3 : 0),
        y: y + (ty - y) * extend + load * (upper ? 10 : 3) + arc * (upper ? 8 : hook ? -6 : 0),
      };
    });
    const hand = (i, x, y) => {
      p.hands[i] = { x, y };
      p.free[i] = true;
    };
    const shiver = Math.sin(time * 41 + f.id) * 0.7;
    switch (f.state) {
      case 'daze': {
        const w = time * 5 + f.id;
        p.lean = Math.sin(w) * 0.17;
        p.nod = Math.sin(w * 1.3 + 1) * 0.3;
        p.hands = [
          { x: bx + 13 + Math.sin(w) * 2, y: -15 },
          { x: bx - 9 + Math.sin(w + 1) * 2, y: -14 },
        ];
        p.face = 'dizzy';
        break;
      }
      case 'clinch':
        p.lean = 0.24;
        p.nod = 0.2;
        p.hx += 2;
        p.hands = [
          { x: 25 + beat * 0.6, y: -31 },
          { x: 22 - beat * 0.6, y: -23 },
        ];
        p.face = f.hp < 50 ? 'dizzy' : 'hurt';
        break;
      case 'fling':
        p.lean = -0.5;
        p.nod = -0.3;
        p.hipY = -5;
        p.feet = [
          [14, 9],
          [22, 14],
        ];
        p.hands = [
          { x: 24, y: -34 },
          { x: 13, y: -21 },
        ];
        p.face = 'hurt';
        break;
      case 'load': {
        const u = Math.sin(clamp(f.t / 0.17, 0, 1) * Math.PI);
        p.lean = -0.36 * u;
        p.hipX = -3 * u;
        p.hands = [
          { x: 12, y: -26 },
          { x: -19, y: -34 },
        ];
        break;
      }
      case 'dash':
        p.lean = 0.3;
        break;
      case 'spring':
        p.lean = 0.42 - extend * 0.12;
        if (!a) hand(1, -17, -37);
        p.face = 'head';
        break;
      case 'charge':
        p.lean = 0.2 + f.glow * 0.12;
        p.hipY = 3 + f.glow * 2;
        p.hipX = shiver * f.glow;
        hand(1, -14 - f.glow * 4 + shiver * f.glow, -23 + f.glow * 3);
        hand(0, 19, -34 + f.glow * 2);
        break;
      case 'last':
        p.lean = 0.4;
        p.hipY = 2;
        if (!a) hand(1, -19, -22);
        break;
      case 'watch':
        p.hands = [
          { x: bx + 11, y: -19 + beat },
          { x: bx - 8, y: -18 - beat },
        ];
        break;
      case 'rise': {
        // Shake it off, then up with the fists.
        const u = clamp(f.t / 0.5, 0, 1);
        p.lean = 0.42 * u;
        p.nod = Math.sin(time * 30) * 0.22 * u;
        p.hipY = 5 * u;
        p.face = 'head';
        break;
      }
      case 'win':
        p.up = Math.abs(Math.sin(time * 6.5 + f.id)) * 6;
        p.hands = [
          { x: 15, y: -56 + beat * 1.5 },
          { x: -12, y: -56 - beat * 1.5 },
        ];
        p.face = 'joy';
        break;
      case 'down':
        if (f.effort > KNEEL) {
          p.lean = 0.5 - (f.effort - KNEEL) * 0.9;
          p.hipX = -3;
          p.hipY = 5 + shiver * 0.5;
          p.nod = 0.25;
          p.feet = [
            [-20, 0, 'back'],
            [10, 0],
          ];
          p.knees = [
            [-7, -4],
            [10, -12],
          ];
          hand(0, 13, -16 + shiver * 0.5);
          hand(1, -4, -10);
        } else if (f.effort > FLAT) {
          const u = (f.effort - FLAT) / (KNEEL - FLAT);
          p.lean = 1.28 - u * 0.36;
          p.hipX = -11;
          p.hipY = 5;
          p.nod = 0.55 - u * 0.5;
          p.feet = [
            [-29, 0, 'back'],
            [-25, 0, 'back'],
          ];
          p.knees = [
            [-13, -4],
            [-9, -4],
          ];
          hand(0, 12 + shiver * 0.4, -4);
          hand(1, 5 - shiver * 0.4, -4);
        }
        p.face = 'hurt';
        break;
    }
    if (mood === 'cheer') {
      p.up = Math.abs(beat) * 4;
      p.hands = [
        { x: 14, y: -57 + beat },
        { x: -7, y: -26 },
      ];
      p.face = 'joy';
    } else if (mood === 'shock') p.face = 'dizzy';
    return p;
  }
  function segment(ctx, p, x1, y1, x2, y2, width, shade, light) {
    const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1)) || 1;
    for (const [color, w, offset] of [
      ['#', width, 0],
      [shade, width - 2, 0],
      [light, width - 4, -0.6],
    ]) {
      ctx.fillStyle = p[color];
      let left, right, top, bottom;
      for (let i = 0; i <= steps; i++) {
        const x = Math.round(x1 + ((x2 - x1) * i) / steps - w / 2),
          y = Math.round(y1 + ((y2 - y1) * i) / steps - w / 2 + offset);
        // Squares in one row or column make a single bar.
        if (i && ((x === left && x === right) || (y === top && y === bottom))) {
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
          continue;
        }
        if (i) ctx.fillRect(left, top, right - left + w, bottom - top + w);
        left = right = x;
        top = bottom = y;
      }
      ctx.fillRect(left, top, right - left + w, bottom - top + w);
    }
  }
  // Pixel flames without any state: every square follows its own little loop.
  function flames(ctx, x, y, time, power, seed = 0) {
    power = Math.min(1, power);
    for (let i = 0; i < 16; i++) {
      const u = (time * (1.7 + (i % 3) * 0.4) + i * 0.37 + seed) % 1,
        w = Math.ceil((1 - u) * 2.6 * power);
      ctx.fillStyle = u < 0.2 ? '#fff3a6' : u < 0.5 ? '#ffb02c' : '#ff4a1c';
      ctx.fillRect(
        Math.round(x + Math.sin(i * 2.4 + time * 4) * 7 * (1 - u * 0.6) - u * 3 - w / 2),
        Math.round(y + 1 - u * 17 * power),
        w,
        w,
      );
    }
  }
  // `v` is how the screen sees somebody: how far down (0 upright, 1 flat) and in what mood.
  function draw(ctx, f, time, unit, sy, v = {}) {
    const k = get(f.id),
      p = k.p,
      q = pose(f, time, unit, sy, v.mood);
    const { hands, extend, stride, rear, bx, by } = q;
    const flat = f.state === 'down' && f.effort > FLAT ? 0 : v.lie || 0;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(unit * f.dir, unit);
    ctx.globalAlpha = clamp((66 - f.age) / 30, 0, 1);
    ctx.fillStyle = '#070e32aa';
    ctx.beginPath();
    const low = flat || (q.lean > 0.8 ? 1 : 0);
    ctx.ellipse(-1 - low * 12, 0, 18 + low * 9 - q.up * 0.7, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(0, -q.up);
    if (flat) {
      const s = Math.sign(f.recoil) * f.dir || -1;
      ctx.translate(-flat * 18 * s, -flat * 8 - Math.sin(flat * Math.PI) * 10);
      ctx.rotate(1.55 * flat * s);
    }
    const part = (image, x, y) => ctx.drawImage(image, Math.round(x), Math.round(y));
    const cos = Math.cos(q.lean),
      sin = Math.sin(q.lean);
    // Where a point of the upright body ends up once the body leans.
    const bend = (x, y) => ({
      x: q.hipX + x * cos - (y + 15) * sin,
      y: q.hipY - 15 + x * sin + (y + 15) * cos,
    });
    for (const i of [0, 1]) {
      const s = i ? 1 : -1,
        hip = bend(s * 5 + bx * 0.25, -15 + by * 0.35);
      const foot = q.feet?.[i],
        x = foot ? foot[0] : s * 10 + stride * 4,
        lift = foot ? foot[1] : Math.max(0, s * stride * 3);
      const knee = q.knees?.[i];
      if (knee) segment(ctx, p, hip.x, hip.y, knee[0], knee[1], 7, 's', i ? 'l' : 'm');
      segment(ctx, p, knee ? knee[0] : hip.x, knee ? knee[1] : hip.y, x, -6 - lift + (foot?.[2] ? 2 : 0), 7, 's', i ? 'l' : 'm');
      if (foot?.[2]) {
        // Kneeling: the sole points backwards.
        ctx.save();
        ctx.translate(x, -4);
        ctx.rotate(1.35);
        part(k.boot, -4, -5);
        ctx.restore();
      } else part(k.boot, x - 4, -9 - lift);
    }
    const body = (paint) => {
      ctx.save();
      ctx.translate(q.hipX, q.hipY - 15);
      ctx.rotate(q.lean);
      ctx.translate(0, 15);
      paint();
      ctx.restore();
    };
    body(() => part(k.trunks, bx * 0.3 - 9, -22 + by * 0.3));
    function arm(i) {
      const shoulder = bend(bx + (i ? -7 : 7), by - 30),
        hand = q.free[i] || (f.attack && rear === !!i) ? hands[i] : bend(hands[i].x, hands[i].y);
      const isPunch = rear === !!i && extend > 0;
      const tx = hand.x,
        ty = hand.y;
      if (isPunch && extend > 0.4) {
        ctx.fillStyle = '#f6fdff9c';
        const tail = extend * (f.attack?.type === 'last' ? 30 : 14);
        for (const s of [-1, 1]) {
          ctx.fillRect(tx - tail - 3, ty + s * 5, tail, 0.8);
          ctx.fillRect(tx - tail * 0.6, ty + s * 7, tail * 0.55, 0.5);
        }
      }
      const bow = isPunch ? 1 - extend : 1;
      const ex = (tx + shoulder.x) / 2 + (i ? -6 : 2) * bow,
        ey = (ty + shoulder.y) / 2 + (q.lean > 0.8 ? -1 : 9) * bow;
      segment(ctx, p, shoulder.x, shoulder.y, ex, ey, 8, 's', 'm');
      segment(ctx, p, ex, ey, tx, ty, 7, 'm', 'l');
      const hot = f.fury > 0 ? Math.min(1, f.fury * 1.5) : f.glow && i ? f.glow * 1.5 : 0;
      if (f.glow && i) {
        const r = 10 + f.glow * 15 + Math.sin(time * 26) * 2,
          g = ctx.createRadialGradient(tx, ty, 2, tx, ty, r);
        g.addColorStop(0, '#fff6b0e0');
        g.addColorStop(0.4, '#ff9a2a80');
        g.addColorStop(1, '#ff4a1c00');
        ctx.fillStyle = g;
        ctx.fillRect(tx - r, ty - r, r * 2, r * 2);
      }
      ctx.save();
      ctx.translate(Math.round(tx), Math.round(ty));
      const angle = f.attack?.type === 'upper' ? 0.33 : f.attack?.type === 'hook' ? 1.7 : 1.26;
      ctx.rotate(
        ty < -50 ? (i ? -0.32 : 0.32) : isPunch ? extend * angle : q.lean > 0.8 ? 2.6 : i ? 0.28 : 0.12,
      );
      part(k.glove, -7, -8);
      ctx.restore();
      if (hot) flames(ctx, tx, ty, time, hot, f.id * 0.31 + i * 0.5);
    }
    // The belt hangs between the fists of the champion.
    const front = !rear || extend < 0.1;
    if (front) arm(0);
    body(() => {
      segment(ctx, p, bx * 0.3, -23, bx, -28 + by, 11, 's', 'm');
      part(k.shirt, bx - 10, by - 35);
    });
    const head = bend(q.hx, q.hy);
    ctx.save();
    ctx.translate(Math.round(head.x), Math.round(head.y));
    ctx.rotate(q.lean * 0.55 + q.nod + (f.hit && !flat ? (f.recoil * f.dir * 0.41 * f.hit) / 14 : 0));
    part(flat > 0.5 ? k.dizzy : k[q.face], -11, -14);
    ctx.restore();
    if (!front) arm(0);
    arm(1);
    if (v.belt) part(belt(), -13, -63);
    if (f.state === 'daze' || (f.state === 'down' && f.effort <= FLAT && flat > 0.9 && f.age === 0)) {
      const top = f.state === 'daze' ? head : { x: q.hx, y: q.hy };
      for (let i = 0; i < 3; i++) {
        const t = time * 5 + (i * Math.PI * 2) / 3,
          x = Math.round(top.x + Math.cos(t) * 13),
          y = Math.round(top.y - 19 + Math.sin(t) * 3.4);
        ctx.fillStyle = '#7a4306';
        ctx.fillRect(x - 3, y - 1, 7, 3);
        ctx.fillRect(x - 1, y - 3, 3, 7);
        ctx.fillStyle = '#ffe25a';
        ctx.fillRect(x - 2, y, 5, 1);
        ctx.fillRect(x, y - 2, 1, 5);
        ctx.fillRect(x - 1, y - 1, 3, 3);
      }
    }
    if (v.crown) part(crown(), head.x - 7, head.y - 27 + Math.sin(time * 5));
    ctx.restore();
  }
  const gold = { '#': '#3b1d08', g: '#f5b51f', y: '#ffe778', o: '#b96f0b', r: '#e8323c', b: '#2f6df0', n: '#1b2038' };
  let beltArt, crownArt;
  const belt = () =>
    (beltArt ??= sprite(
      [
        '.........#######.........',
        '.######.#yyyyyyy#.######.',
        '#nnnnnn#yygggggyy#nnnnnn#',
        '#n#yy#n#ygrrrrrgy#n#yy#n#',
        '#n#yg#n#ygrwwwrgo#n#yg#n#',
        '#n#go#n#ygrrrrrgo#n#go#n#',
        '#nnnnnn#ggobbbogo#nnnnnn#',
        '.######.#ooooooo#.######.',
        '.........#######.........',
      ],
      { ...gold, w: '#fffcec' },
    ));
  const crown = () =>
    (crownArt ??= sprite(
      [
        '#......#......#',
        'y#....#y#....#y',
        'gy#..#ygy#..#yg',
        'ggy##yggyy##ygg',
        '#gyyyygrgyyyyg#',
        '#ggggggggggggg#',
        '.#oooooooooooo#',
        '..############.',
      ],
      gold,
    ));
  // ---------------------------------------------------------------- referee
  let refArt;
  function refKit() {
    if (refArt) return refArt;
    const p = { '#': '#090d20', w: '#fffcec', B: '#c9d3e4', k: '#111028', 1: '#0d1120', 2: '#1d2437', 3: '#2f3a55', 4: '#4d5c80' };
    [...'zsmlh'].forEach((key, i) => (p[key] = '#' + skins[1].split(' ')[i]));
    ['#3a4157', '#6b748e', '#a3acc2', '#dfe5f0'].forEach((c, i) => (p['abcd'[i]] = c));
    const head = [...styles[3], ...face];
    head[5] = '..##aabbcccccbbbaa##.';
    head[6] = '.#abbbabcddcbbaabbaa#';
    head[7] = '.#aaaasabbcbbaassaaa#';
    head[8] = '#aasmmmsaaaaassmmmss#';
    head[9] = '#asmlllhhhhhhllllms#.';
    head[20] = '..##smcccccccccmmms#.';
    head[21] = '...#sscbbbbbbbcllms#.';
    const shirt = [
      '......#######......',
      '...###11ww11###....',
      '..#ww#1k11k1#ww##..',
      '.#wwB#11ww11#wBww#.',
      '#wwB1wwwwwwww1Bwww#',
      '#wwB1wwBwwBww1Bwww#',
      '#wB#1wwBwwBww1#Bww#',
      '#B##1wwBwwBww1##BB#',
      '.#.#1wwBwwBww1#.##.',
      '...#1wwBwwBww1#....',
      '...#1wwBwwBww1#....',
      '...#1wwBwwBww1#....',
      '...#1wwBwwBww1#....',
      '....#wwwwwwww#.....',
      '....##########.....',
    ];
    const pants = trunks.map((row) => row.replace(/[wB]/g, '2').replace(/3/g, '2').replace(/4/g, '3'));
    const shoe = boot.map((row) => row.replace(/[wB3]/g, '1'));
    return (refArt = { p, head: sprite(head, p), shirt: sprite(shirt, p), pants: sprite(pants, p), shoe: sprite(shoe, p) });
  }
  function referee(ctx, r, time, unit) {
    const { p, head, shirt, pants, shoe } = refKit();
    const stride = Math.sin(r.step) * r.walk,
      beat = Math.sin(time * 5),
      lean = r.bow * 0.62;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(unit * r.dir, unit);
    ctx.fillStyle = '#070e32aa';
    ctx.beginPath();
    ctx.ellipse(-1, 0, 17, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    const part = (image, x, y) => ctx.drawImage(image, Math.round(x), Math.round(y));
    const cos = Math.cos(lean),
      sin = Math.sin(lean),
      bend = (x, y) => ({ x: x * cos - (y + 15) * sin, y: -15 + x * sin + (y + 15) * cos });
    for (const s of [-1, 1]) {
      const x = s * 7 + stride * 5,
        lift = Math.max(0, s * stride * 3);
      segment(ctx, p, s * 4, -15, x, -6 - lift, 7, '1', '3');
      part(shoe, x - 4, -9 - lift);
    }
    ctx.save();
    ctx.translate(0, -15);
    ctx.rotate(lean);
    ctx.translate(0, 15);
    part(pants, -9, -22);
    part(shirt, -9, -35);
    ctx.restore();
    // One arm counts: up, then down hard on every number. After the last bell it lifts the winner's.
    const arm = (i, x, y) => {
      const a = bend(i ? -7 : 7, -30),
        ex = (a.x + x) / 2 + (i ? -3 : 3),
        ey = (a.y + y) / 2 + 3;
      segment(ctx, p, a.x, a.y, ex, ey, 7, 'B', 'w');
      segment(ctx, p, ex, ey, x, y, 6, 's', 'l');
      ctx.fillStyle = p['#'];
      ctx.fillRect(Math.round(x) - 4, Math.round(y) - 4, 8, 8);
      ctx.fillStyle = p.l;
      ctx.fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 6);
      ctx.fillStyle = p.h;
      ctx.fillRect(Math.round(x) - 2, Math.round(y) - 3, 3, 2);
    };
    const back = bend(-12, -17 + beat * 0.6);
    arm(1, back.x, back.y);
    const neck = bend(2, -42 + beat * 0.5);
    ctx.save();
    ctx.translate(Math.round(neck.x), Math.round(neck.y));
    ctx.rotate(lean * 0.5);
    part(head, -11, -14);
    ctx.restore();
    if (r.raise) arm(0, 12, -30 - r.raise * 27);
    else if (r.bow > 0.05) {
      const hand = bend(20 + r.swing * 4, -46 + r.swing * 34);
      arm(0, hand.x, hand.y);
    } else {
      const hand = bend(13, -18 - beat * 0.6);
      arm(0, hand.x, hand.y);
    }
    ctx.restore();
  }
  function idle(ctx, f, time, unit) {
    const kit = get(f.id);
    const frames = (kit.frames ??= []);
    const i = Math.floor((time * 8 * 16) / (2 * Math.PI)) % 16;
    if (!frames[i]) {
      const c = document.createElement('canvas');
      c.width = 60;
      c.height = 68;
      const x = c.getContext('2d');
      x.translate(30, 62);
      draw(x, { ...f, dir: 1 }, (i * (2 * Math.PI)) / 128, 1, 1);
      frames[i] = c;
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(f.dir * unit, unit);
    ctx.drawImage(frames[i], -30, -62);
    ctx.restore();
  }
  return { draw, idle, get, portrait, referee, FLAT };
})();
