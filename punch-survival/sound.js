// Short synthesized transients, glove leather, body thump and resonant ring bell.
const Ringside = (() => {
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
  function play(e) {
    if (!ctx || !enabled) return;
    const pan = (e.f.x - 600) / 950;
    if (e.kind === 'swing') {
      if (ctx.currentTime - last > 0.05) voice(650, 1800, 0.085, 0.15, pan, 0, 0.052, true);
      return;
    }
    if (e.kind === 'ko') {
      voice(105, 33, 0.6, 0.4, pan);
      voice(780, 280, 0.21, 0.94, pan, 0.03, 0.19, true);
      return;
    }
    if (ctx.currentTime - last < 0.035 && !e.heavy) return;
    last = ctx.currentTime;
    const force = e.block ? 0.38 : e.heavy ? 1 : 0.66;
    voice(e.heavy ? 152 : 212, e.heavy ? 43 : 73, 0.64 * force, 0.19, pan);
    voice(e.block ? 950 : 3400, 800, 0.74 * force, 0.082, pan, 0, 0.001, true);
    voice(460, 105, 0.92 * force, 0.23, pan, 0.005, 0.008, true);
    if (e.heavy) voice(1800, 290, 0.19, 0.35, pan, 0.045, 0.009, true);
  }
  return { enable, bell, play };
})();
