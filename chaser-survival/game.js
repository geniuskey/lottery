(() => {
  'use strict';
  const VERSION = '3.0.0',
    MAX = 60;
  const els = Object.fromEntries(Array.from(document.querySelectorAll('[id]'), (node) => [node.id, node]));
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const { clamp } = Chase;
  const format = (t) => t.toFixed(3) + 's';
  let sound = true;
  function save() {
    try {
      localStorage.setItem(
        'chaserSurvival',
        JSON.stringify({
          participants: els.participants.value,
          winnerCount: els.winnerCount.value,
          startHP: els.startHP.value,
          sound,
        }),
      );
    } catch {}
  }
  function restore() {
    try {
      const data = JSON.parse(localStorage.getItem('chaserSurvival') || '{}');
      if (typeof data.participants === 'string') els.participants.value = data.participants;
      for (const key of ['winnerCount', 'startHP']) {
        if ([...els[key].options].some((o) => o.value === String(data[key]))) els[key].value = data[key];
      }
      sound = data.sound !== false;
    } catch {}
  }
  function parse(value = els.participants.value) {
    const names = [];
    for (const raw of value.split(/[\n,]/)) {
      if (names.length >= MAX) break;
      const token = raw.trim();
      if (!token) continue;
      const match = token.match(/^(.*?)(?:\*(\d+))?$/),
        base = (match?.[1] || '').trim();
      if (!base) continue;
      const requested = match?.[2] ? parseInt(match[2], 10) : 1,
        count = clamp(requested, 0, MAX - names.length);
      for (let i = 0; i < count && names.length < MAX; i++) names.push(base);
    }
    const totals = new Map(),
      seen = new Map();
    names.forEach((name) => totals.set(name, (totals.get(name) || 0) + 1));
    return names.map((name, id) => {
      const n = (seen.get(name) || 0) + 1;
      seen.set(name, n);
      return { id, name, label: totals.get(name) > 1 ? `${name} ${n}` : name };
    });
  }

  let game,
    players = [],
    phase,
    finishTime,
    goal,
    hp,
    lastResult,
    seed,
    hash,
    ready;
  let running = false,
    frame = 0,
    previous,
    carry,
    freeze,
    delay,
    clock,
    suspense,
    nonce = 0;
  let toastTimer, party, cheered;
  // Commentary: one line at a time. Bigger news may interrupt, the rest is dropped.
  let line = { level: 0, until: 0 },
    captionTimer;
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
    els.caption.classList.remove('in');
    els.talk.classList.remove('in');
    els.talk.textContent = '';
    line = { level: 0, until: 0 };
  }
  function setPhase(p) {
    phase = p;
    els.game.dataset.phase = p;
    els.mode.textContent = { LOCKED: 'READY', CHASE: 'LIVE', DUEL: 'LAST 2', SUSPENSE: 'K.O.', COMPLETE: 'FINAL' }[p] || p;
    els.livePill.textContent = els.mode.textContent;
  }
  function message(value) {
    clearTimeout(toastTimer);
    const box = els.result.open
      ? els.result.querySelector('div.sheet')
      : document.fullscreenElement || document.body;
    box.append(els.toast);
    els.toast.textContent = value;
    toastTimer = setTimeout(() => (els.toast.textContent = ''), 1800);
  }
  function lock(value) {
    running = value;
    for (const el of [els.participants, els.winnerCount, els.startHP, els.startBtn]) el.disabled = value;
    els.startBtn.lastElementChild.textContent = value ? '경기 진행 중' : game ? '다시 경기' : '경기 시작';
  }

  function ranking(build = false) {
    const list = game ? [...game.winners(), ...game.out.slice().reverse()] : players;
    if (build) {
      els.rankingList.replaceChildren();
      if (!list.length) els.rankingList.textContent = '참가자 이름을 입력해 주세요.';
      for (const p of list) {
        const row = document.createElement('div');
        row.className = 'row';
        row.innerHTML =
          '<span class="no"></span><canvas></canvas><span class="name"></span><span class="bar"><i></i></span><span class="hp"></span>';
        Sprites.portrait(row.children[1], p.id);
        row.children[2].textContent = (players.length > 10 ? '#' + (p.id + 1) + '  ' : '') + p.label;
        row.title = p.label;
        p.row = row;
      }
    }
    list.forEach((p, i) => {
      const row = p.row;
      if (els.rankingList.children[i] !== row)
        els.rankingList.insertBefore(row, els.rankingList.children[i] || null);
      row.children[0].textContent = i + 1;
      row.classList.toggle('out', !p.active);
      row.classList.toggle('target', !finishTime && p.active && p === game?.hunter.target);
      const bar = row.children[3].firstChild,
        status = row.lastChild;
      bar.style.width = (100 * p.hp) / hp + '%';
      status.style.color = bar.style.color =
        p.hp / hp > 0.5 ? '#54efbe' : p.hp / hp > 0.25 ? '#ffd95c' : '#ff768a';
      status.textContent = p.active ? p.hp : format(p.koTime);
      status.title = p.active ? '남은 HP ' + p.hp : 'KO ' + format(p.koTime);
    });
    els.alive.textContent = (game?.alive.length ?? players.length) + '/' + players.length;
    els.kos.textContent = game?.out.length || 0;
  }
  async function prepareSeed() {
    const version = ++nonce;
    const salt = crypto.getRandomValues(new Uint32Array(1))[0];
    const input = JSON.stringify([VERSION, salt, players.map((p) => p.label), goal, hp]);
    const data = new TextEncoder().encode(input);
    // Local non-secure previews may lack SubtleCrypto.
    const digest = crypto.subtle
      ? new DataView(await crypto.subtle.digest('SHA-256', data)).getUint32(0)
      : data.reduce((a, b) => Math.imul(a ^ b, 16777619), 2166136261) >>> 0;
    if (version !== nonce) return;
    seed = digest;
    hash = seed.toString(16).padStart(8, '0').toUpperCase();
    els.proof.textContent = 'HASH ' + hash;
  }

  function reset() {
    cancelAnimationFrame(frame);
    game = null;
    finishTime = 0;
    lastResult = '';
    previous = carry = freeze = delay = clock = suspense = 0;
    cheered = false;
    lock(false);
    els.toast.textContent = '';
    setPhase('READY');
    els.cue.textContent = '';
    hush();
    ChaseAudio.music('off');
    els.result.close();
    els.help.close();
    Arena.reset();
    hp = +els.startHP.value;
    els.rankingList.style.setProperty('--hp', hp);
    players = Chase.lineup(parse(), hp);
    goal = clamp(+els.winnerCount.value, 1, Math.max(1, players.length - 1));
    for (const o of els.winnerCount.options) o.disabled = +o.value >= players.length && +o.value > 1;
    els.winnerCount.value = goal;
    els.count.textContent = players.length + ' / ' + MAX;
    els.time.textContent = '0.000';
    els.callout.textContent = '술래의 펀치를 피하세요';
    ranking(true);
    ready = prepareSeed();
    frame = requestAnimationFrame(loop);
  }
  async function start(replay = false) {
    if (running) return;
    if (players.length < 2) return message('참가자를 2명 이상 입력해 주세요.');
    if (game && !replay) ready = prepareSeed();
    els.toast.textContent = '';
    lock(true);
    els.result.close();
    ChaseAudio.enable(sound);
    cancelAnimationFrame(frame);
    Arena.reset();
    previous = carry = freeze = suspense = finishTime = 0;
    cheered = false;
    hush();
    lastResult = '';
    setPhase('LOCKED');
    if (matchMedia('(max-width:800px), (max-height:540px) and (max-width:1024px)').matches)
      els.game.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'instant' : 'smooth' });
    const version = nonce;
    await ready;
    if (nonce !== version) return;
    game = Chase.match(players, goal, hp, seed);
    ranking(true);
    els.time.textContent = '0.000';
    els.cue.textContent = 'RUN!';
    els.callout.textContent = players.length + '명 출전 · 최종 생존자 ' + goal + '명';
    delay = 0.9;
    talk('술래가 깨어납니다! 모두 달아나세요!', 3, 'hot');
    ChaseAudio.cue();
    frame = requestAnimationFrame(loop);
  }
  // Everything that happens gets its sound, its picture and, if it matters, a line.
  function contact(e) {
    ChaseAudio.play(e);
    const { p, kind, type, rival } = e;
    const name = p.label,
      other = rival?.label,
      few = game.alive.length <= 12;
    if (['hit', 'ko', 'miss'].includes(kind)) {
      Arena.hit(e);
      if (!reduced.matches) {
        const crowd = game.alive.length > 14;
        freeze = Math.max(freeze, crowd ? 0.02 : kind === 'ko' ? (e.last ? 0.22 : 0.09) : e.heavy ? 0.06 : kind === 'hit' ? 0.035 : 0);
      }
    } else Arena.show(e, game);
    const blow = Chase.punches[type]?.name;
    if (kind === 'windup' && !game.duel) els.callout.textContent = blow + ' 준비 · 표적 ' + name;
    if (kind === 'charge') els.callout.textContent = '돌진 → ' + name;
    switch (kind) {
      case 'charge':
        if (few && Math.random() < 0.4) talk('술래가 ' + josa(name, '을/를') + ' 향해 돌진합니다!', 1);
        break;
      case 'turn':
        if (few) talk(pick(['술래의 눈이 ' + name + '에게 꽂혔습니다!', '표적이 바뀌었습니다! 이번에는 ' + name + '!']), 1);
        break;
      case 'breath':
        if (few) talk(pick(['술래의 콧김이 ' + name + '의 목덜미에 닿습니다!', name + ', 바로 뒤까지 따라잡혔습니다!']), 2, 'hot');
        break;
      case 'miss':
        if (game.duel) talk(josa(name, '이/가') + (type === 'hook' ? ' 되돌아오는 주먹도 피했습니다!!' : ' 주먹 밑으로 빠져나갑니다!!'), 7, 'cool');
        else if (few && e.slide) talk(pick([name + ', 주먹 밑으로 미끄러져 빠져나갔습니다!', '아슬아슬! ' + josa(name, '이/가') + ' 술래의 다리 사이로 빠져나갑니다!']), 3, 'cool');
        else if (few) talk(josa(name, '이/가') + ' 간발의 차이로 피했습니다!', 1, 'cool');
        break;
      case 'shove':
        if (few) talk(josa(name, '이/가') + ' ' + josa(other, '을/를') + ' 주먹 앞으로 밀어 넣습니다!', 4, 'hot');
        break;
      case 'evict':
        if (few) talk(josa(name, '이/가') + ' 숨어 있던 ' + josa(other, '을/를') + ' 쫓아냅니다!', 4, 'hot');
        break;
      case 'hide':
        if (few) talk(name + ', 상자 뒤에 숨었습니다. 쉿!', 2);
        break;
      case 'smash':
        if (few) talk('술래가 상자를 노려봅니다… ' + name + ', 들켰습니다!', 3, 'hot');
        break;
      case 'lost':
        if (few) talk(josa(name, '을/를') + ' 놓친 술래, ' + other + '에게 고개를 돌립니다!', 3, 'cool');
        break;
      case 'trip':
        talk(josa(name, '이/가') + ' 넘어졌습니다! 술래가 바로 뒤에 있습니다!', 4, 'hot');
        break;
      case 'taunt':
        if (few) talk(josa(name, '이/가') + ' 술래를 약 올립니다. 괜찮을까요?', 2, 'gold');
        break;
      case 'fake':
        talk('속임수입니다! 진짜 표적은 ' + other + '!', 4, 'hot');
        break;
      case 'heart':
        if (few) talk(rival ? josa(name, '이/가') + ' ' + josa(other, '을/를') + ' 밀치고 하트를 차지합니다!' : name + ', 하트를 주워 기운을 되찾았습니다!', 3, 'gold');
        break;
      case 'hang':
        talk(josa(name, '이/가') + ' 옥상 끝에 매달렸습니다!!', 6, 'hot');
        break;
      case 'stomping':
        talk(game.duel ? '술래가 글러브를 들어 올립니다. ' + name + '의 손가락 바로 위!' : '술래가 ' + name + '의 손을 노립니다!', 6, 'hot');
        break;
      case 'climb':
        if (few) talk(name + ', 다시 기어올라 왔습니다! 아직 안 끝났습니다!', 5, 'gas');
        break;
      case 'hold':
        talk(name + ', 옆으로 옮겨 잡으며 버팁니다!!', 6, 'gas');
        break;
      case 'vault':
        talk(josa(name, '이/가') + ' 술래의 머리 위로 뛰어넘었습니다!!', 8, 'gas');
        break;
      case 'hit':
        if (e.edge) break;
        if (few) talk(e.by ? name + ', ' + e.by.label + ' 대신 맞았습니다! 남은 HP ' + p.hp : name + ', ' + blow + '에 맞았습니다! 남은 HP ' + p.hp, 2, 'hot');
        break;
      case 'ko':
        if (few || e.place % 10 === 1)
          talk(
            game.duel
              ? type === 'stomp'
                ? josa(name, '이/가') + ' 손을 놓쳤습니다!!'
                : name + ', 밤하늘의 별이 됐습니다!!'
              : type === 'stomp'
                ? name + ', 옥상 아래로 떨어졌습니다. ' + e.place + '위!'
                : name + ', ' + (blow || '돌진') + ' KO! ' + e.place + '위로 탈락!',
            game.duel ? 9 : 5,
            'hot',
          );
        break;
      case 'rage':
        setPhase('RUSH');
        caption('술래 폭주!', '더 빨라지고, 주먹이 쉬지 않습니다', 'hot');
        talk('화가 머리끝까지 났습니다! 도망치세요!', 6, 'hot');
        break;
      case 'tired':
        setPhase('CHASE');
        talk('술래가 지쳤습니다. 숨을 돌릴 기회!', 4, 'cool');
        break;
      case 'dark':
        caption('정전', '술래가 어디 있는지 아무도 모릅니다', 'dark', 2300);
        talk('불이 꺼졌습니다… 발소리만 들립니다', 7, 'cool');
        break;
      case 'bump':
        talk('으악! ' + josa(name, '과/와') + ' ' + josa(other, '이/가') + ' 어둠 속에서 부딪혔습니다', 7);
        break;
      case 'lights':
        talk(name + ', 뒤를 보세요!!', 8, 'hot');
        break;
      case 'fence':
        caption('옥상이 좁아집니다', '전기 울타리가 다가옵니다', 'hot', 1500);
        talk('이제 도망칠 곳이 줄어듭니다!', 4, 'hot');
        break;
      case 'supply':
        if (few) talk('새 상자가 떨어집니다! 숨을 곳이 생겼습니다', 1);
        break;
      case 'duel':
        setPhase('DUEL');
        els.callout.textContent = '마지막 자리 · ' + name + ' 대 ' + other;
        caption(name + ' vs ' + other, e.safe ? '생존 확정 ' + e.safe + '명, 남은 자리는 하나' : '둘 중 한 명만 살아남습니다', 'gold', 1700);
        talk(josa(name, '과/와') + ' ' + other + ', 마지막 두 사람입니다', 9);
        break;
      case 'stare':
        line.until = 0;
        talk('술래가 두 사람을 번갈아 봅니다…', 8);
        break;
      case 'chosen':
        talk(name + '!! 주먹이 천천히 올라갑니다…', 9, 'hot');
        break;
      case 'spin':
        line.until = 0;
        talk('그대로 돌아서 ' + name + '에게!!', 8, 'hot');
        break;
      case 'double':
        line.until = 0;
        talk('둘 다 피했습니다!! 믿을 수 없습니다!', 9, 'gold');
        break;
      case 'meet':
        caption('마지막 주먹', '밀리는 쪽이 맞습니다', 'hot', 1250);
        break;
      case 'brawl':
        line.until = 0;
        els.caption.classList.remove('in');
        talk(josa(name, '과/와') + ' ' + josa(other, '이/가') + ' 서로를 밀어붙입니다!', 9);
        break;
      case 'sway':
        line.until = 0;
        talk(e.turn ? josa(name, '이/가') + ' 다시 밀어냅니다! 뒤집혔습니다!' : josa(name, '이/가') + ' 조금씩 밀고 있습니다!', 9, 'gold');
        break;
      case 'lastcall':
        line.until = 0;
        talk('주먹이 옵니다…!', 9, 'hot');
        break;
    }
  }
  function score() {
    const h = game.hunter,
      duel = game.duel;
    if (finishTime) return ChaseAudio.music(cheered ? 'win' : 'off');
    if (game.dark) return ChaseAudio.music('dark');
    if (duel?.phase === 'brawl') return ChaseAudio.music(h.attack.age < h.attack.load ? 'brawl' : 'off', h.attack.age / h.attack.load);
    if (duel) return ChaseAudio.music('duel', h.attack ? Math.min(1, h.attack.age / h.attack.load) : 0.2);
    if (h.rage || h.roar) return ChaseAudio.music('rage', 0.4);
    ChaseAudio.music('chase', game.time / 34);
  }
  function draw(dt) {
    if (game && !reduced.matches) {
      for (const { fall } of game.airborne) {
        if (fall.impact && !fall.impact.played) {
          ChaseAudio.rebound(fall.impact, fall.hits);
          fall.impact.played = true;
        }
      }
    }
    Arena.draw(game?.players || players, game, game ? game.time + suspense : clock / 1000, dt, !!finishTime);
  }
  function loop(now) {
    const dt = previous ? clamp((now - previous) / 1000, 0, 0.1) : 0;
    previous = now;
    if (!running) {
      if (!clock || now - clock >= 48) {
        clock = now;
        draw(dt);
      }
    } else if (delay > 0) {
      delay -= dt;
      draw(dt);
    } else if (freeze > 0) {
      freeze -= dt;
      score();
    } else if (finishTime) {
      suspense += dt;
      carry += dt * (suspense < 0.35 ? 0.45 : 1);
      score();
      while (carry >= Chase.dt) {
        carry -= Chase.dt;
        game.stepFalls();
      }
      if (!cheered && suspense >= 1.05) {
        // The survivor has the roof for a moment before the result opens.
        cheered = true;
        const best = game.winners();
        Arena.show({ kind: 'win', p: best[0] }, game);
        ChaseAudio.play({ kind: 'win', p: best[0] });
        line.until = 0;
        const last = game.duel ? [game.duel.a, game.duel.b].find((p) => p.active) : best[0];
        const others = best.length - 1;
        talk(others ? josa(last.label, '이/가') + ' 마지막 자리를 지켰습니다! 생존자 ' + best.length + '명!' : josa(last.label, '이/가') + ' 끝까지 살아남았습니다!!', 10, 'gold');
      }
      draw(dt);
      if (suspense >= 3.1) return finish();
    } else {
      if (phase === 'LOCKED') {
        setPhase('CHASE');
        els.cue.textContent = '';
      }
      carry += dt;
      let dirty = false;
      // Slow motion stretches a step; which steps are stretched is up to the match.
      while (carry >= Chase.dt / game.tempo) {
        carry -= Chase.dt / game.tempo;
        const events = game.step();
        for (const e of events) contact(e);
        if (events.length || game.tick % 12 === 0) dirty = true;
        if (game.alive.length <= goal) {
          finishTime = game.time;
          carry = 0;
          setPhase('SUSPENSE');
          els.callout.textContent = '승부가 났습니다!';
          els.caption.classList.remove('in');
          score();
          break;
        }
        if (freeze > 0) break;
      }
      if (dirty) ranking();
      if (!finishTime) score();
      els.time.textContent = game.time.toFixed(3);
      draw(dt);
    }
    frame = requestAnimationFrame(loop);
  }
  function finish() {
    lock(false);
    setPhase('COMPLETE');
    hush();
    ChaseAudio.music('off');
    const best = game.winners();
    els.callout.textContent = '최종 생존 · ' + best.map((p) => p.label).join(', ');
    lastResult = [
      '👹 PLAYPICK 술래로부터 살아남기',
      '🏆 생존자',
      ...best.map((p, i) => i + 1 + '위. ' + p.label + ' · HP ' + p.hp + ' · 회피 ' + p.dodges + '회 · 밀치기 ' + p.shoves + '회'),
      '탈락자',
      ...game.out
        .slice()
        .reverse()
        .map((p) => p.rank + '위. ' + p.label + (p.fall?.drop ? ' · 추락 ' : ' · KO ') + format(p.koTime)),
      format(finishTime) + ' · 시작 HP ' + hp + ' · HASH ' + hash + ' · v' + VERSION,
    ].join('\n');
    els.resultTitle.textContent = best.length > 1 ? 'SURVIVORS' : 'SURVIVOR';
    els.podium.replaceChildren();
    best.forEach((p, i) => {
      const row = document.createElement('div');
      row.className = 'winner';
      row.innerHTML = '<canvas></canvas><span class="name"></span><span class="hp"></span>';
      Sprites.portrait(row.children[0], p.id);
      row.children[1].textContent = i + 1 + '위 ' + p.label;
      row.lastChild.textContent = 'HP ' + p.hp + ' · 회피 ' + p.dodges + '회 · 밀치기 ' + p.shoves + '회';
      els.podium.append(row);
    });
    els.resultTime.textContent = format(finishTime);
    els.resultKOs.textContent = game.out.length;
    els.resultMode.textContent = hp;
    els.help.close();
    els.result.showModal();
    els.result.querySelector('.sheet').scrollTop = 0;
    els.resultClose.focus({ preventScroll: true });
    if (!reduced.matches) celebrate();
  }
  function celebrate() {
    const c = els.celebration,
      ctx = c.getContext('2d');
    c.width = innerWidth;
    c.height = innerHeight;
    const pieces = Array.from({ length: 125 }, (_, i) => ({
      x: Math.random() * c.width,
      y: -Math.random() * c.height,
      speed: 130 + Math.random() * 145,
      color: Sprites.get(i % 6).kit[3],
    }));
    const start = performance.now();
    function draw(t) {
      const time = (t - start) * 0.001;
      ctx.clearRect(0, 0, c.width, c.height);
      pieces.forEach(({ x, y, speed, color }, i) => {
        ctx.fillStyle = color;
        ctx.fillRect(x + Math.sin(i + time * 3) * 30, y + time * speed, 9, 6 * Math.sin(i + time * 8));
      });
      if (els.result.open && time < (2 * c.height) / 130) party = requestAnimationFrame(draw);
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
    Arena.resize();
    draw(0);
  }
  restore();
  Sprites.portrait(els.mask, -1);
  soundIcon();
  for (const el of [els.participants, els.winnerCount, els.startHP])
    el.oninput = () => {
      reset();
      save();
    };
  els.startBtn.onclick = () => start();
  els.resetBtn.onclick = reset;
  els.replay.onclick = () => start(true);
  els.resultCopy.onclick = els.copyResultBtn.onclick = copy;
  els.resultClose.onclick = () => els.result.close();
  els.result.onclose = () => {
    cancelAnimationFrame(party);
    els.toast.textContent = '';
  };
  els.helpBtn.onclick = () => els.help.showModal();
  els.helpClose.onclick = () => els.help.close();
  for (const dialog of [els.result, els.help])
    dialog.onclick = (e) => {
      if (e.target === dialog) dialog.close();
    };
  els.soundToggle.onclick = () => {
    sound = !sound;
    save();
    soundIcon();
    ChaseAudio.enable(sound);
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
