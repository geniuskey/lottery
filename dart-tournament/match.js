'use strict';

const Darts = (() => {
  const segments = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
  const slice = Math.PI / 10;
  const radii = [0, .04, .094, .55, .615, .925, 1];
  const zones = ['bull','outer-bull','single-inner','triple','single-outer','double','miss'];

  // Relative to the scoring surface, with 20 at twelve o'clock.
  function scoreAt(x, y) {
    const r = Math.hypot(x,y);
    const index = (Math.floor(Math.atan2(x,-y) / slice + .5) + 20) % 20;
    const band = radii.findLastIndex(radius => r >= radius);
    const multiplier = [1,1,1,3,1,2,0][band];
    const segment = band < 2 || band === 6 ? 0 : segments[index];
    const score = band === 0 ? 50 : band === 1 ? 25 : segment * multiplier;
    const label = ['BULLSEYE','OUTER BULL','SINGLE','TRIPLE','SINGLE','DOUBLE','MISS'][band];
    return { index, band, segment, multiplier, score, label, zone: zones[band] };
  }

  function rank(players) {
    return [...players].sort((a,b) => b.total-a.total || b.bulls-a.bulls ||
      b.triples-a.triples || b.best-a.best || b.tieKey-a.tieKey || a.id-b.id);
  }

  function roster(labels, random = () => 0) {
    return labels.map((label,id) => ({
      id, label, total:0, best:0, bulls:0, triples:0, roundScores:[], throws:[],
      tieKey:Math.floor(random()*2**32)
    }));
  }

  function record(player, shot) {
    player.total += shot.score;
    player.best = Math.max(player.best,shot.score);
    if (shot.band < 2) player.bulls++;
    if (shot.zone === 'triple') player.triples++;
    player.roundScores[shot.round-1] = (player.roundScores[shot.round-1] || 0) + shot.score;
    player.throws.push(shot);
  }

  function plan(players, rounds, random) {
    const shots = [];
    for (let round=1; round<=rounds; round++) {
      for (const player of players) {
        for (let dart=1; dart<=3; dart++) {
          // Aim mostly at the bull, occasionally at a triple. All entrants share one distribution.
          const angle = random() * Math.PI * 2;
          const spread = Math.sqrt(-2*Math.log(1-random()));
          const target = random() < .32 ? Math.floor(random()*20)*slice : null;
          const radius = spread * (target === null ? .36 : .12);
          let x = Math.sin(angle)*radius, y = Math.cos(angle)*radius;
          if (target !== null) {
            x += Math.sin(target)*.58;
            y -= Math.cos(target)*.58;
          }
          const clamp = Math.max(1, Math.hypot(x,y)/1.045);
          x /= clamp;
          y /= clamp;
          shots.push({throwNo:shots.length+1, playerId:player.id, round, dart,
            x, y, ...scoreAt(x,y)});
        }
      }
    }
    return shots;
  }

  return {segments,slice,radii,scoreAt,rank,roster,record,plan};
})();
if (typeof module !== 'undefined') module.exports = Darts;
