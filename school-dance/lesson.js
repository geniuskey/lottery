// The lesson: who dances, who freezes in time and who moves first.
// It knows desks, not people: names, input order and the screen never get in here.
(function (root) {
  const DT = 1 / 60;
  const SEAT = 1.2; // finding the seats
  const LOOK = 0.365; // from the last stroke until her eyes meet the class
  const BACK = 0.435; // and back to the board
  const WIN = 2.5;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  class Lesson {
    constructor(count, goal, random) {
      this.random = random;
      this.count = count;
      this.goal = goal;
      this.finalists = goal + 1;
      const order = Array.from({ length: count }, (_, i) => i);
      for (let i = count - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      this.order = order;
      this.pupils = order.map((who, slot) => ({
        who, slot, state: 'sit', act: '', side: 1, w: 0, diff: 0, delay: 0, from: 0,
        cards: 0, spots: 0, timer: 0, blame: -1, saved: 0, cause: '', out: 0, rank: 0, round: 0, reason: ''
      }));
      this.alive = [...this.pupils];
      this.few = count <= 12;
      this.age = this.t = 0;
      this.phase = 'seat';
      this.slow = 1;
      this.round = 0;
      this.kind = '';
      this.quota = this.met = 0;
      this.gaze = -1;
      this.fake = 0;
      this.stop = null;
      this.fly = null;
      this.balls = [];
      this.duel = null;
      this.events = [];
      const need = count - this.finalists;
      const pool = ['patrol', 'fly', 'double'];
      if (this.few) pool.push('quiz');
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      this.plan = ['calm'];
      if (need > 2) this.plan.push('plain');
      this.plan.push(...pool.slice(0, need < 2 ? 1 : 2));
      if (need) this.plan.push('strict');
      // Left over for the last, merciless lesson, where they go one look at a time.
      this.spare = Math.min(2, need);
    }

    emit(type, data) { this.events.push({ type, ...data }); }
    pick(list) { return list[Math.floor(this.random() * list.length)]; }
    enter(phase) { this.phase = phase; this.t = 0; }

    step() {
      const r = this.random;
      this.age += DT;
      this.t += DT;
      const t = this.t;
      if (this.phase === 'seat') {
        if (t >= SEAT) this.startRound();
      } else if (this.phase === 'write') this.write();
      else if (this.phase === 'turn') {
        this.freeze();
        if (t >= LOOK) this.startStare();
      } else if (this.phase === 'stare') this.stare();
      else if (this.phase === 'settle') {
        this.sentence();
        if (t >= (this.kind === 'strict' && this.again ? 0.3 : this.few ? 0.4 : 0.65) && !this.pending()) this.turnBack();
      } else if (this.phase === 'back') {
        if (t >= (this.again ? (this.kind === 'strict' ? 0.5 : 0.62) : BACK)) {
          if (this.again) {
            // She was not finished: round again before anyone sits straight.
            this.again = false;
            this.second = true;
            if (this.kind === 'strict') this.allow();
            this.look();
          } else if (this.alive.length > this.finalists || this.plan.length) this.startRound();
          else this.call();
        }
      } else if (this.phase === 'duel') this.fight();
      else if (this.phase === 'win' && t >= WIN) {
        this.enter('done');
        this.emit('done');
      }
      // Failsafe: no lesson may run for ever.
      if (this.age > 90 && !['win', 'done'].includes(this.phase)) {
        while (this.alive.length > this.goal) this.dismiss(this.alive[Math.floor(r() * this.alive.length)], '시간 초과');
        this.crown();
      }
    }

    // ------------------------------------------------------------- the class
    startRound() {
      const r = this.random;
      this.round++;
      this.kind = this.plan.shift() || 'strict';
      this.again = this.kind === 'double';
      this.second = false;
      // Fewest strikes that still have to fall, shared by the turns that are left.
      const over = Math.max(0, this.alive.length - this.finalists - this.spare);
      const strikes = this.alive.map((p) => 2 - p.cards).sort((a, b) => a - b).slice(0, over).reduce((a, b) => a + b, 0);
      this.quota = this.kind === 'calm' ? 0 : this.kind === 'strict' ? 0
        : Math.max(1, Math.round((strikes * 1.5) / Math.max(1, this.plan.length)));
      this.leave = Math.ceil(over / Math.max(1, this.plan.length - 1));
      this.allow();
      let a = 1 + Math.floor(r() * 20), b = 1 + Math.floor(r() * 20);
      const plus = r() < 0.5;
      if (!plus && a < b) [a, b] = [b, a];
      this.problem = [String(a), plus ? '+' : '−', String(b), '=', this.kind === 'quiz' ? '?' : String(plus ? a + b : a - b)];
      this.answer = plus ? a + b : a - b;
      this.written = 0;
      this.length = this.kind === 'calm' ? 1.6 : 1 + r() * 0.5;
      this.fakes = [];
      if (this.kind === 'plain' || r() < 0.2) this.fakes.push(0.7 + r() * 0.4);
      if (this.kind === 'plain' && r() < 0.2) this.fakes.push(this.fakes[0] + 0.95 + r() * 0.3);
      this.length += this.fakes.length * 0.6;
      this.fake = 0;
      this.mischief();
      this.enter('write');
      this.emit('round', { n: this.round, kind: this.kind, left: this.alive.length });
    }

    // How much one look may cost. A small class loses one pupil at a time.
    allow() {
      this.met = this.gone = 0;
      if (this.kind === 'strict') this.quota = this.leave = Math.max(1, this.alive.length - this.finalists - this.spare + 1);
      // Two at once only if the last lesson starts late with too many of them.
      if (this.alive.length <= 6) this.leave = this.kind === 'strict' && !this.second && this.alive.length - this.finalists > 2 && this.age > 23.5 ? 2 : 1;
      if (this.kind === 'strict') this.quota = this.leave;
    }
    // Whether another strike would send this one out although the look is used up.
    spared(p) {
      if (!p.cards && this.kind !== 'strict') return false;
      const pending = this.alive.filter((q) => q !== p && q.state === 'busted' && (q.cards || this.kind === 'strict')).length;
      return this.gone + pending >= this.leave || this.alive.length - pending <= this.finalists;
    }

    mischief(quick) {
      const r = this.random;
      const free = new Set(this.alive);
      for (const p of this.alive) {
        p.state = 'sit';
        p.w = 0;
        p.saved = 0;
        p.from = quick ? 0.04 + r() * 0.12 : 0.1 + r() * 0.4;
        if (!free.has(p)) continue;
        const roll = this.kind === 'calm' ? 0 : r();
        p.act = 'dance';
        if (roll > 0.86) p.act = 'sleep';
        else if (roll > 0.68) {
          const mate = this.alive.find((q) => q !== p && free.has(q) && q.slot > p.slot);
          if (mate && mate.slot === p.slot + 1) {
            p.act = mate.act = 'chat';
            p.side = 1;
            mate.side = -1;
            free.delete(mate);
          }
        }
        free.delete(p);
      }
    }

    write() {
      const t = this.t;
      for (const p of this.alive) if (p.state === 'sit' && t >= p.from) p.state = 'act';
      const strokes = Math.min(5, Math.floor((t / this.length) * 5.4));
      if (strokes > this.written && !this.fake) {
        this.written = strokes;
        this.emit('write', { text: this.problem.slice(0, strokes).join(' '), last: strokes === 5 });
      }
      if (this.fake > 0 && (this.fake -= DT) <= 0) {
        this.fake = 0;
        for (const p of this.alive) if (p.state === 'startle') p.state = 'act';
        this.emit('fooled');
      }
      if (this.fakes.length && t >= this.fakes[0]) {
        this.fakes.shift();
        this.fake = 0.55;
        for (const p of this.alive) if (p.act !== 'sleep' && p.state === 'act') p.state = 'startle';
        this.emit('fake');
      }
      if (t >= this.length && !this.fake) this.look();
    }

    look() {
      const r = this.random;
      this.enter('turn');
      this.gaze = -1;
      for (const p of this.alive) {
        if (p.state === 'sit') p.state = 'act';
        p.delay = 0.07 + r() * 0.33 + (this.second ? 0.07 : 0) + (p.act === 'sleep' ? 0.05 : 0);
        p.diff = p.act === 'dance' ? r() : 0.25 + r() * 0.4;
      }
      this.emit('turn', { again: this.second });
    }

    freeze() {
      for (const p of this.alive)
        if ((p.state === 'act' || p.state === 'startle') && this.t + (this.phase === 'turn' ? 0 : LOOK) >= p.delay) {
          p.state = 'hold';
          p.cause = p.act;
          // Whoever is still moving when her eyes arrive has nearly given himself away.
          p.w = p.delay > LOOK ? 0.66 + this.random() * 0.3 : (p.delay / LOOK) * 0.42;
        }
    }

    pending() { return this.alive.some((p) => p.state === 'busted'); }
    held() { return this.alive.filter((p) => p.state === 'hold'); }

    startStare() {
      const r = this.random;
      this.enter('stare');
      this.gazeFor = 0;
      this.nextBall = this.kind === 'calm' ? 99 : 0.45 + r() * 0.5;
      this.emit('stare', { kind: this.kind, first: this.again });
      if (this.kind === 'patrol') {
        const list = [...this.alive], stops = [];
        for (let i = 0; i < Math.min(this.few ? 2 : 3, this.alive.length); i++)
          stops.push(list.splice(Math.floor(r() * list.length), 1)[0].slot);
        this.stop = { list: stops, i: -1, stage: 'walk', t: 99, from: -1, at: -1, cheeky: -1 };
        this.nextBall = 99;
      } else if (this.kind === 'fly') {
        this.fly = { at: -1, from: -1, u: 1, t: 0, stay: 0, visits: 0 };
      } else if (this.kind === 'quiz') {
        for (const p of this.alive) { p.state = 'sit'; p.w = 0; }
        this.quiz = { asks: Math.min(2, this.quota), stage: 'spin', t: 0, hop: 0, gap: 0.07, done: 0 };
      }
    }

    stare() {
      const r = this.random, t = this.t;
      if (this.kind === 'quiz') return this.ask();
      this.freeze();
      this.sentence();
      this.roam();
      this.throwing();
      const first = this.kind === 'double' && !this.second;
      const goal = first ? 0 : this.quota;
      let ramp = this.kind === 'calm' ? 0.16 : first ? 0.12 : 0.3 + 0.1 * t;
      const late = this.kind === 'patrol' ? 3.6 : this.kind === 'fly' ? 2.6 : this.second && this.kind === 'strict' ? 0.6 : 1.1;
      if (t > late) ramp += (t - late) * 1.8;
      // Crowds have to fall by the dozen, so everyone shakes a little harder.
      if (!this.few && goal) ramp += 0.12 + (0.5 * goal) / this.alive.length;
      for (const p of this.held()) {
        // A card in the hand makes the knees weaker.
        const nerves = this.few && p.cards && goal && this.kind !== 'strict' ? 2.5 : 1;
        p.w += (ramp * nerves * (0.35 + 0.9 * p.diff) + (r() - 0.5) * 2.6 * (goal ? 1 : 0.5)) * DT * 1;
        if (this.gaze === p.slot) p.w += (this.kind === 'patrol' ? 0.78 : goal ? 0.32 : 0.2) * DT;
        if (this.fly?.at === p.slot && this.fly.u >= 1) { p.w += 0.72 * DT; p.cause = 'fly'; }
        p.w = Math.max(0, p.w);
        if (p.w > 0.84 && !p.saved && (r() < 0.42 || !goal)) this.save(p);
        if (p.w >= 1) this.bust(p, goal);
      }
      // While somebody still has to go, she keeps staring at those with a card a little longer.
      const over = this.few && goal > 0 && this.leave > 0 && this.kind !== 'strict' && this.alive.some((p) => p.cards) && this.alive.length > this.finalists + this.spare;
      // Nobody left who could still be punished: the look has done its work.
      const nobody = goal > 0 && t > late && this.held().every((p) => this.spared(p));
      const sent = over && this.gone >= this.leave;
      const enough = nobody || sent || (this.met >= goal && (!over || t > late + 1.9)) || this.alive.length <= this.finalists && goal > 1 && this.met > 0;
      const shown = this.kind === 'patrol' ? this.stop.i >= this.stop.list.length : this.kind === 'fly' ? this.fly.visits > 1 : true;
      if (!this.pending() && ((enough && shown && t > (first ? 0.7 : this.second ? 0.8 : 1.15)) || !this.held().length && t > 0.5 || t > 14)) {
        this.fly = null;
        this.stop = null;
        this.gaze = -1;
        this.enter('settle');
        if (this.kind === 'strict') this.again = this.alive.length > this.finalists;
        if (first) this.turnBack();
        else this.emit('settle', { met: this.met });
      }
    }

    save(p) {
      p.saved = 1;
      p.w = 0.36 + this.random() * 0.2;
      this.emit('save', { i: p.slot, cause: p.cause });
    }

    bust(p, goal) {
      const pending = this.alive.filter((q) => q.state === 'busted').length;
      const owed = this.few && p.cards && this.gone < this.leave && this.alive.length > this.finalists + this.spare;
      if (this.met + pending >= goal && !owed || this.spared(p)) {
        p.w = 0.7;
        if (!p.saved) this.save(p);
        return;
      }
      p.state = 'busted';
      p.timer = this.few ? 0.45 : 0.4;
      p.spots++;
      p.blame = -1;
      this.gaze = p.slot;
      this.gazeFor = 0.7;
      this.emit('twitch', { i: p.slot, cause: p.cause });
      if (this.few && this.alive.length > 2 && this.random() < 0.34) {
        const others = this.held();
        if (others.length) {
          const near = this.pick(others);
          p.blame = near.slot;
          p.timer = 0.9;
          this.emit('blame', { i: p.slot, on: near.slot });
        }
      }
    }

    sentence() {
      for (const p of [...this.alive]) {
        if (p.state !== 'busted' || (p.timer -= DT) > 0) continue;
        const q = p.blame >= 0 ? this.pupils[p.blame] : null;
        p.state = 'sit';
        p.w = 0;
        if (q && q.state === 'hold' && (q.cards > 0 || this.kind === 'strict') <= (p.cards > 0 || this.kind === 'strict') && this.random() < 0.3 + 0.45 * q.w) {
          this.emit('framed', { i: q.slot, by: p.slot });
          q.state = 'sit';
          q.w = 0;
          q.cause = 'framed';
          this.strike(q);
        } else {
          if (q) this.emit('backfire', { i: p.slot, on: q.slot });
          this.strike(p);
        }
      }
    }

    strike(p) {
      this.met++;
      if ((p.cards || this.kind === 'strict') && this.alive.length > this.finalists) {
        this.dismiss(p, { dance: '춤추다 걸림', chat: '떠들다 걸림', sleep: '졸다 걸림', fly: '파리 쫓다 걸림', framed: '누명 쓰고 퇴장', quiz: '오답!' }[p.cause] || '움직이다 걸림');
      } else if (p.cards) this.emit('mercy', { i: p.slot });
      else {
        p.cards = 1;
        this.emit('card', { i: p.slot, cause: p.cause });
      }
    }

    dismiss(p, reason) {
      this.gone++;
      p.cards = 2;
      p.state = 'out';
      p.out = this.age;
      p.round = this.round;
      p.reason = reason;
      p.rank = this.alive.length;
      this.alive = this.alive.filter((q) => q !== p);
      this.emit('out', { i: p.slot, reason, cause: p.cause, left: this.alive.length });
    }

    turnBack() {
      for (const p of this.alive) if (p.state === 'hold') { p.state = 'sit'; p.w = 0; }
      this.balls = [];
      this.gaze = -1;
      if (this.again) this.mischief(true), this.alive.forEach((p) => (p.state = 'act'));
      this.enter('back');
      this.emit('back', { again: this.again });
    }

    // Where she looks, walks and what lands on whom.
    roam() {
      const r = this.random;
      if (this.kind === 'patrol') {
        const s = this.stop;
        s.t += DT;
        if (s.stage === 'walk' && s.t >= 0.62) {
          if (s.i >= 0 && s.i < s.list.length) {
            s.stage = 'inspect';
            s.t = 0;
            s.at = s.list[s.i];
            this.gaze = s.at;
            this.emit('inspect', { i: s.at });
            // Behind her back somebody cannot resist.
            const bold = this.held().filter((p) => p.slot !== s.at);
            s.cheeky = -1;
            if (bold.length && r() < 0.55) {
              const p = this.pick(bold);
              p.state = 'act';
              p.act = p.cause = 'dance';
              p.delay = 0;
              p.from = -1;
              s.cheeky = p.slot;
              this.emit('cheeky', { i: p.slot });
            }
          } else this.nextStop();
        } else if (s.stage === 'inspect' && s.t >= 1.05) {
          const p = s.cheeky >= 0 && this.pupils[s.cheeky];
          if (p && p.state === 'dare') {
            p.state = 'hold';
            p.w = 0.5 + r() * 0.42;
            p.diff = 0.6;
            this.gaze = p.slot;
            s.stage = 'spin';
            s.t = 0;
            this.emit('spin', { i: p.slot });
          } else this.nextStop();
        } else if (s.stage === 'spin' && s.t >= 0.65) this.nextStop();
        // A daring dancer is not one of those who are late to freeze.
        if (s.cheeky >= 0 && this.pupils[s.cheeky].state === 'act') this.pupils[s.cheeky].state = 'dare';
        return;
      }
      if (this.fly) {
        const f = this.fly;
        f.t += DT;
        if (f.u < 1) {
          f.u = Math.min(1, f.u + DT / 0.42);
          if (f.u >= 1) { f.t = 0; f.stay = 0.75 + r() * 0.45; f.visits++; this.emit('land', { i: f.at }); }
        } else if (f.at < 0 || f.t >= f.stay || this.pupils[f.at].state !== 'hold') {
          const next = this.held().filter((p) => p.slot !== f.at);
          if (next.length) {
            const on = this.pick(next), was = f.at >= 0 && this.pupils[f.at];
            const blown = was && was.state === 'hold' && r() < 0.6;
            if (blown) { was.w = Math.max(0, was.w - 0.15); this.emit('puff', { i: f.at, on: on.slot }); }
            else this.emit('hop', { i: f.at, on: on.slot });
            f.from = f.at;
            f.at = on.slot;
            f.u = 0;
          } else f.t = 0;
        }
        this.gaze = f.at;
        return;
      }
      if ((this.gazeFor -= DT) <= 0 && this.t > 0.2) {
        const list = this.held().filter((p) => p.slot !== this.gaze);
        if (!list.length) return;
        // A shaking pupil draws her eye.
        const total = list.reduce((sum, p) => sum + 0.3 + p.w, 0);
        let roll = r() * total;
        const p = list.find((q) => (roll -= 0.3 + q.w) <= 0) || list[0];
        this.gaze = p.slot;
        this.gazeFor = 0.6 + r() * 0.5;
        this.emit('gaze', { i: p.slot });
      }
    }

    nextStop() {
      const s = this.stop;
      s.stage = 'walk';
      s.t = s.i < 0 ? 0 : 0;
      s.from = s.at;
      s.i++;
      s.at = s.i < s.list.length ? s.list[s.i] : -1;
      if (s.at >= 0 && this.pupils[s.at].state === 'out') s.at = this.pick(this.alive).slot, (s.list[s.i] = s.at);
      this.gaze = -1;
      this.emit('walk', { to: s.at });
    }

    throwing() {
      const r = this.random;
      for (const b of this.balls) {
        b.u += DT / 0.5;
        if (b.u < 1 || b.hit) continue;
        b.hit = true;
        const q = this.pupils[b.on];
        if (q.state === 'hold') {
          if (r() < 0.8) {
            q.w += 0.24 + r() * 0.22;
            if (q.w >= 1) q.saved ||= r() < 0.3 ? 0 : 1;
            this.emit('hit', { i: q.slot, by: b.i });
          } else this.emit('missed', { i: q.slot, by: b.i });
        }
      }
      this.balls = this.balls.filter((b) => b.u < 1.2);
      if ((this.nextBall -= DT) > 0 || this.fly) return;
      this.nextBall = this.few ? 0.8 + r() * 0.7 : 0.3 + r() * 0.3;
      const from = this.held().filter((p) => p.w < 0.6 && p.slot !== this.gaze);
      if (!from.length) return;
      const p = this.pick(from);
      const to = this.held().filter((q) => q !== p);
      if (!to.length) return;
      // Everyone wants the spotless one in trouble.
      const clean = to.filter((q) => !q.cards && !q.spots);
      const q = this.pick(clean.length && r() < 0.6 ? clean : to);
      p.w = Math.min(0.8, p.w + 0.1);
      this.balls.push({ i: p.slot, on: q.slot, u: 0, hit: false });
      this.emit('throw', { i: p.slot, on: q.slot });
    }

    // A finger goes round the class. A good answer even wipes a card.
    ask() {
      const q = this.quiz, r = this.random;
      q.t += DT;
      if (q.stage === 'spin') {
        if ((q.hop -= DT) > 0) return;
        q.hop = q.gap;
        q.gap *= 1.25;
        const others = this.alive.filter((p) => p.slot !== this.gaze), marked = others.filter((p) => p.cards);
        // She likes to end on somebody who has something to lose.
        this.gaze = this.pick(q.gap > 0.3 && marked.length && r() < 0.75 ? marked : others).slot;
        this.emit('point', { i: this.gaze });
        if (q.gap > 0.3) { q.stage = 'asked'; q.t = 0; this.pupils[this.gaze].state = 'asked'; this.emit('asked', { i: this.gaze, problem: this.problem.slice(0, 4).join(' ') }); }
      } else if (q.stage === 'asked' && q.t >= 1.05) {
        const p = this.pupils[this.gaze];
        q.stage = 'told';
        q.t = 0;
        q.done++;
        if (r() < 0.36) {
          p.state = 'sit';
          this.emit('right', { i: p.slot, answer: this.answer, wiped: p.cards > 0 });
          p.cards = 0;
        } else {
          p.cause = 'quiz';
          p.state = 'sit';
          this.emit('wrong', { i: p.slot, answer: this.answer + this.pick([-10, -2, -1, 1, 3, 10]) });
          this.strike(p);
        }
      } else if (q.stage === 'told' && q.t >= 0.9) {
        if (q.done < q.asks && this.alive.length > this.finalists && this.gone < this.leave) { q.stage = 'spin'; q.t = 0; q.gap = 0.1; q.hop = 0; }
        else { this.gaze = -1; this.enter('settle'); this.t = 0.5; }
      }
    }

    // ------------------------------------------------------------- the finale
    call() {
      const r = this.random;
      // With several winners the two most suspicious ones have to step forward.
      const pool = [...this.alive], two = [];
      while (two.length < 2) {
        const total = pool.reduce((sum, p) => sum + 1 + 1.5 * p.cards, 0);
        let roll = r() * total, i = pool.findIndex((p) => (roll -= 1 + 1.5 * p.cards) <= 0);
        two.push(pool.splice(Math.max(0, i), 1)[0]);
      }
      for (const p of pool) p.state = 'safe';
      two.sort((a, b) => a.slot - b.slot);
      for (const p of two) { p.state = 'sit'; p.w = 0; p.saved = 0; p.start = p.cards * 0.1; }
      this.round++;
      this.kind = 'final';
      this.pair = two;
      this.duel = { stage: 'call', t: 0, face: 0, until: 1.8, beat: 0, feint: false, fly: -1, flew: 0 };
      this.enter('duel');
      this.emit('call', { i: two[0].slot, on: two[1].slot, safe: pool.map((p) => p.slot) });
    }

    duelStage(stage, until) { Object.assign(this.duel, { stage, t: 0, until }); }

    fight() {
      const d = this.duel, r = this.random, [a, b] = this.pair;
      d.t += DT;
      const over = d.t >= d.until;
      if (d.stage === 'call') {
        if (!over) return;
        this.duelStage('groove', 1.7 + r() * 0.7);
        d.fake = 0.6 + r() * 0.35;
        a.state = b.state = 'act';
        a.act = b.act = 'dance';
        this.emit('groove');
      } else if (d.stage === 'groove' || d.stage === 'loose') {
        if (d.fake && d.t >= d.fake) { d.fake = 0; d.scare = 0.55; a.state = b.state = 'startle'; this.emit('fake', { final: true }); }
        if (d.scare > 0 && (d.scare -= DT) <= 0) { a.state = b.state = 'act'; this.emit('fooled'); }
        if (!over || d.scare > 0) return;
        const again = d.stage === 'loose';
        this.duelStage('turn', LOOK);
        for (const p of this.pair) p.delay = 0.08 + r() * (again ? 0.28 : 0.24);
        this.emit('turn', { final: true, again });
      } else if (d.stage === 'turn') {
        for (const p of this.pair) if (p.state !== 'hold' && d.t >= p.delay) {
          p.state = 'hold';
          p.diff = 0.5 + r() * 0.5;
          p.w = 0.12 + (p.delay / LOOK) * 0.4 + (p.start || 0);
        }
        if (!over) return;
        for (const p of this.pair) p.state = 'hold';
        // The first long stare ends with a feint, the second one with the end.
        d.last = d.feint;
        this.duelStage('stare', d.last ? 2.7 + r() * 0.5 : 2.1 + r() * 0.4);
        d.face = 0;
        d.beat = 0.25;
        this.emit('stare', { kind: 'final', last: d.last });
      } else if (d.stage === 'stare') this.press(over);
      else if (d.stage === 'edge') {
        for (const p of this.pair) p.w = clamp(p.w + (r() - 0.5) * 0.05, 0.8, 0.95);
        if (!d.lurch && d.t > d.first) {
          d.lurch = 1;
          d.near = this.pick(this.pair);
          d.near.saved = 1;
          this.emit('lurch', { i: d.near.slot });
        }
        if (d.lurch && d.t - d.first < 0.32) d.near.w = 0.98;
        if (!over) return;
        // Both are at their limit; the calmer one has a small edge, no more.
        const odds = clamp(0.5 + (d.wa - d.wb) * 0.35 + (d.near === a ? -0.04 : 0.04), 0.36, 0.64);
        const loser = r() < odds ? a : b;
        d.loser = loser;
        loser.state = 'moved';
        loser.w = 1;
        d.how = this.pick(['sneeze', 'laugh', 'slip']);
        this.duelStage('moved', 0.62);
        this.slow = 0.4;
        this.emit('moved', { i: loser.slot, how: d.how, on: this.pair.find((p) => p !== loser).slot });
      } else if (d.stage === 'moved') {
        if (d.t > 0.4) this.slow = 1;
        if (!over) return;
        this.duelStage('verdict', 0.95);
        d.face = d.loser === a ? -1 : 1;
        this.dismiss(d.loser, '마지막에 먼저 움직임');
        this.emit('verdict', { i: d.loser.slot });
      } else if (d.stage === 'verdict' && over) this.crown();
    }

    press(over) {
      const d = this.duel, r = this.random, [a, b] = this.pair;
      if ((d.beat -= DT) <= 0) {
        d.beat = 0.85 + r() * 0.3;
        d.face = d.face === 0 ? (r() < 0.5 ? -1 : 1) : r() < 0.8 ? -d.face : d.face;
        const seen = d.face < 0 ? a : b, other = seen === a ? b : a;
        this.gaze = seen.slot;
        this.emit('lean', { i: seen.slot });
        const roll = r();
        if (d.fly >= 0) {
          // The fly changes noses by force.
          const from = this.pupils[d.fly], to = from === a ? b : a;
          from.w = Math.max(0.1, from.w - 0.18);
          d.fly = to.slot;
          this.emit('puff', { i: from.slot, on: to.slot, final: true });
          if (++d.flew > 2) { d.fly = -1; this.emit('hop', { i: to.slot, on: -1, final: true }); }
        } else if (roll < 0.34 && !d.flew) {
          d.fly = seen.slot;
          this.emit('land', { i: seen.slot, final: true });
        } else if (roll < 0.78) d.tease = { by: other, on: seen, t: 0.3 };
      }
      if (d.tease && (d.tease.t -= DT) <= 0) {
        const { by, on } = d.tease;
        d.tease = null;
        by.teasing = 0.7;
        on.w += 0.14 + r() * 0.16;
        this.emit('tease', { i: by.slot, on: on.slot });
      }
      for (const p of this.pair) {
        if (p.teasing > 0) p.teasing -= DT;
        p.w = Math.max(0.08, p.w + (0.07 + (this.gaze === p.slot ? 0.2 : 0) + (d.fly === p.slot ? 0.24 : 0) + (r() - 0.5) * 2) * DT);
        if (p.w > 0.9) {
          p.w = 0.42 + r() * 0.2;
          p.saved = 1;
          this.emit('save', { i: p.slot, final: true });
        }
      }
      if (!over) return;
      a.teasing = b.teasing = 0;
      d.tease = null;
      this.gaze = -1;
      d.face = 0;
      if (!d.last) {
        // She turns away, both breathe out, and that is exactly what she waited for.
        d.feint = true;
        this.duelStage('loose', 0.75 + r() * 0.35);
        d.fake = 0;
        d.fly = -1;
        a.start = a.w * 0.2;
        b.start = b.w * 0.2;
        a.state = b.state = 'act';
        this.emit('away');
        return;
      }
      if (d.fly >= 0) { this.emit('hop', { i: d.fly, on: -1, final: true }); d.fly = -1; }
      d.wa = a.w;
      d.wb = b.w;
      a.w = 0.8 + a.w * 0.12;
      b.w = 0.8 + b.w * 0.12;
      this.slow = 0.42;
      d.first = 0.45 + r() * 0.25;
      d.lurch = 0;
      this.duelStage('edge', d.first + 0.55 + r() * 0.35);
      this.emit('edge');
    }

    crown() {
      this.slow = 1;
      this.gaze = -1;
      for (const p of this.alive) { p.state = 'win'; p.rank = 1; p.w = 0; }
      this.enter('win');
      this.emit('win', { left: this.alive.map((p) => p.slot) });
    }
  }

  const api = { Lesson, DT, SEAT, LOOK, BACK, WIN };
  if (typeof module === 'object') module.exports = api;
  else root.School = api;
})(typeof window === 'object' ? window : globalThis);
