'use strict';

const Stage = (() => {
  const TAU = Math.PI*2, INK = Cast.INK, FONT = 'Pretendard, "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v)), mix = (a,b,k) => a+(b-a)*k;
  const ease = k => { k = clamp(k,0,1); return k*k*(3-2*k); }, pop = k => { k = clamp(k,0,1); return 1+2.7*(k-1)**3+1.7*(k-1)**2; };
  const LABELS = ['바위','보','가위'];
  const HEART = new Path2D('M0 9C-14 -1 -11 -12 -4.5 -11.5C-1.5 -11.3 0 -8.5 0 -7C0 -8.5 1.5 -11.3 4.5 -11.5C11 -12 14 -1 0 9Z');
  const CROWN = new Path2D('M-34 0L-40 -34L-18 -18L0 -44L18 -18L40 -34L34 0Z');

  class Theatre {
    constructor(canvas, still) {
      this.canvas = canvas; this.c = canvas.getContext('2d'); this.still = still;
      this.reset();
    }
    reset() {
      this.seats = new Map(); this.moods = new Map(); this.notes = []; this.bits = []; this.falls = new Map(); this.colors = new Map();
      this.cam = {x:.5, y:.5, z:1}; this.dim = 0; this.kick = 0; this.refMood = ['calm',0]; this.sweep = null; this.counts = null; this.hit = null; this.confetti = []; this.view = '';
    }
    resize() {
      const {width,height} = this.canvas.getBoundingClientRect();
      this.dpr = Math.min(2,Math.max(1.25,devicePixelRatio || 1),2200/Math.max(width,height,1))*Pace.quality;
      this.W = width; this.H = height;
      this.canvas.width = Math.round(width*this.dpr); this.canvas.height = Math.round(height*this.dpr);
      this.view = ''; this.veil = null;
    }
    look(p) { return this.colors.has(p.id) ? {...Cast.look(p.id), color:this.colors.get(p.id)} : Cast.look(p.id); }
    feel(id, mood, seconds) { this.moods.set(id,{mood, from:this.now, until:this.now+seconds}); }
    mood(p, fallback='calm') { const f = this.moods.get(p.id); return f && this.now < f.until ? f.mood : fallback; }
    note(id, text, color='#fff', seconds=1.2, kind='pop') { this.notes = this.notes.filter(n => n.id !== id || n.kind !== kind); this.notes.push({id, text, color, kind, at:this.now, until:this.now+seconds}); }

    // ---------------------------------------------------------------- what an event looks like
    handle(e, m) {
      this.now = m.time;
      const s = m.pace;
      switch (e.type) {
        case 'round': this.sweep = this.counts = null; this.refMood = ['calm',0]; break;
        case 'feint': this.refMood = ['sly',m.time+1.2]; break;
        case 'throw': this.kick = .6; if (e.crowd) { this.counts = [0,0,0]; for (const p of m.cast) this.counts[p.hand]++; } break;
        case 'sweep': this.sweep = {at:m.time}; break;
        case 'again': for (const p of m.cast) this.feel(p.id,'shock',.8*s); break;
        case 'doubt': this.feel(e.id,'worry',.8*s); this.note(e.id,'바꿀까…?','#fff',.75*s,'talk'); break;
        case 'switched': this.note(e.id,e.saved ? '바꿔서 살았다!' : '바꾸지 말걸!',e.saved ? '#7dffc4' : '#ff9ab5',1.3*s,'talk'); this.feel(e.id,e.saved ? 'joy' : 'shock',1.3*s); break;
        case 'late': this.feel(e.id,'sly',.8*s); this.note(e.id,'슬쩍…','#fff',.8*s,'talk'); break;
        case 'tattle': this.feel(e.id,'shock',1.6*s); this.feel(e.by,'fierce',1.6*s); this.note(e.by,'심판님! 늦게 냈어요!','#fff',1.2*s,'talk'); this.refMood = ['blow',m.time+1.3*s]; break;
        case 'unseen': this.feel(e.id,'sly',1*s); this.note(e.id,'히히, 못 봤지?','#fff',.8*s,'talk'); break;
        case 'verdict':
          for (const id of e.win) this.feel(id,'joy',1.2*s);
          for (const id of e.lose) { this.feel(id,e.fallen.includes(id) ? 'dizzy' : 'sad',1.4*s); this.burst(id,'#ff4f86',7); }
          break;
        case 'steal': this.feel(e.id,'joy',1.6*s); this.feel(e.on,e.left ? 'shock' : 'dizzy',1.6*s); this.hit = {from:e.on, to:e.id, at:m.time, dur:.75*s}; this.note(e.id,'하트 강탈!','#ffd75e',1.3*s); break;
        case 'doom': for (const id of e.ids) this.feel(id,'worry',2*s); break;
        case 'picked': for (const id of e.ids) this.feel(id,'joy',1*s); break;
        case 'out': for (const id of e.ids) this.feel(id,'dizzy',2.4*s); break;
        case 'revival': case 'duel': case 'final': this.kit([m.duel?.a,m.duel?.b].filter(Boolean)); break;
        case 'clash': this.kick = .5+e.heat*.25; break;
        case 'tie': this.kick = 1; for (const p of [m.duel.a,m.duel.b]) this.feel(p.id,e.n > 1 ? 'fierce' : 'shock',.9*s); break;
        case 'point': this.kick = 1; this.feel(e.id,'joy',2.2*s); this.feel(e.loser,e.over ? 'dizzy' : 'sad',2.2*s); break;
        case 'back': this.feel(e.id,'joy',2); break;
        case 'seated': for (const id of e.ids) { this.feel(id,'joy',1.6); this.note(id,'당첨 확정!','#ffd75e',1.4); } break;
        case 'win':
          this.feel(e.id,'joy',99); this.feel(e.loser,'sad',99);
          this.confetti = Array.from({length:120},(_,i) => ({x:(i*.618)%1, y:-((i*.377)%1), v:.3+((i*.71)%1)*.4, r:i*1.7, c:Cast.COLORS[i%10]}));
      }
    }
    // Two players of one colour would be hard to tell apart in a duel.
    kit(pair) {
      if (pair.length === 2 && this.look(pair[0]).color === this.look(pair[1]).color) this.colors.set(pair[1].id,Cast.COLORS.find(c => c !== this.look(pair[0]).color));
    }
    burst(id, color, count) {
      const s = this.seats.get(id);
      if (!s || this.still) return;
      for (let i=0;i<count;i++) this.bits.push({x:s.x, y:s.y-s.k*150, vx:Math.cos(i*2.4)*(40+i*14), vy:-70-(i*37)%60, at:this.now, color, r:i});
      if (this.bits.length > 160) this.bits.splice(0,this.bits.length-160);
    }

    draw(m, clock, dt=1/60) {
      const {c,W,H} = this;
      if (!W || !H) return;
      this.now = m.time; this.clock = clock;
      this.kick *= Math.exp(-dt*8);
      const b = m.beat, tight = m.phase === 'duel' && m.duel, slow = tight && m.duel.heat > 1 && ['clash','fingers','chant2'].includes(b.name);
      let goal = {x:.5, y:.5, z:1}, dark = 0;
      if (slow) { goal = {x:.5, y:W > H*1.2 ? .42 : .34, z:m.duel.heat > 2 ? 1.24 : 1.1}; dark = m.duel.heat > 2 ? .5 : .25; }
      else if (m.focus !== null && m.phase === 'ref' && ['doubt','late','tattle','unseen','steal'].includes(b.name) && this.seats.has(m.focus)) { const s = this.seats.get(m.focus); goal = {x:s.x/W, y:(s.y-s.k*70)/H, z:1.12}; }
      if (this.still) goal.z = 1;
      if (goal.z === 1 && Math.abs(this.cam.z-1) < .001) this.cam.z = 1;
      const k = 1-Math.exp(-dt*5);
      for (const key of ['x','y','z']) this.cam[key] = mix(this.cam[key],goal[key],k);
      this.dim = mix(this.dim,dark,1-Math.exp(-dt*5));
      c.setTransform(1,0,0,1,0,0); c.clearRect(0,0,this.canvas.width,this.canvas.height);
      c.setTransform(this.dpr,0,0,this.dpr,0,0);
      c.save();
      const court = !['win','duel','crowd'].includes(m.phase) && !(m.phase === 'done' && m.champion) && !(m.phase === 'start' && m.players.length > 24);
      const box = court ? this.box(m) : null, shake = this.still ? 0 : this.kick*(court ? 4 : 7);
      if (box) this.cam.z = Math.min(this.cam.z,Math.max(1,Math.min(W/(box.r-box.l),H/(box.b-box.t))));
      // Zooming keeps the edges of the picture outside the frame, and the referee and all players inside.
      const z = this.cam.z, hold = (v,half,size,from,to) => clamp(clamp(v,Math.min(size/2,to-half),Math.max(size/2,from+half)),half,size-half);
      const cx = hold(this.cam.x*W,W/2/z,W,box ? box.l : 0,box ? box.r : W), cy = hold(this.cam.y*H,H/2/z,H,box ? box.t : 0,box ? box.b : H);
      this.margin = box ? [(box.l-cx)*z+W/2,(box.t-cy)*z+H/2,W/2-(box.r-cx)*z,H/2-(box.b-cy)*z].map(v => Math.round(v)) : null;
      c.translate(W/2+Math.sin(clock*91)*shake,H/2+Math.cos(clock*113)*shake); c.scale(z,z); c.translate(-cx,-cy);
      if (m.phase === 'win' || m.phase === 'done' && m.champion) this.triumph(m);
      else if (m.phase === 'duel') this.face(m);
      else if (m.phase === 'crowd' || m.phase === 'start' && m.players.length > 24) this.crowd(m,dt);
      else this.court(m,dt);
      this.debris();
      c.restore();
      if (court && W > 760) this.rule(m,H*.39);
      if (this.dim > .02) {
        if (!this.veil) {
          const {width,height} = this.canvas; this.veil = document.createElement('canvas'); this.veil.width = width; this.veil.height = height;
          const v = this.veil.getContext('2d'), g = v.createRadialGradient(W/2,H*.42,Math.min(W,H)*.3,W/2,H*.42,Math.max(W,H)*.72);
          g.addColorStop(0,'#04061c00'); g.addColorStop(1,'#04061c'); v.scale(this.dpr,this.dpr); v.fillStyle = g; v.fillRect(0,0,W,H);
        }
        c.save(); c.setTransform(1,0,0,1,0,0); c.globalAlpha = Math.min(1,this.dim*1.6); c.drawImage(this.veil,0,0); c.restore();
      }
      if (this.confetti.length && !this.still && m.wonAt) this.party(m);
    }

    // ---------------------------------------------------------------- lettering
    text(str, x, y, size, color='#fff', {align='center', width=0, weight=900, edge=true, skew=false}={}) {
      const c = this.c;
      let s = size;
      const set = () => c.font = `${skew ? 'italic ' : ''}${weight} ${s}px ${FONT}`;
      set();
      if (width) {
        while (s > size*.7 && c.measureText(str).width > width) { s -= 1; set(); }
        if (c.measureText(str).width > width) { const list = [...str]; while (list.length > 1 && c.measureText(list.join('')+'…').width > width) list.pop(); str = list.join('')+'…'; }
      }
      c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
      if (edge) { c.strokeStyle = INK; c.lineWidth = Math.max(3,s*.2); c.strokeText(str,x,y); }
      c.fillStyle = color; c.fillText(str,x,y);
      return c.measureText(str).width;
    }
    bubble(str, x, y, size, color='#fff', k=1) {
      const c = this.c;
      c.save(); c.font = `900 ${size}px ${FONT}`;
      const w = c.measureText(str).width+size*1.3, h = size*1.75, bx = clamp(x,w/2+4,this.W-w/2-4);
      c.translate(bx,y); c.scale(k,k);
      c.beginPath(); c.roundRect(-w/2,-h,w,h,h*.42); c.moveTo(clamp(x-bx,-w/2+12,w/2-12)-7,-2); c.lineTo(clamp(x-bx,-w/2+12,w/2-12),10); c.lineTo(clamp(x-bx,-w/2+12,w/2-12)+7,-2);
      c.lineWidth = 5; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(); c.fillStyle = color === '#fff' ? '#fff' : color; c.fill();
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = INK; c.fillText(str,0,-h/2+1);
      c.restore();
    }
    plate(x, y, w, h, color, fill='#0a0c31e8') {
      const c = this.c;
      c.save(); c.translate(x,y); c.transform(1,0,-.12,1,0,0);
      c.beginPath(); c.roundRect(-w/2,-h/2,w,h,Math.min(7,h*.25)); c.fillStyle = fill; c.fill(); c.lineWidth = 1.5; c.strokeStyle = color; c.stroke();
      c.fillStyle = color; c.beginPath(); c.roundRect(-w/2,-h/2,Math.min(6,w*.06),h,3); c.fill();
      c.restore();
    }
    glove(move, x, y, size, color, {turn=0, flip=1, k=1, alpha=1, grey=false}={}) {
      const c = this.c;
      c.save(); c.translate(x,y); c.scale(flip,1); c.rotate(turn); c.scale(size/200,size/200); c.globalAlpha *= alpha;
      if (k >= 1) {
        const px = Math.min(640,Math.ceil(size*this.dpr/80)*80);
        if (grey) c.drawImage(Cast.glove(move,color,px),-102,-101,204,204);
        else c.drawImage(Cast.glowing(move,color,px,Math.round(Math.min(26,px/this.dpr*.12))),-142,-141,284,284);
      } else {
        if (!grey) { c.shadowColor = color; c.shadowBlur = Math.min(26,size*.12); }
        Cast.hand(c,move,color,k);
      }
      c.restore();
    }
    // ---------------------------------------------------------------- the referee
    referee(m, x, y, size) {
      const c = this.c, b = m.beat, p = clamp((this.now-b.t0)/Math.max(.01,b.dur),0,1), mood = this.now < this.refMood[1] ? this.refMood[0] : b.name === 'verdict' && !m.cast.some(q => q.result < 0) ? 'joy' : 'calm';
      const wide = this.W > 620, gap = size*(wide ? .82 : .68), hs = size*(wide ? .78 : .66);
      c.save(); c.translate(x,y); c.scale(size/232,size/232); Cast.referee(c,mood,this.clock); c.restore();
      const r = m.ref, hue = move => Cast.HAND_COLORS[move];
      const pump = b.name.startsWith('chant') ? Math.sin(p*Math.PI)*size*.17 : 0, lift = y-size*.48;
      const shown = ['throw','late','tattle','unseen','verdict','steal','regroup'].includes(b.name) && r.hand !== null && m.cast.some(q => q.hand !== null);
      const labels = (move,px,py) => { this.plate(px,py,size*.44,size*.17,hue(move)); this.text(LABELS[move],px,py+1,size*.115); };
      if (r.pair) {
        // Both hands out, and then only one of them stays.
        const other = r.pair[0] === r.hand ? 1 : 0;
        for (const i of [0,1]) {
          const gone = i === other && (shown ? 1 : b.name === 'drop' ? p*.0 : 0), jab = b.name === 'drop' ? Math.sin(p*Math.PI*3)*size*.05 : 0;
          if (b.name.startsWith('chant') || b.name === 'ready') this.glove(0,x+(i ? 1 : -1)*gap,lift-pump,hs*.8,'#ffc640',{flip:i ? 1 : -1, turn:.2});
          else if (!gone) { const k = b.name === 'pairs' ? pop(p*5) : 1; this.glove(r.pair[i],x+(i ? 1 : -1)*gap,lift-jab,hs*(shown ? 1.12 : .92)*k,hue(r.pair[i]),{flip:i ? 1 : -1, turn:.15}); labels(r.pair[i],x+(i ? 1 : -1)*gap,y-size*.04); }
          else if (b.name === 'throw') this.glove(r.pair[i],x+(i ? 1 : -1)*gap,lift+p*size*.5,hs*(1-p*.6),'#5b628f',{flip:i ? 1 : -1, alpha:1-p, grey:true});
        }
        return;
      }
      if (shown) {
        const age = this.now-(this.shownAt ?? this.now);
        this.glove(r.hand,x+gap,lift-size*.03,hs*1.12*pop(age*5),hue(r.hand),{turn:.12});
        labels(r.hand,x+gap,y-size*.04);
      } else {
        this.shownAt = this.now;
        // A feint: the referee shows one hand on the way and lands with another.
        const fake = r.first !== null && b.name === 'chant2' && p > .3;
        this.glove(fake ? r.first : 0,x+gap,lift-pump,hs*(fake ? .92 : .86),fake ? hue(r.first) : '#ffc640',{turn:.2-pump*.004});
      }
    }
    // A vertical gradient over the whole width, in plain bars of equal alpha: far cheaper than a gradient.
    fade(color, from, to, stops) {
      const c = this.c, m = c.getTransform(), y0 = m.f+m.d*from, size = m.d*(to-from), {width,height} = this.canvas;
      const level = y => { const t = clamp((y+.5-y0)/size,0,1), i = Math.max(1,stops.findIndex(s => s[0] >= t)), [a,u] = stops[i-1], [b,v] = stops[i]; return Math.round(255*mix(u,v,(t-a)/(b-a))); };
      c.save(); c.setTransform(1,0,0,1,0,0); c.fillStyle = color;
      let start = Math.max(0,Math.ceil(y0)), now = level(start);
      for (let y=start+1;y<=height;y++) {
        const next = y < height ? level(y) : -1;
        if (next === now) continue;
        c.globalAlpha = now/255; c.fillRect(0,start,width,y-start);
        start = y; now = next;
      }
      c.restore();
    }
    floor(y) { this.fade('#070a26',y-30,this.H,[[0,0],[.12,.659],[1,.933]]); }

    // ---------------------------------------------------------------- everybody with hearts
    grid(list, x, y, w, h) {
      const n = list.length, key = list.map(p => p.id).join()+w+h;
      if (this.view !== key) {
        let best = null;
        for (let cols=1;cols<=n;cols++) {
          const rows = Math.ceil(n/cols), k = Math.min(w/cols/236,h/rows/282);
          if (!best || k > best.k*1.001) best = {cols,rows,k};
        }
        const k = Math.min(best.k,1.15), cw = Math.min(w/best.cols,k*290), ch = Math.min(h/best.rows,k*310);
        list.forEach((p,i) => {
          const row = Math.floor(i/best.cols), inRow = Math.min(best.cols,n-row*best.cols), col = i-row*best.cols;
          const to = {x:x+w/2+(col-(inRow-1)/2)*cw, y:y+h/2+(row-(best.rows-1)/2)*ch+k*54, k}, old = this.seats.get(p.id);
          this.seats.set(p.id,{...(old || to), to});
        });
        this.view = key;
      }
    }
    court(m, dt) {
      const {c,W,H} = this, top = H*(W > 620 ? .39 : .33), size = top*.96;
      const list = m.players.filter(p => p.alive || m.cast.includes(p) && !this.fell(p) || p.outAt && this.now-p.outAt < .5 && m.cast.includes(p));
      this.floor(top);
      this.referee(m,W/2-(m.ref.pair ? 0 : size*(W > 620 ? .3 : .3)),top*1.0,size);
      this.grid(list,W*.03,top+6,W*.94,H-top-12);
      const step = 1-Math.exp(-dt*7);
      for (const p of list) { const s = this.seats.get(p.id); s.x = mix(s.x,s.to.x,step); s.y = mix(s.y,s.to.y,step); s.k = mix(s.k,s.to.k,step); }
      // The people a moment is about step forward, and the rest fall into shadow.
      const about = this.about(m), front = list.filter(p => about.includes(p.id));
      this.shade = mix(this.shade || 0,front.length ? .5 : 0,1-Math.exp(-dt*9));
      for (const p of list) if (!front.includes(p)) this.player(m,p);
      if (this.shade > .02) this.fade('#04061c',top-10,top+50,[[0,0],[1,this.shade]]);
      for (const p of front) this.player(m,p,1.07);
      this.stolen(m);
      this.talk(m,list);
    }
    about(m) {
      if (m.focus === null || m.phase !== 'ref' || !['doubt','late','tattle','unseen','steal'].includes(m.beat.name)) return [];
      return [m.focus, m.beat.name === 'tattle' ? m.tattler : m.beat.name === 'steal' ? this.hit?.from : null].filter(id => id !== null && id !== undefined);
    }
    // What has to stay in the picture: the referee with both hands, and everybody with name and hearts.
    box(m) {
      const {W,H} = this, top = H*(W > 620 ? .39 : .33), size = top*.96, reach = size*(W > 620 ? 1.3 : 1.08);
      const b = {l:W/2-(m.ref.pair ? reach : size*.65), r:W/2+(m.ref.pair ? reach : reach-size*.3), t:top*.05, b:top};
      for (const p of m.players) {
        const s = this.seats.get(p.id);
        if (!p.alive || !s) continue;
        const {x,y,k} = s.to || s, name = clamp(k*30,11,24);
        b.l = Math.min(b.l,x-k*128); b.r = Math.max(b.r,x+k*135); b.t = Math.min(b.t,y-k*215); b.b = Math.max(b.b,y+k*30+name*.75+clamp(k*1.05,.5,1.15)*26);
      }
      return {l:Math.max(0,b.l-5), r:Math.min(W,b.r+5), t:Math.max(0,b.t-3), b:Math.min(H,b.b+5)};
    }
    fell(p) { return !p.alive && this.now-p.outAt > .5; }
    rule(m, top) {
      const {W} = this, lines = {ref:['지면 하트 -1','혼자 이기면 강탈!'], two:['하나 빼기','두 손 중 하나만 남긴다'], sudden:['서든데스','못 이기면 탈락'], contest:['자리 싸움','이긴 순서대로 생존'], seats:['당첨 확정','하트가 많은 순서'], final:['결승','']}[m.kind] || ['단체 가위바위보','하트를 지켜라!'];
      const hot = m.kind === 'sudden' || m.kind === 'contest', x = W*.125, w = W*.2;
      this.plate(x,top*.36,w,top*.21,hot ? '#ff5a86' : '#4feaff'); this.text(lines[0],x,top*.365,top*.1,hot ? '#ffb1c5' : '#fff',{width:w*.88});
      this.text(lines[1],x,top*.58,top*.068,'#c9d2ff',{width:w*1.05, weight:800});
      const left = m.alive.length, X = W*.86;
      this.text(String(left),X,top*.36,top*.25,'#4feaff',{skew:true}); this.text('명 생존',X,top*.58,top*.075,'#c9d2ff',{weight:800});
    }
    player(m, p, grow=1) {
      const c = this.c, s = this.seats.get(p.id), b = m.beat, t = clamp((this.now-b.t0)/Math.max(.01,b.dur),0,1), k = s.k, inCast = m.cast.includes(p) || m.phase === 'start' || b.name === 'arena';
      const l = this.look(p), fall = !p.alive ? clamp((this.now-p.outAt)*2.4,0,1) : 0, hand = p.hand;
      const danger = p.hearts === 1 && p.alive && !p.seat, resolved = ['verdict','steal','out','doom','picked'].includes(b.name) && p.result !== null;
      let mood = this.mood(p,p.seat ? 'joy' : inCast && ['chant1','chant2','throw','late'].includes(b.name) ? 'fierce' : danger ? 'worry' : 'calm');
      c.save();
      c.globalAlpha = (inCast || p.seat ? 1 : .42)*(1-fall);
      // Disc of light: what the last throw meant for this player.
      const tint = p.seat ? '#ffc640' : resolved ? p.result > 0 ? '#4fffb0' : p.result < 0 ? '#ff507f' : '#8fa0ff' : m.focus === p.id ? '#ffffff' : l.color;
      c.save(); c.translate(s.x,s.y); c.scale(1,.3); const g = c.createRadialGradient(0,0,4,0,0,k*108); g.addColorStop(0,tint+'aa'); g.addColorStop(1,tint+'00'); c.fillStyle = g; c.beginPath(); c.arc(0,0,k*108,0,TAU); c.fill(); c.restore();
      let hop = 0, lean = 0, squash = 0;
      if (resolved && p.result > 0 && p.alive) hop = Math.abs(Math.sin(this.clock*8+p.id))*k*16;
      if (mood === 'dizzy') lean = Math.sin(this.clock*5+p.id)*.13+fall*1.4;
      if (m.focus === p.id && b.name !== 'steal') lean = Math.sin(this.clock*22)*.02;
      let main = {move:0, x:76, y:-42, size:.4}, other = null;
      if (inCast && b.name.startsWith('chant')) { const up = Math.sin(t*Math.PI); main = {move:0, x:76, y:-52-up*52, size:.46, turn:-up*.25}; squash = Math.max(0,t-.8)*.25; }
      if (inCast && b.name === 'doubt') main = p.first !== null ? {move:Math.sin(this.clock*15) > 0 ? p.first : hand, x:76, y:-84, size:.5, turn:Math.sin(this.clock*30)*.09} : {move:0, x:76, y:-62, size:.46};
      const open = hand !== null && inCast && !b.name.startsWith('chant') && !['doubt','ready','pairs','drop','seats','seated','doom','arena','start'].includes(b.name) && !p.late;
      if (open) { const age = this.now-(s.shown ??= this.now); main = {move:hand, x:80, y:-92, size:.6*pop(age*5), turn:.1}; }
      else if (hand === null || b.name.startsWith('chant')) s.shown = undefined;
      if (p.pair && ['pairs','drop','throw'].includes(b.name)) {
        // pair[0] is the left glove, pair[1] the right one; the dropped one sinks.
        const kept = p.pair[1] === hand ? 1 : 0, gone = b.name === 'throw' ? ease(t*2.5) : 0, a = b.name === 'pairs' ? pop(t*5) : 1, jab = b.name === 'drop' ? Math.sin(t*Math.PI*3)*7 : 0;
        const at = (i,x) => ({move:p.pair[i], x, y:-88-jab+(i === kept ? -4 : gone*70), size:Math.max(.01,.52*a*(i === kept ? 1+gone*.15 : 1-gone)), turn:.1});
        main = at(1,80); other = at(0,80);
      } else if (p.pair && open && p.pair[0] === hand) { other = main; main = {move:0, x:70, y:-32, size:.3}; }
      c.save(); c.translate(s.x,s.y-hop+fall*fall*k*120); c.scale(k*.93*grow,k*.93*grow);
      Cast.animal(c,l,{mood, t:this.clock, main, other, lean, squash});
      if (p.seat) { c.translate(0,l.kind === 'rabbit' ? -224 : -182); c.lineWidth = 6; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(CROWN); c.fillStyle = '#ffc640'; c.fill(CROWN); }
      c.restore();
      const size = clamp(k*30,11,24), w = Math.min(k*205,this.W*.4), y = s.y+k*30;
      this.plate(s.x,y,w,size*1.5,danger ? '#ff507f' : p.seat ? '#ffc640' : l.color,danger ? '#3a1030ee' : '#0a0c31e8');
      this.text(p.label,s.x,y+1,size,'#fff',{width:w*.86, weight:900});
      // Hearts
      const total = Math.max(Rps.HEARTS,p.hearts), hs = clamp(k*1.05,.5,1.15), lost = resolved && p.result < 0 ? clamp((this.now-b.t0)/Math.max(.1,b.dur)*2,0,1) : 0;
      if (!p.seat && m.phase !== 'crowd') for (let i=0;i<total;i++) {
        const on = i < p.hearts, just = !on && i === p.hearts && lost > 0 && lost < 1;
        c.save(); c.translate(s.x+(i-(total-1)/2)*hs*27,y+size*.75+hs*16); c.scale(hs*(just ? 1+lost*.8 : on && danger ? 1+.12*Math.sin(this.clock*9) : 1),hs*(just ? 1+lost*.8 : 1));
        c.lineWidth = 4; c.strokeStyle = INK; c.stroke(HEART); c.fillStyle = on || just ? '#ff4f86' : '#353a68'; c.globalAlpha *= just ? 1-lost : 1; c.fill(HEART);
        if (on) { c.fillStyle = '#ffffff99'; c.beginPath(); c.ellipse(-5,-6,2.4,3.2,-.5,0,TAU); c.fill(); }
        c.restore();
      }
      c.restore();
    }
    // A stolen heart flies in an arc from its owner to the thief.
    stolen(m) {
      const h = this.hit;
      if (!h) return;
      const t = (this.now-h.at)/h.dur, a = this.seats.get(h.from), b = this.seats.get(h.to);
      if (t > 1 || !a || !b) { this.hit = null; return; }
      const c = this.c, q = ease(t), x = mix(a.x,b.x,q), y = mix(a.y-a.k*60,b.y-b.k*60,q)-Math.sin(q*Math.PI)*a.k*150, s = a.k*3.4;
      c.save(); c.translate(x,y); c.rotate(Math.sin(t*20)*.2); c.scale(s,s); c.shadowColor = '#ff4f86'; c.shadowBlur = 20; c.lineWidth = 3; c.strokeStyle = INK; c.stroke(HEART); c.fillStyle = '#ff4f86'; c.fill(HEART); c.restore();
    }
    talk(m, list) {
      this.notes = this.notes.filter(n => this.now < n.until);
      for (const n of this.notes) {
        const s = this.seats.get(n.id);
        if (!s || !list.some(p => p.id === n.id)) continue;
        const age = this.now-n.at, size = clamp(s.k*30,13,25);
        if (n.kind === 'talk') this.bubble(n.text,s.x,s.y-s.k*190,size,n.color,pop(age*6));
        else this.text(n.text,clamp(s.x,60,this.W-60),s.y-s.k*(188+Math.min(1,age)*26),size*1.25*pop(age*6),n.color);
      }
    }

    // ---------------------------------------------------------------- hundreds
    crowd(m, dt) {
      const {c,W,H} = this, top = H*(W > 620 ? .36 : .31), size = top*.96, wide = W > 620;
      const list = m.players.filter(p => p.alive || p.outAt && this.now-p.outAt < .05), n = list.length, start = m.phase === 'start';
      this.floor(top);
      this.referee(m,W/2-size*.27,top*.92,size*.9);
      const chips = top+(wide ? 6 : 4), chipH = wide ? 40 : 32, y0 = chips+chipH+14, w = W*.96, h = H-y0-6, key = 'c'+n+w+h;
      if (this.view !== key) {
        const cell = Math.sqrt(w*h/n*.92), cols = Math.max(1,Math.min(n,Math.round(w/cell))), rows = Math.ceil(n/cols), cw = w/cols, ch = h/rows;
        this.unit = Math.min(cw*1.42,ch*1.34,150);
        list.forEach((p,i) => {
          const row = Math.floor(i/cols), inRow = Math.min(cols,n-row*cols), j = Math.sin(p.id*12.9)*.12;
          const to = {x:W/2+(i-row*cols-(inRow-1)/2+j+(row%2 ? .22 : -.22))*cw*.985, y:y0+(row+.95)*ch, k:1}, old = this.seats.get(p.id);
          this.seats.set(p.id,{...(old || to), to});
        });
        this.view = key;
      }
      const b = m.beat, t = clamp((this.now-b.t0)/Math.max(.01,b.dur),0,1), step = 1-Math.exp(-dt*6), u = this.unit, px = Math.max(24,Math.round(u*this.dpr)), at = c.getTransform(), exact = this.cam.z === 1;
      const shown = !start && m.cast.length && m.cast[0].hand !== null && !b.name.startsWith('chant'), resolved = this.sweep && (b.name === 'verdict' || b.name === 'regroup');
      // Paint the raised hands during the chant, a few per frame, so that the throw does not stutter.
      if (n > 60 && b.name.startsWith('chant')) {
        if (this.warmed !== px) { this.warmed = px; this.warm = 0; }
        for (let i=0;i<8 && this.warm<324;i++,this.warm++) Cast.mini(this.warm%36,['calm','joy','dizzy'][Math.floor(this.warm/108)],Math.floor(this.warm/36)%3,px);
      }
      list.forEach((p,i) => {
        const s = this.seats.get(p.id);
        s.x = mix(s.x,s.to.x,step); s.y = mix(s.y,s.to.y,step);
        let fall = 0, hop = b.name.startsWith('chant') ? Math.sin(clamp(t*1.25-((i*7)%10)*.02,0,1)*Math.PI)*u*.12 : 0, mood = 'calm', turn = 0;
        if (resolved) {
          // The defeated go down like dominoes, left to right.
          if (p.result < 0) { fall = clamp((this.now-this.sweep.at-.12-s.x/W*.75-((i*13)%7)*.012)*4.6,0,1); mood = fall > .1 ? 'dizzy' : 'sad'; turn = fall*fall*1.5; }
          else { mood = 'joy'; hop = Math.abs(Math.sin(this.clock*9+i))*u*.14; }
        } else if (shown) mood = 'calm';
        const img = Cast.mini(p.id,mood,shown ? p.hand : null,px), a = fall > .8 ? 1-(fall-.8)*2.6 : 1;
        c.save(); c.globalAlpha = Math.max(.25,a);
        if (exact && !turn) { c.setTransform(1,0,0,1,0,0); c.drawImage(img,Math.round(at.e+at.a*(s.x-u*.46)),Math.round(at.f+at.d*(s.y-hop-u*1.07))); }
        else {
          c.translate(s.x-u*.05,s.y-hop); if (turn) { c.translate(u*.2*fall,0); c.rotate(turn); }
          c.drawImage(img,-u*.41,-u*1.07,u,u*1.12);
        }
        c.restore();
      });
      // How the hall has chosen, and what that means.
      if (this.counts && !start) {
        const cw = Math.min(wide ? 190 : W*.31,W*.31);
        [0,2,1].forEach((move,i) => {
          const x = W/2+(i-1)*(cw+(wide ? 14 : 5)), good = resolved ? m.cast.some(p => p.hand === move && p.result > 0) : null, color = good === null ? Cast.HAND_COLORS[move] : good ? '#4fffb0' : '#ff507f';
          this.plate(x,chips+chipH/2,cw,chipH,color,good === null ? '#0a0c31f2' : good ? '#0d3b36f2' : '#3a1030f2');
          this.c.drawImage(Cast.glove(move,Cast.HAND_COLORS[move],96),x-cw*.45,chips+chipH/2-chipH*.62,chipH*1.24,chipH*1.24);
          this.text(LABELS[move]+' '+this.counts[move]+(good === null ? '' : good ? ' 생존' : ' 탈락'),x+cw*.13,chips+chipH/2+1,chipH*.44,good === null ? '#fff' : color,{width:cw*.68});
        });
      } else if (!start) this.text(n+'명',W/2,chips+chipH/2,chipH*.72,'#4feaff');
    }

    // ---------------------------------------------------------------- one against one
    face(m) {
      const {c,W,H} = this, d = m.duel;
      if (!d) return;
      const b = m.beat, t = clamp((this.now-b.t0)/Math.max(.01,b.dur),0,1), wide = W > H*1.15, crown = d.prize === 'crown';
      const intro = b.name === 'versus' ? ease(t*2.6) : 1, size = wide ? Math.min(H*.62,W*.28) : Math.min(H*.36,W*.44), hs = wide ? Math.min(H*.52,W*.27) : Math.min(H*.36,W*.46), hy = H*(wide ? .4 : .31);
      this.floor(H*(wide ? .8 : .72));
      if (crown) { c.save(); c.strokeStyle = '#ffc640'; c.lineWidth = 3; c.globalAlpha = .5+.3*Math.sin(this.clock*4); c.strokeRect(3,3,W-6,H-6); c.restore(); }
      const foot = H*(wide ? .84 : .86), last = b.name === 'point' || b.name === 'back';
      const moves = [d.a.hand,d.b.hand], winner = last ? d.a.result > 0 ? 0 : 1 : -1;
      [d.a,d.b].forEach((p,i) => {
        const side = i ? 1 : -1, x = W/2+side*(wide ? W*.36 : W*.3)*1+side*(1-intro)*W*.5, l = this.look(p);
        const mood = this.mood(p,b.name === 'glare' || b.name === 'versus' || b.name.startsWith('chant') || b.name === 'clash' ? 'fierce' : b.name === 'fingers' ? 'worry' : 'calm');
        const hop = winner === i ? Math.abs(Math.sin(this.clock*8))*size*.09 : 0, lean = mood === 'dizzy' ? Math.sin(this.clock*5)*.13 : b.name === 'glare' ? side*-.06 : 0;
        c.save(); c.translate(x,foot-hop); c.scale(size/215,size/215); Cast.animal(c,l,{mood, t:this.clock, main:{move:0, x:68, y:-34, size:.34}, lean}); c.restore();
        // Anger marks between two rivals.
        if (b.name === 'glare' && !this.still) this.text('#',x-side*size*.36,foot-size*.86,size*.16*(1+.2*Math.sin(this.clock*14)),'#ff5a86');
        const pw = wide ? Math.min(W*.24,250) : W*.42, py = foot+(wide ? H*.05 : H*.035), ps = wide ? clamp(H*.045,17,30) : 17;
        this.plate(x,py,pw,ps*1.65,i ? '#ff5aa6' : '#4feaff'); this.text(p.label,x,py+1,ps,'#fff',{width:pw*.86});
        // Score lamps and what this player likes to throw.
        const r = ps*.36;
        if (d.target > 1) for (let j=0;j<d.target;j++) { c.beginPath(); c.arc(x+(j-(d.target-1)/2)*r*3.1,py+ps*1.5,r,0,TAU); c.fillStyle = j < d.score[i] ? '#ffc640' : '#ffffff22'; c.fill(); c.lineWidth = 2; c.strokeStyle = j < d.score[i] ? '#fff2ba' : '#ffffff66'; c.stroke(); }
        if (crown && p.thrown.some(Boolean)) {
          const g = ps*(wide ? 1.2 : 1), hx = wide ? W/2+side*W*.135 : W/2+side*W*.25, hyy = wide ? H*.785 : H*.035+g;
          [0,2,1].forEach((move,j) => { const gx = hx+(j-1)*g*2.1; c.drawImage(Cast.glove(move,Cast.HAND_COLORS[move],64),gx-g*.95,hyy-g*.6,g*1.2,g*1.2); this.text(String(p.thrown[move]),gx+g*.55,hyy,g*.62,'#fff'); });
        }
        if (p.guess !== null && p.guess !== undefined && crown && b.name === 'chant1') this.bubble('…'+LABELS[p.guess]+'?',x,foot-size*.98,ps*.95,'#fff',pop(t*4));
      });
      // The two hands
      const accent = i => i ? '#ff5aa6' : '#4feaff', tie = b.name === 'tie';
      const draw = i => {
        const side = i ? 1 : -1, pump = b.name.startsWith('chant') ? Math.sin(t*Math.PI) : 0, loser = winner >= 0 && winner !== i;
        let x = W/2+side*hs*(wide ? .72 : .56)+side*(1-intro)*W*.4, y = hy-pump*hs*.2, turn = .45-pump*.35, move = 0, k = 1, s = hs, alpha = 1;
        if (b.name === 'clash') { x -= side*hs*.1*ease(t*4); y += Math.sin(this.clock*46)*2*d.heat; s *= 1+.05*t; }
        if (d.reveal >= 1 && !b.name.startsWith('chant') && b.name !== 'glare' && moves[i] !== null) {
          // Two fingers first: only then does it show whether the rest follows.
          if (d.reveal === 1) { move = moves[i] === 0 ? 0 : 2; k = move ? clamp(t*(d.heat > 2 ? 2.4 : 3.5),.02,1) : 1; x -= side*hs*.1; }
          else { move = moves[i]; if (move === 1) k = clamp((this.now-b.t0)*(d.heat > 2 ? 4 : 7),.02,1); x -= side*hs*.06; }
        }
        if (tie) x += Math.sin(this.clock*40)*4*(1-t);
        if (last) {
          const hit = ease(t*4);
          if (loser) { x += side*hs*.16*hit; y += hs*.2*hit; turn += side*0+.5*hit; alpha = 1-.45*hit; s *= 1-.1*hit; }
          else { x -= side*hs*.2*Math.sin(Math.min(1,t*2.4)*Math.PI*.6); s *= 1+.12*hit; }
        }
        this.glove(move,x,y,s,accent(i),{turn, flip:i ? -1 : 1, k, alpha, grey:loser});
        if (d.reveal > 1 && (last || tie) && moves[i] !== null && b.name !== 'back') { this.plate(x,hy+hs*.56,hs*.42,hs*.15,loser ? '#6b719c' : accent(i)); this.text(LABELS[moves[i]],x,hy+hs*.565,hs*.1,loser ? '#aeb4d8' : '#fff'); }
      };
      if (winner === 0) { draw(1); draw(0); } else { draw(0); draw(1); }
      const vs = wide ? Math.min(W*.1,H*.2) : W*.15;
      if (['versus','glare','ready'].includes(b.name) || b.name.startsWith('chant') && !crown) this.versus(W/2,hy+hs*.04,vs*(b.name === 'versus' ? pop(t*3) : 1),'VS');
      if (tie) this.versus(W/2,hy+hs*.02,vs*.8*pop(t*6),d.ties > 1 ? '또 비겼다!' : '비겼다!');
      if (d.target > 1 && (b.name === 'glare' || last)) this.text(d.score.join(' : '),W/2,hy-hs*(wide ? .52 : .5),vs*.62,'#fff',{skew:true});
      this.audience(m,foot);
    }
    versus(x, y, size, text) {
      const c = this.c;
      c.save(); c.translate(x,y); c.transform(1,-.1,-.2,1,0,0); c.font = `900 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.lineWidth = size*.18; c.strokeStyle = '#130e37'; c.strokeText(text,0,size*.07); c.fillStyle = '#ff8b26'; c.fillText(text,0,size*.07); c.strokeText(text,0,0); c.shadowColor = '#ff9f3e'; c.shadowBlur = size*.25; c.fillStyle = '#fff4a8'; c.fillText(text,0,0);
      c.restore();
    }
    // The others watch from the front row.
    audience(m, foot) {
      const {c,W,H} = this, list = m.players.filter(p => p !== m.duel.a && p !== m.duel.b), wide = W > H*1.15, max = Math.min(list.length,wide ? 14 : 9);
      if (!max) return;
      const near = [...list.filter(p => p.alive || p.seat),...list.filter(p => !p.alive).sort((a,b) => b.outAt-a.outAt)].slice(0,max), room = wide ? W*.46 : W*.96, s = Math.min(wide ? H*.13 : 46,room/max*1.15);
      const b = m.beat, wild = b.name === 'point' || b.name === 'tie' || b.name === 'back';
      near.forEach((p,i) => {
        const x = W/2+(i-(max-1)/2)*room/max, hop = wild ? Math.abs(Math.sin(this.clock*9+i*1.7))*s*.25 : 0, y = H-s*.72-hop;
        c.save(); c.globalAlpha = p.alive || p.seat ? 1 : .62; c.drawImage(Cast.face(p.id,wild ? 'shock' : 'calm',Math.ceil(s*this.dpr/16)*16),x-s/2,y,s,s); c.restore();
      });
    }

    // ---------------------------------------------------------------- the winner
    triumph(m) {
      const {c,W,H} = this, t = this.now-m.wonAt, k = ease(t*2.2), wide = W > H*1.15, p = m.champion, loser = m.duel.a === p ? m.duel.b : m.duel.a, rest = m.seated.filter(q => q !== p);
      c.save(); c.translate(W/2,H*.5); c.rotate(this.clock*.2); c.globalCompositeOperation = 'lighter';
      for (let i=0;i<14;i++) { c.rotate(TAU/14); c.fillStyle = `rgba(255,205,96,${.11*k})`; c.beginPath(); c.moveTo(0,0); c.lineTo(W,-W*.1); c.lineTo(W,W*.1); c.fill(); }
      c.restore();
      this.floor(H*.8);
      const stand = (q,x,y,size,state,crown) => {
        const l = this.look(q); c.save(); c.translate(x,y); c.scale(size/215,size/215); Cast.animal(c,l,{t:this.clock+q.id, ...state});
        if (crown) { c.translate(0,l.kind === 'rabbit' ? -236 : -186); c.rotate(Math.sin(this.clock*5)*.06); c.lineWidth = 6; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(CROWN); c.fillStyle = '#ffc640'; c.fill(CROWN); }
        c.restore();
      };
      const small = Math.min(H*.3,W*.2), rowY = H*(wide ? .8 : .8), up = {mood:'joy', main:{move:2, x:80, y:-104, size:.56, turn:.12}, other:{move:1, x:80, y:-104, size:.56, turn:.12}};
      if (!rest.length) { const side = p === m.duel.a ? 1 : -1; stand(loser,W/2+side*W*.35,H*(wide ? .84 : .79),small,{mood:'sad', main:{move:p.hand === 0 ? 2 : p.hand === 1 ? 0 : 1, x:74, y:-34, size:.36, turn:.5}}); }
      else {
        // Everybody who holds a seat celebrates together.
        const group = (list,x,y,w,h) => {
          let cols = 1, best = 0;
          for (let n=1;n<=list.length;n++) { const k = Math.min(w/n/220,h/Math.ceil(list.length/n)/300); if (k > best) { best = k; cols = n; } }
          const rows = Math.ceil(list.length/cols), s = Math.min(best*215,H*.26);
          list.forEach((q,i) => {
            const row = Math.floor(i/cols), n = Math.min(cols,list.length-row*cols), qx = x+w/2+(i%cols-(n-1)/2)*w/cols, qy = y+h/2+(row-(rows-1)/2)*Math.min(h/rows,s*1.5)+s*.5;
            stand(q,qx,qy-Math.abs(Math.sin(this.clock*7+i))*s*.06,s*k,up,true); this.text(q.label,qx,qy+s*.13,clamp(s*.13,10,19),'#fff',{width:w/cols*.94});
          });
        };
        if (wide) { const half = Math.ceil(rest.length/2); group(rest.slice(0,half),W*.02,H*.06,W*.31,H*.8); if (rest.length > half) group(rest.slice(half),W*.67,H*.06,W*.31,H*.8); }
        else group(rest,W*.02,H*.02,W*.96,H*.38);
      }
      const size = Math.min(H*(!rest.length ? .66 : wide ? rest.length > 6 ? .47 : .56 : rest.length > 5 ? .27 : .34),W*.62)*mix(.6,1,k), hop = Math.abs(Math.sin(this.clock*7))*size*.07;
      stand(p,W/2,rowY-hop,size,up,true);
      const ps = clamp(H*.075,24,46), pw = Math.min(W*.8,460);
      this.plate(W/2,H*.9,pw,ps*1.7,'#ffc640'); this.text(([...p.label].length > 12 ? [...p.label].slice(0,11).join('')+'…' : p.label)+(rest.length ? ' 당첨!' : ' 우승!'),W/2,H*.9+1,ps,'#ffe9a8',{width:pw*.88});
    }
    debris() {
      const c = this.c;
      this.bits = this.bits.filter(b => this.now-b.at < .7);
      for (const b of this.bits) { const t = this.now-b.at; c.save(); c.globalAlpha = 1-t/.7; c.translate(b.x+b.vx*t,b.y+b.vy*t+260*t*t); c.rotate(b.r+t*8); c.fillStyle = b.color; c.fillRect(-4,-4,8,8); c.restore(); }
    }
    party(m) {
      const {c,W,H} = this, t = this.now-m.wonAt;
      for (const p of this.confetti) { c.save(); c.translate((p.x+Math.sin(t*2+p.r)*.02)*W,(p.y+t*p.v+.16*t*t)*H); c.rotate(p.r+t*5); c.fillStyle = p.c; c.fillRect(-6,-4*Math.abs(Math.cos(t*6+p.r)),12,8*Math.abs(Math.cos(t*6+p.r))+1); c.restore(); }
    }
  }
  return {Theatre, LABELS};
})();
