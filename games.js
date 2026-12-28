// The card ID is also its Tiến lên strength, from 3♠ (0) through 2♥ (51).
const Cards = (() => {
  const ranks = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
  const suits = ['♠', '♣', '♦', '♥'];
  const rank = (c) => Math.floor(c / 4);
  const value = (c) => ((rank(c) + 1) % 13) + 2;
  const ordered = (cards) => [...cards].sort((a, b) => a - b);
  function shuffle(cards = Array.from({ length: 52 }, (_, i) => i)) {
    for (let i = cards.length - 1; i > 0; --i) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  }

  // Xì dách. Compare special hands before point totals.
  function points(hand) {
    let total = 0,
      aces = 0;
    for (const c of hand) {
      if (value(c) === 14) {
        ++aces;
        ++total;
      } else total += Math.min(10, value(c));
    }
    // Start at one per ace. Each upgrade adds either nine or ten.
    const upgrades = Math.min(aces, Math.floor((21 - total) / 9));
    if (upgrades > 0) total = Math.min(21, total + upgrades * 10);
    if (hand.length === 2 && aces === 2) return { total: 21, score: 100, label: 'Xì bàng' };
    if (total > 21) return { total, score: 0, label: 'Quắc · ' + total };
    if (hand.length === 2 && total === 21) return { total, score: 90, label: 'Xì dách' };
    if (hand.length === 5) return { total, score: 60 - total, label: 'Ngũ linh · ' + total };
    return { total, score: total, label: total + ' điểm' };
  }

  class XiDach {
    constructor(stake, deck = shuffle()) {
      this.id = 'xidach';
      this.stake = stake;
      this.deck = deck;
      this.hands = [
        [deck.pop(), deck.pop()],
        [deck.pop(), deck.pop()],
      ];
      this.hidden = true;
      this.turn = this.hands.some((h) => points(h).score >= 90) ? 1 : 0;
    }
    get canStand() {
      return points(this.hands[0]).total >= 16;
    }
    play(action) {
      if (this.turn !== 0) return;
      if (action === 'hit') {
        this.hands[0].push(this.deck.pop());
        const p = points(this.hands[0]);
        if (p.total >= 21 || this.hands[0].length === 5) this.turn = 1;
      } else if (action === 'stand' && this.canStand) this.turn = 1;
    }
    bot() {
      if (this.turn !== 1) return;
      const [you, house] = this.hands.map(points);
      // Only an opening natural bypasses the house's draw. Two busts tie.
      const draw = you.score < 90 && house.total < 17 && this.hands[1].length < 5;
      if (this.hidden) {
        this.hidden = false;
        if (draw) return;
      }
      if (draw) {
        this.hands[1].push(this.deck.pop());
        return;
      }
      this.delta = Math.sign(you.score - house.score) * this.stake;
      this.turn = -1;
    }
  }

  // Two people take turns drawing. Keep both hands private until comparison.
  class Duel extends XiDach {
    constructor(stake, first, deck) {
      super(stake, deck);
      this.first = first;
      this.turn = first;
      if (this.hands.some((h) => points(h).score >= 90)) this.finish();
    }
    play(action) {
      if (this.turn < 0) return;
      const hand = this.hands[this.turn];
      if (action === 'hit') {
        hand.push(this.deck.pop());
        if (points(hand).total < 21 && hand.length < 5) return;
      } else if (action !== 'stand' || points(hand).total < 16) return;
      if (this.turn === this.first) this.turn = 1 - this.turn;
      else this.finish();
    }
    finish() {
      this.hidden = false;
      this.delta = Math.sign(points(this.hands[0]).score - points(this.hands[1]).score) * this.stake;
      this.turn = -1;
    }
  }

  // Evaluate a poker holding directly, without enumerating its 21 five-card subsets.
  // Arrays are lexicographic, e.g. [2, highPair, lowPair, kicker].
  const categories = [
    'Mậu thầu',
    'Một đôi',
    'Hai đôi',
    'Bộ ba',
    'Sảnh',
    'Thùng',
    'Cù lũ',
    'Tứ quý',
    'Thùng phá sảnh',
  ];
  function straightHigh(desc) {
    let run = 1;
    for (let i = 1; i < desc.length; i++) {
      run = desc[i] === desc[i - 1] - 1 ? run + 1 : 1;
      if (run === 5) return desc[i] + 4;
    }
    if (run === 4 && desc[0] === 14 && desc.at(-1) === 2) return 5;
    return 0;
  }
  function evaluate(cards) {
    const counts = Array(15).fill(0),
      suited = [[], [], [], []];
    for (const c of cards) {
      counts[value(c)]++;
      suited[c % 4].push(value(c));
    }
    const desc = [],
      pairs = [],
      triples = [];
    let quad = 0;
    for (let v = 14; v >= 2; v--) {
      if (counts[v]) desc.push(v);
      if (counts[v] >= 2) pairs.push(v);
      if (counts[v] >= 3) triples.push(v);
      if (counts[v] === 4) quad = v;
    }
    const flush = suited.find((group) => group.length >= 5);
    if (flush) {
      flush.sort((a, b) => b - a);
      const top = straightHigh(flush);
      if (top) return [8, top];
    }
    if (quad) return [7, quad, desc.find((v) => v !== quad)];
    if (triples.length && pairs.length >= 2) return [6, triples[0], pairs.find((v) => v !== triples[0])];
    if (flush) return [5, ...flush.slice(0, 5)];
    const top = straightHigh(desc);
    if (top) return [4, top];
    if (triples.length) return [3, triples[0], ...desc.filter((v) => v !== triples[0]).slice(0, 2)];
    if (pairs.length >= 2) return [2, pairs[0], pairs[1], desc.find((v) => !pairs.slice(0, 2).includes(v))];
    if (pairs.length) return [1, pairs[0], ...desc.filter((v) => v !== pairs[0]).slice(0, 3)];
    return [0, ...desc.slice(0, 5)];
  }
  function compare(a, b) {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return Math.sign(a[i] - b[i]);
    return 0;
  }
  function pokerLabel(cards) {
    const [type, high] = evaluate(cards);
    return type === 8 && high === 14 ? 'Sảnh chúa' : categories[type];
  }
  // For the showdown only. Prefer the board when several equivalent fives exist.
  function bestFive(seven) {
    const score = evaluate(seven);
    for (let i = 0; i < 6; i++) {
      for (let j = i + 1; j < 7; j++) {
        const five = seven.filter((_, k) => k !== i && k !== j);
        if (compare(score, evaluate(five)) === 0) return five;
      }
    }
  }

  // Only the board and the bot's own two cards are known to the simulation.
  function estimateEquity(own, board) {
    const rest = Array.from({ length: 52 }, (_, i) => i).filter(
      (c) => !own.includes(c) && !board.includes(c)
    );
    let score = 0;
    for (let i = 0; i < 100; i++) {
      shuffle(rest);
      const runout = board.concat(rest.slice(2, 7 - board.length));
      score += compare(evaluate(own.concat(runout)), evaluate(rest.slice(0, 2).concat(runout)));
    }
    return 0.5 + score / 200;
  }
  class Poker {
    constructor(stake, balance, button = 0, deck = shuffle()) {
      this.id = 'poker';
      this.stake = stake;
      this.button = button;
      this.stack = Math.min(balance, stake * 20);
      this.deck = deck;
      this.hands = [
        [deck.pop(), deck.pop()],
        [deck.pop(), deck.pop()],
      ];
      this.board = [];
      this.round = 0;
      this.paid = [stake, stake];
      this.paid[button] = stake / 2;
      this.bets = [...this.paid];
      this.turn = button;
      this.minRaise = stake;
      this.acted = false;
      this.last = ['Cược lớn', 'Cược lớn'];
      this.last[button] = 'Cược nhỏ';
    }
    get pot() {
      return this.paid[0] + this.paid[1];
    }
    get cost() {
      return Math.abs(this.bets[0] - this.bets[1]);
    }
    // Both stacks start equal. Bets are capped at the effective stack, so no side pot.
    get maxBet() {
      return this.stack - this.paid[0] + this.bets[0];
    }
    get minBet() {
      return Math.min(this.maxBet, Math.max(...this.bets) + this.minRaise);
    }
    get canRaise() {
      return this.maxBet > Math.max(...this.bets);
    }
    label(seat) {
      return pokerLabel(this.hands[seat].concat(this.board));
    }
    play(action, amount) {
      const i = this.turn,
        other = 1 - i;
      if (i !== 0 && i !== 1) return;
      const cost = this.cost;
      if (action === 'fold') {
        this.folded = i;
        this.delta = i ? this.paid[1] : -this.paid[0];
        this.turn = -1;
        return;
      }
      if (action === 'raise') {
        if (!this.canRaise || !Number.isInteger(amount) || amount < this.minBet || amount > this.maxBet)
          return;
        this.minRaise = amount - this.bets[other];
        this.paid[i] += amount - this.bets[i];
        this.last[i] = this.bets[other] ? 'Tố' : 'Cược';
        this.bets[i] = amount;
      } else if (action === 'call') {
        this.paid[i] += cost;
        this.bets[i] += cost;
        this.last[i] = cost ? 'Theo' : 'Xem';
      } else return;
      if (this.paid[i] === this.stack) this.last[i] = 'Tất tay';
      // A call of the initial small blind still leaves the big blind a turn.
      this.turn = action === 'call' && (this.acted || this.paid[i] === this.stack) ? 2 : other;
      this.acted = true;
    }
    advance() {
      if (this.round === 3) {
        const [a, b] = this.hands.map((h) => evaluate(h.concat(this.board)));
        this.delta = compare(a, b) * this.paid[0];
        this.turn = -1;
        return;
      }
      this.board.push(...this.deck.splice(0, this.round === 0 ? 3 : 1));
      this.round++;
      this.acted = false;
      this.bets = [0, 0];
      this.minRaise = this.stake;
      if (this.paid[0] < this.stack) {
        this.last = ['', ''];
        this.turn = 1 - this.button;
      }
    }
    bot() {
      if (this.turn === 2) return this.advance();
      if (this.turn !== 1) return;
      const equity = estimateEquity(this.hands[1], this.board);
      const odds = this.cost / (this.pot + this.cost);
      const taste = Math.random();
      if (this.cost && equity < odds + 0.06 && taste > 0.11) return this.play('fold');
      const raise = equity > 0.67 ? 0.68 : equity > 0.5 ? 0.25 : 0.065;
      if (this.canRaise && taste < raise * (this.cost ? 0.6 : 1)) {
        const unit = this.stake / 2;
        const size = this.bets[0] + Math.ceil((this.pot * 0.55) / unit) * unit;
        this.play('raise', Math.min(this.maxBet, Math.max(this.minBet, size)));
      } else this.play('call');
    }
  }

  // Tiến lên miền Nam
  function combination(cards) {
    const n = cards.length;
    if (!n || new Set(cards).size !== n) return null;
    const sorted = ordered(cards),
      high = sorted.at(-1);
    const group = sorted.map(rank);
    const info = { cards: sorted, high, n, bomb: 0 };
    if (group[0] === rank(high)) {
      return { ...info, name: ['', 'Rác', 'Đôi', 'Bộ ba', 'Tứ quý'][n], bomb: n === 4 ? 2 : 0 };
    }
    if (rank(high) === 12) return null;
    if (n >= 3 && group.every((v, i) => v === group[0] + i)) return { ...info, name: 'Sảnh' };
    if ((n === 6 || n === 8) && group.every((v, i) => v === group[0] + Math.floor(i / 2))) {
      return { ...info, name: n === 6 ? 'Ba đôi thông' : 'Bốn đôi thông', bomb: n === 6 ? 1 : 3 };
    }
    return null;
  }
  function beats(move, table) {
    if (!move) return false;
    if (!table) return true;
    if (move.name === table.name) return move.n === table.n && move.high > table.high;
    if (!move.bomb) return false;
    if (table.bomb) return move.bomb > table.bomb;
    return rank(table.high) === 12 && (table.n === 1 || (table.n === 2 && move.bomb >= 2));
  }

  // Grow runs one rank at a time. A pair run takes two cards from each rank.
  function moves(hand) {
    const groups = Array.from({ length: 13 }, () => []);
    for (const c of hand) groups[rank(c)].push(c);
    const found = [];
    const units = groups.map((group) => {
      const lists = [[], []];
      for (let mask = 1; mask < 1 << group.length; mask++) {
        const picked = group.filter((_, i) => mask & (1 << i));
        found.push(combination(picked));
        if (picked.length < 3) lists[picked.length - 1].push(picked);
      }
      return lists;
    });
    function extend(run, r, size) {
      if (r >= 12) return;
      for (const add of units[r][size - 1]) {
        const next = run.concat(add);
        if (next.length >= size * 3) found.push(combination(next));
        if (size === 1 || next.length < 8) extend(next, r + 1, size);
      }
    }
    for (let r = 0; r < 10; r++) {
      extend([], r, 1);
      extend([], r, 2);
    }
    return found;
  }
  // Display order is local to the player. Leave the hand used for rules and timeouts alone.
  function arrangeHand(hand, mode) {
    const sorted = ordered(hand);
    if (mode === 'suit') return sorted.sort((a, b) => (a % 4) - (b % 4) || a - b);
    if (mode === 'descending') return sorted.reverse();
    if (mode === 'pairs') {
      const counts = Array(13).fill(0);
      for (const c of sorted) counts[rank(c)]++;
      return sorted.sort((a, b) => (counts[rank(b)] > 1) - (counts[rank(a)] > 1) || a - b);
    }
    if (mode !== 'runs') return sorted;

    // Lay out the longest available straight, then repeat with the remaining suits.
    const groups = Array.from({ length: 13 }, () => []);
    for (const c of sorted) groups[rank(c)].push(c);
    const runs = [];
    while (true) {
      let start = 0,
        length = 0,
        streak = 0;
      for (let r = 0; r < 12; r++) {
        streak = groups[r].length ? streak + 1 : 0;
        if (streak > length) {
          start = r + 1 - streak;
          length = streak;
        }
      }
      if (length < 3) return runs.concat(groups.flat());
      for (let r = start; r < start + length; r++) runs.push(groups[r].shift());
    }
  }

  // `options` already incorporates the opening 3♠, table, suits and chopping rules.
  // A partial selection can be useful even when it isn't legal to play by itself.
  function guideSelection(options, selected) {
    const matches = options.filter((m) => selected.every((c) => m.cards.includes(c)));
    const next = new Set();
    const byType = new Map();
    for (const m of matches) {
      if (m.n === selected.length) continue;
      for (const c of m.cards) if (!selected.includes(c)) next.add(c);
      if (!selected.length) continue;
      const previous = byType.get(m.name);
      if (!previous || m.n > previous.n || (m.n === previous.n && m.high < previous.high))
        byType.set(m.name, m);
    }
    const suggestions = [...byType.values()].sort((a, b) => a.bomb - b.bomb || a.n - b.n);
    return { matches, next, suggestions };
  }

  class TienLen {
    constructor(stake, leader = null, deck = shuffle(), count = 4) {
      this.id = 'tienlen';
      this.stake = stake;
      // For short tables deal 13 each, including the opening 3♠.
      const index = deck.indexOf(0);
      if (leader === null && index >= count * 13) {
        const pos = Math.floor(Math.random() * count * 13);
        [deck[pos], deck[index]] = [deck[index], deck[pos]];
      }
      this.hands = Array.from({ length: count }, (_, i) => ordered(deck.slice(i * 13, i * 13 + 13)));
      this.opening = leader === null;
      this.turn = leader ?? this.hands.findIndex((hand) => hand.includes(0));
      this.passed = new Set();
      this.table = null;
      this.owner = null;
    }
    legal(m) {
      return (
        this.turn >= 0 &&
        beats(m, this.table) &&
        (!this.opening || m.cards.includes(0)) &&
        m.cards.every((c) => this.hands[this.turn].includes(c))
      );
    }
    options() {
      if (this.turn < 0) return [];
      const hand = this.hands[this.turn];
      const priority = (m) => {
        if (m.n === hand.length) return -1000;
        // Prefer longer, low plays when leading and avoid splitting a pair for a single.
        const split = m.n === 1 && hand.some((c) => c !== m.high && rank(c) === rank(m.high));
        return m.bomb * 90 + m.high - (this.table ? 0 : m.n * 7) + (split ? 9 : 0);
      };
      return moves(hand)
        .filter((m) => this.legal(m))
        .sort((a, b) => priority(a) - priority(b));
    }
    play(cards) {
      const i = this.turn;
      if (i < 0) return;
      if (!cards.length) {
        if (!this.table) return;
        this.passed.add(i);
      } else {
        const m = combination(cards);
        if (!this.legal(m)) return;
        this.opening = false;
        this.table = m;
        this.owner = i;
        this.hands[i] = this.hands[i].filter((c) => !cards.includes(c));
        if (!this.hands[i].length) {
          this.delta = (i === 0 ? this.hands.length - 1 : -1) * this.stake;
          this.turn = -1;
          return;
        }
      }
      do {
        this.turn = (this.turn + 1) % this.hands.length;
      } while (this.passed.has(this.turn));
      if (this.turn === this.owner) {
        this.table = null;
        this.passed.clear();
      }
    }
    bot() {
      if (this.turn > 0) this.play(this.options()[0]?.cards ?? []);
    }
  }
  return {
    ranks,
    suits,
    rank,
    value,
    shuffle,
    points,
    XiDach,
    Duel,
    evaluate,
    compare,
    pokerLabel,
    bestFive,
    Poker,
    combination,
    beats,
    moves,
    arrangeHand,
    guideSelection,
    TienLen,
  };
})();
if (typeof module !== 'undefined') module.exports = Cards;
