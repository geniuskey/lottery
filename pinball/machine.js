// Fixed world coordinates. The camera affects rendering only.
const machine = {
  pads: [
    { x: 225, dir: 1 },
    { x: 595, dir: -1 },
  ],
  reduced: matchMedia('(prefers-reduced-motion: reduce)'),
  reset() {
    this.zoom = 1;
    this.x = 410;
    this.y = 450;
    this.slow = 0;
    this.angle = 0;
    this.launch = 0;
    this.impact = 0;
    this.phase = '';
    for (const pad of this.pads) pad.flash = 0;
  },

  launchBall(ball) {
    const angle = (physicsRandom() - 0.5) * 1.9;
    ball.x = 410 + Math.sin(angle) * 60;
    ball.y = 95 + Math.cos(angle) * 60;
    ball.vx = Math.sin(angle) * 640;
    ball.vy = Math.cos(angle) * 640;
    ball.trail = [];
    ball.boostUntil = 0;
    this.angle = angle;
    this.launch = 1;
    sound.tone('triangle', 230, 65, 0.12, 0.11);
    spawnParticles(ball.x, ball.y, '#ffcd60', 4);
  },

  devices(ball) {
    if (gameTimeSeconds >= 30 || gameTimeSeconds < ball.boostUntil || ball.vy <= 0) return;
    if (ball.y > 350 && ball.y < 544 && (ball.x < 88 || ball.x > 732)) {
      // Slingshot up the side lane and back towards the field.
      ball.vy = -890;
      ball.vx = ball.x < 410 ? 200 : -200;
    } else {
      if (gameTimeSeconds >= 25 || ball.y < 634 - ball.r || ball.y > 644) return;
      const pad = this.pads.find((p) => Math.abs(p.x - ball.x) < 44);
      if (!pad) return;
      pad.flash = 1;
      ball.vy = -820;
      ball.vx = pad.dir * 290;
    }
    ball.boostUntil = gameTimeSeconds + 0.65;
    ball.flash = 1;
    addScore(75);
    sound.tone('triangle', 260, 1150, 0.19, 0.09);
    spawnParticles(ball.x, ball.y, '#6bfff7', 9);
  },

  update(dt) {
    this.launch = Math.max(0, this.launch - dt * 8);
    this.impact = Math.max(0, this.impact - dt * 9);
    this.slow = Math.max(0, this.slow - dt);
    for (const pad of this.pads) pad.flash = Math.max(0, pad.flash - dt * 5);
    const alive = balls.filter((b) => b.alive);
    for (const ball of alive) {
      if (tick % 2 === 0) {
        ball.trail.unshift([ball.x, ball.y]);
        if (ball.trail.length > 8) ball.trail.pop();
      }
    }

    const danger = document.getElementById('dangerUI');
    const phase = suddenDeath
      ? '서든데스 · 플리퍼 정지'
      : gameTimeSeconds >= 25
        ? '점프대 정지 · 30초에 서든데스'
        : gameTimeSeconds >= 15
          ? '가속 모드'
          : '';
    if (phase !== this.phase) {
      danger.textContent = phase;
      danger.style.display = 'block';
      this.phase = phase;
      this.hideAt = gameTimeSeconds + 2.2;
      sound.tone('square', 330, 165, 0.25, 0.045);
    }
    if (this.hideAt && gameTimeSeconds >= this.hideAt) {
      this.hideAt = 0;
      danger.style.display = 'none';
    }
    if (this.reduced.matches || pendingSpawns.length || alive.length > 3 || !alive.length) return;
    // Gentle tracking. Ease back only when a rebound would leave the frame.
    const xs = alive.map((b) => b.x),
      ys = alive.map((b) => b.y);
    const left = Math.min(...xs),
      right = Math.max(...xs);
    const top = Math.min(...ys),
      bottom = Math.max(...ys);
    const fit = Math.min(1.48, 820 / (right - left + 164), 900 / (bottom - top + 210));
    const limit = Math.max(1, Math.min(820 / (right - left + 104), 900 / (bottom - top + 107)));
    this.zoom = Math.min(limit, Math.max(this.zoom, this.zoom + (fit - this.zoom) * dt * 3));
    const w = 410 / this.zoom,
      h = 450 / this.zoom;
    this.x = clampValue(this.x + ((left + right) / 2 - this.x) * dt * 6, w, 820 - w);
    this.y = clampValue(this.y + ((top + bottom) / 2 - this.y) * dt * 6, h, 900 - h);
    this.x = clampValue(this.x, Math.min(820 - w, right + 52 - w), Math.max(w, left - 52 + w));
    this.y = clampValue(this.y, Math.min(900 - h, bottom + 35 - h), Math.max(h, top - 72 + h));
    if (alive.length === targetSurvivors + 1 && alive.some((b) => b.y > 765 && b.vy > 60 && !b.slowed)) {
      this.slow = 0.28;
      for (const ball of alive) if (ball.y > 765) ball.slowed = true;
    }
  },

  camera(c) {
    const recoil = this.reduced.matches ? 0 : this.impact * 4;
    c.translate(410 + recoil * Math.sin(tick), 450 + recoil * Math.cos(tick));
    c.scale(this.zoom, this.zoom);
    c.translate(-this.x, -this.y);
  },

  paint(c) {
    c.save();
    for (const pad of this.pads) {
      c.save();
      c.translate(pad.x, 634 + pad.flash * 8);
      const color = gameTimeSeconds >= 25 ? '#58617c' : '#52ffed';
      c.fillStyle = '#060e26';
      c.strokeStyle = color;
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(-44, 0, 88, 23, 7);
      c.fill();
      c.stroke();
      c.fillStyle = color;
      c.font = '900 16px monospace';
      c.textAlign = 'center';
      c.fillText('▲ JUMP', 0, 17);
      c.restore();
      c.save();
      c.translate(pad.dir === 1 ? 61 : 759, 350);
      c.fillStyle = '#061127';
      c.strokeStyle = suddenDeath ? '#624258' : '#4beeff';
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(-25, 0, 50, 194, 22);
      c.fill();
      c.stroke();
      for (let i = 0; i < 6; i++) {
        const y = 25 + i * 28;
        c.globalAlpha = suddenDeath ? 0.22 : 0.6 + 0.4 * Math.cos(gameTimeSeconds * 9 + i);
        c.lineWidth = 7;
        c.beginPath();
        c.moveTo(-13, y + 10);
        c.lineTo(0, y);
        c.lineTo(13, y + 10);
        c.stroke();
      }
      c.restore();
    }
    // Rotating launch barrel and recoil.
    c.translate(410, 95);
    c.rotate(-(this.angle || 0));
    c.fillStyle = '#101228';
    c.strokeStyle = '#f9ba55';
    c.lineWidth = 4;
    c.beginPath();
    c.roundRect(-19, 0, 38, 57 - this.launch * 12, 6);
    c.fill();
    c.stroke();
    c.fillStyle = '#ffcb51';
    c.fillRect(-21, 40 - this.launch * 12, 42, 8);
    c.beginPath();
    c.arc(0, 0, 28, 0, 2 * Math.PI);
    c.fill();
    c.stroke();
    c.fillStyle = '#991243';
    c.beginPath();
    c.arc(0, 0, 21, 0, 2 * Math.PI);
    c.fill();
    c.fillStyle = 'white';
    c.font = 'bold 26px sans-serif';
    c.textAlign = 'center';
    c.fillText('★', 0, 9);
    c.restore();
    if (pendingSpawns.length) {
      c.save();
      c.lineWidth = 6;
      c.strokeStyle = '#50ffce';
      c.shadowColor = '#50ffce';
      c.shadowBlur = 14;
      c.beginPath();
      c.moveTo(316, drainY);
      c.lineTo(504, drainY);
      c.stroke();
      c.restore();
    }
    if (gameTimeSeconds >= 25) {
      c.fillStyle = Math.sin(gameTimeSeconds * 8) > 0 ? '#ff345e' : '#8b183a';
      for (const x of [292, 528]) {
        c.beginPath();
        c.arc(x, 819, 9, 0, Math.PI * 2);
        c.fill();
      }
    }
    if (this.reduced.matches) return;
    c.save();
    c.lineCap = 'round';
    for (const b of balls) {
      if (!b.alive || b.trail.length < 2) continue;
      c.strokeStyle = b.color;
      for (let j = 1; j < b.trail.length; j++) {
        c.globalAlpha = 0.55 - j * 0.07;
        c.lineWidth = (1 - j / 9) * b.r * 1.4;
        c.beginPath();
        c.moveTo(...b.trail[j - 1]);
        c.lineTo(...b.trail[j]);
        c.stroke();
      }
    }
    c.restore();
  },
};
