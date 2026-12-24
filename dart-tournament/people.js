'use strict';

// The players: a bust in three-quarter view, looking left. Units: head about 100 high,
// origin at the chest, y down. Mirrored for whoever stands on the left.
const People = (() => {
  const INK = '#0a0f1d', TAU = Math.PI*2;
  const COLORS = ['#ff5367','#3fa9ff','#ffc53d','#2fd6a0','#a77bff','#ff8a45','#f56fc8','#3fd8ea','#b7d94a','#e8ecf5','#c98a5b','#7f8dff'];
  const SKINS = [['#ffd9bd','#eab08c'],['#f5c39b','#d99a70'],['#e0a478','#bd7d53'],['#a96f48','#85502f'],['#ffe3cf','#efb9a0']];
  const HAIRS = [['#2b2430','#4a4154'],['#5a3524','#83543a'],['#141a2a','#33405f'],['#b86b2f','#de9550'],['#e2bb62','#f7dc97'],['#7c2f3a','#a84c58'],['#6d7486','#a3abbd']];
  const STYLES = ['crop','part','spiky','bob','tail','curly','cap','bun','long','band','beard','beanie'];
  const looks = new Map();
  function look(id) {
    if (!looks.has(id)) looks.set(id,{
      id, color:COLORS[id%COLORS.length], skin:SKINS[(id*7+(id/12|0))%SKINS.length],
      hair:HAIRS[(id*3+(id/7|0))%HAIRS.length], style:STYLES[(id*5+(id/12|0))%STYLES.length], glasses:id%7 === 4, freckles:id%5 === 2
    });
    return looks.get(id);
  }
  function shade(hex, k) {
    const n = parseInt(hex.slice(1),16);
    return 'rgb('+[n>>16,n>>8&255,n&255].map(v => Math.round(k < 0 ? v*(1+k) : v+(255-v)*k)).join(',')+')';
  }

  function tools(c) {
    const path = d => new Path2D(d);
    return {
      fill(d, color) { c.fillStyle = color; c.fill(typeof d === 'string' ? path(d) : d); },
      line(d, color, width) { c.strokeStyle = color; c.lineWidth = width; c.stroke(typeof d === 'string' ? path(d) : d); },
      blob(d, color, width=5) { const p = path(d); c.lineWidth = width; c.strokeStyle = INK; c.stroke(p); c.fillStyle = color; c.fill(p); return p; },
      dot(x, y, r, color, edge=0) { c.beginPath(); c.arc(x,y,r,0,TAU); if (edge) { c.lineWidth = edge; c.strokeStyle = INK; c.stroke(); } c.fillStyle = color; c.fill(); }
    };
  }

  function dartInHand(c, color, spin=0) {
    c.save();
    c.rotate(spin);
    c.lineCap = 'round';
    c.strokeStyle = INK; c.lineWidth = 11; c.beginPath(); c.moveTo(-27,0); c.lineTo(22,0); c.stroke();
    c.lineWidth = 5; c.beginPath(); c.moveTo(-46,0); c.lineTo(-24,0); c.stroke();
    c.strokeStyle = '#e8eef8'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-46,0); c.lineTo(-24,0); c.stroke();
    c.strokeStyle = '#aeb9cc'; c.lineWidth = 7; c.beginPath(); c.moveTo(-26,0); c.lineTo(6,0); c.stroke();
    c.strokeStyle = '#5d687e'; c.lineWidth = 1.6;
    for (let x=-22;x<4;x+=5) { c.beginPath(); c.moveTo(x,-3); c.lineTo(x,3); c.stroke(); }
    c.strokeStyle = '#2b3245'; c.lineWidth = 4; c.beginPath(); c.moveTo(8,0); c.lineTo(24,0); c.stroke();
    for (const s of [-1,1]) {
      const p = new Path2D(`M18 0L27 ${s*13}L47 ${s*13}L41 0Z`);
      c.strokeStyle = INK; c.lineWidth = 4; c.stroke(p);
      c.fillStyle = s < 0 ? color : shade(color,-.28); c.fill(p);
    }
    c.restore();
  }

  function hand(c, x, y, turn, kind, skin) {
    const t = tools(c), [light,dark] = skin;
    c.save(); c.translate(x,y); c.rotate(turn);
    if (kind === 'open') {
      // Fingers still spread from letting go.
      for (const [fx,fy,a] of [[-15,-13,-.62],[-19,-4,-.22],[-19,6,.14],[-13,14,.55]]) {
        c.save(); c.translate(fx,fy); c.rotate(a);
        t.blob('M4 -5.5H-14A5.5 5.5 0 0 0 -14 5.5H4Z',light,4.5);
        c.restore();
      }
      t.blob('M-14 -15Q4 -21 14 -10L15 11Q4 20 -12 15Q-20 0 -14 -15Z',light,4.5);
      t.fill('M-14 -15Q4 -21 14 -10L15 11Q4 20 -12 15Q-20 0 -14 -15Z',light);
      t.fill('M-10 13Q4 8 14 6L15 11Q4 20 -10 13Z',dark);
      t.blob('M-2 -13Q-8 -29 2 -31Q10 -30 10 -11Z',light,4); t.fill('M-3 -11L11 -10L10 -4L-2 -6Z',light);
    } else {
      t.blob('M-16 -10Q-15 -19 -4 -18L11 -14Q18 -10 17 2L15 12Q6 19 -8 16Q-18 12 -16 -10Z',light);
      t.fill('M-14 9Q2 14 16 6L15 12Q6 19 -8 16Q-14 14 -14 9Z',dark);
      for (const yy of [-8,0,8]) t.line(`M-16 ${yy}Q-9 ${yy-2} -5 ${yy+1}`,INK,2.4);
      if (kind === 'grip') { t.blob('M4 -13Q-6 -25 -16 -20Q-20 -14 -10 -8Q0 -4 6 -6Z',light,4); t.fill('M3 -12L10 -10L6 -4L0 -7Z',light); }
      else t.line('M-7 -17Q4 -10 7 1',INK,2.4);
    }
    c.restore();
  }
  // Sleeve to the elbow, bare forearm to the hand, in one inked shape.
  function arm(c, look, from, elbow, to, kind='fist', turn=0, dart=null) {
    c.lineCap = c.lineJoin = 'round';
    const limb = (a,b,width,color) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); };
    limb(from,elbow,45,INK); limb(elbow,to,31,INK);
    limb(elbow,to,22,look.skin[0]);
    const n = [to[0]-elbow[0],to[1]-elbow[1]], d = Math.hypot(...n) || 1, off = [n[1]/d*6,-n[0]/d*6];
    limb([elbow[0]-off[0],elbow[1]-off[1]],[to[0]-off[0],to[1]-off[1]],8,look.skin[1]);
    limb(from,elbow,36,look.color);
    limb([from[0],from[1]+9],[elbow[0],elbow[1]+9],13,shade(look.color,-.25));
    // Cuff
    const cuff = [elbow[0]+n[0]/d*12,elbow[1]+n[1]/d*12];
    limb([cuff[0]-off[0]*2,cuff[1]-off[1]*2],[cuff[0]+off[0]*2,cuff[1]+off[1]*2],13,INK);
    limb([cuff[0]-off[0]*2,cuff[1]-off[1]*2],[cuff[0]+off[0]*2,cuff[1]+off[1]*2],8,'#f4f7ff');
    if (dart != null) { c.save(); c.translate(to[0]-8,to[1]-15); dartInHand(c,look.color,dart); c.restore(); }
    hand(c,...to,turn,kind,look.skin);
  }

  const FACES = {
    calm:{brow:0,eye:1,mouth:'M-33 -115Q-23 -110 -13 -114'},
    focus:{brow:.5,eye:.62,wink:true,mouth:'M-31 -114Q-22 -117 -14 -113',tongue:true},
    nervous:{brow:-.75,eye:1.12,mouth:'M-36 -113L-31 -117L-26 -112L-21 -117L-16 -112L-11 -116',sweat:2,pupil:.7},
    joy:{brow:-.35,closed:true,open:'M-40 -124Q-22 -119 -5 -125Q-7 -100 -23 -99Q-38 -101 -40 -124Z',teeth:true,blush:true},
    shock:{brow:-1,eye:1.35,pupil:.55,open:'M-33 -120Q-22 -127 -12 -120Q-9 -102 -22 -100Q-36 -102 -33 -120Z'},
    sad:{brow:-.95,eye:.6,mouth:'M-34 -109Q-22 -119 -12 -109',tear:true},
    smug:{brow:.45,eye:.55,mouth:'M-36 -113Q-20 -106 -9 -119'},
    angry:{brow:1,eye:.85,mouth:'M-36 -111Q-23 -119 -9 -112',teethRow:true},
    cough:{brow:.35,closed:true,open:'M-34 -118Q-24 -122 -16 -117Q-14 -107 -24 -106Q-34 -108 -34 -118Z'}
  };

  function hairBack(c, l) {
    const t = tools(c), [h,hi] = l.hair;
    if (l.style === 'bob') t.blob('M-46 -168Q-44 -216 4 -214Q56 -210 56 -160L58 -108Q46 -96 26 -98L-30 -100Z',h);
    if (l.style === 'long') { t.blob('M-42 -170Q-40 -216 6 -214Q60 -208 60 -156Q74 -112 62 -70Q46 -56 20 -64L-20 -92Z',h); t.line('M50 -150Q60 -110 50 -76',hi,5); }
    if (l.style === 'tail') { t.blob('M30 -192Q88 -204 94 -154Q98 -118 74 -96Q78 -130 60 -146Q46 -156 34 -164Z',h); t.line('M60 -180Q82 -170 82 -140',hi,5); }
    if (l.style === 'bun') { t.dot(38,-206,22,h,5); t.line('M28 -214Q38 -222 48 -212',hi,4); }
    if (l.style === 'curly') for (const [x,y,r] of [[-34,-186,20],[-12,-208,24],[18,-210,25],[42,-190,23],[52,-162,21],[48,-136,17]]) t.dot(x,y,r,h,5);
    if (l.style === 'band') t.blob('M46 -172L78 -158L68 -146L82 -132L48 -152Z',l.color,4);
  }
  function hairFront(c, l) {
    const t = tools(c), [h,hi] = l.hair, side = 'L46 -140L36 -142Q38 -160 30 -172';
    switch (l.style) {
      case 'crop': t.blob('M-44 -166Q-50 -206 0 -212Q56 -210 54 -154'+side+'Q0 -170 -44 -166Z',h); t.line('M-26 -192Q0 -206 30 -190',hi,5); break;
      case 'part': t.blob('M-48 -158Q-52 -212 6 -214Q58 -210 54 -152'+side+'Q6 -176 -8 -190Q-18 -166 -48 -158Z',h); t.line('M2 -200Q30 -200 40 -178',hi,5); break;
      case 'spiky': t.blob('M-46 -162L-58 -190L-38 -186L-40 -218L-14 -200L0 -228L16 -204L42 -220L42 -192L64 -188L54 -152'+side+'L12 -166L-2 -176L-18 -160L-28 -174Z',h); t.line('M-24 -190L-16 -200M4 -204L6 -212M30 -198L36 -204',hi,5); break;
      case 'bob': case 'long': t.blob('M-46 -150Q-52 -212 4 -214Q58 -210 57 -148L44 -138Q40 -166 26 -178Q-6 -162 -46 -150Z',h); t.line('M-22 -196Q6 -208 34 -190',hi,5); break;
      case 'tail': case 'bun': t.blob('M-46 -160Q-48 -210 4 -212Q56 -210 54 -152'+side+'Q16 -188 -14 -186Q-34 -178 -46 -160Z',h); t.line('M-18 -196Q10 -206 36 -188',hi,5); break;
      case 'curly': for (const [x,y,r] of [[-36,-178,13],[-20,-188,15],[2,-192,16],[24,-186,15],[42,-166,13]]) t.dot(x,y,r,h); t.line('M-24 -194Q-14 -204 -6 -198M12 -202Q22 -204 28 -196',hi,4); break;
      case 'cap': t.blob('M50 -160L52 -144L38 -142L36 -162Z',h,4); t.blob('M-46 -168Q-46 -216 6 -216Q56 -212 56 -164Q4 -176 -46 -168Z',l.color); t.fill('M10 -214Q56 -210 55 -165Q36 -170 22 -171Q28 -196 10 -214Z',shade(l.color,-.25)); t.blob('M-44 -174Q-84 -174 -88 -160Q-60 -164 -30 -160L4 -168Q-20 -176 -44 -174Z',shade(l.color,-.35)); t.dot(5,-215,5,'#fff',4); break;
      case 'band': t.blob('M-46 -176L-46 -204L-24 -200L-14 -222L6 -204L30 -218L36 -198L58 -196L54 -152'+side+'Z',h); t.blob('M-48 -178Q0 -194 53 -170L53 -156Q0 -178 -47 -164Z',l.color,4); t.line('M-20 -204L-14 -210M12 -206L22 -210',hi,5); break;
      case 'beard': t.blob('M-42 -174Q-42 -204 4 -206Q52 -204 52 -156'+side+'Q0 -182 -42 -174Z',h,4); break;
      case 'beanie': t.blob('M-46 -166Q-50 -218 6 -222Q60 -216 56 -160Q4 -172 -46 -166Z',l.color); t.line('M-20 -210Q-28 -190 -26 -176M6 -218L6 -176M32 -210Q38 -192 36 -172',shade(l.color,-.3),4); t.blob('M-50 -172Q4 -186 58 -168L58 -150Q4 -168 -49 -154Z',shade(l.color,.45)); t.dot(8,-226,11,'#fff',5); break;
    }
  }

  function head(c, l, mood='calm', time=0) {
    const t = tools(c), f = FACES[mood] || FACES.calm, [skin,dark] = l.skin;
    c.lineCap = c.lineJoin = 'round';
    hairBack(c,l);
    t.blob('M-12 -112L-12 -70Q8 -56 28 -72L30 -124Z',dark);
    t.dot(47,-146,12,skin,5); t.line('M42 -150Q50 -152 50 -143',dark,3);
    const face = t.blob('M-46 -168Q-46 -204 2 -206Q50 -204 50 -152Q50 -122 26 -102Q8 -86 -14 -88Q-34 -92 -42 -118Q-48 -140 -46 -168Z',skin);
    c.save(); c.clip(face);
    t.fill('M50 -200V-80H-30Q18 -92 30 -128Q38 -156 30 -200Z',dark+'aa');
    if (l.style === 'beard') { t.fill('M-52 -126Q-34 -132 -22 -126Q-8 -132 8 -126Q32 -132 44 -168L60 -168V-70H-50Z',l.hair[0]); t.fill('M-34 -120Q-22 -124 -10 -120Q-12 -108 -22 -108Q-32 -108 -34 -120Z',skin); }
    c.restore();
    if (f.blush) { t.dot(-40,-128,8,'#ff6f7d55'); t.dot(8,-126,10,'#ff6f7d55'); }
    if (l.freckles) for (const [x,y] of [[2,-130],[9,-133],[13,-126],[-42,-131]]) t.dot(x,y,1.7,dark);
    // Nose, eyes, brows: everything leans towards the board.
    t.line('M-29 -146Q-41 -130 -28 -127',shade(dark,-.22),3.4);
    for (const [x,w,far] of [[-34,9,true],[-1,12,false]]) {
      const y = -151;
      if (f.closed || (f.wink && !far)) t.line(`M${x-w} ${y+1}Q${x} ${y-(mood === 'cough' ? -6 : 9)} ${x+w} ${y+1}`,INK,4);
      else {
        const h = 11*f.eye;
        c.beginPath(); c.ellipse(x,y,w,h,0,0,TAU); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3.4; c.strokeStyle = INK; c.stroke();
        c.save(); c.clip();
        t.dot(x-3.4,y,6.6*(f.pupil || 1),INK); t.dot(x-5.4,y-3,2,'#fff');
        c.restore();
        if (f.eye < .7) t.line(`M${x-w-1} ${y-h}Q${x} ${y-h-3} ${x+w+1} ${y-h}`,INK,4.4);
      }
      // The inner ends drop for a scowl and rise for worry.
      const b = f.brow*6*(far ? 1 : -1);
      t.line(`M${x-w-1} ${-170-b}L${x+w+1} ${-170+b}`,shade(l.hair[0],-.3),6);
    }
    if (l.glasses) { c.lineWidth = 4; c.strokeStyle = '#1d2740'; for (const [x,w] of [[-35,13],[-1,16]]) { c.beginPath(); c.roundRect(x-w,-165,w*2,27,9); c.fillStyle = '#9fe3ff2e'; c.fill(); c.stroke(); } t.line('M-22 -153H-17M15 -154L42 -152','#1d2740',4); }
    if (f.open) {
      t.fill(f.open,'#5a1524');
      if (f.teeth) t.fill('M-37 -122Q-22 -118 -8 -123L-9 -116Q-22 -112 -35 -115Z','#fff');
      t.line(f.open,INK,4);
    } else {
      t.line(f.mouth,INK,4.4);
      if (f.tongue) t.blob('M-27 -114Q-31 -104 -24 -103Q-18 -105 -20 -115Z','#ff7d8c',3);
    }
    hairFront(c,l);
    for (let i=0;i<(f.sweat || 0);i++) {
      const k = (time*.8+i*.5)%1;
      c.globalAlpha = Math.min(1,(1-k)*3);
      t.blob(`M${22-i*66} ${-176+k*34}q9 13 0 17q-9 -4 0 -17Z`,'#8fe3ff',3);
      c.globalAlpha = 1;
    }
    if (f.tear) { const k = (time*.6)%1; t.blob(`M4 ${-138+k*24}q7 10 0 13q-7 -3 0 -13Z`,'#8fe3ff',3); }
  }

  function body(c, l) {
    const t = tools(c);
    const torso = t.blob('M-16 -86Q-40 -82 -58 -66Q-80 -44 -84 40H100Q98 -40 78 -62Q56 -80 30 -86Q8 -66 -16 -86Z',l.color);
    c.save(); c.clip(torso);
    t.fill('M40 -90Q30 -20 46 50H110V-90Z',shade(l.color,-.28));
    t.fill('M-84 6L100 -20V2L-84 28Z','#ffffffd8'); t.fill('M44 -12L100 -20V2L48 9Z','#b9c4d8d8');
    t.fill('M-84 34L100 8V14L-84 40Z',shade(l.color,-.45));
    c.restore();
    t.line('M-18 -86Q6 -60 32 -86',INK,11); t.line('M-18 -86Q6 -60 32 -86','#f4f7ff',5);
  }

  // pose: idle, wait, aim, throw, cheer, slump, bite, cough, glare. k runs 0..1 inside a pose.
  function bust(c, l, {pose='idle', mood='calm', time=0, k=0, shake=0, dart=true}={}) {
    const breathe = Math.sin(time*2.2)*1.6, trem = shake ? Math.sin(time*41)*shake+Math.sin(time*67)*shake*.6 : 0;
    c.save();
    c.lineCap = c.lineJoin = 'round';
    if (pose === 'cheer') c.translate(0,-Math.abs(Math.sin(time*7))*16);
    if (pose === 'glare') c.translate(-14*Math.min(1,k*4),0);
    const back = [58,-54], front = [-52,-50];
    if (pose === 'cheer') {
      const w = Math.sin(time*14)*6;
      arm(c,l,[60,-58],[104,-98],[92+w,-172],'fist',.3);
      body(c,l);
      c.save(); c.translate(0,breathe); c.rotate(-.05); head(c,l,mood,time); c.restore();
      arm(c,l,[-46,-54],[-96,-96],[-92+w,-176],'fist',-.3);
    } else if (pose === 'slump') {
      const d = Math.min(1,k*3);
      body(c,l);
      c.save(); c.translate(-6*d,16*d); c.rotate(-.16*d); head(c,l,mood,time); c.restore();
      arm(c,l,[54,-50],[-4,-6],[-22*d,-96-36*d],'open',1.5);
    } else if (pose === 'bite') {
      body(c,l);
      c.save(); c.translate(trem*.4,breathe); head(c,l,mood,time); c.restore();
      arm(c,l,back,[34,-6],[-2+trem*.5,-88],'fist',.5);
      arm(c,l,front,[-70,-6],[-34+trem*.5,-90],'fist',-.2);
    } else if (pose === 'cough') {
      const j = Math.abs(Math.sin(time*16))*7;
      body(c,l);
      c.save(); c.translate(-j*.6,j*.5); head(c,l,mood,time); c.restore();
      arm(c,l,back,[8,-16],[-32-j,-96+j*.4],'fist',.2);
      c.strokeStyle = '#ffffffcc'; c.lineWidth = 4;
      for (const a of [-.5,0,.5]) { c.beginPath(); c.moveTo(-62-j-Math.cos(a)*6,-112+Math.sin(a)*16); c.lineTo(-76-j*2-Math.cos(a)*8,-112+Math.sin(a)*34); c.stroke(); }
    } else if (pose === 'aim' || pose === 'throw') {
      const lean = pose === 'throw' ? Math.min(1,k*3) : 0, pull = pose === 'aim' ? Math.sin(Math.min(1,k)*Math.PI*.5) : 1-lean;
      c.translate(-10*lean,0);
      body(c,l);
      c.save(); c.translate(-4-6*lean,breathe*.5); c.rotate(-.03-.04*lean); head(c,l,mood,time); c.restore();
      const elbow = [-80-6*lean,-40-14*lean], to = [-94+16*pull-56*lean+trem,-114+26*lean+trem*.7];
      arm(c,l,[44,-48],elbow,to,lean > .15 ? 'open' : 'grip',lean > .15 ? -.1 : .05,dart && lean <= .15 ? .06 : null);
    } else {
      body(c,l);
      c.save(); c.translate(0,breathe); head(c,l,mood,time); c.restore();
      if (pose === 'wait' || pose === 'glare') {
        arm(c,l,front,[-66,2],[34,-8],'fist',2.9);
        arm(c,l,back,[72,4],[-28,-14],'fist',0);
      }
    }
    c.restore();
  }

  // Heads for the ladder and the ranking are painted once per mood.
  const cache = new Map();
  function face(id, mood='calm', size=96) {
    const key = id+mood+size;
    if (!cache.has(key)) {
      if (cache.size > 700) cache.clear();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const c = canvas.getContext('2d'), l = look(id), k = size/176;
      c.scale(k,k); c.translate(82,236);
      body(c,l); head(c,l,mood,.35);
      cache.set(key,canvas);
    }
    return cache.get(key);
  }
  // With more players than colours, finalists could share one: give the later ones another shirt.
  const changed = new Set();
  function kit(ids) {
    const used = new Set();
    for (const id of ids) {
      const l = look(id);
      if (used.has(l.color)) { l.color = COLORS.find(c => !used.has(c) && ids.every(o => look(o).color !== c)); changed.add(id); forget(id); }
      used.add(l.color);
    }
  }
  function forget(id) { for (const key of cache.keys()) if (parseInt(key,10) === id) cache.delete(key); }
  function restore() { for (const id of changed) { looks.delete(id); forget(id); } changed.clear(); }
  return {look, bust, face, kit, restore, shade, COLORS};
})();
