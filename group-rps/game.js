'use strict';
(() => {
  const GAME_VERSION = '2.0.0', MAX_PARTICIPANTS = 600, MAX_NAME_LENGTH = 32, STORAGE_PREFIX = 'playpick-group-rps-', DT = Rps.DT;
  const QA_MODE = new URLSearchParams(location.search).has('qa');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);
  const els = Object.fromEntries(['participants','participantCount','winnerCount','winnerValue','startBtn','resetBtn','soundBtn','helpBtn','rankingList','liveState','copyResultBtn','arena','scoreText','detail','roundIndicator','countLabel','aliveCount','seats','stage','phaseBanner','banner','proof','resultOverlay','resultList','resultStats','resultCloseBtn','resultCopyBtn','replayBtn','helpDialog','helpCloseBtn','toast','celebrationCanvas'].map(id => [id,$(id)]));
  const storage = {
    get(key,fallback='') { try { return localStorage.getItem(STORAGE_PREFIX + key) ?? fallback; } catch { return fallback; } },
    set(key,value) { try { localStorage.setItem(STORAGE_PREFIX + key,String(value)); } catch {} }
  };
  const draw = new SeededDraw('group-rps-2.0'), theatre = new Stage.Theatre($('playersArea'),still), sound = new RpsSound(storage.get('sound','true') !== 'false');
  const LABELS = Stage.LABELS, pick = list => list[Math.floor(Math.random()*list.length)];
  let match = null, running = false, frame = 0, last = 0, carry = 0, clock = 0, inputTimer = 0, toastTimer = 0, celebrationFrame = 0, lastResult = '', bannerUntil = 0, rows = 0;

  // Picks the particle that fits the last syllable: 영수가, 영철이, Kim이.
  function josa(word, pair) {
    const [closed,open] = pair.split('/'), ch = [...word.trim()].at(-1) || '', code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return word+((code-0xac00)%28 ? closed : open);
    if (/\d/.test(ch)) return word+('013678'.includes(ch) ? closed : open);
    if (/[a-z]/i.test(ch)) return word+(/[lmnr]/i.test(ch) ? closed : open);
    return word+closed+'('+open+')';
  }
  function parseParticipants(value=els.participants.value) {
    const output = [];
    for (const rawToken of value.split(/[,\n]/)) {
      if (output.length >= MAX_PARTICIPANTS) break;
      const token = rawToken.trim();
      if (!token) continue;
      const found = token.match(/^(.*?)(?:\*(\d+))?$/), rawName = (found?.[1] || '').trim();
      if (!rawName) continue;
      const name = rawName.slice(0,MAX_NAME_LENGTH), requested = found?.[2] ? Number.parseInt(found[2],10) : 1;
      const count = Math.max(1,Math.min(Number.isFinite(requested) ? requested : 1,MAX_PARTICIPANTS - output.length));
      for (let i=0; i<count && output.length<MAX_PARTICIPANTS; i+=1) output.push(name);
    }
    return output;
  }
  function element(tag,className,text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function setSoundUi() {
    els.soundBtn.textContent = sound.enabled ? '🔊' : '🔇';
    els.soundBtn.setAttribute('aria-label',sound.enabled ? '소리 끄기' : '소리 켜기');
  }

  // ---------------------------------------------------------------- words
  function say(title, detail, outcome) {
    if (title != null && els.scoreText.textContent !== title) els.scoreText.textContent = title;
    if (detail != null) els.detail.textContent = detail;
    if (outcome != null) els.arena.dataset.outcome = outcome;
  }
  function banner(title, sub='', hold=1.2, tone='') {
    const el = els.banner;
    el.hidden = !title;
    if (!title) return;
    el.className = 'banner '+tone;
    el.firstElementChild.textContent = title; el.lastElementChild.textContent = sub;
    bannerUntil = match.time+hold;
    if (!still) el.animate([{transform:'translateY(-50%) skew(-9deg) scaleY(.1)',opacity:0},{transform:'translateY(-50%) skew(-9deg) scaleY(1.1)',opacity:1,offset:.65},{transform:'translateY(-50%) skew(-9deg)'}],{duration:210,easing:'ease-out'});
  }
  function crew(ids, name) { return ids.length > 3 ? name(ids[0])+' 외 '+(ids.length-1)+'명' : ids.map(name).join(', '); }
  function react(e) {
    const m = match, name = id => m.byId[id]?.label ?? '', p = name(e.id), hand = LABELS[e.ref];
    theatre.handle(e,m);
    sound.handle(e,m);
    switch (e.type) {
      case 'round':
        if (e.kind === 'crowd') { if (e.round === 1) banner(e.count+'명 총출동!','심판을 이긴 사람만 살아남습니다',1.1); say(e.round === 1 ? '이긴 사람만 생존!' : '남은 '+e.count+'명, 다시 한 번!','비기거나 지면 탈락입니다','out'); }
        else if (e.kind === 'two') { banner('하나 빼기!','두 손을 내고, 하나를 거둡니다',1.05*m.pace,'gold'); say('하나 빼기!',e.danger ? e.danger+'명은 하트가 하나뿐입니다' : '심판의 두 손을 잘 보세요',''); }
        else if (e.kind === 'sudden') { banner('서든데스!','심판을 이기지 못하면 탈락',1.1*m.pace,'hot'); say('서든데스!','이제 하트는 소용없습니다. 무조건 이겨야 합니다!','out'); }
        else if (e.round === 1 || e.friendly) say(e.friendly ? '하트를 지켜라!' : '심판과 한판 승부!',e.friendly ? '하트가 많을수록 당첨에 가깝습니다' : '지면 하트를 잃고, 혼자 이기면 남의 하트를 빼앗습니다','');
        else say(e.danger ? e.danger+'명이 벼랑 끝!' : '다시 심판과 한판!',e.danger === e.count ? '모두 하트 하나! 지면 바로 끝입니다' : '남은 '+e.count+'명, 하트를 지켜라!','');
        break;
      case 'arena': banner('본선 진출 '+e.left+'명','하트 두 개로 다시 시작합니다',1.35,'gold'); say(e.left+'명이 살아남았습니다!','이제 지면 하트를 잃고, 다 잃으면 탈락','win'); break;
      case 'chant': say(e.n ? '바위…' : '가위…'); break;
      case 'feint': say('보!',josa('심판','이/가')+' 마지막 순간 '+josa(LABELS[e.from],'을/를')+' '+LABELS[e.to]+'로'+' 바꿨습니다!!'); break;
      case 'throw': say('보!',e.crowd ? null : e.two ? '남은 손은 '+hand+'!' : '심판은 '+hand+'!'); break;
      case 'pairs': say('두 손 공개!','심판은 '+LABELS[e.ref[0]]+'와 '+LABELS[e.ref[1]]+'. 무엇을 뺄까요?'); break;
      case 'drop': say('하나 빼기… 일!'); break;
      case 'sweep': say(e.out+'명 탈락!',e.line ? josa(LABELS[(e.ref+1)%3],'을/를')+' 낸 '+e.left+'명만 살아남습니다!' : '이긴 사람이 모자라 비긴 사람까지 '+e.left+'명 생존!','out'); break;
      case 'again': say('전원 다시!','살아남은 사람이 너무 적거나 모두 같습니다','draw'); break;
      case 'doubt': say(null,josa(p,'이/가')+' 망설입니다… '+josa(LABELS[e.from],'을/를')+' 낼까요, 바꿀까요?'); break;
      case 'switched': say(e.saved ? '바꾼 게 신의 한 수!' : '아, 바꾸지 말걸!',p+': '+LABELS[e.from]+' → '+LABELS[e.to],e.saved ? 'win' : 'out'); break;
      case 'late': say('어…?',josa(p,'이/가')+' 심판 손을 보고 슬쩍 늦게 냅니다!','draw'); break;
      case 'tattle': say('삐익! 늦게 내기 적발!',josa(name(e.by),'이/가')+' 일러바쳤습니다! '+p+'의 하트가 날아갑니다','out'); break;
      case 'unseen': say('아무도 못 봤다?!',josa(p,'은/는')+' 늦게 냈지만 그대로 넘어갑니다','win'); break;
      case 'verdict': {
        const n = e.lose.length;
        if (!n) say('아무도 지지 않았다!',josa('심판','은/는')+' '+hand+'. 전원 무사합니다','draw');
        else if (e.fallen.length) say(e.fallen.length > 2 ? e.fallen.length+'명의 하트가 바닥!' : crew(e.fallen,name)+', 하트 0!','마지막 하트까지 잃었습니다','out');
        else say(n === m.cast.length ? '전원 하트 -1!' : n+'명 하트 -1',crew(e.lose,name)+(m.stake > 1 ? '' : ', 심판의 '+hand+'에 졌습니다'),'out');
        break;
      }
      case 'steal': say('하트 강탈!','혼자 이긴 '+josa(p,'이/가')+' '+name(e.on)+'의 하트를 빼앗습니다!'+(e.left ? '' : ' '+josa(name(e.on),'은/는')+' 이제 빈손!'),'win'); break;
      case 'doom': say('동반 탈락 위기!',crew(e.ids,name)+' · 살아남을 자리는 '+e.keep+'개뿐','out'); break;
      case 'contest': say(e.prize === 'seat' ? '당첨석 결정전!' : '자리 싸움!',e.ids.length+'명이 '+e.take+'자리를 두고 겨룹니다',''); break;
      case 'picked': say(e.ids.length ? crew(e.ids,name)+(e.prize === 'seat' ? ' 확정!' : ' 생존!') : '아직 모릅니다!',e.again.length ? '비긴 '+e.again.length+'명은 다시 겨룹니다' : '나머지는 자리를 잃었습니다',e.ids.length ? 'win' : 'draw'); break;
      case 'duel': banner(e.prize === 'seat' ? '당첨석 결정전' : '마지막 자리!',name(e.a)+' vs '+name(e.b),.9*m.pace,'hot'); say('둘 중 하나만!',josa(name(e.a),'과/와')+' '+josa(name(e.b),'이/가')+' 한 자리를 두고 맞붙습니다',''); break;
      case 'out': say(e.ids.length > 2 ? e.ids.length+'명 탈락' : crew(e.ids,name)+' 탈락',e.left+'명 남았습니다','out'); break;
      case 'revival': banner('패자부활전','단판 승부, 이긴 한 명이 돌아옵니다',1.4*m.pace,'gold'); say('패자부활전!',e.ids.map(name).join(' vs ')+' · 딱 한 자리','win'); break;
      case 'back': say(p+' 부활!',josa(p,'이/가')+' 하트 하나를 들고 돌아옵니다!','win'); break;
      case 'seats': banner('당첨석 '+e.open+'자리','하트가 많은 순서로 먼저 확정',1.35*m.pace,'gold'); say('먼저 '+e.open+'명 확정!',e.tied ? '하트가 같은 '+e.tied+'명은 '+e.take+'자리를 두고 겨룹니다' : '남은 두 명은 마지막 자리로',''); break;
      case 'seated': say(crew(e.ids,name)+' 당첨!','남은 자리는 하나. 두 명이 맞붙습니다','win'); break;
      case 'final': banner(e.seat > 1 ? '마지막 당첨석' : '결승전',name(e.a)+' vs '+name(e.b)+' · '+e.target+'점 먼저',1.7*m.pace,'gold'); say(name(e.a)+' vs '+name(e.b),(m.players.length > 2 ? '지금까지의 하트는 잊으세요. ' : '')+e.target+'점을 먼저 따면 '+(e.seat > 1 ? '마지막 당첨!' : '우승!'),'win'); break;
      case 'set':
        if (e.all) { banner('마지막 한 판',e.score.join(' : ')+' · 이기는 사람이 전부 가져갑니다',1.35*m.pace,'hot'); say('마지막 한 판!','숨소리도 들리지 않습니다…','out'); }
        else say(e.n+'번째 판',e.point ? josa(name(e.ids[e.score[0] > e.score[1] ? 0 : 1]),'이/가')+' 한 판만 더 이기면 끝납니다!' : '서로의 버릇을 떠올리며 노려봅니다','');
        break;
      case 'read': { const i = e.guess[0] !== null ? 0 : 1; say(null,josa(name(e.ids[i]),'은/는')+' 상대가 '+LABELS[e.guess[i]]+'를 낼 거라고 읽었습니다'); break; }
      case 'clash': say(e.heat > 1 ? '…' : '보!'); break;
      case 'fingers': say(e.heat > 1 ? '손가락이 펴진다…!' : '보!',e.heat > 1 ? (e.ids.length > 1 ? '둘 다 두 손가락! 가위일까요, 보일까요?' : josa(name(e.ids[0]),'이/가')+' 손을 폅니다! 상대는 바위!') : null); break;
      case 'tie': say(e.n > 2 ? e.n+'번 연속 비겼다!!' : e.n > 1 ? '또 비겼다!' : '비겼다!',pick(['둘 다 '+LABELS[e.hand]+'! 다시!','똑같이 '+LABELS[e.hand]+'! 눈빛이 달라집니다','서로를 너무 잘 압니다! 둘 다 '+LABELS[e.hand]+'!']),'draw'); break;
      case 'point': {
        const beat = josa(LABELS[e.hand],'이/가')+' '+josa(LABELS[e.beaten],'을/를')+' 이깁니다!';
        if (e.prize === 'crown') say(e.over ? p+'!!' : p+' 1점! '+e.score.join(' : '),e.read ? '읽었습니다! '+beat : e.score[0] === e.score[1] ? '따라붙었습니다! '+beat : beat,'win');
        else say(p+' 승리!',beat+(e.prize === 'back' ? ' 부활합니다!' : e.prize === 'seat' ? ' 당첨 확정!' : ' 살아남습니다!'),'win');
        break;
      }
      case 'win': banner(''); say(m.winners > 1 ? m.winners+'명 당첨!' : p+' 우승!',m.winners > 1 ? '마지막 자리의 주인공은 '+p+'!' : e.score.slice().sort((a,b) => b-a).join(' : ')+', 마지막에 웃은 사람은 '+p+'!','win'); break;
      case 'done': finishGame(); return;
    }
    hud(['round','sweep','verdict','steal','out','back','seated','win','arena'].includes(e.type));
  }

  // ---------------------------------------------------------------- panel
  function hud(list=true) {
    const m = match, over = m.phase === 'win' || m.phase === 'done';
    const kinds = {crowd:'예선', ref:'심판전', two:'하나 빼기', sudden:'서든데스', contest:'자리 싸움', revival:'패자부활전', seats:'당첨석', final:m.winners > 1 ? '마지막 자리' : '1:1 결승'};
    els.phaseBanner.textContent = over ? '경기 종료' : kinds[m.kind] || '심판전';
    els.liveState.textContent = over ? 'CHAMPION' : running ? {final:'FINAL',revival:'REVIVAL',sudden:'SUDDEN',crowd:'QUALIFIER'}[m.kind] || 'LIVE' : 'READY';
    els.roundIndicator.textContent = m.round ? 'ROUND '+String(m.round).padStart(2,'0') : 'READY';
    els.countLabel.textContent = over ? '탈락' : '생존';
    els.aliveCount.textContent = over ? m.players.length-m.seated.length : m.players.filter(p => p.alive).length;
    els.seats.textContent = m.seated.length+' / '+els.winnerCount.value;
    els.stage.classList.toggle('duel',m.phase === 'duel');
    els.proof.textContent = 'HASH '+draw.hash;
    if (list) renderRanking();
  }
  function renderRanking() {
    const list = match.result, box = els.rankingList;
    while (box.childElementCount > list.length) box.lastElementChild.remove();
    if (rows === 0) box.replaceChildren();
    rows = list.length;
    list.forEach((p,i) => {
      let item = box.children[i];
      if (!item) {
        item = element('div','rank-item');
        item.setAttribute('role','listitem');
        const icon = document.createElement('canvas');
        icon.width = icon.height = 52; icon.className = 'rank-icon'; icon.setAttribute('aria-hidden','true');
        item.append(icon,element('span','rank-name'),element('span','rank-state'));
        box.append(item);
      }
      if (item.dataset.id !== String(p.id)) {
        item.dataset.id = p.id;
        item.children[1].textContent = item.children[1].title = p.label;
        const c = item.children[0].getContext('2d');
        c.clearRect(0,0,52,52); c.drawImage(Cast.face(p.id,'calm',52),0,0);
      }
      const state = p.seat ? '🏆 당첨' : !p.alive ? 'R'+p.outRound+' 탈락' : !running ? '대기' : match.kind === 'crowd' ? '생존' : '❤️'.repeat(p.hearts) || '💔';
      if (item.children[2].textContent !== state) item.children[2].textContent = state;
      const kind = 'rank-item '+(p.seat ? 'winner' : p.alive ? 'active' : 'eliminated');
      if (item.className !== kind) item.className = kind;
    });
  }
  function updatePreview(fresh=false) {
    if (running) return;
    const names = parseParticipants(), maxWinners = Math.max(1,Math.min(10,names.length - 1 || 1));
    els.winnerCount.max = String(maxWinners);
    if (Number(els.winnerCount.value) > maxWinners) els.winnerCount.value = String(maxWinners);
    els.winnerValue.value = els.winnerValue.textContent = els.winnerCount.value;
    els.participantCount.textContent = `${names.length} / ${MAX_PARTICIPANTS}`;
    draw.prepare([names,Number(els.winnerCount.value)],fresh === true);
    // Nobody has a place yet, so the preview keeps the order that was typed.
    match = new Rps.Match(SeededDraw.labels(names),{winners:Number(els.winnerCount.value)},() => .999999);
    lastResult = ''; rows = 0;
    theatre.reset(); banner('');
    if (names.length < 2) say('참가자를 입력하세요','2명부터 경기할 수 있어요','');
    else say(names.length === 2 ? '1:1 맞대결' : names.length > Rps.CROWD ? '이긴 사람만 살아남는다!' : '하트를 지켜라!',`참가 ${names.length}명  ·  최종 당첨 ${els.winnerCount.value}명`,'');
    hud(); paint();
  }
  function setControlsLocked(locked) {
    els.participants.disabled = locked;
    els.winnerCount.disabled = locked; els.startBtn.disabled = locked;
  }

  // ---------------------------------------------------------------- running a match
  function paint(dt=1/60) {
    if (!els.banner.hidden && match.time > bannerUntil) banner('');
    theatre.draw(match,clock,dt);
  }
  // Fixed steps: the same seed gives the same match at any frame rate.
  function loop(now) {
    const delta = Math.max(0,Math.min(100,now-last))/1000;
    last = now; clock += delta;
    if (running) {
      carry += delta*(QA_MODE ? 50 : 1);
      while (running && carry >= DT) {
        carry -= DT;
        match.step();
        const events = match.events;
        match.events = [];
        for (const e of events) react(e);
      }
      if (running) sound.score(match);
    }
    paint(Math.max(.001,delta));
    frame = requestAnimationFrame(loop);
  }
  function startGame(replay=false) {
    if (running) return;
    clearTimeout(inputTimer);
    const names = parseParticipants(), winnerCount = Number.parseInt(els.winnerCount.value,10);
    if (names.length < 2) { toast('참가자를 2명 이상 입력해주세요.'); els.participants.focus(); return; }
    if (winnerCount < 1 || winnerCount >= names.length) { toast('당첨자 수는 참가자 수보다 적어야 합니다.'); return; }
    sound.init();
    match = new Rps.Match(SeededDraw.labels(names),{winners:winnerCount},draw.start([names,winnerCount],replay));
    running = true; carry = 0; rows = 0; lastResult = '';
    storage.set('participants',els.participants.value); storage.set('winner-count',els.winnerCount.value);
    setControlsLocked(true);
    els.resultOverlay.classList.remove('show'); stopCelebration(); els.startBtn.textContent = replay ? '다시 보는 중…' : '경기 진행 중…';
    theatre.reset(); banner(''); hud();
    els.rankingList.scrollTop = 0;
    if (matchMedia('(max-width:760px)').matches) els.arena.scrollIntoView({block:'end'});
  }
  function standings() {
    const list = match.result, same = p => p.seat ? 's'+(match.winners > 1 && p !== match.champion ? 'x' : p.id) : 'o'+p.outRound, out = [];
    list.forEach((p,i) => {
      const group = list.filter(q => same(q) === same(p)), first = list.findIndex(q => same(q) === same(p));
      out.push({player:p, place:(group.length > 1 ? '공동 ' : '')+(first+1)+'등', detail:p.seat ? (p === match.champion && match.winners > 1 ? '마지막 자리' : 'R'+p.seatRound+' 당첨') : 'R'+p.outRound+' 탈락'});
      return i;
    });
    return out;
  }
  function finishGame() {
    running = false; setControlsLocked(false); els.startBtn.textContent = '🎮 다시 경기';
    const list = standings(), time = match.time.toFixed(1)+'s';
    lastResult = ['🏆 PLAYPICK 단체 가위바위보 결과',`참가 ${list.length}명 · 당첨 ${match.winners}명`,'',...list.map(({player,place,detail}) => `${place} ${player.label} (${detail})`),'',`라운드: ${match.round} · 경기 시간: ${time}`,`HASH ${draw.hash} · 버전 ${GAME_VERSION}`].join('\n');
    els.resultStats.textContent = `참가 ${list.length}명 · 당첨 ${match.winners}명 · ${match.round}라운드 · ${time} · HASH ${draw.hash}`;
    els.resultList.replaceChildren(...list.map(({player,place,detail}) => {
      const row = element('div','result-row '+(player.seat ? 'winner' : 'eliminated'));
      row.setAttribute('role','listitem');
      row.append(element('span','place',place),element('strong','',player.label),element('span','decision',detail));
      return row;
    }));
    hud();
    els.rankingList.scrollTop = 0;
    els.resultOverlay.classList.add('show');
    startCelebration();
    els.resultList.scrollTop = 0;
    els.resultCloseBtn.focus({ preventScroll:true });
  }
  function resetGame() {
    running = false;
    els.resultOverlay.classList.remove('show'); stopCelebration(); sound.rest(); setControlsLocked(false);
    els.startBtn.textContent = '🎮 아레나 입장';
    updatePreview(true);
  }
  async function copyResult() {
    if (!lastResult) { toast('완료된 경기 결과가 없습니다.'); return; }
    try { await navigator.clipboard.writeText(lastResult); }
    catch {
      const textarea = document.createElement('textarea'); textarea.value = lastResult;
      textarea.style.position = 'fixed'; textarea.style.opacity = '0'; document.body.appendChild(textarea);
      textarea.select(); document.execCommand('copy'); textarea.remove();
    }
    toast('경기 결과를 복사했습니다.');
  }
  function toast(message) {
    clearTimeout(toastTimer); els.toast.textContent = message; els.toast.classList.add('show');
    toastTimer = setTimeout(() => els.toast.classList.remove('show'),2200);
  }

  // ---------------------------------------------------------------- confetti over the result
  function resizeCelebrationCanvas() {
    const canvas = els.celebrationCanvas, dpr = Math.min(window.devicePixelRatio || 1,2);
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
    canvas.style.width = `${innerWidth}px`; canvas.style.height = `${innerHeight}px`;
    canvas.getContext('2d').setTransform(dpr,0,0,dpr,0,0);
  }
  function startCelebration() {
    stopCelebration();
    if (still) return;
    const canvas = els.celebrationCanvas, context = canvas.getContext('2d'), rng = Math.random;
    resizeCelebrationCanvas(); canvas.style.display = 'block';
    const particles = Array.from({ length:120 },(_,index) => ({
      x:innerWidth * (.18 + rng() * .64), y:innerHeight * (.3 + rng() * .13), vx:(rng() - .5) * (260 + rng() * 300), vy:-180 - rng() * 390, gravity:420 + rng() * 170,
      rotation:rng() * Math.PI, vr:(rng() - .5) * 9, size:4 + rng() * 8, color:Cast.COLORS[index % Cast.COLORS.length], life:2.8 + rng() * 2
    }));
    let lastTime = performance.now(), elapsed = 0;
    const step = now => {
      const dt = Math.min((now - lastTime) / 1000,.05); lastTime = now; elapsed += dt;
      context.clearRect(0,0,innerWidth,innerHeight);
      particles.forEach(p => {
        p.life -= dt; if (p.life <= 0) return;
        p.vy += p.gravity * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rotation += p.vr * dt;
        context.save(); context.globalAlpha = Math.min(1,p.life); context.translate(p.x,p.y); context.rotate(p.rotation); context.fillStyle = p.color;
        context.fillRect(-p.size,-p.size * .38,p.size * 2,p.size * .76); context.restore();
      });
      if (elapsed < 5.5) celebrationFrame = requestAnimationFrame(step); else stopCelebration();
    };
    celebrationFrame = requestAnimationFrame(step);
  }
  function stopCelebration() {
    if (celebrationFrame) cancelAnimationFrame(celebrationFrame);
    celebrationFrame = 0;
    els.celebrationCanvas.getContext('2d').clearRect(0,0,els.celebrationCanvas.width,els.celebrationCanvas.height);
    els.celebrationCanvas.style.display = 'none';
  }

  els.participants.addEventListener('input',() => {
    storage.set('participants',els.participants.value); clearTimeout(inputTimer);
    inputTimer = setTimeout(updatePreview,180);
  });
  els.winnerCount.addEventListener('input',() => { storage.set('winner-count',els.winnerCount.value); updatePreview(); });
  els.startBtn.addEventListener('click',() => startGame());
  els.resetBtn.addEventListener('click',resetGame);
  els.replayBtn.addEventListener('click',() => startGame(true));
  els.soundBtn.addEventListener('click',() => { sound.toggle(); storage.set('sound',sound.enabled); setSoundUi(); });
  els.helpBtn.addEventListener('click',() => els.helpDialog.showModal());
  els.helpCloseBtn.addEventListener('click',() => els.helpDialog.close());
  els.helpDialog.addEventListener('click',event => { if (event.target === els.helpDialog) els.helpDialog.close(); });
  els.resultCloseBtn.addEventListener('click',() => { els.resultOverlay.classList.remove('show'); stopCelebration(); });
  els.copyResultBtn.addEventListener('click',copyResult);
  els.resultCopyBtn.addEventListener('click',copyResult);
  window.addEventListener('resize',() => { if (els.celebrationCanvas.style.display === 'block') resizeCelebrationCanvas(); },{ passive:true });
  if (QA_MODE) {
    window.__GROUP_RPS_QA__ = {
      start:startGame, reset:resetGame,
      snapshot:() => ({
        running, phase:match.phase, kind:match.kind, round:match.round, hash:draw.hash, simulatedMs:Math.round(match.time*1000), beat:match.beat.name, alive:match.alive.length, margin:theatre.margin,
        winners:match.seated.map(p => ({ id:p.id,name:p.label,round:p.seatRound })),
        players:match.result.map(p => ({ id:p.id,name:p.label,place:p.place,seat:!!p.seat,round:p.outRound })),
        resultOpen:els.resultOverlay.classList.contains('show'), overflowX:document.documentElement.scrollWidth - document.documentElement.clientWidth
      })
    };
  }
  const savedParticipants = storage.get('participants',null), savedWinnerCount = storage.get('winner-count');
  if (savedParticipants !== null) els.participants.value = savedParticipants;
  if (savedWinnerCount) { els.winnerCount.max = '10'; els.winnerCount.value = savedWinnerCount; }
  setSoundUi();
  theatre.resize();
  updatePreview();
  new ResizeObserver(() => { theatre.resize(); paint(); }).observe(els.stage);
  last = performance.now();
  frame = requestAnimationFrame(loop);
})();
