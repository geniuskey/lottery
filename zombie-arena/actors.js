// Cache pixel poses at native resolution. Facing and recoil are applied at draw time.
const actors = (() => {
  const cache = new Map();
  const jackets = ['#39dfff', '#ff9a35', '#a590ff', '#ffd834', '#ff628c', '#27e4a4'];
  const hair = ['#503642', '#69351d', '#161632', '#ad4a32', '#52265a', '#332438'];
  const skins = ['#ffca95', '#ffdca7', '#bd7858'];
  const ink = '#100f25';

  function pose(id, zombie, frame, attack) {
    const key = [id, zombie, frame, attack].join('/');
    if (cache.has(key)) return cache.get(key);
    const image = document.createElement('canvas');
    image.width = image.height = 28;
    const c = image.getContext('2d');
    const rect = (x, y, w, h, color) => {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    };
    const block = (x, y, w, h, color) => {
      rect(x - 1, y - 1, w + 2, h + 2, ink);
      rect(x, y, w, h, color);
    };
    const stride = [0, 2, 4, 2, 0, -2, -4, -2][frame];
    const lift = Math.abs(stride) > 2 ? 1 : 0;
    const skin = zombie ? ['#91e65a', '#70dfaf', '#b1d149'][id % 3] : skins[id % 3];
    const shirt = zombie ? ['#963043', '#683598', '#246180'][id % 3] : jackets[id];
    const dark = zombie ? '#35583c' : hair[id];
    const lean = attack ? 3 : zombie ? 1 : 0;
    for (const side of [-1, 1]) {
      const x = 12 + stride * side;
      const raised = stride * side < 0 ? 2 : 0;
      block(x, 18 - lift, 3, 6 - raised, '#35446a');
      block(x, 23 - raised, 5, 2, zombie ? dark : '#f3fcff');
    }
    c.translate(lean, -lift);
    block(9, 13, 9, 7, shirt);
    rect(9, 14, 2, 6, '#0004');
    rect(15, 13, 1, 7, '#fffd');
    if (!zombie) block(6, 13, 3, 5, '#475084');
    for (const side of [1, -1]) {
      if (zombie) {
        const y = 15 + side * (attack ? 2 : 1);
        block(12 + side * 2, y, attack ? 9 : 7, 2, shirt);
        block((attack ? 21 : 19) + side * 2, y - 1, 2, 3, skin);
      } else {
        const x = 11 + stride * side + side * 2;
        block(x, 15, 3, 3, shirt);
        block(x + 1, 18 - Math.floor(Math.abs(stride) / 2), 2, 2, skin);
      }
    }
    // Hair, ears, face, highlights, eyes and expression.
    block(8, 5, 12, 8, skin);
    rect(8, 6, 2, 6, '#0003');
    rect(7, 9, 2, 2, skin);
    rect(8, 4, 12, 3, dark);
    rect(9, 3, 9, 2, dark);
    rect(8, 6, 3, 3, dark);
    rect(12, 6, 2, 2, dark);
    rect(10, 4, 5, 1, '#ffffff45');
    if (zombie) {
      rect(14, 3, 4, 3, '#ee6e86');
      rect(13, 5, 3, 2, skin);
      rect(11, 9, 4, 2, ink);
      rect(17, 9, 3, 2, ink);
      rect(12, 9, 2, 1, '#ff3b36');
      rect(18, 9, 2, 1, '#ff3b36');
      rect(14, 12, 5, attack ? 3 : 2, '#430f20');
      rect(15, 12, 1, 1, 'white');
      rect(18, 12, 1, 1, 'white');
    } else {
      rect(12, 9, 2, 2, ink);
      rect(18, 9, 2, 2, ink);
      rect(15, 12, 2, 1, ink);
      rect(8, 6, 13, 1, shirt);
      if (id % 2) rect(6, 4, 4, 3, dark);
    }
    cache.set(key, image);
    return image;
  }

  function draw(c, e, t, size, zombie = e.isZombie) {
    const attack = zombie && e.eatingTimer > 0;
    const fast = zombie ? e.hasTarget : e.isRunning;
    const id = zombie ? e.zombieImageIndex || 0 : e.index % 6;
    const frame = Math.floor(t * (fast ? 18 : 8) + e.index) % 8;
    const facing = Math.cos(e.angle) < 0 ? -1 : 1;
    c.save();
    c.imageSmoothingEnabled = false;
    if (attack) {
      const lunge = Math.sin((Math.PI * e.eatingTimer) / 30) * size * 0.24;
      c.translate(Math.cos(e.angle) * lunge, Math.sin(e.angle) * lunge);
    }
    c.scale(facing, 1);
    if (fast) c.rotate(0.1);
    c.drawImage(pose(id, zombie, frame, attack), -size / 2, -size / 2, size, size);
    c.restore();
  }
  return { draw };
})();
