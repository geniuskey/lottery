'use strict';

const Darts = (() => {
  const segments = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
  const slice = Math.PI / 10;
  const radii = [0, .04, .094, .55, .615, .925, 1];
  const zones = ['bull','outer-bull','single-inner','triple','single-outer','double','miss'];
  const DT = 1/60;
  // Outer double wire of a real board, so distances can be told in millimetres.
  const MM = 170;
  const SIGMA = .105, HIT = .058;
  // By when the last dart should have landed, and the longest a leg takes at full length.
  const CLOCK = 52, LEG = 8;
  const NERVES = {calm:.72, steady:1, shaky:1.36};

  // Relative to the scoring surface, with 20 at twelve o'clock.
  function scoreAt(x, y) {
    const r = Math.hypot(x,y);
    const index = (Math.floor(Math.atan2(x,-y) / slice + .5) + 20) % 20;
    let band = 6;
    while (band > 0 && r < radii[band]) band--;
    const multiplier = [1,1,1,3,1,2,0][band];
    const segment = band < 2 || band === 6 ? 0 : segments[index];
    const score = band === 0 ? 50 : band === 1 ? 25 : segment * multiplier;
    const label = ['BULLSEYE','OUTER BULL','SINGLE','TRIPLE','SINGLE','DOUBLE','MISS'][band];
    return { index, band, segment, multiplier, score, label, zone: zones[band] };
  }
  const region = hit => hit.band < 2 ? hit.band*20 : hit.band === 6 ? 120 : hit.band*20+hit.index;

  function compare(a, b) {
    return b.total-a.total || b.bulls-a.bulls || b.triples-a.triples || b.best-a.best || b.tieKey-a.tieKey || a.id-b.id;
  }
  function rank(players) {
    return [...players].sort(compare);
  }

  function roster(labels, random = () => 0) {
    return labels.map((label,id) => ({
      id, label, slot:id, total:0, best:0, bulls:0, triples:0, sum:0, allBulls:0, allTriples:0, steals:0,
      roundScores:[], darts:[], throws:0, alive:true, place:0, outRound:0, legs:0,
      tieKey:Math.floor(random()*2**32)
    }));
  }

  // The nearest wire and where a dart leaning over it would end up.
  function wire(x, y) {
    const r = Math.hypot(x,y), angle = Math.atan2(x,-y);
    let gap = Infinity, to = null;
    for (let i=1; i<radii.length; i++) {
      const d = Math.abs(r-radii[i]);
      if (d < gap) {
        const k = (2*radii[i]-r + Math.sign(radii[i]-r)*.004)/r;
        gap = d; to = {x:x*k, y:y*k};
      }
    }
    if (r > radii[2] && r < 1) {
      const turn = angle/slice+.5, edge = Math.round(turn), d = Math.abs(turn-edge)*slice*r;
      if (d < gap) {
        const next = angle + 2*(edge-turn)*slice + Math.sign(edge-turn)*.004/r;
        gap = d; to = {x:Math.sin(next)*r, y:-Math.cos(next)*r};
      }
    }
    return {gap, to};
  }

  // Evenly spread throws around the aim: lets a player weigh targets without touching the match RNG.
  const cloud = Array.from({length:56}, (_,i) => {
    const r = Math.sqrt(-2*Math.log(1-(i+.5)/56)), a = i*2.399963;
    return [Math.cos(a)*r, Math.sin(a)*r];
  });
  const targets = [{x:0,y:0,kind:'bull'}];
  for (const [r,kind] of [[.582,'triple'],[.77,'single'],[.962,'double']])
    for (let i=0;i<20;i++) targets.push({x:Math.sin(i*slice)*r, y:-Math.cos(i*slice)*r, kind, segment:segments[i]});
  for (const t of targets) t.worth = cloud.reduce((sum,[u,v]) => sum+scoreAt(t.x+u*SIGMA,t.y+v*SIGMA).score,0)/cloud.length;
  const favourites = targets.filter(t => t.kind !== 'single' && t.worth > .8*Math.max(...targets.map(o=>o.worth)));

  // How many players are left after each scoring round. Three go on to the bull shoot-out,
  // which leaves the two finalists; a field of three plays one round for the final instead.
  function cuts(count, rounds) {
    const goal = count > 3 ? 3 : 2, steps = Math.min(rounds,Math.max(0,count-goal)), seats = [];
    let left = count;
    for (let i=1;i<=steps;i++) {
      left = i === steps ? goal : Math.max(goal+steps-i, Math.min(left-1, Math.round(count*(goal/count)**(i/steps))));
      seats.push(left);
    }
    return seats;
  }

  class Match {
    constructor(labels, {rounds=3, speed='normal'}={}, random) {
      this.random = random;
      this.byId = roster(labels);
      const order = [...this.byId];
      for (let i=order.length-1;i>0;i--) {
        const j = Math.floor(random()*(i+1));
        [order[i],order[j]] = [order[j],order[i]];
      }
      order.forEach((p,slot) => { p.slot=slot; p.tieKey=Math.floor(random()*2**32); });
      this.players = order;
      // The final is the last round. A single round means one cut and a final of one leg.
      const wanted = Math.max(1,rounds-1);
      this.seats = cuts(labels.length,wanted);
      this.rounds = this.seats.length+1;
      // Rounds that a small field cannot use make the final longer instead.
      this.target = labels.length > 2 && rounds < 2 ? 1 : 2+Math.min(2,Math.ceil((wanted-this.seats.length)/2));
      this.speed = {slow:1, normal:.8, fast:.52}[speed] || .8;
      this.pace = this.speed;
      this.boost = 1;
      this.crowded = this.seats.length > 2 && labels.length > 12;
      this.time = 0; this.wake = 0; this.round = 0; this.phase = 'start';
      this.board = []; this.air = []; this.events = []; this.turn = null; this.duel = null; this.line = 0;
      this.key = 0; this.thrown = 0;
      this.plot = this.script();
    }
    emit(type, data={}) { this.events.push({type, at:this.time, ...data}); }
    get alive() { return this.players.filter(p => p.alive); }
    get standing() { return rank(this.players.filter(p => p.alive)); }
    get size() { return this.board.length+this.air.length > 14 || this.crowd > 14 ? Math.max(.42,Math.sqrt(14/Math.max(14,this.crowd*1.5))) : 1; }
    step() {
      if (this.phase === 'done') return;
      this.time += DT;
      if (this.air.length) {
        const landed = this.air.filter(a => this.time >= a.at+a.dur);
        this.air = this.air.filter(a => this.time < a.at+a.dur);
        for (const a of landed) this.land(a);
      }
      // A match is a few dozen throws; the limit only guards against a mistake in the plot.
      for (let n=0; n<400 && this.phase !== 'done' && this.time >= this.wake-1e-9; n++) if (this.plot.next().done) this.finish();
    }
    // Longer matches breathe faster, so that every setting stays within a minute.
    hurry(left, need) { this.pace = Math.min(this.speed,Math.max(this.speed*.45,left/need)); }
    *wait(seconds) { this.wake = this.time+seconds*this.pace; yield; }

    // -------------------------------------------------------------- throws
    normal() {
      const r = Math.sqrt(-2*Math.log(1-this.random())), a = this.random()*2*Math.PI;
      return [Math.cos(a)*r, Math.sin(a)*r];
    }
    aimed(aim, spread) {
      const [u,v] = this.normal();
      let x = aim.x+u*spread, y = aim.y+v*spread;
      const k = Math.max(1,Math.hypot(x,y)/1.09);
      return {x:x/k, y:y/k};
    }
    rivalDart(p, x, y, reach=HIT*this.size**1.7) {
      let best = null, near = reach;
      for (const d of this.board) if (d.id !== p.id && !d.gone) {
        const gap = Math.hypot(d.x-x,d.y-y);
        if (gap < near) { near = gap; best = d; }
      }
      return best;
    }
    tally(p) {
      const darts = p.darts.filter(d => !d.gone);
      p.total = darts.reduce((n,d) => n+d.worth,0);
      p.best = darts.reduce((n,d) => Math.max(n,d.worth),0);
      p.bulls = darts.filter(d => d.band < 2).length;
      p.triples = darts.filter(d => d.band === 3).length;
    }
    // Puts the dart on the board, or on the floor. Returns what happened.
    stick(p, x, y, {bounced=false, quiet=false}={}) {
      const hit = scoreAt(x,y), victim = bounced ? null : this.rivalDart(p,x,y);
      const dart = {key:this.key++, id:p.id, x, y, ...hit, worth:hit.score*this.boost, boost:this.boost, loot:0, gone:bounced, at:this.time, off:bounced ? this.time : 0, why:bounced ? 'bounce' : ''};
      if (victim) {
        const loser = this.byId[victim.id];
        victim.gone = true; victim.off = this.time; victim.why = 'knock';
        dart.loot = victim.worth; dart.worth += victim.worth;
        this.tally(loser);
        p.steals++;
      }
      if (bounced) dart.worth = 0;
      this.board.push(dart);
      p.darts.push(dart); p.throws++; this.thrown++;
      this.tally(p);
      if (hit.band < 2 && !bounced) p.allBulls++;
      if (hit.band === 3 && !bounced) p.allTriples++;
      this.emit('land',{id:p.id, x, y, score:hit.score, worth:dart.worth, label:hit.label, segment:hit.segment, band:hit.band, index:hit.index, bounced, quiet, victim:victim ? victim.id : -1, loot:dart.loot});
      return dart;
    }
    land(a) {
      const p = this.byId[a.id], near = wire(a.x,a.y), bounced = near.gap < .004 && a.luck < .5;
      this.stick(p,a.x,a.y,{bounced, quiet:true});
    }
    // Everybody named throws at once, a heartbeat apart.
    *volley(list, dart, note='all') {
      const people = new Set(list).size, n = list.length, gap = Math.min(.21,1.25/n);
      this.turn = null; this.phase = 'volley'; this.volleyNo = dart;
      this.emit('volley',{count:people, darts:n/people, dart, note, ids:people < 9 ? list.map(p => p.id) : []});
      yield* this.wait(.45);
      const leader = this.standing[0];
      for (const [i,p] of list.entries()) {
        let aim = favourites[Math.floor(this.random()*favourites.length)];
        const greedy = this.random();
        // Some go for the best dart on the board instead of a number.
        const prize = dart > 1 && greedy < .3 ? this.board.filter(d => !d.gone && d.id !== p.id && d.worth >= 25).sort((c,d) => d.worth-c.worth || c.key-d.key)[Math.floor(this.random()*3)] : null;
        if (prize) aim = prize;
        const spot = this.aimed(aim,SIGMA*(prize ? .8 : 1.12));
        this.air.push({id:p.id, ...spot, luck:this.random(), at:this.time+i*gap*this.pace, dur:.34*this.pace, prize:prize ? prize.id : -1, first:p === leader});
      }
      yield* this.wait(gap*(n-1)+.34);
      yield* this.wait(n > 8 ? .75 : .5);
    }
    // Would this player be above the line with these numbers?
    inside(p, total, bulls, triples, best, shift=null) {
      const me = {total, bulls, triples, best, tieKey:p.tieKey, id:p.id};
      let above = 0;
      for (const o of this.players) if (o.alive && o !== p) {
        const other = shift && shift.id === o.id ? {...o, total:o.total-shift.worth, bulls:o.bulls-(shift.band < 2), triples:o.triples-(shift.band === 3)} : o;
        if (compare(other,me) < 0) above++;
      }
      return above < this.line;
    }
    // What every part of the board would mean for this throw.
    stakes(p, test) {
      const cache = new Map();
      const good = (hit, victim=null) => {
        const key = region(hit)+(victim ? victim.key*1000+1000 : 0);
        if (!cache.has(key)) cache.set(key,test(hit,victim));
        return cache.get(key);
      };
      const lit = [];
      let need = Infinity;
      for (let band=0;band<7;band++) for (let i=0;i<(band<2||band===6 ? 1 : 20);i++) {
        const score = [50,25,segments[i],segments[i]*3,segments[i],segments[i]*2,0][band];
        const hit = {band, index:i, score};
        if (good(hit)) { lit.push(region(hit)); need = Math.min(need,score); }
      }
      return {good, lit, need:need === Infinity ? null : need};
    }
    chance(p, aim, spread, good) {
      let hits = 0, points = 0;
      for (const [u,v] of cloud) {
        const x = aim.x+u*spread, y = aim.y+v*spread, hit = scoreAt(x,y);
        if (good(hit,this.rivalDart(p,x,y))) hits++;
        points += hit.score;
      }
      return {odds:hits/cloud.length, value:hits/cloud.length+points/cloud.length*.0004};
    }
    pick(p, good, spread) {
      const list = [...targets, ...this.board.filter(d => !d.gone && d.id !== p.id).map(d => ({x:d.x, y:d.y, kind:'steal', from:d.id, worth:d.worth}))];
      let best = null;
      for (const aim of list) {
        const c = this.chance(p,aim,spread,good);
        if (!best || c.value > best.value+1e-9) best = {...c, aim};
      }
      return best;
    }
    // One player alone at the line, with the whole hall watching.
    *solo(p, {kind, rival=null, test=null, ring=0, order=0, heat=1}) {
      const nervous = kind !== 'open';
      let nerve = 'steady', heckler = -1;
      const mood = this.random(), push = this.random();
      if (nervous) {
        if (rival && push < .24) { heckler = rival.id; nerve = mood < .58 ? 'shaky' : 'calm'; }
        else nerve = mood < .34 ? 'shaky' : mood > .74 ? 'calm' : 'steady';
      }
      const spread = SIGMA*NERVES[nerve]*(kind === 'bull' || kind === 'chase' ? .82 : 1);
      let aim, odds = .5, lit = [], need = null, good = null;
      if (kind === 'bull' || kind === 'chase') aim = targets[0];
      else if (kind === 'open') aim = favourites[Math.floor(this.random()*favourites.length)];
      else {
        ({lit,need,good} = this.stakes(p,test));
        ({aim,odds} = this.pick(p,good,spread));
      }
      const from = this.duel && this.duel.pair[0] === p ? -1 : 1;
      const turn = this.turn = {id:p.id, rival:rival ? rival.id : -1, kind, aim, nerve, heckler, lit, need, odds, ring, order, heat, from, spread, stage:'aim', t0:this.time, dur:0};
      const stage = (name, seconds) => { turn.stage = name; turn.t0 = this.time; turn.dur = seconds*this.pace; return this.wait(seconds); };
      this.phase = this.duel ? 'duel' : 'solo';
      const {x,y} = this.aimed(aim,spread), luck = this.random(), slip = this.random();
      this.emit('turn',{id:p.id, rival:turn.rival, kind, nerve, heckler, need, aim:aim.kind, segment:aim.segment || 0, from:aim.from ?? -1, odds, order, lit:lit.length});
      yield* stage('aim',(heckler >= 0 ? .5 : 0)+[.8,.95,1.1,1.35][heat]);
      Object.assign(turn,{x,y});
      this.emit('release',{id:p.id, heat, dur:[.36,.62,.85,1.25][heat]*this.pace});
      yield* stage('fly',[.36,.62,.85,1.25][heat]);

      let end = {x,y}, bounced = false;
      const near = wire(x,y);
      if (good && !this.rivalDart(p,x,y)) {
        const now = good(scoreAt(x,y)), then = good(scoreAt(near.to.x,near.to.y));
        if (near.gap < .004 && luck < .5) bounced = true;
        else if (near.gap < .02 && now !== then) {
          // Only a wire that separates life from death is worth holding your breath for.
          turn.good = now; turn.lean = near.to;
          this.emit('wobble',{id:p.id, good:now, rival:turn.rival});
          yield* stage('wobble',heat > 1 ? 1.5 : 1.15);
          if (slip < .5) end = near.to;
          turn.slipped = slip < .5;
        }
      }
      const dart = this.stick(p,end.x,end.y,{bounced});
      turn.dart = dart;
      turn.stage = 'settle'; turn.t0 = this.time;
      return dart;
    }

    // -------------------------------------------------------------- the match
    clear() {
      this.board = []; this.air = []; this.turn = null;
      for (const p of this.players) { p.darts = []; this.tally(p); }
    }
    *script() {
      yield* this.wait(.35);
      for (let i=0;i<this.seats.length;i++) yield* this.cut(i);
      if (this.alive.length === 3) yield* this.shootout();
      yield* this.final();
    }
    *cut(i) {
      this.clear();
      const field = this.alive, seats = this.line = this.seats[i];
      this.crowd = field.length;
      const semi = i === this.seats.length-1 && this.rounds > 2;
      this.round = i+1; this.phase = 'card'; this.boost = 1;
      this.hurry((this.crowded ? 32 : 23+7*this.speed)-this.time,6+(this.seats.length-i-1)*(field.length > 12 ? 17 : 13)+(field.length > 12 ? 17 : 15));
      this.emit('round',{round:this.round, rounds:this.rounds, field:field.length, seats, semi});
      yield* this.wait(1.1);
      // Big fields with many rounds throw their first two darts in one go.
      const rush = this.crowded && i < this.seats.length-1;
      if (rush) yield* this.volley([...field,...field],2);
      else for (const dart of [1,2]) yield* this.volley(field,dart);
      // Third darts: whoever is below the line must throw to live. Climbing over it pushes
      // somebody else under, who then has to answer. Nobody who is safe needs to throw.
      const waiting = new Set(field);
      // Before the final every third dart counts twice, so a lead is never comfortable.
      this.boost = semi ? 2 : 1;
      this.emit('line',{seats, below:field.length-seats, holder:this.standing[seats-1].id, boost:this.boost});
      yield* this.wait(.9);
      const most = rush ? 1 : field.length > 12 ? 3 : this.seats.length > 2 ? 4 : 6;
      let solos = 0;
      while (true) {
        const order = this.standing, below = order.slice(seats).filter(p => waiting.has(p));
        if (!below.length) break;
        const room = Math.max(0,most-solos);
        if (below.length > Math.max(1,Math.min(4,room)) || !room) {
          const batch = room ? below.slice(Math.min(3,room)) : below;
          batch.forEach(p => waiting.delete(p));
          yield* this.volley(batch,3,'below');
          continue;
        }
        const p = below.at(-1), rival = order[seats-1];
        waiting.delete(p);
        const before = new Set(order.slice(0,seats).map(q => q.id));
        const last = below.length === 1;
        const dart = yield* this.solo(p,{kind:'cut', rival, order:solos++, heat:last && semi ? 2 : last || semi ? 1 : 0,
          test:(hit,victim) => { const worth = hit.score*this.boost+(victim ? victim.worth : 0); return this.inside(p,p.total+worth,p.bulls+(hit.band<2),p.triples+(hit.band===3),Math.max(p.best,worth),victim); }});
        const safe = this.standing.slice(0,seats);
        const pushed = [...before].find(id => !safe.some(q => q.id === id));
        const through = safe.includes(p);
        this.emit('verdict',{id:p.id, safe:through, pushed:pushed ?? -1, answer:pushed != null && waiting.has(this.byId[pushed]), score:dart.worth, bounced:dart.gone, loot:dart.loot, slipped:!!this.turn.slipped});
        yield* this.wait(through ? .95 : .75);
      }
      this.turn = null; this.phase = 'cut';
      const order = this.standing, out = order.slice(seats);
      for (const p of order) { p.roundScores[i] = p.total; p.sum += p.total; }
      out.forEach((p,k) => { p.place = seats+k+1; p.outRound = i+1; });
      this.emit('cut',{ids:out.map(p => p.id), seats, holder:order[seats-1].id, gap:order[seats-1].total-out[0].total});
      for (const p of out) { p.alive = false; p.outAt = this.time; }
      yield* this.wait(1.35);
    }
    // One dart each at the bull, all at once. A ring grows out of the centre: whoever it
    // touches first is through, and the last dart it reaches is out.
    *shootout() {
      this.clear();
      const trio = this.alive, seats = this.line = 2;
      this.boost = 1; this.crowd = 3; this.phase = 'shoot';
      const throws = trio.map(p => {
        const mood = this.random(), nerve = mood < .34 ? 'shaky' : mood > .74 ? 'calm' : 'steady';
        return {id:p.id, nerve, spread:SIGMA*NERVES[nerve]*.9};
      });
      const shoot = this.shoot = {throws, stage:'ready', t0:this.time, dur:1.5*this.pace, ring:null};
      this.emit('shootout',{ids:trio.map(p => p.id)});
      yield* this.wait(1.5);
      Object.assign(shoot,{stage:'aim', t0:this.time, dur:1.3*this.pace});
      this.emit('hush',{ids:trio.map(p => p.id)});
      yield* this.wait(1.3);
      shoot.stage = 'fly';
      throws.forEach((t,i) => this.air.push({id:t.id, ...this.aimed(targets[0],t.spread), luck:1, at:this.time+i*.24*this.pace, dur:.55*this.pace, prize:-1, solo:true}));
      this.emit('release',{id:trio[0].id, heat:1, dur:.55*this.pace});
      yield* this.wait(1.25);
      const order = this.board.filter(d => !d.gone).map(d => ({id:d.id, gap:Math.hypot(d.x,d.y)})).sort((a,b) => a.gap-b.gap);
      // A dart knocked off the board has no distance at all.
      for (const p of trio) if (!order.some(o => o.id === p.id)) order.push({id:p.id, gap:1.09});
      const tight = order[2].gap-order[1].gap, seconds = tight < .04 ? 2.3 : tight < .1 ? 1.8 : 1.4;
      shoot.stage = 'measure';
      shoot.ring = {t0:this.time, dur:seconds*this.pace, to:order[2].gap, order};
      this.emit('gauge',{tight, dur:shoot.ring.dur});
      // The ring slows down as it grows, so its time to reach a dart is not linear.
      let spent = 0;
      for (const [i,o] of order.entries()) {
        const when = seconds*Math.min(1,(o.gap/order[2].gap)**1.25);
        yield* this.wait(when-spent);
        spent = when;
        this.emit('reach',{id:o.id, nth:i+1, mm:o.gap*MM, out:i === 2, by:tight*MM});
      }
      const out = this.byId[order[2].id];
      out.place = 3; out.outRound = this.rounds; out.alive = false; out.outAt = this.time; out.shot = order[2].gap*MM;
      this.phase = 'cut';
      this.emit('cut',{ids:[out.id], seats, holder:order[1].id, gap:0, shootout:true});
      yield* this.wait(1.2);
      this.shoot = null;
    }
    *final() {
      const seeds = this.alive.sort((a,b) => (b.roundScores.at(-1) || 0)-(a.roundScores.at(-1) || 0) || b.tieKey-a.tieKey);
      this.boost = 1;
      this.clear();
      this.crowd = 2; this.round = this.rounds; this.line = 1; this.phase = 'duel';
      const pair = [seeds[1],seeds[0]], duel = this.duel = {pair, target:this.target, leg:0, bull:false, first:null, second:null, ties:0, wins:[]};
      this.emit('final',{a:pair[0].id, b:pair[1].id, target:this.target});
      this.hurry(CLOCK-this.time,1.8+LEG*(2*this.target-1));
      yield* this.wait(1.8);
      let [first,second] = pair;
      while (first.legs < this.target && second.legs < this.target) {
        this.clear();
        this.hurry(CLOCK-this.time,LEG*(2*this.target-1-first.legs-second.legs));
        const all = first.legs === this.target-1 && second.legs === this.target-1;
        const point = first.legs === this.target-1 || second.legs === this.target-1;
        duel.leg++; duel.first = first; duel.second = second; duel.bull = all && this.target > 1 || duel.ties > 2; duel.measure = null;
        this.emit('leg',{leg:duel.leg, bull:duel.bull, first:first.id, second:second.id, point, ties:duel.ties, trailing:second.legs < first.legs});
        yield* this.wait(duel.bull ? 1.7 : duel.leg > 1 ? .7 : .2);
        const a = yield* this.solo(first,{kind:duel.bull ? 'bull' : 'open', rival:second, heat:duel.bull ? 2 : 1});
        yield* this.wait(.65);
        const mark = Math.hypot(a.x,a.y);
        const b = yield* this.solo(second,{kind:duel.bull ? 'chase' : 'answer', rival:first, ring:mark, heat:point ? 3 : 2,
          test:(hit,victim) => hit.score+(victim ? victim.worth : 0) > (victim ? 0 : first.total)});
        let winner;
        if (duel.bull) {
          const gap = Math.hypot(b.x,b.y);
          winner = gap < mark ? second : first;
          // A ring grows out of the bull; the dart it touches first wins.
          const close = Math.abs(gap-mark);
          duel.measure = {t0:this.time+.35*this.pace, dur:(close < .03 ? 2 : close < .08 ? 1.5 : 1.05)*this.pace, to:Math.min(gap,mark), id:winner.id, mm:[mark*MM,gap*MM]};
          this.emit('measure',{id:winner.id, close, first:mark*MM, second:gap*MM, dur:duel.measure.dur});
          yield* this.wait(.35);
          yield* this.wait(duel.measure.dur/this.pace);
        } else if (first.total === second.total) {
          duel.ties++;
          this.emit('tie',{score:first.total});
          yield* this.wait(1.05);
          continue;
        } else winner = second.total > first.total ? second : first;
        const loser = winner === first ? second : first;
        winner.legs++; duel.ties = 0; duel.wins.push(winner.id);
        for (const p of pair) p.sum += p.total;
        const over = winner.legs >= this.target;
        this.emit('point',{id:winner.id, loser:loser.id, legs:[winner.legs,loser.legs], over, bull:duel.bull, stolen:!!b.loot, bounced:b.gone, scores:[winner.total,loser.total], slipped:!!this.turn.slipped});
        if (!over) yield* this.wait(1.15);
        first = winner; second = loser;
      }
      const [champion,other] = first.legs > second.legs ? [first,second] : [second,first];
      champion.place = 1; other.place = 2;
      this.champion = champion; this.phase = 'win'; this.wonAt = this.time;
      this.emit('win',{id:champion.id, loser:other.id, legs:[champion.legs,other.legs]});
      // The celebration keeps its length however fast the darts fly.
      yield* this.wait(2.4/this.pace);
    }
    finish() {
      this.phase = 'done'; this.turn = null;
      this.emit('done');
    }
    // Final places first, then whoever is still in, best first.
    get result() {
      if (this.champion) return [...this.players].sort((a,b) => a.place-b.place);
      if (this.duel) return [...rank(this.alive).sort((a,b) => b.legs-a.legs), ...this.players.filter(p => !p.alive).sort((a,b) => a.place-b.place)];
      return [...this.standing, ...this.players.filter(p => !p.alive).sort((a,b) => a.place-b.place)];
    }
  }

  return {segments,slice,radii,scoreAt,region,rank,roster,cuts,wire,targets,Match,DT,MM,SIGMA};
})();
if (typeof module !== 'undefined') module.exports = Darts;
