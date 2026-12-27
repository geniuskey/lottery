'use strict';

// White gloves with coloured cuffs, and the animals that wear them. Everything shares one
// navy outline. Gloves live in a 200 x 200 box; an animal stands on its origin, 200 high.
const Cast = (() => {
  const INK = '#101336', TAU = Math.PI*2;
  const COLORS = ['#3d8bff','#ffc640','#f058ff','#42d9ff','#4fffb0','#ff6a8d','#ff9a3d','#9d7bff','#b6e34a','#ff5f4c'];
  const HAND_COLORS = ['#42a5ff','#ffc640','#ff5fb4'];
  const mix = (a,b,k) => a+(b-a)*k;
  function shade(hex, k) {
    const n = parseInt(hex.slice(1),16);
    return 'rgb('+[n>>16,n>>8&255,n&255].map(v => Math.round(k < 0 ? v*(1+k) : v+(255-v)*k)).join(',')+')';
  }

  // ---------------------------------------------------------------- gloves
  const P = d => new Path2D(d);
  const CUFF = {band:P('M62 143H139Q149 143 149 153V172Q149 182 139 182H62Q52 182 52 172V153Q52 143 62 143Z'), low:P('M55 162q45 12 91-9v17q0 9-9 9H64q-9 0-9-9z'), shine:P('M61 153h78'), star:P('M100 149l5 9 11 2-8 8 2 10-10-5-10 5 2-10-8-8 11-2z')};
  const ROCK = {
    back:P('M57 153Q23 123 30 86L39 59Q41 30 69 38Q81 18 103 32Q121 20 136 40Q164 36 165 63L162 103Q161 126 141 151Z'),
    glow:P('M45 110Q80 153 151 112L135 146H63Z'),
    front:P('M39 78L41 50Q44 31 68 38Q82 16 102 32Q124 19 135 40Q160 34 164 57L164 83Q157 99 136 89Q118 104 101 88Q79 96 68 80Z'),
    lines:P('M68 38L68 80M102 32L101 88M135 40L136 89'),
    dent:P('M72 62q12 13 26 1v21q-16 8-26-6zm33 6q14 10 27-2v22q-13 10-27-1zm34-2q13 10 22 0v15q-5 11-22 6z'),
    thumb:P('M45 133Q17 106 36 77L46 65Q52 57 67 60L101 68Q112 71 105 85Q100 97 77 93L70 93Q88 104 86 122')
  };
  const SCISSORS = {glow:P('M58 120Q101 147 159 115L136 148H73Z'), ring:P('M131 79C143 64 169 74 166 93L162 110C157 125 132 121 131 108Q113 125 99 108L101 88Q105 64 131 79L131 108'), thumb:P('M57 142Q28 111 49 86Q56 76 71 78L100 86Q111 91 102 103Q94 112 75 108Q87 115 88 128')};
  const PAPER = {glow:P('M48 120Q99 156 150 119L135 150H69Z'), lines:P('M62 96Q83 97 87 119M105 101L129 95')};
  // Fingers slide out of the fist: k = 0 hidden, 1 stretched.
  function fingers(kind, k) {
    const at = (x,y,dx,dy,e) => (x+dx*(1-e)).toFixed(1)+' '+(y+dy*(1-e)).toFixed(1);
    if (kind === 2) {
      const a = (x,y) => at(x,y,24,54,k), b = (x,y) => at(x,y,-15,58,k);
      return P(`M66 154Q28 122 49 86L${a(31,37)}C${a(22,14)} ${a(51,5)} ${a(60,24)}L89 82L${b(108,22)}C${b(115,2)} ${b(145,11)} ${b(139,34)}L125 87L165 101Q169 133 135 154Z`);
    }
    const a = (x,y) => at(x,y,26,20,k), d = (x,y) => at(x,y,-10,46,k), e = (x,y) => at(x,y,-26,28,k);
    return P(`M63 154L${a(26,99)}C${a(14,78)} ${a(32,67)} ${a(46,80)}L62 96L45 38C41 20 65 14 71 32L86 78L84 24C84 5 111 5 111 24L113 77L${d(126,32)}C${d(132,14)} ${d(156,21)} ${d(152,39)}L139 87L${e(159,60)}C${e(170,46)} ${e(189,59)} ${e(180,76)}L158 120Q149 140 137 153Z`);
  }
  // Draws around the middle of the glove, so that it can turn in place.
  function hand(c, move, color, k=1) {
    c.save();
    c.translate(-100,-100);
    c.lineJoin = c.lineCap = 'round'; c.lineWidth = 6; c.strokeStyle = INK;
    const glove = c.createLinearGradient(60,10,100,150);
    glove.addColorStop(0,'#fff'); glove.addColorStop(.6,'#f2f5ff'); glove.addColorStop(1,'#aebae6');
    const part = path => { c.fillStyle = glove; c.fill(path); c.stroke(path); }, glow = (path,alpha) => { c.save(); c.globalAlpha *= alpha; c.fillStyle = color; c.fill(path); c.restore(); };
    if (move === 0) {
      part(ROCK.back); glow(ROCK.glow,.55); part(ROCK.front); c.stroke(ROCK.lines);
      c.save(); c.globalAlpha *= .28; c.fillStyle = '#616eaf'; c.fill(ROCK.dent); c.restore();
      part(ROCK.thumb);
    } else if (move === 2) { part(fingers(2,k)); glow(SCISSORS.glow,.52); part(SCISSORS.ring); part(SCISSORS.thumb); }
    else { part(fingers(1,k)); glow(PAPER.glow,.48); c.stroke(PAPER.lines); }
    c.fillStyle = color; c.fill(CUFF.band); c.stroke(CUFF.band);
    c.save(); c.globalAlpha *= .32; c.fillStyle = '#161d59'; c.fill(CUFF.low); c.restore();
    c.save(); c.globalAlpha *= .65; c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke(CUFF.shine); c.restore();
    c.fillStyle = '#fff'; c.fill(CUFF.star); c.lineWidth = 3; c.stroke(CUFF.star);
    c.restore();
  }

  // ---------------------------------------------------------------- animals
  const KINDS = [
    {name:'bear', fur:['#b97645','#9c5f34','#d18c55'], face:'#f5dcb6'},
    {name:'cat', fur:['#ffa94d','#8f9ab8','#4a4f73'], face:'#fff3df'},
    {name:'rabbit', fur:['#f4f1ff','#ffd0df','#c9b7a6'], face:'#fff'},
    {name:'fox', fur:['#ff7a3d','#d9d3e8','#c9553a'], face:'#fff5ea'},
    {name:'panda', fur:['#fbfcff','#fff3e0','#e9f1ff'], face:'#fff'},
    {name:'frog', fur:['#5fd35f','#3fc2a4','#a6d64a'], face:'#e5f9c5'},
    {name:'tiger', fur:['#ffb03b','#f3f0ff','#ff8f45'], face:'#fff8e6'},
    {name:'monkey', fur:['#8b5a3c','#6d5470','#b67c4c'], face:'#ffdcb8'},
    {name:'pig', fur:['#ffa8bd','#ffc3a8','#e88aa8'], face:'#ff8aa6'},
    {name:'penguin', fur:['#2f3f7f','#38435c','#2b6a8f'], face:'#fff'},
    {name:'lion', fur:['#ffc85c','#f0d9a0','#e8a24a'], face:'#fff1cf'},
    {name:'koala', fur:['#9fabc6','#b9a9c9','#8fa9a4'], face:'#e6ecf8'}
  ];
  const looks = new Map();
  function look(id) {
    if (!looks.has(id)) {
      // Everything a crowd figure shows repeats after 36, so that it stays the same animal later.
      const n = KINDS.length, j = id%36, row = Math.floor(j/n), kind = KINDS[(j*5+row*2)%n];
      looks.set(id,{id, kind:kind.name, fur:kind.fur[row], face:kind.face, color:COLORS[j%COLORS.length], extra:id < 6 ? 0 : [0,1,2,3,4][Math.floor(id/5)%5]});
    }
    return looks.get(id);
  }

  function pen(c) {
    const both = (path, color, width=6) => { c.lineWidth = width; c.strokeStyle = INK; c.fillStyle = color; c.fill(path); c.stroke(path); };
    return {
      shape:(d,color,width) => both(typeof d === 'string' ? P(d) : d,color,width),
      flat:(d,color) => { c.fillStyle = color; c.fill(P(d)); },
      line:(d,width=5,color=INK) => { c.lineWidth = width; c.strokeStyle = color; c.stroke(P(d)); },
      oval:(x,y,rx,ry,color,width=6,turn=0) => { c.beginPath(); c.ellipse(x,y,rx,ry,turn,0,TAU); c.fillStyle = color; c.fill(); if (width) { c.lineWidth = width; c.strokeStyle = INK; c.stroke(); } },
      pair:draw => { for (const s of [-1,1]) { c.save(); c.scale(s,1); draw(s); c.restore(); } }
    };
  }

  function eyes(c, mood, t, y=-120, gap=24, size=1) {
    const p = pen(c), blink = (t*.37+gap)%3.1 < .12;
    p.pair(s => {
      const x = gap;
      if (mood === 'joy') return p.line(`M${x-13} ${y+5}Q${x} ${y-13} ${x+13} ${y+5}`,7);
      if (mood === 'dizzy') return p.line(`M${x-9} ${y-9}L${x+9} ${y+9}M${x+9} ${y-9}L${x-9} ${y+9}`,7);
      if (blink && mood === 'calm') return p.line(`M${x-11} ${y+2}Q${x} ${y+7} ${x+11} ${y+2}`,6);
      if (mood === 'shock') { p.oval(x,y,15*size,18*size,'#fff',5); p.oval(x,y,5,6,INK,0); return; }
      p.oval(x,y,12*size,16*size,INK,0);
      c.save(); c.scale(s,1); p.oval(s*x-4,y-6,4.6,5.6,'#fff',0); p.oval(s*x+4,y+6,2.4,2.8,'#ffffffb0',0); c.restore();
      if (mood === 'sad') p.line(`M${x-14} ${y-27}Q${x} ${y-24} ${x+14} ${y-16}`,6);
      if (mood === 'fierce') p.line(`M${x-16} ${y-15}L${x+14} ${y-27}`,8);
      if (mood === 'worry') p.line(`M${x-12} ${y-30}L${x+12} ${y-22}`,6);
      if (mood === 'sly') { c.save(); c.beginPath(); c.rect(x-18,y-22,36,19); c.clip(); p.oval(x,y,15,18,'#7a81a8',0); c.restore(); p.line(`M${x-16} ${y-3}H${x+16}`,6); }
    });
  }
  function mouth(c, mood, y=-88, beak=false) {
    const p = pen(c);
    if (mood === 'joy') { p.shape(`M-17 ${y-4}Q0 ${y+2} 17 ${y-4}Q16 ${y+19} 0 ${y+20}Q-16 ${y+19} -17 ${y-4}Z`,'#7c1b3e',5); p.flat(`M-9 ${y+13}Q0 ${y+6} 9 ${y+13}Q0 ${y+20} -9 ${y+13}Z`,'#ff7d99'); return; }
    if (beak) return;
    if (mood === 'shock') return p.oval(0,y+5,8,11,'#7c1b3e',5);
    if (mood === 'dizzy') return p.line(`M-15 ${y+5}q5 -8 10 0t10 0t10 0`,5);
    if (mood === 'sad' || mood === 'worry') return p.line(`M-12 ${y+8}Q0 ${y-4} 12 ${y+8}`,5);
    if (mood === 'fierce') return p.line(`M-13 ${y+5}Q0 ${y-3} 13 ${y+3}`,6);
    if (mood === 'sly') return p.line(`M-13 ${y}Q4 ${y+10} 18 ${y-7}`,5);
    p.line(`M-14 ${y-2}Q-7 ${y+7} 0 ${y-1}Q7 ${y+7} 14 ${y-2}`,5);
  }

  function head(c, l, mood='calm', t=0) {
    const p = pen(c), f = l.fur, dark = shade(f,-.24), round = 'M-62 -122Q-64 -176 0 -178Q64 -176 62 -122Q60 -66 0 -64Q-60 -66 -62 -122Z';
    c.lineCap = c.lineJoin = 'round';
    switch (l.kind) {
      case 'bear': p.pair(() => { p.oval(44,-170,20,20,f); p.oval(44,-168,10,10,dark,0); }); break;
      case 'tiger': p.pair(() => { p.oval(46,-168,19,18,f); p.oval(46,-166,9,9,'#fff',0); }); break;
      case 'panda': p.pair(() => p.oval(46,-168,20,19,'#2a2f55')); break;
      case 'cat': p.pair(() => { p.shape('M18 -172L56 -206L62 -140Z',f); p.flat('M36 -174L52 -190L55 -160Z','#ff9fb5'); }); break;
      case 'fox': p.pair(() => { p.shape('M12 -170L62 -214L66 -138Z',f); p.flat('M36 -178L56 -196L58 -160Z','#3b2541'); }); break;
      case 'rabbit': p.pair(() => { p.oval(24,-204,15,42,f,6,.12); p.oval(24,-202,7,29,'#ff9fb5',0,.12); }); break;
      case 'frog': p.pair(() => p.oval(32,-168,22,22,f)); break;
      case 'monkey': p.pair(() => { p.oval(62,-124,19,21,f); p.oval(63,-124,10,12,l.face,0); }); break;
      case 'pig': p.pair(() => p.shape('M20 -172Q38 -200 62 -188Q66 -164 52 -150Z',dark)); break;
      case 'lion': { const m = shade(f,-.42); for (let i=0;i<12;i++) { const a = i*TAU/12; p.oval(Math.cos(a)*60,-122+Math.sin(a)*56,21,21,m); } p.oval(0,-122,62,58,m,0); p.pair(() => p.oval(40,-168,15,15,f)); break; }
      case 'koala': p.pair(() => { p.oval(58,-152,27,29,f); p.oval(59,-150,15,17,'#ffc4d3',0); }); break;
    }
    p.shape(round,f);
    c.save(); c.clip(P(round));
    p.flat('M70 -190V-50H-40Q40 -66 48 -120Q50 -160 40 -186Z',shade(f,-.13));
    if (l.kind === 'tiger') { p.flat('M-8 -182H8L0 -152Z',INK); p.pair(() => { p.flat('M20 -182L36 -172L24 -156Z',INK); p.flat('M66 -128L44 -122L66 -112Z',INK); p.flat('M66 -104L46 -100L62 -90Z',INK); }); }
    if (l.kind === 'fox') p.pair(() => p.flat('M0 -96Q36 -122 66 -108V-60H0Z','#fff5ea'));
    if (l.kind === 'penguin') p.flat('M0 -146Q18 -166 40 -154Q58 -138 48 -104Q34 -70 0 -70Q-34 -70 -48 -104Q-58 -138 -40 -154Q-18 -166 0 -146Z','#fff');
    if (l.kind === 'monkey') p.flat('M0 -140Q20 -158 42 -144Q56 -126 44 -96Q30 -68 0 -68Q-30 -68 -44 -96Q-56 -126 -42 -144Q-20 -158 0 -140Z',l.face);
    if (l.kind === 'panda') p.pair(() => p.oval(26,-118,20,24,'#2a2f55',0,.35));
    c.restore();
    c.lineWidth = 6; c.strokeStyle = INK; c.stroke(P(round));
    const frog = l.kind === 'frog', ey = frog ? -168 : -120, gap = frog ? 32 : l.kind === 'rabbit' ? 26 : 24;
    if (['bear','cat','tiger','lion','koala','rabbit'].includes(l.kind)) p.oval(0,-92,25,18,l.face,0);
    p.pair(() => p.oval(43,-99,9,6,'#ff6f9170',0));
    if (l.kind === 'panda' && mood !== 'shock') { c.save(); c.translate(0,0); p.pair(() => p.oval(24,-120,14,18,'#fff',0)); c.restore(); }
    eyes(c,mood,t+l.id*.71,ey,gap);
    if (l.kind === 'pig') { p.oval(0,-98,19,13,l.face,5); p.pair(() => p.oval(7,-98,3.4,5,INK,0)); }
    else if (l.kind === 'penguin') p.shape('M-14 -104Q0 -114 14 -104Q8 -90 0 -88Q-8 -90 -14 -104Z','#ffb42e',5);
    else if (l.kind === 'koala') p.oval(0,-104,12,15,'#2a2f55',0);
    else if (l.kind !== 'frog' && l.kind !== 'monkey') p.flat('M-9 -106Q0 -111 9 -106Q7 -97 0 -95Q-7 -97 -9 -106Z',INK);
    else p.pair(() => p.oval(5,-104,2.4,3,INK,0));
    mouth(c,mood,l.kind === 'pig' ? -79 : l.kind === 'penguin' ? -80 : -87,l.kind === 'penguin');
    if (l.kind === 'cat' || l.kind === 'tiger') p.pair(() => p.line('M34 -96L56 -100M34 -89L55 -88',3));
    // Something of their own once the animals repeat.
    if (l.extra === 1) p.shape('M-61 -138Q0 -160 61 -138L60 -152Q0 -176 -60 -152Z',l.color,5);
    if (l.extra === 2) { p.pair(() => { p.oval(gap,ey,19,17,'#ffffff30',5); }); p.line(`M${-gap+19} ${ey}H${gap-19}`,5); }
    if (l.extra === 3) { p.shape('M22 -176L48 -194L50 -162Z',l.color,5); p.shape('M22 -176L-4 -194L-6 -162Z',l.color,5); p.oval(22,-176,8,8,'#fff',5); }
    if (l.extra === 4) { p.shape('M-52 -150Q-50 -188 0 -190Q50 -188 52 -150Q0 -166 -52 -150Z',l.color,6); p.shape('M-30 -156Q-70 -156 -78 -140Q-40 -146 0 -152Z',shade(l.color,-.3),5); }
    if (mood === 'worry' || mood === 'shock') { const k = (t*.9+l.id*.3)%1; c.save(); c.globalAlpha *= Math.min(1,(1-k)*3); p.shape(`M-52 ${-168+k*30}q11 15 0 20q-11 -5 0 -20Z`,'#8fe3ff',4); c.restore(); }
    if (mood === 'dizzy') for (let i=0;i<3;i++) { const a = t*4+i*2.1; c.save(); c.translate(Math.cos(a)*48,-186+Math.sin(a)*12); c.scale(.62,.62); c.translate(-100,-164); c.fillStyle = '#ffd75e'; c.fill(CUFF.star); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(CUFF.star); c.restore(); }
  }

  function body(c, l) {
    const p = pen(c), suit = P('M-34 -72Q0 -60 34 -72Q50 -52 50 -14Q50 -4 40 -4H-40Q-50 -4 -50 -14Q-50 -52 -34 -72Z');
    p.pair(() => p.oval(24,-6,19,10,shade(l.fur,-.2)));
    p.shape(suit,l.color);
    c.save(); c.clip(suit); p.flat('M18 -80Q30 -40 20 0H60V-80Z',shade(l.color,-.24)); p.flat('M-60 -20H60V0H-60Z','#ffffff38'); c.restore();
    c.lineWidth = 6; c.strokeStyle = INK; c.stroke(suit);
    c.save(); c.translate(0,-40); c.scale(1.05,1.05); c.translate(-100,-164); c.fillStyle = '#fff'; c.fill(CUFF.star); c.lineWidth = 3.4; c.stroke(CUFF.star); c.restore();
  }
  // Gloves float beside the body. main = {move, k, x, y, turn, size}; rest = the other hand.
  function animal(c, l, {mood='calm', t=0, main=null, rest=true, lean=0, squash=0, other=null}={}) {
    const breath = Math.sin(t*2.6+l.id)*1.5;
    c.save();
    c.rotate(lean); c.scale(1+squash*.5,1-squash);
    body(c,l);
    c.save(); c.translate(0,breath); head(c,l,mood,t); c.restore();
    const glove = (g,side) => { c.save(); c.translate(g.x*side,g.y+breath); c.rotate((g.turn || 0)*side); c.scale((g.size || .44)*side,g.size || .44); hand(c,g.move,l.color,g.k ?? 1); c.restore(); };
    if (other) glove(other,-1); else if (rest) glove({x:64,y:-32,move:0,size:.32},-1);
    if (main) glove(main,1);
    c.restore();
  }

  // The referee: an owl in stripes with a cap and a whistle.
  function referee(c, mood='calm', t=0) {
    const p = pen(c), fur = '#8a6bd0', dark = '#6a4db2', blow = mood === 'blow';
    c.save(); c.lineCap = c.lineJoin = 'round';
    const suit = P('M-52 -84Q0 -66 52 -84Q80 -52 80 0H-80Q-80 -52 -52 -84Z');
    p.shape(suit,'#fff');
    c.save(); c.clip(suit); for (let x=-72;x<80;x+=30) p.flat(`M${x} -90h15V10h-15z`,INK); c.restore();
    c.lineWidth = 6; c.strokeStyle = INK; c.stroke(suit);
    p.pair(() => p.shape('M28 -188L78 -214Q80 -176 60 -156Z',dark));
    const round = 'M-72 -136Q-74 -196 0 -198Q74 -196 72 -136Q70 -74 0 -72Q-70 -74 -72 -136Z';
    p.shape(round,fur);
    c.save(); c.clip(P(round)); p.flat('M80 -210V-60H-20Q50 -80 56 -136Q58 -176 46 -204Z',dark); c.restore();
    c.lineWidth = 6; c.strokeStyle = INK; c.stroke(P(round));
    p.pair(() => p.oval(29,-132,31,31,'#fff6e2',5));
    const look = mood === 'sly' ? 8 : 0, wide = mood === 'shock' || blow;
    p.pair(s => {
      if (mood === 'joy') return p.line('M15 -128Q29 -148 43 -128',7);
      p.oval(29,-132,wide ? 13 : 16,wide ? 13 : 17,INK,0);
      c.save(); c.scale(s,1); p.oval(s*29-5+look,-138,5.4,6,'#fff',0); c.restore();
      if (!wide) p.line(mood === 'sly' ? 'M2 -146L58 -160' : 'M4 -152L56 -166',8);
    });
    p.shape('M-11 -122Q0 -130 11 -122Q8 -102 0 -98Q-8 -102 -11 -122Z','#ffb42e',5);
    // Cap
    p.shape('M-64 -164Q-60 -222 0 -224Q60 -222 64 -164Q0 -188 -64 -164Z','#1d2358'); p.shape('M-66 -166Q0 -196 66 -166L74 -150Q0 -178 -74 -150Z','#ffc640',5);
    c.save(); c.translate(0,-202); c.scale(1.2,1.2); c.translate(-100,-164); c.fillStyle = '#ffc640'; c.fill(CUFF.star); c.lineWidth = 3; c.stroke(CUFF.star); c.restore();
    // Whistle, on a string, or in the beak when it is needed.
    const wx = blow ? 0 : 6, wy = blow ? -92 : -52;
    if (!blow) p.line('M-34 -76Q0 -40 34 -76',5,'#ff507f');
    c.save(); c.translate(wx,wy); c.scale(blow ? 1.25 : 1,blow ? 1.25 : 1); p.shape('M-20 -7H6Q20 -7 20 5Q20 17 7 17Q-5 17 -6 5H-20Z','#ffd75e',5); p.oval(7,5,4,4,INK,0); c.restore();
    if (blow) for (const s of [-1,1]) p.line(`M${s*44} -92L${s*(66+Math.sin(t*40)*4)} -98M${s*42} -78L${s*(62+Math.sin(t*40)*4)} -72`,6,'#fff');
    c.restore();
  }

  // ---------------------------------------------------------------- sprites
  const cache = new Map();
  function sprite(key, w, h, draw) {
    let s = cache.get(key);
    if (!s) {
      if (cache.size > 1500) cache.clear();
      s = document.createElement('canvas');
      s.width = Math.max(1,Math.ceil(w)); s.height = Math.max(1,Math.ceil(h));
      draw(s.getContext('2d'));
      cache.set(key,s);
    }
    return s;
  }
  // Tiny whole figures for a crowd: twelve animals, one hand each.
  const mini = (id, mood, move, size) => sprite(['m',id%36,mood,move,size].join(),size,size*1.12,c => {
    const k = size/250, l = {...look(id%36), extra:0, color:move === null ? look(id%36).color : HAND_COLORS[move]};
    c.scale(k,k); c.translate(104,272);
    animal(c,l,{mood, t:1, rest:false, main:move === null ? null : {move, x:76, y:-118, size:.62, turn:.1}});
  });
  const face = (id, mood, size) => sprite(['f',id,mood,size].join(),size,size,c => { const k = size/182; c.scale(k,k); c.translate(91,236); head(c,look(id),mood,1); });
  const glove = (move, color, size) => sprite(['h',move,color,size].join(),size,size,c => { const k = size/204; c.scale(k,k); c.translate(102,101); hand(c,move,color); });
  // The same glove in its own light, with 40 of 204 units of room on every side.
  const glowing = (move, color, size, blur) => sprite(['g',move,color,size,blur].join(),size*284/204,size*284/204,c => {
    c.shadowColor = color; c.shadowBlur = blur; c.drawImage(glove(move,color,size),size*40/204,size*40/204);
  });

  return {hand, animal, head, referee, look, mini, face, glove, glowing, shade, mix, COLORS, HAND_COLORS, INK};
})();
