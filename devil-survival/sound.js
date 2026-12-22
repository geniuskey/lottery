const DevilSound = (() => {
  let ctx, volume, noise;
  function enable(on) {
    if (!ctx && on && window.AudioContext) {
      ctx = new AudioContext();
      volume = ctx.createGain();
      volume.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (!ctx) return;
    if (on) ctx.resume();
    volume.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.01);
  }
  function note(hz, end, duration, gain, kind = 'sine', delay = 0) {
    const at = ctx.currentTime + delay;
    const hiss = kind === 'noise';
    const src = hiss ? ctx.createBufferSource() : ctx.createOscillator();
    const tone = hiss ? ctx.createBiquadFilter() : src;
    if (hiss) {
      src.buffer = noise;
      tone.type = 'bandpass';
      src.connect(tone);
    } else src.type = kind;
    tone.frequency.setValueAtTime(hz, at);
    tone.frequency.exponentialRampToValueAtTime(end, at + duration * 0.8);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(gain, at + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    tone.connect(env).connect(volume);
    src.start(at);
    src.stop(at + duration);
  }
  function play(type, attack) {
    if (!ctx) return;
    if (type === 'win' || type === 'start') {
      (type === 'win' ? [392, 523, 659, 784, 1047] : [220, 165, 110]).forEach((n, i) =>
        note(n, n, 0.56, 0.32, 'triangle', i * 0.12),
      );
    } else if (type === 'aim') {
      note(88, 312, 0.84, 0.16, 'triangle');
    } else if (type === 'beep') note(750, 680, 0.115, 0.18);
    else if (type === 'launch') {
      note(280, 2400, 0.45, 0.48, 'noise');
      if (attack === 'wave') note(370, 72, 0.85, 0.44);
    } else if (type === 'impact') {
      note(143, 34, 0.57, 0.65);
      note(attack === 'bolts' ? 4100 : 640, 90, 0.65, 0.68, 'noise');
    } else if (type === 'hit' || type === 'ko') {
      note(272, 55, 0.21, 0.6, 'triangle');
      if (type === 'ko') note(780, 102, 0.45, 0.21, 'triangle');
    }
  }
  return { enable, play };
})();
