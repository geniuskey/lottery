// Keeps the games smooth on slow machines by drawing fewer pixels.
// A game multiplies the scale of its canvas by Pace.quality, hands its resize
// function to Pace.watch and calls Pace.tick(now) at the top of its frame loop.
// Only the picture depends on it, never the draw.
const Pace = (() => {
  const STEPS = [1, 0.75, 0.55, 0.42];
  const KEY = 'playpick-pace', KEEP = 3 * 864e5;
  const game = (location.pathname.match(/([^/]+)\/(?:index\.html)?$/) || [])[1] || '';
  let level = recall(), resize = () => {};
  let last = 0, quiet = 0, slow = 0, capped = 0, tried = 0;
  let sum = 0, count = 0, least = Infinity, most = 0;
  mark();

  // about.css drops blurs and moving ranking rows while the page has this class:
  // the browser puts them together again for every frame, without any help from here.
  function mark() { document.documentElement.classList.toggle('slow', level > 0); }

  function stored() {
    let all = {};
    try { all = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* Start afresh. */ }
    return Object.fromEntries(Object.entries(all).filter(([, entry]) =>
      STEPS[entry?.[0]] && Math.abs(Date.now() - entry[1]) < KEEP));
  }
  // A game seen before starts where it ended. On a machine that was too slow
  // for every game so far, a new one starts one step down.
  function recall() {
    const all = stored();
    if (all[game]) return all[game][0];
    const levels = Object.values(all).map(([value]) => value);
    return levels.length ? Math.min(1, ...levels) : 0;
  }
  function set(value) {
    level = value;
    mark();
    try { localStorage.setItem(KEY, JSON.stringify({ ...stored(), [game]: [level, Date.now()] })); } catch { /* Works for this visit. */ }
    resize();
  }
  function clear() {
    sum = count = most = 0;
    least = Infinity;
  }
  function judge(now) {
    const mean = sum / count, even = most - least < 2;
    clear();
    // Still the same even beat after a step: the display sets it, not the drawing.
    if (tried && even && mean > 30 && Math.abs(mean - tried) < 1) {
      capped = mean;
      tried = 0;
      set(level - 1);
      return;
    }
    tried = 0;
    if (mean <= Math.max(22, capped * 1.2)) {
      slow = 0;
      return;
    }
    slow += mean > 40 ? 2 : 1;
    if (slow < 2 || level === STEPS.length - 1) return;
    slow = 0;
    if (even) tried = mean;
    quiet = now + 300;
    set(Math.min(STEPS.length - 1, level + (mean > 45 ? 2 : 1)));
  }

  document.addEventListener('visibilitychange', () => { last = 0; });
  return {
    get quality() { return STEPS[level]; },
    // Too slow for extras that nobody misses.
    get low() { return level > 1; },
    watch(change) { resize = change; },
    tick(now) {
      const gap = now - last, fresh = !last || gap < 0 || gap > 1000;
      if (!gap) return;
      last = now;
      if (fresh) { // the first frame, or back from a pause
        clear();
        slow = 0;
        quiet = now + 600;
        return;
      }
      if (now < quiet) return;
      // One long hitch is not a slow machine.
      sum += Math.min(gap, 250);
      count++;
      least = Math.min(least, gap);
      most = Math.max(most, gap);
      if (sum >= 700 && count > 3) judge(now);
    }
  };
})();
