// Everything that flies over the cards: called balls, lasers through finished lines, the
// pirate who steals cells and the whale who brings stars. Decoration only.
const Show = (() => {
  const canvas = document.getElementById('show'),
    c = canvas.getContext('2d'),
    reduced = matchMedia('(prefers-reduced-motion: reduce)'),
    TAU = Math.PI * 2,
    ink = '#160a35',
    colors = ['#ff2f62', '#2f8dff', '#ffa726', '#3fe0ab', '#9c62ff', '#ff62b8'];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (t) => t * t * (3 - 2 * t);
  let effects = [],
    clock = 0,
    drawn = false,
    guest = null;

  // Cards move while they are being sorted, so targets are looked up in every frame.
  function middle(node) {
    const r = node.getBoundingClientRect();
    return r.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2, r: Math.min(r.width, r.height) / 2 } : null;
  }
  function seen(node) {
    const r = node.getBoundingClientRect(),
      box = document.getElementById('boardsContainer').getBoundingClientRect();
    return r.width > 0 && r.bottom > box.top && r.top < Math.min(box.bottom, innerHeight);
  }
  const put = (type, seconds, o) => {
    if (!reduced.matches && effects.length < 260) effects.push({ type, age: 0, seconds, ...o });
  };
  function sparks(x, y, tint, count, power = 1) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU,
        v = (60 + Math.random() * 190) * power;
      put('spark', 0.3 + Math.random() * 0.35, { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, tint, size: 1.6 + Math.random() * 3 });
    }
  }
  function word(text, node, tint = '#ffe36a', size = 30) {
    const at = middle(node);
    if (at) put('word', 1, { text, x: at.x, y: at.y, tint, size });
  }
  // The called ball splits up and dives into every card that has the number.
  function call(ball, cells, number) {
    const from = middle(ball);
    if (!from || reduced.matches) return;
    cells
      .filter(seen)
      .slice(0, 14)
      .forEach((node, i) => put('shot', 0.24 + i * 0.012, { from, node, tint: colors[(number - 1) % 6], bend: (i % 2 ? 1 : -1) * (40 + i * 9) }));
  }
  function line(cells) {
    if (cells.every(seen)) put('laser', 0.75, { nodes: [cells[0], cells[4]] });
  }

  // ------------------------------------------------------------ the two visitors
  function face(g, x, y, r, mood) {
    for (const s of [-1, 1]) {
      g.beginPath();
      if (mood === 'joy') {
        g.arc(x + s * r * 0.4, y + r * 0.08, r * 0.2, Math.PI * 1.1, Math.PI * 1.9);
        g.lineWidth = r * 0.13;
        g.strokeStyle = ink;
        g.stroke();
      } else {
        g.arc(x + s * r * 0.4, y, r * 0.15, 0, TAU);
        g.fillStyle = ink;
        g.fill();
      }
    }
    g.beginPath();
    g.arc(x, y + r * 0.26, r * 0.24, 0, Math.PI);
    g.closePath();
    g.fillStyle = '#7c1535';
    g.fill();
  }
  // A cat in a saucer with a pirate hat. s is half the width of the saucer.
  function pirate(g, x, y, s, t, o = {}) {
    g.save();
    g.translate(x, y);
    g.rotate(o.tilt || 0);
    g.scale(s / 100, s / 100);
    g.lineJoin = g.lineCap = 'round';
    g.lineWidth = 5;
    g.strokeStyle = ink;
    if (o.beam) {
      const f = g.createLinearGradient(0, 20, 0, o.beam);
      f.addColorStop(0, '#ff5fa0d0');
      f.addColorStop(1, '#ff5fa020');
      g.beginPath();
      g.moveTo(-26, 26);
      g.lineTo(26, 26);
      g.lineTo(62, o.beam);
      g.lineTo(-62, o.beam);
      g.fillStyle = f;
      g.fill();
    }
    // Cat.
    for (const k of [-1, 1]) {
      g.beginPath();
      g.moveTo(k * 34, -44);
      g.lineTo(k * 37, -76);
      g.lineTo(k * 10, -60);
      g.closePath();
      g.fillStyle = '#2f2a4a';
      g.fill();
      g.stroke();
    }
    g.beginPath();
    g.arc(0, -34, 37, 0, TAU);
    g.fillStyle = '#4a4470';
    g.fill();
    g.stroke();
    g.beginPath();
    g.ellipse(0, -20, 20, 14, 0, 0, TAU);
    g.fillStyle = '#e9e4ff';
    g.fill();
    g.beginPath();
    g.arc(14, -38, 9, 0, TAU);
    g.fillStyle = '#ffe14a';
    g.fill();
    g.beginPath();
    g.ellipse(15 + Math.sin(t * 2) * 2, -38, 3, 7, 0, 0, TAU);
    g.fillStyle = ink;
    g.fill();
    g.beginPath();
    g.arc(-14, -38, 11, 0, TAU);
    g.fill();
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-34, -52);
    g.lineTo(34, -32);
    g.stroke();
    g.beginPath();
    g.moveTo(-9, -20);
    g.quadraticCurveTo(0, -8, 11, -21);
    g.stroke();
    g.lineWidth = 5;
    // Hat.
    g.beginPath();
    g.moveTo(-56, -58);
    g.quadraticCurveTo(-34, -112, 0, -96);
    g.quadraticCurveTo(34, -112, 56, -58);
    g.quadraticCurveTo(0, -78, -56, -58);
    g.fillStyle = '#c81e4a';
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(0, -86, 9, 0, TAU);
    g.rect(-5, -80, 10, 8);
    g.fillStyle = '#fff';
    g.fill();
    g.fillStyle = ink;
    for (const k of [-3.5, 3.5]) g.fillRect(k - 1.6, -88, 3.4, 4);
    // Dome and saucer.
    g.beginPath();
    g.arc(0, -4, 52, Math.PI * 1.12, Math.PI * 1.88);
    g.strokeStyle = '#bff4ffaa';
    g.stroke();
    g.strokeStyle = ink;
    const f = g.createLinearGradient(0, -14, 0, 34);
    f.addColorStop(0, '#ffd7e6');
    f.addColorStop(0.45, '#e04a86');
    f.addColorStop(1, '#6a1246');
    g.beginPath();
    g.ellipse(0, 8, 100, 27, 0, 0, TAU);
    g.fillStyle = f;
    g.fill();
    g.stroke();
    for (let i = -3; i < 4; i++) {
      g.beginPath();
      g.arc(i * 26, 12 + (3 - Math.abs(i)) * 2.4, 6.5, 0, TAU);
      g.fillStyle = (i + 9 + Math.floor(t * 7)) % 2 ? '#fff3a0' : '#ff9a3d';
      g.fill();
    }
    g.restore();
  }
  function whale(g, x, y, s, t, dir = 1) {
    g.save();
    g.translate(x, y);
    g.rotate(Math.sin(t * 2.4) * 0.06);
    g.scale((s / 100) * dir, s / 100);
    g.lineJoin = 'round';
    g.lineWidth = 5;
    g.strokeStyle = ink;
    const flick = Math.sin(t * 6) * 14;
    g.beginPath();
    g.moveTo(-78, -4);
    g.quadraticCurveTo(-104, -10, -122, -44 + flick);
    g.quadraticCurveTo(-140, -20 + flick, -132, 2);
    g.quadraticCurveTo(-140, 24 - flick * 0.3, -118, 36 - flick * 0.3);
    g.quadraticCurveTo(-98, 22, -76, 22);
    g.fillStyle = '#4b7bff';
    g.fill();
    g.stroke();
    const f = g.createLinearGradient(0, -60, 0, 60);
    f.addColorStop(0, '#9fc4ff');
    f.addColorStop(0.55, '#4b7bff');
    f.addColorStop(1, '#2a3fb8');
    g.beginPath();
    g.moveTo(98, 4);
    g.bezierCurveTo(98, -66, -34, -78, -88, 2);
    g.bezierCurveTo(-54, 62, 92, 68, 98, 4);
    g.fillStyle = f;
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(94, 14);
    g.bezierCurveTo(50, 34, -20, 34, -60, 24);
    g.bezierCurveTo(-20, 58, 76, 58, 94, 14);
    g.fillStyle = '#eef6ff';
    g.fill();
    for (const [px, py, r] of [
      [-44, -14, 9],
      [-10, -34, 7],
      [14, -18, 5],
      [-22, 8, 5],
      [30, -42, 6],
    ])
      star(g, px, py, r, '#fff2a0', t);
    g.beginPath();
    g.arc(58, -8, 8, 0, TAU);
    g.fillStyle = ink;
    g.fill();
    g.beginPath();
    g.arc(61, -11, 2.8, 0, TAU);
    g.fillStyle = '#fff';
    g.fill();
    g.beginPath();
    g.arc(44, 8, 7, 0, TAU);
    g.fillStyle = '#ff8fb8aa';
    g.fill();
    // Fin and a fountain of stars.
    g.save();
    g.translate(10, 34);
    g.rotate(0.4 + Math.sin(t * 5) * 0.25);
    g.beginPath();
    g.ellipse(0, 18, 13, 30, 0.3, 0, TAU);
    g.fillStyle = '#3557d8';
    g.fill();
    g.stroke();
    g.restore();
    for (let i = 0; i < 6; i++) {
      const u = (t * 0.9 + i / 6) % 1,
        a = ((i % 3) - 1) * 0.7;
      g.globalAlpha = 1 - u;
      star(g, 20 + a * u * 60, -58 - Math.sin(u * 2.4) * 48, 10 * (1 - u * 0.4), '#ffe14a', t * 3 + i);
    }
    g.restore();
  }
  function star(g, x, y, r, fill, turn = 0) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = turn - Math.PI / 2 + (i * Math.PI) / 5,
        d = i % 2 ? r * 0.46 : r;
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  }

  // Announced: the visitor flies in and circles. Working: it carries the cell, then leaves.
  function visit(kind) {
    if (reduced.matches) return;
    guest = { kind, age: 0, state: 'in', trail: [] };
  }
  function work(jobs) {
    if (!guest) return;
    guest.state = 'work';
    guest.age = 0;
    guest.jobs = jobs.filter((j) => seen(j.to));
    if (!guest.jobs.length) guest.state = 'out';
  }
  const leave = () => guest && guest.state !== 'out' && Object.assign(guest, { state: 'out', age: 0 });
  function visitor(dt, W, H) {
    const box = document.getElementById('boardsContainer').getBoundingClientRect(),
      s = clamp(box.width * 0.13, 46, 118),
      home = { x: box.x + box.width * (0.5 + 0.3 * Math.sin(clock * 1.7)), y: box.y + Math.min(box.height, H - box.y) * (0.34 + 0.08 * Math.sin(clock * 3.1)) },
      steal = guest.kind === 'steal';
    guest.age += dt;
    let goal = home,
      beam = 0;
    if (guest.state === 'in') guest.pos ??= { x: steal ? W + s * 1.5 : box.x - s * 2, y: H * 0.25 };
    else if (guest.state === 'work') {
      const job = guest.jobs[0],
        from = job.from && middle(job.from),
        to = middle(job.to),
        t = guest.age;
      if (steal && from && to) {
        const above = (p) => ({ x: p.x, y: p.y - s * 1.05 });
        goal = above(t < 0.45 ? from : to);
        beam = t > 0.18 && t < 0.5 ? 105 : t > 0.85 && t < 1.1 ? 105 : 0;
        if (t > 0.3 && t < 0.98) {
          const u = clamp((t - 0.3) / 0.68, 0, 1);
          chip(guest.pos.x, guest.pos.y + s * (0.35 + 0.7 * (1 - Math.sin(u * Math.PI))), s * 0.2);
        }
        if (!guest.took && t > 0.3) {
          guest.took = true;
          sparks(from.x, from.y, '#ff5fa0', 14);
          word('내 칸!', job.from, '#ff9ac0', 28);
        }
        if (!guest.gave && t > 0.98) {
          guest.gave = true;
          sparks(to.x, to.y, '#ffe14a', 18);
          word('획득!', job.to, '#ffe36a', 30);
        }
      } else if (to) {
        goal = { x: box.x + box.width * clamp(t / 1.2, 0, 1), y: home.y };
        if (!guest.gave && t > 0.25) {
          guest.gave = true;
          guest.jobs.slice(0, 9).forEach((j, i) => put('gift', 0.55 + i * 0.05, { from: { ...guest.pos }, node: j.to }));
        }
      }
      if (t > 1.3) leave();
    } else {
      goal = { x: steal ? -s * 3 : W + s * 3, y: -s };
      if (guest.age > 0.9) {
        guest = null;
        return;
      }
    }
    const p = guest.pos ?? (guest.pos = { ...home }),
      k = 1 - Math.exp(-dt * (guest.state === 'in' ? 4.5 : guest.state === 'work' ? 13 : 5)),
      dx = (goal.x - p.x) * k;
    p.x += dx;
    p.y += (goal.y - p.y) * k;
    if (steal) pirate(c, p.x, p.y + Math.sin(clock * 9) * 3, s, clock, { tilt: clamp(dx / 60, -0.4, 0.4), beam });
    else {
      if (Math.random() < 0.5) put('spark', 0.7, { x: p.x - s, y: p.y, vx: -40, vy: 30, tint: '#fff2a0', size: 4 });
      whale(c, p.x, p.y, s, clock);
    }
  }
  function chip(x, y, r) {
    c.save();
    c.translate(x, y);
    c.rotate(clock * 5);
    c.fillStyle = '#ff2f7a';
    c.beginPath();
    c.roundRect(-r, -r, 2 * r, 2 * r, r * 0.4);
    c.fill();
    c.lineWidth = r * 0.16;
    c.strokeStyle = '#fff';
    c.stroke();
    star(c, 0, 0, r * 0.62, '#fff');
    c.restore();
  }

  function frame(dt) {
    if (!effects.length && !guest) {
      if (drawn) c.clearRect(0, 0, innerWidth, innerHeight);
      drawn = false;
      return;
    }
    drawn = true;
    clock += dt;
    const W = innerWidth,
      H = innerHeight,
      dpr = Math.min(1.5, devicePixelRatio || 1) * Pace.quality;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    for (const e of effects) {
      e.age += dt;
      const t = Math.min(1, e.age / e.seconds);
      if (e.type === 'spark') {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        c.globalAlpha = 1 - t;
        c.beginPath();
        c.arc(e.x, e.y, e.size * (1.2 - t * 0.6), 0, TAU);
        c.fillStyle = e.tint;
        c.fill();
      } else if (e.type === 'shot' || e.type === 'gift') {
        const to = middle(e.node);
        if (!to) continue;
        const spot = (u) => {
          const v = u * u,
            arc = Math.sin(v * Math.PI) * (e.bend || 0);
          return [e.from.x + (to.x - e.from.x) * v + arc, e.from.y + (to.y - e.from.y) * v - (e.type === 'gift' ? Math.sin(v * Math.PI) * 40 : 0)];
        };
        if (t < 1) {
          const [x, y] = spot(t),
            [px, py] = spot(Math.max(0, t - 0.22));
          if (e.type === 'gift') star(c, x, y, 17, '#ffe14a', clock * 6);
          else {
            const f = c.createLinearGradient(px, py, x, y + 0.01);
            f.addColorStop(0, e.tint + '00');
            f.addColorStop(1, e.tint);
            c.lineCap = 'round';
            c.lineWidth = 11;
            c.strokeStyle = f;
            c.beginPath();
            c.moveTo(px, py);
            c.lineTo(x, y);
            c.stroke();
            c.beginPath();
            c.arc(x, y, 7, 0, TAU);
            c.fillStyle = '#fff';
            c.fill();
          }
        } else {
          put('ring', 0.3, { node: e.node, tint: e.type === 'gift' ? '#ffe14a' : e.tint });
          sparks(to.x, to.y, e.type === 'gift' ? '#ffe14a' : e.tint, 7, 0.8);
        }
      } else if (e.type === 'ring') {
        const to = middle(e.node);
        if (!to) continue;
        c.globalAlpha = 1 - t;
        c.beginPath();
        c.arc(to.x, to.y, to.r * (0.7 + t * 1.5), 0, TAU);
        c.lineWidth = 6 * (1 - t) + 1;
        c.strokeStyle = e.tint;
        c.stroke();
      } else if (e.type === 'laser') {
        const [a, b] = e.nodes.map(middle);
        if (!a || !b) continue;
        const u = ease(clamp(t * 3, 0, 1)),
          dx = b.x - a.x,
          dy = b.y - a.y,
          l = Math.hypot(dx, dy) || 1,
          ox = (dx / l) * a.r,
          oy = (dy / l) * a.r;
        c.lineCap = 'round';
        c.globalAlpha = clamp((1 - t) * 2.4, 0, 1);
        for (const [width, tint] of [
          [16, '#ffb02e90'],
          [8, '#ffe36a'],
          [3, '#fff'],
        ]) {
          c.lineWidth = width;
          c.strokeStyle = tint;
          c.beginPath();
          c.moveTo(a.x - ox, a.y - oy);
          c.lineTo(a.x - ox + (dx + 2 * ox) * u, a.y - oy + (dy + 2 * oy) * u);
          c.stroke();
        }
      }
      c.globalAlpha = 1;
    }
    if (guest) visitor(dt, W, H);
    for (const e of effects) {
      const t = e.age / e.seconds;
      if (e.type !== 'word' || t >= 1) continue;
      const grow = t < 0.16 ? 0.4 + (t / 0.16) * 0.8 : 1.2 - clamp((t - 0.16) * 3, 0, 0.2);
      c.globalAlpha = clamp((1 - t) * 4, 0, 1);
      c.font = `italic 1000 ${e.size * grow}px Nunito, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.lineWidth = e.size * 0.26;
      c.strokeStyle = ink;
      c.fillStyle = e.tint;
      const x = clamp(e.x, 60, W - 60),
        y = e.y - t * 26;
      c.strokeText(e.text, x, y);
      c.fillText(e.text, x, y);
      c.globalAlpha = 1;
    }
    effects = effects.filter((e) => e.age < e.seconds);
  }
  function reset() {
    effects = [];
    guest = null;
  }
  return { frame, reset, call, line, word, visit, work, leave, pirate, whale };
})();
