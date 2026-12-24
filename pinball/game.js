// The page around the match: settings, controls, captions and results. `tape` holds the
// flipper presses of a manual match, so that a replay can repeat them step by step.
let tape = [];
(() => {
  'use strict';
  const VERSION = '2.0.0',
    MAX = 60;
  const els = Object.fromEntries(Array.from(document.querySelectorAll('[id]'), (node) => [node.id, node]));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const qa = new URLSearchParams(location.search).has('qa');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const seconds = (t) => t.toFixed(3) + 's';
  const store = {
    get(key) {
      try {
        return localStorage.getItem('pinball_' + key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem('pinball_' + key, value);
      } catch {}
    },
  };
  const draw = new SeededDraw('pinball-v3');
  let sound = store.get('sound') !== 'off';
  let match = null,
    labels = [],
    running = false,
    manual = false,
    replaying = false,
    tapeAt = 0,
    frame = 0,
    previous = 0,
    carry = 0,
    alpha = 1,
    rankIn = 0,
    line = { until: 0, level: 0 },
    bannerTimer,
    toastTimer,
    party,
    result = '';

  // ------------------------------------------------------------ settings
  function parse(input) {
    const list = [];
    for (const token of input.split(/[,\n]/)) {
      const name = token.trim();
      if (!name) continue;
      const many = name.match(/^(.+)\*(\d+)$/),
        base = (many ? many[1].trim() : name).slice(0, 32);
      let copies = many ? parseInt(many[2]) : 1;
      if (!base) continue;
      while (copies-- > 0) {
        if (list.length > MAX) return list;
        list.push(base);
      }
    }
    return list;
  }
  const settings = () => [labels, els.survivorCount.value, els.gameSpeed.value, els.mode.value];
  function save() {
    store.set('mode', els.mode.value);
    store.set('participants', els.participants.value);
    store.set('survivors', els.survivorCount.value);
    store.set('speed', els.gameSpeed.value);
  }
  function restore() {
    const names = store.get('participants'),
      goal = store.get('survivors'),
      speed = store.get('speed');
    els.mode.value = store.get('mode') === 'manual' ? 'manual' : 'auto';
    if (names !== null) els.participants.value = names;
    if (speed) els.gameSpeed.value = speed;
    readNames();
    if (goal) els.survivorCount.value = goal;
    readNames();
  }
  function readNames() {
    const names = parse(els.participants.value),
      over = names.length > MAX;
    labels = over ? [] : SeededDraw.labels(names);
    els.survivorCount.max = Math.max(1, (over ? MAX : names.length) - 1);
    els.survivorValue.textContent = els.survivorCount.value;
    els.speedValue.textContent = (els.gameSpeed.value / 10).toFixed(1) + 'x';
    els.participantCount.classList.toggle('invalid', over);
    els.participantCount.textContent = over ? MAX + '명 초과' : names.length + ' / ' + MAX;
  }
  const preview = (fresh) => (els.proof.textContent = 'HASH ' + draw.prepare(settings(), fresh));
  function changed() {
    readNames();
    reset(false);
    save();
  }

  // ------------------------------------------------------------ messages
  function toast(text) {
    clearTimeout(toastTimer);
    els.toast.textContent = text;
    toastTimer = setTimeout(() => (els.toast.textContent = ''), 2000);
  }
  // Picks the particle that fits the last syllable: 영수가, 영철이, Kim이.
  function josa(word, pair) {
    const [closed, open] = pair.split('/'),
      ch = Array.from(word.trim()).at(-1) || '',
      code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return word + ((code - 0xac00) % 28 ? closed : open);
    if (/\d/.test(ch)) return word + ('013678'.includes(ch) ? closed : open);
    if (/[a-z]/i.test(ch)) return word + (/[lmnr]/i.test(ch) ? closed : open);
    return word + closed + '(' + open + ')';
  }
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  // Higher levels interrupt; equal ones wait until the line has been readable.
  function caster(text, level = 1, tone = '') {
    const now = performance.now();
    if (now < line.until && level <= line.level) return;
    line = { until: now + (level > 2 ? 1500 : 1150), level };
    els.callout.textContent = text;
    els.callout.className = tone;
    if (!reduced.matches && !qa)
      els.callout.animate([{ transform: 'translateY(7px)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], 170);
  }
  function banner(title, sub = '', tone = '', hold = 1600) {
    clearTimeout(bannerTimer);
    els.banner.hidden = !title;
    els.banner.className = tone;
    els.banner.children[0].textContent = title;
    els.banner.children[1].textContent = sub;
    if (!title) return;
    if (!reduced.matches && !qa)
      els.banner.animate(
        [
          { transform: 'translateX(-50%) skewX(-8deg) scaleY(.1)', opacity: 0 },
          { transform: 'translateX(-50%) skewX(-8deg) scaleY(1.14)', opacity: 1, offset: 0.6 },
          { transform: 'translateX(-50%) skewX(-8deg)' },
        ],
        { duration: 230, easing: 'ease-out' },
      );
    bannerTimer = setTimeout(() => (els.banner.hidden = true), hold);
  }
  function setPhase(phase) {
    els.game.dataset.phase = phase;
    els.status.textContent = els.livePill.textContent =
      { PLAY: 'LIVE', RUSH: 'LIVE', LAST: 'LAST', WIN: 'WIN', DONE: 'FINAL' }[phase] || phase;
  }
  const PIECES = {
    frenzy: ['범퍼 광란!', '점수 두 배, 공이 범퍼로 빨려 갑니다', 'blue'],
    tilt: ['틸트!', '기계가 흔들리고 플리퍼가 멈춥니다', ''],
    steel: ['강철 공 투입!', '무거운 쇠공이 1위를 쫓아갑니다', ''],
  };
  function tell(e) {
    const few = match.alive.length <= 12,
      last = match.phase !== 'play',
      p = e.p?.label,
      q = e.q?.label;
    switch (e.kind) {
      case 'launch':
        if (few && match.waiting) caster(josa(p, '이/가') + ' 발사됩니다!', 0);
        if (e.last) caster('모두 나왔습니다! 보호막이 켜져 있는 동안은 안전합니다', 2, 'cool');
        break;
      case 'save':
        if (!few) break;
        if (last) caster(pick([josa(p, '을/를') + ' 플리퍼가 걷어 올립니다!', p + ', 다시 떠오릅니다!']), 3);
        else if (e.close) caster(p + ', 플리퍼 끝에 걸려 살아났습니다!', 2, 'gold');
        break;
      case 'miss':
        if (few && Math.random() < 0.5) caster('플리퍼가 ' + josa(p, '을/를') + ' 놓칩니다!', last ? 4 : 1, 'hot');
        break;
      case 'knock':
        if (few && e.hard && !e.a.metal && !e.b.metal)
          caster(josa(e.a.label, '과/와') + ' ' + josa(e.b.label, '이/가') + ' 강하게 부딪칩니다!', 0);
        else if (few && e.hard && e.a.metal !== e.b.metal)
          caster('강철 공이 ' + josa((e.a.metal ? e.b : e.a).label, '을/를') + ' 들이받습니다!', 2, 'hot');
        break;
      case 'saver':
        if (!e.on && !last && !match.told) {
          match.told = true;
          banner('보호막 해제!', match.lives ? '금색 고리가 있으면 한 번은 되살아납니다' : '이제 빠지면 그대로 탈락입니다', '', 1700);
          caster('지금부터 배수구에 빠지면 위험합니다!', 4, 'hot');
        } else if (!e.on && last) caster('보호막이 꺼졌습니다! 이제 정말 마지막입니다!', 6, 'hot');
        break;
      case 'hole':
        if (last) {
          line.until = 0;
          caster(josa(p, '이/가') + ' 빠졌습니다!! 킥백이 남았을까요…', 8, 'hot');
        } else if (few) caster(q ? josa(q, '이/가') + ' ' + josa(p, '을/를') + ' 배수구로 밀어 넣습니다!' : josa(p, '이/가') + ' 배수구에 빠집니다!', 3, 'hot');
        break;
      case 'kick':
        if (few) {
          if (last) line.until = 0;
          caster(p + ', 킥백으로 되살아납니다!' + (last ? '!' : ''), last ? 8 : 4, 'gold');
        }
        break;
      case 'out':
        if (e.p.rank === match.goal + 1) {
          line.until = 0;
          caster(p + ', 마지막 배수구로 사라집니다!!', 10, 'hot');
        } else if (few) caster(q ? josa(q, '이/가') + ' 밀어낸 ' + p + ', ' + e.p.rank + '위로 탈락!' : p + ' 탈락! ' + e.p.rank + '위입니다', 5, 'hot');
        else if (match.alive.length % 6 === 0) caster('줄줄이 빠집니다! 남은 공 ' + match.alive.length + '개!', 3, 'hot');
        gone(e.p);
        break;
      case 'piece': {
        const [title, sub, tone] = PIECES[e.type];
        banner(title, sub, tone);
        caster(
          {
            frenzy: '범퍼에 불이 들어왔습니다! 점수가 두 배입니다!',
            tilt: '기계가 흔들립니다! 플리퍼가 듣지 않습니다!',
            steel: '강철 공이 쏟아집니다! 1위 ' + josa(p || '', '이/가') + ' 표적입니다!',
          }[e.type],
          6,
          'hot',
        );
        break;
      }
      case 'recharge':
        banner('전원 재발사!', e.lives ? '모두 위로, 킥백도 다시 충전됩니다' : '모두 위로 튕겨 올라갑니다', 'green', 1700);
        caster('남은 ' + match.alive.length + '명 모두 다시 위로 올라갑니다!', 6, 'gold');
        break;
      case 'wide':
        caster('배수구가 서서히 넓어집니다…', 1, 'cool');
        break;
      case 'dead':
        caster(last ? '플리퍼가 완전히 멈췄습니다!!' : '플리퍼가 힘을 잃었습니다! 모두 빨려 내려갑니다!', last ? 7 : 5, 'hot');
        break;
      case 'final':
        banner('마지막 배수구!', match.goal > 1 ? e.left + '명 중 한 명만 빠집니다' : match.alive.map((b) => b.label).join(' 대 '), 'gold', 2200);
        caster(match.goal > 1 ? '한 명만 더 빠지면 끝납니다!' : '조명이 꺼지고, 공 두 개만 남았습니다!', 9, 'gold');
        break;
      case 'weak':
        caster(['', '플리퍼 힘이 빠지기 시작합니다', '플리퍼가 점점 약해집니다! 배수구는 더 벌어집니다!', '플리퍼 힘, 마지막 한 칸입니다!!'][e.n], 5 + e.n * 0.5, e.n > 1 ? 'hot' : 'cool');
        break;
      case 'dance':
        line.until = 0;
        caster(josa(p, '이/가') + ' 기둥 위에 올라섰습니다…! 어느 쪽일까요?', 8, 'cool');
        break;
      case 'bumped':
        line.until = 0;
        caster(q + ', 기둥 위의 ' + josa(p, '을/를') + ' 밀어냅니다!!', 9, 'hot');
        break;
      case 'slip':
        line.until = 0;
        caster(josa(p, '이/가') + ' 미끄러집니다!!', 9, 'hot');
        break;
      case 'pop':
        line.until = 0;
        caster('기둥이 ' + josa(p, '을/를') + ' 튕겨 올립니다! 살았습니다!', 9, 'gold');
        break;
      case 'win': {
        const list = e.winners.map((b) => b.label);
        line.until = 0;
        banner(list.length > 1 ? '최종 생존!' : list[0] + ' 우승!', list.length > 8 ? list.length + '명이 살아남았습니다' : list.length > 1 ? list.join(', ') : '마지막까지 빠지지 않았습니다', 'gold', 2700);
        caster(list.length > 1 ? '끝까지 버틴 공 ' + list.length + '개입니다!' : josa(list[0], '이/가') + ' 마지막 공입니다!!', 11, 'gold');
        break;
      }
    }
  }
  function gone(b) {
    const item = document.createElement('div');
    item.textContent = b.rank + '위 ' + b.label;
    els.deathInfoContainer.prepend(item);
    while (els.deathInfoContainer.children.length > 6) els.deathInfoContainer.lastChild.remove();
  }

  // ------------------------------------------------------------ live table
  const rows = [];
  function ranking(build = false) {
    const list = els.rankingsList;
    if (build) {
      list.replaceChildren();
      rows.length = 0;
      if (!match) {
        list.textContent = labels.length ? '시작하면 점수가 실시간으로 표시됩니다.' : '참가자 이름을 입력해 주세요.';
        return;
      }
      for (const b of match.balls) {
        const row = document.createElement('div');
        row.className = 'ranking-item row';
        row.innerHTML =
          '<span class="no"></span><canvas></canvas><span class="name"></span><i class="ring" title="킥백 보유"></i><span class="hp"></span>';
        Table.portrait(row.children[1], b.id, match.n);
        row.children[2].textContent = b.label;
        row.title = b.label;
        rows.push(row);
        list.append(row);
      }
    }
    if (!match) return;
    const order = [...match.ranked(), ...match.out.slice().reverse()],
      won = match.phase === 'win' || match.phase === 'done';
    order.forEach((b, i) => {
      const row = rows[b.id];
      if (list.children[i] !== row) list.insertBefore(row, list.children[i] || null);
      row.className =
        'ranking-item row' +
        (!b.alive ? ' out' : won ? ' winner-row' : b.state === 'hole' ? ' hole' : i ? '' : ' lead') +
        (b.alive && b.life && !won ? ' safe' : '');
      row.children[0].textContent = b.rank ? b.rank + '위' : '#' + (b.id + 1);
      row.lastChild.textContent = !b.alive ? seconds(b.out) : b.state === 'hole' ? '배수구!' : b.score.toLocaleString('en-US');
    });
    hud();
  }
  function hud() {
    els.ballCount.textContent = match ? match.alive.length + '/' + match.n : labels.length;
    els.scoreValue.textContent = String(Math.round(match?.score || 0)).padStart(6, '0');
  }

  // ------------------------------------------------------------ the match
  function lock(on) {
    running = on;
    for (const el of [els.participants, els.survivorCount, els.gameSpeed, els.mode, els.startBtn]) el.disabled = on;
    els.startBtn.lastElementChild.textContent = on ? '진행 중' : match ? '다시 시작' : '시작';
  }
  function clear() {
    cancelAnimationFrame(frame);
    frame = previous = carry = rankIn = tapeAt = 0;
    alpha = 1;
    line = { until: 0, level: 0 };
    banner('');
    els.dangerUI.textContent = '';
    els.deathInfoContainer.replaceChildren();
    els.gameTimer.textContent = '0.000';
    els.copyResultBtn.disabled = true;
    result = '';
    show(els.gameOverOverlay, false);
    Table.reset();
    PinSound.score(null);
  }
  function show(overlay, on) {
    overlay.classList.toggle('show', on);
    overlay.setAttribute('aria-hidden', String(!on));
    document.querySelector('.shell').inert = els.gameOverOverlay.classList.contains('show') || els.helpModal.classList.contains('show');
  }
  function start(replay = false) {
    if (running) return false;
    readNames();
    if (labels.length < 2) {
      toast(els.participantCount.classList.contains('invalid') ? '최대 60명까지 참가할 수 있습니다.' : '참가자를 2명 이상 입력해 주세요.');
      els.participants.focus();
      return false;
    }
    const random = draw.start(settings(), replay);
    clear();
    held.clear();
    manual = els.mode.value === 'manual';
    replaying = replay;
    if (!replay) tape = [];
    match = Pinball.create({
      count: labels.length,
      goal: +els.survivorCount.value,
      speed: els.gameSpeed.value / 10,
      manual,
      random,
    });
    match.balls.forEach((b, i) => (b.label = labels[i]));
    save();
    preview();
    lock(true);
    setPhase('PLAY');
    ranking(true);
    els.gameCanvas.classList.toggle('manual', manual && !replay);
    els.controlHint.hidden = !manual || replay;
    PinSound.enable(sound && !qa);
    caster(labels.length + '명 출전! ' + (match.goal > 1 ? match.goal + '명이' : '마지막 공 하나가') + ' 살아남습니다', 3);
    if (matchMedia('(max-width:800px),(max-height:540px) and (max-width:1024px)').matches)
      els.game.scrollIntoView({ block: 'start', behavior: reduced.matches || qa ? 'instant' : 'smooth' });
    frame = requestAnimationFrame(loop);
    return true;
  }
  function reset(fresh = true) {
    match = null;
    clear();
    lock(false);
    setPhase('READY');
    preview(fresh);
    els.gameCanvas.classList.remove('manual');
    els.controlHint.hidden = true;
    els.callout.className = '';
    els.callout.textContent = '배수구에 빠지지 않는 마지막 공이 이깁니다';
    ranking(true);
    hud();
    frame = requestAnimationFrame(loop);
  }
  function loop(now) {
    const elapsed = previous ? Math.min(0.1, (now - previous) / 1000) : 0;
    previous = now;
    if (!match) {
      Table.draw(null, elapsed, 1, labels);
      frame = requestAnimationFrame(loop);
      return;
    }
    let budget = elapsed * (qa ? 30 : 1),
      steps = 0;
    while (budget > 0 && running) {
      // Slow motion changes how long a step stays on screen, never what happens in it.
      const need = (Pinball.dt - carry) / match.slow;
      if (budget < need) {
        carry += budget * match.slow;
        break;
      }
      budget -= need;
      carry = 0;
      while (replaying && tapeAt < tape.length && tape[tapeAt].tick === match.tick) {
        const { side, held } = tape[tapeAt++];
        press(side, held);
      }
      for (const e of match.step()) {
        if (!qa) PinSound.play(e, match.alive.length);
        Table.event(e, match);
        tell(e);
        if (e.kind === 'out' || e.kind === 'hole' || e.kind === 'win') rankIn = 0;
      }
      steps++;
      if (match.phase === 'done') return finish();
    }
    alpha = carry / Pinball.dt;
    rankIn -= elapsed;
    if (rankIn <= 0) {
      rankIn = 0.22;
      ranking();
      state();
    }
    els.gameTimer.textContent = (match.finish || match.time).toFixed(3);
    Table.draw(match, elapsed, alpha);
    if (!qa) PinSound.score(match);
    frame = requestAnimationFrame(loop);
  }
  function state() {
    const phase = { play: match.piece ? 'RUSH' : 'PLAY', win: 'WIN' }[match.phase] || 'LAST';
    if (els.game.dataset.phase !== phase) setPhase(phase);
    const [text, safe] =
      match.phase === 'win'
        ? ['', false]
        : match.shield && !match.waiting
          ? ['볼 세이브 ON', true]
          : match.dead
            ? ['플리퍼 정지', false]
            : match.piece
              ? [{ frenzy: '점수 두 배', tilt: '플리퍼 정지', steel: '강철 공 주의' }[match.piece.type], false]
              : ['', false];
    if (match.time > 7) els.controlHint.hidden = true;
    if (els.dangerUI.textContent !== text) els.dangerUI.textContent = text;
    els.dangerUI.className = safe ? 'safe' : '';
  }
  function finish() {
    frame = 0;
    Table.draw(match, 0, 1);
    PinSound.score(null);
    lock(false);
    setPhase('DONE');
    ranking();
    els.dangerUI.textContent = '';
    els.gameCanvas.classList.remove('manual');
    els.controlHint.hidden = true;
    els.copyResultBtn.disabled = false;
    const best = match.alive,
      how = manual ? '수동 플레이' : '자동 추첨';
    els.callout.className = 'gold';
    els.callout.textContent = '최종 생존 · ' + best.map((b) => b.label).join(', ');
    result = [
      '🎱 핀볼 서바이벌 결과',
      '',
      how + ' · ' + seconds(match.finish) + ' · HASH ' + draw.hash + ' · v' + VERSION,
      '🏆 생존자:',
      ...best.map((b) => `  ${b.rank}위. ${b.label} (${b.score.toLocaleString('en-US')}점)`),
      '',
      '💀 탈락자:',
      ...match.out
        .slice()
        .reverse()
        .map((b) => `  ${b.rank}위. ${b.label} (${seconds(b.out)})`),
    ].join('\n');
    els.gameOverTitle.textContent = best.length > 1 ? 'SURVIVORS' : 'LAST BALL';
    els.winnersList.replaceChildren(
      ...best.map((b) => {
        const row = document.createElement('div');
        row.className = 'winner';
        row.innerHTML = '<canvas></canvas><span class="name"></span><span class="hp"></span>';
        Table.portrait(row.firstChild, b.id, match.n, 'joy');
        row.children[1].textContent = (best.length > 1 ? b.rank + '위 ' : '') + b.label;
        row.lastChild.textContent = b.score.toLocaleString('en-US') + '점';
        return row;
      }),
    );
    els.winnersList.scrollTop = 0;
    els.resultTime.textContent = seconds(match.finish);
    els.resultScore.textContent = match.score.toLocaleString('en-US');
    els.resultMode.textContent = how;
    show(els.helpModal, false);
    show(els.gameOverOverlay, true);
    els.confirmBtn.focus({ preventScroll: true });
    if (!reduced.matches && !qa) confetti();
  }
  function confetti() {
    cancelAnimationFrame(party);
    const layer = els.celebCanvas,
      g = layer.getContext('2d');
    layer.width = innerWidth;
    layer.height = innerHeight;
    const flecks = Array.from({ length: 120 }, (_, i) => [Math.random() * layer.width, -Math.random() * layer.height, 140 + Math.random() * 170, Table.color(i, 12)]);
    const begin = performance.now();
    party = requestAnimationFrame(function fall(now) {
      const t = (now - begin) / 1000;
      g.clearRect(0, 0, layer.width, layer.height);
      if (!els.gameOverOverlay.classList.contains('show') || t > (2 * layer.height) / 140) return;
      flecks.forEach(([x, y, v, tint], i) => {
        g.fillStyle = tint;
        g.fillRect(x + Math.sin(t * 3 + i) * 30, y + v * t, 9, 6 * Math.sin(i + t * 8));
      });
      party = requestAnimationFrame(fall);
    });
  }
  async function copy() {
    if (!result) return toast('완료된 결과가 없습니다.');
    try {
      await navigator.clipboard.writeText(result);
      toast('전체 결과를 복사했습니다.');
    } catch {
      toast('클립보드 복사 권한을 확인해 주세요.');
    }
  }

  // ------------------------------------------------------------ flippers by hand
  const held = new Map();
  function press(side, down) {
    match.hold(side, down);
    if (down && !qa) PinSound.play({ kind: 'flip' }, match.alive.length);
  }
  function setHold(side, down) {
    if (!running || !manual || replaying || match.flippers[side].held === down) return;
    tape.push({ tick: match.tick, side, held: down });
    press(side, down);
  }
  const sideOf = (code) => (code === 'ArrowLeft' || code === 'KeyZ' ? 0 : ['ArrowRight', 'KeyX', 'Slash'].includes(code) ? 1 : -1);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (els.helpModal.classList.contains('show')) els.modalClose.click();
      else if (els.gameOverOverlay.classList.contains('show')) els.confirmBtn.click();
      else els.game.classList.remove('expanded');
      return;
    }
    const side = sideOf(e.code);
    if (side < 0 || e.repeat || !running || !manual || replaying || /TEXTAREA|INPUT|SELECT/.test(e.target.tagName)) return;
    setHold(side, true);
    e.preventDefault();
  });
  addEventListener('keyup', (e) => {
    const side = sideOf(e.code);
    if (side >= 0) setHold(side, false);
  });
  els.gameCanvas.addEventListener('pointerdown', (e) => {
    if (!running || !manual || replaying) return;
    const side = e.offsetX < els.gameCanvas.clientWidth / 2 ? 0 : 1;
    held.set(e.pointerId, side);
    try {
      els.gameCanvas.setPointerCapture(e.pointerId);
    } catch {}
    setHold(side, true);
    e.preventDefault();
  });
  for (const kind of ['pointerup', 'pointercancel'])
    els.gameCanvas.addEventListener(kind, (e) => {
      const side = held.get(e.pointerId);
      held.delete(e.pointerId);
      if (side !== undefined && ![...held.values()].includes(side)) setHold(side, false);
    });
  addEventListener('blur', () => {
    held.clear();
    setHold(0, false);
    setHold(1, false);
  });

  // ------------------------------------------------------------ buttons
  function soundIcon() {
    els.soundToggle.querySelector('use').setAttribute('href', sound ? '#speaker' : '#mute');
    els.soundToggle.setAttribute('aria-pressed', String(sound));
    els.soundToggle.ariaLabel = els.soundToggle.title = sound ? '소리 끄기' : '소리 켜기';
  }
  for (const el of [els.participants, els.survivorCount, els.gameSpeed, els.mode]) el.oninput = changed;
  els.startBtn.onclick = () => start();
  els.resetBtn.onclick = () => reset();
  els.replay.onclick = () => start(true);
  els.copyResultBtn.onclick = els.resultCopyBtn.onclick = copy;
  els.confirmBtn.onclick = () => {
    show(els.gameOverOverlay, false);
    els.startBtn.focus({ preventScroll: true });
  };
  els.helpBtn.onclick = () => {
    show(els.helpModal, true);
    els.modalClose.focus({ preventScroll: true });
  };
  els.modalClose.onclick = () => {
    show(els.helpModal, false);
    els.helpBtn.focus({ preventScroll: true });
  };
  els.helpModal.onclick = (e) => {
    if (e.target === els.helpModal) els.modalClose.click();
  };
  els.soundToggle.onclick = () => {
    sound = !sound;
    store.set('sound', sound ? 'on' : 'off');
    soundIcon();
    PinSound.enable(sound);
  };
  els.fullscreen.onclick = async () => {
    if (document.fullscreenElement) return document.exitFullscreen();
    if (document.fullscreenEnabled) {
      try {
        return await els.game.requestFullscreen();
      } catch {}
    }
    els.game.classList.toggle('expanded');
  };
  new ResizeObserver(() => {
    Table.resize();
    Table.draw(match, 0, alpha, labels);
  }).observe(els.stage);

  if (qa)
    window.__PINBALL_QA__ = {
      start,
      reset,
      placeAtFlipperJoint(side = 0) {
        const ball = match?.alive.find((b) => b.state === 'free'),
          flipper = match?.flippers[side];
        if (!ball) return false;
        Object.assign(ball, { x: match.pivot(flipper), y: flipper.y, vx: 0, vy: 0 });
        return true;
      },
      snapshot: () => ({
        running,
        time: match?.finish || match?.time || 0,
        score: match?.score || 0,
        alive: match?.alive.length || 0,
        unstickCount: match?.unstuck || 0,
        flippers: (match?.flippers || []).map((f) => ({ px: match.pivot(f), py: f.y, angle: f.angle, state: f.state })),
        balls: (match?.balls || []).map(({ label, alive, x, y, vx, vy, rank, score }) => ({ name: label, alive, x, y, vx, vy, rank, score })),
        resultOpen: els.gameOverOverlay.classList.contains('show'),
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }),
    };

  restore();
  Table.portrait(els.mascot, 0, 6, 'joy');
  soundIcon();
  reset(false);
})();
