// Everything on the canvas. Reads the match, never changes it.
const Stage = (() => {
  const { W, HATCH, POSTS, POST } = Invasion, H = 800, GROUND = 505, TAU = Math.PI * 2, INK = '#07101f';
  const COLORS = ['#25e7f3', '#ffd13e', '#6de457', '#a268ff', '#ff5fa7', '#4f92ff', '#ff9239', '#45d9bf', '#db6bff', '#ff6a58'];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)'), sprites = new Map(), color = (p) => COLORS[p.id % COLORS.length];
  let canvas, x, background, hull, compact = false, parts = [], texts = [], cam = null, trauma = 0, flash = 0, dark = 0, bars = 0, clock = 0, cabin = [], gone = 0, bend = POSTS.map(() => 0), looks = new Map();
  // Render the distant sky, skyline and landing field once in world coordinates.
  function makeBackground() {
    const c = document.createElement('canvas');
    c.width = W * 1.8;
    c.height = H * 1.8;
    const x = c.getContext('2d');
    x.scale(1.8, 1.8);
    const sky = x.createLinearGradient(0, 0, 0, 525);
    ['#050d2c', '#1a255b', '#554186', '#b375aa', '#ffb48e'].forEach((color, i) =>
      sky.addColorStop(i / 4, color),
    );
    x.fillStyle = sky;
    x.fillRect(0, 0, W, H);
    let key = 161;
    const rand = () => (key = (Math.imul(key, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 340; i++) {
      const px = rand() * W,
        py = rand() * 410;
      x.fillStyle = i % 2 ? '#e2faff' : '#bfe2ff';
      x.globalAlpha = 0.24 + rand() * 0.76;
      const r = rand() * 1.6 + 0.6;
      x.fillRect(px - r, py - r, r * 2, r * 2);
      if (i % 15 === 0) {
        x.fillRect(px - 6, py - 1, 12, 2);
        x.fillRect(px - 1, py - 6, 2, 12);
      }
    }
    x.globalAlpha = 1;
    // Folds of the aurora above a ringed gas giant.
    for (let i = 0; i < W; i += 2) {
      const h = 190 + Math.sin(i * 0.013) * 34 + Math.sin(i * 0.004) * 77;
      const curtain = x.createLinearGradient(0, h - 165, 0, h + 32);
      curtain.addColorStop(0, '#64ffd800');
      curtain.addColorStop(0.8, '#55ffe970');
      curtain.addColorStop(1, '#4ce1ff00');
      x.globalAlpha = 0.35 + rand() * 0.38;
      x.fillStyle = curtain;
      x.fillRect(i, h - 165, 2, 197);
    }
    x.globalAlpha = 1;
    x.save();
    x.translate(913, 187);
    x.rotate(-0.32);
    const rings = (front) => {
      for (const [r, width, tint] of [
        [150, 18, '#a79cff'],
        [172, 6, '#fdd3fc'],
        [186, 2, '#fffaff'],
      ]) {
        x.beginPath();
        x.ellipse(0, 0, r, r * 0.2, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
        x.strokeStyle = tint;
        x.lineWidth = width;
        x.stroke();
      }
    };
    rings(false);
    x.save();
    x.beginPath();
    x.arc(0, 0, 96, 0, TAU);
    x.clip();
    let planet = x.createRadialGradient(-52, -58, 3, -30, -40, 147);
    planet.addColorStop(0, '#fff0dc');
    planet.addColorStop(0.42, '#ff99c1');
    planet.addColorStop(0.75, '#b552af');
    planet.addColorStop(1, '#422685');
    x.fillStyle = planet;
    x.fillRect(-100, -100, 200, 200);
    for (let i = 0; i < 15; i++) {
      x.strokeStyle = i % 2 ? '#ffbee43d' : '#9936a93d';
      x.lineWidth = rand() * 10 + 2;
      x.beginPath();
      x.ellipse(0, -115 + i * 14, 122, 35, 0, 0, Math.PI);
      x.stroke();
    }
    x.restore();
    rings(true);
    x.restore();
    // Silhouettes, lit windows and antenna beacons.
    for (let layer = 0; layer < 3; layer++) {
      x.fillStyle = ['#6a5288', '#44356e', '#222956'][layer];
      x.beginPath();
      x.moveTo(0, 540);
      for (let i = 0; i <= W + 50; i += 50) x.lineTo(i, 364 + layer * 55 - rand() * 105);
      x.lineTo(W, 540);
      x.fill();
    }
    for (let i = 0; i < 55; i++) {
      const left = i * 24 - 4,
        w = 12 + rand() * 30,
        y = 420 - rand() * 104;
      x.fillStyle = i % 2 ? '#1b204e' : '#2c2455';
      x.fillRect(left, y, w, 505 - y);
      x.fillRect(left + w / 2 - 2, y - 22, 4, 23);
      x.fillStyle = i % 3 ? '#53e7ec' : '#ffc1bb';
      x.fillRect(left + w / 2 - 2, y - 22, 4, 4);
      for (let row = y + 10; row < 465; row += 10) {
        for (let col = left + 5; col < left + w - 4; col += 8) if (rand() < 0.32) x.fillRect(col, row, 4, 4);
      }
    }
    const field = x.createLinearGradient(0, 464, 0, H);
    field.addColorStop(0, '#35929a');
    field.addColorStop(0.21, '#186376');
    field.addColorStop(1, '#0a233f');
    x.fillStyle = field;
    x.fillRect(0, 464, W, H - 464);
    x.strokeStyle = '#79e5e526';
    x.lineWidth = 2;
    for (let i = 0; i < 28; i++) {
      x.beginPath();
      x.moveTo(600 + (i - 14) * 47, 464);
      x.lineTo(600 + (i - 14) * 140, H);
      x.stroke();
    }
    for (let i = 1; i < 11; i++) {
      x.fillStyle = '#79e5e522';
      x.fillRect(0, 464 + i * i * 3.3, W, 2);
    }
    for (let i = 0; i < 145; i++) {
      const px = rand() * W,
        py = rand() * (H - 464) + 464;
      x.fillStyle = i % 4 ? '#6aeace66' : '#ffe19699';
      x.fillRect(px, py, 3 + rand() * 6, 3);
    }
    for (let i = 0; i < 32; i++) {
      const px = rand() * W,
        py = 458 + rand() * 30;
      const h = 10 + rand() * (Math.abs(px - 600) > 440 ? 115 : 35);
      x.fillStyle = '#0c3653';
      x.beginPath();
      x.moveTo(px - 16, py);
      x.lineTo(px, py - h);
      x.lineTo(px + 16, py);
      x.closePath();
      x.fill();
      x.fillStyle = '#53efdf';
      x.beginPath();
      x.moveTo(px - 13, py - 4);
      x.lineTo(px, py - h);
      x.lineTo(px, py - h * 0.36);
      x.fill();
    }
    return c;
  }
  function alienSprite(color) {
    if (sprites.has(color)) return sprites.get(color);
    const c = document.createElement('canvas');
    c.width = c.height = 288;
    const x = c.getContext('2d');
    x.scale(2.25, 2.25);
    const g = x.createRadialGradient(42, 34, 5, 64, 67, 55);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.12, color);
    g.addColorStop(0.68, color);
    g.addColorStop(1, '#132139');
    x.shadowColor = color;
    x.shadowBlur = 16;
    x.fillStyle = g;
    x.beginPath();
    x.arc(64, 65, 49, 0, TAU);
    x.fill();
    x.shadowBlur = 0;
    x.fillStyle = color;
    x.beginPath();
    x.arc(40, 18, 9, 0, TAU);
    x.arc(88, 18, 9, 0, TAU);
    x.fill();
    x.strokeStyle = color;
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(45, 28);
    x.lineTo(40, 18);
    x.moveTo(83, 28);
    x.lineTo(88, 18);
    x.stroke();
    sprites.set(color, c);
    return c;
  }
  // The ship without its moving lights, painted once.
  function makeHull() {
    const c = document.createElement('canvas'); c.width = 900; c.height = 460; const g = c.getContext('2d'); g.scale(3, 3); g.translate(150, 90);
    g.shadowColor = '#25e7f3'; g.shadowBlur = 40; const dome = g.createRadialGradient(-28, -36, 5, 0, -18, 70); dome.addColorStop(0, 'rgba(255,255,255,.9)'); dome.addColorStop(0.35, 'rgba(80,238,255,.62)'); dome.addColorStop(1, 'rgba(79,73,203,.35)'); g.fillStyle = dome; g.beginPath(); g.arc(0, -10, 66, Math.PI, TAU); g.fill(); g.shadowBlur = 0;
    const metal = g.createLinearGradient(0, -32, 0, 54); metal.addColorStop(0, '#9495ed'); metal.addColorStop(0.38, '#383a91'); metal.addColorStop(0.6, '#1a2057'); metal.addColorStop(1, '#080b35'); g.fillStyle = metal; g.beginPath(); g.ellipse(0, 6, 130, 43, 0, 0, TAU); g.fill();
    const rim = g.createLinearGradient(-120, 0, 120, 0); rim.addColorStop(0, '#754eff'); rim.addColorStop(0.5, '#2af0ef'); rim.addColorStop(1, '#754eff'); g.strokeStyle = rim; g.lineWidth = 9; g.beginPath(); g.ellipse(0, 5, 124, 35, 0, 0, TAU); g.stroke();
    return c;
  }
  function init(el) { canvas = el; x = canvas.getContext('2d', { alpha: false }); background = makeBackground(); hull = makeHull(); COLORS.forEach(alienSprite); }
  function reset() { parts = []; texts = []; cam = null; trauma = flash = dark = bars = gone = 0; cabin = []; looks = new Map(); bend = POSTS.map(() => 0); }
  function resize(w, h, dpr) { compact = w < 710; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const Y = (z, h = 0) => GROUND + z - h, look = (p) => { let v = looks.get(p.id); if (!v) looks.set(p.id, (v = { step: p.slot, spin: 0, joy: 0 })); return v; };
  const size = (p, k) => 35 * k * (0.94 + p.z / 1900);

  // ---------------------------------------------------------------- effects
  function add(kind, px, py, o = {}) { if (parts.length < 320 && !reduced.matches) parts.push({ kind, x: px, y: py, vx: 0, vy: 0, g: 0, life: 0.8, t: 0, size: 8, spin: 0, turn: Math.random() * TAU, color: '#8fffff', ...o }); }
  function burst(kind, px, py, n, v, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = v * (0.35 + Math.random() * 0.65); add(kind, px, py, { vx: Math.cos(a) * q, vy: Math.sin(a) * q * 0.75 - v * 0.2, spin: (Math.random() - 0.5) * 9, ...o, life: (o.life || 0.8) * (0.6 + Math.random() * 0.6), size: (o.size || 8) * (0.6 + Math.random() * 0.7) }); } }
  function say(text, px, py, tint = '#fff', big = 27, life = 1) { if (texts.some((t) => t.text === text && t.t < 0.3)) return; if (texts.length > 4) texts.shift(); texts.push({ text, x: px, y: py, tint, big, life, t: 0 }); }
  const shake = (v) => { if (!reduced.matches) trauma = Math.min(1, trauma + v); };
  function handle(e, m, focus) {
    const few = m.alive <= 9 || e.id === focus || e.by === focus, px = e.x || 0, py = Y(e.z || 0, e.h || 0), up = py - 74 * (few ? 1 : m.k) - 12;
    switch (e.type) {
      case 'caught': say(e.by >= 0 ? '밀렸다!' : '잡혔다!', px, up, '#ffe27a', 30); burst('dot', px, py, 14, 220, { g: -260 }); shake(0.2); break;
      case 'mass': burst('dot', px, py, 16, 260, { g: -300 }); shake(0.12); break;
      case 'shove': if (few) { say(e.light ? '떠밀기!' : '밀치기!', px, up, '#ffc9a0', 25, 0.8); add('pow', px, py - 6, { size: 30, life: 0.26 }); } break;
      case 'decoy': say('소 먼저!', px, py - 90, '#fff', 27); break;
      case 'cow': say('음메에에!', px, py - 90, '#fff', 34, 1.3); burst('dot', px, py, 14, 220, { g: -260 }); break;
      case 'moo': burst('dust', px, py + 8, 10, 170, { size: 15, color: '#8bd6d6' }); shake(0.25); say('음메!', px, py - 80, '#d9f7ff', 25); break;
      case 'cling': say('꽉!', px, up - 20, '#b9f59a', 30); break;
      case 'slip': say('미끌!', px, up - 20, '#ff9fb8', 32); shake(0.2); break;
      case 'held': say('버텼다!', px, up - 20, '#b9f59a', 32, 1.1); break;
      case 'flail': say('버둥버둥!', px, up, '#fff', 25, 0.8); break;
      case 'drop': say('쏙 빠졌다!', px, up, '#b9f59a', 31, 1.1); break;
      case 'grab': say('다리 잡았다!', px, up - 34, '#ffe27a', 31, 1.1); shake(0.15); break;
      case 'rescue': say('같이 떨어진다!', px, up, '#b9f59a', 29, 1.1); break;
      case 'both': say('둘 다 끌려간다!', px, up - 30, '#ffb0c4', 30, 1.1); shake(0.3); break;
      case 'climb': say('밟고 내려간다!', px, up - 20, '#ffe27a', 30, 0.9); add('pow', px, py, { size: 34, life: 0.28 }); shake(0.2); break;
      case 'kickoff': say('차 버렸다!', px, up - 60, '#ffc9a0', 30, 0.9); add('pow', px, py, { size: 34, life: 0.28 }); shake(0.2); break;
      case 'drop2': say('둘 다 떨어졌다!', px, up, '#b9f59a', 31, 1.1); break;
      case 'split': say('두 UFO가 당긴다!', px, up - 30, '#ffe27a', 31, 1.4); break;
      case 'torn': say('놓쳤다!', px, up, '#b9f59a', 31); shake(0.3); break;
      case 'kick': if (few) { say('뻥!', px, up, '#ffc9a0', 26, 0.7); add('pow', px, py, { size: 30, life: 0.26 }); } break;
      case 'graze': say('스쳤다!', px, up, '#b9f59a', 28); shake(0.2); break;
      case 'thud': burst('dust', px, py + 26 * m.k, few ? 7 : 2, 130, { size: 13, color: '#7fc4d0', life: 0.5 }); shake(few ? 0.16 : 0.02); break;
      case 'out': cabin.unshift(e.id); cabin.length = Math.min(3, cabin.length); burst('ring', px, py, few ? 3 : 1, 0, { size: 24, life: 0.5 }); burst('dot', px, py, few ? 18 : 4, 260, { g: 200 }); shake(few ? 0.5 : 0.06); if (few) say('슝!', px, up + 30, '#ff9fb8', 36); break;
      case 'final': flash = reduced.matches ? 0.1 : 0.5; shake(0.8); break;
      case 'zap': {
        const mid = m.byId[e.by], ax = (px + mid.x) / 2, ay = (py + Y(mid.z, mid.h)) / 2;
        if (e.kind === 'miss') { say('헛발질!', mid.x, Y(mid.z, mid.h) - 84, '#d7dcec', 28, 0.8); break; }
        add('pow', ax, ay, { size: 38, life: 0.28 }); burst('star', ax, ay, 7, 240, { size: 9, color: '#ffe27a', g: 300 }); shake(0.24);
        say(e.kind === 'kick' ? '발차기!' : e.kind === 'swap' ? '밟고 내려간다!' : '끌어당기기!', ax, ay - 92, e.kind === 'swap' ? '#b9f59a' : '#ffe27a', e.kind === 'swap' ? 33 : 29, 0.85); break;
      }
      case 'clinch': say(e.last ? '엉겨 붙었다!!' : '붙잡았다!', px, py - 112, '#ffe27a', e.last ? 38 : 30, 1.2); break;
      case 'tear': say(e.last ? (e.flip ? '뒤집혔다!!' : '떨쳐 냈다!!') : '밀어 올렸다!', px, py + 112, '#fff', e.last ? 42 : 32, 1); add('pow', px, py + 20, { size: 52, life: 0.35 }); shake(0.45); break;
      case 'again': shake(0.3); break;
      case 'win': flash = reduced.matches ? 0.1 : 0.55; shake(0.9); for (const id of m.crowns) look(m.byId[id]).joy = 1; break;
    }
  }
  function advance(m, sim, real) {
    clock += sim;
    for (const p of m.players) { const v = look(p); v.step += sim * clamp(Math.hypot(p.vx, p.vz) / 12, 0, 20) * (p.state === 'run' ? 1 : 0.4); v.spin += ((p.state === 'float' ? Math.sin(clock * 1.3 + p.slot) * 0.9 : 0) - v.spin) * Math.min(1, sim * 4); }
    POSTS.forEach((q, i) => { const p = m.players.find((o) => o.post === q && o.ship >= 0); bend[i] += ((p ? (m.ships.find((s) => s.no === p.ship)?.x > q.x ? 1 : -1) * (0.1 + 0.04 * Math.sin(clock * 24)) : 0) - bend[i]) * Math.min(1, sim * 12); });
    for (const s of m.ships) if (s.state === 'hold' || s.state === 'mother') if (Math.random() < sim * (s.state === 'mother' ? 46 : 26)) { const half = s.state === 'mother' ? 210 : 44; add('dot', s.lx + (Math.random() - 0.5) * half * 2, Y(s.lz) - Math.random() * 60, { vy: -240 - Math.random() * 200, size: 5, life: 0.9 }); }
    if (m.phase === 'win' && Math.random() < real * 34) add('conf', 330 + Math.random() * 540, 250, { vy: 90 + Math.random() * 120, vx: (Math.random() - 0.5) * 120, g: 130, size: 13, spin: 6, life: 2, color: COLORS[Math.floor(Math.random() * COLORS.length)] });
    if (m.phase === 'win') gone += sim;
    for (const q of parts) { q.t += sim / q.life; q.vy += q.g * sim; q.x += q.vx * sim; q.y += q.vy * sim; q.turn += q.spin * sim; const d = Math.exp(-sim * 1.6); q.vx *= d; q.vy *= d; }
    parts = parts.filter((q) => q.t < 1); for (const t of texts) t.t += real / t.life; texts = texts.filter((t) => t.t < 1);
    trauma = Math.max(0, trauma - real * 1.7); flash = Math.max(0, flash - real * 1.8);
    const ease = 1 - Math.exp(-real * 4); dark += ((m.phase === 'final' ? 0.42 : m.piece?.kind === 'sweep' ? 0.28 : 0) - dark) * ease; bars += ((m.slow < 0.7 && m.phase === 'final' ? 1 : 0) - bars) * ease * 1.6;
    frame(m, real);
  }
  // The last picture stays as it is behind the result.
  const over = (m) => m.phase === 'win' || m.phase === 'done';
  function frame(m, dt) {
    let z = 1, cx = 600, cy = 400; const base = compact ? 1.12 : 1.04;
    if (m.phase === 'race') {
      const list = m.up(); let a = 1e9, b = -1e9; for (const p of list) { a = Math.min(a, p.x); b = Math.max(b, p.x); } const hold = m.alive <= 9 ? m.ships.filter((s) => s.state === 'hold' && s.catch && s.catch.kind !== 'help') : [];
      z = m.piece && m.piece.kind !== 'twin' ? 1 : clamp(1000 / (b - a + 330), base, 1.3); cx = (a + b) / 2; cy = 460;
      if (hold.length === 1 && !(m.piece?.kind === 'float')) { z = compact ? 1.34 : 1.2; cx = hold[0].lx * 0.7 + cx * 0.3; cy = 450; }
    }
    if (m.phase === 'final') { const list = m.duel.order.map((id) => m.byId[id]), top = Math.max(...list.map((p) => p.h)), slow = m.slow < 0.7; z = slow ? 2 : list.length > 4 ? 1.12 : m.duel.round === 1 && m.duel.t < 1.4 ? 1.05 : 1.34; cy = slow ? Y(100, top) + 40 : Y(100, list.reduce((s, p) => s + p.h, 0) / list.length) + 10; if (slow && m.duel.clinch) cx = (m.byId[m.duel.clinch.a].x + m.byId[m.duel.clinch.b].x) / 2; }
    if (over(m)) { const list = m.crowns.map((id) => m.byId[id]); cx = list.reduce((s, p) => s + p.x, 0) / list.length; const wide = Math.max(...list.map((p) => p.x)) - Math.min(...list.map((p) => p.x)); z = m.won < 0.5 ? 1.3 : clamp(900 / (wide + 420), 1.15, 1.9); cy = Y(list[0].z, list[0].h) - 40; }
    if (reduced.matches) z = 1;
    // Never show anything beyond the painting.
    const hx = W / 2 / z, hy = H / 2 / z, goal = { x: clamp(cx, hx, W - hx), y: clamp(cy, hy, H - hy), z };
    if (!cam) cam = { ...goal };
    const k = 1 - Math.exp(-dt * (m.phase === 'final' && m.slow < 1 ? 5 : over(m) ? 4 : 2.4)); for (const q of ['x', 'y', 'z']) cam[q] += (goal[q] - cam[q]) * k;
  }

  // ---------------------------------------------------------------- pictures
  function limb(ax, ay, bx, by, w, tint, tip = 1) { x.strokeStyle = tint; x.lineCap = 'round'; x.lineWidth = w; x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo((ax + bx) / 2 + (by - ay) * 0.14, (ay + by) / 2 - (bx - ax) * 0.14, bx, by); x.stroke(); if (tip) { x.fillStyle = tint; x.beginPath(); x.arc(bx, by, w * 0.72, 0, TAU); x.fill(); } }
  function star(px, py, r, tint, turn = 0) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = turn - Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; x.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q); } x.closePath(); x.fillStyle = tint; x.fill(); }
  function face(r, mood, t) {
    const y = -r * 0.08, g = r * 0.27, er = Math.max(2.2, r * 0.13); x.fillStyle = x.strokeStyle = INK; x.lineCap = 'round'; x.lineWidth = Math.max(1.3, r * 0.065);
    const eye = (s) => {
      x.beginPath();
      if (mood === 'joy' || mood === 'laugh') { x.arc(s * g, y + er * 0.5, er, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); }
      else if (mood === 'dizzy') { for (let i = 0; i < 16; i++) { const a = i * 0.62 + t * 7; x.lineTo(s * g + Math.cos(a) * er * 0.085 * i, y + Math.sin(a) * er * 0.085 * i); } x.stroke(); }
      else if (mood === 'scared') { x.fillStyle = '#fff'; x.arc(s * g, y, er * 1.5, 0, TAU); x.fill(); x.fillStyle = INK; x.beginPath(); x.arc(s * g + er * 0.2 * Math.sin(t * 30), y - er * 0.3, er * 0.6, 0, TAU); x.fill(); }
      else { x.ellipse(s * g, y, er * 0.75, er * 1.05, s * 0.2, 0, TAU); x.fill(); if (mood === 'angry') { x.beginPath(); x.moveTo(s * g * 0.45, y - er * 0.9); x.lineTo(s * g * 1.6, y - er * 2.1); x.stroke(); } }
    };
    eye(-1); eye(1); x.beginPath();
    if (mood === 'scared') { x.ellipse(0, r * 0.32, r * 0.15, r * 0.2, 0, 0, TAU); x.fill(); } else if (mood === 'joy' || mood === 'laugh') { x.arc(0, r * 0.16, r * 0.24, 0, Math.PI); x.closePath(); x.fill(); x.fillStyle = '#ff7f8e'; x.beginPath(); x.ellipse(0, r * 0.32, r * 0.12, r * 0.06, 0, 0, TAU); x.fill(); }
    else if (mood === 'angry') { x.moveTo(-r * 0.18, r * 0.3); x.lineTo(-r * 0.06, r * 0.24); x.lineTo(r * 0.06, r * 0.3); x.lineTo(r * 0.18, r * 0.24); x.stroke(); } else if (mood === 'dizzy') { x.arc(0, r * 0.32, r * 0.1, 0, TAU); x.stroke(); } else { x.arc(0, r * 0.18, r * 0.13, 0, Math.PI); x.stroke(); }
  }
  // One person. Hands and feet are given in body radii, everything else follows.
  function figure(px, py, r, tint, { hands, feet, mood = 'calm', turn = 0, sx = 1, sy = 1, t = 0 }) {
    x.save(); x.translate(px, py); x.rotate(turn); x.scale(sx, sy); const w = r * 0.27;
    feet.forEach(([a, b], i) => limb((i ? 1 : -1) * r * 0.42, r * 0.68, a * r, b * r, w, tint)); hands.forEach(([a, b], i) => { if (b > -0.6) limb((i ? 1 : -1) * r * 0.82, r * 0.1, a * r, b * r, w * 0.88, tint); });
    x.drawImage(alienSprite(tint), -r * 1.35, -r * 1.35, r * 2.7, r * 2.7);
    hands.forEach(([a, b], i) => { if (b <= -0.6) limb((i ? 1 : -1) * r * 0.82, r * 0.1, a * r, b * r, w * 0.88, tint); }); face(r, mood, t); x.restore();
  }
  function person(p, m, focus) {
    const v = look(p), final = m.phase === 'final' || over(m), r = size(p, final && p.state !== 'out' ? 1 : m.k), t = clock + p.slot * 0.31, tint = color(p); let px = p.x, py = Y(p.z, p.h) - r * 0.3;
    if (p.state === 'out') {
      if (p.t > 0.4) return; const u = p.t / 0.4, s = m.ships.find((q) => Math.abs(q.x - p.x) < 300) || { x: p.x };
      figure(mix(px, s.x, u), mix(py, final ? 170 : 175, u), r * (1 - u * 0.75), tint, { hands: [[-1.2, 0.9], [1.2, 0.9]], feet: [[-0.5, 1.5], [0.5, 1.5]], mood: 'scared', turn: u * 5, t }); return;
    }
    if (p.h < 170) { const f = 1 - p.h / 220; x.fillStyle = `rgba(1,7,28,${0.44 * f})`; x.beginPath(); x.ellipse(px, Y(p.z) + r * 0.92, r * f * 1.05, r * 0.3 * f, 0, 0, TAU); x.fill(); }
    if (p.id === focus) { x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.ellipse(px, Y(p.z) + r * 0.92, r * 1.35, r * 0.45, 0, 0, TAU); x.stroke(); }
    const wave = Math.sin(t * 13), wave2 = Math.cos(t * 11), pose = { hands: [[-1.18, 0.45], [1.18, 0.45]], feet: [[-0.48, 1.2], [0.48, 1.2]], t };
    if (over(m) && m.crowns.includes(p.id) && p.state !== 'fall') { const hop = Math.abs(Math.sin(clock * 6 + p.slot)); py -= hop * 34; Object.assign(pose, { mood: 'joy', hands: [[-1.1 - hop * 0.2, -1.25], [1.1 + hop * 0.2, -1.25]], feet: [[-0.6 - hop * 0.2, 1.2 - hop * 0.15], [0.6 + hop * 0.2, 1.2 - hop * 0.15]], turn: Math.sin(clock * 6 + p.slot) * 0.1 }); }
    else if (p.state === 'run') {
      const speed = Math.hypot(p.vx, p.vz), s = Math.sin(v.step), c = Math.cos(v.step), hot = p.scared > 0.25 || p.stagger > 0;
      if (p.duck > 0) { py += r * 0.62; Object.assign(pose, { mood: 'scared', sx: 1.22, sy: 0.5, hands: [[-0.55, -0.95], [0.55, -0.95]], feet: [[-1.25, 0.9], [1.25, 0.9]] }); }
      else if (p.lunge > 0) Object.assign(pose, { mood: 'angry', hands: [[p.face * 1.75, -0.15], [p.face * 1.75, 0.35]], feet: [[-0.5 - p.face * 0.5, 1.2], [0.5 - p.face * 0.2, 1.2]], turn: p.face * 0.2 });
      else if (speed > 14) { py -= Math.abs(s) * r * 0.14; const f = p.face; Object.assign(pose, { mood: p.stagger > 0 ? 'dizzy' : hot ? 'scared' : 'calm', feet: [[-0.35 + c * 0.55 * f, 1.2 - Math.max(0, s) * 0.4], [0.35 - c * 0.55 * f, 1.2 - Math.max(0, -s) * 0.4]], hands: hot ? [[-1.1 + wave * 0.15, -1.05 + wave2 * 0.2], [1.1 + wave2 * 0.15, -1.05 + wave * 0.2]] : [[-1.1 - c * 0.3 * f, 0.4 + s * 0.2], [1.1 - c * 0.3 * f, 0.4 - s * 0.2]], turn: clamp(p.vx / 1100, -0.2, 0.2) + (p.stagger > 0 ? wave * 0.16 : 0) }); }
      else pose.turn = Math.sin(t * 2) * 0.04;
    } else if (p.state === 'float') Object.assign(pose, { mood: p.lunge > 0 ? 'angry' : p.scared ? 'scared' : 'calm', turn: v.spin + (p.lunge > 0 ? -p.face * 0.5 : 0), hands: [[-1.35, -0.35 + Math.sin(t * 5) * 0.55], [1.35, -0.35 - Math.sin(t * 5) * 0.55]], feet: p.lunge > 0 ? [[p.face * 1.6, 0.9], [p.face * 1.7, 1.25]] : [[-0.6 + wave * 0.1, 1.3], [0.6 - Math.sin(t * 5) * 0.2, 1.3]] });
    else if (p.state === 'fall') Object.assign(pose, { mood: over(m) ? 'joy' : 'scared', hands: [[-1.05 + wave * 0.12, -1.3], [1.05 + wave2 * 0.12, -1.3]], feet: [[-0.75, 1.0 + wave * 0.15], [0.75, 1.0 - wave * 0.15]], turn: wave2 * 0.12 });
    else if (p.state === 'daze') { py += r * 0.24; Object.assign(pose, { mood: 'dizzy', hands: [[-1.1, 0.85], [1.1, 0.85]], feet: [[-1.0, 0.95], [1.0, 0.95]], turn: Math.sin(t * 5) * 0.1 }); }
    else if (p.state === 'grip') { py += r * 0.1; Object.assign(pose, { mood: 'angry', hands: [[-1.2 + wave * 0.1, 0.7], [1.2 + wave * 0.1, 0.7]], feet: [[-0.95, 1.22], [0.95, 1.22]], turn: (p.x < 600 ? -1 : 1) * 0.16 + wave * 0.05 }); }
    else if (p.state === 'caught') {
      if (p.post) { // legs to the sky, hands on the lamp
        const s = m.ships.find((q) => q.no === p.ship) || { x: px }, i = POSTS.indexOf(p.post), hx = p.post.x + Math.sin(bend[i]) * POST, hy = Y(p.post.z) - Math.cos(bend[i]) * POST + 14, a = Math.atan2(170 - hy, s.x - hx), d = r * (1.72 + 0.1 * wave); px = hx + Math.cos(a) * d; py = hy + Math.sin(a) * d; const turn = a - Math.PI / 2, cos = Math.cos(-turn), sin = Math.sin(-turn), lx = ((hx - px) * cos - (hy - py) * sin) / r, ly = ((hx - px) * sin + (hy - py) * cos) / r;
        Object.assign(pose, { mood: 'scared', turn, hands: [[lx - 0.12, ly], [lx + 0.12, ly]], feet: [[-0.5 + wave * 0.25, 1.35], [0.5 + wave2 * 0.25, 1.35]] });
      } else Object.assign(pose, { mood: 'scared', turn: Math.sin(t * 5) * 0.28, hands: [[-1.2 + wave * 0.25, -0.75 + wave2 * 0.55], [1.2 + wave2 * 0.25, -0.75 - wave * 0.55]], feet: [[-0.55 + wave2 * 0.35, 1.25], [0.55 - wave * 0.35, 1.25]] });
    } else if (p.state === 'beam') {
      const q = p.foe !== undefined ? m.byId[p.foe] : null, f = q ? Math.sign(q.x - p.x) || p.face : p.face, gx = q ? clamp((q.x - p.x) / r, -2.6, 2.6) : f * 1.5, gy = q ? clamp((Y(q.z, q.h) - Y(p.z, p.h)) / r, -2, 2) : 0;
      if (p.act === 'kick') Object.assign(pose, { mood: 'angry', turn: -f * 0.35, hands: [[-1.2, -0.6], [1.2, -0.6]], feet: [[gx * 0.62, gy * 0.6 + 0.2], [-f * 0.5, 1.3]] });
      else if (p.act === 'pull') Object.assign(pose, { mood: 'angry', turn: f * 0.2, hands: [[gx * 0.7, gy * 0.7 - 0.7], [gx * 0.7, gy * 0.7 + 0.3]], feet: [[-0.6, 1.3], [0.5, 1.3]] });
      else if (p.act === 'clinch') Object.assign(pose, { mood: 'angry', turn: f * 0.25 + wave * 0.06, hands: [[gx * 0.75, gy * 0.6 - 0.75 + wave * 0.12], [gx * 0.75, gy * 0.6 + 0.35 - wave * 0.12]], feet: [[-0.6 + wave2 * 0.3, 1.25], [0.6 - wave * 0.3, 1.25]] });
      else if (p.act === 'hurt') Object.assign(pose, { mood: 'dizzy', turn: -f * 0.4, hands: [[-1.3, -0.7], [1.3, -0.7]], feet: [[-0.8, 1.1], [0.8, 1.1]] });
      else if (p.act === 'laugh') Object.assign(pose, { mood: 'laugh', hands: [[-1.1, 0.2], [f * 1.5, -0.7]], feet: [[-0.5, 1.25], [0.5, 1.25]], turn: wave * 0.05 });
      else if (p.act === 'miss') Object.assign(pose, { mood: 'scared', turn: f * t * 6, hands: [[-1.3, -0.3], [1.3, -0.3]], feet: [[-0.7, 1.2], [0.7, 1.2]] });
      else Object.assign(pose, { mood: p.u > 0.7 ? 'scared' : 'angry', turn: Math.sin(t * 3) * 0.12, hands: [[-1.25, 0.55 + Math.sin(t * 9) * 0.45], [1.25, 0.55 - Math.sin(t * 9) * 0.45]], feet: [[-0.5 + wave * 0.18, 1.3], [0.5 - wave * 0.18, 1.3]] });
    }
    figure(px, py, r, tint, pose);
    if (p.state === 'daze' || p.stagger > 0) for (let i = 0; i < 3; i++) { const a = t * 6 + (i * TAU) / 3; star(px + Math.cos(a) * r * 0.9, py - r * 1.2 + Math.sin(a) * r * 0.25, r * 0.2, '#ffe27a'); }
    p.shownX = px; p.shownY = py; p.shownR = r;
  }
  // The leg somebody holds on to, drawn over both bodies.
  function chain(m) {
    for (const s of m.ships) { const c = s.catch; if (!c || c.kind !== 'pair' || !c.stage) continue; const a = m.byId[c.who[0]], b = m.byId[c.on]; if (a.ship < 0 || b.ship < 0 || a.shownX === undefined || b.shownX === undefined) continue; const high = a.shownY < b.shownY ? a : b, low = high === a ? b : a, r = high.shownR, hold = c.stage === 1 ? a : low, other = hold === a ? b : a, hx = other.shownX + (other === high ? -r * 0.3 : 0), hy = other.shownY + (other === high ? r * 1.1 : -r * 0.9); for (const d of [-1, 1]) limb(hold.shownX + d * r * 0.7, hold.shownY + (hold === high ? r * 0.3 : -r * 0.2), hx + d * 5, hy, r * 0.24, color(hold)); }
  }
  function cow(c) {
    const px = c.x, py = Y(c.z, c.h), air = c.state !== 'run', w = Math.sin(clock * (air ? 14 : 5)) * (Math.abs(c.vx) + Math.abs(c.vz) > 10 || air ? 1 : 0); x.save();
    if (c.h < 200) { x.fillStyle = `rgba(1,7,28,${0.42 * (1 - c.h / 220)})`; x.beginPath(); x.ellipse(px, Y(c.z) + 34, 46, 11, 0, 0, TAU); x.fill(); }
    x.translate(px, py); if (air) x.rotate(Math.sin(clock * 4) * 0.35); x.scale(c.face, 1); x.lineCap = 'round';
    for (const [a, d] of [[-27, 1], [-15, -1], [15, -1], [27, 1]]) { x.strokeStyle = '#cfd8ee'; x.lineWidth = 9; x.beginPath(); x.moveTo(a, 8); x.lineTo(a + w * d * 8, 29); x.stroke(); x.strokeStyle = '#2b2440'; x.beginPath(); x.moveTo(a + w * d * 8, 29); x.lineTo(a + w * d * 8, 32); x.stroke(); }
    const g = x.createLinearGradient(0, -26, 0, 22); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#b7c4e6'); x.fillStyle = g; x.beginPath(); x.ellipse(0, -4, 41, 23, 0, 0, TAU); x.fill(); x.fillStyle = '#ff9fbd'; x.beginPath(); x.ellipse(-14, 17, 10, 7, 0, 0, TAU); x.fill();
    x.save(); x.beginPath(); x.ellipse(0, -4, 41, 23, 0, 0, TAU); x.clip(); x.fillStyle = '#2b2440'; for (const [a, b, r1, r2] of [[-22, -12, 14, 11], [8, -20, 13, 9], [12, 8, 12, 8], [-36, 10, 8, 8]]) { x.beginPath(); x.ellipse(a, b, r1, r2, 0.4, 0, TAU); x.fill(); } x.restore();
    x.strokeStyle = '#cfd8ee'; x.lineWidth = 4; x.beginPath(); x.moveTo(-39, -8); x.quadraticCurveTo(-54, -4 + w * 6, -50, 12); x.stroke(); x.fillStyle = '#2b2440'; x.beginPath(); x.arc(-50, 13, 4.5, 0, TAU); x.fill();
    x.save(); x.translate(42, -19); x.rotate(air ? -0.3 : 0.06); x.fillStyle = '#ffe0a3'; for (const d of [-9, 9]) { x.beginPath(); x.ellipse(d, -18, 3, 7, d * 0.05, 0, TAU); x.fill(); } x.fillStyle = '#2b2440'; for (const d of [-1, 1]) { x.beginPath(); x.ellipse(d * 19, -8, 8, 4.5, d * 0.4, 0, TAU); x.fill(); } x.fillStyle = '#fff'; x.beginPath(); x.ellipse(0, 0, 15, 18, 0, 0, TAU); x.fill(); x.fillStyle = '#ff9fbd'; x.beginPath(); x.ellipse(2, 11, 13, 9, 0, 0, TAU); x.fill(); x.fillStyle = INK; for (const d of [-6, 7]) { x.beginPath(); x.arc(d, -4, air ? 3.6 : 2.6, 0, TAU); x.fill(); x.beginPath(); x.arc(d * 0.7 + 1, 10, 1.6, 0, TAU); x.fill(); } if (air) { x.beginPath(); x.ellipse(2, 18, 5, 6, 0, 0, TAU); x.fill(); } x.restore(); x.restore();
  }
  function post(i) {
    const q = POSTS[i], px = q.x, py = Y(q.z) + 30, b = bend[i], tx = px + Math.sin(b) * (POST + 26), ty = py - Math.cos(b) * (POST + 26); x.lineCap = 'round'; x.fillStyle = 'rgba(1,7,28,.42)'; x.beginPath(); x.ellipse(px, py, 26, 8, 0, 0, TAU); x.fill();
    for (const [w, tint] of [[13, '#101a45'], [8, '#5b6ec4'], [3, '#aab9ff']]) { x.strokeStyle = tint; x.lineWidth = w; x.beginPath(); x.moveTo(px - (w < 4 ? 2 : 0), py); x.quadraticCurveTo(px, py - POST * 0.62, tx - (w < 4 ? 2 : 0), ty); x.stroke(); }
    x.fillStyle = '#101a45'; x.beginPath(); x.roundRect(px - 17, py - 10, 34, 14, 5); x.fill(); x.save(); x.translate(tx, ty); x.rotate(b); x.globalCompositeOperation = 'lighter'; const g = x.createRadialGradient(0, -8, 2, 0, -8, 62); x.globalAlpha = clamp(1 - dark * 2, 0, 1); g.addColorStop(0, '#ffe9a9b0'); g.addColorStop(1, '#ffd46b00'); x.fillStyle = g; x.fillRect(-62, -70, 124, 124); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.fillStyle = dark > 0.32 ? '#8d95c9' : '#fff4cf'; x.beginPath(); x.arc(0, -8, 14, 0, TAU); x.fill(); x.strokeStyle = '#2b3677'; x.lineWidth = 4; x.stroke(); x.fillStyle = '#2b3677'; x.fillRect(-15, 4, 30, 7); x.restore();
  }
  function cone(s, m) {
    const mother = s.state === 'mother', hold = s.state === 'hold' || mother, locked = s.state === 'scan' && s.hold > 0, top = mother ? 205 : 190; if (s.state === 'idle' || s.state === 'leave') return;
    let half = s.r * (mother ? 1.12 : hold ? 0.95 : 1), lx = s.lx, ly = Y(s.lz) + 26, th = mother ? 150 : 34; if (s.state === 'sweep') { if (m.piece?.kind !== 'sweep' || s.no !== m.ships[0].no) return; lx = m.piece.x; }
    const a = hold ? 1 : locked ? 0.72 : 0.5, warm = !hold; x.save(); x.globalCompositeOperation = 'lighter';
    if (s.state === 'sweep') { const g = x.createLinearGradient(lx - 60, 0, lx + 60, 0); g.addColorStop(0, '#2dffff00'); g.addColorStop(0.5, '#a9fff5d0'); g.addColorStop(1, '#2dffff00'); x.fillStyle = g; x.beginPath(); x.moveTo(s.x - 34, top); x.lineTo(s.x + 34, top); x.lineTo(lx + 62, 752); x.lineTo(lx - 62, 752); x.fill(); x.restore(); return; }
    const g = x.createLinearGradient(0, top, 0, ly); g.addColorStop(0, warm ? '#fff3c4b0' : '#ebffffd0'); g.addColorStop(0.5, warm ? '#ffe27a4a' : '#55ffe370'); g.addColorStop(1, warm ? '#ffd45b30' : '#2dffff48'); x.globalAlpha = a; x.fillStyle = g; x.beginPath(); x.moveTo(s.x - th, top); x.lineTo(lx - half, ly); x.ellipse(lx, ly, half, half * 0.33, 0, Math.PI, 0, true); x.lineTo(s.x + th, top); x.closePath(); x.fill();
    x.strokeStyle = warm ? (locked ? '#ff9a5b' : '#ffe77d') : '#8efbe5'; x.lineWidth = hold ? 5 : 4; if (warm) { x.setLineDash([17, 9]); x.lineDashOffset = -clock * 66; } x.beginPath(); x.ellipse(lx, ly, half, half * 0.33, 0, 0, TAU); x.stroke(); x.setLineDash([]);
    if (hold) for (let i = 0; i < (mother ? 7 : 5); i++) { const v = 1 - ((clock * (mother ? 0.7 : 1.4) + i / (mother ? 7 : 5)) % 1); x.globalAlpha = 0.16 + v * 0.3; x.lineWidth = 3; x.beginPath(); x.ellipse(mix(s.x, lx, v), mix(top, ly, v), mix(th, half, v), mix(9, half * 0.33, v), 0, 0, TAU); x.stroke(); }
    x.restore();
  }
  function ship(s, m) {
    const mother = s.state === 'mother', away = over(m) ? gone * gone * 210 : 0, bob = Math.sin(clock * 2.7 + s.no * 2) * 5, z = mother ? 2.25 : s.guest ? 0.86 : 1, y = (mother ? 104 : 150) + bob - away; if (y < -260) return;
    x.save(); x.translate(s.x + (mother ? away * 0.7 : 0), y); x.rotate(reduced.matches ? 0 : clamp(s.vx * 0.00023, -0.16, 0.16)); x.scale(z, z); const hot = s.state === 'hold' || mother;
    x.fillStyle = hot ? '#c1fff1' : '#5b8bde'; x.beginPath(); x.ellipse(0, 42, 55, 17, 0, 0, TAU); x.fill();
    x.drawImage(hull, -150, -90, 300, 460 / 3);
    // The pilot, and whoever has been picked up so far
    const riders = mother ? cabin : cabin.slice(0, s.no ? 0 : 2); riders.forEach((id, i) => { const p = m.byId[id], q = [-38, 38, -2][i], r = i === 2 ? 0 : 13; if (r) { x.drawImage(alienSprite(color(p)), q - r * 1.35, -22 - r * 1.35, r * 2.7, r * 2.7); x.save(); x.translate(q, -22); face(r, 'scared', clock); x.restore(); } });
    x.fillStyle = s.guest ? '#ff8fd0' : '#7de46b'; x.beginPath(); x.arc(0, -24, 25, 0, TAU); x.fill(); x.fillStyle = '#06111f'; const lookX = clamp((s.lx - s.x) * 0.025, -5, 5); for (const d of [-9, 9]) { x.beginPath(); x.ellipse(d + lookX, -27, 6, 10, 0, 0, TAU); x.fill(); }
    if (over(m)) { x.strokeStyle = '#06111f'; x.lineWidth = 2.4; x.beginPath(); x.arc(lookX, -11, 5, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); }
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + clock * (hot ? 3 : 1); x.fillStyle = i % 2 ? '#ffd45b' : s.guest ? '#ff8fd0' : '#25e7f3'; x.beginPath(); x.arc(Math.cos(a) * 92, 8 + Math.sin(a) * 23, 6, 0, TAU); x.fill(); } x.restore();
  }
  function plate(text, tx, ty, font, tint, edge) {
    x.font = `900 ${font}px Pretendard, "Noto Sans KR", "Apple SD Gothic Neo", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; const label = Array.from(text), show = label.length > 9 ? label.slice(0, 5).join('') + '…' + label.slice(-3).join('') : text, w = Math.min(260, x.measureText(show).width + font * 0.75), z = cam?.z || 1, l = cam ? cam.x - W / 2 / z : 0; tx = clamp(tx, l + w / 2 + 5, l + W / z - w / 2 - 5);
    x.fillStyle = tint; x.beginPath(); x.roundRect(tx - w / 2, ty - font * 0.72, w, font * 1.44, font * 0.42); x.fill(); x.strokeStyle = edge; x.lineWidth = 2.5; x.stroke(); x.fillStyle = tint === '#ffcf56' ? '#091129' : '#fff'; x.fillText(show, tx, ty + 1, w - font * 0.4);
  }
  function tags(m, players, focus) {
    const z = cam?.z || 1, font = (compact ? 34 : 22) / Math.pow(z, 0.75), many = m.alive > (compact ? 9 : 20), duel = m.phase === 'final' ? m.duel.order : null, boxes = [];
    for (const p of players) {
      if (p.state === 'out' || p.shownX === undefined) continue; const held = p.ship >= 0 && !duel, me = p.id === focus; if (many && !me && !(held && m.alive < 40)) continue;
      const r = p.shownR; let tx = p.shownX, ty = p.shownY + r * 1.42 + font * 0.8;
      if (duel) { const n = duel.length, c = m.duel.clinch, i = duel.indexOf(p.id), left = c && (c.a === p.id || c.b === p.id) ? p.x < m.byId[c.a === p.id ? c.b : c.a].x : i < (n - 1) / 2, mid = !c && i === (n - 1) / 2; if (!mid && n < 5) { x.font = `900 ${font}px sans-serif`; const w = Math.min(260, x.measureText(Array.from(p.label).slice(0, 9).join('')).width + font); tx = p.shownX + (left ? -1 : 1) * (r * 1.75 + w / 2); ty = p.shownY + r * 0.2; } }
      else if (held && players.some((q) => q !== p && q.ship === p.ship && q.state !== 'out') && !many && m.alive <= 12) { x.font = `900 ${font}px sans-serif`; const w = Math.min(260, x.measureText(Array.from(p.label).slice(0, 9).join('')).width + font); tx = p.shownX + (p.upper ? 1 : -1) * (r * 1.4 + w / 2); ty = p.shownY + (p.upper ? -r * 0.3 : r * 0.5); }
      else if (held && p.upper && p.state === 'caught' && !p.post) ty = p.shownY - r * 1.75 - font * 0.5;
      if (!duel && !held) { const w = font * Math.min(9, p.label.length) * 0.95; for (let k = 0; k < 3 && boxes.some((b) => Math.abs(b[0] - tx) < (b[2] + w) / 2 && Math.abs(b[1] - ty) < font * 1.4); k++) ty += font * 1.45; boxes.push([tx, ty, w]); }
      plate(p.label, tx, Math.min(H - font, ty), font, held ? '#ffcf56' : me ? '#1d4f7ff0' : '#061628e8', color(p));
    }
  }
  function effects() {
    for (const q of parts) {
      x.globalAlpha = clamp((1 - q.t) * 1.8, 0, 1);
      if (q.kind === 'star') star(q.x, q.y, q.size, q.color, q.turn); else if (q.kind === 'dot') { x.fillStyle = q.color; x.beginPath(); x.arc(q.x, q.y, q.size * 0.6, 0, TAU); x.fill(); }
      else if (q.kind === 'dust') { x.globalAlpha *= 0.45; x.fillStyle = q.color; x.beginPath(); x.arc(q.x, q.y, q.size * (1 + q.t * 1.4), 0, TAU); x.fill(); } else if (q.kind === 'ring') { x.strokeStyle = '#d9ffff'; x.lineWidth = 6 * (1 - q.t); x.beginPath(); x.arc(q.x, q.y, q.size + q.t * 90, 0, TAU); x.stroke(); }
      else if (q.kind === 'conf') { x.save(); x.translate(q.x, q.y); x.rotate(q.turn); x.fillStyle = q.color; x.fillRect(-q.size / 2, -q.size / 3, q.size, q.size * 0.6); x.restore(); }
      else { const k = q.size * (0.8 + q.t * 0.6); x.save(); x.translate(q.x, q.y); for (const [e, c] of [[1, '#ff5fa7'], [0.72, '#ffd45b'], [0.4, '#fffbe8']]) { x.fillStyle = c; x.beginPath(); for (let i = 0; i < 18; i++) { const b = (i * Math.PI) / 9 + 0.2, l = k * e * (i % 2 ? 0.55 : 1); x.lineTo(Math.cos(b) * l, Math.sin(b) * l); } x.fill(); } x.restore(); }
    }
    x.globalAlpha = 1;
  }
  function draw(m, focus = -1) {
    if (!canvas.width) return; if (!cam) frame(m, 1); const c = cam, q = trauma ** 2 * 15, ox = q * Math.sin(clock * 91), oy = q * Math.cos(clock * 77), k = canvas.width / W; x.setTransform(k * c.z, 0, 0, k * c.z, k * (W / 2 - c.x * c.z + ox), k * (H / 2 - c.y * c.z + oy));
    x.drawImage(background, q > 0 ? -16 : 0, q > 0 ? -11 : 0, W + (q > 0 ? 32 : 0), H + (q > 0 ? 22 : 0)); if (dark > 0.01) { x.fillStyle = `rgba(4,3,26,${dark})`; x.fillRect(-20, -20, W + 40, H + 40); }
    for (const p of m.players) p.shownX = undefined;
    // Things on the ground, back to front; whoever hangs in a beam comes after its light.
    const ground = m.players.filter((p) => p.ship < 0 && p.state !== 'out'), hang = m.players.filter((p) => p.ship >= 0 || p.state === 'out'), list = [...ground.map((p) => ({ z: p.z, f: () => person(p, m, focus) })), ...POSTS.map((o, i) => ({ z: o.z - 1, f: () => post(i) }))]; if (m.cow.state === 'run') list.push({ z: m.cow.z, f: () => cow(m.cow) });
    list.sort((a, b) => a.z - b.z).forEach((o) => o.f()); if (!over(m)) for (const s of m.ships) cone(s, m); if (m.cow.state !== 'run') cow(m.cow); hang.sort((a, b) => a.h - b.h).forEach((p) => person(p, m, focus)); chain(m); for (const s of m.ships) ship(s, m); effects();
    if (!(over(m) && m.winners === 1)) tags(m, m.players, focus);
    for (const t of texts) { const a = t.t < 0.12 ? t.t / 0.12 : t.t > 0.7 ? (1 - t.t) / 0.3 : 1, s = (t.t < 0.14 ? 1.35 - t.t * 2.5 : 1) * (compact ? 1.45 : 1) / Math.sqrt(c.z), hw = W / 2 / c.z, hh = H / 2 / c.z; x.save(); x.globalAlpha = a; x.font = `900 ${t.big}px Pretendard, "Noto Sans KR", "Apple SD Gothic Neo", sans-serif`; const w = (x.measureText(t.text).width * s) / 2 + 8; x.translate(clamp(t.x, c.x - hw + w, c.x + hw - w), clamp(t.y - t.t * 30, c.y - hh * (m.phase === 'race' ? 0.46 : 0.9), c.y + hh - 20)); x.rotate(-0.04); x.scale(s, s); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = t.big * 0.28; x.strokeStyle = '#0a0726'; x.strokeText(t.text, 0, 0); x.fillStyle = t.tint; x.fillText(t.text, 0, 0); x.restore(); }
    x.setTransform(k, 0, 0, k, 0, 0); if (bars > 0.02) { const v = x.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 760); v.addColorStop(0, 'rgba(3,2,20,0)'); v.addColorStop(1, `rgba(3,2,20,${0.85 * bars})`); x.fillStyle = v; x.fillRect(0, 0, W, H); } if (flash > 0.01) { x.fillStyle = `rgba(214,255,250,${flash})`; x.fillRect(0, 0, W, H); }
  }
  // Whoever is nearest to a click, given in shares of the canvas.
  function find(m, u, v) { const c = cam || { x: 600, y: 400, z: 1 }, px = c.x + ((u - 0.5) * W) / c.z, py = c.y + ((v - 0.5) * H) / c.z; let best = null, near = 70; for (const p of m.players) if (p.state !== 'out' && p.shownX !== undefined) { const d = Math.hypot(p.shownX - px, p.shownY - py); if (d < near) { near = d; best = p; } } return best; }
  function icon(id, n = 44) { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), keep = x; g.drawImage(alienSprite(COLORS[id % COLORS.length]), 0, 0, n, n); x = g; g.translate(n / 2, n / 2); face(n / 2.7, 'calm', 0); x = keep; return c; }
  return { init, reset, resize, handle, advance, draw, find, icon, COLORS };
})();
