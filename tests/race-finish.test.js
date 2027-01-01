'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Cards = require('../games');

const script = new vm.Script(
  fs.readFileSync(require.resolve('../arcade'), 'utf8') + '\n' +
  fs.readFileSync(require.resolve('../dice'), 'utf8') + '\n({arcade, diceTable})'
);
function element(children = {}) {
  const classes = new Set();
  return {
    dataset: {}, style: {setProperty(key, val) { this[key] = val; }},
    classList: {
      toggle: (key, value) => value ? classes.add(key) : classes.delete(key),
      contains: key => classes.has(key),
    },
    setAttribute(key, value) { this[key] = String(value); },
    querySelector: key => children[key], querySelectorAll: key => children[key],
  };
}
function race(motion = true, reduced = false) {
  const lanes = Cards.horses.map(() => element({'.pace': element(), '.rank-flag': element()}));
  const entries = Cards.horses.map(() => element({b: element()}));
  const podium = Array.from({length: 3}, () => element());
  const track = element(), follow = element();
  const screen = element({
    '.race-stage': element(), '.race-countdown': element(), '.race-percent': element(),
    '.race-progress': element({i: element()}), '.podium-horse': podium, '.lane': lanes,
    '.race-entry': entries, '.race-follow': follow, '.track': track,
    '.race-standings': element({'.race-entry': entries}),
  });
  const main = element({'.race-screen': screen, '.roll-label': element(), '.lane': lanes});
  main.isConnected = true;
  const frames = [], sounds = [];
  let now = 0, reveals = 0;
  const ctx = {
    Cards, main, game: {id: 'duangua'}, profile: {motion, coins: 1000},
    performance: {now: () => now}, document: {hidden: false}, matchMedia: () => ({matches: reduced}),
    requestAnimationFrame: fn => frames.push(fn), sound: cue => sounds.push(cue),
    roomAction: () => assert.fail('Spectator controls sent a game action'),
  };
  const {arcade, diceTable} = script.runInNewContext(ctx);
  return {
    arcade, ctx, main, screen, entries, lanes, follow, track, sounds, frames,
    animate(order, duration = 10000) {
      main.classList.toggle('rolling', true);
      arcade.animate(main, order, duration, () => {
        main.classList.toggle('rolling', false);
        reveals++;
      });
    },
    get reveals() { return reveals; },
    step(time) {
      now = time;
      frames.splice(0).forEach(fn => fn(now));
    },
    click(action, i) { diceTable.click(action, i, {closest: () => screen}); },
    order: () => entries.map(e => +e.dataset.rank),
    podium: () => podium.map(el => Number(el.innerHTML?.match(/>(\d)</)?.[1]) || 0),
  };
}

function* permutations(numbers) {
  if (!numbers.length) yield [];
  for (const n of numbers)
    for (const rest of permutations(numbers.filter(x => x !== n))) yield [n, ...rest];
}

test('All 720 referee orders agree with both ticket types before, during and after replay', () => {
  let checked = 0;
  for (const result of permutations([1, 2, 3, 4, 5, 6])) {
    const m = race();
    const ranks = Cards.horses.map((_, i) => result.indexOf(i + 1) + 1);
    const rates = [...ranks.map(n => n === 1 ? 5 : -1), ...ranks.map(n => n <= 3 ? 1 : -1)];
    assert.deepEqual(Cards.betRates('duangua', result), rates);
    m.animate(Object.freeze(result));
    m.step(8550);
    assert.deepEqual(m.podium(), [result[0], 0, 0]);
    m.step(10000);
    assert.deepEqual(m.order(), ranks);
    assert.deepEqual(m.podium(), result.slice(0, 3));
    const sounds = m.sounds.slice();
    m.click('dice-replay');
    assert.deepEqual(m.podium(), [0, 0, 0]);
    m.step(12000);
    assert.deepEqual(m.podium(), [result[0], 0, 0]);
    m.step(13000);
    assert.deepEqual(m.podium(), result.slice(0, 3));
    assert.deepEqual(Cards.betRates('duangua', result), rates);
    m.step(15000);
    assert.equal(m.screen.dataset.stage, 'finished');
    assert.deepEqual(m.order(), ranks);
    assert.deepEqual(m.lanes.map(l => l.querySelector('.rank-flag').textContent), ranks);
    assert.deepEqual(Cards.betRates('duangua', result), rates);
    assert.equal(m.reveals, 1);
    assert.deepEqual(m.sounds, sounds);
    checked++;
  }
  assert.equal(checked, 720);
});

test('Pinning before, during and after the race tracks the same silk independent of either ticket', () => {
  const m = race();
  const bet = Object.freeze([0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]);
  m.arcade.markBets(m.main, bet, 0, false);
  m.click('dice-pin', 3);
  assert.equal(m.lanes[3].classList.contains('pinned'), true);
  assert.equal(m.lanes[3].classList.contains('backed'), false);
  m.arcade.markBets(m.main, bet, 1, true);
  assert.equal(m.lanes[3].dataset.i, 9);
  assert.equal(m.lanes[3].disabled, true);
  assert.equal(m.entries[3]['aria-pressed'], 'true');
  m.animate([6, 2, 1, 5, 3, 4]);
  m.step(5500);
  m.click('dice-pin', 4);
  assert.match(m.follow.textContent, new RegExp('Lốc Tím · Hạng ' + m.order()[4]));
  assert.equal(m.lanes[3].classList.contains('pinned'), false);
  m.step(10000);
  assert.match(m.follow.textContent, /Lốc Tím · Hạng 4/);
  m.click('dice-pin', 5);
  assert.match(m.follow.textContent, /Sao Mai · Hạng 1/);
  m.click('dice-replay');
  m.click('dice-pin', 1);
  m.click('dice-skip');
  assert.match(m.follow.textContent, /Sóng Xanh · Hạng 2/);
  m.click('dice-pin', 1);
  assert.ok(m.entries.every(e => e['aria-pressed'] === 'false'));
  assert.deepEqual(m.lanes.map(l => l.classList.contains('backed')), [false,true,false,false,true,false]);
});

test('The closer camera shows the same positions and pose at half speed', () => {
  const m = race();
  function positions() {
    const zoom = m.track.style['--zoom'];
    return m.lanes.map(lane => {
      const x = parseFloat(lane.querySelector('.pace').style.transform.slice(11)) / 100;
      return 1 - (1 - x) / zoom;
    });
  }
  m.animate([3, 4, 5, 6, 2, 1]);
  m.step(8100); // 380 ms into the last 30% of the live track.
  const live = positions(), pose = parseFloat(m.track.style['--race-time']);
  const zoom = m.track.style['--zoom'];
  assert.ok(zoom > 1);
  m.step(10000);
  m.click('dice-replay');
  m.step(10760);
  assert.ok(m.track.style['--zoom'] > zoom);
  assert.ok(Math.abs(parseFloat(m.track.style['--race-time']) - pose) < 1e-8);
  positions().forEach((x, i) => assert.ok(Math.abs(live[i] - x) < 1e-8));
});

test('Skipping the race or replay retires queued frames without a second reveal', () => {
  const m = race();
  m.animate([4, 5, 6, 1, 2, 3], 4100);
  m.click('dice-skip');
  m.click('dice-replay');
  m.click('dice-replay');
  m.step(500);
  assert.equal(m.screen.dataset.stage, 'replay');
  assert.equal(m.frames.length, 1);
  m.click('dice-skip');
  m.click('dice-skip');
  m.step(12000);
  assert.equal(m.frames.length, 0);
  assert.equal(m.reveals, 1);
  assert.equal(m.ctx.profile.coins, 1000);
  assert.deepEqual(m.podium(), [4, 5, 6]);
});

test('Reduced motion offers a still at the winning moment with no queued frames', () => {
  for (const m of [race(false), race(true, true)]) {
    m.animate([3, 2, 1, 4, 5, 6]);
    assert.equal(m.reveals, 1);
    m.click('dice-replay');
    assert.deepEqual(m.podium(), [3, 0, 0]);
    assert.equal(m.frames.length, 0);
    m.click('dice-skip');
    assert.deepEqual(m.podium(), [3, 2, 1]);
    assert.equal(m.reveals, 1);
    assert.deepEqual(m.sounds, []);
  }
});
