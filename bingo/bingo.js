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
    const config = [seed, players.map((p) => p.label), maxNumber, requiredLines, maxWinners];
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
      };
    });
    const sequence = shuffle(pool);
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
      order: boards.slice(),
      draw,
      delay,
    };

    function delay() {
      if (!game.called.length) return 740;
      const last = game.audit.at(-1);
      if (last.winners.length) return 1350;
      if (last.firstChance) return 1250;
      const acceleration = Math.min(470, Math.max(0, game.simulatedMs - 10000) * 0.032);
      return Math.round(880 - acceleration);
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
      game.simulatedMs += delay();
      const number = sequence[game.called.length];
      game.called.push(number);
      const event = {
        number,
        call: game.called.length,
        timeMs: game.simulatedMs,
        hits: [],
        qualifiers: [],
        winners: [],
        firstChance: false,
      };
      const hadChance = boards.some((b) => !b.winnerRank && b.winningNumbers.length);
      for (const b of boards) {
        if (b.winnerRank) continue;
        const index = b.grid.indexOf(number);
        if (index === -1) continue;
        event.hits.push(b.id);
        b.marked.add(index);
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
        // One intersection can close several lines on the same call.
        b.winningNumbers = [];
        if (b.complete.length < requiredLines) {
          for (const [i, count] of missing) {
            if (b.complete.length + count >= requiredLines) b.winningNumbers.push(b.grid[i]);
          }
        }
      }
      game.order.sort(compare);
      for (const b of game.order) {
        if (b.winnerRank || b.complete.length < requiredLines) continue;
        event.qualifiers.push(b.id);
        if (game.winners.length === maxWinners) continue;
        game.winners.push(b);
        b.winnerRank = game.winners.length;
        b.wonAt = event.call;
        event.winners.push(b.id);
      }
      event.firstChance = !hadChance && boards.some((b) => b.winningNumbers.length > 0);
      game.audit.push(event);
      return event;
    }
    return game;
  }
  return { parse, create, maxPlayers };
})();
if (typeof module !== 'undefined') module.exports = Bingo;
