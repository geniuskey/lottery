(() => {
  'use strict';
  const els = Object.fromEntries(Array.from(document.querySelectorAll('[id]'), (node) => [node.id, node]));
  const { dt, create, parse, max, version } = DiskBattle;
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
  let audio,
    lastHit = -1;
  function tone(hz, end, duration, delay = 0) {
    if (!sound || !window.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime + delay;
    const osc = audio.createOscillator(),
      gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.16, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + duration);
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
    suspense = 0;
  let lastResult = '',
    toastTimer,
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
      { BATTLE: 'LIVE', SUSPENSE: 'K.O.', COMPLETE: 'FINAL' }[value] || value;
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
    const order = [...game.alive, ...game.out.slice().reverse()];
    order.forEach((p, i) => {
      const row = rows[p.id];
      if (list.children[i] !== row) list.insertBefore(row, list.children[i] || null);
      const danger = Math.hypot(p.x, p.y) > game.radius * 0.82;
      const [state, status] = !p.alive
        ? ['out', format(p.eliminatedAt)]
        : phase === 'READY'
          ? ['', '대기']
          : p.rank
            ? ['win', '생존']
            : danger
              ? ['danger', '위험']
              : p.boost
                ? ['boost', '돌진']
                : ['live', '생존'];
      if (row.dataset.state === state) return;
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
    previous = carry = suspense = delay = 0;
    lastHit = -1;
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
    names = parse(els.participants.value);
    const count = names?.length || 0;
    for (const o of els.winnerCount.options) o.disabled = +o.value >= count && +o.value > 1;
    els.winnerCount.value = Math.max(1, Math.min(+els.winnerCount.value, count - 1));
    els.participantCount.classList.toggle('invalid', !names);
    els.participantCount.textContent = names ? count + ' / ' + max : '60명 초과';
    els.callout.textContent = '끝까지 버티면 승리!';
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
    els.callout.textContent = names.length + '명 출전 · ' + game.goal + '명 생존 목표';
    els.cue.textContent = 'GO!';
    delay = 0.6;
    tone(392, 392, 0.19);
    tone(784, 784, 0.34, 0.11);
    frame = requestAnimationFrame(loop);
    return new Promise((resolve) => (resolveRun = resolve));
  }
  function contact(e) {
    if (e.kind === 'rush') {
      setPhase('RUSH');
      els.callout.textContent = '가속 모드 · 돌진 강화!';
    } else if (e.kind === 'pulse') {
      tone(330, 45, 0.45);
      els.callout.textContent = game.waves + '번째 압력파!';
    } else {
      DiskArena.impact(e);
      if (game.time - lastHit > 0.07) {
        lastHit = game.time;
        if (e.kind === 'out') tone(560, 65, 0.35);
        else tone(e.heavy ? 290 : 180, 52, 0.13);
      }
      if (e.kind === 'out') els.callout.textContent = e.p.label + ' 탈락 · ' + e.p.rank + '위';
    }
  }
  function loop(now) {
    const elapsed = previous ? Math.min(0.1, (now - previous) / 1000) * (qa ? 36 : 1) : 0;
    previous = now;
    if (delay > 0) {
      delay -= elapsed;
      if (delay <= 0) {
        els.cue.textContent = '';
        setPhase('BATTLE');
        ranking();
      }
    } else if (phase === 'SUSPENSE') {
      suspense += elapsed;
      if (suspense >= 1) return finish();
    } else {
      carry += elapsed;
      let dirty = false;
      while (carry >= dt) {
        carry -= dt;
        for (const event of game.step()) {
          contact(event);
          if (event.kind === 'out') dirty = true;
        }
        if (game.tick % 9 === 0) dirty = true;
        if (game.alive.length === game.goal) {
          setPhase('SUSPENSE');
          break;
        }
      }
      if (dirty) ranking();
      els.timerValue.textContent = game.time.toFixed(3);
      const left = game.nextWave - game.tick;
      els.warning.textContent =
        phase === 'SUSPENSE'
          ? ''
          : left <= 60
            ? '압력파 ' + (left * dt).toFixed(1) + '초'
            : game.pulse
              ? '압력파!'
              : phase === 'RUSH'
                ? '가속 모드'
                : '';
    }
    DiskArena.draw(game, false, elapsed);
    frame = requestAnimationFrame(loop);
  }
  function finish() {
    frame = 0;
    setPhase('COMPLETE');
    lock(false);
    const best = game.alive;
    els.callout.textContent = '최종 생존 · ' + best.map((p) => p.label).join(', ');
    lastResult = [
      '🥏 PLAYPICK 네온 원판 밀치기',
      ...best.map((p) => '🏆 ' + p.rank + '위. ' + p.label + ' · 생존'),
      ...game.out
        .slice()
        .reverse()
        .map((p) => p.rank + '위. ' + p.label + ' · ' + format(p.eliminatedAt)),
      format(game.time) + ' · 충돌 ' + game.impacts + '회 · 압력파 ' + game.waves + '회',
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
      row.lastChild.textContent = '충돌 ' + p.hits + '회';
      els.podium.append(row);
    }
    els.resultTime.textContent = format(game.time);
    els.resultImpacts.textContent = game.impacts;
    els.resultWaves.textContent = game.waves;
    els.help.close();
    els.result.showModal();
    els.result.querySelector('.sheet').scrollTop = 0;
    els.resultCloseButton.focus({ preventScroll: true });
    [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.36, 0.11 * i));
    if (!reduced.matches) celebrate();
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
    if (game) DiskArena.draw(game, phase === 'READY');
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
    if (sound) tone(640, 640, 0.1);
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
