(() => {
  'use strict';
  const VERSION = '2.0.0',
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
    quietUntil = 0,
    resolveGame,
    nonce = 0;
  let sound = store.get('sound', 'true') !== 'false',
    toastTimer,
    party;
  const winners = () =>
    game ? [...game.alive].sort((a, b) => b.hp - a.hp || b.damage - a.damage || a.tie - b.tie) : [];
  function setPhase(p) {
    phase = p;
    els.game.dataset.phase = p;
    els.mode.textContent = { LOCKED: 'READY', RUMBLE: 'LIVE', SUSPENSE: 'K.O.', COMPLETE: 'FINAL' }[p] || p;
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
      status.textContent = f.active ? Math.ceil(f.hp) : f.reason === 'RING OUT' ? 'OUT' : 'KO';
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
    previous = carry = freeze = delay = clock = quietUntil = 0;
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
    previous = carry = freeze = quietUntil = clock = finishTime = 0;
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
        els.callout.textContent = players.length + '명 출전 · 최종 생존자 ' + winnerCount + '명';
        delay = QA ? 0 : 0.62;
        Ringside.bell();
        frame = requestAnimationFrame(loop);
      });
    });
  }
  function contact(e) {
    if (!QA) Ringside.play(e);
    if (e.kind === 'swing') return;
    Arena.hit(e);
    const ko = e.kind === 'ko';
    if (!QA && !reduced.matches)
      freeze = Math.max(freeze, ko ? 0.095 : e.heavy && game.alive.length < 10 ? 0.047 : 0);
    if (game.time < quietUntil && !ko) return;
    quietUntil = game.time + (ko ? 1 : e.crit ? 0.68 : 0.36);
    const move = Boxing.punches[e.type]?.name;
    els.callout.textContent = ko
      ? e.f.label +
        '  →  ' +
        e.b.label +
        ' · ' +
        (e.b.reason === 'RING OUT' ? '링아웃' : 'KO') +
        ' · ' +
        e.b.rank +
        '위'
      : e.block
        ? e.b.label + '의 가드!  ' + e.f.label + '의 ' + move + ' 방어'
        : e.f.label +
          '의 ' +
          (e.counter ? '카운터 ' : e.crit ? '강력한 ' : '') +
          move +
          '  →  ' +
          e.b.label +
          '  −' +
          Math.round(e.damage);
  }
  function loop(now) {
    let dt = previous ? clamp((now - previous) / 1000, 0, 0.1) : 0;
    previous = now;
    if (!running) {
      if (phase === 'READY' && (now - clock > 48 || !clock)) {
        clock = now;
        Arena.draw(players, now / 1000, 0.033, false, false);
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
      carry += dt * (QA ? 42 : 1);
      let dirty = false;
      while (carry >= Boxing.dt) {
        carry -= Boxing.dt;
        const events = game.step();
        for (const e of events) {
          contact(e);
          if (e.kind !== 'swing') dirty = true;
        }
        if (game.rush && phase === 'RUMBLE') setPhase('RUSH');
        if (game.alive.length <= winnerCount && !finishTime) {
          finishTime = game.time;
          setPhase('SUSPENSE');
        }
        if (finishTime && game.time >= finishTime + 1 - 1e-6) {
          finish();
          break;
        }
        if (freeze > 0) break;
      }
      if (dirty) ranking();
      els.time.textContent = (finishTime || game.time).toFixed(3);
    }
    Arena.draw(game.fighters, game.time, dt, true, !!finishTime);
    if (running) frame = requestAnimationFrame(loop);
  }
  function finish() {
    frame = 0;
    lock(false);
    setPhase('COMPLETE');
    const best = winners();
    els.callout.textContent = '최종 생존 · ' + best.map((f) => f.label).join(', ');
    lastResult = [
      '🥊 PLAYPICK 펀치 아레나',
      ...best.map(
        (f, i) =>
          i +
          1 +
          '위. ' +
          f.label +
          ' · HP ' +
          Math.ceil(f.hp) +
          ' · ' +
          f.kos +
          ' KO · 누적 피해량 ' +
          Math.round(f.damage),
      ),
      ...[...game.audit]
        .reverse()
        .map((a) => a.rank + '위. ' + a.label + ' · ' + a.reason + ' · ' + format(a.koTime)),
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
      row.lastChild.textContent = 'HP ' + Math.ceil(f.hp) + ' · ' + f.kos + ' KO';
      els.podium.append(row);
    }
    els.resultTime.textContent = format(finishTime);
    els.resultKOs.textContent = game.audit.length;
    els.resultMode.textContent = MODES[intensity].label;
    els.help.close();
    els.result.showModal();
    els.resultClose.focus({ preventScroll: true });
    Ringside.bell(3);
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
    Arena.draw(game?.fighters || players, game?.time || 0, 0, !!game, !!finishTime);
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
