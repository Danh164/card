'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const file = name => fs.readFileSync(path.join(__dirname, '..', name + '.js'), 'utf8');

function table() {
  const draws = [2, 2, 4]; // zero-based Cua, Cua, Gà
  const ctx = vm.createContext({
    BassRules: require('../bass-rules'), Rooms: require('../rooms'),
    crypto: { getRandomValues(word) { word[0] = draws.shift(); return word; } },
    profile: { coins: 1000, lastDiceBets: {}, motion: true },
    main: { querySelector: () => node, classList: { contains: () => false } },
    online: false, money: String, button: () => '', sound() {}, notify() {}, updateGame() {},
  });
  const node = { dataset: {}, querySelector: () => node, insertAdjacentHTML() {} };
  vm.runInContext([file('games'), file('crab'), file('dice'), `
    this.game = new Cards.BettingGame('baucua', 100);
    this.crab = crabTable;
    this.click = diceTable.click;
  `].join('\n'), ctx);
  ctx.crab.board = (_, bet, editable, move, open) => {
    ctx.bet = [...bet];
    ctx.move = move;
    ctx.open = open;
  };
  return ctx;
}

test('Transfers move one chip at the cap. Adding another and undoing keep the original order', () => {
  const m = table();
  m.profile.lastDiceBets.baucua = { stake: 100, bet: [0, 0, 8, 2, 0, 0] };
  m.click('dice-repeat');
  m.move(2, 3);
  assert.deepEqual(m.bet, [0, 0, 7, 3, 0, 0]);
  m.click('dice-pick', 1);
  assert.deepEqual(m.bet, [0, 0, 7, 3, 0, 0]);
  m.click('dice-undo');
  assert.deepEqual(m.bet, [0, 0, 8, 2, 0, 0]);
  m.click('dice-undo');
  m.move(2, 3);
  m.click('dice-pick', 3);
  assert.deepEqual(m.bet, [0, 0, 7, 3, 0, 0]);
  m.click('dice-undo');
  assert.deepEqual(m.bet, [0, 0, 7, 2, 0, 0]);
  m.click('dice-undo');
  assert.deepEqual(m.bet, [0, 0, 8, 1, 0, 0]);
  for (const [from, to] of [[0, 1], [2, 2], [2, 6], [2, -1], [2, 3.5]]) m.move(from, to);
  assert.deepEqual(m.bet, [0, 0, 8, 1, 0, 0]);
  m.move(2, 1);
  m.click('dice-clear');
  m.click('dice-undo');
  assert.deepEqual(m.bet, [0, 0, 0, 0, 0, 0]);
  m.open();
  assert.equal(m.game.bets[0], null);
});

test('One chip on Cua and one on Cá nets one chip for Cua, Cua, Gà. Locked chips cannot move', () => {
  const m = table();
  m.click('dice-pick', 2);
  m.click('dice-pick', 2);
  m.move(2, 3);
  m.open();
  assert.deepEqual([...m.game.dice], [3, 3, 5]);
  assert.equal(m.game.delta, m.game.stake);
  m.move(3, 2);
  m.click('dice-clear');
  m.open();
  assert.deepEqual([...m.game.bets[0]], [0, 0, 1, 1, 0, 0]);
  assert.equal(m.game.delta, 100);
});

function reveal(rolling) {
  const m = table();
  const counters = Array.from({length: 6}, () => ({}));
  const rect = () => ({top: 10, left: 10, width: 50, height: 50});
  const tiles = counters.map((counter, i) => ({
    dataset: { i }, getBoundingClientRect: rect, classList: { add() {} }, querySelector: () => counter,
  }));
  const arena = {
    isConnected: true, style: { setProperty() {} }, getBoundingClientRect: rect,
    querySelectorAll: () => tiles, querySelector: () => ({ remove() {} }),
    append() { m.lines++; },
  };
  m.lines = m.finishes = 0;
  m.document = { createElement: () => ({ style: {}, setAttribute() {}, remove() {} }) };
  m.performance = { now: () => 0 };
  m.requestAnimationFrame = frame => { m.frame = frame; };
  m.crab.reveal({querySelector: () => arena}, [3, 3, 5], rolling, () => m.finishes++, 1000);
  return {m, counters, arena};
}

test('Each die links to its animal and increments the count, including repeated faces', () => {
  const {m, counters} = reveal(true);
  for (const t of [450, 570]) m.frame(t);
  assert.equal(counters[2].textContent, '×1');
  for (const t of [650, 760]) m.frame(t);
  assert.equal(counters[2].textContent, '×2');
  for (const t of [820, 960, 1000]) m.frame(t);
  assert.equal(counters[4].textContent, '×1');
  assert.equal(counters[3].textContent, undefined);
  assert.equal(m.lines, 3);
  assert.equal(m.finishes, 1);
});

test('Instant reveals skip effects. A detached table cannot reveal over a new round', () => {
  const {m, counters} = reveal(false);
  assert.equal(m.frame, undefined);
  assert.equal(m.finishes, 1);
  assert.equal(counters[2].textContent, '×2');
  const active = reveal(true);
  active.arena.isConnected = false;
  active.m.frame(1100);
  assert.equal(active.m.finishes, 0);
});
