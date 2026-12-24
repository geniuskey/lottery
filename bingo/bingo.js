// Only this module deals cards, draws numbers and decides the winners.
const Bingo = (() => {
  const maxPlayers = 100;
  const indices = [0, 1, 2, 3, 4];
  const lines = [
    ...indices.map((y) => indices.map((x) => 5 * y + x)),
    ...indices.map((x) => indices.map((y) => 5 * y + x)),
    indices.map((i) => 6 * i),
    indices.map((i) => 4 + 4 * i),
  ];

  // Cards are usually one ball from winning after about this share of the numbers.
  const waiting = [0.21, 0.41, 0.52, 0.6];
  const specials = { steal: '스틸 공', star: '별 공' };

  function parse(input) {
    const names = [];
    for (const token of input.split(/[,\n]/)) {
      const [, base, repeat] = token.trim().match(/^(.*?)(?:\*(\d+))?$/s);
      const name = Array.from(base.trim()).slice(0, 32).join('');
      if (!name) continue;
      const quantity = Math.max(1, Number(repeat ?? 1));
      if (names.length + quantity > maxPlayers) return null;
      for (let i = 0; i < quantity; i++) names.push(name);
    }
    const used = new Set(names);
    return names.map((name, id) => {
      let label = name;
      if (names.indexOf(name) !== names.lastIndexOf(name)) {
        let n = 0;
        do {
          label = name + ' ' + ++n;
        } while (used.has(label));
        used.add(label);
      }
      return { id, label };
    });
  }

  // FNV-1a and Mulberry32, as in space-race. Playback speed and UI never consume draws.
  function create(players, maxNumber, requiredLines, maxWinners, seed) {
    const config = ['bingo-3', seed, players.map((p) => p.label), maxNumber, requiredLines, maxWinners];
    let key = 2166136261;
    for (const byte of new TextEncoder().encode(JSON.stringify(config))) {
      key = Math.imul(key ^ byte, 16777619);
    }
    const hash = (key >>> 0).toString(16).toUpperCase().padStart(8, '0');
    function random() {
      key = (key + 0x6d2b79f5) | 0;
      let n = Math.imul(key ^ (key >>> 15), 1 | key);
      n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    }
    function shuffle(items) {
      const copy = items.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    }

    const pool = Array.from({ length: maxNumber }, (_, i) => i + 1);
    const priority = shuffle(players.map((p) => p.id));
    const boards = players.map((player) => {
      const grid = shuffle(pool).slice(0, 24);
      grid.splice(12, 0, null);
      return {
        ...player,
        grid,
        priority: priority[player.id],
        marked: new Set([12]),
        complete: [],
        near: new Set(),
        winningNumbers: [],
        winnerRank: 0,
        stars: new Set(),
        lost: new Set(),
      };
    });
    const sequence = shuffle(pool);
    const usual = maxNumber * (waiting[requiredLines - 1] - 0.045 * Math.log(Math.max(2, players.length) / 6));
    // Which calls are special is fixed before the first ball. The number itself stays an ordinary draw.
    const plan = new Map();
    const kinds = shuffle(['steal', 'star', random() < 0.5 ? 'steal' : 'star']);
    [0.34, 0.6, 0.86].forEach((share, i) => {
      const call = Math.round(usual * share) + Math.floor(random() * 2);
      if (call > 2) plan.set(call, kinds[i]);
    });
    const game = {
      seed,
      hash,
      maxNumber,
      requiredLines,
      maxWinners,
      boards,
      winners: [],
      called: [],
      audit: [],
      simulatedMs: 0,
      tensionMs: 0,
      order: boards.slice(),
      draw,
      delay,
      pace,
      odds,
      peek: () => sequence[game.called.length],
      get special() {
        return odds() ? '' : plan.get(game.called.length + 1) || '';
      },
    };

    // Chance that the next ball decides something, known to everybody who looks at the cards.
    function odds() {
      const wanted = new Set();
      for (const b of boards) if (!b.winnerRank) for (const n of b.winningNumbers) wanted.add(n);
      return wanted.size / Math.max(1, maxNumber - game.called.length);
    }
    // The tens digit is shown first; the last digit takes longer only when somebody can still win with it.
    // Until the tens digit is out, the timing is the same for every number.
    function pace() {
      const last = game.audit.at(-1);
      const left = Math.max(0, 50000 - game.simulatedMs);
      const tense = odds() > 0;
      const limit = Math.max(60, left * 0.16);
      let lead = 0;
      if (last?.playoff) lead = last.cut ? 4600 : 3400;
      else if (last?.winners.length) lead = 1500;
      else if (last?.special) lead = 1700;
      else if (last?.firstChance) lead = 1500;
      else if (tense) lead = 450;
      let body = Math.min(1500, Math.max(200, 15000 / usual)) * (game.called.length < 4 ? 1.25 : 0.95);
      let tens = 0;
      if (tense) {
        const spent = game.tensionMs;
        body = Math.min(2100, 500 + left * 0.075) * (spent < 16000 ? 1 : spent < 24000 ? 0.7 : 0.45);
        body = Math.min(body, limit * 0.85);
        tens = 0.55;
        const next = Math.floor(sequence[game.called.length] / 10);
        if (boards.some((b) => !b.winnerRank && b.winningNumbers.some((n) => Math.floor(n / 10) === next))) {
          tens /= 1.8;
          body *= 1.8;
        }
      } else {
        if (game.special) body += 1300;
        body = Math.min(body, limit);
      }
      // A long match hurries up: whatever happens, the show stays below a minute.
      lead = Math.min(lead, last?.playoff ? Math.max(2400, limit * 2.2) : limit);
      return { lead: Math.round(lead), body: Math.round(body), tens, tense };
    }
    function delay() {
      const { lead, body } = pace();
      return lead + body;
    }
    function mark(b, index) {
      b.marked.add(index);
      count(b);
    }
    function count(b) {
      b.complete = [];
      b.near.clear();
      const missing = new Map();
      for (const line of lines) {
        const gaps = line.filter((i) => !b.marked.has(i));
        if (!gaps.length) b.complete.push(line);
        if (gaps.length === 1) {
          const i = gaps[0];
          b.near.add(i);
          missing.set(i, (missing.get(i) || 0) + 1);
        }
      }
      // One intersection can close several lines on the same call. A stolen cell cannot be called again.
      b.winningNumbers = [];
      if (b.complete.length < requiredLines) {
        for (const [i, closing] of missing) {
          if (b.complete.length + closing >= requiredLines && !b.lost.has(i)) b.winningNumbers.push(b.grid[i]);
        }
      }
    }
    const pick = (items) => items[Math.floor(random() * items.length)];
    function gift(b) {
      const cell = pick(b.grid.map((_, i) => i).filter((i) => !b.marked.has(i)));
      if (cell === undefined) return -1;
      b.lost.delete(cell);
      b.stars.add(cell);
      mark(b, cell);
      return cell;
    }
    function perform(event) {
      const open = game.order.filter((b) => !b.winnerRank);
      event.gifts = [];
      if (event.special === 'star') {
        for (const b of open.slice(-Math.ceil(open.length / 12))) event.gifts.push({ id: b.id, cell: gift(b) });
        return;
      }
      // The lowest card holding the number takes a cell from the leader. Nobody loses more than two.
      const victim = open.find((b) => b.lost.size < 2 && b.marked.size > 2);
      const thief = open.filter((b) => event.hits.includes(b.id) && b !== victim).at(-1);
      if (!victim || !thief) return;
      const cell = pick([...victim.marked].filter((i) => i !== 12 && !victim.stars.has(i)));
      if (cell === undefined) return;
      victim.marked.delete(cell);
      victim.lost.add(cell);
      count(victim);
      event.stolen = { from: victim.id, cell, by: thief.id };
      event.gifts.push({ id: thief.id, cell: gift(thief) });
    }

    function compare(a, b) {
      return (
        (a.winnerRank || Infinity) - (b.winnerRank || Infinity) ||
        b.complete.length - a.complete.length ||
        b.marked.size - a.marked.size ||
        a.priority - b.priority
      );
    }

    function draw() {
      if (game.winners.length === maxWinners) return null;
      const wait = delay();
      const special = game.special;
      game.simulatedMs += wait;
      if (odds()) game.tensionMs += wait;
      const number = sequence[game.called.length];
      game.called.push(number);
      const event = {
        number,
        call: game.called.length,
        timeMs: game.simulatedMs,
        hits: [],
        qualifiers: [],
        winners: [],
        special,
        firstChance: false,
      };
      const hadChance = boards.some((b) => !b.winnerRank && b.winningNumbers.length);
      for (const b of boards) {
        if (b.winnerRank) continue;
        const index = b.grid.indexOf(number);
        if (index === -1) continue;
        event.hits.push(b.id);
        mark(b, index);
      }
      game.order.sort(compare);
      if (special) perform(event);
      game.order.sort(compare);
      const ready = game.order.filter((b) => !b.winnerRank && b.complete.length >= requiredLines);
      event.qualifiers = ready.map((b) => b.id);
      if (ready.length > 1) {
        // Finished on the same ball: one fresh ball each, the highest number goes first.
        const fresh = shuffle(Array.from({ length: Math.max(maxNumber, ready.length) }, (_, i) => i + 1));
        event.playoff = ready.map((b, i) => ({ id: b.id, number: fresh[i] }));
        event.cut = ready.length > maxWinners - game.winners.length;
        const drawn = new Map(event.playoff.map((p) => [p.id, p.number]));
        ready.sort((a, b) => drawn.get(b.id) - drawn.get(a.id));
      }
      for (const b of ready.slice(0, maxWinners - game.winners.length)) {
        game.winners.push(b);
        b.winnerRank = game.winners.length;
        b.wonAt = event.call;
        event.winners.push(b.id);
      }
      game.order.sort(compare);
      event.firstChance = !hadChance && boards.some((b) => b.winningNumbers.length > 0);
      game.audit.push(event);
      return event;
    }
    return game;
  }
  return { parse, create, maxPlayers, specials };
})();
if (typeof module !== 'undefined') module.exports = Bingo;
