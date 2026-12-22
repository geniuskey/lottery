/**
 * Zombie Arena (좀비 아레나)
 * ------------------------------------------------------------
 * Original Copyright Notice
 *
 * Copyright (c) 2025 Euiyun Kim (geniuskey@gmail.com)
 *
 * This web application is an original creation by the developer known as
 * "geniuskey". Any third-party registration of this work, including copyright
 * filings made without the author's consent, does not invalidate the author's
 * original rights under Korean Copyright Law and international copyright
 * principles.
 *
 * Notes:
 * - Copyright is automatically granted upon creation (“무조건 자동 발생”).
 * - Copyright registration by unrelated parties does NOT transfer ownership.
 * - MIT License permits reuse but does NOT abandon authorship or ownership.
 * - Unauthorized registration by third parties shall be considered invalid.
 *
 * Original Creator: Euiyun Kim (geniuskey@gmail.com)
 * Service Web Page: https://geniuskey.github.io/zombie-area/
 * ------------------------------------------------------------
 */

const MAX_PARTICIPANTS = 60;

const $ = (id) => document.getElementById(id);
const seed = new SeededDraw('zombie-arena-v3');
const words = {
  title: ['좀비 아레나', 'Zombie Arena', '僵尸竞技场'],
  participants: ['참여자 명단', 'Participants', '参与者名单'],
  hint: [
    '쉼표 또는 줄바꿈으로 구분 · 예시 영수*3',
    'Comma or line break · e.g. Alex*3',
    '用逗号或换行分隔 · 例 小明*3',
  ],
  initialZombies: ['초기 좀비 수', 'Initial zombies', '初始僵尸数'],
  survivors: ['최종 생존자 수', 'Survivors', '最终幸存者数'],
  start: ['게임 시작', 'Start game', '开始游戏'],
  reset: ['초기화', 'Reset', '重置'],
  pause: ['일시 정지', 'Pause', '暂停'],
  resume: ['계속하기', 'Resume', '继续'],
  board: ['생존 현황', 'Scoreboard', '生存情况'],
  alive: ['생존', 'Alive', '存活'],
  zombies: ['좀비', 'Zombies', '僵尸'],
  tagline: ['최후의 1인은 누구인가?', 'Who will be the last survivor?', '谁能生存到最后？'],
  team: ['끝까지 살아남을 사람은?', 'Who will survive?', '谁能幸存？'],
  expand: ['전체 화면', 'Full screen', '全屏'],
  exit: ['전체 화면 종료', 'Exit full screen', '退出全屏'],
  mute: ['소리 끄기', 'Mute', '静音'],
  unmute: ['소리 켜기', 'Unmute', '开启声音'],
  wait: ['대기', 'Ready', '准备'],
  win: ['최후 생존', 'Winner', '获胜'],
  follow: ['경기장에서 강조하기', 'Highlight in the arena', '在场上高亮显示'],
  infected: ['감염', 'Infected', '已感染'],
  shrink: ['안전 구역 축소', 'Zone shrinking', '安全区缩小'],
  faster: ['좀비 가속!', 'Zombies are faster!', '僵尸加速！'],
  last: ['최후의 대결', 'Final chase', '最终对决'],
  finalSurvivor: ['최후의 생존자', 'Last standing', '最后的幸存者'],
  time: ['생존 시간', 'Survival time', '生存时间'],
  order: ['감염 순서', 'Infection order', '感染顺序'],
  replay: ['다시 보기', 'Replay', '回放'],
  confirm: ['확인', 'OK', '确定'],
  help: ['게임 방법', 'How to play', '玩法'],
  helpRules: [
    '2~60명의 이름을 입력하고 시작하세요. 같은 이름을 여러 번 넣으려면 영수*3처럼 입력하세요. 캐릭터는 자동으로 움직이며 설정한 인원만 남으면 끝납니다.',
    'Enter 2–60 names. Use Alex*3 for three entries. Everyone runs automatically until the selected number of survivors remains.',
    '输入 2–60 个名字。输入小明*3可重复三次。角色自动移动，剩下指定人数时结束。',
  ],
  helpMove: [
    '좀비가 다가오면 전력 질주하지만 지치면 느려집니다. 느낌표가 뜨면 좀비가 돌진합니다. 물리면 잠시 후 좀비가 되어 추격에 합류합니다. 8초마다 안전 구역이 좁아집니다.',
    'Survivors sprint until tired. An exclamation mark signals a lunge. Anyone bitten joins the chase as a zombie. The arena shrinks every 8 seconds.',
    '幸存者会冲刺，疲劳后减速。出现感叹号时僵尸将猛扑。被咬后会变成僵尸。每 8 秒安全区缩小。',
  ],
  helpSeed: [
    '결과 화면에서 다시 보기를 누르면 같은 경기를 재현합니다. 새 경기를 시작하면 추첨 해시가 바뀝니다.',
    'Replay repeats the same draw. A new game generates a new hash.',
    '回放可重现相同结果。新游戏将生成新的哈希值。',
  ],
  copyResult: ['결과 복사', 'Copy results', '复制结果'],
  github: ['GitHub 저장소', 'GitHub repository', 'GitHub 仓库'],
  coffee: ['커피 후원', 'Buy me a coffee', '请我喝咖啡'],
  home: ['포털 홈', 'Portal home', '门户首页'],
  copied: ['결과를 복사했습니다.', 'Results copied.', '结果已复制。'],
  error: ['복사할 수 없습니다.', 'Could not copy.', '无法复制。'],
  invalid: [
    '참여자는 2명에서 60명까지 입력하세요.',
    'Enter 2 to 60 participants.',
    '请输入 2 到 60 名参与者。',
  ],
  goalError: [
    '생존자 수를 참여자 수보다 적게 설정하세요.',
    'Choose fewer survivors than participants.',
    '幸存者人数必须少于参与者人数。',
  ],
};
function read(key, fallback) {
  try {
    return localStorage.getItem('zombie-arena-' + key) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem('zombie-arena-' + key, value);
  } catch {
    /* Private browsing */
  }
}
const languages = ['ko', 'en', 'zh'];
let language = read('lang', navigator.language.split('-')[0]);
if (!languages.includes(language)) language = 'en';
const t = (key) => words[key][languages.indexOf(language)];
const format = (s) => s.toFixed(3) + 's';
let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2400);
}

const audio = {
  enabled: read('sound', 'on') !== 'off',
  init() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!this.enabled || !Audio) return;
    this.ctx ??= new Audio();
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },
  play(notes, type = 'square', duration = 0.18) {
    if (!this.enabled || !this.ctx) return;
    notes.forEach((hz, i) => {
      const osc = this.ctx.createOscillator(),
        gain = this.ctx.createGain();
      const at = this.ctx.currentTime + i * 0.104;
      osc.type = type;
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.055, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(at);
      osc.stop(at + duration);
    });
  },
};

function parseParticipants(text) {
  const names = [];
  for (const part of text.split(/[,，\n]/)) {
    const raw = part.trim();
    if (!raw) continue;
    const match = raw.match(/^(.+)\*(\d+)$/);
    const name = Array.from(match ? match[1].trim() : raw)
      .slice(0, 32)
      .join('');
    const count = match ? Number(match[2]) || 1 : 1;
    for (let i = 0; i < count && names.length <= MAX_PARTICIPANTS; i++) names.push(name);
    if (names.length > MAX_PARTICIPANTS) break;
  }
  return SeededDraw.labels(names);
}

class ZombieSurvival {
  constructor() {
    this.view = new ArenaView($('gameCanvas'));
    this.celebCanvas = $('celebCanvas');
    this.celebCtx = this.celebCanvas.getContext('2d');
    this.reducedMotion = this.view.reduced;
    this.reset();
    new ResizeObserver(() => {
      this.view.resize();
      this.celebCanvas.width = innerWidth;
      this.celebCanvas.height = innerHeight;
      this.draw();
    }).observe(this.view.canvas);
    document.fonts.ready.then(() => {
      this.view.labels.clear();
      this.draw();
    });
  }

  get entities() {
    return this.sim.entities;
  }
  get infectedOrder() {
    return this.sim.infectedOrder;
  }
  get gameTimeSeconds() {
    return this.sim.time;
  }

  reset(fresh = false) {
    this.isRunning = false;
    this.paused = false;
    clearTimeout(this.resultTimer);
    this.resultTimer = null;
    this.stopCelebration();
    const participants = parseParticipants($('participants').value);
    if (participants[this.view.selected] !== this.participants?.[this.view.selected])
      this.view.selected = null;
    this.participants = participants;
    this.goal = Number($('survivorCount').value);
    this.settings = [
      this.participants.slice(0, MAX_PARTICIPANTS),
      Number($('zombieCount').value),
      this.goal,
    ];
    seed.prepare(this.settings, fresh || seed.used);
    this.setup(seed.stream(), false);
  }

  setup(random, playing) {
    cancelAnimationFrame(this.animationId);
    this.sim = new Outbreak(...this.settings, random);
    this.isRunning = playing;
    this.paused = false;
    this.gameStarted = playing;
    this.accumulator = 0;
    this.lastTimestamp = 0;
    this.view.labels.clear();
    $('count').textContent =
      this.participants.length > MAX_PARTICIPANTS ? MAX_PARTICIPANTS + '+' : this.participants.length;
    $('proof').textContent = 'HASH ' + seed.hash;
    $('copyResultBtn').disabled = true;
    document.querySelector('.marquee').hidden = playing;
    this.updateUI();
    this.updateRanking();
    this.draw();
    if (playing || !this.reducedMotion) this.requestFrame();
  }

  start(replay = false) {
    if (this.isRunning || this.resultTimer) return false;
    if (this.participants.length < 2 || this.participants.length > MAX_PARTICIPANTS)
      return toast(t('invalid'));
    if (this.goal >= this.participants.length) return toast(t('goalError'));
    audio.init();
    audio.play([262, 392, 523]);
    this.setup(seed.start(this.settings, replay), true);
    if (innerWidth <= 760) this.view.canvas.scrollIntoView({ block: 'start' });
    return true;
  }

  pause() {
    if (!this.isRunning) return;
    this.paused = !this.paused;
    this.lastTimestamp = 0;
    cancelAnimationFrame(this.animationId);
    if (!this.paused) this.requestFrame();
    this.updateUI();
  }

  updateUI() {
    for (const id of ['participants', 'zombieCount', 'survivorCount', 'langSelect', 'helpBtn']) {
      $(id).disabled = this.isRunning || !!this.resultTimer;
    }
    $('startBtn').disabled = !!this.resultTimer;
    $('startBtn').classList.toggle('playing', this.isRunning && !this.paused);
    $('live').classList.toggle('playing', this.isRunning && !this.paused);
    $('startLabel').textContent = t(!this.isRunning ? 'start' : this.paused ? 'resume' : 'pause');
    $('live').textContent = this.paused
      ? 'PAUSE'
      : this.isRunning
        ? 'LIVE'
        : this.gameStarted
          ? 'END'
          : 'READY';
    $('tagline').textContent = t(this.goal === 1 ? 'tagline' : 'team');
    this.hud();
  }

  hud() {
    const time = this.sim.time;
    const alive = this.settings[0].length - this.infectedOrder.length;
    const hit = this.infectedOrder.at(-1);
    const put = (id, value) => {
      if ($(id).textContent !== String(value)) $(id).textContent = value;
    };
    put('humanCount', alive);
    put('zombieCountDisplay', this.entities.length - alive);
    const minutes = String(Math.floor(time / 60)).padStart(2, '0');
    const seconds = String(Math.floor(time % 60)).padStart(2, '0');
    put('timerDisplay', minutes + ':' + seconds);
    let message = '';
    if (this.paused) message = t('pause');
    else if (this.gameStarted) {
      if (!this.isRunning) message = t('finalSurvivor');
      else if (hit && time - hit.time < 1.2) message = hit.name + ' · ' + t('infected');
      else if (time % 8 >= 6) message = t('shrink') + '  ' + Math.ceil(8 - (time % 8));
      else if (time >= 8 && time % 8 < 2) message = t('faster');
      else if (alive === this.goal + 1) message = t('last');
      else message = 'WAVE 0' + (1 + this.sim.phase);
    }
    put('action', message);
    $('action').classList.toggle(
      'hot',
      this.isRunning && (time % 8 >= 6 || (!!hit && time - hit.time < 1.2)),
    );
  }

  updateRanking() {
    const rows = document.createDocumentFragment();
    const survivors = this.sim.humans.sort((a, b) => a.index - b.index);
    const won = this.gameStarted && !this.isRunning;
    for (const e of [...survivors, ...this.infectedOrder.slice().reverse()]) {
      const out = e.time !== undefined;
      const row = document.createElement(out ? 'div' : 'button');
      row.className = 'row' + (out ? ' red' : this.gameStarted ? ' green' : '');
      if (this.settings[0].length > 9) {
        const number = document.createElement('span');
        number.textContent = e.index + 1;
        row.append(number);
      }
      if (!out) {
        row.title = t('follow') + ' · ' + e.name;
        row.setAttribute('aria-pressed', String(this.view.selected === e.index));
        row.onclick = () => {
          this.view.selected = this.view.selected === e.index ? null : e.index;
          for (const button of $('rankingList').querySelectorAll('button')) {
            button.setAttribute('aria-pressed', String(button === row && this.view.selected !== null));
          }
          this.draw();
          if (innerWidth <= 760 && this.view.selected !== null)
            this.view.canvas.scrollIntoView({ block: 'start' });
        };
      }
      const name = document.createElement('b'),
        status = document.createElement('em');
      name.textContent = e.name;
      name.title = e.name;
      status.textContent = out
        ? t('infected') + ' ' + format(e.time)
        : t(won ? 'win' : this.gameStarted ? 'alive' : 'wait');
      row.append(
        actors.portrait(e.index, false, out ? 'dizzy' : won ? 'victory' : 'idle'),
        name,
        status,
      );
      rows.append(row);
    }
    $('rankingList').replaceChildren(rows);
  }

  draw(now = performance.now()) {
    this.view.draw(this.sim, this.gameStarted, now);
  }

  requestFrame() {
    this.animationId = requestAnimationFrame((ts) => this.gameLoop(ts));
  }

  gameLoop(timestamp) {
    if (this.paused) return;
    if (!this.gameStarted) {
      if (timestamp - this.lastTimestamp >= 50) {
        this.lastTimestamp = timestamp;
        this.draw(timestamp);
      }
      this.requestFrame();
      return;
    }
    if (!this.isRunning) return;
    if (!this.lastTimestamp) this.lastTimestamp = timestamp;
    this.accumulator += Math.max(0, Math.min(0.1, (timestamp - this.lastTimestamp) / 1000));
    this.lastTimestamp = timestamp;
    const before = this.infectedOrder.length;
    while (this.accumulator >= 1 / 60 && this.isRunning) {
      this.accumulator -= 1 / 60;
      if (this.sim.advance()) this.finish();
      if (
        this.isRunning &&
        this.settings[0].length - this.infectedOrder.length === this.goal + 1 &&
        this.sim.tick % 54 === 0
      )
        audio.play([94, 72], 'sine', 0.24);
      if (this.sim.tick % 480 === 360 || this.sim.tick % 480 === 420)
        audio.play([330], 'triangle', 0.35);
    }
    if (this.infectedOrder.length !== before) {
      audio.play([145, 73, 42], 'sawtooth', 0.25);
      this.updateRanking();
    }
    this.draw(timestamp);
    this.hud();
    if (this.isRunning) this.requestFrame();
  }

  finish() {
    this.isRunning = false;
    this.resultTimer = setTimeout(() => {
      this.resultTimer = null;
      this.updateUI();
      $('copyResultBtn').disabled = false;
      const winners = this.sim.humans;
      $('winnerName').textContent = winners.map((w) => w.name).join(', ');
      $('winnerStats').textContent = t('time') + '  ' + format(this.sim.time);
      $('resultProof').textContent = 'HASH ' + seed.hash;
      $('podium').replaceChildren(
        ...winners.map((w) => {
          // Two players may use the same cached sprite. Each needs a separate DOM node.
          const canvas = actors.sheet(36);
          canvas.getContext('2d').drawImage(actors.pose(w.index, false, 0, 'victory'), 0, 0);
          return canvas;
        }),
      );
      $('winnerOverlay').showModal();
      $('winnerOverlay').classList.add('show');
      $('closeWinnerBtn').focus();
      audio.play([392, 523, 659, 784, 1046], 'triangle', 0.55);
      if (!this.reducedMotion) this.startCelebration();
    }, 950);
    this.updateUI();
  }

  getResultText() {
    return [
      t('title'),
      t('finalSurvivor') + ' · ' + this.sim.humans.map((w) => w.name).join(', '),
      t('time') + ' ' + format(this.sim.time),
      '',
      t('order'),
      ...this.infectedOrder.map((e, i) => i + 1 + '. ' + e.name + ' (' + format(e.time) + ')'),
      '',
      'HASH ' + seed.hash,
      'https://pages.euiyun.com/lottery/zombie-arena/',
    ].join('\n');
  }

  startCelebration() {
    this.stopCelebration();
    const colors = ['#ff4169', '#a86bff', '#55d9ff', '#ffe05d', '#65ff9c'];
    this.celebrationParticles = Array.from({ length: 150 }, (_, index) => ({
      x: this.celebCanvas.width * (0.2 + Math.random() * 0.6),
      y: this.celebCanvas.height * (0.32 + Math.random() * 0.16),
      vx: (Math.random() - 0.5) * 9,
      vy: -4 - Math.random() * 8,
      gravity: 0.12 + Math.random() * 0.08,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.25,
      size: 4 + Math.random() * 7,
      color: colors[index % colors.length],
      life: 1,
    }));
    let last = performance.now();
    const animate = (now) => {
      const dtScale = Math.min(0.1, Math.max(0, now - last) / 1000) * 60;
      last = now;
      const ctx = this.celebCtx;
      ctx.clearRect(0, 0, this.celebCanvas.width, this.celebCanvas.height);
      let alive = false;
      for (const particle of this.celebrationParticles) {
        if (particle.life <= 0) continue;
        alive = true;
        particle.x += particle.vx * dtScale;
        particle.y += particle.vy * dtScale;
        particle.vy += particle.gravity * dtScale;
        particle.rotation += particle.spin * dtScale;
        particle.life -= 0.008 * dtScale;
        ctx.save();
        ctx.globalAlpha = Math.max(0, particle.life);
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.rotation);
        ctx.fillStyle = particle.color;
        ctx.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
        ctx.restore();
      }
      if (alive) this.celebrationAnimationId = requestAnimationFrame(animate);
      else this.stopCelebration();
    };
    this.celebrationAnimationId = requestAnimationFrame(animate);
  }

  stopCelebration() {
    if (this.celebrationAnimationId) cancelAnimationFrame(this.celebrationAnimationId);
    this.celebrationAnimationId = null;
    this.celebrationParticles = [];
    if (this.celebCtx) this.celebCtx.clearRect(0, 0, this.celebCanvas.width, this.celebCanvas.height);
  }
}

function syncTools() {
  $('soundToggle').dataset.tip = audio.enabled ? 'mute' : 'unmute';
  $('soundToggle').setAttribute('aria-pressed', String(audio.enabled));
  $('expand').dataset.tip = document.fullscreenElement ? 'exit' : 'expand';
  document.querySelectorAll('[data-tip]').forEach((el) => {
    el.title = t(el.dataset.tip);
    el.setAttribute('aria-label', el.title);
  });
}
function translate() {
  document.documentElement.lang = language;
  $('langSelect').value = language;
  document.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
  document.querySelectorAll('.icon-btn').forEach((el) => {
    el.dataset.tooltip = t(el.dataset.tooltipI18n || 'home');
    el.setAttribute('aria-label', el.dataset.tooltip);
  });
  $('gameCanvas').setAttribute('aria-label', t('title'));
  $('participants').placeholder = t('hint');
  syncTools();
}
function syncSlider(id) {
  const slider = $(id + 'Count');
  $(id + 'Value').textContent = slider.value;
  slider.style.setProperty('--progress', (slider.value - 1) * 25 + '%');
}
paintTitle($('logo'));
$('brand').append(actors.portrait(0, true));
translate();
$('participants').value = read('participants', $('participants').value);
for (const key of ['zombie', 'survivor']) {
  const slider = $(key + 'Count');
  slider.value = read(key + '-count', slider.value);
  syncSlider(key);
  slider.oninput = () => {
    syncSlider(key);
    save(key + '-count', slider.value);
    game.reset();
  };
}
const game = new ZombieSurvival();
$('participants').oninput = () => {
  save('participants', $('participants').value);
  game.reset();
};
$('langSelect').onchange = () => {
  language = $('langSelect').value;
  save('lang', language);
  translate();
  game.updateUI();
  game.updateRanking();
};
$('startBtn').onclick = () => (game.isRunning ? game.pause() : game.start());
$('resetBtn').onclick = () => game.reset(true);
$('soundToggle').onclick = () => {
  audio.enabled = !audio.enabled;
  save('sound', audio.enabled ? 'on' : 'off');
  syncTools();
  audio.init();
  audio.play([523, 784]);
};
$('expand').hidden = !document.fullscreenEnabled;
$('expand').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
};
document.addEventListener('fullscreenchange', syncTools);
$('helpBtn').onclick = () => $('helpModal').showModal();
$('closeHelpBtn').onclick = () => $('helpModal').close();
$('winnerOverlay').onclose = () => {
  $('winnerOverlay').classList.remove('show');
  game.stopCelebration();
};
$('closeWinnerBtn').onclick = () => $('winnerOverlay').close();
$('replay').onclick = () => {
  $('winnerOverlay').close();
  game.start(true);
};
$('copyResultBtn').onclick = async () => {
  try {
    await navigator.clipboard.writeText(game.getResultText());
    toast(t('copied'));
  } catch {
    toast(t('error'));
  }
};
if (new URLSearchParams(location.search).has('qa')) window.__zombieArenaGame = game;
