'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Cards = require('../games');
const ClassicRules = require('../classic-games');
const ClassicRoom = require('../classic-room');
const editor = require('../binh-editor');

const original = [[0, 5, 10], [12, 13, 18, 24, 30], [32, 33, 4, 40, 46]];

test('B begins as a copy of A and maintains its own undo history', () => {
  const drafts = editor.create(original);
  drafts.edit(original);
  assert.equal(drafts.canUndo, false);
  const alternate = editor.swapped(original, 0, 5);
  drafts.edit(alternate);
  drafts.activate(1);
  assert.deepEqual(drafts.groups, alternate);
  assert.equal(drafts.canUndo, false);
  drafts.edit([alternate[0], alternate[2], alternate[1]]);
  assert.ok(editor.describe(drafts.groups).warning);
  drafts.activate(0);
  drafts.undo();
  assert.deepEqual(drafts.groups, original);
  drafts.activate(1);
  assert.ok(editor.describe(drafts.groups).warning);
  drafts.undo();
  assert.deepEqual(drafts.groups, alternate);
  assert.equal(drafts.canUndo, false);
  drafts.groups[0].pop();
  assert.deepEqual(drafts.groups, alternate);
});

test('Only the current 13 unique cards may be rearranged, including temporary fouls', () => {
  const drafts = editor.create(original);
  const hand = original.flat().reverse();
  assert.ok(drafts.matches(hand));
  assert.equal(drafts.matches(hand.slice(1)), false);
  assert.equal(drafts.matches(hand.with(0, 51)), false);
  drafts.edit([original[0], original[1], original[1]]);
  drafts.edit([original[0], original[1], original[2].with(0, 51)]);
  drafts.edit([original[1], original[2], original[0]]);
  assert.equal(drafts.canUndo, false);
  assert.deepEqual(drafts.groups, original);
});

test('Swap previews match the referee, including tie breakers, without editing the draft', () => {
  const drafts = editor.create(original);
  const hand = original.flat();
  const alerts = new Set();
  for (const [i, a] of hand.entries()) {
    for (const b of hand.slice(i + 1)) {
      const preview = editor.swapped(drafts.groups, a, b);
      const { weak, labels, warning } = editor.describe(preview);
      alerts.add(!!warning);
      assert.equal(!warning, ClassicRules.binhValid(preview));
      assert.deepEqual(labels, preview.map((row, k) => (weak[k] ? '! ' : '') + Cards.pokerLabel(row)));
    }
  }
  assert.equal(alerts.size, 2);
  assert.equal(drafts.canUndo, false);
  assert.deepEqual(drafts.groups, original);
});

test('Private online drafts survive snapshots, submit one layout, then reset on the next round', () => {
  const sent = [];
  const main = {};
  const ctx = vm.createContext({
    main, ClassicRules, ClassicRoom, Cards, BinhEditor: editor, document: {}, clearTimeout,
    online: { code: 'EDITOR', round: 1, revision: 1, remaining: 5000 }, Rooms: { turnTime: 5000 },
    games: { maubinh: ['Mậu binh'] }, memberAt: i => ({ name: 'P' + i, avatar: i, score: 0 }),
    tableFX: { capture() {}, play() {}, stop() {}, decor: () => '' },
    card: c => c == null ? '' : '<i data-card="' + c + '"></i>', mascot: () => '',
    money: String, safe: String, signed: String, startClock() {}, sound() {},
    roomAction: (type, data) => sent.push({ type, ...data })
  });
  const table = vm.runInContext(fs.readFileSync(path.join(__dirname, '../classic-table.js'), 'utf8') + '\nclassicTable', ctx);
  const deck = Array.from({ length: 52 }, (_, i) => i);
  const room = new ClassicRoom.Table('maubinh', 100, 3, 2, deck);
  const refresh = state => {
    ctx.online.revision++;
    ctx.game = state;
    table.renderOnline(true);
  };
  const visible = () => Array.from(main.innerHTML.matchAll(/data-card="(\d+)"/g), m => Number(m[1]));
  refresh(room.view(0));
  const initial = visible();
  const [a, b] = initial;
  table.click('draft', 1);
  table.click('drop', [a, b]);
  const edited = visible();
  assert.deepEqual(edited, [b, a, ...initial.slice(2)]);
  table.click('submit');
  assert.equal(sent.length, 0);
  room.bot();
  refresh(room.view(0));
  assert.deepEqual(visible(), edited);
  table.click('undo');
  assert.deepEqual(visible(), initial);
  table.click('drop', [a, b]);
  table.click('swap');
  assert.match(main.innerHTML, /Binh lủng/);
  table.click('submit');
  assert.equal(sent.length, 0);
  table.click('undo');
  table.click('submit');
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0], { type: 'move', action: 'submit', groups: [edited.slice(0, 3), edited.slice(3, 8), edited.slice(8)] });
  assert.ok(room.move(0, sent[0]));
  refresh(room.view(0));
  assert.doesNotMatch(main.innerHTML, /classic-draft|classic-undo/);
  table.click('drop', [a, b]);
  assert.deepEqual(visible(), edited);
  ctx.online.round++;
  refresh(new ClassicRoom.Table('maubinh', 100, 3, 0, deck).view(0));
  assert.deepEqual(visible(), initial);
  assert.match(main.innerHTML, /data-do="classic-draft" data-i="0" aria-pressed="true"/);
  table.click('draft', 1);
  assert.deepEqual(visible(), initial);
  refresh(new ClassicRoom.Table('maubinh', 100, 3, 0, deck.slice().reverse()).view(0));
  assert.deepEqual(visible().sort((a, b) => a - b), deck.slice(-13));
});
