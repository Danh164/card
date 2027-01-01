'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Practice = require('../practice');
const Cards = require('../games');
const { progressOf } = require('../cloud-accounts');

test('Xì dách keeps heads-up play and reserves exactly one stake per door for the banker', () => {
  const duel = Practice.deal('xidach', 100, 100, 2);
  assert.equal(duel.constructor, Cards.XiDach);
  assert.equal(duel.practice, false);
  for (let n=3; n<=6; n++) {
    const money = 100*(n-1);
    assert.equal(Practice.minimum('xidach', 100, n), money);
    assert.throws(() => Practice.deal('xidach', 100, money-1, n), RangeError);
    const game = Practice.deal('xidach', 100, money, n);
    assert.equal(game.banker, 0);
    assert.equal(game.hands.length, n);
    assert.ok(game.practice);
    while (game.turn !== -1) Cards.expireTurn(game);
    assert.ok(Math.abs(game.delta) <= money);
  }
});

test('Banker coaching ignores every unseen hand, even after settling one door', () => {
  const game = new Cards.Duel(100, 1, undefined, 4);
  game.hands = [[28,12],[29,30],[3,5],[6,8]];
  game.turn = 0;
  game.settled = [null, {total:16,delta:100}, null, null];
  assert.equal(Practice.drawRisk(game), Cards.drawRisk(game.hands[0],game.hands[1]));
  const before = Practice.drawRisk(game);
  game.hands[2]=[33,34];
  game.hands[3]=[37,38,39];
  assert.equal(Practice.drawRisk(game),before);
  assert.equal(Practice.canCoach(game),true);
  game.turn = -1;
  assert.equal(Practice.canCoach(game),false);
});

test('Poker rotates the button at each table size and offers odds only to heads-up contenders', () => {
  for (let n=2; n<=6; n++) {
    let game;
    for (let i=0; i<2*n; i++) {
      game=Practice.deal('poker',100,1475,n,game);
      assert.equal(game.hands.length,n);
      assert.equal(game.stack,1475);
      assert.equal(game.button,i%n);
      assert.equal(game.practice,n>2);
      game.turn = 0;
      assert.equal(Practice.canCoach(game),n===2);
      game.out.fill(true,2);
      assert.equal(Practice.canCoach(game),true);
      game.turn = 1;
      assert.equal(Practice.canCoach(game),false);
    }
  }
  for (const seats of [1,2.5,7,NaN,null]) assert.throws(()=>Practice.deal('poker',100,1000,seats),RangeError);
});

test('Saved practice size is per game and bounded, with heads-up fallback for old profiles', () => {
  const record = (id,seats) => ({id, seats, at:10, delta:0});
  const input = {coins:2000, stake:100, played:4,
    history:[record('xidach',5),record('poker',6),record('poker',20),record('tienlen',4)]};
  const {history} = progressOf(input);
  assert.equal(Practice.previousSeats('xidach', history),5);
  assert.equal(Practice.previousSeats('poker', history),6);
  assert.equal(Practice.previousSeats('poker', [record('poker',undefined)]),2);
  assert.equal(Practice.previousSeats('poker', []),2);
  assert.equal(history[2].seats,undefined);
  assert.equal(history[3].seats,undefined);
});
