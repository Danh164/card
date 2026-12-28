'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const Cards = require('../games');
const Rooms = require('../rooms');
const file = name => fs.readFileSync(path.join(__dirname,'..',name),'utf8');
test('Score and phase indicators use actual visible player state',()=>{
  const code=file('app.js');
  const ctx=vm.createContext({safe:String});
  vm.runInContext(code.slice(code.indexOf('function xiScore('),code.indexOf('function renderXiDach('))+'\nthis.api={xiScore,pokerStreet,tienProgress};',ctx);
  const {xiScore,pokerStreet,tienProgress}=ctx.api;
  assert.doesNotMatch(xiScore({total:19,score:19,label:'19 điểm'},true),/19|aria-valuenow/);
  assert.match(xiScore({total:23,score:0,label:'Quắc · 23'},false),/class="xi-score over"/);
  assert.match(xiScore({total:21,score:90,label:'Xì dách'},false),/aria-valuenow="21"/);
  assert.match(pokerStreet(2),/class="active" aria-current="step">Turn/);
  assert.match(tienProgress(4),/Đã đánh 9\/13/);
});
function table(id){
  const game=new Cards.BettingGame(id,100,2), notes=[], nodes=new Map();
  const element=()=>({dataset:{},textContent:'',innerHTML:'',insertAdjacentHTML(){},querySelector:s=>node(s)});
  const node=s=>{if(!nodes.has(s))nodes.set(s,element());return nodes.get(s);};
  const main={querySelector:node,classList:{contains:()=>false}};
  const ctx=vm.createContext({Cards,Rooms,game,profile:{coins:1000,lastDiceBets:{}},main,online:false,
    money:String,signed:String,coin:'',button:()=>'',icon:()=>'',sound:()=>{},notify:x=>notes.push(x),
    popup:(...args)=>{ctx.popupArgs=args;},detailButton:()=>'',updateGame:()=>{}});
  vm.runInContext(file('dice.js')+'\nthis.table=diceTable;',ctx);
  return {game,ctx,notes,node};
}
test('Dice board shows the live selection total, supports clear, and retains its cap',()=>{
  for(const id of ['taixiu','baucua']){
    const m=table(id);const click=(a,i)=>m.ctx.table.click(a,i);
    click('dice-pick',0);click('dice-pick',1);
    assert.equal(m.node('.dice-count').textContent,'2 / 10 phỉnh');
    assert.equal(m.node('.dice-spent').textContent,'200 xu');
    assert.match(m.node('.bet-grid').innerHTML,/aria-pressed="true"/);
    click('dice-clear');
    assert.equal(m.node('.dice-count').textContent,'0 / 10 phỉnh');
    for(let i=0;i<11;i++)click('dice-pick',0);
    assert.equal(m.node('.dice-count').textContent,'10 / 10 phỉnh');
    assert.match(m.notes.at(-1),/tối đa 10/);
    click('dice-roll');
    assert.equal(m.game.bets[0][0],10);
  }
});
test('Bầu cua can inspect the settled ticket without changing its result',()=>{
  const m=table('baucua');
  m.game.bets[0]=[2,0,0,0,0,0];m.game.dice=[1,1,3];m.game.turn=-1;m.game.delta=400;
  m.ctx.table.click('dice-slip',0,{});
  assert.match(m.ctx.popupArgs[1],/Nai/);
  assert.match(m.ctx.popupArgs[1],/400/);
  assert.equal(m.game.delta,400);
});

test('Tiến Lên chop cues fire once for a new solo or online event, never for old room history',()=>{
  const code=file('app.js'),heard=[];
  const ctx=vm.createContext({game:{id:'tienlen',chops:[]},online:null,sound:k=>heard.push(k)});
  vm.runInContext(code.slice(code.indexOf('let chopRoundKey='),code.indexOf('function renderGame(initial'))+'\nthis.cue=tienChopSound;',ctx);
  ctx.cue(true);ctx.game.chops.push({label:'Heo đỏ'});ctx.cue();ctx.cue();assert.deepEqual(heard,['tien-chop-2']);
  ctx.online={code:'ROOM',round:2};ctx.game={id:'tienlen',chops:[{label:'Tứ quý'}]};ctx.cue(true);assert.equal(heard.length,1);
  ctx.game={id:'tienlen',chops:[{label:'Tứ quý'},{label:'Bốn đôi thông'}]};ctx.cue();ctx.cue();assert.deepEqual(heard,['tien-chop-2','tien-chop-5']);
  ctx.online.round++;ctx.game={id:'tienlen',chops:[]};ctx.cue(true);
  ctx.game.chops.push({label:'Ba đôi thông'});ctx.cue();assert.equal(heard.at(-1),'tien-chop-3');
});
