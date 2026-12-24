'use strict';

// Everything is synthesised: whoosh, thud, steel, a breathing hall and a small sequencer
// that tightens from round to round and leaves only a heartbeat when it counts.
class DartSound {
  constructor(enabled) {
    this.enabled = enabled;
    this.step = 0; this.next = 0; this.beat = 0;
  }
  unlock() {
    if (!this.enabled || !window.AudioContext) return;
    if (!this.ctx) {
      const ctx = this.ctx = new AudioContext();
      this.master = ctx.createGain();
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -12; limiter.ratio.value = 8; limiter.attack.value = .003; limiter.release.value = .2;
      this.master.connect(limiter).connect(ctx.destination);
      this.music = ctx.createGain(); this.music.gain.value = .5; this.music.connect(this.master);
      this.noise = ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
      const channel = this.noise.getChannelData(0);
      for (let i=0;i<channel.length;i++) channel[i] = Math.random()*2-1;
      // The hall: two bands of noise, always there, louder when it matters.
      const bed = ctx.createBufferSource(), low = ctx.createBiquadFilter(), high = ctx.createBiquadFilter();
      bed.buffer = this.noise; bed.loop = true;
      low.type = high.type = 'bandpass'; low.frequency.value = 420; high.frequency.value = 1250; low.Q.value = .5; high.Q.value = .9;
      this.hall = ctx.createGain(); this.hall.gain.value = 0; this.voices = ctx.createGain(); this.voices.gain.value = 0;
      bed.connect(low).connect(this.hall).connect(this.master); bed.connect(high).connect(this.voices).connect(this.master);
      bed.start();
    }
    this.master.gain.value = .62;
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) this.unlock();
    else if (this.ctx) this.master.gain.value = 0;
  }
  // Silences the hall and the music, for a pause or a new line-up.
  rest() {
    this.next = 0;
    if (!this.ctx) return;
    this.hall.gain.setTargetAtTime(0,this.ctx.currentTime,.15); this.voices.gain.setTargetAtTime(0,this.ctx.currentTime,.15);
  }
  play(type,from,to,duration,level,delay=0,attack=.004,{at=0,bus=this.master,q=1}={}) {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx, start = (at || ctx.currentTime)+delay;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0,start);
    gain.gain.linearRampToValueAtTime(level,start+Math.min(attack,duration*.8));
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    gain.connect(bus);
    let source, pitch;
    if (type === 'noise') {
      source = ctx.createBufferSource();
      source.buffer = this.noise; source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass'; filter.Q.value = q;
      source.connect(filter).connect(gain);
      pitch = filter.frequency;
    } else {
      source = ctx.createOscillator();
      source.type = type;
      source.connect(gain);
      pitch = source.frequency;
    }
    pitch.setValueAtTime(from,start);
    pitch.exponentialRampToValueAtTime(to,start+duration);
    source.start(start,type === 'noise' ? Math.random() : undefined);
    source.stop(start+duration);
  }
  crowd(level, seconds, high=1) {
    this.play('noise',620*high,480*high,seconds,level,0,seconds*.18,{q:.6});
    this.play('noise',1500*high,1100*high,seconds*.85,level*.7,.03,seconds*.2,{q:1.1});
  }
  gasp() { this.play('noise',900,1900,.42,.34,0,.3,{q:1.4}); }
  groan() { for (const [hz,l] of [[230,.09],[196,.08],[262,.06]]) this.play('sawtooth',hz,hz*.72,.8,l*.5,0,.15); this.play('noise',700,320,.9,.3,0,.2,{q:.8}); }
  drum() {
    this.play('sine',115,39,.23,.47);
    this.play('sine',90,43,.16,.25,.17);
  }
  thud(level=1) {
    this.play('noise',3400,290,.105,.6*level);
    this.play('triangle',790,140,.054,.2*level);
    this.play('sine',177,44,.2,.62*level);
  }
  clang(level=1) {
    for (const [hz,l,t] of [[2140,.16,.5],[3270,.1,.38],[1420,.13,.3]]) this.play('triangle',hz,hz*.985,t,l*level);
    this.play('noise',5200,3000,.06,.4*level,0,.002,{q:2});
  }
  chime(notes, gap, level, type='triangle') { notes.forEach((hz,i) => this.play(type,hz,hz,.32,level,i*gap)); }

  handle(e, m) {
    if (!this.enabled || !this.ctx) return;
    switch (e.type) {
      case 'round': this.drum(); this.crowd(.2,1.4); break;
      case 'volley': this.play('noise',500,2600,.4,.1); break;
      case 'line': this.play('sawtooth',98,92,.7,.12); this.drum(); if (e.boost > 1) this.chime([523,659,784],.07,.13); break;
      case 'land':
        if (e.quiet) {
          if (this.ctx.currentTime < this.quietAt) break;
          this.quietAt = this.ctx.currentTime+.045;
          this.thud(m.crowd > 14 ? .34 : .62);
          if (e.bounced) this.clang(.5);
        } else {
          if (e.bounced) { this.clang(1); this.gasp(); this.play('triangle',900,240,.25,.12,.28); }
          else {
            this.thud(1);
            if (e.score >= 40 || e.band < 2) { this.play('sine',91,26,.43,.34); const note = e.band < 2 ? 880 : 660; this.play('triangle',note,note,.28,.11,.04); this.play('sine',note*1.5,note*1.5,.4,.12,.12); }
          }
        }
        if (e.victim >= 0) { this.clang(e.quiet ? .7 : 1); this.chime([988,1319,1760],.045,.1); if (!e.quiet) this.crowd(.34,1.3,1.2); }
        break;
      case 'turn':
        if (e.heckler >= 0) { this.play('noise',900,420,.12,.4,.08,.01,{q:2}); this.play('noise',820,380,.16,.42,.27,.01,{q:2}); this.play('sawtooth',210,130,.12,.09,.08); this.play('sawtooth',200,120,.16,.1,.27); }
        else this.play('sine',e.kind === 'open' ? 392 : 330,330,.1,.07);
        break;
      case 'hush': this.gasp(); break;
      case 'release': this.play('noise',460,e.heat > 1 ? 2400 : 4300,e.dur,.21,0,e.dur*.7); if (e.heat > 2) this.play('sine',1250,420,e.dur,.05,0,e.dur*.3); break;
      case 'wobble': for (let i=0;i<13;i++) { this.play('triangle',i%2 ? 2350 : 2120,i%2 ? 2320 : 2090,.05,.075,i*.085); } this.gasp(); break;
      case 'verdict':
        if (e.safe) { this.chime([523,784,1047],.065,.12); this.crowd(.42,1.7,1.15); }
        else this.groan();
        break;
      case 'gauge': case 'measure': this.play('sine',260,e.close > .08 ? 620 : 780,e.dur+.35,.1,0,e.dur*.5); for (let i=0;i<Math.floor(e.dur/.13);i++) this.play('noise',5200,4300,.02,.1,i*.13,.002,{q:4}); break;
      case 'reach': this.play('triangle',e.out ? 196 : 880,e.out ? 98 : 880,e.out ? .6 : .3,.2); if (e.out) this.groan(); else this.crowd(.3,1); break;
      case 'cut': if (!e.shootout) { this.play('sine',88,30,.6,.5); this.play('noise',480,120,.5,.3); } break;
      case 'final': for (let i=0;i<3;i++) this.play('sawtooth',131*1.12**i,131*1.12**i,.42,.12,i*.24); this.drum(); this.crowd(.36,2.6); break;
      case 'leg': if (e.bull) { this.play('sine',70,34,1.2,.55); this.gasp(); } else this.drum(); break;
      case 'tie': this.chime([440,440],.16,.14); this.crowd(.3,1.1); break;
      case 'point': this.crowd(.46,1.8,1.15); if (!e.over) this.chime([523,659,1047],.07,.15); break;
      case 'win': [[0,523],[.13,523],[.26,523],[.39,784],[.75,698],[.93,784],[1.12,1047]].forEach(([d,hz]) => { this.play('sawtooth',hz,hz,.4,.09,d); this.play('triangle',hz/2,hz/2,.4,.17,d); this.play('triangle',hz*1.25,hz*1.25,.4,.09,d); }); this.crowd(.6,3.4,1.15); this.crowd(.4,2.6,1.4); break;
      case 'done': this.rest(); break;
    }
  }
  // Called every frame: keeps the hall breathing and writes the next notes 0.13 s ahead.
  score(m) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime, t = m.turn, hot = t ? t.heat : m.shoot ? 2 : 0;
    const tense = !!(t && t.kind !== 'open' && t.stage !== 'settle' || m.shoot || m.duel?.measure || m.duel?.bull && m.phase === 'duel');
    // The hall falls silent for the throws that decide something.
    this.hall.gain.setTargetAtTime(tense ? hot > 1 ? .012 : .035 : .09,now,.12);
    this.voices.gain.setTargetAtTime(tense ? .006 : .03,now,.12);
    if (m.phase === 'win' || m.phase === 'done') { this.next = 0; return; }
    if (!this.next || this.next < now-.2) this.next = now+.04;
    const late = m.duel ? 1 : Math.min(1,m.round/Math.max(1,m.rounds)), bpm = tense ? 84+hot*9 : 112+18*late, len = 60/bpm/4, hz = n => 440*2**((n-69)/12);
    while (this.next < now+.13) {
      const i = this.step%16, bar = Math.floor(this.step/16)%4, at = this.next, bus = this.music;
      const root = [38,38,34,36][bar];
      if (tense) {
        if (i%8 === 0 || i%8 === 2) this.play('sine',72,38,.2,i%8 ? .55 : .95,0,.004,{at,bus});
        if (hot > 1 && i%4 === 0) this.play('noise',7000,6500,.03,.1,0,.002,{at,bus,q:3});
        if (i === 0) for (const k of [0,1,6]) this.play('sawtooth',hz(root+12+k),hz(root+12+k)*1.012,len*15,.028+.012*hot,0,len*6,{at,bus});
      } else {
        if (i%4 === 0) this.play('sine',140,44,.15,.8,0,.003,{at,bus});
        if (i%8 === 4) this.play('noise',2000,1400,.12,.4,0,.003,{at,bus,q:.7});
        if (i%2) this.play('noise',8200,7800,.03,.14,0,.002,{at,bus,q:2});
        if ([0,3,6,8,11,14].includes(i)) this.play('triangle',hz(root),hz(root),.15,.5,0,.004,{at,bus});
        if (i%2 === 0) this.play('triangle',hz(root+24+[0,7,12,15,12,7,3,7][i/2]),hz(root+24+[0,7,12,15,12,7,3,7][i/2]),.14,.09+.06*late,0,.004,{at,bus});
      }
      this.next += len; this.step++;
    }
  }
}
