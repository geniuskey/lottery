// Everything is synthesized: glassy disks, a deep pressure wave and a small synthwave band.
const DiskSound = (() => {
  let ctx,
    bus,
    band,
    tone,
    noise,
    next = 0,
    beat = 0,
    enabled = false;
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
      out.gain.value = 0.95;
      bus.connect(comp).connect(out).connect(ctx.destination);
      band = ctx.createGain();
      band.gain.value = 0.5;
      tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 7000;
      band.connect(tone).connect(bus);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (!ctx) return;
    if (on) ctx.resume();
    bus.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.006);
  }
  function shape(node, at, volume, seconds, attack, out, pan) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    node.connect(gain);
    if (pan) {
      const side = ctx.createStereoPanner();
      side.pan.value = Math.max(-0.8, Math.min(0.8, pan));
      gain.connect(side).connect(out);
    } else gain.connect(out);
  }
  function note(type, from, to, volume, seconds, { delay = 0, at, attack = 0.004, cut, out = bus, pan } = {}) {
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
      f.Q.value = 4;
      node = osc.connect(f);
    }
    shape(node, at, volume, seconds, attack, out, pan);
    osc.start(at);
    osc.stop(at + seconds + 0.02);
  }
  function hiss(from, to, volume, seconds, { delay = 0, at, attack = 0.002, q = 0.9, out = bus, pan } = {}) {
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
    shape(f, at, volume, seconds, attack, out, pan);
    src.start(at, Math.random() * 0.8);
    src.stop(at + seconds + 0.02);
  }
  // At most one sound of a kind per gap, so sixty disks stay listenable.
  function free(key, gap) {
    if (ctx.currentTime - (lastOf[key] ?? -9) < gap) return false;
    lastOf[key] = ctx.currentTime;
    return true;
  }
  const climb = (list, gap, volume, type = 'triangle', seconds = 0.3) =>
    list.forEach((n, i) => note(type, hz(n), hz(n), volume, seconds, { delay: i * gap }));

  function play(e, crew) {
    if (!ctx || !enabled) return;
    const loud = crew > 16 ? 0.6 : 1,
      pan = (e.x ?? e.p?.x ?? 0) / 520;
    switch (e.kind) {
      case 'hit':
        if (!free(e.heavy ? 'heavy' : 'light', e.heavy ? 0.07 : 0.09)) break;
        if (e.heavy) {
          note('triangle', 330, 90, 0.26 * loud, 0.17, { pan });
          note('sine', 1480, 1300, 0.09 * loud, 0.22, { pan });
          hiss(2600, 900, 0.16 * loud, 0.07, { pan });
          if (e.chain > 1) note('square', hz(72 + Math.min(4, e.chain) * 3), hz(72 + Math.min(4, e.chain) * 3), 0.05, 0.14, { pan, cut: 2600 });
        } else note('triangle', 240, 130, 0.1 * loud, 0.09, { pan });
        break;
      case 'charge':
        if (free('charge', 0.16)) note('sawtooth', 110, 330, 0.045 * loud, 0.42, { attack: 0.3, cut: 900, pan });
        break;
      case 'dash':
        if (free('dash', 0.1)) hiss(500, 2600, 0.13 * loud, 0.26, { attack: 0.03, pan });
        break;
      case 'miss':
        note('square', 700, 170, 0.06, 0.4, { cut: 1800, pan });
        break;
      case 'cling':
        if (!free('cling', 0.12)) break;
        note('sine', 1240, 1180, 0.13 * loud, 0.4, { pan });
        note('sine', 1870, 1790, 0.07 * loud, 0.3, { pan });
        hiss(3400, 2000, 0.12 * loud, 0.05, { pan });
        break;
      case 'climb':
        if (free('climb', 0.12)) climb([67, 71, 76], 0.055, 0.1 * loud);
        break;
      case 'saved':
        if (free('saved', 0.2)) climb([72, 76, 79], 0.05, 0.1);
        break;
      case 'kick':
        note('triangle', 260, 60, 0.32, 0.2, { pan });
        hiss(1400, 400, 0.24, 0.12, { pan });
        break;
      case 'out':
        if (!free('out', 0.13)) break;
        note('sawtooth', 620, 60, 0.13 * loud, 0.62, { cut: 1500, pan });
        note('sine', 300, 40, 0.2 * loud, 0.6, { pan });
        break;
      case 'pulse':
        note('sine', 150, 32, 0.5, 0.65);
        hiss(260, 1500, 0.22, 0.5, { attack: 0.02, q: 0.5 });
        break;
      case 'piece':
        climb([62, 62, 69], 0.12, 0.12, 'sawtooth', 0.16);
        hiss(400, 3000, 0.1, 0.5, { attack: 0.3 });
        break;
      case 'break':
        if (!free('break', 0.08)) break;
        hiss(900, 180, 0.32, 0.4, { q: 0.5 });
        note('square', 120, 45, 0.12, 0.3, { cut: 700 });
        break;
      case 'vortex':
        note('sawtooth', 70, 620, 0.12, 1.7, { attack: 1.2, cut: 1300 });
        hiss(250, 3200, 0.2, 1.75, { attack: 1.4, q: 1.6 });
        break;
      case 'final':
        note('sine', 92, 30, 0.5, 1.5);
        climb([50, 57, 62, 69], 0.16, 0.11, 'sawtooth', 0.6);
        hiss(700, 120, 0.3, 1.2, { q: 0.4 });
        break;
      case 'aim':
        note('sawtooth', 82, 247, 0.1, 1.25, { attack: 1, cut: 1000 });
        hiss(300, 2400, 0.08, 1.25, { attack: 1.1, q: 2 });
        break;
      case 'go':
        hiss(500, 3400, 0.22, 0.4, { attack: 0.04 });
        break;
      case 'smash':
        note('sine', 210, 34, 0.55, 0.9);
        note('triangle', 520, 110, 0.24, 0.24);
        hiss(3000, 300, 0.36, 0.5, { q: 0.4 });
        note('sine', 1660, 1500, 0.1, 0.9);
        break;
      case 'teeter':
        note('sine', 990, 940, 0.06, 1, { attack: 0.3 });
        break;
      case 'tip':
        note('triangle', 760, 180, 0.14, 0.7);
        break;
      case 'steady':
        climb([69, 74, 78], 0.07, 0.12);
        break;
      case 'win':
        [
          [62, 66, 69],
          [64, 67, 71],
          [66, 69, 74],
          [74, 78, 81],
        ].forEach((chord, i) => {
          for (const n of chord)
            note('sawtooth', hz(n), hz(n), 0.07, i === 3 ? 1.5 : 0.24, { delay: 0.35 + i * 0.17, cut: 3200 });
        });
        hiss(5200, 3800, 0.14, 1.4, { delay: 0.86, attack: 0.01, q: 0.4 });
        note('sine', 73, 73, 0.3, 1.2, { delay: 0.86 });
        break;
    }
  }

  const ROOTS = [38, 38, 34, 36];
  // Sixteenth-note sequencer, a little ahead of the clock. It gains layers as the match heats
  // up; on the last platform only a pulse is left, and it stops while somebody hangs.
  function score(game) {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    if (!game || game.phase === 'win' || game.phase === 'done') {
      next = 0;
      band.gain.setTargetAtTime(0.0001, now, 0.05);
      return;
    }
    const battle = game.phase === 'battle',
      hush = !battle && (game.slow < 1 || game.alive.some((p) => p.state === 'cling' || p.teeter)),
      heat = battle ? Math.min(1, game.time / game.length) : 1;
    band.gain.setTargetAtTime(battle ? 0.95 : 1.1, now, 0.1);
    tone.frequency.setTargetAtTime(game.vortex ? 500 : battle ? 2200 + 5200 * heat : 5000, now, 0.12);
    if (!next || next < now - 0.3) {
      next = now + 0.05;
      beat = 0;
    }
    const bpm = battle ? 118 + 22 * heat : 104 + 10 * Math.min(3, game.round);
    while (next < now + 0.13) {
      const at = next,
        s = beat % 16,
        root = ROOTS[Math.floor(beat / 32) % 4],
        o = { at, out: band };
      if (hush) {
        // A heart, and nothing else.
        if (s % 8 === 0) note('sine', 62, 40, 0.5, 0.16, o);
        if (s % 8 === 2) note('sine', 56, 38, 0.32, 0.14, o);
      } else if (battle) {
        if (s % 4 === 0) note('sine', 125, 42, 0.42, 0.15, o);
        if (s % 8 === 4) hiss(1900, 1300, 0.18, 0.12, { at, out: band, q: 0.6 });
        if (s % 2 === 0 || heat > 0.55) note('sawtooth', hz(root + (s % 4 === 2 ? 12 : 0)), hz(root + (s % 4 === 2 ? 12 : 0)), 0.16, 0.13, { ...o, cut: 520 + 700 * heat });
        if (heat > 0.18 && s % 2 === 0) hiss(8000, 7000, 0.05, 0.04, { at, out: band });
        if (heat > 0.34) {
          const n = root + 24 + [0, 7, 12, 15, 12, 7, 19, 15][(beat + (beat >> 3)) % 8];
          if (s % 2 === 0 || heat > 0.75) note('square', hz(n), hz(n), 0.045, 0.12, { ...o, cut: 2400 });
        }
        if (game.piece && s % 8 === 0) note('sawtooth', hz(root + 31), hz(root + 30), 0.06, 0.3, { ...o, cut: 1500 });
      } else {
        if (s % 4 === 0) note('sine', 95, 38, 0.45, 0.18, o);
        if (s % 2 === 0) note('sawtooth', hz(26 + (s === 14 ? 1 : 0)), hz(26), 0.17, 0.16, { ...o, cut: 380 + 160 * game.round });
        if (s % 4 === 2) hiss(6500, 6000, 0.05, 0.05, { at, out: band });
        if (s === 0) note('triangle', hz(62 + Math.min(3, game.round)), hz(62 + Math.min(3, game.round)), 0.1, 1, { ...o, attack: 0.2 });
      }
      beat++;
      next += 15 / bpm;
    }
  }
  function go() {
    if (!ctx || !enabled) return;
    note('triangle', 392, 392, 0.17, 0.19);
    note('triangle', 784, 784, 0.17, 0.34, { delay: 0.11 });
  }
  return { enable, play, score, go };
})();
