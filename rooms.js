'use strict';

// The same referee runs on the WebSocket server or in the private room owner's
// browser on static hosts. Clients submit intentions, never hands or scores.
const Rooms = ((cards, classic, classicRules) => {
  const turnTime = 30000;
  const passTime = 550;
  const stakes = Object.freeze([50, 100, 200, 500]);
  const reactions = ['👏', '😎', '😂', '😮', '🔥', '❤️'];
  const validCode = (code) => typeof code === 'string' && /^[A-Z2-9]{6}$/.test(code);
  const capacity = (id) => classicRules.has(id) ? classic.capacity(id) : (id === 'tienlen' ? 4 : 10);
  const validMode = (mode) => mode === 'count' || mode === 'round';
  function code() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return [...crypto.getRandomValues(new Uint8Array(6))].map((x) => alphabet[x % 32]).join('');
  }
  function validGame(id) {
    return classicRules.has(id) || cards.isBetting(id) || ['tienlen', 'poker', 'xidach'].includes(id);
  }
  // Only these fields may appear in the public lobby.
  function listing(code, info) {
    if (!info || !validCode(code)) return null;
    const { id, stake, count } = info;
    if (!validGame(id) || !stakes.includes(stake) ||
        !Number.isInteger(count) || count < 1 || count >= capacity(id)) return null;
    return { code, id, stake, count };
  }
  // In direct rooms the owner is another browser. Only accept the shapes and
  // bounded values used by the public table before passing them to the UI.
  function validState({ id, code, me, members, game: g, revision, round, mode, stake = 100, presenceOnly }) {
    if (presenceOnly !== undefined && typeof presenceOnly !== 'boolean') return false;
    if (!stakes.includes(stake)) return false;
    if (!validGame(id) || !validCode(code) || !Number.isInteger(revision) || !Number.isInteger(round))
      return false;
    if (
      !Array.isArray(members) ||
      members.length > capacity(id) ||
      !members.every(
        (m) =>
          m &&
          typeof m.name === 'string' &&
          m.name.length <= 18 &&
          [0, 1, 2, 3].includes(m.avatar) &&
          Number.isSafeInteger(m.score) &&
          Number.isSafeInteger(m.wins) &&
          (m.awayUntil === undefined || (Number.isSafeInteger(m.awayUntil) && m.awayUntil > 0)) &&
          (m.played === undefined || (Number.isSafeInteger(m.played) && m.played >= m.wins)) &&
          (m.lastDelta == null || Number.isSafeInteger(m.lastDelta))
      )
    )
      return false;
    const seat = (i) => Number.isInteger(i) && i >= 0 && i < members.length;
    if (!seat(me) || (id === 'tienlen' && !validMode(mode))) return false;
    if (!g) return true;
    const card = (n) => Number.isInteger(n) && n >= 0 && n < 52;
    const list = (v, max, check) => Array.isArray(v) && v.length <= max && v.every(check);
    const perSeat = (v, check) => list(v, members.length, check) && v.length === members.length;
    if (g.id !== id || g.stake !== stake || members.length < 2) return false;
    if (
      g.turn === -1 ? !Number.isInteger(g.delta) || !perSeat(g.deltas, Number.isSafeInteger) : !seat(g.turn)
    )
      return false;
    if (classicRules.has(id)) return classic.valid(g,members.length);
    if (cards.isBetting(id)) {
      if (id === 'bass' && g.guess != null && (g.turn !== -1 || !cards.bass.validGuess(g.guess)))
        return false;
      return (
        perSeat(g.bets, (bet) => bet === null || cards.BettingGame.validBet(id, bet)) &&
        perSeat(g.locked, (x) => typeof x === 'boolean') &&
        ((g.turn === 0 && g.dice === undefined) || (g.turn === -1 && cards.validResult(id, g.dice)))
      );
    }
    if (
      !Array.isArray(g.hands) ||
      g.hands.length !== members.length ||
      !g.hands.every((hand, i) => list(hand, 13, (c) => card(c) || (i > 0 && c === null)))
    )
      return false;
    if (id === 'poker') {
      const n = members.length;
      const bets = (v) => perSeat(v, x => Number.isInteger(x) && x >= 0 && x <= g.stack);
      function publicLog() {
        if (g.log === undefined) return true; // A room opened before the journal update.
        const paid = Array(n).fill(0), bets = Array(n).fill(0), folded = Array(n).fill(false);
        // One stack covers at most 20 minimum raises, plus checks on each street.
        if (!Array.isArray(g.log) || g.log.length < 2 || g.log.length > n * 32) return false;
        const small = n === 2 ? g.button : (g.button + 1) % n;
        let round = 0;
        for (const [k, row] of g.log.entries()) {
          if (!row || !seat(row.seat) || !Number.isInteger(row.round) ||
              row.round < round || row.round > g.round || !Number.isInteger(row.amount)) return false;
          const {seat:i, action, amount} = row;
          if (k < 2) {
            if (row.round || i !== (small + k) % n || amount !== (k ? stake : stake / 2) ||
                action !== (k ? 'big' : 'small')) return false;
          } else if (folded[i] || (!['fold', 'check'].includes(action) ?
            !['call', 'raise', 'bet'].includes(action) || amount <= 0 : amount !== 0)) return false;
          folded[i] = action === 'fold';
          round = row.round;
          paid[i] += amount;
          if (round === g.round) bets[i] += amount;
        }
        return paid.every((amount,i) => amount === g.paid[i] && bets[i] === g.bets[i] && folded[i] === g.out[i]);
      }
      return (
        g.stack === stake * 20 &&
        seat(g.button) &&
        [0, 1, 2, 3].includes(g.round) &&
        Number.isInteger(g.minRaise) &&
        bets(g.bets) &&
        bets(g.paid) &&
        list(g.board, 5, card) &&
        perSeat(g.out, (x) => typeof x === 'boolean') &&
        g.hands.every((h,i) => h.length === 2 && (i === 0 ||
          (g.turn === -1 && !g.out[i] && g.folded === undefined) ? h.every(card) : h.every(c => c === null))) &&
        publicLog() &&
        (g.turn !== -1 || (list(g.winners, members.length, seat) && g.winners.length > 0)) &&
        perSeat(g.last, (s) => typeof s === 'string' && s.length < 32)
      );
    }
    if (id === 'tienlen') {
      const done=g.turn===-1, exists=!!g.white;
      if (!done && g.hands.slice(1).some(h => h.some(c => c !== null))) return false;
      const balanced=v=>perSeat(v,Number.isSafeInteger)&&v.reduce((a,b)=>a+b,0)===0;
      const event=c=>c&&seat(c.from)&&seat(c.to)&&c.from!==c.to&&Number.isSafeInteger(c.amount)&&c.amount>0&&c.amount<=stake*3;
      const ledger=(d,events)=>d.every((n,i)=>n===events.reduce((v,c)=>v+(c.to===i?c.amount:c.from===i?-c.amount:0),0));
      if(!(g.mode===mode&&list(g.passed,4,seat)&&balanced(g.chopDeltas)&&balanced(g.rotDeltas)&&balanced(g.whiteDeltas)&&
        list(g.chops,52,c=>event(c)&&['Heo đen','Heo đỏ','Đôi heo','Ba đôi thông','Tứ quý','Bốn đôi thông'].includes(c.label))&&
        list(g.rots,52,c=>event(c)&&c.to===g.owner&&cards.penaltyLabels.includes(c.label)&&list(c.cards,8,card)&&
          c.cards.length>0&&new Set(c.cards).size===c.cards.length&&cards.tienRot(c.cards,stake).some(x=>x.label===c.label&&x.amount===c.amount&&x.cards.length===c.cards.length))&&
        ledger(g.chopDeltas,g.chops)&&ledger(g.rotDeltas,g.rots)&&
        (!g.table||(seat(g.owner)&&list(g.table.cards,13,card)&&typeof g.table.name==='string'))))return false;
      // Legacy hosts send the same ledgers without a per-turn journal.
      if (g.turns !== undefined) {
        const review=cards.TienLen.review(g.turns,members.length,stake);
        if (!review || review.chops !== g.chops.length ||
            review.passed.size !== g.passed.length || !g.passed.every(i=>review.passed.has(i)) ||
            g.hands.some((h,i)=>h.length+review.played[i]>13 || h.some(c=>review.seen.has(c)))) return false;
        if (review.steps.length) {
          if (exists || g.opening || review.owner !== g.owner || (!done && review.next !== g.turn) ||
              (done && !review.steps.at(-1).move) || !!review.table !== !!g.table ||
              (review.table && (review.table.cards.join() !== g.table.cards.join() ||
                review.table.name !== g.table.name || review.table.high !== g.table.high ||
                review.table.n !== g.table.n || review.table.bomb !== g.table.bomb))) return false;
          for (const step of review.steps) if (step.chop) {
            const paid=g.chops[step.chop.index];
            if (paid.from!==step.from || paid.to!==step.i || paid.amount!==step.chop.amount ||
                paid.label!==step.chop.label) return false;
          }
        } else if (g.table || (done && !exists)) return false;
      }
      if(!done)return !exists&&!g.rots.length&&g.rotDeltas.every(n=>n===0)&&g.whiteDeltas.every(n=>n===0)&&g.baseDeltas===null;
      if(!seat(g.owner)||g.hands[g.owner].length!==0||!balanced(g.baseDeltas)||!g.deltas.every((d,i)=>d===g.baseDeltas[i]+g.chopDeltas[i]+g.rotDeltas[i]+g.whiteDeltas[i])||g.delta!==g.deltas[0])return false;
      if(exists){
        return typeof g.white.opening==='boolean'&&cards.whiteLabels.includes(g.white.label)&&list(g.white.cards,13,card)&&cards.tienWhite(g.white.cards,g.white.opening)===g.white.label&&
          g.hands.every((h,i)=>i===g.owner||h.length===13&&h.every(card))&&new Set([...g.white.cards,...g.hands.flat()]).size===13*members.length&&
          !g.table&&!g.chops.length&&!g.rots.length&&g.baseDeltas.every(n=>n===0)&&
          g.whiteDeltas.every((n,i)=>n===stake*cards.whiteRate*(i===g.owner?members.length-1:-1));
      }
      if(g.whiteDeltas.some(n=>n!==0))return false;
      // At settlement all remaining cards are visible so the penalty ledger is auditable.
      if(g.hands.some(h=>h.some(c=>!card(c))))return false;
      const paidCards=new Set();
      for(const e of g.rots)for(const c of e.cards){
        if(!g.hands[e.from].includes(c)||paidCards.has(c))return false;
        paidCards.add(c);
      }
      for(let i=0;i<g.hands.length;i++)if(i!==g.owner){
        if(g.baseDeltas[i]!==-stake*(mode==='count'?g.hands[i].length:1))return false;
        const expected=cards.tienRot(g.hands[i],stake).reduce((n,x)=>n+x.amount,0);
        if(g.rotDeltas[i]!==-expected)return false;
      }
      return true;
    }
    if (g.banker !== null && !seat(g.banker)) return false;
    return g.settled === undefined || perSeat(g.settled, (result, i) =>
      result === null || (result && g.banker !== null && i !== g.banker &&
        Number.isInteger(result.total) && result.total >= 15 && result.total <= 20 &&
        [-stake, 0, stake].includes(result.delta) && g.hands[i].every(card) &&
        (g.turn === -1 ? g.deltas[i] === result.delta : g.turn === g.banker))
    );
  }

  // Rotate the public table so each recipient always plays from seat zero.
  // Explicitly list visible fields. Never serialize the deck or other players' hole cards.
  function view(g, seat, delta) {
    if (classicRules.has(g.id)) return g.view(seat,delta);
    const count = g.hands?.length ?? g.bets.length;
    const relative = (i) => (i == null || i < 0 ? i : (i - seat + count) % count);
    const rotate = (list) => list.slice(seat).concat(list.slice(0, seat));
    const showdown = g.turn < 0 && g.folded === undefined;
    const state = {
      id: g.id,
      stake: g.stake,
      turn: cards.isBetting(g.id) ? g.turn : relative(g.turn),
      delta,
      deltas: g.deltas && rotate(g.deltas),
    };
    if (cards.isBetting(g.id)) {
      const bets = rotate(g.bets);
      return {
        ...state,
        locked: bets.map(Boolean),
        dice: g.dice,
        guess: g.guesses?.[seat],
        bets: bets.map((bet, i) => (i === 0 || g.turn < 0 ? bet : null)),
      };
    }
    const out = g.out && rotate(g.out);
    const settled = g.settled && rotate(g.settled);
    state.hands = rotate(g.hands).map((hand, i) =>
      i === 0 || settled?.[i] || (showdown && !out?.[i]) ? hand.slice() : Array(hand.length).fill(null)
    );
    if (g.id === 'poker') {
      Object.assign(state, {
        button: relative(g.button),
        log: g.log?.map(({round, seat, action, amount}) => ({round, seat: relative(seat), action, amount})),
        folded: relative(g.folded),
        out,
        winners: g.winners?.map(relative),
        board: g.board.slice(),
        round: g.round,
        stack: g.stack,
        minRaise: g.minRaise,
        bets: rotate(g.bets),
        paid: rotate(g.paid),
        last: rotate(g.last),
      });
    } else if (g.id === 'tienlen') {
      Object.assign(state, {
        table: g.table,
        mode: g.mode,
        opening: g.opening,
        owner: relative(g.owner),
        passed: [...g.passed].map(relative),
        turns: g.publicTurns.map(({i,cards})=>({i:relative(i),cards:cards.slice()})),
        chopDeltas: rotate(g.chopDeltas),
        baseDeltas: g.baseDeltas&&rotate(g.baseDeltas),
        chops:g.chops.map(c=>({...c,from:relative(c.from),to:relative(c.to)})),
        rotDeltas:rotate(g.rotDeltas),
        whiteDeltas:rotate(g.whiteDeltas),
        rots:g.rots.map(c=>({...c,from:relative(c.from),to:relative(c.to)})),
        white:g.white,
      });
    } else Object.assign(state, { hidden: g.hidden, banker: relative(g.banker), settled });
    return state;
  }

  // Only the methods that read the visible table (labels, legal moves and hints)
  // are used on the client. No constructor runs, so no new cards are dealt.
  function restore(data) {
    if (classicRules.has(data.id)) return data;
    const model = cards.isBetting(data.id)
      ? cards.BettingGame
      : { poker: cards.Poker, xidach: cards.XiDach, tienlen: cards.TienLen }[data.id];
    const game = Object.create(model.prototype, Object.getOwnPropertyDescriptors(data));
    if (data.id === 'tienlen') game.passed = new Set(data.passed);
    return game;
  }

  class Room {
    constructor(id, roomCode, stake = 100, mode = 'round') {
      if (!stakes.includes(stake)) throw new RangeError('Mức cược không hợp lệ.');
      this.stake = stake;
      this.id = id;
      this.code = roomCode;
      this.members = [];
      this.round = 0;
      this.revision = 0;
      this.game = null;
      this.mode = id === 'tienlen' && validMode(mode) ? mode : 'round';
    }
    listing() {
      return this.game ? null : listing(this.code, {
        id: this.id, stake: this.stake, count: this.members.length,
      });
    }
    join(person, send) {
      if (!person || typeof person.name !== 'string' || ![0, 1, 2, 3].includes(person.avatar)) {
        send({ type: 'end', text: 'Hồ sơ không hợp lệ.' });
        return;
      }
      if (this.game || this.members.length >= capacity(this.id)) {
        send({ type: 'end', text: this.game ? 'Phòng đang chơi.' : 'Phòng đã đủ người.' });
        return;
      }
      let avatar = person.avatar;
      while (this.members.length < 4 && this.members.some((m) => m.avatar === avatar))
        avatar = (avatar + 1) % 4;
      const base = person.name.trim().slice(0, 18) || 'Người chơi';
      let name = base;
      for (let n = 2; this.members.some((m) => m.name === name); n++) name = base.slice(0, 16) + ' ' + n;
      const member = { name, avatar, send, score: 0, wins: 0, played: 0, lastDelta: null, ready: false, reacted: 0 };
      this.members.push(member);
      this.broadcast();
      return member;
    }
    // A reconnect must not redeal cards, replay effects or reset a turn deadline.
    away(member, until) {
      if (this.members.indexOf(member) < 1 || !Number.isSafeInteger(until) || until < 0) return;
      if (until) member.awayUntil = until;
      else delete member.awayUntil;
      if (this.game?.turn === -1 && this.members.every(p => p.ready && !p.awayUntil))
        return this.start();
      this.broadcast('', member);
    }
    broadcast(note = '', changedMember = null) {
      const members = this.members.map(({ name, avatar, score, wins, played, lastDelta, ready, awayUntil }) => ({
        name,
        avatar,
        score,
        wins,
        played,
        lastDelta,
        ready,
        ...(awayUntil && { awayUntil }),
      }));
      this.members.forEach((m, me) => {
        if (m.awayUntil) return;
        m.send({
          type: 'state',
          ...(changedMember && changedMember !== m && { presenceOnly: true }),
          id: this.id,
          mode: this.mode,
          stake: this.stake,
          code: this.code,
          members,
          me,
          note,
          round: this.round,
          revision: this.revision,
          remaining: Math.max(0, this.deadline - Date.now()) || 0,
          game: this.game && view(this.game, me, m.delta),
        });
      });
    }
    leave(member) {
      const i = this.members.indexOf(member);
      if (i < 0) return;
      clearTimeout(this.timer);
      this.game = null;
      this.members.splice(i, 1);
      this.revision++;
      if (!i) {
        const guests = this.members.splice(0);
        for (const guest of guests) guest.send({ type: 'end', text: 'Chủ phòng đã rời bàn.' });
      } else {
        this.broadcast(member.name + ' đã rời bàn.');
      }
    }
    start() {
      if (this.members.some(m => m.awayUntil))
        return this.members[0].send({ type: 'error', text: 'Hãy chờ người chơi kết nối lại.' });
      const stake = this.stake;
      const previous = this.game;
      const count = this.members.length;
      if (classicRules.has(this.id)) this.game = new classic.Table(this.id,stake,count,this.round % count);
      if (this.id === 'poker')
        this.game = new cards.Poker(stake, stake * 20, this.round % count, undefined, count);
      if (this.id === 'xidach') this.game = new cards.Duel(stake, this.round % count, undefined, count);
      if (cards.isBetting(this.id)) {
        this.game = new cards.BettingGame(this.id, stake, count);
        // Each player opts in once. Only copy their actual last bet from this table.
        this.members.forEach((m, i) => {
          if (previous && m.repeat) this.game.place(i, previous.bets[i]);
        });
      }
      if (this.id === 'tienlen')
        this.game = new cards.TienLen(stake, previous?.owner, undefined, count, this.mode);
      this.round++;
      for (const m of this.members) {
        m.ready = false;
        m.repeat = false;
        m.delta = undefined;
      }
      this.advance();
    }
    handle(m, msg) {
      const i = this.members.indexOf(m);
      if (i < 0 || m.awayUntil || !msg || typeof msg !== 'object') return;
      if (msg.type === 'reaction') {
        if (!reactions.includes(msg.emoji) || Date.now() - m.reacted < 1400) return;
        m.reacted = Date.now();
        for (const peer of this.members) if (!peer.awayUntil) peer.send({ type: 'reaction', from: i, emoji: msg.emoji });
        return;
      }
      const fail = () => m.send({ type: 'error', text: 'Lượt này không hợp lệ.' });
      const g = this.game;
      if (msg.revision !== this.revision) return fail();
      if (msg.type === 'mode' && this.id === 'tienlen' && !g && i === 0 && validMode(msg.mode)) {
        this.mode = msg.mode;
        this.revision++;
        return this.broadcast();
      }
      if (msg.type === 'start' && !g && i === 0 && this.members.length > 1) return this.start();
      // Independent, one-shot decisions after the shared spin. Other seats keep
      // the same revision so their simultaneous ready/guess messages stay valid.
      if (msg.type === 'bass-choice' && g?.id === 'bass') {
        if (m.ready || !g.decide(i, msg.side)) return fail();
        m.score += g.deltas[i] - m.delta;
        m.lastDelta = m.delta = g.deltas[i];
        if (m.delta === 0) m.wins--;
        return this.broadcast();
      }
      if (msg.type === 'ready' && g?.turn === -1) {
        if (m.ready) return;
        m.repeat = cards.isBetting(g.id) && msg.repeat === true && !!g.bets[i];
        m.ready = true;
        if (this.members.every((p) => p.ready && !p.awayUntil)) return this.start();
        return this.broadcast();
      }
      if (msg.type !== 'move' || !g || g.turn < 0) return fail();
      if (Date.now() >= this.deadline) return this.timeout();
      // Concurrent bets share one revision and deadline until the roll.
      if (cards.isBetting(g.id)) {
        if (msg.action !== 'bet' || !g.place(i, msg.bet)) return fail();
        return g.turn < 0 ? this.advance() : this.broadcast();
      }
      if (g.turn !== i) return fail();
      const { action, amount, hand } = msg;
      if (classicRules.has(g.id)) {
        if (!g.move(i,msg)) return fail();
        return this.advance();
      }
      if (g.id === 'tienlen') {
        if (action === 'pass' && g.table) g.play([]);
        else if (
          action === 'play' &&
          Array.isArray(hand) &&
          hand.length <= 13 &&
          hand.every(Number.isInteger) &&
          g.legal(cards.combination(hand))
        )
          g.play(hand);
        else return fail();
      } else if (g.id === 'poker') {
        if (
          action === 'raise' &&
          (!Number.isInteger(amount) || !g.canRaise || amount < g.minBet || amount > g.maxBet)
        )
          return fail();
        if (!['raise', 'fold', 'call'].includes(action)) return fail();
        g.play(action, amount);
      } else if (action === 'settle') {
        // The client numbers the banker's own seat zero.
        if (!Number.isInteger(msg.seat) || msg.seat <= 0 || msg.seat >= this.members.length ||
            !g.settle((i + msg.seat) % this.members.length)) return fail();
      } else {
        if (action !== 'hit' && !(action === 'stand' && cards.points(g.hands[i]).total >= g.minimum))
          return fail();
        g.play(action);
      }
      this.advance();
    }
    timeout() {
      const g = this.game;
      if (!g || g.turn < 0) return;
      const name = this.members[g.turn].name;
      if (cards.isBetting(g.id)) {
        g.finish();
        return this.advance();
      }
      if (classicRules.has(g.id)) g.expire();
      else cards.expireTurn(g);
      this.advance(this.fastPass ? '' : name + ' đã hết giờ.');
    }
    advance(note) {
      clearTimeout(this.timer);
      this.revision++;
      const g = this.game;
      while (g.id === 'poker' && g.turn === this.members.length) g.advance();
      if (g.turn === -1) {
        this.members.forEach((m, i) => {
          m.lastDelta = m.delta = g.deltas[i];
          if (g.id==='tienlen'?g.owner===i:m.delta > 0) m.wins++;
          m.played++;
          m.score += m.delta;
        });
      } else {
        this.fastPass = g.id === 'tienlen' && g.mustPass();
        const delay = g.id==='sam'&&g.samPhase==='declare'?12000:this.fastPass ? passTime : turnTime;
        this.deadline = Date.now() + delay;
        this.timer = setTimeout(() => this.timeout(), delay);
      }
      this.broadcast(note);
    }
  }
  return {
    Room,
    capacity,
    code,
    validCode,
    validGame,
    validState,
    listing,
    restore,
    turnTime,
    passTime,
    reactions,
    stakes,
  };
})(typeof module === 'undefined' ? Cards : require('./games.js'), typeof module === 'undefined' ? ClassicRoom : require('./classic-room'), typeof module === 'undefined' ? ClassicRules : require('./classic-games'));
if (typeof module !== 'undefined') module.exports = Rooms;
