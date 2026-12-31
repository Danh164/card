'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const code = fs.readFileSync(path.join(__dirname, '../bass.js'), 'utf8');
function simulate({ delta = 10, result = [5], rolling = true } = {}) {
  const sounds = [], frames = [];
  const classList = () => {
    const values = new Set();
    return {
      add: (x) => values.add(x), remove: (x) => values.delete(x),
      toggle: (x, flag) => flag ? values.add(x) : values.delete(x),
      contains: (x) => values.has(x),
    };
  };
  const lights = Array.from({ length: 24 }, () => ({ isConnected: true, classList: classList() }));
  const label = { textContent: '' };
  const ctx = vm.createContext({
    Cards: { bass: {
      keys: Array.from({ length: 8 }, (_, i) => i),
      ring: Array.from({ length: 24 }, (_, i) => ({ id: i % 8, pay: 2 })),
      spots: Array.from({ length: 8 }, (_, i) => ({ name: 'Fruit ' + i, big: 5 })),
    } },
    document: { hidden: false, addEventListener() {} },
    game: { id: 'bass', turn: -1, dice: result, delta },
    profile: { motion: true, coins: 1000 },
    main: { classList: classList(), querySelectorAll: () => lights, querySelector: () => label },
    header: { querySelector: () => null },
    online: null, performance: { now: () => 0 }, requestAnimationFrame: (fn) => frames.push(fn),
    sound: (kind) => sounds.push(kind),
  });
  vm.runInContext(code + '\nthis.mount = bassMachine.mount;', ctx);
  ctx.mount('', rolling, () => {});
  return { ctx, sounds, frames, lights, frame: (now) => frames.shift()?.(now) };
}
test('lamp animation produces actual tick cues followed by a single stop and win', () => {
  const { sounds, frame, frames } = simulate();
  assert.deepEqual(sounds, ['bass-start']);
  [100, 400, 900, 1700, 2600, 3300, 3510].forEach(frame);
  assert.ok(sounds.includes('bass-tick'));
  assert.ok(sounds.includes('bass-tick-slow'));
  assert.equal(sounds.filter(x => x === 'bass-stop').length, 1);
  assert.deepEqual(sounds.slice(-2), ['bass-stop', 'bass-win']);
  assert.equal(frames.length, 0);
});
test('extra lamps do not replay the stop sound or masquerade as a win', () => {
  const { sounds, frame, frames } = simulate({ delta: -5, result: [5, 12, 18] });
  [100, 800, 2700, 3510, 4050, 4060, 4700].forEach(frame);
  assert.equal(sounds.filter(x => x === 'bass-stop').length, 1);
  assert.equal(sounds.filter(x => x === 'bass-extra').length, 2);
  assert.equal(sounds.filter(x => x === 'bass-win').length, 0);
  assert.equal(sounds.at(-1), 'bass-loss');
  assert.equal(frames.length, 0);
});
test('reduced motion announces the result without an animation or false win', () => {
  const { sounds, frames } = simulate({ delta: 0, rolling: false });
  assert.deepEqual(sounds, ['bass-stop', 'bass-even']);
  assert.equal(frames.length, 0);
});
test('leaving the cabinet cancels pending animation sounds', () => {
  const { sounds, frame, lights } = simulate();
  lights[0].isConnected = false;
  frame(1000);
  assert.deepEqual(sounds, ['bass-start']);
});
