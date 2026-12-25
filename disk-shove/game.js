(() => {
  'use strict';
  const els = Object.fromEntries(Array.from(document.querySelectorAll('[id]'), (node) => [node.id, node]));
  const { dt, create, max, version } = DiskBattle;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const qa = new URLSearchParams(location.search).has('qa');
  const format = (t) => t.toFixed(3) + 's';
  const prefix = 'playpick-disk-shove-';
  function stored(key, fallback) {
    try {
      return localStorage.getItem(prefix + key) ?? fallback;
    } catch {
      return fallback;
    }
  }
  let sound = stored('sound', 'true') !== 'false';
  function save() {
    try {
      localStorage.setItem(prefix + 'participants', els.participants.value);
      localStorage.setItem(prefix + 'winner-count', els.winnerCount.value);
      localStorage.setItem(prefix + 'tempo', els.tempo.value);
      localStorage.setItem(prefix + 'sound', sound);
    } catch {}
  }
  function restore() {
    els.participants.value = stored('participants', els.participants.value);
    for (const [el, key] of [
      [els.tempo, 'tempo'],
      [els.winnerCount, 'winner-count'],
    ]) {
      const value = stored(key, el.value);
      if ([...el.options].some((o) => o.value === value)) el.value = value;
    }
  }
  function soundIcon() {
    els.soundButton.querySelector('use').setAttribute('href', sound ? '#speaker' : '#mute');
    els.soundButton.setAttribute('aria-pressed', String(sound));
    els.soundButton.ariaLabel = els.soundButton.title = sound ? '소리 끄기' : '소리 켜기';
  }

  let game,
    names,
    phase,
    running = false,
    frame = 0,
    previous = 0,
    carry = 0,
    delay = 0,
    alpha = 1,
    finishTime = 0,
    line = { until: 0, level: 0 };
  let lastResult = '',
    toastTimer,
    bannerTimer,
    party,
    resolveRun;
  function message(value) {
    clearTimeout(toastTimer);
    const box = els.result.open ? els.result.querySelector('.sheet') : els.game;
    box.append(els.toast);
    els.toast.textContent = value;
    toastTimer = setTimeout(() => (els.toast.textContent = ''), 1800);
  }
  function setPhase(value) {
    phase = value;
    els.game.dataset.phase = value;
    els.mode.textContent = els.livePill.textContent =
      { BATTLE: 'LIVE', RUSH: 'LIVE', LAST: 'LAST', SUSPENSE: 'K.O.', COMPLETE: 'FINAL' }[value] || value;
  }
  function lock(on) {
    running = on;
    for (const el of [els.participants, els.tempo, els.winnerCount, els.startButton]) el.disabled = on;
    els.startButton.lastElementChild.textContent = on
      ? '배틀 진행 중'
      : phase === 'COMPLETE'
        ? '다시 배틀'
        : '배틀 시작';
  }
  const rows = [];
  function ranking(build = false) {
    const list = els.rankingList;
    if (build) {
      list.replaceChildren();
      rows.length = 0;
      if (!game.players.length)
        list.textContent = names ? '참가자 이름을 입력해 주세요.' : '최대 60명까지 참가할 수 있어요.';
      for (const p of game.players) {
        const row = document.createElement('div');
        row.innerHTML =
          '<span class="no"></span><canvas></canvas><span class="name"></span><i class="marker"></i><span class="hp"></span>';
        DiskArt.portrait(row.children[1], p.id);
        row.children[2].textContent = p.label;
        row.title = p.label;
        row.children[3].style.color = DiskArt.color(p.id);
        rows.push(row);
        list.append(row);
      }
    }
    const order = [...game.ranked(), ...game.out.slice().reverse()];
    order.forEach((p, i) => {
      const row = rows[p.id];
      if (list.children[i] !== row) list.insertBefore(row, list.children[i] || null);
      const danger = Math.hypot(p.x, p.y) > game.radius * 0.8;
      const lost = game.phase === 'battle' ? game.grips - p.grip : 0;
      const [state, status] = !p.alive
        ? ['out', format(p.eliminatedAt)]
        : phase === 'READY'
          ? ['', '대기']
          : p.rank
            ? ['win', '생존']
            : p.state === 'cling'
              ? ['hang', '매달림!']
              : p.state === 'charge' || p.state === 'dash'
                ? ['boost', '돌진']
                : danger
                  ? ['danger', '위험']
                  : ['live', game.grips > 1 && lost ? '기회 ' + p.grip : '생존'];
      if (row.dataset.state === state && row.lastChild.textContent === status) return;
      row.dataset.state = state;
      row.className = 'row ' + state;
      row.firstChild.textContent = p.rank ? p.rank + '위' : '#' + (p.id + 1);
      if (p.rank && p.alive && Array.from(p.label).length > 4)
        row.children[2].textContent = '#' + (p.id + 1) + '  ' + p.label;
      row.lastChild.textContent = status;
    });
    els.aliveValue.textContent = game.alive.length + '/' + game.players.length;
  }
  function prepare(seed = crypto.getRandomValues(new Uint32Array(1))[0]) {
    game = create(names || [], Number(els.winnerCount.value), els.tempo.value, seed);
    lastResult = '';
    previous = carry = delay = finishTime = 0;
    alpha = 1;
    line = { until: 0, level: 0 };
    banner('');
    DiskSound.score(null);
    DiskArena.reset();
    els.proof.textContent = 'HASH ' + game.hash;
    els.timerValue.textContent = '0.000';
    els.goal.textContent = game.goal + '명';
    els.warning.textContent = els.cue.textContent = els.toast.textContent = '';
    ranking(true);
    DiskArena.draw(game, phase === 'READY');
  }
  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    resolveRun?.(false);
    resolveRun = null;
    els.result.close();
    els.help.close();
    setPhase('READY');
    lock(false);
    const { labels, overflow } = Roster.parse(els.participants.value, max);
    names = overflow ? null : labels;
    const count = names?.length || 0;
    for (const o of els.winnerCount.options) o.disabled = +o.value >= count && +o.value > 1;
    els.winnerCount.value = Math.max(1, Math.min(+els.winnerCount.value, count - 1));
    els.participantCount.classList.toggle('invalid', !names);
    els.participantCount.textContent = names ? count + ' / ' + max : '60명 초과';
    els.callout.className = '';
    els.callout.textContent = '밀려나도 끝까지 매달리세요!';
    prepare();
  }
  function start(replay = false) {
    if (running) return false;
    if (!names || names.length < 2) {
      message(names ? '참가자를 2명 이상 입력해 주세요.' : '최대 60명까지 참가할 수 있어요.');
      els.participants.focus();
      return false;
    }
    const seed = phase === 'READY' || replay ? game.seed : undefined;
    els.result.close();
    setPhase('GO');
    lock(true);
    prepare(seed);
    save();
    if (matchMedia('(max-width:800px),(max-height:540px) and (max-width:1024px)').matches)
      els.game.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'instant' : 'smooth' });
    caster(names.length + '명 출전! ' + (game.goal > 1 ? game.goal + '명만' : '단 한 명만') + ' 원판 위에 남습니다', 3);
    els.cue.textContent = 'GO!';
    delay = 0.6;
    DiskSound.enable(sound && !qa);
    DiskSound.go();
    frame = requestAnimationFrame(loop);
    return new Promise((resolve) => (resolveRun = resolve));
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
    if (!reduced.matches && !qa)
      els.callout.animate([{ transform: 'translateY(7px)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], 170);
  }
  function banner(title, sub = '', tone = '', hold = 1500) {
    clearTimeout(bannerTimer);
    els.banner.hidden = !title;
    els.banner.className = tone;
    els.banner.children[0].textContent = title;
    els.banner.children[1].textContent = sub;
    if (!title) return;
    if (!reduced.matches && !qa)
      els.banner.animate(
        [
          { transform: 'translateX(-50%) skewX(-8deg) scaleY(.1)', opacity: 0 },
          { transform: 'translateX(-50%) skewX(-8deg) scaleY(1.14)', opacity: 1, offset: 0.6 },
          { transform: 'translateX(-50%) skewX(-8deg)' },
        ],
        { duration: 230, easing: 'ease-out' },
      );
    bannerTimer = setTimeout(() => (els.banner.hidden = true), hold);
  }
  const PIECES = {
    crumble: ['바닥 붕괴!', '붉게 빛나는 테두리가 떨어집니다', 'red', '테두리가 무너집니다! 가장자리에서 벗어나야 합니다!'],
    storm: ['압력파 폭풍!', '세 번 연속으로 몰아칩니다', 'red', '압력파가 세 번 연달아 터집니다!'],
    tilt: ['경기장 기울기!', '모두 한쪽으로 미끄러집니다', 'blue', '경기장이 기울어집니다! 모두 미끄러집니다!'],
  };
  const list = (players) => players.map((p) => p.label).join(', ');
  function tell(e) {
    const few = game.alive.length <= 12,
      final = game.phase !== 'battle',
      p = e.p?.label,
      q = e.q?.label;
    switch (e.kind) {
      case 'dash':
        if (few && e.q) caster(pick([josa(p, '이/가') + ' ' + q + '에게 돌진합니다!', p + ', ' + josa(q, '을/를') + ' 노리고 달려듭니다!']), 0);
        break;
      case 'hit':
        if (!few || !e.heavy || !p || !q) break;
        if (e.chain > 1) caster(josa(q, '이/가') + ' 밀려난 원판에 연쇄로 튕겨 나갑니다!', 3, 'gold');
        else if (e.both) caster(josa(p, '과/와') + ' ' + q + ', 정면충돌!', 2, 'hot');
        else caster(pick([josa(p, '이/가') + ' ' + josa(q, '을/를') + ' 밀어냅니다!', p + '의 돌진에 ' + josa(q, '이/가') + ' 튕겨 나갑니다!']), 1);
        break;
      case 'miss':
        if (few) caster(q + ' 살짝 비켰습니다! ' + p + ', 헛돌진으로 벼랑 끝!', 4, 'cool');
        break;
      case 'cling':
        if (final) {
          line.until = 0;
          caster(josa(p, '이/가') + ' 테두리를 붙잡았습니다!! 버틸 수 있을까요?', 9, 'hot');
        } else if (few) caster(pick([josa(p, '이/가') + ' 테두리에 매달렸습니다!', p + ', 손끝으로 버팁니다!']), 2, 'hot');
        break;
      case 'climb':
        if (final) {
          line.until = 0;
          caster(p + ', 기어이 올라왔습니다!! 승부는 원점입니다!', 9, 'gold');
        } else if (few) caster(josa(p, '이/가') + ' 다시 기어 올라옵니다!', 2, 'gold');
        break;
      case 'kick':
        if (few) caster(josa(p, '이/가') + ' 매달린 ' + josa(q, '을/를') + ' 걷어찹니다!', 4, 'hot');
        break;
      case 'out':
        if (e.p.rank === game.goal + 1) {
          line.until = 0;
          caster(p + ', 떨어졌습니다!!', 10, 'hot');
        } else if (few) caster(p + ' 탈락! ' + e.p.rank + '위입니다', 3, 'hot');
        else if (game.alive.length % 6 === 0) caster('줄줄이 떨어집니다! 남은 인원 ' + game.alive.length + '명!', 3, 'hot');
        break;
      case 'piece': {
        const [title, sub, tone, text] = PIECES[e.type];
        banner(title, sub, tone, 1600);
        caster(text, 5, 'hot');
        break;
      }
      case 'vortex':
        banner('소용돌이!', '모두 중앙으로, 매달릴 기회도 다시 채웁니다', 'blue', 1700);
        caster('모두 가운데로 빨려 들어갑니다! 이제 다시 처음부터입니다!', 6, 'cool');
        break;
      case 'final':
        banner('마지막 원판!', game.goal > 1 ? e.left + '명 중 한 명만 떨어집니다' : list(game.alive).replace(', ', ' 대 '), 'gold', 2200);
        caster(game.goal > 1 ? '마지막 한 명이 떨어지면 끝납니다!' : '바깥 바닥이 모두 무너지고, 둘만 남았습니다!', 9, 'gold');
        break;
      case 'aim':
        line.until = 0;
        caster(
          e.nth === 1
            ? josa(e.a.label, '과/와') + ' ' + e.b.label + ', 서로를 향해 힘을 모읍니다…'
            : e.nth === 2
              ? '승부가 나지 않습니다! 더 강하게 부딪칩니다!'
              : '이번이야말로 마지막입니다…!',
          6,
          'cool',
        );
        break;
      case 'smash':
        line.until = 0;
        caster('정면충돌!! 둘 다 가장자리로 밀려납니다!!', 7, 'hot');
        break;
      case 'teeter':
        line.until = 0;
        caster(josa(p, '이/가') + ' 가장자리에서 휘청입니다…!', 8, 'hot');
        break;
      case 'tip':
        line.until = 0;
        caster(p + ', 중심을 잃습니다!!', 8, 'hot');
        break;
      case 'steady':
        line.until = 0;
        caster(p + ', 간신히 균형을 잡았습니다!', 8, 'gold');
        break;
      case 'win':
        line.until = 0;
        banner(game.goal > 1 ? '최종 생존!' : e.winners[0].label + ' 우승!', game.goal > 1 ? list(e.winners) : '끝까지 원판 위에 남았습니다', 'gold', 2600);
        caster(game.goal > 1 ? '원판 위에 남은 ' + game.goal + '명입니다!' : josa(e.winners[0].label, '이/가') + ' 마지막 원판을 지켰습니다!!', 11, 'gold');
        break;
    }
  }
  function contact(e) {
    if (!qa) DiskSound.play(e, game.alive.length);
    DiskArena.event(e, game);
    tell(e);
    if (e.kind === 'win') {
      finishTime = game.time;
      setPhase('SUSPENSE');
    }
  }
  function loop(now) {
    const elapsed = previous ? Math.min(0.1, (now - previous) / 1000) : 0;
    let moved = 0;
    previous = now;
    if (delay > 0) {
      delay -= elapsed;
      if (delay <= 0) {
        els.cue.textContent = '';
        setPhase('BATTLE');
        ranking();
      }
    } else {
      let budget = elapsed * (qa ? 36 : 1),
        dirty = false;
      while (budget > 0) {
        // Slow motion changes how long a step stays on screen, never what happens in it.
        const need = (dt - carry) / game.slow;
        if (budget < need) {
          carry += budget * game.slow;
          moved += budget * game.slow;
          break;
        }
        budget -= need;
        moved += dt - carry;
        carry = 0;
        for (const e of game.step()) {
          contact(e);
          if (e.kind === 'out' || e.kind === 'cling' || e.kind === 'win') dirty = true;
        }
        if (game.tick % 12 === 0) dirty = true;
        if (game.phase === 'battle') {
          const want = game.piece || game.vortex ? 'RUSH' : 'BATTLE';
          if (phase !== want) setPhase(want);
        } else if ((game.phase === 'gather' || game.phase === 'duel') && phase !== 'LAST') setPhase('LAST');
        if (game.phase === 'done') return finish();
      }
      alpha = carry / dt;
      if (dirty) ranking();
      els.timerValue.textContent = (finishTime || game.time).toFixed(3);
      const left = game.due - game.tick;
      const soon = game.phase === 'battle' && !game.vortex && left > 0 && left <= 60 ? '압력파 ' + (left * dt).toFixed(1) + '초' : '';
      if (els.warning.textContent !== soon) els.warning.textContent = soon;
    }
    DiskArena.draw(game, false, elapsed, alpha, moved);
    if (!qa) DiskSound.score(delay > 0 ? null : game);
    frame = requestAnimationFrame(loop);
  }
  function finish() {
    frame = 0;
    setPhase('COMPLETE');
    lock(false);
    ranking();
    const best = game.alive;
    DiskSound.score(null);
    els.callout.className = 'gold';
    els.callout.textContent = '최종 생존 · ' + best.map((p) => p.label).join(', ');
    lastResult = [
      '🥏 PLAYPICK 원판 밀치기',
      ...best.map((p) => '🏆 ' + p.rank + '위. ' + p.label + ' · 생존 · 밀어내기 ' + p.outs + '회'),
      ...game.out
        .slice()
        .reverse()
        .map((p) => p.rank + '위. ' + p.label + ' · ' + format(p.eliminatedAt)),
      format(finishTime) + ' · 충돌 ' + game.impacts + '회 · 압력파 ' + game.waves + '회',
      'HASH ' + game.hash + ' · v' + version,
    ].join('\n');
    els.resultTitle.textContent = best.length > 1 ? 'SURVIVORS' : 'SURVIVOR';
    els.podium.replaceChildren();
    for (const p of best) {
      const row = document.createElement('div');
      row.className = 'winner';
      row.innerHTML = '<canvas></canvas><span class="name"></span><span class="hp"></span>';
      DiskArt.portrait(row.firstChild, p.id);
      row.children[1].textContent = p.rank + '위 ' + p.label;
      row.lastChild.textContent = '밀어내기 ' + p.outs + '회 · 매달림 ' + p.clings + '회';
      els.podium.append(row);
    }
    els.resultTime.textContent = format(finishTime);
    els.resultImpacts.textContent = game.impacts;
    els.resultWaves.textContent = game.waves;
    els.help.close();
    els.result.showModal();
    els.result.querySelector('.sheet').scrollTop = 0;
    els.resultCloseButton.focus({ preventScroll: true });
    if (!reduced.matches && !qa) celebrate();
    resolveRun?.(true);
    resolveRun = null;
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
      color: DiskArt.color(i),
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
      // Older browsers and local HTTP previews can lack the Clipboard API.
      const input = document.createElement('textarea');
      input.style.cssText = 'position:fixed;inset:0;opacity:0';
      input.value = lastResult;
      const focused = document.activeElement;
      (els.result.open ? els.result : document.body).append(input);
      input.select();
      try {
        message(
          document.execCommand('copy') ? '전체 결과를 복사했습니다.' : '클립보드 복사 권한을 확인해 주세요.',
        );
      } finally {
        input.remove();
        focused?.focus({ preventScroll: true });
      }
    }
  }

  function resize() {
    DiskArena.resize();
    if (game) DiskArena.draw(game, phase === 'READY', 0, alpha);
  }
  restore();
  DiskArt.portrait(els.mascot, 0);
  soundIcon();
  for (const el of [els.participants, els.winnerCount, els.tempo])
    el.oninput = () => {
      reset();
      save();
    };
  els.startButton.onclick = () => start();
  els.resetButton.onclick = reset;
  els.replay.onclick = () => start(true);
  els.resultCopyButton.onclick = els.copyButton.onclick = copy;
  els.resultCloseButton.onclick = () => els.result.close();
  els.result.onclose = () => {
    cancelAnimationFrame(party);
    els.toast.textContent = '';
  };
  els.helpButton.onclick = () => els.help.showModal();
  els.helpClose.onclick = () => els.help.close();
  for (const dialog of [els.result, els.help])
    dialog.onclick = (e) => {
      if (e.target === dialog) dialog.close();
    };
  els.soundButton.onclick = () => {
    sound = !sound;
    save();
    soundIcon();
    DiskSound.enable(sound);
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
  if (qa)
    window.__DISK_SHOVE_QA__ = {
      start,
      reset,
      snapshot: () => ({
        running,
        phase,
        simTime: game.time,
        hash: game.hash,
        players: game.players.map(({ id, label, alive, eliminatedAt }) => ({
          id,
          label,
          alive,
          eliminatedAt,
        })),
        winners: phase === 'COMPLETE' ? game.alive.map(({ id, label }) => ({ id, label })) : [],
        eliminationOrder: game.out.map((p) => p.id),
        audit: game.out.map((p) => ({
          playerId: p.id,
          label: p.label,
          rank: p.rank,
          timeMs: Math.round(p.eliminatedAt * 1000),
        })),
        impactCount: game.impacts,
        dashImpactCount: game.dashImpacts,
        waveCount: game.waves,
        animationActive: !!frame,
        resultOpen: els.result.open,
        arenaRadius: game.radius,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }),
    };
  reset();
})();
