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
        if (AudioContext) this.context = new AudioContext();
      }
      if (this.context?.state === 'suspended') this.context.resume();
    },
    tone(frequency, duration = 0.08, type = 'sine', volume = 0.04, delay = 0) {
      if (!this.enabled) return;
      this.init();
      if (!this.context) return;
      const at = this.context.currentTime + delay;
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, at);
      gain.gain.setValueAtTime(volume, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
      oscillator.connect(gain).connect(this.context.destination);
      oscillator.start(at);
      oscillator.stop(at + duration);
    },
    start() {
      [330, 495, 660].forEach((note, index) => this.tone(note, 0.16, 'triangle', 0.045, index * 0.07));
    },
    call() {
      this.tone(720, 0.13, 'triangle', 0.05);
      this.tone(980, 0.1, 'sine', 0.035, 0.05);
    },
    line() {
      this.tone(784, 0.2, 'triangle', 0.05);
      this.tone(1047, 0.23, 'triangle', 0.05, 0.08);
    },
    bingo() {
      [523, 659, 784].forEach((note, index) => this.tone(note, 0.26, 'triangle', 0.05, index * 0.09));
    },
    win() {
      [523, 659, 784, 1047].forEach((note, index) => this.tone(note, 0.34, 'triangle', 0.052, index * 0.12));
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
  $('dynamicSort').checked = storage.get('dynamic-sort', String(legacy?.dynamicSort)) === 'true';

  const icon = (name) => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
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

  let game, phase, seed, views, remaining, lastFrame, toastTimer;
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
    const won = b.winnerRank > 0;
    const tag = won ? b.winnerRank + '등 당첨' : b.winningNumbers.length ? '리치!' : '';
    v.hits.textContent = b.marked.size + '칸';
    if (v.status.textContent !== tag) v.status.textContent = tag;
    const progress = lines + ' / ' + game.requiredLines + '줄';
    if (v.progress.textContent !== progress) {
      v.progress.textContent = progress;
      v.score.textContent = won ? '당첨' : lines + '줄';
      Array.from(v.meter.children).forEach((node, i) => node.classList.toggle('on', i < lines));
    }
    v.card.classList.toggle('won', won);
    v.row.classList.toggle('won', won);
    v.card.setAttribute('aria-label', b.label + ' ' + v.progress.textContent + ' ' + tag + ' 상세 보기');
    v.row.setAttribute(
      'aria-label',
      b.label + ' ' + v.hits.textContent + ' ' + v.score.textContent + ' 카드 보기',
    );
    if (!number) return;
    const complete = new Set(b.complete.flat());
    v.cells.forEach((cell, i) => {
      if (b.grid[i] === number) cell.classList.add('marked', 'latest');
      if (complete.has(i)) cell.classList.add('line');
      cell.classList.toggle('near', !won && b.near.has(i));
      cell.classList.toggle('chance', !won && b.winningNumbers.includes(b.grid[i]));
    });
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
    const players = Bingo.parse($('participants').value);
    const count = players?.length || 0;
    const select = $('winnerCount');
    for (const o of select.options) o.disabled = Number(o.value) >= Math.max(2, count);
    if (select.selectedOptions[0].disabled) select.value = String(Math.max(1, count - 1));
    storage.set('winner-count', select.value);
    game = Bingo.create(players || [], +$('maxNumber').value, +$('requiredLines').value, +select.value, seed);
    $('participantCount').textContent = (players ? count : '100+') + ' / 100';
    $('boardsSummary').textContent = count + '명';
    $('stageProof').textContent = 'HASH ' + game.hash;
    $('currentBall').hidden = true;
    $('currentBall').textContent = '';
    $('drawMessage').textContent = $('drawMessage').title = '';
    $('rankingList').replaceChildren();
    const container = $('boardsContainer');
    container.replaceChildren();
    container.classList.toggle('few', count <= 3);
    container.classList.toggle('four', count === 4);
    container.classList.toggle('many', count > 6);
    views = game.boards.map(createView);
    for (const b of game.boards) {
      paint(b);
      container.append(views[b.id].card);
      $('rankingList').append(views[b.id].row);
    }
    if (count < 2) {
      const warning = players
        ? '참가자를 2명 이상 입력해 주세요.'
        : '참가자가 100명을 초과했습니다. 명단을 줄여 주세요.';
      container.prepend(element('p', 'warning', warning));
    }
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
    $('winnerProgress').textContent = game.winners.length + ' / ' + game.maxWinners;
    $('historyStrip').replaceChildren(...Array.from({ length: 5 }, (_, i) => ball(game.called[n - i - 1])));
  }

  function setPhase(next) {
    phase = next;
    const playing = phase === 'DRAW';
    const complete = phase === 'COMPLETE';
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
    $('liveState').textContent = { DRAW: 'LIVE', CHAMPION: 'BINGO', COMPLETE: 'FINISH' }[phase] || phase;
    $('machineState').textContent = {
      READY: '추첨 대기 중',
      DRAW: game.simulatedMs >= 10000 ? '가속 모드!' : '추첨 중',
      PAUSED: '일시정지',
      CHAMPION: 'BINGO!',
      COMPLETE: '추첨 완료',
    }[phase];
    document.body.dataset.phase = phase;
  }

  function start() {
    if (phase === 'DRAW') return setPhase('PAUSED');
    if (phase === 'CHAMPION' || game.boards.length < 2) return;
    if (phase === 'COMPLETE') deal();
    if (phase === 'READY') {
      remaining = game.delay();
      sound.start();
    }
    setSetup(false);
    setPhase('DRAW');
    lastFrame = performance.now();
  }

  function draw() {
    const previous = game.audit.at(-1);
    const event = game.draw();
    const big = $('currentBall');
    big.hidden = false;
    big.className = 'ball theme' + ((event.number - 1) % 6);
    big.textContent = event.number;
    big.classList.toggle('hundred', event.number === 100);
    if (!reducedMotion.matches) {
      big.animate(
        [{ transform: 'scale(.25) rotate(-30deg)' }, { transform: 'scale(1.13)' }, { transform: 'scale(1)' }],
        { duration: Math.min(280, 380 / +$('speed').value), easing: 'ease-out' },
      );
    }
    if (previous) {
      for (const id of previous.hits) {
        const index = game.boards[id].grid.indexOf(previous.number);
        views[id].cells[index].classList.remove('latest');
      }
    }
    for (const id of event.hits) paint(game.boards[id], event.number);
    updateHistory();
    orderViews();
    const finish = game.winners.length === game.maxWinners;
    const chances = game.order.filter((b) => b.winningNumbers.length);
    const msg = event.winners.length
      ? event.winners.map((id) => game.boards[id].label).join(', ') + ' 당첨!'
      : chances.length
        ? chances[0].label + ' · ' + chances[0].winningNumbers.join(', ') + '번이면 빙고!'
        : event.number + '번 · ' + event.hits.length + '장 적중';
    $('drawMessage').textContent = $('drawMessage').title = msg;
    if (phase === 'DRAW' && game.simulatedMs >= 10000) $('machineState').textContent = '가속 모드!';
    if (event.winners.length) sound.bingo();
    else if (
      event.hits.some((id) => {
        const b = game.boards[id];
        return b.complete.some((line) => line.includes(b.grid.indexOf(event.number)));
      })
    )
      sound.line();
    else sound.call();
    remaining = game.delay();
    if (finish) {
      setPhase('CHAMPION');
      remaining = 1000;
      const winner = views[game.winners[0].id].card;
      const container = $('boardsContainer');
      if (container.scrollHeight > container.clientHeight) container.scrollTop = winner.offsetTop;
    }
  }

  function frame(now) {
    const dt = Math.max(0, Math.min(100, now - (lastFrame ?? now)));
    lastFrame = now;
    const running = phase === 'DRAW';
    const ending = phase === 'CHAMPION';
    const frozen = document.hidden || document.querySelector('dialog[open]');
    if ((running || ending) && !frozen) {
      remaining -= dt * (qa ? 80 : ending ? 1 : +$('speed').value);
      if (remaining <= 0) {
        if (ending) {
          setPhase('COMPLETE');
          sound.win();
          results();
        } else draw();
      }
    }
    Effects.frame(now, running, frozen || (!running && phase !== 'READY'));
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
        ? '미당첨'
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
          element('span', '', b.wonAt + '회 · ' + b.complete.length + '줄'),
        );
        return row;
      }),
    );
    $('resultStats').textContent =
      game.called.length +
      '회 추첨 · 게임 시간 ' +
      formatTime(game.simulatedMs) +
      ' · 목표 ' +
      game.requiredLines +
      '줄';
    $('resultOverlay').showModal();
    Effects.celebrate();
  }

  function resultText() {
    return [
      'PLAYPICK 빙고 노바 2.0.0',
      ...game.winners.map(
        (b) => b.winnerRank + '등 ' + b.label + ' (' + b.wonAt + '회, ' + b.complete.length + '줄)',
      ),
      '목표 ' + game.requiredLines + '줄 · 번호 1–' + game.maxNumber + ' · 당첨 ' + game.maxWinners + '명',
      game.called.length + '회 추첨 · 게임 시간 ' + formatTime(game.simulatedMs),
      '추첨 순서 ' + game.called.join(', '),
      'SEED ' + seed + ' · HASH ' + game.hash,
    ].join('\n');
  }

  async function copy() {
    if (phase !== 'COMPLETE') return toast('추첨이 끝나면 결과를 복사할 수 있어요.');
    const text = resultText();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const box = element('textarea', '', text);
      (document.querySelector('dialog[open]') || document.body).append(box);
      box.select();
      const ok = document.execCommand('copy');
      box.remove();
      if (!ok) return toast('클립보드에 접근할 수 없습니다.');
    }
    toast('당첨자, 추첨 기록과 시드를 복사했습니다.');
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
    sound.tone(660);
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
      if (id !== 'speed') deal(phase === 'READY' ? seed : newSeed());
    });
  }
  $('dynamicSort').onchange = () => {
    storage.set('dynamic-sort', $('dynamicSort').checked);
    orderViews();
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
