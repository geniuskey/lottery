(() => {
  'use strict';
  const MAX = 60,
    step = 1 / 60;
  const els = Object.fromEntries([...document.querySelectorAll('[id]')].map((el) => [el.id, el]));
  const qa = new URLSearchParams(location.search).has('qa');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const seed = new SeededDraw('devil-v3');
  const format = (time) => time.toFixed(3) + 's';
  let battle,
    settings,
    sound = true,
    running = false,
    finished = false,
    lastResult = '';
  let focus = 0;
  let frame, previous, carry, clock, delay, party, toastTimer, freeze;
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
    return battle.alive.sort((a, b) => b.hp - a.hp);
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
    const fast = battle.time >= 10;
    status(d.final ? 'FINAL' : fast ? 'FEVER' : 'LIVE', hint);
    els.warning.querySelector('span').textContent = (fast && !d.final ? '가속 · ' : '') + title;
    els.warning.style.setProperty('--accent', DevilArena.accents[d.attack]);
  }
  function update() {
    let dirty = false,
      hit = '';
    for (const e of battle.step()) {
      if (e.type === 'aim') {
        announce();
        dirty = true;
      }
      if (e.type === 'launch') dirty = true;
      DevilArena.contact(e, battle.boss);
      if (e.type === 'hit') {
        dirty = true;
        if (!reduced.matches) freeze = Math.max(freeze, e.p.alive ? 0.022 : 0.059);
        if (!e.p.alive) {
          hit = 'ko';
          els.callout.textContent =
            e.p.name + ' 탈락 · ' + (battle.players.length - battle.out.length) + '명 생존';
        } else if (!hit) hit = 'hit';
      } else play(e.type);
    }
    if (hit) play(hit);
    if (battle.done) {
      finished = true;
      delay = 0.96;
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
      while (carry >= step && !finished) {
        carry -= step;
        if (freeze > 0) freeze -= step;
        else update();
      }
      const d = battle.boss;
      els.warning.classList.toggle('visible', !finished && ['AIMING', 'DASHING', 'WAVE'].includes(d.state));
      els.warning.querySelector('i').style.transform =
        'scaleX(' + (d.state === 'AIMING' ? 1 - d.stateTimer / d.charge : 1) + ')';
      els.time.textContent = battle.time.toFixed(3);
    } else if (finished) {
      delay -= dt;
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
    const best = leaders();
    lastResult = [
      '😈 악마로부터 살아남기',
      '🏆 생존자',
      ...best.map((p) => p.name + ' · HP ' + p.hp),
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
      row.lastChild.textContent = 'HP ' + p.hp;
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
    play('win');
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
