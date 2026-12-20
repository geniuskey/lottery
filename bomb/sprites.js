// Small pixel components are stamped at native resolution, then posed in the arena.
const Sprites = (() => {
  const palettes = [
    '93331b e77412 ffbb1c ffe36b fff8bf',
    '172e85 1862d7 229ffd 53e8ff c9ffff',
    '8c1c52 df3577 ff69ab ffadcd ffeeec',
    '74182f c41d35 ff4137 ff8260 ffd294',
    '10564c 0b9d66 33dc75 9bf758 eeff9e',
    '461c83 7432bf a865ff db9aff fbe1ff',
    '0b5266 128a9f 20d8d4 84fff0 c8fff3',
    '993222 ee5212 ff8621 ffc465 ffe5ab',
  ].map((s) => s.split(' ').map((c) => '#' + c));
  const ink = '#0e0b22',
    cream = '#fff7dd',
    shade = '#ffca8c';
  const cache = new Map();
  function tile(w, h, paint) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    function rect(x, y, width, height, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, width, height);
    }
    function oval(x, y, rx, ry, color) {
      for (let i = -ry; i <= ry; i++) {
        const dx = Math.round(rx * Math.sqrt(1 - (i / (ry + 0.3)) ** 2));
        rect(x - dx, y + i, 2 * dx + 1, 1, color);
      }
    }
    function stamp(rows, x, y, p) {
      rows.forEach((r, j) =>
        Array.from(r).forEach((k, i) => {
          if (p[k]) rect(x + i, y + j, 1, 1, p[k]);
        }),
      );
    }
    paint(rect, oval, stamp);
    return c;
  }
  function get(id) {
    if (cache.has(id)) return cache.get(id);
    const type = id % 6,
      [dark, mid, base, light, shine] = palettes[(id + Math.floor(id / 8)) % 8];
    const colors = {
      '#': ink,
      1: dark,
      2: mid,
      3: base,
      4: light,
      5: shine,
      p: '#ff8895',
      r: '#c04b61',
      w: cream,
    };
    const head = tile(39, 34, (r, o, stamp) => {
      const ear = [
        [
          '..##.......',
          '.#44##.....',
          '#45344##...',
          '#43rr334##.',
          '#3rppp333##',
          '#3rpppp333#',
          '#2rppp3333#',
          '#233333333#',
          '#133333333#',
          '.##3333333#',
        ],
        ['.....##....', '...##45#...', '..#5433#...', '...#4333###', '....#333333'],
        [
          '...####....',
          '..#4554#...',
          '.#43rr34#..',
          '.#3rppp3#..',
          '.#3rppp3#..',
          '.#3rppp3#..',
          '.#3rppp3#..',
          '..#3rpp3#..',
          '..#3rpp3#..',
          '..#2rp33#..',
          '...#3333#..',
          '...#3333#..',
          '....#3333#.',
        ],
        [
          '...######..',
          '..#444334#.',
          '.#45333333#',
          '#43rrr3333#',
          '#33rppp333#',
          '#33rppp333#',
          '#23rppp333#',
          '#12333333#.',
          '.#122333#..',
          '..######...',
        ],
        [
          '...#####...',
          '..#44544#..',
          '.#4333334#.',
          '#43wwwww34#',
          '#3ww###ww3#',
          '#3ww#w#ww3#',
          '#3ww###ww3#',
          '#3ww###ww3#',
          '#33wwwww33#',
          '.233333332.',
        ],
        [
          '.....###...',
          '....#454#..',
          '...#4533#..',
          '..#433r33#.',
          '.#433rrr3#.',
          '#433rppp3#.',
          '#33rpppp3#.',
          '#33rpppp3#.',
          '#23333333#.',
          '.23333333#.',
        ],
      ][type];
      if (type === 1) stamp(ear, 14, 5, colors);
      else
        for (let side = 0; side < 2; side++) {
          const x = [5, 0, 7, 4, 6, 4][type];
          stamp(
            side ? ear.map((row) => [...row].reverse().join('')) : ear,
            side ? 39 - x - ear[0].length : x,
            [5, 0, 0, 6, 7, 4][type],
            colors,
          );
        }
      o(19, 21, 15, 12, ink);
      o(19, 21, 14, 11, dark);
      o(19, 20, 14, 10, mid);
      o(19, 19, 13, 9, base);
      o(18, 15, 10, 5, light);
      o(19, 18, 12, 6, base);
      r(12, 12, 4, 1, shine);
      r(10, 13, 2, 2, light);
      if (type === 0) {
        for (const x of [16, 20, 24]) r(x, 11, 2, x === 20 ? 5 : 3, mid);
        for (const y of [21, 24]) r(6, y, 4, 2, mid);
      }
      if (type === 1 || type === 5) {
        for (const x of [16, 26]) o(x, 23, 7, 7, cream);
        if (type === 5) for (const x of [16, 26]) o(x, 21, 5, 4, dark);
      }
      o(21, 26, 10, 5, shade);
      o(21, 25, 10, 5, cream);
      if (type === 4) {
        for (const x of [11, 27]) {
          o(x, 14, 6, 5, base);
          o(x, 14, 4, 4, cream);
        }
      }
      for (const x of [12, 29]) r(x - 1, 24, 3, 2, '#ff827c');
      if (type === 1) {
        o(21, 24, 4, 2, '#c9580b');
        o(21, 23, 4, 1, '#ffbd19');
      } else if (type !== 4) {
        r(20, 23, 3, 1, ink);
        r(21, 24, 1, 1, ink);
      }
      r(19, 26, 5, 1, ink);
      r(20, 27, 3, 1, ink);
    });
    const body = tile(31, 20, (r, o) => {
      o(14, 9, 10, 9, ink);
      o(14, 9, 9, 8, dark);
      o(14, 8, 8, 7, base);
      o(16, 10, 6, 5, shade);
      o(16, 9, 6, 4, cream);
      r(6, 2, 18, 4, ink);
      r(7, 2, 16, 3, '#34395d');
      r(15, 3, 4, 4, '#bb490e');
      r(15, 3, 4, 3, '#ffbd15');
      r(16, 3, 2, 1, cream);
      for (const x of [8, 21]) {
        o(x, 16, 6, 3, ink);
        o(x, 16, 5, 2, dark);
        o(x + 1, 15, 4, 1, mid);
        r(x, 14, 4, 1, light);
      }
    });
    const paw = tile(11, 11, (r, o) => {
      o(5, 5, 5, 5, ink);
      o(5, 5, 4, 4, dark);
      o(5, 4, 4, 3, mid);
      o(5, 4, 3, 3, base);
      r(3, 2, 4, 1, light);
      r(3, 3, 2, 1, shine);
    });
    const kit = { head, body, paw, type, base };
    cache.set(id, kit);
    return kit;
  }
  // The hands follow the catch and wind-up independently of the face and feet.
  function draw(ctx, id, x, y, size, dir, bob, pose, blink) {
    const { head, body, paw, type } = get(id);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale((dir * size) / 40, size / 40);
    ctx.drawImage(body, -15, 2);
    const reach = pose.reach || 0;
    ctx.drawImage(paw, 6 + 7 * reach, 4 - 7 * reach);
    ctx.translate(0, Math.round(bob * 1.5));
    ctx.drawImage(head, -19, -24);
    const eyeY = type === 4 ? -12 : -6;
    for (const ex of type === 4 ? [-9, 7] : [-5, 5]) {
      ctx.fillStyle = ink;
      if (blink) ctx.fillRect(ex, eyeY + 2, 4, 1);
      else {
        if (pose.scared) {
          ctx.fillStyle = '#fff';
          ctx.fillRect(ex - 1, eyeY - 1, 6, 7);
          ctx.fillStyle = ink;
        }
        ctx.fillRect(ex + 1, eyeY, 3, 5);
        ctx.fillStyle = '#fff';
        ctx.fillRect(ex + 2, eyeY, 1, 2);
      }
    }
    if (pose.scared) {
      ctx.fillStyle = ink;
      ctx.fillRect(0, 1, 5, 4);
      ctx.fillStyle = '#ff6868';
      ctx.fillRect(1, 3, 3, 2);
      ctx.fillStyle = '#61eeff';
      ctx.fillRect(-13, -8, 2, 5);
      ctx.fillRect(-14, -6, 4, 3);
    }
    ctx.drawImage(paw, -18 + 23 * reach, 3 + reach);
    ctx.restore();
  }
  function portrait(canvas, id) {
    canvas.width = canvas.height = 36;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    draw(ctx, id, 18, 22, 38, 1, 0, {}, false);
  }
  function makeBomb(hot) {
    return tile(49, 52, (r, o, stamp) => {
      const p = hot
        ? ['#540d25', '#95142f', '#df2a21', '#ff8151']
        : ['#121027', '#21203d', '#3a416b', '#869dd1'];
      o(22, 31, 20, 20, '#070619');
      o(22, 31, 19, 19, p[0]);
      o(22, 30, 18, 18, p[1]);
      o(20, 27, 16, 14, p[2]);
      o(24, 31, 15, 14, p[1]);
      o(24, 34, 16, 13, p[0]);
      r(23, 9, 10, 7, ink);
      r(24, 10, 8, 4, p[2]);
      r(25, 10, 2, 4, p[3]);
      stamp(
        [
          '........yyyyy',
          '.....yyywwwww',
          '...yywwwooo..',
          '..ywwwoo.....',
          '.ywoo........',
          '.ywo.........',
          'ywoo.........',
          'ywo..........',
          'ywo..........',
        ],
        27,
        2,
        { y: '#ffb52a', w: cream, o: '#bd5811' },
      );
      r(11, 18, 5, 2, p[3]);
      r(8, 20, 5, 2, p[3]);
      r(7, 22, 3, 3, p[3]);
      r(11, 19, 3, 2, '#ffffff');
      r(34, 41, 3, 2, '#ee5517');
      r(30, 43, 5, 2, '#ff9c23');
      r(25, 45, 6, 1, '#ff6f1f');
      stamp(
        [
          '.....yyyyyyyy.....',
          '...yyyywwwwyyyy...',
          '..yyywwwwwwwwyyy..',
          '.yywwwwwwwwwwwwyy.',
          '.ywwwwwwwwwwwwwwy.',
          'yywwwwwwwwwwwwwwyy',
          'yyw####wwww####wyy',
          'yy#####wwww#####yy',
          'yy#####wwww#####yy',
          'yy#####wwww#####yy',
          '.yy###ww##ww###yy.',
          '.yyyyww####wwyyyy.',
          '...yyyyyyyyyyyy...',
          '....yyoyyyyoyy....',
          '....yy#yyyy#yy....',
          '....oo#oooo#oo....',
        ],
        14,
        26,
        { y: '#ffbb21', w: hot ? '#fffce1' : '#ffee75', o: '#ff7021', '#': '#0d0819' },
      );
    });
  }
  const bomb = makeBomb(false),
    hotBomb = makeBomb(true);
  function emblem(canvas) {
    canvas.width = canvas.height = 52;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bomb, 1, 0);
    ctx.fillStyle = '#ff8922';
    ctx.fillRect(39, 1, 4, 10);
    ctx.fillRect(35, 4, 12, 4);
    ctx.fillStyle = '#fffa93';
    ctx.fillRect(39, 4, 4, 4);
  }
  return { draw, get, portrait, bomb, hotBomb, emblem };
})();
