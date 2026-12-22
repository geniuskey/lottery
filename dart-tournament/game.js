'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const qa = new URLSearchParams(location.search).has('qa');
  const draw = new SeededDraw('dart-tournament-2.0');
  const renderer = new Arena($('canvas'));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const colors = ['#ff5367','#53baff','#ffca52','#52e5b2','#b28aff','#ff9056','#f881d0','#54dfed'];
  const prefix = 'playpick-dart-tournament-';
  const inputs = [$('participants'),$('roundCount'),$('speed')];
  const read = key => { try { return localStorage.getItem(prefix+key); } catch { return null; } };
  const save = (key,value) => { try { localStorage.setItem(prefix+key,value); } catch {} };
  const sound = new DartSound(read('sound')!=='false');
  const pad = n => String(n).padStart(2,'0');
  let match, frame=0, last=0, toastTimer, confettiFrame=0, autoResume=false;
  const slots = [...$('darts').children];

  function restore() {
    let old;
    try { old=JSON.parse(localStorage.getItem('dartTournament')); } catch {}
    for(const input of inputs) {
      const value=read(input.id) ?? old?.[input.id==='speed'?'throwSpeed':input.id];
      if(value!=null && (!input.options || [...input.options].some(o=>o.value===String(value)))) {
        input.value=value;
      }
    }
  }
  function labels() {
    const names=[];
    for(const token of $('participants').value.split(/[,\n]/)) {
      const [,base,count] = token.trim().match(/^(.*?)(?:\*(\d+))?$/);
      const name=Array.from(base.trim()).slice(0,30).join('');
      if(!name) continue;
      for(let i=0;i<Math.max(1,Number(count || 1)) && names.length<100;i++) names.push(name);
      if(names.length===100) break;
    }
    return SeededDraw.labels(names);
  }
  function toast(text) {
    clearTimeout(toastTimer);
    const el=$('toast');
    ($('result').open ? $('result'):document.body).append(el);
    el.textContent=text;
    toastTimer=setTimeout(()=>el.textContent='',1800);
  }
  function button(id,icon,title) {
    const el=$(id);
    el.querySelector('use').setAttribute('href','#'+icon);
    if(el.querySelector('span')) el.querySelector('span').textContent=title;
    el.title=title;
    el.setAttribute('aria-label',title);
    if(id==='start') button('stageStart',icon,title);
  }
  function status(text,pill,playing=false) {
    document.body.classList.toggle('playing',playing);
    $('state').textContent=text;
    $('livePill').textContent=pill;
  }
  function ranking(list,container=$('ranking'),current=-1) {
    // Keep the existing rows so the list stays scrollable during a large match.
    while(container.childElementCount>list.length) container.lastElementChild.remove();
    list.forEach((p,i)=>{
      let row=container.children[i];
      if(!row) {
        row=document.createElement('li');
        row.className='rank';
        row.innerHTML='<i></i><svg aria-hidden="true"><use href="#dart"/></svg><span></span><b>0<small>점</small></b>';
        row.children[0].textContent=i+1;
        container.append(row);
      }
      row.classList.toggle('leader',i===0 && match.audit.length>0);
      row.classList.toggle('current',p.id===current);
      if(row.title!==p.label || row.dataset.id!==String(p.id)) {
        row.dataset.id=p.id;
        row.children[1].style.color=colors[p.id%colors.length];
        row.children[2].textContent=row.title=p.label;
      }
      const points=row.children[3].firstChild;
      if(points.data!==String(p.total)) points.data=p.total;
    });
  }
  function hud() {
    const {players,plan,index,audit,rounds,phase}=match;
    const current=plan[index];
    const complete=phase==='COMPLETE';
    const p=complete ? match.ranking[0] : players[current?.playerId || 0];
    $('playerTitle').textContent=complete?'우승 선수':'현재 선수';
    $('player').textContent=$('player').title=p?.label || '—';
    $('scoreHud').textContent=p?.total || 0;
    $('roundHud').textContent=pad(current?.round || 1);
    $('rounds').textContent='/ '+pad(rounds);
    const total=players.length*rounds*3;
    $('dartHud').textContent='DART '+pad(audit.length)+' / '+pad(total);
    $('progress').style.width=(total ? audit.length/total*100:0)+'%';
    $('proof').textContent='HASH '+draw.hash;
    slots.forEach((slot,i)=>{
      const shot=complete ? p.throws.at(i-3) : match.landed[i];
      slot.className=shot?'landed':current?.dart===i+1?'active':'';
      slot.querySelector('b').textContent=shot?.score ?? '';
      slot.title=(i+1)+'번째 다트'+(shot?' · '+shot.score+'점':'');
    });
    ranking(match.ranking,$('ranking'),current && !complete ? p.id:-1);
  }
  function paint() {
    const {phase,plan,index,elapsed,duration,landed,clutch}=match;
    const progress=duration ? elapsed/duration:0;
    const flight=phase==='FLYING' ? {shot:plan[index],progress}:null;
    const impact=phase==='HIT';
    const zoom=clutch ? (flight?progress**2:impact?(1-progress)**2:0)*.13:0;
    renderer.draw({idle:phase==='READY',landed,flight,age:impact?elapsed/1000:1,zoom:1+zoom});
  }
  function banner(text='') {
    $('banner').textContent=text;
    $('banner').style.display=text?'block':'none';
  }
  function lobby(fresh=false) {
    cancelAnimationFrame(frame);
    frame=0;
    match?.resolve?.(false);
    $('result').close();
    $('hit').style.display='none';
    $('lead').textContent='';
    document.body.classList.remove('paused');
    banner();
    inputs.forEach(el=>el.disabled=false);
    const names=labels(), rounds=Number($('roundCount').value);
    draw.prepare([names,rounds],fresh);
    const players=Darts.roster(names);
    match={phase:'READY',running:false,players,ranking:players,rounds,plan:[],index:-1,
      landed:[],audit:[],time:0,finishTime:0,paused:false};
    $('count').innerHTML='<b>'+names.length+'</b> / 100명';
    $('callout').textContent=names.length<2?'참가자를 2명 이상 입력하세요':'선수당 3발씩 · 총 '+rounds+'라운드';
    button('start','play','경기 시작');
    status('경기 대기','READY');
    hud();
    paint();
  }
  function start(replay=false) {
    if(match.running) return false;
    const names=labels();
    if(names.length<2) {
      toast('참가자를 2명 이상 입력해 주세요.');
      $('participants').focus();
      return false;
    }
    $('result').close();
    inputs.forEach(el=>el.disabled=true);
    const rounds=Number($('roundCount').value);
    const random=draw.start([names,rounds],replay);
    const players=Darts.roster(names,random);
    const plan=Darts.plan(players,rounds,random);
    const speed=$('speed').value;
    // Compress very large fields while preserving the close-up on the deciding throw.
    const pace={slow:1.55,normal:1,fast:.48}[speed]*Math.max(.27,Math.min(1,100/plan.length));
    match={players,ranking:players,rounds,plan,pace,running:true,paused:false,replay,index:0,
      time:0,finishTime:0,landed:[],audit:[],clutch:false};
    const done=new Promise(resolve=>match.resolve=resolve);
    sound.unlock();
    status(replay?'다시 보기':'경기 중',replay?'REPLAY':'LIVE',true);
    button('start','pause','일시 정지');
    if(matchMedia('(max-width:800px)').matches) $('game').scrollIntoView({block:'start'});
    beginRound();
    last=performance.now();
    frame=requestAnimationFrame(loop);
    return done;
  }
  function phase(name,duration) {
    match.phase=name;
    match.elapsed=0;
    match.duration=Math.round(duration);
  }
  function beginRound() {
    const m=match, round=m.plan[m.index].round;
    const final=round===m.rounds && round>1;
    m.landed=[];
    m.clutch=false;
    phase('ROUND',final?1050:740);
    banner(final?'FINAL ROUND':'ROUND '+pad(round));
    $('callout').textContent=final?'마지막 세 발로 승부가 결정됩니다':round+'라운드 시작';
    hud();
    sound.drum();
  }
  function aim() {
    const m=match, s=m.plan[m.index], p=m.players[s.playerId];
    if(s.dart===1) m.landed=[];
    const leader=m.ranking[0];
    const needed=leader.total-p.total+1;
    const final=s.round===m.rounds;
    m.clutch=final && s.dart===3 && (m.index===m.plan.length-1 ||
      (p!==leader && needed<=61 && m.index>=m.plan.length-12));
    m.tempo=m.pace*(1-.23*m.index/m.plan.length);
    const chase=p!==leader && needed<=(4-s.dart)*60;
    $('callout').textContent=chase ? '역전까지 '+needed+'점 · 선두 '+leader.label :
      p.label+' · '+s.dart+'번째 다트';
    phase('AIMING',m.clutch?410:(s.dart===1?270:85)*m.tempo);
    if (m.clutch) sound.drum();
    hud();
  }
  function hit() {
    const m=match,s=m.plan[m.index],p=m.players[s.playerId];
    const prev=m.ranking[0];
    const entry={...s,hitTime:m.time/1000,hitMs:m.time};
    Darts.record(p,entry);
    m.audit.push(entry);
    m.landed.push(entry);
    m.ranking=Darts.rank(m.players);
    const takeover=prev!==p && m.ranking[0]===p && prev.total>0;
    const big=s.score>=40 || s.band<2;
    phase('HIT',(s.dart===3?520:370)*m.tempo+(big?170*m.pace:0)+(m.clutch?400:0)+(takeover?320:0));
    if(takeover) {
      const lead=$('lead');
      lead.textContent='선두 교체  ·  '+p.label;
      if(!reduced.matches) lead.animate([
        {transform:'translateX(-35%) skew(-9deg)',opacity:0},
        {transform:'translateX(3%) skew(-9deg)',opacity:1,offset:.7},
        {transform:'skew(-9deg)'}
      ],{duration:180,easing:'ease-out'});
      sound.lead();
    }
    $('callout').textContent=takeover ? p.label+' 선두로!  ·  '+p.total+'점':
      p.label+' · 이번 라운드 '+p.roundScores[s.round-1]+'점';
    const pop=$('hit');
    pop.firstElementChild.textContent='+'+s.score;
    pop.lastElementChild.textContent=s.label+(s.segment?' '+s.segment:'');
    pop.style.display='block';
    pop.style.color=big?'#ffce4d':'#ffffff';
    pop.style.left=(s.x>.1 ? 27:73)+'%';
    pop.style.top=(50+Math.max(takeover?-10:-23,Math.min(23,s.y*30)))+'%';
    pop.style.transform='translate(-50%,-50%)';
    if(!reduced.matches) pop.animate([
      {transform:'translate(-50%,-35%) scale(1.55)'},
      {transform:'translate(-50%,-50%) scale(.91)',offset:.35},
      {transform:'translate(-50%,-50%) scale(1)'}
    ],{duration:Math.min(m.duration,240),easing:'ease-out'});
    hud();
    sound.hit(s);
  }
  function next() {
    const m=match;
    switch(m.phase) {
      case 'ROUND':
        banner();
        aim();
        break;
      case 'AIMING':
        phase('FLYING',m.clutch?680:285*m.tempo);
        sound.throw(m.duration/1000);
        break;
      case 'FLYING':
        hit();
        break;
      case 'HIT':
        $('hit').style.display='none';
        $('lead').textContent='';
        if(m.index===m.plan.length-1) {
          m.finishTime=m.audit.at(-1).hitTime;
          $('callout').textContent='최종 순위 집계 중…';
          phase('SUSPENSE',1000);
        } else {
          m.index++;
          if(m.plan[m.index].round!==m.plan[m.index-1].round) beginRound();
          else aim();
        }
        break;
      case 'SUSPENSE':
        finish();
    }
  }
  // Carry unused frame time through phase boundaries for exact, replayable hit times.
  function loop(now) {
    let delta=Math.max(0,Math.min(100,now-last))*(qa?50:1);
    last=now;
    while(match.running && delta>0) {
      const step=Math.min(delta,match.duration-match.elapsed);
      match.elapsed+=step;
      delta-=step;
      if(match.elapsed>=match.duration) {
        match.time+=match.duration;
        next();
      }
    }
    paint();
    frame=match.running ? requestAnimationFrame(loop):0;
  }
  function pause() {
    if(!match.running) return;
    match.paused=!match.paused;
    document.body.classList.toggle('paused',match.paused);
    if(match.paused) {
      cancelAnimationFrame(frame);
      frame=0;
      button('start','play','계속하기');
      status('일시 정지','PAUSED');
      banner('PAUSED');
    } else {
      button('start','pause','일시 정지');
      status(match.replay?'다시 보기':'경기 중',match.replay?'REPLAY':'LIVE',true);
      const round=match.plan[match.index].round;
      banner(match.phase==='ROUND' ? (round>1 && round===match.rounds ? 'FINAL ROUND':'ROUND '+pad(round)):'');
      last=performance.now();
      frame=requestAnimationFrame(loop);
    }
  }
  function finish() {
    const m=match, winner=m.ranking[0];
    m.running=false;
    m.phase='COMPLETE';
    inputs.forEach(el=>el.disabled=false);
    status('경기 종료','FINAL');
    button('start','play','새 경기 시작');
    $('callout').textContent=winner.label+' 우승 · '+winner.total+'점';
    hud();
    $('resultTitle').textContent=winner.label;
    $('stats').textContent=winner.total+'점  ·  불 '+winner.bulls+'회  ·  트리플 '+winner.triples+'회';
    ranking(m.ranking.slice(0,3),$('podium'));
    $('resultProof').textContent='HASH '+draw.hash+' · '+m.finishTime.toFixed(3)+'s';
    $('result').showModal();
    sound.win();
    celebrate();
    m.resolve(true);
    m.resolve=null;
  }
  function celebrate() {
    if(reduced.matches) return;
    const canvas=$('celebration'),ctx=canvas.getContext('2d');
    canvas.width=canvas.clientWidth*2;
    canvas.height=canvas.clientHeight*2;
    ctx.scale(2,2);
    const w=canvas.width/2,h=canvas.height/2;
    const particles=Array.from({length:96},(_,i)=>({
      x:Math.random()*w,y:-Math.random()*h,spin:Math.random()*9,
      color:colors[i%colors.length],speed:120+Math.random()*180
    }));
    const start=performance.now();
    function animate(now) {
      const t=(now-start)/1000;
      ctx.clearRect(0,0,w,h);
      for(const p of particles) {
        ctx.save();
        ctx.fillStyle=p.color;
        ctx.translate(p.x+Math.cos(t*p.spin)*30,p.y+t*p.speed+t*t*40);
        ctx.rotate(p.spin*t);
        ctx.fillRect(-3,-2,6,4);
        ctx.restore();
      }
      if(t<5 && $('result').open) confettiFrame=requestAnimationFrame(animate);
    }
    confettiFrame=requestAnimationFrame(animate);
  }
  async function copyResult() {
    if(match.phase!=='COMPLETE') return toast('완료된 경기가 없습니다.');
    const text=['🎯 다트 토너먼트 · '+match.rounds+'라운드',
      ...match.ranking.map((p,i)=>(i+1)+'. '+p.label+' · '+p.total+'점 · 불 '+p.bulls+' · 트리플 '+p.triples+' · 최고 '+p.best+'점'),
      '경기 기록 '+match.finishTime.toFixed(3)+'s · HASH '+draw.hash
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      toast('전체 결과를 복사했습니다.');
    } catch {
      toast('클립보드 복사 권한을 확인해 주세요.');
    }
  }
  function soundIcon() {
    button('sound',sound.enabled?'volume':'mute',sound.enabled?'소리 끄기':'소리 켜기');
  }
  function resize() {
    renderer.resize();
    paint();
  }
  for(const input of inputs) input.addEventListener('input',()=>{
    save(input.id,input.value);
    lobby();
  });
  $('stageStart').onclick=$('start').onclick=()=>match.running ? pause():start();
  $('reset').onclick=()=>lobby(true);
  $('replay').onclick=()=>start(true);
  $('resultClose').onclick=()=>$('result').close();
  $('result').onclose=()=>cancelAnimationFrame(confettiFrame);
  $('resultCopy').onclick=$('copy').onclick=copyResult;
  $('sound').onclick=()=>{
    sound.toggle();
    save('sound',sound.enabled);
    soundIcon();
  };
  $('helpButton').onclick=()=>{
    autoResume=match.running && !match.paused;
    if(autoResume) pause();
    $('help').showModal();
  };
  $('helpClose').onclick=()=>$('help').close();
  $('help').onclose=()=>{ if(autoResume) pause(); };
  for(const dialog of document.querySelectorAll('dialog')) dialog.onclick=e=>{
    if(e.target!==dialog) return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) dialog.close();
  };
  $('expandButton').onclick=async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else await $('game').requestFullscreen();
    } catch { toast('이 브라우저에서는 전체 화면을 사용할 수 없습니다.'); }
  };
  document.addEventListener('fullscreenchange',()=>{
    const full=!!document.fullscreenElement;
    button('expandButton',full?'shrink':'expand',full?'전체 화면 종료':'전체 화면');
  });
  if(!document.fullscreenEnabled) $('expandButton').hidden=true;
  restore();
  soundIcon();
  renderer.resize();
  lobby();
  $('dartSprite').decode().then(()=>{
    renderer.prepareDart();
    paint();
  }).catch(()=>toast('다트 이미지를 불러오지 못했습니다.'));
  new ResizeObserver(resize).observe($('stage'));
  if(qa) window.__DART_TOURNAMENT_QA__={
    start,reset:()=>lobby(true),scoreAt:Darts.scoreAt,
    snapshot:()=>({...match,resolve:undefined,hash:draw.hash,simTime:(match.time+(match.elapsed||0))/1000,
      players:match.players.map(p=>({...p,throwCount:p.throws.length})),
      speed:$('speed').value,animationActive:!!frame,resultOpen:$('result').open,
      overflowX:document.documentElement.scrollWidth-innerWidth})
  };
})();
