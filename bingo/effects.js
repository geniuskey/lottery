// The decorative balls and confetti have their own randomness, independent of the draw.
const Effects = (() => {
  const drum = document.getElementById('drum');
  const ctx = drum.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const colors = ['#f82756', '#2585ff', '#ffa111', '#43dba6', '#985bff', '#ff59b3'];
  const radius = 41;
  function sprite(number, i) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const c = canvas.getContext('2d');
    c.translate(48, 48);
    const g = c.createRadialGradient(-13, -21, 2, 0, 0, radius);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.36, colors[i % colors.length]);
    g.addColorStop(0.68, colors[i % colors.length]);
    g.addColorStop(0.92, ['#820d36', '#0b3396', '#d55507', '#00747b', '#4621ae', '#b00678'][i % 6]);
    g.addColorStop(1, colors[i % colors.length]);
    c.shadowColor = '#170632ea';
    c.shadowBlur = 7;
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, radius, 0, Math.PI * 2);
    c.fill();
    c.shadowBlur = 0;
    c.rotate(Math.sin(i * 4) * 0.45);
    c.fillStyle = '#fffaf5';
    c.beginPath();
    c.arc(1, 1, 22, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#13143d';
    c.font = '1000 29px Nunito, sans-serif';
    c.textAlign = 'center';
    c.fillText(number, 1, 11);
    c.fillStyle = '#fff9';
    c.beginPath();
    c.ellipse(-16, -27, 12, 5, -0.51, 0, 2 * Math.PI);
    c.fill();
    return canvas;
  }
  const balls = [7, 21, 3, 15, 9, 19, 2, 8, 11, 5, 24, 6, 4, 17].map((n, i) => ({
    n,
    x: ((i % 4) - 1.5) * 74,
    y: (Math.floor(i / 4) - 1.5) * 74,
    vx: Math.cos(3 * i) * 120,
    vy: Math.sin(2 * i) * 120,
  }));
  function move(dt, mixing) {
    for (const b of balls) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += dt * (mixing ? 560 : 210);
    }
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      for (let j = 0; j < i; j++) {
        const a = balls[j];
        const dx = b.x - a.x,
          dy = b.y - a.y;
        const distance = Math.hypot(dx, dy) || 1;
        const overlap = 2 * radius - distance;
        if (overlap <= 0) continue;
        const nx = dx / distance,
          ny = dy / distance;
        b.x += nx * overlap * 0.5;
        b.y += ny * overlap * 0.5;
        a.x -= nx * overlap * 0.5;
        a.y -= ny * overlap * 0.5;
        const impulse = Math.max(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny);
        b.vx += impulse * nx;
        b.vy += impulse * ny;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
      }
      const d = Math.hypot(b.x, b.y);
      if (d < 210 - radius) continue;
      const x = b.x / d,
        y = b.y / d;
      b.x = x * (210 - radius);
      b.y = y * (210 - radius);
      const speed = Math.max(0, b.vx * x + b.vy * y);
      const push = Math.max(mixing ? 520 : 118, speed * 0.9);
      b.vx -= (speed + push) * x;
      b.vy -= (speed + push) * y;
    }
  }
  let last = 0;
  function frame(now, mixing, stopped, haste = 1) {
    if (now - last < (mixing ? 16 : 33) && last) return;
    if ((reduced.matches || stopped) && last) return;
    let dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    while (dt > 0) {
      move(Math.min(dt, 1 / 90) * haste, mixing);
      dt -= 1 / 90;
    }
    ctx.clearRect(0, 0, 420, 420);
    for (const b of balls) ctx.drawImage(b.image, 162 + b.x, 162 + b.y);
  }
  function refresh() {
    balls.forEach((b, i) => {
      b.image = sprite(b.n, i);
    });
    last = 0;
    frame(performance.now(), false, false);
  }
  refresh();
  document.fonts.ready.then(refresh);

  function celebrate(canvas, seconds, panel) {
    if (reduced.matches) return;
    const c = canvas.getContext('2d');
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    const particles = Array.from({ length: 190 }, (_, i) => ({
      x: i % 2 ? 0.16 : 0.84,
      y: Math.random() * 0.35 + 0.5,
      vx: (i % 2 ? 1 : -1) * (0.5 * Math.random() - 0.1),
      vy: -Math.random() * 1.18 - 0.25,
      color: colors[i % 6],
    }));
    // Keep the names and controls clear even on a narrow phone.
    if (panel) {
    const box = panel.getBoundingClientRect();
    c.beginPath();
    c.rect(0, 0, canvas.width, canvas.height);
    c.rect(box.x, box.y, box.width, box.height);
    c.clip('evenodd');
    }
    const start = performance.now();
    const run = (canvas.dataset.run = String(start));
    function burst(now) {
      const t = (now - start) / 1000;
      c.clearRect(0, 0, canvas.width, canvas.height);
      if ((panel && !panel.open) || t > seconds || run !== canvas.dataset.run) return;
      for (const p of particles) {
        c.save();
        c.translate((p.x + p.vx * t) * canvas.width, (p.y + p.vy * t + 0.56 * t * t) * canvas.height);
        c.rotate(t * 6 + p.vy * 10);
        c.fillStyle = p.color;
        c.fillRect(0, 0, 8, Math.sin(t * 8 + p.y * 40) * 15);
        c.restore();
      }
      requestAnimationFrame(burst);
    }
    requestAnimationFrame(burst);
  }
  return { frame, celebrate };
})();
