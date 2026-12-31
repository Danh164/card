'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const Cards = require('../games');
const code = fs.readFileSync(path.join(__dirname, '../arcade.js'), 'utf8');
function setup(motion = true) {
  const frames = [], sounds = [];
  function el() {
    const classes = new Set();
    return { dataset: {}, style: {}, textContent: '', innerHTML: '', classList: {
      add: x => classes.add(x), contains: x => classes.has(x),
      toggle: (x, yes) => yes ? classes.add(x) : classes.delete(x),
    }, setAttribute(k,v){this[k]=String(v);}};
  }
  const podium = [el(), el(), el()];
  const lanes = Cards.horses.map(() => {
    const lane = el(), pace = el(), flag = el();
    lane.querySelector = s => s === '.pace' ? pace : flag;
    lane.flag = flag;
    return lane;
  });
  const stage = el(), countdown = el(), percent = el(), progress = el(), bar = el(), label = el(), screen = el();
  progress.querySelector = () => bar;
  screen.querySelector = s => ({'.race-stage':stage,'.race-countdown':countdown,'.race-progress':progress,'.race-percent':percent})[s];
  screen.querySelectorAll = s => s === '.lane' ? lanes : podium;
  const arena = { isConnected: true, querySelector: s => s === '.race-screen' ? screen : label, querySelectorAll: () => lanes };
  const ctx = vm.createContext({
    Cards, profile: {motion}, document:{hidden:false}, performance:{now:()=>0},
    requestAnimationFrame: f => frames.push(f), sound: kind => sounds.push(kind),
  });
  vm.runInContext(code + '\nthis.arcadeAPI = arcade;', ctx);
  return { api:ctx.arcadeAPI, ctx, arena, screen, stage, countdown, lanes, podium, percent, progress, label, sounds, frame: n => frames.shift()(n), frames };
}
test('Original cabinet announces a countdown, follows the referee order and reports the first three finishers', () => {
  const m = setup(), result = [5,3,6,4,2,1];
  let done = 0;
  assert.match(m.api.track(), /race-marquee/);
  assert.equal((m.api.track().match(/class="lane"/g)||[]).length,6);
  m.api.animate(m.arena,result,10000,()=>done++);
  assert.equal(m.countdown.textContent,3);
  m.frame(850); assert.equal(m.countdown.textContent,2);
  m.frame(1650); assert.equal(m.countdown.textContent,1);
  m.frame(2500); assert.equal(m.stage.textContent,'RACE');
  m.frame(3100); m.frame(6000); m.frame(8500); m.frame(10000);
  assert.equal(m.screen.dataset.stage,'finished');
  assert.equal(m.percent.textContent,'100%');
  assert.equal(m.progress['aria-valuenow'],'100');
  assert.deepEqual(m.lanes.map(l=>l.flag.textContent),[6,5,2,4,1,3]);
  assert.equal(m.lanes[4].classList.contains('champion'),true);
  assert.match(m.podium[0].innerHTML,/>5</);
  assert.match(m.podium[1].innerHTML,/>3</);
  assert.match(m.podium[2].innerHTML,/>6</);
  assert.equal(m.sounds.filter(s=>s==='horse-count').length,3);
  assert.equal(m.sounds.filter(s=>s==='horse-start').length,1);
  assert.equal(m.sounds.filter(s=>s==='horse-finish').length,1);
  assert.ok(m.sounds.includes('horse-hoof'));
  assert.equal(done,1);
});
test('Reduced motion skips countdown and hoof sounds and preserves the result',()=>{
  const m=setup(false); let done=0;
  m.api.animate(m.arena,[1,2,3,4,5,6],7600,()=>done++);
  assert.equal(m.screen.dataset.stage,'finished');
  assert.equal(m.sounds.length,0);
  assert.equal(m.frames.length,0);
  assert.equal(done,1);
});
test('Leaving the race stops scheduled frames',()=>{
  const m=setup(); let done=0;
  m.api.animate(m.arena,[1,2,3,4,5,6],7600,()=>done++);
  m.arena.isConnected=false; m.frame(1000);
  assert.deepEqual(m.sounds,['horse-count']);
  assert.equal(m.frames.length,0);assert.equal(done,0);
});
