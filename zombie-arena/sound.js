// Small synthesizer: cues for what happens, and music that follows the mood of the night.
const audio = {
  enabled: true,
  last: {},
  mode: 'off',
  heat: 0,
  step: 0,
  due: 0,
  init() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (this.ctx) this.volume.gain.setTargetAtTime(this.enabled ? 0.5 : 0, this.ctx.currentTime, 0.01);
    if (!this.enabled || !Audio) return;
    if (!this.ctx) {
      this.ctx = new Audio();
      this.volume = this.ctx.createGain();
      this.volume.gain.value = 0.5;
      this.volume.connect(this.ctx.createDynamicsCompressor()).connect(this.ctx.destination);
      this.tune = this.ctx.createGain();
      this.tune.gain.value = 0.6;
      this.tune.connect(this.volume);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },
  note(hz, end, length, gain, kind = 'square', delay = 0, attack = 0.01, out = this.volume) {
    const at = this.ctx.currentTime + Math.max(0, delay);
    const hiss = kind === 'noise';
    const src = hiss ? this.ctx.createBufferSource() : this.ctx.createOscillator();
    const tone = hiss ? this.ctx.createBiquadFilter() : src;
    if (hiss) {
      src.buffer = this.noise;
      src.loop = length > 0.9;
      tone.type = 'bandpass';
      src.connect(tone);
    } else src.type = kind;
    tone.frequency.setValueAtTime(hz, at);
    tone.frequency.exponentialRampToValueAtTime(end, at + length * 0.85);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(gain, at + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + length);
    tone.connect(env).connect(out);
    src.start(at);
    src.stop(at + length);
  },
  run(list, gain, kind = 'square', gap = 0.08, length = 0.2) {
    list.forEach((hz, i) => this.note(hz, hz, length, gain, kind, i * gap));
  },
  // One sound of a kind per moment: sixty people must not become sixty sounds.
  cue(type, e) {
    if (!this.enabled || !this.ctx || !cues[type]) return;
    const now = this.ctx.currentTime;
    if (now - (this.last[type] ?? -9) < 0.07) return;
    this.last[type] = now;
    cues[type](this, e);
  },
  // Sixteenth notes, scheduled a little ahead of time from the picture loop.
  music(next, heat = 0) {
    if (next !== this.mode) {
      this.mode = next;
      this.step = 0;
      this.due = 0;
    }
    this.heat = Math.max(0, Math.min(1, heat || 0));
    if (!this.enabled || !this.ctx || !scores[next]) return;
    const now = this.ctx.currentTime;
    if (this.due < now) this.due = now + 0.03;
    const [bpm, play] = scores[next];
    while (this.due < now + 0.13) {
      play(this, this.step++, this.due - now);
      this.due += 15 / (bpm * (1 + 0.25 * this.heat));
    }
  },
  key(n, delay, gain, length, kind = 'triangle', attack = 0.006) {
    const hz = 440 * 2 ** ((n - 69) / 12);
    this.note(hz, hz, length, gain, kind, delay, attack, this.tune);
  },
  drum(from, to, delay, gain, length, air) {
    this.note(from, to, length, gain, air ? 'noise' : 'sine', delay, 0.003, this.tune);
  },
};
const groan = (a, low, gain, length, delay = 0) => {
  a.note(low, low * 0.72, length, gain, 'sawtooth', delay, length * 0.3);
  a.note(low * 1.03, low * 0.7, length, gain * 0.7, 'sawtooth', delay, length * 0.3);
};
const cues = {
  start: (a) => a.run([262, 392, 523], 0.12, 'square', 0.1),
  win: (a) => a.run([392, 523, 659, 784, 1046], 0.22, 'triangle', 0.11, 0.55),
  tap: (a) => a.run([523, 784], 0.12),
  lunge: (a) => groan(a, 150, 0.07, 0.45),
  shove: (a) => {
    a.note(300, 120, 0.14, 0.2, 'square');
    a.note(1400, 500, 0.14, 0.3, 'noise');
  },
  elbow: (a) => cues.shove(a),
  grab: (a) => {
    a.note(190, 80, 0.2, 0.32, 'triangle');
    groan(a, 118, 0.12, 0.7);
  },
  shake: (a) => {
    a.run([440, 660, 880], 0.14, 'square', 0.05, 0.12);
    a.note(900, 200, 0.2, 0.4, 'noise');
  },
  rescue: (a) => {
    a.note(220, 60, 0.2, 0.5, 'triangle');
    a.run([523, 784, 1046], 0.14, 'square', 0.06, 0.14);
  },
  swap: (a) => groan(a, 170, 0.14, 0.5),
  immune: (a) => a.run([988, 1319, 1976], 0.12, 'triangle', 0.05, 0.3),
  bite: (a) => {
    a.note(2600, 700, 0.12, 0.6, 'noise');
    a.note(160, 48, 0.4, 0.34, 'sawtooth');
  },
  vial: (a) => a.run([1047, 1568], 0.12, 'triangle', 0.09, 0.4),
  cure: (a) => a.run([523, 659, 784, 1175], 0.15, 'triangle', 0.06, 0.32),
  snatch: (a) => a.run([784, 740, 988], 0.12, 'square', 0.06, 0.14),
  tick: (a, e) => a.note(e.left < 2 ? 1180 : 880, 860, 0.09, 0.14, 'square'),
  turn: (a) => {
    a.note(420, 42, 0.8, 0.34, 'sawtooth');
    groan(a, 92, 0.2, 1.1, 0.12);
    a.note(700, 90, 0.7, 0.4, 'noise');
  },
  friend: (a) => groan(a, 132, 0.12, 0.8),
  siege: (a) => a.run([330, 247, 330, 247], 0.15, 'square', 0.16, 0.15),
  hold: (a) => [70, 84, 101, 119].forEach((n, i) => groan(a, n, 0.1, 1.5, i * 0.16)),
  bang: (a) => {
    a.note(105, 34, 0.32, 0.75, 'sine');
    a.note(620, 180, 0.2, 0.5, 'noise');
    a.note(1240, 880, 0.24, 0.05, 'square');
  },
  desert: (a) => a.run([660, 550, 440, 330], 0.1, 'square', 0.07, 0.1),
  reach: (a) => a.note(500, 1300, 0.24, 0.12, 'sawtooth'),
  burst: (a) => {
    a.note(140, 26, 1, 0.9, 'sine');
    a.note(1900, 90, 1.1, 0.9, 'noise');
    [82, 97, 123, 139].forEach((n, i) => groan(a, n, 0.12, 1.3, 0.1 + i * 0.07));
  },
  fog: (a) => {
    a.note(300, 900, 1.6, 0.4, 'noise', 0, 0.7);
    a.run([330, 330], 0.12, 'triangle', 0.4, 0.35);
  },
  duel: (a) => {
    a.note(55, 49, 2.2, 0.4, 'sawtooth', 0, 0.4);
    a.note(110, 98, 2.2, 0.24, 'sawtooth', 0, 0.4);
  },
  leap: (a) => groan(a, 200, 0.12, 0.35),
  smack: (a) => {
    a.note(1500, 420, 0.24, 0.24, 'triangle');
    a.note(210, 60, 0.22, 0.6, 'sine');
    a.note(2400, 700, 0.12, 0.5, 'noise');
  },
  both: (a) => {
    a.note(2600, 500, 0.3, 0.9, 'noise');
    a.note(240, 30, 1.2, 0.6, 'sawtooth');
  },
  last: (a) => a.run([1047, 1319, 1568], 0.16, 'triangle', 0.14, 0.6),
  race: (a) => a.note(180, 720, 0.4, 0.2, 'sawtooth'),
  lead: (a) => a.note(440, 880, 0.16, 0.13, 'square'),
  pull: (a) => {
    a.note(420, 110, 0.3, 0.26, 'square');
    a.note(1100, 300, 0.2, 0.4, 'noise');
  },
  ankle: (a) => {
    a.note(320, 70, 0.3, 0.3, 'sawtooth');
    a.note(500, 120, 0.3, 0.5, 'noise');
  },
  reach2: (a) => a.note(300, 1500, 1.5, 0.1, 'triangle', 0, 0.8),
};
const minor = [
  [33, 45, 48, 52],
  [29, 41, 45, 48],
  [26, 38, 41, 45],
  [28, 40, 44, 47],
];
const scores = {
  // A lullaby for a graveyard, over a heartbeat that quickens.
  night: [
    88,
    (a, i, at) => {
      const chord = minor[(i >> 4) % 4],
        k = i % 16;
      if (k === 0) a.key(chord[0], at, 0.3, 1.2, 'triangle', 0.05);
      if (k % 4 === 0 || k % 4 === 1) a.drum(62, 36, at, k % 4 ? 0.22 : 0.4, 0.16);
      if (k % 4 === 2) a.key(chord[1 + ((i >> 2) % 3)] + 24, at, 0.11, 0.5, 'triangle');
      if (a.heat > 0.4 && k % 2) a.key(chord[1 + ((i >> 1) % 3)] + 12, at, 0.05, 0.12, 'square');
    },
  ],
  siege: [
    124,
    (a, i, at) => {
      const k = i % 16;
      if (k % 4 === 0) a.drum(120, 40, at, 0.55, 0.16);
      if ([4, 12, 14].includes(k)) a.drum(1300, 500, at, 0.3, 0.1, true);
      if (k % 2 === 0) a.key(33 + (i % 32 > 15 ? 1 : 0), at, 0.2, 0.13, 'sawtooth');
      if (k % 8 === 0) a.key(57 + Math.floor(a.heat * 6), at, 0.08, 0.4, 'square');
    },
  ],
  chase: [
    142,
    (a, i, at) => {
      const chord = minor[(i >> 4) % 4],
        k = i % 16;
      a.key(chord[0] + (k % 4 === 2 ? 12 : 0), at, k % 2 ? 0.1 : 0.2, 0.09, 'sawtooth');
      if (k % 4 === 0) a.drum(140, 42, at, 0.55, 0.13);
      if (k % 8 === 4) a.drum(1700, 600, at, 0.34, 0.1, true);
      if (k % 2) a.drum(7500, 5500, at, 0.08, 0.03, true);
      if (k % 4 !== 3) a.key(chord[1 + ((i * 2) % 3)] + 12, at, 0.07, 0.11, 'square');
    },
  ],
  stand: [
    76,
    (a, i, at) => {
      const k = i % 16;
      if (k % 8 === 0) a.drum(60, 34, at, 0.75, 0.24);
      if (k % 8 === 2) a.drum(52, 30, at, 0.5, 0.24);
      if (k === 0) [33, 40, 45].forEach((n) => a.key(n, at, 0.08, 2.6, 'sawtooth', 0.5));
    },
  ],
  race: [
    150,
    (a, i, at) => {
      const k = i % 8,
        up = Math.floor(a.heat * 5),
        chord = minor[(i >> 3) % 4];
      a.key(chord[0] + up, at, 0.17, 0.09, 'sawtooth');
      if (k % 2 === 0) a.key(chord[1 + ((k >> 1) % 3)] + 12 + up, at, 0.1, 0.11, 'square');
      if (k % 4 === 0) a.drum(150, 42, at, 0.6, 0.12);
      if (k % 4 === 2) a.drum(1800, 700, at, 0.3, 0.08, true);
    },
  ],
  // The sun comes up in A major.
  morning: [
    104,
    (a, i, at) => {
      const chord = [
          [45, 57, 61, 64],
          [50, 57, 62, 66],
          [52, 56, 59, 64],
          [45, 57, 61, 69],
        ][(i >> 3) % 4],
        k = i % 8;
      if (k === 0) a.key(chord[0], at, 0.26, 0.8, 'triangle', 0.02);
      if (k % 2 === 0) a.key(chord[1 + ((k >> 1) % 3)] + 12, at, 0.12, 0.4, 'triangle');
      if (k % 4 === 0) a.drum(120, 46, at, 0.3, 0.14);
    },
  ],
};
