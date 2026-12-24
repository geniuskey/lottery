// Synthesized machine noises and a small arcade band that follows the match.
const PinSound = (() => {
  let ctx,
    bus,
    band,
    tone,
    noise,
    next = 0,
    beat = 0,
    enabled = false,
    combo = 0,
    comboAt = 0;
  const lastOf = {};
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  function enable(on) {
    enabled = on;
    if (!ctx && on && window.AudioContext) {
      ctx = new AudioContext();
      bus = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -15;
      comp.ratio.value = 6;
      comp.attack.value = 0.002;
      // The compressor lets the first milliseconds through; the last gain keeps them below 1.
      const out = ctx.createGain();
      out.gain.value = 1.2;
      bus.connect(comp).connect(out).connect(ctx.destination);
      band = ctx.createGain();
      band.gain.value = 0.0001;
      tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 6000;
      band.connect(tone).connect(bus);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (!ctx) return;
    if (on) ctx.resume();
    bus.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.006);
  }
  function shape(node, at, volume, seconds, attack, out) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    node.connect(gain).connect(out);
  }
  function note(type, from, to, volume, seconds, { delay = 0, at, attack = 0.003, cut, out = bus } = {}) {
    at ??= ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
    let node = osc;
    if (cut) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = cut;
      f.Q.value = 3;
      node = osc.connect(f);
    }
    shape(node, at, volume, seconds, attack, out);
    osc.start(at);
    osc.stop(at + seconds + 0.02);
  }
  function hiss(from, to, volume, seconds, { delay = 0, at, attack = 0.002, q = 0.9, out = bus } = {}) {
    at ??= ctx.currentTime + delay;
    const src = ctx.createBufferSource(),
      f = ctx.createBiquadFilter();
    src.buffer = noise;
    src.loop = true;
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + seconds);
    src.connect(f);
    shape(f, at, volume, seconds, attack, out);
    src.start(at, Math.random() * 0.8);
    src.stop(at + seconds + 0.02);
  }
  // At most one sound of a kind per gap, so sixty balls stay listenable.
  function free(key, gap) {
    if (ctx.currentTime - (lastOf[key] ?? -9) < gap) return false;
    lastOf[key] = ctx.currentTime;
    return true;
  }
  const run = (list, gap, volume, type = 'square', seconds = 0.16, cut = 3000) =>
    list.forEach((n, i) => note(type, hz(n), hz(n), volume, seconds, { delay: i * gap, cut }));
  const SCALE = [0, 2, 4, 7, 9];

  function play(e, crew) {
    if (!ctx || !enabled) return;
    const loud = crew > 16 ? 0.55 : 1;
    switch (e.kind) {
      case 'peg':
        if (free('peg', 0.05)) {
          const n = 86 + SCALE[Math.floor(Math.random() * 5)];
          note('sine', hz(n), hz(n), 0.045 * loud, 0.09);
        }
        break;
      case 'bump': {
        if (!free('bump', 0.06)) break;
        // Quick hits climb the scale.
        combo = ctx.currentTime - comboAt < 0.7 ? Math.min(11, combo + 1) : 0;
        comboAt = ctx.currentTime;
        const n = 67 + SCALE[combo % 5] + 12 * Math.floor(combo / 5);
        note('sine', 150, 44, 0.3 * loud, 0.2);
        note('square', hz(n), hz(n), 0.08 * loud, 0.16, { cut: 3600 });
        break;
      }
      case 'flip':
        if (free('flip', 0.05)) {
          note('triangle', 210, 80, 0.17, 0.08);
          hiss(1800, 700, 0.12, 0.04);
        }
        break;
      case 'save':
        if (free('save', 0.15) && crew <= 12) run(e.close ? [79, 84, 88] : [76, 83], 0.05, 0.075);
        break;
      case 'knock':
        if (free('knock', 0.06)) note('sine', e.hard ? 1500 : 1900, e.hard ? 1200 : 1800, (e.hard ? 0.13 : 0.06) * loud, 0.08);
        break;
      case 'rail':
        if (free('rail', 0.12)) note('sawtooth', 220, 900, 0.05 * loud, 0.24, { cut: 1700 });
        break;
      case 'pad':
        if (free('pad', 0.12)) note('triangle', 260, 1040, 0.13 * loud, 0.18);
        break;
      case 'launch':
      case 'steel':
        if (!free('launch', 0.07)) break;
        note('sine', 190, 48, 0.32 * loud, 0.2);
        hiss(900, 300, 0.2 * loud, 0.12);
        if (e.kind === 'steel') note('sine', 2300, 2250, 0.06, 0.5);
        break;
      case 'shield':
        if (free('shield', 0.12)) run([84, 91], 0.05, 0.05 * loud, 'sine', 0.2);
        break;
      case 'saver':
        if (e.on) run([72, 79, 84], 0.07, 0.07, 'triangle', 0.2);
        else note('sawtooth', 520, 110, 0.12, 0.5, { cut: 1400 });
        break;
      case 'hole':
        if (!free('hole', 0.1)) break;
        note('sine', 260, 45, 0.32 * loud, 0.4);
        for (let i = 0; i < 5; i++) note('square', 90, 70, 0.07 * loud, 0.05, { delay: 0.12 + i * 0.07, cut: 600 });
        break;
      case 'kick':
        if (!free('kick', 0.09)) break;
        note('sine', 120, 38, 0.45 * loud, 0.3);
        note('sawtooth', 160, 1280, 0.09 * loud, 0.35, { cut: 2600 });
        hiss(700, 3400, 0.22 * loud, 0.2);
        break;
      case 'recharge':
        note('sine', 90, 34, 0.5, 0.8);
        run([60, 64, 67, 72, 76, 79, 84], 0.055, 0.09);
        hiss(300, 4200, 0.25, 0.6, { attack: 0.05 });
        break;
      case 'piece':
        if (e.type === 'tilt') {
          for (let i = 0; i < 3; i++) note('sawtooth', 233, 220, 0.14, 0.2, { delay: i * 0.26, cut: 1500 });
        } else if (e.type === 'steel') {
          note('sawtooth', 73, 69, 0.2, 0.9, { cut: 700 });
          note('sine', 1244, 1230, 0.1, 0.9);
        } else run([72, 76, 79, 84, 79, 84, 88], 0.07, 0.09);
        break;
      case 'out':
        if (!free('out', 0.12)) break;
        note('sawtooth', 480, 55, 0.15 * loud, 0.6, { cut: 1300 });
        note('sine', 200, 36, 0.28 * loud, 0.5);
        break;
      case 'final':
        note('sine', 92, 30, 0.5, 1.4);
        run([50, 57, 62], 0.17, 0.11, 'sawtooth', 0.6, 1500);
        hiss(700, 120, 0.28, 1.2, { q: 0.4 });
        break;
      case 'fight':
        run([74, 86], 0.09, 0.1, 'triangle', 0.3);
        break;
      case 'weak':
      case 'dead':
        note('sawtooth', 330, e.kind === 'dead' ? 60 : 165, 0.13, e.kind === 'dead' ? 1 : 0.5, { cut: 1100 });
        break;
      case 'close':
        note('sine', 740, 700, 0.08, 0.7, { attack: 0.1 });
        break;
      case 'dance':
        note('sine', 1320, 1320, 0.1, 0.5);
        note('triangle', 660, 640, 0.07, 1.4, { attack: 0.3 });
        break;
      case 'post':
        note('sine', 1100, 1050, 0.08, 0.15);
        break;
      case 'bumped':
        note('triangle', 520, 90, 0.26, 0.25);
        break;
      case 'slip':
        note('triangle', 880, 120, 0.15, 0.8);
        break;
      case 'pop':
        run([72, 79, 84, 91], 0.05, 0.1);
        break;
      case 'win':
        [
          [60, 64, 67],
          [62, 65, 69],
          [64, 67, 71],
          [72, 76, 79],
        ].forEach((chord, i) => {
          for (const n of chord)
            note('square', hz(n), hz(n), 0.06, i === 3 ? 1.5 : 0.2, { delay: 0.3 + i * 0.16, cut: 2800 });
        });
        for (let i = 0; i < 12; i++) note('sine', hz(84 + SCALE[i % 5]), hz(84 + SCALE[i % 5]), 0.05, 0.3, { delay: 0.8 + i * 0.09 });
        note('sine', 65, 65, 0.3, 1.2, { delay: 0.78 });
        break;
    }
  }

  const ROOTS = [36, 36, 41, 43];
  // Sixteenth-note sequencer, a little ahead of the clock. Bouncy at first, faster with every
  // ball lost; at the last drain only bass and hats are left, and a heart while one hangs.
  function score(game) {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    if (!game || game.phase === 'win' || game.phase === 'done') {
      next = 0;
      band.gain.setTargetAtTime(0.0001, now, 0.05);
      return;
    }
    const last = game.phase !== 'play',
      hush = last && (game.slow < 1 || game.alive.some((b) => b.state === 'dance' || b.state === 'hole')),
      heat = last ? 1 : Math.min(1, game.time / game.length);
    band.gain.setTargetAtTime(last ? 1 : 0.8, now, 0.1);
    tone.frequency.setTargetAtTime(game.piece?.type === 'tilt' ? 480 : last ? 4500 : 2600 + 4400 * heat, now, 0.1);
    if (!next || next < now - 0.3) {
      next = now + 0.05;
      beat = 0;
    }
    const bpm = last ? 116 + 9 * game.weak : 126 + 22 * heat + (game.piece?.type === 'frenzy' ? 14 : 0);
    while (next < now + 0.13) {
      const at = next,
        s = beat % 16,
        root = ROOTS[Math.floor(beat / 32) % 4],
        o = { at, out: band };
      if (hush) {
        if (s % 8 === 0) note('sine', 62, 40, 0.5, 0.16, o);
        if (s % 8 === 2) note('sine', 56, 38, 0.32, 0.14, o);
      } else if (last) {
        if (s % 4 === 0) note('sine', 100, 40, 0.4, 0.16, o);
        if (s % 2 === 0) note('square', hz(33 + (s > 11 ? 1 : 0)), hz(33 + (s > 11 ? 1 : 0)), 0.12, 0.14, { ...o, cut: 420 + 130 * game.weak });
        if (s % 4 === 2 || game.weak > 1) hiss(7000, 6500, 0.05, 0.04, o);
        if (s === 0) note('triangle', hz(69 + game.weak), hz(69 + game.weak), 0.07, 0.9, { ...o, attack: 0.15 });
      } else {
        if (s % 8 === 0 || (heat > 0.5 && s % 4 === 0)) note('sine', 130, 44, 0.36, 0.13, o);
        if (s % 8 === 4) hiss(2100, 1500, 0.16, 0.1, { ...o, q: 0.6 });
        if (s % 4 === 0 || s % 4 === 3) note('triangle', hz(root + (s % 8 > 3 ? 7 : 0)), hz(root + (s % 8 > 3 ? 7 : 0)), 0.26, 0.15, o);
        if (heat > 0.15 && s % 2 === 0) hiss(8200, 7200, 0.045, 0.035, o);
        const tune = [0, 4, 7, 12, 9, 7, 4, 7][(beat >> 1) % 8];
        if (s % 2 === 0 && (heat > 0.3 || s % 4 === 0)) note('square', hz(root + 36 + tune), hz(root + 36 + tune), 0.034, 0.1, { ...o, cut: 2600 });
      }
      beat++;
      next += 15 / bpm;
    }
  }
  return { enable, play, score };
})();
