'use strict';

const GAME_VERSION = '4.0.0';
const drawSeed = new SeededDraw('roulette-' + GAME_VERSION);
const MAX_PARTICIPANTS = 400;
const MAX_NAME_LENGTH = 32;
const STORAGE_PREFIX = 'playpick-roulette-';
const QA_MODE = new URLSearchParams(location.search).has('qa');
const TIME_SCALE = QA_MODE ? 0.018 : 1;
const TAU = Math.PI * 2;

const COLORS = ['#ffda44', '#ff8172', '#66deeb', '#bda0ff', '#ffaf49', '#ff92c4', '#72e7b0', '#70baff'];
const els = Object.fromEntries([...document.querySelectorAll('[id]')].map((el) => [el.id, el]));
const closeup = new Closeup(els.closeup, els.wheelMachine, COLORS);
const buttonLabel = els.startBtn.querySelector('span');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const state = {
  players: [],
  winners: [],
  audit: [],
  running: false,
  phase: 'READY',
  rng: null,
  targetWinners: 1,
  durationMs: 5000,
  rotation: 0,
  simulatedMs: 0,
  totalTurns: 0,
  token: 0,
  pending: new Map(),
  animationFrame: 0,
  animationResolve: null,
  inputTimer: 0,
  toastTimer: 0,
  celebrationFrame: 0,
  lastResult: '',
  wheelPlayers: [],
};
function reducedMotionValue() {
  if (QA_MODE) return TIME_SCALE;
  return reducedMotion.matches ? 0.18 : 1;
}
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
      if (AudioContext) {
        this.context = new AudioContext();
        this.out = this.context.createDynamicsCompressor();
        this.out.threshold.value = -14;
        this.out.connect(this.context.destination);
      }
    }
    if (this.context?.state === 'suspended') this.context.resume();
  },
  tone(frequency, duration = 0.07, type = 'sine', volume = 0.035, delay = 0, to = frequency) {
    if (!this.enabled) return;
    this.init();
    if (!this.context) return;
    const at = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, at);
    oscillator.frequency.exponentialRampToValueAtTime(to, at + duration);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    oscillator.connect(gain).connect(this.out);
    oscillator.start(at);
    oscillator.stop(at + duration);
  },
  start() {
    [330, 495, 660].forEach((note, index) => this.tone(note, 0.16, 'triangle', 0.04, index * 0.06));
  },
  // The slower the wheel, the heavier every single pin sounds.
  tick(speed) {
    const slow = Math.max(0, 1 - speed / 9);
    this.tone(940 - slow * 330, 0.05 + slow * 0.05, 'triangle', 0.052 + slow * 0.07, 0, 940 - slow * 560);
    if (slow > 0.2) this.tone(150, 0.09, 'sine', 0.14 * slow, 0, 70);
  },
  heart(force) {
    this.tone(78, 0.15, 'sine', 0.2 * force, 0, 45);
    this.tone(66, 0.17, 'sine', 0.16 * force, 0.17, 40);
  },
  creak() {
    this.tone(210, 0.16, 'sawtooth', 0.018, 0, 290);
  },
  slip(over) {
    if (over) {
      this.tone(520, 0.13, 'square', 0.07, 0, 190);
      this.tone(120, 0.2, 'sine', 0.2, 0, 55);
    } else this.tone(260, 0.42, 'triangle', 0.13, 0, 660);
  },
  winner() {
    [523, 659, 784].forEach((note, index) => this.tone(note, 0.26, 'triangle', 0.047, index * 0.09));
  },
  finish() {
    [523, 659, 784, 1047].forEach((note, index) => this.tone(note, 0.34, 'triangle', 0.052, index * 0.12));
  },
};

function setSoundUi() {
  els.soundBtn.title = sound.enabled ? '소리 끄기' : '소리 켜기';
  els.soundBtn.setAttribute('aria-label', els.soundBtn.title);
  els.soundBtn.setAttribute('aria-pressed', sound.enabled);
}
function parseParticipants(value = els.participants.value) {
  state.overflow = false;
  const names = [];
  for (const rawToken of value.split(/[,\n]/)) {
    const token = rawToken.trim();
    if (!token) continue;
    const match = token.match(/^(.*?)(?:\*(\d+))?$/);
    const rawName = (match?.[1] || '').trim();
    if (!rawName) continue;
    const name = [...rawName].slice(0, MAX_NAME_LENGTH).join('');
    const requested = match?.[2] ? Number.parseInt(match[2], 10) : 1;
    if (names.length + Math.max(1, requested) > MAX_PARTICIPANTS) state.overflow = true;
    const count = Math.min(Math.max(1, requested), MAX_PARTICIPANTS - names.length);
    for (let index = 0; index < count && names.length < MAX_PARTICIPANTS; index += 1) names.push(name);
  }
  const labels = SeededDraw.labels(names);
  return names.map((name, id) => ({ id, name, label: labels[id], status: 'active' }));
}
function settings() {
  return [state.players.map((p) => p.label), els.winnerCount.value, els.spinDuration.value];
}
const cards = [...els.pointerStrip.children];

// 지민이냐, 도우냐: picks the particle by the final consonant.
function josa(word, closed, open) {
  const code = word.trim().charCodeAt(word.trim().length - 1);
  if (code >= 0xac00 && code <= 0xd7a3) return word + ((code - 0xac00) % 28 ? closed : open);
  return word + (/[013678lmnr]$/i.test(word) ? closed : open);
}
function call(text, tone = '') {
  els.call.textContent = text;
  els.call.className = tone;
  if (!text || reducedMotion.matches) return;
  els.call.animate(
    [
      { transform: 'translateX(-50%) scale(.6)', opacity: 0 },
      { transform: 'translateX(-50%) scale(1.1)', opacity: 1, offset: 0.65 },
      { transform: 'translateX(-50%)', opacity: 1 },
    ],
    { duration: 240, easing: 'ease-out' },
  );
}

function showPointer(index) {
  const players = state.wheelPlayers;
  if (!players.length) return;
  cards.forEach((card, i) => {
    const player = players[(index + i - 1 + players.length) % players.length];
    const prefix = i === 1 && els.gameArea.classList.contains('landed') ? '당첨 ' : '';
    card.firstElementChild.textContent = prefix + '#' + (player.id + 1);
    card.lastElementChild.textContent = player.label;
    card.title = player.label;
  });
}
function renderRoster() {
  const query = els.rosterSearch.value.trim().toLowerCase();
  const list = document.createDocumentFragment();
  for (const p of state.players) {
    const id = '#' + (p.id + 1);
    if (!p.label.toLowerCase().includes(query) && id !== query) continue;
    const row = document.createElement('li');
    const number = document.createElement('b');
    number.textContent = id;
    row.append(number, p.label);
    list.append(row);
  }
  if (!list.childElementCount) list.append('일치하는 참가자가 없습니다.');
  els.rosterList.replaceChildren(list);
}
function activePlayers() {
  return state.players.filter((player) => player.status === 'active');
}
function formatTime(ms) {
  return `${(ms / 1000).toFixed(3)}s`;
}
function setPhase(phase) {
  state.phase = phase;
}
function setControlsLocked(locked) {
  [els.participants, els.winnerCount, els.spinDuration, els.startBtn, els.hub, els.rosterBtn, els.helpBtn].forEach(
    (control) => {
      control.disabled = locked;
    },
  );
}
function saveSettings() {
  storage.set('participants', els.participants.value);
  storage.set('winner-count', els.winnerCount.value);
  storage.set('duration', els.spinDuration.value);
}
function restoreSettings() {
  const participants = storage.get('participants', null);
  let winnerCount = storage.get('winner-count');
  let duration = storage.get('duration');
  if (!winnerCount && !duration) {
    try {
      const legacy = JSON.parse(localStorage.getItem('rouletteSettings') || '{}');
      winnerCount = legacy.winnerCount || '';
      duration = legacy.spinDuration || '';
    } catch {}
  }
  if (participants !== null) els.participants.value = participants;
  if (/^[1-5]$/.test(winnerCount)) els.winnerCount.value = winnerCount;
  if (['3', '5', '7'].includes(String(duration))) els.spinDuration.value = duration;
}
function cancelRun() {
  state.token += 1;
  state.pending.forEach((resolve, timeout) => {
    clearTimeout(timeout);
    resolve(false);
  });
  state.pending.clear();
  closeup.close();
  call('');
  cancelAnimationFrame(state.animationFrame);
  state.animationFrame = 0;
  if (state.animationResolve) state.animationResolve(false);
  state.animationResolve = null;
}
function pause(duration, token) {
  state.simulatedMs += duration;
  return new Promise((resolve) => {
    const timeout = setTimeout(
      () => {
        state.pending.delete(timeout);
        resolve(token === state.token);
      },
      Math.max(1, Math.round(duration * TIME_SCALE)),
    );
    state.pending.set(timeout, resolve);
  });
}
function updateWinnerOptions(count) {
  const maximum = Math.max(1, Math.min(5, count - 1));
  [...els.winnerCount.options].forEach((option) => {
    option.disabled = Number(option.value) > maximum;
  });
  if (Number(els.winnerCount.value) > maximum) els.winnerCount.value = String(maximum);
}

function renderLobby() {
  if (state.running) return;
  state.players = parseParticipants();
  state.simulatedMs = 0;
  state.totalTurns = 0;
  state.winners = [];
  state.audit = [];
  state.lastResult = '';
  state.rotation = 0;
  const count = state.players.length;
  updateWinnerOptions(count);
  saveSettings();
  els.gameArea.classList.remove('running', 'landed');
  els.arenaProof.textContent = 'HASH ' + drawSeed.prepare(settings(), drawSeed.used);
  els.arenaTitle.textContent = state.overflow ? '400명 초과' : count < 2 ? '2명 이상 입력' : '준비 완료';
  els.participantCount.textContent = state.overflow ? '400명 초과' : count + '명';
  els.participantCount.classList.toggle('error', state.overflow || count < 2);
  buttonLabel.textContent = '룰렛 돌리기';
  setPhase(state.overflow || count < 2 ? 'INVALID' : 'READY');
  renderWinnerHistory();
  drawWheel(state.players);
}

function winnerRow(player, index) {
  const row = document.createElement('div');
  row.className = 'winner';
  const position = document.createElement('b');
  position.textContent = index + 1;
  const number = document.createElement('small');
  number.textContent = '#' + (player.id + 1);
  row.append(position, player.label, number);
  return row;
}

function renderWinnerHistory() {
  els.winnerProgress.textContent = state.winners.length + ' / ' + els.winnerCount.value;
  els.winnerHistory.replaceChildren(...state.winners.map(winnerRow));
  els.winnerHistory.scrollTop = els.winnerHistory.scrollHeight;
}

function decorateStage() {
  for (let i = 0; i < 32; i++) {
    const bulb = document.createElement('i');
    bulb.style.setProperty('--angle', (i * 360) / 32 + 'deg');
    bulb.style.setProperty('--delay', (-i % 4) * 0.14 + 's');
    els.studs.append(bulb);
  }
  // Positions are percentages of the stage, clear of the pointer and labels.
  const pieces = [
    [10, 22, 30, 28, 0],
    [16, 16, 13, -23, 2],
    [5, 42, 18, -46, 3],
    [17, 32, 19, 64, 4],
    [8, 66, 25, -30, 4],
    [18, 76, 14, 36, 2],
    [12, 90, 28, -56, 0],
    [27, 91, 15, 27, 3],
    [83, 14, 20, -48, 4],
    [94, 25, 30, 59, 0],
    [89, 41, 14, -23, 2],
    [95, 56, 25, 28, 3],
    [84, 69, 19, -61, 0],
    [92, 82, 29, 41, 4],
    [78, 94, 14, 12, 2],
    [70, 9, 13, 36, 2],
    [21, 23, 38, 12],
    [9, 52, 26, -7],
    [21, 84, 40, -12],
    [6, 80, 16, 7],
    [85, 29, 30, 6],
    [90, 63, 40, 9],
    [79, 82, 22, -9],
    [25, 9, 16, 8],
    [74, 20, 14, 0],
  ];
  const streamers = document.querySelector('.streamers');
  const palette = ['#ffdb3d', '#fffad7', '#68f0ec', '#ff9ec8', '#ff755c'];
  for (const [x, y, size, angle, color] of pieces) {
    const spark = color === undefined;
    const el = document.createElementNS(
      spark ? 'http://www.w3.org/2000/svg' : 'http://www.w3.org/1999/xhtml',
      spark ? 'svg' : 'i',
    );
    if (spark) {
      el.setAttribute('viewBox', '0 0 50 64');
      el.classList.add('sparkle');
      el.innerHTML = '<use href="#spark"/>';
    }
    el.style.cssText = `--x:${x}%;--y:${y}%;--size:${size / 9}cqmin;--angle:${angle}deg;--color:${palette[color ?? (size > 32 ? 0 : 1)]};--delay:-${x % 5}s`;
    streamers.append(el);
  }
}

// Angle zero centers the first ticket at twelve o'clock.
const pointerIndex = Spin.pointerIndex;

function drawWheel(players) {
  state.wheelPlayers = players;
  const canvas = els.wheelCanvas;
  const count = players.length;
  const dense = count > 32 || (count > 16 && Math.min(els.gameArea.clientWidth, els.gameArea.clientHeight) < 600);
  els.gameArea.classList.toggle('dense', dense);
  els.nameLayer.replaceChildren();
  rotateWheel(state.rotation);
  // Cache the face at double resolution. Only the compositor rotates it.
  const size = Math.max(2, Math.min(2400, canvas.clientWidth * 2));
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(size / 1000, 0, 0, size / 1000, size / 2, size / 2);
  if (!count) return;
  const slice = TAU / count;
  const landed = els.gameArea.classList.contains('landed');
  const anchor = pointerIndex(state.rotation, count);
  showPointer(anchor);
  for (let i = 0; i < count; i++) {
    const angle = i * slice - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 501, angle - slice / 2, angle + slice / 2 + 0.001);
    ctx.closePath();
    ctx.fillStyle = COLORS[players[i].id % COLORS.length];
    ctx.fill();
    if (landed && i !== anchor) {
      ctx.fillStyle = '#12133355';
      ctx.fill();
    }
  }
  // Recessed edge and separators are painted once per round.
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 500);
  shade.addColorStop(0, '#ffffff66');
  shade.addColorStop(0.9, '#ffffff00');
  shade.addColorStop(0.95, '#ffffff00');
  shade.addColorStop(0.951, '#42144818');
  shade.addColorStop(1, '#32123536');
  ctx.fillStyle = shade;
  ctx.fillRect(-500, -500, 1000, 1000);
  if (count > 1 && count <= 160) {
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const angle = (i - 0.5) * slice;
      ctx.moveTo(0, 0);
      ctx.lineTo(501 * Math.sin(angle), -501 * Math.cos(angle));
    }
    ctx.strokeStyle = '#191932';
    ctx.lineWidth = Math.min(6, 93 / count);
    ctx.stroke();
  }
  const pins = count * Spin.pinsPerName(count);
  if (count > 1 && pins <= 100) {
    for (let i = 0; i < pins; i++) {
      const angle = ((i + 0.5) * TAU) / pins + (Spin.pinsPerName(count) % 2 ? 0 : Math.PI / pins);
      const x = 482 * Math.sin(angle);
      const y = -482 * Math.cos(angle);
      ctx.beginPath();
      ctx.arc(x, y, Math.min(11, 520 / pins), 0, TAU);
      ctx.fillStyle = '#191932';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, Math.min(7.5, 340 / pins), 0, TAU);
      ctx.fillStyle = '#fff7dc';
      ctx.fill();
    }
  }

  const stride = dense ? Math.ceil(count / (size < 750 ? 10 : 18)) : 1;
  const radial = !dense && count > 10;
  const maxWidth = radial ? 286 : Math.min(270, 1630 / count);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let offset = 0; offset < count; offset += stride) {
    if (count - offset < stride * 0.72) break;
    const index = ((landed ? anchor : 0) + offset) % count;
    const player = players[index];
    const angle = index * slice;
    const label = player.label;
    const fontSize = radial ? Math.min(56, 1190 / count) : 66;
    ctx.font = `900 ${fontSize}px "Apple SD Gothic Neo", Pretendard, sans-serif`;
    const width = ctx.measureText(label).width;
    const adjusted = Math.min(fontSize, Math.max(40, (fontSize * maxWidth) / width));
    ctx.font = `900 ${adjusted}px "Apple SD Gothic Neo", Pretendard, sans-serif`;
    // Long labels would be indistinguishable after truncation. Use the roster number.
    const text = dense || ctx.measureText(label).width > maxWidth + 0.01 ? '#' + (player.id + 1) : label;
    if (radial) {
      ctx.save();
      ctx.translate(323 * Math.sin(angle), -323 * Math.cos(angle));
      const facing = angle + state.rotation - Math.PI / 2;
      ctx.rotate(angle - Math.PI / 2 + (Math.cos(facing) < 0 ? Math.PI : 0));
      ctx.fillStyle = '#191932';
      ctx.fillText(text, 0, 3, maxWidth);
      ctx.restore();
    } else {
      // Keep names upright without repainting the face during the spin.
      const tag = document.createElement('span');
      tag.style.setProperty('--angle', angle + 'rad');
      if (!dense) tag.style.fontSize = adjusted * 0.088 + 'cqw';
      tag.textContent = text;
      els.nameLayer.append(tag);
    }
  }
}

function rotateWheel(rotation) {
  els.wheelCanvas.style.transform = `rotate(${rotation}rad)`;
  els.nameLayer.style.setProperty('--rotation', rotation + 'rad');
}

function bendPointer(angle) {
  els.wheelPointer.style.transform = angle ? `rotate(${-angle}rad)` : '';
}

// The plan knows the whole motion; this only shows it and reacts to what happens on the way.
function animateWheel(plan, contestants, grand, token) {
  state.simulatedMs += plan.durationMs;
  const still = reducedMotion.matches;
  const realDuration = Math.max(1, plan.durationMs * reducedMotionValue());
  const [stays, comes] = plan.rivals.map((index) => contestants[index].label);
  // With many slices the pointer crosses hundreds of segments per second;
  // throttle the tick feedback so it stays a ratchet, not a machine gun.
  const minTickGap = 55;
  let lastGap = plan.at(0).gap,
    lastTickAt = -Infinity,
    lastReadAt = -Infinity,
    lastReadIndex = -1,
    beatAt = 0,
    step = 0;
  return new Promise((resolve) => {
    const started = performance.now();
    state.animationResolve = resolve;
    const frame = (timestamp) => {
      if (token !== state.token) {
        state.animationResolve = null;
        resolve(false);
        return;
      }
      const progress = Math.max(0, Math.min(1, (timestamp - started) / realDuration));
      const ms = still && progress < 1 ? 0 : progress * plan.durationMs;
      const { x, gap, speed } = plan.at(ms);
      state.rotation = progress === 1 ? plan.finalRotation : plan.rotation(x);
      const index = plan.names(gap);
      if (index !== lastReadIndex && (timestamp - lastReadAt > 70 || progress === 1)) {
        showPointer(index);
        lastReadIndex = index;
        lastReadAt = timestamp;
      }
      if (gap !== lastGap) {
        const forward = gap > lastGap;
        lastGap = gap;
        if (timestamp - lastTickAt >= minTickGap && !(step > 2 && forward)) {
          lastTickAt = timestamp;
          sound.tick(speed);
        }
      }
      if (!still) {
        if (!closeup.on && ms > plan.coastMs - 1000 && progress < 1) {
          closeup.open(plan, contestants);
          if (grand) call(state.targetWinners > 1 ? '마지막 한 자리!' : '이제 마지막 몇 칸!');
        }
        if (closeup.on) closeup.draw(ms, timestamp);
        else {
          rotateWheel(state.rotation);
          bendPointer(speed > 0.5 ? closeup.lean(x, gap, speed, timestamp) : 0);
        }
        if (step === 0 && ms > plan.hangFrom - 260) {
          step = 1;
          call(josa(stays, '이냐', '냐') + ', ' + josa(comes, '이냐', '냐') + '!', 'tense');
          beatAt = 0;
        }
        if (step === 1 && ms > plan.hangTo) {
          step = 3;
          sound.slip(plan.over);
          call(plan.over ? '넘어갔다!!' : '되돌아왔다!!', 'hot');
        }
        if (step === 1 && timestamp > beatAt) {
          beatAt = timestamp + 520;
          sound.heart(1);
          sound.creak();
        }
      }
      if (progress < 1) {
        state.animationFrame = requestAnimationFrame(frame);
      } else {
        rotateWheel(state.rotation);
        bendPointer(0);
        state.animationFrame = 0;
        state.animationResolve = null;
        resolve(true);
      }
    };
    state.animationFrame = requestAnimationFrame(frame);
  });
}

async function performSpin(token) {
  const contestants = activePlayers();
  const spin = state.winners.length + 1;
  // The last winner gets the long finish, the ones before a short one.
  const grand = spin === state.targetWinners;
  const plan = Spin.plan(contestants.length, state.durationMs, grand, state.rng);
  const { index: expectedIndex, turns } = plan;
  state.rotation = 0;
  closeup.close();
  call('');
  els.gameArea.classList.remove('landed');
  els.arenaTitle.textContent = `추첨 ${spin} / ${state.targetWinners}`;
  setPhase('SPINNING');
  drawWheel(contestants);
  sound.start();
  if (!(await animateWheel(plan, contestants, grand, token)) || token !== state.token) return false;

  const landedIndex = pointerIndex(state.rotation, contestants.length);
  if (landedIndex !== expectedIndex) {
    resetGame();
    showToast('포인터 위치를 확인할 수 없어 추첨을 중단했습니다.');
    return false;
  }
  const winner = contestants[landedIndex];
  winner.status = 'winner';
  state.winners.push(winner);
  state.totalTurns += turns;
  state.audit.push({
    spin,
    contestants: contestants.map((player) => player.id),
    expectedIndex,
    landedIndex,
    winnerId: winner.id,
    turns,
    durationMs: plan.durationMs,
    finalRotation: state.rotation,
    timeMs: state.simulatedMs,
  });
  els.gameArea.classList.add('landed');
  drawWheel(contestants);
  if (closeup.on) closeup.land(landedIndex);
  if (!reducedMotion.matches) call(winner.label + ' 당첨!', 'won');
  els.arenaTitle.textContent = spin + '번째 당첨';
  renderWinnerHistory();
  setPhase('WINNER');
  sound.winner();
  return true;
}

function finishGame() {
  state.running = false;
  setPhase('COMPLETE');
  setControlsLocked(false);
  buttonLabel.textContent = '다시 돌리기';
  els.gameArea.classList.remove('running');
  els.arenaTitle.textContent = '추첨 완료';
  const stats = `${state.players.length}명 중 ${state.winners.length}명 당첨 · ${formatTime(state.simulatedMs)}`;
  const proof = 'HASH ' + drawSeed.hash;
  state.lastResult = [
    'PLAYPICK 룰렛 추첨 결과',
    ...state.winners.map((p, i) => `${i + 1}. ${p.label} (#${p.id + 1})`),
    stats + ' · ' + state.totalTurns + '바퀴',
    proof + ' · v' + GAME_VERSION,
  ].join('\n');
  els.resultStats.textContent = stats + ' · ' + proof;
  els.resultWinners.replaceChildren(...state.winners.map(winnerRow));
  sound.finish();
  if (!reducedMotion.matches) startCelebration();
  els.resultOverlay.classList.add('show');
  document.querySelectorAll('.brand,.control-panel,main').forEach((el) => (el.inert = true));
  els.resultOverlay.querySelector('.result-card').scrollTop = 0;
  els.resultCloseBtn.focus({ preventScroll: true });
}

function closeResult() {
  stopCelebration();
  closeup.close();
  call('');
  els.resultOverlay.classList.remove('show');
  document.querySelectorAll('.brand,.control-panel,main').forEach((el) => (el.inert = false));
}

async function startGame(replay = false) {
  if (state.running) return;
  flushInput();
  if (state.overflow || state.players.length < 2) {
    if (document.body.classList.contains('expanded')) toggleExpand();
    showToast(state.overflow ? '참가자는 최대 400명입니다.' : '참가자를 2명 이상 입력해 주세요.');
    els.participants.focus();
    return;
  }
  sound.init();
  cancelRun();
  const token = state.token;
  closeResult();
  state.running = true;
  state.players.forEach((player) => (player.status = 'active'));
  state.winners = [];
  state.audit = [];
  state.targetWinners = Number(els.winnerCount.value);
  state.durationMs = Number(els.spinDuration.value) * 1000;
  state.rng = drawSeed.start(settings(), replay);
  state.simulatedMs = 0;
  state.totalTurns = 0;
  state.lastResult = '';
  setControlsLocked(true);
  buttonLabel.textContent = '추첨 중…';
  renderWinnerHistory();
  els.arenaProof.textContent = 'HASH ' + drawSeed.hash;
  els.gameArea.classList.add('running');
  if (innerWidth <= 760)
    els.gameArea.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
  while (state.winners.length < state.targetWinners && token === state.token) {
    if (!(await performSpin(token))) return;
    if (token !== state.token || !(await pause(state.winners.length === state.targetWinners ? 2100 : 1250, token))) return;
  }
  if (token === state.token) finishGame();
}

function resetGame() {
  cancelRun();
  clearTimeout(state.inputTimer);
  state.inputTimer = 0;
  state.running = false;
  setControlsLocked(false);
  closeResult();
  drawSeed.prepare(settings(), true);
  renderLobby();
}

async function copyResult() {
  if (!state.lastResult) {
    showToast('완료된 룰렛 결과가 없습니다.');
    return;
  }
  try {
    await navigator.clipboard.writeText(state.lastResult);
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = state.lastResult;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
    } finally {
      textarea.remove();
    }
    if (!copied) return showToast('결과를 복사할 수 없습니다.');
  }
  showToast('당첨 결과와 해시를 복사했습니다.');
}
function showToast(message) {
  clearTimeout(state.toastTimer);
  els.toast.textContent = message;
  els.toast.classList.add('show');
  state.toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2200);
}
function resizeCelebrationCanvas() {
  const canvas = els.celebrationCanvas;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  canvas.style.width = `${innerWidth}px`;
  canvas.style.height = `${innerHeight}px`;
  canvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
}
function startCelebration() {
  stopCelebration();
  resizeCelebrationCanvas();
  els.celebrationCanvas.style.display = 'block';
  const context = els.celebrationCanvas.getContext('2d');
  const rng = Math.random;
  const particles = Array.from({ length: 130 }, (_, index) => ({
    x: innerWidth * ((index % 2 ? 0.8 : 0) + rng() * 0.2),
    y: innerHeight * (0.35 + rng() * 0.16),
    vx: (rng() - 0.5) * (290 + rng() * 330),
    vy: -200 - rng() * 420,
    gravity: 440 + rng() * 180,
    rotation: rng() * Math.PI,
    vr: (rng() - 0.5) * 10,
    size: 4 + rng() * 8,
    color: COLORS[index % COLORS.length],
    life: 3 + rng() * 2,
  }));
  let last = performance.now();
  let elapsed = 0;
  const frame = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    elapsed += dt;
    context.clearRect(0, 0, innerWidth, innerHeight);
    particles.forEach((particle) => {
      particle.life -= dt;
      if (particle.life <= 0) return;
      particle.vy += particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.rotation += particle.vr * dt;
      context.save();
      context.globalAlpha = Math.min(1, particle.life);
      context.translate(particle.x, particle.y);
      context.rotate(particle.rotation);
      context.fillStyle = particle.color;
      context.fillRect(-particle.size, -particle.size * 0.4, particle.size * 2, particle.size * 0.8);
      context.restore();
    });
    if (elapsed < 5.6) state.celebrationFrame = requestAnimationFrame(frame);
    else stopCelebration();
  };
  state.celebrationFrame = requestAnimationFrame(frame);
}
function stopCelebration() {
  cancelAnimationFrame(state.celebrationFrame);
  state.celebrationFrame = 0;
  const context = els.celebrationCanvas.getContext('2d');
  context.clearRect(0, 0, els.celebrationCanvas.width, els.celebrationCanvas.height);
  els.celebrationCanvas.style.display = 'none';
}

els.participants.addEventListener('input', () => {
  storage.set('participants', els.participants.value);
  clearTimeout(state.inputTimer);
  state.inputTimer = setTimeout(() => {
    state.inputTimer = 0;
    renderLobby();
  }, 170);
});
[els.winnerCount, els.spinDuration].forEach((control) => {
  control.addEventListener('change', () => {
    saveSettings();
    renderLobby();
  });
});
els.startBtn.addEventListener('click', () => startGame());
els.replay.onclick = () => startGame(true);
function flushInput() {
  if (!state.inputTimer) return;
  clearTimeout(state.inputTimer);
  state.inputTimer = 0;
  renderLobby();
}
els.rosterBtn.onclick = () => {
  flushInput();
  els.rosterSearch.value = '';
  renderRoster();
  els.roster.showModal();
};
els.rosterClose.onclick = () => els.roster.close();
els.rosterSearch.oninput = renderRoster;
els.resetBtn.addEventListener('click', resetGame);
els.soundBtn.addEventListener('click', () => {
  sound.enabled = !sound.enabled;
  storage.set('sound', sound.enabled);
  setSoundUi();
  if (sound.enabled) {
    sound.init();
    sound.tone(640, 0.1);
  }
});
els.helpBtn.addEventListener('click', () => els.helpDialog.showModal());
els.helpCloseBtn.addEventListener('click', () => els.helpDialog.close());
els.helpDialog.addEventListener('click', (event) => {
  if (event.target === els.helpDialog) els.helpDialog.close();
});

els.resultCloseBtn.addEventListener('click', () => {
  closeResult();
  els.hub.focus({ preventScroll: true });
});
els.copyResultBtn.addEventListener('click', copyResult);
els.resultCopyBtn.addEventListener('click', copyResult);

function toggleExpand() {
  const large = document.body.classList.toggle('expanded');
  els.expand.title = large ? '화면 축소' : '화면 확대';
  els.expand.setAttribute('aria-label', els.expand.title);
  if (!state.running) els.hub.focus({ preventScroll: true });
  els.expand
    .querySelector('path')
    .setAttribute('d', large ? 'M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5' : 'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5');
}
els.expand.onclick = toggleExpand;
els.hub.onclick = () => startGame();
document.addEventListener('keydown', (event) => {
  if (event.repeat || document.querySelector('dialog[open]')) return;
  if (els.resultOverlay.classList.contains('show')) {
    if (event.key === 'Escape') els.resultCloseBtn.click();
    return;
  }
  if (event.key === 'Escape' && document.body.classList.contains('expanded')) toggleExpand();
  if (event.code === 'Space' && !event.target.closest('textarea,input,select,button,a')) {
    event.preventDefault();
    startGame();
  }
});

decorateStage();
new ResizeObserver(() => {
  drawWheel(state.wheelPlayers);
  closeup.resize();
  if (state.celebrationFrame) resizeCelebrationCanvas();
}).observe(els.gameArea);

if (QA_MODE) {
  window.__ROULETTE_QA__ = {
    start: startGame,
    reset: resetGame,
    pointerIndex: (rotation, count) => pointerIndex(rotation, count),
    snapshot: () => ({
      running: state.running,
      phase: state.phase,
      winners: state.winners.map((player) => ({ id: player.id, label: player.label })),
      players: state.players.map((player) => ({ id: player.id, label: player.label, status: player.status })),
      audit: structuredClone(state.audit),
      rotation: state.rotation,
      simulatedMs: state.simulatedMs,
      totalTurns: state.totalTurns,
      pendingTimers: state.pending.size,
      animationActive: Boolean(state.animationFrame),
      resultOpen: els.resultOverlay.classList.contains('show'),
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }),
  };
}
restoreSettings();
setSoundUi();
renderLobby();
