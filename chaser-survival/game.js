(() => {
  'use strict';
  const VERSION = '2.2.0',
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
  let toastTimer, party;
  function setPhase(p) {
    phase = p;
    els.game.dataset.phase = p;
    els.mode.textContent = { LOCKED: 'READY', CHASE: 'LIVE', SUSPENSE: 'K.O.', COMPLETE: 'FINAL' }[p] || p;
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
    lock(false);
    els.toast.textContent = '';
    setPhase('READY');
    els.cue.textContent = '';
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
    delay = 0.65;
    ChaseAudio.cue();
    frame = requestAnimationFrame(loop);
  }
  function contact(e) {
    ChaseAudio.play(e);
    const { p, kind, type } = e;
    if (kind === 'rush') {
      setPhase('RUSH');
      els.callout.textContent = '가속 모드 · 술래의 추격 속도가 빨라집니다!';
      return;
    }
    if (kind === 'charge') {
      els.callout.textContent = '기습 돌진 → ' + p.label;
      return;
    }
    if (kind === 'dash' || kind === 'swing' || kind === 'slam') return;
    const name = Chase.punches[type].name;
    if (kind === 'windup') {
      els.callout.textContent = name + ' 준비 · 표적 ' + p.label;
      return;
    }
    Arena.hit(e);
    const ko = kind === 'ko';
    if (!reduced.matches) freeze = Math.max(freeze, ko ? 0.1 : e.heavy ? 0.06 : kind === 'hit' ? 0.032 : 0);
    els.callout.textContent =
      p.label +
      ' · ' +
      name +
      (ko ? ' KO · ' + p.rank + '위' : kind === 'miss' ? ' 회피!' : ' −' + e.damage + ' HP');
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
    } else if (freeze > 0) freeze -= dt;
    else if (finishTime) {
      suspense += dt;
      carry += dt;
      while (carry >= Chase.dt) {
        carry -= Chase.dt;
        game.stepFalls();
      }
      draw(dt);
      if (suspense >= 1) return finish();
    } else {
      if (phase === 'LOCKED') {
        setPhase('CHASE');
        els.cue.textContent = '';
      }
      carry += dt;
      let dirty = false;
      while (carry >= Chase.dt) {
        carry -= Chase.dt;
        const events = game.step();
        for (const e of events) contact(e);
        if (events.length || game.tick % 12 === 0) dirty = true;
        if (game.alive.length <= goal) {
          finishTime = game.time;
          carry = 0;
          setPhase('SUSPENSE');
          break;
        }
        if (freeze > 0) break;
      }
      if (dirty) ranking();
      els.time.textContent = game.time.toFixed(3);
      draw(dt);
    }
    frame = requestAnimationFrame(loop);
  }
  function finish() {
    lock(false);
    setPhase('COMPLETE');
    const best = game.winners();
    els.callout.textContent = '최종 생존 · ' + best.map((p) => p.label).join(', ');
    lastResult = [
      '👹 PLAYPICK 술래로부터 살아남기',
      '🏆 생존자',
      ...best.map((p, i) => i + 1 + '위. ' + p.label + ' · HP ' + p.hp + ' · 회피 ' + p.dodges + '회'),
      '탈락자',
      ...game.out
        .slice()
        .reverse()
        .map((p) => p.rank + '위. ' + p.label + ' · KO ' + format(p.koTime)),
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
      row.lastChild.textContent = 'HP ' + p.hp + ' · 회피 ' + p.dodges + '회';
      els.podium.append(row);
    });
    els.resultTime.textContent = format(finishTime);
    els.resultKOs.textContent = game.out.length;
    els.resultMode.textContent = hp;
    els.help.close();
    els.result.showModal();
    els.result.querySelector('.sheet').scrollTop = 0;
    els.resultClose.focus({ preventScroll: true });
    ChaseAudio.cue(true);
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
