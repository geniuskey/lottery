(() => {
  'use strict';
  const by = (id) => document.getElementById(id);
  const arena = Arena.create(by('canvas'), by('backdrop')),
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
          if (!A) return;
          this.ctx = new A();
          // Everything goes through one limiter, so a pile-up cannot clip.
          this.out = this.ctx.createGain();
          this.out.gain.value = 0.85;
          const limiter = this.ctx.createDynamicsCompressor();
          limiter.threshold.value = -16;
          limiter.ratio.value = 9;
          limiter.attack.value = 0.003;
          this.out.connect(limiter).connect(this.ctx.destination);
          this.music = this.ctx.createGain();
          this.music.gain.value = 0.5;
          this.music.connect(this.out);
          this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
          const samples = this.noise.getChannelData(0);
          for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
      },
      mute(value) {
        this.enabled = !value;
        if (this.ctx) this.out.gain.setTargetAtTime(value ? 0 : 0.85, this.ctx.currentTime, 0.02);
      },
      note(type, f, at, d, v, to = f, cut = 0, bus = this.music) {
        const ctx = this.ctx,
          o = ctx.createOscillator(),
          g = ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f, at);
        if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + d);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(v, at + Math.min(0.012, d / 4));
        g.gain.exponentialRampToValueAtTime(0.0001, at + d);
        let end = g;
        if (cut) {
          end = ctx.createBiquadFilter();
          end.type = 'lowpass';
          end.frequency.value = cut;
          g.connect(end);
        }
        o.connect(g);
        end.connect(bus);
        o.start(at);
        o.stop(at + d + 0.03);
      },
      hiss(at, d, v, from, to = from, type = 'bandpass', bus = this.out) {
        const ctx = this.ctx,
          source = ctx.createBufferSource(),
          filter = ctx.createBiquadFilter(),
          g = ctx.createGain();
        source.buffer = this.noise;
        source.loop = true;
        filter.type = type;
        filter.Q.value = 0.8;
        filter.frequency.setValueAtTime(from, at);
        if (to !== from) filter.frequency.exponentialRampToValueAtTime(to, at + d);
        g.gain.setValueAtTime(v, at);
        g.gain.exponentialRampToValueAtTime(0.0001, at + d);
        source.connect(filter).connect(g).connect(bus);
        source.start(at, (at * 7) % 0.8);
        source.stop(at + d + 0.03);
      },
      ready() {
        if (!this.enabled || QA) return false;
        this.init();
        return !!this.ctx;
      },
      tone(f, d = 0.08, t = 'sine', v = 0.035, delay = 0, slide = 0) {
        if (this.ready()) this.note(t, f, this.ctx.currentTime + delay, d, v * 2, Math.max(30, f + slide), 0, this.out);
      },
      blow(d, v, from, to, type, delay = 0) {
        if (this.ready()) this.hiss(this.ctx.currentTime + delay, d, v, from, to, type);
      },
      countdown(go = false) {
        this.tone(go ? 780 : 330, go ? 0.24 : 0.1, go ? 'sawtooth' : 'square', go ? 0.04 : 0.025, 0, go ? 620 : 0);
      },
      start() {
        this.tone(95, 0.7, 'sawtooth', 0.05, 0, 280);
        this.blow(0.9, 0.3, 300, 2600);
      },
      boost() {
        this.tone(440, 0.16, 'triangle', 0.03, 0, 500);
        this.blow(0.22, 0.09, 900, 3600);
      },
      impact() {
        this.tone(140, 0.34, 'sawtooth', 0.06, 0, -103);
        this.tone(71, 0.46, 'sine', 0.16, 0, -35);
        this.blow(0.4, 0.34, 1600, 130, 'lowpass');
      },
      launch() {
        this.tone(920, 0.12, 'square', 0.018, 0, -230);
        this.tone(920, 0.12, 'square', 0.018, 0.14, -230);
        this.blow(0.5, 0.16, 500, 3200, 'bandpass', 0.06);
      },
      clang() {
        this.tone(215, 0.12, 'triangle', 0.06, 0, -165);
        this.tone(1340, 0.07, 'square', 0.008, 0, -300);
      },
      // Without engines every knock rings through the hull.
      knock() {
        this.tone(330, 0.3, 'triangle', 0.075, 0, -120);
        this.tone(1180, 0.42, 'sine', 0.022);
        this.tone(82, 0.24, 'sine', 0.13, 0, -30);
      },
      overtake() {
        this.tone(620, 0.08, 'triangle', 0.02);
        this.tone(920, 0.12, 'triangle', 0.023, 0.06);
      },
      warning() {
        for (const at of [0, 0.24, 0.48]) {
          this.tone(740, 0.15, 'square', 0.02, at, -200);
          this.tone(370, 0.15, 'sawtooth', 0.02, at, -100);
        }
      },
      lock() {
        for (let i = 0; i < 7; i++) this.tone(980 + i * 70, 0.05, 'square', 0.014, i * (0.17 - i * 0.012));
      },
      beam() {
        this.tone(1700, 0.55, 'sawtooth', 0.05, 0, -1560);
        this.tone(60, 0.7, 'sine', 0.19, 0, -25);
        this.blow(0.6, 0.4, 5200, 240);
      },
      gulp() {
        this.tone(520, 0.8, 'sine', 0.09, 0, -480);
        this.tone(260, 0.9, 'triangle', 0.05, 0.05, -225);
      },
      spit() {
        this.tone(120, 0.35, 'sine', 0.09, 0, 900);
        this.blow(0.35, 0.2, 400, 5200);
      },
      sling() {
        this.tone(240, 0.5, 'triangle', 0.05, 0, 900);
        this.tone(480, 0.4, 'sine', 0.03, 0.08, 1300);
      },
      collapse() {
        for (let i = 0; i < 4; i++) {
          this.tone(120 - i * 14, 0.6, 'sawtooth', 0.05, i * 0.13, -70);
          this.blow(0.7, 0.32, 1400, 90, 'lowpass', i * 0.13);
        }
      },
      // Engines dying one after another: the noise is gone, not faded.
      empty() {
        this.tone(190, 0.9, 'sawtooth', 0.045, 0, -160);
        this.tone(96, 1.1, 'sine', 0.08, 0.05, -66);
      },
      gas() {
        this.blow(0.62, 0.32, 5200, 1900, 'highpass');
      },
      hook() {
        this.blow(0.2, 0.2, 1200, 5200);
        this.tone(1500, 0.06, 'square', 0.02, 0.2, -600);
        this.tone(410, 0.35, 'triangle', 0.05, 0.21, -190);
      },
      doors() {
        this.tone(52, 1.5, 'sawtooth', 0.05, 0, 14);
        this.tone(78, 1.3, 'square', 0.02, 0.1, 10);
        this.warning();
      },
      finish(rank) {
        this.tone(rank === 1 ? 1047 : 720, 0.2, 'triangle', 0.036, 0, 240);
        if (rank !== 1) return;
        this.blow(1.1, 0.4, 2600, 300);
        [261.6, 392, 523.3, 659.3, 784, 1046.5].forEach((f, i) => this.tone(f, 1.7, i < 2 ? 'sawtooth' : 'triangle', 0.03, i * 0.045));
        this.tone(65, 0.9, 'sine', 0.2, 0, -24);
      },
      win() {
        [523, 659, 784, 1047].forEach((n, i) => this.tone(n, 0.32, 'triangle', 0.045, i * 0.11));
      },
      // An arpeggio over a pulsing bass. Out of fuel it stops dead: a drone, a heartbeat
      // and the radio, slower and heavier with the picture. Looks 0.14 s ahead every frame.
      score(mode, heat, slow) {
        if (!mode || !this.enabled || QA || !this.ctx) {
          this.beat = 0;
          return;
        }
        const now = this.ctx.currentTime;
        if (!this.beat || this.beat < now - 0.25 || this.mode !== mode) {
          if (!this.beat || this.beat < now - 0.25) this.beat = now + 0.04;
          if (this.mode !== mode) this.count = 0;
          this.mode = mode;
        }
        const hz = (m) => 440 * 2 ** ((m - 69) / 12);
        const bpm = { cruise: 118, belt: 126, hole: 104, fort: 138, sprint: 152, coast: slow < 0.5 ? 78 : 66, dock: 128 }[mode],
          step = 60 / bpm / 4;
        const roots = { hole: [38, 39, 38, 36], fort: [38, 38, 41, 39], dock: [43, 48, 50, 43] }[mode] || [38, 34, 41, 36];
        while (this.beat < now + 0.14) {
          const at = this.beat,
            n = this.count++,
            i = n % 16,
            root = roots[Math.floor(n / 16) % 4];
          this.beat += step;
          if (mode === 'coast') {
            if (i % 8 === 0 || i % 8 === 2) this.note('sine', i % 8 ? 70 : 82, at, 0.26, (i % 8 ? 0.42 : 0.75) * (0.7 + heat * 0.3), 36);
            if (i === 0) for (const k of [0, 7, 13]) this.note('sawtooth', hz(root + k + 12), at, step * 17, 0.03 + heat * 0.03, hz(root + k + 12 + (slow < 0.5 ? 1 : 0)), 500 + heat * 900);
            if (i === 4 || i === 13) this.note('sine', 1870, at, 0.09, 0.035);
            if (slow < 0.5 && i % 2 === 0) this.hiss(at, 0.03, 0.12, 7000, 7000, 'highpass', this.music);
            continue;
          }
          const minor = [34, 41, 36, 39, 43, 48].includes(root) ? 4 : 3;
          if (i % 4 === 0) this.note('sine', 145, at, 0.17, mode === 'cruise' ? 0.6 : 0.8, 40);
          if (i % 8 === 4 && mode !== 'hole') this.hiss(at, 0.12, 0.24, 1900, 1900, 'highpass', this.music);
          if (i % 4 === 2 || mode === 'sprint' || mode === 'fort') this.hiss(at, 0.03, i % 4 === 2 ? 0.13 : 0.06, 8200, 8200, 'highpass', this.music);
          if (i % 2 === 0 || mode === 'sprint') this.note('sawtooth', hz(root - (i % 8 === 6 ? 0 : 12) + 12), at, 0.14, 0.2, undefined, 420 + 900 * heat);
          const arp = [12, 19, 24, 24 + minor, 31, 24 + minor, 24, 19];
          if (mode === 'hole') {
            if (i % 2 === 0) this.note('sine', hz(root + arp[(n * 5) % 8] + 12), at, 0.34, 0.07, hz(root + arp[(n * 5) % 8] + 11));
          } else if (i % 2 === 0 || heat > 0.55) this.note('square', hz(root + arp[(i + (n >> 4)) % 8] + 12), at, 0.1, 0.035 + heat * 0.025, undefined, 1300 + 2400 * heat);
          if (i === 0) for (const k of [0, minor, 7]) this.note('sawtooth', hz(root + 24 + k), at, step * 15, 0.03, undefined, 900 + 800 * heat);
          if (mode === 'fort' && i % 8 === 0) this.note('sawtooth', hz(root + 13), at, 0.3, 0.12, hz(root + 12), 800);
          if (mode === 'sprint' && i % 4 === 0) this.note('triangle', hz([74, 77, 81, 79][(n / 4) % 4]), at, 0.26, 0.1);
          if (mode === 'dock' && i % 4 === 0) this.note('triangle', hz([79, 83, 86, 91][(n / 4) % 4]), at, 0.34, 0.13);
        }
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
    icon.width = 126;
    icon.height = 72;
    Arena.portrait(icon, ship);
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
      const face = by(id + 'Face'),
        mood = ship.stun > 0 ? 'hit' : ship.finished ? 'happy' : 'calm';
      if (face.dataset.look !== ship.id + mood) {
        face.dataset.look = ship.id + mood;
        Arena.portrait(face, ship, mood);
      }
      label.style.color = ship.color;
    }
    by('gap').textContent = second.finished
      ? '결승 · ' + margin()
      : first.finished
        ? '1위 결승선 통과'
        : (slowMotion ? '슬로 모션' : game.coasting ? '무동력 접전' : '선두 경쟁') +
          ' · ' +
          meters.toFixed(meters < 10 ? 1 : 0) +
          'm 차';
    by('remaining').textContent = first.finished
      ? 'FINISH'
      : Math.ceil((1 - first.progress) * SpaceRace.length) + 'm 남음';
    by('game').classList.toggle('final', game.overdrive || game.coasting);
  }
  let rows = [],
    resolveRun;
  function update() {
    const { ships, order, finishOrder, simTime } = game;
    const distance = order[0]?.progress || 0;
    if (simTime > 0 && running()) duel();
    by('game').classList.toggle('targeted', game.projectiles.length > 0 || game.fort.shots.length > 0);
    by('time').textContent = (
      finishOrder.length && finishOrder.length === ships.length ? finishOrder.at(-1).finishTime : simTime
    ).toFixed(3);
    by('finished').textContent = finishOrder.length + '/' + ships.length;
    by('distance').textContent = Math.floor(distance * SpaceRace.length) + ' m';
    by('progress').style.width = distance * 100 + '%';
    by('racePill').textContent = phase === 'READY' ? '대기 중' : phase === 'COMPLETE' ? '종료' : '진행 중';
    for (const [i, s] of order.entries()) {
      const { li, num, value } = rows[s.id];
      li.style.order = i;
      li.classList.toggle('lead', simTime > 0 && i === 0);
      const rank = String(i + 1).padStart(2, '0');
      if (num.textContent !== rank) num.textContent = rank;
      let text = '대기';
      const targeted = game.projectiles.some((p) => p.target === s) || game.fort.shots.some((b) => b.target === s && !b.fired) || game.hooks.some((k) => k.on === s);
      if (s.finished) text = format(s);
      else if (simTime > 0)
        text =
          s.lost > 0
            ? '블랙홀'
            : s.stun > 0
              ? '고장'
              : targeted
                ? '조준됨'
                : s.dry
                  ? Math.max(0, Math.ceil((1 - s.progress) * SpaceRace.length)) + 'm'
                  : s.shield > 0
                    ? '실드'
                    : s.boost > 0
                      ? '부스트'
                      : s.wake
                        ? '후류'
                        : Math.floor(s.progress * 100) + '%';
      if (value.textContent !== text) value.textContent = text;
      value.classList.toggle('active', !s.finished && (s.boost > 0 || s.shield > 0 || s.stun > 0));
      value.classList.toggle('danger', !s.finished && (s.stun > 0 || s.lost > 0 || targeted));
      value.classList.toggle('pursuit', !s.finished && !!s.wake && !s.stun);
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
    by('game').classList.remove('live', 'final', 'slow', 'targeted');
    delete by('game').dataset.stage;
    banner('');
    sound.score(null);
    lastResult = '';
    by('copy').disabled = true;
    if (result.open) result.close();
    stopConfetti();
    lock(false);
    const { labels, overflow } = Roster.parse(roster.value, max);
    by('count').textContent = overflow ? max + '명 초과' : labels.length + ' / ' + max;
    const invalid = overflow || labels.length < 2;
    by('note').parentNode.classList.toggle('invalid', invalid);
    by('note').textContent = overflow
      ? '최대 36명까지 참가할 수 있습니다.'
      : invalid
        ? '참가자를 2명 이상 입력하세요.'
        : '쉼표 또는 줄바꿈으로 구분 · 이름*인원';
    startButton.disabled = invalid;
    game = SpaceRace.create(overflow ? [] : labels, density.value, speed.value, seed);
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
  // 은/는, 이/가 and so on after any name, digits included.
  function josa(word, pair) {
    const [closed, open] = pair.split('/'),
      last = word.replace(/[^0-9A-Za-z가-힣]/g, '').at(-1) || '',
      code = last.charCodeAt(0) - 0xac00;
    const shut = code >= 0 && code < 11172 ? code % 28 > 0 : /[013678lmnrLMNR]/.test(last);
    return word + (shut ? closed : open);
  }
  const STAGES = {
    belt: ['소행성대 진입!', '부딪히면 엔진이 멈춘다', '소행성대'],
    hole: ['블랙홀!', '가까이 스칠수록 빠르다, 단 삼켜지지 않는다면', '블랙홀'],
    fort: ['방어 요새 출현!', '붉은 조준선은 선두를 쫓는다', '방어 요새'],
    sprint: ['남은 연료 전부 연소!', '뒤처진 만큼 더 오래 탄다', '최종 가속'],
    coast: ['연료 고갈', '이제 관성뿐, 밀고 당기고 매달려라', '무동력 비행'],
    dock: ['', '', '도킹'],
  };
  let lastNews = { at: -9, p: 0 },
    nextSound = 0,
    elapsed = 0,
    bannerTimer = 0,
    warned = false,
    // Close-ups: how many so far, when the next one may come, and until when time drags.
    closeUps = 0,
    nextCloseUp = 0,
    nextWord = 0,
    drag = 0;
  function banner(title, sub = '', time = 1.7) {
    const box = by('banner');
    box.replaceChildren();
    if (title) {
      const big = document.createElement('strong'),
        small = document.createElement('span');
      big.textContent = title;
      small.textContent = sub;
      box.append(big, small);
    }
    box.hidden = !title;
    box.classList.remove('pop');
    void box.offsetWidth;
    box.classList.add('pop');
    bannerTimer = title ? elapsed + time : 0;
  }
  const WORDS = {
    MISSILE: ['쾅!', '#ff8a3c'],
    EMP: ['찌릿!', '#d59bff'],
    BEAM: ['지이잉!', '#ff6a5a'],
    HAZARD: ['쿵!', '#ffc46b'],
    swallow: ['꿀꺽!', '#d9a4ff'],
    spit: ['뿅!', '#9dffd8'],
    slingshot: ['슈웅!', '#ffe14d'],
    collision: ['퍽!', '#ffe14d'],
    push: ['퍽!', '#ffe14d'],
    hook: ['철컥!', '#ffd36a'],
    gas: ['치이익!', '#ffffff'],
    tank_hit: ['깡!', '#ff9d6b'],
    door: ['쿵!', '#ff7a6a'],
  };
  // The leader being hit, somebody vanishing in the hole and the first hook get a close-up.
  // Everything else is content with a word next to the ship.
  function show(e) {
    const word = WORDS[e.type === 'hazard' || e.type === 'item_hit' ? e.item : e.type];
    if (!word || (e.type === 'collision' && !e.shove)) return;
    const big = e.type === 'swallow' || e.type === 'hook' || ((e.type === 'hazard' || e.type === 'item_hit') && e.ship.rank === 1);
    if (big && !bannerTimer && closeUps < 6 && elapsed >= nextCloseUp && !game.finishOrder.length && game.order[0].progress < 0.95) {
      closeUps++;
      nextCloseUp = elapsed + 3.4;
      nextWord = elapsed + 1;
      drag = elapsed + 0.55;
      arena.lean(e.ship, ...word);
    } else if (elapsed >= nextWord) {
      nextWord = elapsed + 0.8;
      arena.say(e.ship, ...word);
    }
  }
  const pick = (e, lines) => lines[(e.ship.pad + Math.floor(e.timeMs / 700)) % lines.length];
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
      if (e.type === 'fort_down') arena.boom(e.progress, 0.5);
      else arena.burst(e);
      show(e);
      const name = e.ship.label,
        other = e.otherId === undefined ? '' : game.ships[e.otherId].label,
        first = e.ship.rank === 1;
      switch (e.type) {
        case 'stage':
          if (STAGES[e.stage][0]) banner(STAGES[e.stage][0], STAGES[e.stage][1], e.stage === 'coast' ? 2 : 1.7);
          by('game').dataset.stage = e.stage;
          report(
            {
              belt: '소행성 무리가 앞을 가로막는다!',
              hole: '블랙홀 옆을 스쳐 지나가야 한다!',
              fort: josa(name, '을/를') + ' 겨누는 방어 요새!',
              sprint: '마지막 연료를 모두 태운다!',
              coast: '엔진이 꺼졌다. 이제 관성만으로 간다',
            }[e.stage],
            9,
            { belt: 'warning', hole: 'gulp', fort: 'warning', sprint: 'start', coast: 'empty' }[e.stage],
          );
          break;
        case 'missile':
          report(name + ', ' + josa(game.ships[e.targetId].label, '을/를') + ' 노리고 미사일 발사!', 6, 'launch');
          break;
        case 'collision':
          report(e.shove ? pick(e, [name + ', ' + josa(other, '을/를') + ' 옆으로 밀어낸다!', josa(name, '이/가') + ' ' + josa(other, '을/를') + ' 들이받았다!']) : josa(name, '과/와') + ' ' + other + ' 충돌!', e.shove ? 3 : 2, 'clang');
          break;
        case 'restart':
          report(name + ' 엔진 재시동!', 1.5, 'boost');
          break;
        case 'boost':
          report(name + ' 부스트!', 1, 'boost');
          break;
        case 'hazard':
          if (e.item === 'BEAM') report(first ? '선두 ' + josa(name, '이/가') + ' 요새 광선에 맞았다!' : josa(name, '이/가') + ' 광선에 휘말렸다!', 8, 'impact');
          else report(first ? '선두 ' + josa(name, '이/가') + ' 소행성에 부딪혔다!' : josa(name, '이/가') + ' 소행성에 부딪혔다!', first ? 6 : 4, 'impact');
          break;
        case 'lock':
          report('요새가 ' + josa(name, '을/를') + ' 조준한다!', 7, 'lock');
          break;
        case 'beam':
          tone = 'beam';
          sound.beam();
          break;
        case 'beam_miss':
          report(josa(name, '이/가') + ' 광선을 피했다!', 6, 'overtake');
          break;
        case 'fort_down':
          report('요새가 과열로 폭발했다! 길이 열린다!', 9, 'collapse');
          break;
        case 'swallow':
          report(josa(name, '이/가') + ' 블랙홀에 삼켜졌다!', 8, 'gulp');
          break;
        case 'spit':
          report(first ? josa(name, '이/가') + ' 다른 차원에서 튀어나와 선두로!' : name + ', 다른 차원에서 튀어나왔다!', 7, 'spit');
          break;
        case 'slingshot':
          report(name + ', 블랙홀을 스치며 가속!', 5, 'sling');
          break;
        case 'item_use':
          report(name + ' ' + items[e.item] + ' 발동', 3, 'boost');
          break;
        case 'item_hit':
          report(first ? '선두 ' + josa(name, '이/가') + ' ' + items[e.item] + '에 맞았다!' : name + ' ' + items[e.item] + ' 피격!', 6, 'impact');
          break;
        case 'item_block':
          report(name + ' 실드로 막았다!', 4, 'overtake');
          break;
        case 'lead':
          report(game.coasting ? josa(name, '이/가') + ' 앞으로 나온다!' : pick(e, [name + ' 선두!', josa(name, '이/가') + ' 선두를 빼앗았다!', '새 선두는 ' + name + '!']), 5, 'overtake');
          break;
        case 'push':
          report(pick(e, [josa(name, '이/가') + ' ' + josa(other, '을/를') + ' 밀치고 나간다!', name + ', ' + josa(other, '을/를') + ' 발판 삼아 전진!']), 6, 'knock');
          break;
        case 'hook':
          report(josa(name, '이/가') + ' ' + other + '에게 갈고리를 걸었다!', 7, 'hook');
          break;
        case 'gas':
          report(josa(name, '이/가') + ' 소화기를 뿜으며 나아간다!', 6, 'gas');
          break;
        case 'tank':
          report(name + ', 빈 연료통을 던졌다!', 4, 'clang');
          break;
        case 'tank_hit':
          report(josa(name, '이/가') + ' 날아온 연료통에 맞았다!', 6, 'knock');
          break;
        case 'door':
          report(josa(name, '이/가') + ' 닫히는 문에 부딪혔다!', game.finishOrder.length ? 2 : 9, 'impact');
          break;
        case 'finish':
          report(e.rank === 1 ? name + ' 도킹 성공! 1위!' : e.rank + '위 ' + name + ' · ' + format(e.ship), e.rank === 1 ? 10 : 7, 'finish');
          break;
      }
    }
    if (!news) return;
    if (tone && (elapsed >= nextSound || priority >= 6)) {
      if (tone !== 'beam') sound[tone](priority === 10 ? 1 : 2);
      nextSound = elapsed + 0.14;
    }
    // A line stays long enough to be read, unless something clearly bigger happens.
    const age = elapsed - lastNews.at;
    if (priority >= 9 || age > (priority >= 5 ? 1 : 1.5) || (age > 0.45 && priority > lastNews.p + 1)) {
      status(label(), news);
      lastNews = { at: elapsed, p: priority };
    }
  }
  const label = () => STAGES[game.stage]?.[2] || '레이스 중';
  function start(replay = false) {
    if (running()) return false;
    prepare(phase === 'COMPLETE' && !replay ? newSeed() : game.seed);
    if (game.ships.length < 2) return false;
    phase = 'T-3';
    lock(true);
    sound.init();
    lastNews = { at: -9, p: 0 };
    warned = false;
    closeUps = nextCloseUp = nextWord = drag = 0;
    nextSound = 0;
    status('출발 준비', game.ships.length + '대 출전');
    if (matchMedia('(max-width:800px)').matches) by('game').scrollIntoView({ block: 'start' });
    let last = performance.now(),
      acc = 0,
      nextUpdate = 0,
      crossed = 0,
      suspense = 0;
    elapsed = 0;
    // Only change playback speed. Each physics tick still advances exactly 1/60 s.
    const tickCost = () => SpaceRace.dt / (elapsed < drag ? Math.min(game.slow, 0.4) : game.slow);
    const previous = game.ships.map((s) => ({ x: s.x, progress: 0 }));
    function loop(now) {
      Pace.tick(now);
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
        sound.score('dock', 0.6, 1);
        // Leave the winner some seconds of glory before the result covers the arena.
        if (suspense >= Math.max(1.4, 3.3 - crossed)) {
          finish();
          return;
        }
        arena.draw(game, dt, '', undefined, 1, dt);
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
          previous.fort = game.fort.at;
          react(game.step());
          if (game.overdrive) phase = 'OVERDRIVE';
          const tense = game.slow < 0.5 && game.coasting && !game.finishOrder.length;
          if (tense !== slowMotion) {
            slowMotion = tense;
            nextUpdate = 0;
            by('game').classList.toggle('slow', tense);
          }
          if (game.coasting && !warned && game.opening < 0.42) {
            warned = true;
            banner('게이트가 닫힌다!', '문틈은 단 하나', 1.5);
            sound.doors();
          }
          if (game.finishOrder.length === game.ships.length) {
            phase = 'SUSPENSE';
            status('완주', josa(game.finishOrder[0].label, '이/가') + ' 우승했다!');
            update();
            break;
          }
        }
        if (game.finishOrder.length) crossed += dt;
        if (bannerTimer && elapsed > bannerTimer) banner('');
        sound.score(game.stage, Math.min(1, game.order[0].progress * 1.1), game.slow);
        if (game.simTime >= nextUpdate) {
          update();
          nextUpdate = game.simTime + (slowMotion ? 0.015 : 0.09);
        }
        arena.draw(game, advanced, countdown, previous, acc / tickCost(), dt);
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
    by('game').classList.remove('live', 'final', 'slow', 'targeted');
    banner('');
    sound.score(null);
    frame = 0;
    lock(false);
    update();
    const winner = game.finishOrder[0];
    by('mode').classList.remove('burn');
    status('경기 종료', winner.label + ' 우승 · ' + format(winner));
    by('resultTitle').textContent = winner.label;
    const champion = by('champion');
    Arena.portrait(champion, winner, 'happy');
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
      '회 · 블랙홀 ' +
      game.swallowed +
      '회';
    by('summary').textContent = summary;
    by('copy').disabled = false;
    lastResult = [
      '🚀 PLAYPICK 우주 경주 · 16.8 km',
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
      'SEED ' + game.seed + ' · HASH ' + game.hash + ' · v5.0.0',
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
    toast((await Play.copy(lastResult)) ? '전체 순위를 복사했습니다.' : '클립보드 권한을 확인하세요.');
  }
  for (const el of [roster, density, speed])
    el.addEventListener(el === roster ? 'input' : 'change', () => {
      store.set(el.id, el.value);
      prepare(phase === 'COMPLETE' ? newSeed() : game.seed);
    });
  by('sound').onclick = () => {
    sound.mute(sound.enabled);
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
  const refit = () => {
    arena.resize();
    arena.draw(game, 0, countdown);
  };
  new ResizeObserver(refit).observe(by('track'));
  Pace.watch(refit);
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
