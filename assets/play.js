// What every game shares around the draw: carrying the participant list from
// game to game, copying a result with its link, and counting draws.
// Names stay in this browser. Only the number of people is ever measured.

// Safari now and then hands out audio with a sample rate of 0. Its buffers cannot be
// made and its clock reads NaN or Infinity; both throw, in most games right at the
// start or inside the frame loop, and the draw would stop. Asking for a rate instead can
// freeze the whole page. So such a visit gets audio that is never played: a silent draw.
if (window.AudioContext && window.BaseAudioContext) {
  const Native = window.AudioContext;
  window.AudioContext = class AudioContext extends Native {
    constructor(options) {
      super(options);
      if (this.sampleRate) return;
      this.close().catch(() => {});
      const silent = new OfflineAudioContext(2, 48000, 48000), done = async () => {};
      return Object.assign(silent, { resume: done, suspend: done, close: done });
    }
  };
  // Whatever the clock says, a sound is only ever planned at a real time.
  const clock = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime'), last = new WeakMap();
  Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { ...clock, get() {
    const time = clock.get.call(this);
    if (Number.isFinite(time)) last.set(this, time);
    return last.get(this) ?? 0;
  } });
}

const Play = {
  link: document.querySelector('link[rel="canonical"]').href,

  // Resolves to whether the text really reached the clipboard.
  async copy(text) {
    text += '\n\n▶ ' + Play.link;
    let copied = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // In-app browsers and local previews can lack the Clipboard API.
      // An open dialog makes everything outside it unselectable.
      const focused = document.activeElement;
      const field = document.createElement('textarea');
      field.style.cssText = 'position:fixed;inset:0;opacity:0';
      field.value = text;
      (document.querySelector('dialog[open]') || document.body).append(field);
      field.select();
      try { copied = document.execCommand('copy'); }
      catch { copied = false; }
      field.remove();
      focused?.focus({ preventScroll: true });
    }
    if (copied) Play.count('share', { method: 'copy', content_type: 'result' });
    return copied;
  },

  // assets/analytics.js defines gtag on the public site only.
  count(event, details) {
    window.gtag?.('event', event, { ...details, item_id: Play.link.split('/').at(-2) });
  },
};

(() => {
  const list = document.querySelector('textarea');
  const KEY = 'playpick-roster', KEPT = 'playpick-roster-kept-' + Play.link.split('/').at(-2);
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch { /* Each game still works alone. */ } };
  // A running game locks its list.
  const locked = () => list.matches(':disabled') || list.readOnly || !!list.closest('[inert]');
  let note;

  function put(text) {
    list.value = text;
    list.dispatchEvent(new Event('input', { bubbles: true }));
    list.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function tell(before, shared) {
    note?.remove();
    note = document.createElement('div');
    note.className = 'play-note';
    note.lang = 'ko';
    const text = document.createElement('span'), undo = document.createElement('button');
    text.setAttribute('role', 'status');
    undo.type = 'button';
    undo.textContent = '되돌리기';
    undo.onclick = () => {
      save(KEPT, shared);
      put(before);
      note.remove();
    };
    note.append(text, undo);
    document.body.append(note);
    text.textContent = '최근에 쓴 명단을 불러왔어요 (' + Roster.parse(shared, 0).total + '명)';
    setTimeout(shown => shown.remove(), 10000, note);
  }

  // A game that unlocks its list only after loading its artwork calls this itself.
  // The list used last, in any game, replaces this game's own unless it was turned down here.
  Play.carry = () => {
    const shared = read(KEY), before = list.value;
    if (!shared?.trim() || shared === before || shared === read(KEPT) || locked()) return;
    put(shared);
    tell(before, shared);
  };

  list.addEventListener('input', event => {
    if (!event.isTrusted) return;
    save(KEY, list.value);
    note?.remove();
  });

  let counted = false;
  document.querySelector('#start, #startBtn, #startButton').addEventListener('click', () => {
    if (locked()) return;
    note?.remove();
    // A list saved by a game before lists were shared is worth carrying too.
    if (list.value.trim() !== list.defaultValue.trim()) save(KEY, list.value);
    setTimeout(() => {
      if (counted || !locked()) return;
      counted = true;
      Play.count('draw_start', { participants: Roster.parse(list.value, 0).total });
    }, 300);
  }, true);

  addEventListener('pageshow', event => { if (event.persisted) Play.carry(); });
  // Some games set themselves up on this event too, and before this listener.
  addEventListener('DOMContentLoaded', Play.carry);
})();
