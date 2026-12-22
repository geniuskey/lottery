class ArenaView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.labels = new Map();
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
    const dpr = Math.min(2, devicePixelRatio, 2000 / Math.max(this.w, this.h));
    this.canvas.width = Math.ceil(this.w * dpr);
    this.canvas.height = Math.ceil(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.labels.clear();
    this.rings = [];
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

  draw(sim, playing, now) {
    const c = this.ctx,
      w = this.w,
      h = this.h;
    const t = playing ? sim.time : this.reduced ? 0 : now / 1000;
    const last = sim.infectedOrder.at(-1);
    const impact = last && !this.reduced ? Math.max(0, 1 - (sim.time - last.time) * 5) : 0;
    c.clearRect(0, 0, w, h);
    c.save();
    if (impact) c.translate(Math.sin(t * 110) * 4 * impact, Math.cos(t * 131) * 4 * impact);
    const cx = w * 0.5,
      cy = h * (playing ? 0.62 : 0.643);
    const zoom = playing ? Math.min(1.58, 1 + (500 - sim.radius) * 0.00145) : 1;
    const rx = w * 0.45 * zoom,
      ry = h * (playing ? 0.317 : 0.282) * zoom;
    const r = sim.radius / 500;
    const hot = sim.phase >= 2 || sim.time % 8 >= 6 || (sim.phase > 0 && sim.time % 8 < 2);
    const rw = (rx * r) / 0.9,
      rh = (ry * r) / 0.9;
    c.imageSmoothingEnabled = true;
    c.drawImage(this.ring(hot), cx - rw, cy - rh, rw * 2, rh * 2);
    for (let i = 0; i < 12; i++) {
      const a = t * 0.32 + (i * Math.PI) / 6;
      const x = cx + Math.cos(a) * rx * r,
        y = cy + Math.sin(a) * ry * r;
      c.drawImage(this.glow, x - 32, y - 18, 64, 36);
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
    const people = sim.entities.filter((e) => !e.isZombie).length;
    const finished = playing && people === sim.goal;
    const scale = Math.min(w / 1100, h / 900);
    const size = Math.max(
      23,
      Math.min(
        135,
        Math.max(46, scale * 100) *
          (playing ? 0.79 : 1) *
          Math.min(1, Math.sqrt(9 / Math.max(1, people))) *
          Math.sqrt(zoom),
      ),
    );
    const crowded = people > (w < 600 ? 9 : 16);
    const zombieSize = Math.max(21, Math.min(size, scale * 100 * Math.sqrt(15 / sim.entities.length)));
    const ordered = sim.entities
      .map((e) => ({
        e,
        x: cx + (e.x / 500) * rx,
        y: cy + (e.y / 500) * ry,
        selected: (finished || e.index === this.selected) && !e.isZombie,
        s: e.isZombie ? Math.min(size, zombieSize) * (playing ? 0.91 : 1.08) : size,
      }))
      .sort((a, b) => a.selected - b.selected || a.y - b.y);
    const labels = [];
    for (const { e, x, y, s, selected } of ordered) {
      const z = e.isZombie;
      if (finished && selected && !labels.length) {
        c.fillStyle = '#080322aa';
        c.fillRect(-5, -5, w + 10, h + 10);
      }
      const color = z ? '#ff4263' : actors.colors[e.index % actors.colors.length];
      const transforming = z && e.rest > 24;
      c.save();
      c.translate(Math.round(x), Math.round(y));
      if (selected) {
        if (finished) {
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
      c.fillStyle = '#06051db8';
      c.strokeStyle = color;
      c.lineWidth = Math.max(1, s * 0.026);
      c.beginPath();
      c.ellipse(0, 0, s * 0.36, s * 0.102, 0, 0, 2 * Math.PI);
      c.fill();
      c.stroke();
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
      const frame =
        playing && e.speed > 10 ? Math.floor(t * (e.speed > 100 ? 17 : 10) + e.index) % 8 : 0;
      const bob = this.reduced ? 0 : Math.round(s * 0.022 * Math.sin(t * 3 + e.index));
      c.translate(0, bob);
      c.scale(e.facing, 1);
      if (transforming) c.rotate(-Math.sin(((55 - e.rest) * Math.PI) / 31) * 0.78);
      else if (e.speed > 100) c.rotate(0.08);
      if (z && e.rest > 0 && !transforming) c.translate(s * 0.18 * Math.sin((e.rest * Math.PI) / 24), 0);
      const mood = actors.expression(e, playing, finished, this.reduced ? 0 : t);
      const sprite = actors.pose(z ? e.type : e.index, z, frame, mood);
      c.drawImage(sprite, -s / 2, -s * 0.96, s, s);
      c.restore();
      if (!z) labels.push({ e, x, y, color, s, selected });
    }
    // Place names above the crowd in a second pass. Reserve space for earlier labels.
    const taken = [];
    const fontSize = Math.round(
      Math.max(w < 600 ? 12 : 14, Math.min(24, scale * (people > 14 ? 15 : 20))),
    );
    labels.sort((a, b) => b.selected - a.selected);
    for (const { e, x, y, color, s, selected } of labels) {
      const number = crowded && !selected;
      const name = number ? String(e.index + 1) : selected ? '▼ ' + e.name : e.name;
      const image = this.label(
        name,
        selected ? '#fff692' : color,
        number ? 12 : fontSize,
        Math.round(Math.min(190, w / 4)),
      );
      const width = image.width / 2,
        height = image.height / 2;
      const left = Math.round(Math.max(2, Math.min(w - width - 2, x - width / 2)));
      let top = Math.round(number ? y - height * 0.55 : y - s * 0.93 - height);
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
        top -= height * 0.82;
      }
      top = Math.max(0, top);
      taken.push({ x: left, y: top, w: width });
      c.drawImage(image, left, top, width, height);
    }
    for (const hit of sim.infectedOrder) {
      const age = t - hit.time;
      if (age < 0 || age > 0.6 || this.reduced) continue;
      const x = cx + (hit.x * rx) / 500,
        y = cy + (hit.y * ry) / 500;
      c.globalAlpha = 1 - age / 0.6;
      for (let i = 0; i < 16; i++) {
        c.fillStyle = i % 2 ? '#ff476c' : '#caff62';
        const d = size * age * 1.4;
        c.fillRect(
          x + Math.cos(i * 7) * d,
          y - size * 0.45 + Math.sin(i * 7) * d + age * age * 70,
          5,
          5,
        );
      }
    }
    c.restore();
  }
}
