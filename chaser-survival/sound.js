const ChaseAudio = (() => {
  let ctx,
    bus,
    tune,
    noise,
    enabled = false,
    last = -1;
  function enable(on) {
    enabled = on;
    if (!ctx && on && window.AudioContext) {
      ctx = new AudioContext();
      bus = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 6;
      comp.attack.value = 0.002;
      bus.connect(comp).connect(ctx.destination);
      tune = ctx.createGain();
      tune.gain.value = 0.5;
      tune.connect(bus);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (!ctx) return;
    if (on) ctx.resume();
    bus.gain.setTargetAtTime(on ? 0.66 : 0, ctx.currentTime, 0.006);
  }
  function voice(freq, end, volume, seconds, pan, delay = 0, attack = 0.002, filtered = false, type, out = bus) {
    const at = ctx.currentTime + delay;
    const source = filtered ? ctx.createBufferSource() : ctx.createOscillator();
    let node = source;
    if (filtered) {
      source.buffer = noise;
      node = ctx.createBiquadFilter();
      node.type = 'bandpass';
      node.Q.value = 0.78;
      source.connect(node);
    } else if (type) source.type = type;
    node.frequency.setValueAtTime(freq, at);
    node.frequency.exponentialRampToValueAtTime(end, at + seconds * 0.66);
    const gain = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    stereo.pan.value = pan;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    node.connect(gain).connect(stereo).connect(out);
    source.start(at);
    source.stop(at + seconds);
  }

  function cue(win = false) {
    if (!ctx || !enabled) return;
    (win ? [523, 659, 784, 1047] : [392, 784]).forEach((f, i) => {
      voice(f, f, 0.18, 0.36, 0, 0.105 * i);
      voice(f * 2, f * 2, 0.06, 0.29, 0, 0.105 * i);
    });
  }
  function play({ kind, p, heavy, long }) {
    if (!ctx || !enabled) return;
    const pan = Math.max(-1, Math.min(1, (p.x - 600) / 760)) || 0;
    if (kind === 'windup') return long ? voice(70, 210, 0.2, 0.9, pan, 0, 0.3) : undefined;
    const extra = extras[kind];
    if (extra) return extra(pan);
    if (kind === 'charge') return voice(420, 890, 0.12, 0.23, pan);
    if (kind === 'swing') return voice(540, 2400, 0.14, 0.18, pan, 0, 0.045, true);
    if (kind === 'slam') {
      voice(145, 32, 0.62, 0.55, pan);
      voice(370, 51, 0.56, 0.76, pan, 0, 0.008, true);
      return;
    }
    if (kind === 'rush') return voice(120, 640, 0.23, 0.55, 0);
    if (kind === 'dash') return voice(560, 2700, 0.14, 0.24, pan, 0, 0.05, true);
    if (kind === 'miss') return voice(1080, 2040, 0.095, 0.16, pan);
    if (ctx.currentTime - last < 0.04) return;
    last = ctx.currentTime;
    const ko = kind === 'ko';
    voice(heavy ? 158 : 220, ko ? 31 : 60, 0.51, ko ? 0.43 : 0.21, pan);
    voice(3800, 750, 0.51, 0.088, pan, 0, 0.001, true);
    voice(510, 105, 0.62, 0.25, pan, 0.005, 0.008, true);
    if (ko) voice(680, 150, 0.21, 0.67, pan, 0.03, 0.095, true);
  }
  // One small sound per event, all made from the same two ingredients.
  const chirp = (list, volume, pan, gap = 0.07, type) =>
    list.forEach((f, i) => voice(f, f * 1.01, volume, 0.16, pan, i * gap, 0.003, false, type));
  const boom = (pan, v = 0.5) => {
    voice(120, 30, v, 0.6, pan);
    voice(500, 60, v * 0.8, 0.5, pan, 0, 0.004, true);
  };
  const extras = {
    shove: (pan) => {
      voice(900, 260, 0.3, 0.16, pan, 0, 0.002, true);
      voice(240, 120, 0.2, 0.14, pan);
    },
    evict: (pan) => extras.shove(pan),
    crate: (pan) => {
      voice(2400, 380, 0.5, 0.24, pan, 0, 0.001, true);
      voice(900, 140, 0.45, 0.4, pan, 0.03, 0.004, true);
      voice(170, 60, 0.35, 0.2, pan);
    },
    thud: (pan) => boom(pan, 0.3),
    hide: (pan) => voice(500, 260, 0.08, 0.14, pan),
    search: (pan) => chirp([330, 294], 0.07, pan, 0.16, 'square'),
    lost: (pan) => chirp([392, 330, 262], 0.06, pan, 0.12, 'square'),
    fake: (pan) => chirp([520, 390, 650], 0.09, pan, 0.06, 'square'),
    taunt: (pan) => chirp([784, 988, 784, 988], 0.06, pan, 0.08, 'square'),
    trip: (pan) => {
      voice(700, 150, 0.13, 0.25, pan);
      voice(600, 120, 0.3, 0.16, pan, 0.12, 0.002, true);
    },
    heart: (pan) => chirp([660, 880, 1320], 0.12, pan, 0.055),
    hang: (pan) => {
      voice(1900, 700, 0.16, 0.22, pan);
      voice(3000, 1500, 0.2, 0.16, pan, 0.05, 0.002, true);
    },
    climb: (pan) => chirp([523, 659, 784], 0.12, pan, 0.06),
    vault: (pan) => {
      voice(300, 1500, 0.2, 0.4, pan);
      chirp([659, 988, 1319], 0.11, pan, 0.08);
    },
    hold: (pan) => {
      boom(pan, 0.5);
      chirp([880, 1175], 0.1, pan, 0.07);
    },
    thump: (pan) => boom(pan, 0.7),
    stomping: (pan) => voice(80, 230, 0.2, 0.7, pan, 0, 0.3),
    rage: () => {
      voice(95, 52, 0.4, 1, 0, 0, 0.05, false, 'sawtooth');
      voice(143, 70, 0.22, 1, 0, 0.02, 0.05, false, 'sawtooth');
      voice(420, 130, 0.5, 1, 0, 0, 0.08, true);
    },
    tired: (pan) => [0, 0.42].forEach((t) => voice(700, 300, 0.14, 0.34, pan, t, 0.1, true)),
    dark: () => {
      voice(440, 30, 0.3, 0.9, 0);
      voice(1500, 90, 0.2, 0.6, 0, 0, 0.004, true);
    },
    flicker: () => [0, 0.07, 0.17].forEach((t) => voice(3600, 2200, 0.12, 0.05, 0, t, 0.001, true)),
    lights: (pan) => {
      // The scare chord.
      [311, 330, 622, 659, 988].forEach((f) => voice(f, f * 0.97, 0.13, 0.7, pan, 0, 0.002, false, 'sawtooth'));
      boom(0, 0.5);
    },
    breath: (pan) => voice(480, 240, 0.2, 0.4, pan, 0, 0.12, true),
    fence: () => voice(90, 130, 0.12, 0.8, 0, 0, 0.1, false, 'sawtooth'),
    duel: () => {
      voice(65, 62, 0.4, 1.8, 0, 0, 0.02);
      [196, 233, 294].forEach((f) => voice(f, f, 0.08, 1.7, 0, 0.02, 0.05, false, 'triangle'));
    },
    look: (pan) => {
      voice(1250, 900, 0.09, 0.09, pan, 0, 0.002, false, 'triangle');
      voice(70, 50, 0.4, 0.16, 0);
    },
    chosen: (pan) => voice(196, 185, 0.16, 0.5, pan, 0, 0.004, false, 'sawtooth'),
    spin: (pan) => voice(400, 2600, 0.2, 0.26, pan, 0, 0.08, true),
    double: () => chirp([659, 784, 988, 1319], 0.13, 0, 0.07),
    sway: (pan) => {
      voice(900, 240, 0.28, 0.13, pan, 0, 0.001, true);
      voice(330, 220, 0.14, 0.12, pan, 0, 0.002, false, 'square');
    },
    heave: () => voice(240, 1900, 0.2, 0.5, 0, 0, 0.16, true),
    win: () => cue(true),
  };
  for (const quiet of ['turn', 'escape', 'supply', 'bump', 'bowl', 'land', 'gaze', 'stare', 'meet', 'brawl', 'lastcall', 'smash', 'found'])
    extras[quiet] = () => {};

  // ---------------------------------------------------------------- music
  // Sixteenth notes are scheduled a little ahead of time from the picture loop.
  let mode = 'off',
    heat = 0,
    step = 0,
    due = 0;
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  const pluck = (n, at, v, len, type = 'square', pan = 0) => {
    const f = hz(n);
    voice(f, f, v, len, pan, Math.max(0, at - ctx.currentTime), 0.004, false, type, tune);
  };
  const drum = (at, from, to, v, len, air) => voice(from, to, v, len, 0, Math.max(0, at - ctx.currentTime), 0.002, air, undefined, tune);
  const beat = (at, v) => {
    drum(at, 74, 38, v, 0.2);
    drum(at + 0.16, 62, 34, v * 0.7, 0.2);
  };
  const roots = [45, 45, 41, 43];
  const riff = [0, 12, 0, 7, 0, 12, 3, 7, 0, 12, 0, 10, 12, 7, 3, 7];
  const scores = {
    chase(i, at) {
      const bar = roots[(i >> 4) % 4],
        k = i % 16;
      if (k % 2 === 0) pluck(bar - 12 + (k % 8 === 6 ? 12 : 0), at, 0.2, 0.14, 'sawtooth');
      if (k % 4 === 0) drum(at, 150, 42, 0.5, 0.16);
      if (k % 8 === 4) drum(at, 1900, 700, 0.26, 0.12, true);
      if (k % 4 === 2 || (heat > 0.5 && k % 2)) drum(at, 8000, 6500, 0.09, 0.04, true);
      if (heat > 0.25 || i % 32 > 15) pluck(bar + 12 + riff[k], at, 0.055 + 0.03 * heat, 0.1, 'square', k % 2 ? 0.3 : -0.3);
    },
    rage(i, at) {
      const k = i % 16,
        bar = [33, 33, 34, 32][(i >> 4) % 4];
      pluck(bar + (k % 4 === 3 ? 12 : 0), at, 0.2, 0.09, 'sawtooth');
      if (k % 4 === 0 || k % 16 === 14) drum(at, 170, 40, 0.6, 0.15);
      if (k % 4 === 2) drum(at, 2200, 700, 0.3, 0.1, true);
      drum(at, 8500, 7000, 0.08, 0.03, true);
      if (k % 8 < 3) pluck(bar + 36 + [0, 1, 6][k % 8], at, 0.09, 0.12);
    },
    dark(i, at) {
      if (i % 16 === 0) beat(at, 0.7);
      if (i % 32 === 6) pluck(86, at, 0.045, 0.9, 'sine', -0.6);
      if (i % 32 === 23) pluck(85, at, 0.045, 0.9, 'sine', 0.6);
      if (i % 32 === 0) pluck(28, at, 0.22, 3, 'triangle');
    },
    duel(i, at) {
      if (i % 8 === 0) beat(at, 0.75 + 0.25 * heat);
      if (i % 32 === 0) [38, 45, 53].forEach((n) => pluck(n, at, 0.09, 3.4, 'triangle'));
      if (i % 32 === 16) [38, 44, 53].forEach((n) => pluck(n, at, 0.09, 3.4, 'triangle'));
    },
    brawl(i, at) {
      drum(at, 1700 + 900 * heat, 700, 0.08 + 0.2 * heat, 0.07, true);
      if (i % 4 === 0) drum(at, 130, 40, 0.5, 0.15);
      if (i % 2 === 0) pluck(45 + Math.floor(heat * 14) + (i % 4 ? 6 : 0), at, 0.1, 0.11, 'sawtooth');
    },
    win(i, at) {
      const k = i % 16,
        bar = [48, 53, 55, 48][(i >> 4) % 4];
      if (k % 4 === 0) drum(at, 150, 45, 0.4, 0.15);
      if (k % 4 === 2) pluck(bar + 12, at, 0.1, 0.12, 'square');
      if (k % 2 === 0) pluck(bar + 24 + [0, 4, 7, 12, 7, 4, 7, 12][k / 2], at, 0.07, 0.14, 'triangle');
      if (k % 8 === 4) drum(at, 2000, 800, 0.2, 0.1, true);
    },
  };
  const speed = { chase: 118, rage: 156, dark: 92, duel: 84, brawl: 150, win: 126 };
  function music(next, level = 0) {
    if (next !== mode) {
      mode = next;
      step = 0;
      due = 0;
    }
    heat = Math.max(0, Math.min(1, level || 0));
    if (!ctx || !enabled || !scores[mode]) return;
    const now = ctx.currentTime;
    if (due < now) due = now + 0.03;
    const gap = 15 / (speed[mode] * (1 + 0.28 * heat));
    while (due < now + 0.13) {
      scores[mode](step++, due);
      due += gap;
    }
  }
  let lastRebound = -1;
  function rebound({ x, wall }, hits) {
    if (!ctx || !enabled || ctx.currentTime - lastRebound < 0.085) return;
    lastRebound = ctx.currentTime;
    const pan = (x - 600) / 760;
    if (wall) {
      voice(670, 185, 0.12, 0.12, pan);
      voice(3200, 600, 0.16, 0.1, pan, 0, 0.001, true);
    } else {
      const gain = hits === 1 ? 0.25 : 0.1;
      voice(135, 42, gain, 0.19, pan);
      voice(940, 110, gain, 0.15, pan, 0, 0.002, true);
    }
  }
  return { enable, play, cue, rebound, music };
})();
