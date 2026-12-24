// Pixel art is rasterized once per pose. Rows marked with a dot are transparent.
const DevilSprites = (() => {
  const palettes = [
    ['#8d330f', '#dc6611', '#ffbc1d', '#fff25d', '#fffcc6'],
    ['#183280', '#135ac4', '#109df6', '#52edff', '#d9ffff'],
    ['#135052', '#0c9475', '#22df92', '#81ffad', '#e0ffb8'],
    ['#771750', '#c82779', '#ff549d', '#ff96ca', '#ffeded'],
    ['#40207c', '#7135cc', '#ab67ff', '#de9dff', '#fff1ff'],
    ['#94232a', '#da3a1b', '#ff792e', '#ffb76a', '#fff5c3'],
    ['#374174', '#738bc1', '#b8d9ff', '#eaffff', '#ffffff'],
    ['#636019', '#83a51c', '#c6e726', '#eaff7f', '#ffffd5'],
  ];
  const ink = '#100c21';
  const art = {
    X: ink,
    k: '#28162f',
    b: '#5e2632',
    r: '#9c1631',
    R: '#de1a32',
    s: '#ff4231',
    t: '#ff8250',
    o: '#f5871d',
    y: '#ffd13b',
    w: '#fffac5',
    W: '#ffffff',
    m: '#412447',
    v: '#76406a',
    l: '#c57885',
    a: '#ae5631',
    n: '#f2aa66',
  };
  function sheet(width, height) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    return c;
  }
  function stamp(c, rows, x, y, colors = art, mirror = false) {
    const ctx = c.getContext('2d');
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] === '.') continue;
        ctx.fillStyle = colors[row[i]];
        ctx.fillRect(x + i, y + j, 1, 1);
        if (mirror) ctx.fillRect(x - 1 - i, y + j, 1, 1);
      }
    });
  }

  const wizard = [
    '............XXXXXX',
    '..........XX444332X',
    '.........X4543321XX',
    '........X44333X1X',
    '.......X443322X.X',
    '......X4433332X',
    '.....X443333322X',
    '.....X33kkkyykkX',
    '....XkkkbbbywybkX',
    '..XX4433333yy3332XX',
    '.X54444444443333221XX',
    'X44333333222222221111X',
    '.XX111XXXXXXXXXXXXXXX',
    '...X1XkkXXXXXXXXXX',
    '...X1XkXXwwXXXwwXX',
    '....X1XXXyyXXXyyXX',
    '....X21XXoyXXXoyXX',
    '...XX321XXXXXXXXX',
    '..X4422333333344XX',
    '.X3321X22yyy222X32X',
    '.X32XX233owo3321X2X',
    '..XXnX432bya2332XnX',
    '..XwaX4321X12332XaX',
    '...XX44321X133332X',
    '...X43332yXy23332X',
    '...X22yyyXXXyyy22X',
    '....XXXXX...XXXXX',
  ];
  function mage(kit, stride) {
    const c = sheet(22, 30);
    const colors = { ...art, ...Object.fromEntries(kit.map((color, i) => [i + 1, color])) };
    for (let i = 0; i < 2; i++) {
      const lift = (i === 0 ? stride : -stride) > 0 ? 2 : 0;
      stamp(c, ['XbbbX', 'XanbbX', 'XXXXXX'], 4 + i * 8 - stride, 27 - lift);
    }
    stamp(c, wizard, 0, 0, colors);
    return c;
  }
  const robes = palettes.map((kit) => [-1, 0, 1].map((stride) => mage(kit, stride)));
  // Half of the face, starting at its centre. The horns have a warm ivory rim.
  const head = [
    '..............XX',
    '.............XwX',
    '............XwnX',
    '...........XwwaX',
    '..........XwwnaX',
    '.........XwnnaX',
    'XXXXXX..XwwnabX',
    'tssssXXXXnnabX',
    'ssRRRssRXaabbX',
    'sRRRRRRssXbbX..XXX',
    'RRRRRRRRRsXXXssRX',
    'rRRRRRRRrrRXsRrX',
    'brRRRRrrrXXRrrX',
    'RrbrrrXXyXXrrX',
    'RrXXyywwyXrXX',
    'rXoywwwyoXrX',
    'rXoyyyooXrrX',
    'RrXXXXXXrrX',
    'RRrRssRRrXX',
    'ssRRrXXXXX',
    'XXXXXwwXrX',
    'wwXwXwXXrX',
    'XXXXXXXrX',
    'rrRRRrrX',
    'XrrrrbX',
    '.XXXXX',
  ];
  const plate = [
    'kkkkmmXXXXX',
    'kkkmmvvvmmX',
    'kkmmvmkkkmmX',
    'kkmvmmXrrkmmX',
    'kkkkXXRssRXmX',
    'vmmXyrRRrrXkX',
    'mmmXayrrrXX',
    'kkkXXbaXXX',
    'yyyyooaXX',
    'wwyabbbaX',
    'XXyoaaabX',
    'yyyaXXXX',
    'XyXkkmmX',
    'XkmmvmmX',
    'XXmvvkkX',
    '.XkkkrRX',
    '.XrrrRRX',
    '..XrrrX',
    '...XrrX',
    '....XX',
  ];
  const wing = [
    '......................XX',
    '...................XXXsX',
    '................XXXsRrX',
    '.............XXXssRrbX',
    '...........XXssRRrkXX',
    '.........XXsRRrrkkmX',
    '.......XXsRRrkkmmvkX',
    '.....XXsRRrkmmvvmXkX',
    '....XsRRrkkmvvmmX.kX',
    '...XsRrkmmvmmkkX..X',
    '..XsRrkmmmkXXkkX',
    '.XsRrkmmXXrrbXkX',
    'XsRrkmXXrRRrbXkX',
    'RRrkmXrRRRRrrbXkX',
    'RrkmXrRRrbrRRrXkX',
    'rrkXrRRrbXbrRRrXkX',
    'rkXrRRrbX.XbrRRrXX',
    'kXrRrrbX...XXbrRrX',
    'XrRrbXX......XXbrX',
    'rRrbX..........XXX',
    'rrbX',
    'rbX',
    'bX',
  ];
  const claw = [
    '...XXXXXXX',
    '..XwwyyoaX',
    '.XyooaaXX',
    '.XbXXrrRRXX',
    'XXrRssRssRsX',
    'XsrRRrRRrRRX',
    'XRRrrRRRrrrX',
    '.XrwXrwXrwX',
    '.XnwXnwXnwX',
    '..XwXXwXXwX',
    '...X..X..X',
  ];
  const mask = sheet(36, 26);
  stamp(mask, head, 18, 0, art, true);
  function demon(pose, charged, ink = art) {
    const c = sheet(70, 50);
    const mid = c.width / 2;
    wing.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        // Each wing pivots about the shoulder.
        const offset = Math.round(pose * i * 0.31);
        stamp(c, [row[i]], mid + 10 + i, 10 + j + offset, ink, false);
        stamp(c, [row[i]], mid - 11 - i, 10 + j + offset, ink, false);
      }
    });
    stamp(c, plate, mid, 23, ink, true);
    stamp(
      c,
      claw.map((row) => '.'.repeat(9) + row),
      mid,
      charged ? 18 : 25,
      ink,
      true,
    );
    stamp(c, head, mid, charged ? 4 : 2, ink, true);
    if (charged) stamp(c, ['XXXXXX', 'wXwXwwX', 'XXXXXwX', 'rrrXXX', 'srrrX'], mid, 24, ink, true);
    return c;
  }
  const boss = [false, true].map((charged) => [-1, -0.5, 0, 0.5, 1].map((pose) => demon(pose, charged)));
  // Singed: soot from hat to hem, only the eyes still shine.
  const char = [-1, 0, 1].map((stride) => mage(['#17131d', '#241e2b', '#393142', '#574b60', '#8d7f92'], stride));
  // His last form is the same body, burnt black and lit from inside.
  const abyss = {
    ...art,
    k: '#0b0614',
    b: '#1c0f38',
    r: '#2c1159',
    R: '#46208c',
    s: '#8d3df0',
    t: '#d98bff',
    o: '#c22bff',
    y: '#ff8df5',
    m: '#160b2b',
    v: '#3a2068',
    l: '#8a5fd0',
    a: '#7a3b9e',
    n: '#e7b8ff',
  };
  const titan = [false, true].map((charged) => [-1, -0.5, 0, 0.5, 1].map((pose) => demon(pose, charged, abyss)));
  const skull = sheet(15, 15);
  stamp(
    skull,
    [
      'wwwXX',
      'wwwwwXX',
      'wwwwwwX',
      'wwwwwwnX',
      'wwXXXwnX',
      'wXXsXXnX',
      'wXXssXnX',
      'wwXXXwnX',
      'XwwwwnX',
      'XXwwnnX',
      'wwwnXX',
      'XwXwX',
      'wnwnX',
      'XXXX',
    ],
    8,
    1,
    { ...art, s: '#d95bff', n: '#c9a8d8' },
    true,
  );
  function lostHat(id) {
    const c = sheet(22, 13);
    const kit = palettes[id % palettes.length];
    stamp(c, wizard.slice(0, 13), 0, 0, { ...art, ...Object.fromEntries(kit.map((color, i) => [i + 1, color])) });
    return c;
  }
  const hats = palettes.map((_, i) => lostHat(i));
  // A square of boiling lava, tiled over every hole in the floor.
  const lava = sheet(64, 64);
  {
    const g = lava.getContext('2d');
    const wave = (x, y, a, b, p) => Math.sin(((x * a + y * b) * Math.PI) / 32 + p);
    for (let y = 0; y < 64; y++)
      for (let x = 0; x < 64; x++) {
        const v = wave(x, y, 1, 2, 0) + wave(x, y, -2, 1, 1.7) + wave(x, y, 3, -1, 4) * 0.7 + wave(x, y, 2, 3, wave(x, y, 1, -2, 0) * 1.5) * 0.8;
        const heat = Math.abs(v);
        g.fillStyle = heat < 0.07 ? '#ffe58a' : heat < 0.2 ? '#ffae28' : heat < 0.46 ? '#f8661a' : heat < 1.15 ? '#c8340f' : '#8f1c12';
        g.fillRect(x, y, 1, 1);
      }
  }
  function portrait(c, id) {
    const sprite = id < 0 ? mask : robes[id % robes.length][1];
    c.width = sprite.width;
    c.height = sprite.height;
    c.getContext('2d').drawImage(sprite, 0, 0);
  }
  return { boss, titan, robes, char, skull, hats, lava, portrait, palettes };
})();
