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
    shown = 0;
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

  // Everything meets in one bus with a limiter, so that a crowd cannot overload the speakers.
  let bus, noise;
  function wire() {
    if (bus) return;
    bus = audio.createGain();
    bus.gain.value = 0.85;
    const limit = audio.createDynamicsCompressor();
    limit.threshold.value = -14;
    limit.ratio.value = 8;
    limit.attack.value = 0.003;
    bus.connect(limit).connect(audio.destination);
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  function tone(hz, duration, gain, type = 'sine', delay = 0, end = hz, attack = 0.007) {
    if (!audio || !sound) return;
    wire();
    const t = audio.currentTime + delay;
    const osc = audio.createOscillator(),
      volume = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + duration);
    volume.gain.setValueAtTime(0, t);
    volume.gain.linearRampToValueAtTime(gain, t + attack);
    volume.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(volume).connect(bus);
    osc.start(t);
    osc.stop(t + duration);
  }
  function hiss(from, to, duration, gain, delay = 0, q = 0.8, attack = 0.003) {
    if (!audio || !sound) return;
    wire();
    const t = audio.currentTime + delay,
      src = audio.createBufferSource(),
      filter = audio.createBiquadFilter(),
      volume = audio.createGain();
    src.buffer = noise;
    src.loop = true;
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + duration);
    volume.gain.setValueAtTime(0, t);
    volume.gain.linearRampToValueAtTime(gain, t + attack);
    volume.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter).connect(volume).connect(bus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + duration);
  }
  const crowd = (gain, length = 1.5) => {
    hiss(700, 1250, length, gain, 0, 0.8, length * 0.3);
    hiss(1900, 1500, length * 0.9, gain * 0.4, 0, 1.4, length * 0.25);
  };
  const heard = {};
  function room(key, gapMs) {
    const now = performance.now();
    if (now - (heard[key] ?? -1e4) < gapMs) return false;
    heard[key] = now;
    return true;
  }

  // Notes follow the simulation clock, so pause, tempo and slow motion stay in sync.
  const melody = [523, 659, 784, 988, 880, 784, 659, 392, 440, 523, 659, 784, 587, 659, 523, 392];
  const uneasy = [440, 0, 523, 0, 494, 0, 440, 0, 415, 0, 523, 0, 494, 0, 415, 0];
  function music() {
    if (game.hush > 0) return;
    const beat = Math.floor((game.age * game.bpm) / (Chairs.HZ * 30));
    if (beat === lastBeat) return;
    lastBeat = beat;
    if (game.final) {
      // A music box over a heartbeat, higher with every lap.
      const lift = 2 ** (Math.min(5, Math.floor(beat / 6)) / 12),
        hz = uneasy[beat % 16];
      if (hz) {
        tone(hz * 2 * lift, 0.42, 0.075, 'triangle');
        tone(hz * 4 * lift, 0.25, 0.03);
      }
      if (beat % 4 < 2) tone(82, 0.2, beat % 4 ? 0.16 : 0.26, 'sine', 0, 44);
      if (beat % 2) hiss(7000, 7600, 0.04, 0.05);
      return;
    }
    const i = (beat + (game.round - 1) * 4) % melody.length;
    tone(melody[i], 0.21 / speed.value, 0.085, 'triangle');
    if (game.round > 1 && beat % 4 === 3) tone(melody[i] * 1.5, 0.12, 0.04, 'square');
    hiss(7500, 8200, 0.045, beat % 2 ? 0.1 : 0.05);
    if (!(beat % 2)) {
      tone(156, 0.16, 0.24, 'sine', 0, 46);
      tone([131, 110, 147, 98][Math.floor(i / 4)], 0.26, 0.13, 'triangle');
      if (beat % 4 === 2) hiss(2200, 1500, 0.12, 0.2);
    }
  }
  function tense() {
    // No music in the last struggle, only a heart that gets faster.
    if (!game.duel || game.phase !== 'rush') return;
    const beat = Math.floor((game.duel.t * (1.7 + game.duel.t * 0.22)) * 2);
    if (beat === lastBeat) return;
    lastBeat = beat;
    if (beat % 4 < 2) tone(76, 0.22, beat % 4 ? 0.26 : 0.42, 'sine', 0, 40);
    if (beat % 4 === 0) tone([659, 622, 698, 740][(beat >> 2) % 4], 0.5, 0.05, 'triangle');
  }
  function hear(e) {
    switch (e.type) {
      case 'round':
        if (e.final) [523, 587, 659].forEach((hz, i) => tone(hz, 0.22, 0.07, 'sawtooth', i * 0.14));
        break;
      case 'nudge':
        if (room('nudge', 80)) {
          tone(170, 0.12, 0.24, 'sine', 0, 70);
          tone(620, 0.12, 0.05, 'square', 0, 480);
        }
        break;
      case 'hush':
        // The needle is torn off the record.
        hiss(900, 4200, 0.16, 0.4, 0, 3);
        hiss(4200, 500, 0.16, 0.34, 0.1, 3);
        break;
      case 'resume':
        hiss(500, 2600, 0.14, 0.22, 0, 3);
        tone(392, 0.16, 0.08, 'triangle', 0, 784);
        break;
      case 'trip':
        if (room('trip', 90)) tone(480, 0.3, 0.09, 'triangle', 0, 130);
        break;
      case 'stop':
        hiss(1200, 5200, 0.12, 0.46, 0, 3);
        hiss(5200, 300, 0.22, 0.4, 0.08, 3);
        tone(740, 0.32, 0.15, 'triangle', 0.02, 185);
        crowd(0.12, 1.2);
        break;
      case 'sit':
        if (room('sit', 60)) {
          tone(530, 0.17, 0.11, 'sine', 0, 1110);
          tone(130, 0.12, 0.16, 'sine', 0, 70);
        }
        break;
      case 'squeeze':
      case 'duel':
        if (room('squeeze', 90)) tone(260, 0.18, 0.13, 'sawtooth', 0, 330);
        if (e.type === 'duel') {
          lastBeat = -1;
          crowd(0.26, 2);
        }
        break;
      case 'push':
        if (room('push', 70)) {
          tone(150, 0.11, e.long ? 0.34 : 0.2, 'sine', 0, 60);
          hiss(1400, 300, 0.08, e.long ? 0.3 : 0.16);
        }
        break;
      case 'yank':
        if (room('yank', 90)) {
          hiss(600, 2600, 0.2, 0.3, 0, 2);
          tone(110, 0.2, 0.3, 'sine', 0.12, 45);
        }
        break;
      case 'spill':
        for (const d of [0, 0.09]) {
          tone(130, 0.2, 0.36, 'sine', d, 45);
          tone(700, 0.3, 0.08, 'triangle', d, 150);
        }
        crowd(0.34, 1.4);
        break;
      case 'again':
        tone(260, 0.2, 0.14, 'sawtooth', 0, 420);
        tone(140, 0.14, 0.3, 'sine', 0, 60);
        break;
      case 'slide':
        if (room('slide', 90)) hiss(2400, 600, 0.42, 0.24, 0, 1.5);
        break;
      case 'save':
        if (room('save', 120)) {
          [784, 1047].forEach((hz, i) => tone(hz, 0.16, 0.1, 'triangle', i * 0.07));
          if (e.long) crowd(0.26, 0.9);
        }
        break;
      case 'edge':
        for (let i = 0; i < 9; i++) tone(i % 2 ? 740 : 880, 0.11, 0.07, 'triangle', i * 0.15);
        crowd(0.2, 1.6);
        break;
      case 'slip':
        if (room('slip', 80)) {
          tone(700, 0.34, 0.12, 'triangle', 0, 120);
          tone(120, 0.18, 0.3, 'sine', 0.14, 45);
        }
        break;
      case 'whistle':
        for (const hz of [2100, 2230]) {
          tone(hz, 0.12, 0.05, 'square');
          tone(hz, 0.34, 0.05, 'square', 0.16);
        }
        tone(330, 0.19, 0.12, 'triangle', 0.1, 74);
        break;
      case 'win':
        [523, 659, 784, 1047, 1319].forEach((hz, i) => {
          tone(hz, 0.44, 0.1, 'triangle', 0.1 + i * 0.11);
          tone(hz / 2, 0.5, 0.06, 'sawtooth', 0.1 + i * 0.11);
        });
        crowd(0.42, 3);
    }
  }

  // ---------------------------------------------------------------- words
  // Picks the particle that fits the last syllable: 영수가, 영철이, Kim이.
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
  let line = { until: 0, level: 0 };
  // Higher levels interrupt; equal ones wait until the line has been readable.
  function say(text, level = 1, tint = '') {
    const now = performance.now();
    if (now < line.until && level <= line.level) return;
    line = { until: now + (level > 2 ? 1400 : 1000), level };
    ui.say.textContent = text;
    ui.say.className = tint;
    if (!reduce.matches)
      ui.say.animate(
        [
          { transform: 'translate(-50%,8px) scale(.96)', opacity: 0.2 },
          { transform: 'translate(-50%,0)', opacity: 1 },
        ],
        { duration: 160, easing: 'ease-out' },
      );
  }
  function react(e) {
    const name = game.players[e.id]?.label,
      other = game.players[e.on ?? e.by]?.label,
      few = game.count <= 12,
      mine = focusId !== undefined && [e.id, e.on, e.by].includes(focusId) ? 1 : 0;
    Stage.react(e, game);
    hear(e);
    switch (e.type) {
      case 'round':
        line = { until: 0, level: 0 };
        if (e.warm) say('몸풀기 한 판! 이번엔 모두 앉을 수 있어요', 2, 'cool');
        else if (e.final) say(e.seats === 1 ? '의자는 하나, 두 사람! 언제 멈출까요…' : '마지막 라운드! 한 명만 못 앉습니다', 4, 'gold');
        else if (e.n === 1) say('음악이 멈추면 의자를 차지하세요!', 2);
        else say('의자 ' + e.seats + '개, 사람 ' + e.count + '명!', 2);
        break;
      case 'nudge':
        if (few || mine) say(josa(name, '이/가') + ' 엉덩이로 ' + josa(other, '을/를') + ' 밀어냅니다!', 1 + mine);
        break;
      case 'hush':
        line.until = 0;
        say(e.ids.length > 3 || !few ? '멈췄…나요? 여럿이 달려듭니다!' : '멈췄…나요? ' + josa(e.ids.map((id) => game.players[id].label).join(', '), '이/가') + ' 튀어 나갑니다!', 3, 'cool');
        break;
      case 'resume':
        line.until = 0;
        say(pick(['속았죠! 음악은 계속됩니다', '가짜였습니다! 다시 춤추세요!']), 3, 'gold');
        break;
      case 'trip':
        if (few || mine) say(name + ', 서두르다 넘어졌습니다!', 4 + mine, 'hot');
        break;
      case 'stop':
        line.until = 0;
        say('진짜로 멈췄습니다!! 앉으세요!', 3, 'hot');
        break;
      case 'sit':
        if (e.left === 1 && game.alive.length - game.filled > 2 && few) say('빈 의자 하나 남았습니다!!', 3, 'hot');
        break;
      case 'squeeze':
        if (!few && !mine) say(pick(['곳곳에서 엉덩이 싸움입니다!', '한 의자에 둘씩! 밀고 당깁니다!']), 2, 'hot');
        else say(pick(['한 의자에 둘! ' + josa(name, '과/와') + ' ' + other + '!', josa(name, '이/가') + ' ' + other + '의 의자를 비집고 앉습니다!']), 3 + mine, 'hot');
        break;
      case 'save':
        if (few || mine || e.long) say(name + (e.long ? pick([', 떨어질 뻔했습니다!!', ', 손잡이를 잡고 버팁니다!!']) : ', 아슬아슬하게 버팁니다!'), e.long ? 6 : 3 + mine, 'gold');
        break;
      case 'spill':
        line.until = 0;
        say('둘 다 굴러떨어졌습니다!!', 8, 'hot');
        break;
      case 'again':
        line.until = 0;
        say('다시 의자로 뛰어듭니다!', 6, 'gold');
        break;
      case 'yank':
        if (few || mine) say(josa(name, '이/가') + ' 의자를 빼 버렸습니다! ' + other + ', 엉덩방아!', 4 + mine, 'hot');
        break;
      case 'slide':
        if (few || mine) say(name + ', 바닥을 미끄러져 갑니다!!', 4 + mine, 'gold');
        break;
      case 'slip':
        if (e.final) {
          line.until = 0;
          say(name + ', 미끄러졌습니다!!', 9, 'hot');
        } else if (few || mine) say(josa(other, '이/가') + ' ' + josa(name, '을/를') + ' 밀어냈습니다!', 4 + mine, 'hot');
        break;
      case 'duel':
        line.until = 0;
        say('엉덩이 반쪽씩! ' + josa(name, '과/와') + ' ' + other + '의 싸움!!', 5, 'hot');
        break;
      case 'push':
        if (e.long) say(josa(name, '이/가') + pick([' 밀어붙입니다!', ' 엉덩이로 밉니다!']), 1);
        break;
      case 'edge':
        line.until = 0;
        say('의자가 흔들립니다… 누가 떨어질까요!!', 8, 'cool');
        break;
      case 'whistle': {
        const out = e.ids.map((id) => game.players[id].label);
        line.until = 0;
        if (!out.length) say('모두 앉았습니다! 이제부터가 진짜입니다', 5, 'cool');
        else say(out.length <= 3 ? out.join(', ') + ' 탈락! ' + e.left + '명 남았습니다' : out.length + '명 탈락! ' + e.left + '명 남았습니다', 5, 'hot');
        break;
      }
      case 'win': {
        const names = e.ids.map((id) => game.players[id].label);
        line.until = 0;
        say(names.length === 1 ? josa(names[0], '이/가') + ' 마지막 의자의 주인입니다!' : names.length + '명이 끝까지 자리를 지켰습니다!', 10, 'gold');
      }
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
    const over = game.phase === 'done' || game.phase === 'win';
    const order = [...(over ? game.alive : game.alive.slice().sort((a, b) => !!b.seat - !!a.seat || a.id - b.id)), ...game.players.filter((p) => p.out).sort((a, b) => b.out - a.out || a.id - b.id)];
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
              : p.state === 'down'
                ? '넘어짐!'
                : game.phase === 'dance'
                  ? '댄스 중'
                  : p.state === 'push'
                    ? '자리 다툼!'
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
    const hush = game.hush > 0;
    const messages = {
      ready: '음악이 멈추면 빈 의자를 차지하세요!',
      dance: game.warm ? '몸풀기 · 탈락 없음' : (final ? '결승 · ' : bpm + ' BPM · ') + (count - seats.length) + '명 탈락 예정',
      rush: game.duel ? '의자 하나에 두 사람!' : seats.length - filled ? '빈 의자 ' + (seats.length - filled) + '개 남았어요!' : '모든 의자가 찼어요!',
      settle: lost.length ? knocked + ' 탈락 · ' + alive.length + '명 생존' : '전원 생존',
      win: '우승  ' + alive.map((p) => p.label).join(', '),
      done: '우승  ' + alive.map((p) => p.label).join(', '),
    };
    const signals = {
      ready: '',
      dance: hush ? '…?' : final ? '결승!' : game.warm ? '몸풀기' : round >= 3 ? 'SPEED UP!' : 'DANCE!',
      rush: game.duel ? '마지막 의자!' : game.age < Chairs.HZ * 0.75 ? 'STOP!' : '의자 뺏기!',
      settle: alive.length + '명 생존',
      win: alive.length === 1 ? alive[0].label + ' 우승!' : '우승!',
      done: '',
    };
    const mode = paused ? 'PAUSE' : phase === 'settle' ? 'OUT' : phase === 'win' ? 'WINNER' : phase === 'rush' && game.age < Chairs.HZ * 0.75 ? 'STOP' : phase.toUpperCase();
    screen.dataset.phase = mode;
    ui.gameCanvas.dataset.state = phase;
    ui.mode.textContent = mode;
    ui.livePill.textContent = paused ? '일시정지' : active ? '진행 중' : phase === 'ready' ? '대기 중' : '종료';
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
    const parsed = Roster.parse(input.value, 60);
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
    ui.say.textContent = '';
    const salt = crypto.getRandomValues(new Uint32Array(1))[0];
    const data = new TextEncoder().encode(JSON.stringify(['chair-v3', labels, +goal.value, salt]));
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
    Stage.clear();
    line = { until: 0, level: 0 };
    ui.say.textContent = '';
    game.start();
    last = carry = shown = 0;
    lastBeat = -1;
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

  Pace.watch(Stage.resize);
  function loop(now) {
    Pace.tick(now);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    carry += dt * Chairs.HZ * +speed.value * game.slow;
    let dirty = false;
    while (carry >= 1 && game.phase !== 'done') {
      const slow = game.slow,
        phase = game.phase;
      Stage.keep(game);
      game.step();
      carry--;
      for (const e of game.events.splice(0)) {
        react(e);
        if (e.type !== 'push') dirty = true;
      }
      if (phase !== game.phase) {
        lastBeat = -1;
        dirty = true;
        shown = 0;
      }
      // Time left over from full speed must not rush through the slow part.
      if (game.slow < slow) carry *= game.slow / slow;
    }
    if (game.phase === 'dance') music();
    else tense();
    if ((dirty && now - shown > 70) || now - shown > 300) {
      shown = now;
      update();
    }
    Stage.draw(game, focusId, Math.min(1, carry));
    if (game.phase === 'done') {
      update();
      finish();
    } else frame = requestAnimationFrame(loop);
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
    celebrate();
  }

  async function copyResult() {
    const lines = ['의자 앉기 · ' + game.round + '라운드 · ' + format(game.time), 'HASH ' + hash, '', '우승'];
    for (const p of game.alive) lines.push(p.label + ' · 밀어내기 ' + p.won + '번 성공');
    for (let i = game.round; i > 0; i--) {
      lines.push('', i + '라운드 탈락', ...game.players.filter((p) => p.out === i).map((p) => p.label));
    }
    const target = ui.result.open ? ui.resultCopy : ui.copyResultBtn;
    ui.toast.textContent = (await Play.copy(lines.join('\n')))
      ? '전체 결과를 복사했어요.'
      : '복사할 수 없어요. 클립보드 권한을 확인해 주세요.';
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
