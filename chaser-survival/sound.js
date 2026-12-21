const ChaseAudio = (() => {
  let ctx,
    bus,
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
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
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

  function cue(win = false) {
    if (!ctx || !enabled) return;
    (win ? [523, 659, 784, 1047] : [392, 784]).forEach((f, i) => {
      voice(f, f, 0.18, 0.36, 0, 0.105 * i);
      voice(f * 2, f * 2, 0.06, 0.29, 0, 0.105 * i);
    });
  }
  function play({ kind, p, heavy }) {
    if (!ctx || !enabled) return;
    const pan = (p.x - 600) / 760;
    if (kind === 'windup') return;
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
  return { enable, play, cue, rebound };
})();
