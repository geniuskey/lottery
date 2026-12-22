// Project the fixed battle onto the floor. Only the floor stretches on tall screens.
const DevilArena = (() => {
  const canvas = document.getElementById('gameCanvas'),
    ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = 2 * Math.PI,
    { boss, robes, palettes } = DevilSprites;
  let width = 1200,
    sy = 1,
    pixel = 1,
    shake = 0,
    effects = [],
    labels = new Map();
  const accents = { dash: '#ff4546', fire: '#ff9d28', bolts: '#55ecff', wave: '#ce7aff' };
  function resize() {
    const box = canvas.getBoundingClientRect();
    width = Math.max(1, box.width);
    pixel = (Math.min(2, devicePixelRatio, 2100 / width) * width) / 1200;
    canvas.width = Math.round(1200 * pixel);
    canvas.height = Math.round((box.height * 1200 * pixel) / width);
    sy = canvas.height / (900 * pixel);
    labels.clear();
  }
  function reset() {
    effects = [];
    shake = 0;
    labels.clear();
  }

  // Small radial light textures are reused for the braziers, fire and eyes.
  const lights = {};
  function glow(x, y, w, h, color) {
    if (!lights[color]) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d'),
        paint = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      paint.addColorStop(0, color);
      paint.addColorStop(1, color + '00');
      g.fillStyle = paint;
      g.fillRect(0, 0, 128, 128);
      lights[color] = c;
    }
    ctx.drawImage(lights[color], x - w / 2, y - h / 2, w, h);
  }
  function oval(x, y, w, h, fill, line, thick = 3) {
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, tau);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (line) {
      ctx.strokeStyle = line;
      ctx.lineWidth = thick;
      ctx.stroke();
    }
  }
  function ambience(t) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.26 + Math.sin(t * 8) * 0.08;
    for (const x of [48, 1152]) glow(x, 124 * sy, 209, 195, '#ff711e');
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < 70; i++) {
      const f = (i * 0.618 + t * (0.07 + (i % 4) * 0.018)) % 1;
      const x = ((i * 137) % 1200) + Math.sin(t * 2 + i) * 16;
      const y = (875 - f * 560) * sy;
      ctx.fillStyle = i % 3 ? '#ff5c19' : '#ffb239';
      const r = (1 - f) * ((i % 4) + 2);
      ctx.fillRect(x, y, r, r * 1.5);
    }
    ctx.restore();
  }

  function attack(d, t) {
    const progress = 1 - d.stateTimer / d.charge;
    const col = accents[d.attack];
    ctx.save();
    ctx.scale(1, sy);
    ctx.beginPath();
    ctx.rect(0, 245, 1200, 563);
    ctx.clip();
    if (d.state === 'WAVE' || d.attack === 'wave') {
      const r = d.state === 'WAVE' ? d.wave : 150 - 96 * progress;
      oval(d.x, d.y, r, r, col + '1a', col + '66', 38);
      oval(d.x, d.y, r, r, null, col, 18);
      oval(d.x, d.y, r, r, null, '#ffefff', 6);
      oval(d.x, d.y, Math.abs(r - 28), Math.abs(r - 28), null, col);
    } else if (d.attack === 'dash') {
      const r = d.radius;
      ctx.translate(d.x, d.y);
      ctx.rotate(d.dashAngle);
      ctx.fillStyle = d.stateTimer <= 18 ? '#ff26178f' : '#ff17464d';
      ctx.fillRect(0, -r, 1300, r * 2);
      ctx.strokeStyle = '#ff6247';
      ctx.lineWidth = 5;
      ctx.strokeRect(0, -r, 1300, r * 2);
      ctx.strokeStyle = '#ffe38e';
      ctx.lineWidth = 8;
      ctx.beginPath();
      for (let x = (t * 275) % 88; x < 1300; x += 88) {
        ctx.moveTo(x, -27);
        ctx.lineTo(x + 23, 0);
        ctx.lineTo(x, 27);
      }
      ctx.stroke();
    } else
      for (const { x, y, radius: r } of d.zones) {
        if (d.attack === 'fire') {
          oval(x, y, r, r, '#ff4b1947', col, 4);
          oval(x, y, r * progress, r * progress, '#ff551c54', '#ffda55', 5);
          ctx.strokeStyle = '#fff3a2';
          ctx.lineWidth = 4;
          ctx.beginPath();
          for (let j = 0; j < 4; j++) {
            const a = (j * tau) / 4 + t * 1.4;
            ctx.arc(x, y, r - 13, a, a + 1);
            ctx.stroke();
            ctx.beginPath();
          }
        } else {
          ctx.fillStyle = '#13c4ff38';
          ctx.fillRect(x - r, 245, 2 * r, 563);
          ctx.strokeStyle = col;
          ctx.lineWidth = 3;
          ctx.strokeRect(x - r, 245, 2 * r, 563);
          ctx.fillStyle = '#9bffff52';
          ctx.fillRect(x - r * progress, 245, 2 * r * progress, 563);
        }
      }
    ctx.restore();
    if (d.attack === 'fire' && progress > 0.45) {
      for (const z of d.zones) {
        const h = (1 - progress) * 820;
        const x = z.x + h * 0.42,
          y = (z.y - h) * sy;
        for (let i = 5; i >= 0; i--) {
          const r = 31 - i * 5;
          oval(x + 9 * i, y - i * 21, r, r, i === 0 ? '#fffbb8' : i < 3 ? '#ffbc1b' : '#ff401b');
        }
        glow(x, y, 148, 148, '#ff801c');
      }
    }
  }
  function contact(e, d) {
    if (e.type === 'hit') {
      const { x, y, alive } = e.p;
      effects.push({ x, y, age: 0, type: 'hit', ko: !alive });
      shake = Math.max(shake, alive ? 5 : 10);
    } else if (e.type === 'launch' && d.attack === 'wave') {
      shake = 10;
    } else if (e.type === 'impact' && e.attack !== 'wave') {
      shake = Math.max(shake, 7);
      const zones = e.attack === 'dash' ? [{ x: d.x, y: d.y, radius: 98 }] : e.zones;
      for (const zone of zones) effects.push({ ...zone, type: e.attack, age: 0 });
    }
  }
  function impact(f, crowded) {
    const { x, y, age: a, type, ko, radius } = f;
    const life = type === 'hit' ? 0.78 : 0.38;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - (a / life) ** 2);
    if (type === 'bolts') {
      ctx.fillStyle = '#60edff80';
      ctx.fillRect(x - radius, 245 * sy, radius * 2, 563 * sy);
      ctx.beginPath();
      ctx.moveTo(x, 180 * sy);
      for (let j = 0; j < 17; j++)
        ctx.lineTo(x + Math.sin(j * 19.9 + Math.floor(25 * a)) * 40, (200 + j * 38) * sy);
      ctx.strokeStyle = '#2fd7ff';
      ctx.lineWidth = 26;
      ctx.stroke();
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 9;
      ctx.stroke();
    } else {
      ctx.translate(x, y * sy);
      if (type !== 'hit') {
        const r = radius * (0.45 + 1.9 * a);
        oval(0, 0, r, r * sy, '#ff470944', '#ffb522', 10);
        glow(0, -35, r * 2, r * 2, '#ff6521');
      }
      for (let j = 0; j < (type === 'hit' ? (crowded ? 4 : 10) : 21); j++) {
        const v = (type === 'hit' ? 165 : 290) + (j % 5) * 48;
        ctx.fillStyle = ['#ff5126', '#ffbd32', '#fffee4'][j % 3];
        ctx.fillRect(Math.cos(j * 2.4) * a * v, Math.sin(j * 2.4) * a * v - 220 * a + 460 * a * a, 7, 12);
      }
      if (type === 'hit' && !crowded) {
        const text = ko ? 'K.O.' : '−1';
        ctx.font = '900 ' + Math.max(32, 15000 / width) + 'px Arial';
        ctx.textAlign = 'center';
        ctx.lineWidth = 8;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#2a0920';
        ctx.fillStyle = ko ? '#ff6b53' : '#ffeb92';
        ctx.strokeText(text, 0, -48 - a * 85);
        ctx.fillText(text, 0, -48 - a * 85);
      }
    }
    ctx.restore();
    return a < life;
  }

  function demon(d, t, ready, finished) {
    const aim = d.state === 'AIMING',
      dash = d.state === 'DASHING';
    const u = (ready ? 4.9 : 3.64) * Math.min(1.15, sy);
    const pose = Math.round(2 + 2 * Math.sin(t * (aim ? 12 : 5)));
    const sprite = boss[Number(aim || dash)][pose];
    const x = d.x,
      y = d.y * sy;
    ctx.save();
    if (finished) ctx.globalAlpha = 0.25;
    oval(x, y + u * 15, u * 22, u * 6, '#11071bb8');
    if (dash && !reduced.matches) {
      for (let i = 4; i > 0; i--) {
        ctx.globalAlpha = 0.5 - i * 0.1;
        ctx.drawImage(
          sprite,
          x - i * 32 * Math.cos(d.dashAngle) - 35 * u,
          y - i * 32 * Math.sin(d.dashAngle) * sy - 30 * u,
          u * 70,
          u * 50,
        );
      }
      ctx.globalAlpha = 1;
    }
    const windup = aim ? 1 - d.stateTimer / d.charge : 0;
    const slam =
      aim && d.attack === 'wave' && !reduced.matches ? Math.sin(windup * windup * Math.PI) * 95 : 0;
    ctx.translate(x + (!reduced.matches ? Math.sin(t * 123) * d.shake : 0), y + Math.sin(t * 4) * 6 - slam);
    if (dash) ctx.rotate(0.23 * Math.cos(d.dashAngle));
    ctx.scale(u, u);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= 0.6;
    glow(0, -6, 72, 61, aim ? accents[d.attack] : '#ff3128');
    ctx.globalAlpha = finished ? 0.25 : 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(sprite, -35, -30);
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      glow(side * 5, aim ? -10 : -12, 11, 7, '#ff6c05');
      if (aim) glow(side * 15, -6, 17, 16, accents[d.attack]);
    }
    ctx.restore();
  }
  function nameplate(p, compact) {
    const key = p.ticket + ':' + compact;
    if (labels.has(key)) return labels.get(key);
    const c = document.createElement('canvas');
    const g = c.getContext('2d');
    const font = Math.max(compact ? 16 : 23, ((compact ? 10 : 12) * 1200) / width);
    const style = '800 ' + font + 'px -apple-system, "Apple SD Gothic Neo", sans-serif';
    const chars = Array.from(p.name);
    const text = compact ? String(p.ticket) : chars.length > 7 ? chars.slice(0, 6).join('') + '…' : p.name;
    g.font = style;
    const w = Math.ceil(Math.min(g.measureText(text).width, font * 6) + font * 0.8),
      h = Math.ceil(font * 1.4);
    c.width = w * 2;
    c.height = h * 2;
    g.scale(2, 2);
    g.fillStyle = '#110b20ed';
    g.beginPath();
    g.roundRect(0, 0, w, h, 5);
    g.fill();
    g.font = style;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'white';
    g.fillText(text, w / 2, h * 0.54, w - font * 0.6);
    labels.set(key, c);
    return c;
  }
  function mage(p, t, ready, size, marked) {
    const x = p.x,
      y = p.y * sy;
    const phase = t * (ready ? 3.8 : 16) + p.ticket * 2;
    const stride = ready ? 1 : Math.round(Math.sin(phase) + 1);
    const sprite = robes[(p.ticket - 1) % robes.length][stride];
    const lift = Math.sin((p.jump * Math.PI) / 22) * 85;
    const h = size * 30;
    ctx.save();
    if (p.jump) glow(x, y + h * 0.42, size * 35, size * 8, palettes[(p.ticket - 1) % robes.length][3]);
    oval(x, y + h * 0.45, size * 12, size * 3, '#0c051ac2', marked ? '#ff4b44' : null, 5);
    if (p.roll && !reduced.matches) {
      for (let i = 3; i > 0; i--) {
        ctx.globalAlpha = (4 - i) * 0.09;
        ctx.drawImage(sprite, x - 11 * size - i * p.vx * 2, y - h * 0.5 - i * p.vy * 2 * sy, 22 * size, h);
      }
      ctx.globalAlpha = 1;
    }
    ctx.translate(x, y - lift + Math.sin(phase) * size);
    if (marked) {
      glow(0, 0, h * 1.5, h * 1.5, '#ff4534');
      ctx.fillStyle = '#fff488';
      ctx.beginPath();
      ctx.moveTo(-13, -h * 0.79);
      ctx.lineTo(13, -h * 0.79);
      ctx.lineTo(0, -h * 0.61);
      ctx.fill();
    }
    if (p.roll && !reduced.matches) ctx.rotate(tau * (p.roll / 18) * Math.sign(-p.vx));
    if (p.hitFlash > 0) ctx.rotate(-p.vx * 0.024);
    if (p.vx < -0.1 || (ready && p.x > 600)) ctx.scale(-1, 1);
    if (!reduced.matches && p.hitFlash % 6 > 3) ctx.globalAlpha = 0.5;
    ctx.drawImage(sprite, -size * 11, -h * 0.5, size * 22, h);
    ctx.restore();
  }
  function tag(p, size, compact, focus, finished) {
    if (focus || finished) {
      const r = size * 14 + 10;
      oval(p.x, p.y * sy, r, r * 1.3, null, '#ffcf37', 6);
      ctx.fillStyle = '#ffe85c';
      ctx.font = '900 ' + Math.max(28, 17000 / width) + 'px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(finished ? '♛' : '★', p.x, p.y * sy - r * 1.4);
    }
    const plate = nameplate(p, compact);
    const w = plate.width / 2,
      h = plate.height / 2;
    const x = Math.max(4, Math.min(1196 - w, p.x - w / 2));
    const y = Math.min(808 * sy - h, p.y * sy + size * 16);
    ctx.drawImage(plate, x, y, w, h);
    const length = Math.max(39, size * 20, ((compact ? 14 : 21) * 1200) / width),
      left = p.x - length / 2;
    const top = p.y * sy - size * 16 - 9;
    ctx.fillStyle = '#10091f';
    ctx.fillRect(left - 3, top - 3, length + 6, 13);
    ctx.fillStyle = p.hp / p.maxHp > 0.5 ? '#55ffc3' : p.hp > 1 ? '#ffcd47' : '#ff5863';
    const seg = length / p.maxHp;
    for (let i = 0; i < p.hp; i++) ctx.fillRect(left + i * seg, top, seg - 2, 7);
  }
  function draw(b, ready, finished, t, dt, focus) {
    if (reduced.matches) t = 0;
    const alive = b.alive.sort((a, b) => a.y - b.y);
    const d = b.boss;
    const size =
      (alive.length > 32 ? 1.48 : alive.length > 12 ? 2.05 : alive.length > 8 ? 2.6 : ready ? 3.86 : 3.02) *
      Math.min(1.21, sy);
    const compact = alive.length > (width < 620 ? 8 : 13);
    const target = alive.find((p) => p.ticket === focus);
    const crowd = alive.filter((p) => p !== target);
    ctx.setTransform(pixel, 0, 0, pixel, 0, 0);
    ctx.clearRect(0, 0, 1200, 900 * sy);
    ctx.imageSmoothingEnabled = false;
    shake = Math.max(0, shake - dt * 41);
    if (!reduced.matches) ctx.translate(Math.sin(128 * t) * shake, Math.cos(99 * t) * shake);
    ambience(t);
    if (!finished && ['AIMING', 'DASHING', 'WAVE'].includes(d.state)) attack(d, t);
    for (const f of effects) f.age += dt;
    effects = effects.filter((f) => f.type === 'hit' || impact(f, compact));
    demon(d, t, ready, finished);
    const marked = !finished && d.state === 'AIMING' && d.attack === 'dash' ? d.target : null;
    for (const p of crowd) mage(p, t, ready, size, marked === p);
    ctx.imageSmoothingEnabled = true;
    for (const p of crowd) tag(p, size, compact, false, finished);
    if (target) {
      ctx.imageSmoothingEnabled = false;
      mage(target, t, ready, size, marked === target);
      ctx.imageSmoothingEnabled = true;
      tag(target, size, false, true, finished);
    }
    effects = effects.filter((f) => f.type !== 'hit' || impact(f, compact));
  }
  return { resize, reset, contact, draw, accents };
})();
