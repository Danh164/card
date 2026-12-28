'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const Cards = require('../games');
const Rooms = require('../rooms');

test('Bass accepts more than ten chips per spot and in total; other games keep their cap', () => {
  const g = new Cards.BettingGame('bass', 100, 2);
  const bet = [12, 30, 0, 0, 0, 0, 0, 15];
  assert.ok(g.place(0, bet));
  assert.ok(g.place(1, [100, 0, 0, 0, 0, 0, 0, 0]));
  assert.equal(g.delta, Cards.betRates('bass', g.dice).reduce((sum, rate, i) => sum + rate * bet[i], 0) * 100);
  assert.equal(Cards.BettingGame.validBet('bass', [Number.MAX_SAFE_INTEGER, 0, 0, 0, 0, 0, 0, 0]), false);
  assert.equal(Cards.BettingGame.validBet('bass', [-1, 20, 0, 0, 0, 0, 0, 0]), false);
  for (const id of ['taixiu', 'baucua', 'duangua']) {
    const other = Cards.spots[id].map((_, i) => i === 0 ? 11 : 0);
    assert.equal(Cards.BettingGame.validBet(id, other), false);
  }
});

test('Bass UI allows above ten until the solo balance is exhausted, supports undo and large repeats', () => {
  const game = new Cards.BettingGame('bass', 100, 2);
  const profile = { coins: 2400, lastDiceBets: {} };
  const notes = [];
  let shown;
  const ctx = vm.createContext({
    Cards, Rooms, game, profile, online: false,
    main: { classList: { contains: () => false } },
    bassMachine: { update: bet => { shown = Array.from(bet); } },
    sound: () => {}, notify: note => notes.push(note), money: String,
    updateGame: () => {},
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../dice.js'), 'utf8') + '\nthis.table = diceTable;', ctx);
  for (let i = 0; i < 24; i++) ctx.table.click('dice-pick', i % 2);
  assert.deepEqual(shown.slice(0, 2), [12, 12]);
  ctx.table.click('dice-pick', 0);
  assert.deepEqual(shown.slice(0, 2), [12, 12]);
  assert.match(notes.at(-1), /Không đủ xu/);
  ctx.table.click('dice-undo');
  assert.deepEqual(shown.slice(0, 2), [12, 11]);
  ctx.table.click('dice-clear');
  profile.coins = 100000000000;
  profile.lastDiceBets.bass = { stake: 100, bet: [1000000000, 0, 0, 0, 0, 0, 0, 0], bassVersion: Cards.bass.version };
  ctx.table.click('dice-repeat');
  assert.equal(shown[0], 1000000000);
  ctx.table.click('dice-undo');
  assert.equal(shown[0], 999999999);
  ctx.table.click('dice-roll');
  assert.equal(game.bets[0][0], 999999999);
});

test('online room accepts and repeats Bass tickets above ten with valid snapshots', t => {
  const room = new Rooms.Room('bass', Rooms.code(), 100);
  const states = [];
  const players = [0, 1].map(i => room.join({ name: 'Player ' + i, avatar: i }, packet => {
    if (packet.type === 'state') {
      assert.ok(Rooms.validState(packet));
      states[i] = packet;
    }
  }));
  t.after(() => room.leave(players[0]));
  const send = (i, type, props = {}) => room.handle(players[i], { revision: room.revision, type, ...props });
  const bet = [20, 15, 0, 0, 0, 0, 0, 0];
  send(0, 'start');
  send(0, 'move', { action: 'bet', bet });
  send(1, 'move', { action: 'bet', bet });
  assert.equal(room.game.turn, -1);
  assert.deepEqual(states[0].game.bets[0], bet);
  send(0, 'ready', { repeat: true });
  send(1, 'ready', { repeat: true });
  assert.equal(room.round, 2);
  assert.deepEqual(states[0].game.bets[0], bet);
});
