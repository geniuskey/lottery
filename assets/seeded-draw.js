// Same FNV-1a / Mulberry32 sequence as disk-shove. One stream per draw,
// independent of rendering, audio, wall time and the browser viewport.
class SeededDraw {
  constructor(version) {
    this.version = version;
  }

  prepare(settings, fresh = false) {
    const config = JSON.stringify([this.version, ...settings]);
    if (fresh || config !== this.config) {
      this.config = config;
      const seed = crypto.getRandomValues(new Uint32Array(1))[0];
      let key = 2166136261;
      for (const byte of new TextEncoder().encode(config + ':' + seed)) {
        key = Math.imul(key ^ byte, 16777619);
      }
      this.key = key;
      this.hash = (key >>> 0).toString(16).padStart(8, '0').toUpperCase();
      this.used = false;
    }
    return this.hash;
  }

  start(settings, replay = false) {
    this.prepare(settings, this.used && !replay);
    this.used = true;
    return this.stream();
  }

  stream() {
    let key = this.key;
    return () => {
      key = (key + 0x6d2b79f5) | 0;
      let n = Math.imul(key ^ (key >>> 15), 1 | key);
      n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Reserve literal names like “민수 1” before numbering duplicate tickets.
  static labels(names) {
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
  }
}

if (typeof module !== 'undefined') module.exports = SeededDraw;
