'use strict';

// Where the tournament stops on its way to the arena. Every round has its own hall, crowd and
// board; the scoring surface underneath stays the same, so nothing here can change a throw.
const Venues = (() => {
  const TAU = Math.PI*2, INK = '#0a0f1d';
  const chance = seed => () => (seed = seed*16807%2147483647)/2147483647;
  const info = {
    pub:{title:'동네 펍', red:'#c8452b', green:'#2f7d4a', light:'#ffe2ad', dark:'#7a4a26'},
    ship:{title:'해적선 갑판', red:'#d8a52a', green:'#1f6f9c', light:'#fff0cf', dark:'#4a5a86'},
    snow:{title:'눈꽃 축제', red:'#5a7bff', green:'#23bfd6', light:'#f2fbff', dark:'#4f78a8'},
    roof:{title:'네온 옥상', red:'#ff2f9d', green:'#18d7e8', light:'#d8c6ff', dark:'#5a2f98'},
    moon:{title:'달 기지', red:'#ff8a2a', green:'#9b6bff', light:'#e9ecf6', dark:'#70788c'}
  };
  const order = ['pub','ship','snow','roof'];
  // The last stop before the final is always the moon; the arena is kept for the final.
  function of(m) {
    if (m.duel || m.phase === 'start' || m.players.length < 3) return 'arena';
    if (m.shoot || m.round && m.seats.length > 1 && m.round === m.seats.length && m.line === 2) return 'moon';
    return order[(Math.max(1,m.round)-1)%order.length];
  }

  // ------------------------------------------------------------------ halls
  function tools(c) {
    const fade = (x1,y1,x2,y2,...colors) => { const g = c.createLinearGradient(x1,y1,x2,y2); colors.forEach((v,i) => g.addColorStop(i/(colors.length-1),v)); return g; };
    const glow = (x,y,r,color) => { const g = c.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00'); c.fillStyle = g; c.fillRect(x-r,y-r,2*r,2*r); };
    const dot = (x,y,r,color) => { c.beginPath(); c.arc(x,y,r,0,TAU); c.fillStyle = color; c.fill(); };
    const poly = (points,color) => { c.beginPath(); for (let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]); c.closePath(); c.fillStyle = color; c.fill(); };
    const rect = (x,y,w,h,color) => { c.fillStyle = color; c.fillRect(x,y,w,h); };
    return {fade,glow,dot,poly,rect};
  }
  const painters = {
    pub(c, w, h, rand) {
      const {fade,glow,dot,rect} = tools(c), u = h/800;
      rect(0,0,w,h,fade(0,0,0,h,'#2a130a','#5a2c14','#3a1b0d'));
      for (let x=0;x<w;x+=64*u) { rect(x,0,3*u,h*.72,'#1c0b05'); rect(x+3*u,0,2*u,h*.72,'#8a4a2255'); }
      // Shelves with bottles and mugs left and right.
      for (const s of [0,1]) for (let row=0;row<3;row++) {
        const y = h*(.2+row*.155), x0 = s ? w*.7 : -10, x1 = s ? w+10 : w*.3;
        rect(x0,y,x1-x0,11*u,'#8f4f22'); rect(x0,y+11*u,x1-x0,5*u,'#2a1208');
        for (let x=x0+16*u;x<x1-18*u;x+=30*u) {
          const kind = rand(), tall = (34+rand()*30)*u, color = ['#4f9d54','#d9913a','#8fc3d9','#b5423a','#e8d08a'][Math.floor(rand()*5)];
          if (kind < .2) { c.beginPath(); c.roundRect(x,y-28*u,22*u,28*u,4*u); c.fillStyle = '#ffc24a'; c.fill(); rect(x,y-33*u,22*u,9*u,'#fff6e0'); c.lineWidth = 4*u; c.strokeStyle = '#e8b04a'; c.strokeRect(x+22*u,y-22*u,8*u,14*u); }
          else { c.beginPath(); c.roundRect(x,y-tall,15*u,tall,4*u); c.fillStyle = color; c.fill(); rect(x+5*u,y-tall-13*u,5*u,14*u,color); rect(x+3*u,y-tall+3*u,2.5*u,tall-9*u,'#ffffff66'); }
        }
      }
      // A window with the moon behind it.
      for (const x of [w*.12,w*.88]) { c.beginPath(); c.roundRect(x-52*u,h*.015,104*u,86*u,[50*u,50*u,6*u,6*u]); c.fillStyle = '#1b3560'; c.fill(); dot(x+16*u,h*.05,13*u,'#fff2c0'); c.lineWidth = 8*u; c.strokeStyle = '#9a5a28'; c.stroke(); rect(x-3*u,h*.015,6*u,86*u,'#9a5a28'); }
      for (const x of [.1,.32,.68,.9]) { rect(w*x-1.5*u,0,3*u,h*.1,'#1a0c06'); glow(w*x,h*.13,190*u,'#ffb84a77'); c.beginPath(); c.arc(w*x,h*.13,26*u,Math.PI,0); c.closePath(); c.fillStyle = '#2f7d4a'; c.fill(); dot(w*x,h*.135,9*u,'#fff2c4'); }
      rect(0,h*.72,w,h*.28,fade(0,h*.72,0,h,'#6b3517','#341708'));
      for (let i=0;i<9;i++) rect(0,h*(.72+i*i*.0042),w,2*u,'#1d0c05');
      crowd(c,w,h,rand,'#241009',.735,'mug');
    },
    ship(c, w, h, rand) {
      const {fade,glow,dot,poly,rect} = tools(c), u = h/800;
      rect(0,0,w,h,fade(0,0,0,h*.62,'#4a2f7a','#d9607a','#ffb35a','#ffd98a'));
      glow(w*.5,h*.56,h*.5,'#fff0b0cc'); dot(w*.5,h*.56,h*.13,'#fff6cf');
      for (let i=0;i<9;i++) { const x = rand()*w, y = h*(.06+rand()*.3), s = (30+rand()*50)*u; for (const [dx,r] of [[-1,.5],[0,.8],[1,.55]]) dot(x+dx*s,y,s*r,'#ffd0b070'); rect(x-s*1.4,y,s*2.8,s*.5,'#ffd0b040'); }
      rect(0,h*.6,w,h*.4,fade(0,h*.6,0,h*.8,'#2f7fa8','#123f66'));
      // Masts, furled sails and ropes on both sides.
      for (const s of [-1,1]) {
        const x = w/2+s*w*.36;
        rect(x-11*u,0,22*u,h*.78,fade(x-11*u,0,x+11*u,0,'#7a4a26','#b87a42','#4a2814'));
        for (const [y,l,b] of [[.1,150,86],[.34,190,112]]) {
          rect(x-l*u,h*y,2*l*u,11*u,'#5a3218');
          c.beginPath(); c.moveTo(x-l*.94*u,h*y+10*u); c.quadraticCurveTo(x-l*.7*u,h*y+b*.6*u,x-l*.86*u,h*y+b*u); c.quadraticCurveTo(x,h*y+b*1.35*u,x+l*.86*u,h*y+b*u); c.quadraticCurveTo(x+l*.7*u,h*y+b*.6*u,x+l*.94*u,h*y+10*u); c.closePath(); c.fillStyle = '#fff1d6'; c.fill();
          c.save(); c.clip(); for (let k=-4;k<5;k+=2) rect(x+k*l*.22*u-10*u,h*y,22*u,b*1.5*u,'#c8323a'); c.restore();
        }
        c.strokeStyle = '#3a2010'; c.lineWidth = 3*u;
        for (let k=0;k<5;k++) { c.beginPath(); c.moveTo(x,h*.02); c.lineTo(x+s*(70+k*46)*u,h*.76); c.stroke(); }
        for (let k=1;k<7;k++) { const y = h*(.1+k*.1), d = (y/h-.02)/.74; c.beginPath(); c.moveTo(x+s*70*u*d,y); c.lineTo(x+s*254*u*d,y); c.stroke(); }
      }
      rect(0,h*.75,w,h*.25,fade(0,h*.75,0,h,'#8a5226','#4a2710'));
      for (let i=0;i<8;i++) rect(0,h*(.75+i*i*.0045),w,2.4*u,'#2c1508');
      rect(0,h*.7,w,13*u,'#a5662f'); rect(0,h*.713,w,4*u,'#3a1c0a');
      for (let x=20*u;x<w;x+=52*u) { c.beginPath(); c.roundRect(x,h*.715,13*u,h*.05,5*u); c.fillStyle = '#7a4520'; c.fill(); }
      crowd(c,w,h,rand,'#2a1420',.765,'hat');
    },
    snow(c, w, h, rand) {
      const {fade,glow,dot,poly,rect} = tools(c), u = h/800;
      rect(0,0,w,h,fade(0,0,0,h*.75,'#071a3e','#164a86','#5fa8d8'));
      for (let i=0;i<120;i++) dot(rand()*w,rand()*h*.45,(.6+rand()*1.5)*u,'#ffffffbb');
      // Mountains, firs and two snowmen.
      for (const [base,color,cap] of [[.56,'#2f6ba6','#dff2ff'],[.66,'#24558c','#c4e4fb']]) for (let i=0;i<6;i++) { const x = w*(i/5)+(rand()-.5)*90*u, t = (190+rand()*130)*u, b = h*(base+.1); poly([x-t,b,x,b-t,x+t,b],color); poly([x-t*.3,b-t*.7,x,b-t,x+t*.3,b-t*.7,x+t*.12,b-t*.78,x,b-t*.66,x-t*.14,b-t*.78],cap); }
      for (let i=0;i<16;i++) { const x = i%2 ? w*(.7+rand()*.32) : w*(-.02+rand()*.32), y = h*(.7+rand()*.05), t = (90+rand()*70)*u; for (let k=0;k<3;k++) { poly([x-t*(.42-k*.09),y-k*t*.26,x,y-t*.5-k*t*.26,x+t*(.42-k*.09),y-k*t*.26],'#1d5a56'); poly([x-t*(.2-k*.04),y-t*.27-k*t*.26,x,y-t*.5-k*t*.26,x+t*(.2-k*.04),y-t*.27-k*t*.26],'#eaf7ff'); } }
      rect(0,h*.7,w,h*.3,fade(0,h*.7,0,h,'#eaf6ff','#9cc6ea'));
      for (let i=0;i<9;i++) { c.beginPath(); c.ellipse(w*(i/8),h*.71,w*.09,16*u,0,0,TAU); c.fillStyle = '#f6fcff'; c.fill(); }
      for (const s of [-1,1]) {
        const x = w/2+s*w*.4, y = h*.62;
        dot(x,y+46*u,46*u,'#cfe6f8'); dot(x-4*u,y+42*u,43*u,'#fff'); dot(x,y-20*u,31*u,'#cfe6f8'); dot(x-3*u,y-23*u,29*u,'#fff');
        dot(x-13*u,y-28*u,3.8*u,INK); dot(x+7*u,y-28*u,3.8*u,INK); poly([x-5*u,y-20*u,x-5*u,y-11*u,x-s*30*u,y-13*u],'#ff8a2a');
        rect(x-30*u,y+3*u,58*u,11*u,s < 0 ? '#ff4f6d' : '#23bfd6'); rect(x+8*u,y+8*u,13*u,34*u,s < 0 ? '#ff4f6d' : '#23bfd6');
        rect(x-30*u,y-50*u,56*u,7*u,'#27365c'); rect(x-20*u,y-84*u,37*u,36*u,'#27365c');
      }
      crowd(c,w,h,rand,'#2d5f96',.77,'penguin');
    },
    roof(c, w, h, rand) {
      const {fade,glow,dot,rect} = tools(c), u = h/800;
      rect(0,0,w,h,fade(0,0,0,h*.8,'#0b0428','#34106a','#c02a8a'));
      dot(w*.22,h*.14,44*u,'#ffd9ef'); glow(w*.22,h*.14,150*u,'#ff9fe077');
      for (const [base,color,on] of [[.32,'#24104f','#ff7fd055'],[.46,'#170a3a','#6ff0ffaa']]) for (let x=-20;x<w+20;) {
        const bw = (52+rand()*62)*u, y = h*(base+rand()*.18);
        rect(x,y,bw,h,color);
        for (let yy=y+13*u;yy<h*.72;yy+=19*u) for (let xx=x+9*u;xx<x+bw-10*u;xx+=16*u) if (rand() < .42) rect(xx,yy,7*u,9*u,rand() < .3 ? '#ffd65caa' : on);
        x += bw+5*u;
      }
      for (const [x,y,bw,bh,color,text] of [[.03,.27,.17,.13,'#18d7e8','BULL'],[.8,.21,.17,.13,'#ff2f9d','180!'],[.82,.42,.14,.09,'#ffe14a','DARTS']]) {
        c.shadowColor = color; c.shadowBlur = 22*u; c.strokeStyle = color; c.lineWidth = 5*u; c.beginPath(); c.roundRect(w*x,h*y,w*bw,h*bh,12*u); c.fillStyle = '#0c0526dd'; c.fill(); c.stroke();
        c.fillStyle = color; c.font = `italic 900 ${Math.min(h*bh*.62,w*bw*.3)}px Anton, Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text,w*(x+bw/2),h*(y+bh*.53)); c.shadowBlur = 0;
      }
      rect(0,h*.72,w,h*.28,fade(0,h*.72,0,h,'#2c1452','#10062a'));
      c.strokeStyle = '#ff2f9d66'; c.lineWidth = 2*u;
      for (let i=-12;i<13;i++) { c.beginPath(); c.moveTo(w/2+i*46*u,h*.72); c.lineTo(w/2+i*150*u,h); c.stroke(); }
      for (let i=0;i<7;i++) { c.beginPath(); c.moveTo(0,h*(.72+i*i*.0075)); c.lineTo(w,h*(.72+i*i*.0075)); c.stroke(); }
      rect(0,h*.665,w,7*u,'#18d7e8');
      for (let x=10*u;x<w;x+=70*u) rect(x,h*.665,5*u,h*.06,'#5a3f9a');
      crowd(c,w,h,rand,'#1a0838',.75,'stick');
    },
    moon(c, w, h, rand) {
      const {fade,glow,dot,poly,rect} = tools(c), u = h/800;
      rect(0,0,w,h,fade(0,0,0,h,'#02030f','#0b1030','#1c1b48'));
      for (let i=0;i<260;i++) dot(rand()*w,rand()*h*.7,(.5+rand()*1.7)*u,['#ffffff','#bcd4ff','#ffe2bd'][i%3]);
      // The earth hangs on one side, a landed rocket stands on the other.
      const ex = w*.13, ey = h*.24, er = 96*u;
      glow(ex,ey,er*1.9,'#5fb4ff88'); dot(ex,ey,er,'#2a7fe0');
      c.save(); c.beginPath(); c.arc(ex,ey,er,0,TAU); c.clip();
      for (const [x,y,a,b,r] of [[-.4,-.35,.5,.3,.4],[.35,.1,.42,.5,-.3],[-.2,.62,.5,.22,0]]) { c.beginPath(); c.ellipse(ex+x*er,ey+y*er,a*er,b*er,r,0,TAU); c.fillStyle = '#4fc46a'; c.fill(); }
      for (const [x,y,a] of [[-.1,-.12,.6],[.2,.42,.5],[-.5,.3,.3]]) { c.beginPath(); c.ellipse(ex+x*er,ey+y*er,a*er,.09*er,.1,0,TAU); c.fillStyle = '#ffffffbb'; c.fill(); }
      dot(ex+er*.5,ey+er*.42,er*1.12,'#02041a55'); c.restore();
      for (let i=0;i<8;i++) { const x = w*(i/7), r = (90+rand()*90)*u; c.beginPath(); c.ellipse(x,h*.74,r*1.5,r*.55,0,Math.PI,0); c.fillStyle = '#6d7390'; c.fill(); }
      rect(0,h*.73,w,h*.27,fade(0,h*.73,0,h,'#aab0c8','#5b6080'));
      for (let i=0;i<20;i++) { const x = rand()*w, y = h*(.76+rand()*.22), r = (14+rand()*40)*u*(y/h); c.beginPath(); c.ellipse(x,y,r,r*.34,0,0,TAU); c.fillStyle = '#7d839f'; c.fill(); c.beginPath(); c.ellipse(x,y+r*.07,r*.86,r*.24,0,0,TAU); c.fillStyle = '#666b88'; c.fill(); }
      const rx = w*.88, ry = h*.7;
      poly([rx-38*u,ry-60*u,rx-78*u,ry+14*u,rx-36*u,ry-6*u],'#ff5a3a'); poly([rx+38*u,ry-60*u,rx+78*u,ry+14*u,rx+36*u,ry-6*u],'#c93a24');
      c.beginPath(); c.moveTo(rx,ry-290*u); c.bezierCurveTo(rx+62*u,ry-210*u,rx+50*u,ry-60*u,rx+36*u,ry); c.lineTo(rx-36*u,ry); c.bezierCurveTo(rx-50*u,ry-60*u,rx-62*u,ry-210*u,rx,ry-290*u); c.fillStyle = fade(rx-50*u,0,rx+50*u,0,'#ffffff','#e3e8f4','#98a2c0'); c.fill();
      c.beginPath(); c.moveTo(rx,ry-290*u); c.bezierCurveTo(rx+26*u,ry-258*u,rx+38*u,ry-226*u,rx+43*u,ry-200*u); c.lineTo(rx-43*u,ry-200*u); c.bezierCurveTo(rx-38*u,ry-226*u,rx-26*u,ry-258*u,rx,ry-290*u); c.fillStyle = '#ff5a3a'; c.fill();
      dot(rx,ry-146*u,23*u,'#ff8a2a'); dot(rx,ry-146*u,17*u,'#2f6fb8'); dot(rx-5*u,ry-152*u,5*u,'#bfe4ff');
      crowd(c,w,h,rand,'#23264a',.79,'astro');
    }
  };
  // The people of the place, in the dark in front of the floor.
  function crowd(c, w, h, rand, color, top, kind) {
    const u = h/800;
    for (let row=0;row<2;row++) for (let x=-20*u;x<w+30*u;x+=(46+rand()*18)*u) {
      const y = h*(top+.04+row*.075)+rand()*16*u, r = (20+row*4)*u;
      c.fillStyle = color; c.globalAlpha = row ? 1 : .72;
      c.beginPath(); c.ellipse(x,y+r*2.1,r*1.5,r*1.5,0,Math.PI,0); c.lineTo(x+r*1.5,h); c.lineTo(x-r*1.5,h); c.fill();
      c.beginPath(); c.arc(x,y,r,0,TAU); c.fill();
      if (kind === 'hat' && rand() < .6) { c.beginPath(); c.moveTo(x-r*1.6,y-r*.4); c.quadraticCurveTo(x-r*.8,y-r*2.1,x,y-r*1.6); c.quadraticCurveTo(x+r*.8,y-r*2.1,x+r*1.6,y-r*.4); c.fill(); }
      if (kind === 'mug' && rand() < .35) { c.fillStyle = '#b8761f'; c.beginPath(); c.roundRect(x+r*1.1,y-r*1.3,r*.9,r*1.1,3*u); c.fill(); c.fillStyle = '#ffe9c0'; c.fillRect(x+r*1.05,y-r*1.55,r,r*.4); }
      if (kind === 'penguin') { c.fillStyle = '#e8f4ff'; c.beginPath(); c.ellipse(x,y+r*.2,r*.55,r*.6,0,0,TAU); c.fill(); c.fillStyle = '#ffa62e'; c.beginPath(); c.moveTo(x-r*.24,y+r*.05); c.lineTo(x+r*.24,y+r*.05); c.lineTo(x,y+r*.42); c.fill(); c.fillStyle = INK; for (const s of [-1,1]) { c.beginPath(); c.arc(x+s*r*.28,y-r*.18,r*.1,0,TAU); c.fill(); } }
      if (kind === 'astro') { c.fillStyle = '#cfd6ea'; c.beginPath(); c.arc(x,y,r*1.08,0,TAU); c.fill(); c.fillStyle = rand() < .5 ? '#ff9a3d' : '#7a5cff'; c.beginPath(); c.ellipse(x,y+r*.05,r*.74,r*.6,0,0,TAU); c.fill(); c.fillStyle = '#ffffffaa'; c.beginPath(); c.ellipse(x-r*.28,y-r*.2,r*.2,r*.12,-.5,0,TAU); c.fill(); }
      if (kind === 'stick' && rand() < .5) { c.save(); c.translate(x+r*1.2,y-r*.5); c.rotate((rand()-.5)*1.1); c.fillStyle = ['#18d7e8','#ff2f9d','#ffe14a','#7dff8a'][Math.floor(rand()*4)]; c.beginPath(); c.roundRect(-3*u,-r*2,6*u,r*2,3*u); c.fill(); c.restore(); }
    }
    c.globalAlpha = 1;
  }
  let halls = {}, size = '';
  // Painted in screen pixels, so it is copied and never scaled.
  function hall(name, w, h, k=1.25) {
    const key = [w,h,k].join();
    if (key !== size) { size = key; halls = {}; }
    if (!halls[name]) {
      const canvas = halls[name] = document.createElement('canvas');
      canvas.width = Math.round(w*k); canvas.height = Math.round(h*k);
      const c = canvas.getContext('2d',{alpha:false});
      c.scale(k,k);
      painters[name](c,w,h,chance(name.length*977+13));
      // Quieter towards the edges, where names and scores are written.
      const g = c.createLinearGradient(0,0,0,h);
      g.addColorStop(0,'#03061199'); g.addColorStop(.2,'#03061122'); g.addColorStop(.72,'#03061122'); g.addColorStop(1,'#030611cc');
      c.fillStyle = g; c.fillRect(0,0,w,h);
    }
    return halls[name];
  }
  let light;
  function lamp() {
    if (light) return light;
    light = document.createElement('canvas'); light.width = light.height = 128;
    const c = light.getContext('2d'), g = c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgb(255,196,96)'); g.addColorStop(1,'rgba(255,196,96,0)'); c.fillStyle = g; c.fillRect(0,0,128,128);
    return light;
  }
  // What moves in the hall.
  function live(c, name, w, h, t) {
    const u = h/800;
    if (name === 'ship') {
      for (let row=0;row<3;row++) { c.beginPath(); const y = h*(.615+row*.028); for (let x=0;x<=w+20;x+=20) c.lineTo(x,y+Math.sin(x*.02/u+t*(1.6+row*.4)+row)*5*u); c.strokeStyle = '#ffffff55'; c.lineWidth = 3*u; c.stroke(); }
      for (let i=0;i<4;i++) { const x = ((t*(34+i*9)+i*310)%(w+160))-80, y = h*(.12+i*.06)+Math.sin(t*2+i)*14*u, f = Math.sin(t*9+i*2)*9*u; c.beginPath(); c.moveTo(x-22*u,y-f); c.quadraticCurveTo(x-10*u,y-8*u,x,y); c.quadraticCurveTo(x+10*u,y-8*u,x+22*u,y-f); c.strokeStyle = '#fff'; c.lineWidth = 4*u; c.stroke(); }
    } else if (name === 'snow') {
      for (let i=0;i<3;i++) { c.beginPath(); for (let x=0;x<=w+30;x+=30) c.lineTo(x,h*(.12+i*.06)+Math.sin(x*.006/u+t*.7+i*2)*34*u); c.strokeStyle = ['#5dffc42e','#6fd8ff2e','#c08bff2e'][i]; c.lineWidth = 44*u; c.stroke(); }
      c.fillStyle = '#ffffffdd';
      for (let i=0;i<90;i++) { const y = (i*83.7+t*(46+i%5*17)*u)%h, x = (i*197.3+Math.sin(t+i)*26*u)%w; c.beginPath(); c.arc(x,y,(1.4+i%4)*u,0,TAU); c.fill(); }
    } else if (name === 'roof') {
      for (let i=0;i<5;i++) { const s = i%2 ? 1 : -1, x = s > 0 ? (t*(90+i*24)+i*400)%(w+200)-100 : w+100-(t*(90+i*24)+i*400)%(w+200), y = h*(.09+i*.05); c.fillStyle = i%2 ? '#18d7e8' : '#ff2f9d'; c.beginPath(); c.roundRect(x-20*u,y,40*u,9*u,5*u); c.fill(); c.globalAlpha = .35; c.fillRect(x-(s > 0 ? 86 : -20)*u,y+3*u,66*u,3*u); c.globalAlpha = 1; }
      for (const s of [-1,1]) { const a = Math.sin(t*.8+s)*.4+s*.3; c.save(); c.translate(w/2+s*w*.44,h*.7); c.rotate(a); c.beginPath(); c.moveTo(-6*u,0); c.lineTo(-52*u,-h); c.lineTo(52*u,-h); c.lineTo(6*u,0); c.fillStyle = s > 0 ? '#18d7e81f' : '#ff7fd01f'; c.fill(); c.restore(); }
    } else if (name === 'moon') {
      const x = (t*26)%(w+240)-120, y = h*.1+Math.sin(t*1.4)*10*u;
      c.save(); c.translate(x,y); c.rotate(Math.sin(t)*.14); c.fillStyle = '#3f6fd0'; for (const s of [-1,1]) c.fillRect(s*34*u-(s < 0 ? 40*u : 0),-10*u,40*u,20*u); c.fillStyle = '#e8ecf6'; c.beginPath(); c.roundRect(-26*u,-14*u,52*u,28*u,8*u); c.fill(); c.fillStyle = '#ff8a2a'; c.fillRect(-4*u,-28*u,8*u,14*u); c.restore();
      const k = (t*.16)%1; if (k < .13) { const p = k/.13; c.strokeStyle = '#fff'; c.globalAlpha = Math.sin(p*Math.PI); c.lineWidth = 3*u; c.beginPath(); c.moveTo(w*(.75-p*.3),h*(.05+p*.2)); c.lineTo(w*(.75-p*.3)+70*u,h*(.05+p*.2)-46*u); c.stroke(); c.globalAlpha = 1; }
    } else if (name === 'pub') {
      for (const [i,x] of [.1,.32,.68,.9].entries()) { c.globalAlpha = .22+.07*Math.sin(t*3+i*2); c.drawImage(lamp(),w*x-150*u,h*.14-150*u,300*u,300*u); }
      c.fillStyle = '#ffe9b0';
      for (let i=0;i<26;i++) { c.globalAlpha = .18+.16*Math.sin(t+i); c.beginPath(); c.arc((i*173+t*9)%w,h*(.12+(i*37%60)/100)+Math.sin(t*.7+i)*12*u,1.8*u,0,TAU); c.fill(); }
      c.globalAlpha = 1;
    }
  }

  // ------------------------------------------------------------------ boards
  const boards = {};
  function board(name, master, Darts, R) {
    if (name === 'arena') return master;
    if (boards[name]) return boards[name];
    const v = info[name], canvas = boards[name] = document.createElement('canvas'), k = 1400/1000;
    canvas.width = canvas.height = 1400;
    const c = canvas.getContext('2d');
    c.drawImage(master,0,0,1400,1400);
    c.translate(700,700); c.scale(k,k);
    const {radii,slice} = Darts;
    const paint = (mode, color, test) => {
      c.beginPath();
      for (let band=0;band<6;band++) for (let i=0;i<(band<2 ? 1 : 20);i++) if (test(band,i)) {
        const start = (i-.5)*slice-Math.PI/2, span = band<2 ? TAU : slice, a = radii[band]*R, z = radii[band+1]*R;
        c.moveTo(Math.cos(start)*z,Math.sin(start)*z); c.arc(0,0,z,start,start+span);
        if (a) { if (band < 2) c.moveTo(Math.cos(start)*a,Math.sin(start)*a); c.arc(0,0,a,start+span,start,true); }
        c.closePath();
      }
      c.globalCompositeOperation = mode; c.fillStyle = color; c.fill('evenodd'); c.globalCompositeOperation = 'source-over';
    };
    const ring = band => band === 3 || band === 5;
    paint('hard-light',v.red+'e6',(b,i) => b === 0 || ring(b) && !(i%2));
    paint('hard-light',v.green+'e6',(b,i) => b === 1 || ring(b) && i%2);
    paint('multiply',v.light,(b,i) => (b === 2 || b === 4) && i%2);
    paint('screen',v.dark+'b0',(b,i) => (b === 2 || b === 4) && !(i%2));
    // The rim carries the numbers; each place builds it from what it has.
    const rim = {pub:['#3a1c0c','#8a4f24','#c98a48'],ship:['#2a1810','#6b3f1e','#d8a52a'],snow:['#1c3f74','#4f8fd0','#ffffff'],roof:['#140632','#3a1470','#18d7e8'],moon:['#33384e','#7b839e','#ff8a2a']}[name];
    const g = c.createLinearGradient(-300,-480,300,480); g.addColorStop(0,rim[1]); g.addColorStop(.5,rim[0]); g.addColorStop(1,rim[1]);
    c.beginPath(); c.arc(0,0,486,0,TAU); c.arc(0,0,R+2,0,TAU,true); c.fillStyle = g; c.fill();
    c.lineWidth = 7; c.strokeStyle = rim[2]; c.beginPath(); c.arc(0,0,480,0,TAU); c.stroke();
    c.lineWidth = 3; c.beginPath(); c.arc(0,0,R+7,0,TAU); c.stroke();
    if (name === 'pub' || name === 'ship') { c.strokeStyle = '#00000038'; c.lineWidth = 2; for (let i=0;i<9;i++) { c.beginPath(); c.arc(0,0,396+i*9,i*.9,i*.9+4.4); c.stroke(); } }
    c.font = 'bold 46px "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    Darts.segments.forEach((n,i) => { const x = Math.sin(slice*i)*431, y = -Math.cos(slice*i)*431; c.lineWidth = 9; c.lineJoin = 'round'; c.strokeStyle = '#0008'; c.strokeText(n,x,y+2); c.fillStyle = '#fff'; c.fillText(n,x,y+2); });
    return canvas;
  }
  // Around the board, in board units; drawn before it.
  function rim(c, name, t) {
    if (name === 'ship') {
      // The board is nailed to the ship's wheel.
      c.save(); c.rotate(Math.sin(t*.6)*.32);
      for (let i=0;i<8;i++) { c.rotate(TAU/8); c.beginPath(); c.roundRect(-15,-566,30,100,14); c.fillStyle = '#b5702f'; c.fill(); c.lineWidth = 6; c.strokeStyle = '#3a1c0a'; c.stroke(); c.beginPath(); c.arc(0,-552,18,0,TAU); c.fillStyle = '#e8b04a'; c.fill(); c.stroke(); }
      c.restore();
    } else if (name === 'moon') {
      c.save(); c.rotate(-.24); c.scale(1,.3);
      for (const [r,w,color] of [[640,26,'#ff8a2a99'],[600,9,'#ffffff77']]) { c.beginPath(); c.arc(0,0,r,0,TAU); c.lineWidth = w; c.strokeStyle = color; c.stroke(); }
      c.restore();
    } else if (name === 'roof') {
      for (const [r,color,p] of [[497,'#ff2f9d',0],[508,'#18d7e8',1.6]]) { c.beginPath(); c.arc(0,0,r,0,TAU); c.globalAlpha = .55+.45*Math.sin(t*5+p); c.lineWidth = 7; c.strokeStyle = color; c.stroke(); }
      c.globalAlpha = 1;
    } else if (name === 'snow') {
      for (let i=0;i<20;i++) { const a = i*TAU/20, on = (i+Math.floor(t*4))%4; c.beginPath(); c.arc(Math.cos(a)*494,Math.sin(a)*494,13,0,TAU); c.fillStyle = ['#ff5a6d','#ffe14a','#5ce08a','#ffffff'][on]; c.fill(); }
    } else if (name === 'pub') {
      c.beginPath(); c.arc(0,0,500,0,TAU); c.lineWidth = 20; c.strokeStyle = '#2a1208'; c.stroke();
      for (let i=0;i<12;i++) { const a = i*TAU/12+.26; c.beginPath(); c.arc(Math.cos(a)*500,Math.sin(a)*500,6,0,TAU); c.fillStyle = '#e8b04a'; c.fill(); }
    }
  }
  return {info, of, hall, live, board, rim, names:Object.keys(info)};
})();
