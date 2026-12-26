// The home banner for build_thumbnails.cjs: a group picture of characters from the games, back to front.
// Each one is drawn by its own game, cut out, and placed by its middle and height on 1440x720.
// Desktops show about the top 640, the share image covers the lower 40%: keep faces in the middle.
/* global Sprites, Cast, Art, actors, marble, $Stage, $Arena, $Table */
module.exports = [
  { game: 'space-race', x: 205, y: 190, height: 330, turn: 0.42, draw: ({ c, at }) => {
    const art = (name, ...args) => { globalThis.args = args; return $Arena(name + '(...globalThis.args)'); };
    at(480, 250, 1, () => { c.drawImage(art('flame', '#ff6268'), -330, -64, 200, 128); }, -Math.PI / 2);
    at(480, 250, 1, () => art('model', c, { id: 1, color: '#ff6268' }, 320, 'happy', -Math.PI / 2));
  } },
  { game: 'ufo-abduction', x: 985, y: 135, height: 140, turn: 0.1, draw: ({ c, at }) => {
    globalThis.scene = c;
    $Stage('x = globalThis.scene');
    globalThis.args = [{ x: 0, no: 0, vx: 0, lx: 0, lz: 0, r: 150, state: 'hold', hold: 1 }, { phase: 'race', winners: 1, byId: [], ships: [] }];
    at(480, 320, 1.4, () => $Stage('ship(...globalThis.args)'));
  } },
  { game: 'balloon-survival', x: 1290, y: 192, height: 360, turn: 0.08, draw: ({ c, at }) => at(480, 260, 2.7, () => {
    c.drawImage(Art.envelopes[1], -74, -74, 148, 148);
    c.drawImage(Art.rigging(), -30, 64, 60, 70);
    Art.pilot(c, 1, 'joy', 0, 98);
    for (const side of [-1, 1]) Art.arm(c, 1, side * 11, 106, side * 23, 84);
    c.drawImage(Art.basket(), -25, 104, 50, 100 / 3);
  }) },
  { game: 'gravity-orbit', x: 455, y: 185, height: 300, turn: -0.35, draw: ({ c, at }) => at(480, 320, 7, () => Art.astro(c, Art.look(4), { mood: 'happy', t: 1.1, jet: 0.9, arms: [-2.6, -0.5], reach: 14 })) },
  { game: 'marble-olympics', x: 700, y: 108, height: 100, draw: ({ c, at }) => at(480, 320, 1, () => marble(c, 0, 200)) },
  { game: 'marble-olympics', x: 66, y: 290, height: 92, draw: ({ c, at }) => at(480, 320, 1, () => marble(c, 1, 200)) },
  { game: 'zombie-arena', x: 205, y: 500, height: 370, turn: -0.08, draw: ({ c }) => { c.imageSmoothingEnabled = false; c.drawImage(actors.pose(1, true, 1, 'hungry'), 192, 32, 576, 576); } },
  { game: 'group-rps', x: 1245, y: 565, height: 330, turn: 0.06, draw: ({ c, at }) => at(480, 560, 2.4, () => Cast.animal(c, Cast.look(2), { mood: 'joy', t: 1, main: { move: 2, x: 70, y: -96, size: 0.55, turn: 0.12 } })) },
  { game: 'bomb', x: 450, y: 490, height: 420, turn: -0.05, draw: ({ c }) => {
    c.imageSmoothingEnabled = false;
    Sprites.draw(c, 0, 480, 430, 300, 1, 0, { name: 'rim', scared: true }, false);
    c.save(); c.translate(480, 240); c.scale(4.6, 4.6); c.drawImage(Sprites.hotBomb, -22, -31); c.restore();
  } },
  { game: 'ufo-abduction', x: 995, y: 490, height: 310, turn: 0.08, draw: ({ c }) => {
    globalThis.scene = c;
    $Stage('x = globalThis.scene');
    globalThis.args = [480, 300, 150, '#6de457', { hands: [[-1.2, -1.1], [1.25, -1.05]], feet: [[-0.7, 1.25], [0.6, 1.35]], mood: 'joy', turn: 0.08, t: 1.2 }];
    $Stage('figure(...globalThis.args)');
  } },
  { game: 'chair', x: 722, y: 420, height: 440, draw: ({ c }) => c.drawImage($Stage('dancer')(1, 'cheer'), 160, 0, 640, 640) },
];
