'use strict';

// Drums for the chant, a room full of noise, and a bass line that thins out into a heartbeat.
class RpsSound {
  constructor(enabled) { this.enabled = enabled; this.step = 0; this.next = 0; }
  init() {
    if (!this.enabled) return;
    if (!this.context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      const c = this.context = new Audio();
      this.master = c.createGain();
      const limiter = c.createDynamicsCompressor();
      limiter.threshold.value = -12; limiter.ratio.value = 8; limiter.attack.value = .003; limiter.release.value = .2;
      this.master.connect(limiter).connect(c.destination);
      this.music = c.createGain(); this.music.gain.value = .46; this.music.connect(this.master);
      this.noise = c.createBuffer(1,c.sampleRate*2,c.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i=0;i<data.length;i++) data[i] = Math.random()*2-1;
      const bed = c.createBufferSource(), band = c.createBiquadFilter();
      bed.buffer = this.noise; bed.loop = true; band.type = 'bandpass'; band.frequency.value = 560; band.Q.value = .5;
      this.room = c.createGain(); this.room.gain.value = 0;
      bed.connect(band).connect(this.room).connect(this.master); bed.start();
    }
    this.master.gain.value = .6;
    if (this.context.state === 'suspended') this.context.resume();
  }
  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) { this.init(); this.tone(620,.1,'sine',.1); } else if (this.context) this.master.gain.value = 0;
  }
  rest() { this.next = 0; if (this.context) this.room.gain.setTargetAtTime(0,this.context.currentTime,.15); }
  ramp(node, from, to, at, duration) { node.setValueAtTime(from,at); node.exponentialRampToValueAtTime(to,at+duration); }
  envelope(level, at, duration, attack, bus) {
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0,at); gain.gain.linearRampToValueAtTime(level,at+Math.min(attack,duration*.8)); gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
    gain.connect(bus);
    return gain;
  }
  tone(hz, duration=.1, type='sine', level=.1, delay=0, {to=hz, attack=.004, at=0, bus=this.master}={}) {
    if (!this.enabled || !this.context) return;
    const start = (at || this.context.currentTime)+delay, o = this.context.createOscillator();
    o.type = type; this.ramp(o.frequency,hz,to,start,duration);
    o.connect(this.envelope(level,start,duration,attack,bus)); o.start(start); o.stop(start+duration);
  }
  hiss(from, to, duration, level, delay=0, {q=1, attack=.004, at=0, bus=this.master}={}) {
    if (!this.enabled || !this.context) return;
    const start = (at || this.context.currentTime)+delay, s = this.context.createBufferSource(), f = this.context.createBiquadFilter();
    s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; this.ramp(f.frequency,from,to,start,duration);
    s.connect(f).connect(this.envelope(level,start,duration,attack,bus)); s.start(start,Math.random()); s.stop(start+duration);
  }
  chime(list, gap, level, type='triangle', delay=0) { list.forEach((hz,i) => this.tone(hz,.32,type,level,delay+i*gap)); }
  crowd(level, seconds, high=1) { this.hiss(620*high,470*high,seconds,level,0,{q:.6,attack:seconds*.18}); this.hiss(1500*high,1080*high,seconds*.85,level*.65,.03,{q:1.1,attack:seconds*.2}); }
  gasp() { this.hiss(850,1900,.42,.34,0,{q:1.4,attack:.3}); }
  groan() { for (const hz of [230,196,262]) this.tone(hz,.8,'sawtooth',.045,0,{to:hz*.72,attack:.15}); this.hiss(700,320,.9,.28,0,{q:.8,attack:.2}); }
  drum(level=1, hz=120) { this.tone(hz,.24,'sine',.55*level,0,{to:42}); this.hiss(1500,300,.07,.3*level); }
  smash(level=1) { this.tone(95,.42,'sine',.6*level,0,{to:34}); this.hiss(2600,240,.2,.6*level); }

  handle(e, m) {
    if (!this.enabled || !this.context) return;
    switch (e.type) {
      case 'round': this.tone(e.kind === 'sudden' ? 185 : 392,.3,'triangle',.12); if (e.kind !== 'ref') { this.drum(.7,90); this.tone(294,.4,'sawtooth',.06,.1); } break;
      case 'arena': this.chime([392,494,587,784],.08,.14); this.crowd(.36,1.6); break;
      case 'chant': { const up = e.n*70+(m.duel ? Math.min(4,m.duel.ties)*30 : 0); this.drum(.8+.2*e.n,120+e.n*20); this.tone(262+up,.16,'triangle',.13); this.tone(392+up,.12,'square',.035); if (m.cast.length > 8) this.hiss(700+e.n*200,520,.24,.24,0,{q:.8,attack:.05}); break; }
      case 'feint': this.gasp(); this.tone(700,.25,'triangle',.12,0,{to:1300}); break;
      case 'throw': this.smash(.85); this.chime([523,784],.05,.12); break;
      case 'pairs': this.smash(.6); this.chime([440,554],.09,.12); break;
      case 'drop': for (let i=0;i<4;i++) this.drum(.35,90+i*16); this.tone(220,.5,'sawtooth',.06,0,{to:440,attack:.3}); break;
      case 'sweep': { this.groan(); const n = Math.min(26,e.out); for (let i=0;i<n;i++) { const at = .14+i/n*.75; this.tone(300-i*4,.07,'triangle',.1,at,{to:120}); this.hiss(900,300,.05,.12,at); } this.crowd(.3,1.4,1.2); break; }
      case 'again': this.chime([440,440],.14,.13); this.crowd(.2,.9); break;
      case 'doubt': this.gasp(); for (let i=0;i<6;i++) this.tone(i%2 ? 620 : 560,.07,'triangle',.08,i*.1); break;
      case 'switched': if (e.saved) this.chime([659,880,1175],.06,.13); else this.tone(420,.5,'triangle',.15,0,{to:140}); break;
      case 'late': this.tone(300,.3,'triangle',.12,.05,{to:620}); break;
      case 'tattle': for (const d of [0,.22]) { this.tone(2350,.2,'square',.05,.25+d,{to:2250}); this.hiss(3300,3000,.2,.3,.25+d,{q:6}); } this.gasp(); break;
      case 'unseen': this.chime([988,784,1047],.08,.09); break;
      case 'verdict': if (e.lose.length) { for (let i=0;i<Math.min(4,e.lose.length);i++) { this.tone(880-i*60,.16,'triangle',.12,i*.07,{to:240}); this.hiss(3200,900,.09,.2,i*.07,{q:2}); } } else this.crowd(.3,1); break;
      case 'steal': this.hiss(400,2400,.4,.24,.1,{attack:.2}); this.chime([784,1047,1319,1568],.07,.14,'triangle',.45); this.crowd(.4,1.5,1.2); break;
      case 'doom': this.tone(110,.9,'sawtooth',.13,0,{to:92}); this.gasp(); break;
      case 'picked': this.chime([659,880],.07,.13); break;
      case 'out': this.groan(); this.tone(180,.5,'triangle',.16,0,{to:60}); break;
      case 'revival': this.chime([330,440,554,659],.1,.13); this.crowd(.34,1.5); break;
      case 'back': this.chime([523,659,784,1047,1319],.07,.14); this.crowd(.5,1.8,1.2); break;
      case 'seats': this.chime([392,523],.14,.13); break;
      case 'seated': this.chime([523,659,784,1047],.08,.14); this.crowd(.46,1.7,1.15); break;
      case 'duel': this.drum(.8,95); this.tone(196,.4,'sawtooth',.07); break;
      case 'final': for (let i=0;i<3;i++) this.tone(131*1.12**i,.44,'sawtooth',.11,i*.24); this.smash(.8); this.crowd(.42,2.4); break;
      case 'set': if (e.all) { this.tone(70,1.4,'sine',.5,0,{to:36}); this.gasp(); } else this.drum(.7,95); break;
      case 'clash': this.smash(.7+e.heat*.1); if (e.heat > 1) this.tone(180,.9,'sawtooth',.05,0,{to:260,attack:.4}); break;
      case 'fingers': this.tone(330,e.heat > 2 ? .9 : .3,'triangle',.11,0,{to:740,attack:.05}); for (let i=0;i<(e.heat > 2 ? 7 : 2);i++) this.hiss(4200,3600,.025,.16,i*.12,{q:4}); break;
      case 'tie': this.tone(330+e.n*40,.4,'square',.05); this.chime([330+e.n*40,440+e.n*50],.12,.14); this.crowd(.26+.05*Math.min(4,e.n),1.1,1+.08*e.n); break;
      case 'point': this.smash(1); this.hiss(4800,500,.25,.35,.03); this.chime([587,784,988],.07,.14,'triangle',.08); this.crowd(.5,1.8,1.15); break;
      case 'win': [[0,523],[.13,523],[.26,523],[.39,784],[.75,698],[.93,784],[1.12,1047]].forEach(([d,hz]) => { this.tone(hz,.4,'sawtooth',.08,d); this.tone(hz/2,.4,'triangle',.16,d); this.tone(hz*1.25,.4,'triangle',.08,d); }); this.crowd(.6,3.2,1.15); break;
      case 'done': this.rest(); break;
    }
  }
  // Called every frame; writes the next notes 0.13 s ahead.
  score(m) {
    if (!this.enabled || !this.context) return;
    const now = this.context.currentTime, d = m.phase === 'duel' ? m.duel : null, tense = d ? d.heat : ['two','sudden','contest'].includes(m.kind) ? 1 : 0;
    const hush = d && d.heat > 1 && ['clash','fingers','chant2'].includes(m.beat.name);
    this.room.gain.setTargetAtTime(hush ? .006 : tense > 1 ? .03 : .075,now,.1);
    if (m.phase === 'win' || m.phase === 'done') { this.next = 0; return; }
    if (!this.next || this.next < now-.2) this.next = now+.04;
    const bpm = d ? 96+tense*8+Math.min(4,d.ties)*7 : m.phase === 'crowd' ? 126 : 114+Math.min(16,m.round*2), len = 60/bpm/4, hz = n => 440*2**((n-69)/12);
    while (this.next < now+.13) {
      const i = this.step%16, bar = Math.floor(this.step/16)%4, o = {at:this.next, bus:this.music}, root = (tense ? [40,40,41,39] : [40,40,43,45])[bar];
      if (hush) { if (i%8 === 0 || i%8 === 2) this.tone(74,.2,'sine',i%8 ? .55 : .95,0,{...o,to:38}); }
      else if (tense) {
        if (i%8 === 0 || i%8 === 3) this.tone(130,.16,'sine',.8,0,{...o,to:42});
        if (i%2 === 0) this.hiss(7600,7000,.03,.13,0,{...o,q:3});
        if (i%4 === 2) this.tone(hz(root+12),.14,'triangle',.34,0,o);
        if (i === 0) for (const k of [0,3,6]) this.tone(hz(root+12+k),len*15,'sawtooth',.03+.008*tense,0,{...o,to:hz(root+12+k)*1.01,attack:len*5});
      } else {
        if (i%4 === 0) this.tone(140,.15,'sine',.8,0,{...o,to:44});
        if (i%8 === 4) this.hiss(1900,1300,.12,.42,0,{...o,q:.7});
        if (i%2) this.hiss(8200,7800,.03,.14,0,{...o,q:2});
        if ([0,3,6,10,12].includes(i)) this.tone(hz(root),.16,'triangle',.5,0,o);
        const tune = [0,0,7,0,12,0,10,0,7,0,5,0,7,3,0,0][i]; if (tune && bar%2) this.tone(hz(root+24+tune),.13,'square',.045,0,o);
        if (i%4 === 2) this.tone(hz(root+24+[0,3,7,10][i>>2]),.12,'triangle',.13,0,o);
      }
      this.next += len; this.step++;
    }
  }
}
