// All art is drawn on an integer pixel grid. The arena and roster share the same poses.
const actors = (() => {
  const cache = new Map();
  const ink = '#0c081e';
  const colors = [
    '#47dcff',
    '#ff697f',
    '#ffce45',
    '#c291ff',
    '#50f4b4',
    '#ff9852',
    '#f983da',
    '#76a2ff',
    '#b8ee55',
    '#ffe791',
    '#ff886e',
    '#5af1ef',
  ];
  const hair = [
    '#59303b',
    '#842e4a',
    '#352339',
    '#5f387e',
    '#19284c',
    '#ad462a',
    '#52263e',
    '#283054',
    '#65363a',
    '#873543',
    '#411f3c',
    '#2d4860',
  ];
  const skins = ['#ffbf88', '#ffcea3', '#e79768', '#ffd3ae', '#ffbc86', '#ffca98'];

  function sheet(w, h = w) {
    const image = document.createElement('canvas');
    image.width = w;
    image.height = h;
    return image;
  }

  // Facial features share a small pixel alphabet. Transparent cells preserve the hair and skin.
  const palette = {
    '#': ink,
    w: '#fffdf4',
    r: '#ff3455',
    p: '#ff89a3',
    b: '#ff806f',
    a: '#70eaff',
    d: '#219eee',
    y: '#fff55c',
    g: '#c2ff58',
    m: '#721534',
  };
  const eyes = {
    dot: ['.###.', '.#w#.', '.###.', '.###.'],
    wink: ['##...', '.###.', '.####', '##...'],
    happy: ['.###.', '##.##', '#...#'],
    shut: ['.....', '#####', '#####'],
    startled: ['.####.', '#wwww#', '#w##w#', '#w##w#', '#wwww#', '.####.'],
    squeeze: ['##...', '.###.', '...##', '.###.', '##...'],
    dizzy: ['##.##', '#####', '.###.', '#####', '##.##'],
    hungry: ['.####.', '#wwww#', '#wwrr#', '#wwr##', '.####.'],
    wild: ['.#####.', '#wwwww#', '#wrrrw#', '#wr#rw#', '#wrrrw#', '#wwwww#', '.#####.'],
    heart: ['.rr.rr.', 'rrrprrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
  };
  const mouths = {
    grin: ['########', '#wwwwww#', '.######.'],
    laugh: ['#######', '#wwwww#', '#mmmmm#', '.#ppp#.', '..###..'],
    smirk: ['....##', '##.##.', '.###..'],
    gasp: ['.###.', '#mmm#', '#mmp#', '.###.'],
    tongue: ['#######', '#mmmmm#', '##rrr##', '.#rpr#.', '..###..'],
    scream: [
      '..#####..',
      '.#######.',
      '##wwwww##',
      '#mmmmmmm#',
      '#mmmmmmm#',
      '#mmpppmm#',
      '.#prrrp#.',
      '..#####..',
    ],
    teeth: ['##########', '#wwwwwwww#', '#w#ww#ww##', '##########'],
    chomp: [
      '############',
      '#ww#wwww#ww#',
      '#w########w#',
      '#mmmmmmmmmm#',
      '#mmmmmmmmmm#',
      '#mmprrrrpmm#',
      '#wwrrrrrrww#',
      '.##########.',
    ],
    drool: ['#########', '#ww###ww#', '#w##mm###', '.##rrr##.', '..#rpr#..', '..#rrr#..', '...###...'],
  };

  function expression(e, playing, finished, time) {
    if (e.isZombie) {
      if (e.down || e.rest > 24) return 'dizzy';
      if (e.biting || e.state === 'grab') return 'bite';
      if (e.state === 'outside') return 'hungry';
      if (e.rest) return 'chew';
      if (e.charge > 14) return 'hungry';
      if (e.charge) return 'bite';
      return 'zombie';
    }
    if (finished) return 'victory';
    if (e.lying) return 'dizzy';
    if (e.state === 'held' || e.reach) return 'panic';
    if (e.poison) return 'sick';
    if (e.push === true || e.swing || e.state === 'help' || e.guard) return 'grit';
    if (e.state === 'shoved') return 'panic';
    if (playing && e.tired) return 'tired';
    if (playing && e.running) return 'panic';
    if (time && (time + e.index * 1.17) % 3.8 < 0.16) return 'blink';
    return 'idle';
  }

  function drawFace(rect, zombie, style, mood, frame) {
    function stamp(rows, x, y, mirror = false) {
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          const color = palette[row[i]];
          if (color) rect(x + (mirror ? row.length - 1 - i : i), y + j, 1, 1, color);
        }
      });
    }
    function pair(shape, y = 13, right = shape) {
      stamp(eyes[shape], 15 - Math.floor(eyes[shape][0].length / 2), y);
      stamp(eyes[right], 23 - Math.floor(eyes[right][0].length / 2), y, right === 'squeeze');
    }
    function mouth(shape, y = 17) {
      stamp(mouths[shape], 19 - Math.floor(mouths[shape][0].length / 2), y);
    }
    function sweat(y) {
      stamp(['..a..', '.awa.', '.awa.', 'awaaa', 'daaad', '.ddd.'], 3, y);
    }
    if (mood === 'dizzy') {
      pair('dizzy', 11);
      mouth('tongue');
    } else if (zombie) {
      if (mood === 'hungry') {
        pair('heart', 10);
        mouth('teeth');
      } else if (mood === 'bite') {
        pair('wild', 10);
        mouth('chomp');
      } else if (mood === 'chew') {
        pair('happy', 12);
        mouth('grin');
        stamp(['gg.', 'ggg', '.ga', '..g'], 22, 19);
      } else {
        // Uneven eye sockets, wonky teeth and a hanging tongue.
        stamp(eyes[style === 0 ? 'wild' : 'hungry'], 11, 10);
        stamp(eyes[style === 1 ? 'wild' : 'hungry'], 21, style === 2 ? 12 : 11, style === 2);
        mouth(style === 1 ? 'drool' : style === 2 ? 'teeth' : 'tongue', 18);
        if (style !== 1) stamp(['aa', 'da', '.d', '.a'], 15, 20);
      }
    } else {
      rect(12, 17, 4, 2, palette.b);
      rect(23, 17, 3, 2, palette.b);
      if (mood === 'victory') {
        pair('happy');
        mouth('laugh');
        for (const x of [12, 24]) stamp(['aa', 'da', 'dd', '.a'], x, 16);
        for (const x of [2, 29]) stamp(['..y..', '.yyy.', 'yywyy', '.yyy.', '..y..'], x, 7);
      } else if (mood === 'panic') {
        if (style % 3 === 1) {
          pair('squeeze', 12);
          for (const x of [12, 24]) stamp(['aaa', 'dwa', 'daa', 'dda', '.da', '..a'], x, 17);
          mouth('scream');
        } else {
          pair('startled', 11);
          mouth(style % 3 === 2 ? 'teeth' : 'scream');
        }
        sweat(6 + (frame % 4));
        stamp(['.aa', 'ad.'], 1, 14);
      } else if (mood === 'sick') {
        pair(style % 2 ? 'dizzy' : 'squeeze', 11);
        mouth(style % 3 ? 'drool' : 'tongue');
        stamp(['.g.', 'ggg', '.g.'], 4, 6 + (frame % 4));
        stamp(['gg', 'gg'], 29, 9 - (frame % 4));
      } else if (mood === 'grit') {
        pair('dot');
        stamp(['##...', '.####'], 12, 11);
        stamp(['...##', '####.'], 22, 11);
        mouth('teeth');
        sweat(8 + (frame % 4));
      } else if (mood === 'tired') {
        pair('squeeze', 12);
        mouth('drool');
        sweat(10 + (frame % 4));
      } else {
        if (mood === 'blink') pair('shut');
        else if (style === 0) {
          stamp(['###############', '.##w#######w###', '.#w####.##w####', '..####...#####.'], 12, 13);
        } else if (style === 1) pair('wink', 13, 'dot');
        else if (style === 2) {
          pair('startled', 12);
          sweat(7);
        } else if (style === 3) pair('happy');
        else if (style === 4) {
          pair('dot');
          stamp(['##...', '.####'], 12, 12);
          stamp(['...##', '####.'], 22, 12);
        } else pair('squeeze', 12);
        mouth(
          ['grin', 'tongue', 'gasp', 'laugh', 'smirk', 'grin'][style],
          style === 2 || style === 4 ? 18 : 17,
        );
      }
    }
  }

  function pose(index, zombie = false, frame = 0, mood = 'idle') {
    const attack = mood === 'bite' || mood === 'chew';
    // Whoever was one of us keeps the hair and the clothes, so old friends can be told apart.
    const friend = zombie === 'friend';
    const id = index % (zombie && !friend ? 3 : colors.length);
    const key = [id, zombie, frame, mood].join('/');
    if (cache.has(key)) return cache.get(key);
    const image = sheet(36);
    const c = image.getContext('2d');
    const rect = (x, y, w, h, color) => {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    };
    const box = (x, y, w, h, color) => {
      rect(x - 1, y - 1, w + 2, h + 2, ink);
      rect(x, y, w, h, color);
    };
    const step = [0, 2, 4, 2, 0, -2, -4, -2][frame];
    const lift = Math.abs(step) === 4 ? 1 : 0;
    const shirt = zombie && !friend ? ['#923749', '#68499e', '#497099'][id] : colors[id];
    const skin = zombie ? ['#a1ec6c', '#76d998', '#c0dd60'][id % 3] : mood === 'sick' ? '#cfdc86' : skins[id % 6];
    const dark = zombie && !friend ? '#35724a' : hair[id];
    const shade = '#230f3d55';
    const light = '#fff8d462';
    const style = id % 6;

    for (const side of [-1, 1]) {
      const x = 16 + side * (step + 3);
      const y = step * side < 0 ? 29 : 32;
      box(x, 26 - lift, 4, y - 25 + lift, '#373660');
      box(x, y, 6, 2, zombie ? '#503457' : '#fcf4ee');
      rect(x, y - 1, 4, 2, zombie ? dark : shirt);
    }
    c.translate(attack ? 3 : 0, -lift);
    if ((!zombie || friend) && [1, 3].includes(style)) {
      box(5, 10, 7, 12, dark);
      rect(4, 15, 3, 4, dark);
      rect(7, 12, 1, 7, light);
    }
    box(12, 19, 11, 9, shirt);
    rect(12, 21, 3, 7, shade);
    rect(17, 22, 4, 5, '#f6efff');
    rect(16, 21, 1, 7, ink);
    rect(21, 21, 1, 7, ink);
    rect(12, 26, 11, 2, shade);
    for (const side of [1, -1]) {
      if (zombie) {
        const y = 22 + side * (attack ? 2 : 1);
        const x = side === 1 ? 21 : 11;
        box(x, y, 8, 3, shirt);
        box(x + 6, y - 1, 5, 3, skin);
        rect(x + 6, y + 1, 4, 1, shade);
        rect(x + 10, y + 2, 1, 1, skin);
      } else if (mood === 'panic' || mood === 'victory' || mood === 'grit') {
        const x = side > 0 ? 25 : 6;
        const y = 18 + (mood === 'victory' ? -2 : mood === 'grit' ? 1 : (side * step) / 2);
        box(x - side * 2, 21, 6, 4, shirt);
        box(x, y, 4, 23 - y, shirt);
        box(x, y - 2, 4, 4, skin);
      } else {
        const x = 16 + side * (6 + step);
        const y = 24 - Math.abs(step) / 2;
        box(x, 21, 4, 5, shirt);
        rect(x, 22, 1, 4, shade);
        box(x + 1, y, 3, 3, skin);
      }
    }
    // Stepped jaw, ears and cheek shading.
    box(9, 7, 17, 12, skin);
    box(11, 10, 14, 11, skin);
    rect(10, 10, 16, 8, skin);
    rect(10, 15, 2, 4, shade);
    rect(11, 19, 3, 2, shade);
    rect(13, 20, 11, 1, shade);
    box(7, 14, 3, 4, skin);
    rect(9, 14, 2, 3, skin);
    if (zombie && !friend) {
      box(10, 5, 14, 4, skin);
      rect(11, 7, 14, 4, skin);
      rect(10, 8, 2, 6, dark);
      rect(12, 6, 3, 2, light);
      rect(17, 4, 6, 4, '#a33960');
      rect(18, 4, 4, 2, '#ff7a89');
      rect(21, 6, 3, 1, '#ff9889');
      rect(16, 8, 4, 1, dark);
      if (id === 1) {
        box(10, 4, 11, 2, '#805bad');
        rect(8, 6, 4, 3, '#805bad');
      }
      if (id === 2) {
        box(8, 8, 18, 2, '#d9d8bb');
        rect(18, 8, 3, 2, '#b13f43');
      }
    } else {
      box(8, 7, 18, 5, dark);
      box(11, 5, 12, 4, dark);
      rect(10, 7, 15, 4, dark);
      rect(8, 9, 5, 6, dark);
      rect(13, 11, 3, 2, dark);
      rect(19, 11, 2, 2, dark);
      rect(11, 7, 6, 1, light);
      rect(9, 8, 3, 1, light);
      if (style === 0) {
        box(12, 3, 10, 3, shirt);
        rect(10, 5, 15, 4, shirt);
        box(15, 8, 14, 2, shirt);
        rect(13, 4, 6, 1, '#ecffff');
        rect(9, 7, 5, 3, shade);
        rect(20, 5, 3, 2, 'white');
      } else if (style === 1) {
        box(5, 6, 5, 5, dark);
        box(8, 7, 3, 4, shirt);
        rect(14, 5, 6, 2, '#ed6674');
        rect(12, 7, 4, 1, '#ffae91');
      } else if (style === 2) {
        box(9, 4, 16, 5, shirt);
        rect(13, 3, 9, 3, shirt);
        box(8, 8, 19, 3, shirt);
        rect(9, 10, 17, 1, shade);
        rect(11, 5, 6, 1, '#fff5bb');
        rect(21, 8, 3, 3, '#fffcdb');
      } else if (style === 3) {
        box(8, 3, 6, 4, dark);
        box(21, 3, 5, 4, dark);
        rect(10, 6, 15, 3, shirt);
        rect(14, 7, 6, 1, light);
      } else if (style === 4) {
        rect(11, 4, 4, 4, dark);
        rect(18, 3, 3, 4, dark);
        rect(8, 10, 19, 2, shirt);
        rect(4, 11, 5, 2, shirt);
        rect(2, 13, 4, 2, shirt);
      } else {
        box(10, 3, 5, 3, dark);
        rect(9, 6, 15, 3, dark);
        rect(11, 6, 8, 1, light);
        box(6, 11, 4, 6, shirt);
        rect(7, 12, 2, 4, '#fff1cc');
        rect(23, 8, 4, 3, dark);
      }
    }
    if (friend) {
      rect(18, 6, 5, 3, '#a33960');
      rect(19, 6, 3, 1, '#ff7a89');
      rect(12, 24, 5, 3, '#35724a');
    }
    drawFace(rect, zombie, friend ? style % 3 : style, mood, frame);
    cache.set(key, image);
    return image;
  }

  function portrait(index, zombie = false, mood = 'idle') {
    const canvas = sheet(24);
    canvas.getContext('2d').drawImage(pose(index, zombie, 0, mood), -5, -1);
    canvas.setAttribute('aria-hidden', 'true');
    return canvas;
  }
  // Things people fight over, and with.
  function prop(rows, inks) {
    const image = sheet(Math.max(...rows.map((row) => row.length)), rows.length);
    const c = image.getContext('2d');
    rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (!inks[ch]) return;
        c.fillStyle = inks[ch];
        c.fillRect(x, y, 1, 1);
      }),
    );
    return image;
  }
  const inks = {
    '#': ink,
    c: '#d59a55',
    C: '#ffca82',
    g: '#38e8a0',
    G: '#a8ffd8',
    w: '#ffffff',
    s: '#8fa2c8',
    S: '#e3edff',
    b: '#8a5634',
    k: '#5c6bc0',
    r: '#ff4263',
  };
  const vial = prop(
    ['...###...', '..#cC#...', '..#cc#...', '.##..##..', '.#w...#..', '#wGgggg#.', '#wGgggg#.', '#Gggwgg#.', '#Gwwwgg#.', '#GgwggG#.', '#gggggg#.', '.######..'],
    { ...inks, '.': null },
  );
  const shovel = prop(
    ['..####..', '.#bbbb#.', '..#bb#..', '..#bb#..', '..#bb#..', '..#bb#..', '..#bb#..', '..#bb#..', '..#bb#..', '..#bb#..', '.######.', '#SSssss#', '#Ssssss#', '#Ssssss#', '#Ssssss#', '#Ssssss#', '.#ssss#.', '..####..'],
    inks,
  );
  const hand = prop(
    ['..#.#.#..', '.#g#g#g#.', '.#g#g#g##', '.#ggggg#g#'.slice(0, 9), '.#ggggg##', '..#gggg#.', '..#ggg#..', '..#ggg#..', '..#ggg#..'],
    { ...inks, g: '#8fe070' },
  );
  return { pose, portrait, colors, sheet, expression, vial, shovel, hand };
})();
