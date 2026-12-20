(() => {
  'use strict';
  const VERSION = '2.0.0',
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
    game,
    event,
    totalPasses,
    elapsed,
    cursor;
  let phase, running, frame, previous, tick, lastResult, resolveGame;
  let seed,
    hash,
    ready,
    nonce = 0;
  let sound = store.get('sound', 'true') !== 'false',
    party,
    toastTimer;
  const survivors = () => players.filter((p) => !p.out);
  function setPhase(p) {
    phase = els.game.dataset.phase = p;
    els.mode.textContent = els.livePill.textContent =
      { COMPLETE: 'FINAL', SUSPENSE: 'BOOM', LOCKED: 'READY' }[p] || p;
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
    els.startBtn.lastElementChild.textContent = value ? '게임 진행 중' : game ? '새 게임 시작' : '게임 시작';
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
    els.passes.textContent = totalPasses;
    const holding = event?.kind === 'hold' ? event.id : null;
    for (const p of players) {
      const row = p.row;
      row.classList.toggle('out', !!p.out);
      row.classList.toggle('hot', holding === p.id);
      row.lastChild.textContent = p.out
        ? p.rank + '위 · ' + format(p.out / 1000)
        : holding === p.id
          ? '폭탄 보유'
          : phase === 'READY'
            ? '대기'
            : phase === 'COMPLETE'
              ? '우승'
              : '생존';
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
    previous = elapsed = totalPasses = 0;
    cursor = -1;
    game = event = null;
    eliminated = [];
    lastResult = '';
    els.result.close();
    els.help.close();
    els.cue.textContent = els.round.textContent = '';
    els.round.classList.remove('rush');
    hud.classList.remove('hot');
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
    if (game && !replay) ready = prepareSeed();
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
        game = Relay.match(players, target, speed, seed);
        elapsed = -650;
        els.cue.textContent = 'GO!';
        els.callout.textContent = players.length + '명 참가 · 최종 생존자 ' + target + '명';
        frame = requestAnimationFrame(loop);
      });
    });
  }
  function enter(e) {
    event = e;
    const { kind, round, id, to } = e;
    const p = players[id];
    if (kind === 'launch') {
      els.cue.textContent = '';
      setPhase(round.rush ? 'RUSH' : 'LIVE');
      const final = round.n === game.rounds.length;
      els.round.textContent = final ? 'FINAL ROUND' : (round.rush ? 'RUSH · ' : '') + 'ROUND ' + round.n;
      els.round.classList.toggle('rush', round.rush);
      els.callout.textContent = players[to].label + '에게 첫 폭탄이 날아갑니다';
      tick = Infinity;
    } else if (kind === 'pass') {
      totalPasses++;
      p.passes = (p.passes || 0) + 1;
      els.callout.textContent = p.label + '  →  ' + players[to].label + ' 패스';
    } else if (kind === 'hold') {
      els.callout.textContent = p.label + ' · 폭탄 보유';
    } else {
      p.out = round.end;
      p.rank = round.alive.length;
      els.ranking.insertBefore(p.row, eliminated.at(-1)?.row || null);
      eliminated.push(p);
      els.callout.textContent = p.label + ' 탈락 · ' + p.rank + '위 · ' + format(p.out / 1000);
      if (round.n === game.rounds.length) setPhase('SUSPENSE');
    }
    RelaySound.play(kind, Arena.pan(round, id ?? to));
    ranking();
  }
  function loop(now) {
    if (!running) {
      if (!previous || now - previous >= 48) {
        Arena.draw(null, now);
        previous = now;
      }
      frame = requestAnimationFrame(loop);
      return;
    }
    elapsed += (previous ? clamp(now - previous, 0, 100) : 0) * (QA ? 75 : 1);
    previous = now;
    while (game.events[cursor + 1]?.start <= elapsed) enter(game.events[++cursor]);
    if (event) {
      const r = event.round,
        left = clamp(r.end - elapsed, 0, r.fuseMs);
      const urgent = left > 0 && left < 1450;
      els.fuseTime.textContent = (left / 1000).toFixed(3);
      els.fuseFill.style.transform = 'scaleX(' + left / r.fuseMs + ')';
      hud.classList.toggle('hot', urgent);
      const beat = Math.ceil(left / (urgent ? 170 : 500));
      if (left > 0 && beat !== tick) RelaySound.play(urgent ? 'urgent' : 'tick');
      tick = beat;
      if (elapsed >= game.durationMs) {
        Arena.draw(event, elapsed, true);
        finish();
        return;
      }
    }
    Arena.draw(event, elapsed);
    frame = requestAnimationFrame(loop);
  }
  function finish() {
    frame = 0;
    setPhase('COMPLETE');
    lock(false);
    ranking();
    const best = survivors();
    const duration = format(game.finishMs / 1000);
    els.callout.textContent = '최종 생존 · ' + best.map((p) => p.label).join(', ');
    lastResult = [
      '🏆 PLAYPICK 폭탄 돌리기 결과',
      ...best.map((p) => '우승 · ' + p.label + ' · 패스 ' + (p.passes || 0) + '회'),
      ...[...eliminated].reverse().map((p) => p.rank + '위 · ' + p.label + ' · ' + format(p.out / 1000)),
      game.rounds.length + '라운드 · 총 패스 ' + totalPasses + '회 · ' + duration,
      els.bombSpeed.selectedOptions[0].textContent + ' · HASH ' + hash + ' · v' + VERSION,
    ].join('\n');
    els.podium.replaceChildren();
    for (const p of best) {
      const row = document.createElement('div');
      row.className = 'winner';
      row.innerHTML = '<canvas></canvas><span class="name"></span><span class="status"></span>';
      Sprites.portrait(row.firstChild, p.id);
      row.children[1].textContent = p.label;
      row.lastChild.textContent = '패스 ' + (p.passes || 0) + '회';
      els.podium.append(row);
    }
    els.resultTime.textContent = duration;
    els.resultRounds.textContent = game.rounds.length;
    els.resultPasses.textContent = totalPasses;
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
    Arena.draw(event, elapsed, phase === 'COMPLETE');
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
        round: event?.round.n || 0,
        totalPasses,
        simulatedMs: Math.max(0, Math.min(elapsed, game?.finishMs || 0)),
        audit: structuredClone(game?.rounds.slice(0, eliminated.length) || []),
        players: players.map(({ id, label, out }) => ({ id, label, status: out ? 'eliminated' : 'active' })),
        pendingTimers: 0,
        resultOpen: els.result.open,
        currentHolderId: event?.kind === 'hold' ? event.id : null,
        inFlightTo: event?.to ?? null,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }),
    };
})();
