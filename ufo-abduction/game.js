(() => {
  'use strict';
  const VERSION = '2.0.0',
    MAX = 100,
    NAME_MAX = 30,
    PREFIX = 'playpick-ufo-',
    W = 1200,
    H = 800,
    TAU = Math.PI * 2,
    DT = 1 / 60,
    QA = new URLSearchParams(location.search).has('qa'),
    RATE = QA ? 40 : 1,
    MAX_STEPS = QA ? 420 : 8,
    SPEEDS = {
      fast: { first: 1.7, interval: 0.78, lock: 0.42 },
      normal: { first: 2.2, interval: 1.05, lock: 0.58 },
      slow: { first: 2.8, interval: 1.36, lock: 0.76 },
    },
    COLORS = [
      '#25e7f3',
      '#ffd13e',
      '#6de457',
      '#a268ff',
      '#ff5fa7',
      '#4f92ff',
      '#ff9239',
      '#45d9bf',
      '#db6bff',
      '#ff6a58',
    ];
  const seed = new SeededDraw('ufo-' + VERSION);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const by = (id) => document.getElementById(id),
    els = {
      participants: by('participants'),
      count: by('count'),
      winnerCount: by('winnerCount'),
      speed: by('speed'),
      start: by('start'),
      reset: by('reset'),
      sound: by('sound'),
      helpButton: by('helpButton'),
      ranking: by('ranking'),
      alivePill: by('alivePill'),
      copy: by('copy'),
      game: by('game'),
      scene: by('scene'),
      canvas: by('canvas'),
      title: by('title'),
      proof: by('proof'),
      time: by('time'),
      alive: by('alive'),
      mode: by('mode'),
      warning: by('warning'),
      callout: by('callout'),
      celebration: by('celebration'),
      result: by('result'),
      winners: by('winners'),
      resultTime: by('resultTime'),
      resultAbductions: by('resultAbductions'),
      resultGround: by('resultGround'),
      resultCopy: by('resultCopy'),
      resultClose: by('resultClose'),
      help: by('help'),
      helpClose: by('helpClose'),
      toast: by('toast'),
    };
  const state = {
    players: [],
    preview: [],
    fate: [],
    queue: [],
    winners: [],
    abducted: [],
    audit: [],
    particles: [],
    running: false,
    phase: 'READY',
    token: 0,
    frame: 0,
    last: 0,
    acc: 0,
    sim: 0,
    nextAbduct: 0,
    winnerCount: 1,
    speed: 'normal',
    physics: null,
    visual: Math.random,
    ufo: null,
    target: null,
    locked: false,
    abductionCount: 0,
    shake: 0,
    revealAt: 0,
    uiClock: 0,
    pending: new Map(),
    runResolve: null,
    inputTimer: 0,
    toastTimer: 0,
    background: null,
    sprites: new Map(),
    lastResult: '',
    celebrationFrame: 0,
    confetti: [],
  };
  const store = {
      get(k, f = '') {
        try {
          return localStorage.getItem(PREFIX + k) ?? f;
        } catch {
          return f;
        }
      },
      set(k, v) {
        try {
          localStorage.setItem(PREFIX + k, String(v));
        } catch {}
      },
    },
    sound = {
      enabled: store.get('sound', 'true') !== 'false',
      ctx: null,
      init() {
        if (!this.enabled) return;
        if (!this.ctx) {
          const A = window.AudioContext || window.webkitAudioContext;
          if (A) this.ctx = new A();
        }
        if (this.ctx?.state === 'suspended') this.ctx.resume();
      },
      tone(f, d = 0.08, t = 'sine', v = 0.035, delay = 0) {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;
        const at = this.ctx.currentTime + delay,
          o = this.ctx.createOscillator(),
          g = this.ctx.createGain();
        o.type = t;
        o.frequency.setValueAtTime(f, at);
        g.gain.setValueAtTime(v, at);
        g.gain.exponentialRampToValueAtTime(0.0001, at + d);
        o.connect(g).connect(this.ctx.destination);
        o.start(at);
        o.stop(at + d);
      },
      start() {
        [220, 360, 620].forEach((n, i) => this.tone(n, 0.2, 'sine', 0.035, i * 0.08));
      },
      lock() {
        this.tone(760, 0.08, 'square', 0.02);
      },
      beam() {
        this.tone(180, 0.35, 'sawtooth', 0.045);
        this.tone(780, 0.28, 'sine', 0.025);
      },
      win() {
        [523, 659, 784, 1047].forEach((n, i) => this.tone(n, 0.32, 'triangle', 0.045, i * 0.11));
      },
    };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    format = (s) => `${s.toFixed(3)}s`;
  function phase(v) {
    state.phase = v;
    els.mode.textContent = v;
  }
  function soundUi() {
    els.sound.textContent = sound.enabled ? '🔊' : '🔇';
    els.sound.setAttribute('aria-label', sound.enabled ? '소리 끄기' : '소리 켜기');
  }
  function toast(m) {
    clearTimeout(state.toastTimer);
    els.toast.textContent = m;
    els.toast.classList.add('show');
    state.toastTimer = setTimeout(() => els.toast.classList.remove('show'), 1800);
  }
  function parse(value = els.participants.value) {
    state.overflow = false;
    const names = [];
    for (const raw of value.split(/[\n,]/)) {
      const token = raw.trim();
      if (!token) continue;
      const match = token.match(/^(.*?)(?:\*(\d+))?$/),
        base = (match?.[1] || '').trim();
      if (!base) continue;
      const name = base.slice(0, NAME_MAX),
        requested = match?.[2] ? parseInt(match[2], 10) : 1,
        count = Math.max(1, requested);
      if (count > MAX - names.length) state.overflow = true;
      for (let i = 0; i < count && names.length < MAX; i++) names.push(name);
    }
    const labels = SeededDraw.labels(names);
    return names.map((name, id) => ({ id, name, label: labels[id] }));
  }
  function settings(players) {
    return [players.map((p) => p.label), els.winnerCount.value, els.speed.value];
  }
  function updateOptions(count) {
    const max = Math.max(1, Math.min(5, count - 1 || 1));
    [...els.winnerCount.options].forEach((o) => (o.disabled = +o.value > max));
    if (+els.winnerCount.value > max) els.winnerCount.value = String(max);
  }
  function save() {
    store.set('participants', els.participants.value);
    store.set('winners', els.winnerCount.value);
    store.set('speed', els.speed.value);
  }
  function restore() {
    const p = store.get('participants', null),
      w = store.get('winners'),
      s = store.get('speed');
    if (p !== null) els.participants.value = p;
    if (w) els.winnerCount.value = w;
    if (s && SPEEDS[s]) els.speed.value = s;
    if (p === null && !w) {
      try {
        const old = JSON.parse(localStorage.getItem('ufoAbduction') || '{}');
        if (typeof old.participants === 'string') els.participants.value = old.participants;
        if (old.winnerCount) els.winnerCount.value = old.winnerCount;
        if (old.ufoSpeed && SPEEDS[old.ufoSpeed]) els.speed.value = old.ufoSpeed;
      } catch {}
    }
  }
  function shuffle(items, random) {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  function delay(ms, token) {
    return new Promise((resolve) => {
      const timeout = setTimeout(
        () => {
          state.pending.delete(timeout);
          resolve(token === state.token);
        },
        Math.max(1, Math.round(ms * (QA ? 0.02 : 1))),
      );
      state.pending.set(timeout, resolve);
    });
  }
  function cancel() {
    state.token++;
    cancelAnimationFrame(state.frame);
    state.frame = 0;
    state.pending.forEach((resolve, t) => {
      clearTimeout(t);
      resolve(false);
    });
    state.pending.clear();
    if (state.runResolve) state.runResolve(false);
    state.runResolve = null;
  }
  function lockControls(v) {
    [els.participants, els.winnerCount, els.speed, els.start].forEach((e) => (e.disabled = v));
  }
  function sceneSize() {
    const rect = els.scene.parentElement.getBoundingClientRect();
    const w = Math.min(rect.width, (rect.height * W) / H, 1200),
      h = (w * H) / W;
    state.compact = w < 710;
    return { w: Math.floor(w), h: Math.floor(h) };
  }
  function resize() {
    const s = sceneSize(),
      dpr = Math.min(devicePixelRatio || 1, 2);
    els.scene.style.setProperty('--w', `${s.w}px`);
    els.scene.style.setProperty('--h', `${s.h}px`);
    els.canvas.width = Math.round(s.w * dpr);
    els.canvas.height = Math.round(s.h * dpr);
    draw();
  }
  // Render the distant sky, skyline and landing field once in world coordinates.
  function makeBackground() {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const x = c.getContext('2d');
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
    state.background = c;
  }
  function alienSprite(color) {
    if (state.sprites.has(color)) return state.sprites.get(color);
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d'),
      g = x.createRadialGradient(42, 34, 5, 64, 67, 55);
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
    state.sprites.set(color, c);
    return c;
  }
  function groundPositions(count, radius, random) {
    if (!count) return [];
    const cols = count <= 2 ? count : Math.min(16, Math.ceil(Math.sqrt(count * 2.4))),
      rows = Math.ceil(count / cols),
      slots = shuffle(
        Array.from({ length: count }, (_, i) => i),
        random,
      ),
      left = radius + 42,
      right = W - radius - 42,
      top = 480,
      bottom = H - radius - 45,
      cellW = (right - left) / cols,
      cellH = (bottom - top) / rows,
      jitterX = Math.max(0, Math.min(34, (cellW - radius * 2) * 0.28)),
      jitterY = Math.max(0, Math.min(12, (cellH - radius * 2) * 0.24));
    return slots.map((slot) => {
      const col = slot % cols,
        row = Math.floor(slot / cols);
      return {
        x: clamp(left + (col + 0.5) * cellW + (random() - 0.5) * jitterX, radius + 35, W - radius - 35),
        y: clamp(top + (row + 0.5) * cellH + (random() - 0.5) * jitterY, 485, H - radius - 45),
      };
    });
  }
  function actorRadius(n) {
    return clamp(39 - Math.sqrt(Math.max(1, n)) * 2.7, 12, 34);
  }
  function lobby(fresh = false) {
    if (state.running) return;
    const parsed = parse();
    updateOptions(parsed.length);
    seed.prepare(settings(parsed), fresh || seed.used);
    state.physics = seed.stream();
    state.players = [];
    state.audit = [];
    state.queue = [];
    state.fate = [];
    state.winners = [];
    state.preview = createPlayers(parsed);
    state.ufo = { x: W / 2, y: 165, vx: 0 };
    state.target = null;
    state.sim = 0;
    state.locked = false;
    state.lastResult = '';
    state.shake = 0;
    state.particles = [];
    state.abducted = [];
    state.abductionCount = 0;
    els.warning.classList.remove('show');
    els.time.textContent = '0.000';
    els.title.textContent = state.overflow ? '지구인은 최대 100명입니다' : '외계의 밤이 지구인을 기다립니다';
    els.proof.textContent = 'HASH ' + seed.hash;
    els.callout.classList.remove('hot');
    els.callout.textContent = '지구인을 확인한 뒤 침공을 시작해주세요';
    els.count.textContent = state.overflow ? '100명 초과' : parsed.length + ' / ' + MAX;
    els.alive.textContent = parsed.length;
    els.alivePill.textContent = 'READY ' + parsed.length;
    els.start.textContent = '🛸 침공 시작';
    phase('READY');
    renderRanking(state.preview);
    draw();
  }
  function createPlayers(parsed) {
    const n = parsed.length,
      r = actorRadius(n),
      positions = groundPositions(n, r, state.physics);
    return parsed.map((p, i) => ({
      ...p,
      ...positions[i],
      homeX: positions[i].x,
      homeY: positions[i].y,
      vx: (state.physics() - 0.5) * 45,
      vy: (state.physics() - 0.5) * 18,
      r,
      color: COLORS[i % COLORS.length],
      alive: true,
      wander: state.physics() * TAU,
      wanderAt: 0.3 + state.physics(),
      lift: 0,
      abductedAt: null,
    }));
  }
  function buildPlayers(parsed) {
    state.players = createPlayers(parsed);
    const n = parsed.length;
    const ids = shuffle(
      state.players.map((p) => p.id),
      state.physics,
    );
    state.fate = ids.map((id) => state.players[id]);
    const out = n - state.winnerCount;
    state.queue = state.fate.slice(0, out);
    state.winners = state.fate.slice(out).reverse();
    state.target = state.queue[0];
    state.ufo = { x: W / 2, y: 165, vx: 0 };
  }
  const alivePlayers = () => state.players.filter((p) => p.alive);
  function difficulty() {
    if (!state.players.length) return 0;
    return (
      clamp((state.sim - 7) / 28, 0, 1) * 0.62 + (1 - alivePlayers().length / state.players.length) * 0.94
    );
  }
  function lockLead() {
    return Math.max(0.35, (SPEEDS[state.speed].lock * 1.4) / (1 + difficulty() * 0.16));
  }
  function spawnBeam() {
    for (let i = 0; i < 28; i++)
      state.particles.push({
        x: state.ufo.x + (state.visual() - 0.5) * 110,
        y: state.ufo.y + 55 + state.visual() * 56,
        vy: -80 - state.visual() * 100,
        life: 0.35 + state.visual() * 0.45,
        max: 0.8,
        size: 2 + state.visual() * 4,
      });
  }
  function abduct() {
    const p = state.target;
    if (!p || !p.alive) return;
    p.alive = false;
    p.lift = 1;
    p.abductedAt = Number(state.sim.toFixed(6));
    state.abducted.push(p);
    state.abductionCount++;
    state.locked = false;
    spawnBeam();
    state.shake = reduced.matches ? 0 : 7;
    state.audit.push({
      abduction: state.abductionCount,
      targetId: p.id,
      label: p.label,
      timeMs: Math.round(state.sim * 1000),
      scheduledAt: Number(state.nextAbduct.toFixed(6)),
      lockMs: Math.round((state.sim - state.lockedAt) * 1000),
      groundAfter: alivePlayers().length,
      cause: 'tractor-beam',
    });
    sound.beam();
    els.title.textContent = `${p.label} 신호 소실 · UFO 탑승`;
    els.callout.textContent = `🛸 ${p.label} 납치 완료 · 지상 신호 소실`;
    els.callout.classList.add('hot');
    if (alivePlayers().length <= state.winnerCount) {
      state.target = null;
      phase('SUSPENSE');
      state.revealAt = state.sim + 1;
      els.title.textContent = '최종 지상 신호를 확인합니다…';
      els.callout.textContent = p.label + ' 탑승 완료 · 지상 신호 확인 중';
      els.warning.classList.remove('show');
    } else {
      state.target = state.queue[state.abducted.length];
      phase('SCAN');
      els.callout.classList.remove('hot');
      els.callout.textContent = `🔍 다음 스캔 대상 · ${state.target.label}`;
    }
    const ratio = alivePlayers().length / state.players.length,
      level = difficulty();
    const interval = (SPEEDS[state.speed].interval * (0.65 + 0.55 * ratio)) / (1 + level * 0.22);
    state.nextAbduct = state.sim + Math.max(lockLead() + 0.16, interval);
    updateUi();
    renderRanking();
  }
  function updateParticles(dt) {
    state.particles.forEach((p) => {
      p.life -= dt;
      p.y += p.vy * dt;
    });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.shake *= Math.pow(0.015, dt);
  }
  function update(dt, token) {
    if (token !== state.token) return;
    state.sim += dt;
    state.uiClock += dt;
    if (state.phase === 'SUSPENSE') {
      updateParticles(dt);
      if (state.sim + 0.000001 >= state.revealAt) finish();
      return;
    }
    const target = state.target,
      u = state.ufo,
      lockAt = state.nextAbduct - lockLead(),
      level = difficulty();
    if (!state.locked && state.sim + 0.000001 >= lockAt) {
      state.locked = true;
      state.lockedAt = state.sim;
      els.title.textContent = target.label + ' 추적 중';
      renderRanking();
      phase(level > 0.72 ? 'SURGE' : 'LOCK ON');
      els.callout.textContent = `⚠ 트랙터 빔 잠금 · ${target.label}`;
      els.callout.classList.add('hot');
      sound.lock();
    }
    if (target?.alive) {
      // Damped steering moves the ship without snapping to the new target.
      const dx = clamp(target.x, 154, W - 154) - u.x;
      const speed = clamp(dx * 4, -640, 640);
      u.vx += (speed - u.vx) * (1 - Math.exp(-dt * 7));
      u.x = clamp(u.x + u.vx * dt, 150, W - 150);
      if (state.locked)
        target.lift = clamp((state.sim - state.lockedAt) / (state.nextAbduct - state.lockedAt), 0, 1);
    }
    alivePlayers().forEach((p) => {
      if (p === target && state.locked) return;
      p.wanderAt -= dt;
      if (p.wanderAt <= 0) {
        p.wanderAt = 0.45 + state.physics() * 0.9;
        p.wander = state.physics() * TAU;
      }
      const push = p.x - u.x,
        fear = Math.abs(push) < 230 ? 1 - Math.abs(push) / 230 : 0;
      const spring = state.players.length > 24 ? 4 : 1.4;
      p.vx += (Math.sign(push || 1) * fear * 62 + Math.cos(p.wander) * 32 + (p.homeX - p.x) * spring) * dt;
      p.vy += (Math.sin(p.wander) * 16 + (p.homeY - p.y) * spring) * dt;
      const speed = Math.hypot(p.vx, p.vy),
        max = 95 + level * 25;
      if (speed > max) {
        p.vx = (p.vx / speed) * max;
        p.vy = (p.vy / speed) * max;
      }
      p.vx *= Math.pow(0.986, dt * 60);
      p.vy *= Math.pow(0.986, dt * 60);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.x = clamp(p.x, p.r + 35, W - p.r - 35);
      p.y = clamp(p.y, 485, H - p.r - 45);
    });
    updateParticles(dt);
    if (state.sim + 0.000001 >= state.nextAbduct) abduct();
    if (state.uiClock >= 0.12) {
      state.uiClock = 0;
      updateUi();
    }
  }
  function loop(ts, token) {
    if (!state.running || token !== state.token) return;
    if (!state.last) state.last = ts;
    const elapsed = Math.min((ts - state.last) / 1000, 0.1);
    state.last = ts;
    state.acc += elapsed * RATE;
    let steps = 0;
    while (state.acc >= DT && steps < MAX_STEPS && state.running) {
      update(DT, token);
      state.acc -= DT;
      steps++;
    }
    if (steps === MAX_STEPS) state.acc = Math.min(state.acc, DT);
    draw();
    if (state.running) state.frame = requestAnimationFrame((t) => loop(t, token));
  }
  function face(x, p, r) {
    x.fillStyle = '#07101f';
    const y = p.y - r * 0.08,
      g = r * 0.25,
      er = Math.max(3, r * 0.14);
    x.save();
    x.scale(1, 0.8);
    x.beginPath();
    x.ellipse(p.x - g, y / 0.8, er * 0.75, er * 1.25, -0.2, 0, TAU);
    x.ellipse(p.x + g, y / 0.8, er * 0.75, er * 1.25, 0.2, 0, TAU);
    x.fill();
    x.restore();
    x.strokeStyle = '#07101f';
    x.lineWidth = Math.max(1.5, r * 0.055);
    x.beginPath();
    x.arc(p.x, p.y + r * 0.18, r * 0.13, 0, Math.PI);
    x.stroke();
  }
  function drawPlayer(x, p, dense) {
    if (!p.alive) return;
    const lifting = p === state.target && state.locked;
    const t = lifting ? p.lift : 0;
    const travel = t * t * (3 - 2 * t);
    const u = state.ufo;
    const px = p.x + (u.x - p.x) * travel + Math.sin(t * TAU * 2) * 28 * Math.sin(t * Math.PI);
    const py = p.y + (u.y + 36 - p.y) * travel;
    const base = p.r * (1 + 0.18 * Math.sin(t * Math.PI)) * (1 - 0.69 * travel);
    const stride = state.running ? Math.sin(state.sim * 10 + p.id) : 0;
    const bob = (1 - travel) * Math.abs(stride) * base * 0.12;
    x.save();
    x.fillStyle = 'rgba(1,7,28,' + 0.46 * (1 - travel) + ')';
    x.beginPath();
    x.ellipse(p.x, p.y + p.r * 0.78, p.r, p.r * 0.3, 0, 0, TAU);
    x.fill();
    x.translate(px, py - bob);
    if (!reduced.matches) x.rotate(t * Math.PI * 2 + stride * 0.06);
    for (const dir of [-1, 1]) {
      x.fillStyle = p.color;
      x.beginPath();
      x.ellipse(dir * base * 0.53, base * (0.84 + stride * 0.14 * dir), base * 0.28, base * 0.19, 0, 0, TAU);
      x.fill();
      x.beginPath();
      x.ellipse(dir * base, base * (0.24 - t * 0.84), base * 0.24, base * 0.32, dir * 0.46, 0, TAU);
      x.fill();
    }
    x.drawImage(alienSprite(p.color), -base * 1.35, -base * 1.35, base * 2.7, base * 2.7);
    face(x, { x: 0, y: 0 }, base);
    if (lifting) {
      x.fillStyle = '#101127';
      x.beginPath();
      x.ellipse(0, base * 0.34, base * 0.17, base * 0.21, 0, 0, TAU);
      x.fill();
    }
    x.restore();
    if (dense && p !== state.target) return;
    const font = state.compact ? 36 : 23;
    const label = Array.from(p.label);
    const text = label.length > 9 ? label.slice(0, 5).join('') + '…' + label.slice(-3).join('') : p.label;
    x.save();
    x.font = '900 ' + font + 'px sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const tw = Math.min(300, x.measureText(text).width + 18);
    const tx = clamp(px, tw / 2 + 5, W - tw / 2 - 5),
      ty = Math.min(H - font / 2 - 7, py + base * 1.13 + font * 0.65);
    x.fillStyle = lifting ? '#ffcf56' : '#061628e8';
    x.beginPath();
    x.roundRect(tx - tw / 2, ty - font / 2 - 5, tw, font + 10, 10);
    x.fill();
    x.fillStyle = lifting ? '#091129' : '#fff';
    x.fillText(text, tx, ty, tw - 12);
    x.restore();
  }

  function drawBeam(x, u, target) {
    const t = state.sim;
    const top = u.y + 30,
      bottom = target.y + target.r,
      half = target.r + 51;
    const beam = x.createLinearGradient(0, top, 0, bottom);
    beam.addColorStop(0, '#ebffffd9');
    beam.addColorStop(0.46, '#55ffe383');
    beam.addColorStop(1, '#2dffff45');
    x.save();
    x.globalCompositeOperation = 'lighter';
    x.fillStyle = beam;
    x.strokeStyle = '#8efbe5';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(u.x - 35, top);
    x.lineTo(target.x - half, bottom);
    x.quadraticCurveTo(target.x, bottom + 32, target.x + half, bottom);
    x.lineTo(u.x + 35, top);
    x.closePath();
    x.fill();
    x.stroke();
    for (let i = 0; i < 5; i++) {
      const v = 1 - ((t * 1.7 + i / 5) % 1);
      x.globalAlpha = 0.26 + v * 0.4;
      x.beginPath();
      x.ellipse(
        u.x + (target.x - u.x) * v,
        top + (bottom - top) * v,
        35 + (half - 35) * v,
        9 + v * 10,
        0,
        0,
        TAU,
      );
      x.stroke();
    }
    x.globalAlpha = 1;
    x.lineWidth = 6;
    x.beginPath();
    x.ellipse(target.x, bottom, half, 23, 0, 0, TAU);
    x.stroke();
    x.restore();
  }
  function drawUfo(x, u) {
    const bob = Math.sin(state.sim * 2.7) * 5;
    x.save();
    x.translate(u.x, u.y + bob);
    x.rotate(reduced.matches ? 0 : clamp(u.vx * 0.00023, -0.14, 0.14));
    x.fillStyle = state.locked ? '#c1fff1' : '#5b8bde';
    x.shadowColor = '#00fff7';
    x.shadowBlur = state.locked ? 32 : 10;
    x.beginPath();
    x.ellipse(0, 42, 55, 17, 0, 0, TAU);
    x.fill();
    x.shadowColor = '#25e7f3';
    x.shadowBlur = 24;
    const dome = x.createRadialGradient(-28, -36, 5, 0, -18, 70);
    dome.addColorStop(0, 'rgba(255,255,255,.9)');
    dome.addColorStop(0.35, 'rgba(80,238,255,.62)');
    dome.addColorStop(1, 'rgba(79,73,203,.35)');
    x.fillStyle = dome;
    x.beginPath();
    x.arc(0, -10, 66, Math.PI, TAU);
    x.fill();
    x.shadowBlur = 0;
    const metal = x.createLinearGradient(0, -32, 0, 54);
    metal.addColorStop(0, '#9495ed');
    metal.addColorStop(0.38, '#383a91');
    metal.addColorStop(0.6, '#1a2057');
    metal.addColorStop(1, '#080b35');
    x.fillStyle = metal;
    x.beginPath();
    x.ellipse(0, 6, 130, 43, 0, 0, TAU);
    x.fill();
    const rim = x.createLinearGradient(-120, 0, 120, 0);
    rim.addColorStop(0, '#754eff');
    rim.addColorStop(0.5, '#2af0ef');
    rim.addColorStop(1, '#754eff');
    x.strokeStyle = rim;
    x.lineWidth = 9;
    x.beginPath();
    x.ellipse(0, 5, 124, 35, 0, 0, TAU);
    x.stroke();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + state.sim * (state.locked ? 3 : 1);
      x.fillStyle = i % 2 ? '#ffd45b' : '#25e7f3';
      x.beginPath();
      x.arc(Math.cos(a) * 92, 8 + Math.sin(a) * 23, 6, 0, TAU);
      x.fill();
    }
    x.fillStyle = '#7de46b';
    x.beginPath();
    x.arc(0, -24, 25, 0, TAU);
    x.fill();
    x.fillStyle = '#06111f';
    x.beginPath();
    const look = state.target ? clamp((state.target.x - u.x) * 0.025, -5, 5) : 0;
    x.ellipse(-9 + look, -27, 6, 10, 0, 0, TAU);
    x.ellipse(9 + look, -27, 6, 10, 0, 0, TAU);
    x.fill();
    x.restore();
  }
  function draw() {
    const c = els.canvas,
      x = c.getContext('2d');
    if (!c.width) return;
    const sx = state.shake ? (state.visual?.() - 0.5) * state.shake : 0,
      sy = state.shake ? (state.visual?.() - 0.5) * state.shake : 0;

    x.setTransform(c.width / W, 0, 0, c.height / H, (sx * c.width) / W, (sy * c.height) / H);
    x.clearRect(-20, -20, W + 40, H + 40);
    if (state.background) x.drawImage(state.background, 0, 0);
    const players = state.running || state.players.length ? state.players : state.preview,
      u = state.ufo;
    if (state.target?.alive && u) {
      if (state.locked) drawBeam(x, u, state.target);
      else {
        const p = state.target;
        x.save();
        x.strokeStyle = '#ffe77d';
        x.lineWidth = 5;
        x.setLineDash([17, 9]);
        x.lineDashOffset = -state.sim * 66;
        x.beginPath();
        x.arc(p.x, p.y, p.r + 20 + Math.sin(state.sim * 9) * 5, 0, TAU);
        x.stroke();
        x.restore();
      }
    }
    const alive = players.filter((p) => p.alive);
    const dense = alive.length > (state.compact ? 10 : 25);
    alive
      .sort((a, b) => a.y - b.y)
      .forEach((p) => {
        if (p !== state.target || !state.locked) drawPlayer(x, p, dense);
      });
    if (state.locked && state.target) drawPlayer(x, state.target, dense);
    state.particles.forEach((p) => {
      x.globalAlpha = p.life / p.max;
      x.fillStyle = '#8fffff';
      x.beginPath();
      x.arc(p.x, p.y, p.size, 0, TAU);
      x.fill();
    });
    x.globalAlpha = 1;
    if (u) drawUfo(x, u);
  }
  function renderRanking(players = state.players) {
    els.ranking.replaceChildren();
    if (!players.length) {
      const e = document.createElement('div');
      e.className = 'ranking-empty';
      e.textContent = '지구인을 입력하면 외계 행성 프리뷰가 표시됩니다.';
      els.ranking.appendChild(e);
      return;
    }
    const ordered =
        state.phase === 'COMPLETE'
          ? [...state.winners, ...state.abducted.slice().reverse()]
          : [...players].sort(
              (a, b) =>
                Number(b.alive) - Number(a.alive) || (a.alive ? a.id - b.id : b.abductedAt - a.abductedAt),
            ),
      f = document.createDocumentFragment();
    ordered.forEach((p, i) => {
      const item = document.createElement('div');
      item.className = `rank-item${p === state.target ? ' target' : ''}${p.alive === false ? ' out' : ''}`;
      const n = document.createElement('span');
      n.className = 'rank-num';
      n.textContent = i + 1;
      const icon = document.createElement('span');
      icon.textContent = p === state.target ? '🎯' : '👽';
      const name = document.createElement('span');
      name.className = 'rank-name';
      name.textContent = p.label;
      const status = document.createElement('span');
      status.className = `rank-status${p === state.target ? ' hot' : ''}`;
      status.textContent = !p.alive
        ? format(p.abductedAt)
        : p === state.target
          ? state.locked
            ? 'LOCK ON'
            : 'SCAN'
          : 'GROUND';
      item.append(n, icon, name, status);
      f.appendChild(item);
    });
    els.ranking.appendChild(f);
  }
  function updateUi() {
    const alive = alivePlayers().length;
    els.time.textContent = state.sim.toFixed(3);
    els.alive.textContent = alive;
    els.alivePill.textContent = `GROUND ${alive}`;
    els.proof.textContent = 'HASH ' + seed.hash + ' · BEAM ' + state.abductionCount;
    const hot = difficulty() >= 0.72 && state.running && state.phase !== 'SUSPENSE';
    els.warning.classList.toggle('show', hot);
    if (hot && !state.locked && state.phase !== 'SURGE') phase('SURGE');
  }
  function resultText() {
    return [
      '🛸 PLAYPICK UFO 나이트 인베이전 결과',
      ...state.winners.map((p, i) => `${i + 1}. ${p.label}`),
      '',
      `정밀 기록: ${format(state.sim)}`,
      `납치: ${state.abductionCount}명`,
      `지상 생존: ${state.winners.length}명`,
      ...state.abducted
        .slice()
        .reverse()
        .map((p, i) => `${state.winners.length + i + 1}. ${p.label} · ${format(p.abductedAt)}`),
      `HASH ${seed.hash} · v${VERSION}`,
    ].join('\n');
  }
  function renderResult() {
    by('resultProof').textContent = 'HASH ' + seed.hash;
    els.winners.replaceChildren();
    const medals = ['🥇', '🥈', '🥉', '🏅', '🏅'],
      f = document.createDocumentFragment();
    state.winners.forEach((p, i) => {
      const row = document.createElement('div');
      row.className = 'winner';
      const m = document.createElement('span');
      m.textContent = medals[i] || '🏅';
      const icon = document.createElement('span');
      icon.textContent = '👽';
      const name = document.createElement('span');
      name.textContent = p.label;
      const tag = document.createElement('span');
      tag.textContent = i ? 'GROUND' : 'LAST SIGNAL';
      row.append(m, icon, name, tag);
      f.appendChild(row);
    });
    els.winners.appendChild(f);
    els.resultTime.textContent = format(state.sim);
    els.resultAbductions.textContent = state.abductionCount;
    els.resultGround.textContent = state.winners.length;
  }
  function finish() {
    if (!state.running) return;
    state.running = false;
    cancelAnimationFrame(state.frame);
    state.frame = 0;
    lockControls(false);
    phase('COMPLETE');
    els.start.textContent = '🛸 다시 침공';
    els.title.textContent = '최종 지상 생존 신호가 확정되었습니다';
    els.callout.textContent = `${state.winners.map((p) => p.label).join(' · ')} 지상 생존`;
    els.callout.classList.remove('hot');
    els.warning.classList.remove('show');
    updateUi();
    renderRanking();
    state.lastResult = resultText();
    renderResult();
    if (!reduced.matches) startCelebration();
    document.querySelector('.panel').inert = els.game.inert = true;
    els.result.classList.add('show');
    els.result.querySelector('.result-card').scrollTop = 0;
    els.resultClose.focus({ preventScroll: true });
    sound.win();
    if (state.runResolve) state.runResolve(true);
    state.runResolve = null;
  }
  async function start(replay = false) {
    if (state.running) return false;
    clearTimeout(state.inputTimer);
    const parsed = parse();
    if (state.overflow) {
      lobby();
      toast('지구인은 최대 100명입니다.');
      return false;
    }
    updateOptions(parsed.length);
    els.count.textContent = parsed.length + ' / ' + MAX;
    const w = +els.winnerCount.value;
    if (parsed.length < 2) {
      lobby();
      toast('지구인을 2명 이상 입력해주세요.');
      return false;
    }
    if (w < 1 || w >= parsed.length) {
      toast('생존자 수는 참가자 수보다 적어야 합니다.');
      return false;
    }
    cancel();
    const token = state.token;
    state.running = true;
    state.players = [];
    state.fate = [];
    state.queue = [];
    state.winners = [];
    state.abducted = [];
    state.audit = [];
    state.particles = [];
    state.phase = 'PREPARING';
    state.sim = 0;
    els.time.textContent = '0.000';
    state.acc = 0;
    state.last = 0;
    state.winnerCount = w;
    state.speed = els.speed.value;
    state.physics = seed.start(settings(parsed), replay);
    state.abductionCount = 0;
    state.locked = false;
    state.shake = 0;
    state.revealAt = 0;
    state.uiClock = 0;
    state.lastResult = '';
    save();
    lockControls(true);
    closeResults();
    els.callout.classList.remove('hot');
    phase('PREPARING');
    sound.init();
    buildPlayers(parsed);
    state.nextAbduct = SPEEDS[state.speed].first;
    els.proof.textContent = 'HASH ' + seed.hash;
    els.title.textContent = `${parsed.length}개 지상 신호 · ${w}명 생존 미션`;
    els.callout.textContent = `🔍 첫 스캔 대상 · ${state.target.label}`;
    els.start.textContent = '침공 진행 중…';
    els.alive.textContent = parsed.length;
    els.alivePill.textContent = `GROUND ${parsed.length}`;
    renderRanking();
    draw();
    sound.start();
    phase('LOCKED');
    if (innerWidth <= 760)
      requestAnimationFrame(() =>
        els.game.scrollIntoView({
          behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth',
          block: 'start',
        }),
      );
    if (!(await delay(520, token)) || token !== state.token) return false;
    phase('SCAN');
    state.last = performance.now();
    return new Promise((resolve) => {
      state.runResolve = resolve;
      state.frame = requestAnimationFrame((ts) => loop(ts, token));
    });
  }
  function reset() {
    cancel();
    state.running = false;
    state.players = [];
    state.fate = [];
    state.queue = [];
    state.winners = [];
    state.abducted = [];
    state.audit = [];
    state.particles = [];
    state.sim = 0;
    state.abductionCount = 0;
    state.locked = false;
    state.lastResult = '';
    lockControls(false);
    closeResults();
    clearTimeout(state.inputTimer);
    lobby(true);
  }
  async function copy() {
    if (!state.lastResult) {
      toast('완료된 납치 결과가 없습니다.');
      return;
    }
    try {
      await navigator.clipboard.writeText(state.lastResult);
    } catch {
      const t = document.createElement('textarea');
      t.value = state.lastResult;
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    toast('결과를 복사했습니다.');
  }
  function resizeCelebration() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    els.celebration.width = Math.round(innerWidth * dpr);
    els.celebration.height = Math.round(innerHeight * dpr);
    els.celebration.style.width = `${innerWidth}px`;
    els.celebration.style.height = `${innerHeight}px`;
  }
  function startCelebration() {
    stopCelebration();
    resizeCelebration();
    els.celebration.style.display = 'block';
    const random = state.visual;
    state.confetti = Array.from({ length: 85 }, (_, i) => ({
      x: random() * innerWidth,
      y: -20 - random() * innerHeight * 0.5,
      vx: (random() - 0.5) * 70,
      vy: 80 + random() * 170,
      rot: random() * TAU,
      spin: (random() - 0.5) * 7,
      size: 5 + random() * 8,
      color: COLORS[i % COLORS.length],
    }));
    let last = performance.now();
    const started = last;
    const frame = (ts) => {
      if (ts - started > 4300) {
        stopCelebration();
        return;
      }
      const dt = Math.min((ts - last) / 1000, 0.05);
      last = ts;
      const x = els.celebration.getContext('2d'),
        dpr = Math.min(devicePixelRatio || 1, 2);
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, innerWidth, innerHeight);
      state.confetti.forEach((p) => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 80 * dt;
        p.rot += p.spin * dt;
        if (p.y > innerHeight + 25) p.y = -20;
        x.save();
        x.translate(p.x, p.y);
        x.rotate(p.rot);
        x.fillStyle = p.color;
        x.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        x.restore();
      });
      state.celebrationFrame = requestAnimationFrame(frame);
    };
    state.celebrationFrame = requestAnimationFrame(frame);
  }
  function stopCelebration() {
    cancelAnimationFrame(state.celebrationFrame);
    state.celebrationFrame = 0;
    state.confetti = [];
    els.celebration.style.display = 'none';
    els.celebration.getContext('2d').clearRect(0, 0, els.celebration.width, els.celebration.height);
  }
  els.participants.addEventListener('input', () => {
    store.set('participants', els.participants.value);
    clearTimeout(state.inputTimer);
    state.inputTimer = setTimeout(lobby, 150);
  });
  [els.winnerCount, els.speed].forEach((el) =>
    el.addEventListener('change', () => {
      lobby();
      save();
    }),
  );
  els.start.addEventListener('click', () => start());
  by('replay').onclick = () => start(true);
  els.reset.addEventListener('click', reset);
  els.sound.addEventListener('click', () => {
    sound.enabled = !sound.enabled;
    store.set('sound', sound.enabled);
    soundUi();
    if (sound.enabled) {
      sound.init();
      sound.tone(640, 0.1);
    }
  });
  els.copy.addEventListener('click', copy);
  els.resultCopy.addEventListener('click', copy);
  function closeResults() {
    document.querySelector('.panel').inert = els.game.inert = false;
    els.result.classList.remove('show');
    stopCelebration();
  }
  els.resultClose.onclick = closeResults;
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && els.result.classList.contains('show')) closeResults();
  });
  els.helpButton.addEventListener('click', () => els.help.showModal());
  els.helpClose.addEventListener('click', () => els.help.close());
  els.help.addEventListener('click', (e) => {
    if (e.target === els.help) els.help.close();
  });
  let resizeTimer = 0;
  addEventListener(
    'resize',
    () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resize();
        if (els.celebration.style.display === 'block') resizeCelebration();
      }, 90);
    },
    { passive: true },
  );
  if ('ResizeObserver' in window) {
    const o = new ResizeObserver(() => {
      if (!state.running) resize();
    });
    o.observe(els.game);
  }
  if (QA)
    window.__UFO_QA__ = {
      start,
      reset,
      snapshot: () => ({
        hash: seed.hash,
        running: state.running,
        phase: state.phase,
        simTime: state.sim,
        players: state.players.map((p) => ({
          id: p.id,
          label: p.label,
          alive: p.alive,
          lift: p.lift,
          abductedAt: p.abductedAt,
        })),
        winners: state.winners.map((p) => ({ id: p.id, label: p.label })),
        fate: state.fate.map((p) => p.id),
        abducted: state.abducted.map((p) => p.id),
        audit: structuredClone(state.audit),
        abductionCount: state.abductionCount,
        targetId: state.target?.id ?? null,
        locked: state.locked,
        pendingTimers: state.pending.size,
        animationActive: Boolean(state.frame),
        resultOpen: els.result.classList.contains('show'),
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }),
    };
  restore();
  soundUi();
  makeBackground();
  resize();
  lobby();
})();
