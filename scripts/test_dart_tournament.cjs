const {test} = require('node:test');
const assert = require('node:assert/strict');
const Darts = require('../dart-tournament/match.js');
const SeededDraw = require('../assets/seeded-draw.js');

test('All wedges score clockwise from 20, including both multipliers and the bull', () => {
  const order = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
  for (const [i, points] of order.entries()) {
    for (const offset of [-.49,0,.49]) {
      const angle = (i+offset)*Math.PI/10;
      const at = r => Darts.scoreAt(r*Math.sin(angle),-r*Math.cos(angle)).score;
      assert.deepEqual([0,.06,.4,.58,.8,.96,1.01].map(at),[50,25,points,3*points,points,2*points,0]);
    }
  }
});

test('The same draw reproduces all 1500 darts, scores and tie breaks', () => {
  const draw = new SeededDraw('darts');
  const names = SeededDraw.labels(Array(100).fill('선수'));
  function simulate(replay) {
    const rng = draw.start([names,5],replay);
    const players = Darts.roster(names,rng);
    const plan = Darts.plan(players,5,rng);
    assert.equal(plan.length,1500);
    for(const shot of plan) {
      assert.equal(shot.score,Darts.scoreAt(shot.x,shot.y).score);
      Darts.record(players[shot.playerId],shot);
    }
    for(const p of players) {
      assert.equal(p.throws.length,15);
      assert.equal(p.roundScores.length,5);
      assert.equal(p.total,p.roundScores.reduce((a,b)=>a+b,0));
    }
    return Darts.rank(players);
  }
  assert.deepEqual(simulate(false),simulate(true));
});

test('Rank by total, bulls, triples, best dart and finally the draw key', () => {
  const players = Darts.roster(['a','b','c','d','e','f']);
  players[0].tieKey=50;
  players[1].best=60;
  players[2].triples=1;
  players[3].bulls=1;
  players[4].total=1;
  assert.deepEqual(Darts.rank(players).map(p=>p.label),['e','d','c','b','a','f']);
});
