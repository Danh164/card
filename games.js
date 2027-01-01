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
    // At four cards every ace, including those already held, is worth one.
    if (hand.length <= 3) {
      const upgrades = Math.min(aces, Math.floor((21 - total) / 9));
      if (upgrades > 0) total = Math.min(21, total + upgrades * 10);
    }
    if (hand.length === 2 && aces === 2) return { total: 21, score: 100, label: 'Xì bàng' };
    if (total > 21) return { total, score: 0, label: 'Quắc · ' + total };
    if (hand.length === 2 && total === 21) return { total, score: 90, label: 'Xì dách' };
    if (hand.length === 5) return { total, score: 60 - total, label: 'Ngũ linh · ' + total };
    return { total, score: total, label: total + ' điểm' };
  }

  // Count unseen cards, never looking at the deck or the face-down cards.
  function drawRisk(hand, exposed = []) {
    const seen = new Set([...hand, ...exposed]);
    let busts = 0;
    for (let c = 0; c < 52; c++) if (!seen.has(c) && points([...hand, c]).total > 21) busts++;
    return Math.round((100 * busts) / (52 - seen.size));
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
      return points(this.hands[0]).total >= (this.banker === 0 ? 15 : 16);
    }
    get minimum() {
      return 16;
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

  // Heads-up keeps the original duel rules. At larger tables the last
  // seat to act banks the round and settles separately with each player.
  class Duel extends XiDach {
    constructor(stake, first, deck = shuffle(), count = 2) {
      super(stake, deck);
      while (this.hands.length < count) this.hands.push([deck.pop(), deck.pop()]);
      this.banker = count > 2 ? (first + count - 1) % count : null;
      this.settled = Array(count).fill(null);
      this.queue = Array.from({ length: count }, (_, i) => (i + first) % count).filter(
        (i) => points(this.hands[i]).score < 90
      );
      if (this.queue.length <= 1 || (count > 2 && !this.queue.includes(this.banker))) this.finish();
      else this.turn = this.queue.shift();
    }
    get minimum() {
      return this.turn === this.banker ? 15 : 16;
    }
    // At a practice table seat zero banks. A bot draws just one card per
    // animation step. Only its own total informs the decision.
    bot() {
      if (this.turn <= 0 || this.banker !== 0) return;
      this.play(points(this.hands[this.turn]).total < 17 ? 'hit' : 'stand');
    }
    settle(target) {
      const bank = this.banker;
      if (bank == null || this.turn !== bank || target === bank ||
          !Number.isInteger(target) || this.settled[target] !== null) return false;
      const house = points(this.hands[bank]);
      if (house.total < this.minimum) return false;
      this.settled[target] = {
        total: house.total,
        delta: Math.sign(points(this.hands[target]).score - house.score) * this.stake,
      };
      if (this.settled.every((result, i) => i === bank || result)) this.finish();
      return true;
    }
    play(action) {
      if (this.turn < 0) return;
      const hand = this.hands[this.turn];
      if (action === 'hit') {
        hand.push(this.deck.pop());
        if (points(hand).total < 21 && hand.length < 5) return;
      } else if (action !== 'stand' || points(hand).total < this.minimum) return;
      if (this.queue.length) this.turn = this.queue.shift();
      else this.finish();
    }
    finish() {
      this.hidden = false;
      const bank = this.banker ?? 1;
      const score = points(this.hands[bank]).score;
      this.deltas = this.hands.map((h, i) =>
        this.settled[i]?.delta ?? Math.sign(points(h).score - score) * this.stake
      );
      this.deltas[bank] = 0 - this.deltas.reduce((sum, n) => sum + n, 0);
      this.delta = this.deltas[0];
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
  function estimateEquity(own, board, opponents = 1) {
    const rest = Array.from({ length: 52 }, (_, i) => i).filter(
      (c) => !own.includes(c) && !board.includes(c)
    );
    let score = 0;
    // Once the river is known we can check every possible opposing holding.
    if (opponents === 1 && board.length === 5) {
      const holding = evaluate(own.concat(board));
      let pairs = 0;
      for (let i = 0; i < rest.length; i++) {
        for (let j = i + 1; j < rest.length; j++) {
          score += compare(holding, evaluate(board.concat(rest[i], rest[j])));
          pairs++;
        }
      }
      return (1 + score / pairs) / 2;
    }
    // Sample all contenders from the same shuffled unseen deck. A split
    // counts as its share of the pot, including ties with multiple players.
    const samples = opponents === 1 ? 320 : 200;
    for (let i = 0; i < samples; i++) {
      shuffle(rest);
      const start = 2 * opponents;
      const runout = board.concat(rest.slice(start, start + 5 - board.length));
      const mine = evaluate(own.concat(runout));
      let winners = 1;
      for (let j = 0; j < start; j += 2) {
        const cmp = compare(mine, evaluate(runout.concat(rest[j], rest[j + 1])));
        if (cmp < 0) { winners = 0; break; }
        if (cmp === 0) winners++;
      }
      if (winners) score += 1 / winners;
    }
    return score / samples;
  }
  class Poker {
    constructor(stake, balance, button = 0, deck = shuffle(), count = 2) {
      this.id = 'poker';
      this.stake = stake;
      this.button = button;
      this.stack = Math.min(balance, stake * 20);
      this.deck = deck;
      this.hands = Array.from({ length: count }, () => [deck.pop(), deck.pop()]);
      this.board = [];
      this.round = 0;
      this.out = Array(count).fill(false);
      const small = count === 2 ? button : (button + 1) % count;
      const big = (small + 1) % count;
      this.paid = Array(count).fill(0);
      this.paid[small] = stake / 2;
      this.paid[big] = stake;
      this.bets = [...this.paid];
      this.last = Array(count).fill('');
      this.last[small] = 'Cược nhỏ';
      this.last[big] = 'Cược lớn';
      // The public history records only newly contributed chips, never cards.
      this.log = [
        { round: 0, seat: small, action: 'small', amount: this.paid[small] },
        { round: 0, seat: big, action: 'big', amount: this.paid[big] },
      ];
      this.minRaise = stake;
      this.resetPending();
      this.next(big);
    }
    get pot() {
      return this.paid.reduce((sum, n) => sum + n, 0);
    }
    get cost() {
      return Math.max(...this.bets) - this.bets[this.turn];
    }
    // Equal effective stacks at the beginning of each hand avoid side pots.
    get maxBet() {
      return this.stack - this.paid[this.turn] + this.bets[this.turn];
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
    resetPending() {
      this.pending = new Set(this.paid.keys());
      this.paid.forEach((n, i) => {
        if (this.out[i] || n === this.stack) this.pending.delete(i);
      });
    }
    next(i) {
      const count = this.hands.length;
      // The seat past the end signals a board transition to the animator.
      this.turn = count;
      if (!this.pending.size) return;
      do i = (i + 1) % count;
      while (!this.pending.has(i));
      this.turn = i;
    }
    play(action, amount) {
      const i = this.turn;
      if (i < 0 || !this.pending.has(i)) return;
      const cost = this.cost;
      const paidBefore = this.paid[i];
      let event = action;
      if (action === 'fold') {
        this.out[i] = true;
        this.last[i] = 'Bỏ bài';
      } else if (action === 'raise') {
        if (!this.canRaise || !Number.isInteger(amount) || amount < this.minBet || amount > this.maxBet)
          return;
        const previous = Math.max(...this.bets);
        this.minRaise = amount - previous;
        this.paid[i] += amount - this.bets[i];
        if (!previous) event = 'bet';
        this.last[i] = previous ? 'Tố' : 'Cược';
        this.bets[i] = amount;
        this.resetPending();
      } else if (action === 'call') {
        this.paid[i] += cost;
        this.bets[i] += cost;
        if (!cost) event = 'check';
        this.last[i] = cost ? 'Theo' : 'Xem';
      } else return;
      this.log.push({ round: this.round, seat: i, action: event, amount: this.paid[i] - paidBefore });
      if (action === 'fold' && this.out.filter((x) => !x).length === 1) {
        this.folded = i;
        return this.finish();
      }
      if (this.paid[i] === this.stack) this.last[i] = 'Tất tay';
      this.pending.delete(i);
      this.next(i);
    }
    advance() {
      if (this.turn !== this.hands.length) return;
      if (this.round === 3) return this.finish();
      this.board.push(...this.deck.splice(0, this.round === 0 ? 3 : 1));
      this.round++;
      this.bets.fill(0);
      this.minRaise = this.stake;
      this.resetPending();
      for (const i of this.pending) this.last[i] = '';
      this.next(this.button);
    }
    finish() {
      // Walk clockwise from the button to assign any odd chips in a split pot.
      const live = this.hands
        .map((_, i) => (this.button + 1 + i) % this.hands.length)
        .filter((i) => !this.out[i]);
      this.winners = live;
      if (live.length > 1) {
        const scores = this.hands.map((hand, i) => this.out[i] ? null : evaluate(hand.concat(this.board)));
        const best = live.reduce((a, b) => (compare(scores[a], scores[b]) < 0 ? b : a));
        this.winners = live.filter((i) => compare(scores[i], scores[best]) === 0);
      }
      this.deltas = this.paid.map((n) => 0 - n);
      const share = Math.floor(this.pot / this.winners.length);
      const extra = this.pot % this.winners.length;
      this.winners.forEach((i, j) => {
        this.deltas[i] += share + (j < extra ? 1 : 0);
      });
      this.delta = this.deltas[0];
      this.turn = -1;
    }
    bot() {
      const count = this.hands.length;
      if (this.turn === count) return this.advance();
      if (this.turn <= 0 || !this.pending.has(this.turn)) return;
      const opponents = this.out.filter((folded) => !folded).length - 1;
      const equity = estimateEquity(this.hands[this.turn], this.board, opponents);
      const odds = this.cost / (this.pot + this.cost);
      const taste = Math.random();
      // Last active player clockwise from the dealer acts last after the flop.
      let last = this.button;
      while (this.out[last]) last = (last + count - 1) % count;
      const inPosition = last === this.turn;
      const pressure = this.cost / Math.max(1, this.pot - this.cost);
      const margin = ((this.round === 3 ? 0 : inPosition ? 0.025 : 0.05) +
        Math.min(0.13, pressure * 0.09)) / opponents;
      if (this.cost && equity < odds + margin && equity < 0.5) return this.play('fold');
      const bluff = !this.cost && inPosition && equity < 0.35 && this.round > 0;
      const strong = equity > 0.84;
      const raise = strong ? 0.86 : equity > 0.65 ? 0.52 : bluff ? 0.14 / opponents : 0;
      if (this.canRaise && taste < raise * (this.cost && !strong ? 0.55 : 1)) {
        const unit = this.stake / 2;
        const fraction = strong && this.round > 1 ? 0.85 : inPosition ? 0.5 : 0.65;
        const size = Math.max(...this.bets) + Math.ceil(((this.pot + this.cost) * fraction) / unit) * unit;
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

  // Each successful chop is a distinct transfer, separate from the end-of-hand payout.
  function chopAward(move, table, stake) {
    if(!move?.bomb||!table||!beats(move,table))return null;
    if(table.bomb)return {label:table.name,amount:stake*(table.bomb===3?3:2)};
    if(rank(table.high)!==12||![1,2].includes(table.n))return null;
    return {label:table.n===2?'Đôi heo':table.high%4>=2?'Heo đỏ':'Heo đen',amount:table.cards.reduce((v,c)=>v+stake*(c%4>=2?1:.5),0)};
  }
  // Tới trắng is checked before the first play. Priority follows this list;
  // ties are decided clockwise starting at the original opening seat.
  const whiteLabels=['Sảnh rồng','6 đôi','5 đôi thông','Tứ quý heo','12 lá đồng chất','4 sám','Tứ quý 3 đầu ván','3 đôi thông có 3 bích đầu ván'];
  const whiteRate=5;
  function tienWhite(hand,opening=false){
    if(hand.length!==13||new Set(hand).size!==13||!hand.every(c=>Number.isInteger(c)&&c>=0&&c<52))return null;
    const counts=Array(13).fill(0), suits=Array(4).fill(0);
    for(const c of hand){counts[rank(c)]++;suits[c%4]++;}
    const consecutive=(n)=>counts.slice(0,12).some((_,i)=>i+n<=12&&counts.slice(i,i+n).every(k=>k>=2));
    const checks=[counts.slice(0,12).every(Boolean),counts.reduce((n,c)=>n+Math.floor(c/2),0)>=6,consecutive(5),counts[12]===4,suits.some(n=>n>=12),counts.filter(n=>n>=3).length>=4,opening&&counts[0]===4,opening&&hand.includes(0)&&counts.slice(0,3).every(n=>n>=2)];
    return whiteLabels[checks.indexOf(true)]??null;
  }
  const penaltyLabels=['Heo đen','Heo đỏ','Ba đôi thông','Tứ quý','Bốn đôi thông'];
  // Each remaining card is charged at most once. Find the highest-value
  // partition of the remaining hand into punishable, disjoint combinations.
  function tienRot(hand,stake){
    const groups=Array.from({length:13},()=>[]);
    for(const c of ordered(hand))groups[rank(c)].push(c);
    const memo=new Map();
    function solve(gs){
      const key=gs.map(x=>x.join(',')).join('|');
      if(memo.has(key))return memo.get(key);
      let best=[];
      const value=a=>a.reduce((n,x)=>n+x.amount,0);
      function take(label,cs,units){
        const used=new Set(cs), next=gs.map(x=>x.filter(c=>!used.has(c)));
        const candidate=[{label,cards:cs,amount:stake*units},...solve(next)];
        if(value(candidate)>value(best))best=candidate;
      }
      for(let r=0;r<13;r++){
        if(gs[r].length===4)take('Tứ quý',gs[r],2);
        if(r<12)for(const n of [4,3]){
          if(r+n<=12&&gs.slice(r,r+n).every(x=>x.length>=2))take(n===4?'Bốn đôi thông':'Ba đôi thông',gs.slice(r,r+n).flatMap(x=>x.slice(0,2)),n===4?3:2);
        }
      }
      memo.set(key,best);return best;
    }
    // Keep twos outside the rank-count memo (their value depends on suit).
    const twos=groups[12];groups[12]=[];
    return [...twos.map(c=>({label:c%4>=2?'Heo đỏ':'Heo đen',cards:[c],amount:stake*(c%4>=2?1:.5)})),...solve(groups)];
  }
  // At most 7 units of chops/rot are possible over a 13-card hand.
  // Count mode must also cover all 13 remaining cards.
  const tienMinimum=(stake,mode='round')=>stake*Math.max(whiteRate,mode==='count'?20:8);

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

  // The referee already filtered for strength, suits and the opening 3♠.
  // Complete like-for-like replies only. Chopping with a bomb is an explicit choice.
  function matchingReplies(options, table, card) {
    if (!table || table.n < 2) return [];
    return options
      .filter((m) => m.name === table.name && m.n === table.n && m.cards.includes(card))
      .sort((a, b) => a.high - b.high);
  }

  // A 13-card hand has at most 8192 subsets. Partition each remainder into
  // the fewest legal plays. Always covering its first card avoids permutations.
  function rankPlays(hand, all, legal, danger) {
    if (legal.length < 2) return legal;
    const index = new Map(hand.map((c, i) => [c, 1 << i]));
    const masks = new Map();
    const groups = hand.map(() => []);
    for (const move of all) {
      const mask = move.cards.reduce((m, c) => m | index.get(c), 0);
      masks.set(move, mask);
      groups[31 - Math.clz32(mask & -mask)].push(mask);
    }
    const cache = new Uint8Array(1 << hand.length);
    function minimum(mask) {
      if (!mask || cache[mask]) return cache[mask];
      let best = hand.length;
      for (const part of groups[31 - Math.clz32(mask & -mask)]) {
        if ((part & mask) !== part) continue;
        best = Math.min(best, 1 + minimum(mask ^ part));
        if (best === 1) break;
      }
      return (cache[mask] = best);
    }
    const order = new Map();
    for (const move of legal) {
      const left = minimum((cache.length - 1) ^ masks.get(move));
      const risk = danger && move.n === 1 ? 650 - 10 * move.high : move.high;
      order.set(move, left ? left * 80 + risk + move.bomb * 28 - move.n * 4 : -10000);
    }
    return legal.sort((a, b) => order.get(a) - order.get(b));
  }

  class TienLen {
    constructor(stake, leader = null, deck = shuffle(), count = 4, mode = 'round') {
      this.mode = mode;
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
      this.chopDeltas=Array(count).fill(0);
      this.chops=[];
      this.turns=[];
      this.baseDeltas=null;
      this.rotDeltas=Array(count).fill(0);
      this.whiteDeltas=Array(count).fill(0);
      this.rots=[];
      this.white=null;
      const first=this.turn;
      const candidates=this.hands.map((h,i)=>({i,label:tienWhite(h,this.opening)})).filter(x=>x.label);
      candidates.sort((a,b)=>whiteLabels.indexOf(a.label)-whiteLabels.indexOf(b.label)||(a.i-first+count)%count-(b.i-first+count)%count);
      if(candidates.length){
        const {i,label}=candidates[0];
        this.white={label,cards:this.hands[i].slice(),opening:this.opening};
        this.hands[i]=[];
        this.owner=i;
        this.finish(i);
      }
    }
    finish(i){
      this.baseDeltas=this.hands.map((h,j)=>this.white||j===i?0:-this.stake*(this.mode==='count'?h.length:1));
      this.baseDeltas[i]=-this.baseDeltas.reduce((a,b)=>a+b,0)||0;
      if(this.white){
        this.whiteDeltas=this.hands.map((_,j)=>j===i?this.stake*whiteRate*(this.hands.length-1):-this.stake*whiteRate);
      }else{
        for(let j=0;j<this.hands.length;j++)if(j!==i){
          for(const event of tienRot(this.hands[j],this.stake)){
            this.rotDeltas[j]-=event.amount;this.rotDeltas[i]+=event.amount;
            this.rots.push({...event,from:j,to:i});
          }
        }
      }
      this.deltas=this.baseDeltas.map((n,j)=>n+this.chopDeltas[j]+this.rotDeltas[j]+this.whiteDeltas[j]);
      this.delta=this.deltas[0];
      this.turn=-1;
    }
    legal(m) {
      return (
        this.turn >= 0 &&
        beats(m, this.table) &&
        (!this.opening || m.cards.includes(0)) &&
        m.cards.every((c) => this.hands[this.turn].includes(c))
      );
    }
    mustPass() {
      return this.turn >= 0 && !!this.table && !moves(this.hands[this.turn]).some((m) => this.legal(m));
    }
    options() {
      if (this.turn < 0) return [];
      const hand = this.hands[this.turn];
      const all = moves(hand);
      const danger = this.hands.some((h, i) => i !== this.turn && !this.passed.has(i) && h.length === 1);
      return rankPlays(
        hand,
        all,
        all.filter((m) => this.legal(m)),
        danger
      );
    }
    // A table resumed in the middle of a trick can already have a public lead.
    get publicTurns() {
      return this.turns.length || !this.table ? this.turns : [{i:this.owner, cards:this.table.cards}];
    }
    // Derive trick boundaries and charges from played cards alone. The replay
    // never calls play(), advances the clock, or reads an opponent's hand.
    static review(turns, count, stake) {
      if (!Array.isArray(turns) || turns.length > 52 * count) return null;
      const steps = [], passed = new Set(), seen = new Set();
      const played = Array(count).fill(0);
      let owner = null, table = null, next = null, round = 0, chops = 0;
      for (const entry of turns) {
        if (!entry || !Number.isInteger(entry.i) || entry.i < 0 || entry.i >= count ||
            (next !== null && next !== entry.i) || !Array.isArray(entry.cards) || entry.cards.length > 13)
          return null;
        const {i, cards} = entry;
        for (const c of cards) {
          if (!Number.isInteger(c) || c < 0 || c >= 52 || seen.has(c)) return null;
          seen.add(c);
        }
        const move = cards.length ? combination(cards) : null;
        const step = {i, move, index:steps.length};
        if (cards.length) {
          played[i] += cards.length;
          if (!beats(move, table) || played[i] > 13) return null;
          if (!table) {
            round++;
            step.lead = true;
          } else {
            step.from = owner;
            const award = chopAward(move, table, stake);
            if (award) step.chop = {...award, index:chops++};
          }
          table = move;
          owner = i;
        } else {
          if (!table) return null;
          passed.add(i);
        }
        next = i;
        do next = (next + 1) % count;
        while (passed.has(next));
        if (next === owner) {
          step.opens = owner;
          table = null;
          passed.clear();
        }
        step.round = round;
        steps.push(step);
      }
      return {steps, seen, played, next, owner, table, passed, chops};
    }
    play(cards) {
      const i = this.turn;
      if (i < 0) return;
      const m = cards.length ? combination(cards) : null;
      if (cards.length ? !this.legal(m) : !this.table) return;
      this.turns = this.publicTurns;
      this.turns.push({i, cards:m ? m.cards.slice() : []});
      if (!m) {
        this.passed.add(i);
      } else {
        const chop=chopAward(m,this.table,this.stake);
        if(chop&&this.owner!==null&&this.owner!==i){
          this.chopDeltas[this.owner]-=chop.amount;this.chopDeltas[i]+=chop.amount;
          this.chops.push({from:this.owner,to:i,label:chop.label,amount:chop.amount});
        }
        this.opening = false;
        this.table = m;
        this.owner = i;
        this.hands[i] = this.hands[i].filter((c) => !cards.includes(c));
        if (!this.hands[i].length) {
          this.finish(i);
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
  // Both the local player and the room referee use the same timeout rules.
  function expireTurn(game) {
    const i = game.turn;
    if (i < 0 || !game.hands?.[i]) return;
    if (game.id === 'tienlen') {
      const pass = !!game.table;
      game.play(pass ? [] : [Math.min(...game.hands[i])]);
      return pass ? 'Đã bỏ lượt' : 'Đã đánh lá nhỏ nhất';
    }
    if (game.id === 'poker') {
      const fold = game.cost > 0;
      game.play(fold ? 'fold' : 'call');
      return fold ? 'Đã bỏ bài' : 'Đã xem bài';
    }
    if (game.id === 'xidach') {
      if (i !== 0 && !(game instanceof Duel)) return;
      const before = game.hands[i].length;
      while (game.turn === i) game.play(points(game.hands[i]).total < game.minimum ? 'hit' : 'stand');
      const drawn = game.hands[i].length - before;
      return drawn ? 'Đã rút thêm ' + drawn + ' lá' : 'Đã dằn bài';
    }
  }
  // A single result per table. The saved bet indices are stable across releases.
  const symbols = ['Nai', 'Bầu', 'Cua', 'Cá', 'Gà', 'Tôm'];
  const horses = ['Hồng Vân', 'Sóng Xanh', 'Tia Chớp', 'Bão Tố', 'Lốc Tím', 'Sao Mai'];
  const bass = typeof module === 'undefined' ? BassRules : require('./bass-rules');
  const sumPrizes = [180, 60, 30, 18, 12, 8, 7, 6, 6, 7, 8, 12, 18, 30, 60, 180];
  const faces = [1, 2, 3, 4, 5, 6];
  const spots = {
    taixiu: [
      { name: 'Tài', rate: 1, range: '11–18' },
      { name: 'Xỉu', rate: 1, range: '3–10' },
      { name: 'Chẵn', rate: 1 },
      { name: 'Lẻ', rate: 1 },
      { name: 'Bộ ba bất kỳ', rate: 30 },
      ...sumPrizes.map((rate, i) => ({ name: 'Tổng ' + (i + 3), rate, group: 1, face: i + 3 })),
      ...faces.map((face) => ({ name: 'Đôi ' + face, rate: 10, group: 2, face })),
      ...faces.map((face) => ({ name: 'Ba số ' + face, rate: 180, group: 3, face })),
      ...faces.map((face) => ({ name: 'Mặt ' + face, group: 4, face })),
    ],
    baucua: symbols.map((name) => ({ name })),
    bass: bass.spots,
    duangua: [5, 1].flatMap((rate, group) => horses.map((name, i) => ({ name, rate, group, face: i + 1 }))),
  };
  const isBetting = (id) => typeof id === 'string' && Object.hasOwn(spots, id);
  function randomIndex(size) {
    const word = new Uint16Array(1);
    do crypto.getRandomValues(word);
    while (word[0] >= 65536 - (65536 % size));
    return word[0] % size;
  }
  function drawResult(id) {
    if (id === 'bass') return bass.draw(randomIndex);
    if (id === 'duangua') {
      const entries = faces.slice();
      return faces.map(() => entries.splice(randomIndex(entries.length), 1)[0]);
    }
    return Array.from({ length: 3 }, () => randomIndex(6) + 1);
  }
  function validResult(id, result) {
    if (!Array.isArray(result) || !isBetting(id)) return false;
    if (id === 'bass') return bass.valid(result);
    const race = id === 'duangua';
    return (
      result.length === (race ? 6 : 3) &&
      (!race || new Set(result).size === 6) &&
      Array.from(result).every((n) => faces.includes(n))
    );
  }
  // Rates are net profit, with -1 for a lost chip. A triple also pays its sum and parity.
  function betRates(id, result) {
    const count = (face) => result.filter((n) => n === face).length;
    if (id === 'baucua') return faces.map((n) => count(n) || -1);
    if (id === 'bass') return bass.rates(result);
    if (id === 'duangua')
      return spots.duangua.map((s) => (result.indexOf(s.face) < (s.group ? 3 : 1) ? s.rate : -1));
    const sum = result.reduce((a, b) => a + b, 0);
    const basic = [sum >= 11, sum <= 10, sum % 2 === 0, sum % 2 === 1, new Set(result).size === 1];
    return spots.taixiu.map(({ group, face, rate }, i) => {
      if (group === 4) return count(face) || -1;
      const win =
        group === 1
          ? sum === face
          : group === 2
            ? count(face) >= 2
            : group === 3
              ? count(face) === 3
              : basic[i];
      return win ? rate : -1;
    });
  }
  class BettingGame {
    constructor(id, stake, count = 1) {
      this.id = id;
      this.stake = stake;
      this.bets = Array(count).fill(null);
      if (id === 'bass') this.guesses = Array(count).fill(null);
      this.turn = 0;
    }
    // Bass has no gameplay chip cap; keep calculations within safe integer
    // range even for an online ticket, the largest stake and bonus + guess.
    static chipLimit(id) {
      if (id !== 'bass') return 10;
      const maxPay = Math.max(...bass.ring.map((tile) => tile.pay || 0));
      return Math.floor(Number.MAX_SAFE_INTEGER / (500 * (6 * maxPay + 1)));
    }
    static validBet(id, bet) {
      const cap = BettingGame.chipLimit(id);
      return (
        isBetting(id) &&
        Array.isArray(bet) &&
        // Two-slot Tài xỉu bets are still valid in existing profiles.
        (bet.length === spots[id].length || (id === 'taixiu' && bet.length === 2)) &&
        Array.from(bet).every((n) => Number.isSafeInteger(n) && n >= 0 && n <= cap) &&
        bet.some(Boolean) &&
        bet.reduce((a, b) => a + b, 0) <= cap
      );
    }
    place(i, bet) {
      if (this.turn < 0 || this.bets[i] !== null || !BettingGame.validBet(this.id, bet)) return false;
      this.bets[i] = bet.slice();
      if (this.bets.every(Boolean)) this.finish();
      return true;
    }
    decide(i, side) {
      if (
        this.id !== 'bass' ||
        this.turn !== -1 ||
        this.guesses[i] !== null ||
        this.deltas[i] <= 0 ||
        !['pay', 'small', 'big'].includes(side)
      )
        return false;
      const guess = { side, number: side === 'pay' ? 0 : 1 + randomIndex(13) };
      this.guesses[i] = guess;
      this.deltas[i] *= bass.multiplier(guess);
      this.delta = this.deltas[0];
      return true;
    }
    finish() {
      if (this.turn < 0) return;
      // Keep the dice key on the wire and in older saved histories.
      this.dice = drawResult(this.id);
      const rates = betRates(this.id, this.dice);
      this.deltas = this.bets.map((bet) =>
        bet ? bet.reduce((sum, n, i) => sum + n * rates[i], 0) * this.stake : 0
      );
      this.delta = this.deltas[0];
      this.turn = -1;
    }
  }
  return {
    expireTurn,
    BettingGame,
    isBetting,
    validResult,
    spots,
    horses,
    bass,
    symbols,
    betRates,
    Dice: BettingGame,
    diceRates: betRates,
    ranks,
    suits,
    rank,
    value,
    shuffle,
    points,
    drawRisk,
    estimateEquity,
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
    matchingReplies,
    TienLen,
    chopAward,
    tienMinimum,
    tienWhite,
    tienRot,
    whiteLabels,
    whiteRate,
    penaltyLabels,
  };
})();
if (typeof module !== 'undefined') module.exports = Cards;
