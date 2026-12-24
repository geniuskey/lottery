(() => {
  'use strict';
  const MAX = 60,
    step = 1 / 60;
  const els = Object.fromEntries([...document.querySelectorAll('[id]')].map((el) => [el.id, el]));
  const qa = new URLSearchParams(location.search).has('qa');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const seed = new SeededDraw('devil-v4');
  const format = (time) => time.toFixed(3) + 's';
  let battle,
    settings,
    sound = true,
    running = false,
    finished = false,
    lastResult = '';
  let focus = 0;
  let frame, previous, carry, clock, delay, party, toastTimer, freeze, cheered, angry;
  const play = (type) => {
    if (sound && !qa) DevilSound.play(type, battle.boss.attack);
  };
  function restore() {
    try {
      const data = JSON.parse(localStorage.getItem('devilSurvival') || '{}');
      if (typeof data.participants === 'string') els.participants.value = data.participants;
      for (const key of ['winnerCount', 'startHP']) {
        if ([...els[key].options].some((o) => o.value === String(data[key]))) els[key].value = data[key];
      }
      sound = localStorage.getItem('devilSound') !== 'off';
    } catch {}
  }
  function save() {
    try {
      localStorage.setItem(
        'devilSurvival',
        JSON.stringify({
          participants: els.participants.value,
          winnerCount: els.winnerCount.value,
          startHP: els.startHP.value,
        }),
      );
      localStorage.setItem('devilSound', sound ? 'on' : 'off');
    } catch {}
  }
  function parse() {
    const names = [];
    for (const token of els.participants.value.split(/[,\n]/)) {
      const [, raw, qty] = token.trim().match(/^(.*?)(?:\*(\d+))?$/s);
      const name = raw.trim();
      if (!name) continue;
      const count = Math.max(1, Number(qty ?? 1));
      if (names.length + count > MAX) return null;
      for (let i = 0; i < count; i++) names.push(name);
    }
    return SeededDraw.labels(names);
  }
  function message(value) {
    clearTimeout(toastTimer);
    const box = els.winnerOverlay.open
      ? els.winnerOverlay.querySelector('.sheet')
      : document.fullscreenElement || document.body;
    box.append(els.toast);
    els.toast.textContent = value;
    toastTimer = setTimeout(() => (els.toast.textContent = ''), 2000);
  }
  // Commentary: one line at a time. Bigger news may interrupt, the rest is dropped.
  let line = { level: 0, until: 0 },
    captionTimer,
    talkTimer;
  function josa(word, pair) {
    const [closed, open] = pair.split('/'),
      ch = [...word.trim()].at(-1) || '',
      code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return word + ((code - 0xac00) % 28 ? closed : open);
    if (/\d/.test(ch)) return word + ('013678'.includes(ch) ? closed : open);
    if (/[a-z]/i.test(ch)) return word + (/[lmnr]/i.test(ch) ? closed : open);
    return word + closed + '(' + open + ')';
  }
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  function talk(text, level = 1, tone = '') {
    const now = performance.now();
    if (now < line.until && level <= line.level) return;
    line = { level, until: now + Math.min(2300, 900 + text.length * 34) };
    els.talk.textContent = text;
    els.talk.dataset.tone = tone;
    els.talk.classList.remove('in');
    void els.talk.offsetWidth;
    els.talk.classList.add('in');
    clearTimeout(talkTimer);
    talkTimer = setTimeout(() => els.talk.classList.remove('in'), 2800);
  }
  function caption(title, sub = '', tone = '', ms = 1500) {
    clearTimeout(captionTimer);
    els.captionTitle.textContent = title;
    els.captionSub.textContent = sub;
    els.caption.dataset.tone = tone;
    els.caption.classList.remove('in');
    void els.caption.offsetWidth;
    els.caption.classList.add('in');
    captionTimer = setTimeout(() => els.caption.classList.remove('in'), ms);
  }
  function hush() {
    clearTimeout(captionTimer);
    clearTimeout(talkTimer);
    els.caption.classList.remove('in');
    els.talk.classList.remove('in');
    els.talk.textContent = '';
    line = { level: 0, until: 0 };
  }
  function status(phase, text) {
    els.mode.textContent = els.livePill.textContent = els.game.dataset.phase = phase;
    els.callout.textContent = text;
  }
  function lock(value) {
    running = value;
    for (const el of [els.startBtn, els.participants, els.startHP, els.winnerCount]) el.disabled = value;
    els.stageStart.hidden = value;
    els.stageStart.textContent = els.startBtn.lastElementChild.textContent = value
      ? '경기 진행 중'
      : finished
        ? '새 경기 시작'
        : '지옥문 열기';
  }
  function leaders() {
    return battle.leaders();
  }
  function ranking(build = false) {
    const list = [...leaders(), ...battle.out.slice().reverse()];
    if (build) {
      els.rankingList.replaceChildren();
      if (!list.length) els.rankingList.textContent = '참가자 2~60명을 입력해 주세요.';
      for (const p of list) {
        const row = document.createElement('button');
        row.className = 'row';
        row.onclick = () => {
          focus = focus === p.ticket ? 0 : p.ticket;
          ranking();
          draw(0);
        };
        row.innerHTML =
          '<span class="no"></span><canvas></canvas><span class="name"></span><span class="bar"><i></i></span><span class="hp"></span>';
        DevilSprites.portrait(row.children[1], p.ticket - 1);
        row.children[2].textContent = (list.length > 8 ? '#' + p.ticket + '  ' : '') + p.name;
        row.title = p.name + ' · 경기장에서 강조 표시';
        p.row = row;
        els.rankingList.append(row);
      }
    }
    const d = battle.boss;
    list.forEach((p, i) => {
      const row = p.row;
      if (els.rankingList.children[i] !== row) els.rankingList.insertBefore(row, els.rankingList.children[i]);
      row.firstChild.textContent = i + 1;
      row.classList.toggle('out', !p.alive);
      row.disabled = !p.alive;
      row.setAttribute('aria-pressed', String(focus === p.ticket && p.alive));
      row.classList.toggle(
        'target',
        !finished && d.state === 'AIMING' && d.attack === 'dash' && p === d.target,
      );
      const bar = row.children[3].firstChild,
        hp = row.lastChild;
      bar.style.width = (100 * p.hp) / p.maxHp + '%';
      hp.style.color = bar.style.color = p.hp / p.maxHp > 0.5 ? '#55ffc3' : p.hp > 1 ? '#ffcd47' : '#ff7b87';
      hp.textContent = p.alive ? p.hp : format(p.outAt);
      hp.title = p.alive ? '남은 HP ' + p.hp : '탈락 ' + format(p.outAt);
    });
    els.alive.textContent = list.length - battle.out.length + '/' + list.length;
    els.kos.textContent = battle.out.length;
  }
  function setup(start = false, replay = false) {
    cancelAnimationFrame(frame);
    els.winnerOverlay.close();
    els.help.close();
    els.warning.classList.remove('visible');
    els.toast.textContent = '';
    hush();
    DevilSound.music('off');
    cheered = angry = false;
    previous = null;
    clock = carry = delay = freeze = 0;
    finished = false;
    lastResult = '';
    const [names, hp, goal] = settings;
    battle = new DevilBattle(names, hp, goal, start ? seed.start(settings, replay) : seed.stream());
    els.proof.textContent = 'HASH ' + seed.hash;
    els.time.textContent = '0.000';
    els.rankingList.style.setProperty('--hp', hp);
    lock(start);
    ranking(true);
    DevilArena.reset();
    draw(0);
    frame = requestAnimationFrame(loop);
  }
  function reset(fresh = true) {
    const parsed = parse(),
      names = parsed || [];
    focus = 0;
    const limit = Math.max(1, names.length - 1);
    for (const option of els.winnerCount.options) option.disabled = +option.value > limit;
    const goal = Math.min(limit, +els.winnerCount.value || 1);
    els.winnerCount.value = goal;
    els.count.textContent = parsed ? names.length + ' / ' + MAX : '60명 초과';
    settings = [names, +els.startHP.value, goal];
    seed.prepare(settings, fresh);
    setup();
    status('READY', names.length < 2 ? '참가자 2~60명을 입력해 주세요.' : '끝까지 살아남으세요!');
  }
  function start(replay = false) {
    if (running) return;
    if (settings[0].length < 2) return message('참가자를 2~60명 입력해 주세요.');
    setup(true, replay);
    status('LIVE', '지옥문이 열렸습니다! · 최종 생존자 ' + battle.goal + '명');
    if (sound && !qa) DevilSound.enable(true);
    play('start');
    talk('악마가 눈을 떴습니다. 지팡이를 드세요!', 3, 'hot');
    if (innerWidth <= 800 && !document.fullscreenElement && !els.game.classList.contains('expanded'))
      els.game.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'instant' : 'smooth' });
  }
  function announce() {
    const d = battle.boss;
    const title = {
      dash: (d.rebound ? '연속 돌진' : '돌진') + ' · ' + d.target.name,
      fire: '운석 낙하',
      wave: d.final ? '최후의 충격파' : '충격파',
      bolts: '벼락 감옥',
    }[d.attack];
    const hint = {
      dash: '붉은 경로를 벗어나세요!',
      fire: '운석이 떨어질 원을 피하세요!',
      wave: d.final ? '충격파를 피할 수 없습니다.' : '파동이 닿기 직전에 점프!',
      bolts: '번개 사이의 틈으로!',
    }[d.attack];
    status(d.final ? 'FINAL' : battle.rage ? 'RAGE' : battle.phase > 1 ? 'FEVER' : 'LIVE', hint);
    if (battle.rage && !angry && battle.players[0].maxHp > 1) {
      angry = true;
      talk('악마가 분노했습니다! 이제 한 번 맞으면 HP가 여러 칸 깎입니다!', 6, 'hot');
    }
    els.warning.querySelector('span').textContent = title;
    els.warning.style.setProperty('--accent', DevilArena.accents[d.attack]);
  }
  const blows = {
    dash: '돌진에 치였습니다',
    fire: '운석을 맞았습니다',
    bolts: '벼락을 맞았습니다',
    wave: '충격파에 휩쓸렸습니다',
    lava: '용암에 빠졌습니다',
    curse: '저주가 터졌습니다',
    hellfire: '지옥불에 휩싸였습니다',
  };
  // Every event gets its sound, its picture and, if it matters, a line.
  function report(e) {
    const { p, rival } = e;
    const name = p?.name,
      other = rival?.name,
      few = battle.left <= 12;
    switch (e.type) {
      case 'hit':
        if (battle.duel) break;
        if (!p.alive) {
          els.callout.textContent = name + ' 탈락 · ' + battle.left + '명 생존';
          if (few || e.place % 10 === 1) talk(name + ', ' + (blows[e.cause] || '쓰러졌습니다') + '. ' + e.place + '위로 탈락!', 5, 'hot');
        } else if (few && e.cause === 'lava') talk(name + ', 엉덩이에 불이 붙었습니다! 남은 HP ' + p.hp, 3, 'hot');
        else if (few && p.hp === 1)
          talk(name + ', ' + blows[e.cause] + (e.amount ? '! 이제 HP 1!' : '! 그래도 간신히 버팁니다!'), 2, 'hot');
        break;
      case 'shield':
        if (few) talk(pick([josa(name, '이/가') + ' 방패 마법으로 막아 냈습니다!', '방패가 깨졌지만 ' + josa(name, '은/는') + ' 무사합니다!']), 3, 'cool');
        break;
      case 'blink':
        if (few && Math.random() < 0.6) talk(name + ', 순간 이동으로 빠져나갔습니다!', 1, 'cool');
        break;
      case 'swap':
        if (few) talk(josa(name, '이/가') + ' ' + josa(other, '과/와') + ' 자리를 바꿔치기합니다! ' + other + ', 위험합니다!', 4, 'gold');
        break;
      case 'stun':
        talk('악마가 벽에 머리를 박았습니다! 지금입니다!', 5, 'gas');
        break;
      case 'heal':
        talk(josa(name, '이/가') + ' 악마의 영혼을 빼앗아 되살아납니다! HP ' + p.hp, 6, 'gas');
        break;
      case 'crumble':
        caption('바닥이 무너진다', e.phase > 2 ? '안쪽으로 들어가세요!' : '금이 간 바닥에서 벗어나세요!', 'hot', 1600);
        talk(e.phase > 2 ? '가장자리가 모두 용암으로 변합니다!' : '성이 흔들립니다! 발밑을 조심하세요!', 6, 'hot');
        status('FEVER', '금이 간 바닥에서 벗어나세요!');
        break;
      case 'curse':
        caption('저주 떠넘기기', '해골을 가진 사람은 곧 폭발합니다', 'dark', 1700);
        talk(e.count > 1 ? '저주받은 해골 ' + e.count + '개가 나타났습니다! 닿으면 옮겨 갑니다!' : josa(name, '이/가') + ' 저주받은 해골을 떠안았습니다!', 7, 'hot');
        status('CURSE', '해골을 다른 사람에게 떠넘기세요!');
        break;
      case 'pass':
        if (few) talk(e.left < 70 ? josa(name, '이/가') + ' 막판에 ' + other + '에게 떠넘겼습니다!!' : pick([josa(name, '이/가') + ' ' + other + '에게 해골을 떠넘깁니다!', '이제 해골은 ' + other + '의 것입니다!']), e.left < 70 ? 8 : 5, 'gold');
        break;
      case 'boom':
        if (few || battle.skulls.length < 2) talk('펑!! ' + josa(name, '이/가') + ' 해골과 함께 터졌습니다!', 7, 'hot');
        break;
      case 'hellfire':
        caption('지옥불', '빛나는 원 안으로 들어가세요!', 'hot', 1700);
        talk('안전한 곳은 저 원뿐입니다. 모두 들어가기에는 좁습니다!', 7, 'hot');
        status('INFERNO', '빛나는 원 안에서 버티세요!');
        break;
      case 'gust':
        if (few) talk(josa(name, '이/가') + ' 바람 마법으로 ' + josa(other, '을/를') + ' 밀어냅니다!', e.left < 60 ? 6 : 3, 'gold');
        break;
      case 'duel':
        status('DUEL', '마지막 자리 · ' + name + ' 대 ' + other);
        caption(name + ' vs ' + other, e.safe ? '생존 확정 ' + e.safe + '명, 남은 자리는 하나' : '둘 중 한 명만 살아남습니다', 'gold', 1800);
        talk('성이 통째로 가라앉습니다! 남은 것은 기둥 두 개뿐!', 9, 'hot');
        break;
      case 'rise':
        line.until = 0;
        talk('용암 속에서 악마의 마지막 모습이 솟아오릅니다!!', 9, 'hot');
        break;
      case 'ready':
        line.until = 0;
        talk('"살려 보내는 것은 한 명뿐이다…" 두 마법사가 마주 섭니다', 9);
        break;
      case 'beam':
        line.until = 0;
        talk(josa(name, '과/와') + ' ' + other + ', 마법과 마법이 부딪칩니다!!', 9, 'gold');
        break;
      case 'lead':
        talk(e.turn ? '뒤집혔습니다!! ' + josa(name, '이/가') + ' 밀어붙입니다!' : josa(name, '이/가') + ' 조금씩 밀고 있습니다!', 9, 'gold');
        if (e.turn) line.until = performance.now() + 1300;
        break;
      case 'surge':
        line.until = 0;
        talk('벼랑 끝의 ' + name + ', 마지막 힘을 짜냅니다!!', 9, 'gas');
        break;
      case 'meddle':
        line.until = 0;
        talk('악마가 ' + name + '에게 불덩이를 뱉습니다! 균형이 흔들립니다!', 9, 'hot');
        break;
      case 'overload':
        line.until = 0;
        talk('마법이 너무 커졌습니다… 터집니다!!', 9, 'hot');
        break;
      case 'burst':
        line.until = 0;
        talk('아무것도 보이지 않습니다. 누가 남았습니까…?', 10);
        break;
      case 'blast':
        if (e.hidden) break;
        line.until = 0;
        talk(josa(name, '이/가') + ' 용암으로 날아갔습니다!!', 10, 'hot');
        break;
    }
  }
  function score() {
    const d = battle.boss,
      duel = battle.duel;
    if (!sound || qa) return;
    if (finished) return DevilSound.music(cheered ? 'win' : 'off');
    if (duel) {
      if (duel.phase === 'beam') return DevilSound.music('beam', duel.t / duel.limit);
      return DevilSound.music(duel.phase === 'smoke' ? 'off' : 'ready');
    }
    const u = d.charge ? 1 - d.stateTimer / d.charge : 0;
    if (d.state === 'CURSE') return DevilSound.music('curse', u);
    if (d.state === 'HELLFIRE') return DevilSound.music('hellfire', u);
    DevilSound.music('battle', battle.time / 30);
  }
  function update() {
    let dirty = false,
      hit = '';
    for (const e of battle.step()) {
      if (e.type === 'aim') announce();
      if (!['beep', 'fall', 'land'].includes(e.type)) dirty = true;
      DevilArena.contact(e, battle);
      report(e);
      if (e.type === 'hit') {
        if (!reduced.matches) freeze = Math.max(freeze, battle.left > 14 ? 0.012 : e.p.alive ? 0.022 : 0.059);
        if (!e.p.alive) hit = 'ko';
        else if (!hit) hit = 'hit';
      } else play(e.type);
    }
    if (hit) play(hit);
    if (battle.done) {
      finished = true;
      battle.after = 0;
      delay = qa ? 0.1 : 3.2;
      els.caption.classList.remove('in');
      status(
        'FINAL',
        '최후의 생존자 · ' +
          leaders()
            .map((p) => p.name)
            .join(', '),
      );
    }
    if (dirty) ranking();
  }
  function draw(dt) {
    DevilArena.draw(battle, !running && !finished, finished, clock, dt, focus);
  }
  function loop(now) {
    const dt = previous === null ? 0 : Math.min(0.1, (now - previous) / 1000);
    if (!running && previous !== null && dt < 0.033) {
      frame = requestAnimationFrame(loop);
      return;
    }
    previous = now;
    clock += dt;
    if (running && !finished) {
      carry += dt * (qa ? 30 : 1);
      // Slow motion stretches a step; which steps are stretched is up to the battle.
      while (carry >= step / battle.tempo && !finished) {
        carry -= step / battle.tempo;
        if (freeze > 0) freeze -= step;
        else update();
      }
      score();
      const d = battle.boss;
      els.warning.classList.toggle('visible', !finished && !battle.duel && ['AIMING', 'DASHING', 'WAVE'].includes(d.state));
      els.warning.querySelector('i').style.transform =
        'scaleX(' + (d.state === 'AIMING' ? 1 - d.stateTimer / d.charge : 1) + ')';
      els.time.textContent = battle.time.toFixed(3);
    } else if (finished) {
      delay -= dt;
      battle.after += dt;
      score();
      if (!cheered && battle.after > 1) {
        // The survivor owns the hall for a moment before the result opens.
        cheered = true;
        const last = battle.duel.winner,
          rest = battle.alive.length - 1;
        DevilArena.contact({ type: 'win' }, battle);
        play('win');
        line.until = 0;
        talk(rest ? josa(last.name, '이/가') + ' 마지막 자리를 지켰습니다! 생존자 ' + (rest + 1) + '명!' : josa(last.name, '이/가') + ' 악마의 성에서 살아남았습니다!!', 11, 'gold');
      }
      if (delay <= 0) {
        finish();
        return;
      }
    }
    draw(dt);
    if (running || !reduced.matches) frame = requestAnimationFrame(loop);
  }
  function finish() {
    lock(false);
    hush();
    DevilSound.music('off');
    const best = leaders();
    lastResult = [
      '😈 악마로부터 살아남기',
      '🏆 생존자',
      ...best.map((p) => p.name + ' · HP ' + p.hp + ' · 방패 ' + p.blocks + '회 · 떠넘기기 ' + (p.swaps + p.passes) + '회'),
      '탈락자',
      ...battle.out
        .slice()
        .reverse()
        .map((p, i) => best.length + i + 1 + '위 ' + p.name + ' · ' + format(p.outAt)),
      format(battle.time) + ' · 시작 HP ' + settings[1] + ' · HASH ' + seed.hash,
    ].join('\n');
    els.resultTitle.textContent = best.length > 1 ? 'SURVIVORS' : 'SURVIVOR';
    els.podium.replaceChildren();
    for (const p of best) {
      const row = document.createElement('div');
      row.className = 'winner';
      row.innerHTML = '<canvas></canvas><span class="name"></span><span class="hp"></span>';
      DevilSprites.portrait(row.firstChild, p.ticket - 1);
      row.children[1].textContent = p.name;
      row.lastChild.textContent = 'HP ' + p.hp + ' · 떠넘기기 ' + (p.swaps + p.passes) + '회';
      els.podium.append(row);
    }
    els.resultTime.textContent = format(battle.time);
    els.resultKOs.textContent = battle.out.length;
    els.resultMode.textContent = settings[1];
    els.help.close();
    els.winnerOverlay.classList.add('show');
    els.winnerOverlay.showModal();
    els.winnerOverlay.querySelector('.sheet').scrollTop = 0;
    els.confirm.focus({ preventScroll: true });
    if (!reduced.matches) celebrate();
  }
  function celebrate() {
    const c = els.celebCanvas,
      ctx = c.getContext('2d');
    c.width = innerWidth;
    c.height = innerHeight;
    const pieces = Array.from({ length: 125 }, (_, i) => ({
      x: Math.random() * c.width,
      y: -Math.random() * c.height,
      speed: 130 + Math.random() * 145,
      color: DevilSprites.palettes[i % 6][3],
    }));
    const start = performance.now();
    function draw(t) {
      const time = (t - start) * 0.001;
      ctx.clearRect(0, 0, c.width, c.height);
      pieces.forEach(({ x, y, speed, color }, i) => {
        ctx.fillStyle = color;
        ctx.fillRect(x + Math.sin(i + time * 3) * 30, y + time * speed, 9, 6 * Math.sin(i + time * 8));
      });
      if (els.winnerOverlay.open && time < (2 * c.height) / 130) party = requestAnimationFrame(draw);
    }
    party = requestAnimationFrame(draw);
  }
  async function copy() {
    if (!lastResult) {
      message('완료된 결과가 없습니다.');
      return;
    }
    try {
      await navigator.clipboard.writeText(lastResult);
      message('전체 결과를 복사했습니다.');
    } catch {
      message('클립보드 복사 권한을 확인해 주세요.');
    }
  }
  function soundIcon() {
    els.soundToggle.querySelector('use').setAttribute('href', sound ? '#speaker' : '#mute');
    els.soundToggle.setAttribute('aria-pressed', String(sound));
    els.soundToggle.ariaLabel = els.soundToggle.title = sound ? '소리 끄기' : '소리 켜기';
  }

  function resize() {
    DevilArena.resize();
    draw(0);
  }
  if (qa)
    window.__DEVIL_QA__ = {
      snapshot: () => ({
        time: battle.time,
        alive: leaders().map((p) => [p.name, p.hp]),
        out: battle.out.map((p) => [p.name, p.outAt]),
        hash: seed.hash,
        running,
      }),
    };
  restore();
  DevilSprites.portrait(els.mask, -1);
  soundIcon();
  for (const el of [els.participants, els.winnerCount, els.startHP])
    el.oninput = () => {
      reset(false);
      save();
    };
  els.stageStart.onclick = els.startBtn.onclick = () => start();
  els.resetBtn.onclick = () => reset();
  els.replay.onclick = () => start(true);
  els.resultCopy.onclick = els.copyResultBtn.onclick = copy;
  els.confirm.onclick = () => els.winnerOverlay.close();
  els.winnerOverlay.onclose = () => {
    els.winnerOverlay.classList.remove('show');
    cancelAnimationFrame(party);
    els.toast.textContent = '';
  };
  els.helpBtn.onclick = () => els.help.showModal();
  els.helpClose.onclick = () => els.help.close();
  for (const dialog of [els.winnerOverlay, els.help])
    dialog.onclick = (e) => {
      if (e.target === dialog) dialog.close();
    };
  els.soundToggle.onclick = () => {
    sound = !sound;
    save();
    soundIcon();
    DevilSound.enable(sound);
  };
  els.fullscreen.onclick = async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    if (document.fullscreenEnabled) {
      try {
        await els.game.requestFullscreen();
        return;
      } catch {}
    }
    els.game.classList.toggle('expanded');
  };
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') els.game.classList.remove('expanded');
  });
  new ResizeObserver(resize).observe(els.stage);
  reset();
  resize();
})();
