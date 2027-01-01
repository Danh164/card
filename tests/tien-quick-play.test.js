'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Cards = require('../games');

const app = fs.readFileSync(require.resolve('../app'), 'utf8');
const net = fs.readFileSync(require.resolve('../online'), 'utf8');
const block = (source, from, to) => source.slice(source.indexOf(from), source.indexOf(to, source.indexOf(from)));

// Use the actual selection, click and submission handlers with a small DOM stand-in.
function table(hand, previous, online = false) {
  const game = new Cards.TienLen(100, 0, [], 2);
  game.hands = [hand, [21, 42]];
  if (previous) {
    game.table = Cards.combination(previous);
    game.owner = 1;
  } else game.opening = true;
  const sent = [], sounds = [];
  const list = { replaceChildren() { this.innerHTML = ''; } };
  const hint = { querySelector: () => list };
  const box = { querySelector: () => list };
  const main = {
    contains: () => true, querySelectorAll: () => [],
    querySelector: selector => {
      if (selector === '.card-choices') return box;
      if (selector === '[data-do="hint"]') return hint;
      return { insertAdjacentHTML() {} };
    },
  };
  const ctx = vm.createContext({
    game, Cards, main, turnOptions: game.options(), selection: [], anchorCard: undefined,
    cardOffers: [], guide: null, suggestedMove: null, updates: 0, sound: key => sounds.push(key),
    online: online ? {id:'tienlen', revision:7} : null,
    connection: {send: msg => sent.push(JSON.parse(JSON.stringify(msg)))},
    notify() {}, tableFX: {skip() {}}, positionCardChoices() {}, icon: () => '',
    updateGame() { ctx.updates++; }, expireSoloTurn: () => false,
    document: {addEventListener(event, fn) { ctx.click = fn; }}
  });
  vm.runInContext([
    block(app, 'function moveLabel(', 'function renderTienLen('),
    block(app, 'function showCardChoices(', 'let chopRoundKey='),
    block(app, 'function chooseCard(', 'function cycleHandOrder('),
    block(app, 'function playTien(', 'function leave('),
    block(net, 'let pendingTienRevision', 'function onlineControls('),
    block(app, "document.addEventListener('click'", "document.addEventListener('keydown'"),
    'updateSelection();',
  ].join('\n'), ctx);
  const click = (action, i) => {
    const el = {dataset:{do:action, i, c:i}, disabled:action === 'hint' && hint.disabled};
    ctx.click({target:{closest:() => el}});
  };
  return {click, game, ctx, sent, sounds, hint, list};
}

test('Tiến lên plays the ranked opening hint immediately and respects 3♠', () => {
  const t = table([0,1,4,8,12,41]);
  const expected = t.game.options()[0].cards;
  assert.ok(expected.includes(0));
  t.click('hint');
  assert.deepEqual(t.game.turns, [{i:0,cards:expected}]);
  t.click('hint');
  assert.equal(t.ctx.updates,1);
});

test('A single card only previews offers. A tap plays the exact straight or the suggested pair', () => {
  for (const action of ['complete','hint']) {
    const t = table([0,1,4,8,12,41]);
    t.click('select',0);
    assert.equal(t.game.turns.length,0);
    assert.match(t.hint.title,/Đôi 3/);
    const run = t.ctx.cardOffers.findIndex(m => m.name === 'Sảnh');
    assert.ok(run >= 0);
    t.click(action,run);
    assert.deepEqual(t.game.table.cards,action === 'complete' ? [0,4,8,12] : [0,1]);
    assert.equal(t.ctx.updates,1);
    assert.equal(t.sounds.at(-1),'table-play');
  }
});

test('Both selected and alternate suited pairs play immediately and send once per room revision', () => {
  for (const [index, expected] of [[0,[8,9]], [1,[8,11]]]) {
    const t = table([8,9,11,16], [4,6], true);
    t.click('select',8);
    assert.deepEqual([...t.ctx.selection],[8,9]);
    assert.equal((t.list.innerHTML.match(/data-do="complete"/g) || []).length,2);
    t.click('complete',index);
    t.click('hint');
    t.click('pass');
    assert.deepEqual(t.sent,[{type:'move',revision:7,action:'play',hand:expected}]);
    assert.equal(t.ctx.updates,0);
    assert.deepEqual(t.game.hands[0],[8,9,11,16]);
    t.ctx.receiveRoom({type:'error',text:'Thử lại'});
    t.click('complete',index);
    assert.equal(t.sent.length,2);
    t.ctx.online.revision++;
    t.click('pass');
    assert.deepEqual(t.sent.at(-1),{type:'move',revision:8,action:'pass',hand:[]});
  }
});

test('Missing, incompatible and stale hints cannot play or pass. Manual play remains available', () => {
  const t = table([0,1,4,8,41]);
  t.click('select',0);
  t.click('select',41);
  assert.ok(t.hint.disabled);
  t.click('hint');
  t.click('complete',9);
  t.click('pass');
  assert.equal(t.ctx.updates,0);
  t.click('clear');
  t.click('select',0);
  t.click('play');
  assert.deepEqual(t.game.table.cards,[0]);
  const blocked = table([4,8,16],[51]);
  assert.ok(blocked.hint.disabled);
  blocked.click('hint');
  assert.equal(blocked.ctx.updates,0);
  const stale = table([0,1,4,8]);
  stale.click('select',0);
  stale.game.hands[0] = [4,8];
  stale.click('complete',0);
  assert.equal(stale.ctx.updates,0);
});
