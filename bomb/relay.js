// Rendering-free match at a fixed 60 Hz. The platform is a disc of radius 1 seen from above
// (y grows towards the viewer); the finale plays on a girder, where only x counts.
// Every random number comes from the seeded stream, so one seed is one match.
const Relay = (() => {
  const DT = 1 / 60,
    READY = 1.1,
    SHUTTER = 1.9,
    WIN = 3.1;
  const speeds = {
    slow: { main: 28, hold: 0.92, flight: 0.5, rally: 7.6 },
    normal: { main: 25.5, hold: 0.7, flight: 0.41, rally: 6.5 },
    fast: { main: 21, hold: 0.52, flight: 0.33, rally: 5.6 },
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    mix = (a, b, u) => a + (b - a) * u;
  function stream(seed) {
    return () => {
      let t = (seed = (seed + 0x6d2b79f5) >>> 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Rings from the outside in, so that nobody hides anybody else.
  function seating(n) {
    const rings =
      n <= 10
        ? [[n, n <= 3 ? 0.6 : 0.76]]
        : n <= 22
          ? [
              [Math.ceil(n * 0.66), 0.88],
              [Math.floor(n * 0.34), 0.42],
            ]
          : [
              [Math.round(n * 0.5), 0.94],
              [n - Math.round(n * 0.5) - Math.round(n * 0.17), 0.6],
              [Math.round(n * 0.17), 0.25],
            ];
    return rings.flatMap(([count, r], k) =>
      Array.from({ length: count }, (_, i) => {
        const a = (2 * Math.PI * (i + 0.5 + k * 0.5)) / count;
        return { x: r * Math.sin(a), y: -r * Math.cos(a) };
      }),
    );
  }

  class Match {
    constructor(count, { winners = 1, speed = 'normal' } = {}, random) {
      this.random = random;
      this.n = count;
      this.winners = winners;
      this.pace = speeds[speed] || speeds.normal;
      // Only the places are shuffled. From here on nobody knows who is who.
      const ids = Array.from({ length: count }, (_, i) => i);
      for (let i = count - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      this.players = ids.map((id, slot) => ({
        id,
        slot,
        x: 0,
        y: 0,
        hx: 0,
        hy: 0,
        vx: 0,
        vy: 0,
        go: 0,
        gx: 0,
        gy: 0,
        state: 'in',
        t: 0,
        T: 1,
        pose: '',
        poseT: 0,
        poseN: 1,
        aim: 0,
        singed: false,
        hands: 2,
        passes: 0,
        saves: 0,
        rank: 0,
        outAt: 0,
        from: null,
        to: null,
      }));
      this.byId = [...this.players].sort((a, b) => a.id - b.id);
      this.floor = Math.min(count, winners + 1);
      this.phase = 'ready';
      this.time = -READY;
      this.slow = 1;
      this.t = 0;
      this.round = 0;
      this.theme = '';
      this.bag = [];
      this.bombs = [];
      this.events = [];
      this.gone = [];
      this.passes = 0;
      this.serial = 0;
      this.homes(true);
    }

    emit(type, o = {}) {
      this.events.push({ type, ...o });
    }
    living() {
      return this.players.filter((p) => p.state !== 'out' && p.state !== 'lost');
    }
    // Able to catch, throw and run right now.
    standing() {
      return this.players.filter((p) => p.state === 'in');
    }
    pick(list) {
      return list[Math.floor(this.random() * list.length)];
    }
    pose(p, name, seconds, aim = p.aim) {
      p.pose = name;
      p.poseT = p.poseN = seconds;
      p.aim = aim;
    }
    homes(jump) {
      const list = this.living(),
        seats = seating(list.length);
      list.forEach((p, i) => {
        p.hx = seats[i].x;
        p.hy = seats[i].y;
        if (jump) {
          p.x = p.hx;
          p.y = p.hy;
        }
      });
    }

    // ------------------------------------------------------------ rounds
    deal() {
      const alive = this.living().length,
        need = alive - this.floor;
      this.round++;
      this.phase = 'round';
      this.t = 0;
      // How many rounds still fit before the finale is due.
      const left = Math.max(3.4, this.pace.main - (alive > 14 ? 6 : 0) - this.time),
        rounds = clamp(Math.round(left / 5.6), 1, Math.max(1, need)),
        // One blast throws out more than two people in a crowd, and one among few. What does
        // not divide evenly is left for the last round, so the field stays together for longer.
        quota = need / rounds / (alive > 14 ? 1.9 : 1.1),
        bombs = clamp(rounds === 1 ? Math.ceil(quota) : Math.floor(quota), 1, 9);
      let theme = '';
      // Two at once is for the last round, when two have to go; before that the others take turns.
      if (this.round > 1 && bombs > 1 && alive <= 14) theme = 'twin';
      else if (this.round > 1) {
        if (!this.bag.length) this.bag = this.random() < 0.5 ? ['dud', 'giant'] : ['giant', 'dud'];
        theme = this.bag.pop();
      }
      this.theme = theme;
      const count = bombs,
        fuse = this.round === 1 ? 4.6 : clamp(left / rounds - 1.9, 3, 5.6);
      const free = this.standing();
      this.bombs = [];
      for (let i = 0; i < count; i++) {
        const at = Math.floor(this.random() * free.length),
          to = free.length > 1 ? free.splice(at, 1)[0] : free[0];
        const b = this.make(theme === 'giant' && i === 0 ? 'giant' : 'normal', fuse * (0.8 + this.random() * 0.4) + i * (alive > 14 ? 0.16 : 0.32));
        if (theme === 'dud' && i === 0) b.dudAt = b.fuse * (0.45 + this.random() * 0.2);
        this.fling(b, null, to, 0.62 + i * 0.13, 'launch');
      }
      this.emit('round', { n: this.round, theme, bombs: count });
    }
    make(kind, fuse) {
      const b = {
        n: ++this.serial,
        kind,
        fuse,
        full: fuse,
        // The glow starts anywhere in the last stretch, so it never tells the exact moment.
        warn: 1 + this.random() * 2.1,
        lit: true,
        hot: false,
        dudAt: 0,
        at: 'air',
        x: 0,
        y: 0,
        from: null,
        to: null,
        holder: null,
        way: 'launch',
        t: 0,
        T: 1,
        feint: null,
        next: null,
        done: false,
      };
      this.bombs.push(b);
      return b;
    }
    haste(b) {
      if (this.phase === 'final') return mix(1, 0.2, Math.pow(clamp(this.t / this.rally, 0, 1), 1.25));
      return (b.fuse < b.warn ? 0.66 : 1) * Math.max(0.74, 1 - this.round * 0.045) * (b.kind === 'giant' ? 1.45 : 1);
    }
    fling(b, from, to, T, way) {
      b.at = 'air';
      b.way = way;
      b.from = from ? from.slot : null;
      b.to = to.slot;
      b.t = 0;
      b.T = T;
      b.sx = from ? b.x : 0;
      b.sy = from ? b.y : 0;
      b.holder = null;
      b.shield = this.phase === 'round' && way !== 'launch' && this.random() < 0.14 && this.living().length > 3;
      b.ready = b.feint === null;
      b.feint = null;
      if (to.poseT <= 0 || to.pose !== 'juggle') this.pose(to, b.ready ? 'brace' : 'gasp', T + 0.1, Math.sign(b.sx - to.x));
    }
    choose(b, p) {
      const others = this.standing().filter((q) => q !== p);
      if (!others.length) return null;
      const busy = new Set(this.bombs.filter((o) => o !== b && !o.done).map((o) => (o.at === 'air' ? o.to : o.holder)));
      let list = others;
      if (this.phase === 'final' && others.length > 1) list = [...others].sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x) || a.slot - c.slot).slice(0, 3);
      // The big one is too heavy to go far.
      else if (b.kind === 'giant') list = [...others].sort((a, c) => this.gap(a, p) - this.gap(c, p) || a.slot - c.slot).slice(0, 3);
      else {
        const spare = others.filter((q) => !busy.has(q.slot));
        if (spare.length && this.random() < 0.7) list = spare;
        // Two bombs like to meet half way.
        const rival = others.find((q) => busy.has(q.slot));
        if (rival && this.theme === 'twin' && this.random() < 0.34) return rival;
      }
      const back = others.find((q) => q.slot === b.from);
      if (back && this.phase === 'round' && this.random() < 0.3) return back;
      return this.pick(list);
    }
    gap(a, b) {
      return Math.hypot(a.x - b.x, a.y - b.y);
    }
    throwIt(b, p) {
      const to = b.next !== null && this.players[b.next].state === 'in' ? this.players[b.next] : this.choose(b, p);
      b.next = null;
      if (!to) return;
      p.passes++;
      this.passes++;
      const T = this.pace.flight * this.haste(b) * (this.phase === 'final' ? 1.15 : 0.72 + 0.4 * this.gap(p, to)),
        tricked = b.feint !== null;
      this.pose(p, 'throw', 0.26, Math.sign(to.x - p.x));
      this.fling(b, p, to, Math.max(0.15, T), 'throw');
      this.emit('pass', { id: p.id, to: to.id, tricked, giant: b.kind === 'giant' });
    }
    grab(b, p, tips = false) {
      b.at = 'hand';
      b.holder = p.slot;
      b.t = 0;
      b.T = Math.max(0.07, this.pace.hold * this.haste(b) * (0.62 + this.random() * 0.76));
      b.next = null;
      b.feint = null;
      b.bluff = this.living().length > 2 && b.kind === 'normal' && b.T > 0.3 && this.random() < 0.17;
      if (b.bluff) b.T = Math.max(b.T, 0.85);
      p.pose = '';
      p.poseT = 0;
      this.emit('catch', { id: p.id, tips, two: this.bombs.some((o) => o !== b && o.holder === p.slot) });
    }
    // What the receiver makes of it.
    land(b) {
      let p = this.players[b.to];
      const from = b.from === null ? null : this.players[b.from];
      if (p.state !== 'in') {
        // Whoever it was meant for has just been blown away.
        const rest = this.standing();
        if (!rest.length) return this.drop(b, p);
        p = rest.reduce((a, q) => (Math.hypot(q.x - b.x, q.y - b.y) < Math.hypot(a.x - b.x, a.y - b.y) ? q : a));
        b.to = p.slot;
      }
      const full = this.bombs.some((o) => o !== b && o.holder === p.slot),
        final = this.phase === 'final',
        u = final ? clamp(this.t / this.rally, 0, 1) : 0,
        r = this.random();
      const bat = b.way === 'launch' || !from || from.state !== 'in' ? 0 : b.kind === 'giant' ? 0.05 : final ? 0.14 + 0.4 * u : full ? 0.32 : 0.14,
        fumble = final ? 0.17 * (1 - u * 0.5) : !b.ready ? 0.52 : full ? 0.4 : 0.16,
        duck = final || b.way === 'launch' || this.standing().length < 4 ? 0 : 0.09;
      if (r < bat) {
        p.passes++;
        p.saves++;
        this.passes++;
        this.pose(p, 'bat', 0.3, Math.sign(from.x - p.x));
        this.emit('bat', { id: p.id, to: from.id });
        this.fling(b, p, from, Math.max(0.13, this.pace.flight * this.haste(b) * 0.72), 'bat');
        b.ready = this.random() < 0.6;
      } else if (r < bat + fumble) {
        b.at = 'juggle';
        b.holder = p.slot;
        b.t = 0;
        b.T = final ? mix(0.6, 0.22, u) : 0.5 + this.random() * 0.4;
        this.pose(p, 'juggle', b.T);
        this.emit('juggle', { id: p.id, full });
      } else if (r < bat + fumble + duck) {
        // Down it goes, and whoever stands behind has to deal with it.
        const list = this.standing().filter((q) => q !== p && q !== from),
          dx = p.x - b.sx,
          dy = p.y - b.sy,
          behind = list.sort((a, q) => (q.x - p.x) * dx + (q.y - p.y) * dy - ((a.x - p.x) * dx + (a.y - p.y) * dy) || a.slot - q.slot)[0];
        this.pose(p, 'duck', 0.5);
        p.saves++;
        this.emit('duck', { id: p.id, to: behind.id });
        this.fling(b, p, behind, 0.34, 'over');
        b.ready = this.random() < 0.4;
      } else this.grab(b, p);
    }
    drop(b, p) {
      b.at = 'floor';
      b.holder = null;
      b.t = 0;
      b.T = 0.42 + this.random() * 0.3;
      const a = this.random() * 2 * Math.PI,
        r = Math.hypot(b.x, b.y) || 1;
      b.sx = b.x;
      b.sy = b.y;
      b.rx = 0.26 * Math.cos(a) - (b.x / r) * 0.12;
      b.ry = 0.26 * Math.sin(a) - (b.y / r) * 0.12;
      if (p) this.emit('drop', { id: p.id });
    }

    fuse(b) {
      if (!b.lit) {
        if ((b.dark -= DT) <= 0) {
          b.lit = true;
          // Not much is left, and nobody is ready for it.
          b.fuse = this.phase === 'final' ? this.rally - this.t : 1.1 + this.random() * 1.5;
          b.warn = b.fuse;
          b.t = 0;
          b.T = 0.24 + this.random() * 0.2;
          for (const p of this.standing()) if (p.pose !== 'juggle' && (p.pose === 'relief' || p.pose === 'stare')) this.pose(p, 'gasp', 0.4);
          this.emit('relight', { id: b.holder === null ? -1 : this.players[b.holder].id });
        }
        return;
      }
      b.fuse -= DT;
      b.hot = b.fuse < b.warn;
      if (b.dudAt && b.fuse < b.dudAt && b.at === 'hand') {
        b.dudAt = 0;
        b.lit = b.hot = false;
        b.dark = 1.5 + this.random() * 0.9;
        this.emit('dud', { id: this.players[b.holder].id });
        const p = this.players[b.holder];
        for (const q of this.standing())
          if (q === p || (!this.bombs.some((o) => !o.done && (o.holder === q.slot || o.to === q.slot) && o !== b) && (this.living().length < 11 || this.gap(p, q) < 0.6)))
            this.pose(q, q === p ? 'stare' : 'relief', b.dark + 0.05, Math.sign(p.x - q.x) || 1);
      }
    }
    carry(b) {
      b.t += DT;
      const u = Math.min(1, b.t / b.T);
      if (b.at === 'air') {
        const to = this.players[b.to];
        if (b.shield && u > 0.25) {
          b.shield = false;
          // Somebody else will do. Pull the neighbour in front.
          const near = this.standing()
            .filter((q) => q !== to && q.slot !== b.from && this.gap(q, to) < 0.95)
            .sort((a, q) => this.gap(a, to) - this.gap(q, to) || a.slot - q.slot)[0];
          if (near && to.state === 'in') {
            const dx = b.sx - to.x,
              dy = b.sy - to.y,
              d = Math.hypot(dx, dy) || 1;
            near.gx = to.x + (dx / d) * 0.14;
            near.gy = to.y + (dy / d) * 0.1 + 0.05;
            to.gx = to.x - (dx / d) * 0.12;
            to.gy = to.y - (dy / d) * 0.1 - 0.05;
            near.go = to.go = 0.8;
            this.pose(near, 'pulled', 0.55, Math.sign(dx) || 1);
            this.pose(to, 'hide', 0.8, Math.sign(near.x - to.x) || 1);
            to.saves++;
            b.to = near.slot;
            b.ready = this.random() < 0.55;
            b.T += 0.12;
            this.emit('shield', { id: to.id, on: near.id });
          }
        }
        const q = this.players[b.to];
        b.x = mix(b.sx, q.x, u);
        b.y = mix(b.sy, q.y, u);
        if (u >= 1) this.land(b);
        return;
      }
      if (b.at === 'floor') {
        b.x = b.sx + b.rx * (1 - (1 - u) * (1 - u));
        b.y = b.sy + b.ry * (1 - (1 - u) * (1 - u));
        const r = Math.hypot(b.x, b.y);
        if (r > 0.9) {
          b.x *= 0.9 / r;
          b.y *= 0.9 / r;
        }
        if (u < 1) return;
        const p = this.nearest(b)[0];
        if (!p) return;
        const to = this.choose(b, p);
        if (!to) return;
        this.passes++;
        p.passes++;
        this.pose(p, 'kick', 0.36, Math.sign(to.x - p.x));
        this.emit('kick', { id: p.id, to: to.id });
        this.fling(b, p, to, this.pace.flight * 0.95, 'kick');
        b.ready = this.random() < 0.55;
        return;
      }
      const p = this.players[b.holder];
      b.x = p.x;
      b.y = p.y;
      if (p.state !== 'in') return this.drop(b, p);
      if (b.at === 'juggle') {
        if (u < 1) return;
        if (this.phase !== 'final' && this.random() < 0.34) {
          this.pose(p, 'gasp', 0.5);
          return this.drop(b, p);
        }
        p.saves++;
        this.grab(b, p, true);
        b.T *= 0.7;
        return;
      }
      if (!b.lit) return;
      const left = b.T - b.t;
      if (b.bluff && left < 0.62) {
        b.bluff = false;
        const fool = this.choose(b, p);
        if (fool) {
          b.feint = fool.slot;
          this.pose(p, 'fake', 0.3, Math.sign(fool.x - p.x));
          this.pose(fool, 'flinch', 0.5, Math.sign(p.x - fool.x));
          fool.go = 0.4;
          const d = Math.hypot(fool.x - p.x, fool.y - p.y) || 1;
          fool.gx = fool.x + ((fool.x - p.x) / d) * 0.16;
          fool.gy = fool.y + ((fool.y - p.y) / d) * 0.12;
          this.emit('feint', { id: p.id, on: fool.id });
        }
      }
      if (left < 0.2 && b.next === null) {
        let to = this.choose(b, p);
        // Never the one who was just fooled.
        for (let i = 0; i < 6 && to && to.slot === b.feint; i++) to = this.choose(b, p);
        if (to) {
          b.next = to.slot;
          this.pose(p, 'wind', 0.22, Math.sign(to.x - p.x));
        }
      }
      if (left <= 0) this.throwIt(b, p);
    }

    // ------------------------------------------------------------ blast
    nearest(b) {
      const d = (p) => (p.slot === b.holder ? -1 : Math.hypot(p.x - b.x, p.y - b.y));
      return this.standing().sort((a, q) => d(a) - d(q) || a.slot - q.slot);
    }
    out(p) {
      p.rank = this.living().length;
      p.state = 'lost';
      p.outAt = this.time;
      this.gone.push(p);
    }
    explode(b) {
      b.done = true;
      const order = this.nearest(b),
        crowd = Math.sqrt(10 / Math.max(10, this.living().length)),
        R = (b.kind === 'giant' ? 0.98 : 0.56) * crowd,
        hand = b.at === 'hand' || b.at === 'juggle';
      this.emit('blast', { n: b.n, x: b.x, y: b.y, giant: b.kind === 'giant', mid: b.at === 'air', id: order[0] ? order[0].id : -1, hand });
      const seen = [],
        crew = this.living().length,
        late = this.time - this.pace.main,
        // Crowds go down in groups, faster when time is running out.
        sweep = late > -2 && crew - this.floor > 3 ? 5 : crew > 14 ? (late > -5 ? 3 : 2) : 1;
      order.forEach((p, i) => {
        const d = Math.hypot(p.x - b.x, p.y - b.y);
        if (i && d > R) return;
        const spare = this.living().length - this.floor,
          // The first bomb is a warning; late in the match luck runs out.
          lucky = this.round === 1 || (!p.singed && this.time < this.pace.main * 0.62 && this.random() < 0.34);
        let a = Math.atan2(p.y - b.y, p.x - b.x);
        if (d < 0.05) a = Math.atan2(p.y, p.x) + (this.random() - 0.5) * 0.7;
        if (i === 0 || (this.n > 14 && i < sweep) || p.singed) {
          const dead = spare > 0 && !lucky;
          if (dead) this.out(p);
          this.blow(p, a, dead);
          seen.push([p, dead ? 'out' : 'rim']);
        } else {
          p.singed = true;
          const k = 1.5 * (1 - d / R) + 0.5;
          p.vx += Math.cos(a) * k * 1.5;
          p.vy += Math.sin(a) * k * 1.5;
          this.pose(p, 'dizzy', 0.95);
          seen.push([p, 'singe']);
        }
      });
      for (const [p, what] of seen) this.emit(what, { id: p.id, rank: p.rank });
      for (const p of this.standing()) if (p.poseT <= 0) this.pose(p, 'gasp', 0.45, Math.sign(b.x - p.x) || 1);
    }
    // Over the edge. The lucky ones get their fingers on the rim.
    blow(p, a, dead) {
      p.state = dead ? 'lost' : 'fly';
      p.t = 0;
      p.T = dead ? 1.15 : 0.62;
      p.from = { x: p.x, y: p.y };
      // Head for the rim along the blast.
      const cx = Math.cos(a),
        cy = Math.sin(a),
        dot = p.x * cx + p.y * cy,
        r = dead ? 1.2 : 1.05,
        k = -dot + Math.sqrt(Math.max(0.01, dot * dot + r * r - p.x * p.x - p.y * p.y));
      p.to = { x: p.x + cx * k, y: p.y + cy * k };
      p.vx = p.vy = 0;
      p.go = 0;
      p.pose = '';
      p.poseT = 0;
    }

    // ------------------------------------------------------------ people
    move() {
      const live = this.bombs.filter((b) => !b.done);
      for (const p of this.players) {
        if (p.poseT > 0 && (p.poseT -= DT) <= 0) p.pose = '';
        if (p.state === 'out') continue;
        p.t += DT;
        if (p.state === 'fly' || p.state === 'lost') {
          if (!p.to) continue;
          const u = Math.min(1, p.t / p.T);
          p.x = mix(p.from.x, p.to.x, u);
          p.y = mix(p.from.y, p.to.y, u);
          if (u < 1) continue;
          p.t = 0;
          if (p.state === 'lost') {
            p.state = 'out';
            this.emit('splash', { id: p.id, x: p.x, y: p.y });
          } else {
            p.state = 'rim';
            p.T = 0.95 + this.random() * 0.6;
            this.emit('cling', { id: p.id });
          }
          continue;
        }
        if (p.state === 'rim') {
          if (p.t < p.T) continue;
          p.state = 'climb';
          p.t = 0;
          p.T = 0.42;
          p.from = { x: p.x, y: p.y };
          p.to = { x: p.x * 0.8, y: p.y * 0.8 };
          continue;
        }
        if (p.state === 'climb') {
          const u = Math.min(1, p.t / p.T);
          p.x = mix(p.from.x, p.to.x, u);
          p.y = mix(p.from.y, p.to.y, u);
          if (u >= 1) {
            p.state = 'in';
            p.singed = true;
            p.saves++;
            this.emit('back', { id: p.id });
          }
          continue;
        }
        let tx = p.hx,
          ty = p.hy,
          fast = 3.2;
        if (p.go > 0) {
          p.go -= DT;
          tx = p.gx;
          ty = p.gy;
          fast = 9;
        } else if (this.phase === 'round')
          for (const b of live) {
            if (b.holder === p.slot || b.to === p.slot) continue;
            const dx = tx - b.x,
              dy = ty - b.y,
              d = Math.hypot(dx, dy) || 1,
              R = b.kind === 'giant' ? 1.1 : 0.62;
            // Curious while it is dark, on their toes while it glows.
            if (!b.lit) {
              if (d < 1.5) {
                tx -= (dx / d) * 0.2 * Math.min(1, d);
                ty -= (dy / d) * 0.2 * Math.min(1, d);
              }
            } else if (d < R) {
              const k = (b.hot ? 0.3 : 0.12) * (1 - d / R) * (b.kind === 'giant' ? 1.6 : 1);
              tx += (dx / d) * k;
              ty += (dy / d) * k;
            }
          }
        const r = Math.hypot(tx, ty);
        if (r > 0.97) {
          tx *= 0.97 / r;
          ty *= 0.97 / r;
        }
        p.vx *= 1 - 4.5 * DT;
        p.vy *= 1 - 4.5 * DT;
        p.x += (tx - p.x) * Math.min(1, fast * DT) + p.vx * DT;
        p.y += (ty - p.y) * Math.min(1, fast * DT) + p.vy * DT;
        const q = Math.hypot(p.x, p.y);
        if (q > 0.98) {
          p.x *= 0.98 / q;
          p.y *= 0.98 / q;
        }
      }
    }
    // Two bombs that meet in the air change plans.
    clash() {
      const air = this.bombs.filter((b) => !b.done && b.at === 'air' && b.way !== 'launch' && !b.met && b.t > 0.06);
      for (let i = 0; i < air.length; i++)
        for (let j = i + 1; j < air.length; j++) {
          const a = air[i],
            b = air[j];
          if (Math.hypot(a.x - b.x, a.y - b.y) > 0.11) continue;
          a.met = b.met = true;
          const list = this.standing();
          this.emit('clash', { x: a.x, y: a.y });
          for (const o of [a, b]) {
            const to = this.pick(list),
              from = o.from === null ? null : this.players[o.from];
            o.sx = o.x;
            o.sy = o.y;
            o.to = to.slot;
            o.t = 0;
            o.T = 0.46;
            o.ready = false;
            o.shield = false;
            o.way = 'deflect';
            if (from) o.from = from.slot;
            this.pose(to, 'gasp', 0.5);
          }
        }
    }

    // ------------------------------------------------------------ finale
    // u runs from 0 to 1 as the rally heats up; the duel gets closer with it.
    spots(u) {
      const list = this.duel,
        n = list.length,
        gap = n === 2 ? mix(1.16, 0.42, u) : mix(1.62, 1.3, u) / (n - 1);
      list.forEach((p, i) => {
        p.hx = (i - (n - 1) / 2) * gap;
      });
    }
    stage() {
      this.phase = 'shutter';
      this.t = 0;
      this.bombs = [];
      this.duel = this.living();
      for (const p of this.duel) {
        p.pose = '';
        p.poseT = p.go = p.vx = p.vy = 0;
      }
      this.emit('shutter', { ids: this.duel.map((p) => p.id) });
    }
    serve() {
      this.phase = 'final';
      this.t = 0;
      // Late matches get a shorter last fuse.
      this.rally = this.pace.rally * (0.86 + this.random() * 0.28) * (this.time > this.pace.main + 8 ? 0.56 : this.time > this.pace.main + 5 ? 0.76 : 1);
      const b = this.make('last', this.rally);
      b.warn = this.rally * (0.3 + this.random() * 0.3);
      if (this.random() < 0.7) b.dudAt = this.rally * (0.4 + this.random() * 0.2);
      this.fling(b, null, this.pick(this.duel), 0.6, 'launch');
      this.emit('serve', { id: this.players[b.to].id });
    }
    duelMove() {
      for (const p of this.duel) {
        if (p.poseT > 0 && (p.poseT -= DT) <= 0) p.pose = '';
        p.t += DT;
        if (p.state === 'in') {
          const go = p.go > 0;
          if (go) p.go -= DT;
          p.x += (p.hx - p.x) * Math.min(1, 5 * DT);
        } else if (p.state === 'fly') {
          const u = Math.min(1, p.t / p.T);
          p.x = mix(p.from.x, p.to.x, u);
          if (u >= 1) {
            p.state = 'hang';
            p.t = 0;
            this.emit('hang', { id: p.id });
          }
        }
      }
    }
    // Everybody next to it is swept off the girder and ends up hanging by the hands.
    burst(b) {
      b.done = true;
      const order = this.nearest(b),
        pair = order.slice(0, 2),
        side = pair[0].x <= pair[1].x ? [-1, 1] : [1, -1],
        middle = clamp((pair[0].x + pair[1].x) / 2, -0.55, 0.55);
      this.emit('blast', { n: b.n, x: b.x, y: 0, last: true, giant: true, mid: b.at === 'air', id: pair[0].id, on: pair[1].id, hand: b.at !== 'air' });
      this.phase = 'hang';
      this.t = 0;
      this.pair = pair;
      this.blastX = b.x;
      pair.forEach((p, i) => {
        p.state = 'fly';
        p.t = 0;
        p.T = 0.5;
        p.from = { x: p.x };
        p.to = { x: middle + side[i] * 0.3 };
        p.hands = 2;
        p.singed = true;
        p.pose = '';
        p.poseT = 0;
      });
      for (const p of order.slice(2)) {
        p.singed = true;
        this.pose(p, 'dizzy', 1.4);
      }
      this.beat = 1.05;
      this.beats = 0;
      this.slip = null;
    }
    // Hand by hand: whoever was nearer to the blast is a little weaker.
    struggle() {
      if (this.slip) {
        if (this.t - this.slip.t < 0.42) return;
        const p = this.slip.p;
        this.out(p);
        p.t = 0;
        p.to = null;
        p.state = 'lost';
        this.emit('fall', { id: p.id, rank: p.rank });
        const saved = this.pair.find((q) => q !== p);
        saved.state = 'up';
        saved.t = 0;
        this.phase = 'win';
        this.t = 0;
        this.decided = this.time;
        this.crowns = this.living();
        for (const q of this.crowns) q.rank = 1;
        return;
      }
      if (this.t < this.beat) return;
      this.beats++;
      this.beat = this.t + 0.4 + this.random() * 0.26;
      const [a, b] = this.pair,
        tired = a.hands + b.hands === 2;
      if (tired && this.beats > 4 && (this.beats > 8 || this.random() < 0.6)) {
        // Both by one hand, both sliding. One of them lets go.
        this.slip = { t: this.t, p: this.random() < 0.54 ? a : b };
        this.emit('edge', { id: a.id, on: b.id });
        return;
      }
      const list = tired ? [a, b] : [a, b].filter((p) => p.hands === 2 || this.random() < 0.35),
        p = this.pick(list.length ? list : [a, b]);
      if (p.hands === 2) {
        p.hands = 1;
        this.pose(p, 'slip', 0.35);
        this.emit('slip', { id: p.id });
      } else {
        p.hands = 2;
        this.pose(p, 'pull', 0.35);
        this.emit('regrip', { id: p.id });
      }
    }

    tempo() {
      if (this.phase === 'final') {
        const b = this.bombs[0];
        return b && b.lit && b.fuse < 0.5 ? mix(0.2, 0.42, clamp(b.fuse / 0.5, 0, 1)) : 1;
      }
      if (this.phase === 'hang') return this.t < 0.34 ? 0.3 : this.slip ? 0.27 : 1;
      if (this.phase === 'win') return this.t < 0.22 ? 0.32 : 1;
      if (this.phase === 'round' && this.hush > 0) return 0.38;
      return 1;
    }
    step() {
      if (this.phase === 'done') return;
      this.time += DT;
      this.t += DT;
      if (this.hush > 0) this.hush -= DT;
      switch (this.phase) {
        case 'ready':
          if (this.time >= 0) {
            this.emit('go');
            this.deal();
          }
          break;
        case 'round': {
          for (const b of this.bombs) {
            if (b.done) continue;
            this.fuse(b);
            if (b.lit && b.fuse <= 0) {
              this.explode(b);
              if (this.n < 13 || b.kind === 'giant') this.hush = 0.12;
            } else this.carry(b);
          }
          this.clash();
          this.move();
          // Failsafe: a round never outstays its welcome.
          if (this.t > 14) for (const b of this.bombs) if (!b.done) this.explode(b);
          if (this.bombs.every((b) => b.done)) {
            this.phase = 'rest';
            this.t = 0;
          }
          break;
        }
        case 'rest':
          this.move();
          if (this.t > 0.5 && !this.moved && this.players.every((p) => p.state !== 'fly' && p.state !== 'lost')) {
            this.moved = true;
            this.homes();
          }
          if (this.t > (this.n > 14 ? 0.95 : 1.25) && this.moved && this.players.every((p) => p.state === 'in' || p.state === 'out')) {
            this.moved = false;
            if (this.living().length <= this.floor) this.stage();
            else this.deal();
          }
          break;
        case 'shutter':
          if (this.t > 0.7 && !this.set) {
            this.set = true;
            for (const p of this.duel) p.y = 0;
            this.spots(0);
            for (const p of this.duel) p.x = p.hx;
            this.emit('girder');
          }
          if (this.t > SHUTTER) this.serve();
          break;
        case 'final': {
          const b = this.bombs[0];
          this.fuse(b);
          if (!b.lit) this.t -= DT;
          const u = clamp(this.t / this.rally, 0, 1);
          this.spots(b.lit ? u : Math.min(1, u + 0.3));
          this.duelMove();
          if (b.lit && b.fuse <= 0) this.burst(b);
          else this.carry(b);
          break;
        }
        case 'hang':
          this.duelMove();
          this.struggle();
          break;
        case 'win':
          this.duelMove();
          if (!this.sunk && this.t > 0.66) {
            this.sunk = true;
            this.emit('sink', { id: this.gone.at(-1).id });
          }
          if (!this.crowned && this.t > 0.95) {
            this.crowned = true;
            this.emit('win', { ids: this.crowns.map((p) => p.id) });
          }
          if (this.t > WIN) {
            this.phase = 'done';
            this.result = [...this.crowns, ...[...this.gone].reverse()];
            this.emit('done');
          }
      }
      this.slow = this.tempo();
    }
  }
  return { Match, stream, seating, speeds, DT, READY, SHUTTER, WIN };
})();
if (typeof module !== 'undefined') module.exports = Relay;
