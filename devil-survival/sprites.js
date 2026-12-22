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
  function demon(pose, charged) {
    const c = sheet(70, 50);
    const mid = c.width / 2;
    wing.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        // Each wing pivots about the shoulder.
        const offset = Math.round(pose * i * 0.31);
        stamp(c, [row[i]], mid + 10 + i, 10 + j + offset, art, false);
        stamp(c, [row[i]], mid - 11 - i, 10 + j + offset, art, false);
      }
    });
    stamp(c, plate, mid, 23, art, true);
    stamp(
      c,
      claw.map((row) => '.'.repeat(9) + row),
      mid,
      charged ? 18 : 25,
      art,
      true,
    );
    stamp(c, head, mid, charged ? 4 : 2, art, true);
    if (charged) stamp(c, ['XXXXXX', 'wXwXwwX', 'XXXXXwX', 'rrrXXX', 'srrrX'], mid, 24, art, true);
    return c;
  }
  const boss = [false, true].map((charged) => [-1, -0.5, 0, 0.5, 1].map((pose) => demon(pose, charged)));
  function portrait(c, id) {
    const sprite = id < 0 ? mask : robes[id % robes.length][1];
    c.width = sprite.width;
    c.height = sprite.height;
    c.getContext('2d').drawImage(sprite, 0, 0);
  }
  return { boss, robes, portrait, palettes };
})();
