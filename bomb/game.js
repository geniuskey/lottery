(() => {
  'use strict';
  const VERSION = '3.0.0',
    MAX = 36,
    NAME_MAX = 32,
    PREFIX = 'playpick-bomb-';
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
    store.set('survivor-count', els.survivorCount.value);
    store.set('speed', els.bombSpeed.value);
  }
  function restore() {
    let old = {};
    try {
      old = JSON.parse(localStorage.getItem('bombSettings')) || {};
    } catch {}
    const p = store.get('participants', null),
      count = store.get('survivor-count', old.survivorCount),
      speed = store.get('speed', old.bombSpeed);
    if (p !== null) els.participants.value = p;
    if (/^[1-5]$/.test(count)) els.survivorCount.value = count;
    if (Object.hasOwn(Relay.speeds, speed)) els.bombSpeed.value = speed;
  }
  const hud = document.querySelector('.hud');
  let players = [],
    eliminated = [],
    target,
    speed,
    match,
    elapsed;
  let phase, running, frame, previous, carry, beat, lastResult, resolveGame;
  let seed,
    hash,
    ready,
    nonce = 0;
  let sound = store.get('sound', 'true') !== 'false',
    party,
    toastTimer,
    bannerTimer,
    line = { until: 0, level: 0 };
  const survivors = () => players.filter((p) => !p.out);
  function setPhase(p) {
    phase = els.game.dataset.phase = p;
    els.mode.textContent = els.livePill.textContent = { COMPLETE: 'FINAL', LOCKED: 'READY' }[p] || p;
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
    for (const el of [els.participants, els.survivorCount, els.bombSpeed, els.startBtn]) el.disabled = value;
    els.startBtn.lastElementChild.textContent = value ? '게임 진행 중' : match ? '새 게임 시작' : '게임 시작';
  }
  function ranking(rebuild = false) {
    if (rebuild) {
      els.ranking.replaceChildren();
      if (!players.length) els.ranking.textContent = '참가자 이름을 입력해 주세요.';
      for (const p of players) {
        const row = document.createElement('div');
        row.className = 'row';
        row.innerHTML =
          '<span class="no"></span><canvas></canvas><span class="name"></span><span class="status"></span>';
        row.firstChild.textContent = p.id + 1;
        Sprites.portrait(row.children[1], p.id);
        row.children[2].textContent = p.label;
        row.title = p.label;
        p.row = row;
        els.ranking.append(row);
      }
    }
    const alive = survivors();
    els.alive.textContent = alive.length + '/' + players.length;
    els.passes.textContent = match ? match.passes : 0;
    const holding = new Set(match ? match.bombs.filter((b) => !b.done && b.holder !== null).map((b) => match.players[b.holder].id) : []);
    for (const p of players) {
      const row = p.row;
      row.classList.toggle('out', !!p.out);
      row.classList.toggle('hot', holding.has(p.id));
      const singed = match?.byId[p.id].singed,
        rim = ['rim', 'hang', 'fly'].includes(match?.byId[p.id].state);
      const text = p.out
        ? p.rank + '위 · ' + format(p.out)
        : phase === 'COMPLETE'
          ? '우승'
          : rim
            ? '매달림!'
            : holding.has(p.id)
              ? '폭탄 보유'
              : phase === 'READY' || phase === 'LOCKED'
                ? '대기'
                : singed
                  ? '그을림'
                  : '생존';
      if (row.lastChild.textContent !== text) row.lastChild.textContent = text;
    }
  }
  async function prepareSeed() {
    const version = ++nonce;
    const salt = crypto.getRandomValues(new Uint32Array(1))[0];
    const input = JSON.stringify([VERSION, salt, players.map((p) => p.label), target, speed]);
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

  function clearRun() {
    cancelAnimationFrame(frame);
    resolveGame?.(false);
    resolveGame = null;
    previous = elapsed = carry = beat = 0;
    match = null;
    line = { until: 0, level: 0 };
    banner('');
    els.say.textContent = '';
    eliminated = [];
    lastResult = '';
    els.result.close();
    els.help.close();
    els.cue.textContent = els.round.textContent = '';
    els.round.classList.remove('rush');
    hud.classList.remove('hot', 'dark');
    els.fuseTime.textContent = 'READY';
    els.fuseFill.style.transform = 'scaleX(1)';
    players = parse();
    Arena.reset(players);
  }
  function reset() {
    clearRun();
    RelaySound.enable(false);
    lock(false);
    setPhase('READY');
    for (const option of els.survivorCount.options)
      option.disabled = Number(option.value) >= players.length && option.value !== '1';
    target = clamp(+els.survivorCount.value, 1, Math.max(1, players.length - 1));
    els.survivorCount.value = target;
    speed = els.bombSpeed.value;
    els.count.textContent = players.length + ' / ' + MAX;
    els.callout.textContent = players.length < 2 ? '참가자를 2명 이상 입력하세요' : '게임 시작을 눌러 주세요';
    ranking(true);
    ready = prepareSeed();
    frame = requestAnimationFrame(loop);
  }
  function start(replay = false) {
    if (running) return Promise.resolve(false);
    if (players.length < 2) {
      message('참가자를 2명 이상 입력해 주세요.');
      els.participants.focus();
      return Promise.resolve(false);
    }
    if (match && !replay) ready = prepareSeed();
    clearRun();
    lock(true);
    setPhase('LOCKED');
    ranking(true);
    RelaySound.enable(sound && !QA);
    if (matchMedia('(max-width:800px), (max-height:540px) and (max-width:1024px)').matches)
      els.game.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'instant' : 'smooth' });
    return new Promise((resolve) => {
      const version = nonce;
      resolveGame = resolve;
      ready.then(() => {
        if (version !== nonce) return;
        match = new Relay.Match(players.length, { winners: target, speed }, Relay.stream(seed));
        els.cue.textContent = 'GO!';
        els.callout.textContent = players.length + '명 참가 · 최종 생존자 ' + target + '명';
        frame = requestAnimationFrame(loop);
      });
    });
  }

  // ---------------------------------------------------------------- words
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
  function say(text, level = 1, tone = '') {
    const now = performance.now();
    if (now < line.until && level <= line.level) return;
    line = { until: now + (level > 2 ? 1500 : 1050), level };
    els.say.textContent = els.callout.textContent = text;
    els.say.className = tone;
    if (!reduced.matches)
      els.say.animate(
        [
          { transform: 'translate(-50%,8px) scale(.96)', opacity: 0.2 },
          { transform: 'translate(-50%,0)', opacity: 1 },
        ],
        { duration: 170, easing: 'ease-out' },
      );
  }
  function banner(text, sub = '', tone = '', hold = 1500) {
    clearTimeout(bannerTimer);
    els.banner.hidden = !text;
    els.banner.className = tone;
    els.banner.firstElementChild.textContent = text;
    els.banner.lastElementChild.textContent = sub;
    if (!text) return;
    if (!reduced.matches)
      els.banner.animate(
        [
          { transform: 'translateX(-50%) scaleY(.1)', opacity: 0 },
          { transform: 'translateX(-50%) scaleY(1.1)', opacity: 1, offset: 0.6 },
          { transform: 'translateX(-50%)' },
        ],
        { duration: 220, easing: 'ease-out' },
      );
    bannerTimer = setTimeout(() => (els.banner.hidden = true), hold);
  }
  const THEMES = {
    dud: ['수상한 폭탄', '심지가 이상하게 타들어 갑니다', 'cool'],
    giant: ['왕폭탄!', '멀리 못 던지고, 넓게 터집니다', 'hot'],
    twin: ['폭탄 두 개!', '하나를 던져도 하나가 날아옵니다', 'hot'],
  };
  function enter(e) {
    const p = e.id >= 0 ? players[e.id] : null,
      name = p?.label,
      other = players[e.to ?? e.on]?.label,
      few = survivors().length <= 12,
      final = match.phase === 'final';
    Arena.react(e, match);
    RelaySound.play(e.type, Arena.pan(match, e.id), e);
    switch (e.type) {
      case 'go':
        els.cue.textContent = '';
        setPhase('LIVE');
        break;
      case 'round': {
        const rush = e.n > 1;
        setPhase(rush ? 'RUSH' : 'LIVE');
        els.round.textContent = (rush ? 'RUSH · ' : '') + 'ROUND ' + e.n;
        els.round.classList.toggle('rush', rush);
        if (THEMES[e.theme] && e.bombs < 3) {
          els.round.textContent = '';
          banner(...THEMES[e.theme], 1500);
        } else if (e.bombs > 1 && rush) {
          els.round.textContent = '';
          banner('폭탄 ' + e.bombs + '개!', '사방에서 날아옵니다', 'hot', 1300);
        }
        if (e.n === 1) say(e.bombs > 1 ? '첫 폭탄들이 던져집니다! 어서 넘기세요!' : '첫 폭탄이 던져집니다! 어서 넘기세요!', 3, 'gold');
        break;
      }
      case 'pass':
        if (few && !final) say(e.tricked ? josa(name, '이/가') + ' ' + other + '에게 진짜로 던집니다!' : josa(name, '이/가') + ' ' + other + '에게 넘깁니다', e.tricked ? 2 : 0, e.tricked ? 'gold' : '');
        break;
      case 'catch':
        if (e.tips && few) say(name + ', 손끝으로 겨우 잡았습니다!', final ? 3 : 2, 'gold');
        else if (e.two && few) say(name + ', 양손에 폭탄입니다!!', 3, 'hot');
        break;
      case 'feint':
        if (few) say(pick([other + ', 속았습니다! 던지는 척이었어요!', josa(name, '이/가') + ' ' + other + '에게 던지는 척!']), 2, 'gold');
        break;
      case 'bat':
        if (few) say(pick([josa(name, '이/가') + ' 바로 되받아칩니다!', name + ', 맨손으로 쳐 냈습니다!', other + '에게 그대로 돌려보냅니다!']), final ? 2 : 2, 'gold');
        break;
      case 'juggle':
        if (few) say(name + (final ? ', 놓칠 뻔합니다!!' : ', 손에서 폭탄이 튑니다!'), final ? 3 : 2, 'hot');
        break;
      case 'drop':
        if (few) say(name + ', 폭탄을 떨어뜨렸습니다!!', 3, 'hot');
        break;
      case 'kick':
        if (few) say(josa(name, '이/가') + ' ' + other + '에게 걷어찹니다!', 3, 'gold');
        break;
      case 'duck':
        if (few) say(name + ', 숙였습니다! ' + other + '에게 날아갑니다!', 2, 'cool');
        break;
      case 'shield':
        if (few) say(josa(name, '이/가') + ' ' + josa(other, '을/를') + ' 방패로 세웁니다!!', 3, 'hot');
        break;
      case 'clash':
        say('폭탄끼리 공중에서 부딪혔습니다!', 3, 'gold');
        break;
      case 'dud':
        if (!few) break;
        say(pick(['어…? 불이 꺼졌습니다', '불발인가요…?']), 5, 'cool');
        break;
      case 'relight':
        if (!few) break;
        line.until = 0;
        say(pick(['다시 붙었습니다!!', '안 꺼졌습니다!! 도망치세요!!']), 4, 'hot');
        break;
      case 'blast':
        if (e.last) {
          line.until = 0;
          say(e.mid ? '공중에서 터졌습니다!!' : name + '의 손에서 터졌습니다!!', 7, 'hot');
        } else if (few && e.mid) say('던지는 순간 터졌습니다!!', 3, 'hot');
        break;
      case 'singe':
        if (few) say(name + ', 그을렸지만 버텼습니다! 한 번 더면 탈락!', 3, 'cool');
        break;
      case 'cling':
        if (few) say(name + ', 끝을 붙잡고 매달렸습니다!!', 5, 'gold');
        break;
      case 'back':
        if (few) say(name + ', 기어 올라왔습니다! 다시 경기로!', 4, 'gold');
        break;
      case 'fall':
      case 'out':
        p.out = Math.max(0.001, match.time);
        p.rank = e.rank;
        els.ranking.insertBefore(p.row, eliminated.at(-1)?.row || null);
        eliminated.push(p);
        if (e.type === 'fall') {
          line.until = 0;
          say(name + ', 손을 놓쳤습니다!!', 9, 'hot');
        } else if (few || match.n <= 12) say(josa(name, '이/가') + ' 날아갑니다! ' + e.rank + '위', 5, 'hot');
        else say('쾅!! 남은 인원 ' + survivors().length + '명!', 3, 'hot');
        break;
      case 'shutter':
        els.round.textContent = '';
        els.say.textContent = '';
        line = { until: 0, level: 0 };
        setPhase('SHOWDOWN');
        els.callout.textContent = e.ids.map((id) => players[id].label).join(' · ') + ' 결승 진출';
        break;
      case 'serve':
        setPhase('FINAL');
        els.round.textContent = 'FINAL ROUND';
        els.round.classList.add('rush');
        say('용암 위의 마지막 폭탄! 점점 빨라집니다!', 4, 'hot');
        break;
      case 'hang':
        say('철골에 매달렸습니다! 먼저 놓치면 끝!', 7, 'hot');
        break;
      case 'slip':
        say(name + ', 한 손이 미끄러졌습니다!!', 7, 'hot');
        break;
      case 'regrip':
        say(name + ', 다시 붙잡았습니다!', 7, 'gold');
        break;
      case 'edge':
        line.until = 0;
        say('둘 다 한 손!! 누가 먼저 놓칠까요…', 8, 'cool');
        break;
      case 'win':
        els.round.textContent = '';
        line.until = 0;
        if (e.ids.length > 1) {
          banner('최종 생존!', e.ids.map((id) => players[id].label).join(', '), 'win', 4000);
          say(e.ids.length + '명이 끝까지 살아남았습니다!', 9, 'gold');
        } else {
          banner(players[e.ids[0]].label + ' 우승!', '마지막까지 놓지 않았습니다', 'win', 4000);
          say(josa(players[e.ids[0]].label, '이/가') + ' 폭탄 돌리기의 최후의 생존자입니다!', 9, 'gold');
        }
        break;
    }
    ranking();
  }
  function fuse() {
    const b = match.bombs.filter((o) => !o.done).sort((a, c) => a.lit - c.lit || a.fuse - c.fuse)[0];
    const state = !b ? '' : !b.lit ? 'dark' : b.hot ? 'hot' : 'burn';
    const text = { dark: '꺼졌나?', hot: '곧 터짐!', burn: '타는 중' }[state] || (match.phase === 'hang' ? '버텨라!' : match.phase === 'win' ? '끝!' : '준비');
    if (els.fuseTime.textContent !== text) els.fuseTime.textContent = text;
    // Empty means it may go off at any moment, not that it will.
    els.fuseFill.style.transform = 'scaleX(' + (!b ? 0 : state === 'burn' ? clamp((b.fuse - b.warn) / Math.max(0.1, b.full - b.warn), 0.04, 1) : 1) + ')';
    hud.classList.toggle('hot', state === 'hot');
    hud.classList.toggle('dark', state === 'dark');
    if (state === 'dark' || !b) return;
    const next = Math.floor(match.time / (state === 'hot' ? 0.17 : 0.5));
    if (next !== beat) RelaySound.play(state === 'hot' ? 'urgent' : 'tick');
    beat = next;
  }
  function loop(now) {
    if (!running || !match) {
      if (!previous || now - previous >= 48) {
        Arena.draw(match, 1, now);
        previous = now;
      }
      frame = requestAnimationFrame(loop);
      return;
    }
    carry += ((previous ? clamp(now - previous, 0, 100) : 0) / 1000) * (QA ? 75 : 1) * match.slow;
    previous = now;
    while (carry >= Relay.DT && match.phase !== 'done') {
      carry -= Relay.DT;
      const slow = match.slow;
      Arena.keep(match);
      match.step();
      const events = match.events.splice(0);
      for (const e of events) enter(e);
      // Time left over from full speed must not rush through the slow part.
      if (match.slow < slow) carry *= match.slow / slow;
    }
    elapsed = Math.max(0, match.time);
    fuse();
    RelaySound.score(match);
    if (match.phase === 'done') {
      Arena.draw(match, 1, now);
      finish();
      return;
    }
    Arena.draw(match, clamp(carry / Relay.DT, 0, 1), now);
    frame = requestAnimationFrame(loop);
  }
  function finish() {
    frame = requestAnimationFrame(loop);
    setPhase('COMPLETE');
    lock(false);
    ranking();
    const best = survivors();
    const duration = format(match.decided);
    els.callout.textContent = '최종 생존 · ' + best.map((p) => p.label).join(', ');
    lastResult = [
      '🏆 PLAYPICK 폭탄 돌리기 결과',
      ...best.map((p) => '우승 · ' + p.label + ' · 패스 ' + match.byId[p.id].passes + '회 · 위기 탈출 ' + match.byId[p.id].saves + '회'),
      ...[...eliminated].reverse().map((p) => p.rank + '위 · ' + p.label + ' · ' + format(p.out)),
      match.round + 1 + '라운드 · 총 패스 ' + match.passes + '회 · ' + duration,
      els.bombSpeed.selectedOptions[0].textContent + ' · HASH ' + hash + ' · v' + VERSION,
    ].join('\n');
    els.podium.replaceChildren();
    for (const p of best) {
      const row = document.createElement('div');
      row.className = 'winner';
      row.innerHTML = '<canvas></canvas><span class="name"></span><span class="status"></span>';
      Sprites.portrait(row.firstChild, p.id);
      row.children[1].textContent = p.label;
      row.lastChild.textContent = '패스 ' + match.byId[p.id].passes + ' · 위기 탈출 ' + match.byId[p.id].saves;
      els.podium.append(row);
    }
    els.resultTime.textContent = duration;
    els.resultRounds.textContent = match.round + 1;
    els.resultPasses.textContent = match.passes;
    els.help.close();
    els.result.showModal();
    els.resultClose.focus({ preventScroll: true });
    RelaySound.play('win');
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
      color: Sprites.get(i % 6).base,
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
    els.sound.title = sound ? '소리 끄기' : '소리 켜기';
    els.sound.setAttribute('aria-label', els.sound.title);
  }

  function resize() {
    Arena.resize();
    Arena.draw(match, 1, performance.now());
  }
  restore();
  Sprites.emblem(els.emblem);
  soundIcon();
  for (const el of [els.participants, els.survivorCount, els.bombSpeed])
    el.oninput = () => {
      reset();
      save();
    };
  els.startBtn.onclick = () => start();
  els.resetBtn.onclick = reset;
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
    RelaySound.enable(sound && !QA);
    if (sound) RelaySound.play('tick');
  };
  function fullscreenLabel() {
    const full = document.fullscreenElement || els.game.classList.contains('expanded');
    els.fullscreen.title = full ? '전체 화면 종료' : '전체 화면';
    els.fullscreen.setAttribute('aria-label', els.fullscreen.title);
  }
  document.addEventListener('fullscreenchange', fullscreenLabel);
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
    fullscreenLabel();
  };
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      els.game.classList.remove('expanded');
      fullscreenLabel();
    }
  });
  new ResizeObserver(resize).observe(els.stage);
  reset();
  resize();

  if (QA)
    window.__BOMB_QA__ = {
      start,
      reset,
      snapshot: () => ({
        running,
        phase,
        hash,
        survivors: phase === 'COMPLETE' ? survivors().map(({ id, label }) => ({ id, label })) : [],
        eliminated: eliminated.map(({ id, label }, i) => ({ id, label, round: i + 1 })),
        round: match?.round || 0,
        totalPasses: match?.passes || 0,
        simulatedMs: Math.round(elapsed * 1000),
        players: players.map(({ id, label, out }) => ({ id, label, status: out ? 'eliminated' : 'active' })),
        resultOpen: els.result.open,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }),
    };
})();
