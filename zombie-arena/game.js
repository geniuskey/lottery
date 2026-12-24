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
const seed = new SeededDraw('zombie-arena-v4');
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
  sick: ['물림', 'Bitten', '被咬'],
  dose: ['백신', 'Vaccine', '疫苗'],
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
    '좀비에게 붙잡히면 뿌리치거나 물립니다. 물린 사람은 막대가 다 줄기 전에 해독제를 마셔야 하고, 늦으면 좀비가 되어 옛 친구들을 쫓습니다. 건강한 사람이 해독제를 먼저 가져가면 다음 한 번을 막아 줍니다.',
    'A grab is a struggle: shake it off or get bitten. The bitten need an antidote before their bar runs out, or they rise to hunt old friends. A healthy person who takes the bottle first is safe from the next bite.',
    '被抓住后要么挣脱，要么被咬。被咬的人须在计时条耗尽前喝到解药，否则会变成僵尸追赶老朋友。健康的人先拿到解药，可以抵挡下一次撕咬。',
  ],
  helpGate: [
    '10초쯤 좀비 떼가 묘지 문으로 몰려옵니다. 모두 막아 보지만 문은 결국 부서지고, 그 뒤로 독안개가 안전 구역을 좁힙니다. 마지막 자리는 함께 물린 두 사람이 하나 남은 해독제를 두고 다툽니다. 여섯 명 이하가 남으면 한 번에 한 명씩만 감염됩니다.',
    'After about ten seconds a horde reaches the cemetery gate. Everyone holds it, but it breaks, and poison fog closes in. The last place is a race: two bitten people, one antidote, and dawn. With six or fewer left, people turn one at a time.',
    '约 10 秒后，尸群涌向墓地大门。大家合力顶住，但门终会被撞破，随后毒雾缩小安全区。最后一个名额由两名同时被咬的人争夺唯一的解药。剩下六人或更少时，每次只会有一人变成僵尸。',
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
// Shouts over the heads, captions for the set pieces, and the commentary.
const shouts = {
  shake: ['뿌리쳤다!', 'Broke free!', '挣脱了！'],
  rescue: ['구했다!', 'Got you!', '救到了！'],
  immune: ['백신 효과!', 'Immune!', '免疫！'],
  bitten: ['물렸다!', 'Bitten!', '被咬了！'],
  shove: ['네가 먼저 가!', 'You first!', '你先上！'],
  elbow: ['비켜!', 'Move!', '让开！'],
  snatch: ['내 거야!', 'Mine!', '归我了！'],
  cure: ['살았다!', 'Saved!', '得救了！'],
  groan: ['으어어…', 'Uurgh…', '呃啊…'],
  friend: ['같이 놀자…', 'Play with me…', '一起玩吧…'],
  desert: ['난 간다!', "I'm out!", '我先走！'],
  leap: ['크아앙!', 'Graaah!', '嗷！'],
  smack: ['퍽!', 'WHACK!', '啪！'],
  pull: ['어딜 가!', 'Not so fast!', '休想走！'],
  ankle: ['발목!!', 'My ankle!!', '脚踝！！'],
  grasp: ['내 거야!!', 'MINE!!', '是我的！！'],
};
const captions = {
  siege: [
    ['좀비 떼가 온다', '문을 막으세요!'],
    ['THE HORDE', 'Hold the gate!'],
    ['尸群来袭', '顶住大门！'],
  ],
  burst: [
    ['문이 뚫렸다', '흩어지세요!'],
    ['GATE DOWN', 'Run!'],
    ['大门被撞破', '快跑！'],
  ],
  duel: [
    ['{a} vs {b}', '해가 뜰 때까지 버티세요'],
    ['{a} vs {b}', 'Hold out until dawn'],
    ['{a} vs {b}', '坚持到天亮'],
  ],
  last: [
    ['해독제는 하나', '먼저 마시는 사람만 삽니다'],
    ['ONE ANTIDOTE', 'Only one of them can drink it'],
    ['解药只有一瓶', '先喝到的人才能活'],
  ],
};
const lines = {
  start: ['무덤이 움직입니다. 누군가 나옵니다…', 'The graves are moving. Something climbs out…', '坟墓在动，有什么爬出来了……'],
  grab: ['{a이} 붙잡혔습니다! 뿌리칠 수 있을까요?', '{a} is caught! Can they shake it off?', '{a}被抓住了！能挣脱吗？'],
  shake: ['{a이} 간신히 뿌리쳤습니다!', '{a} breaks free!', '{a}勉强挣脱了！'],
  rescue: ['{a이} 달려와 {b을} 구해 냅니다!', '{a} rushes in and saves {b}!', '{a}冲过来救下了{b}！'],
  swap: ['{b을} 구하려던 {a이} 대신 붙잡혔습니다!', '{a} saved {b}, and got caught instead!', '{a}想救{b}，自己却被抓住了！'],
  immune: ['백신 덕분입니다! {a은} 물려도 끄떡없습니다!', 'The vaccine works! {a} shrugs it off!', '疫苗起作用了！{a}安然无恙！'],
  shove: ['{a이} {b을} 좀비 앞으로 밀었습니다!', '{a} shoves {b} at the zombie!', '{a}把{b}推向了僵尸！'],
  bite: ['{a이} 물렸습니다! 해독제를 찾아야 합니다!', '{a} is bitten and needs an antidote!', '{a}被咬了！必须找到解药！'],
  elbow: ['{a이} 해독제 앞에서 {b을} 밀쳐 냅니다!', '{a} elbows {b} away from the antidote!', '{a}在解药前推开了{b}！'],
  snatch: ['{a이} 해독제를 먼저 챙겼습니다! {b은} 어떡합니까!', '{a} grabs the antidote first! What about {b}?', '{a}先抢走了解药！{b}怎么办？'],
  cure: ['{a이} 해독제를 마셨습니다! 살았습니다!', '{a} drinks the antidote and lives!', '{a}喝下解药，得救了！'],
  turn: ['{a이} 좀비가 되었습니다! {n}명 남았습니다', '{a} has turned! {n} left', '{a}变成了僵尸！还剩 {n} 人'],
  friend: ['좀비가 된 {a이} 옛 친구 {b을} 쫓아갑니다!', 'Undead {a} goes after old friend {b}!', '变成僵尸的{a}去追老朋友{b}了！'],
  hold: ['모두 온몸으로 문을 막고 있습니다!', 'Everybody leans on the gate!', '所有人用身体顶住大门！'],
  knock: ['문밖에서 {a의} 목소리가 들립니다. "열어 줘…"', '{a} is outside. "Let me in…"', '门外传来{a}的声音：“开门……”'],
  desert: ['{a이} 문을 버리고 혼자 달아납니다!', '{a} abandons the gate!', '{a}丢下大门独自逃跑！'],
  reach: ['문틈으로 나온 손이 {a을} 붙잡았습니다!', 'A hand through the bars grabs {a}!', '门缝里伸出的手抓住了{a}！'],
  burst: ['문이 부서졌습니다! 좀비 떼가 쏟아집니다!!', 'The gate is down! The horde pours in!!', '大门破了！尸群涌进来了！！'],
  fog: ['독안개가 밀려옵니다! 안쪽으로!', 'Poison fog is closing in!', '毒雾逼近！往里走！'],
  duel: ['{a과} {b이} 등을 맞대고 섰습니다', '{a} and {b} stand back to back', '{a}和{b}背靠背站在一起'],
  smack: ['{a이} 삽으로 날려 버립니다!', '{a} bats one away!', '{a}一铲子拍飞！'],
  both: ['둘 다 물렸습니다!!', 'They are both bitten!!', '两个人都被咬了！！'],
  last: ['저기 해독제가 하나 있습니다. 단 하나!', 'There is an antidote over there. Just one!', '那边有一瓶解药，只有一瓶！'],
  race: ['{a과} {b이} 동시에 뛰기 시작합니다!', '{a} and {b} start to run!', '{a}和{b}同时起跑！'],
  lead: ['{a이} 앞서갑니다!', '{a} is ahead!', '{a}领先！'],
  turned: ['뒤집혔습니다! {a이} 앞으로 나섭니다!!', '{a} takes the lead!!', '反超！{a}冲到前面！！'],
  pull: ['{a이} {b의} 다리를 붙잡았습니다!!', '{a} grabs {b} by the leg!!', '{a}抓住了{b}的腿！！'],
  ankle: ['땅속의 손이 {a의} 발목을 잡았습니다!', 'A hand from the ground holds {a}!', '地下的手抓住了{a}的脚踝！'],
  reach2: ['둘이 함께 손을 뻗습니다…!', 'Both of them reach for it…!', '两人同时伸出手……！'],
  final: ['{b이} 마셨습니다! {a은} 늦었습니다…', '{b} drinks it! Too late for {a}…', '{b}喝到了！{a}晚了一步……'],
  win: ['해가 떴습니다! {a이} 살아남았습니다!!', 'The sun is up! {a} made it!!', '太阳升起！{a}活下来了！！'],
  wins: ['해가 떴습니다! {a까지} {n}명이 살아남았습니다!!', 'The sun is up! {a} and company made it: {n} survivors!!', '太阳升起！包括{a}在内共 {n} 人生还！！'],
};
// Korean particles depend on the last sound of the name.
const particles = { 이: ['이', '가'], 을: ['을', '를'], 은: ['은', '는'], 과: ['과', '와'], 의: ['의', '의'], 까지: ['까지', '까지'] };
function josa(name, pair) {
  const ch = Array.from(name.trim()).at(-1) || '',
    code = ch.charCodeAt(0);
  let closed;
  if (code >= 0xac00 && code <= 0xd7a3) closed = (code - 0xac00) % 28 > 0;
  else if (/\d/.test(ch)) closed = '013678'.includes(ch);
  else if (/[a-z]/i.test(ch)) closed = /[lmnr]/i.test(ch);
  else return name + (pair[0] === pair[1] ? pair[0] : pair[0] + '(' + pair[1] + ')');
  return name + pair[closed ? 0 : 1];
}
function fill(text, names) {
  return text.replace(/\{([abn])([^}]*)\}/g, (_, key, particle) =>
    particle ? josa(String(names[key]), particles[particle]) : names[key],
  );
}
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

audio.enabled = read('sound', 'on') !== 'off';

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
    this.view.ready = () => this.draw();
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
    this.view.clear();
    this.hush();
    this.cheered = false;
    audio.music('off');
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
    audio.cue('start');
    this.setup(seed.start(this.settings, replay), true);
    this.talk('start', {}, 3);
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
    put('action', this.paused ? t('pause') : '');
  }

  // One line at a time: bigger news may interrupt, everything else is dropped.
  talk(key, names, level = 1, tone = '') {
    const now = performance.now();
    if (now < this.line.until && level <= this.line.level) return;
    const text = fill(lines[key][languages.indexOf(language)], names);
    this.line = { level, until: now + Math.min(2200, 900 + text.length * 32) };
    const box = $('talk');
    box.textContent = text;
    box.dataset.tone = tone;
    box.classList.remove('in');
    void box.offsetWidth;
    box.classList.add('in');
    clearTimeout(this.talkTimer);
    this.talkTimer = setTimeout(() => box.classList.remove('in'), 2800);
  }
  caption(key, names, tone, ms = 1600) {
    const [title, sub] = captions[key][languages.indexOf(language)];
    const box = $('caption');
    $('captionTitle').textContent = fill(title, names);
    $('captionSub').textContent = sub;
    box.dataset.tone = tone;
    box.classList.remove('in');
    void box.offsetWidth;
    box.classList.add('in');
    clearTimeout(this.captionTimer);
    this.captionTimer = setTimeout(() => box.classList.remove('in'), ms);
  }
  hush() {
    clearTimeout(this.talkTimer);
    clearTimeout(this.captionTimer);
    this.line = { level: 0, until: 0 };
    $('talk').classList.remove('in');
    $('talk').textContent = '';
    $('caption').classList.remove('in');
  }

  // Every event gets a sound, a picture and, if it matters, a word.
  report(e) {
    const { p, rival } = e;
    const names = { a: p?.name, b: rival?.name, n: this.sim.left };
    const few = this.sim.left <= 12;
    this.view.react(e, this.sim, (key) => shouts[key][languages.indexOf(language)]);
    if (e.type !== 'turn' || few || this.sim.tick % 3 === 0) audio.cue(e.type, e);
    const say = (level, tone, key = e.type) => this.talk(key, names, level, tone);
    switch (e.type) {
      case 'grab':
        if (few) say(1, 'hot');
        break;
      case 'shake':
      case 'immune':
        if (few) say(2, 'gas');
        break;
      case 'rescue':
      case 'swap':
      case 'shove':
      case 'elbow':
        if (few) say(4, 'gold');
        break;
      case 'bite':
        if (few) say(4, 'hot');
        break;
      case 'snatch':
        if (few && rival) say(5, 'gold');
        break;
      case 'cure':
        if (few) say(4, 'gas');
        break;
      case 'turn':
        if (e.last) {
          this.line.until = 0;
          say(10, 'hot', 'final');
        } else if (few || e.place % 8 === 0) say(6, 'hot');
        break;
      case 'friend':
        if (few) say(5, 'hot');
        break;
      case 'siege':
        this.caption('siege', names, 'hot', 1900);
        say(7, 'hot', 'hold');
        break;
      case 'hold':
        if (p) say(8, 'hot', 'knock');
        break;
      case 'desert':
      case 'reach':
        say(8, e.type === 'desert' ? 'gold' : 'hot');
        break;
      case 'burst':
        this.line.until = 0;
        this.caption('burst', names, 'hot', 1300);
        say(9, 'hot');
        break;
      case 'fog':
        say(5, 'gas');
        break;
      case 'duel':
        this.line.until = 0;
        this.caption('duel', names, 'gold', 1900);
        say(9);
        break;
      case 'smack':
        say(8, 'gold');
        break;
      case 'last':
        this.line.until = 0;
        this.caption('last', names, 'gold', 1500);
        say(9, 'gas');
        break;
      case 'both':
      case 'race':
      case 'pull':
      case 'ankle':
      case 'reach2':
        this.line.until = 0;
        say(10, e.type === 'both' ? 'hot' : 'gold');
        break;
      case 'lead':
        say(9, 'gold', e.turn ? 'turned' : 'lead');
        break;
    }
  }
  score() {
    const { duel, siege, broken, time } = this.sim;
    if (!this.isRunning) return audio.music(this.cheered ? 'morning' : 'off');
    if (duel) {
      if (duel.phase === 'race') return audio.music('race', Math.max(...duel.pos));
      return audio.music(duel.phase === 'reach' ? 'off' : 'stand');
    }
    if (siege) return audio.music('siege', 1 - siege.hp);
    audio.music(broken ? 'chase' : 'night', broken ? (time - broken / 60) / 14 : time / 12);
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
        : t(won ? 'win' : !this.gameStarted ? 'wait' : e.poison ? 'sick' : e.dose ? 'dose' : 'alive');
      if (!out && this.gameStarted && e.poison) row.classList.add('sick');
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
    if (!this.isRunning) {
      // The survivors own the picture until the result opens.
      if (!this.resultTimer) return;
      if (!this.cheered && this.view.after > 1.1) this.cheer();
      this.score();
      this.draw(timestamp);
      this.requestFrame();
      return;
    }
    if (!this.lastTimestamp) this.lastTimestamp = timestamp;
    this.accumulator += Math.max(0, Math.min(0.1, (timestamp - this.lastTimestamp) / 1000));
    this.lastTimestamp = timestamp;
    let news = false;
    // Slow motion stretches a step. Which steps are stretched is part of the match.
    while (this.accumulator >= 1 / 60 / this.sim.tempo && this.isRunning) {
      this.accumulator -= 1 / 60 / this.sim.tempo;
      const over = this.sim.advance();
      for (const e of this.sim.events) {
        this.report(e);
        if (['turn', 'bite', 'cure', 'snatch', 'immune', 'both'].includes(e.type)) news = true;
      }
      if (over) this.finish();
    }
    if (news) this.updateRanking();
    this.score();
    this.draw(timestamp);
    this.hud();
    this.requestFrame();
  }

  cheer() {
    this.cheered = true;
    const { duel, left } = this.sim;
    const last = duel.a.isZombie ? duel.b : duel.a;
    this.view.react({ type: 'win' }, this.sim, () => '');
    audio.cue('win');
    this.line.until = 0;
    this.talk(left > 1 ? 'wins' : 'win', { a: last.name, n: left }, 11, 'gold');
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
      this.hush();
      audio.music('off');
      if (!this.reducedMotion) this.startCelebration();
    }, 3300);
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
  audio.cue('tap');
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
