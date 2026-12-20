const RelaySound = (() => {
  let ctx,
    bus,
    noise,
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

  function play(effect, pan = 0) {
    if (!enabled || !ctx) return;
    switch (effect) {
      case 'launch':
        voice(220, 880, 0.17, 0.32, 0);
        voice(440, 1320, 0.07, 0.26, 0, 0.06);
        break;
      case 'pass':
        voice(550, 2300, 0.24, 0.24, pan, 0, 0.062, true);
        break;
      case 'hold':
        voice(230, 80, 0.3, 0.16, pan);
        voice(2800, 500, 0.2, 0.095, pan, 0, 0.002, true);
        break;
      case 'tick':
        voice(900, 750, 0.09, 0.08, pan);
        break;
      case 'urgent':
        voice(1580, 1320, 0.13, 0.075, pan);
        break;
      case 'blast':
        voice(160, 36, 0.88, 0.66, pan);
        voice(5200, 320, 0.85, 0.48, pan, 0, 0.002, true);
        voice(770, 75, 1.15, 0.94, pan, 0.02, 0.044, true);
        voice(140, 45, 0.48, 0.65, pan, 0.075);
        break;
      case 'win':
        [392, 523, 659, 784, 1047].forEach((hz, i) => {
          voice(hz, hz, 0.18, 0.5, 0, i * 0.095);
          voice(hz / 2, hz / 2, 0.12, 0.55, 0, i * 0.095);
        });
    }
  }
  return { enable, play };
})();
