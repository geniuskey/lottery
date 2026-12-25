// The one reading of a participant list, shared by every game.
// Commas or line breaks separate people, “이름*3” adds three and “이름*0” nobody.
const Roster = {
  NAME_MAX: 32,

  // `names` are as typed, `labels` tell equal names apart. Both stop at `max`,
  // while `total` counts everybody: a game must refuse to start on `overflow`,
  // or people would be left out of the draw without anyone noticing.
  parse(text, max) {
    const names = [];
    let total = 0;
    for (const token of text.split(/[,，\n]/)) {
      const [, base, count = '1'] = token.trim().match(/^(.*?)(?:\s*\*\s*(\d+))?$/s);
      const name = Array.from(base).slice(0, Roster.NAME_MAX).join('').trim();
      if (!name) continue;
      total += Number(count);
      for (let i = Math.min(Number(count), max - names.length); i > 0; i--) names.push(name);
    }
    return { names, labels: Roster.labels(names), total, overflow: total > max };
  },

  // Reserve literal names like “민수 1” before numbering duplicate tickets.
  labels(names) {
    const used = new Set(names);
    const seen = new Map();
    return names.map((name) => {
      if (names.indexOf(name) === names.lastIndexOf(name)) return name;
      let i = seen.get(name) || 0;
      while (used.has(name + ' ' + ++i)) {}
      seen.set(name, i);
      const label = name + ' ' + i;
      used.add(label);
      return label;
    });
  },
};

if (typeof module !== 'undefined') module.exports = Roster;
