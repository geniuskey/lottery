'use strict';

const Arena = (() => {
  const TAU = 2*Math.PI, R = 382;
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
      this.canvas=canvas;
      this.ctx=canvas.getContext('2d');
      this.master=makeBoard();
      this.dart=document.getElementById('dartSprite');
    }
    prepareDart() {
      const shadow=surface(this.dart.naturalWidth,this.dart.naturalHeight);
      shadow.filter='brightness(0) blur(10px)';
      shadow.drawImage(this.dart,0,0);
      this.shadow=shadow.canvas;
    }
    resize() {
      const {width,height}=this.canvas.getBoundingClientRect();
      const dpr=Math.min(2,Math.max(1.5,devicePixelRatio || 1),2100/Math.max(width,height));
      this.canvas.width=Math.round(width*dpr);
      this.canvas.height=Math.round(height*dpr);
      const size=Math.min(this.canvas.width,this.canvas.height);
      if(size && this.board?.width!==size) {
        const scaled=surface(size,size);
        scaled.imageSmoothingQuality='high';
        scaled.drawImage(this.master,0,0,size,size);
        this.board=scaled.canvas;
      }
    }
    drawDart(x,y,size,wobble=0,flying=false) {
      if(!this.shadow) return;
      const ctx=this.ctx;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(TWO_OCLOCK-DART_AXIS+wobble);
      // The needle ends at (21, 592) in the 400 × 600 rear-view sprite.
      ctx.scale(size/600,size/600);
      if(!flying) {
        ctx.save();
        ctx.transform(1,0,-.19,.83,0,0);
        ctx.globalAlpha=.38;
        ctx.drawImage(this.shadow,-21,-592);
        ctx.restore();
      }
      ctx.drawImage(this.dart,-21,-592);
      ctx.restore();
    }
    draw({idle=false,landed=[],flight=null,age=1,zoom=1}) {
      const {ctx,canvas}=this;
      const w=canvas.width,h=canvas.height;
      if(!w || !h) return;
      const last=landed.at(-1);
      const powerful=last && (last.score>=40 || last.band<2);
      const recoil=reduce.matches ? 0 : Math.max(0,1-age/.21)**2*(powerful?16:8);
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,w,h);
      const scale=Math.min(w,h)/1000*(reduce.matches ? 1 : zoom);
      ctx.translate(w/2,h/2);
      ctx.scale(scale,scale);
      ctx.translate(-recoil*Math.cos(age*115),recoil*Math.sin(age*147));
      ctx.drawImage(this.board,-500,-500,1000,1000);
      if(idle) this.drawDart(0,0,184);
      if (last && age<.55 && last.band<6) {
        sector(ctx,last.index,last.band);
        ctx.fillStyle='rgba(255,225,111,'+.8*(1-age/.55)+')';
        ctx.fill();
      }
      for (const shot of landed) {
        const wobble = shot===last && !reduce.matches ? .23*Math.sin(age*85)*Math.exp(-age*13):0;
        this.drawDart(shot.x*R,shot.y*R,115,wobble);
      }
      if (flight) this.fly(flight);
      if(last && age<.5 && !reduce.matches) this.burst(last,age,powerful);
    }
    fly({shot,progress}) {
      if(reduce.matches) return;
      const ctx=this.ctx;
      const left=1-progress;
      const distance=785*left;
      const x=shot.x*R+distance*Math.cos(TWO_OCLOCK);
      const y=shot.y*R+distance*Math.sin(TWO_OCLOCK);
      const t=Math.min(1,left*4);
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(TWO_OCLOCK);
      ctx.globalAlpha=t*t*(3-2*t);
      ctx.fillStyle=gradient(ctx,['#fff','#ff4557aa','#ff344d00'],0,0,490,0);
      ctx.fill(new Path2D('M0 0L510 -23V23Z'));
      ctx.restore();
      this.drawDart(x,y,115+left*270,0,true);
    }
    burst(shot,age,powerful) {
      const ctx=this.ctx,t=age/.5;
      ctx.save();
      if(powerful) {
        ctx.beginPath();
        ctx.arc(0,0,466,0,TAU);
        ctx.strokeStyle='rgba(255,185,50,'+(1-t)+')';
        ctx.lineWidth=12;
        ctx.stroke();
      }
      ctx.translate(shot.x*R,shot.y*R);
      ctx.globalCompositeOperation='lighter';
      ctx.globalAlpha=(1-t)**2;
      ctx.beginPath();
      ctx.arc(0,0,8+155*t,0,TAU);
      ctx.lineWidth=6*(1-t);
      ctx.strokeStyle='#ffce7a';
      ctx.stroke();
      for(let i=0;i<(powerful?45:23);i++) {
        ctx.rotate(2.4);
        const speed=85+(i*37)%159;
        const d=8+speed*(1-(1-t)**3);
        ctx.fillStyle=i%2?'#fff8b8':'#ff7833';
        ctx.fillRect(d,0,10+speed*.16*(1-t),2+i%4);
      }
      ctx.restore();
    }
  }
  return Renderer;
})();
