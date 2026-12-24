'use strict';

// The match itself: no DOM, no clock, no names. Hands are drawn, shown, and decide everything.
const Rps = (() => {
  const DT = 1/60, ROCK = 0, PAPER = 1, SCISSORS = 2;
  const CROWD = 14, HEARTS = 2, MOST = 3;
  // By when the last hand should be out, and the longest one exchange of the final takes.
  const CLOCK = 46, LONG = 5.4;
  // 1 if a beats b, -1 if it loses, 0 for a draw.
  const versus = (a, b) => [0,1,-1][(a-b+3)%3];
  const against = hand => (hand+1)%3;

  class Match {
    constructor(labels, {winners=1}={}, random) {
      this.random = random;
      this.byId = labels.map((label,id) => ({
        id, label, slot:id, hearts:labels.length > Math.max(CROWD,2.4*winners) ? 1 : HEARTS, alive:true, seat:0, place:0, outRound:0, outAt:0, seatRound:0,
        hand:null, first:null, pair:null, late:false, result:null, wins:0, thrown:[0,0,0], steals:0, saves:0, back:false, tieKey:0, habit:0
      }));
      const order = [...this.byId];
      for (let i=order.length-1;i>0;i--) {
        const j = Math.floor(random()*(i+1));
        [order[i],order[j]] = [order[j],order[i]];
      }
      order.forEach((p,slot) => { p.slot = slot; p.tieKey = random(); p.habit = Math.floor(random()*3); });
      this.players = order;
      this.winners = Math.max(1,Math.min(winners,labels.length-1));
      this.time = 0; this.wake = 0; this.pace = 1; this.round = 0; this.rush = 0;
      this.phase = 'start'; this.kind = ''; this.stake = 1; this.cast = []; this.out = []; this.seated = [];
      this.ref = {hand:null, first:null, pair:null}; this.beat = {name:'start', t0:0, dur:0}; this.duel = null; this.focus = null;
      this.revived = false; this.trick = 0;
      this.events = [];
      this.plot = this.script();
    }
    emit(type, data={}) { this.events.push({type, at:this.time, ...data}); }
    get alive() { return this.players.filter(p => p.alive && !p.seat); }
    order(list) { return [...list].sort((a,b) => b.hearts-a.hearts || b.tieKey-a.tieKey); }
    step() {
      if (this.phase === 'done') return;
      this.time += DT;
      for (let n=0; n<400 && this.phase !== 'done' && this.time >= this.wake-1e-9; n++) if (this.plot.next().done) this.finish();
    }
    *wait(name, seconds) {
      this.beat = {name, t0:this.time, dur:seconds*this.pace};
      this.wake = this.time+seconds*this.pace;
      yield;
    }
    // Long matches breathe faster, so that every setting stays within a minute.
    hurry(left, need, least=.5) { this.pace = Math.min(.92,Math.max(this.time > 44 ? .3 : least,left/need)); }
    any(list) { return list[Math.floor(this.random()*list.length)]; }
    draw() { return Math.floor(this.random()*3); }
    fresh(cast) {
      this.cast = cast; this.focus = null;
      for (const p of cast) { p.hand = p.first = p.pair = p.result = null; p.late = false; }
      this.ref = {hand:null, first:null, pair:null};
    }

    *script() {
      yield* this.wait('start',.4);
      const field = this.players.length, last = this.winners+1;
      if (field > last || field > 2) {
        while (this.alive.length > Math.max(CROWD,2.4*this.winners)) yield* this.crowd();
        // Whoever comes through the crowd starts the arena rounds with full hearts.
        if (field > Math.max(CROWD,2.4*this.winners)) { for (const p of this.alive) p.hearts = HEARTS; this.emit('arena',{left:this.alive.length}); yield* this.wait('arena',1.5); }
        let turns = 0;
        while (this.alive.length > last || turns < 2 && field > 2 && field <= last) {
          turns++;
          this.hurry(26-this.time,Math.min(4,1+this.alive.length-last)*5.2,.58);
          yield* this.arena(turns,this.alive.length <= last);
          if (!this.revived && this.time < (this.winners > 5 ? 28 : 34) && this.out.length > 1 && this.players.length > 4 && this.alive.length <= Math.max(last+1,Math.ceil(Math.min(field,8)/2)) && this.alive.length >= last) yield* this.revival();
        }
      }
      yield* this.seats();
      yield* this.final();
    }

    // ------------------------------------------------------------ hundreds against the referee
    // Only those who beat the referee stay. If they are too few, a draw is enough.
    *crowd() {
      const cast = this.alive, need = Math.max(4,this.winners+2);
      this.fresh(cast);
      this.round++; this.phase = 'crowd'; this.kind = 'crowd';
      this.pace = this.round > 1 ? .68 : .86;
      this.emit('round',{kind:'crowd', round:this.round, count:cast.length});
      yield* this.wait('ready',this.round > 1 ? .8 : 1.2);
      const feint = this.random() < .42;
      this.ref.hand = this.draw();
      if (feint) this.ref.first = (this.ref.hand+1+Math.floor(this.random()*2))%3;
      yield* this.chant(feint ? .72 : .5);
      if (feint) this.emit('feint',{from:this.ref.first, to:this.ref.hand});
      for (const p of cast) p.hand = this.draw();
      this.emit('throw',{ref:this.ref.hand, crowd:true});
      yield* this.wait('throw',.8);
      const counts = [0,0,0];
      for (const p of cast) counts[p.hand]++;
      let line = 1, stay = cast.filter(p => versus(p.hand,this.ref.hand) > 0);
      if (stay.length < need) { line = 0; stay = cast.filter(p => versus(p.hand,this.ref.hand) >= 0); }
      if (stay.length < need || stay.length === cast.length) {
        this.emit('again',{count:cast.length});
        yield* this.wait('verdict',1);
        return;
      }
      const keep = new Set(stay), gone = cast.filter(p => !keep.has(p));
      for (const p of cast) p.result = keep.has(p) ? 1 : -1;
      this.emit('sweep',{ref:this.ref.hand, counts, line, out:gone.length, left:stay.length});
      yield* this.wait('verdict',1.75);
      this.drop(gone);
      yield* this.wait('regroup',.55);
    }
    drop(list) {
      for (const p of list) { p.alive = false; p.outRound = this.round; p.outAt = this.time; p.hearts = 0; p.outOf = this.alive.length; }
      this.out.push(...list);
    }
    *chant(beat, slow=0) {
      this.emit('chant',{n:0, slow}); yield* this.wait('chant1',beat);
      this.emit('chant',{n:1, slow}); yield* this.wait('chant2',beat+(slow ? .2 : 0));
    }

    // ------------------------------------------------------------ everybody in sight, with hearts
    *arena(turn, friendly) {
      const cast = this.alive, last = this.winners+1;
      this.fresh(cast);
      this.round++; this.phase = 'ref';
      // Two hands, one is taken away: once the field is small enough to follow.
      // A field that will not thin out plays sudden death: whoever fails to win is gone.
      const sudden = !friendly && (turn > 5 || this.time > (this.winners > 5 ? 20 : 24)), two = !sudden && turn > 1 && cast.length <= 8 && turn%2 === 1;
      this.kind = sudden ? 'sudden' : two ? 'two' : 'ref';
      this.stake = sudden ? MOST : 1;
      this.emit('round',{kind:this.kind, round:this.round, count:cast.length, stake:this.stake, friendly, danger:cast.filter(p => p.hearts <= this.stake).length});
      yield* this.wait('ready',turn === 1 ? 1.35 : two || sudden ? 1.2 : .7);
      this.ref.hand = this.draw();
      if (two) yield* this.twoHands(cast);
      else {
        for (const p of cast) p.hand = this.draw();
        // Somebody may change his mind in the very last moment.
        const doubt = !sudden && this.random() < .5 ? this.any(cast) : null;
        if (doubt) doubt.first = (doubt.hand+1+Math.floor(this.random()*2))%3;
        const cheat = !doubt && !sudden && this.random() < .34 ? this.any(cast) : null;
        if (cheat) cheat.late = true;
        yield* this.chant(.46);
        if (doubt) {
          this.focus = doubt.id;
          this.emit('doubt',{id:doubt.id, from:doubt.first});
          yield* this.wait('doubt',.75);
          this.focus = null;
        }
        this.emit('throw',{ref:this.ref.hand});
        yield* this.wait('throw',.62);
        if (doubt) {
          const was = versus(doubt.first,this.ref.hand), now = versus(doubt.hand,this.ref.hand);
          if ((was < 0) !== (now < 0)) { this.emit('switched',{id:doubt.id, from:doubt.first, to:doubt.hand, saved:now >= 0}); if (now >= 0) doubt.saves++; }
        }
        if (cheat) yield* this.tooLate(cheat,cast);
      }
      const lose = [], win = [], draw = [];
      for (const p of cast) {
        const r = p.caught ? -1 : versus(p.hand,this.ref.hand);
        p.result = sudden && !r ? -1 : r;
        (p.result < 0 ? lose : r > 0 ? win : draw).push(p);
      }
      for (const p of lose) p.hearts = Math.max(friendly ? 1 : 0,p.hearts-this.stake);
      const fallen = lose.filter(p => !p.hearts);
      this.emit('verdict',{ref:this.ref.hand, win:win.map(p => p.id), lose:lose.map(p => p.id), fallen:fallen.map(p => p.id)});
      yield* this.wait('verdict',lose.length ? 1.05 : .8);
      for (const p of cast) p.caught = false;
      // Beating the referee alone earns a heart, taken from whoever has the most.
      if (win.length === 1 && cast.length > 2 && !sudden) {
        const thief = win[0], rich = this.order(cast.filter(p => p !== thief && p.hearts > 0));
        const top = rich.filter(p => p.hearts === rich[0].hearts), on = top.length ? this.any(top) : null;
        if (on && thief.hearts < MOST && (on.hearts > 1 || !friendly)) {
          this.focus = thief.id;
          on.hearts--; thief.hearts++; thief.steals++;
          this.emit('steal',{id:thief.id, on:on.id, left:on.hearts, stake:1});
          if (!on.hearts) fallen.push(on);
          yield* this.wait('steal',1.3);
          this.focus = null;
        }
      }
      if (fallen.length) yield* this.fall(fallen,last);
    }
    // One player waits for the referee's hand and then shows the winning one.
    *tooLate(cheat, cast) {
      cheat.hand = against(this.ref.hand);
      this.focus = cheat.id;
      this.emit('late',{id:cheat.id});
      yield* this.wait('late',.7);
      cheat.late = false;
      const others = cast.filter(p => p !== cheat), told = others.length && this.random() < .68;
      if (told) {
        const by = this.any(others);
        cheat.caught = true;
        this.emit('tattle',{id:cheat.id, by:by.id});
        this.tattler = by.id;
        yield* this.wait('tattle',1.2);
        this.tattler = null;
      } else { cheat.saves++; this.emit('unseen',{id:cheat.id}); yield* this.wait('unseen',.75); }
      this.focus = null;
    }
    *twoHands(cast) {
      const two = keep => { const other = (keep+1+Math.floor(this.random()*2))%3; return this.random() < .5 ? [keep,other] : [other,keep]; };
      this.ref.pair = two(this.ref.hand);
      const seen = this.ref.pair;
      yield* this.chant(.42);
      for (const p of cast) {
        const a = this.draw(), b = (a+1+Math.floor(this.random()*2))%3;
        p.pair = [a,b];
        // Everybody weighs both hands against the referee's two, and may still get it wrong.
        const worth = h => seen.reduce((n,r) => n+versus(h,r),0), better = worth(a) === worth(b) ? this.any([a,b]) : worth(a) > worth(b) ? a : b;
        p.hand = this.random() < .58 ? better : better === a ? b : a;
      }
      this.emit('pairs',{ref:seen});
      yield* this.wait('pairs',1.45);
      this.emit('drop',{});
      yield* this.wait('drop',.55);
      this.emit('throw',{ref:this.ref.hand, two:true});
      yield* this.wait('throw',.7);
    }
    // Never more may leave than the places allow: then they fight it out among themselves.
    *fall(fallen, last) {
      const keep = last-(this.alive.length-fallen.length);
      let group = fallen;
      if (keep > 0) {
        this.emit('doom',{ids:fallen.map(p => p.id), keep});
        this.pace = Math.min(this.pace,.8);
      yield* this.wait('doom',1.05);
        const saved = yield* this.contest(fallen,keep,'live');
        for (const p of saved) p.hearts = 1;
        group = fallen.filter(p => !saved.includes(p));
      }
      if (!group.length) return;
      for (const p of group) p.result = -1;
      this.cast = [...new Set([...this.cast,...this.alive])];
      this.phase = 'ref'; this.duel = null;
      this.emit('out',{ids:group.map(p => p.id), left:this.alive.length-group.length});
      yield* this.wait('out',1);
      this.drop(group);
    }
    // Finds exactly k of the group with real hands. Two settle it face to face.
    *contest(group, k, prize) {
      let left = [...group], take = k;
      const chosen = [];
      for (let n=0; take > 0; n++) {
        if (left.length === take) { chosen.push(...left); break; }
        if (left.length === 2) {
          const won = yield* this.face(left[0],left[1],{prize, wins:1, heat:1});
          chosen.push(won); break;
        }
        this.fresh(left);
        this.pace = Math.max(.4,this.pace*(n ? .82 : 1));
        this.phase = 'ref'; this.kind = 'contest';
        this.emit('contest',{ids:left.map(p => p.id), take, prize, n});
        yield* this.wait('ready',.55);
        yield* this.chant(.4);
        this.ref.hand = this.draw();
        for (const p of left) p.hand = this.draw();
        this.emit('throw',{ref:this.ref.hand});
        yield* this.wait('throw',.5);
        // A win beats a draw beats a defeat; only the group on the border plays again.
        const tiers = [1,0,-1].map(r => left.filter(p => versus(p.hand,this.ref.hand) === r)), sure = [];
        let edge = [];
        for (const tier of tiers) {
          if (edge.length || sure.length === take) continue;
          if (sure.length+tier.length <= take) sure.push(...tier); else edge = tier;
        }
        for (const p of left) p.result = sure.includes(p) ? 1 : edge.includes(p) ? 0 : -1;
        if (edge.length === left.length) { this.emit('again',{count:left.length}); yield* this.wait('verdict',.6); continue; }
        this.emit('picked',{ids:sure.map(p => p.id), again:edge.map(p => p.id), take:take-sure.length, prize});
        yield* this.wait('verdict',.85);
        chosen.push(...sure); take -= sure.length; left = edge;
      }
      return chosen;
    }
    // The two who fell last meet; one of them returns.
    *revival() {
      this.revived = true;
      const pair = this.out.slice(-2);
      this.hurry(31-this.time,7,.55);
      this.emit('revival',{ids:pair.map(p => p.id)});
      this.fresh(pair); this.phase = 'duel'; this.kind = 'revival';
      this.duel = {a:pair[0], b:pair[1], target:1, prize:'back', ties:0, score:[0,0], n:0, heat:1, reveal:0};
      yield* this.wait('versus',1.5);
      const won = yield* this.face(pair[0],pair[1],{prize:'back', wins:1, heat:1, quick:true});
      this.out = this.out.filter(p => p !== won);
      won.alive = true; won.hearts = 1; won.outRound = 0; won.back = true;
      this.emit('back',{id:won.id, loser:pair.find(p => p !== won).id});
      yield* this.wait('back',1.25);
      this.duel = null;
    }

    // ------------------------------------------------------------ one against one
    // Most throws follow a habit or an attempt to read the other's.
    think(p, foe) {
      const seen = foe.thrown[0]+foe.thrown[1]+foe.thrown[2], r = this.random();
      if (seen > 1 && r < .4) {
        const most = Math.max(...foe.thrown), guess = this.any([0,1,2].filter(h => foe.thrown[h] === most));
        return {hand:against(guess), guess};
      }
      if (r < .66) return {hand:p.habit, guess:null};
      return {hand:this.draw(), guess:null};
    }
    *face(a, b, {prize, wins, heat, quick=false}) {
      this.phase = 'duel'; this.kind = prize === 'crown' ? 'final' : prize === 'back' ? 'revival' : 'contest';
      const d = this.duel = {a, b, target:wins, prize, ties:0, score:[0,0], n:0, heat, reveal:0};
      if (!quick && prize !== 'crown') { this.fresh([a,b]); this.emit('duel',{a:a.id, b:b.id, prize}); yield* this.wait('versus',.95); }
      while (true) {
        const point = Math.max(...d.score) === wins-1, all = d.score[0] === wins-1 && d.score[1] === wins-1;
        d.heat = prize !== 'crown' ? heat : all ? 3 : point ? 2 : 1;
        d.n++;
        this.fresh([a,b]);
        if (prize === 'crown') this.hurry(CLOCK-this.time,LONG*(2*wins-1-d.score[0]-d.score[1])+1.2,.4);
        const slow = d.heat > 2 ? .22 : d.heat > 1 ? .1 : 0;
        if (prize === 'crown' && !d.ties) {
          this.emit('set',{n:d.score[0]+d.score[1]+1, score:[...d.score], all, point, ids:[a.id,b.id]});
          yield* this.wait('glare',d.heat > 2 ? 1.5 : d.n > 1 ? .85 : .55);
        }
        const x = this.think(a,b), y = this.think(b,a);
        if ((d.ties > (prize === 'crown' ? 3 : 1) || d.ties && this.time > CLOCK) && x.hand === y.hand) y.hand = (y.hand+1+Math.floor(this.random()*2))%3;
        a.hand = x.hand; b.hand = y.hand;
        a.guess = x.guess; b.guess = y.guess;
        if (prize === 'crown' && (x.guess !== null || y.guess !== null)) this.emit('read',{ids:[a.id,b.id], guess:[x.guess,y.guess]});
        yield* this.chant(.4+slow+Math.min(.12,d.ties*.04),d.heat);
        // The fists meet, two fingers come out, then the rest: rock, scissors, paper in that order.
        d.reveal = 0;
        this.emit('clash',{heat:d.heat, ties:d.ties});
        yield* this.wait('clash',[0,.16,.42,.85][d.heat]);
        d.reveal = 1;
        const two = [a.hand !== ROCK,b.hand !== ROCK];
        if (two[0] || two[1]) { this.emit('fingers',{ids:[a,b].filter((p,i) => two[i]).map(p => p.id), heat:d.heat}); yield* this.wait('fingers',[0,.14,.42,.95][d.heat]); }
        d.reveal = 2;
        a.thrown[a.hand]++; b.thrown[b.hand]++;
        const r = versus(a.hand,b.hand);
        a.result = r; b.result = -r;
        if (!r) {
          d.ties++;
          this.emit('tie',{n:d.ties, hand:a.hand, heat:d.heat});
          yield* this.wait('tie',.8);
          continue;
        }
        const won = r > 0 ? a : b, lost = r > 0 ? b : a;
        d.score[r > 0 ? 0 : 1]++; d.ties = 0;
        const over = Math.max(...d.score) >= wins;
        this.emit('point',{id:won.id, loser:lost.id, hand:won.hand, beaten:lost.hand, score:[...d.score], over, prize, read:won.guess === lost.hand});
        if (prize !== 'crown') { yield* this.wait('point',1); return won; }
        if (over) return won;
        yield* this.wait('point',1.15);
      }
    }

    // ------------------------------------------------------------ the last seat
    // With several winners the most hearts are safe; the two with the least play for the last one.
    *seats() {
      const direct = this.winners-1;
      if (!direct) return;
      const list = this.order(this.alive), edge = list[direct-1].hearts;
      let safe = list.filter(p => p.hearts > edge);
      const tied = list.filter(p => p.hearts === edge), open = direct-safe.length;
      this.phase = 'ref'; this.fresh(list); this.kind = 'seats';
      this.hurry(33-this.time,tied.length > open ? 9 : 3,.42);
      this.emit('seats',{open:direct, tied:tied.length > open ? tied.length : 0, take:open});
      yield* this.wait('seats',1.5);
      if (tied.length === open) safe = [...safe,...tied];
      else safe = [...safe,...yield* this.contest(tied,open,'seat')];
      for (const p of safe) { p.seat = 1; p.seatRound = this.round+1; this.seated.push(p); }
      this.duel = null; this.phase = 'ref'; this.fresh(list);
      this.emit('seated',{ids:safe.map(p => p.id)});
      yield* this.wait('seated',1.3);
    }
    *final() {
      const [a,b] = this.players.filter(p => p.alive && !p.seat);
      this.round++; this.fresh([a,b]);
      this.phase = 'duel'; this.kind = 'final'; this.hurry(CLOCK-this.time,2+LONG*2.4,.5);
      const wins = this.players.length === 2 ? 3 : 2;
      this.duel = {a, b, target:wins, prize:'crown', ties:0, score:[0,0], n:0, heat:1, reveal:0};
      this.emit('final',{a:a.id, b:b.id, target:wins, seat:this.winners});
      yield* this.wait('versus',1.9);
      const won = yield* this.face(a,b,{prize:'crown', wins, heat:1}), lost = won === a ? b : a;
      won.seat = 1; won.seatRound = this.round;
      this.seated.push(won);
      this.pace = 1;
      yield* this.wait('point',.9);
      lost.alive = false; lost.outRound = this.round; lost.outAt = this.time; this.out.push(lost);
      this.champion = won;
      this.phase = 'win'; this.wonAt = this.time;
      this.emit('win',{id:won.id, loser:lost.id, ids:this.seated.map(p => p.id), score:[...this.duel.score]});
      yield* this.wait('win',2.4);
    }
    finish() {
      this.phase = 'done';
      let place = 1;
      for (const p of this.result) p.place = place++;
      this.emit('done');
    }
    // Seats in the order they were won, then those still in, then the latest to leave.
    get result() {
      return [...this.seated, ...this.order(this.alive), ...[...this.out].reverse()];
    }
  }
  return {Match, DT, versus, against, ROCK, PAPER, SCISSORS, CROWD, HEARTS, MOST};
})();
if (typeof module !== 'undefined') module.exports = Rps;
