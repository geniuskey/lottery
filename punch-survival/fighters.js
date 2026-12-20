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
    const hurt = head.slice();
    hurt[17] = '#mmsaml####ll###lms#.';
    hurt[18] = '#lsmsmllllllhhlllms#.';
    hurt[19] = '#msmsmhhhhhlhhlllmm#.';
    hurt[23] = '....#ssmll#wwww#ms#..';
    const kit = {
      p,
      head: sprite(head, p),
      hurt: sprite(hurt, p),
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
  function pose(f, time, unit, sy) {
    const a = f.attack,
      spec = a && Boxing.punches[a.type],
      age = a?.age || 0;
    const walk = Math.min(1, f.speed / 130),
      stride = Math.sin(f.step) * walk;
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
      rear = a?.type === 'cross' || upper;
    const weight = extend * (rear ? 8 : 5) - load * 3;
    const bx = weight + sway * 5 - slip * 4 + beat * 0.9;
    const by = beat * 1.2 - Math.abs(stride) * 1.7 + load * (upper ? 5 : 2) - extend * (upper ? 3 : 0);
    const hx = bx + 2 + sway * 4 - slip * 4 + guard,
      hy = by - 42 - hit * f.lift * 5 + guard * 2;
    const hands = [0, 1].map((index) => {
      const attack = a && rear === !!index;
      const x = bx + (index ? -4 : 15) + (index ? guard * 5 : -guard * 3);
      const y = by + (index ? -28 : -33) - guard * 9 + (index ? beat : -beat) * 1.4;
      if (!attack) return { x, y };
      // Target the other boxer's chin in screen space, even while stepping diagonally.
      const tx = clamp((a.aimX * f.dir) / unit - 7, 15, 49);
      const ty = -38 + clamp((a.aimY * sy) / unit, -19, 19);
      return {
        x: x + (tx - x) * extend - load * 4 + arc * (hook ? 5 : upper ? 3 : 0),
        y: y + (ty - y) * extend + load * (upper ? 10 : 3) + arc * (upper ? 8 : hook ? -6 : 0),
      };
    });
    return { hx, hy, bx, by, hands, extend, stride, rear };
  }
  function draw(ctx, f, time, unit, sy, win) {
    const k = get(f.id),
      p = k.p;
    const { hx, hy, bx, by, hands, extend, stride, rear } = pose(f, time, unit, sy);
    const down = clamp(f.age / 20, 0, 1);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(unit * f.dir, unit);
    ctx.globalAlpha = clamp((66 - f.age) / 30, 0, 1);
    ctx.fillStyle = '#070e32aa';
    ctx.beginPath();
    ctx.ellipse(-1, 0, 18 + down * 7, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (down) {
      ctx.translate(-down * 18 * Math.sign(f.recoil) * f.dir, -down * 8 - Math.sin(down * Math.PI) * 10);
      ctx.rotate(1.55 * down * Math.sign(f.recoil) * f.dir);
    }
    function part(image, x, y) {
      ctx.drawImage(image, Math.round(x), Math.round(y));
    }
    function segment(x1, y1, x2, y2, width, shade, light) {
      const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1)) || 1;
      for (const [color, w, offset] of [
        ['#', width, 0],
        [shade, width - 2, 0],
        [light, width - 4, -0.6],
      ]) {
        ctx.fillStyle = p[color];
        for (let i = 0; i <= steps; i++) {
          const x = Math.round(x1 + ((x2 - x1) * i) / steps - w / 2),
            y = Math.round(y1 + ((y2 - y1) * i) / steps - w / 2 + offset);
          ctx.fillRect(x, y, w, w);
        }
      }
    }
    for (const side of [-1, 1]) {
      const foot = side * 10 + stride * 4,
        step = Math.max(0, side * stride * 3);
      segment(side * 5 + bx * 0.25, -15 + by * 0.35, foot, -6 - step, 7, 's', side < 0 ? 'm' : 'l');
      part(k.boot, foot - 4, -9 - step);
    }
    part(k.trunks, bx * 0.3 - 9, -22 + by * 0.3);
    function arm(i) {
      const hand = hands[i],
        sx = bx + (i ? -7 : 7),
        sy = by - 30;
      const isPunch = rear === !!i;
      const tx = win ? (i ? -13 : 16) : hand.x,
        ty = win ? -53 + by : hand.y;
      if (isPunch && extend > 0.4 && !win) {
        ctx.fillStyle = '#f6fdff9c';
        const tail = extend * 14;
        for (const side of [-1, 1]) {
          ctx.fillRect(tx - tail - 3, ty + side * 5, tail, 0.8);
          ctx.fillRect(tx - tail * 0.6, ty + side * 7, tail * 0.55, 0.5);
        }
      }
      const bend = isPunch ? 1 - extend : 1;
      const ex = (tx + sx) / 2 + (i ? -6 : 2) * bend,
        ey = (ty + sy) / 2 + 9 * bend;
      segment(sx, sy, ex, ey, 8, 's', 'm');
      segment(ex, ey, tx, ty, 7, 'm', 'l');
      ctx.save();
      ctx.translate(Math.round(tx), Math.round(ty));
      const angle = f.attack?.type === 'upper' ? 0.33 : f.attack?.type === 'hook' ? 1.7 : 1.26;
      ctx.rotate(win ? (i ? -0.32 : 0.32) : isPunch ? extend * angle : i ? 0.28 : 0.12);
      part(k.glove, -7, -8);
      ctx.restore();
    }
    if (!rear || extend < 0.1) arm(0);
    segment(bx * 0.3, -23, bx, -28 + by, 11, 's', 'm');
    part(k.shirt, bx - 10, by - 35);
    ctx.save();
    ctx.translate(Math.round(hx), Math.round(hy));
    if (f.hit && !down) ctx.rotate((f.recoil * f.dir * 0.41 * f.hit) / 14);
    part((f.hit > 3 && f.guard === 0) || down ? k.hurt : k.head, -11, -14);
    ctx.restore();
    if (rear && extend >= 0.1) arm(0);
    arm(1);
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
      draw(x, { ...f, dir: 1 }, (i * (2 * Math.PI)) / 128, 1, 1, false);
      frames[i] = c;
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(f.dir * unit, unit);
    ctx.drawImage(frames[i], -30, -62);
    ctx.restore();
  }
  return { draw, idle, get, portrait };
})();
