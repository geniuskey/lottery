(() => {
  'use strict';
  const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map((el) => [el.id, el]));
  const { participantsInput: input, winnerCountInput: goal, speed, game: screen } = ui;
  const normalHint = ui.hint.textContent;
  const mobile = matchMedia('(max-width:800px), (max-height:540px) and (max-width:1024px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const format = (t) => t.toFixed(3) + '초';
  let sound = true,
    audio,
    lastBeat,
    lastNote;
  let game,
    labels,
    seed,
    hash,
    focusId,
    generation = 0;
  let paused = false,
    frame = 0,
    last = 0,
    carry = 0,
    party = 0,
    toastTimer;
  const rows = new Map();

  function restore() {
    try {
      input.value = localStorage.getItem('chairGame_participants') ?? input.value;
      goal.value = localStorage.getItem('chairGame_winnerCount') || '1';
      speed.value = localStorage.getItem('chairGame_speed') || '1';
      sound = localStorage.getItem('chairGame_sound') !== 'false';
    } catch {}
    if (!goal.value) goal.value = '1';
    if (!speed.value) speed.value = '1';
  }

  function save() {
    try {
      localStorage.setItem('chairGame_participants', input.value);
      localStorage.setItem('chairGame_winnerCount', goal.value);
      localStorage.setItem('chairGame_speed', speed.value);
      localStorage.setItem('chairGame_sound', sound);
    } catch {}
  }

  function enableAudio() {
    if (!sound) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      audio ??= new Audio();
      audio.resume().catch(() => {});
    } catch {}
  }

  function soundButton() {
    ui.soundToggle.title = sound ? '소리 끄기' : '소리 켜기';
    ui.soundToggle.setAttribute('aria-label', ui.soundToggle.title);
    ui.soundToggle.setAttribute('aria-pressed', String(sound));
    ui.soundToggle.querySelector('use').setAttribute('href', sound ? '#speaker' : '#mute');
  }

  function tone(hz, duration, gain = 0.075, type = 'sine', delay = 0, end = hz) {
    if (!audio || !sound) return;
    const t = audio.currentTime + delay;
    const osc = audio.createOscillator(),
      volume = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + duration);
    volume.gain.setValueAtTime(0, t);
    volume.gain.linearRampToValueAtTime(gain, t + 0.007);
    volume.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(volume).connect(audio.destination);
    osc.start(t);
    osc.stop(t + duration);
  }

  // Schedule notes from the simulation clock so pause, tempo and playback stay in sync.
  const melody = [523, 659, 784, 988, 880, 784, 659, 392, 440, 523, 659, 784, 587, 659, 523, 392];
  function music() {
    const beat = Math.floor((game.age * game.bpm) / (Chairs.HZ * 30));
    if (beat === lastBeat) return;
    lastBeat = beat;
    const i = (beat + (game.round - 1) * 4) % melody.length;
    tone(melody[i], 0.21 / speed.value, 0.085, 'triangle');
    if (!(beat % 2)) {
      tone(156, 0.16, 0.16, 'sine', 0, 46);
      tone([131, 110, 147, 98][Math.floor(i / 4)], 0.26, 0.11, 'triangle');
    }
  }

  function makeRow(p, winner = false) {
    const row = document.createElement(winner ? 'div' : 'button');
    row.className = winner ? 'winner' : 'row';
    row.innerHTML = winner
      ? '<canvas></canvas><span class="name"></span>'
      : '<span class="no"></span><canvas></canvas><span class="name"></span><span class="state"></span>';
    row.title = p.label;
    row.querySelector('.name').textContent = p.label;
    if (!winner) {
      row.firstElementChild.textContent = p.id + 1;
      row.title = p.label + ' · 무대에서 강조하기';
      row.onclick = () => {
        focusId = focusId === p.id ? undefined : p.id;
        ranking(false);
        Stage.draw(game, focusId);
        if (focusId !== undefined && mobile.matches) screen.scrollIntoView({ block: 'start' });
      };
    }
    Stage.portrait(row.querySelector('canvas'), p.id);
    return row;
  }

  function ranking(build) {
    const list = ui.rankingList;
    if (build) {
      rows.clear();
      list.replaceChildren();
      for (const p of game.players) {
        const row = makeRow(p);
        rows.set(p.id, row);
        list.append(row);
      }
      list.scrollTop = 0;
    }
    const over = game.phase === 'done' || (game.final && game.phase === 'settle');
    const order = [...game.alive, ...game.players.filter((p) => p.out).sort((a, b) => b.out - a.out)];
    order.forEach((p, i) => {
      const row = rows.get(p.id);
      if (list.children[i] !== row) list.insertBefore(row, list.children[i]);
      row.disabled = !!p.out;
      row.setAttribute('aria-pressed', String(!p.out && p.id === focusId));
      row.className = 'row ' + (p.out ? 'out' : over ? 'champion' : p.seat ? 'safe' : '');
      const state = p.out
        ? p.out + 'R 탈락'
        : over
          ? '우승'
          : p.seat
            ? '착석'
            : game.phase === 'ready'
              ? '대기'
              : game.phase === 'dance'
                ? '댄스 중'
                : '자리 찾는 중';
      if (row.lastChild.textContent !== state) row.lastChild.textContent = state;
    });
  }

  function update(build = false) {
    const { phase, round, count, alive, seats, filled, bpm, final } = game;
    const ready = phase === 'ready',
      done = phase === 'done',
      active = !ready && !done;
    const lost = game.lost || [];
    const knocked = lost.length <= 3 ? lost.map((p) => p.label).join(', ') : lost.length + '명';
    const messages = {
      ready: '음악이 멈추면 빈 의자를 차지하세요!',
      dance: (final ? '결승전 · ' : '') + bpm + ' BPM · ' + (count - seats.length) + '명 탈락 예정',
      stop: '음악이 멈췄어요! 빈 의자 ' + seats.length + '개',
      rush: '빈 의자 ' + (seats.length - filled) + '개 남았어요!',
      settle: knocked + ' 탈락 · ' + alive.length + '명 생존',
      done: '우승  ' + alive.map((p) => p.label).join(', '),
    };
    const signals = {
      ready: '',
      dance: final ? 'FINAL ROUND' : round >= 3 ? 'SPEED UP!' : 'DANCE!',
      stop: 'STOP!',
      rush: '의자 뺏기!',
      settle: final ? 'WINNER!' : alive.length + '명 생존',
      done: 'WINNER!',
    };
    const mode = paused ? 'PAUSE' : phase === 'settle' ? 'OUT' : phase.toUpperCase();
    screen.dataset.phase = mode;
    ui.gameCanvas.dataset.state = phase;
    ui.mode.textContent = mode;
    ui.livePill.textContent = active && !paused ? 'LIVE' : mode;
    ui.signal.textContent = paused ? 'PAUSE' : signals[phase];
    ui.callout.textContent = paused ? '일시정지 중' : messages[phase];
    ui.callout.title = ui.callout.textContent;
    ui.round.textContent = String(round || 1).padStart(2, '0');
    ui.alive.textContent = alive.length;
    ui.free.textContent = count < 2 ? '–' : seats.length - filled;
    input.disabled = goal.disabled = active;
    ui.copyResultBtn.disabled = !done;
    ui.startBtn
      .querySelector('path')
      .setAttribute('d', active && !paused ? 'M5 3h5v18H5zM14 3h5v18h-5z' : 'M6 3v18l14-9Z');
    ui.stageControl.textContent = ui.startBtn.lastElementChild.textContent = active
      ? paused
        ? '계속하기'
        : '일시정지'
      : done
        ? '새로 추첨하기'
        : '게임 시작';
    ranking(build);
  }

  async function reset() {
    const version = ++generation;
    cancelAnimationFrame(frame);
    paused = false;
    ui.result.close();
    const parsed = Chairs.roster(input.value);
    labels = parsed.labels;
    for (const option of goal.options) option.disabled = +option.value >= labels.length && +option.value > 1;
    if (+goal.value >= labels.length) goal.value = String(Math.max(1, labels.length - 1));
    save();
    const error = parsed.overflow
      ? '최대 60명까지 참여할 수 있어요.'
      : labels.length < 2
        ? '참가자를 2명 이상 입력해 주세요.'
        : '';
    ui.count.textContent = (parsed.overflow ? '60+' : labels.length) + ' / 60';
    ui.hint.textContent = error || normalHint;
    ui.hint.classList.toggle('error', !!error);
    ui.stageControl.disabled = ui.startBtn.disabled = true;
    ui.proof.textContent = '';
    focusId = undefined;
    Stage.clear();
    const salt = crypto.getRandomValues(new Uint32Array(1))[0];
    const data = new TextEncoder().encode(JSON.stringify(['chair-v2', labels, +goal.value, salt]));
    // HTTP previews on a LAN may not expose SubtleCrypto.
    const digest = crypto.subtle
      ? new DataView(await crypto.subtle.digest('SHA-256', data)).getUint32(0)
      : data.reduce((a, b) => Math.imul(a ^ b, 16777619), 2166136261) >>> 0;
    if (version !== generation) return;
    seed = digest;
    hash = seed.toString(16).padStart(8, '0').toUpperCase();
    ui.proof.textContent = 'HASH ' + hash;
    game = Chairs.match(labels, +goal.value, seed);
    update(true);
    ui.stageControl.disabled = ui.startBtn.disabled = !!error;
    Stage.draw(game, focusId);
  }

  function begin() {
    ui.result.close();
    game = Chairs.match(labels, +goal.value, seed);
    game.start();
    last = carry = 0;
    lastBeat = lastNote = -1;
    update();
    ui.rankingList.scrollTop = 0;
    if (mobile.matches)
      screen.scrollIntoView({ block: 'start', behavior: reduce.matches ? 'instant' : 'smooth' });
    frame = requestAnimationFrame(loop);
  }

  function pause(value) {
    paused = value;
    cancelAnimationFrame(frame);
    last = 0;
    update();
    if (!paused) frame = requestAnimationFrame(loop);
  }

  function loop(now) {
    const { phase, filled, age } = game;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    carry += dt * Chairs.HZ * +speed.value;
    while (carry >= 1) {
      game.step();
      carry--;
    }
    if (phase !== game.phase || filled !== game.filled) {
      if (game.phase === 'stop') tone(740, 0.32, 0.13, 'triangle', 0, 185);
      if (game.filled > filled && game.ticks - lastNote > 6) {
        tone(530, 0.17, 0.1, 'sine', 0, 1110);
        lastNote = game.ticks;
      }
      if (game.phase === 'dance') lastBeat = -1;
      if (game.phase === 'settle') tone(330, 0.19, 0.12, 'triangle', 0, 74);
      update();
    }
    if (game.phase === 'settle') {
      // One thump per wave of landings, even when several physics steps share a frame.
      const hit = game.lost.find(({ fall }) => fall.landedAt > age);
      if (hit && game.ticks - lastNote > 0.1 * Chairs.HZ * +speed.value) {
        const first = hit.fall.hits === 1;
        tone(first ? 148 : 190, first ? 0.15 : 0.09, first ? 0.15 : 0.07, 'sine', 0, 48);
        lastNote = game.ticks;
      }
    }
    if (game.phase === 'dance') music();
    Stage.draw(game, focusId);
    if (game.phase === 'done') finish();
    else frame = requestAnimationFrame(loop);
  }

  function celebrate() {
    if (reduce.matches) return;
    const canvas = ui.celebration;
    const g = canvas.getContext('2d');
    const dots = Array.from({ length: 145 }, (_, i) => ({
      x: Math.random(),
      y: -Math.random(),
      speed: 0.29 + Math.random() * 0.48,
      color: ['#ffda45', '#fa4988', '#32fff1', '#ab8eff', '#fff'][i % 5],
    }));
    const start = performance.now();
    function draw(now) {
      if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
        canvas.width = innerWidth;
        canvas.height = innerHeight;
      }
      g.clearRect(0, 0, innerWidth, innerHeight);
      const t = (now - start) / 1000;
      for (const p of dots) {
        g.fillStyle = p.color;
        g.fillRect(
          p.x * innerWidth + 27 * Math.sin(p.y * 30 + t * 3),
          (p.y + p.speed * t) * innerHeight,
          8,
          12 * Math.cos(t * 6 + p.x * 11),
        );
      }
      if (t < 7 && ui.result.open) party = requestAnimationFrame(draw);
    }
    party = requestAnimationFrame(draw);
  }

  function finish() {
    ui.podium.replaceChildren(...game.alive.map((p) => makeRow(p, true)));
    ui.resultTime.textContent = format(game.time);
    ui.resultRound.textContent = game.round;
    ui.resultCount.textContent = game.players.length + '명';
    ui.result.showModal();
    ui.result.querySelector('.sheet').scrollTop = 0;
    [523, 659, 784, 1047, 1319].forEach((hz, i) => tone(hz, 0.44, 0.1, 'triangle', i * 0.11));
    celebrate();
  }

  async function copyResult() {
    const lines = ['의자 뺏기 · ' + game.round + '라운드 · ' + format(game.time), 'HASH ' + hash, '', '우승'];
    for (const p of game.alive) lines.push(p.label + ' · ' + format(p.satAt) + ' 착석');
    for (let i = game.round; i > 0; i--) {
      lines.push('', i + '라운드 탈락', ...game.players.filter((p) => p.out === i).map((p) => p.label));
    }
    const target = ui.result.open ? ui.resultCopy : ui.copyResultBtn;
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      ui.toast.textContent = '전체 결과를 복사했어요.';
    } catch {
      ui.toast.textContent = '복사할 수 없어요. 클립보드 권한을 확인해 주세요.';
    }
    target.parentElement.append(ui.toast);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (ui.toast.textContent = ''), 2100);
  }

  input.oninput = goal.onchange = reset;
  speed.onchange = save;
  ui.soundToggle.onclick = () => {
    sound = !sound;
    soundButton();
    if (sound) enableAudio();
    else audio?.suspend().catch(() => {});
    save();
  };
  ui.stageControl.onclick = () => ui.startBtn.click();
  ui.helpClose.onclick = () => ui.help.close();
  ui.resetBtn.onclick = reset;
  ui.startBtn.onclick = async () => {
    enableAudio();
    if (game.phase === 'done') {
      const version = generation + 1;
      await reset();
      if (generation !== version || ui.startBtn.disabled) return;
    }
    if (game.phase === 'ready') begin();
    else pause(!paused);
  };
  ui.replay.onclick = begin;
  ui.copyResultBtn.onclick = ui.resultCopy.onclick = copyResult;
  ui.resultClose.onclick = () => ui.result.close();
  ui.result.onclose = () => cancelAnimationFrame(party);
  for (const dialog of [ui.result, ui.help])
    dialog.onclick = (e) => {
      if (e.target === dialog) dialog.close();
    };
  ui.fullscreen.onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (screen.requestFullscreen) {
      try {
        await screen.requestFullscreen();
      } catch {
        screen.classList.toggle('expanded');
      }
    } else screen.classList.toggle('expanded');
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') screen.classList.remove('expanded');
  });
  const active = () => game && !['ready', 'done'].includes(game.phase);
  function suspend() {
    if (!active() || paused) return;
    cancelAnimationFrame(frame);
    last = 0;
    if (!document.hidden && !ui.help.open) frame = requestAnimationFrame(loop);
  }
  document.addEventListener('visibilitychange', suspend);
  ui.helpBtn.onclick = () => {
    ui.help.showModal();
    suspend();
  };
  ui.help.onclose = suspend;
  new ResizeObserver(() => {
    Stage.resize();
    if (game) Stage.draw(game, focusId);
  }).observe(ui.stage);
  restore();
  soundButton();
  Stage.portrait(ui.badge);
  reset();
})();
