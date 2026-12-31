const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ranks,
  shuffle,
  points,
  drawRisk,
  expireTurn,
  estimateEquity,
  XiDach,
  Poker,
  evaluate,
  compare,
  combination,
  beats,
  moves,
  arrangeHand,
  guideSelection,
  matchingReplies,
  TienLen,
} = require('../games.js');

// Each card is encoded as rank + spades/clubs/diamonds/hearts.
const cards = (text) =>
  text.split(' ').map((s) => 4 * ranks.indexOf(s.slice(0, -1)) + 'scdh'.indexOf(s.at(-1)));
const move = (text) => combination(cards(text));
const poker = (text) => evaluate(cards(text));
const deal = (text) => cards(text).reverse();
function normalTien(...args){
  let g;do{g=new TienLen(...args);}while(g.white&&!args[2]);
  return g;
}

test('Xì dách draw risk counts only unseen cards and allows soft aces', () => {
  assert.equal(drawRisk(cards('10s 6h'), cards('Qd')), Math.round((100 * 29) / 49));
  assert.equal(drawRisk(cards('As 3h'), cards('7d')), 0);
  assert.equal(drawRisk(cards('10s Kh'), cards('Ac')), Math.round((100 * 46) / 49));
});

test('Poker equity counts ties as half and covers the entire river range', () => {
  assert.equal(estimateEquity(cards('3s 4h'), cards('10d Jd Qd Kd Ad')), 0.5);
  assert.equal(estimateEquity(cards('Ad 4h'), cards('10d Jd Qd Kd 5c')), 1);
});

test('Tiến lên preserves the second straight and defends against a last card', () => {
  const table = normalTien(100, 0);
  table.hands = [cards('3s 4s 5s 5h 6s 7h 8c 9s'), [null, null]];
  const best = table.options()[0];
  const rest = table.hands[0].filter((c) => !best.cards.includes(c));
  assert.equal(best.name, 'Sảnh');
  assert.equal(combination(rest).name, 'Sảnh');
  table.hands = [cards('3s 8d Kh'), [null, null]];
  assert.deepEqual(table.options()[0].cards, cards('3s'));
  table.hands[1].pop();
  assert.deepEqual(table.options()[0].cards, cards('Kh'));
  table.hands[0] = cards('3s 4s 5s');
  assert.equal(table.options()[0].n, 3);
});

test('shuffled deck contains the 52 different cards', () => {
  assert.deepEqual(
    shuffle().sort((a, b) => a - b),
    Array.from({ length: 52 }, (_, i) => i)
  );
});

test('Xì dách ranks special hands and minimizes excess when counting aces', () => {
  const descending = [
    'As Ac',
    'Ah 10h',
    '2s 2c 3s 3h 4s',
    '2d 3h 4c 5s 6h',
    'As 5s 5d',
    'Qc 9s',
    'Jd 5d 7s',
  ];
  const scores = descending.map((s) => points(cards(s)).score);
  assert.ok(scores.slice(1).every((n, i) => n < scores[i]));
  assert.equal(points(cards('As 5h 6s')).total, 21);
  assert.equal(points(cards('As 7d 8h')).total, 16);
  assert.equal(points(cards('As 4h 5d')).total, 20);
  assert.equal(points(cards('As Ac Ah')).total, 21);
});
test('Xì dách prevents standing under 16 and draws to 17 for the house', () => {
  const g = new XiDach(100, deal('8s 5h 10c 3c 6s 4d'));
  g.play('stand');
  assert.equal(g.turn, 0);
  g.play('hit');
  g.play('stand');
  while (g.turn === 1) g.bot();
  assert.equal(g.delta, 100);
  assert.equal(points(g.hands[1]).total, 17);
});

test('Xì dách uses flexible aces through three cards, then counts every ace as one', () => {
  for (const [hand, total] of [
    ['As 3d', 14],
    ['As 3d 4h', 18],
    ['As 5d 6h', 21],
    ['As 7d 9h', 17],
    ['As 3d 4h 2c', 10],
    ['As 3d 4h Ac', 9],
    ['As 3d 4h Ac Ah', 10],
  ])
    assert.equal(points(cards(hand)).total, total);
  const g = new XiDach(100, deal('As 3d Qc 9s 4h 2c 5s'));
  g.play('hit');
  assert.equal(g.canStand, true);
  g.play('hit');
  assert.equal(g.canStand, false);
  g.play('stand');
  assert.equal(g.turn, 0);
  expireTurn(g);
  assert.equal(g.turn, 1);
  assert.equal(points(g.hands[0]).label, 'Ngũ linh · 15');
});

test('timeouts stand when legal, draw when short and never skip the dealer', () => {
  const g = new XiDach(100, deal('4s 5s As 3h 7s 3c'));
  expireTurn(g);
  assert.equal(points(g.hands[0]).total, 16);
  assert.equal(g.turn, 1);
  while (g.turn === 1) g.bot();
  assert.equal(points(g.hands[1]).total, 17);
  assert.equal(g.delta, -100);
  const stand = new XiDach(100, deal('10s 9s 7h 6h'));
  expireTurn(stand);
  assert.equal(stand.hands[0].length, 2);
  assert.equal(stand.turn, 1);
});

test('timed-out Poker checks for free and folds when there is a cost', () => {
  const fold = new Poker(100, 2000);
  expireTurn(fold);
  assert.equal(fold.folded, 0);
  assert.equal(fold.delta, -50);
  const check = new Poker(100, 2000, 1);
  check.play('call');
  assert.equal(check.turn, 0);
  expireTurn(check);
  assert.equal(check.last[0], 'Xem');
  assert.equal(check.out[0], false);
});

test('Tiến lên timeout leads lowest, passes in response and respects legal bombs', () => {
  const g = normalTien(100, 0);
  g.hands = [cards('7d 3s'), cards('4s 5c')];
  assert.equal(g.mustPass(), false);
  expireTurn(g);
  assert.deepEqual(g.table.cards, cards('3s'));
  assert.equal(g.mustPass(), false);
  expireTurn(g);
  assert.equal(g.turn, 0);
  assert.equal(g.table, null);
  g.table = move('2h');
  assert.equal(g.mustPass(), true);
  for (const hand of ['4s 4c 4d 4h', '3s 3h 4s 4h 5s 5h']) {
    g.hands[0] = cards(hand);
    assert.equal(g.mustPass(), false);
  }
});
test('Xì dách handles naturals, draws, busts, and a five-card hand', () => {
  for (const [deck, expect] of [
    ['As Ad Ah Kc', 100],
    ['10c As Kh Ad', 0],
    ['7c 5s 5d 6s 10c 7s', -100],
    ['2c 2h 10s 10h 3s 3d 4h', 100],
  ]) {
    const g = new XiDach(100, deal(deck));
    while (g.turn === 0) g.play('hit');
    while (g.turn === 1) g.bot();
    assert.equal(g.delta, expect);
  }
});

test('Xì dách reveals A + 3 at 14 after a bust of 23 and draws before settling', () => {
  const g = new XiDach(100, deal('Jh 5d As 3s 8d 3c'));
  g.play('hit');
  assert.equal(points(g.hands[0]).total, 23);
  g.bot();
  assert.equal(g.hidden, false);
  assert.equal(points(g.hands[1]).total, 14);
  assert.equal(g.turn, 1);
  assert.equal(g.delta, undefined);
  g.bot();
  assert.equal(points(g.hands[1]).total, 17);
  assert.equal(g.delta, undefined);
  g.bot();
  assert.equal(g.turn, -1);
  assert.equal(g.delta, -100);
});

test('Xì dách after a bust still respects 17, five cards, and a second bust', () => {
  for (const [deck, length, total, delta] of [
    ['Jh 5d 9d 8s 8d', 2, 17, -100],
    ['Jh 5d 9d 7s 8d 6d', 3, 22, 0],
    ['Jh 5d 2h 2s 8d 3h 3c 3d', 5, 13, -100],
    ['Jh 5d As 3s 8d 9h 5h', 4, 18, -100],
  ]) {
    const g = new XiDach(100, deal(deck));
    g.play('hit');
    for (let i = 0; i < 5 && g.turn === 1; i++) g.bot();
    assert.equal(g.turn, -1);
    assert.equal(g.hands[1].length, length);
    assert.equal(points(g.hands[1]).total, total);
    assert.equal(g.delta, delta);
  }
});

test('poker evaluates seven cards including wheel, double trips, flush kickers and three pairs', () => {
  const examples = [
    ['As Ks Qs Js 10s 2d 9s', [8, 14]],
    ['Ah 2h 3h 4h 5h 6s 10s', [8, 5]],
    ['As Ac Ad Ah 10c 2d Qh', [7, 14, 12]],
    ['3s 3h 3c Kh Ks Kd 4s', [6, 13, 3]],
    ['2h 6h 5h Qh Ah 7h Ac', [5, 14, 12, 7, 6, 5]],
    ['2s 3h 4c 5s Kh Ah 2d', [4, 5]],
    ['2s 3h 4c 5s 6h Ah 2d', [4, 6]],
    ['As Js Jc Kc Jh 4s 3h', [3, 11, 14, 13]],
    ['Ac Ah Kd Kh 7d 7s 5c', [2, 14, 13, 7]],
    ['As 2h 2c 9d Kc Jh 3s', [1, 2, 14, 13, 11]],
    ['As 10h 2c 9d Kc Jh 3s', [0, 14, 13, 11, 10, 9]],
  ];
  for (const [s, hand] of examples) assert.deepEqual(poker(s), hand, s);
  assert.equal(compare(poker('As Ah 3h 5s 10s 9s 2d'), poker('Ad Ac 4s 5s 10s 9s 2d')), 0);
});
test('poker respects position, preflop big blind option and legal raise size', () => {
  const g = new Poker(100, 10000);
  assert.equal(g.pot, 150);
  g.play('call');
  assert.equal(g.turn, 1);
  g.play('raise', 199);
  assert.equal(g.turn, 1);
  g.play('raise', 350);
  assert.equal(g.cost, 250);
  assert.equal(g.minBet, 600);
  g.play('call');
  g.bot();
  assert.equal(g.board.length, 3);
  assert.equal(g.pot, 700);
  assert.equal(g.turn, 1);
  g.play('call');
  g.play('raise', 500);
  g.play('fold');
  assert.equal(g.delta, 350);
});
test('poker all-in shows five cards and splits a tied pot', () => {
  const g = new Poker(100, 128, 0, cards('10s Js Qs Ks As 2d 4c 6d 8h'));
  assert.equal(g.minBet, 128);
  g.play('raise', 128);
  assert.equal(g.canRaise, false);
  g.play('call');
  for (let i = 0; i < 4; i++) g.bot();
  assert.equal(g.turn, -1);
  assert.equal(g.board.length, 5);
  assert.equal(g.delta, 0);
});
test('Tiến lên enforces combination lengths, suits, no twos in runs and chặt rules', () => {
  assert.equal(move('Qs Ks As 2c'), null);
  assert.equal(move('3h 3h'), null);
  assert.ok(beats(move('3h'), move('3d')));
  assert.ok(!beats(move('6h 7h 8h'), move('3c 4s 5c 6d')));
  const three = move('5s 5h 6s 6c 7s 7c');
  const four = move('3s 3h 4s 4h 5s 5h 6s 6h');
  const quad = move('3s 3c 3h 3d');
  assert.ok(beats(three, move('2h')));
  assert.ok(!beats(three, move('2d 2h')));
  assert.ok(beats(quad, move('2d 2h')));
  assert.ok(beats(quad, three));
  assert.ok(beats(four, quad));
  assert.ok(!beats(quad, four));
});
test('Tiến lên opening and passed seats reset only when a trick ends', () => {
  const g = normalTien(100,null);
  g.hands=Array.from({length:4},(_,i)=>Array.from({length:13},(_,j)=>i*13+j));
  g.turn=0;g.opening=true;
  assert.equal(g.turn, 0);
  g.play([1]);
  g.play([]);
  assert.equal(g.turn, 0);
  g.play([0]);
  g.play([]);
  g.play([26]);
  g.play([]);
  g.play([]);
  assert.equal(g.turn, 2);
  assert.equal(g.table, null);
  assert.equal(g.passed.size, 0);
});
test('Tiến lên suggestions enumerate every legal subset including all runs', () => {
  const hand = cards('3c 3d 4s 4c 5d 5s 6c 6s 6d 6h 7d 8c 9c');
  const all = new Set();
  for (let mask = 1; mask < 8192; mask++) {
    const subset = hand.filter((_, i) => mask & (1 << i));
    const m = combination(subset);
    if (m) all.add(m.cards.join());
  }
  assert.deepEqual(new Set(moves(hand).map((m) => m.cards.join())), all);
});
test('Tiến lên highlights all and only legal completions of the selected cards', () => {
  const g = normalTien(100, 0);
  g.hands[0] = cards('3s 4c 5h 6c 6d 6h 7d 8s 10c Jd Qh Ac 2s');
  const picked = cards('6d');
  const { next, suggestions } = guideSelection(g.options(), picked);
  assert.deepEqual(next, new Set(cards('3s 4c 5h 6c 6h 7d 8s')));
  assert.deepEqual(
    suggestions.map((m) => m.name),
    ['Đôi', 'Bộ ba', 'Sảnh']
  );
  assert.deepEqual(suggestions[2].cards, cards('3s 4c 5h 6d 7d 8s'));
  assert.ok(suggestions.every((m) => g.legal(m) && m.cards.includes(picked[0])));

  g.opening = true;
  assert.deepEqual(guideSelection(g.options(), []).next, new Set(cards('3s 4c 5h 6c 6d 6h 7d 8s')));
  assert.ok(guideSelection(g.options(), picked).matches.every((m) => m.cards.includes(0)));
  assert.deepEqual(guideSelection(g.options(), cards('6d 6h')).matches, []);
  g.opening = false;
  g.table = move('5s 5d');
  assert.deepEqual(guideSelection(g.options(), []).next, new Set(cards('6c 6d 6h')));
  assert.deepEqual(guideSelection(g.options(), picked).next, new Set(cards('6c 6h')));
  assert.deepEqual(guideSelection(g.options(), cards('6c 6h')).suggestions, []);
  g.table = move('2h');
  assert.deepEqual(guideSelection(g.options(), []).next, new Set());
});

test('Tiến lên suggestions observe straight length, high suits and bombs', () => {
  const g = normalTien(100, 0);
  g.hands[0] = cards('4s 4c 5c 5d 6s 6h 8c 8s 8d 8h 10s Jc 2s');
  g.table = move('4d 5s 6d');
  assert.deepEqual(guideSelection(g.options(), cards('4s')).next, new Set(cards('5c 5d 6h')));
  g.table = move('2h');
  assert.deepEqual(
    guideSelection(g.options(), cards('5c')).suggestions[0].cards,
    cards('4s 4c 5c 5d 6s 6h')
  );
  g.table = move('2h 2d');
  assert.deepEqual(guideSelection(g.options(), []).next, new Set(cards('8s 8c 8d 8h')));
});

test('Tiến lên tapping a card selects a legal pair and keeps alternative suits available', () => {
  const g = normalTien(100, 0);
  g.hands[0] = cards('4s 4d 6c 6d 6h 8s 8d');
  g.table = move('5s 5d');
  const replies = (card) => matchingReplies(g.options(), g.table, cards(card)[0]);
  assert.deepEqual(replies('6d'), [move('6c 6d'), move('6d 6h')]);
  assert.deepEqual(replies('4s'), []);
  assert.deepEqual(replies('8s'), [move('8s 8d')]);
  g.table = move('5s 5c 5d');
  assert.deepEqual(replies('6d'), [move('6c 6d 6h')]);
  g.table = move('5s');
  assert.deepEqual(replies('6d'), []);
  g.table = null;
  assert.deepEqual(replies('6d'), []);
});

test('Tiến lên one-tap replies respect straight length, suits and consecutive pairs', () => {
  const g = normalTien(100, 0);
  g.hands[0] = cards('4s 4c 5c 5d 6s 6h 7c');
  g.table = move('4d 5s 6d');
  const replies = (card) => matchingReplies(g.options(), g.table, cards(card)[0]);
  assert.deepEqual(replies('4c'), [move('4c 5c 6h'), move('4c 5d 6h')]);
  assert.deepEqual(replies('6s'), [move('5c 6s 7c'), move('5d 6s 7c')]);
  g.table = move('3s 3c 4d 4h 5s 5h');
  assert.deepEqual(replies('5d'), [move('4s 4c 5c 5d 6s 6h')]);
});

test('Tiến lên chopping a pair of twos stays a manual choice', () => {
  const g = normalTien(100, 0);
  g.hands[0] = cards('8s 8c 8d 8h');
  g.table = move('2d 2h');
  const options = g.options();
  assert.deepEqual(matchingReplies(options, g.table, cards('8s')[0]), []);
  assert.deepEqual(guideSelection(options, cards('8s')).suggestions, [move('8s 8c 8d 8h')]);
});

test('Tiến lên grouping is deterministic and never changes the hand used by the referee', () => {
  const original = 'Qd 5c 9h 4d 5s 6s 9d 2h Ac Jc 3h 4s Ks';
  const hand = cards(original);
  assert.deepEqual(arrangeHand(hand, 'rank'), cards('3h 4s 4d 5s 5c 6s 9d 9h Jc Qd Ks Ac 2h'));
  assert.deepEqual(arrangeHand(hand, 'descending'), arrangeHand(hand, 'rank').reverse());
  assert.deepEqual(arrangeHand(hand, 'pairs'), cards('4s 4d 5s 5c 9d 9h 3h 6s Jc Qd Ks Ac 2h'));
  assert.deepEqual(arrangeHand(hand, 'runs'), cards('3h 4s 5s 6s Jc Qd Ks Ac 4d 5c 9d 9h 2h'));
  assert.deepEqual(arrangeHand(hand, 'suit'), cards('4s 5s 6s Ks 5c Jc Ac 4d 9d Qd 3h 9h 2h'));
  assert.deepEqual(hand, cards(original));
});

test('automated hands finish, settle once and maintain valid chip balances', () => {
  for (let i = 0; i < 50; ++i) {
    for (const g of [new TienLen(100), new XiDach(100), new Poker(100, 10000, i % 2)]) {
      for (let steps = 0; g.turn >= 0 && steps < 220; steps++) {
        if (g.turn > 0) g.bot();
        else if (g.id === 'tienlen') g.play(g.options()[0]?.cards || []);
        else if (g.id === 'xidach') g.play(g.canStand ? 'stand' : 'hit');
        else g.play('call');
      }
      assert.equal(g.turn, -1);
      const delta = g.delta;
      g.bot();
      assert.equal(g.delta, delta);
      assert.ok(Number.isFinite(delta) && Math.abs(delta) <= (g.id==='tienlen'?2400:2000));
      if (g.id === 'tienlen') assert.equal(g.hands[g.owner].length, 0);
      if (g.id === 'poker' && g.folded === undefined) assert.equal(g.paid[0], g.paid[1]);
    }
  }
});
test('poker highlights exactly a best five at showdown, including a shared board', () => {
  const { bestFive } = require('../games');
  const board = cards('10s Js Qs Ks As');
  assert.deepEqual(bestFive(cards('6h 3c').concat(board)), board);
  for (let i = 0; i < 300; i++) {
    const seven = shuffle().slice(0, 7);
    const five = bestFive(seven);
    assert.equal(five.length, 5);
    assert.deepEqual(evaluate(five), evaluate(seven));
  }
});

test('Tài xỉu counts all 216 rolls and pays triples alongside every matching side bet', () => {
  const { betRates, spots } = require('../games');
  const totals = [0, 0, 0, 0, 0];
  assert.equal(spots.taixiu.length, 39);
  for (let i = 1; i <= 6; i++)
    for (let j = 1; j <= 6; j++)
      for (let k = 1; k <= 6; k++) {
        const roll = [i, j, k];
        const sum = i + j + k;
        const rates = betRates('taixiu', roll);
        assert.deepEqual(rates.slice(0, 2), sum > 10 ? [1, -1] : [-1, 1]);
        assert.deepEqual(rates.slice(2, 4), sum % 2 ? [-1, 1] : [1, -1]);
        assert.equal(rates[4], i === j && j === k ? 30 : -1);
        totals.forEach((_, n) => {
          if (rates[n] > 0) totals[n]++;
        });
        assert.equal(rates.slice(5, 21).filter((n) => n > 0).length, 1);
        assert.ok(rates[sum + 2] > 0);
        for (let n = 1; n <= 6; n++) {
          const hits = roll.filter((x) => x === n).length;
          assert.equal(rates[20 + n], hits >= 2 ? 10 : -1);
          assert.equal(rates[26 + n], hits === 3 ? 180 : -1);
          assert.equal(rates[32 + n], hits || -1);
        }
      }
  assert.deepEqual(totals, [108, 108, 108, 108, 6]);
});

test('Tài 5-5-5 pays 1,500 on an old saved ticket and settles each new bet once', (t) => {
  const { BettingGame } = require('../games');
  t.mock.method(crypto, 'getRandomValues', (array) => array.fill(4));
  const g = new BettingGame('taixiu', 500, 3);
  const ticket = Array(39).fill(0);
  for (const i of [0, 1, 3, 4, 17, 25, 31, 37]) ticket[i] = 1;
  assert.ok(g.place(0, [3, 0]));
  assert.ok(g.place(1, ticket));
  assert.ok(g.place(2, [0, 3]));
  g.finish();
  assert.deepEqual(g.dice, [5, 5, 5]);
  assert.deepEqual(g.deltas, [1500, 500 * (1 - 1 + 1 + 30 + 18 + 10 + 180 + 3), -1500]);
  assert.equal(g.place(0, [3, 0]), false);
});

test('Bass follows the cabinet order with a large and mini tile for every key', () => {
  const { bass, betRates, validResult } = require('../games');
  assert.deepEqual(
    bass.keys.map((i) => bass.spots[i].big),
    [120, 40, 30, 20, 20, 15, 10, 5]
  );
  assert.equal(bass.ring.length, 24);
  const stops = new Set();
  let offset = 0;
  for (const [i, tile] of bass.ring.entries()) {
    const result = bass.draw((size) => (size === 9877 ? offset : 0));
    assert.equal(result[0], i);
    stops.add(i);
    offset += tile.weight;
    if (tile.bonus) {
      assert.equal(bass.valid([i]), false);
      continue;
    }
    assert.ok(validResult('bass', [i]));
    const rates = betRates('bass', [i]);
    assert.equal(rates.filter((n) => n > 0).length, 1);
    assert.equal(rates[tile.id], tile.pay - 1);
  }
  assert.equal(offset, 9877);
  assert.equal(stops.size, 24);
  for (const i of bass.keys) {
    const tiles = bass.ring.filter((t) => t.id === i);
    assert.ok(tiles.some((t) => !t.small));
    assert.equal(tiles.find((t) => t.small).pay, i === 7 ? 50 : 3);
  }
  for (const result of [
    [-1],
    [24],
    [1, 2],
    [1.2],
    [],
    [9],
    [9, 9],
    [21, 9],
    [9, 2, 2],
    [21, 1, 2, 3, 4],
    [21, 22, -1],
  ])
    assert.ok(!validResult('bass', result));
});

test('Bass draws 1-3 distinct extra lamps and sums each return before deducting the bet', () => {
  const { bass } = require('../games');
  for (const stop of [9, 21]) {
    for (let n = 1; n <= 3; n++) {
      const draws = [bass.ring.slice(0, stop).reduce((sum, t) => sum + t.weight, 0), n - 1, 0, 0, 0];
      const result = bass.draw(() => draws.shift());
      assert.ok(bass.valid(result));
      assert.equal(result.length, n + 1);
      assert.equal(result[0], stop);
      assert.equal(new Set(result).size, result.length);
    }
  }
  const rates = bass.rates([9, 4, 5, 3]);
  assert.deepEqual(rates, [-1, 7, -1, -1, -1, -1, -1, 119]);
});

test('Bass allows one optional guess on profit only. Seven misses both ranges', (t) => {
  const { BettingGame } = require('../games');
  const random = t.mock.method(crypto, 'getRandomValues', (a) => a.fill(0));
  for (const side of ['small', 'big', 'pay']) {
    for (const n of [1, 6, 7, 8, 13]) {
      const g = new BettingGame('bass', 100, 2);
      random.mock.mockImplementation((a) => a.fill(0));
      assert.ok(!g.decide(0, side));
      g.place(0, [0, 0, 1, 0, 0, 0, 0, 0]);
      g.place(1, [0, 1, 0, 0, 0, 0, 0, 0]);
      assert.equal(g.delta, 900);
      assert.ok(!g.decide(0, 'other'));
      assert.ok(!g.decide(1, side));
      random.mock.mockImplementation((a) => a.fill(n - 1));
      assert.ok(g.decide(0, side));
      const expected = side === 'pay' ? 900 : (side === 'small' ? n <= 6 : n >= 8) ? 1800 : 0;
      assert.deepEqual(g.deltas, [expected, -100]);
      assert.ok(!g.decide(0, 'small'));
      assert.equal(g.delta, expected);
    }
  }
  assert.ok(!new BettingGame('taixiu', 100).decide(0, 'pay'));
});

test('Horse tickets distinguish the winner, podium, and misses', () => {
  const { betRates, validResult, BettingGame } = require('../games');
  assert.deepEqual(betRates('duangua', [5, 1, 6, 4, 2, 3]), [-1, -1, -1, -1, 5, -1, 1, -1, -1, -1, 1, 1]);
  assert.ok(!validResult('duangua', [1, 2, 3, 4, 5, 5]));
  assert.ok(!validResult('duangua', [1, 2, 3, 4, 5, 7]));
  for (const id of ['taixiu', 'bass', 'duangua']) {
    const g = new BettingGame(id, 100);
    assert.equal(g.place(0, [1]), false);
    assert.equal(g.place(0, Array(39).fill(1)), false);
    g.finish();
    assert.ok(validResult(id, g.dice));
    assert.equal(g.delta, 0);
  }
});

test('Bầu cua pays repeated symbols, deducts misses and enforces the chip cap', () => {
  const { diceRates, Dice } = require('../games');
  assert.deepEqual(diceRates('baucua', [3, 3, 5]), [-1, -1, 2, -1, 1, -1]);
  assert.deepEqual(diceRates('baucua', [2, 2, 2]), [-1, 3, -1, -1, -1, -1]);
  for (const bad of [[], [1, 0], [0, 0, 0, 0, 0, 0], [1, 2, 3, 4, 1, 0], null])
    assert.equal(Dice.validBet('baucua', bad), false);
  const g = new Dice('baucua', 500);
  assert.equal(g.place(0, [1, 1, 1, 1, 1, 5]), true);
  const result = diceRates(g.id, g.dice).reduce((sum, n, i) => sum + n * g.bets[0][i], 0);
  assert.equal(g.delta, result * 500);
  assert.equal(g.place(0, [1, 0, 0, 0, 0, 0]), false);
});

test('Tiến lên pays each chop separately by the defeated combination', () => {
  const {chopAward}=require('../games');
  const three=move('3s 3c 4s 4d 5s 5h'), quad=move('6s 6c 6d 6h'), four=move('7s 7c 8s 8c 9s 9c 10s 10c');
  assert.deepEqual(chopAward(three,move('2s'),100),{label:'Heo đen',amount:50});
  assert.deepEqual(chopAward(three,move('2h'),100),{label:'Heo đỏ',amount:100});
  assert.deepEqual(chopAward(quad,move('2s 2h'),100),{label:'Đôi heo',amount:150});
  assert.equal(chopAward(three,move('2s 2h'),100),null);
  assert.equal(chopAward(move('2h'),move('2s'),100),null);
  assert.equal(chopAward(quad,three,100).amount,200);
  assert.equal(chopAward(four,quad,100).amount,200);
  const higher=move('8d 8h 9d 9h 10d 10h Jd Jh');
  assert.equal(chopAward(higher,four,100).amount,300);
  for(const mode of ['round','count']){
    const g=normalTien(100,0,undefined,4,mode);
    g.hands=[cards('2h Ac'),[...three.cards,...cards('Kd')],[...quad.cards,...cards('Qh')],four.cards.slice()];
    g.play(cards('2h'));g.play(three.cards);g.play(quad.cards);g.play(four.cards);
    assert.equal(g.turn,-1);assert.equal(g.owner,3);
    assert.deepEqual(g.chopDeltas,[-100,-100,0,200]);
    assert.deepEqual(g.chops.map(x=>x.amount),[100,200,200]);
    assert.equal(g.deltas.reduce((a,b)=>a+b,0),0);
    assert.deepEqual(g.deltas,g.baseDeltas.map((x,i)=>x+g.chopDeltas[i]+g.rotDeltas[i]+g.whiteDeltas[i]));
    const prev=g.chops.length;g.play(four.cards);assert.equal(g.chops.length,prev);
  }
});

test('Tiến lên recognizes every instant-win pattern, with opening-only exceptions',()=>{
  const {tienWhite}=require('../games');
  const examples=[
    ['Sảnh rồng','3s 4c 5d 6h 7s 8c 9d 10h Js Qc Kd Ah 2s'],
    ['6 đôi','3s 3c 5s 5c 7s 7c 9s 9c Js Jc Ks Kc 2h'],
    ['5 đôi thông','3s 3c 4s 4c 5s 5c 6s 6c 7s 7c 9h Jd Ah'],
    ['Tứ quý heo','2s 2c 2d 2h 3h 4s 5d 6c 8h 9s Jd Qc Kh'],
    ['12 lá đồng chất','3s 4s 5s 6s 7s 8s 9s 10s Js Qs Ks 2s 7h'],
    ['4 sám','3s 3c 3d 5s 5c 5d 7s 7c 7d 9s 9c 9d Ah'],
    ['Tứ quý 3 đầu ván','3s 3c 3d 3h 4s 5d 7c 8h 9s Js Qd Kc 2h',true],
    ['3 đôi thông có 3 bích đầu ván','3s 3c 4s 4c 5s 5c 7d 8h 9s Js Qd Kc 2h',true]
  ];
  for(const [label,hand,opening=false] of examples){
    assert.equal(tienWhite(cards(hand),opening),label);
    if(opening)assert.equal(tienWhite(cards(hand),false),null);
  }
  assert.equal(tienWhite(cards('3s 4c 5d 6h 7s 8c 10d Js Qc Kd Ah 2s 2h')),null);
  assert.equal(tienWhite(Array(13).fill(0),true),null);
});
test('Tiến lên white win settles automatically once, separately from normal and rot payouts',()=>{
  const {whiteRate}=require('../games');
  const h=cards('3s 4c 5d 6h 7s 8c 9d 10h Js Qc Kd Ah 2s');
  const other=cards('3h 4h 5h 6c 7d 8d 9s 10c Jd Qs Kh As 2h');
  // The second hand also has a dragon. In equal priority the original opening seat wins.
  const deck=h.concat(other), g=new TienLen(100,0,deck.slice(),2,'count');
  assert.equal(g.turn,-1);assert.equal(g.owner,0);assert.equal(g.white.label,'Sảnh rồng');
  assert.deepEqual(g.white.cards,h.slice().sort((a,b)=>a-b));
  assert.deepEqual(g.baseDeltas,[0,0]);assert.deepEqual(g.rotDeltas,[0,0]);assert.deepEqual(g.chopDeltas,[0,0]);
  assert.deepEqual(g.deltas,[100*whiteRate,-100*whiteRate]);
  g.play(h);g.bot();assert.equal(g.delta,100*whiteRate);
  const g2=new TienLen(100,1,deck,2,'round');assert.equal(g2.owner,1);
});
test('Tiến lên rot charges distinct residual cards only and adds the base amount once',()=>{
  const {tienRot,tienMinimum}=require('../games');
  const h=cards('3s 3c 3d 3h 4s 4c 5s 5c 6s 6c 2s 2h');
  const rot=tienRot(h,100);
  assert.equal(rot.reduce((n,r)=>n+r.amount,0),550); // quad + 3-pair run + two different twos
  assert.equal(new Set(rot.flatMap(r=>r.cards)).size,rot.flatMap(r=>r.cards).length);
  assert.equal(tienRot(cards('2s 2c 2d 2h'),100).reduce((n,r)=>n+r.amount,0),300);
  assert.equal(tienRot(cards('4s 4c 5s 5c 6s 6c 7s 7c'),100)[0].label,'Bốn đôi thông');
  for(const mode of ['round','count']){
    const g=normalTien(100,0,undefined,2,mode);g.hands=[cards('As'),h.slice()];
    g.play(cards('As'));assert.equal(g.turn,-1);
    const base=mode==='count'?100*h.length:100;
    assert.deepEqual(g.baseDeltas,[base,-base]);
    assert.deepEqual(g.rotDeltas,[550,-550]);
    assert.deepEqual(g.deltas,[base+550,-base-550]);
    assert.ok(-g.deltas[1]<=tienMinimum(100,mode));
    g.play(cards('As'));assert.equal(g.rots.length,rot.length);
  }
});
