// Cached artwork is drawn in local sprite coordinates, independent of the viewport.
const Arena = (() => {
  const sprites = new Map(),
    tau = 2 * Math.PI;

  function sprite(key, w, h, paint) {
    if (sprites.has(key)) return sprites.get(key);
    const canvas = document.createElement('canvas');
    canvas.width = w * 2;
    canvas.height = h * 2;
    const x = canvas.getContext('2d');
    x.scale(2, 2);
    paint(x);
    sprites.set(key, canvas);
    return canvas;
  }
  function gradient(x, x1, y1, x2, y2, ...colors) {
    const fill = x.createLinearGradient(x1, y1, x2, y2);
    colors.forEach((c, i) => fill.addColorStop(i / (colors.length - 1), c));
    return fill;
  }
  function shape(x, path, fill, stroke, width = 1) {
    const p = new Path2D(path);
    x.fillStyle = fill;
    x.fill(p);
    if (stroke) {
      x.strokeStyle = stroke;
      x.lineWidth = width;
      x.stroke(p);
    }
  }
  // Four hulls, seen from above with the nose to the right. The pilot sits at the centre.
  function rocket(color, hull = 0) {
    return sprite(color + (hull || ''), 140, 80, (x) => {
      const ink = '#111733',
        metal = gradient(x, 0, 14, 0, 66, '#cfdcf5', '#fff', '#eef5ff', '#a9bbdb', '#56669a'),
        paint = gradient(x, 0, 12, 0, 68, '#fff', color, color, '#31396e'),
        dark = gradient(x, 0, 28, 0, 52, '#bcc6ef', '#374368', '#7486b1', '#232d52');
      x.lineJoin = 'round';
      const both = (draw) => {
        for (const flip of [false, true]) {
          x.save();
          if (flip) {
            x.translate(0, 80);
            x.scale(1, -1);
          }
          draw();
          x.restore();
        }
      };
      if (hull === 1) {
        // A saucer with two pods.
        both(() => {
          shape(x, 'M22 6H66Q80 8 84 15Q80 22 66 24H22Q14 15 22 6Z', paint, ink, 2.4);
          shape(x, 'M12 8H24V22H12Z', dark, ink, 2);
          shape(x, 'M30 9H62Q70 10 74 13H30Z', '#ffffffa0');
        });
        shape(x, 'M20 40Q24 12 74 11Q128 14 134 40Q128 66 74 69Q24 68 20 40Z', metal, ink, 2.6);
        shape(x, 'M96 15Q130 20 134 40Q130 60 96 65Q112 40 96 15Z', paint, ink, 1.6);
        for (const [u, v] of [[36, 26], [36, 54], [50, 18], [50, 62], [108, 28], [108, 52]]) {
          x.beginPath();
          x.arc(u, v, 3.4, 0, tau);
          x.fillStyle = '#ffe28c';
          x.fill();
          x.stroke();
        }
      } else if (hull === 2) {
        // A shark, teeth included.
        both(() => {
          shape(x, 'M64 22 34 0Q30 12 40 28Z', paint, ink, 2.4);
          shape(x, 'M26 32 4 12Q6 28 18 40Z', paint, ink, 2.2);
        });
        shape(x, 'M14 40Q30 17 74 13Q118 18 138 40Q118 62 74 67Q30 63 14 40Z', paint, ink, 2.6);
        shape(x, 'M100 22Q124 28 137 40Q124 52 100 58Q112 40 100 22Z', '#f4f8ff', ink, 1.8);
        shape(x, 'M107 28 112 33 114 28 119 35 121 32 125 40 121 48 119 45 114 52 112 47 107 52Q113 40 107 28Z', '#c9314d', ink, 1.3);
        both(() => {
          x.beginPath();
          x.arc(100, 21, 5, 0, tau);
          x.fillStyle = '#fff';
          x.fill();
          x.stroke();
          x.beginPath();
          x.arc(101.5, 21, 2.2, 0, tau);
          x.fillStyle = ink;
          x.fill();
          shape(x, 'M44 20 50 27M37 23 43 30', '#0000', ink, 2);
        });
      } else if (hull === 3) {
        // A hot rod with side boosters.
        both(() => {
          shape(x, 'M14 2H58L68 9 58 17H14Z', metal, ink, 2.4);
          shape(x, 'M58 2 68 9 58 17Z', '#ff5a4a', ink, 2);
          shape(x, 'M40 16H52V26H40Z', dark, ink, 2);
          shape(x, 'M104 14 118 8 122 26H106Z', color, ink, 2);
        });
        shape(x, 'M16 20H100Q126 24 134 40Q126 56 100 60H16Z', paint, ink, 2.6);
        shape(x, 'M18 34H132V46H18Z', '#ffffffd8');
        shape(x, 'M18 38H134V42H18Z', color);
        shape(x, 'M112 26Q128 31 134 40Q128 49 112 54Q120 40 112 26Z', '#ffd84f', ink, 1.8);
      } else {
        both(() => {
          shape(x, 'M46 30 14 2Q36 -1 50 8L86 24Z', paint, ink, 2.4);
          shape(x, 'M24 6 44 11 64 21 42 16Z', '#ffffffa0');
          shape(x, 'M30 31 9 27 6 35 30 37Z', '#5b73a3', ink, 2);
        });
        shape(x, 'M20 27Q74 -4 136 40Q74 84 20 53Z', metal, ink, 2.6);
        shape(x, 'M22 27Q31 20 42 16V64Q31 60 22 53Z', paint, ink, 1.4);
        shape(x, 'M104 21Q124 29 135 40Q124 51 104 59Q118 40 104 21Z', paint, ink, 1.6);
      }
      shape(x, 'M10 30H20V50H10Z', dark, ink, 2);
      // The hatch.
      x.beginPath();
      x.arc(70, 40, 22, 0, tau);
      x.fillStyle = '#17204a';
      x.fill();
      x.lineWidth = 3;
      x.strokeStyle = ink;
      x.stroke();
      x.shadowBlur = 10;
      x.shadowColor = color;
      x.fillStyle = 'white';
      x.fillRect(9, 31, 3, 18);
    });
  }
  // Twelve pilots. Everyone has a head, a pair of ears and, depending on the race, a mood.
  const cast = [
    { fur: '#ffb259', ear: 'point', in: '#ff8f7a', face: '#fff0d8' }, // cat
    { fur: '#ffffff', ear: 'long', in: '#ffb3cc', face: '#ffffff' }, // rabbit
    { fur: '#b67a4c', ear: 'round', in: '#e9b98a', face: '#f0cfa4' }, // bear
    { fur: '#ffffff', ear: 'round', in: '#2a2c42', dark: true, face: '#ffffff', patch: '#2a2c42' }, // panda
    { fur: '#ff7d3b', ear: 'point', in: '#3d2436', face: '#ffffff', cheeks: true }, // fox
    { fur: '#7fd858', ear: 'eyes', in: '#7fd858', face: '#d9f7b5' }, // frog
    { fur: '#ffe04a', ear: 'tuft', in: '#ffb52e', face: '#ffe04a', beak: '#ff8d2b' }, // chick
    { fur: '#ffaac4', ear: 'flop', in: '#ff7fa6', face: '#ffaac4', snout: '#ff86ab' }, // pig
    { fur: '#a9b6cc', ear: 'wide', in: '#f3d3de', face: '#c9d3e2', nose: '#39405c' }, // koala
    { fur: '#3b4d7c', ear: 'none', in: '#3b4d7c', face: '#ffffff', mask: true, beak: '#ffb02e' }, // penguin
    { fur: '#f3dcb8', ear: 'flop', in: '#9a6238', face: '#fff6e4' }, // dog
    { fur: '#ffa533', ear: 'round', in: '#ffffff', face: '#ffffff', stripes: true }, // tiger
  ];
  function pilot(kind, color, mood = 'calm') {
    return sprite('pilot' + kind + color + mood, 100, 100, (x) => {
      const p = cast[kind],
        ink = '#1a1636';
      x.lineJoin = x.lineCap = 'round';
      x.lineWidth = 3;
      const blob = (u, v, a, b, fill, line = true, turn = 0) => {
        x.beginPath();
        x.ellipse(u, v, a, b, turn, 0, tau);
        x.fillStyle = fill;
        x.fill();
        x.strokeStyle = ink;
        if (line) x.stroke();
      };
      const two = (draw) => {
        for (const f of [-1, 1]) {
          x.save();
          x.translate(50, 0);
          x.scale(f, 1);
          draw(f);
          x.restore();
        }
      };
      // A collar in the colour of the ship.
      blob(50, 84, 28, 11, color);
      blob(50, 81, 21, 7, '#ffffff', false);
      two(() => {
        if (p.ear === 'point') {
          shape(x, 'M8 32 27 6 34 42Z', p.fur, ink, 3);
          shape(x, 'M16 30 26 15 29 34Z', p.in);
        } else if (p.ear === 'long') {
          blob(15, 19, 8.5, 21, p.fur, true, 0.22);
          blob(15, 20, 4, 14, p.in, false, 0.22);
        } else if (p.ear === 'round') {
          blob(25, 27, 11, 11, p.dark ? p.in : p.fur);
          blob(25, 27, 5.5, 5.5, p.in, false);
        } else if (p.ear === 'wide') {
          blob(31, 34, 15, 15, p.fur);
          blob(31, 35, 9, 9, p.in, false);
        } else if (p.ear === 'flop') {
          blob(31, 42, 8.5, 17, p.in, true, -0.35);
        } else if (p.ear === 'eyes') blob(17, 28, 12, 12, p.fur);
      });
      if (p.ear === 'tuft') shape(x, 'M50 30Q38 12 44 9Q49 12 50 18Q54 6 60 9Q62 16 50 30Z', p.in, ink, 3);
      blob(50, 54, 34, 29, p.fur);
      if (p.mask) {
        blob(39, 56, 16, 17, p.face, false);
        blob(61, 56, 16, 17, p.face, false);
        blob(50, 66, 20, 13, p.face, false);
      }
      if (p.cheeks) two(() => shape(x, 'M4 70Q26 68 32 50Q34 74 8 81Z', p.face));
      if (p.stripes)
        for (const d of ['M50 27V38M41 29 43 37M59 29 57 37', 'M18 50 27 52M18 59 27 59M82 50 73 52M82 59 73 59']) {
          x.lineWidth = 3.4;
          x.strokeStyle = '#6b3410';
          x.stroke(new Path2D(d));
          x.lineWidth = 3;
        }
      if (p.patch) two(() => blob(14, 51, 10, 12, p.patch, false, 0.5));
      if (!p.mask && !p.beak && !p.snout) blob(50, 66, 14, 10, p.face, false);
      if (p.snout) blob(50, 63, 11, 8, p.snout, true);
      // Eyes sit higher on a frog.
      const ey = p.ear === 'eyes' ? 29 : 51,
        ex = p.ear === 'eyes' ? 17 : 14;
      const line = (d, width = 4, stroke = ink) => {
        x.strokeStyle = stroke;
        x.lineWidth = width;
        x.stroke(new Path2D(d));
        x.lineWidth = 3;
      };
      two((f) => {
        if (mood === 'hit') {
          if (p.patch) blob(ex, ey, 7, 7, '#fff', false);
          line(`M${ex - 5} ${ey - 5} ${ex + 5} ${ey + 5}M${ex + 5} ${ey - 5} ${ex - 5} ${ey + 5}`, 4.4);
        } else if (mood === 'happy') line(`M${ex - 6} ${ey + 3}Q${ex} ${ey - 9} ${ex + 6} ${ey + 3}`, 4.6, p.patch ? '#fff' : ink);
        else {
          const big = mood === 'scared' ? 10 : 7.5;
          blob(ex, ey, big, big * 1.08, '#fff', true);
          blob(ex + (mood === 'scared' ? 0 : f), ey, mood === 'scared' ? 3 : 5, mood === 'scared' ? 3 : 5.6, ink, false);
          if (mood !== 'scared') blob(ex + f * 2.6, ey - 2.4, 1.8, 1.8, '#fff', false);
          if (mood === 'push') line(`M${ex - 9} ${ey - 5} ${ex + 9} ${ey - 13}`, 5);
        }
      });
      if (p.snout) two(() => blob(4, 63, 1.8, 2.8, ink, false));
      else if (p.nose) blob(50, 59, 6, 8, p.nose, false);
      else if (!p.beak && p.ear !== 'eyes') blob(50, 61, 4.2, 3, ink, false);
      const my = p.snout ? 75 : 70;
      if (p.beak) {
        const open = mood === 'calm' || mood === 'push' ? 0 : 7;
        if (open) shape(x, `M41 64H59L50 ${72 + open}Z`, '#c4442e', ink, 2.6);
        shape(x, 'M39 62Q50 53 61 62L50 70Z', p.beak, ink, 2.6);
      } else if (mood === 'happy') shape(x, `M41 ${my - 4}H59Q57 ${my + 8} 50 ${my + 8}Q43 ${my + 8} 41 ${my - 4}Z`, '#c22f4d', ink, 2.6);
      else if (mood === 'scared') line(`M40 ${my + 2}Q43 ${my - 4} 46 ${my + 1}T53 ${my + 1}T60 ${my + 1}`, 3.4);
      else if (mood === 'hit') blob(50, my + 1, 5, 6, '#7d1f3a', true);
      else if (mood === 'push') {
        shape(x, `M40 ${my - 4}H60V${my + 4}H40Z`, '#fff', ink, 2.6);
        line(`M46 ${my - 4}V${my + 4}M53 ${my - 4}V${my + 4}M40 ${my}H60`, 1.6);
      } else line(`M43 ${my - 2}Q50 ${my + 5} 57 ${my - 2}`, 3.4);
      if (mood === 'scared') shape(x, 'M84 26Q92 38 84 42Q76 38 84 26Z', '#8fe3ff', ink, 2.2);
      // The glass over it all.
      x.beginPath();
      x.arc(50, 50, 47, 0, tau);
      x.fillStyle = '#c8f0ff1c';
      x.fill();
      x.strokeStyle = '#e8faff90';
      x.lineWidth = 2;
      x.stroke();
      x.strokeStyle = '#ffffffc8';
      x.lineWidth = 4;
      x.beginPath();
      x.arc(50, 50, 40, 3.5, 4.3);
      x.stroke();
    });
  }
  // Looks follow the place in the list. They have no influence on the race.
  const look = (s) => {
    const turn = Math.floor(s.id / 12);
    return { kind: (s.id + turn * 5) % 12, hull: (s.id + turn) % 4 };
  };
  // Ship and pilot, nose at `angle` (0 is to the right). The head always stays upright.
  function model(x, s, size, mood, angle, fade = 1) {
    const { kind, hull } = look(s);
    x.save();
    x.rotate(angle);
    x.globalAlpha *= fade;
    x.drawImage(rocket(s.color, hull), -size / 2, (-size * 2) / 7, size, (size * 4) / 7);
    x.restore();
    const d = size * 0.6;
    x.drawImage(pilot(kind, s.color, mood), -d / 2, -d * 0.56, d, d);
  }
  function portrait(canvas, s, mood = 'calm') {
    const x = canvas.getContext('2d'),
      { width: w, height: h } = canvas;
    x.clearRect(0, 0, w, h);
    x.save();
    x.translate(w / 2, h / 2);
    if (w < h * 1.3) {
      const { kind } = look(s);
      x.drawImage(pilot(kind, s.color, mood), -w / 2, -h / 2, w, h);
    } else model(x, s, Math.min(w, (h * 7) / 4), mood, 0);
    x.restore();
  }
  function flame(color) {
    return sprite('fire' + color, 160, 52, (x) => {
      const g = gradient(x, 0, 0, 160, 0, color + '00', color + '80', color, '#ffffff');
      x.shadowBlur = 18;
      x.shadowColor = color;
      shape(x, 'M0 26 151 12Q167 26 151 40Z', g);
      shape(x, 'M47 26 153 20Q163 26 153 32Z', gradient(x, 47, 0, 155, 0, '#ffffff00', '#ffffff'));
      x.fillStyle = g;
      x.fillRect(35, 14, 116, 1.5);
      x.fillRect(13, 36, 133, 1);
    });
  }
  function object(kind) {
    return sprite(kind, 72, 72, (x) => {
      x.lineJoin = 'round';
      x.shadowBlur = 18;
      if (kind === 'boost') {
        x.shadowColor = '#00fdff';
        for (let i = 0; i < 3; i++) {
          x.globalAlpha = 0.44 + i * 0.28;
          shape(
            x,
            'M5 20H16L29 36 16 52H5L17 36Z',
            gradient(x, 5, 20, 23, 52, '#beffff', '#25faff', '#009cf7'),
            '#92ffff',
            1.4,
          );
          x.translate(17, 0);
        }
      } else if (kind === 'item') {
        x.shadowColor = '#ff9618';
        x.translate(36, 36);
        x.rotate(-0.13);
        shape(
          x,
          'M-14 -20H14Q20 -20 20 -14V14Q20 20 14 20H-14Q-20 20 -20 14V-14Q-20 -20 -14 -20',
          gradient(x, 0, -18, 0, 18, '#fff39b', '#ffb42e', '#f2770f'),
          '#ffe796',
          2,
        );
        x.shadowBlur = 0;
        shape(
          x,
          'M-15 -15H15V15H-15Z',
          gradient(x, 0, -16, 0, 18, '#ffbe31', '#ff8914'),
          '#cf5907',
          1.4,
        );
        x.font = '1000 31px Arial';
        x.textAlign = 'center';
        x.lineWidth = 2;
        x.strokeStyle = '#c35e07';
        x.strokeText('?', 0, 11);
        x.fillStyle = 'white';
        x.fillText('?', 0, 10);
      } else {
        x.shadowColor = '#ff694080';
        shape(
          x,
          'M10 35 17 19 28 11 46 12 59 24 64 39 55 55 36 62 17 55Z',
          gradient(x, 21, 10, 49, 60, '#ffc497', '#ad6c64', '#624258', '#342c49'),
          '#ffac77',
          1.5,
        );
        x.shadowBlur = 0;
        shape(x, 'M11 35 18 20 28 12 43 13 24 23Z', '#ffdfb7a0');
        shape(x, 'M18 54 34 53 56 42 60 30 63 39 54 54 36 61Z', '#352b48');
        for (const [u, v, r] of [
          [28, 29, 8],
          [45, 23, 4],
          [44, 43, 6],
          [22, 43, 3],
        ]) {
          x.beginPath();
          x.arc(u, v + 1, r, 0, tau);
          x.fillStyle = '#f4b190';
          x.fill();
          x.beginPath();
          x.arc(u, v, r, 0, tau);
          x.fillStyle = '#563647';
          x.fill();
        }
      }
    });
  }
  // Paint a small flipbook once. A pile-up only needs one blit per explosion.
  function explosion(frame) {
    return sprite('explosion' + frame, 180, 180, (x) => {
      x.translate(90, 90);
      const t = frame / 15,
        heat = 1 - t;
      const radius = 12 + Math.sqrt(t) * 72;
      const glow = x.createRadialGradient(0, 0, 0, 0, 0, radius);
      glow.addColorStop(0, '#fff8ae');
      glow.addColorStop(0.32, '#ff902e');
      glow.addColorStop(0.6, '#fc4117b0');
      glow.addColorStop(1, '#ff3d0000');
      x.fillStyle = glow;
      x.fillRect(-90, -90, 180, 180);
      for (let i = 0; i < 19; i++) {
        const a = i * 2.4,
          r = radius * (0.34 + (0.38 * (i % 4)) / 3);
        x.beginPath();
        x.arc(Math.cos(a) * r, Math.sin(a) * r, (7 + (i % 5) * 3) * (0.45 + heat), 0, tau);
        x.fillStyle = t > 0.68 ? '#653c3b95' : i % 3 ? '#ff49168f' : '#ffb520df';
        x.fill();
      }
      x.beginPath();
      for (let i = 0; i < 36; i++) {
        const a = (i * tau) / 36,
          r = (i % 2 ? 26 : 72 - (i % 7) * 5) * heat;
        x.lineTo(Math.sin(a) * r, Math.cos(a) * r);
      }
      x.fillStyle = frame < 6 ? '#fffddc' : '#ffcd4c';
      x.fill();
      x.strokeStyle = '#ffdc8c';
      x.lineWidth = 3 * heat;
      x.beginPath();
      x.arc(0, 0, radius, 0, tau);
      x.stroke();
    });
  }
  // The black hole: pit radius 50 inside a 400 wide picture.
  function blackHole() {
    return sprite('hole', 400, 400, (x) => {
      x.translate(200, 200);
      const halo = x.createRadialGradient(0, 0, 44, 0, 0, 190);
      [[0, '#fff4d8'], [0.06, '#ffc46b'], [0.2, '#ff7b3dbb'], [0.45, '#b43cff55'], [0.75, '#5a2dff22'], [1, '#5a2dff00']].forEach(([t, c]) => halo.addColorStop(t, c));
      x.fillStyle = halo;
      x.beginPath();
      x.arc(0, 0, 195, 0, tau);
      x.fill();
      const pit = x.createRadialGradient(0, 0, 20, 0, 0, 54);
      pit.addColorStop(0, '#000');
      pit.addColorStop(0.86, '#04010c');
      pit.addColorStop(1, '#04010c00');
      x.fillStyle = pit;
      x.beginPath();
      x.arc(0, 0, 54, 0, tau);
      x.fill();
      x.strokeStyle = '#fff6df';
      x.lineWidth = 2.6;
      x.shadowBlur = 14;
      x.shadowColor = '#ffb04a';
      x.beginPath();
      x.arc(0, 0, 51, 0, tau);
      x.stroke();
    });
  }
  function swirl() {
    return sprite('swirl', 400, 400, (x) => {
      x.translate(200, 200);
      x.lineCap = 'round';
      for (let i = 0; i < 46; i++) {
        const a = i * 2.4,
          r = 58 + ((i * 29) % 118),
          t = 1 - (r - 58) / 126;
        x.strokeStyle = (i % 3 ? '#ffb35c' : '#e9a4ff') + Math.round(40 + t * 150).toString(16).padStart(2, '0');
        x.lineWidth = 1 + t * 3.4;
        x.beginPath();
        for (let k = 0; k <= 12; k++) {
          const b = a + k * 0.075,
            q = r - k * (1 + t);
          x.lineTo(Math.cos(b) * q, Math.sin(b) * q);
        }
        x.stroke();
      }
    });
  }
  // One half of the fortress, 450 wide. The other half is its mirror image.
  function fortress() {
    return sprite('fort', 450, 150, (x) => {
      const ink = '#0b0e21',
        hull = gradient(x, 0, 20, 0, 140, '#8d97bd', '#565f8c', '#323a62', '#191e3c');
      x.lineJoin = 'round';
      shape(x, 'M0 34 62 12 150 26 268 18 450 30V112L300 118 214 132 120 116 52 134 0 118Z', hull, ink, 4);
      shape(x, 'M0 34 62 12 150 26 268 18 450 30V42L268 31 150 39 62 25 0 46Z', '#c5cdea70');
      shape(x, 'M34 8 60 -2 92 6 98 30 30 34Z M196 4 236 0 248 24 190 28Z', gradient(x, 0, 0, 0, 34, '#7e88b3', '#39416b'), ink, 3);
      for (const [a, b, c, d] of [[14, 54, 74, 46], [100, 48, 78, 50], [190, 46, 92, 58], [294, 48, 72, 48], [378, 48, 72, 46]]) {
        shape(x, `M${a} ${b}h${c}v${d}h${-c}Z`, '#1b214360', '#0d112b', 2);
        shape(x, `M${a} ${b}h${c}`, '#0000', '#a9b4dd80', 1.5);
      }
      x.fillStyle = '#ffd98a';
      for (let i = 0; i < 40; i++) if ((i * 7) % 5) x.fillRect(22 + ((i * 53) % 410), 58 + (i % 4) * 9, 5, 2.4);
      for (let i = 0; i < 9; i++) {
        x.save();
        x.translate(20 + i * 50, 113);
        x.fillStyle = i % 2 ? '#ff3e3e' : '#ffb13c';
        x.shadowColor = x.fillStyle;
        x.shadowBlur = 9;
        x.beginPath();
        x.arc(0, 0, 4, 0, tau);
        x.fill();
        x.restore();
      }
      shape(x, 'M0 122H450V132H0Z', gradient(x, 0, 122, 0, 132, '#dfe5ff', '#5d668f'), ink, 2);
      for (let i = 0; i < 5; i++) shape(x, `M${72 + i * 24} 72h12l-10 26h-12Z`, '#ffb629');
    });
  }
  // The gun on its rail, looking down. `heat` 0..1 is how close it is to firing.
  function cannon(heat) {
    const step = Math.round(clamp01(heat) * 6);
    return sprite('gun' + step, 130, 130, (x) => {
      const ink = '#0b0e21',
        t = step / 6;
      x.lineJoin = 'round';
      shape(x, 'M22 12H108L120 38 98 74H32L10 38Z', gradient(x, 0, 10, 0, 74, '#c2cbea', '#646e9c', '#2b3258'), ink, 4);
      shape(x, 'M44 66H86L80 118H50Z', gradient(x, 44, 0, 86, 0, '#2c335a', '#a9b3d8', '#2c335a'), ink, 3.5);
      shape(x, 'M42 100H88V112H42Z M46 82H84V90H46Z', '#ff5a3e', ink, 2.5);
      x.translate(65, 42);
      x.shadowColor = '#ff2d2d';
      x.shadowBlur = 10 + t * 22;
      const eye = x.createRadialGradient(0, 0, 2, 0, 0, 23);
      eye.addColorStop(0, '#ffffff');
      eye.addColorStop(0.25 + t * 0.35, t > 0.6 ? '#ffe28c' : '#ff9d57');
      eye.addColorStop(1, '#a40f22');
      x.fillStyle = eye;
      x.beginPath();
      x.arc(0, 0, 23, 0, tau);
      x.fill();
      x.shadowBlur = 0;
      x.lineWidth = 4;
      x.strokeStyle = ink;
      x.stroke();
      // An angry lid makes it a boss instead of a lamp.
      shape(x, 'M-26 -14 0 -4 26 -14 24 -26H-24Z', '#4b5583', ink, 3);
      x.fillStyle = ink;
      x.beginPath();
      x.ellipse(0, 6, 4, 9, 0, 0, tau);
      x.fill();
    });
  }
  function claw() {
    return sprite('claw', 44, 44, (x) => {
      x.lineJoin = 'round';
      shape(x, 'M16 34H28V26L35 20 34 8 27 4 29 14 22 19 15 14 17 4 10 8 9 20 16 26Z', gradient(x, 0, 4, 0, 34, '#fff', '#9fb2dd', '#4d5a8a'), '#111733', 2.4);
      shape(x, 'M15 31H29V38H15Z', '#ffbf3f', '#111733', 2);
    });
  }
  function fuelTank() {
    return sprite('tank', 60, 60, (x) => {
      x.lineJoin = 'round';
      shape(x, 'M18 14Q30 2 42 14V46Q30 58 18 46Z', gradient(x, 18, 0, 42, 0, '#7d8bb5', '#f4f7ff', '#8d9ac4', '#3f4876'), '#111733', 2.6);
      shape(x, 'M18 20H42V27H18Z M18 36H42V42H18Z', '#ff7a35', '#111733', 1.6);
    });
  }
  function door() {
    return sprite('door', 520, 60, (x) => {
      x.lineJoin = 'round';
      shape(x, 'M0 4H508Q518 4 518 16V46Q518 58 508 58H0Z', gradient(x, 0, 4, 0, 58, '#d5dcf5', '#7d88b4', '#3e4672', '#20264a'), '#0b0e21', 4);
      x.save();
      x.beginPath();
      x.rect(0, 38, 506, 13);
      x.clip();
      for (let i = -1; i < 24; i++) shape(x, `M${i * 24} 51h12l12 -13h-12Z`, '#ffc531');
      x.restore();
      for (let i = 0; i < 6; i++) shape(x, `M${12 + i * 84} 12h70v18h-70Z`, '#2a315a66', '#10142f', 2);
      x.fillStyle = '#ff4e45';
      x.shadowBlur = 10;
      x.shadowColor = '#ff4e45';
      x.fillRect(508, 12, 5, 38);
    });
  }
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  function create(canvas, backdrop) {
    const x = canvas.getContext('2d'),
      scenery = Scenery.create(backdrop),
      reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const effects = [],
      sparks = [],
      trails = new Map(),
      tags = new Map(),
      fireworks = [],
      words = [];
    let w,
      h,
      dpr,
      camera = 0,
      span = 0,
      shake = 0,
      clock = 0,
      // Where the leader and the last ship should be on screen, and how close we are.
      high = 0.345,
      low = 0.78,
      zoom = 1,
      focus = 0,
      gunAt = 0.5,
      crossed = 0,
      nextRocket = 0,
      // Where the scenery sits relative to the track, and the event the camera leans into.
      offset = 0,
      strike = null,
      pivot = 0;
    function resize() {
      scenery.resize();
      offset = canvas.getBoundingClientRect().top - backdrop.getBoundingClientRect().top;
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      dpr = Math.min(devicePixelRatio || 1, 2, 2200 / w) * Pace.quality;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      tags.clear();
    }
    function reset() {
      camera = span = clock = shake = 0;
      effects.length = sparks.length = fireworks.length = 0;
      high = 0.345;
      low = 0.78;
      zoom = 1;
      focus = w / 2;
      words.length = 0;
      strike = null;
      pivot = 0;
      crossed = nextRocket = 0;
      trails.clear();
      tags.clear();
    }
    function burst(e) {
      if (reduced.matches) return;
      const { type, ship } = e;
      const blast = type === 'hazard' || type === 'item_hit';
      const bump = ['collision', 'ricochet', 'push', 'tank_hit', 'door'].includes(type);
      if (
        !blast &&
        !bump &&
        !['item_block', 'restart', 'finish', 'warp', 'overdrive', 'slingshot', 'spit'].includes(type)
      )
        return;
      if (type === 'finish' && e.rank === 1) crossed = clock;
      if (blast) shake = e.item === 'BEAM' ? 5 : 2;
      if (type === 'door' || type === 'push') shake = Math.max(shake, 2.4);
      const color = blast
        ? '#ff822f'
        : bump
          ? '#ffd977'
          : type === 'item_block'
            ? '#53fbff'
            : ship.color;
      const crash = (type === 'collision' && e.closingSpeed > 0.2) || type === 'push' || type === 'tank_hit' || type === 'door';
      if ((!bump || crash) && effects.length < 54)
        effects.push({ ...e, color, blast, crash, born: clock });
      const n = blast ? 27 : bump ? 7 : 10;
      for (let i = 0; i < n && sparks.length < 260; i++) {
        const a = (tau * i) / n,
          r = (blast ? 105 : 54) * (1 + Math.random() * 2);
        sparks.push({
          x: e.x,
          progress: e.progress,
          born: clock,
          ttl: (bump ? 0.12 : 0.26) + Math.random() * 0.26,
          vx: Math.cos(a) * r,
          vy: Math.sin(a) * r,
          color: i % 3 ? color : '#fff9c6',
        });
      }
    }
    function boom(at, x) {
      for (const d of [-0.32, -0.12, 0.1, 0.3])
        effects.push({ x: x + d, progress: at + 0.002, color: '#ff822f', blast: true, big: 1.7, born: clock + Math.abs(d) });
      if (!reduced.matches) shake = 9;
    }
    // Something big happened: lean in on this ship for a moment, with a word to go with it.
    function lean(ship, word, color) {
      if (reduced.matches) return;
      strike = { ship, born: clock, x: ship.x, progress: ship.progress };
      say(ship, word, color, 1.5);
    }
    function say(ship, word, color = '#ffe14d', scale = 1) {
      if (reduced.matches || words.length > 2) return;
      words.push({ ship, word, color, scale, born: clock, turn: (words.length % 2 ? 1 : -1) * 0.14 });
    }
    function drawWords(px, py, size, place) {
      for (let i = words.length - 1; i >= 0; i--) {
        const e = words[i],
          t = (clock - e.born) / (e.scale > 1 ? 0.95 : 0.7);
        if (t >= 1) {
          words.splice(i, 1);
          continue;
        }
        const [u, v] = place(e.ship),
          pop = t < 0.14 ? 1.7 - t * 5 : 1,
          fs = clamp(size * 0.34, 15, 32) * e.scale * pop;
        x.save();
        x.translate(clamp(u + size * 0.55, fs * 1.6, w - fs * 1.6), clamp(v - size * 0.62, fs, h - fs));
        x.rotate(e.turn);
        // Every new font size costs milliseconds, so the word is scaled instead.
        x.scale(fs / 32, fs / 32);
        x.globalAlpha = Math.min(1, (1 - t) * 4);
        x.font = '900 32px Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.lineJoin = 'round';
        x.lineWidth = 32 * 0.4;
        x.strokeStyle = '#ffffff';
        x.strokeText(e.word, 0, 0);
        x.lineWidth = 32 * 0.26;
        x.strokeStyle = '#120a2e';
        x.strokeText(e.word, 0, 0);
        x.fillStyle = e.color;
        x.fillText(e.word, 0, 0);
        x.restore();
      }
    }
    // Lines rush in from the edge towards what matters.
    function focusLines(u, v, power) {
      const far = Math.hypot(w, h);
      x.save();
      x.globalAlpha = 0.5 * power;
      x.fillStyle = '#ffffff';
      for (let i = 0; i < 44; i++) {
        const a = (i / 44) * tau + Math.sin(i * 7 + Math.floor(clock * 14)) * 0.05,
          from = Math.min(w, h) * (0.42 + ((i * 0.37 + Math.floor(clock * 14) * 0.21) % 0.3)),
          b = 0.006 + (i % 4) * 0.005;
        x.beginPath();
        x.moveTo(u + Math.cos(a) * from, v + Math.sin(a) * from);
        x.lineTo(u + Math.cos(a - b) * far, v + Math.sin(a - b) * far);
        x.lineTo(u + Math.cos(a + b) * far, v + Math.sin(a + b) * far);
        x.fill();
      }
      x.restore();
    }
    function feeling(s, game, hunted) {
      if (s.stun > 0) return 'hit';
      if (hunted.has(s)) return 'scared';
      if (s.sling || s.boost > 0.15) return 'happy';
      if (s.bump || game.hooks.some((k) => k.by === s)) return 'push';
      if (Math.abs(s.progress - game.hole.at) < 0.03 && Math.abs(s.x - game.hole.x) < 0.2) return 'scared';
      return 'calm';
    }
    function holeSize(px) {
      const rx = px(0.074) - px(0),
        r = Math.sqrt(rx * Math.max(rx, (0.0108 * h) / span));
      return clamp(r, 26, 92);
    }
    function drawHole(game, px, py) {
      const { hole } = game,
        v = py(hole.at),
        r = holeSize(px);
      if (v < -r * 5 || v > h + r * 4) return;
      const u = px(hole.x),
        k = r / 50,
        spin = reduced.matches ? 0 : clock;
      x.save();
      x.translate(u, v);
      x.strokeStyle = '#c69bff';
      for (let i = 0; i < 4; i++) {
        const t = 1 - ((spin * 0.42 + i / 4) % 1);
        x.globalAlpha = 0.34 * (1 - t);
        x.lineWidth = 1.5;
        x.beginPath();
        x.arc(0, 0, r * (1 + t * 3.6), 0, tau);
        x.stroke();
      }
      x.globalAlpha = 1;
      x.scale(k, k);
      x.save();
      x.rotate(spin * 0.55);
      x.drawImage(swirl(), -250, -250, 500, 500);
      x.rotate(spin * 0.8);
      x.drawImage(swirl(), -190, -190, 380, 380);
      x.restore();
      x.drawImage(blackHole(), -200, -200, 400, 400);
      x.restore();
    }
    // A swallowed ship is stretched and wound into the pit.
    function drawSwallowed(s, game, px, py, size) {
      const t = (1.25 - s.lost) / 0.62;
      if (t >= 1) return;
      const u = px(game.hole.x),
        v = py(game.hole.at),
        dx = px(s.x) - u,
        dy = py(s.progress) - v;
      const a = Math.atan2(dy, dx) + t * t * 7,
        r = Math.hypot(dx, dy) * (1 - t * t);
      x.save();
      x.translate(u + Math.cos(a) * r, v + Math.sin(a) * r);
      x.rotate(a + Math.PI / 2);
      x.scale(1 + t * 0.7, 1 - t * 0.75);
      const d = size * (1 - t * 0.75);
      x.globalAlpha = 1 - t * t * t;
      model(x, s, d, 'scared', 0);
      x.restore();
    }
    function drawFort(game, px, py, at, size) {
      const { fort } = game;
      if (fort.state === 'away') return;
      const gone = fort.state === 'gone' ? game.simTime - fort.goneAt : 0;
      if (gone > 2.4) return;
      const k = clamp(w / 900, 0.62, 1.25),
        th = 150 * k,
        y = py(at) - th * 0.86,
        half = Math.max(450 * k, w / 2 + 12);
      if (y > h) return;
      for (const b of fort.shots) {
        const u = px(b.x),
          from = y + th * 0.95;
        x.save();
        if (b.t < b.fire) {
          const t = b.t / b.fire,
            locked = b.t > 0.6,
            half = (px(0.046) - px(0)) * (1.6 - 0.6 * Math.min(1, t * 1.6));
          x.fillStyle = gradient(x, 0, from, 0, h, 'rgba(255,60,50,' + (0.14 + t * 0.24) + ')', 'rgba(255,60,50,0.03)');
          x.fillRect(u - half, from, half * 2, h - from);
          x.strokeStyle = locked && Math.floor(clock * 16) % 2 ? '#fff' : '#ff4b43';
          x.lineWidth = locked ? 2.4 : 1.4;
          x.setLineDash(locked ? [] : [9, 8]);
          x.beginPath();
          x.moveTo(u - half, from);
          x.lineTo(u - half, h);
          x.moveTo(u + half, from);
          x.lineTo(u + half, h);
          x.stroke();
        } else {
          const t = (b.t - b.fire) / (b.end - b.fire),
            half = (px(0.046) - px(0)) * (1 - t * t);
          x.globalAlpha = 1 - t * t * 0.7;
          for (const [f, c] of [[1.7, '#ff2d2d55'], [1, '#ff6a3d'], [0.55, '#ffe9b0'], [0.25, '#fff']]) {
            x.fillStyle = c;
            x.fillRect(u - half * f, from - 6, half * f * 2, h - from + 6);
          }
          x.beginPath();
          x.ellipse(u, from, half * 2.2, half * 1.1, 0, 0, tau);
          x.fillStyle = '#fff3c8';
          x.fill();
        }
        x.restore();
      }
      x.save();
      x.globalAlpha = gone ? clamp((2.4 - gone) / 0.9, 0, 1) : 1;
      for (const side of [-1, 1]) {
        x.save();
        x.translate(w / 2 + side * gone * 105, y + gone * gone * 16);
        x.rotate(side * gone * 0.16);
        x.scale(side, 1);
        x.drawImage(fortress(), 0, 0, half + 2, th);
        x.scale(side * k, k);
        x.fillStyle = '#ff5a50';
        x.font = '900 25px system-ui,sans-serif';
        x.textAlign = 'center';
        x.fillText(side < 0 ? 'ORION' : 'DEFENSE', (side * half * 0.61) / k, 90);
        x.restore();
      }
      if (!gone) {
        const guns = fort.shots.length ? fort.shots : [{ x: game.order[0].x, t: 0, fire: 1 }];
        for (const b of guns) {
          const g = 130 * clamp(k, 0.72, 1.1),
            kick = b.t > b.fire ? -10 * (1 - (b.t - b.fire) / (b.end - b.fire)) : 0,
            idle = fort.shots.length ? b.x : (gunAt += (b.x - gunAt) * 0.06);
          x.drawImage(cannon(b.t / b.fire), px(idle) - g / 2, y + th * 0.34 + kick, g, g);
        }
      }
      x.restore();
    }
    function drawHooks(game, spot) {
      for (const k of game.hooks) {
        const [u, v] = spot(k.by),
          [a, b] = spot(k.on),
          t = Math.min(1, k.t / 0.22),
          size = spot.size;
        const sx = u,
          sy = v - size * 0.4,
          ex = sx + (a - sx) * t,
          ey = sy + (b + size * 0.42 - sy) * t;
        const slack = t < 1 ? 14 * Math.sin(clock * 40) : 2.5 * Math.sin(clock * 60);
        x.save();
        for (const [c, l] of [['#10152f', 6], ['#ffd36a', 3]]) {
          x.strokeStyle = c;
          x.lineWidth = l;
          x.beginPath();
          x.moveTo(sx, sy);
          x.quadraticCurveTo((sx + ex) / 2 + slack, (sy + ey) / 2, ex, ey);
          x.stroke();
        }
        x.translate(ex, ey);
        x.rotate(Math.atan2(ey - sy, ex - sx) + Math.PI / 2);
        const d = clamp(size * 0.42, 18, 40);
        x.drawImage(claw(), -d / 2, -d / 2, d, d);
        x.restore();
      }
    }
    function drawTanks(game, px, py, size) {
      for (const t of game.tanks) {
        const d = clamp(size * 0.5, 20, 48);
        x.save();
        x.translate(px(t.x), py(t.progress) + size * 0.3);
        x.rotate(t.age * 7 * Math.sign(t.vx || 1));
        x.drawImage(fuelTank(), -d / 2, -d / 2, d, d);
        x.restore();
      }
    }
    // The hangar is lit, the doors are heavy and slide in from both sides.
    function dock(game, px, y) {
      if (y < -90 || y > h + 40) return;
      const left = px(0.5 - game.opening),
        right = px(0.5 + game.opening),
        th = clamp(w * 0.052, 34, 56);
      x.save();
      x.beginPath();
      x.moveTo(left, y);
      x.lineTo(right, y);
      x.lineTo(right + 70, y + 210);
      x.lineTo(left - 70, y + 210);
      x.closePath();
      x.fillStyle = gradient(x, 0, y, 0, y + 210, '#ffd98a55', '#ffd98a00');
      x.fill();
      x.fillStyle = gradient(x, 0, y - 260, 0, y, '#ffcf7a00', '#3a2a5ecc');
      x.fillRect(0, y - 260, w, 260);
      x.fillStyle = gradient(x, 0, y - 230, 0, y, '#ffd98a00', '#ffdf9a88');
      x.fillRect(left, y - 230, right - left, 230);
      for (let i = 0; i < right - left; i += 9) {
        x.fillStyle = (i / 9) % 2 ? '#fff' : '#171b38';
        x.fillRect(left + i, y - 9, Math.min(9, right - left - i), 5);
        x.fillStyle = (i / 9) % 2 ? '#171b38' : '#fff';
        x.fillRect(left + i, y - 4, Math.min(9, right - left - i), 5);
      }
      for (let i = 0; i < 5; i++) {
        const lit = (Math.floor(clock * 9) + i) % 5 === 0;
        x.fillStyle = lit ? '#7dffce' : '#7dffce55';
        for (const [e, d] of [[left, -1], [right, 1]]) {
          x.beginPath();
          x.arc(e + d * (10 + i * 13), y + 14 + (4 - i) * 9, lit ? 4.5 : 3, 0, tau);
          x.fill();
        }
      }
      const dw = (th * 520) / 60;
      for (const side of [-1, 1]) {
        x.save();
        x.translate(side < 0 ? left : right, y - th * 0.8);
        x.scale(-side, 1);
        for (let k = 1; k * dw - dw < w * 0.6; k++) x.drawImage(door(), -dw * k + (k - 1) * 14, 0, dw, th);
        x.restore();
      }
      x.restore();
    }
    // The winner rests in the hangar and turns one lap of honour while the others arrive.
    function champion(game, px, line, size) {
      const s = game.finishOrder[0];
      if (!s) return;
      const t = clock - crossed,
        k = 1 - Math.exp(-t * 2.6),
        big = size * (1 + k * 0.5);
      const u = px(s.x) + (w / 2 - px(s.x)) * k,
        v = line + size * 0.45 - (size * 0.45 + Math.min(h * 0.33, 210)) * k;
      x.save();
      x.translate(u, v);
      if (!reduced.matches) {
        x.save();
        x.rotate(t * 0.4);
        for (let i = 0; i < 12; i++) {
          x.rotate(tau / 12);
          x.fillStyle = i % 2 ? '#ffe28c38' : '#ffffff1c';
          x.beginPath();
          x.moveTo(0, 0);
          x.lineTo(-big * 0.16, -big * 1.5 * k);
          x.lineTo(big * 0.16, -big * 1.5 * k);
          x.fill();
        }
        x.restore();
      }
      model(x, s, big, 'happy', -Math.PI / 2 + (reduced.matches ? 0 : Math.sin(Math.min(t, 2.2) * 2.85) * 0.22));
      x.restore();
      if (!reduced.matches && t > nextRocket && t < 6) {
        nextRocket = t + 0.24;
        fireworks.push({ x: w * (0.12 + 0.76 * Math.random()), y: line - 20 - Math.random() * Math.min(h * 0.34, 190), born: clock, c: SpaceRace.colors[Math.floor(Math.random() * 12)], n: 16 + Math.floor(Math.random() * 10) });
      }
      for (let i = fireworks.length - 1; i >= 0; i--) {
        const f = fireworks[i],
          q = (clock - f.born) / 0.9;
        if (q >= 1) {
          fireworks.splice(i, 1);
          continue;
        }
        x.globalAlpha = 1 - q * q;
        for (let j = 0; j < f.n; j++) {
          const a = (j * tau) / f.n,
            r = (1 - (1 - q) ** 3) * (j % 2 ? 62 : 40);
          x.fillStyle = j % 3 ? f.c : '#fff';
          x.fillRect(f.x + Math.cos(a) * r - 2, f.y + Math.sin(a) * r + q * q * 26 - 2, 4, 4);
        }
      }
      x.globalAlpha = 1;
      const fs = w < 620 ? 17 : 24,
        text = '1위  ' + s.label;
      x.font = '900 ' + fs + 'px system-ui,sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      const tw = Math.min(w * 0.62, x.measureText(text).width + 34),
        ty = v + big * 0.5 + fs * 0.95;
      x.fillStyle = '#211535f2';
      x.strokeStyle = '#ffde70';
      x.lineWidth = 2;
      x.beginPath();
      x.roundRect(u - tw / 2, ty - fs * 0.85, tw, fs * 1.7, 12);
      x.fill();
      x.stroke();
      x.fillStyle = '#ffdf78';
      x.fillText(text, u, ty + 1, tw - 20);
    }
    function drawEffects(px, py, size, game) {
      x.save();
      for (let i = effects.length - 1; i >= 0; i--) {
        const e = effects[i],
          t = (clock - e.born) / (e.blast ? (e.big ? 0.9 : 0.57) : e.crash ? 0.24 : 0.38);
        if (t >= 1) {
          effects.splice(i, 1);
          continue;
        }
        if (t < 0) continue;
        const u = px(e.x),
          v = py(e.progress);
        x.globalAlpha = 1 - t * t;
        if (e.item === 'EMP' && e.sourceId !== undefined) {
          const source = game.ships[e.sourceId],
            sx = px(source.x),
            sy = py(source.progress);
          x.beginPath();
          x.moveTo(sx, sy);
          for (let j = 1; j < 15; j++)
            x.lineTo(
              sx + ((u - sx) * j) / 15 + Math.sin(j * 3 + clock * 45) * 12,
              sy + ((v - sy) * j) / 15,
            );
          x.lineTo(u, v);
          x.lineWidth = 5;
          x.strokeStyle = '#b362ff';
          x.stroke();
          x.lineWidth = 1.7;
          x.strokeStyle = '#fff';
          x.stroke();
        }
        if (e.blast || e.crash) {
          const d = (e.big ? Math.max(size, Math.min(80, w * 0.13)) * e.big : size) * (e.crash ? 1.18 : 2.5);
          x.drawImage(explosion(Math.floor(t * 16)), u - d / 2, v - d / 2, d, d);
        } else {
          x.strokeStyle = e.color;
          x.lineWidth = 3 * (1 - t);
          x.beginPath();
          x.arc(u, v, size * (0.32 + t * 0.74), 0, tau);
          x.stroke();
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i],
          age = clock - s.born;
        if (age >= s.ttl) {
          sparks.splice(i, 1);
          continue;
        }
        x.globalAlpha = 1 - age / s.ttl;
        x.fillStyle = s.color;
        x.fillRect(px(s.x) + s.vx * age, py(s.progress) + s.vy * age, 2.6, 5);
      }
      x.restore();
    }
    function gate(y) {
      if (y < -5 || y > h) return;
      const c = '#a5a8ff';
      x.save();
      x.translate(0, y);
      x.fillStyle = gradient(x, 0, -20, 0, 20, c + '00', c + '33', c + '00');
      x.fillRect(0, -20, w, 40);
      x.fillStyle = c;
      x.fillRect(0, -1, w, 2);
      x.beginPath();
      x.roundRect(w / 2 - 42, -12, 84, 24, 6);
      x.fillStyle = '#101632';
      x.fill();
      x.strokeStyle = c;
      x.stroke();
      x.font = 'bold 13px monospace';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = c;
      x.fillText('START', w / 2, 0);
      x.restore();
    }
    function drawField(game, px, py, size) {
      const icon = clamp(size * 0.72, 29, 57);
      for (const o of game.field) {
        if (o.used) continue;
        const y = py(o.at);
        if (y < -icon) break;
        if (y > h + icon) continue;
        x.save();
        x.translate(px(o.x), y);
        if (o.kind === 'boost') x.rotate(-Math.PI / 2);
        if (o.kind === 'rock' && !reduced.matches) x.rotate(o.roll * tau + clock * 0.85);
        const d = o.kind === 'rock' ? icon * (0.95 + ((o.roll * 7) % 1) * 0.45) : icon;
        x.drawImage(object(o.kind), -d / 2, -d / 2, d, d);
        x.restore();
      }
    }
    function missile(p, px, py, size) {
      const t = p.elapsed / p.duration,
        tx = px(p.target.x),
        ty = py(p.target.progress);
      const sx = px(p.x),
        sy = py(p.start);
      // Curved homing path pinned to the actual firing point and moving target.
      const path = (f) => [
        sx + (tx - sx) * f + p.bend * w * 0.6 * Math.sin(Math.PI * f),
        sy + (ty - sy) * f - Math.min(24, Math.abs(sy - ty) * 0.14) * Math.sin(Math.PI * f),
      ];
      const [u, v] = path(t),
        [ax, ay] = path(t - 0.01);
      x.save();
      x.translate(tx, ty);
      x.strokeStyle = '#ff4239';
      x.lineWidth = 2.5;
      const r = size * (0.7 - t * 0.2);
      x.beginPath();
      for (let j = 0; j < 4; j++) {
        x.moveTo(r * 0.54, -r);
        x.lineTo(r, -r);
        x.lineTo(r, -r * 0.54);
        x.rotate(Math.PI / 2);
      }
      x.stroke();
      if (size > 42) {
        x.font = '900 11px monospace';
        x.textAlign = 'center';
        x.fillStyle = '#ff5244';
        x.fillRect(-24, -r - 14, 48, 15);
        x.fillStyle = '#fff';
        x.fillText('LOCK', 0, -r - 3);
      }
      x.restore();
      x.save();
      x.lineWidth = 2;
      x.strokeStyle = '#ff804b';
      x.beginPath();
      for (let i = 0; i <= 14; i++) {
        const [a, b] = path(Math.max(0, t - 0.31 + (i * 0.31) / 14));
        x.lineTo(a, b);
      }
      x.stroke();
      x.translate(u, v);
      x.rotate(Math.atan2(v - ay, u - ax));
      const scale = clamp(size / 70, 0.61, 1);
      x.scale(scale, scale);
      x.shadowColor = '#ff5626';
      x.shadowBlur = 12;
      shape(x, 'M-37 0 -8 -5 -8 5Z', '#ffb62f');
      shape(x, 'M-15 -9 -3 -5 10 -5 19 0 10 5 -3 5 -15 9 -10 0Z', '#fff7df', '#9b2a24', 1.5);
      shape(x, 'M7 -5 19 0 7 5Z M-10 -6 -5 -5 -5 5 -10 6Z', '#ff3732');
      x.restore();
    }
    function trail(s, u, v, size, px, py) {
      if (reduced.matches) return;
      if (!trails.has(s.id)) trails.set(s.id, []);
      const points = trails.get(s.id);
      while (points.length && clock - points[0].t > 0.34) points.shift();
      if (!points.length || clock - points.at(-1).t >= 0.015)
        points.push({ x: s.x, p: s.progress, t: clock });
      if (points.length < 2) return;
      x.save();
      x.beginPath();
      for (const point of points) x.lineTo(px(point.x), py(point.p) + size * 0.32);
      x.lineTo(u, v + size * 0.32);
      x.lineWidth = size * (s.boost ? 0.15 : 0.08);
      x.lineCap = 'round';
      x.lineJoin = 'round';
      x.strokeStyle = gradient(x, u, v + size * 0.32, u, v + size * 1.6, s.color + 'd0', s.color + '00');
      x.stroke();
      x.restore();
    }
    function drawShip(point, size, px, py, time, mood) {
      const { s, u, v } = point,
        stun = s.stun > 0,
        lit = s.boost || s.sling,
        cold = s.dry;
      const angle = reduced.matches ? 0 : cold ? clamp(s.vx * 1.6, -0.34, 0.34) + Math.sin(time * 2.3 + s.gas * 90) * 0.07 : clamp(s.vx * 0.9, -0.2, 0.2);
      if (s.finished || cold) trails.delete(s.id);
      else if (time > 0.65 && !stun) trail(s, u, v, size, px, py);
      x.save();
      x.translate(u, v);
      if (stun && !reduced.matches) {
        for (let i = 0; i < 5; i++) {
          const a = (time * 2.8 + i * 0.2) % 1;
          x.fillStyle = 'rgba(126,133,164,' + 0.8 * (1 - a) + ')';
          x.beginPath();
          x.arc(
            Math.sin(i * 7) * a * size * 0.28,
            size * (0.2 + a * 0.92),
            size * (0.07 + a * 0.15),
            0,
            tau,
          );
          x.fill();
        }
      }
      x.rotate(angle - Math.PI / 2);
      if (s.puff && !reduced.matches)
        for (let i = 0; i < 9; i++) {
          const a = (clock * 1.9 + i / 9) % 1;
          x.fillStyle = 'rgba(226,240,255,' + 0.75 * (1 - a) + ')';
          x.beginPath();
          x.arc(-size * (0.4 + a * 1.1), Math.sin(i * 9) * a * size * 0.26, size * (0.06 + a * 0.17), 0, tau);
          x.fill();
        }
      if (!stun && !cold) {
        const d = size * (s.sling ? 2.15 : lit ? 1.6 : time ? 0.85 : 0.67);
        x.drawImage(
          flame(s.sling ? '#ffb423' : s.color),
          -size * 0.38 - d,
          -size * 0.18,
          d,
          size * 0.36,
        );
      }
      if (s.shield || (!stun && s.immune)) {
        x.beginPath();
        x.ellipse(0, 0, size * 0.57, size * 0.4, 0, 0, tau);
        x.fillStyle = '#20ebff28';
        x.strokeStyle = s.shield ? '#87ffff' : '#6fffc7';
        x.lineWidth = 2;
        x.fill();
        x.stroke();
      }
      if (s.wake && !stun) {
        // Riding a wake: two streams close over the nose.
        x.strokeStyle = '#d8f6ffb0';
        x.lineWidth = 2;
        for (const f of [-1, 1]) {
          x.beginPath();
          x.moveTo(size * 0.72, f * size * 0.05);
          x.quadraticCurveTo(size * 0.3, f * size * 0.34, -size * 0.35, f * size * 0.36);
          x.stroke();
        }
      }
      x.save();
      x.rotate(Math.PI / 2 - angle * 0.4);
      model(x, s, size, mood, angle * 0.4 - Math.PI / 2, stun ? 0.72 : 1);
      x.restore();
      if (cold && !s.gasUsed) {
        // What is left to throw: the red bottle on the tail.
        x.fillStyle = '#ff4d47';
        x.fillRect(-size * 0.47, -size * 0.05, size * 0.12, size * 0.1);
      }
      x.restore();
    }
    // Put each tag near its own ship. Try alternate sides when the pack converges.
    function drawTags(points, size, compact) {
      const boxes = [],
        fs = compact ? 11 : w < 620 ? 12 : 16;
      x.font = 'bold ' + fs + 'px system-ui,sans-serif';
      x.textBaseline = 'middle';
      x.textAlign = 'center';
      const th = fs + (compact ? 4 : 9),
        maxWidth = compact ? Math.min(56, w / 6 - 4) : w < 620 ? 64 : 104;
      for (const { s, u, v } of points) {
        if (!tags.has(s.id)) {
          // Keep the number of a repeated name readable when the name itself has to be cut.
          const [, base, number = ''] = s.label.match(/^(.*?)( \d+)?$/s),
            chars = Array.from(base);
          let label = s.label;
          while (chars.length > 1 && x.measureText(label).width > maxWidth - 12) {
            chars.pop();
            label = chars.join('') + '…' + number;
          }
          tags.set(s.id, {
            label,
            width: Math.min(maxWidth, Math.ceil(x.measureText(label).width + 13)),
          });
        }
        const tag = tags.get(s.id),
          broken = s.stun > 0;
        const text = broken && !compact ? tag.label + ' · 고장' : tag.label;
        if (v > h + size * 0.4 || v < -size) continue;
        const tw = tag.width + (broken && !compact ? fs * 3 : 0);
        const dy = size * 0.47 + th * 0.55,
          dx = size * 0.34 + tw * 0.5;
        let best,
          cost = Infinity;
        for (const [a, b] of [
          [0, dy],
          [0, -dy],
          [dx, 0],
          [-dx, 0],
          [dx, dy],
          [-dx, dy],
          [dx, -dy],
          [-dx, -dy],
          [0, dy + th + 2],
          [0, -dy - th - 2],
        ]) {
          const left = clamp(u + a - tw / 2, 2, w - tw - 2),
            top = clamp(v + b - th / 2, 1, h - th - 1);
          let score = 0;
          for (const other of boxes)
            if (
              left < other.right + 2 &&
              left + tw + 2 > other.left &&
              top < other.bottom + 2 &&
              top + th + 2 > other.top
            )
              score += 10;
          for (const p of points)
            if (
              Math.abs(p.u - left - tw / 2) < tw / 2 + size * 0.22 &&
              Math.abs(p.v - top - th / 2) < th / 2 + size * 0.34
            )
              score++;
          if (score < cost) {
            cost = score;
            best = { left, top, right: left + tw, bottom: top + th };
          }
          if (!score) break;
        }
        if (compact && cost >= 10 && s.rank > 3) continue;
        boxes.push(best);
        const { left, top } = best,
          c = broken ? '#ff785f' : s.rank === 1 ? '#ffdc69' : s.color;
        x.lineWidth = 1;
        x.strokeStyle = c;
        if (Math.abs(left + tw / 2 - u) > size * 0.3 || Math.abs(top + th / 2 - v) > dy + 2) {
          x.beginPath();
          x.moveTo(u, v);
          x.lineTo(left + tw / 2, top + th / 2);
          x.stroke();
        }
        x.beginPath();
        x.roundRect(left, top, tw, th, 6);
        x.fillStyle = broken ? '#521829f7' : '#080d22eb';
        x.fill();
        x.lineWidth = s.rank === 1 ? 2 : 1;
        x.stroke();
        x.fillStyle = s.rank === 1 ? '#ffe097' : 'white';
        x.fillText(text, left + tw / 2, top + th / 2, tw - 6);
      }
    }
    function draw(game, dt = 0, countdown = '', previous, alpha = 1, wall = dt) {
      if (!w || !h) return;
      // Decoration runs on the clock on the wall, a little slower while time is stretched.
      clock += dt * 0.6 + wall * 0.4;
      const { ships, order, simTime: time } = game,
        n = ships.length;
      const mobile = w < 620;
      const perRow = mobile ? 6 : 12;
      const rows = Math.ceil(n / perRow) || 1;
      const spread = Math.max(0, 1 - time * 1.4);
      const columns = Math.ceil(n / rows) || 1;
      const launchSize = Math.min(
        mobile ? 64 : 116,
        h * 0.2,
        (w * 0.94) / columns,
        n > 20 ? 46 : n > 12 ? 66 : 120,
      );
      const size = launchSize * (1 - (1 - spread) * (mobile ? 0.18 : 0.1));
      const edge = size * 0.42 + 10,
        px = (t) => edge + t * (w - 2 * edge);
      const position = (s) =>
        !previous || s.finished
          ? s.progress
          : Math.abs(s.progress - previous[s.id].progress) > 0.008
            ? s.progress
            : previous[s.id].progress + (s.progress - previous[s.id].progress) * alpha;
      const lead = n ? Math.max(...ships.map((s) => (s.lost ? 0 : position(s)))) : 0,
        nearest = order[1] ? position(order[1]) : lead;
      // Look further ahead when something is coming, and closer when it is about to be decided.
      const stage = game.stage,
        left = 1 - lead,
        last = stage === 'coast' && left < 0.045,
        over = game.finishOrder.length > 0;
      const ahead = stage === 'fort' && game.fort.state === 'here' ? [0.6, 0.91] : stage === 'hole' ? [0.44, 0.84] : game.coasting ? [over ? 0.6 : 0.37 + 0.09 * clamp(1 - left / 0.1, 0, 1), over ? 0.92 : 0.82] : [0.345, 0.78];
      const ease = 1 - Math.exp(-dt * 2.4);
      high += (ahead[0] - high) * ease;
      low += (ahead[1] - low) * ease;
      const watched = order.filter((s) => !s.finished && !s.lost),
        back = watched[last || over ? Math.min(2, watched.length - 1) : watched.length - 1],
        tail = back ? position(back) : lead;
      const wanted = Math.max((mobile ? 0.068 : 0.079) + spread * 0.029 + (stage === 'fort' ? 0.012 : 0), Math.min(0.2, (lead - tail) / (low - high)));
      span = span ? Math.max(wanted, span + (wanted - span) * (wanted > span ? 1 : 1 - Math.exp(-dt * 1.3))) : wanted;
      const target = lead - span * (low - high);
      camera = time ? Math.max(camera, target) : 0;
      if (lead - camera > span * (low - 0.12)) camera = lead - span * (low - 0.12);
      const py = (p) => h * (low - (p - camera) / span);
      scenery.draw((p) => offset + py(p), reduced.matches ? 0 : clock, { x: px(game.hole.x), y: offset + py(game.hole.at) });
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, w, h);
      x.save();
      const side = (s) => (previous ? previous[s.id].x + (s.x - previous[s.id].x) * alpha : s.x);
      if (!reduced.matches && n) {
        const near = last && !over && (lead - nearest < 0.02 || left < 0.02);
        const lens = strike ? 1 - (clock - strike.born) / 0.85 : 0;
        if (lens <= 0 || over || near) strike = null;
        const goal = strike ? (n > 14 ? 1.9 : mobile ? 1.4 : 1.6) : over ? (over && clock - crossed > 0.5 ? 1.12 : zoom) : near ? (n > 14 ? 1.75 : mobile ? 1.22 : 1.42) : 1;
        zoom += (goal - zoom) * (1 - Math.exp(-wall * (strike ? 9 : zoom > goal ? 3.4 : 2.2)));
        const eye = strike ? px(side(strike.ship)) : over ? w / 2 : (px(side(order[0])) + px(side(order[1] || order[0]))) / 2;
        focus += (eye - focus) * (1 - Math.exp(-wall * (strike ? 10 : 3)));
        focus = clamp(focus, w / 2 / zoom, w - w / 2 / zoom);
        const level = strike ? clamp(py(position(strike.ship)), h * 0.2, h * 0.85) : h * high;
        pivot = pivot ? pivot + (level - pivot) * (1 - Math.exp(-wall * (strike ? 10 : 3))) : level;
        x.translate(w / 2, pivot);
        x.scale(zoom, zoom);
        x.translate(-focus, -pivot);
      }
      x.translate(0, shake * Math.cos(clock * 48));
      shake = Math.max(0, shake - wall * 21);
      if (!reduced.matches) {
        for (let i = 0; i < 70; i++) {
          const speed = game.overdrive ? 1.65 : 1;
          const y = ((i * 137 + (camera * h * 5 + clock * (game.coasting ? 60 : 240)) * (1 + (i % 4))) % (h + 110)) - 100;
          x.fillStyle = i % 4 ? '#a3beff56' : '#fff9';
          x.fillRect((i * 149) % w, y, i % 7 ? 1 : 2, time ? (game.coasting ? 0.35 : speed) * (7 + (i % 6) * 6) : 2);
        }
      }
      for (let meters = 0; meters < SpaceRace.length; meters += 250) {
        const y = py(meters / SpaceRace.length);
        if (y < -10 || y > h + 10) continue;
        x.fillStyle = '#ceddff88';
        const mark = meters % 1000 ? 7 : 16;
        x.fillRect(0, y, mark, 2);
        x.fillRect(w - mark, y, mark, 2);
        if (meters && meters % 1000 === 0) {
          x.font = 'bold 11px monospace';
          x.textAlign = 'left';
          x.fillText(meters / 1000 + ' km', 6, y - 6);
        }
      }
      const rowHeight = Math.min(size + 27, (h * 0.56) / rows);
      gate(py(0) - size * 0.57 - spread * (rows - 1) * (rowHeight * 0.68 + 3));
      const line = py(1) - size * 0.45;
      if (game.coasting) dock(game, px, line);
      drawHole(game, px, py);
      const gridShift = spread * (rows - 1) * rowHeight * 0.68;
      drawField(game, px, (p) => py(p) - gridShift, size);
      const points = [];
      for (const s of order) {
        if (s.finished) continue;
        if (s.lost) {
          trails.delete(s.id);
          drawSwallowed(s, game, px, py, size);
          continue;
        }
        const gridX = ((Math.floor(s.pad / rows) + 0.5) * w) / columns;
        const u = gridX * spread + px(side(s)) * (1 - spread),
          v = py(position(s)) + spread * ((s.pad % rows) - (rows - 1) * 0.68) * rowHeight;
        points.push({ s, u, v });
      }
      const spot = (s) => [px(side(s)), py(position(s))];
      spot.size = size;
      drawTanks(game, px, py, size);
      drawFort(game, px, py, previous?.fort ? previous.fort + (game.fort.at - previous.fort) * alpha : game.fort.at, size);
      const hunted = new Set([
        ...game.projectiles.map((p) => p.target),
        ...game.fort.shots.filter((b) => b.t < b.fire).map((b) => b.target),
        ...game.hooks.map((k) => k.on),
      ]);
      for (let i = points.length - 1; i >= 0; i--)
        if (points[i].v < h + size) drawShip(points[i], size, px, py, time, time ? feeling(points[i].s, game, hunted) : countdown ? 'push' : 'calm');
      drawHooks(game, spot);
      drawEffects(px, py, size, game);
      for (const p of game.projectiles) missile(p, px, py, size);
      drawTags(points, size, n > 14);
      champion(game, px, line, size);
      drawWords(px, py, size, spot);
      if (strike) focusLines(px(side(strike.ship)), py(position(strike.ship)), 1 - (clock - strike.born) / 0.85);
      x.restore();
      if (countdown) {
        x.fillStyle = '#03061765';
        x.fillRect(0, 0, w, h);
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.font = '1000 ' + Math.min(w * 0.24, 132) + 'px system-ui';
        x.fillStyle = 'white';
        x.shadowColor = '#875aff';
        x.shadowBlur = 26;
        x.fillText(countdown, w / 2, h * 0.43);
        const go = countdown === 'GO!';
        for (let i = 0; i < 3; i++) {
          x.fillStyle = go ? '#59ffcf' : i <= 3 - Number(countdown) ? '#ff4b51' : '#464566';
          x.shadowColor = x.fillStyle;
          x.beginPath();
          x.arc(w / 2 + (i - 1) * 30, h * 0.43 - Math.min(w * 0.16, 96), 8, 0, tau);
          x.fill();
        }
        x.shadowBlur = 0;
      }
    }
    return {
      draw,
      reset,
      burst,
      boom,
      lean,
      say,
      resize,
      get cameraY() {
        return camera * SpaceRace.length;
      },
    };
  }
  return { create, portrait };
})();
