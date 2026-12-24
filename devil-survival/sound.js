const DevilSound = (() => {
  let ctx,
    volume,
    tune,
    noise,
    enabled = false;
  function enable(on) {
    enabled = on;
    if (!ctx && on && window.AudioContext) {
      ctx = new AudioContext();
      volume = ctx.createGain();
      volume.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
      tune = ctx.createGain();
      tune.gain.value = 0.55;
      tune.connect(volume);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (!ctx) return;
    if (on) ctx.resume();
    volume.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.01);
  }
  function note(hz, end, duration, gain, kind = 'sine', delay = 0, attack = 0.012, out = volume) {
    const at = ctx.currentTime + Math.max(0, delay);
    const hiss = kind === 'noise';
    const src = hiss ? ctx.createBufferSource() : ctx.createOscillator();
    const tone = hiss ? ctx.createBiquadFilter() : src;
    if (hiss) {
      src.buffer = noise;
      src.loop = duration > 0.9;
      tone.type = 'bandpass';
      src.connect(tone);
    } else src.type = kind;
    tone.frequency.setValueAtTime(hz, at);
    tone.frequency.exponentialRampToValueAtTime(end, at + duration * 0.8);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(gain, at + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    tone.connect(env).connect(out);
    src.start(at);
    src.stop(at + duration);
  }
  const run = (list, gain, kind = 'triangle', gap = 0.07, length = 0.22) =>
    list.forEach((n, i) => note(n, n, length, gain, kind, i * gap));
  // At most one sound of a kind per moment, so that a crowd stays listenable.
  const last = {};
  function ready(type) {
    const now = ctx.currentTime;
    if (now - (last[type] ?? -9) < 0.05) return false;
    last[type] = now;
    return true;
  }
  const cues = {
    win: () => run([392, 523, 659, 784, 1047], 0.32, 'triangle', 0.12, 0.56),
    start: () => run([220, 165, 110], 0.32, 'triangle', 0.12, 0.56),
    aim: () => note(88, 312, 0.84, 0.16, 'triangle'),
    beep: () => note(750, 680, 0.115, 0.18),
    launch: (attack) => {
      note(280, 2400, 0.45, 0.48, 'noise');
      if (attack === 'wave') note(370, 72, 0.85, 0.44);
    },
    impact: (attack) => {
      note(143, 34, 0.57, 0.65);
      note(attack === 'bolts' ? 4100 : 640, 90, 0.65, 0.68, 'noise');
    },
    hit: () => note(272, 55, 0.21, 0.6, 'triangle'),
    ko: () => {
      note(272, 55, 0.21, 0.6, 'triangle');
      note(780, 102, 0.45, 0.21, 'triangle');
    },
    shield: () => {
      run([1319, 1976], 0.16, 'triangle', 0.03, 0.5);
      note(5200, 2600, 0.3, 0.2, 'noise');
    },
    blink: () => note(500, 1900, 0.16, 0.13, 'triangle'),
    swap: () => {
      note(420, 1500, 0.24, 0.14, 'square');
      note(1500, 420, 0.24, 0.12, 'triangle', 0.08);
    },
    lava: () => {
      note(1400, 5200, 0.5, 0.42, 'noise');
      note(900, 1700, 0.22, 0.12, 'square');
    },
    crumble: () => {
      note(74, 30, 1.6, 0.6);
      note(260, 60, 1.6, 0.7, 'noise', 0, 0.1);
    },
    fall: () => {
      note(220, 50, 0.35, 0.36, 'noise');
      note(96, 38, 0.3, 0.3);
    },
    curse: () => {
      [147, 156, 208].forEach((n) => note(n, n * 0.96, 1.5, 0.12, 'sawtooth', 0, 0.2));
      note(1800, 300, 1.2, 0.2, 'noise');
    },
    pass: () => {
      note(680, 240, 0.18, 0.18, 'square');
      note(2600, 900, 0.16, 0.3, 'noise');
    },
    boom: () => {
      note(180, 26, 0.9, 0.9);
      note(1300, 70, 0.9, 0.9, 'noise');
      note(620, 80, 0.5, 0.2, 'sawtooth');
    },
    hellfire: () => {
      [98, 147, 196, 294].forEach((n) => note(n, n, 1.7, 0.1, 'sawtooth', 0, 0.3));
    },
    gust: () => note(700, 2300, 0.26, 0.34, 'noise', 0, 0.04),
    inferno: () => {
      note(400, 90, 1.3, 1, 'noise', 0, 0.02);
      note(110, 28, 0.9, 0.7);
    },
    stun: () => {
      note(150, 32, 0.5, 0.8);
      run([880, 740, 622, 523], 0.07, 'square', 0.13, 0.12);
    },
    zap: () => {
      note(2200, 400, 0.4, 0.2, 'sawtooth');
      note(5000, 1200, 0.4, 0.34, 'noise');
    },
    heal: () => run([659, 880, 1319], 0.18, 'triangle', 0.08, 0.3),
    rearm: () => run([988, 1319], 0.15, 'triangle', 0.08, 0.3),
    duel: () => {
      note(62, 28, 2.4, 0.7);
      note(240, 50, 2.2, 0.8, 'noise', 0, 0.1);
    },
    rise: () => {
      note(58, 118, 1.8, 0.4, 'sawtooth', 0, 0.3);
      note(87, 175, 1.8, 0.26, 'sawtooth', 0, 0.3);
      note(300, 1100, 1.6, 0.6, 'noise', 0, 0.4);
    },
    ready: () => run([196, 294, 392], 0.16, 'sawtooth', 0.16, 0.5),
    beam: () => {
      note(160, 1300, 0.6, 0.24, 'sawtooth');
      note(1200, 5200, 0.5, 0.5, 'noise');
    },
    lead: () => note(330, 660, 0.24, 0.16, 'square'),
    surge: () => {
      note(220, 1400, 0.6, 0.26, 'sawtooth');
      run([523, 659, 784, 1047], 0.13, 'square', 0.05, 0.16);
    },
    meddle: () => {
      note(180, 60, 0.5, 0.36, 'sawtooth');
      note(900, 200, 0.4, 0.4, 'noise');
    },
    overload: () => note(200, 2600, 1.2, 0.2, 'sawtooth', 0, 0.8),
    burst: () => {
      note(3000, 60, 1.8, 1, 'noise');
      note(120, 24, 1.6, 0.9);
    },
    blast: () => {
      note(1500, 70, 0.9, 0.7, 'noise');
      note(420, 40, 0.8, 0.4, 'sawtooth');
    },
  };
  function play(type, attack) {
    if (!ctx || !enabled || !cues[type] || !ready(type)) return;
    cues[type](attack);
  }

  // ---------------------------------------------------------------- music
  // Sixteenth notes, scheduled a little ahead of time from the picture loop.
  let mode = 'off',
    heat = 0,
    step = 0,
    due = 0;
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  const key = (n, at, gain, length, kind = 'sawtooth', attack = 0.006) =>
    note(hz(n), hz(n), length, gain, kind, at - ctx.currentTime, attack, tune);
  const drum = (from, to, at, gain, length, air) =>
    note(from, to, length, gain, air ? 'noise' : 'sine', at - ctx.currentTime, 0.003, tune);
  const chords = [
    [38, 50, 53, 57],
    [34, 46, 50, 53],
    [31, 43, 46, 50],
    [33, 45, 49, 52],
  ];
  const scores = {
    // A march in D minor, with an organ that gets busier as the night goes on.
    battle(i, at) {
      const chord = chords[(i >> 4) % 4],
        k = i % 16;
      if (k % 4 === 0 || k === 14) key(chord[0], at, 0.2, 0.2);
      if (k % 8 === 0) drum(120, 38, at, 0.5, 0.2);
      if (k % 8 === 4) drum(1500, 500, at, 0.26, 0.13, true);
      if (heat > 0.35 && k % 2 === 0) drum(7000, 5000, at, 0.09, 0.05, true);
      if (heat > 0.2 || (i >> 5) % 2) key(chord[1 + [0, 1, 2, 1, 0, 2, 1, 2][(k >> 1) % 8]] + 12, at, k % 2 ? 0 : 0.075, 0.18, 'square');
      if (k === 0) chord.slice(1).forEach((n) => key(n, at, 0.05, 1.7, 'sawtooth', 0.1));
    },
    curse(i, at) {
      const k = i % 16;
      // A music box that hurries.
      key([74, 77, 81, 80, 77, 74, 73, 77][(i >> 1) % 8], at, k % 2 ? 0 : 0.12, 0.22, 'triangle');
      if (k % 8 === 0) key(26, at, 0.24, 0.6, 'triangle');
      if (heat > 0.5 && k % 4 === 0) drum(90, 40, at, 0.5, 0.14);
      if (k % 4 === 2) drum(6000, 4500, at, 0.08, 0.04, true);
    },
    hellfire(i, at) {
      const k = i % 16;
      if (k % 2 === 0) key(26 + (heat > 0.6 ? 1 : 0), at, 0.22, 0.13);
      if (k % 4 === 0) drum(130, 40, at, 0.45 + 0.2 * heat, 0.14);
      if (heat > 0.45) drum(1800, 900, at, 0.06 + 0.14 * heat, 0.05, true);
      if (k === 0) [50, 53, 56].forEach((n) => key(n + Math.floor(heat * 5), at, 0.07, 1.1, 'sawtooth', 0.08));
    },
    ready(i, at) {
      if (i % 8 === 0) drum(70, 36, at, 0.8, 0.22);
      if (i % 8 === 2) drum(58, 32, at, 0.55, 0.22);
      if (i % 32 === 0) [38, 45, 50].forEach((n) => key(n, at, 0.07, 3, 'sawtooth', 0.4));
    },
    beam(i, at) {
      const chord = chords[(i >> 3) % 4],
        k = i % 8,
        up = Math.floor(heat * 4);
      key(chord[0] + up, at, 0.16, 0.1);
      if (k % 2 === 0) key(chord[1 + ((k >> 1) % 3)] + 12 + up, at, 0.1, 0.12, 'square');
      if (k % 4 === 0) drum(140, 40, at, 0.6, 0.13);
      if (k % 4 === 2) drum(1700, 700, at, 0.3, 0.09, true);
      if (heat > 0.5) drum(7500, 6000, at, 0.08, 0.03, true);
    },
    win(i, at) {
      const k = i % 16,
        chord = [
          [50, 54, 57],
          [55, 59, 62],
          [57, 61, 64],
          [50, 54, 57],
        ][(i >> 4) % 4];
      if (k % 4 === 0) drum(130, 45, at, 0.4, 0.15);
      if (k % 2 === 0) key(chord[(k >> 1) % 3] + 12, at, 0.1, 0.15, 'square');
      if (k % 8 === 0) key(chord[0] - 12, at, 0.2, 0.4);
    },
  };
  const tempo = { battle: 116, curse: 112, hellfire: 132, ready: 80, beam: 138, win: 126 };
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
    const gap = 15 / (tempo[mode] * (1 + 0.3 * heat));
    while (due < now + 0.13) {
      scores[mode](step++, due);
      due += gap;
    }
  }
  return { enable, play, music };
})();
