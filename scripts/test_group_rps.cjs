'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const root = path.join(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const context = vm.createContext({console, crypto:require('node:crypto').webcrypto, TextEncoder});
vm.runInContext(read('group-rps/match.js')+';globalThis.Rps=Rps',context);
const {Rps} = context, {versus} = Rps;

function random(seed) {
  let s = Math.imul(seed+1,2654435761)>>>0;
  return () => { s = s+0x6d2b79f5|0; let t = Math.imul(s^s>>>15,1|s); t = t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
}
const names = n => Array.from({length:n},(_,i) => '참가자 '+(i+1));
function play(labels, winners, seed, watch) {
  const m = new Rps.Match(labels,{winners},random(seed)), log = [];
  let guard = 0;
  while (m.phase !== 'done') {
    assert.ok(guard++ < 65*60,'a match must end: '+[labels.length,winners,seed]);
    m.step();
    for (const e of m.events) { log.push({at:m.time,...e}); watch?.(e,m); }
    m.events = [];
  }
  return {m,log};
}
const chi = (counts,total) => counts.reduce((sum,v) => sum+(v-total/counts.length)**2/(total/counts.length),0);

test('hands beat each other as everybody expects',() => {
  const [rock,paper,scissors] = [Rps.ROCK,Rps.PAPER,Rps.SCISSORS];
  for (const [a,b] of [[rock,scissors],[scissors,paper],[paper,rock]]) { assert.equal(versus(a,b),1); assert.equal(versus(b,a),-1); assert.equal(versus(a,a),0); }
});

test('the same seed gives the same match',() => {
  for (const [n,w] of [[6,1],[2,1],[40,5]]) {
    const a = play(names(n),w,9), b = play(names(n),w,9);
    assert.equal(JSON.stringify(a.log),JSON.stringify(b.log));
    assert.deepEqual(a.m.result.map(p => p.id),b.m.result.map(p => p.id));
  }
});

test('names do not change what happens to the places at the start',() => {
  const a = play(names(12),2,31), b = play(names(12).map((_,i) => '철수 '+(99-i)),2,31);
  assert.deepEqual(a.m.result.map(p => p.id),b.m.result.map(p => p.id));
});

test('every setting ends within a minute with the right number of winners and a full ranking',() => {
  let longest = 0;
  for (let i=0;i<700;i++) {
    const n = [2,3,4,5,6,8,11,14,15,20,30,60,100][i%13], winners = 1+i*7%Math.min(10,n-1), {m} = play(names(n),winners,i);
    longest = Math.max(longest,m.time);
    assert.equal(m.seated.length,winners);
    assert.equal(new Set(m.result.map(p => p.id)).size,n);
    assert.ok(m.result.slice(0,winners).every(p => p.seat) && m.result.slice(winners).every(p => !p.seat));
  }
  for (const w of [1,10]) longest = Math.max(longest,play(names(600),w,w).m.time);
  assert.ok(longest < 60.05,'longest '+longest);
});

test('the hands on show decide every duel, tie and round',() => {
  let points = 0, ties = 0, rounds = 0;
  for (let i=0;i<300;i++) play(names([2,6,10,24][i%4]),1,i,(e,m) => {
    if (e.type === 'point') { points++; assert.equal(versus(m.byId[e.id].hand,m.byId[e.loser].hand),1); assert.equal(e.hand,m.byId[e.id].hand); }
    if (e.type === 'tie') { ties++; assert.equal(m.duel.a.hand,m.duel.b.hand); }
    if (e.type === 'verdict' && ['ref','two'].includes(m.kind)) {
      rounds++;
      for (const p of m.cast) if (!p.caught) assert.equal(e.lose.includes(p.id),versus(p.hand,m.ref.hand) < 0);
      if (m.kind === 'two') for (const p of [...m.cast,m.ref]) assert.ok(p.pair.includes(p.hand));
    }
  });
  assert.ok(points > 500 && ties > 150 && rounds > 500);
});

test('a final is won by reaching the target',() => {
  for (let i=0;i<200;i++) {
    const {m,log} = play(names(i%2 ? 2 : 6),1,i), last = log.filter(e => e.type === 'point').at(-1);
    assert.equal(Math.max(...last.score),m.players.length === 2 ? 3 : 2);
    assert.equal(last.id,m.champion.id);
    assert.ok(log.at(-1).at-last.at < 7);
  }
});

test('nobody is favoured by input order, and the match stays open',() => {
  const N = 3000, wins = Array(6).fill(0);
  let half = 0, first = 0;
  for (let i=0;i<N;i++) {
    const marks = [], {m,log} = play(names(6),1,i+5000,(e,q) => { if (e.type !== 'done') marks.push([q.time,q.result[0].id]); });
    wins[m.champion.id]++;
    half += marks.filter(x => x[0] <= m.time/2).at(-1)[1] === m.champion.id;
    first += log.find(e => e.type === 'final').a === m.champion.id;
  }
  assert.ok(chi(wins,N) < 20.5,'chi-square '+chi(wins,N));
  assert.ok(half/N < .36,'half-time leader '+half/N);
  assert.ok(Math.abs(first/N-.5) < .05,'finalist '+first/N);
});

test('the simulation knows no clock, screen or unseeded chance',() => {
  assert.doesNotMatch(read('group-rps/match.js'),/Math\.random|Date|performance|window|document|innerWidth/);
});

test('the page keeps its controls and saved settings',() => {
  const html = read('group-rps/index.html'), game = read('group-rps/game.js');
  for (const id of ['participants','winnerCount','startBtn','resetBtn','soundBtn','helpBtn','rankingList','copyResultBtn','resultOverlay','resultList','replayBtn','proof']) assert.match(html,new RegExp(`id="${id}"`));
  assert.match(game,/playpick-group-rps-/);
  assert.match(html,/"version": "2\.0\.0"/);
  for (const file of ['match','cast','stage','sound','game']) { assert.match(html,new RegExp(`src="${file}\\.js"`)); new vm.Script(read(`group-rps/${file}.js`)); }
});
