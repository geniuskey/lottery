'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const qa = new URLSearchParams(location.search).has('qa');
  const draw = new SeededDraw('dart-tournament-3.0');
  const renderer = new Arena($('canvas'));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const prefix = 'playpick-dart-tournament-', DT = Darts.DT;
  const inputs = [$('participants'),$('roundCount'),$('speed')];
  const read = key => { try { return localStorage.getItem(prefix+key); } catch { return null; } };
  const save = (key,value) => { try { localStorage.setItem(prefix+key,value); } catch {} };
  const sound = new DartSound(read('sound')!=='false');
  const pad = n => String(n).padStart(2,'0');
  const pick = list => list[Math.floor(Math.random()*list.length)];
  let match, game = {}, frame = 0, last = 0, carry = 0, clock = 0, listAt = 0, toastTimer, confettiFrame = 0, autoResume = false;
  let line = {until:0, level:0}, card = {until:0}, pop = {until:0}, lead = {until:0};
  const slots = [...$('darts').children];

  // Picks the particle that fits the last syllable: 영수가, 영철이, Kim이.
  function josa(word, pair) {
    const [closed,open] = pair.split('/'), ch = [...word.trim()].at(-1) || '', code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return word+((code-0xac00)%28 ? closed : open);
    if (/\d/.test(ch)) return word+('013678'.includes(ch) ? closed : open);
    if (/[a-z]/i.test(ch)) return word+(/[lmnr]/i.test(ch) ? closed : open);
    return word+closed+'('+open+')';
  }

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
    ($('result').open ? $('result'):document.fullscreenElement || document.body).append(el);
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

  // ---------------------------------------------------------------- words
  // Times are match times, so captions wait during a pause and hurry with the match.
  // Higher levels interrupt; equal ones wait until the line has been readable.
  function caster(text, level=1, tone='', hold=level > 2 ? 1.25 : .9) {
    if (match.time < line.until && level <= line.level) return;
    line = {until:match.time+hold, level};
    const el = $('callout');
    el.textContent = text;
    el.className = tone;
    if (!reduced.matches && game.running) el.animate([{transform:'translateY(7px) scale(.97)',opacity:.2},{transform:'none',opacity:1}],{duration:160,easing:'ease-out'});
  }
  function banner(text='', sub='', hold=0, tone='') {
    const el = $('banner');
    card = {until:hold ? match.time+hold : Infinity, text, sub, tone};
    el.firstElementChild.textContent = text;
    el.lastElementChild.textContent = sub;
    el.className = tone;
    el.style.display = text ? 'block' : 'none';
    if (text && !reduced.matches) el.animate([{transform:'skew(-9deg) scaleY(.1)',opacity:0},{transform:'skew(-9deg) scaleY(1.1)',opacity:1,offset:.65},{transform:'skew(-9deg)'}],{duration:210,easing:'ease-out'});
  }
  function headline(text, hold=1.2) {
    const el = $('lead');
    lead = {until:match.time+hold};
    el.textContent = text;
    if (!reduced.matches) el.animate([{transform:'translateX(-35%) skew(-9deg)',opacity:0},{transform:'translateX(3%) skew(-9deg)',opacity:1,offset:.7},{transform:'skew(-9deg)'}],{duration:180,easing:'ease-out'});
  }
  function points(e) {
    const el = $('hit'), big = e.score >= 40 || e.band < 2 || e.loot > 0, twice = match.boost > 1 && e.score > 0 && !e.bounced;
    const gap = match.duel?.bull;
    el.firstElementChild.textContent = gap ? (Math.hypot(e.x,e.y)*Darts.MM).toFixed(1)+'mm' : e.bounced ? '튕김!' : '+'+e.worth;
    el.lastElementChild.textContent = gap ? '불까지' : e.bounced ? 'BOUNCE OUT' : e.loot ? 'STEAL +'+e.loot : e.label+(e.segment ? ' '+e.segment : '')+(twice ? ' ×2' : '');
    el.style.display = 'block';
    el.style.color = e.bounced || !e.worth && !gap ? '#ff8d9b' : big ? '#ffce4d' : '#ffffff';
    // On the side where the dart is not, clear of the people beside the board.
    el.style.left = (e.x > .1 ? 31 : 69)+'%';
    el.style.top = renderer.wide ? '34%' : '45%';
    el.style.transform = 'translate(-50%,-50%)';
    pop = {until:match.time+1.1};
    if (!reduced.matches) el.animate([{transform:'translate(-50%,-35%) scale(1.55)'},{transform:'translate(-50%,-50%) scale(.91)',offset:.35},{transform:'translate(-50%,-50%) scale(1)'}],{duration:220,easing:'ease-out'});
  }
  const kinds = {triple:'트리플', double:'더블', single:'', bull:'불'};
  function react(e) {
    const m = match, name = id => m.byId[id]?.label ?? '', p = name(e.id);
    renderer.handle(e,m);
    sound.handle(e,m);
    switch (e.type) {
      case 'round':
        banner(e.semi ? '준결승' : 'ROUND '+pad(e.round),e.field+'명 중 '+(e.field-e.seats)+'명 탈락',1.15*m.pace);
        caster(e.round === 1 ? '경기 시작! 점수가 낮으면 떨어집니다' : e.semi ? '여기서 살아남으면 결승이 보입니다!' : '점수는 다시 0점부터! '+e.field+'명이 남았습니다',2,'cool');
        break;
      case 'volley':
        if (e.note === 'below') caster('탈락선 아래 '+e.count+'명, 운명의 마지막 다트!',4,'hot');
        else caster(e.darts > 1 ? e.count+'명 전원, 두 발 연속 투척!' : e.dart === 1 ? (e.count > 14 ? e.count+'명이 한꺼번에 던집니다!' : '전원 첫 번째 다트!') : pick(['전원 두 번째 다트!','두 번째 다트, 상대 다트를 노리는 선수도 있습니다!']),2);
        break;
      case 'land':
        if (!e.quiet && m.turn.kind !== 'chase') points(e);   // The ring reveals the last distance.
        if (e.victim >= 0 && (m.crowd <= 14 || !e.quiet || Math.random() < .12)) caster(josa(p,'이/가')+' '+name(e.victim)+'의 다트를 떨어뜨리고 '+e.loot+'점을 빼앗았습니다!',e.quiet ? 3 : 5,'gold');
        else if (e.bounced && (m.crowd <= 14 || !e.quiet)) caster(p+'의 다트가 철사를 맞고 튕겨 나옵니다!',e.quiet ? 3 : 5,'hot');
        else if (e.quiet && !m.shoot && m.crowd <= 14 && e.score >= 50) caster(p+(e.band ? ', 트리플 '+e.segment+'! '+e.worth+'점!' : ', 정중앙! 불스아이!'),2,'gold');
        break;
      case 'line':
        banner(e.boost > 1 ? '점수 2배!' : '마지막 한 발',e.boost > 1 ? '세 번째 다트는 두 배로 계산합니다' : '탈락선 아래 '+e.below+'명, 못 넘으면 탈락',.95*m.pace,e.boost > 1 ? 'gold' : '');
        caster('지금 탈락선에 걸린 선수는 '+name(e.holder)+'!',3,'hot');
        break;
      case 'turn': {
        const rival = name(e.rival);
        if (e.heckler >= 0) { caster(josa(name(e.heckler),'이/가')+' 헛기침으로 흔듭니다! '+(e.nerve === 'shaky' ? josa(p,'이/가')+' 떨고 있습니다!' : p+', 꿈쩍도 하지 않습니다!'),4,'hot'); break; }
        if (e.kind === 'open') caster(p+', 먼저 던집니다. 높은 점수를 남겨야 합니다!',3,'cool');
        else if (e.kind === 'bull') caster(josa(p,'이/가')+' 먼저 불을 노립니다. 가까울수록 이깁니다!',4,'cool');
        else if (e.kind === 'chase') caster(p+', 저 원 안에 넣으면 우승입니다!',5,'gold');
        else if (e.need === null) caster(p+', 상대 다트를 떨어뜨리는 수밖에 없습니다!',4,'hot');
        else if (e.aim === 'steal') caster(josa(p,'이/가')+' '+name(e.from)+'의 다트를 직접 노립니다!',4,'hot');
        else if (e.kind === 'answer') caster(p+', '+e.need+'점 이상이면 '+(m.byId[e.rival].legs === m.duel.target-1 ? '살아납니다! 못 넘으면 끝!' : '이 세트를 가져옵니다!'),4,'hot');
        else caster(p+', '+e.need+'점 이상이면 '+josa(rival,'을/를')+' 밀어냅니다! '+(e.aim === 'bull' ? '불' : (kinds[e.aim] ? kinds[e.aim]+' ' : '')+e.segment)+' 조준!',4,'cool');
        break;
      }
      case 'release': if (e.heat > 2) caster('던졌습니다…!',6,'gold'); break;
      case 'wobble': headline('철사에 걸렸다!',1.3); caster(e.good ? '넘어가면 점수가 모자랍니다! 버텨라!!' : '옆 칸으로 넘어가면 살아납니다! 제발!!',7,'gold'); break;
      case 'verdict':
        if (e.safe && e.pushed >= 0) { headline(p+' 생존!  ·  '+name(e.pushed)+' 위기'); caster(e.answer ? josa(p,'이/가')+' 살아났습니다! 이제 '+josa(name(e.pushed),'이/가')+' 던져야 합니다!' : josa(p,'이/가')+' 살아나고, '+josa(name(e.pushed),'이/가')+' 밀려납니다!!',6,'good',.7); }
        else if (e.safe) caster(p+', 탈락선을 넘었습니다!',6,'good',.7);
        else caster(e.bounced ? p+'의 다트가 떨어집니다! 이럴 수가!' : e.slipped ? '넘어가 버렸습니다! '+p+', 탈락 위기!' : pick([p+', 넘지 못했습니다!','아, 모자랍니다! '+p+', 탈락 위기!']),6,'hot',.55);
        break;
      case 'cut':
        $('hit').style.display = 'none';
        if (e.shootout) break;
        banner(e.ids.length > 2 ? e.ids.length+'명 탈락' : e.ids.map(name).join(', ')+' 탈락',e.gap ? name(e.holder)+', '+e.gap+'점 차로 생존' : name(e.holder)+', 동점에서 가까스로 생존',1.25*m.pace);
        caster(!e.gap ? '점수는 같았지만, 불과 트리플에서 운명이 갈렸습니다!' : e.gap <= 5 ? '겨우 '+e.gap+'점 차이로 운명이 갈렸습니다!' : e.seats+'명이 다음 라운드로 갑니다!',7,'hot',1);
        break;
      case 'shootout': banner('불 쟁탈전','셋이 동시에 던져 가장 먼 한 명 탈락!',1.5*m.pace,'gold'); caster('점수는 잊으세요. 오직 정중앙에 가까운 두 명만 결승으로!',7,'cool'); break;
      case 'hush': caster(e.ids.map(name).join(', ')+'… 숨을 고릅니다',7,'cool'); break;
      case 'gauge': caster(e.tight < .05 ? '눈으로는 구분이 안 됩니다! 거리를 잽니다!' : '거리를 잽니다! 원이 먼저 닿는 두 명이 결승!',8,'gold'); break;
      case 'reach': if (e.out) { headline(p+' 탈락'); caster(e.by < 8 ? '단 '+e.by.toFixed(1)+'mm 차이! '+josa(p,'이/가')+' 결승 문턱에서 멈춥니다!' : josa(p,'이/가')+' 결승 문턱에서 멈춥니다!',9,'hot'); } else caster(p+', '+e.mm.toFixed(1)+'mm! 결승 진출!',9,'good'); break;
      case 'final': banner('결승 1 : 1',name(e.a)+' vs '+name(e.b)+' · '+(e.target > 1 ? e.target+'세트 먼저 따면 우승' : '단 한 세트!'),1.75*m.pace,'gold'); caster('한 발씩 주고받습니다. 뒤처진 선수가 나중에 던집니다!',9,'gold'); break;
      case 'leg':
        if (e.bull) { banner('마지막 한 발','불에 더 가까운 다트가 우승!',1.6*m.pace); caster('모든 것이 이 한 발에 달렸습니다!',9,'hot'); }
        else if (e.leg > 1 && !e.ties) caster(e.point ? name(e.first)+', 이 세트만 따면 우승! '+name(e.second)+'에게는 마지막 기회!' : e.leg+'세트 시작!',5,'hot');
        break;
      case 'measure': caster(Math.abs(e.first-e.second) < 6 ? '육안으로는 모릅니다! 누가 더 가까울까요?!' : '거리를 잽니다! 원이 먼저 닿는 쪽이 우승!',9,'gold'); break;
      case 'tie': headline('비겼다!  ·  '+e.score+' : '+e.score); caster('똑같은 점수! 다시 던집니다!',7,'gold'); break;
      case 'point':
        if (!e.over) { headline(p+'  ·  '+e.legs[0]+' : '+e.legs[1]); caster(e.legs[0] === e.legs[1] ? josa(p,'이/가')+' 따라붙었습니다! 다시 원점!' : e.stolen ? '다트를 빼앗아 세트를 가져갑니다! '+p+'!' : p+', '+e.legs[0]+'세트를 가져갑니다!',8,'good'); }
        break;
      case 'win': banner(p+' 우승!','결승 '+e.legs[0]+' : '+e.legs[1]+' 승리',99,'gold low'); caster(josa(p,'이/가')+' 다트 아레나의 주인공입니다!',10,'gold'); $('hit').style.display = 'none'; $('lead').textContent = ''; break;
      case 'done': finish(); break;
    }
    if (e.type !== 'release') hud();
  }

  // ---------------------------------------------------------------- panel
  function fate(p) {
    if (p.place === 1) return '우승';
    if (p.place === 2) return '준우승';
    if (p.place) return p.shot ? '불 쟁탈전' : 'R'+p.outRound+' 탈락';
    return null;
  }
  function ranking(list,container=$('ranking'),current=-1) {
    // Keep the existing rows so the list stays scrollable during a large match.
    while(container.childElementCount>list.length) container.lastElementChild.remove();
    list.forEach((p,i)=>{
      let row=container.children[i];
      if(!row) {
        row=document.createElement('li');
        row.className='rank';
        row.innerHTML='<i></i><canvas width="64" height="64" aria-hidden="true"></canvas><span></span><b>0</b>';
        row.children[0].textContent=i+1;
        container.append(row);
      }
      const end=fate(p), started=match.phase!=='start';
      row.classList.toggle('leader',i===0 && started);
      row.classList.toggle('current',p.id===current);
      row.classList.toggle('out',!!end && p.place>2);
      row.classList.toggle('danger',!end && started && !match.duel && i>=match.line);
      if(row.title!==p.label || row.dataset.id!==String(p.id)) {
        row.dataset.id=p.id;
        const c=row.children[1].getContext('2d');
        c.clearRect(0,0,64,64);
        c.drawImage(People.face(p.id,'calm',64),0,0);
        row.children[2].textContent=row.title=p.label;
      }
      const text=end || (match.duel ? p.legs+'세트' : p.total+'점');
      if(row.children[3].textContent!==text) row.children[3].textContent=text;
    });
  }
  function hud() {
    const m=match, t=m.turn, complete=m.phase==='done' || m.phase==='win';
    const p=complete ? m.champion : t ? m.byId[t.id] : m.standing[0];
    $('playerTitle').textContent=complete?'우승 선수':t?'지금 던지는 선수':m.phase==='start'?'첫 번째 선수':'현재 선두';
    $('player').textContent=$('player').title=p?.label || '—';
    $('scoreTitle').textContent=m.duel?'세트 스코어':'라운드 점수';
    $('scoreHud').textContent=m.duel ? m.duel.pair.map(q=>q.legs).join(' : ') : p?.total || 0;
    $('scoreUnit').textContent=m.duel?'':'점';
    if(m.shoot) {
      $('playerTitle').textContent='불 쟁탈전';
      $('player').textContent=$('player').title='셋 중 둘';
      $('scoreTitle').textContent='결승 자리';
      $('scoreHud').textContent=2;
      $('scoreUnit').textContent='명';
    }
    $('roundHud').textContent=pad(Math.max(1,m.round));
    $('rounds').textContent='/ '+pad(m.rounds);
    $('dartHud').textContent='DART '+pad(m.thrown);
    const gone=m.players.filter(q=>!q.alive).length, n=m.players.length;
    $('progress').style.width=(complete ? 100 : m.phase==='start' ? 0 : 100*Math.min(.96,(gone+(m.duel ? .4+.5*(m.duel.leg/(2*m.duel.target-1)) : .2))/Math.max(1,n-1)))+'%';
    $('proof').textContent='HASH '+draw.hash;
    // Three darts of the round, or the last three legs of the final.
    slots.forEach((slot,i)=>{
      let text='', on=false;
      if(m.duel) { const legs=m.duel.wins.slice(-3); if(legs[i]!==undefined) text=legs[i]===p.id?'승':'패'; else on=i===legs.length && !complete; }
      else if(!m.shoot) { const d=p?.darts[i]; if(d) text=d.gone?'✕':String(d.worth); else on=!!t && i===p.darts.length; }
      slot.className=text?'landed':on?'active':'';
      slot.querySelector('b').textContent=text;
      slot.title=(i+1)+(m.duel?'번째 세트':'번째 다트')+(text?' · '+text:'');
    });
    if(m.players.length<30 || complete || clock-listAt>.15 || clock<listAt) {
      listAt=clock;
      ranking(m.result,$('ranking'),t && !complete ? p.id:-1);
    }
  }

  // ---------------------------------------------------------------- running a match
  function paint(dt=1/60) {
    if(match.time>card.until && !game.paused) banner();
    if(match.time>pop.until) $('hit').style.display='none';
    if(match.time>lead.until) $('lead').textContent='';
    renderer.draw(match,clock,dt);
  }
  function build(names,random) {
    return new Darts.Match(names,{rounds:Number($('roundCount').value),speed:$('speed').value},random);
  }
  function quiet() {
    line={until:0,level:0}; card={until:Infinity}; pop={until:0}; lead={until:0};
    $('hit').style.display='none';
    $('lead').textContent='';
    $('callout').className='';
    document.body.classList.remove('paused');
    renderer.reset();
  }
  function lobby(fresh=false) {
    cancelAnimationFrame(frame);
    frame=0;
    game.resolve?.(false);
    game={running:false,paused:false};
    $('result').close();
    sound.rest();
    inputs.forEach(el=>el.disabled=false);
    const names=labels(), rounds=Number($('roundCount').value);
    draw.prepare([names,rounds],fresh);
    // Nobody has drawn a seat yet, so the waiting list keeps the order it was typed in.
    match=build(names,()=>.999999);
    quiet();
    banner();
    $('count').innerHTML='<b>'+names.length+'</b> / 100명';
    $('callout').textContent=names.length<2?'참가자를 2명 이상 입력하세요':match.rounds+'라운드 · 낮은 점수부터 탈락, 결승은 1:1';
    button('start','play','경기 시작');
    status('경기 대기','READY');
    hud();
    paint();
  }
  function start(replay=false) {
    if(game.running) return false;
    const names=labels();
    if(names.length<2) {
      toast('참가자를 2명 이상 입력해 주세요.');
      $('participants').focus();
      return false;
    }
    $('result').close();
    inputs.forEach(el=>el.disabled=true);
    match=build(names,draw.start([names,Number($('roundCount').value)],replay));
    game={running:true,paused:false,replay};
    const done=new Promise(resolve=>game.resolve=resolve);
    carry=0;
    quiet();
    banner();
    sound.unlock();
    status(replay?'다시 보기':'경기 중',replay?'REPLAY':'LIVE',true);
    button('start','pause','일시 정지');
    if(matchMedia('(max-width:800px)').matches) $('game').scrollIntoView({block:'start'});
    hud();
    last=performance.now();
    frame=requestAnimationFrame(loop);
    return done;
  }
  // Fixed steps: the same seed gives the same match at any frame rate.
  function loop(now) {
    const delta=Math.max(0,Math.min(100,now-last))/1000;
    last=now; clock+=delta;
    carry+=delta*(qa?50:1);
    while(game.running && carry>=DT) {
      carry-=DT;
      match.step();
      const events=match.events;
      match.events=[];
      for(const e of events) react(e);
    }
    if(game.running) sound.score(match);
    paint(Math.max(.001,delta));
    frame=game.running ? requestAnimationFrame(loop):0;
  }
  function pause() {
    if(!game.running) return;
    game.paused=!game.paused;
    document.body.classList.toggle('paused',game.paused);
    if(game.paused) {
      cancelAnimationFrame(frame);
      frame=0;
      sound.rest();
      game.card=card;
      button('start','play','계속하기');
      status('일시 정지','PAUSED');
      banner('PAUSED');
    } else {
      button('start','pause','일시 정지');
      status(game.replay?'다시 보기':'경기 중',game.replay?'REPLAY':'LIVE',true);
      const held=game.card;
      if(held.text) { banner(held.text,held.sub,0,held.tone); card.until=held.until; } else banner();
      last=performance.now();
      frame=requestAnimationFrame(loop);
    }
  }
  function finish() {
    const m=match, winner=m.champion, final=m.duel.pair.map(p=>p.legs).sort((a,b)=>b-a);
    game.running=false;
    inputs.forEach(el=>el.disabled=false);
    status('경기 종료','FINAL');
    button('start','play','새 경기 시작');
    $('resultTitle').textContent=winner.label;
    $('stats').textContent=['결승 '+final.join(' : '),'통산 '+winner.sum+'점','불 '+winner.allBulls+'회','트리플 '+winner.allTriples+'회',winner.steals?'강탈 '+winner.steals+'회':''].filter(Boolean).join('  ·  ');
    ranking(m.result.slice(0,3),$('podium'));
    $('resultProof').textContent='HASH '+draw.hash+' · '+m.time.toFixed(1)+'s';
    $('result').showModal();
    celebrate();
    game.resolve(true);
    game.resolve=null;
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
      color:People.COLORS[i%People.COLORS.length],speed:120+Math.random()*180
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
    if(match.phase!=='done') return toast('완료된 경기가 없습니다.');
    const text=['🎯 다트 토너먼트 · '+match.rounds+'라운드 · 결승 '+match.duel.pair.map(p=>p.legs).sort((a,b)=>b-a).join(' : '),
      ...match.result.map((p,i)=>(i+1)+'. '+p.label+' · '+fate(p)+' · 통산 '+p.sum+'점 · 불 '+p.allBulls+' · 트리플 '+p.allTriples+(p.steals?' · 강탈 '+p.steals:'')),
      '경기 기록 '+match.time.toFixed(1)+'s · HASH '+draw.hash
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
    if(!frame) paint();
  }
  for(const input of inputs) input.addEventListener('input',()=>{
    save(input.id,input.value);
    lobby();
  });
  $('stageStart').onclick=$('start').onclick=()=>game.running ? pause():start();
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
    autoResume=game.running && !game.paused;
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
    start,reset:()=>lobby(true),scoreAt:Darts.scoreAt,get match() { return match; },
    snapshot:()=>({phase:match.phase,round:match.round,rounds:match.rounds,hash:draw.hash,simTime:match.time,paused:game.paused,running:game.running,
      result:match.result.map(p=>({label:p.label,place:p.place,sum:p.sum,throwCount:p.throws})),
      speed:$('speed').value,animationActive:!!frame,resultOpen:$('result').open,
      overflowX:document.documentElement.scrollWidth-innerWidth})
  };
})();
