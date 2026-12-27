// All sounds are made here. One limiter at the end keeps a busy invasion from clipping.
class Sound {
  constructor(enabled) { this.enabled = enabled; this.ctx = null; this.last = {}; this.at = this.step = 0; }
  init() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      const c = (this.ctx = new A()), limit = c.createDynamicsCompressor(), gain = () => c.createGain();
      limit.threshold.value = -14; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.18;
      this.master = gain(); this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 9000;
      this.music = gain(); this.music.gain.value = 0.42; this.fx = gain(); this.fx.gain.value = 0.62;
      this.music.connect(this.tone).connect(this.master); this.fx.connect(this.master); this.master.connect(limit).connect(c.destination);
      const b = (this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)).getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
    }
    this.master.gain.value = 0.7;
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  toggle() { this.enabled = !this.enabled; if (this.enabled) this.init(); else if (this.ctx) this.master.gain.value = 0; }
  // Safari's clock is now and then no number, and scheduling a sound on it throws.
  get on() { return this.enabled && this.ctx && Number.isFinite(this.ctx.currentTime); }
  // One sound of a kind per gap, so a hundred people stay listenable.
  ready(key, gap) { const now = this.ctx.currentTime; if (now - (this.last[key] ?? -9) < gap) return false; this.last[key] = now; return true; }
  note(type, from, to, length, level, { delay = 0, attack = 0.005, bus = this.fx, at, cut } = {}) {
    if (!this.on) return;
    const c = this.ctx, t = at ?? c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length);
    if (cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f).connect(g); } else o.connect(g);
    g.connect(bus); o.start(t); o.stop(t + length + 0.02);
  }
  hiss(from, to, length, level, { delay = 0, attack = 0.005, q = 1, bus = this.fx, at, type = 'bandpass' } = {}) {
    if (!this.on) return;
    const c = this.ctx, t = at ?? c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * 0.9); s.stop(t + length + 0.02);
  }
  crowd(level, length = 1.4) { this.hiss(700, 1200, length, level, { attack: length * 0.3, q: 0.8 }); this.hiss(1900, 1500, length * 0.9, level * 0.4, { attack: length * 0.25, q: 1.3 }); }
  up(list, gap, level, type = 'triangle', delay = 0) { list.forEach((f, i) => this.note(type, f, f, 0.32, level, { delay: delay + i * gap })); }
  // A theremin: one gliding voice with a slow shake.
  wail(notes, length, level, at, bus = this.music) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), v = c.createOscillator(), d = c.createGain(), hz = (n) => 440 * 2 ** ((n - 69) / 12), each = length / notes.length;
    o.type = 'sine'; v.frequency.value = 5.6; d.gain.value = 7; v.connect(d).connect(o.frequency); o.frequency.setValueAtTime(hz(notes[0]), at); notes.forEach((n, i) => { if (i) { o.frequency.setValueAtTime(hz(notes[i - 1]), at + i * each); o.frequency.exponentialRampToValueAtTime(hz(n), at + i * each + Math.min(0.12, each * 0.6)); } });
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + 0.06); g.gain.setValueAtTime(level, at + length * 0.75); g.gain.linearRampToValueAtTime(0.0001, at + length); o.connect(g).connect(bus); o.start(at); v.start(at); o.stop(at + length + 0.02); v.stop(at + length + 0.02);
  }
  // Looks 0.14 s ahead. Sneaking spies that start to run, then a siren that keeps climbing.
  score(m, playing) {
    if (!this.on) return;
    const now = this.ctx.currentTime, final = m?.phase === 'final';
    this.tone.frequency.setTargetAtTime(m && m.slow < 0.7 ? 360 : 9000, now, 0.06);
    if (!playing || (m.phase !== 'race' && !final)) { this.at = 0; this.step = 0; return; }
    if (final !== this.wasFinal) { this.step = 0; this.wasFinal = final; this.at = now + (final ? 0.6 : 0.05); }
    if (!this.at || this.at < now - 0.2) this.at = now + 0.05;
    const u = Math.min(1, m.time / m.T), heat = final ? Math.min(1, m.duel.base) : u, bpm = final ? 118 + 40 * heat : 112 + 34 * u, len = (60 / bpm / 4) * (m.slow < 0.7 ? 1.7 : 1), hz = (n) => 440 * 2 ** ((n - 69) / 12), bus = this.music;
    const walk = [40, 0, 43, 0, 45, 0, 46, 45, 0, 0, 43, 0, 40, 0, 38, 39];
    while (this.at < now + 0.14) {
      const i = this.step % 16, bar = this.step >> 4, at = this.at;
      if (final) {
        const rise = Math.round(heat * 7);
        if (i % 4 === 0) this.note('sine', 120, 42, 0.18, 0.85, { at, bus }); if (i % 4 === 2) this.hiss(7000, 8000, 0.03, 0.16 + heat * 0.12, { at, bus, type: 'highpass' }); if (i % 8 === 4) this.hiss(1700, 1300, 0.1, 0.4, { at, bus, q: 0.8 });
        if (m.slow > 0.7) { const n = 45 + rise + [0, 0, 12, 0, 3, 0, 12, 6][i % 8]; this.note('sawtooth', hz(n), hz(n), len * 1.4, 0.16, { at, bus, cut: 600 + 1400 * heat }); if (i === 0) this.wail([69 + rise, 70 + rise, 72 + rise, 75 + rise], len * 16, 0.13 + heat * 0.05, at); }
      } else {
        const n = walk[i]; if (n) { this.note('triangle', hz(n), hz(n), len * 1.7, 0.6, { at, bus }); this.note('sawtooth', hz(n + 12), hz(n + 12), len, 0.05, { at, bus, cut: 900 }); }
        if (i % 8 === 0 && u > 0.1) this.note('sine', 130, 46, 0.15, 0.65, { at, bus }); if (i % 8 === 4 && u > 0.1) for (const f of [1900]) this.hiss(f, 1500, 0.09, 0.32, { at, bus, q: 0.9 }); if (i % 2 === 0 || u > 0.6) this.hiss(8200, 9000, 0.022, i % 4 ? 0.07 : 0.12, { at, bus, type: 'highpass' });
        if (i % 16 === 6 || i % 16 === 14) for (const k of [0, 3, 6]) this.note('triangle', hz(64 + k), hz(64 + k), 0.09, 0.09, { at, bus });
        if (i === 0 && bar % 2 === 1) this.wail(bar % 4 === 1 ? [76, 79, 78, 71] : [76, 74, 70, 71], len * 14, 0.1, at);
      }
      this.at += len; this.step++;
    }
  }
  handle(e, m) {
    if (!this.on) return;
    const few = m.alive <= 9, soft = few ? 1 : 0.5, now = this.ctx.currentTime, punch = (v) => { this.hiss(1300, 220, 0.12, 0.6 * v); this.note('sine', 180, 52, 0.16, 0.6 * v); };
    const ufo = (a, b, len, v) => { for (let i = 0; i < 6; i++) this.note('sine', a + ((b - a) * i) / 6, (a + ((b - a) * i) / 6) * 1.35, len / 6 + 0.04, v, { delay: (i * len) / 6 }); };
    switch (e.type) {
      case 'go': this.wail([57, 69, 64, 76], 1, 0.2, now, this.fx); break;
      case 'scan': if (this.ready('scan', 0.4)) this.up([880, 1320], 0.08, 0.07 * soft, 'sine'); break;
      case 'caught': punch(0.7); ufo(300, 900, 0.7, 0.16); break;
      case 'mass': if (this.ready('mass', 0.15)) ufo(260, 1000, 0.6, 0.11); break;
      case 'cow': ufo(260, 800, 0.8, 0.14); this.note('sawtooth', 190, 130, 0.9, 0.2, { delay: 0.1, attack: 0.08, cut: 700 }); break;
      case 'moo': punch(0.8); this.note('sawtooth', 170, 120, 0.6, 0.16, { delay: 0.15, attack: 0.06, cut: 600 }); break;
      case 'shove': case 'kick': if (this.ready('shove', 0.12)) { this.hiss(700, 260, 0.11, 0.4 * soft); this.note('sine', 260, 130, 0.13, 0.26 * soft); } break;
      case 'decoy': punch(0.6); break;
      case 'cling': this.note('triangle', 1250, 1180, 0.4, 0.22); this.note('triangle', 1870, 1800, 0.3, 0.1); break;
      case 'slip': this.hiss(2600, 700, 0.35, 0.35, { q: 3 }); this.note('triangle', 900, 300, 0.35, 0.18); break;
      case 'held': case 'drop': case 'drop2': case 'rescue': case 'torn': this.up([523, 659, 880], 0.07, 0.17); break;
      case 'spill': if (this.ready('spill', 0.3)) this.up([523, 659], 0.06, 0.08); break;
      case 'grab': punch(0.8); this.note('square', 300, 420, 0.16, 0.09, { cut: 1500 }); break;
      case 'both': ufo(400, 1100, 0.6, 0.15); this.crowd(0.2); break;
      case 'climb': case 'kickoff': punch(1); this.up([660, 990], 0.05, 0.13); break;
      case 'split': for (let i = 0; i < 8; i++) this.note('sawtooth', i % 2 ? 420 : 320, i % 2 ? 380 : 360, 0.22, 0.1, { delay: i * 0.2, cut: 1400 }); break;
      case 'thud': if (this.ready('thud', 0.09)) { this.hiss(420, 160, 0.12, 0.4 * soft, { q: 0.7 }); this.note('sine', 130, 60, 0.12, 0.35 * soft); } break;
      case 'alert':
        if (e.kind === 'twin') this.wail([64, 76, 64, 76], 1.2, 0.2, now, this.fx); else if (e.kind === 'float') { this.note('sine', 90, 720, 1.2, 0.35, { attack: 0.1 }); this.hiss(300, 2600, 1.2, 0.3, { q: 2 }); } else for (let i = 0; i < 3; i++) this.note('square', 700, 660, 0.14, 0.09, { delay: i * 0.22, cut: 2200 });
        break;
      case 'sweep': this.hiss(300, 1500, 2.4, 0.55, { q: 1.4, attack: 0.9 }); this.note('sawtooth', 110, 165, 2.2, 0.16, { attack: 0.6, cut: 700 }); break;
      case 'under': if (this.ready('under', 0.12)) this.hiss(3200, 1400, 0.16, 0.24 * soft); break;
      case 'graze': this.hiss(2600, 1200, 0.2, 0.4, { q: 2 }); this.note('triangle', 500, 1000, 0.2, 0.15); break;
      case 'gravity': this.note('sine', 700, 60, 0.7, 0.45); break;
      case 'out': if (this.ready('out', 0.09)) { this.note('sine', 380, 2400, 0.42, 0.24 * soft); this.hiss(900, 6000, 0.4, 0.34 * soft); if (few) { this.note('square', 1760, 1760, 0.09, 0.07, { delay: 0.42 }); this.crowd(0.24); } } break;
      case 'final': this.note('sine', 60, 34, 2, 0.8, { attack: 0.1 }); this.hiss(140, 900, 1.8, 0.6, { q: 0.7, attack: 0.4 }); ufo(200, 700, 1.4, 0.16); this.crowd(0.3, 2.2); break;
      case 'zap': if (e.kind === 'miss') this.hiss(500, 1700, 0.24, 0.36); else { punch(1); if (e.kind === 'swap') this.up([523, 784, 1047], 0.05, 0.14); else this.note('triangle', 620, 280, 0.16, 0.18); } break;
      case 'clinch': punch(0.9); this.note('sawtooth', 150, 210, 1.1, 0.18, { attack: 0.2, cut: 800 }); if (e.last) this.crowd(0.32, 1.8); break;
      case 'tear': punch(1.2); this.note('triangle', 990, 330, 0.3, 0.2); if (e.last) this.crowd(0.45, 1); break;
      case 'again': this.up([440, 554, 659], 0.09, 0.12, 'triangle', 0.15); break;
      case 'win': this.note('sine', 900, 60, 0.9, 0.5); this.hiss(3000, 120, 0.8, 0.6); [[0, 659], [0.13, 659], [0.26, 784], [0.42, 988], [0.74, 880], [0.9, 988], [1.08, 1319]].forEach(([d, f]) => { this.note('sawtooth', f, f, 0.42, 0.09, { delay: 0.5 + d, cut: 3200 }); this.note('triangle', f / 2, f / 2, 0.42, 0.2, { delay: 0.5 + d }); }); this.crowd(0.5, 3.4); break;
    }
  }
}
