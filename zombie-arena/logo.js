// Draw the marquee once at low resolution so the bevels and drips stay pixel sharp.
function paintTitle(canvas) {
  const font = {
    Z: [
      '111111111',
      '111111111',
      '111111111',
      '000011110',
      '000111100',
      '001111000',
      '011110000',
      '111100000',
      '111111111',
      '111111111',
      '111111111',
    ],
    O: [
      '011111110',
      '111111111',
      '111111111',
      '111000111',
      '111000111',
      '111000111',
      '111000111',
      '111000111',
      '111111111',
      '111111111',
      '011111110',
    ],
    M: [
      '11100000111',
      '11110001111',
      '11111011111',
      '11111111111',
      '11111111111',
      '11101110111',
      '11100100111',
      '11100000111',
      '11100000111',
      '11100000111',
      '11100000111',
    ],
    B: [
      '111111110',
      '111111111',
      '111000111',
      '111000111',
      '111111110',
      '111111110',
      '111111111',
      '111000111',
      '111000111',
      '111111111',
      '111111110',
    ],
    I: Array(11).fill('1111'),
    E: [
      '11111111',
      '11111111',
      '11111111',
      '11100000',
      '11111110',
      '11111110',
      '11111110',
      '11100000',
      '11111111',
      '11111111',
      '11111111',
    ],
    A: [
      '001111100',
      '011111110',
      '111111111',
      '111000111',
      '111000111',
      '111111111',
      '111111111',
      '111111111',
      '111000111',
      '111000111',
      '111000111',
    ],
    R: [
      '111111110',
      '111111111',
      '111111111',
      '111000111',
      '111000111',
      '111111110',
      '111111100',
      '111011110',
      '111001111',
      '111000111',
      '111000111',
    ],
    N: [
      '111000111',
      '111100111',
      '111100111',
      '111110111',
      '111111111',
      '111111111',
      '111011111',
      '111011111',
      '111001111',
      '111000111',
      '111000111',
    ],
  };
  canvas.width = 136;
  canvas.height = 60;
  const c = canvas.getContext('2d');
  const ink = '#100923';
  function word(str, top, palette) {
    const width = [...str].reduce((w, l) => w + font[l][0].length + 1, -1) * 2;
    let left = (136 - width) / 2;
    const pixels = new Set();
    for (const letter of str) {
      font[letter].forEach((line, y) => {
        for (let x = 0; x < line.length; x++) {
          if (line[x] === '0') continue;
          const p = left + x * 2 + y * 272;
          for (const d of [0, 1, 136, 137]) pixels.add(p + d);
        }
      });
      left += (font[letter][0].length + 1) * 2;
    }
    if (str === 'ZOMBIE') {
      for (const [x, length] of [
        [18, 4],
        [31, 2],
        [44, 4],
        [46, 1],
        [90, 1],
        [99, 2],
        [113, 3],
        [118, 6],
      ]) {
        for (let i = 0; i < length; i++) pixels.add(x + (22 + i) * 136);
      }
    }
    for (const [pad, depth, color] of [
      [3, 3, ink],
      [2, 2, ink],
      [1, 3, palette[5]],
      [1, 1, palette[4]],
    ]) {
      c.fillStyle = color;
      for (const p of pixels)
        c.fillRect((p % 136) - pad, top + Math.floor(p / 136) - pad, 1 + 2 * pad, 1 + 2 * pad + depth);
    }
    for (const p of pixels) {
      const y = Math.floor(p / 136);
      let band = y < 5 ? 1 : y < 11 ? 2 : 3;
      if (!pixels.has(p - 136)) band = 0;
      else if (!pixels.has(p + 136) || !pixels.has(p + 1)) band = 4;
      else if (p % 87 === 13 || p % 193 === 6) band++;
      c.fillStyle = palette[band];
      c.fillRect(p % 136, top + y, 1, 1);
    }
  }
  word('ZOMBIE', 4, ['#f4ffba', '#d5ff69', '#aeff36', '#81ec26', '#42af21', '#1a672c']);
  word('ARENA', 30, ['#fff', '#fffde0', '#fff4c0', '#ffcd77', '#ff8750', '#a73640']);
  // Small flecks around the title.
  for (const [x, y, s] of [
    [6, 5, 2],
    [10, 14, 1],
    [3, 18, 1],
    [5, 23, 3],
    [11, 29, 1],
    [131, 8, 2],
    [129, 14, 1],
    [132, 24, 2],
    [125, 27, 1],
  ]) {
    c.fillStyle = ink;
    c.fillRect(x - 1, y - 1, s + 2, s + 2);
    c.fillStyle = '#adff37';
    c.fillRect(x, y, s, s);
  }
}
