'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Cards = require('../games');

function practice(deck, count = 3) {
  const game = new Cards.Duel(100, 1, [...deck].reverse(), count);
  game.practice = true;
  return game;
}

function botTurns(game) {
  let n = 0;
  while (game.turn > 0) {
    assert.ok(++n <= 4 * (game.hands.length - 1));
    game.bot();
  }
}

function view(game) {
  const ctx = vm.createContext({
    game, Cards, online: null, faceDown: new Set(), selection: [],
    profile: { avatar: 1 }, mascot: () => '', safe: String, money: String,
    signed: n => (n > 0 ? '+' : '') + n, coin: '', icon: () => '',
    button: (key, label, style, disabled) => disabled ? '' : key + label,
  });
  const src = fs.readFileSync(require.resolve('../app'), 'utf8');
  vm.runInContext(fs.readFileSync(require.resolve('../xi-practice'), 'utf8') +
    '\n' + src.slice(src.indexOf('function player(i)'), src.indexOf('function renderPoker()')), ctx);
  return ctx;
}

test('Xì dách practice keeps doors checked at 15 and 18 even after the banker busts', () => {
  const g = practice([20,16, 21,24, 17,28, 25,29, 30,31, 22,26, 0,32], 6);
  assert.equal(g.banker, 0);
  assert.equal(g.settle(1), false);
  botTurns(g);
  assert.equal(g.turn, 0);
  const ctx = view(g);
  const render = () => ctx.renderXiDach().table;
  assert.equal((render().match(/data-do="xi-check"/g) || []).length, 5);
  assert.equal(g.settle(3), true);
  assert.equal(g.settle(3), false);
  assert.deepEqual(g.settled[3], {total:15, delta:100});
  assert.match(render(), /Cái 15<\/span><b>-100 xu/);
  assert.ok(render().includes('data-value="25"'));
  assert.ok(!render().includes('data-value="21"'));
  g.play('hit');
  assert.equal(g.settle(1), true);
  assert.deepEqual(g.settled[1], {total:18, delta:-100});
  assert.match(render(), /Cái 18<\/span><b>\+100 xu/);
  assert.match(render(), /Đã xét <b>2/);
  assert.ok(!render().includes('data-value="17"'));
  g.play('hit');
  assert.equal(g.turn, -1);
  assert.deepEqual(g.deltas, [-300,-100,100,100,100,100]);
  assert.match(render(), /Cái 15<\/span><b>-100 xu/);
  assert.match(render(), /Cái 18<\/span><b>\+100 xu/);
  assert.match(render(), /Cái 28<\/span><b>-100 xu/);
  assert.equal(g.settle(4), false);
  assert.ok(!render().includes('xi-check'));
});

test('Practice shows the change in ace value and requires 15 again before checking a second door', () => {
  // A + 3 + 4 scores 18. Adding a 2 makes the ace 1 and the total 10.
  const g = practice([44,0, 25,28, 22,24, 4,48,8]);
  botTurns(g);
  const ctx = view(g);
  assert.equal(g.settle(1), false);
  assert.ok(!ctx.renderXiDach().table.includes('xi-check'));
  g.play('hit');
  assert.equal(g.settle(1), true);
  g.play('hit');
  assert.equal(Cards.points(g.hands[0]).total, 10);
  assert.match(ctx.renderXiDach().table, /Át 11 → 1 điểm/);
  assert.equal(g.settle(2), false);
  assert.ok(!ctx.renderXiDach().actions.includes('stand'));
  Cards.expireTurn(g);
  assert.equal(g.turn, -1);
  assert.equal(g.settled[1].total, 18);
  assert.equal(g.delta, 0);
});

test('Practice only exposes checked cards, and no dealer score or controls before manual reveal', () => {
  const g = practice([20,16, 21,24, 25,29]);
  const ctx = view(g);
  const original = ctx.renderXiDach().table;
  g.hands[1] = [40,39];
  g.hands[2] = [28,38];
  assert.equal(ctx.renderXiDach().table, original);
  botTurns(g);
  g.hands[0].forEach(c => ctx.faceDown.add(c));
  const masked = ctx.renderXiDach();
  assert.doesNotMatch(masked.table, /data-value=|aria-valuenow|xi-check|15 điểm/);
  assert.equal(masked.actions, '');
  ctx.faceDown.clear();
  assert.match(ctx.renderXiDach().table, /aria-valuenow="15"/);
  assert.equal((ctx.renderXiDach().table.match(/class="card back"/g) || []).length, 4);
});

test('Practice bots draw one card per step and never play for the dealer', () => {
  const g = practice([20,16, 0,4, 25,29, 8,12]);
  assert.equal(g.turn, 1);
  g.bot();
  assert.equal(g.turn, 1);
  assert.equal(g.hands[1].length, 3);
  g.bot();
  assert.equal(g.hands[1].length, 4);
  botTurns(g);
  const before = structuredClone(g);
  g.bot();
  assert.deepEqual(structuredClone(g), before);
  g.play('stand');
  assert.equal(g.turn, -1);
});

test('Practice 2 to 5 bots always completes, balances, and respects the maximum dealer loss', () => {
  for (let count = 3; count <= 6; count++) {
    for (let run = 0; run < 40; run++) {
      const g = new Cards.Duel(100, 1, undefined, count);
      botTurns(g);
      if (g.turn === 0) Cards.expireTurn(g);
      assert.equal(g.turn, -1);
      assert.equal(g.deltas.reduce((sum, amount) => sum + amount, 0), 0);
      assert.ok(Math.abs(g.delta) <= 100 * (count - 1));
      assert.ok(g.hands.every(h => h.length >= 2 && h.length <= 5));
    }
  }
});
