const Arena = (() => {
  const canvas = document.getElementById('canvas'),
    ctx = canvas.getContext('2d');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = 2 * Math.PI,
    clamp = (v) => Math.max(0, Math.min(1, v)),
    mix = (a, b, t) => a + (b - a) * t;
  let w,
    h,
    dpr,
    players = [],
    fx = [],
    marks = [],
    shake = 0,
    before = 0,
    door = 1,
    dusk = 0,
    floor = null, // The platform at the size of the canvas.
    wall = null; // The hall behind the girder, already dimmed.
  const cam = { x: 0.5, y: 0.5, z: 1 };
  const foundry = new Image();
  foundry.src = 'foundry.webp';
  const glow = document.createElement('canvas');
  glow.width = glow.height = 128;
  const g = glow.getContext('2d'),
    grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, '#ffea80');
  grad.addColorStop(0.22, '#ff7720bb');
  grad.addColorStop(1, '#ff290000');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1, 2100 / w) * Pace.quality;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.imageSmoothingEnabled = false;
    floor = wall = null;
  }
  function reset(list) {
    players = list;
    fx = [];
    marks = [];
    shake = dusk = 0;
    Object.assign(cam, { x: 0.5, y: 0.5, z: 1 });
  }
  // ---------------------------------------------------------------- places
  // From the disc of the match to the painted platform. The rim lies a little outside.
  function place(x, y) {
    const r = Math.hypot(x, y),
      k = r > 0.97 ? (0.97 + (r - 0.97) * 2.6) / r : 1;
    return { x: w * (0.5 + x * k * 0.4), y: h * (0.575 + y * k * 0.258) };
  }
  function sizeOf(n) {
    if (n <= 10)
      return Math.min(
        w * (n <= 6 ? 0.134 : n <= 8 ? 0.118 : 0.102),
        h * (n <= 6 ? 0.164 : n <= 8 ? 0.144 : 0.122),
      );
    return Math.min(w * (n <= 22 ? 0.088 : 0.074), h * (n <= 22 ? 0.108 : 0.09));
  }
  const beam = () => {
    const half = Math.min(w * 0.45, h * 0.8);
    return { half, y: h * 0.6, thick: Math.max(14, half * 0.075) };
  };
  const beamSize = (n) => {
    const { half } = beam();
    return n <= 2 ? Math.min(half * 0.47, h * 0.27) : half * (n === 3 ? 0.4 : n === 4 ? 0.36 : n === 5 ? 0.31 : 0.27);
  };
  const girder = (m) => m && (m.phase === 'final' || m.phase === 'hang' || m.phase === 'win' || m.phase === 'done' || (m.phase === 'shutter' && m.set));
  // Where somebody stands on the screen, and how big.
  function spot(m, p, a) {
    const x = mix(p.ox ?? p.x, p.x, a),
      y = mix(p.oy ?? p.y, p.y, a);
    if (girder(m)) {
      const b = beam(),
        s = beamSize(m.duel.length),
        up = m.phase === 'done' || m.phase === 'win' ? clamp((m.t - 0.6) / 2.4) * h * 0.05 : 0;
      return { x: w / 2 + x * b.half, y: b.y - s * 0.5 - up, s };
    }
    const q = place(x, y);
    if (m.phase === 'ready') {
      // Everybody walks from the place on the list to the place the draw gave them.
      const seat = Relay.seating(m.n)[p.id],
        from = place(seat.x, seat.y),
        v = clamp((m.time + a * Relay.DT + Relay.READY) / (Relay.READY * 0.8)),
        u = v * v * (3 - 2 * v);
      return { x: mix(from.x, q.x, u), y: mix(from.y, q.y, u) - Math.abs(Math.sin(v * 12)) * (1 - v) * m.size * 0.2, s: m.size };
    }
    return { ...q, s: m.size };
  }
  const facing = (m, p, q) => p.aim || (girder(m) ? (q.x <= w / 2 ? 1 : -1) : q.x <= w / 2 ? 1 : -1);
  function grip(m, p, a, second) {
    const q = spot(m, p, a),
      dir = facing(m, p, q) * (second ? -1 : 1);
    return { x: q.x + dir * q.s * 0.56, y: q.y - q.s * 0.05, s: q.s * 0.55, dir };
  }
  function bombSpot(m, b, a) {
    const big = b.kind === 'giant' ? 1.75 : b.kind === 'last' ? 1.18 : 1,
      time = Math.max(0, b.t - Relay.DT + a * Relay.DT),
      u = clamp(time / b.T);
    if (b.at === 'air') {
      const to = grip(m, m.players[b.to], a);
      let from;
      if (b.from !== null && b.way !== 'deflect' && b.way !== 'over') from = grip(m, m.players[b.from], a);
      else if (b.way === 'launch') from = girder(m) ? { x: w / 2, y: -h * 0.1, s: to.s } : { ...place(0, 0), s: to.s * 1.25 };
      else {
        const q = place(b.sx, b.sy);
        from = { x: q.x, y: q.y - to.s * 1.1, s: to.s };
      }
      const far = Math.hypot(to.x - from.x, to.y - from.y),
        arc = Math.min(h * 0.17, far * 0.4) * ({ bat: 0.42, kick: 0.75, over: 0.45 }[b.way] ?? 1) * (girder(m) ? 0.8 : 1),
        x = mix(from.x, to.x, u),
        y = mix(from.y, to.y, u);
      return {
        x,
        y: y - 4 * u * (1 - u) * arc,
        ground: y + to.s * 0.9,
        s: mix(from.s, to.s, u) * big * (1 + (girder(m) ? 0.1 : 0.3) * Math.sin(Math.PI * u)),
        turn: reduced.matches ? 0 : Math.sign(to.x - from.x || 1) * tau * u,
        trail: (v) => ({ x: mix(from.x, to.x, v), y: mix(from.y, to.y, v) - 4 * v * (1 - v) * arc }),
        u,
      };
    }
    if (b.at === 'floor') {
      const q = place(mix(b.ox ?? b.x, b.x, a), mix(b.oy ?? b.y, b.y, a)),
        s = m.size * 0.55 * big;
      return { x: q.x, y: q.y + m.size * 0.28 - Math.abs(Math.sin(u * 9)) * (1 - u) * s * 0.6, ground: q.y + m.size * 0.28 + s * 0.5, s, turn: u * 7 * Math.sign(b.rx || 1), u };
    }
    const p = m.players[b.holder],
      two = m.bombs.some((o) => !o.done && o !== b && o.holder === b.holder && o.n < b.n),
      g = grip(m, p, a, two);
    if (b.at === 'juggle') {
      const f = time * 12;
      return { x: g.x + Math.sin(f * 0.9) * g.s * 0.5, y: g.y - g.s * (0.25 + 1.05 * Math.abs(Math.sin(f / 2))), ground: null, s: g.s * big, turn: f * 0.7, u };
    }
    return { x: g.x, y: g.y - (b.kind === 'giant' ? g.s * 0.5 : 0), ground: null, s: g.s * big, turn: 0, u };
  }

  // ---------------------------------------------------------------- parts
  function shadow(x, y, s) {
    ctx.fillStyle = '#05082e80';
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.41, s * 0.09, 0, 0, tau);
    ctx.fill();
  }
  function shine(x, y, s, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(glow, x - s / 2, y - s / 2, s, s);
    ctx.restore();
  }
  function bomb(x, y, s, t, b, angle = 0) {
    const lit = !b || b.lit,
      hot = b && (b.hot || b.kind === 'last');
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (lit) shine(0, 0, s * 2.1, hot ? 0.94 : 0.55);
    ctx.scale(s / 40, s / 40);
    ctx.drawImage(!lit ? Sprites.deadBomb : hot && Math.sin(t * 26) > 0 ? Sprites.hotBomb : Sprites.bomb, -22, -31);
    ctx.translate(17, -28);
    if (!lit) {
      // Only a thread of smoke is left of the fuse.
      ctx.rotate(-angle);
      for (let i = 0; i < 6; i++) {
        const f = (t * 0.7 + i / 6) % 1,
          r = 2 + f * 5;
        ctx.fillStyle = 'rgba(205,212,235,' + 0.5 * (1 - f) + ')';
        ctx.fillRect(Math.round(Math.sin(f * 7 + i) * 4 - r / 2), Math.round(-f * 34), r, r);
      }
      if (Math.sin(t * 9) > 0.2) {
        ctx.fillStyle = '#ff7a2c';
        ctx.fillRect(-1, -1, 2, 2);
      }
      ctx.restore();
      return;
    }
    shine(0, 0, 33 + 4 * Math.sin(t * 23));
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4 + t * 1.4,
        d = (i * 5 + t * 38) % 14;
      ctx.fillStyle = i % 2 ? '#fff691' : '#ff9521';
      ctx.fillRect(Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d), 1.1, 1.1);
    }
    ctx.fillStyle = '#fff79a';
    ctx.fillRect(-1, -7, 2, 14);
    ctx.fillRect(-7, -1, 14, 2);
    ctx.fillStyle = 'white';
    ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
  }
  function label(p, x, y, s, hot, numbered, room = Infinity) {
    const px = Math.max(numbered ? 11 : 12, Math.min(s * 0.255, w * 0.017, 24));
    ctx.font = '900 ' + Math.round(px) + 'px -apple-system, "Apple SD Gothic Neo", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const limit = Math.max(25, Math.min(s * 1.5, w * 0.215, room - px * 1.3));
    let name = numbered ? String(p.id + 1) : p.label;
    if (ctx.measureText(name).width > limit) {
      const all = Array.from(name);
      let cut = all.length - 1;
      while (cut > 1 && ctx.measureText(all.slice(0, cut).join('') + '…').width > limit) cut--;
      name = cut > 1 ? all.slice(0, cut).join('') + '…' : '#' + (p.id + 1);
    }
    const width = numbered ? px * 2.17 : Math.max(px * 2.5, ctx.measureText(name).width + px * 1.24),
      height = px * (numbered ? 1.25 : 1.43);
    ctx.fillStyle = hot ? '#ff5321' : '#080c24f5';
    ctx.beginPath();
    ctx.roundRect(x - width / 2, y, width, height, 4);
    ctx.fill();
    ctx.fillStyle = hot ? '#ffef52' : Sprites.get(p.id).base;
    ctx.fillRect(x - width / 2 + 3, y + 3, 3, height - 6);
    ctx.fillStyle = '#fff';
    ctx.fillText(name, x + 2, y + height * 0.54);
  }
  function burst(x, y, s, u) {
    const a = clamp(u / 0.76);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 1 - a ** 3;
    const r = s * (0.25 + 1.2 * Math.sqrt(a));
    shine(0, 0, r * 3, ctx.globalAlpha);
    ctx.lineWidth = 1 + s * 0.08 * (1 - a);
    ctx.strokeStyle = '#ffe586';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.2, 0, tau);
    ctx.stroke();
    for (let i = 0; i < 40; i++) {
      const angle = i * 2.4,
        d = r * (0.7 + ((i * 17) % 23) / 16);
      ctx.fillStyle = ['#ff6324', '#ffee5d', '#fff', '#291c31'][i % 4];
      const size = s * (0.04 + (i % 4) * 0.017) * (1 - a * 0.6);
      ctx.fillRect(d * Math.cos(angle), d * Math.sin(angle) + s * a * a, size, size);
    }
    for (let i = 0; i < 11; i++) {
      const angle = i * 2.4;
      const dx = Math.cos(angle) * r * 0.53,
        dy = Math.sin(angle) * r * 0.53 - s * a * 0.5;
      const size = r * (0.25 + (i % 3) * 0.06) * (1 - a);
      ctx.fillStyle = a < 0.53 ? '#e83b12' : '#33233d';
      ctx.beginPath();
      ctx.arc(dx, dy, size, 0, tau);
      ctx.fill();
      ctx.fillStyle = a < 0.53 ? '#ffd128' : '#74647b';
      ctx.beginPath();
      ctx.arc(dx, dy - size * 0.19, size * 0.77, 0, tau);
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.translate(x, y - s * (0.24 + 0.32 * a));
    ctx.rotate(-0.14);
    ctx.globalAlpha = clamp((0.94 - u) * 6);
    ctx.font = 'italic ' + Math.max(24, s * 0.64) + 'px Anton, sans-serif';
    ctx.lineWidth = s * 0.086;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#290d1e';
    ctx.fillStyle = '#fff39a';
    ctx.textAlign = 'center';
    ctx.strokeText('BOOM!', 0, 0);
    ctx.fillText('BOOM!', 0, 0);
    ctx.restore();
  }

  // Chunky pixel signs over a head: '!', '?', '...' and stars.
  const SIGNS = {
    '!': ['##', '##', '##', '##', '..', '##'],
    '?': ['.###.', '##.##', '...##', '..##.', '.....', '..##.'],
    '...': ['.........', '.........', '##..##..##', '##..##..##'],
  };
  function sign(kind, x, y, s, color, u = 0) {
    const k = Math.max(1, Math.round(s / 34)),
      rows = SIGNS[kind],
      W = rows.at(-1).length * k,
      top = y - rows.length * k - Math.abs(Math.sin(u * 14)) * k * 2 * (1 - u);
    for (const [dx, dy, c] of [
      [-k, 0, '#0c0a20'],
      [k, 0, '#0c0a20'],
      [0, -k, '#0c0a20'],
      [0, k, '#0c0a20'],
      [0, 0, color],
    ]) {
      ctx.fillStyle = c;
      rows.forEach((r, j) => {
        for (let i = 0; i < r.length; i++) if (r[i] === '#') ctx.fillRect(Math.round(x - W / 2 + i * k + dx), Math.round(top + j * k + dy), k, k);
      });
    }
  }
  function stars(x, y, s, t) {
    for (let i = 0; i < 4; i++) {
      const a = t * 6 + (i * tau) / 4,
        k = Math.max(2, s * 0.05);
      ctx.fillStyle = i % 2 ? '#ffe45c' : '#fff';
      const px = x + Math.cos(a) * s * 0.36,
        py = y + Math.sin(a) * s * 0.1;
      ctx.fillRect(px - k / 2, py - k * 1.5, k, k * 3);
      ctx.fillRect(px - k * 1.5, py - k / 2, k * 3, k);
    }
  }

  // ---------------------------------------------------------------- effects
  const add = (type, x, y, T, o = {}) => fx.push({ type, x: x / w, y: y / h, at: now, T, ...o });
  let now = 0;
  function react(e, m) {
    if (!w || !m) return;
    now = m.time;
    const p = e.id >= 0 ? m.byId[e.id] : null,
      q = p && spot(m, p, 1);
    switch (e.type) {
      case 'blast': {
        const b = m.bombs.find((o) => o.n === e.n);
        // On the girder the blast leaves its mark where the bomb really was.
        // So does one on the floor with nobody left standing.
        const at = b.at === 'air' || !p ? bombSpot(m, b, 1) : grip(m, m.byId[e.id], 1);
        const s = girder(m) ? beamSize(2) : m.size;
        add('boom', at.x, at.y, e.last ? 1.25 : 0.95, { s: (s * (e.last ? 1.35 : e.giant ? 1.75 : 1.05)) / h });
        if (!girder(m)) marks.push({ ...place(e.x, e.y), k: e.giant ? 1.7 : 1, w, h });
        marks = marks.slice(-7);
        shake = Math.max(shake, e.giant ? 1.5 : 1);
        break;
      }
      case 'relight':
        add('flash', q ? q.x : w / 2, q ? q.y : h / 2, 0.35, {});
        shake = Math.max(shake, 0.35);
        break;
      case 'bat': {
        const g = grip(m, p, 1);
        add('spark', g.x, g.y, 0.28, { s: q.s / h });
        break;
      }
      case 'clash': {
        const c = place(e.x, e.y);
        add('spark', c.x, c.y - m.size, 0.42, { s: (m.size * 1.7) / h });
        shake = Math.max(shake, 0.3);
        break;
      }
      case 'splash':
      case 'sink': {
        const c = e.type === 'sink' ? { x: q.x, y: h * 0.97 } : place(e.x, e.y);
        add('splash', c.x, Math.min(c.y, h * 1.0), 0.8, { s: (girder(m) ? beamSize(2) : m.size) / h });
        break;
      }
      case 'back':
        add('dust', q.x, q.y + q.s * 0.45, 0.4, { s: q.s / h });
        break;
      case 'slip':
        add('chips', q.x, q.y + q.s * 0.65, 0.6, { s: q.s / h });
    }
  }
  function effects() {
    fx = fx.filter((e) => now - e.at < e.T);
    for (const e of fx) {
      const u = clamp((now - e.at) / e.T),
        x = e.x * w,
        y = e.y * h,
        s = (e.s || 0) * h;
      if (e.type === 'boom') burst(x, y, s, u);
      else if (e.type === 'flash') {
        ctx.fillStyle = 'rgba(255,236,170,' + 0.5 * (1 - u) + ')';
        ctx.fillRect(-w, -h, 3 * w, 3 * h);
      } else if (e.type === 'spark') {
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = 1 - u;
        for (let i = 0; i < 10; i++) {
          ctx.rotate(tau / 10);
          ctx.fillStyle = i % 2 ? '#fff' : '#ffe15a';
          ctx.fillRect(s * (0.16 + u * 0.4), -s * 0.03, s * (i % 2 ? 0.3 : 0.18) * (1 - u), s * 0.06);
        }
        ctx.restore();
      } else if (e.type === 'splash') {
        for (let i = 0; i < 22; i++) {
          const a = -Math.PI * (0.15 + (0.7 * ((i * 7) % 22)) / 22),
            v = s * (0.8 + ((i * 13) % 9) / 8),
            k = s * 0.09 * (1 - u) + 1;
          ctx.fillStyle = ['#ffe45c', '#ff9a24', '#ff5a1e', '#fff3b0'][i % 4];
          ctx.fillRect(x + Math.cos(a) * v * u, y + Math.sin(a) * v * u + s * 1.7 * u * u, k, k);
        }
      } else if (e.type === 'dust' || e.type === 'chips') {
        for (let i = 0; i < 8; i++) {
          const side = i % 2 ? 1 : -1,
            k = s * 0.08 * (1 - u) + 1;
          ctx.fillStyle = e.type === 'dust' ? '#aeb7da' : i % 3 ? '#ffb42e' : '#8b94b8';
          ctx.fillRect(x + side * s * (0.1 + (i / 10) * (0.3 + u)), y + (e.type === 'dust' ? -s * 0.2 * u : s * 1.2 * u * u) + (i % 3) * 2, k, k);
        }
      }
    }
  }

  // ---------------------------------------------------------------- people
  const EYES = { gasp: 'scared', flinch: 'scared', juggle: 'scared', pulled: 'scared', duck: 'closed', hide: 'sly', fake: 'sly', relief: 'happy', dizzy: 'dizzy', bat: 'strain', wind: 'strain', throw: 'strain', kick: 'strain', pull: 'strain', stare: 'scared' };
  function person(m, p, a, t, numbered) {
    const q = spot(m, p, a),
      s = q.s,
      dir = facing(m, p, q),
      time = Math.max(0, p.t - Relay.DT + a * Relay.DT),
      u = clamp(time / p.T),
      bombs = m.bombs.filter((b) => !b.done && b.holder === p.slot),
      coming = m.bombs.some((b) => !b.done && b.at === 'air' && b.to === p.slot),
      room = girder(m) && m.duel.length > 1 && p.state === 'in' ? Math.abs(m.duel[1].hx - m.duel[0].hx) * beam().half : Infinity,
      pose = { name: p.pose, sooty: p.singed, eyes: EYES[p.pose] },
      beat = 1 - clamp(p.poseT / p.poseN);
    let { x, y } = q,
      bob = Math.sin(4 * t + p.slot * 1.7);
    if (p.state === 'out') return;
    if (p.state === 'fly' || p.state === 'lost') {
      const falling = p.state === 'lost' && girder(m);
      if (falling) {
        // Let go of the girder: arms out, down into the glow.
        const f = time;
        y = beam().y + s * 0.68 + (f * 0.35 + f * f * 2.1) * h * 0.55;
        if (y > h * 1.25) return;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(f * 1.4 * dir);
        Sprites.draw(ctx, p.id, 0, 0, s * (1 - 0.25 * clamp(f)), dir, 0, { name: 'fall', eyes: 'scared', sooty: true });
        ctx.restore();
        return;
      }
      const lift = 4 * u * (1 - u) * h * (p.state === 'lost' ? 0.27 : 0.17),
        spin = reduced.matches ? 0 : (p.state === 'lost' ? 9 : tau) * u * Math.sign((p.to ? p.to.x - p.from.x : 1) || 1);
      if (girder(m)) y = mix(q.y, beam().y + s * 0.68, u);
      ctx.save();
      ctx.translate(x, y - lift);
      ctx.rotate(spin);
      Sprites.draw(ctx, p.id, 0, 0, s * (p.state === 'lost' ? 1 - 0.3 * u : 1), dir, 0, { name: 'fall', eyes: 'dizzy', sooty: true });
      ctx.restore();
      return;
    }
    if (p.state === 'rim') {
      const back = p.y < -0.3,
        kick = Math.sin(time * 11) * 0.12;
      ctx.save();
      if (back) {
        // Behind the platform only the head and the fingers show.
        ctx.beginPath();
        ctx.rect(-w, -h, 3 * w, h + y - s * 0.04);
        ctx.clip();
        y -= s * 0.04;
        pose.hands = [-20, -9, 9, -9];
      } else {
        y += s * 0.55;
        pose.hands = [-15, -23 + Math.sin(time * 16), 4, -23 - Math.sin(time * 16)];
        pose.tilt = kick;
      }
      pose.eyes = 'strain';
      Sprites.draw(ctx, p.id, x, y, s, dir, 0, pose, false);
      ctx.restore();
      label(players[p.id], x, y + s * (back ? 0.06 : 0.52), s, false, numbered);
      sign('!', x + s * 0.42, y - s * 0.5, s, '#ff5a4d', 0.5);
      return;
    }
    if (p.state === 'hang') {
      const slipping = m.slip && time > 0;
      const one = p.hands === 1,
        sway = Math.sin(time * (one ? 7 : 4)) * (one ? 0.2 : 0.08) * dir;
      ctx.save();
      ctx.translate(x, beam().y + beam().thick * 0.3);
      ctx.rotate(sway);
      const drop = slipping ? clamp((m.t - m.slip.t) / 0.42) * s * 0.07 : 0;
      pose.name = one ? 'one' : 'rim';
      pose.eyes = p.pose === 'slip' || slipping ? 'scared' : 'strain';
      if (one) pose.hands = [-23 + Math.sin(time * 13) * 4, -4 + Math.cos(time * 13) * 6, 1, -29];
      Sprites.draw(ctx, p.id, 0, s * 0.68 + drop, s, dir, 0, pose, false);
      ctx.restore();
      label(players[p.id], x, beam().y + s * 1.26, s, one, false, w * 0.4);
      if (p.pose === 'slip' || slipping) sign('!', x + s * 0.5, beam().y + s * 0.45, s, '#ff5a4d', beat);
      return;
    }
    let lift = 0;
    if (p.state === 'climb') {
      lift = Math.sin(u * Math.PI) * s * 0.4;
      pose.eyes = 'strain';
    }
    if (p.state === 'up') {
      // Back onto the girder, then both arms in the air.
      const v = clamp((time - 0.15) / 0.55);
      if (v < 1) {
        y = mix(beam().y + s * 0.68, y, v * v * (3 - 2 * v));
        pose.name = 'rim';
        pose.hands = [-15, mix(-27, 2, v), 4, mix(-27, 2, v)];
        pose.eyes = 'strain';
      } else pose.name = 'cheer';
    }
    const won = m.phase === 'win' || m.phase === 'done';
    if (won && p.state === 'in' && m.t > 0.7) pose.name = 'cheer';
    if (pose.name === 'cheer') {
      pose.eyes = 'happy';
      const v = time * 7 + p.slot;
      pose.hands = [-19, -17 + Math.sin(v) * 5, 9, -17 + Math.sin(v + 1) * 5];
      lift += Math.abs(Math.sin(v / 1.6)) * s * 0.16;
    }
    if (bombs.length && (!p.pose || p.pose === 'stare')) {
      const b = bombs[0];
      pose.name = b.lit ? 'hold' : 'stare';
      pose.eyes = 'scared';
      if (bombs.length > 1) pose.hands = [-23, -3, 13, -3];
    } else if (coming && !p.pose) pose.eyes = 'scared';
    if (p.pose === 'juggle') pose.hands = [4, -4 + Math.sin(t * 24) * 6, 16, -4 - Math.sin(t * 24) * 6];
    if (p.pose === 'duck') pose.squash = 0.36 * Math.sin(Math.PI * clamp(beat * 1.1));
    if (p.pose === 'wind') pose.tilt = -0.2 * beat;
    if (p.pose === 'fake') pose.tilt = 0.18 * Math.sin(beat * Math.PI);
    if (p.pose === 'throw') pose.tilt = 0.24 * (1 - beat);
    if (p.pose === 'bat') pose.tilt = 0.4 * Math.sin(Math.PI * beat) - 0.1;
    if (p.pose === 'kick') pose.tilt = -0.3 * Math.sin(Math.PI * beat);
    if (p.pose === 'flinch') {
      pose.tilt = -0.22;
      lift += Math.sin(Math.PI * beat) * s * 0.14;
    }
    if (p.pose === 'pulled') pose.tilt = 0.12 * Math.sin(t * 30);
    if (p.pose === 'gasp') lift += Math.sin(Math.PI * clamp(beat * 2)) * s * 0.12;
    if (p.pose === 'dizzy') pose.tilt = 0.14 * Math.sin(t * 9);
    // Little hops while somebody changes places.
    const speed = Math.hypot(p.x - (p.ox ?? p.x), p.y - (p.oy ?? p.y));
    if (p.state === 'in' && speed > 0.004 && !girder(m)) lift += Math.abs(Math.sin(t * 13 + p.slot)) * s * 0.1;
    if (reduced.matches) lift = bob = 0;
    const hot = bombs.length > 0;
    if (hot) shine(x, y, s * 1.9, bombs[0].lit ? 0.92 : 0.25);
    if (!girder(m) || p.state === 'in' || pose.name === 'cheer') shadow(x, q.y + s * 0.5, s);
    Sprites.draw(ctx, p.id, x, y - lift, s, dir, bob, pose, (t + p.slot * 0.8) % 3.4 < 0.1);
    const top = y - s * (Sprites.get(p.id).type === 2 ? 0.76 : 0.66) - lift;
    if (hot && bombs[0].lit && !girder(m)) {
      ctx.fillStyle = '#ffda2f';
      const tip = top + Math.sin(t * 12) * 2,
        k = Math.max(4, s * 0.07);
      ctx.beginPath();
      ctx.moveTo(x - k, tip - k * 1.3);
      ctx.lineTo(x + k, tip - k * 1.3);
      ctx.lineTo(x, tip);
      ctx.fill();
    }
    if (p.pose === 'flinch' || p.pose === 'pulled') sign('!', x, top, s, '#ff5a4d', beat);
    else if (p.pose === 'relief' && beat > 0.25) sign('...', x, top, s, '#cfe0ff', beat);
    else if (p.pose === 'stare' && beat > 0.2) sign('?', x, top, s, '#ffe15a', beat);
    else if (p.pose === 'dizzy') stars(x, y - s * 0.52 - lift, s, t);
    label(players[p.id], x, girder(m) ? q.y + s * 0.5 + beam().thick * 1.15 : y + s * 0.54, s, hot, numbered, room);
  }

  // ---------------------------------------------------------------- scenes
  function platform(m, a, t) {
    const view = ctx.getTransform();
    if (foundry.complete && foundry.naturalWidth && view.a === dpr) {
      // Without the camera the picture is copied pixel by pixel.
      if (!floor) {
        floor = document.createElement('canvas');
        floor.width = canvas.width;
        floor.height = canvas.height;
        floor.getContext('2d', { alpha: false }).drawImage(foundry, 0, 0, floor.width, floor.height);
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(floor, Math.round(view.e), Math.round(view.f));
      ctx.restore();
    } else if (foundry.complete && foundry.naturalWidth) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(foundry, 0, 0, w, h);
      // A strip of lava below the picture, for the camera at the front rim.
      ctx.save();
      ctx.translate(0, 2 * h);
      ctx.scale(1, -1);
      ctx.drawImage(foundry, 0, foundry.naturalHeight * 0.84, foundry.naturalWidth, foundry.naturalHeight * 0.16, 0, h * 0.84, w, h * 0.16);
      ctx.restore();
      ctx.imageSmoothingEnabled = false;
    }
    for (const k of marks) {
      ctx.save();
      ctx.translate((k.x / k.w) * w, (k.y / k.h) * h + (m ? m.size : 0) * 0.4);
      const k0 = w * 0.007;
      for (let i = 0; i < 46; i++) {
        // A soft blot of square soot, thinner towards the outside.
        const v = i * 2.4,
          d = Math.sqrt(i) * 0.0095 * w * k.k;
        ctx.fillStyle = i < 14 ? '#0a081c66' : '#0a081c38';
        ctx.fillRect(Math.round((Math.cos(v) * d) / k0) * k0, Math.round((Math.sin(v) * d * 0.55) / k0) * k0, k0 * 2, k0 * 1.4);
      }
      ctx.restore();
    }
    for (let i = 0; i < 54; i++) {
      const f = (i * 0.419 + t * 0.17) % 1;
      const x = w * (i % 2 === 0 ? 0.07 : 0.93) + w * 0.087 * Math.sin(i * 22 + t + f);
      const y = h * (0.98 - 0.95 * f);
      ctx.fillStyle = i % 3 ? '#ff9323' : '#ffe283';
      ctx.fillRect(x, y, Math.max(1, w / 620), Math.max(2, w / 410));
    }
  }
  let steel;
  function plank() {
    if (steel) return steel;
    steel = document.createElement('canvas');
    steel.width = 260;
    steel.height = 22;
    const x = steel.getContext('2d'),
      r = (a, b, c, d, f) => {
        x.fillStyle = f;
        x.fillRect(a, b, c, d);
      };
    r(0, 0, 260, 22, '#0b0d1f');
    r(1, 1, 258, 7, '#59658f');
    r(1, 1, 258, 2, '#9aa9d4');
    r(1, 8, 258, 8, '#262e52');
    r(1, 16, 258, 5, '#3b466f');
    r(1, 20, 258, 1, '#e06a22');
    for (let i = 0; i < 260; i += 13) {
      // Hazard stripes on the web, rivets on the flanges.
      for (let j = 0; j < 8; j++) r(i + j, 8 + j, 6, 1, '#f2a51c');
      r(i + 5, 4, 2, 2, '#1c2342');
      r(i + 5, 4, 1, 1, '#d2dcfa');
    }
    r(0, 0, 1, 22, '#0b0d1f');
    r(259, 0, 1, 22, '#0b0d1f');
    return steel;
  }
  function pit(m, t) {
    const { half, y, thick } = beam(),
      up = m.phase === 'win' || m.phase === 'done' ? clamp((m.t - 0.6) / 2.4) * h * 0.05 : 0;
    ctx.fillStyle = '#070618';
    ctx.fillRect(-w, -h, 3 * w, 3 * h);
    if (foundry.naturalWidth) {
      if (!wall) {
        const H = foundry.naturalHeight * 0.262,
          W = Math.min(foundry.naturalWidth * 0.62, (H * w) / (h * 0.86));
        wall = document.createElement('canvas');
        wall.width = Math.round(W);
        wall.height = Math.round(H);
        const c = wall.getContext('2d', { alpha: false });
        c.drawImage(foundry, (foundry.naturalWidth - W) / 2, 0, W, H, 0, 0, wall.width, wall.height);
        const v = c.createLinearGradient(0, 0, 0, wall.height);
        v.addColorStop(0, '#050516d8');
        v.addColorStop(0.55, '#0a0820a0');
        v.addColorStop(1, '#3a0d1acc');
        c.fillStyle = v;
        c.fillRect(0, 0, wall.width, wall.height);
      }
      ctx.drawImage(wall, 0, 0, w, h * 0.86);
    }
    // Two lamps from above.
    for (const side of [-1, 1]) {
      const g = ctx.createLinearGradient(0, 0, 0, y);
      g.addColorStop(0, '#ffe9a83c');
      g.addColorStop(1, '#ffe9a806');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(w / 2 + side * half * 0.9, -h * 0.05);
      ctx.lineTo(w / 2 + side * half * 0.05, y);
      ctx.lineTo(w / 2 + side * half * 0.75, y);
      ctx.fill();
    }
    // The bath below, in slow bands.
    const top = h * 0.85,
      k = Math.max(4, Math.round(h / 110));
    const g = ctx.createLinearGradient(0, top - h * 0.24, 0, top);
    g.addColorStop(0, '#ff5a1e00');
    g.addColorStop(1, '#ff6a2070');
    ctx.fillStyle = g;
    ctx.fillRect(0, top - h * 0.24, w, h * 0.24);
    ['#fff0a0', '#ffc13a', '#ff8a1f', '#ee4e17', '#c22b16'].forEach((c, i) => {
      ctx.fillStyle = c;
      const y0 = top + i * h * 0.032;
      for (let x = -k * 4; x < w + k * 4; x += k * 4)
        ctx.fillRect(x, y0 + Math.round(Math.sin(x * 0.02 + t * (1.1 + i * 0.3) + i) * 1.6) * k * 0.6, k * 4 + 1, h * 0.4);
    });
    for (let i = 0; i < 26; i++) {
      const f = (t * 0.3 + i * 0.381) % 1,
        x = ((i * 0.618) % 1) * w;
      ctx.fillStyle = i % 2 ? '#ffd257' : '#ff8d2a';
      ctx.fillRect(x + Math.sin(t + i) * 8, top - f * h * 0.5, k * (1 - f) * 0.8, k * (1 - f) * 0.8);
      ctx.fillStyle = '#ffe58a';
      ctx.fillRect(x, top + h * (0.03 + (i % 5) * 0.025), k * (2 + (i % 4)), k * 0.6);
    }
    // Chains and girder.
    const by = y - up,
      link = Math.max(6, half * 0.035);
    for (const side of [-1, 1]) {
      const x = w / 2 + side * half * 0.965;
      for (let q = by - link, i = 0; q > -h * 0.3; q -= link, i++) {
        ctx.fillStyle = '#0b0d1f';
        const wide = i % 2 ? link * 0.35 : link * 0.75;
        ctx.fillRect(x - wide / 2 - 1, q - 1, wide + 2, link + 2);
        ctx.fillStyle = i % 2 ? '#77819f' : '#505a7c';
        ctx.fillRect(x - wide / 2, q, wide, link);
        if (i % 2 === 0) {
          ctx.fillStyle = '#0b0d1f';
          ctx.fillRect(x - wide / 5, q + link * 0.3, wide * 0.4, link * 0.4);
        }
      }
    }
    ctx.drawImage(plank(), w / 2 - half * 1.03, by, half * 2.06, thick);
    if (m.phase === 'hang' || m.phase === 'win' || m.phase === 'done') {
      // Still glowing where it went off.
      const x = w / 2 + clamp((m.blastX + 0.85) / 1.7) * half * 1.7 - half * 0.85,
        heat = m.phase === 'hang' ? 0.95 : 0.6;
      ctx.fillStyle = '#0a0818';
      for (let i = -4; i < 5; i++) ctx.fillRect(x + i * thick * 0.4, by, thick * 0.4, thick * (0.42 - Math.abs(i) * 0.07));
      shine(x, by, thick * 5, heat);
    }
  }
  function shutter(m, a) {
    const t = m.t + a * Relay.DT;
    door = m.phase === 'shutter' ? (t < 0.6 ? clamp(t / 0.5) : t < 1.35 ? 1 : 1 - clamp((t - 1.35) / 0.45)) : 0;
    if (door <= 0) return;
    const e = door * door * (3 - 2 * door),
      H = (h / 2) * e + 2,
      band = Math.max(12, h * 0.035);
    for (const side of [0, 1]) {
      const y0 = side ? h - H : 0;
      ctx.fillStyle = '#1a2140';
      ctx.fillRect(0, y0, w, H);
      ctx.fillStyle = '#232c52';
      for (let i = 0; i < 6; i++) ctx.fillRect(0, side ? h - H + band + i * h * 0.08 : H - band - (i + 1) * h * 0.08, w, h * 0.055);
      const edge = side ? h - H : H - band;
      ctx.fillStyle = '#0b0d1f';
      ctx.fillRect(0, edge, w, band);
      ctx.fillStyle = '#f2a51c';
      for (let x = -band; x < w + band; x += band * 1.6) {
        ctx.beginPath();
        ctx.moveTo(x, edge + band);
        ctx.lineTo(x + band * 0.8, edge + band);
        ctx.lineTo(x + band * 1.6, edge);
        ctx.lineTo(x + band * 0.8, edge);
        ctx.fill();
      }
    }
    if (e < 0.99) return;
    const u = clamp((t - 0.5) / 0.16),
      list = m.duel,
      f = (text, x, y, px, color, wide) => {
        ctx.font = '900 ' + px + 'px -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
        const k = Math.min(1, wide / ctx.measureText(text).width);
        ctx.font = '900 ' + Math.max(10, px * k) + 'px -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = px * 0.22;
        ctx.strokeStyle = '#080a1c';
        ctx.strokeText(text, x, y);
        ctx.fillStyle = color;
        ctx.fillText(text, x, y);
      },
      px = Math.min(w * 0.085, h * 0.11);
    ctx.save();
    ctx.globalAlpha = u;
    f(list.length === 2 ? '마지막 대결' : '마지막 ' + list.length + '명', w / 2, h * 0.27, px, '#ffc83a', w * 0.8);
    if (list.length === 2) {
      list.forEach((p, i) => {
        const x = w * (i ? 0.73 : 0.27) + (1 - u) * w * (i ? 0.3 : -0.3),
          s = Math.min(w * 0.2, h * 0.27);
        Sprites.draw(ctx, p.id, x, h * 0.49, s, i ? -1 : 1, 0, { name: 'brace', eyes: 'strain', sooty: p.singed });
        f(players[p.id].label, x, h * 0.72, px * 0.6, '#fff', w * 0.36);
      });
      f('VS', w / 2, h * 0.5, px * 0.9, '#ff5a3c', w * 0.2);
    } else {
      list.forEach((p, i) => {
        const gap = w * Math.min(0.2, 0.86 / list.length),
          x = w / 2 + (i - (list.length - 1) / 2) * gap;
        Sprites.draw(ctx, p.id, x, h * 0.5, gap * 0.8, x < w / 2 ? 1 : -1, 0, { name: 'brace', eyes: 'strain', sooty: p.singed });
        f(players[p.id].label, x, h * 0.5 + gap * 0.62, px * 0.32, '#fff', gap * 0.92);
      });
      f('한 명만 떨어집니다', w / 2, h * 0.76, px * 0.5, '#ff8a5c', w * 0.8);
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- camera
  function aim(m, a, dt) {
    let x = 0.5,
      y = 0.5,
      z = 1,
      rate = 4;
    if (m && !reduced.matches) {
      const at = (q, k, zoom, up = 0) => {
        x = mix(0.5, q.x / w, k);
        y = mix(0.5, (q.y - up) / h, k);
        z = zoom;
      };
      if (m.phase === 'final') {
        const b = m.bombs[0],
          mid = m.duel.reduce((n, p) => n + p.x, 0) / m.duel.length,
          q = b && bombSpot(m, b, a),
          u = clamp(m.t / m.rally),
          close = m.duel.length === 2 ? 1 : 0.35;
        x = 0.5 + ((mid + (b.at === 'hand' || !b.lit ? (m.players[b.holder]?.x ?? 0) * 0.25 * close : 0)) * beam().half) / w;
        y = (beam().y - beamSize(m.duel.length) * 0.5) / h;
        z = 1 + 0.05 * close + 0.45 * u * close + (b.lit ? 0 : 0.25 * close);
        if (m.slow < 0.9) {
          z = 1.05 + 0.85 * close;
          x = mix(x, q.x / w, 0.4);
          rate = 7;
        }
      } else if (m.phase === 'hang') {
        const [p, q] = m.pair;
        x = 0.5 + (((p.x + q.x) / 2) * beam().half) / w;
        y = (beam().y + beamSize(m.duel.length) * 0.42) / h;
        z = m.t < 0.35 ? 1.2 : m.slip ? 1.75 : 1.5;
        if (m.duel.length > 2) z *= 1.12;
      } else if (m.phase === 'win' || m.phase === 'done') {
        const c = m.crowns,
          saved = m.pair.find((p) => p.state === 'up'),
          s = beamSize(m.duel.length);
        x = 0.5 + (((c.length > 1 ? 0.4 : 1) * saved.x) * beam().half) / w;
        y = (beam().y - s * (m.t < 0.7 ? -0.3 : 0.5)) / h - (m.t < 0.7 ? 0 : 0.11);
        z = c.length > 1 ? 1.12 : 1.55;
        rate = 3;
      } else if (m.living().length <= 14 && m.phase !== 'ready') {
        const rim = m.players.find((p) => p.state === 'rim' || p.state === 'climb'),
          boom = fx.findLast?.((e) => e.type === 'boom'),
          b = m.bombs.filter((o) => !o.done).sort((c, d) => c.lit - d.lit || c.fuse - d.fuse)[0],
          alone = m.bombs.every((o) => o.done);
        if (rim && alone) at(place(rim.x, rim.y), 0.9, 1.5);
        else if (m.hush > 0 && boom) {
          at({ x: boom.x * w, y: boom.y * h }, 0.75, 1.28);
          rate = 9;
        } else if (b && !b.lit && m.bombs.length < 3) at(bombSpot(m, b, a), 0.7, 1.34);
        else if (b) at(bombSpot(m, b, a), b.hot ? 0.3 : 0.18, b.hot ? 1.1 : 1.04);
      }
    }
    const k = dt > 0 ? 1 - Math.exp(-dt * rate) : 1;
    cam.x += (x - cam.x) * k;
    cam.y += (y - cam.y) * k;
    cam.z += (z - cam.z) * k;
    if (Math.abs(cam.z - z) < 0.0005) cam.z = z;
    const half = 0.5 / cam.z;
    return { x: Math.max(half, Math.min(1 - half, cam.x)), y: Math.max(half, Math.min(1.12 - half, cam.y)), z: cam.z };
  }

  // a: how far the clock is between the last step and the next one, 0 to 1.
  function draw(m, a, clock) {
    if (!w || !h) return;
    const t = reduced.matches ? 0 : m && m.phase !== 'ready' ? m.time + a * Relay.DT : clock / 1000,
      dt = Math.min(0.1, Math.max(0, (clock - before) / 1000));
    before = clock;
    now = m ? m.time + a * Relay.DT : 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const alive = m ? m.living().length : players.length;
    if (m) {
      const want = sizeOf(alive);
      m.size = m.size ? m.size + (want - m.size) * Math.min(1, dt * 4) : want;
      if (Math.abs(m.size - want) > h * 0.1) m.size = want;
    }
    const c = aim(m, a, dt);
    shake = Math.max(0, shake - dt * 2.6);
    const jolt = reduced.matches ? 0 : Math.min(1.2, shake) ** 2 * w * 0.009;
    ctx.save();
    ctx.translate(w / 2 + jolt * Math.sin(clock * 0.09), h / 2 + jolt * Math.cos(clock * 0.13));
    ctx.scale(c.z, c.z);
    ctx.translate(-c.x * w, -c.y * h);
    const numbered = alive > 10;
    if (!m) {
      platform(null, a, t);
      const s = sizeOf(players.length),
        seats = Relay.seating(players.length);
      players
        .map((p, i) => ({ p, ...place(seats[i].x, seats[i].y) }))
        .sort((p, q) => p.y - q.y)
        .forEach(({ p, x, y }) => {
          shadow(x, y + s * 0.5, s);
          Sprites.draw(ctx, p.id, x, y, s, x <= w / 2 ? 1 : -1, reduced.matches ? 0 : Math.sin(4 * t + p.id), {}, (t + p.id * 0.8) % 3.4 < 0.1);
          label(p, x, y + s * 0.54, s, false, numbered);
        });
      const q = place(0, 0),
        big = Math.min(w * 0.13, h * 0.152) * (players.length > 10 ? 0.49 : 1);
      if (players.length <= 22) {
        shadow(q.x, q.y + big * 0.54, big);
        bomb(q.x, q.y + Math.sin(3 * t) * big * 0.04, big, t, null, Math.sin(t * 2) * 0.07);
      }
      ctx.restore();
      return;
    }
    const steel = girder(m);
    if (steel) pit(m, t);
    else platform(m, a, t);
    const live = m.bombs.filter((b) => !b.done);
    const list = m.players
      .filter((p) => p.state !== 'out' && (!steel || m.duel.includes(p)))
      .sort((p, q) => (steel ? (p.state === 'hang') - (q.state === 'hang') : p.y - q.y));
    const airborne = (p) => p.state === 'fly' || p.state === 'lost' || (p.state === 'rim' && p.y >= -0.3);
    for (const p of list) if (!airborne(p)) person(m, p, a, t, numbered);
    // Lights down only when everything hangs on this one bomb.
    const dark = live.length < 3 && live.find((b) => !b.lit);
    dusk += ((dark ? 1 : 0) - dusk) * Math.min(1, dt * 7);
    if (dusk > 0.02) {
      ctx.fillStyle = 'rgba(5,5,24,' + 0.55 * dusk + ')';
      ctx.fillRect(-w, -h, 3 * w, 3 * h);
      if (dark && dark.holder !== null) person(m, m.players[dark.holder], a, t, numbered);
    }
    for (const p of list) if (airborne(p)) person(m, p, a, t, numbered);
    for (const b of live) {
      const q = bombSpot(m, b, a);
      if (q.trail && !reduced.matches)
        for (let i = 9; i > 0; i--) {
          const v = q.trail(Math.max(0, q.u - i * 0.026));
          shine(v.x, v.y, q.s * (1.4 - i * 0.09), 0.96 - i * 0.09);
        }
      if (q.ground && !steel) shadow(q.x, q.ground, q.s);
      bomb(q.x, q.y, q.s, t, b, q.turn);
    }
    effects();
    ctx.restore();
    if (m.phase === 'shutter') shutter(m, a);
  }
  function pan(m, id) {
    if (!w || !m || !(id >= 0)) return 0;
    const p = m.byId[id];
    return Math.max(-0.7, Math.min(0.7, p.x * 0.6));
  }
  // The state before a step, so that slow motion glides instead of stepping.
  function keep(m) {
    for (const p of m.players) {
      p.ox = p.x;
      p.oy = p.y;
    }
    for (const b of m.bombs) {
      b.ox = b.x;
      b.oy = b.y;
    }
  }
  return { resize, draw, reset, react, pan, keep };
})();
