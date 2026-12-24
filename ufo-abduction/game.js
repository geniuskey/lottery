(() => {
  'use strict';
  const VERSION = '3.0.0', MAX = 100, NAME_MAX = 30, PREFIX = 'playpick-ufo-', DT = Invasion.DT, TAU = Math.PI * 2;
  const QA = new URLSearchParams(location.search).has('qa'), RATE = QA ? 40 : 1, MAX_STEPS = QA ? 420 : 18;
  const seed = new SeededDraw('ufo-' + VERSION), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const els = Object.fromEntries([...document.querySelectorAll('[id]')].map((e) => [e.id, e]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), format = (s) => `${Math.max(0, s).toFixed(3)}s`, pick = (list) => list[Math.floor(Math.random() * list.length)];
  const store = {
    get(k, f = '') { try { return localStorage.getItem(PREFIX + k) ?? f; } catch { return f; } },
    set(k, v) { try { localStorage.setItem(PREFIX + k, String(v)); } catch {} },
  };
  const sound = new Sound(store.get('sound', 'true') !== 'false');
  const state = { running: false, phase: 'READY', frame: 0, last: 0, acc: 0, slow: 1, uiAt: 0, order: '', focus: -1, audit: [], inputTimer: 0, toastTimer: 0, bannerTimer: 0, line: { until: 0, level: 0 }, lastResult: '', celebrationFrame: 0, confetti: [], runResolve: null };
  let match = null, rows = new Map();

  function phase(v) { state.phase = v; if (els.mode.textContent !== v) els.mode.textContent = v; }
  function soundUi() { els.sound.textContent = sound.enabled ? '🔊' : '🔇'; els.sound.setAttribute('aria-label', sound.enabled ? '소리 끄기' : '소리 켜기'); }
  function toast(m) { clearTimeout(state.toastTimer); els.toast.textContent = m; els.toast.classList.add('show'); state.toastTimer = setTimeout(() => els.toast.classList.remove('show'), 1800); }
  function parse(value = els.participants.value) {
    state.overflow = false;
    const names = [];
    for (const raw of value.split(/[\n,]/)) {
      const token = raw.trim();
      if (!token) continue;
      const found = token.match(/^(.*?)(?:\*(\d+))?$/), base = (found?.[1] || '').trim();
      if (!base) continue;
      const name = base.slice(0, NAME_MAX), count = Math.max(1, found?.[2] ? parseInt(found[2], 10) : 1);
      if (count > MAX - names.length) state.overflow = true;
      for (let i = 0; i < count && names.length < MAX; i++) names.push(name);
    }
    const labels = SeededDraw.labels(names);
    return names.map((name, id) => ({ id, name, label: labels[id] }));
  }
  const settings = (players) => [players.map((p) => p.label), els.winnerCount.value, els.speed.value];
  function updateOptions(count) {
    const max = Math.max(1, Math.min(5, count - 1 || 1));
    [...els.winnerCount.options].forEach((o) => (o.disabled = +o.value > max));
    if (+els.winnerCount.value > max) els.winnerCount.value = String(max);
  }
  function save() { store.set('participants', els.participants.value); store.set('winners', els.winnerCount.value); store.set('speed', els.speed.value); }
  function restore() {
    const p = store.get('participants', null), w = store.get('winners'), s = store.get('speed'), known = (v) => Invasion.SPEEDS[v];
    if (p !== null) els.participants.value = p;
    if (w) els.winnerCount.value = w;
    if (s && known(s)) els.speed.value = s;
    if (p === null && !w) {
      try {
        const old = JSON.parse(localStorage.getItem('ufoAbduction') || '{}');
        if (typeof old.participants === 'string') els.participants.value = old.participants;
        if (old.winnerCount) els.winnerCount.value = old.winnerCount;
        if (old.ufoSpeed && known(old.ufoSpeed)) els.speed.value = old.ufoSpeed;
      } catch {}
    }
  }

  // ---------------------------------------------------------------- words
  // The particle that fits the last syllable: 영수가, 영철이, Kim이.
  function josa(word, pair) {
    const [closed, open] = pair.split('/'), ch = [...word.trim()].at(-1) || '', code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return word + ((code - 0xac00) % 28 ? closed : open);
    if (/\d/.test(ch)) return word + ('013678'.includes(ch) ? closed : open);
    if (/[a-z]/i.test(ch)) return word + (/[lmnr]/i.test(ch) ? closed : open);
    return word + closed + '(' + open + ')';
  }
  // Higher levels interrupt; equal ones wait until the line has been readable.
  function caster(text, level = 1, tone = '') {
    const now = performance.now();
    if (now < state.line.until && level <= state.line.level) return;
    state.line = { until: now + (level > 2 ? 1500 : 1100), level };
    els.callout.textContent = text; els.callout.className = 'callout ' + tone;
    if (!reduced.matches && state.running) els.callout.animate([{ transform: 'translate(-50%, 7px)', opacity: 0.2 }, { transform: 'translate(-50%, 0)', opacity: 1 }], { duration: 160 });
  }
  function banner(text, sub = '', tone = '', hold = 1700, low = false) {
    clearTimeout(state.bannerTimer);
    els.warning.classList.toggle('show', !!text);
    if (!text) return;
    els.warning.className = 'warning show ' + tone + (low ? ' low' : ''); els.warning.firstElementChild.textContent = text; els.warning.lastElementChild.textContent = sub;
    if (!reduced.matches) els.warning.animate([{ transform: 'translateX(-50%) scale(.6)', opacity: 0 }, { transform: 'translateX(-50%) scale(1.06)', opacity: 1, offset: 0.65 }, { transform: 'translateX(-50%)' }], { duration: 240, easing: 'ease-out' });
    state.bannerTimer = setTimeout(() => els.warning.classList.remove('show'), hold);
  }
  const PIECES = { twin: ['두 번째 UFO!', '빔이 두 개로 늘었어요', 'hot'], float: ['무중력!', '서로 차야만 움직일 수 있어요', 'cool'], sweep: ['빔 커튼!', '납작 엎드려야 지나가요', 'hot'] };
  function react(e) {
    const m = match, who = (id) => (id >= 0 ? m.byId[id].label : ''), name = who(e.id ?? -1), by = who(e.by ?? -1), mine = state.focus >= 0 && [e.id, e.by].includes(state.focus) ? 1 : 0, few = m.alive <= 9 || mine;
    Stage.handle(e, m, state.focus);
    sound.handle(e, m);
    switch (e.type) {
      case 'go': banner('침공 시작!', '마지막까지 땅에 남으면 우승', '', 1300); caster('UFO가 첫 표적을 찾습니다!', 2); els.title.textContent = '빔을 피해 달아나는 지구인들'; break;
      case 'scan': if (few) caster('UFO가 ' + josa(name, '을/를') + ' 노립니다!', 1 + mine); break;
      case 'miss': if (few && name) caster(name + ', 빔을 따돌렸습니다!', 1 + mine, 'cool'); break;
      case 'shove': if (few) caster(e.light ? josa(by, '이/가') + ' ' + josa(name, '을/를') + ' 빛 속으로 떠밉니다!' : josa(by, '이/가') + ' ' + josa(name, '을/를') + ' 밀칩니다!', (e.light ? 3 : 1) + mine); break;
      case 'decoy': caster(josa(by, '이/가') + ' 소를 대신 밀어 넣습니다!', 3 + mine, 'gold'); break;
      case 'cow': caster((name ? name + ' 대신 ' : '') + '소가 끌려 올라갑니다! 음메!', 4, 'gold'); break;
      case 'caught': caster(e.by >= 0 ? josa(by, '이/가') + ' 떠민 ' + josa(name, '이/가') + ' 빔에 걸렸습니다!' : e.wanted ? josa(name, '이/가') + ' 빔에 잡혔습니다!' : '엉뚱하게 ' + josa(name, '이/가') + ' 빔에 걸렸습니다!', 4 + mine, 'hot'); els.title.textContent = name + ', 공중에 떴습니다'; break;
      case 'mass': caster(e.ids.length > 1 ? name + ' 외 ' + (e.ids.length - 1) + '명이 한꺼번에 떠오릅니다!' : josa(name, '이/가') + ' 떠오릅니다!', 2, 'hot'); break;
      case 'spill': if (e.count > 1) caster(e.count + '명이 빔에서 쏟아져 내립니다!', 3, 'cool'); break;
      case 'flail': caster(name + ', 붙잡을 것이 없습니다!', 3 + mine); break;
      case 'drop': caster(name + ', 몸부림치다 빔에서 빠졌습니다!', 5 + mine, 'cool'); break;
      case 'cling': caster(josa(name, '이/가') + ' 가로등을 붙잡았습니다!', 4 + mine, 'cool'); break;
      case 'slip': caster(name + ', 손이 미끄러집니다!!', 5 + mine, 'hot'); break;
      case 'held': caster(name + ', 가로등을 끝까지 놓지 않았습니다!', 5 + mine, 'cool'); break;
      case 'grab': caster(josa(by, '이/가') + ' ' + name + '의 다리를 붙잡았습니다!', 5 + mine, 'gold'); break;
      case 'rescue': caster(josa(by, '이/가') + ' 버틴 덕에 ' + name + '까지 살았습니다!', 5 + mine, 'cool'); break;
      case 'both': caster(josa(by, '이/가') + ' ' + name + '까지 끌고 올라갑니다!!', 5 + mine, 'hot'); break;
      case 'climb': caster(josa(by, '이/가') + ' ' + josa(name, '을/를') + ' 밟고 아래로 내려갑니다!', 5 + mine, 'gold'); break;
      case 'kickoff': caster(josa(by, '이/가') + ' ' + josa(name, '을/를') + ' 차 버립니다!', 5 + mine, 'gold'); break;
      case 'drop2': caster(josa(by, '과/와') + ' ' + name + ', 둘 다 땅으로 떨어졌습니다!', 5 + mine, 'cool'); break;
      case 'split': caster('두 UFO가 ' + josa(name, '을/를') + ' 두고 줄다리기를 합니다!', 5 + mine, 'gold'); break;
      case 'torn': caster('욕심이 과했습니다! ' + josa(name, '이/가') + ' 떨어집니다!', 5 + mine, 'cool'); break;
      case 'alert': { const [a, b, tone] = e.kind === 'twin' && m.ships.length > 2 ? ['지원 UFO!', '빔이 하나 더 늘었어요', 'hot'] : PIECES[e.kind]; banner(a, b, tone); els.title.textContent = a.replace('!', ''); break; }
      case 'kick': if (few) caster(josa(by, '이/가') + ' ' + josa(name, '을/를') + ' 차고 멀어집니다!', 2 + mine); break;
      case 'gravity': caster('중력이 돌아왔습니다! 모두 떨어집니다!', 3); break;
      case 'sweep': if (e.pass > 1) banner('되돌아온다!', '다시 엎드려요', 'hot', 1000); caster('빛의 커튼이 땅을 훑습니다. 엎드려야 합니다!', 3); break;
      case 'graze': caster(name + ', 늦었지만 튕겨 나왔습니다!', 4 + mine, 'cool'); break;
      case 'out':
        state.audit.push({ abduction: state.audit.length + 1, targetId: e.id, label: name, timeMs: Math.round(m.time * 1000), lockMs: Math.max(1, Math.round(e.held * 1000)), groundAfter: e.place - 1, cause: 'tractor-beam' });
        if (few || m.alive % 10 === 0) caster((e.by >= 0 ? josa(by, '이/가') + ' 남고 ' + josa(name, '이/가') + ' 끌려갔습니다. ' : josa(name, '이/가') + ' UFO에 탔습니다. ') + e.place + '위', 6 + mine, 'hot');
        els.title.textContent = name + ', UFO 탑승'; renderRanking(true); break;
      case 'final': state.line.until = 0; banner('모선 출현!', '남은 ' + e.left + '명이 한꺼번에 떠올라요', 'hot', 1900); caster('모선이 ' + e.left + '명을 모두 끌어 올립니다! 위로 가면 끝입니다!', 7, 'hot'); els.title.textContent = '모선의 빔 속에서'; renderRanking(true); break;
      case 'again': state.line.until = 0; caster(e.left === m.winners + 1 ? '이제 ' + e.left + '명! 한 명만 더 끌려가면 끝입니다!' : '아직 ' + e.left + '명이 빔 속에 있습니다!', 7, 'hot'); if (e.left === m.winners + 1) banner(e.left === 2 ? '마지막 둘!' : '마지막 한 명!', '먼저 빨려 들어가면 져요', 'hot', 1600, true); break;
      case 'zap': caster({ kick: josa(by, '이/가') + ' ' + josa(name, '을/를') + ' 위로 차올립니다!', swap: josa(by, '이/가') + ' ' + josa(name, '을/를') + ' 밟고 내려갑니다! 자리가 바뀝니다!', pull: josa(by, '이/가') + ' ' + josa(name, '을/를') + ' 끌어당겨 밑으로 파고듭니다!', miss: by + '의 헛발질! 오히려 떠오릅니다!' }[e.kind], e.kind === 'swap' ? 5 : 4, e.kind === 'miss' ? '' : 'gold'); break;
      case 'clinch': caster(josa(name, '과/와') + ' ' + josa(by, '이/가') + ' 탑승구 바로 밑에서 엉겨 붙었습니다!!', 8, 'gold'); break;
      case 'tear': caster(e.flip ? josa(by, '이/가') + ' 뒤집었습니다!! ' + josa(name, '이/가') + ' 빨려 들어갑니다!' : josa(by, '이/가') + ' ' + josa(name, '을/를') + ' 밀어 올립니다!!', 9, 'gold'); break;
      case 'win': {
        const list = m.crowns.map(who); state.line.until = 0; renderRanking(true);
        banner(list.length > 1 ? '땅에 남았다!' : list[0] + ' 우승!', list.length > 1 ? list.join(', ') : '빔이 마지막 순간에 놓아 주었습니다', 'gold', 3000);
        caster(josa(who(e.rival), '을/를') + ' 태우고 모선이 떠납니다. ' + list.join(', ') + ' 지상 생존!', 10, 'gold'); els.title.textContent = '모선이 떠났습니다'; break;
      }
      case 'done': finish(); break;
    }
  }

  // ---------------------------------------------------------------- panel
  function renderRanking(force = false) {
    const m = match;
    if (!m || !m.n) { rows.clear(); els.ranking.replaceChildren(); const e = document.createElement('div'); e.className = 'ranking-empty'; e.textContent = '지구인을 입력하면 외계 행성 프리뷰가 표시됩니다.'; els.ranking.append(e); return; }
    if (!rows.size) {
      force = true; els.ranking.replaceChildren();
      for (const p of m.byId) {
        const item = document.createElement('button'), n = document.createElement('span'), name = document.createElement('span'), status = document.createElement('span'); item.type = 'button'; n.className = 'rank-num'; name.className = 'rank-name'; name.textContent = item.title = p.label;
        item.append(n, Stage.icon(p.id), name, status); item.onclick = () => follow(p.id); rows.set(p.id, item);
      }
    }
    const done = m.phase === 'win' || m.phase === 'done', list = m.phase === 'done' ? m.result : !state.running && m.phase === 'ready' ? m.byId : m.rank(), key = list.map((p) => p.id).join();
    if (force || key !== state.order) { state.order = key; const y = els.ranking.scrollTop; els.ranking.append(...list.map((p) => rows.get(p.id))); els.ranking.scrollTop = y; }
    const wanted = new Set(m.ships.filter((s) => s.state === 'scan').map((s) => s.target));
    list.forEach((p, i) => {
      const item = rows.get(p.id), out = p.state === 'out', held = !out && !done && p.ship >= 0, aim = !out && wanted.has(p.id);
      const text = out ? p.rank + '위 · ' + format(p.outAt) : done ? '지상 생존' : !state.running ? '대기' : m.phase === 'final' ? '높이 ' + Math.round(clamp(p.u, 0, 1) * 100) + '%' : held ? '공중' : aim ? '표적' : p.state === 'float' ? '무중력' : '지상';
      item.className = 'rank-item' + (held || aim ? ' target' : '') + (out ? ' out' : '') + (p.id === state.focus ? ' focus' : ''); item.setAttribute('aria-pressed', String(p.id === state.focus));
      const status = item.lastElementChild; status.className = 'rank-status' + (held || aim ? ' hot' : ''); if (status.textContent !== text) status.textContent = text;
      item.firstElementChild.textContent = i + 1;
    });
    els.alive.textContent = m.alive; els.alivePill.textContent = state.running ? '지상 ' + m.alive : m.phase === 'done' ? '생존 ' + m.alive : 'READY ' + m.n;
  }
  function follow(id) { state.focus = state.focus === id ? -1 : id; if (state.focus >= 0) toast(match.byId[id].label + ' 표시'); renderRanking(true); draw(); }
  function updateUi() {
    const m = match; els.time.textContent = Math.max(0, m.finishTime ?? m.time).toFixed(3);
    phase(m.phase === 'final' ? 'FINAL' : m.phase === 'win' ? 'SAFE' : m.ships.some((s) => s.state === 'hold') ? 'BEAM' : 'SCAN');
  }
  function lobby(fresh = false) {
    if (state.running) return;
    const parsed = parse();
    updateOptions(parsed.length);
    seed.prepare(settings(parsed), fresh === true || seed.used);
    deal(parsed);
    els.time.textContent = '0.000'; els.title.textContent = state.overflow ? '지구인은 최대 100명입니다' : '외계의 밤이 지구인을 기다립니다';
    els.proof.textContent = 'HASH ' + seed.hash; els.count.textContent = state.overflow ? '100명 초과' : parsed.length + ' / ' + MAX; els.start.textContent = '🛸 침공 시작';
    state.line.until = 0; banner(''); els.callout.className = 'callout'; els.callout.textContent = '지구인을 확인한 뒤 침공을 시작해주세요';
    phase('READY'); renderRanking(true); draw();
  }
  // One seed, one match: sound, camera and playback speed never touch this stream.
  function deal(parsed) {
    match = parsed.length ? new Invasion.Match(parsed.map((p) => p.label), { winners: Math.min(+els.winnerCount.value, Math.max(1, parsed.length - 1)), speed: els.speed.value }, seed.stream()) : { n: 0, players: [], byId: [], ships: [], alive: 0, k: 1, phase: 'ready', cow: { x: 600, z: 80, h: 0, vx: 0, vz: 0, face: 1, state: 'run' } };
    Object.assign(state, { acc: 0, slow: 1, order: '', focus: -1, audit: [], lastResult: '' });
    rows = new Map(); Stage.reset();
  }
  function lockControls(v) { [els.participants, els.winnerCount, els.speed, els.start].forEach((e) => (e.disabled = v)); }

  // ---------------------------------------------------------------- playing
  function resize() {
    const rect = els.scene.parentElement.getBoundingClientRect(), w = Math.floor(Math.min(rect.width, (rect.height * 3) / 2, 1500)), h = Math.floor((w * 2) / 3);
    if (w < 10) return;
    els.scene.style.setProperty('--w', `${w}px`); els.scene.style.setProperty('--h', `${h}px`);
    Stage.resize(w, h, Math.min(devicePixelRatio || 1, 2, 2000 / w)); draw();
  }
  function draw(alpha = 1) {
    const m = match; if (!m) return;
    // Slow motion needs positions between two steps.
    const moved = alpha < 1 ? [...m.players, ...m.ships, m.cow].filter((q) => q.ox !== undefined) : [];
    for (const q of moved) { q.kx = q.x; q.kz = q.z; q.kh = q.h; q.x = q.ox + (q.x - q.ox) * alpha; q.z = q.oz + (q.z - q.oz) * alpha; q.h = q.oh + (q.h - q.oh) * alpha; }
    Stage.draw(m, state.focus);
    for (const q of moved) { q.x = q.kx; q.z = q.kz; q.h = q.kh; }
  }
  function tick() {
    const m = match; for (const q of [...m.players, ...m.ships, m.cow]) { q.ox = q.x; q.oz = q.z || 0; q.oh = q.h || 0; }
    m.step(); const events = m.events; m.events = []; for (const e of events) react(e);
  }
  function run(real, most = 18, speed = 1) {
    state.slow += (match.slow - state.slow) * (1 - Math.exp(-real * 11)); const rate = state.slow * speed; state.acc += real * rate;
    let steps = 0; while (state.acc >= DT && match.phase !== 'done' && steps++ < most) { tick(); state.acc -= DT; } if (state.acc > DT) state.acc = 0;
    if (match.phase !== 'done') Stage.advance(match, real * rate, real);
  }
  function loop(now) {
    if (!state.running) return;
    const real = clamp((now - state.last) / 1000, 0, 0.1); state.last = now;
    run(real, MAX_STEPS, RATE);
    if (!state.running) return;
    updateUi(); if (!QA) sound.score(match, true); if (now - state.uiAt > 160) { state.uiAt = now; renderRanking(); }
    draw(clamp(state.acc / DT, 0, 1)); state.frame = requestAnimationFrame(loop);
  }
  function start(replay = false) {
    if (state.running) return false;
    clearTimeout(state.inputTimer);
    const parsed = parse();
    if (state.overflow) { lobby(); toast('지구인은 최대 100명입니다.'); return false; }
    updateOptions(parsed.length);
    if (parsed.length < 2) { lobby(); toast('지구인을 2명 이상 입력해주세요.'); return false; }
    seed.start(settings(parsed), replay === true);
    closeResults(); save(); deal(parsed);
    state.running = true; lockControls(true); sound.init();
    els.count.textContent = parsed.length + ' / ' + MAX; els.proof.textContent = 'HASH ' + seed.hash; els.title.textContent = `${parsed.length}명 중 ${match.winners}명만 땅에 남습니다`; els.start.textContent = '침공 진행 중…';
    state.line.until = 0; banner(''); caster('지구인들이 흩어집니다!', 1); updateUi(); renderRanking(true); draw();
    if (innerWidth <= 760) requestAnimationFrame(() => els.game.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'start' }));
    state.last = performance.now(); state.frame = requestAnimationFrame(loop);
    return new Promise((resolve) => (state.runResolve = resolve));
  }
  function stop() { cancelAnimationFrame(state.frame); state.frame = 0; state.running = false; if (match?.n) sound.score(match, false); state.runResolve?.(false); state.runResolve = null; }
  function reset() { stop(); lockControls(false); closeResults(); clearTimeout(state.inputTimer); lobby(true); }

  // ---------------------------------------------------------------- result
  const crowns = () => match.crowns.map((id) => match.byId[id]);
  function resultText() {
    return ['🛸 PLAYPICK UFO 나이트 인베이전 결과', ...crowns().map((p, i) => `${i + 1}. ${p.label}`), '', `정밀 기록: ${format(match.finishTime)}`, `납치: ${match.gone.length}명`, `지상 생존: ${match.winners}명`, ...[...match.gone].reverse().map((p) => `${p.rank}. ${p.label} · ${format(p.outAt)}`), `HASH ${seed.hash} · v${VERSION}`].join('\n');
  }
  function renderResult() {
    els.resultProof.textContent = 'HASH ' + seed.hash;
    els.winners.replaceChildren(...crowns().map((p, i) => {
      const row = document.createElement('div'), m = document.createElement('span'), name = document.createElement('span'), tag = document.createElement('span'); row.className = 'winner';
      m.textContent = ['🥇', '🥈', '🥉', '🏅', '🏅'][i] || '🏅'; name.textContent = p.label; tag.textContent = p.stats.caught ? '빔 탈출 ' + p.stats.freed + '번' : '지상 생존'; row.append(m, Stage.icon(p.id), name, tag); return row;
    }));
    els.resultTime.textContent = format(match.finishTime); els.resultAbductions.textContent = match.gone.length; els.resultGround.textContent = match.winners;
  }
  function finish() {
    if (!state.running) return;
    cancelAnimationFrame(state.frame); state.frame = 0; state.running = false; sound.score(match, false);
    lockControls(false); phase('COMPLETE'); banner(''); els.start.textContent = '🛸 다시 침공'; els.title.textContent = '최종 지상 생존 신호가 확정되었습니다';
    els.time.textContent = match.finishTime.toFixed(3); state.line.until = 0; caster(`${crowns().map((p) => p.label).join(' · ')} 지상 생존`, 10, 'gold');
    renderRanking(true); els.ranking.scrollTop = 0; state.lastResult = resultText(); renderResult(); draw();
    if (!reduced.matches) startCelebration();
    els.help.close(); document.querySelector('.panel').inert = els.game.inert = true;
    els.result.classList.add('show'); els.result.querySelector('.result-card').scrollTop = 0; els.resultClose.focus({ preventScroll: true });
    state.runResolve?.(true); state.runResolve = null;
  }
  async function copy() {
    if (!state.lastResult) { toast('완료된 납치 결과가 없습니다.'); return; }
    try { await navigator.clipboard.writeText(state.lastResult); } catch { const t = document.createElement('textarea'); t.value = state.lastResult; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
    toast('결과를 복사했습니다.');
  }
  function resizeCelebration() { const dpr = Math.min(devicePixelRatio || 1, 2), c = els.celebration; c.width = Math.round(innerWidth * dpr); c.height = Math.round(innerHeight * dpr); c.style.width = `${innerWidth}px`; c.style.height = `${innerHeight}px`; }
  function startCelebration() {
    stopCelebration(); resizeCelebration(); els.celebration.style.display = 'block';
    const random = Math.random, x = els.celebration.getContext('2d'), started = performance.now(); let last = started;
    state.confetti = Array.from({ length: 85 }, (_, i) => ({ x: random() * innerWidth, y: -20 - random() * innerHeight * 0.5, vx: (random() - 0.5) * 70, vy: 80 + random() * 170, rot: random() * TAU, spin: (random() - 0.5) * 7, size: 5 + random() * 8, color: Stage.COLORS[i % Stage.COLORS.length] }));
    const frame = (ts) => {
      if (ts - started > 4300) { stopCelebration(); return; }
      const dt = Math.min((ts - last) / 1000, 0.05), dpr = Math.min(devicePixelRatio || 1, 2); last = ts; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of state.confetti) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 80 * dt; p.rot += p.spin * dt; if (p.y > innerHeight + 25) p.y = -20; x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.fillStyle = p.color; x.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); x.restore(); }
      state.celebrationFrame = requestAnimationFrame(frame);
    };
    state.celebrationFrame = requestAnimationFrame(frame);
  }
  function stopCelebration() { cancelAnimationFrame(state.celebrationFrame); state.celebrationFrame = 0; state.confetti = []; els.celebration.style.display = 'none'; els.celebration.getContext('2d').clearRect(0, 0, els.celebration.width, els.celebration.height); }
  function closeResults() { document.querySelector('.panel').inert = els.game.inert = false; els.result.classList.remove('show'); stopCelebration(); }

  els.participants.addEventListener('input', () => { store.set('participants', els.participants.value); clearTimeout(state.inputTimer); state.inputTimer = setTimeout(lobby, 150); });
  [els.winnerCount, els.speed].forEach((el) => el.addEventListener('change', () => { lobby(); save(); }));
  els.start.addEventListener('click', () => start());
  els.replay.onclick = () => start(true);
  els.reset.addEventListener('click', reset);
  els.sound.addEventListener('click', () => { sound.toggle(); store.set('sound', sound.enabled); soundUi(); if (sound.enabled) sound.up([640, 960], 0.08, 0.1); });
  els.copy.addEventListener('click', copy);
  els.resultCopy.addEventListener('click', copy);
  els.resultClose.onclick = closeResults;
  els.canvas.onclick = (e) => { if (!match?.n || match.phase === 'done') return; const p = Stage.find(match, e.offsetX / els.canvas.clientWidth, e.offsetY / els.canvas.clientHeight); if (p) follow(p.id); };
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && els.result.classList.contains('show')) closeResults(); });
  els.helpButton.addEventListener('click', () => els.help.showModal());
  els.helpClose.addEventListener('click', () => els.help.close());
  els.help.addEventListener('click', (e) => { if (e.target === els.help) els.help.close(); });
  if (QA)
    window.__UFO_QA__ = {
      start, reset,
      // Plays on to a given moment with every effect, then holds the picture.
      seek(t, fps = 60) {
        if (!state.running) start(); cancelAnimationFrame(state.frame);
        while (state.running && match.time < t) run(1 / fps, 1e6);
        if (state.running) { updateUi(); renderRanking(true); draw(); }
        return { time: match.time, phase: match.phase, alive: match.alive, slow: match.slow, piece: match.piece?.kind, kinds: match.ships.map((s) => s.state + ':' + (s.catch?.kind || '')) };
      },
      get match() { return match; },
      snapshot: () => ({
        hash: seed.hash, running: state.running, phase: state.phase, simTime: match.time, finishTime: match.finishTime ?? 0, players: match.byId.map((p) => ({ id: p.id, label: p.label, alive: p.state !== 'out', abductedAt: p.outAt || null, rank: p.rank })),
        winners: match.crowns ? crowns().map((p) => ({ id: p.id, label: p.label })) : [], fate: [...(match.gone || []).map((p) => p.id), ...(match.crowns || [])], abducted: (match.gone || []).map((p) => p.id), audit: structuredClone(state.audit), abductionCount: state.audit.length,
        pendingTimers: 0, animationActive: Boolean(state.frame), text: state.lastResult, resultOpen: els.result.classList.contains('show'), overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }),
    };
  Stage.init(els.canvas); restore(); soundUi(); lobby(); resize();
  new ResizeObserver(() => { resize(); if (els.celebration.style.display === 'block') resizeCelebration(); }).observe(els.game);
})();
