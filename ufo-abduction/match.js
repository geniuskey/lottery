// Rendering-free, fixed 60 Hz simulation of one invasion. x runs across, z towards the
// viewer, h is the height above the ground, all in the same unit. Every random number
// comes from the seeded stream, so one seed always replays one match, on any screen.
const Invasion = (() => {
  const DT = 1 / 60, READY = 1.8, WIN = 3, W = 1200, DEPTH = 225, LEFT = 75, RIGHT = W - 75, HATCH = 292;
  // The three ship speeds: length of the hunt, pace of the light, length of the showdown.
  const SPEEDS = { slow: { T: 22.2, light: 0.9, last: 1.02 }, normal: { T: 20.5, light: 1, last: 1 }, fast: { T: 16.5, light: 1.18, last: 0.86 } };
  const POSTS = [{ x: 215, z: 60 }, { x: 610, z: 22 }, { x: 965, z: 96 }];
  const POST = 150, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const crowd = (n) => clamp(Math.sqrt(8 / Math.max(1, n)), 0.36, 1);

  // Where people wait before the match, in input order. Only a picture.
  function lineup(i, n) {
    const cols = n <= 2 ? n : Math.min(16, Math.ceil(Math.sqrt(n * 2.4))), rows = Math.ceil(n / cols), row = Math.floor(i / cols), count = row === rows - 1 ? n - row * cols : cols;
    return { x: LEFT + 50 + ((i % cols) + 0.5 + (row % 2 ? 0.18 : -0.18) * (rows > 1 && count === cols ? 1 : 0)) * ((RIGHT - LEFT - 100) / count), z: rows === 1 ? 110 : 14 + (row * (DEPTH - 36)) / (rows - 1) };
  }

  class Match {
    constructor(names, options = {}, random = Math.random) {
      const { winners = 1, speed = 'normal' } = options, n = (this.n = names.length), S = (this.S = SPEEDS[speed] || SPEEDS.normal);
      this.random = random; this.winners = winners; this.speed = speed;
      this.T = S.T * (n <= 3 ? 0.62 : 1);
      // Nobody is taken before this moment.
      this.calm = Math.min(n > 12 ? 7 : 8.4, this.T * 0.45);
      // Only the starting places are shuffled. From here on nobody knows who is who.
      const seats = names.map((_, i) => i);
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [seats[i], seats[j]] = [seats[j], seats[i]]; }
      this.keep = Math.min(n, winners + 2);
      this.phase = 'ready'; this.time = -READY; this.slow = 1; this.won = 0; this.alive = n; this.k = crowd(n); this.serial = 0;
      this.events = []; this.gone = []; this.ships = []; this.piece = null; this.duel = null; this.lostAt = -9;
      this.players = seats.map((id, slot) => {
        const s = lineup(slot, n), from = lineup(id, n);
        return {
          id, slot, label: names[id], x: from.x, z: from.z, h: 0, from, seat: { x: s.x + (random() - 0.5) * 34 * this.k, z: clamp(s.z + (random() - 0.5) * 16, 4, DEPTH) }, vx: 0, vz: 0, vh: 0, face: 1, state: 'run', t: 0,
          pace: 0.95 + random() * 0.1, goal: null, goalT: random(), wait: 2 + random() * 2, stagger: 0, safe: 0, lunge: 0, duck: 0, late: 0, blamed: -1, blameT: 0, ship: -1, u: 0, upper: false, grip: 0, rank: 0, outAt: 0, lockAt: 0,
          stats: { caught: 0, freed: 0, shoves: 0, grabs: 0 },
        };
      });
      this.byId = [...this.players].sort((a, b) => a.id - b.id);
      this.cow = { x: 430 + random() * 340, z: 40 + random() * 140, h: 0, vx: 0, vz: 0, vh: 0, face: 1, state: 'run', t: 0, goal: null, goalT: 0, wait: 0 };
      const kinds = ['twin', 'float', 'sweep'];
      for (let i = 2; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
      const many = this.T < 15 ? 2 : 3;
      this.program = kinds.slice(0, many).map((kind, i) => ({ kind, at: this.T * (0.24 + (i * 0.72) / many) }));
      const fleet = n > 40 ? 3 : n > 7 ? 2 : 1;
      for (let i = 0; i < fleet; i++) this.addShip(((i + 1) * W) / (fleet + 1), 0);
    }

    // ------------------------------------------------------------ helpers
    emit(type, o = {}) { this.events.push({ type, id: -1, ...o }); }
    at(p) { return { id: p.id ?? -1, x: p.x, z: p.z, h: p.h }; }
    up() { return this.players.filter((p) => p.state !== 'out'); }
    free(p) { return p.state === 'run' && p.stagger <= 0; }
    pick(list) { return list[Math.floor(this.random() * list.length)]; }
    rank() { return [...this.up().sort((a, b) => (a.ship >= 0) - (b.ship >= 0) || a.slot - b.slot), ...[...this.gone].reverse()]; }
    addShip(x, guest) { this.ships.push({ no: this.ships.length, x, vx: 0, lx: x, lz: 110, state: 'idle', t: 0, wait: 0.9 + this.ships.length * 0.6, target: -1, last: -1, hold: 0, catch: null, guest, r: 62 }); return this.ships.at(-1); }
    // The invasion only counts heads. It never looks at whose they are.
    schedule() {
      const u = clamp((this.time - this.calm) / (0.96 * this.T - this.calm), 0, 1), few = this.keep + 4;
      if (this.n > 12 && this.n > few) return u < 0.5 ? this.n - (this.n - few) * (u / 0.5) : Math.max(this.keep, few - ((few - this.keep) * (u - 0.5)) / 0.36);
      return this.n - (this.n - this.keep) * Math.pow(u, 0.9);
    }
    over() { return this.alive - this.schedule(); }
    // A crowd goes up in armfuls, the last eight one by one.
    wide() { return this.alive > 8; }
    // Behind schedule the ships work faster.
    rush() { return clamp(1.12 - 0.13 * this.over(), 0.6, 1); }
    // One at a time once only a few are left.
    may() { return this.phase === 'race' && this.time > this.calm && this.alive > this.keep && this.over() > 0.35 && (this.alive > 6 || this.time - this.lostAt > 1.5); }
    lose(p, ship, by = -1) {
      p.state = 'out'; p.t = 0; p.ship = -1; p.outAt = this.time; p.rank = this.alive--; this.lostAt = this.time; this.gone.push(p);
      this.emit('out', { ...this.at(p), ship, by, place: p.rank, held: this.time - p.lockAt });
    }
    letGo(p, vx = 0) { p.ship = -1; p.state = 'fall'; p.t = 0; p.vh = Math.min(p.vh, 40); p.vx = vx; p.vz = (this.random() - 0.5) * 60; p.safe = 1.6; p.grip = 0; p.stats.freed++; }

    // ------------------------------------------------------------ people
    steer(p) {
      if ((p.goalT -= DT) <= 0 || !p.goal) { p.goalT = 1 + this.random() * 1.6; p.goal = { x: LEFT + 40 + this.random() * (RIGHT - LEFT - 80), z: 8 + this.random() * (DEPTH - 16) }; }
      let dx = p.goal.x - p.x, dz = p.goal.z - p.z, d = Math.hypot(dx, dz) || 1, speed = 88, hot = 0;
      dx /= d; dz /= d; if (d < 12) speed = 0;
      for (const s of this.ships) {
        if (s.state !== 'scan' && s.state !== 'lock') continue;
        const ex = p.x - s.lx, ez = (p.z - s.lz) * 1.5, e = Math.hypot(ex, ez) || 1, reach = s.r + 150;
        if (e > reach) continue;
        const f = 1 - e / reach, side = p.slot % 2 ? 1 : -1;
        // Away from the light, but round it rather than into a corner.
        let ax = ex / e, az = ez / e;
        const wall = Math.max(clamp((LEFT + 90 - p.x) / 90, 0, 1) * (ax < 0 ? 1 : 0), clamp((p.x - RIGHT + 90) / 90, 0, 1) * (ax > 0 ? 1 : 0));
        if (wall > 0) { ax = ax * (1 - wall) - Math.sign(ax) * wall * 0.25; az = (Math.abs(ez) > 8 ? Math.sign(ez) : side) * (0.4 + wall); }
        dx = dx * (1 - f) * 0.5 + ax * (0.6 + f); dz = dz * (1 - f) * 0.5 + az * (0.6 + f) * 0.8; hot = Math.max(hot, f);
      }
      // Hiding behind the cow is a plan too.
      const c = this.cow; if (hot > 0.25 && c.state === 'run') { const s = this.ships.reduce((a, b) => (Math.abs(a.lx - p.x) < Math.abs(b.lx - p.x) ? a : b)), l = Math.hypot(c.x - s.lx, c.z - s.lz) || 1, gx = c.x + ((c.x - s.lx) / l) * 64 - p.x, gz = c.z + ((c.z - s.lz) / l) * 40 - p.z, g = Math.hypot(gx, gz) || 1; if (g < 240 && g > 14) { dx += (gx / g) * 0.7; dz += (gz / g) * 0.7; } }
      if (hot > 0) { speed = 150 + hot * 70; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
      p.scared = hot; speed *= p.pace * (0.7 + 0.3 * this.k);
      p.vx += (dx * speed - p.vx) * DT * 6; p.vz += (dz * speed * 0.8 - p.vz) * DT * 6;
    }
    // Into the light with somebody else, or with the cow.
    shove(p) {
      if (p.wait > 0 || !this.free(p)) return;
      const s = this.ships.find((q) => (q.state === 'scan' || q.state === 'lock') && Math.hypot(q.lx - p.x, q.lz - p.z) < q.r + 135), reach = 74 * this.k + 12;
      let q = null, cow = false;
      if (s || this.random() < 0.004) {
        const near = this.players.filter((o) => o !== p && this.free(o) && o.safe <= 0 && Math.hypot(o.x - p.x, o.z - p.z) < reach);
        if (near.length) q = this.pick(near);
        else if (s && this.cow.state === 'run' && Math.hypot(this.cow.x - p.x, this.cow.z - p.z) < 84) { q = this.cow; cow = true; }
      }
      if (!q) { p.wait = 0.1; return; }
      const tx = s ? s.lx : q.x + (q.x - p.x), tz = s ? s.lz : q.z + (q.z - p.z), dx = tx - q.x, dz = tz - q.z, d = Math.hypot(dx, dz) || 1;
      p.wait = (2.2 + this.random() * 2.6) * (1 + this.alive / 20); p.lunge = 0.35; p.face = Math.sign(q.x - p.x) || 1; p.stats.shoves++;
      q.vx = (dx / d) * 340; q.vz = (dz / d) * 240; q.stagger = 0.5; q.wait = Math.max(q.wait, 0.8);
      p.vx = (-dx / d) * 150; p.vz = (-dz / d) * 110;
      if (!cow) { q.blamed = p.id; q.blameT = 1.6; }
      this.emit(cow ? 'decoy' : 'shove', { x: q.x, z: q.z, h: 0, id: cow ? -1 : q.id, by: p.id, light: !!s });
    }
    herd() {
      const c = this.cow; c.t += DT; if (c.stagger > 0) c.stagger -= DT;
      if (c.state === 'run') {
        if ((c.goalT -= DT) <= 0) { c.goalT = 1.5 + this.random() * 2.5; c.goal = this.random() < 0.35 ? null : { x: LEFT + 60 + this.random() * (RIGHT - LEFT - 120), z: 20 + this.random() * (DEPTH - 40) }; }
        if (!(c.stagger > 0)) { const g = c.goal, d = g ? Math.hypot(g.x - c.x, g.z - c.z) : 0, v = d > 10 ? 46 : 0; c.vx += ((g && d ? ((g.x - c.x) / d) * v : 0) - c.vx) * DT * 4; c.vz += ((g && d ? ((g.z - c.z) / d) * v : 0) - c.vz) * DT * 4; }
        c.x = clamp(c.x + c.vx * DT, LEFT + 20, RIGHT - 20); c.z = clamp(c.z + c.vz * DT, 0, DEPTH); if (Math.abs(c.vx) > 8) c.face = Math.sign(c.vx);
      } else if (c.state === 'fall') { c.vh -= 900 * DT; c.h += c.vh * DT; if (c.h <= 0) { c.h = 0; c.state = 'run'; c.stagger = 0.8; c.vx = c.vz = 0; this.emit('moo', { x: c.x, z: c.z }); } }
    }
    apart() {
      const list = this.players.filter((p) => p.state === 'run'), r = 58 * this.k;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], dx = b.x - a.x, dz = (b.z - a.z) * 1.4;
        if (Math.abs(dx) > r || Math.abs(dz) > r) continue;
        const d = Math.hypot(dx, dz) || 1, f = ((r - d) / d) * 0.1;
        if (f > 0) { a.x -= dx * f; a.z -= dz * f * 0.6; b.x += dx * f; b.z += dz * f * 0.6; }
      }
    }
    body(p) {
      for (const k of ['stagger', 'safe', 'lunge', 'wait', 'blameT', 'duck']) if (p[k] > 0) p[k] -= DT;
      p.t += DT;
      if (p.state === 'run' || p.state === 'float' || p.state === 'fall') {
        p.x = clamp(p.x + p.vx * DT, LEFT, RIGHT); p.z = clamp(p.z + p.vz * DT, 0, DEPTH);
        if (Math.abs(p.vx) > 14 && p.stagger <= 0) p.face = Math.sign(p.vx);
      }
      if (p.state === 'fall') { p.vh -= 950 * DT; p.h += p.vh * DT; if (p.h <= 0) { p.h = 0; p.vh = 0; p.vx *= 0.3; p.state = 'daze'; p.t = 0; this.emit('thud', this.at(p)); } }
      else if (p.state === 'daze' && p.t > 0.75) { p.state = 'run'; p.goal = null; }
    }

    // ------------------------------------------------------------ ships
    fly(s) {
      s.t += DT; const wide = this.wide(); s.r += ((wide ? 96 + 0.45 * Math.min(60, this.alive) : 62) - s.r) * DT * 3;
      const quick = this.S.light * (1 + 0.25 * clamp(this.time / this.T, 0, 1)) * (2 - this.rush());
      if (s.guest && s.guest < this.time && s.state !== 'hold') { if (s.state !== 'leave') { s.state = 'leave'; s.t = 0; } s.vx += (s.x < 600 ? -900 : 900) * DT; s.x += s.vx * DT; if (s.x < -260 || s.x > W + 260) s.dead = true; return; }
      if (s.state === 'idle') {
        s.vx *= 0.94; s.x += s.vx * DT; s.lx += (s.x - s.lx) * DT * 4;
        if (s.t < s.wait) return;
        const list = this.players.filter((p) => (p.state === 'run' || p.state === 'float') && p.safe <= 0 && p.id !== s.last), busy = this.ships.filter((q) => q !== s && q.state === 'scan').map((q) => q.target), fresh = list.filter((p) => !busy.includes(p.id));
        const q = this.pick(fresh.length && this.random() < 0.8 ? fresh : list); if (!q) return;
        s.state = 'scan'; s.t = 0; s.target = q.id; s.hold = 0; this.emit('scan', { ...this.at(q), ship: s.no });
      }
      if (s.state === 'scan') {
        const q = this.byId[s.target];
        if (!q || q.state === 'out' || q.ship >= 0 || s.t > 3.4) { this.emit('miss', { id: q ? q.id : -1, x: s.lx, z: s.lz, ship: s.no }); this.rest(s, 0.35); return; }
        const tx = q.x + q.vx * 0.12, dx = tx - s.lx, dz = q.z - s.lz, d = Math.hypot(dx, dz) || 1, v = Math.min(d * 5, (215 + 60 * Math.min(2.4, s.t)) * quick);
        s.lx = clamp(s.lx + (dx / d) * v * DT, LEFT, RIGHT); s.lz = clamp(s.lz + (dz / d) * v * DT, 0, DEPTH); this.chase(s, s.lx);
        // Whoever stands closest to the middle gets it, wanted or not.
        const c = this.cow, list = this.players.filter((p) => (p.state === 'run' || p.state === 'float') && p.safe <= 0 && Math.hypot(p.x - s.lx, (p.z - s.lz) * 1.4) < s.r * (wide ? 1 : 0.62));
        const cow = c.state === 'run' && !(this.cowAt > this.time) && Math.hypot(c.x - s.lx, (c.z - s.lz) * 1.4) < s.r * 0.95;
        s.hold = list.length || cow ? s.hold + DT : Math.max(0, s.hold - DT * 2);
        if (s.hold > (wide ? 0.22 : 0.34) / quick) {
          list.sort((a, b) => Math.hypot(a.x - s.lx, a.z - s.lz) - Math.hypot(b.x - s.lx, b.z - s.lz) || a.slot - b.slot);
          if (cow && (!list.length || Math.hypot(c.x - s.lx, c.z - s.lz) < Math.hypot(list[0].x - s.lx, list[0].z - s.lz))) this.grabCow(s); else this.lift(s, list);
        }
      } else if (s.state === 'hold') this.fight(s, s.catch);
    }
    chase(s, x) { const v = clamp((clamp(x, 130, W - 130) - s.x) * 4.4, -700, 700); s.vx += (v - s.vx) * (1 - Math.exp(-DT * 7)); s.x += s.vx * DT; }
    rest(s, wait) { s.state = 'idle'; s.t = 0; s.wait = wait * this.rush(); s.last = s.target; s.target = -1; s.catch = null; }
    grabCow(s) { const c = this.cow; c.state = 'held'; this.cowAt = this.time + 7; s.state = 'hold'; s.t = 0; s.catch = { kind: 'cow', who: [], t: 0, T: 1.7 }; this.emit('cow', { x: c.x, z: c.z, ship: s.no, id: s.target }); }
    lift(s, list) {
      const wide = this.wide(), need = Math.max(1, Math.ceil(this.over() + 1)), who = wide ? list.slice(0, Math.min(need + 2, 3 + Math.ceil(this.alive / 5))) : [list[0]];
      s.state = 'hold'; s.t = 0;
      for (const p of who) { p.state = 'caught'; p.t = 0; p.ship = s.no; p.lockAt = this.time; p.stagger = p.duck = 0; p.stats.caught++; p.upper = true; p.fh = p.h; p.fx = p.x; }
      const p = who[0], c = (s.catch = { kind: 'solo', who: who.map((q) => q.id), t: 0, T: 2.2, wide: who.length > 1 || wide });
      if (c.wide) { c.kind = 'mass'; c.T = 1.35; this.emit('mass', { ...this.at(p), ids: c.who, ship: s.no }); return; }
      this.emit('caught', { ...this.at(p), by: p.blameT > 0 ? p.blamed : -1, wanted: p.id === s.target, ship: s.no });
      const other = this.ships.find((q) => q !== s && q.state === 'scan' && Math.hypot(q.lx - p.x, q.lz - p.z) < q.r + 60);
      if (other && this.random() < 0.7) { c.kind = 'split'; c.T = 1.9; c.with = other.no; other.state = 'hold'; other.t = 0; other.catch = { kind: 'help', who: [], t: 0, T: 1.9 }; this.emit('split', { ...this.at(p), ship: s.no }); return; }
      const post = POSTS.filter((q) => Math.hypot(q.x - p.x, (q.z - p.z) * 1.2) < 150 && !this.players.some((o) => o.post === q && o.ship >= 0)).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
      const near = this.players.filter((o) => o !== p && o.state === 'run' && o.safe <= 0 && Math.hypot(o.x - p.x, o.z - p.z) < 190).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z) || a.slot - b.slot)[0];
      if (near && (!post || this.random() < 0.6)) { c.kind = 'pair'; c.T = 4; c.on = near.id; } else if (post) { c.kind = 'post'; c.T = 2.5; p.post = post; }
    }
    // What happens inside the beam. `u` is how far up somebody is: 1 is the hatch.
    rise(p, s, u, dx = 0) { const h = u * (HATCH + p.z); p.h += (h - p.h) * Math.min(1, DT * 9); p.x += (s.x + dx - p.x) * DT * (1.2 + 5 * u); p.u = p.h / (HATCH + p.z); }
    fight(s, c) {
      c.t += DT / (c.kind === 'cow' || c.kind === 'help' || c.kind === 'split' ? 1 : (c.pace ??= this.rush())); const t = c.t, T = c.T;
      this.chase(s, s.lx); const p = c.who.length ? this.byId[c.who[0]] : null;
      const wave = p ? Math.sin(t * 7 + p.slot) : 0;
      if (c.kind === 'cow') { const q = this.cow; q.h += (Math.min(1, t / 1.2) * 240 - q.h) * DT * 6; q.x += (s.x - q.x) * DT * 3; if (t > T) { q.state = 'fall'; q.vh = 60; this.emit('uncow', { x: q.x, z: q.z, h: q.h }); this.rest(s, 0.5); } return; }
      if (c.kind === 'help') { if (t > T) this.rest(s, 0.5); return; }
      if (c.kind === 'mass') {
        c.who.forEach((id, i) => { const q = this.byId[id]; if (q.ship === s.no) this.rise(q, s, clamp(t / T - (i % 5) * 0.03, 0, 1) ** 1.3 * 0.98, ((i % 5) - 2) * 26 * (1 - t / T) + Math.sin(t * 9 + i) * 10); });
        if (t < T) return;
        let free = 0;
        for (const id of c.who) { const q = this.byId[id]; if (this.may() && this.random() < 0.94) this.lose(q, s.no); else { this.letGo(q, (this.random() - 0.5) * 260); free++; } }
        if (free) this.emit('spill', { x: s.x, z: 100, h: 200, count: free, id: -1 });
        this.rest(s, 0.18); return;
      }
      if (c.kind === 'split') {
        const o = this.ships.find((q) => q.no === c.with); c.cx ??= clamp(p.x, 320, W - 320); c.dir ??= o && s.x > o.x ? 1 : -1;
        // The two ships pull from both sides.
        s.lx += (c.cx + c.dir * 175 - s.lx) * DT * 4; if (o) o.lx += (c.cx - c.dir * 175 - o.lx) * DT * 4;
        const mid = c.cx, pull = Math.sin(t * 5.2) * 110;
        p.h += (150 + 20 * wave - p.h) * DT * 5; p.x += (mid + pull - p.x) * DT * 5; p.u = p.h / (HATCH + p.z);
        if (t > T) { this.letGo(p, (this.random() - 0.5) * 200); this.emit('torn', this.at(p)); this.rest(s, 0.6); } return;
      }
      if (c.kind === 'post' && !c.slip) {
        const q = p.post; p.x += (q.x + (s.x > q.x ? 16 : -16) - p.x) * DT * 7; p.z += (q.z - 2 - p.z) * DT * 6; p.h += (POST - 34 + wave * 5 - p.h) * DT * 6; p.u = p.h / (HATCH + p.z); p.grip = clamp(1 - (t - 0.5) / (T - 0.5), 0, 1); s.lx += (p.x - s.lx) * DT * 3;
        if (t > 0.45 && !c.told) { c.told = true; this.emit('cling', this.at(p)); }
        if (t < T) return;
        p.grip = 0;
        if (this.may() && this.random() < (this.over() > 1.2 ? 0.94 : this.over() > 0.7 ? 0.8 : 0.5)) { c.slip = true; c.t = 0; c.T = 1.15; p.post = null; this.emit('slip', this.at(p)); }
        else { p.post = null; this.letGo(p); this.emit('held', this.at(p)); this.rest(s, 0.6); }
        return;
      }
      if (c.kind === 'pair') { this.pair(s, c, p, wave); return; }
      // Alone in the beam, or torn off the lamp post.
      const from = c.slip ? 0.3 : 0, u = from + (0.9 - from) * clamp(t / T, 0, 1) ** 1.1;
      this.rise(p, s, u + wave * 0.025);
      if (!c.slip && t > T * 0.42 && !c.told) { c.told = true; this.emit('flail', this.at(p)); }
      if (t < T) return;
      if (this.may() && this.random() < (c.slip ? 0.92 : this.over() > 1.2 ? 0.96 : this.over() > 0.7 ? 0.84 : 0.6)) this.lose(p, s.no); else { this.letGo(p, (this.random() - 0.5) * 160); this.emit('drop', this.at(p)); }
      this.rest(s, 0.5);
    }
    pair(s, c, p, wave) {
      const q = this.byId[c.on], t = c.t;
      if (!c.stage) {
        this.rise(p, s, 0.16 * clamp(t / 0.7, 0, 1));
        if (t < 0.55) return;
        if (q.state !== 'run' || Math.hypot(q.x - p.x, q.z - p.z) > 250) { c.kind = 'solo'; c.t = 0.6; return; }
        // Got a leg. The other one digs in.
        c.stage = 1; c.at = t; q.state = 'grip'; q.ship = s.no; q.t = 0; q.lockAt = this.time; q.stagger = 0; q.fx = q.x; p.stats.grabs++; c.who.push(q.id); this.emit('grab', { ...this.at(q), by: p.id });
        return;
      }
      if (c.stage === 1) {
        const e = t - c.at; q.x += (s.x + (q.x < s.x ? -58 : 58) + Math.sin(e * 11) * 12 - q.x) * DT * 5; q.z += (p.z - q.z) * DT * 5; this.rise(p, s, 0.2 + 0.05 * Math.sin(e * 9)); q.grip = clamp(1 - e / 1.1, 0, 1);
        if (e < 1.1) return;
        q.grip = 0;
        if (this.random() < (this.over() > 1.2 ? 0.04 : this.over() > 0.8 ? 0.12 : 0.42)) { this.letGo(p, (this.random() - 0.5) * 120); this.letGo(q, (this.random() - 0.5) * 120); this.emit('rescue', { ...this.at(p), by: q.id }); this.rest(s, 0.5); return; }
        c.stage = 2; c.at = t; c.turns = 1 + (this.random() < 0.45 ? 1 : 0); q.state = 'caught'; q.stats.caught++; q.upper = false; q.z = p.z; this.emit('both', { ...this.at(q), by: p.id });
        return;
      }
      // Both in the air: whoever is above when they reach the hatch is taken.
      const e = t - c.at, L = 2.2, u = 0.26 + 0.6 * clamp(e / L, 0, 1), side = Math.sin(e * 3.1) * 16;
      for (const o of [p, q]) { const goal = u + (o.upper ? 0.1 : -0.12) + wave * 0.012; this.rise(o, s, goal, (o.upper ? 14 : -14) + side); o.z += ((o.upper ? 0 : 1) + p.z - o.z) * DT; }
      if (c.turns > 0 && e > (c.turns > 1 ? 0.65 : 1.35)) {
        c.turns--; const low = p.upper ? q : p, high = p.upper ? p : q;
        if (this.random() < 0.6) { low.upper = true; high.upper = false; this.emit('climb', { ...this.at(high), by: low.id }); } else this.emit('kickoff', { ...this.at(low), by: high.id });
      }
      if (e < L) return;
      const high = p.upper ? p : q, low = p.upper ? q : p, take = this.may() && this.random() < 0.9;
      this.letGo(low, (this.random() - 0.5) * 220);
      if (take) this.lose(high, s.no, low.id); else { this.letGo(high, (this.random() - 0.5) * 220); this.emit('drop2', { ...this.at(low), by: high.id }); }
      this.rest(s, 0.5);
    }

    // ------------------------------------------------------------ set pieces
    pieces() {
      const next = this.program[0], w = this.piece;
      if (next && !w && this.time > next.at) {
        const busy = this.ships.some((s) => s.state === 'hold');
        if (next.kind === 'twin' || !busy) {
          this.program.shift(); this.piece = { kind: next.kind, t: 0 }; this.emit('alert', { kind: next.kind });
          if (next.kind === 'twin') { const s = this.ships.find((q) => !q.guest); this.piece.end = 5.6; const g = this.addShip(s && s.x > 600 ? -180 : W + 180, this.time + 6.2); g.wait = 1; g.vx = g.x < 0 ? 420 : -420; }
          if (next.kind === 'float') { this.piece.end = 4.4; for (const s of this.ships) if (s.state === 'scan') this.rest(s, 0.9); }
          if (next.kind === 'sweep') { this.piece.pass = 0; for (const s of this.ships) { s.state = 'sweep'; s.t = 0; s.catch = null; s.target = -1; } this.pass(); }
        } else if (next && busy) for (const s of this.ships) if (s.state === 'scan') s.t += 10;
        return;
      }
      if (!w) return;
      w.t += DT;
      if (w.kind === 'twin' && w.t > w.end) this.piece = null;
      if (w.kind === 'float') this.weightless(w);
      if (w.kind === 'sweep') this.sweep(w);
    }
    // No gravity: everybody drifts, and the only way to move is to kick somebody.
    weightless(w) {
      for (const p of this.players) {
        if (p.state === 'run') { p.state = 'float'; p.t = 0; p.vh = 0; p.vx = (this.random() - 0.5) * 70; p.vz = (this.random() - 0.5) * 40; }
        if (p.state !== 'float') continue;
        const goal = 95 + 55 * Math.sin(p.slot * 2.1) + 14 * Math.sin(w.t * 2.6 + p.slot); p.h += (goal - p.h) * DT * 2.2;
        for (const s of this.ships) { const dx = p.x - s.lx, d = Math.abs(dx) || 1; if (s.state === 'scan' && d < 230) { p.vx += (dx / d) * 105 * DT; p.scared = 1; } }
        p.vx *= 1 - 0.25 * DT; p.vz *= 1 - 0.4 * DT; if (p.x < LEFT + 8 || p.x > RIGHT - 8) p.vx *= -0.8;
        if (p.wait > 0 || w.t < 0.9) continue;
        const q = this.players.find((o) => o !== p && o.state === 'float' && Math.hypot(o.x - p.x, o.z - p.z, (o.h - p.h) * 0.6) < 118 * this.k + 14);
        p.wait = q ? 1.5 + this.random() * 1.6 : 0.15; if (!q) continue;
        const dx = Math.sign(q.x - p.x) || 1; q.vx = dx * (170 + this.random() * 70); p.vx = -dx * (150 + this.random() * 60); q.blamed = p.id; q.blameT = 1.8; p.lunge = 0.4; p.face = dx; q.wait = Math.max(q.wait, 0.8);
        this.emit('kick', { ...this.at(q), by: p.id });
      }
      if (w.t > w.end) { for (const p of this.players) if (p.state === 'float') { p.state = 'fall'; p.t = 0; p.vh = 0; p.vx *= 0.4; } this.emit('gravity', {}); this.piece = null; }
    }
    // A curtain of light from side to side. Flat on the ground is the only way under it.
    pass() {
      const w = this.piece; w.pass++; w.t = 0; w.dir = w.dir ? -w.dir : this.random() < 0.5 ? 1 : -1; w.x = w.dir > 0 ? -150 : W + 150; w.v = 0; w.met = []; w.got = null;
      const few = !this.wide();
      for (const p of this.up()) p.late = this.random() < (few ? (this.over() > 1 ? 0.5 : 0.3) : clamp(0.25 + (0.7 * this.over()) / this.alive, 0.25, 0.75)) ? 1 : 0;
      this.emit('sweep', { dir: w.dir, pass: w.pass });
    }
    sweep(w) {
      const lead = w.pass === 1 ? 1.2 : 0.7, list = this.players.filter((p) => p.state === 'run'), few = !this.wide();
      for (const s of this.ships) { if (s.state === 'hold') continue; if (s.state !== 'sweep') { s.state = 'sweep'; s.t = 0; } if (s.no === this.ships[0].no) { this.chase(s, w.x); s.lx = clamp(w.x, LEFT, RIGHT); } }
      if (this.ships.some((s) => s.state === 'hold')) return; // stops for whoever hangs in it
      if (w.t < lead) return;
      w.x += w.dir * 540 * DT;
      for (const p of list) {
        const d = (p.x - w.x) * w.dir;
        if (d > 0 && d < 215 && !p.late && p.duck <= 0 && p.stagger <= 0) { p.duck = 0.95; this.emit('duck', this.at(p)); }
        if (d > 0 && d < 40 && !w.met.includes(p.id)) {
          w.met.push(p.id);
          if (p.duck > 0) { this.emit('under', this.at(p)); continue; }
          if (p.safe > 0) continue;
          const s = this.ships[0], take = this.may() && (!few || !w.got);
          if (few && !take) { p.state = 'fall'; p.t = 0; p.h = 10; p.vh = 330; p.vx = w.dir * 130; p.safe = 1; this.emit('graze', this.at(p)); continue; }
          if (few) { w.got = p.id; s.lx = p.x; s.lz = p.z; s.target = p.id; this.lift(s, [p]); return; }
          if (take && this.random() < 0.9) { p.lockAt = this.time - 0.4; p.h = 60; p.x = w.x; this.lose(p, s.no); } else { p.state = 'fall'; p.t = 0; p.h = 10; p.vh = 300; p.vx = w.dir * 130; p.safe = 1; }
        }
      }
      if (w.dir > 0 ? w.x > W + 150 : w.x < -150) { if (w.pass < 2) this.pass(); else { this.piece = null; for (const s of this.ships) if (s.state === 'sweep') this.rest(s, 0.5); } }
    }

    // ------------------------------------------------------------ the mothership
    openBeam() {
      this.phase = 'final'; this.program = []; this.piece = null;
      for (const s of this.ships) { if (s.catch?.kind === 'cow') { this.cow.state = 'fall'; this.cow.vh = 0; } s.catch = null; }
      this.cow.goal = { x: LEFT + 60, z: 20 }; this.cow.goalT = 99;
      const list = this.up().sort((a, b) => a.x - b.x || a.slot - b.slot);
      this.ships = []; const s = this.addShip(600, 0); s.state = 'mother'; s.r = 250; s.lz = 100;
      // The higher the number, the closer to the hatch. The sum stays zero.
      const offs = list.map((_, i) => ((i % 2 ? 1 : -1) * 0.02 * (list.length > 1 ? 1 : 0)));
      list.forEach((p, i) => { p.state = 'beam'; p.t = 0; p.ship = 0; p.off = offs[i]; p.post = null; p.duck = p.stagger = p.grip = p.lunge = 0; p.fx = p.x; p.fz = p.z; });
      this.duel = { t: 0, base: 0, from: 0, order: list.map((p) => p.id), next: 1.9, round: 0, clinch: null };
      this.round();
      this.emit('final', { left: this.alive });
    }
    round() {
      const d = this.duel, last = this.alive - 1 === this.winners, rounds = this.alive - this.winners; d.round++; d.t = 0; d.from = d.base; d.clinch = null; d.next = d.round === 1 ? 1.8 : 0.9;
      d.L = (last ? (d.round === 1 ? 10.5 : d.round > 3 ? 7.4 : 8.6) : rounds > 3 ? 2.1 : rounds > 2 ? 2.8 : d.round > 1 ? 4.6 : 6) * this.S.last + this.random() * 0.9;
      // A long evening shortens the last duel, so that every match ends within a minute.
      if (last) d.L = clamp(d.L, 5.8, Math.max(5.8, 49.5 - this.time));
    }
    beam() {
      const d = this.duel, list = d.order.map((id) => this.byId[id]).filter((p) => p.state === 'beam'), left = (d.left = d.L - d.t), last = this.alive - 1 === this.winners;
      d.t += DT;
      const k = clamp(d.t / d.L, 0, 1), top = 0.86; d.base = d.from + (top - d.from) * (k < 0.8 ? k * 0.9 : 0.72 + (k - 0.8) * 1.4);
      const spread = list.length > 3 ? 105 : 128;
      list.forEach((p, i) => {
        const pull = p.push || 0; p.push = pull * (1 - 2.6 * DT);
        const goal = clamp(d.base + p.off, 0.02, 0.985) + Math.sin(d.t * 2.4 + p.slot * 1.7) * 0.012, x = 600 + (i - (list.length - 1) / 2) * spread + pull;
        const e = Math.min(1, DT * (d.round === 1 && d.t < 1.4 ? 2.4 : 6)), h = goal * (HATCH + p.z);
        p.h += (h - p.h) * e; p.x += (x - p.x) * e; p.z += (100 - p.z) * DT * 2.5; p.u = p.h / (HATCH + p.z); p.off *= 1 - 0.05 * DT; if (p.act && (p.actT -= DT) <= 0) p.act = '';
      });
      if (d.clinch) { this.clinch(d, list, left, last); return; }
      if (left < 1.45) {
        const [a, b] = [...list].sort((x, y) => y.off - x.off || x.slot - y.slot);
        d.clinch = { a: a.id, b: b.id, done: false }; a.act = b.act = 'clinch'; a.actT = b.actT = 2; a.foe = b.id; b.foe = a.id; a.face = Math.sign(b.x - a.x) || 1; b.face = -a.face;
        this.emit('clinch', { ...this.at(a), by: b.id, last }); return;
      }
      if (d.t < d.next) return;
      d.next = d.t + 0.72 + this.random() * 0.5;
      const i = Math.floor(this.random() * list.length), j = i === 0 ? 1 : i === list.length - 1 ? i - 1 : i + (this.random() < 0.5 ? 1 : -1), p = list[i], q = list[j], r = this.random(), side = Math.sign(q.x - p.x) || 1, size = (0.1 + this.random() * 0.1) * (0.7 + 0.5 * k);
      p.face = side; p.actT = q.actT = 0.6; p.foe = q.id; q.foe = p.id;
      if (r < 0.44) { p.act = 'kick'; q.act = 'hurt'; q.off += size; p.off -= size * 0.8; q.push = side * 34; p.push = -side * 22; this.emit('zap', { ...this.at(q), by: p.id, kind: 'kick' }); }
      else if (r < 0.76) { const gap = p.off - q.off; p.act = 'pull'; q.act = 'hurt'; if (gap > 0) { p.off -= gap + size * 0.6; q.off += gap + size * 0.4; } else { p.off -= size * 0.7; q.off += size * 0.6; } p.push = side * 26; q.push = -side * 26; this.emit('zap', { ...this.at(q), by: p.id, kind: gap > 0 ? 'swap' : 'pull' }); }
      else { p.act = 'miss'; q.act = 'laugh'; p.off += size * 0.9; q.off -= size * 0.5; p.push = side * 20; this.emit('zap', { ...this.at(q), by: p.id, kind: 'miss' }); }
      const mean = list.reduce((s, o) => s + o.off, 0) / list.length; for (const o of list) o.off = clamp(o.off - mean, -0.24, 0.24);
      const lead = [...list].sort((x, y) => y.off - x.off)[0].id; if (lead !== d.lead) { d.lead = lead; d.changes = (d.changes || 0) + 1; }
    }
    clinch(d, list, left, last) {
      const c = d.clinch, a = this.byId[c.a], b = this.byId[c.b], turn = Math.sin(d.t * 8.5);
      if (!c.done) {
        // Rolling over each other right under the hatch.
        const mid = (a.off + b.off) / 2, m = (a.x + b.x) / 2; a.off += (mid + turn * 0.05 - a.off) * DT * 7; b.off += (mid - turn * 0.05 - b.off) * DT * 7; a.push = (a.push || 0) + (m - a.x) * DT * 5; b.push = (b.push || 0) + (m - b.x) * DT * 5;
        if (left < 0.42) { c.done = true; const flip = this.random() < 0.5; c.up = flip ? b.id : a.id; c.down = flip ? a.id : b.id; this.emit('tear', { ...this.at(this.byId[c.up]), by: c.down, flip, last }); }
        return;
      }
      const up = this.byId[c.up], down = this.byId[c.down]; up.off += (0.17 - up.off) * DT * 9; down.off += (-0.2 - down.off) * DT * 9; up.act = 'hurt'; down.act = 'kick'; up.actT = down.actT = 0.3;
      if (left > 0) return;
      this.lose(up, 0, down.id); d.order = d.order.filter((id) => id !== up.id);
      if (this.alive > this.winners) { d.base -= 0.34; for (const p of this.up()) p.off *= 0.4; this.round(); this.emit('again', { left: this.alive }); return; }
      this.finishTime = this.time; this.phase = 'win'; this.crowns = this.up().sort((x, y) => x.x - y.x).map((p) => p.id);
      for (const p of this.up()) { p.act = ''; p.state = 'fall'; p.t = 0; p.vh = 30; p.vx = (p.x - 600) * 0.3; p.vz = 60; p.ship = -1; p.safe = 9; }
      this.emit('win', { ...this.at(down), rival: up.id });
    }

    // ------------------------------------------------------------ clock
    step() {
      if (this.phase === 'done') return;
      this.time += DT;
      if (this.phase === 'ready') {
        const u = clamp((this.time + READY) / (READY - 0.3), 0, 1), e = u * u * (3 - 2 * u);
        for (const p of this.players) { const x = p.from.x + (p.seat.x - p.from.x) * e, z = p.from.z + (p.seat.z - p.from.z) * e; p.vx = (x - p.x) / DT; p.vz = (z - p.z) / DT; p.x = x; p.z = z; if (Math.abs(p.vx) > 20) p.face = Math.sign(p.vx); }
        if (this.time < 0) return;
        for (const p of this.players) { p.x = p.seat.x; p.z = p.seat.z; p.vx = p.vz = 0; }
        this.phase = 'race'; this.emit('go'); return;
      }
      this.k += (crowd(this.alive) - this.k) * DT * 1.5;
      for (const p of this.players) this.body(p);
      this.herd();
      if (this.phase === 'race') {
        for (const p of this.players) if (this.free(p) && p.duck <= 0) { this.steer(p); this.shove(p); } else if (p.duck > 0) { p.vx *= 0.8; p.vz *= 0.8; }
        this.apart(); this.pieces();
        if (this.phase === 'race') for (const s of this.ships) if (s.state !== 'sweep') this.fly(s);
        this.ships = this.ships.filter((s) => !s.dead);
        const calm = !this.piece && !this.program.length && !this.ships.some((s) => s.state === 'hold');
        if ((this.alive <= this.keep && calm && this.time > this.T * (this.n <= this.keep ? 0.9 : 0.8)) || (this.time > this.T + (this.alive > this.keep + 1 ? 4 : 1.5) && !this.ships.some((s) => s.state === 'hold' && s.catch.t > 0.4)) || this.time > this.T + 7) this.openBeam();
      } else if (this.phase === 'final') this.beam();
      else if (this.phase === 'win') {
        this.won += DT;
        for (const p of this.up()) if (p.state === 'run') { p.vx *= 0.9; p.vz *= 0.9; }
        if (this.won > WIN) { this.phase = 'done'; this.result = [...this.up().sort((a, b) => this.crowns.indexOf(a.id) - this.crowns.indexOf(b.id)), ...[...this.gone].reverse()]; this.result.forEach((p, i) => (p.rank = i + 1)); this.emit('done'); }
      }
      this.slow = this.tempo();
    }
    // Presentation only: how fast the clock on the wall should run.
    tempo() {
      if (this.phase !== 'final') return this.phase === 'win' && this.won < 0.3 ? 0.45 : 1;
      const left = this.duel.L - this.duel.t; return left < 0.85 ? (this.alive - 1 === this.winners ? 0.32 : this.alive - this.winners > 2 ? 0.85 : 0.6) : 1;
    }
  }
  return { Match, lineup, DT, READY, WIN, W, DEPTH, HATCH, POSTS, POST, SPEEDS };
})();
if (typeof module !== 'undefined') module.exports = Invasion;
