'use strict';

// The same referee runs on the WebSocket server or in the private room owner's
// browser on static hosts. Clients submit intentions, never hands or scores.
const Rooms = ((cards) => {
  const turnTime = 30000;
  const reactions = ['👏', '😎', '😂', '😮', '🔥', '❤️'];
  const validCode = (code) => typeof code === 'string' && /^[A-Z2-9]{6}$/.test(code);
  const capacity = (id) => (id === 'tienlen' ? 4 : 2);
  function code() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return [...crypto.getRandomValues(new Uint8Array(6))].map((x) => alphabet[x % 32]).join('');
  }
  function validGame(id) {
    return ['tienlen', 'poker', 'xidach'].includes(id);
  }
  // In direct rooms the owner is another browser. Only accept the shapes and
  // bounded values used by the public table before passing them to the UI.
  function validState({ id, code, me, members, game: g, revision, round }) {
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
          Number.isSafeInteger(m.score)
      )
    )
      return false;
    const seat = (i) => Number.isInteger(i) && i >= 0 && i < members.length;
    if (!seat(me)) return false;
    if (!g) return true;
    const card = (n) => Number.isInteger(n) && n >= 0 && n < 52;
    const list = (v, max, check) => Array.isArray(v) && v.length <= max && v.every(check);
    if (
      g.id !== id ||
      g.stake !== 100 ||
      members.length < 2 ||
      !Array.isArray(g.hands) ||
      g.hands.length !== members.length ||
      !g.hands.every((hand, i) => list(hand, 13, (c) => card(c) || (i > 0 && c === null)))
    )
      return false;
    if (g.turn === -1 ? !Number.isInteger(g.delta) : !seat(g.turn)) return false;
    if (id === 'poker') {
      const bets = (v) => list(v, 2, Number.isInteger) && v.length === 2;
      return (
        g.stack === 2000 &&
        seat(g.button) &&
        [0, 1, 2, 3].includes(g.round) &&
        Number.isInteger(g.minRaise) &&
        bets(g.bets) &&
        bets(g.paid) &&
        list(g.board, 5, card) &&
        list(g.last, 2, (s) => typeof s === 'string' && s.length < 32)
      );
    }
    if (id === 'tienlen')
      return (
        list(g.passed, 4, seat) &&
        (!g.table || (seat(g.owner) && list(g.table.cards, 13, card) && typeof g.table.name === 'string'))
      );
    return true;
  }

  // Rotate the public table so each recipient always plays from seat zero.
  // Explicitly list visible fields. Never serialize the deck or other players' hole cards.
  function view(g, seat, delta) {
    const count = g.hands.length;
    const relative = (i) => (i == null || i < 0 ? i : (i - seat + count) % count);
    const rotate = (list) => list.slice(seat).concat(list.slice(0, seat));
    const showdown = g.turn < 0 && g.folded === undefined && g.id !== 'tienlen';
    const state = {
      id: g.id,
      stake: g.stake,
      turn: relative(g.turn),
      delta,
      hands: rotate(g.hands).map((hand, i) =>
        i === 0 || showdown ? hand.slice() : Array(hand.length).fill(null)
      ),
    };
    if (g.id === 'poker') {
      Object.assign(state, {
        button: relative(g.button),
        folded: relative(g.folded),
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
        opening: g.opening,
        owner: relative(g.owner),
        passed: [...g.passed].map(relative),
      });
    } else state.hidden = g.hidden;
    return state;
  }

  // Only the methods that read the visible table (labels, legal moves and hints)
  // are used on the client. No constructor runs, so no new cards are dealt.
  function restore(data) {
    const model = { poker: cards.Poker, xidach: cards.XiDach, tienlen: cards.TienLen }[data.id];
    const game = Object.create(model.prototype, Object.getOwnPropertyDescriptors(data));
    if (data.id === 'tienlen') game.passed = new Set(data.passed);
    return game;
  }

  class Room {
    constructor(id, roomCode) {
      this.id = id;
      this.code = roomCode;
      this.members = [];
      this.round = 0;
      this.revision = 0;
      this.game = null;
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
      while (this.members.some((m) => m.avatar === avatar)) avatar = (avatar + 1) % 4;
      const base = person.name.trim().slice(0, 18) || 'Người chơi';
      let name = base;
      for (let n = 2; this.members.some((m) => m.name === name); n++) name = base.slice(0, 16) + ' ' + n;
      const member = { name, avatar, send, score: 0, ready: false, reacted: 0 };
      this.members.push(member);
      this.broadcast();
      return member;
    }
    broadcast(note = '') {
      const members = this.members.map(({ name, avatar, score, ready }) => ({ name, avatar, score, ready }));
      this.members.forEach((m, me) =>
        m.send({
          type: 'state',
          id: this.id,
          code: this.code,
          members,
          me,
          note,
          round: this.round,
          revision: this.revision,
          remaining: Math.max(0, this.deadline - Date.now()) || 0,
          game: this.game && view(this.game, me, m.delta),
        })
      );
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
      const stake = 100;
      const previous = this.game;
      if (this.id === 'poker') this.game = new cards.Poker(stake, stake * 20, this.round % 2);
      if (this.id === 'xidach') this.game = new cards.Duel(stake, this.round % 2);
      if (this.id === 'tienlen')
        this.game = new cards.TienLen(stake, previous?.owner, undefined, this.members.length);
      this.round++;
      for (const m of this.members) {
        m.ready = false;
        m.delta = undefined;
      }
      this.advance();
    }
    handle(m, msg) {
      const i = this.members.indexOf(m);
      if (i < 0 || !msg || typeof msg !== 'object') return;
      if (msg.type === 'reaction') {
        if (!reactions.includes(msg.emoji) || Date.now() - m.reacted < 1400) return;
        m.reacted = Date.now();
        for (const peer of this.members) peer.send({ type: 'reaction', from: i, emoji: msg.emoji });
        return;
      }
      const fail = () => m.send({ type: 'error', text: 'Lượt này không hợp lệ.' });
      const g = this.game;
      if (msg.revision !== this.revision) return fail();
      if (msg.type === 'start' && !g && i === 0 && this.members.length > 1) return this.start();
      if (msg.type === 'ready' && g?.turn === -1) {
        m.ready = true;
        if (this.members.every((p) => p.ready)) return this.start();
        return this.broadcast();
      }
      if (msg.type !== 'move' || !g || g.turn !== i) return fail();
      const { action, amount, hand } = msg;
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
      } else {
        if (action !== 'hit' && !(action === 'stand' && cards.points(g.hands[i]).total >= 16)) return fail();
        g.play(action);
      }
      this.advance();
    }
    timeout() {
      const g = this.game;
      if (!g || g.turn < 0) return;
      const name = this.members[g.turn].name;
      if (g.id === 'tienlen') g.play(g.table ? [] : [g.hands[g.turn][0]]);
      if (g.id === 'poker') g.play(g.cost ? 'fold' : 'call');
      if (g.id === 'xidach') {
        const i = g.turn;
        while (g.turn === i) g.play(cards.points(g.hands[i]).total < 16 ? 'hit' : 'stand');
      }
      this.advance(name + ' đã hết giờ.');
    }
    advance(note) {
      clearTimeout(this.timer);
      this.revision++;
      const g = this.game;
      while (g.id === 'poker' && g.turn === 2) g.advance();
      if (g.turn === -1) {
        this.members.forEach((m, i) => {
          m.delta =
            g.id === 'tienlen'
              ? (i === g.owner ? this.members.length - 1 : -1) * g.stake
              : i
                ? -g.delta
                : g.delta;
          m.score += m.delta;
        });
      } else {
        this.deadline = Date.now() + turnTime;
        this.timer = setTimeout(() => this.timeout(), turnTime);
      }
      this.broadcast(note);
    }
  }
  return { Room, capacity, code, validCode, validGame, validState, restore, turnTime, reactions };
})(typeof module === 'undefined' ? Cards : require('./games.js'));
if (typeof module !== 'undefined') module.exports = Rooms;
