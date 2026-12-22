'use strict';

// Short sweeps for the flight, a low knock and high wire click on contact.
class DartSound {
  constructor(enabled) {
    this.enabled=enabled;
  }
  unlock() {
    if (!this.enabled || !window.AudioContext) return;
    if (!this.ctx) {
      const ctx=this.ctx=new AudioContext();
      this.master=ctx.createGain();
      this.master.connect(ctx.destination);
      this.noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
      const channel=this.noise.getChannelData(0);
      for(let i=0;i<channel.length;i++) channel[i]=Math.random()*2-1;
    }
    this.master.gain.value=.67;
    if (this.ctx.state==='suspended') this.ctx.resume();
  }
  toggle() {
    this.enabled=!this.enabled;
    if (this.enabled) this.unlock();
    else if(this.ctx) this.master.gain.value=0;
  }
  play(type,from,to,duration,level,delay=0,attack=.004) {
    if(!this.enabled || !this.ctx) return;
    const ctx=this.ctx, start=ctx.currentTime+delay;
    const gain=ctx.createGain();
    gain.gain.setValueAtTime(0,start);
    gain.gain.linearRampToValueAtTime(level,start+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    gain.connect(this.master);
    let source, pitch;
    if(type==='noise') {
      source=ctx.createBufferSource();
      source.buffer=this.noise;
      const filter=ctx.createBiquadFilter();
      filter.type='bandpass';
      source.connect(filter).connect(gain);
      pitch=filter.frequency;
    } else {
      source=ctx.createOscillator();
      source.type=type;
      source.connect(gain);
      pitch=source.frequency;
    }
    pitch.setValueAtTime(from,start);
    pitch.exponentialRampToValueAtTime(to,start+duration);
    source.start(start);
    source.stop(start+duration);
  }
  throw(seconds) {
    this.play('noise',460,4300,seconds,.23,0,seconds*.65);
  }
  drum() {
    this.play('sine',115,39,.23,.47);
    this.play('sine',90,43,.16,.25,.17);
  }
  hit(shot) {
    this.play('noise',3400,290,.105,.65);
    this.play('triangle',790,140,.054,.22);
    this.play('sine',177,44,.22,.68);
    if(shot.multiplier>1 || shot.band<2) {
      this.play('sine',91,26,.43,.37);
      const note = shot.band<2 ? 880:660;
      this.play('triangle',note,note,.28,.11,.04);
      this.play('sine',note*1.5,note*1.5,.4,.12,.12);
    }
  }
  lead() {
    this.play('noise',450,900,.84,.09,0,.15);
    [523,784,1047].forEach((hz,i)=>this.play('triangle',hz,hz,.28,.095,.08+i*.065));
  }
  win() {
    [392,494,587,784,988,1175].forEach((hz,i)=>this.play('triangle',hz,hz,.52,.19,i*.095));
  }
}
