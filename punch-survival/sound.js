// Short synthesized transients, glove leather, body thump and resonant ring bell.
const Ringside = (() => {
  let ctx,
    bus,
    band,
    tone,
    murmur,
    noise,
    next = 0,
    beat = 0,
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
      // The compressor lets the first milliseconds through; the last gain keeps them below 1.
      const out = ctx.createGain();
      out.gain.value = 0.84;
      bus.connect(comp).connect(out).connect(ctx.destination);
      band = ctx.createGain();
      band.gain.value = 0.5;
      tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 9000;
      band.connect(tone).connect(bus);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      // The hall never goes completely quiet.
      const hall = ctx.createBufferSource(),
        color = ctx.createBiquadFilter();
      hall.buffer = noise;
      hall.loop = true;
      color.type = 'bandpass';
      color.frequency.value = 640;
      color.Q.value = 0.6;
      murmur = ctx.createGain();
      murmur.gain.value = 0;
      hall.connect(color).connect(murmur).connect(bus);
      hall.start();
    }
    if (!ctx) return;
    if (on) ctx.resume();
    bus.gain.setTargetAtTime(on ? 0.82 : 0, ctx.currentTime, 0.006);
  }
  function voice(freq, end, volume, seconds, pan, delay = 0, attack = 0.002, filtered = false) {
    const at = ctx.currentTime + delay;
    const source = filtered ? ctx.createBufferSource() : ctx.createOscillator();
    let node = source;
    if (filtered) {
      source.buffer = noise;
      node = ctx.createBiquadFilter();
      node.type = 'bandpass';
      node.Q.value = 0.78;
      source.connect(node);
    }
    node.frequency.setValueAtTime(freq, at);
    node.frequency.exponentialRampToValueAtTime(end, at + seconds * 0.66);
    const gain = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    stereo.pan.value = pan;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    node.connect(gain).connect(stereo).connect(bus);
    source.start(at);
    source.stop(at + seconds);
  }
  function bell(count = 1) {
    if (!ctx || !enabled) return;
    for (let i = 0; i < count; i++) {
      for (const [freq, level, len] of [
        [790, 0.18, 1.7],
        [805, 0.08, 1.4],
        [1224, 0.1, 1.2],
        [2100, 0.06, 0.9],
        [3270, 0.04, 0.36],
      ]) {
        voice(freq, freq * 0.998, level, len, 0, i * 0.28);
      }
      voice(3500, 1200, 0.28, 0.12, 0, i * 0.28, 0.001, true);
    }
  }
  // One note, straight or through a filter. `at` is absolute time for the sequencer.
  function note(type, from, to, volume, seconds, { at = ctx.currentTime, attack = 0.004, cut, out = bus } = {}) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    let node = osc;
    if (cut) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = cut;
      f.Q.value = 3;
      node = osc.connect(f);
    }
    node.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + seconds + 0.02);
  }
  function hiss(freq, volume, seconds, { at = ctx.currentTime, attack = 0.002, q = 0.8, to = freq, type = 'bandpass', out = bus } = {}) {
    const src = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    src.buffer = noise;
    src.loop = true;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, at);
    f.frequency.exponentialRampToValueAtTime(to, at + seconds);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    src.connect(f).connect(gain).connect(out);
    src.start(at, Math.random() * 0.8);
    src.stop(at + seconds + 0.02);
  }
  function crowd(volume, seconds = 1.6) {
    hiss(720, volume, seconds, { attack: seconds * 0.25, to: 1200 });
    hiss(1900, volume * 0.35, seconds * 0.9, { attack: seconds * 0.2, q: 1.3 });
  }
  const rise = (list, gap, volume, type = 'triangle') =>
    list.forEach((hz, i) => note(type, hz, hz, volume, 0.3, { at: ctx.currentTime + i * gap }));
  const lastOf = {};
  // At most one sound of a kind per gap, so thirty-six boxers stay listenable.
  function free(key, gap) {
    if (ctx.currentTime - (lastOf[key] ?? -9) < gap) return false;
    lastOf[key] = ctx.currentTime;
    return true;
  }
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  // Sixteenth-note sequencer, a little ahead of the clock. The brawl swings, the title bout
  // drives, and while somebody is counted out only a heart is left.
  function score(game) {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime,
      phase = game?.phase,
      hush = !!game?.hush,
      tense = !!game?.pair;
    murmur.gain.setTargetAtTime(
      !game || phase === 'done' ? 0 : hush ? 0.035 : phase === 'win' ? 0.12 : phase === 'bout' ? 0.085 : 0.06,
      now,
      0.25,
    );
    tone.frequency.setTargetAtTime(game && game.slow < 0.9 ? 480 : 9000, now, 0.05);
    if (!game || phase === 'win' || phase === 'done') {
      next = beat = 0;
      return;
    }
    if (!next || next < now - 0.2) next = now + 0.04;
    const u = Math.min(1, game.time / game.length),
      bout = phase === 'bout',
      bpm = hush ? 104 : tense ? 120 : phase === 'walk' ? 88 : bout ? 138 : 108 + 20 * u,
      len = 60 / bpm / 4,
      hot = !!game.piece || bout;
    const riff = [40, 0, 0, 40, 0, 43, 0, 40, 0, 0, 45, 0, 43, 0, 38, 0],
      riff2 = [40, 40, 0, 40, 47, 0, 45, 43, 40, 40, 0, 40, 43, 0, 45, 46];
    while (next < now + 0.13) {
      const i = beat % 16,
        bar = Math.floor(beat / 16),
        o = { at: next, out: band };
      if (hush) {
        if (i % 8 === 0 || i % 8 === 2) note('sine', 82, 40, i % 8 ? 0.5 : 0.85, 0.2, o);
        if (i === 0) for (const k of [0, 6]) note('sawtooth', hz(40 + k), hz(40 + k), 0.09, len * 15, { ...o, attack: 0.4, cut: 380 });
      } else if (tense) {
        // The band stops; one string climbs with the raised fist.
        if (i % 4 === 0) note('sine', 86, 40, 0.8, 0.18, o);
        note('sawtooth', hz(52 + (beat % 24)), hz(52.4 + (beat % 24)), 0.07, len * 1.5, { ...o, cut: 1200 });
      } else if (phase === 'walk') {
        if (i % 8 === 0) note('sine', 96, 48, 0.95, 0.5, o);
        if (i > 11) hiss(190, 0.35, 0.12, { ...o, q: 0.6 });
        if (i === 0) for (const k of [0, 7, 12, 15]) note('sawtooth', hz(40 + k + (bar % 2) * 3), hz(40 + k + (bar % 2) * 3), 0.1, len * 15, { ...o, attack: 0.15, cut: 900 });
      } else {
        const kick = bout ? i % 4 === 0 : [0, 6, 10].includes(i);
        if (kick) note('sine', 150, 42, 0.95, 0.17, o);
        if (i % 8 === 4) {
          hiss(1900, 0.5, 0.14, { ...o, q: 0.7 });
          note('triangle', 205, 120, 0.3, 0.1, o);
        }
        if (i % 2 === 0 || hot) hiss(8200, i % 4 ? 0.08 : 0.15, 0.035, { ...o, type: 'highpass' });
        const bass = (bar % 2 ? riff2 : riff)[i];
        if (bass) note('sawtooth', hz(bass - 12), hz(bass - 12), 0.4, 0.16, { ...o, cut: 420 + 700 * u });
        if (hot && bass) note('sawtooth', hz(bass + 12), hz(bass + 12), 0.13, 0.11, { ...o, cut: 2100 });
        // Brass calls out every other bar.
        if (bar % 2 && (i === 0 || i === 3 || i === 6)) for (const k of [0, 3, 7]) note('sawtooth', hz(64 + k), hz(64 + k), 0.055 + 0.03 * u, 0.15, { ...o, cut: 2600, attack: 0.012 });
        if (bout && i % 2 === 0) note('square', hz([76, 79, 83, 79, 76, 74, 71, 74][i / 2]), hz([76, 79, 83, 79, 76, 74, 71, 74][i / 2]), 0.035, 0.12, { ...o, cut: 3000 });
      }
      next += len;
      beat++;
    }
  }
  function play(e, crew = 6) {
    if (!ctx || !enabled) return;
    const few = crew <= 14,
      soft = few ? 1 : 0.45,
      who = e.b || e.f || e.a,
      pan = who ? Math.max(-1, Math.min(1, (who.x - 600) / 950)) : 0;
    switch (e.kind) {
      case 'swing':
        if (ctx.currentTime - last > 0.05) voice(650, 1800, 0.085, 0.15, pan, 0, 0.052, true);
        break;
      case 'hit': {
        if (ctx.currentTime - last < 0.035 && !e.heavy) return;
        last = ctx.currentTime;
        const force = (e.block ? 0.38 : e.heavy ? 1 : 0.66) * (few ? 1 : 0.6);
        voice(e.heavy ? 152 : 212, e.heavy ? 43 : 73, 0.64 * force, 0.19, pan);
        voice(e.block ? 950 : 3400, 800, 0.74 * force, 0.082, pan, 0, 0.001, true);
        voice(460, 105, 0.92 * force, 0.23, pan, 0.005, 0.008, true);
        if (e.heavy) voice(1800, 290, 0.19, 0.35, pan, 0.045, 0.009, true);
        if (e.counter && few && free('counter', 0.3)) rise([1175, 1568], 0.05, 0.1);
        break;
      }
      case 'dodge':
        if (few && free('dodge', 0.15)) hiss(900, 0.2, 0.16, { to: 3200 });
        break;
      case 'rope':
        if (free('rope', 0.07)) {
          note('triangle', 118, 74, 0.5 * soft, 0.4);
          note('sawtooth', 236, 150, 0.12 * soft, 0.22, { cut: 1200 });
        }
        break;
      case 'spring':
        if (free('spring', 0.08)) hiss(500, 0.3 * soft, 0.3, { to: 2600, attack: 0.03 });
        break;
      case 'daze':
        if (few && free('daze', 0.4)) for (let i = 0; i < 4; i++) note('sine', i % 2 ? 1180 : 1480, i % 2 ? 1120 : 1400, 0.08, 0.14, { at: ctx.currentTime + i * 0.12 });
        break;
      case 'burn':
        if (free('burn', 0.2)) {
          hiss(300, 0.45, 0.6, { to: 2600, attack: 0.05 });
          rise([392, 523, 659, 784], 0.05, 0.13, 'sawtooth');
        }
        break;
      case 'down':
        if (free('down', 0.08)) {
          voice(105, 33, 0.6 * soft, 0.4, pan);
          hiss(420, 0.5 * soft, 0.25, { to: 120 });
          if (few) crowd(0.2, 1.3);
        }
        break;
      case 'count':
        if (!few || !free('count', 0.1)) break;
        // The referee's hand on the mat, and the hall counting along.
        note('square', e.n > 7 ? 330 : 262, e.n > 7 ? 320 : 255, 0.06 + e.n * 0.005, 0.12, { cut: 1500 });
        voice(180, 70, 0.4, 0.12, 0);
        hiss(760 + e.n * 25, 0.1 + e.n * 0.02, 0.24, { attack: 0.02, q: 1.6 });
        if (e.n >= 10) bell(1);
        break;
      case 'try':
        if (few && free('try', 0.3)) crowd(0.14, 0.9);
        break;
      case 'up':
        if (few && free('up', 0.15)) {
          crowd(0.36, 1.8);
          rise([523, 659, 784, 1047], 0.06, 0.16);
        }
        break;
      case 'ko':
        if (free('ko', 0.12)) {
          voice(780, 280, 0.2 * soft, 0.94, pan, 0.03, 0.19, true);
          note('sawtooth', 220, 82, 0.13 * soft, 0.6, { cut: 900 });
        }
        break;
      case 'piece':
        if (e.type === 'mob') for (let i = 0; i < 3; i++) note('sawtooth', 415, 392, 0.13, 0.2, { at: ctx.currentTime + i * 0.24, cut: 1900 });
        else rise([330, 392, 494, 659], 0.07, 0.13, 'sawtooth');
        crowd(0.22, 1.4);
        break;
      case 'survived':
        rise([659, 784, 1047], 0.07, 0.15);
        crowd(0.32, 1.6);
        break;
      case 'round':
        bell(2);
        crowd(0.2, 1.5);
        break;
      case 'final':
        bell(3);
        crowd(0.34, 2.8);
        break;
      case 'fight':
        bell(1);
        crowd(0.3, 1.4);
        break;
      case 'charge':
        hiss(180, 0.34, 1.6, { to: 1500, attack: 1.2 });
        break;
      case 'go':
        hiss(500, 0.45, 0.4, { to: 3600, attack: 0.06 });
        break;
      case 'clash':
        voice(130, 26, 0.7, 0.9, 0);
        hiss(2600, 0.5, 0.5, { to: 140, q: 0.5 });
        note('sawtooth', 98, 40, 0.3, 0.8, { cut: 700 });
        crowd(0.44, 2.4);
        break;
      case 'win':
        bell(3);
        crowd(0.5, 4);
        for (const [d, n] of [[0, 67], [0.14, 67], [0.28, 67], [0.42, 72], [0.78, 70], [0.98, 72], [1.18, 79]])
          for (const [k, v] of [[0, 0.12], [-12, 0.12], [4, 0.06]])
            note(k ? 'triangle' : 'sawtooth', hz(n + k), hz(n + k), v, 0.42, { at: ctx.currentTime + 0.25 + d, cut: 3200 });
        break;
    }
  }
  return { enable, bell, play, score, node: () => (ctx ? { ctx, bus } : null) };
})();
