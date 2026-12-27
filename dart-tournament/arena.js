'use strict';

const Arena = (() => {
  const TAU = 2*Math.PI, R = 382;
  const DISPLAY = 'Anton, Impact, sans-serif', TEXT = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v)), mix = (a,b,k) => a+(b-a)*k;
  const ease = k => { k = clamp(k,0,1); return k*k*(3-2*k); };
  const TWO_OCLOCK = -Math.PI / 6;
  // Direction from needle to tail in the artwork, relative to the horizontal.
  const DART_AXIS = Math.atan2(5-592,336-21);
  const {radii, segments, slice} = Darts;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  function surface(w,h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c.getContext('2d');
  }

  function gradient(ctx, colors, x1, y1, x2, y2) {
    const g = ctx.createLinearGradient(x1,y1,x2,y2);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }

  function sector(ctx, index, band) {
    const start = (index-.5)*slice - Math.PI/2;
    const inner = radii[band]*R, outer = radii[band+1]*R;
    ctx.beginPath();
    ctx.arc(0,0,outer,start,start+(band<2 ? TAU : slice));
    if (inner) ctx.arc(0,0,inner,start+(band<2 ? TAU : slice),start,true);
    ctx.closePath();
  }

  function makeBoard() {
    const ctx = surface(2000,2000);
    ctx.scale(2,2);
    ctx.translate(500,500);
    function circle(radius, color, width=0) {
      ctx.beginPath();
      ctx.arc(0,0,radius,0,TAU);
      if (width) {
        ctx.lineWidth=width;
        ctx.strokeStyle=color;
        ctx.stroke();
      } else {
        ctx.fillStyle=color;
        ctx.fill();
      }
    }
    const steel = gradient(ctx,['#f4fbff','#506484','#182030','#4e6381','#192135','#020712'],0,-480,90,480);
    circle(486,'#050912');
    circle(483,steel);
    circle(478,'#060914');
    circle(474,'#243045',2);
    ctx.shadowColor='#1385ff';
    ctx.shadowBlur=23;
    circle(466,'#1e84ff',7);
    circle(466,'#9aeaff',3.5);
    ctx.shadowBlur=0;
    circle(458,steel,4);
    circle(454,gradient(ctx,['#212838','#0a0f18','#11141b','#070910'],0,-454,0,454));
    circle(448,'#667388',1);
    for (let i=0;i<120;i++) {
      ctx.rotate(TAU/120);
      ctx.fillStyle=i%6===2 ? '#cdeaff' : '#607390';
      ctx.fillRect(-1,437,2,i%6===2 ? 8 : 4);
    }
    circle(388,'#080a0d');
    circle(386,'#666c78',2);
    // The scoring bands and the lighting mask share the scoring function's radii.
    for(let band=0;band<6;band++) {
      for(let i=0;i<(band<2 ? 1:20);i++) {
        sector(ctx,i,band);
        const red = '#e0223b', green = '#039973';
        const color = band===0 ? red : band===1 ? green :
          band%2 ? (i%2 ? green : red) : (i%2 ? '#f4e4c5' : '#1b1b20');
        ctx.fillStyle = ctx.strokeStyle = color;
        ctx.lineWidth=1;
        ctx.fill();
        ctx.stroke();
      }
    }
    const light = ctx.createRadialGradient(-75,-147,30,0,0,R);
    light.addColorStop(0,'#ffffff0f');
    light.addColorStop(.78,'#08040209');
    light.addColorStop(1,'#0e05183d');
    circle(R,light);
    // Short sisal fibres are baked into the board once, independent of match RNG.
    const data = ctx.getImageData(236,236,1528,1528);
    let seed=31;
    const noise=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
    for(let n=0;n<data.data.length;n+=4) {
      const x=n/4%1528-764, y=Math.floor(n/6112)-764;
      if(x*x+y*y>764*764) continue;
      const grain=(noise()-.5)*30-(noise()<.035 ? 47:0);
      for(let j=0;j<3;j++) data.data[n+j]+=grain;
    }
    ctx.putImageData(data,236,236);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0,0,R,0,TAU);
    ctx.clip();
    for(let i=0;i<33000;i++) {
      const x=noise()*R*2-R,y=noise()*R*2-R;
      ctx.fillStyle=i%4 ? '#00000028':'#ffffff38';
      ctx.fillRect(x,y,.5+noise(),1+noise()*2);
    }
    ctx.restore();
    const wire = gradient(ctx,['#f5f1e7','#aba79b','#e5dfce','#898578','#e3ded5'],-R,-R,R,R);
    for(const [width,ink] of [[5,'#110d12ad'],[2.4,wire]]) {
      radii.slice(1).forEach(r=>circle(r*R,ink,width));
      ctx.save();
      ctx.rotate(slice/2);
      for(let i=0;i<20;i++) {
        ctx.beginPath();
        ctx.moveTo(0,-R*radii[2]);
        ctx.lineTo(0,-R);
        ctx.stroke();
        ctx.rotate(slice);
      }
      ctx.restore();
    }
    ctx.font='bold 46px "Arial Narrow", sans-serif';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    segments.forEach((num,i)=>{
      const x=Math.sin(slice*i)*413,y=-Math.cos(slice*i)*413;
      ctx.fillStyle='#01040b';
      ctx.fillText(num,x+1,y+3);
      ctx.fillStyle='#fbfcff';
      ctx.fillText(num,x,y+1);
    });
    return ctx.canvas;
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.master = makeBoard();
      this.dart = document.getElementById('dartSprite');
      this.sprites = new Map();
      this.warm = 0;
      this.reset();
    }
    reset() {
      People.restore();
      this.cam = {x:0, y:0, z:1};
      this.rowsAt = new Map(); this.moods = new Map(); this.pops = []; this.sparks = []; this.confetti = [];
      this.place = this.before = 'arena'; this.moved = 1; this.shown = new Map(); this.slash = this.duo = this.fall = null;
      this.hype = 0; this.dim = 0; this.kick = 0; this.flash = null; this.last = null; this.verdict = null;
    }

    // ---------------------------------------------------------------- darts
    // The red flights take the colour of whoever threw the dart; the steel keeps its own.
    sprite(id) {
      const color = People.look(id).color;
      if (this.sprites.has(color)) return this.sprites.get(color);
      if (!this.dart.naturalWidth) return null;
      const c = surface(200,300);
      c.drawImage(this.dart,0,0,200,300);
      c.globalCompositeOperation = color === '#e8ecf5' ? 'saturation' : 'hue';
      c.fillStyle = color === '#e8ecf5' ? '#777' : color; c.fillRect(0,0,200,300);
      c.globalCompositeOperation = 'soft-light'; c.globalAlpha = .75; c.fillStyle = color; c.fillRect(0,0,200,300);
      c.globalAlpha = 1; c.globalCompositeOperation = 'destination-in'; c.drawImage(this.dart,0,0,200,300);
      this.sprites.set(color,c.canvas);
      return c.canvas;
    }
    prepareDart() {
      // A blurred silhouette by scaling down and up again, which every browser can do.
      const small = surface(34,51), soft = surface(200,300);
      small.drawImage(this.dart,0,0,34,51);
      small.globalCompositeOperation = 'source-in'; small.fillStyle = '#000'; small.fillRect(0,0,34,51);
      soft.imageSmoothingQuality = 'high'; soft.drawImage(small.canvas,0,0,200,300);
      this.shadow = soft.canvas;
    }
    // A dart that sticks in the board, with its shadow, as one upright image.
    pin(id, size, left) {
      const over = this.cam.z === 1 ? 1 : 1.25, key = [People.look(id).color,left,size.toFixed(2),over].join();
      let pin = this.pins.get(key);
      if (!pin) {
        const k = this.box.u*this.dpr*over*size/300, a = TWO_OCLOCK-DART_AXIS, side = left ? -1 : 1, xs = [], ys = [];
        for (const cx of [-10.5,189.5]) for (const cy of [-296,4]) for (const [px,py] of [[cx,cy],[cx-.19*cy,.83*cy]]) { xs.push(side*k*(px*Math.cos(a)-py*Math.sin(a))); ys.push(k*(px*Math.sin(a)+py*Math.cos(a))); }
        const l = Math.floor(Math.min(...xs))-1, t = Math.floor(Math.min(...ys))-1, c = surface(Math.ceil(Math.max(...xs))-l+1,Math.ceil(Math.max(...ys))-t+1);
        c.translate(-l,-t); c.scale(side,1); c.rotate(a); c.scale(k,k);
        c.save(); c.transform(1,0,-.19,.83,0,0); c.globalAlpha = .38; c.drawImage(this.shadow,-10.5,-296); c.restore();
        c.drawImage(this.sprite(id),-10.5,-296);
        pin = {image:c.canvas, l, t, over};
        if (this.pins.size > 200) this.pins.clear();
        this.pins.set(key,pin);
      }
      return pin;
    }
    drawDart(id, x, y, size, {tilt=0, flying=false, left=false, alpha=1}={}) {
      const art = this.sprite(id);
      if (!art || !this.shadow) return;
      const ctx = this.ctx;
      if (!flying && Math.abs(tilt) < .004 && this.cam.z <= 1.3) {
        const {image,l,t,over} = this.pin(id,size,left), m = this.view, k = this.cam.z/over;
        ctx.save(); ctx.setTransform(1,0,0,1,0,0);
        ctx.drawImage(image,Math.round(m.e+m.a*x+l*k),Math.round(m.f+m.a*y+t*k),image.width*k,image.height*k);
        ctx.restore();
        return;
      }
      ctx.save();
      ctx.translate(x,y);
      ctx.globalAlpha *= alpha;
      if (left) ctx.scale(-1,1);
      ctx.rotate(TWO_OCLOCK-DART_AXIS+tilt);
      // The needle ends at (21, 592) in the 400 x 600 rear-view sprite.
      ctx.scale(size/300,size/300);
      if (!flying) {
        ctx.save();
        ctx.transform(1,0,-.19,.83,0,0);
        ctx.globalAlpha *= .38;
        ctx.drawImage(this.shadow,-10.5,-296);
        ctx.restore();
      }
      ctx.drawImage(art,-10.5,-296);
      ctx.restore();
    }

    resize() {
      const {width,height} = this.canvas.getBoundingClientRect();
      const dpr = Math.min(2,Math.max(1.25,devicePixelRatio || 1),2100/Math.max(width,height,1))*Pace.quality;
      this.canvas.width = Math.round(width*dpr);
      this.canvas.height = Math.round(height*dpr);
      this.dpr = dpr; this.W = width; this.H = height;
      this.wide = (width-height)/2 >= 148;
      const strip = this.wide ? 0 : clamp(height*.27,104,190), area = height-strip;
      const side = Math.min(width,area);
      this.box = {x:width/2, y:area/2, u:side/1000, strip, top:area, side:(width-side)/2};
      this.pins = new Map(); this.lamps = new Map(); this.veil = null;
      const size = Math.round(side*dpr);
      if (size && this.size !== size) { this.size = size; this.boards = {}; }
    }
    // The board of a place at screen size.
    face(name) {
      if (!this.boards[name]) {
        const scaled = surface(this.size,this.size);
        scaled.imageSmoothingQuality = 'high';
        scaled.drawImage(Venues.board(name,this.master,Darts,R),0,0,this.size,this.size);
        this.boards[name] = scaled.canvas;
      }
      return this.boards[name];
    }

    // ---------------------------------------------------------------- reactions
    feel(id, mood, seconds, pose) { this.moods.set(id,{mood, pose, from:this.now, until:this.now+seconds}); }
    handle(e, m) {
      this.now = m.time;
      switch (e.type) {
        case 'shootout': People.kit(e.ids); this.pops = []; this.verdict = null; break;
        case 'final': People.kit([e.a,e.b]); this.pops = []; this.verdict = null; break;
        case 'round': this.pops = []; this.verdict = null; break;
        case 'leg': this.pops = []; this.verdict = null; break;
        case 'turn': {
          this.verdict = null; this.last = null; this.duo = null;
          // The thrower's face cuts in, once a round and again whenever it is all or nothing.
          const t = m.turn, key = m.duel ? 'final' : m.round;
          if (t.heat > 2 || t.heat && this.shown.get(e.id) !== key) { this.slash = {id:e.id, at:m.time, dur:.62*m.pace, side:t.from}; this.shown.set(e.id,key); }
        }
          if (e.heckler >= 0) this.feel(e.heckler,'cough',.9*m.pace,'cough'); break;
        case 'land': {
          const good = e.score >= 40 || e.band < 2 || e.victim >= 0;
          this.last = {x:e.x, y:e.y, index:e.index, band:e.band, at:m.time, good, solo:!e.quiet, bounced:e.bounced};
          if (e.quiet) { if (m.crowd <= 14 && m.phase !== 'shoot' || e.victim >= 0) this.pops.push({x:e.x, y:e.y, text:e.bounced ? '튕김!' : e.victim >= 0 ? '강탈 +'+e.worth : '+'+e.worth, color:People.look(e.id).color, at:m.time, big:e.victim >= 0}); }
          else { this.kick = good ? 1 : .6; this.hype = Math.max(this.hype,good ? .8 : .35); }
          if (e.victim >= 0) { this.feel(e.victim,'shock',1.6); this.feel(e.id,'joy',1.4); this.spark(e.x,e.y,People.look(e.victim).color,m.time,22); }
          else this.spark(e.x,e.y,'#ffce7a',m.time,e.quiet ? 4 : good ? 26 : 14);
          if (this.pops.length > 40) this.pops.splice(0,this.pops.length-40);
          break;
        }
        case 'wobble': this.feel(e.id,'shock',3); if (e.rival >= 0) this.feel(e.rival,'shock',3); break;
        case 'verdict': this.verdict = {id:e.id, safe:e.safe, at:m.time}; this.feel(e.id,e.safe ? 'joy' : 'sad',2.5,e.safe ? 'cheer' : 'slump'); if (e.pushed >= 0) this.feel(e.pushed,'shock',1.8); this.hype = e.safe ? 1 : .5;
          if (e.safe && e.pushed >= 0) this.duo = {a:e.id, b:e.pushed, at:m.time, dur:.9*m.pace};
          break;
        case 'reach': this.feel(e.id,e.out ? 'sad' : 'joy',3,e.out ? 'slump' : 'cheer'); this.hype = e.nth > 1 ? 1 : .6; break;
        case 'cut': this.hype = .8; this.duo = null; this.fall = {ids:e.ids.slice(0,6), more:Math.max(0,e.ids.length-6), at:m.time, dur:1.2*m.pace, step:m.pace}; break;
        case 'tie': for (const p of m.duel.pair) this.feel(p.id,'shock',1); this.hype = .8; break;
        case 'point': this.feel(e.id,'joy',1.6,'cheer'); this.feel(e.loser,e.over ? 'sad' : 'shock',1.6,e.over ? 'slump' : 'bite'); this.hype = 1; break;
        case 'win': {
          this.hype = 1; this.feel(e.id,'joy',99,'cheer'); this.feel(e.loser,'sad',99,'slump');
          this.confetti = Array.from({length:130},(_,i) => ({x:(i*.618)%1, y:-((i*.377)%1)*.9, s:.28+((i*.71)%1)*.4, r:i*1.7, c:People.COLORS[i%12]}));
        }
      }
    }
    spark(x, y, color, at, count) {
      if (reduce.matches) return;
      this.sparks.push({x:x*R, y:y*R, color, at, count});
      if (this.sparks.length > 24) this.sparks.shift();
    }
    mood(m, p, fallback='calm') {
      const f = this.moods.get(p.id);
      return f && m.time < f.until ? f : {mood:fallback, from:0};
    }

    // ---------------------------------------------------------------- camera
    focus(m) {
      const t = m.turn, s = m.shoot;
      let x = 0, y = 0, z = 1, dark = 0;
      const fit = gap => clamp(330/(gap*R+70),1.15,2.7);
      if (m.phase === 'win') z = 1.1;
      else if (s) {
        dark = s.stage === 'ready' ? .2 : .55; z = s.stage === 'ready' ? 1 : s.stage === 'fly' ? 1.5 : 1.25;
        if (s.ring) z = fit(s.ring.to);
      } else if (m.duel?.measure) { dark = .7; z = fit(Math.max(...m.duel.measure.mm)/Darts.MM); }
      else if (t) {
        const bull = t.kind === 'bull' || t.kind === 'chase', k = clamp((m.time-t.t0)/Math.max(.01,t.dur),0,1);
        dark = [.1,.25,.5,.72][t.heat];
        if (t.stage === 'aim') { z = 1+[0,.06,.16,.3][t.heat]*k+(bull ? .3 : 0); x = t.aim.x*R*.35; y = t.aim.y*R*.35; }
        else if (t.stage === 'fly') { z = [1.05,1.18,1.55,2.05][t.heat]; x = t.x*R*.75; y = t.y*R*.75; }
        else if (t.stage === 'wobble') { z = 2.5; x = t.x*R*.95; y = t.y*R*.95; dark = .7; }
        else { z = [1,1.08,1.25,1.4][t.heat]; x = t.x*R*.45; y = t.y*R*.45; dark *= .5; }
      }
      if (reduce.matches) return {x:0, y:0, z:1, dark:dark*.6};
      // Never show empty stage beside the board while zoomed in.
      const slack = 500*(1-1/z)*1.05;
      return {x:clamp(x,-slack,slack), y:clamp(y,-slack,slack), z, dark};
    }

    draw(m, clock, dt=1/60) {
      const {ctx,canvas} = this;
      if (!canvas.width || !canvas.height || !this.size) return;
      const now = this.now = m.time, b = this.box, target = this.focus(m);
      const quick = m.turn?.stage === 'fly' ? 7 : m.turn?.stage === 'wobble' ? 9 : 5, k = 1-Math.exp(-dt*quick);
      for (const key of ['x','y','z']) this.cam[key] = mix(this.cam[key],target[key],k);
      // At rest the board is copied pixel by pixel.
      if (target.z === 1 && this.cam.z < 1.002 && Math.hypot(this.cam.x,this.cam.y) < .5) this.cam = {x:0, y:0, z:1};
      this.dim = mix(this.dim,target.dark,1-Math.exp(-dt*4));
      this.kick *= Math.exp(-dt*9); this.hype *= Math.exp(-dt*.9);
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.setTransform(this.dpr,0,0,this.dpr,0,0);
      const place = Venues.of(m);
      if (place !== this.place) { this.before = this.place; this.place = place; this.moved = reduce.matches ? 1 : 0; }
      this.moved = Math.min(1,this.moved+dt/.7);
      this.prepare(dt);
      // The new hall slides in behind a slanted edge of light.
      const edge = mix(-this.H*.3,this.W+this.H*.3,ease(this.moved)), half = this.H*.16;
      const hall = name => { if (name !== 'arena') { ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.drawImage(Venues.hall(name,this.W,this.H,this.dpr),0,0); ctx.restore(); if (!reduce.matches) Venues.live(ctx,name,this.W,this.H,clock); } };
      const behind = () => { ctx.beginPath(); ctx.moveTo(-9,-9); ctx.lineTo(edge+half,-9); ctx.lineTo(edge-half,this.H+9); ctx.lineTo(-9,this.H+9); ctx.closePath(); };
      if (this.moved < 1) {
        hall(this.before);
        ctx.save(); behind(); ctx.clip();
        if (this.place === 'arena') ctx.clearRect(0,0,this.W,this.H); else hall(this.place);
        ctx.restore();
      } else hall(this.place);
      if (this.dim > .02) { ctx.fillStyle = `rgba(2,5,14,${this.dim*.75})`; ctx.fillRect(0,0,this.W,this.H); }
      this.flashes(clock);
      ctx.save();
      const shake = reduce.matches ? 0 : this.kick*13;
      ctx.translate(b.x,b.y);
      ctx.scale(b.u*this.cam.z,b.u*this.cam.z);
      ctx.translate(-this.cam.x-shake*Math.cos(clock*115),-this.cam.y+shake*Math.sin(clock*147));
      this.view = ctx.getTransform();
      const board = name => { if (!reduce.matches || name !== 'ship') Venues.rim(ctx,name,clock); if (this.cam.z === 1 && this.moved === 1) { ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.drawImage(this.face(name),Math.round(this.view.e-this.size/2),Math.round(this.view.f-this.size/2)); ctx.restore(); }
        else ctx.drawImage(this.cam.z > 1.35 ? Venues.board(name,this.master,Darts,R) : this.face(name),-500,-500,1000,1000); };
      if (this.moved < 1) {
        // One board turns away, the next one turns towards the hall.
        const turn = Math.cos(this.moved*Math.PI);
        ctx.save(); ctx.scale(Math.max(.02,Math.abs(turn)),1); board(turn > 0 ? this.before : this.place); ctx.restore();
      } else board(this.place);
      this.sectors(m,clock);
      this.rings(m,clock);
      this.darts(m,clock);
      this.effects(m);
      ctx.restore();
      if (this.dim > .3 && !Pace.low) {
        if (!this.veil) {
          const c = surface(canvas.width,canvas.height), g = c.createRadialGradient(b.x,b.y,b.u*330,b.x,b.y,b.u*780);
          g.addColorStop(0,'#02050e00'); g.addColorStop(1,'#02050e');
          c.scale(this.dpr,this.dpr); c.fillStyle = g; c.fillRect(0,0,this.W,this.H);
          this.veil = c.canvas;
        }
        ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.globalAlpha = this.dim*.75; ctx.drawImage(this.veil,0,0); ctx.restore();
      }
      this.people(m,clock);
      if (this.moved < 1) {
        ctx.beginPath(); ctx.moveTo(edge+half,-9); ctx.lineTo(edge+half+34,-9); ctx.lineTo(edge-half+34,this.H+9); ctx.lineTo(edge-half,this.H+9); ctx.closePath();
        ctx.fillStyle = '#ffe9a8'; ctx.globalAlpha = 1-this.moved*.6; ctx.fill(); ctx.globalAlpha = 1;
      }
      this.trapdoors(m,clock);
      this.slashes(m,clock);
      this.faces(m,clock);
      if (m.phase === 'win') this.party(m);
    }
    // Halls and boards are painted one at a time while there is time to spare.
    prepare(dt) {
      if (this.warm > 11 || (this.wait = (this.wait || 0)+dt) < .25) return;
      this.wait = 0;
      const name = Venues.names[this.warm>>1];
      if (name) { if (this.warm%2) Venues.hall(name,this.W,this.H,this.dpr); else this.face(name); }
      this.warm++;
    }
    // A slanted strip with moving lines, clipped for whatever is drawn into it.
    strip(x, y, w, h, color, clock, draw) {
      const ctx = this.ctx, s = h*.22;
      ctx.save();
      ctx.beginPath(); ctx.moveTo(x+s,y); ctx.lineTo(x+w+s,y); ctx.lineTo(x+w-s,y+h); ctx.lineTo(x-s,y+h); ctx.closePath();
      ctx.save(); ctx.clip();
      ctx.fillStyle = gradient(ctx,[People.shade(color,-.62),People.shade(color,-.1),People.shade(color,-.62)],x,y,x+w,y+h); ctx.fillRect(x-s,y,w+2*s,h);
      ctx.fillStyle = '#ffffff30';
      for (let i=0;i<16;i++) { const l = w*(.2+(i*37%50)/100), xx = x-s+((i*271+clock*2600*(.6+i%3*.3))%(w+l+2*s))-l; ctx.fillRect(xx,y+h*((i*.618)%1),l,2+i%3*2); }
      draw();
      ctx.restore();
      ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.lineJoin = 'round'; ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = color; ctx.stroke();
      ctx.restore();
    }
    slashes(m, clock) {
      const c = this.slash;
      if (!c || reduce.matches) return;
      const t = (m.time-c.at)/c.dur;
      if (t >= 1 || t < 0) { this.slash = null; return; }
      const top = this.wide ? this.H : this.box.top, h = Math.min(top*.4,this.W*.5), y = top*.27, slide = t < .22 ? (1-ease(t/.22))*this.W*1.4 : t > .8 ? -ease((t-.8)/.2)*this.W*1.4 : 0;
      const side = c.side < 0 ? -1 : 1, p = m.byId[c.id], look = People.look(c.id), turn = m.turn;
      this.strip(slide*side-20,y,this.W+40,h,look.color,clock,() => {
        this.person(p,this.W*(side > 0 ? .7 : .3)+slide*side*.25,y+h*1.62,h*1.86,side,{pose:'aim', mood:{shaky:'nervous',steady:'focus',calm:'calm'}[turn?.nerve] || 'focus', k:.5, shake:turn?.nerve === 'shaky' ? 3 : 0, time:clock});
        this.fit(p.label,this.W*(side > 0 ? .25 : .75),y+h*.4,Math.min(h*.26,64),this.W*.36,'#fff','center');
        const word = !turn ? '' : turn.kind === 'cut' ? '넘지 못하면 탈락' : turn.kind === 'answer' ? '갚아 줄 차례' : turn.kind === 'chase' ? '우승까지 한 발' : '결승 무대';
        this.fit(word,this.W*(side > 0 ? .25 : .75),y+h*.68,Math.min(h*.13,28),this.W*.36,'#ffe08a','center');
      });
    }
    // Whoever has just escaped, next to whoever has to pay for it.
    faces(m, clock) {
      const d = this.duo;
      if (!d || reduce.matches) return;
      const t = (m.time-d.at)/d.dur;
      if (t >= 1 || t < 0) { this.duo = null; return; }
      const top = this.wide ? this.H : this.box.top, h = Math.min(top*.34,this.W*.42), y = top*.4, w = Math.min(this.W*.62,760), k = t < .2 ? 1-ease(t/.2) : t > .82 ? ease((t-.82)/.18) : 0, mid = this.W/2;
      for (const [i,id,mood,pose,word] of [[0,d.a,'joy','cheer','살았다!'],[1,d.b,'shock','bite','어?!']]) {
        const x = mid+(i ? 8 : -w/2-8)+(i ? 1 : -1)*k*this.W, color = People.look(id).color;
        this.strip(x,y,w/2,h,color,clock,() => {
          this.person(m.byId[id],x+w*.25+(i ? w*.03 : 0),y+h*1.2,h*1.18,i ? 1 : -1,{pose, mood, time:clock, shake:i ? 4 : 0});
          this.label(word,x+w*(i ? .37 : .12),y+h*.2,h*.15,i ? '#ff9aa8' : '#8dffb8','center',null,TEXT);
        });
      }
    }
    // Out means out: the floor opens under them.
    trapdoors(m, clock) {
      const f = this.fall;
      if (!f || reduce.matches) return;
      const t = m.time-f.at;
      if (t > f.dur || t < 0 || m.phase !== 'cut') { this.fall = null; return; }
      const ctx = this.ctx, n = f.ids.length, floor = this.wide ? this.H-30 : this.box.top-14, room = Math.min(this.W*(this.wide ? .62 : .94),n*220), size = Math.min(room/n*1.02,floor*.42), open = ease(t/(.22*f.step));
      const y0 = floor-size*.16;
      ctx.fillStyle = gradient(ctx,['#03061100','#030611cc'],0,floor-size*1.4,0,floor); ctx.fillRect(0,floor-size*1.4,this.W,this.H);
      f.ids.forEach((id,i) => {
        const x = this.W/2+(i-(n-1)/2)*room/n, at = (.42+i*.07)*f.step, d = Math.max(0,t-at), fall = d*d*size*(14/f.step/f.step), rx = size*.46*open;
        ctx.beginPath(); ctx.ellipse(x,y0,rx,rx*.3,0,0,TAU); ctx.fillStyle = '#02030a'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#ff344d'; ctx.stroke();
        // Everything below the rim of the hole is hidden.
        ctx.save(); ctx.beginPath(); ctx.rect(x-size,0,size*2,y0); ctx.ellipse(x,y0,rx,rx*.3,0,0,Math.PI); ctx.clip();
        this.person(m.byId[id],x,y0-size*.02+fall,size,i%2 ? 1 : -1,{pose:'cheer', mood:'shock', time:clock+i});
        ctx.restore();
        if (d === 0) { this.glass(x-room/n*.42,y0+rx*.34,room/n*.84,24,'#ff344d99','#1a0711ee',8); this.fit(m.byId[id].label,x,y0+rx*.34+12.5,14,room/n*.76,'#ffd0d6','center'); }
        else this.label('으악!',x,Math.min(y0-14,y0-size*.3-d*60),size*.15,'#ff9aa8','center',null,TEXT);
      });
      if (f.more) this.label('외 '+f.more+'명',this.W/2,floor-size*1.32,20,'#ff9aa8','center',null,TEXT);
    }
    // Camera flashes in the stands follow the mood of the hall.
    flashes(clock) {
      if (reduce.matches) return;
      const {ctx,W,H} = this, n = Math.round(1+this.hype*16), beat = Math.floor(clock*9);
      for (let i=0;i<n;i++) {
        const h = Math.sin(beat*12.9+i*78.2)*43758.5, x = (h-Math.floor(h))*W, v = Math.sin(beat*3.7+i*39.3)*9631.7, y = H*(.42+.3*(v-Math.floor(v)));
        const r = (.9+(i%3)*.7)*(1+this.hype*.8);
        ctx.fillStyle = `rgba(220,238,255,${.25+.5*this.hype})`;
        ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill();
        ctx.fillRect(x-r*4,y-.5,r*8,1); ctx.fillRect(x-.5,y-r*4,1,r*8);
      }
    }

    // ---------------------------------------------------------------- on the board
    // Everything that would save the thrower glows; the rest of the board goes dark.
    sectors(m, clock) {
      const t = m.turn, ctx = this.ctx;
      if (t && t.good !== undefined && t.stage === 'wobble' || t && (t.kind === 'cut' || t.kind === 'answer') && t.stage !== 'settle') {
        const lit = t.key || (t.key = new Set(t.lit)), pulse = .5+.5*Math.sin(clock*6), fade = t.stage === 'aim' ? ease((m.time-t.t0)*4) : 1;
        ctx.save();
        ctx.beginPath();
        for (let band=0;band<6;band++) for (let i=0;i<(band<2 ? 1 : 20);i++) if (!lit.has(band<2 ? band*20 : band*20+i)) this.trace(i,band);
        ctx.fillStyle = `rgba(3,7,20,${.66*fade})`; ctx.fill('evenodd');
        ctx.beginPath();
        for (let band=0;band<6;band++) for (let i=0;i<(band<2 ? 1 : 20);i++) if (lit.has(band<2 ? band*20 : band*20+i)) this.trace(i,band);
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255,196,60,${(.12+.17*pulse)*fade})`; ctx.fill('evenodd');
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = `rgba(255,221,120,${(.5+.45*pulse)*fade})`; ctx.lineWidth = 3.2; ctx.stroke();
        ctx.restore();
      }
      const l = this.last, age = l ? m.time-l.at : 1;
      if (l && age < .55 && l.band < 6 && !l.bounced) {
        sector(ctx,l.index,l.band);
        ctx.fillStyle = `rgba(255,225,111,${(l.solo ? .8 : .4)*(1-age/.55)})`; ctx.fill();
      }
    }
    trace(index, band) {
      const ctx = this.ctx, start = (index-.5)*slice-Math.PI/2, span = band<2 ? TAU : slice, a = radii[band]*R, z = radii[band+1]*R;
      ctx.moveTo(Math.cos(start)*z,Math.sin(start)*z);
      ctx.arc(0,0,z,start,start+span);
      if (a) { if (band < 2) ctx.moveTo(Math.cos(start)*a,Math.sin(start)*a); ctx.arc(0,0,a,start+span,start,true); }
      ctx.closePath();
    }
    rings(m, clock) {
      const ctx = this.ctx, t = m.turn, z = this.cam.z;
      const circle = (r,color,width) => { ctx.beginPath(); ctx.arc(0,0,Math.max(.1,r),0,TAU); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); };
      if (t?.kind === 'chase' && !m.duel.measure) {
        // The rival's distance: land inside this circle.
        const r = t.ring*R, color = People.look(t.rival).color;
        ctx.beginPath(); ctx.arc(0,0,R,0,TAU); ctx.arc(0,0,r,0,TAU,true); ctx.fillStyle = 'rgba(3,7,20,.6)'; ctx.fill();
        circle(r,'#000b',9/z); circle(r,color,(4+2*Math.sin(clock*7))/z+1.5);
      }
      const gauge = m.shoot?.ring || m.duel?.measure;
      if (gauge) {
        const p = clamp((m.time-gauge.t0)/gauge.dur,0,1), r = gauge.to*R*(m.shoot ? p**.8 : 1-(1-p)**1.7);
        ctx.beginPath(); ctx.arc(0,0,R,0,TAU); ctx.arc(0,0,r,0,TAU,true); ctx.fillStyle = 'rgba(3,7,20,.5)'; ctx.fill();
        circle(r,'#0009',11/z+2); circle(r,'#ffd45e',5/z+1.5);
        ctx.save(); ctx.globalAlpha = .4; circle(r,'#ffe9a8',16/z); ctx.restore();
        this.label((r/R*Darts.MM).toFixed(1)+'mm',0,r+30/z,30/z,'#ffe08a');
      }
      if (t && t.stage !== 'settle' && t.stage !== 'wobble') {
        const color = {calm:'#66e4ff', steady:'#ffffff', shaky:'#ff5469'}[t.nerve], live = t.stage === 'aim', k = clamp((m.time-t.t0)/t.dur,0,1);
        if (t.aim.kind === 'steal') { ctx.save(); ctx.translate(t.aim.x*R,t.aim.y*R); ctx.rotate(clock*2); ctx.setLineDash([12,8]); ctx.beginPath(); ctx.arc(0,0,34,0,TAU); ctx.lineWidth = 5; ctx.strokeStyle = '#ff5469'; ctx.stroke(); ctx.restore(); }
        // How far the hand really wanders: a wide, jumpy circle is a bad sign.
        const sway = t.spread*R*(live ? 1-.35*k : .3), quick = t.nerve === 'shaky' ? 2.6 : t.nerve === 'calm' ? .8 : 1.4;
        const x = t.aim.x*R+sway*(Math.sin(clock*3.1*quick)+.5*Math.sin(clock*7.3*quick))*.62, y = t.aim.y*R+sway*(Math.cos(clock*2.7*quick)+.5*Math.sin(clock*8.9*quick))*.62;
        ctx.save(); ctx.globalAlpha = live ? 1 : .45*(1-k); ctx.translate(x,y);
        for (const [ink,width] of [['#050a16cc',8],[color,3.6]]) {
          ctx.strokeStyle = ink; ctx.lineWidth = width;
          const r = t.spread*R*.95*(live ? 1.5-.5*ease(k*2) : 1);
          ctx.beginPath(); ctx.arc(0,0,r,0,TAU); ctx.stroke();
          ctx.beginPath(); for (const a of [0,1,2,3]) { const c = Math.cos(a*Math.PI/2), s = Math.sin(a*Math.PI/2); ctx.moveTo(c*(r-11),s*(r-11)); ctx.lineTo(c*(r+15),s*(r+15)); } ctx.stroke();
          ctx.beginPath(); ctx.arc(0,0,3,0,TAU); ctx.stroke();
        }
        ctx.restore();
      }
      if (m.shoot?.stage === 'aim') m.shoot.throws.forEach((s,i) => {
        const a = clock*(2.2+i*.4)+i*2.1, d = s.spread*R*.9;
        ctx.strokeStyle = People.look(s.id).color; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(Math.cos(a)*d,Math.sin(a*1.3)*d,s.spread*R*.8,0,TAU); ctx.stroke();
      });
    }
    left(m, id) { return m.duel ? m.duel.pair[0].id === id : !!m.shoot; }
    darts(m, clock) {
      const size = 115*m.size, t = m.turn, few = this.cam.z > 1.3 ? this.cam.z**-.4 : 1;
      for (const d of m.board) {
        const left = this.left(m,d.id), x = d.x*R, y = d.y*R, age = m.time-d.at;
        if (d.gone) {
          const f = m.time-d.off;
          if (f > 1 || reduce.matches) continue;
          const out = d.why === 'bounce' ? 90 : (d.key%2 ? 260 : -260);
          this.drawDart(d.id,x+out*f*(left ? -1 : 1),y-200*f+1500*f*f,size*few*(1+f*.35),{tilt:f*(d.key%2 ? 5 : -5), left, alpha:clamp((1-f)*3,0,1), flying:true});
          continue;
        }
        const wobble = reduce.matches ? 0 : .23*Math.sin(age*85)*Math.exp(-age*13);
        this.drawDart(d.id,x,y,size*few,{tilt:wobble, left});
      }
      for (const a of m.air) if (m.time >= a.at) this.fly(a.id,a.x,a.y,clamp((m.time-a.at)/a.dur,0,1),this.left(m,a.id),size,a.solo);
      if (t?.stage === 'fly') {
        const p = clamp((m.time-t.t0)/t.dur,0,1);
        this.fly(t.id,t.x,t.y,t.heat > 1 ? 1-(1-p)**1.9 : p,t.from < 0,size*few,true);
      }
      if (t?.stage === 'wobble') {
        // The point is held by one wire: it leans over, comes back, leans again.
        const p = clamp((m.time-t.t0)/t.dur,0,1), lean = .5+.5*Math.sin(p*p*26-1.2), x = mix(t.x,t.lean.x,lean*.5), y = mix(t.y,t.lean.y,lean*.5);
        this.drawDart(t.id,x*R,y*R,size*few,{tilt:(reduce.matches ? 0 : .16*Math.sin(clock*38)*(1-p*.4)+(lean-.5)*.5), left:t.from < 0});
        const ctx = this.ctx; ctx.beginPath(); ctx.arc(t.x*R,t.y*R,24+4*Math.sin(clock*12),0,TAU); ctx.strokeStyle = '#ffd45e'; ctx.lineWidth = 3; ctx.stroke();
      }
    }
    fly(id, tx, ty, progress, left, size, solo) {
      if (reduce.matches) return;
      const ctx = this.ctx, rest = 1-progress, side = left ? -1 : 1, distance = 785*rest;
      const x = tx*R+distance*Math.cos(TWO_OCLOCK)*side, y = ty*R+distance*Math.sin(TWO_OCLOCK);
      const t = Math.min(1,rest*4);
      if (solo || size > 80) {
        ctx.save();
        ctx.translate(x,y); ctx.scale(side,1); ctx.rotate(TWO_OCLOCK);
        ctx.globalAlpha = t*t*(3-2*t)*(solo ? 1 : .5);
        const color = People.look(id).color;
        ctx.fillStyle = gradient(ctx,['#fff',color+'aa',color+'00'],0,0,490,0);
        ctx.fill(new Path2D('M0 0L510 -23V23Z'));
        ctx.restore();
      }
      this.drawDart(id,x,y,size*(1+rest*2.35),{flying:true, left});
    }
    effects(m) {
      const ctx = this.ctx;
      this.sparks = this.sparks.filter(s => m.time-s.at < .55 && m.time >= s.at);
      for (const s of this.sparks) {
        const t = (m.time-s.at)/.55;
        ctx.save(); ctx.translate(s.x,s.y); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1-t)**2;
        ctx.beginPath(); ctx.arc(0,0,8+(s.count > 10 ? 150 : 50)*t,0,TAU); ctx.lineWidth = 6*(1-t)+.1; ctx.strokeStyle = s.color; ctx.stroke();
        for (let i=0;i<s.count;i++) { ctx.rotate(2.4); const v = 85+(i*37)%159; ctx.fillStyle = i%2 ? '#fff8b8' : s.color; ctx.fillRect(8+v*(1-(1-t)**3),0,10+v*.16*(1-t),2+i%4); }
        ctx.restore();
      }
      this.pops = this.pops.filter(p => m.time-p.at < (p.big ? 1.3 : .95));
      for (const p of this.pops) {
        const t = m.time-p.at, k = ease(t*7);
        ctx.globalAlpha = clamp(((p.big ? 1.3 : .95)-t)*4,0,1);
        this.label(p.text,p.x*R,p.y*R-34-t*46,(p.big ? 50 : 44)*mix(1.5,1,k),p.big ? '#fff' : p.color,'center',p.big ? p.color : null);
        ctx.globalAlpha = 1;
      }
    }
    label(text, x, y, size, color, align='center', plate=null, font=DISPLAY) {
      const ctx = this.ctx;
      // One font size, scaled: every new size costs milliseconds.
      const k = size/40;
      ctx.save(); ctx.translate(x,y); ctx.scale(k,k); x = y = 0; size = 40;
      ctx.font = `${font === DISPLAY ? 400 : 850} ${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      if (plate) { const w = ctx.measureText(text).width; ctx.fillStyle = '#070c1ae8'; ctx.beginPath(); ctx.roundRect(x-w/2-size*.35,y-size*.72,w+size*.7,size*1.4,size*.35); ctx.fill(); ctx.strokeStyle = plate; ctx.lineWidth = size*.09; ctx.stroke(); }
      else { ctx.strokeStyle = '#060a16'; ctx.lineWidth = size*.2; ctx.strokeText(text,x,y); }
      ctx.fillStyle = color; ctx.fillText(text,x,y+size*.03);
      ctx.restore();
    }
    // Shrinks, then cuts, a name so that it always fits.
    fit(text, x, y, size, width, color='#fff', align='left', font=TEXT) {
      const ctx = this.ctx, weight = font === DISPLAY ? 400 : 800;
      const set = s => ctx.font = `${weight} ${s}px ${font}`;
      let s = size; set(s);
      while (s > size*.72 && ctx.measureText(text).width > width) set(--s);
      if (ctx.measureText(text).width > width) { const chars = [...text]; while (chars.length > 1 && ctx.measureText(chars.join('')+'…').width > width) chars.pop(); text = chars.join('')+'…'; }
      ctx.strokeStyle = '#060a16cc'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color; ctx.strokeText(text,x,y); ctx.fillText(text,x,y);
      return ctx.measureText(text).width;
    }
    glass(x, y, w, h, edge='#8aadd455', fill='#0a1222d9', r=12) {
      const ctx = this.ctx;
      ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 1.5; ctx.stroke();
    }

    // ---------------------------------------------------------------- the people around it
    person(p, x, y, size, facing, state) {
      const ctx = this.ctx, k = size/240;
      ctx.save(); ctx.translate(x,y); ctx.scale(facing*k,k);
      People.bust(ctx,People.look(p.id),state);
      ctx.restore();
    }
    // What a player is doing right now, from the turn, the last event and the score.
    acting(m, p, clock) {
      const f = this.mood(m,p,null), t = m.turn;
      const time = clock+p.id*.7;
      if (t?.id === p.id && t.stage !== 'settle') {
        const k = clamp((m.time-t.t0)/t.dur,0,1);
        if (t.stage === 'aim') return {pose:'aim', mood:{shaky:'nervous',steady:'focus',calm:'calm'}[t.nerve], shake:t.nerve === 'shaky' ? 3.2 : t.nerve === 'steady' ? .8 : .2, k:k*1.6, time};
        if (t.stage === 'fly') return {pose:'throw', mood:'focus', k:clamp((m.time-t.t0)*5,0,1), time};
        return {pose:'bite', mood:'shock', shake:2, time};
      }
      if (m.shoot && m.shoot.stage === 'ready') return {pose:'wait', mood:'calm', time};
      if (m.shoot && m.shoot.stage !== 'measure') {
        const s = m.shoot.throws.find(q => q.id === p.id), fly = m.shoot.stage === 'fly' && m.air.every(a => a.id !== p.id || m.time >= a.at);
        if (s) return fly ? {pose:'throw', mood:'focus', k:clamp((m.time-m.shoot.t0-m.shoot.dur)*4,0,1), time} : {pose:'aim', mood:s.nerve === 'shaky' ? 'nervous' : 'focus', shake:s.nerve === 'shaky' ? 3 : .7, k:1, time};
      }
      if (f.mood) return {pose:f.pose || 'idle', mood:f.mood, k:(m.time-f.from)*1.2, time};
      if (m.shoot) return {pose:'bite', mood:'nervous', shake:1, time};
      if (t?.rival === p.id) return {pose:'bite', mood:t.odds > .4 ? 'nervous' : 'angry', shake:1.4, time};
      return {pose:'wait', mood:'calm', time};
    }
    people(m, clock) {
      const b = this.box, ctx = this.ctx, few = m.players.length;
      if (!few) return;
      if (b.strip) {
        ctx.fillStyle = gradient(ctx,['#060a1700','#060a17e6','#060a17f7'],0,b.top-34,0,b.top+26);
        ctx.fillRect(0,b.top-34,this.W,this.H);
      }
      if (m.phase === 'win') this.champion(m,clock);
      else if (m.duel) this.versus(m,clock);
      else if (m.shoot) this.trio(m,clock);
      else {
        const solo = m.turn;
        if (this.wide) { this.ladder(m,clock); this.guest(m,clock); }
        else if (solo) this.stripSolo(m,clock);
        else this.stripLadder(m,clock);
      }
    }
    // Rows around the line, sliding whenever somebody overtakes.
    listed(m, room) {
      const list = m.phase === 'cut' ? [...m.standing, ...m.players.filter(p => !p.alive && p.outRound === m.round).sort((a,b) => a.place-b.place)] : m.standing;
      const line = m.phase === 'start' ? 0 : m.line;
      if (list.length <= room) return {list, start:0, line};
      const focus = m.turn ? Math.max(line,Math.min(list.findIndex(p => p.id === m.turn.id),line+room-3)) : line;
      const start = clamp(Math.round((line+focus)/2-room/2),0,list.length-room);
      return {list:list.slice(start,start+room), start, line};
    }
    ladder(m, clock) {
      const b = this.box, ctx = this.ctx, x = 12, w = Math.min(320,b.side-(b.side > 220 ? 26 : 6)), top = 18, h = this.H-26;
      const room = Math.min(9,Math.floor((h-30)/44)), {list,start,line} = this.listed(m,room), rowH = Math.min(h > 640 ? 68 : 58,(h-34)/Math.max(6,list.length+.6)), seen = new Set();
      const cutAt = line-start, showLine = line > 0 && m.players.length > 2;
      list.forEach((p,i) => {
        const below = showLine && i >= cutAt, goal = top+i*rowH+(below ? 26 : 0), old = this.rowsAt.get(p.id), y = old == null ? goal : mix(old,goal,.16);
        this.rowsAt.set(p.id,y); seen.add(p.id);
        const gone = !p.alive, k = gone ? clamp((m.time-p.outAt-.25-(i-cutAt)*.05)*2,0,1) : 0;
        const turn = m.turn?.id === p.id, rival = m.turn?.rival === p.id && m.turn.stage !== 'settle';
        ctx.save();
        ctx.globalAlpha = 1-k; ctx.translate(x-k*90,y+k*k*70);
        if (gone) ctx.rotate(-.12*k);
        const pulse = .5+.5*Math.sin(clock*9);
        this.glass(0,0,w,rowH-6,turn ? '#63dbff' : rival ? `rgba(255,140,60,${.4+.6*pulse})` : below ? '#ff344d66' : '#8aadd440',turn ? '#12394fee' : below ? '#260d1ae0' : '#0a1222df',10);
        ctx.fillStyle = People.look(p.id).color; ctx.fillRect(0,8,4,rowH-22);
        const f = rowH-10, mood = this.mood(m,p,turn ? 'focus' : rival ? 'nervous' : below ? 'sad' : 'calm').mood;
        ctx.drawImage(People.face(p.id,mood),24,1,f,f);
        const big = clamp(rowH*.36,14,20);
        ctx.textAlign = 'center'; ctx.fillStyle = below ? '#ff8d9b' : '#a5b4ca'; ctx.font = `700 ${big*.72}px ${TEXT}`; ctx.textBaseline = 'middle'; ctx.fillText(start+i+1,15,rowH/2-3);
        ctx.font = `400 ${big*1.12}px ${DISPLAY}`; ctx.textAlign = 'right'; ctx.fillStyle = below ? '#ff96a3' : '#ffcb58'; ctx.fillText(p.total,w-10,rowH/2-2);
        const sw = ctx.measureText(p.total).width;
        this.fit(p.label,28+f,rowH/2-3,big*.88,w-44-f-sw,below ? '#e9b9c2' : '#fff');
        ctx.restore();
      });
      for (const id of this.rowsAt.keys()) if (!seen.has(id)) this.rowsAt.delete(id);
      if (showLine && cutAt >= 0 && cutAt <= list.length) {
        const y = top+cutAt*rowH+10, pulse = .6+.4*Math.sin(clock*6);
        ctx.save(); ctx.shadowColor = '#ff344d'; ctx.shadowBlur = 12*pulse; ctx.fillStyle = '#ff344d'; ctx.fillRect(x,y-1.5,w,3); ctx.restore();
        ctx.fillStyle = '#ff344d'; ctx.beginPath(); ctx.roundRect(x+w/2-40,y-10,80,20,6); ctx.fill();
        this.fit('탈락선',x+w/2,y+.5,12.5,70,'#fff','center');
      }
      const heckler = m.turn?.heckler;
      if (heckler >= 0 && m.turn.stage === 'aim' && m.time-m.turn.t0 < .95) this.heckle(m,m.byId[heckler],x+w*.55,this.H+16,170,-1,clock);
    }
    heckle(m, p, x, y, size, facing, clock) {
      const k = ease((m.time-m.turn.t0)*6), ctx = this.ctx;
      this.person(p,x,y+(1-k)*size,size,facing,{pose:'cough', mood:'cough', time:clock});
      ctx.save(); ctx.globalAlpha = k;
      this.label('에헴!',x+facing*-size*.36,y-size*.98,size*.17,'#0b1020','center');
      ctx.restore();
      this.label('에헴!',x+facing*-size*.36,y-size*.98,size*.17,'#ffd45e');
    }
    needText(m) {
      const t = m.turn;
      if (!t) return null;
      if (t.kind === 'open') return ['높을수록 유리','먼저 던집니다'];
      if (t.kind === 'bull') return ['불에 가깝게!','먼저 던집니다'];
      if (t.kind === 'chase') return ['원 안에 꽂아라!',(t.ring*Darts.MM).toFixed(1)+'mm보다 가까이'];
      const goal = t.kind === 'cut' ? '생존' : m.duel.target-1 === m.byId[t.rival].legs ? '기사회생' : '승리';
      if (t.need === null) return ['다트를 뺏어야 '+goal,'점수로는 역부족'];
      return [t.need+'점 이상',t.kind === 'cut' ? '생존 · '+(m.boost > 1 ? '점수 2배!' : '아니면 탈락') : goal+' · 아니면 '+(goal === '승리' ? '패배' : '끝')];
    }
    // The right-hand column: the thrower and what this dart must do.
    guest(m, clock) {
      const b = this.box, w = Math.min(350,b.side-8), x = this.W-w/2-4, base = this.H-116, solo = m.turn;
      const p = solo ? m.byId[solo.id] : m.standing[0];
      if (!p) return;
      const size = Math.min(w*1.02,base*.66), act = solo ? this.acting(m,p,clock) : m.phase === 'start' || m.phase === 'card' ? {pose:'wait', mood:'calm', time:clock} : {pose:'idle', mood:this.mood(m,p,m.phase === 'volley' ? 'joy' : 'smug').mood, time:clock};
      this.spot(x,base,w,People.look(p.id).color);
      this.person(p,x-(act.pose === 'cheer' ? w*.06 : 0),base,size*(act.pose === 'cheer' ? .92 : 1),1,act);
      const need = this.needText(m), y = base-4;
      this.glass(x-w/2+2,y,w-8,112,People.look(p.id).color+'99','#0b1324f2',14);
      this.fit(p.label,x,y+20,17,w-28,'#fff','center');
      if (need) {
        const good = this.verdict, text = good && solo.stage === 'settle' ? good.safe ? '생존!' : '탈락 위기' : need[0], color = good && solo.stage === 'settle' ? good.safe ? '#6ef0b4' : '#ff7d8c' : '#ffcb58';
        this.fit(text,x,y+56,30,w-22,color,'center');
        this.fit(need[1],x,y+90,14,w-24,'#c6d3ea','center');
      } else {
        this.fit(m.phase === 'start' ? '출전 준비' : m.phase === 'card' ? '첫 다트 준비' : p.total+'점',x,y+56,m.phase === 'start' || m.phase === 'card' ? 24 : 34,w-22,'#ffcb58','center');
        this.fit(m.phase === 'start' ? '선수 '+m.players.length+'명' : m.phase === 'card' ? m.crowd+'명 중 '+m.line+'명 생존' : '현재 선두',x,y+90,14,w-24,'#c6d3ea','center');
      }
    }
    spot(x, y, w, color) {
      const ctx = this.ctx, k = this.dpr, r = Math.ceil(w*.75*k), key = color+r;
      let lamp = this.lamps.get(key);
      if (!lamp) {
        const c = surface(r*2,r+Math.ceil(w*.5*k)), g = c.createRadialGradient(r,r,10*k,r,r,r);
        g.addColorStop(0,color+'4d'); g.addColorStop(1,color+'00');
        c.fillStyle = g; c.fillRect(0,0,r*2,r*2);
        lamp = c.canvas;
        if (this.lamps.size > 5) this.lamps.clear();
        this.lamps.set(key,lamp);
      }
      ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.drawImage(lamp,Math.round(x*k)-r,Math.round((y-w*.4)*k)-r); ctx.restore();
    }
    stripLadder(m, clock) {
      const b = this.box, ctx = this.ctx, room = Math.max(5,Math.min(9,Math.floor(this.W/62))), {list,start,line} = this.listed(m,room), n = list.length;
      const showLine = line > 0 && m.players.length > 2, gap = showLine ? 14 : 0, w = Math.min(92,(this.W-16-gap)/n), left = (this.W-w*n-gap)/2, y = b.top+8, f = Math.min(w-6,b.strip-56), seen = new Set();
      list.forEach((p,i) => {
        const below = showLine && i >= line-start, goal = left+i*w+(below ? gap : 0), old = this.rowsAt.get(p.id), x = old == null ? goal : mix(old,goal,.16);
        this.rowsAt.set(p.id,x); seen.add(p.id);
        const k = p.alive ? 0 : clamp((m.time-p.outAt-.25)*2,0,1);
        ctx.save(); ctx.globalAlpha = 1-k; ctx.translate(x,y+k*k*60);
        this.glass(2,0,w-4,f+44,below ? '#ff344d66' : '#8aadd440',below ? '#260d1ae0' : '#0a1222df',10);
        ctx.drawImage(People.face(p.id,this.mood(m,p,below ? 'sad' : 'calm').mood),w/2-f/2,2,f,f);
        this.fit(p.label,w/2,f+12,12.5,w-10,below ? '#e9b9c2' : '#fff','center');
        ctx.font = `400 18px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.fillStyle = below ? '#ff96a3' : '#ffcb58'; ctx.fillText(p.total,w/2,f+31);
        ctx.restore();
      });
      for (const id of this.rowsAt.keys()) if (!seen.has(id)) this.rowsAt.delete(id);
      const at = line-start;
      if (showLine && at >= 0 && at <= n) { const x = left+at*w+gap/2; ctx.save(); ctx.shadowColor = '#ff344d'; ctx.shadowBlur = 10; ctx.fillStyle = '#ff344d'; ctx.fillRect(x-1.5,y-6,3,f+56); ctx.restore(); }
    }
    stripSolo(m, clock) {
      const b = this.box, t = m.turn, p = m.byId[t.id], r = t.rival >= 0 ? m.byId[t.rival] : null, size = Math.min(b.strip*1.18,this.W*.36), y = this.H;
      const side = size*.42, need = this.needText(m), mid = this.W/2, room = this.W-side*4-4, good = this.verdict && t.stage === 'settle' ? this.verdict : null;
      const act = this.acting(m,p,clock);
      this.spot(this.W-side,y,size,People.look(p.id).color);
      this.person(p,this.W-side,y-8,size,1,act);
      if (r) { this.person(r,side,y-8,size*.86,-1,t.heckler === r.id && t.stage === 'aim' && m.time-t.t0 < .95 ? {pose:'cough',mood:'cough',time:clock} : this.acting(m,r,clock)); }
      const top = b.top+b.strip*.14;
      this.fit(p.label,mid,top+4,14,room,'#8fe3ff','center');
      this.fit(good ? good.safe ? '생존!' : '탈락 위기' : need[0],mid,top+b.strip*.24,Math.min(25,b.strip*.2),room,good ? good.safe ? '#6ef0b4' : '#ff7d8c' : '#ffcb58','center');
      this.fit(need[1],mid,top+b.strip*.43,12.5,room,'#c6d3ea','center');
      if (r) this.fit((t.heckler === r.id ? '에헴! ' : '')+r.label+' 자리',mid,top+b.strip*.6,12.5,room,'#ffa06b','center');
    }
    trio(m, clock) {
      const b = this.box, list = m.shoot.throws.map(s => m.byId[s.id]), order = m.shoot.ring?.order;
      const passed = p => order && m.time >= m.shoot.ring.t0+m.shoot.ring.dur*(order.find(o => o.id === p.id).gap/order[2].gap)**1.25;
      const told = p => { const i = order.findIndex(o => o.id === p.id); return [i < 2 ? '통과' : '탈락',(order[i].gap*Darts.MM).toFixed(1)+'mm',i < 2]; };
      list.forEach((p,i) => {
        const color = People.look(p.id).color, state = this.acting(m,p,clock);
        if (this.wide) {
          const w = Math.min(290,b.side-12), h = (this.H-24)/3, y = 12+i*h;
          this.spot(10+w*.34,y+h,h*.9,color);
          this.person(p,14+w*.36,y+h-10,Math.min(h*1.02,w*.86),-1,state);
          this.glass(10,y+h-44,w,38,color+'99','#0b1324ee',10);
          const done = passed(p) && told(p);
          this.fit(p.label,20,y+h-25,16,w-(done ? 108 : 24));
          if (done) this.fit(done[0]+' '+done[1],w,y+h-25,14,100,done[2] ? '#6ef0b4' : '#ff7d8c','right');
        } else {
          const w = this.W/3, x = w*i+w/2, size = Math.min(b.strip*.92,w*.95), done = passed(p) && told(p);
          this.person(p,x+6,this.H-34,size,-1,state);
          this.glass(w*i+4,this.H-40,w-8,36,color+'99','#0b1324ee',9);
          this.fit(p.label,x,this.H-29,13,w-18,'#fff','center');
          this.fit(done ? done[0]+' '+done[1] : '불을 노립니다',x,this.H-13,11,w-14,done ? done[2] ? '#6ef0b4' : '#ff7d8c' : '#a5b4ca','center');
        }
      });
      if (this.wide) {
        const w = Math.min(290,b.side-12), x = this.W-w/2-8, y = this.H/2-74;
        this.glass(x-w/2,y,w,148,'#ffcb5899','#0b1324ee',14);
        this.fit('불 쟁탈전',x,y+28,20,w-20,'#ffcb58','center');
        this.fit('가장 먼 한 명',x,y+66,24,w-20,'#fff','center');
        this.fit('탈락',x,y+104,32,w-20,'#ff6d7f','center');
      }
    }
    versus(m, clock) {
      const b = this.box, d = m.duel, t = m.turn, ctx = this.ctx;
      if (this.finalOf !== m) { this.finalOf = m; this.finalAt = m.time; }
      const intro = d.leg === 0 ? 1-ease((m.time-this.finalAt)*2) : 0;
      d.pair.forEach((p,i) => {
        const facing = i ? 1 : -1, color = People.look(p.id).color, on = t?.id === p.id;
        const state = this.acting(m,p,clock);
        const w = this.wide ? Math.min(300,b.side-8) : this.W*.36, x = (i ? this.W-w/2-4 : w/2+4)+(i ? 1 : -1)*intro*w, h = this.wide ? 112 : 46, base = this.H-h;
        this.spot(x,base,w,color);
        this.person(p,x,base+6,this.wide ? Math.min(w*1.04,base*.7) : Math.min(b.strip*.95,w*1.1),facing,state);
        this.glass(x-w/2+2,base,w-4,h-4,on ? '#ffffffcc' : color+'99',on ? '#13304aee' : '#0b1324f2',this.wide ? 14 : 9);
        this.fit(p.label,x,base+(this.wide ? 21 : 13),this.wide ? 18 : 13,w-20,'#fff','center');
        // One lamp per leg needed.
        const r = this.wide ? 9 : 5.5, gap = r*2.9;
        for (let j=0;j<d.target;j++) { ctx.beginPath(); ctx.arc(x+(j-(d.target-1)/2)*gap,base+(this.wide ? 48 : 31),r,0,TAU); ctx.fillStyle = j < p.legs ? '#ffcb58' : '#ffffff1c'; ctx.fill(); ctx.strokeStyle = j < p.legs ? '#fff1c4' : '#ffffff55'; ctx.lineWidth = 1.5; ctx.stroke(); }
        if (this.wide) {
          const thrown = p.darts.length, mark = d.bull ? thrown ? (Math.hypot(p.darts[0].x,p.darts[0].y)*Darts.MM).toFixed(1)+'mm' : '' : thrown ? p.total+'점' : '';
          this.fit(on && t.stage !== 'settle' ? this.needText(m)[0] : d.measure && m.time < d.measure.t0+d.measure.dur ? '측정 중…' : mark || '대기',x,base+82,24,w-20,on || mark ? '#ffcb58' : '#7c8ba6','center');
        }
      });
      if (!this.wide) {
        const x = this.W/2, room = this.W*.26, y = b.top+b.strip*.2, need = this.needText(m);
        this.fit(d.pair[0].legs+' : '+d.pair[1].legs,x,y,28,room,'#fff','center',DISPLAY);
        if (need && t.stage !== 'settle') { this.fit(need[0],x,y+32,16,room,'#ffcb58','center'); this.fit(need[1],x,y+52,11,room,'#c6d3ea','center'); }
      }
      if (t?.heckler >= 0 && t.stage === 'aim' && m.time-t.t0 < .95) {
        const i = d.pair.findIndex(p => p.id === t.heckler), w = this.wide ? Math.min(300,b.side-8) : this.W*.36;
        this.label('에헴!',i ? this.W-w*.7 : w*.7,this.wide ? this.H-130-w*.92 : b.top-6,this.wide ? 30 : 20,'#ffd45e');
      }
    }
    champion(m, clock) {
      const ctx = this.ctx, b = this.box, p = m.champion, loser = m.duel.pair.find(q => q !== p), k = ease((m.time-m.wonAt)*2.4), size = Math.min(this.H*.74,this.W*.62,520);
      const i = m.duel.pair.indexOf(p), home = i ? this.W-b.side/2 : b.side/2, x = mix(this.wide ? home : i ? this.W*.8 : this.W*.2,this.W/2,k), y = this.H+6;
      ctx.fillStyle = `rgba(3,6,18,${.5*k})`; ctx.fillRect(0,0,this.W,this.H);
      ctx.save(); ctx.translate(this.W/2,this.H*.52); ctx.rotate(clock*.18); ctx.globalCompositeOperation = 'lighter';
      for (let j=0;j<12;j++) { ctx.rotate(TAU/12); ctx.fillStyle = `rgba(255,205,96,${.075*k})`; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(this.W,-this.W*.12); ctx.lineTo(this.W,this.W*.12); ctx.fill(); }
      ctx.restore();
      const w = this.wide ? Math.min(230,b.side) : this.W*.3;
      this.person(loser,i ? w/2+6 : this.W-w/2-6,this.H+4,w*.95,i ? -1 : 1,this.acting(m,loser,clock));
      this.person(p,x,y,mix(size*.6,size,k),i ? 1 : -1,{pose:'cheer', mood:'joy', time:clock});
    }
    party(m) {
      if (reduce.matches) return;
      const ctx = this.ctx, t = m.time-m.wonAt;
      for (const p of this.confetti) {
        ctx.save(); ctx.translate((p.x+Math.sin(t*2+p.r)*.02)*this.W,(p.y+t*p.s+.35*t*t*.4)*this.H); ctx.rotate(p.r+t*5);
        ctx.fillStyle = p.c; ctx.fillRect(-5,-3,10,6*Math.abs(Math.cos(t*6+p.r))+1); ctx.restore();
      }
    }
  }
  return Renderer;
})();
