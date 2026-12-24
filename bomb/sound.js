const RelaySound = (() => {
  let ctx,
    bus,
    noise,
    music,
    muffle,
    step = 0,
    due = 0,
    last = {},
    enabled = false;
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
      // The music has its own lane, so that slow motion can put it behind a wall.
      music = ctx.createGain();
      music.gain.value = 0.62;
      muffle = ctx.createBiquadFilter();
      muffle.type = 'lowpass';
      muffle.frequency.value = 9000;
      music.connect(muffle).connect(bus);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (!ctx) return;
    if (on) ctx.resume();
    bus.gain.setTargetAtTime(on ? 0.82 : 0, ctx.currentTime, 0.006);
  }
  function voice(freq, end, volume, seconds, pan, delay = 0, attack = 0.002, filtered = false, { when, to = bus, type = 'sine', q = 0.78 } = {}) {
    const at = when ?? ctx.currentTime + delay;
    const source = filtered ? ctx.createBufferSource() : ctx.createOscillator();
    let node = source;
    if (filtered) {
      source.buffer = noise;
      node = ctx.createBiquadFilter();
      node.type = 'bandpass';
      node.Q.value = q;
      source.connect(node);
    } else source.type = type;
    node.frequency.setValueAtTime(freq, at);
    node.frequency.exponentialRampToValueAtTime(end, at + seconds * 0.66);
    const gain = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    stereo.pan.value = pan;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    node.connect(gain).connect(stereo).connect(to);
    source.start(at);
    source.stop(at + seconds);
  }

  // At most one sound of a kind per gap, so thirty-six players stay listenable.
  function room(key, gap) {
    if (ctx.currentTime - (last[key] ?? -9) < gap) return false;
    last[key] = ctx.currentTime;
    return true;
  }
  const hit = (from, to, level, length, pan, delay = 0, q = 0.78) => voice(from, to, level, length, pan, delay, 0.002, true, { q });
  const tone = (from, to, level, length, pan, delay = 0, type = 'triangle') => voice(from, to, level, length, pan, delay, 0.004, false, { type });
  const clank = (level, pan = 0, delay = 0) => {
    tone(1240, 1180, 0.1 * level, 0.22, pan, delay, 'square');
    tone(1870, 1790, 0.12 * level, 0.16, pan, delay);
    hit(4200, 2400, 0.3 * level, 0.08, pan, delay, 2);
  };
  const crowd = (level, length = 1.6) => {
    voice(700, 1250, level, length, 0, 0, length * 0.3, true);
    voice(1900, 1500, level * 0.4, length, 0, 0, length * 0.25, true);
  };
  function boom(size, pan) {
    voice(160, 36, 0.88 * size, 0.66, pan);
    hit(5200, 320, 0.85 * size, 0.48, pan);
    voice(770, 75, 1.15 * size, 0.94, pan, 0.02, 0.044, true);
    voice(140, 45, 0.48 * size, 0.65, pan, 0.075);
  }
  function play(effect, pan = 0, e = {}) {
    if (!enabled || !ctx) return;
    switch (effect) {
      case 'go':
        tone(440, 880, 0.2, 0.3, 0);
        clank(1, 0, 0.05);
        crowd(0.12, 1.4);
        break;
      case 'round':
        voice(220, 880, 0.17, 0.32, 0);
        voice(440, 1320, 0.07, 0.26, 0, 0.06);
        if (e.theme === 'giant') tone(110, 62, 0.4, 0.8, 0, 0, 'sawtooth');
        if (e.theme === 'dud') [740, 622, 523].forEach((hz, i) => tone(hz, hz * 0.98, 0.1, 0.24, 0, i * 0.12));
        if (e.theme === 'twin' || (!e.theme && e.bombs > 1 && e.n > 1)) for (let i = 0; i < 3; i++) tone(620, 600, 0.12, 0.14, 0, i * 0.18, 'square');
        break;
      case 'serve':
        for (let i = 0; i < 3; i++) tone(523 * 1.12 ** i, 523 * 1.12 ** i, 0.14, 0.2, 0, i * 0.15, 'sawtooth');
        crowd(0.16, 2);
        break;
      case 'pass':
      case 'duck':
        if (room('pass', 0.05)) voice(550, 2300, 0.24, 0.24, pan, 0, 0.062, true);
        break;
      case 'catch':
        if (!room('catch', 0.05)) break;
        voice(230, 80, 0.3, 0.16, pan);
        voice(2800, 500, 0.2, 0.095, pan, 0, 0.002, true);
        if (e.tips) [784, 1047].forEach((hz, i) => tone(hz, hz, 0.13, 0.16, pan, i * 0.07));
        break;
      case 'feint':
        if (room('feint', 0.1)) tone(520, 1180, 0.13, 0.16, pan, 0, 'square');
        break;
      case 'bat':
        if (!room('bat', 0.05)) break;
        voice(190, 60, 0.5, 0.12, pan);
        hit(2600, 700, 0.5, 0.09, pan);
        voice(700, 3200, 0.22, 0.2, pan, 0.02, 0.03, true);
        break;
      case 'juggle':
        if (room('juggle', 0.08)) for (let i = 0; i < 4; i++) tone(420 + i * 60, 300, 0.12, 0.08, pan, i * 0.12);
        break;
      case 'drop':
        if (room('drop', 0.1)) clank(1.1, pan);
        break;
      case 'kick':
        if (room('kick', 0.08)) {
          voice(150, 50, 0.55, 0.16, pan);
          clank(0.5, pan, 0.01);
        }
        break;
      case 'shield':
        if (room('shield', 0.1)) tone(300, 900, 0.16, 0.18, pan, 0, 'sawtooth');
        break;
      case 'clash':
        clank(1.6, pan);
        break;
      case 'dud':
        hit(3800, 300, 0.36, 0.7, pan);
        tone(520, 130, 0.14, 0.6, pan);
        break;
      case 'relight':
        hit(900, 6500, 0.6, 0.35, pan);
        tone(260, 1500, 0.22, 0.3, pan, 0, 'sawtooth');
        crowd(0.24, 0.9);
        break;
      case 'tick':
        voice(900, 750, 0.07, 0.08, pan);
        break;
      case 'urgent':
        voice(1580, 1320, 0.11, 0.075, pan);
        break;
      case 'blast':
        if (room('blast', 0.06)) boom(e.last ? 1.1 : e.giant ? 1.05 : 0.85, pan);
        if (e.last) crowd(0.4, 2.4);
        break;
      case 'singe':
        if (room('singe', 0.12)) tone(700, 240, 0.1, 0.3, pan);
        break;
      case 'out':
        if (room('out', 0.12)) tone(1100, 180, 0.15, 0.85, pan, 0.08);
        break;
      case 'cling':
        if (room('cling', 0.2)) {
          clank(0.7, pan);
          crowd(0.18, 1);
        }
        break;
      case 'back':
        if (room('back', 0.2)) [587, 784, 1047].forEach((hz, i) => tone(hz, hz, 0.13, 0.2, pan, i * 0.07));
        break;
      case 'splash':
      case 'sink':
        if (room('splash', 0.12)) hit(500, 160, effect === 'sink' ? 0.9 : 0.4, 0.6, pan);
        break;
      case 'shutter':
        hit(300, 90, 0.8, 0.55, 0);
        clank(1.4, 0, 0.5);
        voice(90, 40, 0.8, 0.4, 0, 0.5);
        hit(200, 420, 0.5, 0.5, 0, 1.35);
        break;
      case 'hang':
        clank(1, pan);
        break;
      case 'slip':
        hit(3400, 900, 0.4, 0.2, pan, 0, 3);
        tone(900, 520, 0.18, 0.24, pan);
        crowd(0.2, 0.7);
        break;
      case 'regrip':
        clank(0.7, pan);
        tone(587, 880, 0.15, 0.2, pan);
        break;
      case 'edge':
        for (let i = 0; i < 6; i++) tone(i % 2 ? 700 : 830, i % 2 ? 690 : 815, 0.1, 0.12, 0, i * 0.17);
        break;
      case 'fall':
        tone(1300, 170, 0.28, 1.3, pan);
        crowd(0.4, 2);
        break;
      case 'win':
        [392, 523, 659, 784, 1047].forEach((hz, i) => {
          voice(hz, hz, 0.18, 0.5, 0, i * 0.095);
          voice(hz / 2, hz / 2, 0.12, 0.55, 0, i * 0.095);
        });
        [784, 988, 1047].forEach((hz) => tone(hz, hz, 0.1, 1.1, 0, 0.56, 'sawtooth'));
        crowd(0.4, 3);
    }
  }
  // A foundry beating faster and faster. It stops dead when the fuse goes out, and only a
  // heart is left while two people hang from the girder. Looks 0.14 s ahead.
  function score(m) {
    if (!enabled || !ctx) return;
    const now = ctx.currentTime,
      final = m.phase === 'final',
      hang = m.phase === 'hang',
      on = m.phase === 'round' || m.phase === 'rest' || final || hang,
      dark = m.bombs.some((b) => !b.done && !b.lit),
      hot = m.bombs.some((b) => !b.done && b.hot);
    muffle.frequency.setTargetAtTime(m.slow < 0.9 ? 420 : 9000, now, 0.04);
    if (!on) {
      step = due = 0;
      return;
    }
    if (due < now - 0.2) due = now + 0.04;
    const u = Math.min(1, final ? m.t / m.rally : Math.max(0, m.time) / m.pace.main),
      bpm = hang ? 96 : final ? 138 + 62 * u : 116 + 24 * u,
      len = 60 / bpm / 4,
      hz = (n) => 440 * 2 ** ((n - 69) / 12),
      put = (from, to, level, length, type = 'sine') => voice(from, to, level, length, 0, 0, 0.004, false, { when: due, to: music, type }),
      rattle = (from, to, level, length, q = 1) => voice(from, to, level, length, 0, 0, 0.002, true, { when: due, to: music, q });
    while (due < now + 0.14) {
      const i = step % 16,
        bar = Math.floor(step / 16);
      if (hang || dark) {
        if (i % 8 === 0 || i % 8 === 2) put(76, 40, i % 8 ? 0.6 : 0.95, 0.2);
        if (hang && i % 4 === 0) put(hz([69, 72, 71, 75][(step >> 2) % 4]), hz([69, 72, 71, 75][(step >> 2) % 4]), 0.1, 0.4, 'triangle');
      } else {
        const root = [40, 40, 43, 38][bar % 4] + (final ? 2 : 0);
        if (i % 4 === 0) put(140, 42, 0.85, 0.16);
        if (i % 8 === 4) {
          rattle(2300, 1500, 0.55, 0.12);
          put(1240, 1180, 0.05, 0.16, 'square');
        }
        if (i % 2 || final) rattle(7600, 8200, i % 2 ? 0.16 : 0.1, 0.035);
        if (i % 2 === 0 || i === 15) put(hz(root), hz(root), 0.22, 0.13, 'sawtooth');
        if (u > 0.25 || final || hot) {
          const arp = [0, 7, 12, 15, 12, 7, 10, 14][i % 8];
          put(hz(root + 24 + arp), hz(root + 24 + arp), hot || final ? 0.1 : 0.06, 0.11, 'triangle');
        }
        if (hot && i % 4 === 2) put(hz(root + 37), hz(root + 36), 0.05, 0.16, 'square');
      }
      due += len;
      step++;
    }
  }
  return { enable, play, score };
})();
