'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const Cards = require('../games');
const TaiXiu = require('../taixiu');

test('All 216 rolls show the correct 39 rates, groups, and dice connected to each winning spot', () => {
  const prizes = [180,60,30,18,12,8,7,6,6,7,8,12,18,30,60,180];
  for (let n = 0; n < 216; n++) {
    const dice = Object.freeze([1 + n % 6, 1 + Math.floor(n / 6) % 6, 1 + Math.floor(n / 36)]);
    const report = TaiXiu.results(dice);
    const sum = dice[0] + dice[1] + dice[2];
    const expected = Array(39).fill(-1);
    expected[sum > 10 ? 0 : 1] = expected[2 + sum % 2] = 1;
    expected[sum + 2] = prizes[sum - 3];
    const sources = Array.from({length:39}, () => [0,1,2]);
    for (const face of new Set(dice)) {
      const matching = [0,1,2].filter(k => dice[k] === face);
      expected[32 + face] = matching.length;
      if (matching.length >= 2) expected[20 + face] = 10;
      if (matching.length === 3) {
        expected[4] = 30;
        expected[26 + face] = 180;
      }
      for (const offset of [20,26,32]) sources[offset + face] = matching;
    }
    assert.equal(report.sum, sum);
    assert.deepEqual(report.rates, expected);
    const groups = [[],[],[],[],[]];
    expected.forEach((rate, i) => {
      if (rate > 0) groups[[5,21,27,33,39].findIndex(end => i < end)].push({
        i, rate, name: Cards.spots.taixiu[i].name, sources: sources[i]
      });
    });
    assert.deepEqual(report.groups, groups);
    assert.deepEqual(report.hits, groups.flat());
    assert.equal(TaiXiu.list(report).match(/class="tx-hit"/g).length, report.hits.length);
  }
});

test('A triple pays all seven spots, including the pair and three copies of the face', () => {
  const { hits } = TaiXiu.results([5,5,5]);
  assert.deepEqual(hits.map(h => [h.name, h.rate]), [
    ['Tài',1], ['Lẻ',1], ['Bộ ba bất kỳ',30], ['Tổng 15',18], ['Đôi 5',10], ['Ba số 5',180], ['Mặt 5',3]
  ]);
  for (const bad of [null, [1,2], [1,2,0], [1,7,3], [1,2,3,4], ['1',2,3], Array(3)]) {
    assert.equal(TaiXiu.results(bad), null);
  }
});

test('Group tabs count hits only after reveal and do not change a settled ticket', () => {
  const game = new Cards.BettingGame('taixiu',100);
  Object.assign(game, { turn:-1, bets:[[1,0]], dice:[5,5,5], delta:100 });
  const profile = { coins:1100, lastDiceBets:{} };
  const before = JSON.stringify({game,profile});
  const grid = {dataset:{}}, tabs = {};
  let rolling = true;
  const main = {
    querySelector: s => s === '.bet-grid' ? grid : tabs,
    classList: { contains: s => s === 'rolling' && rolling }
  };
  const connections = [];
  const ctx = vm.createContext({
    Cards, game, profile, main, online:false, money:String, sound() {},
    TaiXiu: {...TaiXiu, connect: (_, report, group) => connections.push(report.groups[group].length)}
  });
  const source = fs.readFileSync(path.join(__dirname,'..','dice.js'),'utf8');
  vm.runInContext(source + '\nthis.click = diceTable.click;', ctx);
  ctx.click('dice-group', 1);
  assert.deepEqual(connections, []);
  rolling = false;
  for (let i = 0; i < 5; i++) {
    ctx.click('dice-group', i);
    assert.deepEqual([...tabs.innerHTML.matchAll(/class="tx-total">(\d+)/g)].map(m => Number(m[1])), [3,1,1,1,1]);
    assert.equal((grid.innerHTML.match(/class="bet-tile hit/g) || []).length, i === 0 ? 3 : 1);
  }
  assert.deepEqual(connections, [3,1,1,1,1]);
  assert.equal(JSON.stringify({game,profile}), before);
});
