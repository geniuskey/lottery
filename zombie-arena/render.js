class ArenaView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.labels = new Map();
    this.yard = new Image();
    this.yard.src = 'cemetery.webp';
    this.yard.onload = () => this.ready?.();
    this.resize();
    this.glow = actors.sheet(100);
    const g = this.glow.getContext('2d');
    const light = g.createRadialGradient(50, 50, 0, 50, 50, 50);
    light.addColorStop(0, '#bc83ffb0');
    light.addColorStop(1, '#8c40ff00');
    g.fillStyle = light;
    g.fillRect(0, 0, 100, 100);
  }

  resize() {
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    const dpr = Math.min(2, devicePixelRatio, 2000 / Math.max(this.w, this.h)) * Pace.quality;
    this.canvas.width = Math.ceil(this.w * dpr);
    this.canvas.height = Math.ceil(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.labels.clear();
    this.rings = [];
    this.unit = Math.min(this.w / 1100, this.h / 900);
    // A new window size must not throw the camera out of the picture.
    if (this.camera) Object.assign(this.camera, { x: this.w / 2, y: this.h / 2 });
    else this.clear();
  }

  // The physics circle is projected onto the floor. Cache the luminous edge
  // and each of its stone markers instead of restroking them on every tick.
  ring(warning) {
    const i = Number(warning);
    if (this.rings[i]) return this.rings[i];
    const image = actors.sheet(1600, 960);
    const c = image.getContext('2d');
    c.translate(800, 480);
    const color = warning ? '#ff4865' : '#9356ff';
    const core = warning ? '#ffca8d' : '#d5acff';
    function line(r, width, stroke) {
      c.beginPath();
      c.ellipse(0, 0, r, r * 0.6, 0, 0, Math.PI * 2);
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke();
    }
    line(720, 24, '#0d062566');
    line(720, 15, color + '44');
    c.shadowColor = color;
    c.shadowBlur = 20;
    line(720, 6, color);
    line(720, 2, core);
    c.shadowBlur = 0;
    c.setLineDash([12, 13]);
    line(696, 3, color + 'b0');
    c.setLineDash([]);
    for (let j = 0; j < 32; j++) {
      const a = (j * Math.PI) / 16;
      c.save();
      c.translate(720 * Math.cos(a), 432 * Math.sin(a));
      c.scale(1, 0.72);
      c.rotate(a);
      const size = j % 4 === 0 ? 21 : 8;
      c.rotate(Math.PI / 4);
      c.fillStyle = '#24133e';
      c.strokeStyle = color;
      c.lineWidth = 3;
      c.fillRect(-size / 2, -size / 2, size, size);
      c.strokeRect(-size / 2, -size / 2, size, size);
      c.fillStyle = core;
      c.fillRect(-size / 5, -size / 5, size * 0.4, size * 0.4);
      c.restore();
    }
    this.rings[i] = image;
    return image;
  }

  label(name, color, size, maxWidth) {
    const key = [name, color, size, maxWidth].join('/');
    if (this.labels.has(key)) return this.labels.get(key);
    const font = '700 ' + size * 2 + 'px Galmuri, system-ui';
    const canvas = actors.sheet(1);
    const c = canvas.getContext('2d');
    c.font = font;
    const chars = Array.from(name);
    let short = name;
    while (chars.length > 1 && c.measureText(short).width > maxWidth * 2) {
      chars.splice(Math.floor(chars.length / 2), 1);
      const middle = Math.ceil(chars.length / 2);
      short = chars.slice(0, middle).join('') + '…' + chars.slice(middle).join('');
    }
    canvas.width = Math.ceil(c.measureText(short).width) + 18;
    canvas.height = size * 3 + 8;
    c.font = font;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.strokeStyle = '#10091f';
    c.lineWidth = 8;
    c.strokeText(short, canvas.width / 2, canvas.height / 2);
    c.fillStyle = color;
    c.fillText(short, canvas.width / 2, canvas.height / 2);
    this.labels.set(key, canvas);
    return canvas;
  }

  // ------------------------------------------------------------ small things
  spray(x, y, count, colors, { speed = 160, up = 120, g = 420, life = 0.6, size = 5 } = {}) {
    if (this.reduced) return;
    const k = this.unit;
    for (let i = 0; i < count && this.chips.length < 360; i++) {
      const a = Math.random() * Math.PI * 2,
        v = speed * (0.3 + Math.random() * 0.7) * k;
      this.chips.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * 0.6 - up * k * (0.4 + Math.random()),
        g: g * k,
        t: 0,
        life: life * (0.6 + Math.random() * 0.8),
        size: Math.max(2, size * k * (0.7 + Math.random() * 0.7)),
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }
  say(text, e, color = '#fff', size = 24, life = 0.95) {
    if (!text || this.words.some((w) => w.text === text && w.t < 0.4)) return;
    if (this.words.length > 3) this.words.shift();
    this.words.push({ text, e: { x: e.x, y: e.y, z: e.z || 0 }, color, size, life, t: 0 });
  }
  clear() {
    this.chips = [];
    this.words = [];
    this.camera = { x: this.w / 2, y: this.h / 2, zoom: 1 };
    this.shake = this.flash = this.dawn = this.gloom = 0;
    this.after = 0;
    this.clock = 0;
    this.ashed = false;
    this.door = null;
  }
  at(e) {
    return {
      x: this.cx + (e.x / 500) * this.rx,
      y: this.cy + (e.y / 500) * this.ry,
    };
  }
  // The picture answers to what happens. It never decides anything.
  react(e, sim, word) {
    const p = e.p && this.at(e.p);
    const few = sim.left <= 12;
    const quake = (v) => (this.shake = Math.max(this.shake, v));
    const hue = e.p && actors.colors[e.p.index % actors.colors.length];
    const tell = (key, color, size, life) => few && this.say(word(key), e.p, color, size, life);
    if (e.type === 'grab') quake(3);
    else if (e.type === 'shake' || e.type === 'rescue' || e.type === 'immune') {
      this.spray(p.x, p.y - 20, 10, ['#fff', '#ffe05d', hue], { speed: 240 });
      tell(e.type, e.type === 'immune' ? '#8effd2' : '#fff692', 25);
      quake(4);
    } else if (e.type === 'bite') {
      this.spray(p.x, p.y - 26, 14, ['#caff62', '#6fe04c', '#ff476c'], { speed: 220 });
      tell('bitten', '#caff62', 28);
      quake(6);
    } else if (e.type === 'shove' || e.type === 'elbow') {
      tell(e.type, '#ffcc66', 25);
      quake(3);
    } else if (e.type === 'snatch') {
      this.spray(p.x, p.y - 20, 12, ['#38e8a0', '#fff'], { speed: 200 });
      tell('snatch', '#8effd2', 25);
    } else if (e.type === 'cure') {
      this.spray(p.x, p.y - 26, 20, ['#38e8a0', '#a8ffd8', '#fff'], { speed: 230, up: 200 });
      tell('cure', '#8effd2', 27);
    } else if (e.type === 'turn') {
      this.spray(p.x, p.y - 26, 26, ['#ff476c', '#caff62', '#7a2bd0'], { speed: 300, up: 200, size: 6 });
      quake(9);
      if (!e.last) tell('groan', '#ff7a89', 26);
    } else if (e.type === 'friend') tell('friend', '#ff9db0', 23, 1.4);
    else if (e.type === 'bang') quake(5 + 8 * (1 - e.hp));
    else if (e.type === 'desert') tell('desert', '#ffcc66', 24);
    else if (e.type === 'reach') quake(6);
    else if (e.type === 'burst') {
      const g = this.at(Outbreak.gate);
      this.door = { t: 0 };
      this.spray(g.x, g.y - 20 * this.unit, 46, ['#4b4270', '#8d82bd', '#2a2146', '#ffb556'], {
        speed: 520,
        up: 260,
        size: 9,
        life: 0.9,
      });
      quake(20);
      this.flash = 0.45;
    } else if (e.type === 'leap') tell('leap', '#ff9db0', 22, 0.6);
    else if (e.type === 'smack') {
      this.spray(p.x + (e.by.x > e.p.x ? 30 : -30) * this.unit, p.y - 40 * this.unit, 14, ['#fff', '#ffe05d', '#caff62'], { speed: 320 });
      this.say(word('smack'), e.p, '#fff692', 30, 0.6);
      quake(9);
    } else if (e.type === 'both') {
      for (const q of [e.p, e.rival]) {
        const at = this.at(q);
        this.spray(at.x, at.y - 30, 22, ['#caff62', '#ff476c', '#6fe04c'], { speed: 300, up: 200 });
      }
      quake(20);
      this.flash = 0.5;
    } else if (e.type === 'pull') {
      tell('pull', '#ffcc66', 28);
      quake(6);
    } else if (e.type === 'ankle') {
      this.spray(p.x, p.y, 14, ['#5b4b86', '#372a5c', '#8fe070'], { speed: 180 });
      tell('ankle', '#caff62', 26);
      quake(6);
    } else if (e.type === 'reach2') tell('grasp', '#8effd2', 30, 1.1);
    else if (e.type === 'win')
      for (const q of sim.humans.slice(0, 5)) {
        const at = this.at(q);
        this.spray(at.x, at.y - 60 * this.unit, 44, ['#ff4169', '#a86bff', '#55d9ff', '#ffe05d', '#65ff9c'], {
          speed: 420,
          up: 330,
          life: 1.7,
          size: 8,
        });
      }
  }

  // --------------------------------------------------------------- the gate
  gate(sim, t) {
    const c = this.ctx,
      g = this.at(Outbreak.gate),
      wide = this.w * 0.208,
      tall = this.h * 0.125;
    const left = g.x - wide / 2,
      top = g.y - tall + this.h * 0.012;
    if (sim.broken) {
      // An open wound where the gate used to be, and the pieces on the ground.
      c.fillStyle = '#0b0719';
      c.fillRect(left, top + tall * 0.12, wide, tall * 0.88);
      if (this.dawn > 0.01) {
        // The morning also comes in through the open gateway.
        c.globalAlpha = this.dawn;
        c.fillStyle = '#ffd08a';
        c.fillRect(left, top + tall * 0.12, wide, tall * 0.88);
      }
      c.globalAlpha = 0.5 + 0.1 * Math.sin(t * 5);
      c.drawImage(this.glow, left - wide * 0.1, top - tall * 0.3, wide * 1.2, tall * 1.8);
      c.globalAlpha = 1;
      const u = this.door ? Math.min(1, (this.door.t += this.dt) / 0.45) : 1;
      for (const side of [-1, 1]) {
        c.save();
        c.translate(g.x + side * wide * (0.25 + 0.42 * u), g.y + this.h * 0.03 * u - Math.sin(u * Math.PI) * tall * 0.9);
        c.rotate(side * (1.35 * u));
        c.globalAlpha = 0.95;
        this.wing(-wide * 0.2, -tall * 0.5, wide * 0.4, tall * 0.9);
        c.restore();
      }
      return;
    }
    const S = sim.siege;
    const strain = S && S.phase === 'hold' ? 1 - S.hp : 0;
    const kick = strain && !this.reduced ? Math.max(0, Math.cos(((S.t - 20) / 40) * Math.PI * 2)) ** 6 : 0;
    for (const side of [-1, 1]) {
      c.save();
      c.translate(g.x + (side * wide) / 2, 0);
      const bend = 1 - 0.1 * strain - 0.1 * kick;
      c.transform(1, side * -0.12 * (strain * 0.6 + kick), 0, 1, 0, kick * 6 * this.unit);
      this.wing(side < 0 ? 0 : (-wide / 2) * bend, top, (wide / 2) * bend, tall);
      c.restore();
    }
    if (strain) {
      // Planks across the middle, and the cracks in them.
      const y = top + tall * 0.52 + kick * 5 * this.unit;
      const h = tall * 0.13;
      c.fillStyle = '#0c081e';
      c.fillRect(left + wide * 0.08, y - 2, wide * 0.84, h + 4);
      c.fillStyle = strain > 0.6 && kick > 0.4 ? '#ffb27a' : '#a46a3e';
      c.fillRect(left + wide * 0.08 + 2, y, wide * 0.84 - 4, h);
      c.fillStyle = '#0c081e';
      for (let i = 0; i < strain * 9; i++)
        c.fillRect(left + wide * (0.14 + ((i * 0.37) % 0.72)), y + (i % 2) * h * 0.4, 3, h * 0.7);
    }
  }
  wing(x, y, w, h) {
    const c = this.ctx,
      line = Math.max(2, w * 0.045);
    c.fillStyle = '#080516';
    c.fillRect(x, y, w, line * 2);
    c.fillRect(x, y + h - line * 2.4, w, line * 2.4);
    c.fillRect(x, y + h * 0.44, w, line * 1.6);
    const bars = 6;
    for (let i = 0; i <= bars; i++) {
      const bx = x + (i * (w - line)) / bars;
      c.fillStyle = '#080516';
      c.fillRect(bx - 1, y - h * 0.08, line + 2, h * 1.08);
      c.fillStyle = '#5a4f86';
      c.fillRect(bx, y - h * 0.08, line * 0.5, h * 1.06);
    }
    c.fillStyle = '#7568a8';
    c.fillRect(x, y, w, Math.max(1, line * 0.6));
  }

  // ------------------------------------------------------------- the camera
  lens(sim, playing, finished) {
    const mid = { x: this.w / 2, y: this.h / 2, zoom: 1, rate: 3 };
    if (!playing || this.reduced) return mid;
    const D = sim.duel,
      few = sim.left <= 9;
    const look = (list, zoom, rate, lift = 26) => {
      let x = 0,
        y = 0;
      for (const e of list) {
        const p = this.at(e);
        x += p.x / list.length;
        y += p.y / list.length;
      }
      return { x, y: y - lift * this.unit, zoom, rate };
    };
    if (finished) {
      const w = D ? (D.a.isZombie ? D.b : D.a) : sim.humans[0];
      return this.after < 0.9 ? look([D.a, D.b], 1.9, 4) : look([w], 1.9, 2.6, 110);
    }
    if (D) {
      if (D.phase === 'gather') return look([D.a, D.b], 1.25, 2);
      if (D.phase === 'stand') return look([D.a, D.b], 1.6, 3);
      if (D.phase === 'fallen') return D.t < 40 ? look([D.a, D.b], 1.6, 4) : look([D.a, D.b, D.vial || D.a, D.vial || D.b], 1.42, 3);
      if (D.phase === 'race') {
        const u = Math.max(...D.pos);
        return look([D.a, D.b, D.vial], 1.45 + 0.4 * u, 3);
      }
      return look([D.a, D.b], 2.1, 4, 60);
    }
    const S = sim.siege;
    if (S) return look([Outbreak.gate, { x: 28, y: -340 }], S.phase === 'hold' ? 1.5 + 0.2 * (1 - S.hp) : 1.2, 2.4, 0);
    if (sim.broken && sim.tick - sim.broken < 70) return look([{ x: 28, y: -300 }], 1.25, 2.5);
    if (few) {
      const held = sim.humans.find((h) => h.state === 'held');
      if (held) return look([held, { x: 0, y: 0 }], 1.24, 2);
      // Shut the picture down to where the living are.
      const list = sim.humans;
      let span = 0;
      const m = look(list, 1, 1.4);
      for (const h of list) {
        const p = this.at(h);
        span = Math.max(span, Math.abs(p.x - m.x) / this.w, Math.abs(p.y - m.y) / this.h);
      }
      return { ...m, zoom: Math.max(1.04, Math.min(1.32, 0.36 / (span + 0.1))) };
    }
    return mid;
  }
  follow(to) {
    const k = this.camera,
      u = 1 - Math.exp(-this.dt * to.rate);
    k.zoom += (to.zoom - k.zoom) * u;
    const hw = this.w / 2 / k.zoom,
      hh = this.h / 2 / k.zoom;
    k.x = Math.max(hw, Math.min(this.w - hw, k.x + (to.x - k.x) * u));
    k.y = Math.max(hh, Math.min(this.h - hh, k.y + (to.y - k.y) * u));
  }
  veil(color, alpha, inner = 0.3) {
    if (alpha < 0.02) return;
    const c = this.ctx,
      w = this.w,
      h = this.h;
    this.shades ||= {};
    if (!this.shades[color]) {
      const image = actors.sheet(96);
      const g = image.getContext('2d');
      const v = g.createRadialGradient(48, 52, 48 * inner, 48, 48, 66);
      v.addColorStop(0, color + '00');
      v.addColorStop(1, color + 'ff');
      g.fillStyle = v;
      g.fillRect(0, 0, 96, 96);
      this.shades[color] = image;
    }
    c.imageSmoothingEnabled = true;
    c.globalAlpha = Math.min(1, alpha);
    c.drawImage(this.shades[color], 0, 0, w, h);
    c.globalAlpha = 1;
  }

  // Everything around one figure's head: struggle, poison, a dose in the pocket.
  badge(e, x, y, s, sim, t) {
    const c = this.ctx;
    if (e.state === 'held' && e.long) {
      const w = Math.max(30, s * 0.95),
        h = Math.max(6, s * 0.11),
        u = 1 - e.t / e.long;
      // The balance swings all the time and only settles at the very end.
      const v = 0.5 + 0.34 * Math.sin(t * 13 + e.index) * (1 - u * 0.8) + (e.free ? 0.5 : -0.5) * u ** 4;
      c.fillStyle = '#0c081e';
      c.fillRect(x - w / 2 - 2, y - s * 1.32 - 2, w + 4, h + 4);
      c.fillStyle = '#ff4263';
      c.fillRect(x - w / 2, y - s * 1.32, w, h);
      c.fillStyle = '#8ef56b';
      c.fillRect(x - w / 2, y - s * 1.32, w * Math.max(0.03, Math.min(0.97, v)), h);
    }
    if (e.poison) {
      const u = e.poison / e.full,
        w = Math.max(22, s * 0.7),
        h = Math.max(4, s * 0.08),
        top = y - s * 1.17;
      const hurry = e.poison < 120 && Math.floor(t * 8) % 2;
      c.fillStyle = '#0c081e';
      c.fillRect(x - w / 2 - 2, top - 2, w + 4, h + 4);
      c.fillStyle = hurry ? '#fff' : u > 0.5 ? '#caff62' : u > 0.25 ? '#ffce45' : '#ff4263';
      c.fillRect(x - w / 2, top, w * u, h);
    }
    if (e.dose) {
      const k = Math.max(1, Math.round(s / 34));
      c.drawImage(actors.vial, x + s * 0.32, y - s * 0.5, 9 * k, 12 * k);
    }
  }

  draw(sim, playing, now) {
    const c = this.ctx,
      w = this.w,
      h = this.h;
    this.dt = Math.min(0.05, Math.max(0, (now - (this.lastNow ?? now)) / 1000));
    this.lastNow = now;
    const finished = playing && sim.left === sim.goal;
    this.clock += this.dt;
    if (finished) this.after += this.dt;
    const t = playing ? (finished ? sim.time + this.after : sim.time) : this.reduced ? 0 : now / 1000;
    const D = playing ? sim.duel : null;
    this.unit = Math.min(w / 1100, h / 900);
    this.cx = w * 0.5;
    this.cy = h * 0.645;
    this.rx = w * 0.45;
    this.ry = h * 0.285;
    const { cx, cy, rx, ry } = this;
    this.follow(this.lens(sim, playing, finished));
    const zoom = this.camera.zoom;
    this.shake = Math.max(0, this.shake - this.dt * 34);
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, h / 2);
    if (!this.reduced) {
      const k = this.shake * Math.min(1, this.unit * 1.4);
      c.translate(Math.sin(now * 0.11) * k, Math.cos(now * 0.131) * k);
    }
    c.scale(zoom, zoom);
    c.translate(-this.camera.x, -this.camera.y);
    if (this.yard.complete && this.yard.naturalWidth) c.drawImage(this.yard, 0, 0, w, h);
    // Behind the skyline the night gives in, minute by minute.
    const morning = D ? Math.min(1, D.total / 620) * 0.55 + (finished ? Math.min(0.45, this.after * 0.5) : 0) : 0;
    this.dawn += (morning - this.dawn) * Math.min(1, this.dt * 3);
    if (this.dawn > 0.01) {
      const sky = c.createLinearGradient(0, 0, 0, h * 0.42);
      sky.addColorStop(0, '#ff7a4a00');
      sky.addColorStop(0.55, '#ff8f55aa');
      sky.addColorStop(0.92, '#ffd98aff');
      sky.addColorStop(1, '#ffd98a00');
      c.globalCompositeOperation = 'screen';
      c.globalAlpha = this.dawn;
      c.fillStyle = sky;
      c.fillRect(0, 0, w, h * 0.42);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
    const r = sim.radius / 500;
    const hot = sim.phase >= 1 || !!sim.siege;
    // Poisonous fog fills whatever the circle no longer covers.
    if (sim.broken && !D) {
      c.beginPath();
      c.rect(-10, h * 0.33, w + 20, h * 0.7);
      c.ellipse(cx, cy, rx * r, ry * r, 0, 0, Math.PI * 2, true);
      c.fillStyle = '#3b8a4b';
      c.globalAlpha = Math.min(0.42, 0.14 + 0.1 * sim.phase);
      c.fill();
      c.globalAlpha = 1;
    }
    this.gloom += ((D ? 1 : 0) - this.gloom) * Math.min(1, this.dt * 2);
    c.imageSmoothingEnabled = true;
    if (!D) {
      const rw = (rx * r) / 0.9,
        rh = (ry * r) / 0.9;
      c.drawImage(this.ring(hot), cx - rw, cy - rh, rw * 2, rh * 2);
      for (let i = 0; i < 12; i++) {
        const a = t * 0.32 + (i * Math.PI) / 6;
        c.drawImage(this.glow, cx + Math.cos(a) * rx * r - 32, cy + Math.sin(a) * ry * r - 18, 64, 36);
      }
    }
    c.imageSmoothingEnabled = false;
    // Drifting sparks and small glints around the fence.
    for (let i = 1; i <= 65; i++) {
      const x = ((i * 0.618) % 1) * w + 7 * Math.sin(t + i);
      const y = h * (1 - ((i * 0.371 + t * 0.031) % 1));
      const sz = i % 4 === 0 ? 3 : 2;
      c.fillStyle = i % 3 === 0 ? '#ffb556' : '#c497ff';
      c.globalAlpha = 0.4 + 0.4 * Math.sin(t * 2 + i * 5);
      c.fillRect(x, y, sz, sz);
    }
    c.globalAlpha = 1;
    const people = sim.left;
    const scale = this.unit;
    const size = Math.max(
      23,
      Math.min(135, Math.max(44, scale * 100) * (playing ? 0.92 : 1) * Math.min(1, Math.sqrt(9 / Math.max(1, people)))),
    );
    const crowded = people > (w < 600 ? 9 : 16);
    const zombieSize = Math.max(21, Math.min(size, scale * 104 * Math.sqrt(15 / Math.max(12, sim.entities.length))));
    const ordered = sim.entities
      .map((e) => {
        const p = this.at(e);
        const high = D && D.rest.includes(e);
        return {
          e,
          x: p.x,
          y: p.y - (high ? h * 0.07 : 0),
          selected: e.index === this.selected && !e.isZombie,
          champion: finished && !e.isZombie,
          s: e.isZombie ? (D ? size * 0.86 : e.name && sim.entities.length < 26 ? size * 0.95 : Math.min(size, zombieSize) * 0.94) : high ? size * 0.6 : size,
        };
      })
      .sort((a, b) => a.y - b.y || a.e.index - b.e.index);
    const labels = [];
    let gated = false;
    const ash = finished ? Math.max(0, Math.min(1, (this.after - 0.7) / 0.9)) : 0;
    for (const item of ordered) {
      const { e, x, y, s, selected, champion } = item;
      if (!gated && y > this.at(Outbreak.gate).y - 2) {
        this.gate(sim, t);
        gated = true;
      }
      const z = e.isZombie;
      const loser = D && finished && (e === D.a || e === D.b) && z;
      if (z && ash >= 1 && !loser) continue;
      const color = z ? '#ff4263' : actors.colors[e.index % actors.colors.length];
      const rest = loser ? Math.max(0, 55 - this.after * 60) : e.rest;
      const transforming = z && rest > 24 && !e.down;
      const lift = (e.z || 0) * scale * 1.15;
      c.save();
      c.translate(Math.round(x), Math.round(y));
      if (selected || champion) {
        if (champion) {
          const beam = c.createLinearGradient(0, -s * 2.5, 0, 0);
          beam.addColorStop(0, '#ffdf5a00');
          beam.addColorStop(1, '#ffdf5a88');
          c.fillStyle = beam;
          c.beginPath();
          c.moveTo(-s * 0.45, 0);
          c.lineTo(-s, -s * 2.5);
          c.lineTo(s, -s * 2.5);
          c.lineTo(s * 0.45, 0);
          c.fill();
        }
        c.drawImage(this.glow, -s, -1.5 * s, s * 2, s * 2);
        c.strokeStyle = '#fff692';
        c.lineWidth = 3;
        c.beginPath();
        c.ellipse(0, 0, s * 0.49, s * 0.16, 0, 0, 2 * Math.PI);
        c.stroke();
      }
      if (e.state !== 'outside') {
        c.fillStyle = '#06051db8';
        c.strokeStyle = e.poison ? '#caff62' : color;
        c.lineWidth = Math.max(1, s * 0.026);
        c.beginPath();
        c.ellipse(0, 0, s * 0.36, s * 0.102, 0, 0, 2 * Math.PI);
        c.fill();
        if (!D || !z) c.stroke();
      }
      if (e.poison && !this.reduced) {
        c.globalAlpha = 0.45 + 0.2 * Math.sin(t * 9);
        c.fillStyle = '#9be84a';
        for (let j = 0; j < 4; j++) {
          const p = (t * 1.3 + j / 4) % 1;
          const k = Math.max(3, s * 0.07);
          c.fillRect(Math.sin(j * 2.4 + t * 3) * s * 0.36, -s * (0.2 + p), k, k);
        }
        c.globalAlpha = 1;
      }
      if (!z && playing && e.running && !this.reduced) {
        for (let j = 0; j < 4; j++) {
          const p = (t * 3 + j / 4) % 1;
          c.fillStyle = color;
          c.globalAlpha = (1 - p) * 0.7;
          c.fillRect(-Math.cos(e.angle) * p * s * 0.7, -Math.sin(e.angle) * p * s * 0.4 - j * 2, 4, 3);
        }
        c.globalAlpha = 1;
      }
      if (z && e.charge > 14) {
        c.fillStyle = '#ff5460';
        c.fillRect(-2, -s * 1.18, 5, s * 0.13);
        c.fillRect(-2, -s, 5, 5);
      }
      const frame = playing && !finished && e.speed > 10 ? Math.floor(t * (e.speed > 100 ? 17 : 10) + e.index) % 8 : 0;
      const bob = this.reduced ? 0 : Math.round(s * 0.022 * Math.sin(t * 3 + e.index));
      c.translate(0, bob - lift);
      const held = e.state === 'held' || e.state === 'grab';
      if (held && !this.reduced) c.translate(Math.sin(t * 42 + e.index) * s * 0.05, 0);
      if (champion && !this.reduced) c.translate(0, -Math.abs(Math.sin(this.after * 7 + e.index)) * s * 0.22);
      if (e.push === true && !this.reduced) c.translate(Math.sin(t * 30 + e.index) * 2, -s * 0.05);
      c.scale(e.facing, 1);
      if (e.rising && rest) {
        // Out of the ground, hands first.
        const k = Math.min(1, rest / 40);
        c.beginPath();
        c.rect(-s, -s * 1.4, s * 2, s * 1.4);
        c.clip();
        c.translate(0, s * 0.95 * k);
      } else if (e.lying || (e.down && e.down > 12 && rest > 8) || (loser && this.after > 1)) {
        c.rotate(-1.35);
        c.translate(s * 0.12, s * 0.3);
      } else if (transforming) c.rotate(-Math.sin(((55 - rest) * Math.PI) / 31) * 0.78);
      else if (e.state === 'leap' || e.biting) c.rotate(0.45);
      else if (held) c.rotate(z ? 0.2 : -0.16);
      else if (e.speed > 100) c.rotate(0.08);
      if (z && e.rest > 0 && !transforming && !e.down && !e.rising) c.translate(s * 0.18 * Math.sin((e.rest * Math.PI) / 24), 0);
      const mood = loser && this.after > 1 ? 'dizzy' : actors.expression({ ...e, rest, guard: D && D.phase === 'stand' && !z }, playing, finished, this.reduced ? 0 : t);
      const sprite = actors.pose(z && !e.name ? e.type : e.index, z ? (e.name ? 'friend' : true) : false, frame, mood);
      if (z && ash && !loser) {
        // Morning light: they go up in dust.
        c.globalAlpha = 1 - ash;
        if (!this.reduced && Math.random() < 0.3) this.spray(x, y - s * 0.4, 2, ['#6b5f86', '#a99cc4', '#ffcf8a'], { speed: 40, up: 130, g: -120, life: 1.1 });
      }
      if (e.state === 'outside' && playing) c.globalAlpha = 0.92;
      c.drawImage(sprite, -s / 2, -s * 0.96, s, s);
      if (D && !z && !finished && (D.phase === 'gather' || D.phase === 'stand') && (e === D.a || e === D.b)) {
        const k = s / 40,
          hit = e.swing > 0 ? 1 - e.swing / 18 : 0;
        c.translate(s * 0.3, -s * 0.36);
        c.rotate(hit ? -1.9 + 3.4 * hit : -0.5);
        c.drawImage(actors.shovel, -4 * k, -16 * k, 8 * k, 18 * k);
      }
      c.restore();
      if (playing && !finished) this.badge(e, x, y - lift, s, sim, t);
      if (!z) labels.push({ e, x, y: y - lift, color: e.poison ? '#caff62' : color, s, selected: selected || champion });
      else if (e.name && playing && !finished && people <= 9 && sim.entities.length < 26 && !D && e.state !== 'leave')
        labels.push({ e, x, y: y - lift, color: '#ff8ea0', s, dead: true });
      else if (loser) labels.push({ e, x, y, color: '#ff8ea0', s, dead: true });
    }
    if (!gated) this.gate(sim, t);
    const S = sim.siege;
    if (S && S.phase === 'hold') {
      // Hands through the bars.
      const g = this.at(Outbreak.gate),
        k = Math.max(1, size / 34);
      for (let i = 0; i < 7; i++) {
        const out = Math.max(0, Math.sin(t * 5 + i * 2.1));
        c.drawImage(actors.hand, g.x + (i - 3) * w * 0.029 - 4 * k, g.y - h * (0.035 + 0.016 * (i % 3)) - out * 7 * k, 9 * k, 9 * k);
      }
    }
    const vials = D ? (D.vial ? [D.vial] : []) : sim.vials;
    for (const v of vials) {
      const p = this.at(v),
        k = Math.max(2, (D ? 3.1 : 2.6) * Math.max(0.62, scale)),
        drop = Math.max(0, 14 - v.t) * 9 * scale,
        hop = D ? (v.z || 0) * scale : Math.abs(Math.sin(t * 4)) * 5 * scale;
      if (!v.z) {
        const beam = c.createLinearGradient(0, p.y - 130 * scale, 0, p.y);
        beam.addColorStop(0, '#38e8a000');
        beam.addColorStop(1, '#38e8a077');
        c.fillStyle = beam;
        c.fillRect(p.x - 13 * scale, p.y - 130 * scale, 26 * scale, 130 * scale);
      }
      c.strokeStyle = '#8effd2';
      c.lineWidth = 2;
      c.globalAlpha = 0.8;
      const ringed = 14 + 12 * ((t * 1.6) % 1);
      c.beginPath();
      c.ellipse(p.x, p.y, ringed * scale * 1.5, ringed * scale * 0.55, 0, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 1;
      c.save();
      c.translate(p.x, p.y - hop - drop - 6 * k);
      if (v.spin && !this.reduced) c.rotate(v.spin);
      c.drawImage(this.glow, -16 * k, -16 * k, 32 * k, 32 * k);
      c.drawImage(actors.vial, -4.5 * k, -6 * k, 9 * k, 12 * k);
      c.restore();
    }
    // Place names above the crowd in a second pass. Reserve space for earlier labels.
    const taken = [];
    const fontSize = Math.round(
      Math.max(w < 600 ? 12 : 14, Math.min(24, scale * (people > 14 ? 15 : 20))),
    );
    labels.sort((a, b) => b.selected - a.selected || (a.dead ? 1 : 0) - (b.dead ? 1 : 0));
    const shrink = 1 / Math.max(1, zoom * 0.82);
    for (const { e, x, y, color, s, selected, dead } of labels) {
      if (D && D.rest.includes(e) && !finished) continue;
      const number = crowded && !selected && !dead && !D;
      const name = number ? String(e.index + 1) : selected ? '▼ ' + e.name : e.name;
      const image = this.label(
        name,
        selected ? '#fff692' : color,
        number ? 12 : dead ? Math.round(fontSize * 0.8) : fontSize,
        Math.round(Math.min(190, w / 4)),
      );
      const width = (image.width / 2) * shrink,
        height = (image.height / 2) * shrink;
      // Running side by side, the names trail behind their owners.
      // Reaching side by side, each name stands on the outer side.
      let side = 0;
      if (D && !finished && ['fallen', 'race'].includes(D.phase)) side = -D.side;
      if (D && !finished && D.phase === 'reach') {
        const gap = e.x - (e === D.a ? D.b : D.a).x;
        side = Math.abs(gap) > 12 ? Math.sign(gap) : -D.side;
      }
      const trail = side * (s * 0.5 + width / 2);
      const left = Math.round(Math.max(2, Math.min(w - width - 2, x + trail - width / 2)));
      // In the finale the names stand under the feet, clear of beams, bars and bottles.
      const below = D && !finished;
      const above = e.state === 'held' ? 1.36 : e.poison ? 1.2 : 0.93;
      let top = Math.round(number ? y - height * 0.55 : trail ? y - s * 0.42 : below ? y + s * 0.06 : y - s * above - height);
      const overlaps = () =>
        taken.some(
          (b) => b.x < left + width - 2 && b.x + b.w > left + 2 && Math.abs(b.y - top) < height * 0.77,
        );
      if (number && playing && overlaps()) continue;
      if (number && !playing) {
        c.drawImage(image, left, top, width, height);
        continue;
      }
      for (let i = 0; i < 3 && overlaps(); i++) {
        top += height * (below ? 0.82 : -0.82);
      }
      if (dead && overlaps()) continue;
      top = Math.max(0, top);
      taken.push({ x: left, y: top, w: width });
      c.imageSmoothingEnabled = true;
      c.drawImage(image, left, top, width, height);
      c.imageSmoothingEnabled = false;
    }
    for (const p of this.chips) {
      p.t += this.dt;
      p.vy += p.g * this.dt;
      p.x += p.vx * this.dt;
      p.y += p.vy * this.dt;
      c.globalAlpha = Math.max(0, Math.min(1, (1 - p.t / p.life) * 2));
      c.fillStyle = p.color;
      c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    this.chips = this.chips.filter((p) => p.t < p.life);
    c.textAlign = 'center';
    c.lineJoin = 'round';
    for (const o of this.words) {
      o.t += this.dt;
      const p = this.at(o.e),
        pop = Math.min(1, o.t * 11);
      const s = (Math.max(17, o.size * Math.max(0.7, scale * 1.25)) * (0.5 + 0.5 * pop)) / Math.sqrt(zoom);
      c.globalAlpha = Math.max(0, Math.min(1, (o.life - o.t) * 6));
      c.font = '700 ' + s + 'px Galmuri, system-ui';
      c.lineWidth = Math.max(4, s * 0.24);
      c.strokeStyle = '#10091f';
      c.fillStyle = o.color;
      const y = p.y - (o.e.z || 0) * scale - size * 1.5 - Math.min(16, o.t * 70) * scale;
      const room = w * 0.49 / zoom - c.measureText(o.text).width / 2;
      const x = Math.max(this.camera.x - room, Math.min(this.camera.x + room, p.x));
      c.strokeText(o.text, x, y);
      c.fillText(o.text, x, y);
    }
    c.globalAlpha = 1;
    this.words = this.words.filter((o) => o.t < o.life);
    c.restore();
    if (S && S.phase === 'hold') this.veil('#5a0a24', 0.35 + 0.4 * (1 - S.hp));
    this.veil('#080322', this.gloom * (0.95 - this.dawn * 0.9), 0.36);
    if (finished && !this.reduced) {
      const u = Math.min(1, this.after / 1.4);
      const light = c.createLinearGradient(0, 0, 0, h);
      light.addColorStop(0, `rgba(255,196,110,${0.5 * u})`);
      light.addColorStop(1, 'rgba(255,170,90,0)');
      c.fillStyle = light;
      c.fillRect(0, 0, w, h);
    }
    if (this.flash > 0.02 && !this.reduced) {
      c.fillStyle = `rgba(255,240,220,${this.flash})`;
      c.fillRect(0, 0, w, h);
    }
    this.flash *= Math.exp(-this.dt * 6);
  }
}
