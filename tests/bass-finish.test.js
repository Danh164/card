'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const Cards = require('../games');
const Rooms = require('../rooms');
const code = ['bass.js', 'dice.js'].map(name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8')).join('\n');

function cabinet({ dice = [9, 10, 4], motion = true, fast = false, online = false, guess, stake = 1 } = {}) {
  const frames = [], sounds = [], panels = [];
  const nodes = new Map();
  function node(selector) {
    if (!nodes.has(selector)) {
      const classes = new Set();
      nodes.set(selector, {
        isConnected: true, dataset: {}, textContent: '', innerHTML: '',
        setAttribute(k, v) { this[k] = String(v); },
        classList: {
          contains: k => classes.has(k), add: k => classes.add(k), remove: k => classes.delete(k),
          toggle: (k, yes) => yes ? classes.add(k) : classes.delete(k),
        },
      });
    }
    return nodes.get(selector);
  }
  const lights = Cards.bass.ring.map((_, i) => Object.assign(node(i), { dataset: { i } }));
  const main = node('main');
  main.querySelector = node;
  main.querySelectorAll = s => s === '.lamp' ? lights : [];
  const game = new Cards.BettingGame('bass', stake);
  const delta = Cards.bass.rates(dice)[1] * stake * (guess ? Cards.bass.multiplier(guess) : 1);
  Object.assign(game, { turn: -1, dice, bets: [[0, 1, 0, 0, 0, 0, 0, 0]], delta, guesses: [guess || null] });
  const profile = { motion, fast, coins: 1060, lastDiceBets: {}, history: [{ dice, delta, guess }] };
  const room = online ? { members: [{ score: 463, ready: false }] } : null;
  const ctx = vm.createContext({
    Cards, Rooms, game, profile, main, online: room, memberAt: i => room.members[i],
    document: { hidden: false, addEventListener() {} }, header: { querySelector: node },
    performance: { now: () => 0 }, requestAnimationFrame: f => frames.push(f),
    sound: s => sounds.push(s), money: String, signed: String, startClock() {},
    popup: (title, html) => panels.push({ title, html }),
  });
  vm.runInContext(code + '\nbassMachine.mount("", false, diceTable.refreshBass);this.click = diceTable.click;', ctx);
  sounds.length = 0;
  const lit = () => lights.flatMap((el, i) => el.classList.contains('lit') ? [i] : []);
  const snapshot = () => JSON.stringify({ game, profile, room, wallet: node('.balance b').textContent });
  return { click: ctx.click, node, main, lights, lit, frames, panels, sounds, snapshot };
}

test('Two ×5 Apple stops each pay 5, and the ticket deducts the single stake only once', () => {
  const m = cabinet();
  assert.equal(m.node('.readout.wager').title, '1 xu');
  assert.equal(m.node('.readout.win').title, '10 xu');
  assert.equal(m.node('.readout.net').title, '9 xu');
  assert.equal((m.main.innerHTML.match(/data-do="dice-light"/g) || []).length, 24);
  for (const index of [10, 4]) {
    m.click('dice-light', index);
    assert.match(m.node('.light-info').innerHTML, /Táo ×5.*1 × 5 = 5 xu/);
    assert.equal(m.lights[index]['aria-pressed'], 'true');
    assert.equal(m.lights[index].disabled, false);
  }
  m.click('dice-light', 16);
  assert.match(m.node('.light-info').innerHTML, /Táo ×5.*Không sáng · 0 xu/);
  m.click('dice-light', 9);
  assert.match(m.node('.light-info').innerHTML, /Cơ hội.*Tặng 2 đèn/);
});

test('Replay follows the recorded bonus order, preserves guesses and pays nothing locally or online', () => {
  for (const online of [false, true]) for (const fast of [false, true]) {
    const m = cabinet({ online, fast, guess: { side: 'small', number: 3 } });
    const before = m.snapshot();
    const readout = m.node('.readout.win');
    assert.equal(readout.title, online ? '19 điểm' : '19 xu');
    m.click('dice-replay');
    m.click('dice-replay');
    assert.equal(m.frames.length, 1);
    assert.equal(m.snapshot(), before);
    const stop = 3400 + 9 * 22;
    const at = offset => m.frames.shift()((stop + offset) / (fast ? 1.8 : 1));
    at(1);
    assert.deepEqual(m.lit(), [9]);
    at(500);
    assert.deepEqual(m.lit(), [9, 10]);
    at(1000);
    assert.deepEqual(m.lit(), [4, 9, 10]);
    at(1400);
    assert.equal(m.frames.length, 0);
    assert.equal(m.sounds.filter(x => x === 'bass-extra').length, 2);
    assert.ok(!m.sounds.includes('bass-win'));
    assert.equal(m.snapshot(), before);
    assert.match(m.node('.guess-led').innerHTML, /aria-label="3"/);
    assert.equal(readout.title, online ? '19 điểm' : '19 xu');
  }
});

test('Reduced motion shows the same ordered stops and their amounts without starting a spin', () => {
  const m = cabinet({ dice: [21, 5, 0, 10], motion: false, stake: 100 });
  const before = m.snapshot();
  m.click('dice-replay');
  assert.match(m.panels[0].html, /Vận may.*Tặng 3 đèn.*Táo ×3.*300 xu.*Cam ×10.*Không đặt.*Táo ×5.*500 xu/);
  assert.equal(m.frames.length, 0);
  assert.equal(m.snapshot(), before);
  assert.equal(m.node('.readout.net').title, '700 xu');
});

test('A losing ticket returns zero and leaving during replay cancels all remaining cues', () => {
  const m = cabinet({ dice: [0] });
  assert.equal(m.node('.readout.win').title, '0 xu');
  assert.equal(m.node('.readout.net').title, '-1 xu');
  m.click('dice-replay');
  m.lights[0].isConnected = false;
  m.frames.shift()(4000);
  assert.equal(m.frames.length, 0);
  assert.deepEqual(m.sounds, ['bass-key', 'bass-start']);
});
