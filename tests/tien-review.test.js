'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Cards = require('../games');
const Rooms = require('../rooms');

// A short first trick followed by three consecutive chops and two unplayed twos.
const plays = [[2], [], [], [], [51], [0,1,4,5,8,9], [20,21,22,23], [24,25,28,29,32,33,36,37]];
function fixture(mode = 'round') {
  const g = new Cards.TienLen(100, 0, [], 4, mode);
  g.hands = [[2,48,51], [0,1,4,5,8,9,50], [20,21,22,23,44], plays.at(-1).slice()];
  return g;
}
function ui(game, online = null) {
  const content = {innerHTML:''};
  const dialog = {
    open:false, classList:{contains:()=>true},
    querySelector:selector=>selector==='.modal-content'?content:null,
  };
  const ctx = vm.createContext({
    game, online, Cards, dialog, player:i=>'P'+i, money:String, safe:String, icon:()=>'',
    popup(title, html) { dialog.open=true; content.innerHTML=html; },
    startClock:()=>assert.fail('Review reset the turn deadline'),
    startSoloClock:()=>assert.fail('Review started a new solo timer'),
    roomAction:()=>assert.fail('Review sent a move'),
    settle:()=>assert.fail('Review paid twice'),
  });
  const app=fs.readFileSync(require.resolve('../app'),'utf8');
  const log=app.slice(app.indexOf('function tienChopLog('),app.indexOf('function tienBreakdown('));
  const review=fs.readFileSync(require.resolve('../tien-review'),'utf8');
  const api=vm.runInContext(review+'\n'+log+'\n({...TienReview,log:tienChopLog})',ctx);
  return {api, click(action,dataset) { api.click(action,{dataset}); return content.innerHTML; }};
}

test('Tiến lên records only accepted moves and restores the opener after passes',()=>{
  const g=fixture();
  g.play([]);g.play([8]);g.play([2,2]);
  assert.deepEqual(g.turns,[]);
  g.play(plays[0]);
  g.play([0]);
  assert.equal(g.turns.length,1);
  for(let i=0;i<3;i++) Cards.expireTurn(g);
  const {api,click}=ui(g);
  assert.deepEqual(api.history().map(x=>x.i),[0,1,2,3]);
  assert.equal(api.history().at(-1).opens,0);
  assert.match(api.seatLabel(0,'2 lá'),/Mở vòng/);
  assert.equal(api.seatLabel(1,'7 lá'),'7 lá');
  assert.match(api.heading(''),/Vòng 2/);
  const snapshot=JSON.stringify(g);
  assert.match(click('tien-review',{}),/Bỏ lượt/);
  assert.match(click('tien-step',{i:3}),/mở vòng 2/);
  assert.equal(JSON.stringify(g),snapshot);
  g.play(plays[4]);
  assert.equal(api.history().at(-1).round,2);
  assert.equal(api.history().at(-1).lead,true);
});

test('Four-seat replay maps every public chop and final rot fee to the exact action',()=>{
  for(const mode of ['round','count']){
    const g=fixture(mode);
    for (const move of plays) g.play(move);
    assert.equal(g.turn,-1);
    const {api,click}=ui(g);
    const before=JSON.stringify(g);
    const cuts=api.history().filter(x=>x.chop);
    assert.deepEqual(cuts.map(x=>[x.index,x.chop.index,x.from,x.i,x.chop.amount]),[
      [5,0,0,1,100],[6,1,1,2,200],[7,2,2,3,200]
    ]);
    assert.deepEqual(g.rotDeltas,[-50,-100,0,150]);
    assert.equal(g.deltas.reduce((sum,v)=>sum+v,0),0);
    const log=api.log();
    for(const step of cuts){
      assert.ok(log.includes('data-do="tien-review" data-i="'+step.index+'"'));
      const html=click('tien-review',{i:step.index});
      assert.ok(html.includes('data-at="'+step.index+'"'));
      assert.ok(html.includes('Chặt '+step.chop.label));
      assert.ok(html.includes('+'+step.chop.amount+' xu'));
    }
    g.rots.forEach((event,rot)=>{
      assert.ok(log.includes('data-i="7" data-rot="'+rot+'"'));
      assert.ok(click('tien-review',{i:7,rot}).includes('thối '+event.label));
    });
    assert.doesNotMatch(click('tien-round',{i:0}),/Chặt Heo đỏ/);
    assert.equal(JSON.stringify(g),before);
  }
});

test('Room replay rotates every seat, preserves the live clock and rejects forged transfers',t=>{
  const room = new Rooms.Room('tienlen','ABC234',100);
  const state=[];
  for(let i=0;i<4;i++) room.join({name:'P'+i,avatar:i},msg=>{
    if(msg.type==='state') state[i]=structuredClone(msg);
  });
  t.after(()=>room.leave(room.members[0]));
  room.round=1;room.game=fixture();room.advance();
  const legacy=structuredClone(state[0]);
  delete legacy.game.turns;
  assert.equal(Rooms.validState(legacy),true);
  assert.equal(ui(Rooms.restore(legacy.game),legacy).api.heading('Mở vòng'),'Mở vòng');
  legacy.game.hands[1][0]=0;
  assert.equal(Rooms.validState(legacy),false);
  for(const move of plays){
    const i=room.game.turn;
    room.handle(room.members[i],{type:'move',revision:room.revision, action:move.length?'play':'pass',hand:move});
    for(const [me,packet] of state.entries()){
      assert.ok(Rooms.validState(packet));
      const g=Rooms.restore(packet.game);
      const rel=j=>(j+4-me)%4;
      assert.deepEqual(g.turns,room.game.turns.map(({i,cards})=>({i:rel(i),cards})));
      if (g.turn>=0) assert.ok(g.hands.slice(1).flat().every(c=>c===null));
      const deadline=room.deadline, revision=room.revision;
      const {api,click}=ui(g,packet);
      for(const step of api.history()) if(step.chop){
        const chop=g.chops[step.chop.index];
        assert.deepEqual([step.from,step.i,step.chop.amount],[chop.from,chop.to,chop.amount]);
      }
      click('tien-review',{});
      assert.equal(room.deadline,deadline);
      assert.equal(room.revision,revision);
    }
  }
  for(const forge of [
    g=>g.turns[1].i=0,
    g=>g.turns[0].cards=[51],
    g=>g.turns[6].cards.push(99),
    g=>g.chops.reverse(),
    g=>g.chops[0].label='Heo đen',
    g=>g.turns.pop(),
  ]){
    const bad=structuredClone(state[0]);forge(bad.game);
    assert.equal(Rooms.validState(bad),false,String(forge));
  }
});

test('Tiến lên instant win shows the public proof with no invented moves',()=>{
  const proof=[0,5,10,15,16,21,26,31,32,37,42,47,48];
  const g=new Cards.TienLen(100,null,proof.concat([3,7,11,13,18,22,24,29,34,36,43,44,51]),2);
  assert.equal(g.turn,-1);
  const {api,click}=ui(g);
  assert.equal(api.history().length,0);
  assert.match(click('tien-review',{}),/Sảnh rồng/);
  assert.doesNotMatch(api.panel(0),/tien-step/);
});
