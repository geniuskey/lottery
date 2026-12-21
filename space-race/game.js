(() => {
  'use strict';
  const by = (id) => document.getElementById(id);
  const arena = Arena.create(by('canvas')),
    max = SpaceRace.max;
  const roster = by('participants'),
    density = by('density'),
    speed = by('speed'),
    startButton = by('start'),
    result = by('result');
  const QA = new URLSearchParams(location.search).has('qa'),
    RATE = QA ? 42 : 1;
  const PREFIX = 'playpick-space-race-';
  const items = SpaceRace.items;
  const store = {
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
    },
    sound = {
      enabled: store.get('sound', 'true') !== 'false',
      ctx: null,
      init() {
        if (!this.enabled || QA) return;
        if (!this.ctx) {
          const A = window.AudioContext || window.webkitAudioContext;
          if (A) this.ctx = new A();
        }
        if (this.ctx?.state === 'suspended') this.ctx.resume();
      },
      tone(f, d = 0.08, t = 'sine', v = 0.035, delay = 0, slide = 0) {
        if (!this.enabled || QA) return;
        this.init();
        if (!this.ctx) return;
        const at = this.ctx.currentTime + delay,
          o = this.ctx.createOscillator(),
          g = this.ctx.createGain();
        o.type = t;
        o.frequency.setValueAtTime(f, at);
        if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), at + d);
        g.gain.setValueAtTime(v, at);
        g.gain.exponentialRampToValueAtTime(0.0001, at + d);
        o.connect(g).connect(this.ctx.destination);
        o.start(at);
        o.stop(at + d);
      },
      countdown(go = false) {
        this.tone(
          go ? 780 : 330,
          go ? 0.24 : 0.1,
          go ? 'sawtooth' : 'square',
          go ? 0.04 : 0.025,
          0,
          go ? 620 : 0,
        );
      },
      start() {
        [180, 330, 620].forEach((n, i) => this.tone(n, 0.2, 'sawtooth', 0.034, i * 0.08, 260));
      },
      boost() {
        this.tone(360, 0.22, 'sawtooth', 0.026, 0, 780);
        this.tone(740, 0.14, 'triangle', 0.02, 0.05, 420);
      },
      impact() {
        this.tone(140, 0.34, 'sawtooth', 0.068, 0, -103);
        this.tone(71, 0.46, 'sine', 0.16, 0, -35);
        if (!this.enabled || QA || !this.ctx) return;
        const ctx = this.ctx;
        if (!this.noise) {
          this.noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.32), ctx.sampleRate);
          const samples = this.noise.getChannelData(0);
          for (let i = 0; i < samples.length; i++)
            samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 4 * 0.12;
        }
        const source = ctx.createBufferSource();
        source.buffer = this.noise;
        source.connect(ctx.destination);
        source.start();
      },
      launch() {
        this.tone(920, 0.12, 'square', 0.018, 0, -230);
        this.tone(920, 0.12, 'square', 0.018, 0.14, -230);
        this.tone(235, 0.45, 'triangle', 0.075, 0.08, 1050);
      },
      clang() {
        this.tone(215, 0.12, 'triangle', 0.06, 0, -165);
      },
      pulse() {
        this.tone(137, 0.18, 'sine', 0.15, 0, -86);
        this.tone(105, 0.12, 'sine', 0.09, 0.12, -60);
      },
      pursuit() {
        this.tone(145, 0.45, 'triangle', 0.085, 0, 930);
        this.tone(290, 0.38, 'triangle', 0.04, 0.08, 1180);
      },
      overtake() {
        this.tone(620, 0.08, 'triangle', 0.02);
        this.tone(920, 0.12, 'triangle', 0.023, 0.06);
      },
      finish(rank) {
        this.tone(rank === 1 ? 1047 : 720, 0.2, 'triangle', 0.036, 0, 240);
      },
      win() {
        [523, 659, 784, 1047].forEach((n, i) => this.tone(n, 0.32, 'triangle', 0.045, i * 0.11));
      },
    };
  let game,
    phase = 'READY',
    frame = 0,
    toastTimer = 0,
    countdown = '',
    lastResult = '',
    stopConfetti = () => {};
  const running = () => phase !== 'READY' && phase !== 'COMPLETE';
  const newSeed = () =>
    crypto.getRandomValues(new Uint32Array(1))[0].toString(16).toUpperCase().padStart(8, '0');
  // Reveal extra precision for close finishes which would display as a tie.
  function format(ship) {
    const rounded = ship.finishTime.toFixed(3);
    const tied = game.finishOrder.some((s) => s !== ship && s.finishTime.toFixed(3) === rounded);
    return (tied ? ship.finishTime.toFixed(6) : rounded) + 's';
  }
  const notice = by('toast');
  function toast(message) {
    clearTimeout(toastTimer);
    notice.textContent = message;
    notice.classList.add('show');
    notice.showPopover?.();
    toastTimer = setTimeout(() => {
      notice.hidePopover?.();
      notice.classList.remove('show');
    }, 2000);
  }
  function soundUi() {
    const button = by('sound');
    button.title = sound.enabled ? '소리 끄기' : '소리 켜기';
    button.setAttribute('aria-label', button.title);
    button.classList.toggle('muted', !sound.enabled);
  }
  function restore() {
    let old = {};
    try {
      old = JSON.parse(localStorage.getItem('space-race-settings') || '{}') || {};
    } catch {}
    roster.value = store.get('participants', old.participants ?? roster.value);
    density.value = store.get('density', old.asteroidDensity || 'medium');
    speed.value = store.get('speed', old.gameSpeed || 'normal');
    if (!density.value) density.value = 'medium';
    if (!speed.value) speed.value = 'normal';
    soundUi();
  }
  function lock(value) {
    for (const control of [roster, density, speed, startButton, by('proof'), by('helpButton')])
      control.disabled = value;
    startButton.querySelector('span').textContent = value
      ? '레이스 진행 중'
      : phase === 'COMPLETE'
        ? '새 레이스 시작'
        : '레이스 시작';
  }
  function status(mode, message) {
    by('mode').textContent = mode;
    by('callout').textContent = message;
  }
  function row(ship) {
    const li = document.createElement('li');
    const num = document.createElement('span'),
      name = document.createElement('span'),
      value = document.createElement('span');
    num.className = 'num';
    name.className = 'grow';
    value.className = 'status';
    const icon = document.createElement('canvas');
    icon.width = 84;
    icon.height = 48;
    icon.getContext('2d').drawImage(Arena.rocket(ship.color), 0, 0, 84, 48);
    name.textContent = ship.label;
    name.title = ship.label;
    li.append(num, icon, name, value);
    return { li, num, value };
  }
  let slowMotion = false;
  function margin() {
    const gap = game.order[1].finishTime - game.order[0].finishTime;
    return gap.toFixed(gap < 0.001 ? 6 : 3) + '초 차';
  }
  function duel() {
    const [first, second] = game.order;
    const meters = (first.progress - second.progress) * SpaceRace.length;
    for (const [id, ship] of [
      ['first', first],
      ['second', second],
    ]) {
      const label = by(id);
      if (label.textContent !== ship.label) label.textContent = ship.label;
      label.style.color = ship.color;
    }
    by('gap').textContent = second.finished
      ? '결승 · ' + margin()
      : first.finished
        ? '1위 결승선 통과'
        : (slowMotion ? '슬로 모션' : '선두 경쟁') +
          ' · ' +
          meters.toFixed(meters < 10 ? 1 : 0) +
          'm 차';
    by('remaining').textContent = first.finished
      ? 'FINISH'
      : Math.ceil((1 - first.progress) * SpaceRace.length) + 'm 남음';
    by('game').classList.toggle('final', game.overdrive);
  }
  let rows = [],
    resolveRun;
  function update() {
    const { ships, order, finishOrder, simTime } = game;
    const distance = order[0]?.progress || 0;
    if (simTime > 0 && running()) duel();
    by('game').classList.toggle('targeted', game.projectiles.length > 0);
    by('time').textContent = (
      finishOrder.length && finishOrder.length === ships.length ? finishOrder.at(-1).finishTime : simTime
    ).toFixed(3);
    by('finished').textContent = finishOrder.length + '/' + ships.length;
    by('distance').textContent = Math.floor(distance * SpaceRace.length) + ' m';
    by('progress').style.width = distance * 100 + '%';
    by('racePill').textContent = phase === 'READY' ? 'READY' : phase === 'COMPLETE' ? 'FINISH' : 'LIVE';
    for (const [i, s] of order.entries()) {
      const { li, num, value } = rows[s.id];
      li.style.order = i;
      li.classList.toggle('lead', simTime > 0 && i === 0);
      const rank = String(i + 1).padStart(2, '0');
      if (num.textContent !== rank) num.textContent = rank;
      let text = '대기';
      const targeted = game.projectiles.some((p) => p.target === s);
      if (s.finished) text = format(s);
      else if (simTime > 0)
        text =
          s.stun > 0
            ? '고장'
            : targeted
              ? '조준됨'
              : s.sling > 0
                ? '추격!'
                : s.chargeTicks > 0 && s.chargeTicks < SpaceRace.pursuitTicks
                  ? '충전 ' + Math.floor((s.chargeTicks / SpaceRace.pursuitTicks) * 100) + '%'
                  : s.shield > 0
                    ? '실드'
                    : s.boost > 0
                      ? '부스트'
                      : Math.floor(s.progress * 100) + '%';
      if (value.textContent !== text) value.textContent = text;
      value.classList.toggle('active', !s.finished && (s.boost > 0 || s.shield > 0 || s.stun > 0));
      value.classList.toggle('danger', !s.finished && (s.stun > 0 || targeted));
      value.classList.toggle('pursuit', !s.finished && s.sling > 0 && !s.stun);
    }
  }
  function prepare(seed) {
    resolveRun?.(false);
    resolveRun = null;
    // Only a manually applied seed survives reloads. New races clear that override.
    if (game && game.seed !== seed) store.set('seed', '');
    cancelAnimationFrame(frame);
    frame = 0;
    countdown = '';
    phase = 'READY';
    slowMotion = false;
    by('game').classList.remove('live', 'final', 'slow');
    lastResult = '';
    if (result.open) result.close();
    stopConfetti();
    lock(false);
    const parsed = SpaceRace.parse(roster.value);
    by('count').textContent = parsed ? parsed.length + ' / ' + max : max + '명 초과';
    const invalid = !parsed || parsed.length < 2;
    by('note').parentNode.classList.toggle('invalid', invalid);
    by('note').textContent = !parsed
      ? '최대 36명까지 참가할 수 있습니다.'
      : invalid
        ? '참가자를 2명 이상 입력하세요.'
        : '쉼표 또는 줄바꿈으로 구분 · 이름*인원';
    startButton.disabled = invalid;
    game = SpaceRace.create(parsed || [], density.value, speed.value, seed);
    by('proof').textContent = 'HASH ' + game.hash;
    by('proof').setAttribute('aria-label', '항로 시드 설정 · HASH ' + game.hash);
    by('mode').classList.remove('burn');
    by('game').classList.toggle('many', game.ships.length > 16);
    rows = game.ships.map(row);
    by('ranking').replaceChildren(...rows.map((r) => r.li));
    by('ranking').scrollTop = 0;
    status('출발 대기', invalid ? '참가자 명단을 확인하세요' : game.ships.length + '대 출전 · 16.8 km');
    update();
    arena.reset();
    arena.resize();
    arena.draw(game);
  }
  let lastNews = 0,
    nextSound = 0;
  function react(events) {
    let news = '',
      priority = 0,
      tone = '';
    function report(text, p, effect) {
      if (p > priority) {
        news = text;
        priority = p;
        tone = effect;
      }
    }
    for (const e of events) {
      arena.burst(e);
      const name = e.ship.label;
      switch (e.type) {
        case 'missile':
          report(name + ' → ' + game.ships[e.targetId].label + ' 미사일 발사!', 6, 'launch');
          break;
        case 'collision':
          report(name + ' · ' + game.ships[e.otherId].label + ' 충돌!', 2, 'clang');
          break;
        case 'restart':
          report(name + ' 엔진 재시동!', 2, 'boost');
          break;
        case 'boost':
          report(name + ' 부스트!', 1, 'boost');
          break;
        case 'hazard':
          report(name + ' 소행성 충돌 · 엔진 정지!', 4, 'impact');
          break;
        case 'item_use':
          report(name + ' ' + items[e.item] + ' 발동', 3, 'boost');
          break;
        case 'item_hit':
          report(name + ' ' + items[e.item] + ' 피격 · 고장!', 6, 'impact');
          break;
        case 'item_block':
          report(name + ' 실드 방어!', 4, 'overtake');
          break;
        case 'lead':
          report(name + ' 선두 진입!', 5, 'overtake');
          break;
        case 'sling':
          report(name + ' 추격 부스트!', 4, 'pursuit');
          break;
        case 'overdrive':
          report('전원 오버드라이브!', 6, 'start');
          break;
        case 'finish':
          report(e.rank + '위 ' + name + ' · ' + format(e.ship), e.rank === 1 ? 8 : 7, 'finish');
          break;
      }
    }
    if (!news) return;
    if (game.simTime >= nextSound || priority === 6 || priority === 8) {
      sound[tone](priority === 8 ? 1 : 2);
      nextSound = game.simTime + 0.21;
    }
    if (priority === 6 || priority === 8 || game.simTime >= lastNews + (priority === 5 ? 0.36 : 0.78)) {
      by('mode').classList.toggle('burn', game.overdrive);
      status(game.finishOrder.length ? '결승 통과' : game.overdrive ? '최종 가속' : '레이스 중', news);
      lastNews = game.simTime;
    }
  }
  function start(replay = false) {
    if (running()) return false;
    prepare(phase === 'COMPLETE' && !replay ? newSeed() : game.seed);
    if (game.ships.length < 2) return false;
    phase = 'T-3';
    lock(true);
    sound.init();
    lastNews = -1;
    nextSound = 0;
    status('출발 준비', game.ships.length + '대 출전');
    if (matchMedia('(max-width:800px)').matches) by('game').scrollIntoView({ block: 'start' });
    let last = performance.now(),
      elapsed = 0,
      acc = 0,
      nextUpdate = 0,
      nextBeat = 0,
      suspense = 0;
    // Only change playback speed. Each physics tick still advances exactly 1/60 s.
    function tickCost() {
      if (game.finishOrder.length) return SpaceRace.dt / 1.35;
      return SpaceRace.dt * (slowMotion ? 3.5 : 1);
    }
    const previous = game.ships.map((s) => ({ x: s.x, progress: 0 }));
    function loop(now) {
      const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)) * RATE;
      last = now;
      elapsed += dt;
      if (elapsed < 1.8) {
        const value = String(3 - Math.floor(elapsed / 0.6));
        if (countdown !== value) {
          countdown = value;
          phase = 'T-' + value;
          sound.countdown();
          arena.draw(game, 0, value);
        }
      } else if (phase === 'SUSPENSE') {
        suspense += dt;
        if (suspense >= 1) {
          finish();
          return;
        }
        arena.draw(game, dt);
      } else {
        if (phase.startsWith('T-')) {
          phase = 'RACING';
          by('game').classList.add('live');
          duel();
          sound.countdown(true);
          sound.start();
          status('레이스 중', '출발!');
        }
        countdown = elapsed < 2.12 ? 'GO!' : '';
        acc += Math.min(dt, elapsed - 1.8);
        let advanced = 0;
        while (acc >= tickCost()) {
          acc -= tickCost();
          advanced += SpaceRace.dt;
          for (const s of game.ships) {
            previous[s.id].x = s.x;
            previous[s.id].progress = s.progress;
          }
          react(game.step());
          if (game.overdrive) phase = 'OVERDRIVE';
          const [leader, second] = game.order;
          if (
            !slowMotion &&
            !leader.finished &&
            leader.progress >= 0.985 &&
            leader.progress - second.progress <= 0.013
          ) {
            slowMotion = true;
            nextUpdate = 0;
            by('game').classList.add('slow');
            status('접전', '마지막 추월 기회!');
            lastNews = game.simTime;
          }
          if (slowMotion && leader.finished) {
            slowMotion = false;
            nextUpdate = 0;
            by('game').classList.remove('slow');
          }
          if (game.finishOrder.length === game.ships.length) {
            phase = 'SUSPENSE';
            status('완주', '전원 결승선 통과');
            update();
            break;
          }
        }
        if (game.overdrive && !game.finishOrder.length && elapsed >= nextBeat) {
          sound.pulse();
          nextBeat = elapsed + 0.34 + (1 - game.order[0].progress) * 1.5;
        }
        if (game.simTime >= nextUpdate) {
          update();
          nextUpdate = game.simTime + (slowMotion ? 0.015 : 0.09);
        }
        arena.draw(game, advanced, countdown, previous, acc / tickCost());
      }
      frame = requestAnimationFrame(loop);
    }
    frame = requestAnimationFrame(loop);
    return new Promise((resolve) => {
      resolveRun = resolve;
    });
  }
  function finish() {
    phase = 'COMPLETE';
    by('game').classList.remove('live', 'final');
    frame = 0;
    lock(false);
    update();
    const winner = game.finishOrder[0];
    by('mode').classList.remove('burn');
    status('경기 종료', winner.label + ' 우승 · ' + format(winner));
    by('resultTitle').textContent = winner.label;
    const champion = by('champion');
    champion.getContext('2d').clearRect(0, 0, 140, 80);
    champion.getContext('2d').drawImage(Arena.rocket(winner.color), 0, 0, 140, 80);
    by('best').textContent = format(winner);
    by('margin').textContent = '2위와 ' + margin() + ' · 선두 교체 ' + game.leadChanges + '회';
    by('podium').replaceChildren(
      ...game.finishOrder.map((s) => {
        const { li, num, value } = row(s);
        num.textContent = s.rank;
        value.textContent = format(s);
        return li;
      }),
    );
    by('podium').scrollTop = 0;
    const summary =
      '미사일 ' +
      game.missileCount +
      '회 · 기체 충돌 ' +
      game.collisionCount +
      '회 · 추월 ' +
      game.overtakeCount +
      '회';
    by('summary').textContent = summary;
    lastResult = [
      '🚀 PLAYPICK 코스믹 부스트 레이스 · 16.8 km',
      '1·2위 ' + margin(),
      ...game.finishOrder.map((s) => s.rank + '. ' + s.label + ' · ' + format(s)),
      summary,
      '아이템 ' +
        game.itemUseCount +
        '회 · 적중 ' +
        game.itemHitCount +
        '회 · 실드 방어 ' +
        game.itemBlockCount +
        '회 · 부스트 ' +
        game.boostCount +
        '회 · 선두 교체 ' +
        game.leadChanges +
        '회 · 소행성 접촉 ' +
        game.impactCount +
        '회',
      '소행성 ' + density.selectedOptions[0].text + ' · 속도 ' + speed.selectedOptions[0].text,
      'SEED ' + game.seed + ' · HASH ' + game.hash + ' · v3.1.0',
    ].join('\n');
    result.showModal();
    sound.win();
    celebrate();
    resolveRun?.(true);
    resolveRun = null;
  }
  function celebrate() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = by('celebration'),
      x = c.getContext('2d'),
      w = (c.width = innerWidth),
      h = (c.height = innerHeight);
    const pieces = Array.from({ length: 125 }, (_, i) => ({
      x: Math.random() * w,
      y: -Math.random() * h,
      v: Math.random() * 210 + 145,
      color: SpaceRace.colors[i % SpaceRace.colors.length],
    }));
    let id,
      last = performance.now(),
      age = 0;
    function draw(now) {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      age += dt;
      x.clearRect(0, 0, w, h);
      for (const p of pieces) {
        p.y += dt * (p.v + age * 120);
        x.save();
        x.translate(p.x + Math.sin(age * 4 + p.v) * 30, p.y);
        x.rotate(p.x + age * 4);
        x.fillStyle = p.color;
        x.fillRect(-4, -3, 9, 6);
        x.restore();
      }
      if (pieces.some((p) => p.y < h + 10)) id = requestAnimationFrame(draw);
    }
    id = requestAnimationFrame(draw);
    stopConfetti = () => {
      cancelAnimationFrame(id);
      x.clearRect(0, 0, w, h);
    };
  }
  async function copy() {
    if (!lastResult) return toast('레이스를 마치면 결과를 복사할 수 있습니다.');
    try {
      await navigator.clipboard.writeText(lastResult);
    } catch {
      const input = document.createElement('textarea');
      (result.open ? result : document.body).append(input);
      input.value = lastResult;
      input.select();
      try {
        if (!document.execCommand('copy')) throw Error();
      } catch {
        return toast('클립보드 권한을 확인하세요.');
      } finally {
        input.remove();
      }
    }
    toast('전체 순위를 복사했습니다.');
  }
  for (const el of [roster, density, speed])
    el.addEventListener(el === roster ? 'input' : 'change', () => {
      store.set(el.id, el.value);
      prepare(phase === 'COMPLETE' ? newSeed() : game.seed);
    });
  by('sound').onclick = () => {
    sound.enabled = !sound.enabled;
    store.set('sound', sound.enabled);
    soundUi();
    if (sound.enabled) sound.tone(640);
  };
  by('helpButton').onclick = () => by('help').showModal();
  by('proof').onclick = () => {
    by('seed').value = game.seed;
    by('route').showModal();
  };
  by('shuffleSeed').onclick = () => (by('seed').value = newSeed());
  by('route').querySelector('form').onsubmit = () => {
    const seed = by('seed').value.toUpperCase();
    prepare(seed);
    store.set('seed', seed);
  };
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.querySelector('.close').onclick = () => dialog.close();
    dialog.onclick = (e) => {
      if (e.target === dialog && e.target !== result) dialog.close();
    };
  }
  result.onclose = () => stopConfetti();
  by('reset').onclick = () => prepare(newSeed());
  by('start').onclick = by('next').onclick = () => start();
  by('replay').onclick = () => start(true);
  by('resultCopy').onclick = by('copy').onclick = copy;
  new ResizeObserver(() => {
    arena.resize();
    arena.draw(game, 0, countdown);
  }).observe(by('track'));
  restore();
  const storedSeed = store.get('seed');
  prepare(/^[0-9A-F]{8}$/.test(storedSeed) ? storedSeed : newSeed());
  if (QA)
    window.__SPACE_RACE_QA__ = {
      start,
      reset: () => prepare(newSeed()),
      snapshot: () => ({
        ...gameSnapshot(),
        phase,
        running: running(),
        cameraY: arena.cameraY,
        projectiles: game.projectiles.length,
        pendingTimers: 0,
        animationActive: !!frame,
        resultOpen: result.open,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }),
    };
  function gameSnapshot() {
    const { step, ...data } = game;
    return structuredClone(data);
  }
})();
