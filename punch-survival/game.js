(() => {
  'use strict';
  const VERSION = '3.0.0',
    MAX = 36,
    NAME_MAX = 30,
    PREFIX = 'playpick-punch-survival-',
    MODES = Boxing.modes;
  const QA = new URLSearchParams(location.search).has('qa');
  const els = Object.fromEntries(Array.from(document.querySelectorAll('[id]'), (node) => [node.id, node]));
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v)),
    format = (t) => `${Number(t || 0).toFixed(3)}s`,
    store = {
      get(k, f = '') {
        try {
          return localStorage.getItem(PREFIX + k) ?? f;
        } catch {
          return f;
        }
      },
      set(k, v) {
        try {
          localStorage.setItem(PREFIX + k, String(v));
        } catch {}
      },
    };
  function parse(value = els.participants.value) {
    const names = [];
    for (const raw of value.split(/[\n,]/)) {
      if (names.length >= MAX) break;
      const token = raw.trim();
      if (!token) continue;
      const match = token.match(/^(.*?)(?:\*(\d+))?$/),
        base = (match?.[1] || '').trim();
      if (!base) continue;
      const name = Array.from(base).slice(0, NAME_MAX).join(''),
        requested = match?.[2] ? parseInt(match[2], 10) : 1,
        count = clamp(Number.isFinite(requested) ? requested : 1, 1, MAX - names.length);
      for (let i = 0; i < count && names.length < MAX; i++) names.push(name);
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
  function save() {
    store.set('participants', els.participants.value);
    store.set('winnerCount', els.winnerCount.value);
    store.set('intensity', els.intensity.value);
  }
  function restore() {
    const p = store.get('participants', null),
      winner = store.get('winnerCount'),
      intensity = store.get('intensity');
    if (p !== null) els.participants.value = p;
    if (winner && /^[1-5]$/.test(winner)) els.winnerCount.value = winner;
    if (intensity && Object.hasOwn(MODES, intensity)) els.intensity.value = intensity;
    if (p === null && !winner && !intensity) {
      try {
        const old = JSON.parse(localStorage.getItem('punchSurvival') || '{}');
        if (typeof old.participants === 'string') els.participants.value = old.participants;
        if (old.winnerCount) els.winnerCount.value = String(clamp(parseInt(old.winnerCount, 10) || 1, 1, 5));
      } catch {}
    }
  }
  let game,
    players = [],
    running = false,
    phase = 'READY',
    finishTime = 0,
    winnerCount,
    intensity,
    lastResult = '',
    seed,
    hash;
  let frame = 0,
    previous = 0,
    carry = 0,
    freeze = 0,
    delay = 0,
    clock = 0,
    line = { until: 0, level: 0 },
    bannerTimer,
    alpha = 1,
    resolveGame,
    nonce = 0;
  let sound = store.get('sound', 'true') !== 'false',
    toastTimer,
    party;
  const winners = () => (game ? game.ranked() : []);
  function setPhase(p) {
    phase = p;
    els.game.dataset.phase = p;
    els.mode.textContent = { LOCKED: 'READY', RUMBLE: 'LIVE', RUSH: 'LIVE', TITLE: 'TITLE', SUSPENSE: 'K.O.', COMPLETE: 'FINAL' }[p] || p;
    els.livePill.textContent = els.mode.textContent;
  }
  function message(value) {
    clearTimeout(toastTimer);
    const box = els.result.open ? els.result.querySelector('div.sheet') : document.body;
    box.append(els.toast);
    els.toast.textContent = value;
    toastTimer = setTimeout(() => (els.toast.textContent = ''), 1800);
  }
  function lock(value) {
    running = value;
    for (const el of [els.participants, els.winnerCount, els.intensity, els.start]) el.disabled = value;
    els.start.lastElementChild.textContent = value ? '경기 진행 중' : game ? '다시 경기' : '경기 시작';
  }
  function ranking(rebuild = false) {
    const fighters = game?.fighters || players;
    if (rebuild) {
      els.ranking.replaceChildren();
      if (!fighters.length) els.ranking.textContent = '선수 이름을 입력해 주세요.';
      for (const f of fighters) {
        const row = document.createElement('div');
        row.className = 'row';
        row.innerHTML =
          '<span class="no"></span><canvas></canvas><span class="name"></span><span class="bar"><i></i></span><span class="hp"></span>';
        Fighters.portrait(row.children[1], f.id);
        row.children[2].textContent = (players.length > 10 ? '#' + (f.id + 1) + '  ' : '') + f.label;
        row.title = f.label;
        f.row = row;
      }
    }
    const list = game
      ? [...winners(), ...fighters.filter((f) => !f.active).sort((a, b) => a.rank - b.rank)]
      : fighters;
    list.forEach((f, i) => {
      const row = f.row;
      if (els.ranking.children[i] !== row) els.ranking.insertBefore(row, els.ranking.children[i] || null);
      row.classList.toggle('out', !f.active);
      row.classList.toggle('down', f.state === 'down');
      row.classList.toggle('marked', !!game && game.marked === f);
      row.children[0].textContent = i + 1;
      const bar = row.children[3].firstChild,
        status = row.lastChild;
      bar.style.width = f.hp + '%';
      status.style.color = bar.style.color = !f.active
        ? '#ff9088'
        : f.hp > 50
          ? '#52e8a3'
          : f.hp > 25
            ? '#ffcc55'
            : '#ff5454';
      status.textContent = !f.active ? 'KO' : f.state === 'down' ? '다운 ' + Math.floor(f.count) : Math.ceil(f.hp);
      status.title = f.active ? '체력 ' + Math.ceil(f.hp) : format(f.koTime);
    });
    els.alive.textContent = (game?.alive.length ?? players.length) + '/' + players.length;
    els.kos.textContent = game?.audit.length || 0;
  }
  async function prepareSeed() {
    const version = ++nonce;
    const salt = crypto.getRandomValues(new Uint32Array(1))[0];
    const input = JSON.stringify([VERSION, salt, players.map((p) => p.label), winnerCount, intensity]);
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
  let ready;
  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    resolveGame?.(false);
    resolveGame = null;
    game = null;
    finishTime = 0;
    lastResult = '';
    previous = carry = freeze = delay = clock = 0;
    line = { until: 0, level: 0 };
    banner('');
    Ringside.score(null);
    lock(false);
    setPhase('READY');
    els.cue.textContent = '';
    els.result.close();
    els.help.close();
    Arena.reset();
    players = Boxing.lineup(parse());
    winnerCount = clamp(+els.winnerCount.value, 1, Math.max(1, players.length - 1));
    intensity = els.intensity.value;
    for (const option of els.winnerCount.options)
      option.disabled = Number(option.value) >= players.length && option.value !== '1';
    if (Number(els.winnerCount.value) !== winnerCount) els.winnerCount.value = winnerCount;
    els.count.textContent = players.length + ' / ' + MAX;
    els.time.textContent = '0.000';
    els.callout.className = '';
    els.callout.textContent = '경기 시작을 누르면 공이 울립니다';
    ranking(true);
    ready = prepareSeed();
    frame = requestAnimationFrame(loop);
  }
  function start(replay = false) {
    if (running) return Promise.resolve(false);
    if (players.length < 2) {
      message('선수를 2명 이상 입력해 주세요.');
      return Promise.resolve(false);
    }
    if (game && !replay) ready = prepareSeed();
    lock(true);
    els.result.close();
    Ringside.enable(sound && !QA);
    cancelAnimationFrame(frame);
    Arena.reset();
    previous = carry = freeze = clock = finishTime = 0;
    line = { until: 0, level: 0 };
    banner('');
    lastResult = '';
    els.winnerCount.value = winnerCount;
    save();
    setPhase('LOCKED');
    if (matchMedia('(max-width:800px), (max-height:540px) and (max-width:1024px)').matches)
      els.game.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'instant' : 'smooth' });
    return new Promise((resolve) => {
      resolveGame = resolve;
      const version = nonce;
      ready.then(() => {
        if (version !== nonce) return;
        game = Boxing.match(players, winnerCount, intensity, seed);
        ranking(true);
        els.time.textContent = '0.000';
        els.cue.textContent = 'FIGHT!';
        caster(players.length + '명 출전! 열을 셀 동안 못 일어나면 탈락입니다', 3);
        delay = QA ? 0 : 0.62;
        Ringside.bell();
        frame = requestAnimationFrame(loop);
      });
    });
  }
  // Picks the particle that fits the last syllable: 영수가, 영철이, Kim이.
  function josa(word, pair) {
    const [closed, open] = pair.split('/'),
      ch = Array.from(word.trim()).at(-1) || '',
      code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return word + ((code - 0xac00) % 28 ? closed : open);
    if (/\d/.test(ch)) return word + ('013678'.includes(ch) ? closed : open);
    if (/[a-z]/i.test(ch)) return word + (/[lmnr]/i.test(ch) ? closed : open);
    return word + closed + '(' + open + ')';
  }
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  // Higher levels interrupt; equal ones wait until the line has been readable.
  function caster(text, level = 1, tone = '') {
    const now = performance.now();
    if (now < line.until && level <= line.level) return;
    line = { until: now + (level > 2 ? 1500 : 1100), level };
    els.callout.textContent = text;
    els.callout.className = tone;
    if (!reduced.matches && !QA)
      els.callout.animate([{ transform: 'translateY(7px)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], 170);
  }
  function banner(title, sub = '', tone = '', hold = 1500) {
    clearTimeout(bannerTimer);
    els.banner.hidden = !title;
    els.banner.className = tone;
    els.banner.children[0].textContent = title;
    els.banner.children[1].textContent = sub;
    if (!title) return;
    if (!reduced.matches && !QA)
      els.banner.animate(
        [
          { transform: 'translateX(-50%) skewX(-9deg) scaleY(.1)', opacity: 0 },
          { transform: 'translateX(-50%) skewX(-9deg) scaleY(1.14)', opacity: 1, offset: 0.6 },
          { transform: 'translateX(-50%) skewX(-9deg)' },
        ],
        { duration: 230, easing: 'ease-out' },
      );
    bannerTimer = setTimeout(() => (els.banner.hidden = true), hold);
  }
  const PIECES = {
    mob: ['1위를 잡아라!', '모두가 선두에게 몰려갑니다', 'red'],
    rope: ['로프 돌진!', '로프에 튕겨 두 배로 빠르게', 'blue'],
    rush: ['난타전!', '가드는 없다, 주먹만 있다', 'red'],
  };
  const NUMBERS = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
  function tell(e) {
    const few = game.alive.length <= 12,
      bout = game.phase === 'bout',
      b = e.b?.label,
      f = e.f?.label,
      move = Boxing.punches[e.type]?.name;
    switch (e.kind) {
      case 'hit':
        if (!few && !(e.type === 'rope' && Math.random() < 0.2)) break;
        if (e.stray) caster('피한 주먹에 ' + josa(b, '이/가') + ' 맞았습니다!', 3, 'gold');
        else if (e.type === 'rope') caster(josa(f, '이/가') + ' 로프 반동으로 ' + josa(b, '을/를') + ' 날려 버립니다!', 3, 'gold');
        else if (e.counter) caster(pick([f + '의 카운터! ' + josa(b, '이/가') + ' 크게 휘청입니다!', josa(b, '이/가') + ' 들어오는 순간, ' + f + '의 카운터!']), 2, 'gold');
        else if (e.heavy) caster(pick([f + '의 ' + move + ', ' + b + '에게 제대로 꽂힙니다!', josa(b, '이/가') + ' ' + josa(move, '을/를') + ' 맞고 밀려납니다!']), 1);
        else if (e.block) caster(josa(b, '이/가') + ' ' + josa(move, '을/를') + ' 막아 냅니다', 0);
        break;
      case 'dodge':
        if (few) caster(pick([josa(b, '이/가') + ' 고개를 숙여 피합니다!', f + '의 ' + move + ', 허공을 가릅니다!']), 1, 'cool');
        break;
      case 'daze':
        if (few) caster(b + ', 다리가 풀렸습니다! 별이 보입니다!', 2, 'hot');
        break;
      case 'clinch':
        if (few) caster(josa(f, '이/가') + ' ' + josa(b, '을/를') + ' 끌어안고 버팁니다!', 2, 'cool');
        break;
      case 'piece':
        banner(...PIECES[e.type], 1600);
        caster(
          {
            mob: '선두 ' + josa(b || '', '이/가') + ' 표적입니다! 모두 달려듭니다!',
            rope: '모두 로프로 달려갑니다! 한가운데서 부딪힙니다!',
            rush: '주먹이 쏟아집니다! 아무도 막지 않습니다!',
          }[e.type],
          5,
          'hot',
        );
        break;
      case 'survived':
        caster(b + ', 혼자서 모두를 버텨 냈습니다!!', 5, 'gold');
        break;
      case 'burn':
        caster('궁지에 몰린 ' + b + ', 글러브에 불이 붙었습니다!', 4, 'gold');
        break;
      case 'round':
        banner('2라운드!', '공이 울리자 모두 숨을 고릅니다', 'blue', 1500);
        caster('남은 ' + e.left + '명, 다시 처음부터입니다!', 4, 'cool');
        break;
      case 'saved':
        if (few) caster('공이 살렸습니다! ' + b + ', 카운트 도중에 일어납니다!', 5, 'gold');
        break;
      case 'down':
        if (e.f && game.pair) break;
        if (bout) caster(josa(b, '이/가') + ' 쓰러졌습니다!! 다운!!', 6, 'hot');
        else if (few) caster(josa(f, '이/가') + ' ' + josa(b, '을/를') + ' 쓰러뜨립니다!' + (e.nth > 1 ? ' ' + e.nth + '번째 다운!' : ' 다운!'), 3, 'hot');
        break;
      case 'count':
        if (bout && e.n < 10 && game.hush && game.alive.find((q) => q.state === 'down') === e.b)
          caster(NUMBERS[e.n] + (e.n > 7 ? '!!' : e.n > 4 ? '!' : '…'), 6 + e.n * 0.1, e.n > 6 ? 'hot' : '');
        break;
      case 'try':
        if (bout && e.b.count >= 6) caster(pick([josa(b, '이/가') + ' 일어나려고 합니다!!', b + ', 무릎을 세웁니다!!']), 8, 'gold');
        break;
      case 'slump':
        if (bout && e.b.count >= 6) caster(b + ', 다시 주저앉습니다!!', 8, 'hot');
        break;
      case 'up':
        if (bout) caster(b + ', ' + NUMBERS[e.n] + '에 일어났습니다!!', 9, 'gold');
        else if (few) caster(pick([b + ', ' + NUMBERS[e.n] + '에 일어났습니다! 눈빛이 달라졌습니다!', josa(b, '이/가') + ' 다시 일어섭니다! 글러브가 타오릅니다!']), 4, 'gold');
        break;
      case 'ko':
        if (bout) caster('열!! ' + b + ', 일어나지 못했습니다!!', 10, 'hot');
        else if (few) caster(b + ', 열을 셀 동안 일어나지 못합니다. ' + e.b.rank + '위', 4, 'hot');
        else if (game.alive.length % 6 === 0) caster('곳곳에서 쓰러집니다! 남은 인원 ' + game.alive.length + '명!', 3, 'hot');
        break;
      case 'final': {
        const names = game.alive.map((q) => q.label);
        banner(
          winnerCount > 1 ? '마지막 한 명!' : '타이틀 매치!',
          winnerCount > 1 ? e.left + '명 가운데 한 명만 떨어집니다' : names[0] + ' 대 ' + names[1],
          'gold',
          2300,
        );
        caster(winnerCount > 1 ? '열을 셀 동안 못 일어나는 한 명이 탈락합니다!' : '조명이 꺼집니다. 이제 둘만 남았습니다!', 9, 'gold');
        break;
      }
      case 'fight':
        line.until = 0;
        caster('공이 울렸습니다! 마지막 승부!', 4, 'hot');
        break;
      case 'turn':
        if (Math.random() < 0.7) caster(pick(['이번에는 ' + josa(b, '이/가') + ' 몰아붙입니다!', josa(b, '이/가') + ' 흐름을 가져옵니다!', b + ', 거침없이 파고듭니다!']), 2);
        break;
      case 'charge':
        line.until = 0;
        caster(josa(e.a.label, '과/와') + ' ' + e.b.label + ', 마지막 한 방을 준비합니다…', 9, 'cool');
        break;
      case 'clash':
        line.until = 0;
        if (e.both) {
          banner('더블 다운!!', '먼저 일어나는 쪽이 이긴다', 'red', 1700);
          caster('동시에 꽂혔습니다!! 둘 다 쓰러졌습니다!!', 9, 'hot');
        } else caster(josa(e.f.label, '이/가') + ' 간발의 차로 먼저 꽂았습니다!! ' + e.b2.label + ' 다운!!', 9, 'hot');
        break;
      case 'win':
        line.until = 0;
        banner(winnerCount > 1 ? '최종 생존!' : e.winners[0].label + ' 우승!', winnerCount > 1 ? e.winners.map((q) => q.label).join(', ') : '챔피언 벨트의 주인공', 'gold', 2600);
        caster(winnerCount > 1 ? '링 위에 남은 ' + winnerCount + '명입니다!' : josa(e.winners[0].label, '이/가') + ' 챔피언입니다!!', 11, 'gold');
        break;
    }
  }
  function moods(e) {
    // Whoever waits at the edge of a count celebrates too early, and pays for it.
    if (game.phase !== 'bout') return;
    const others = game.alive.filter((q) => q.state !== 'down');
    if (e.kind === 'count' && e.n === 3) for (const q of others) Arena.mood(q, 'cheer', 2.2);
    if (e.kind === 'try' && e.b.count > 6.5) for (const q of others) Arena.mood(q, 'shock', 0.8);
  }
  function contact(e) {
    const crew = game.alive.length;
    if (!QA) Ringside.play(e, crew);
    if (e.kind === 'swing') return;
    Arena.event(e, crew);
    moods(e);
    tell(e);
    if (!QA && !reduced.matches && crew < 10 && e.kind === 'hit' && e.heavy) freeze = Math.max(freeze, 0.04);
  }
  function loop(now) {
    let dt = previous ? clamp((now - previous) / 1000, 0, 0.1) : 0,
      moved = 0;
    previous = now;
    if (!running) {
      if (phase === 'READY' && (now - clock > 48 || !clock)) {
        clock = now;
        Arena.draw(players, now / 1000, 0.033, null);
      }
      if (phase === 'READY') frame = requestAnimationFrame(loop);
      return;
    }
    if (delay > 0) delay -= dt;
    else if (freeze > 0) freeze -= dt;
    else {
      if (phase === 'LOCKED') {
        setPhase('RUMBLE');
        els.cue.textContent = '';
      }
      let budget = dt * (QA ? 42 : 1),
        dirty = false;
      while (budget > 0) {
        // Slow motion changes how long a step stays on screen, never what happens in it.
        const need = (Boxing.dt - carry) / game.slow;
        if (budget < need) {
          carry += budget * game.slow;
          moved += budget * game.slow;
          break;
        }
        budget -= need;
        moved += Boxing.dt - carry;
        carry = 0;
        for (const e of game.step()) {
          contact(e);
          if (!['swing', 'dodge', 'try'].includes(e.kind)) dirty = true;
        }
        if (game.phase === 'brawl') {
          const want = game.piece ? 'RUSH' : 'RUMBLE';
          if (phase !== want) setPhase(want);
        } else if (game.phase !== 'win' && game.phase !== 'done' && phase !== 'TITLE') setPhase('TITLE');
        if (game.phase === 'win' && !finishTime) {
          finishTime = game.time;
          setPhase('SUSPENSE');
        }
        if (game.phase === 'done') {
          finish();
          break;
        }
        if (freeze > 0) break;
      }
      alpha = freeze > 0 ? 1 : carry / Boxing.dt;
      if (dirty || game.phase === 'walk') ranking();
      els.time.textContent = (finishTime || game.time).toFixed(3);
    }
    Arena.draw(game.fighters, game.time, dt, game, alpha, moved);
    if (!QA) Ringside.score(running ? game : null);
    if (running) frame = requestAnimationFrame(loop);
  }
  const downs = (f) => f.falls;
  function finish() {
    frame = 0;
    lock(false);
    setPhase('COMPLETE');
    const best = winners();
    els.callout.className = 'gold';
    els.callout.textContent = '최종 생존 · ' + best.map((f) => f.label).join(', ');
    lastResult = [
      '🥊 PLAYPICK 펀치 서바이벌',
      ...best.map(
        (f, i) =>
          i +
          1 +
          '위. ' +
          f.label +
          ' · ' +
          f.kos +
          ' KO · 다운 ' +
          downs(f) +
          '회 · 누적 피해량 ' +
          Math.round(f.damage),
      ),
      ...[...game.audit]
        .reverse()
        .map((a) => a.rank + '위. ' + a.label + ' · KO · ' + format(a.koTime)),
      format(finishTime) + ' · ' + MODES[intensity].label + ' · HASH ' + hash + ' · v' + VERSION,
    ].join('\n');
    els.resultTitle.textContent = best.length > 1 ? 'CHAMPIONS' : 'CHAMPION';
    els.podium.replaceChildren();
    for (const f of best) {
      const row = document.createElement('div');
      row.className = 'winner';
      row.innerHTML = '<canvas></canvas><span class="name"></span><span class="hp"></span>';
      Fighters.portrait(row.children[0], f.id);
      row.children[1].textContent = f.label;
      row.lastChild.textContent = f.kos + ' KO · 다운 ' + downs(f) + '회';
      els.podium.append(row);
    }
    els.resultTime.textContent = format(finishTime);
    els.resultKOs.textContent = game.audit.length;
    els.resultMode.textContent = MODES[intensity].label;
    els.help.close();
    els.result.showModal();
    els.resultClose.focus({ preventScroll: true });
    if (!reduced.matches && !QA) celebrate();
    resolveGame?.(true);
    resolveGame = null;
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
      color: Fighters.get(i % 6).p[3],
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
    els.sound.querySelector('use').setAttribute('href', sound ? '#speaker' : '#mute');
    els.sound.ariaLabel = els.sound.title = sound ? '소리 끄기' : '소리 켜기';
  }
  function resize() {
    Arena.resize();
    Arena.draw(game?.fighters || players, game?.time || 0, 0, game, alpha);
  }
  restore();
  Fighters.portrait(els.glove, 0, true);
  soundIcon();
  for (const el of [els.participants, els.winnerCount, els.intensity])
    el.oninput = () => {
      reset();
      save();
    };
  els.start.onclick = () => start();
  els.reset.onclick = reset;
  els.replay.onclick = () => start(true);
  els.resultCopy.onclick = els.copy.onclick = copy;
  els.resultClose.onclick = () => els.result.close();
  els.result.onclose = () => cancelAnimationFrame(party);
  els.helpButton.onclick = () => els.help.showModal();
  els.helpClose.onclick = () => els.help.close();
  for (const dialog of [els.result, els.help])
    dialog.onclick = (e) => {
      if (e.target === dialog) dialog.close();
    };
  els.sound.onclick = () => {
    sound = !sound;
    store.set('sound', sound);
    soundIcon();
    Ringside.enable(sound);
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
  if (QA)
    window.__PUNCH_SURVIVAL_QA__ = {
      start,
      reset,
      snapshot: () => ({
        running,
        phase,
        simTime: game?.time || 0,
        finishTime,
        winnerCount,
        intensity,
        hash,
        fighters: (game?.fighters || []).map(
          ({ id, label, hp, active, x, y, rank, koTime, reason, punches, hits, damage }) => ({
            id,
            label,
            hp,
            active,
            x,
            y,
            rank,
            koTime,
            reason,
            punches,
            hits,
            damage,
          }),
        ),
        winners: winners().map(({ id, label, hp, damage }) => ({ id, label, hp, damage })),
        audit: structuredClone(game?.audit || []),
        hitAudit: structuredClone(game?.hitAudit || []),
        camera: { ...Arena.camera },
        pendingTimers: 0,
        animationActive: running && !!frame,
        resultOpen: els.result.open,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }),
    };
})();
