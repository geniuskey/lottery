(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const qa = new URLSearchParams(location.search).has('qa');
  const STORAGE_PREFIX = 'playpick-bingo-';
  const storage = {
    get(key, fallback = '') {
      try {
        return localStorage.getItem(STORAGE_PREFIX + key) ?? fallback;
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(STORAGE_PREFIX + key, String(value));
      } catch {}
    },
  };
  const sound = {
    enabled: storage.get('sound', 'true') !== 'false',
    context: null,
    init() {
      if (!this.enabled) return;
      if (!this.context) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        this.context = new AudioContext();
        this.out = this.context.createGain();
        const limiter = this.context.createDynamicsCompressor();
        limiter.threshold.value = -12;
        limiter.ratio.value = 12;
        this.out.connect(limiter).connect(this.context.destination);
        this.hiss = this.context.createBuffer(1, this.context.sampleRate, this.context.sampleRate);
        const data = this.hiss.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.context.state === 'suspended') this.context.resume();
      this.out.gain.value = 1;
    },
    mute() {
      if (this.out) this.out.gain.value = 0;
    },
    envelope(volume, duration, at) {
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(volume, at + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
      gain.connect(this.out);
      return gain;
    },
    tone(frequency, duration = 0.08, type = 'sine', volume = 0.04, delay = 0, to = frequency) {
      if (!this.enabled) return;
      this.init();
      if (!this.context) return;
      const at = this.context.currentTime + delay;
      const oscillator = this.context.createOscillator();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, at);
      oscillator.frequency.exponentialRampToValueAtTime(to, at + duration);
      oscillator.connect(this.envelope(volume, duration, at));
      oscillator.start(at);
      oscillator.stop(at + duration + 0.02);
    },
    noise(duration, volume, frequency, delay = 0) {
      if (!this.enabled) return;
      this.init();
      if (!this.context) return;
      const at = this.context.currentTime + delay;
      const source = this.context.createBufferSource();
      const filter = this.context.createBiquadFilter();
      source.buffer = this.hiss;
      source.loop = true;
      filter.type = 'bandpass';
      filter.frequency.value = frequency;
      source.connect(filter).connect(this.envelope(volume, duration, at));
      source.start(at, Math.random() * 0.5);
      source.stop(at + duration + 0.02);
    },
    chord(notes, gap = 0.08, length = 0.26, volume = 0.05, type = 'triangle') {
      notes.forEach((note, i) => this.tone(note, length, type, volume, i * gap));
    },
    start() {
      this.chord([330, 495, 660], 0.07, 0.16);
    },
    call() {
      this.tone(720, 0.13, 'triangle', 0.05);
      this.tone(980, 0.1, 'sine', 0.035, 0.05);
    },
    line() {
      this.chord([784, 1047], 0.08, 0.22);
    },
    reach() {
      this.chord([440, 554, 659, 880], 0.07, 0.3, 0.06, 'square');
      this.tone(110, 0.9, 'sawtooth', 0.05, 0, 220);
    },
    special(kind) {
      if (kind === 'steal') this.chord([311, 294, 277, 233], 0.12, 0.2, 0.06, 'sawtooth');
      else this.chord([784, 988, 1175, 1568], 0.08, 0.3, 0.05);
    },
    snatch() {
      this.noise(0.28, 0.16, 1700);
      this.tone(900, 0.3, 'square', 0.05, 0, 180);
    },
    gift() {
      this.chord([1047, 1319, 1568], 0.06, 0.3, 0.045);
    },
    rattle() {
      for (let i = 0; i < 6; i++) this.noise(0.04, 0.09, 1800 + (i % 3) * 700, i * 0.055);
    },
    plop() {
      this.tone(190, 0.17, 'sine', 0.16, 0, 90);
      this.noise(0.05, 0.07, 900);
    },
    slip() {
      this.tone(320, 0.3, 'sine', 0.08, 0, 130);
    },
    tens(hot) {
      this.tone(hot ? 523 : 294, 0.3, 'triangle', 0.09);
      if (hot) this.tone(784, 0.4, 'triangle', 0.08, 0.09);
      this.noise(0.05, 0.12, 2400);
    },
    heart(force) {
      this.tone(74, 0.17, 'sine', 0.24 * force, 0, 42);
      this.tone(62, 0.19, 'sine', 0.19 * force, 0.19, 38);
    },
    beat(step, heat) {
      const root = [98, 98, 131, 117][(step >> 3) % 4];
      if (step % 2 === 0) this.tone(root, 0.17, 'triangle', 0.055);
      if (step % 4 === 2) this.tone(root * 2, 0.1, 'triangle', 0.028);
      if (heat > 0.5 || step % 2) this.noise(0.03, 0.022 + heat * 0.02, 6500);
    },
    miss() {
      this.tone(392, 0.2, 'triangle', 0.07);
      this.tone(311, 0.34, 'triangle', 0.07, 0.15, 262);
    },
    bingo() {
      this.chord([523, 659, 784, 1047], 0.08, 0.36, 0.07);
      this.noise(0.5, 0.08, 5200, 0.1);
    },
    win() {
      this.chord([523, 659, 784, 1047, 1319], 0.11, 0.5, 0.06);
      this.chord([262, 330, 392], 0, 1.3, 0.045);
    },
  };

  const settings = {
    participants: 'participants',
    winnerCount: 'winner-count',
    maxNumber: 'max-number',
    requiredLines: 'required-lines',
    speed: 'speed',
  };
  let legacy;
  try {
    legacy = JSON.parse(localStorage.getItem('bingoSettings'));
  } catch {}
  for (const [id, key] of Object.entries(settings)) {
    if (id === 'participants') {
      $(id).value = storage.get(key, $(id).value);
      continue;
    }
    const value = storage.get(key, legacy?.[id === 'requiredLines' ? 'bingoLines' : id]);
    if (Array.from($(id).options).some((o) => o.value === String(value))) $(id).value = value;
  }
  $('dynamicSort').checked = storage.get('dynamic-sort', String(legacy?.dynamicSort ?? true)) === 'true';

  const icon = (name) => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
  // Pick the particle by the final consonant: 영수가 / 영철이.
  function josa(word, pair) {
    const [closed, open] = pair.split('/');
    const last = word.trim().charCodeAt(word.trim().length - 1);
    let batchim = false;
    if (last >= 0xac00 && last <= 0xd7a3) batchim = (last - 0xac00) % 28 > 0;
    else if (/[013678LMNRlmnr]$/.test(word)) batchim = true;
    return word + (batchim ? closed : open);
  }
  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  const ears = [
    '<path d="M14 16 9 4M30 16l5-12" stroke-width="3"/><circle cx="9" cy="5" r="4"/><circle cx="35" cy="5" r="4"/>',
    '<ellipse cx="14" cy="12" rx="5" ry="11" transform="rotate(-22 14 12)"/><ellipse cx="30" cy="12" rx="5" ry="11" transform="rotate(22 30 12)"/>',
    '<path d="M7 22Q0 17 3 6L17 13M37 22Q44 17 41 6L27 13Z"/>',
    '<path d="M22 17V5" stroke-width="4"/><circle cx="22" cy="5" r="5"/><circle cx="4" cy="25" r="4"/><circle cx="40" cy="25" r="4"/>',
    '<circle cx="9" cy="13" r="8"/><circle cx="35" cy="13" r="8"/>',
    '<path d="M6 24 5 4Q11 5 17 13M38 24 39 4Q33 5 27 13"/>',
  ];
  function avatar(id) {
    const face = element('span', 'avatar');
    face.setAttribute('aria-hidden', 'true');
    face.innerHTML = `<svg viewBox="0 0 44 42">
      <g fill="var(--light)" stroke="var(--light)">${ears[id % 6]}
        <path d="M3 25Q4 10 22 10T41 25Q43 40 22 40T3 25"/>
      </g>
      <rect x="6" y="16" width="32" height="21" rx="11" fill="#181542"/>
      <path d="M15 23v4m14-4v4" stroke="white" stroke-width="4"/>
      <path d="${id % 2 ? 'M19 29q3 6 6 0Z' : 'M19 29q3 4 6 0'}" stroke="#fff" stroke-width="1.5" fill="none"/>
      <path d="M11 30h2m18 0h2" stroke="#ff759f" stroke-width="2"/>
      <path d="M13 15q4-3 8-3" stroke="#fff" opacity=".8" stroke-width="2.5" fill="none"/>
    </svg>`;
    return face;
  }

  let game, phase, seed, views, remaining, lastFrame, toastTimer, cue, undecided, leader;
  let beatAt = 0,
    beats = 0,
    bannerTimer;
  const newSeed = () =>
    crypto.getRandomValues(new Uint32Array(1))[0].toString(16).toUpperCase().padStart(8, '0');
  const active = () => ['DRAW', 'PAUSED', 'CHAMPION'].includes(phase);
  const formatTime = (ms) => (ms / 1000).toFixed(3) + '초';
  function toast(message) {
    $('toast').textContent = message;
    $('toast').showPopover();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').hidePopover(), 2200);
  }

  function createView(b) {
    const card = element('button', 'board theme' + (b.id % 6));
    card.title = b.label + ' 카드 보기';
    const top = element('span', 'cardHead');
    const progress = element('span', 'progress');
    const status = element('span', 'status');
    top.append(avatar(b.id), element('b', 'name', b.label), status, progress);
    const grid = element('span', 'cells');
    const cells = b.grid.map((n) => {
      const cell = element('span', n ? 'cell' : 'cell free', n);
      if (n === 100) cell.classList.add('hundred');
      if (!n) cell.innerHTML = icon('star');
      grid.append(cell);
      return cell;
    });
    card.append(top, grid);
    const row = element('button', 'row theme' + (b.id % 6));
    row.title = card.title;
    const rank = element('span', 'rank');
    const score = element('span', 'score');
    const hits = element('span', 'hits');
    hits.title = '가운데 별을 포함해 채운 칸';
    const meter = element('span', 'meter');
    for (let i = 0; i < game.requiredLines; i++) meter.append(element('i', ''));
    row.append(rank, avatar(b.id), element('b', 'name', b.label), hits, meter, score);
    card.onclick = row.onclick = () => showDetail(b);
    return { card, row, cells, rank, status, progress, hits, score, meter };
  }

  function paint(b, number) {
    const v = views[b.id];
    const lines = b.complete.length;
    // Tied cards keep their secret until the extra balls have been turned over.
    const tied = undecided?.playoff.some((p) => p.id === b.id);
    const won = b.winnerRank > 0 && !tied;
    const waiting = !b.winnerRank && b.winningNumbers.length > 0;
    const tag = tied
      ? '동시 빙고!'
      : won
        ? b.winnerRank + '등 당첨'
        : waiting
          ? b.winningNumbers.length > 2
            ? b.winningNumbers.length + '개 대기'
            : b.winningNumbers.join('·') + '번!'
          : '';
    v.hits.textContent = b.marked.size + '칸';
    if (v.status.textContent !== tag) v.status.textContent = tag;
    const progress = lines + ' / ' + game.requiredLines + '줄';
    v.progress.textContent = progress;
    v.score.textContent = won ? '당첨' : lines + '줄';
    Array.from(v.meter.children).forEach((node, i) => node.classList.toggle('on', i < lines));
    for (const node of [v.card, v.row]) {
      node.classList.toggle('won', won);
      node.classList.toggle('reach', waiting);
    }
    v.card.setAttribute('aria-label', b.label + ' ' + v.progress.textContent + ' ' + tag + ' 상세 보기');
    v.row.setAttribute(
      'aria-label',
      b.label + ' ' + v.hits.textContent + ' ' + v.score.textContent + ' 카드 보기',
    );
    const complete = new Set(b.complete.flat());
    v.cells.forEach((cell, i) => {
      cell.classList.toggle('marked', i !== 12 && b.marked.has(i));
      cell.classList.toggle('latest', number != null && b.grid[i] === number);
      cell.classList.toggle('starred', b.stars.has(i));
      cell.classList.toggle('lost', b.lost.has(i));
      cell.classList.toggle('line', complete.has(i));
      cell.classList.toggle('near', !b.winnerRank && b.near.has(i) && !b.lost.has(i));
      cell.classList.toggle('chance', waiting && b.winningNumbers.includes(b.grid[i]));
      cell.classList.remove('hot', 'cold');
    });
  }

  // The cards that matter now step forward; without them the whole hall is shown again.
  // Company: the closest pursuers stand next to a lonely favourite.
  const narrow = matchMedia('(max-width: 900px)');
  function spotlight(ids, tense, company) {
    const container = $('boardsContainer');
    const lit = ids.slice(0, undecided ? 12 : 4);
    const called = lit.length;
    if (company && lit.length)
      for (const b of company) if (lit.length < (narrow.matches ? 2 : 3) && !lit.includes(b.id)) lit.push(b.id);
    const before = container.dataset.lit || '';
    document.body.classList.toggle('tension', tense);
    container.classList.toggle('spot', lit.length > 0);
    container.style.setProperty('--lit', Math.min(lit.length, lit.length > 4 ? 6 : 4));
    container.dataset.count = lit.length;
    container.dataset.lit = lit.join();
    views.forEach((v, id) => {
      const on = lit.includes(id);
      v.card.classList.toggle('lit', on);
      v.card.classList.toggle('chaser', lit.indexOf(id) >= called);
      if (on && !before.split(',').includes(String(id)) && !reducedMotion.matches)
        v.card.animate(
          [
            { transform: 'translateY(36px) scale(.72)', opacity: 0 },
            { transform: 'translateY(-6px) scale(1.04)', opacity: 1, offset: 0.7 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 420, easing: 'ease-out' },
        );
    });
    if (lit.length) container.scrollTop = 0;
    $('spotMore').textContent = tense && ids.length > lit.length ? '외 ' + (ids.length - lit.length) + '장도 한 칸 남음' : '';
  }
  const chasers = () => game.order.filter((b) => !b.winnerRank);
  const waitingCards = () =>
    game.order
      .filter((b) => !b.winnerRank && b.winningNumbers.length)
      .sort((a, b) => b.winningNumbers.length - a.winningNumbers.length);

  function banner(text, kind = '', ms = 1500) {
    const node = $('banner');
    node.textContent = text;
    node.className = 'show ' + kind;
    clearTimeout(bannerTimer);
    if (!reducedMotion.matches)
      node.animate(
        [
          { transform: 'translate(-50%, -50%) scale(1.7)', opacity: 0 },
          { transform: 'translate(-50%, -50%) scale(.95)', opacity: 1, offset: 0.7 },
          { transform: 'translate(-50%, -50%)', opacity: 1 },
        ],
        { duration: 260, easing: 'ease-out' },
      );
    bannerTimer = setTimeout(() => node.classList.remove('show'), ms / Math.min(2, +$('speed').value));
  }
  function say(text, hot) {
    $('drawMessage').textContent = $('drawMessage').title = text;
    $('drawMessage').classList.toggle('hot', !!hot);
  }

  const tensOf = (n) => Math.floor(n / 10);
  // mode: blind (nothing shown), tens (first digit only), full, or a special ball waiting to be drawn.
  function showBall(mode, number) {
    const big = $('currentBall');
    big.hidden = mode === 'none';
    if (big.hidden) return;
    big.className = 'ball ' + (mode === 'full' ? 'theme' + ((number - 1) % 6) : 'secret ' + mode);
    big.classList.toggle('hundred', number === 100 && mode !== 'blind');
    if (mode === 'steal' || mode === 'star') {
      big.replaceChildren(element('span', 'mark', mode === 'steal' ? '스틸' : '★'));
    } else if (mode === 'full') big.replaceChildren(element('span', '', number));
    else big.replaceChildren(element('i', '', mode === 'tens' ? tensOf(number) : '?'), element('i', '', '?'));
    if (reducedMotion.matches) return;
    if (mode === 'tens')
      big.firstChild.animate([{ transform: 'rotateX(90deg)' }, { transform: 'none' }], 190);
    else
      big.animate(
        mode === 'blind'
          ? [
              { transform: 'translateY(-90%) scale(.3) rotate(-60deg)' },
              { transform: 'translateY(9%) scale(1.06)' },
              { transform: 'none' },
            ]
          : [{ transform: 'scale(.5) rotate(-20deg)' }, { transform: 'scale(1.18)' }, { transform: 'none' }],
        { duration: Math.min(300, 420 / +$('speed').value), easing: 'ease-out' },
      );
  }

  function orderViews() {
    const sort = $('dynamicSort').checked;
    const animate = sort && game.called.length && views.length <= 12 && !reducedMotion.matches && !qa;
    const before = animate && views.map((v) => v.card.getBoundingClientRect());
    game.order.forEach((b, i) => {
      const v = views[b.id];
      if (v.row.style.order !== String(i)) {
        v.row.style.order = i;
        v.rank.textContent = i + 1;
      }
      const order = sort ? i : b.id;
      if (v.card.style.order !== String(order)) v.card.style.order = order;
    });
    if (animate) {
      const after = views.map((v) => v.card.getBoundingClientRect());
      views.forEach(({ card }, i) => {
        const dx = before[i].x - after[i].x;
        const dy = before[i].y - after[i].y;
        if (!dx && !dy) return;
        card.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], {
          duration: Math.min(275, 350 / +$('speed').value),
          easing: 'ease-out',
        });
      });
    }
  }

  function deal(nextSeed = newSeed()) {
    seed = nextSeed;
    Voyage.reset();
    Show.reset();
    undecided = cue = null;
    beats = 0;
    const { labels, overflow } = Roster.parse($('participants').value, Bingo.maxPlayers);
    const players = overflow ? [] : labels;
    const count = players.length;
    const select = $('winnerCount');
    for (const o of select.options) o.disabled = Number(o.value) >= Math.max(2, count);
    if (select.selectedOptions[0].disabled) select.value = String(Math.max(1, count - 1));
    storage.set('winner-count', select.value);
    game = Bingo.create(players, +$('maxNumber').value, +$('requiredLines').value, +select.value, seed);
    $('participantCount').textContent = (overflow ? '100+' : count) + ' / 100';
    $('boardsSummary').textContent = count + '명';
    $('stageProof').textContent = 'HASH ' + game.hash;
    showBall('none');
    $('banner').className = '';
    say('');
    $('rankingList').replaceChildren();
    const container = $('boardsContainer');
    container.replaceChildren();
    container.classList.toggle('few', count <= 3);
    container.classList.toggle('four', count === 4);
    container.classList.toggle('many', count > 6);
    container.classList.toggle('dozen', count > 6 && count <= 12);
    views = game.boards.map(createView);
    for (const b of game.boards) {
      paint(b);
      container.append(views[b.id].card);
      $('rankingList').append(views[b.id].row);
    }
    if (count < 2) {
      const warning = overflow
        ? '참가자가 100명을 초과했습니다. 명단을 줄여 주세요.'
        : '참가자를 2명 이상 입력해 주세요.';
      container.prepend(element('p', 'warning', warning));
    }
    spotlight([], false);
    leader = null;
    orderViews();
    container.scrollTop = $('rankingList').scrollTop = 0;
    updateHistory();
    setPhase('READY');
  }

  function ball(n) {
    const node = element('span', n ? 'ball theme' + ((n - 1) % 6) : 'slot', n);
    if (n === 100) node.classList.add('hundred');
    return node;
  }
  function updateHistory() {
    const n = game.called.length;
    $('callCount').textContent = n + ' / ' + game.maxNumber;
    $('winnerProgress').textContent = game.winners.length - (undecided ? undecided.winners.length : 0) + ' / ' + game.maxWinners;
    $('historyStrip').replaceChildren(...Array.from({ length: 5 }, (_, i) => ball(game.called[n - i - 1])));
  }

  function setPhase(next) {
    phase = next;
    const playing = phase === 'DRAW';
    const complete = phase === 'COMPLETE';
  $('copyResultBtn').disabled = !complete;
    const ending = phase === 'CHAMPION';
    for (const id of ['participants', 'winnerCount', 'requiredLines', 'maxNumber']) $(id).disabled = active();
    $('editBtn').disabled = ending;
    $('startBtn').disabled = ending || game.boards.length < 2;
    $('stepBtn').hidden = phase !== 'PAUSED';
    $('shuffleBtn').hidden = active();
    $('shuffleBtn').disabled = game.boards.length < 2;
    $('shuffleBtn').innerHTML = complete ? icon('cup') + '결과 보기' : icon('shuffle') + '카드 섞기';
    $('startBtn')
      .querySelector('use')
      .setAttribute('href', playing ? '#pause' : '#play');
    $('startBtn').querySelector('span').textContent = {
      READY: '추첨 시작',
      DRAW: '일시정지',
      PAUSED: '계속 추첨',
      CHAMPION: '당첨 확정',
      COMPLETE: '다시 추첨',
    }[phase];
    $('liveState').textContent = { READY: '대기 중', PAUSED: '일시정지', COMPLETE: '종료' }[phase] || '진행 중';
    $('machineState').textContent = {
      READY: '추첨 대기 중',
      DRAW: document.body.classList.contains('tension') ? '두근두근' : '추첨 중',
      PAUSED: '일시정지',
      CHAMPION: 'BINGO!',
      COMPLETE: '추첨 완료',
    }[phase];
    document.body.dataset.phase = phase;
  }

  // Dealing new cards on every key made typing lag, so they wait for a pause.
  let typing = 0;
  function redeal() {
    clearTimeout(typing);
    typing = 0;
    deal(phase === 'READY' ? seed : newSeed());
  }

  function start() {
    if (typing) redeal();
    if (phase === 'DRAW') return setPhase('PAUSED');
    if (phase === 'CHAMPION' || game.boards.length < 2) return;
    if (phase === 'COMPLETE') deal();
    if (phase === 'READY') {
      sound.start();
      plan();
      say('번호 추첨을 시작합니다!');
      if (narrow.matches) scrollTo({ top: 0 });
    }
    setSetup(false);
    setPhase('DRAW');
    lastFrame = performance.now();
  }

  // One cue covers the time until the next number: the last event is played out, then the ball comes.
  function plan() {
    const last = game.audit.at(-1);
    const done = game.winners.length === game.maxWinners;
    const p = game.pace();
    cue = { ...p, step: 0, slot: 0, special: done ? '' : game.special, done, playoff: last?.playoff ? last : null };
    if (done) {
      cue.lead = last.playoff ? p.lead : 0;
      cue.body = 2500;
    }
    // Decoration only, taken from the public hash: sometimes a first ball slips back into the drum.
    cue.slips = p.tense && p.body > 1100 && (parseInt(game.hash.slice(-5), 16) + game.called.length * 7) % 5 < 2;
    remaining = cue.total = cue.lead + cue.body;
  }

  function advance() {
    const t = cue.total - remaining;
    if (undecided) {
      if (cue.slot === 0 && t > cue.lead * 0.3) {
        cue.slot = 1;
        turnExtra(1);
      }
      if (cue.slot === 1 && t > cue.lead * 0.66) {
        cue.slot = 2;
        turnExtra(2);
        settle();
      }
    }
    if (t < cue.lead || cue.done) return;
    const at = (t - cue.lead) / cue.body;
    if (cue.step === 0) {
      cue.step = 1;
      if (undecided) settle();
      const waiting = waitingCards();
      spotlight(
        waiting.map((b) => b.id),
        cue.tense,
        chasers(),
      );
      if (phase === 'DRAW') setPhase('DRAW');
      if (cue.tense) {
        showBall('none');
        sound.rattle();
        const total = new Set(waiting.flatMap((b) => b.winningNumbers)).size;
        say(
          waiting.length > 1
            ? waiting.length + '장이 한 칸 차이! 끝낼 번호 ' + total + '개'
            : josa(waiting[0].label, '이/가') + ' 기다리는 번호는 ' + waiting[0].winningNumbers.slice(0, 5).join(', '),
        );
      } else if (cue.special) {
        showBall(cue.special);
        sound.special(cue.special);
        if (!qa) Show.visit(cue.special);
        banner(cue.special === 'steal' ? '다음은 스틸 공!' : '다음은 별 공!', cue.special, 1900);
        say(
          cue.special === 'steal'
            ? '이 번호를 가진 꼴찌가 1위의 칸을 빼앗습니다'
            : '뒤처진 카드가 별 한 칸을 선물 받습니다',
        );
      }
    }
    if (!cue.tense) return;
    const tens = cue.tens;
    if (cue.step === 1 && at > tens * 0.24) {
      cue.step = cue.slips ? 2 : 3;
      showBall('blind');
      if (cue.slips) sound.slip();
      else sound.plop();
      $('currentBall').classList.toggle('slip', cue.slips);
    }
    if (cue.step === 2 && at > tens * 0.62) {
      cue.step = 3;
      showBall('blind');
      sound.plop();
    }
    if (cue.step === 3 && at > tens) {
      cue.step = 4;
      showTens();
    }
  }

  function showTens() {
    const number = game.peek();
    const digit = tensOf(number);
    const hopeful = [];
    for (const b of waitingCards()) {
      const live = b.winningNumbers.some((n) => tensOf(n) === digit);
      if (live) hopeful.push(b);
      views[b.id].card.classList.toggle('faded', !live);
      views[b.id].cells.forEach((cell, i) => {
        if (!b.winningNumbers.includes(b.grid[i])) return;
        const match = tensOf(b.grid[i]) === digit;
        cell.classList.toggle('hot', match);
        cell.classList.toggle('cold', !match);
      });
    }
    cue.hot = hopeful.length > 0;
    showBall('tens', number);
    $('currentBall').classList.toggle('hot', cue.hot);
    // Somebody outside the first four may be the one still hoping.
    if (hopeful.some((b) => !views[b.id].card.classList.contains('lit')))
      spotlight(
        [...hopeful, ...waitingCards().filter((b) => !hopeful.includes(b))].map((b) => b.id),
        true,
        chasers(),
      );
    const range = digit === 0 ? '한 자리 번호' : digit === 10 ? '백' : digit + '0번대';
    sound.tens(cue.hot);
    if (cue.hot)
      say(
        range +
          '! ' +
          (hopeful.length > 2
            ? hopeful.length + '장이 숨을 죽입니다'
            : hopeful.map((b) => b.label).join(', ') + ', 나올 수 있습니다'),
        true,
      );
    else say(range + '… 이번에는 아닙니다');
  }

  // Tied cards: a fresh ball each, the tens digits first, then the last digits.
  function turnExtra(step) {
    for (const p of undecided.playoff) {
      const node = views[p.id].card.querySelector('.extra');
      if (!node) continue;
      const digits = [tensOf(p.number), step > 1 ? p.number % 10 : '?'];
      node.replaceChildren(...digits.map((d) => element('i', '', d)));
      if (!reducedMotion.matches)
        node.children[step - 1].animate([{ transform: 'rotateX(90deg)' }, { transform: 'none' }], 200);
    }
    sound.tens(step === 1);
    if (step === 1) {
      const best = Math.max(...undecided.playoff.map((p) => tensOf(p.number)));
      const top = undecided.playoff.filter((p) => tensOf(p.number) === best);
      say(
        top.length > 1
          ? '앞자리 ' + best + ', ' + top.length + '장 동점! 끝자리 승부입니다'
          : josa(game.boards[top[0].id].label, '이/가') + ' 가장 높은 앞자리 ' + best + '!',
        true,
      );
    }
  }
  function settle() {
    const event = undecided;
    if (!event) return;
    undecided = null;
    for (const p of event.playoff) {
      const card = views[p.id].card;
      paint(game.boards[p.id]);
      card.querySelector('.extra')?.classList.toggle('best', event.winners.includes(p.id));
      card.classList.toggle('faded', !event.winners.includes(p.id));
    }
    updateHistory();
    orderViews();
    celebrateCards(event);
  }
  function celebrateCards(event) {
    const names = event.winners.map((id) => game.boards[id].label);
    sound.bingo();
    banner('BINGO!', 'bingo', 1700);
    const first = event.playoff?.find((p) => p.id === event.winners[0]);
    say(
      first
        ? names[0] + ', 추첨 공 ' + first.number + '번으로 ' + game.boards[first.id].winnerRank + '등!'
        : josa(names[0], '이/가') + ' ' + event.number + '번으로 빙고!',
      true,
    );
    for (const id of event.winners) {
      const { card } = views[id];
      card.classList.add('party');
      if (!reducedMotion.matches)
        card.animate(
          [
            { transform: 'none' },
            { transform: 'translateY(-14px) rotate(-2deg) scale(1.04)' },
            { transform: 'none' },
            { transform: 'translateY(-9px) rotate(2deg) scale(1.03)' },
            { transform: 'none' },
          ],
          { duration: 900, easing: 'ease-in-out' },
        );
    }
    Effects.celebrate($('partyCanvas'), 2.4);
  }

  // The robot in the corner of a card lives through it all.
  const MOVES = {
    hop: [[0, 0], [-9, -8], [0, 6], [0, 0]],
    cheer: [[0, 0], [-15, -16], [0, 14], [-11, -12], [0, 0]],
    cry: [[0, 0], [3, -22], [3, 22], [3, -18], [0, 0]],
  };
  function react(id, mood) {
    if (reducedMotion.matches || qa) return;
    const v = views[id];
    v.card
      .querySelector('.avatar')
      .animate(
        MOVES[mood].map(([y, turn]) => ({ transform: `translateY(${y}px) rotate(${turn}deg)` })),
        { duration: mood === 'hop' ? 380 : 800, easing: 'ease-out', delay: mood === 'hop' ? 200 : 0 },
      );
    if (mood === 'cry')
      v.card.animate([0, -8, 8, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 420 });
  }

  function draw() {
    if (undecided) {
      turnExtra(2);
      settle();
    }
    const previous = game.audit.at(-1);
    const wanted = waitingCards();
    const waitedFor = wanted.flatMap((b) => b.winningNumbers.map((n) => ({ n, label: b.label })));
    const wasHot = cue?.hot;
    for (const v of views) v.card.classList.remove('faded', 'party');
    for (const node of document.querySelectorAll('.extra')) node.remove();
    const lines = game.boards.map((b) => b.complete.length);
    const event = game.draw();
    if (event.playoff) undecided = event;
    showBall('full', event.number);
    const touched = new Set([
      ...(previous?.hits || []),
      ...event.hits,
      ...(event.gifts || []).map((g) => g.id),
      ...(event.stolen ? [event.stolen.from] : []),
      ...wanted.map((b) => b.id),
    ]);
    for (const id of touched) paint(game.boards[id], event.number);
    updateHistory();
    if (!undecided) orderViews();
    const finish = game.winners.length === game.maxWinners;
    const waiting = waitingCards();
    const lit = event.playoff
      ? event.qualifiers
      : event.winners.length
        ? event.winners
        : event.stolen
          ? [event.stolen.from, event.stolen.by]
          : event.special === 'star'
            ? event.gifts.map((g) => g.id)
            : waiting.map((b) => b.id);
    const plain = !event.playoff && !event.stolen && event.special !== 'star';
    spotlight(lit, event.winners.length > 0 || waiting.length > 0, plain && [...wanted, ...chasers()]);
    if (event.winners.length && !event.playoff)
      for (const id of $('boardsContainer').dataset.lit.split(','))
        views[id].card.classList.toggle('faded', !event.winners.includes(+id));

    if (!qa) {
      Show.call(
        $('currentBall'),
        event.hits.map((id) => views[id].cells[game.boards[id].grid.indexOf(event.number)]),
        event.number,
      );
      for (const id of event.hits.slice(0, 24)) react(id, 'hop');
      // A laser runs through every line this ball has finished.
      for (const b of game.boards.length > 40 ? [] : game.boards) {
        if (b.complete.length <= lines[b.id]) continue;
        const cell = b.grid.indexOf(event.number);
        for (const line of b.complete) if (line.includes(cell)) Show.line(line.map((i) => views[b.id].cells[i]));
        if (!b.winnerRank) Show.word(b.complete.length + '줄!', views[b.id].card, '#ffe36a', 38);
      }
    }
    if (event.playoff) {
      for (const p of event.playoff) {
        const extra = element('span', 'extra');
        extra.append(element('i', '', '?'), element('i', '', '?'));
        views[p.id].card.append(extra);
      }
      sound.reach();
      banner('동시 빙고!', 'bingo', 1500);
      say(event.playoff.length + '장이 함께 완성! 새 공을 뽑아 높은 번호가 이깁니다', true);
    } else if (event.winners.length) celebrateCards(event);
    else if (event.stolen) {
      const { from, by, cell } = event.stolen;
      const gift = event.gifts[0].cell;
      const victim = game.boards[from],
        thief = game.boards[by];
      sound.snatch();
      banner('칸을 빼앗겼다!', 'steal', 1500);
      say(josa(thief.label, '이/가') + ' ' + victim.label + '의 ' + victim.grid[cell] + '번 칸을 빼앗았습니다', true);
      if (gift >= 0) Show.work([{ from: views[from].cells[cell], to: views[by].cells[gift] }]);
      else Show.leave();
      react(from, 'cry');
      react(by, 'cheer');
    } else if (event.special === 'star') {
      sound.gift();
      Show.work(event.gifts.filter((g) => g.cell >= 0).map((g) => ({ to: views[g.id].cells[g.cell] })));
      for (const g of event.gifts) react(g.id, 'cheer');
      say(
        event.gifts.length > 1
          ? '뒤처진 ' + event.gifts.length + '장이 별 한 칸씩 받았습니다'
          : josa(game.boards[event.gifts[0].id].label, '이/가') + ' 별 한 칸으로 따라붙습니다',
        true,
      );
    } else if (event.special) {
      Show.leave();
      say(event.number + '번 · 빼앗을 카드가 없어 그냥 지나갑니다');
    }
    else if (event.firstChance) {
      sound.reach();
      banner('리치! 한 칸 남았다', 'reach', 1500);
      const b = waiting[0];
      say(
        waiting.length > 1
          ? waiting.length + '장이 동시에 한 칸만 남겼습니다!'
          : b.label + ', ' + b.winningNumbers.slice(0, 4).join(', ') + '번이면 끝!',
        true,
      );
    } else {
      const close = waitedFor.find((w) => Math.abs(w.n - event.number) === 1);
      const joined = waiting.find((b) => !wanted.includes(b));
      const lined = event.hits.some((id) => {
        const b = game.boards[id];
        return b.complete.some((line) => line.includes(b.grid.indexOf(event.number)));
      });
      const front = game.order.find((b) => !b.winnerRank);
      if (joined) sound.reach();
      else if (wasHot) sound.miss();
      else if (lined) sound.line();
      else sound.call();
      if (joined) say(joined.label + '도 한 칸 남았습니다! ' + joined.winningNumbers.slice(0, 4).join(', ') + '번', true);
      else if (close) say(event.number + '번! ' + close.label + '의 ' + close.n + '번과 한 끗 차이', true);
      else if (wasHot) say(event.number + '번… 아슬아슬하게 비껴갔습니다');
      else if (wanted.length) say(event.number + '번 · 아직 아무도 끝내지 못했습니다');
      else if (leader && front !== leader && game.called.length > 3)
        say(event.number + '번 · ' + josa(front.label, '이/가') + ' 선두로 올라섭니다!');
      else say(event.number + '번 · ' + event.hits.length + '장 적중');
      if (close && wasHot && !reducedMotion.matches)
        $('boardsContainer').animate(
          [0, -7, 7, -5, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          { duration: 340 },
        );
    }
    leader = game.order.find((b) => !b.winnerRank);
    plan();
    if (finish) setPhase('CHAMPION');
    else setPhase(phase);
  }

  // Music follows the clock of the show, so pausing also stops it.
  function music(dt) {
    beatAt -= dt;
    if (beatAt > 0) return;
    if (phase !== 'DRAW' && !undecided) return;
    const tense = cue.tense || undecided;
    if (tense) {
      const hot = cue.step === 4 && cue.hot;
      sound.heart(hot || undecided ? 1 : 0.6);
      beatAt = hot || undecided ? 470 : 800;
      if (!reducedMotion.matches)
        for (const node of [...document.querySelectorAll('.lit:not(.faded)'), $('currentBall')])
          node.animate([{ scale: 1 }, { scale: hot || undecided ? 1.045 : 1.02 }, { scale: 1 }], 330);
    } else {
      const heat = Math.min(1, game.simulatedMs / 24000);
      sound.beat(beats++, heat);
      beatAt = 270 - heat * 70;
    }
  }

  function frame(now) {
    Pace.tick(now);
    const dt = Math.max(0, Math.min(100, now - (lastFrame ?? now)));
    lastFrame = now;
    const running = phase === 'DRAW';
    const ending = phase === 'CHAMPION';
    const frozen = document.hidden || document.querySelector('dialog[open]');
    if ((running || ending) && !frozen) {
      const rate = qa ? 80 : ending ? Math.min(2, +$('speed').value) : +$('speed').value;
      remaining -= dt * rate;
      if (!qa) music(dt);
      if (remaining > 0) advance();
      else if (ending) {
        if (undecided) {
          turnExtra(2);
          settle();
        }
        setPhase('COMPLETE');
        sound.win();
        results();
      } else draw();
    }
    const mixing = running && cue.tense && cue.step === 1 ? 1.7 : 1;
    Effects.frame(now, running, frozen || (!running && phase !== 'READY'), mixing);
    if (!qa && !(frozen && phase !== 'COMPLETE') && phase !== 'PAUSED') {
      const pace = running || ending ? Math.min(2, +$('speed').value) : 1;
      Voyage.frame((dt / 1000) * pace, {
        running,
        tense: !!cue?.tense || !!undecided,
        hot: (cue?.step === 4 && cue.hot) || !!undecided,
        won: (ending && !undecided) || phase === 'COMPLETE',
      });
      Show.frame((dt / 1000) * pace);
    }
    requestAnimationFrame(frame);
  }

  function showDetail(b) {
    const card = views[b.id].card;
    const board = element('div', card.className);
    board.append(...card.cloneNode(true).childNodes);
    $('largeBoard').replaceChildren(board);
    const note = b.winnerRank
      ? b.wonAt + '번째에 ' + b.winnerRank + '등 당첨'
      : phase === 'COMPLETE'
        ? '미당첨' + extraMiss(b)
        : b.winningNumbers.length
          ? b.winningNumbers.join(', ') + '번 중 하나가 나오면 목표 달성!'
          : b.near.size
            ? '한 줄 완성까지 한 칸 · ' + Array.from(b.near, (i) => b.grid[i]).join(', ') + '번'
            : '가운데 별은 무료 칸입니다.';
    $('detailInfo').textContent = b.label + ' · ' + b.marked.size + '/25칸 · ' + note;
    $('detail').showModal();
  }

  function results() {
    $('winnerList').replaceChildren(
      ...game.winners.map((b) => {
        const row = element('div', 'winner theme' + (b.id % 6));
        row.append(
          element('b', '', b.winnerRank + '등'),
          avatar(b.id),
          element('b', '', b.label),
          element('span', '', b.wonAt + '회 · ' + b.complete.length + '줄' + extraBall(b, ' · 추첨 공 ')),
        );
        return row;
      }),
    );
    $('resultStats').textContent =
      game.called.length +
      '회 추첨 · 게임 시간 ' +
      (game.simulatedMs / 1000).toFixed(1) +
      '초 · 목표 ' +
      game.requiredLines +
      '줄';
    $('resultOverlay').showModal();
    Effects.celebrate($('celebrationCanvas'), 3.5, $('resultOverlay'));
  }
  function extraMiss(b) {
    const ball = game.audit.at(-1).playoff?.find((p) => p.id === b.id);
    return ball ? ' (동시 빙고, 추첨 공 ' + ball.number + ')' : '';
  }
  function extraBall(b, prefix) {
    const event = game.audit[b.wonAt - 1];
    const ball = event.playoff?.find((p) => p.id === b.id);
    return ball ? prefix + ball.number : '';
  }

  function resultText() {
    return [
      'PLAYPICK 빙고 4.0.0',
      ...game.winners.map(
        (b) => b.winnerRank + '등 ' + b.label + ' (' + b.wonAt + '회, ' + b.complete.length + '줄' + extraBall(b, ', 동시 빙고 추첨 공 ') + ')',
      ),
      '목표 ' + game.requiredLines + '줄 · 번호 1–' + game.maxNumber + ' · 당첨 ' + game.maxWinners + '명',
      game.called.length + '회 추첨 · 게임 시간 ' + formatTime(game.simulatedMs),
      '추첨 순서 ' + game.called.join(', '),
      'SEED ' + seed + ' · HASH ' + game.hash,
    ].join('\n');
  }

  async function copy() {
    if (phase !== 'COMPLETE') return toast('추첨이 끝나면 결과를 복사할 수 있어요.');
    toast(await Play.copy(resultText()) ? '당첨자, 추첨 기록과 시드를 복사했습니다.' : '클립보드에 접근할 수 없습니다.');
  }

  function setSetup(show) {
    $('editBtn').setAttribute('aria-expanded', String(show));
    $('setup').classList.toggle('expanded', show);
  }
  function soundUI() {
    const label = sound.enabled ? '소리 끄기' : '소리 켜기';
    $('soundBtn').title = label;
    $('soundBtn').setAttribute('aria-label', label);
    $('soundBtn').innerHTML = icon(sound.enabled ? 'speaker' : 'mute');
  }

  for (const d of document.querySelectorAll('dialog')) {
    const close = element('button', 'close');
    close.setAttribute('aria-label', '닫기');
    close.innerHTML = icon('close');
    close.onclick = () => d.close();
    d.prepend(close);
    d.onclick = (e) => {
      const r = d.getBoundingClientRect();
      if (
        e.target === d &&
        (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      )
        d.close();
    };
  }
  $('editBtn').onclick = () => setSetup(!$('setup').classList.contains('expanded'));
  $('soundBtn').onclick = () => {
    sound.enabled = !sound.enabled;
    storage.set('sound', sound.enabled);
    soundUI();
    if (sound.enabled) sound.tone(660);
    else sound.mute();
  };
  $('helpBtn').onclick = () => $('helpDialog').showModal();
  $('stageProof').onclick = () => {
    $('seedInput').value = seed;
    $('seedInput').readOnly = active();
    $('applySeed').hidden = active();
    $('seedInfo').textContent = 'HASH ' + game.hash;
    $('seedDialog').showModal();
  };
  $('applySeed').onclick = () => {
    if (!$('seedInput').reportValidity()) return;
    deal($('seedInput').value.toUpperCase());
    $('seedDialog').close();
  };
  $('historyBtn').onclick = () => {
    $('historyInfo').textContent = game.called.length
      ? '첫 번째부터 추첨한 순서입니다.'
      : '아직 추첨한 번호가 없습니다.';
    $('history').replaceChildren(...game.called.map(ball));
    $('historyDialog').showModal();
  };
  for (const [id, key] of Object.entries(settings)) {
    $(id).addEventListener(id === 'participants' ? 'input' : 'change', () => {
      storage.set(key, $(id).value);
      clearTimeout(typing);
      if (id === 'participants') typing = setTimeout(redeal, 120);
      else if (id !== 'speed') redeal();
    });
  }
  $('dynamicSort').onchange = () => {
    storage.set('dynamic-sort', $('dynamicSort').checked);
    if (!undecided) orderViews();
    $('boardsContainer').scrollTop = 0;
  };
  $('startBtn').onclick = start;
  $('stepBtn').onclick = () => {
    if (phase === 'PAUSED') draw();
  };
  $('shuffleBtn').onclick = () => (phase === 'COMPLETE' ? results() : deal());
  $('resetBtn').onclick = () => deal();
  $('resultCloseBtn').onclick = () => $('resultOverlay').close();
  $('again').onclick = () => {
    $('resultOverlay').close();
    deal();
  };
  $('replay').onclick = () => {
    $('resultOverlay').close();
    deal(seed);
    start();
  };
  $('resultCopyBtn').onclick = $('copyResultBtn').onclick = copy;

  if (qa)
    window.__BINGO_QA__ = {
      start,
      reset: () => {
        $('resultOverlay').close();
        deal();
      },
      snapshot: () => ({
        running: active(),
        phase,
        seed,
        hash: game.hash,
        winners: game.winners.map((b) => ({ id: b.id, label: b.label, rank: b.winnerRank })),
        called: game.called.slice(),
        simulatedMs: game.simulatedMs,
        audit: structuredClone(game.audit),
        boards: game.boards.map((b) => ({
          id: b.id,
          label: b.label,
          grid: b.grid.slice(),
          checkedCount: b.marked.size,
          lines: b.complete.length,
          winnerRank: b.winnerRank,
        })),
        lit: $('boardsContainer').dataset.lit,
        tension: document.body.classList.contains('tension'),
        undecided: !!undecided,
        pendingTimers: 0,
        resultOpen: $('resultOverlay').open,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }),
    };
  soundUI();
  deal();
  if (game.boards.length < 2) setSetup(true);
  requestAnimationFrame(frame);
})();
