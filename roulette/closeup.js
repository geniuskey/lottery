'use strict';
// The camera for the last pins. It starts exactly where the wheel on the page stands and dives to the
// pointer, so that two or three names fill the view whether there are 2 or 400 of them.
class Closeup {
  constructor(canvas, wheel, colors) {
    this.canvas = canvas;
    this.wheel = wheel;
    this.colors = colors;
    this.on = false;
    this.peg = this.picture('#wheelPointer');
    this.star = this.picture('#star');
  }
  picture(selector) {
    const node = document.querySelector(selector);
    const image = new Image();
    image.src =
      'data:image/svg+xml,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${node.getAttribute('viewBox')}" width="400" height="${selector === '#star' ? 400 : 510}">${node.innerHTML}</svg>`,
      );
    return image;
  }
  open(plan, players) {
    const area = this.canvas.parentElement;
    this.plan = plan;
    this.players = players;
    this.on = true;
    this.since = 0;
    this.last = 0;
    this.result = -1;
    this.bits = [];
    this.kick = this.bend = this.wobble = 0;
    this.resize();
    area.classList.add('close');
  }
  close() {
    this.on = false;
    cancelAnimationFrame(this.loop);
    this.canvas.parentElement.classList.remove('close');
  }
  resize() {
    if (!this.on) return;
    const area = this.canvas.parentElement;
    const dpr = Math.min(2, devicePixelRatio || 1) * Pace.quality;
    this.w = area.clientWidth;
    this.h = area.clientHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.dpr = dpr;
    const size = this.wheel.offsetWidth;
    // offsetTop ignores the centring transform.
    this.from = { size, x: this.wheel.offsetLeft, y: this.wheel.offsetTop, r: size * 0.44 };
    const each = this.plan.each;
    const step = Math.min(this.w * (each > 1 ? 0.24 : 0.3), this.h * 0.34);
    this.to = {
      r: Math.max(this.from.r * 1.25, (step * this.players.length * each) / (Math.PI * 2)),
      tip: this.h * 0.44,
      detail: Math.max(1.15, Math.min(2.1, step / (size * 0.13))),
    };
  }
  // The wheel has stopped: the winner celebrates while the page prepares what comes next.
  land(index) {
    this.result = index;
    this.landed = performance.now();
    const colors = ['#fffad7', '#ffdb3d', '#68f0ec', '#ff9ec8', '#ff755c'];
    this.bits = Array.from({ length: 70 }, (_, i) => ({
      x: this.w / 2 + (i % 2 ? 1 : -1) * this.w * 0.1,
      y: this.to.tip,
      vx: (i % 2 ? 1 : -1) * Math.random() * this.w * 0.7,
      vy: -(0.35 + Math.random() * 0.75) * this.h,
      r: Math.random() * 7,
      s: 5 + Math.random() * 7,
      c: colors[i % 5],
    }));
    const spin = (now) => {
      if (!this.on) return;
      this.draw(this.plan.durationMs, now);
      if (now - this.landed < 3200) this.loop = requestAnimationFrame(spin);
    };
    this.loop = requestAnimationFrame(spin);
  }

  draw(ms, now) {
    const g = this.canvas.getContext('2d');
    const { plan, players, from, to } = this;
    const count = players.length;
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0);
    this.last = now;
    this.since += dt;
    const { x, gap, speed } = plan.at(ms);
    const rotation = plan.rotation(x);
    const slice = (Math.PI * 2) / count;

    const u = Math.min(1, this.since / 1.15);
    const ease = u * u * (3 - 2 * u);
    const hang = ms > plan.hangFrom && ms < plan.hangTo;
    this.kick += ((hang ? 1 : 0) - this.kick) * Math.min(1, dt * 3);
    const R = from.r * (to.r / from.r) ** ease * (1 + this.kick * 0.08);
    const detail = 1 + (to.detail - 1) * ease + this.kick * 0.12;
    const unit = (from.size / 100) * detail;
    const faceTop = from.y - from.r;
    const top = faceTop + (to.tip - unit * 3 - faceTop) * ease;
    const cx = from.x;
    const cy = top + R;

    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    g.globalAlpha = 1;
    if (hang) g.translate(Math.sin(now * 0.05) * 1.1, Math.cos(now * 0.061) * 0.9);
    g.save();
    g.translate(cx, cy);
    const ink = '#191932';
    const reach = Math.hypot(this.w / 2, this.h) + unit * 12;
    const half = Math.min(Math.PI, reach > R ? Math.PI : Math.asin(reach / R) * 1.02);
    const arc = (radius) => {
      g.beginPath();
      if (half >= Math.PI) g.arc(0, 0, radius, 0, Math.PI * 2);
      else g.arc(0, 0, radius, -Math.PI / 2 - half, -Math.PI / 2 + half);
    };
    // Rim: the same gold band as on the page.
    const rim = unit * 6;
    const band = (radius, width, style) => {
      arc(radius);
      g.lineWidth = width;
      g.strokeStyle = style;
      g.stroke();
    };
    band(R + rim / 2 + unit * 1.35, rim, '#db5b28');
    band(R + rim / 2 + unit * 0.4, rim + unit * 0.8, ink);
    const gold = g.createRadialGradient(0, 0, R, 0, 0, R + rim);
    gold.addColorStop(0, '#f78626');
    gold.addColorStop(0.2, '#ffb329');
    gold.addColorStop(0.85, '#ffdd62');
    gold.addColorStop(1, '#fff6b3');
    band(R + rim / 2, rim, gold);

    // Slices in view. The numbers rise clockwise while the wheel also turns clockwise.
    const inner = Math.max(0, R - this.h * 1.3);
    const first = Math.ceil((-half - rotation) / slice - 0.5);
    const amount = Math.min(count, Math.ceil((2 * half) / slice) + 1);
    const seen = [];
    for (let i = first; i < first + amount; i++) {
      const id = ((i % count) + count) % count;
      const angle = i * slice + rotation;
      seen.push([id, angle]);
      g.beginPath();
      g.arc(0, 0, R, angle - slice / 2 - Math.PI / 2, angle + slice / 2 - Math.PI / 2 + 0.6 / R);
      if (inner) g.arc(0, 0, inner, angle + slice / 2 - Math.PI / 2, angle - slice / 2 - Math.PI / 2, true);
      else g.lineTo(0, 0);
      g.closePath();
      g.fillStyle = this.colors[players[id].id % this.colors.length];
      g.fill();
      if (this.result >= 0 && id !== this.result) {
        g.fillStyle = '#12133377';
        g.fill();
      }
    }
    const shade = g.createRadialGradient(0, 0, Math.max(0, R - this.h * 0.7), 0, 0, R);
    shade.addColorStop(0, '#ffffff55');
    shade.addColorStop(0.8, '#ffffff00');
    shade.addColorStop(1, '#32123530');
    g.fillStyle = shade;
    arc(R);
    if (half < Math.PI) g.lineTo(0, 0);
    g.fill();
    const wide = slice * R;
    if (wide > 3) {
      g.beginPath();
      for (const [, angle] of seen) {
        const a = angle + slice / 2;
        g.moveTo(inner * Math.sin(a), -inner * Math.cos(a));
        g.lineTo(R * Math.sin(a), -R * Math.cos(a));
      }
      g.strokeStyle = ink;
      g.lineWidth = Math.min(unit * 0.6, wide * 0.12);
      g.stroke();
    }
    band(R, unit * 0.74, ink);

    // Lamps on the rim: their number doubles with the zoom, so they stay evenly spread.
    let lamps = 32;
    while ((Math.PI * 2 * R) / lamps > unit * 17) lamps *= 2;
    const blink = Math.floor(now / (this.result >= 0 ? 130 : 280));
    for (let i = Math.ceil((-half * lamps) / Math.PI / 2); i <= (half * lamps) / Math.PI / 2; i++) {
      const a = (i * Math.PI * 2) / lamps;
      const lx = (R + rim * 0.5) * Math.sin(a),
        ly = -(R + rim * 0.5) * Math.cos(a);
      if (Math.abs(lx) > this.w) continue;
      g.beginPath();
      g.arc(lx, ly, unit * 1.45, 0, Math.PI * 2);
      g.fillStyle = (i + blink) & 1 ? '#fffdea' : this.result >= 0 ? '#ff7a4f' : '#ffd98a';
      g.fill();
      g.strokeStyle = '#a9601a';
      g.lineWidth = unit * 0.3;
      g.stroke();
    }

    // Names, their little faces, and the pins.
    const text = Math.min(1, Math.max(0, (ease - 0.45) * 2.6));
    if (text > 0) for (const [id, angle] of seen) this.name(g, id, angle, { R, slice, half, unit, ms, now, gap, text });
    const pin = slice / plan.each;
    const spread = pin * R;
    if (spread > unit * 1.8) {
      const start = Math.ceil((-half - rotation) / pin - 0.5);
      for (let i = start; i < start + Math.min(count * plan.each, (2 * half) / pin + 1); i++) {
        const a = (i + 0.5) * pin + rotation + (plan.each % 2 ? 0 : pin / 2);
        const px = (R - unit * 1.6) * Math.sin(a),
          py = -(R - unit * 1.6) * Math.cos(a);
        g.beginPath();
        g.arc(px, py + unit * 0.3, unit * 1.05, 0, Math.PI * 2);
        g.fillStyle = ink;
        g.fill();
        g.beginPath();
        g.arc(px, py, unit * 0.78, 0, Math.PI * 2);
        g.fillStyle = '#fff7dc';
        g.fill();
      }
    }
    const hub = from.size * 0.11 * detail;
    if (cy - hub < this.h) {
      g.beginPath();
      g.arc(0, 0, hub, 0, Math.PI * 2);
      g.fillStyle = '#fffbea';
      g.fill();
      g.lineWidth = unit * 0.78;
      g.strokeStyle = ink;
      g.stroke();
      if (this.star.complete) g.drawImage(this.star, -hub * 0.81, -hub * 0.88, hub * 1.62, hub * 1.62);
    }
    g.restore();

    // The pointer: bent by the pin it touches, ringing after it has slipped off.
    const target = this.lean(x, gap, speed, now) * Math.min(1, (spread / unit) * 0.05 + 0.25);
    this.wobble += ((target - this.bend) * 900 - this.wobble * 16) * Math.min(dt, 0.02);
    this.bend += this.wobble * Math.min(dt, 0.02);
    const touched = Math.abs(target) > 0.02 && speed < 14;
    if (touched) {
      this.bend = target;
      this.wobble = 0;
    }
    const pw = unit * 11.8,
      ph = (pw * 102) / 80;
    const pivotY = top - unit * 11.3 + ph * 0.36;
    g.save();
    g.translate(cx, pivotY);
    g.rotate(-this.bend);
    g.shadowColor = '#39173566';
    g.shadowOffsetY = unit * 0.75 * this.dpr;
    if (this.peg.complete) g.drawImage(this.peg, -pw / 2, -ph * 0.36, pw, ph);
    g.restore();

    if (this.result >= 0) {
      const t = (now - this.landed) / 1000;
      for (const b of this.bits) {
        const by = b.y + b.vy * t + this.h * 0.95 * t * t;
        if (by > this.h + 20) continue;
        g.save();
        g.translate(b.x + b.vx * t, by);
        g.rotate(b.r + t * 6);
        g.fillStyle = b.c;
        g.fillRect(-b.s, -b.s * 0.45, b.s * 2, b.s * 0.9);
        g.restore();
      }
    }
  }

  // How far the tip is pushed aside, in radians.
  lean(x, gap, speed, now) {
    if (speed > 14) return 0.3 + 0.12 * Math.sin(now * 0.09);
    const y = x - gap,
      grip = Spin.GRIP;
    if (y > 1 - grip) return ((y - 1 + grip) / (2 * grip)) * 0.62;
    if (y < grip) return (-(grip - y) / (2 * grip)) * 0.62;
    return 0;
  }

  name(g, id, angle, { R, slice, half, unit, ms, now, gap, text }) {
    const { plan, players } = this;
    const view = Math.min(half, Math.asin(Math.min(1, (this.w * 0.5) / R)));
    angle -= Math.PI * 2 * Math.round(angle / Math.PI / 2);
    // A slice wider than the view shows its name close to the pointer.
    const pad = Math.min(slice / 2, (unit * 11) / R);
    let at = angle;
    if (slice * R >= this.w * 0.62) {
      at = Math.max(angle - slice / 2 + pad, Math.min(angle + slice / 2 - pad, 0));
      at += Math.sign(at) * Math.min(slice, view) * 0.2;
      at = Math.max(-view * 0.62, Math.min(view * 0.62, at));
      if (Math.abs(at - angle) > slice / 2) at = angle;
    }
    if (Math.abs(at) > view * 1.35) return;
    // The name stands next to the rim, where its slice is widest, the face below it.
    const near = unit * 9;
    const wide = Math.min(2 * (slice / 2 - Math.abs(at - angle)) * (R - near) * 0.86, this.w * 0.42);
    const face = Math.min(unit * 6.4, slice * R * 0.25);
    if (face < 5) return;
    const label = players[id].label;
    const won = this.result === id;
    const lost = this.result >= 0 && plan.rivals.includes(id) && !won;
    const hang = ms > plan.hangFrom && ms < plan.hangTo;
    const under = plan.names(gap) === id;
    const rival = plan.rivals.includes(id);
    const t = now / 1000;
    const hop = won ? Math.abs(Math.sin(t * 7)) * face * 0.22 : 0;
    g.save();
    g.globalAlpha = text * (this.result >= 0 && !won && !lost ? 0.45 : 1);
    g.rotate(at);
    g.translate(0, near - R);
    let size = Math.min(unit * 5.6, face * 1.15);
    const font = (px) => `900 ${px}px "Apple SD Gothic Neo", Pretendard, sans-serif`;
    g.font = font(size);
    const width = g.measureText(label).width;
    let shown = label;
    if (width > wide) {
      size = Math.max(size * 0.55, (size * wide) / width);
      g.font = font(size);
      while (shown.length > 2 && g.measureText(shown).width > wide) shown = shown.replace(/…$/, '').slice(0, -1) + '…';
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = size * 0.2;
    g.strokeStyle = '#fffcf1cc';
    g.fillStyle = '#191932';
    g.strokeText(shown, 0, 0);
    g.fillText(shown, 0, 0);
    // Face
    const shiver = hang && rival ? Math.sin(t * 60 + id) * face * 0.03 : 0;
    g.translate(shiver, size * 0.75 + face * 1.12 - hop);
    if (lost) g.rotate(Math.sin(t * 3) * 0.06);
    g.scale(face / 20, face / 20);
    g.lineCap = 'round';
    g.beginPath();
    g.arc(0, 0, 19, 0, Math.PI * 2);
    g.fillStyle = '#fffdf1';
    g.fill();
    g.lineWidth = 2.6;
    g.strokeStyle = '#191932';
    g.stroke();
    g.fillStyle = '#ff8872';
    g.beginPath();
    g.ellipse(-11, 5, 3.4, 2.2, 0, 0, Math.PI * 2);
    g.ellipse(11, 5, 3.4, 2.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#191932';
    // Everybody watches the pointer.
    const look = Math.max(-2.4, Math.min(2.4, -at * R * 0.03));
    if (won) {
      g.beginPath();
      for (const s of [-1, 1]) {
        g.moveTo(s * 6.5 - 3.4, 0);
        g.quadraticCurveTo(s * 6.5, -6, s * 6.5 + 3.4, 0);
      }
      g.stroke();
      g.beginPath();
      g.arc(0, 5, 6, 0, Math.PI);
      g.closePath();
      g.fill();
    } else if (lost) {
      g.beginPath();
      for (const s of [-1, 1]) {
        g.moveTo(s * 4, -4);
        g.lineTo(s * 9, -1.5);
      }
      g.moveTo(-4.5, 11);
      g.quadraticCurveTo(0, 5.5, 4.5, 11);
      g.stroke();
      g.fillStyle = '#5ac8ff';
      for (const s of [-1, 1]) {
        const fall = (t * 1.6 + (s + 1) * 0.25) % 1;
        g.beginPath();
        g.ellipse(s * 8.5, 2 + fall * 13, 2.1, 3.2, 0, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      const wideEyes = hang && rival;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(s * 6.5 + look, -4, wideEyes ? 3.2 : 2.2, wideEyes ? 4.6 : 3.4, 0, 0, Math.PI * 2);
        g.fill();
      }
      if (wideEyes) {
        g.fillStyle = '#fff';
        g.beginPath();
        g.arc(-5.6 + look, -6, 1.2, 0, Math.PI * 2);
        g.arc(7.4 + look, -6, 1.2, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#191932';
        g.beginPath();
        g.ellipse(0, 8, 3, 3.6 + Math.sin(t * 22) * 0.7, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#5ac8ff';
        const drop = (t * 1.3 + id * 0.4) % 1;
        g.beginPath();
        g.ellipse(17, -13 + drop * 10, 2.2, 3.4, 0, 0, Math.PI * 2);
        g.fill();
      } else {
        g.beginPath();
        if (under) g.arc(0, 5, 4.4, 0.15, Math.PI - 0.15);
        else {
          g.moveTo(-3, 8);
          g.lineTo(3, 8);
        }
        g.stroke();
      }
    }
    g.restore();
  }
}
