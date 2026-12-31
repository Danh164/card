'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Rules=require('../classic-games'),RoomRules=require('../classic-room'),Rooms=require('../rooms');
function room(id,n,t){
  const table=new Rooms.Room(id,'ABCDEF',100);
  const states=[],members=[];
  for(let i=0;i<n;i++)members.push(table.join({name:'P'+i,avatar:i%4},p=>{
    if(p.type==='state'){
      assert.ok(Rooms.validState(JSON.parse(JSON.stringify(p))),id+' invalid state in '+p.round);
      states[i]=JSON.parse(JSON.stringify(p));
    }
  }));
  t.after(()=>table.leave(members[0]));
  const send=(i,type,extra)=>table.handle(members[i],{type,revision:table.revision,...extra});
  send(0,'start');
  return {table,states,members,send};
}
for(const id of Rules.ids)test(id+' multiplayer, 2–'+RoomRules.capacity(id)+' seats, hidden cards, legal timeouts, zero-sum and rematch',t=>{
  for(let n=2;n<=RoomRules.capacity(id);n++){
    const {table,states,send}=room(id,n,t);
    assert.equal(table.game.hands.length,n);
    assert.equal(new Set(table.game.hands.flat()).size,table.game.hands.flat().length);
    for(let i=0;i<n;i++){
      assert.deepEqual(states[i].game.hands[0],table.game.hands[i]);
      assert.ok(states[i].game.hands.slice(1).every(h=>h.every(c=>c===null)));
      assert.ok(!Object.hasOwn(states[i].game,'deck'));
      assert.ok(!states[i].game.groups||states[i].game.groups.slice(1).every(x=>x===null));
    }
    const revision=table.revision;
    send((table.game.turn+1)%n,'move',{action:'play',hand:[999]});
    assert.equal(table.revision,revision);
    let turns=0;
    while(table.game.turn>=0&&turns++<250)table.timeout();
    assert.equal(table.game.turn,-1,id+' must finish');
    assert.equal(table.game.deltas.reduce((a,b)=>a+b,0),0);
    for(let i=0;i<n;i++)assert.equal(states[i].game.delta,table.game.deltas[i]);
    for(let i=0;i<n;i++)send(i,'ready');
    assert.equal(table.round,2);
    assert.ok(table.game.turn>=0);
  }
});
test('Sâm pass cycles back to last owner; payout per remaining card',()=>{
  const g=new RoomRules.Table('sam',100,3,0);
  for(let i=0;i<3;i++)assert.ok(g.move(i,{action:'decline'}));
  g.hands=[[0],[4,8],[12,16,20]];
  assert.equal(g.move(0,{action:'play',hand:[51]}),false);
  assert.ok(g.move(0,{action:'play',hand:[0]}));
  assert.deepEqual(g.deltas,[500,-200,-300]);
});
test('Ba lá ties share the net result without creating coins',()=>{
  const g=new RoomRules.Table('bala',100,3,0);
  g.hands=[[0,4,12],[1,5,13],[2,6,17]];
  for(let i=0;i<3;i++)g.move(i,{action:'reveal'});
  assert.equal(g.turn,-1);
  assert.equal(g.deltas.reduce((x,y)=>x+y),0);
});
test('Mậu binh rejects foreign or repeated cards; compares each opponent',()=>{
  const g=new RoomRules.Table('maubinh',50,3);
  assert.equal(g.move(0,{action:'submit',groups:Rules.binhArrange(g.hands[1])}),false);
  for(let i=0;i<3;i++)assert.ok(g.move(i,{action:'submit',groups:Rules.binhArrange(g.hands[i])}));
  assert.equal(g.turn,-1);assert.equal(g.deltas.reduce((a,b)=>a+b,0),0);
});

test('three independent WebSocket clients join Ba lá, reveal in turn and share the settlement', {timeout:8000}, async t=>{
  const http=require('node:http'),{once}=require('node:events'),{WebSocket}=require('ws');
  const server=http.createServer();require('../server').attach(server);
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const sockets=Array.from({length:3},()=>new WebSocket('ws://127.0.0.1:'+server.address().port+'/play'));
  t.after(()=>{sockets.forEach(s=>s.terminate());server.close();});
  await Promise.all(sockets.map(s=>once(s,'open')));
  const person=i=>({name:'P'+i,avatar:i}),send=(i,p)=>sockets[i].send(JSON.stringify(p));
  const next=i=>once(sockets[i],'message').then(([m])=>JSON.parse(m));
  const broadcast=(i,p,n=3)=>{const pending=Array.from({length:n},(_,j)=>next(j));send(i,p);return Promise.all(pending);};
  let [a]=await broadcast(0,{type:'create',id:'bala',person:person(0),stake:100},1);
  let packets=await broadcast(1,{type:'join',code:a.code,person:person(1)},2);
  packets=await broadcast(2,{type:'join',code:a.code,person:person(2)});
  packets=await broadcast(0,{type:'start',revision:packets[0].revision});
  for(let i=0;i<3;i++){
    assert.ok(Rooms.validState(packets[i]));assert.equal(packets[i].game.hands[0].length,3);
    assert.ok(packets[i].game.hands.slice(1).every(h=>h.every(c=>c===null)));
  }
  for(let i=0;i<3;i++){
    assert.equal(packets[i].game.turn,0);
    packets=await broadcast(i,{type:'move',revision:packets[i].revision,action:'reveal'});
  }
  assert.ok(packets.every(p=>p.game.turn===-1));
  assert.equal(packets.reduce((n,p)=>n+p.game.delta,0),0);
  assert.ok(packets.every(p=>p.game.hands.flat().every(Number.isInteger)));
});

test('multi-AI tables play valid strategies through complete games and never overdraw the human wallet',()=>{
  for(const id of Rules.ids){
    const n=RoomRules.soloSeats(id),stake=500,minimum=RoomRules.soloMinimum(id,stake);
    for(let r=0;r<8;r++){
      const g=new RoomRules.Table(id,stake,n,r%n);
      let turns=0;
      while(g.turn>=0&&turns++<300)assert.ok(g.bot(),id+': invalid bot move');
      assert.equal(g.turn,-1,id+' must finish');
      assert.equal(g.deltas.reduce((a,b)=>a+b,0),0);
      assert.ok(g.deltas[0]>=-minimum);
      assert.ok(g.hands.length===n);
    }
  }
});

test('Mậu binh returns the three independent zero-sum chi ledgers only after all submissions',()=>{
  const g=new RoomRules.Table('maubinh',100,4);
  for(let i=0;i<4;i++){
    assert.equal(g.view(i).chiDeltas,null);
    assert.ok(g.view(i).groups.slice(1).every(x=>x===null));
    assert.ok(g.move(i,{action:'submit',groups:Rules.binhArrange(g.hands[i])}));
  }
  for(let seat=0;seat<4;seat++){
    const view=g.view(seat,g.deltas[seat]);
    assert.equal(view.chiDeltas.length,3);
    for(const d of view.chiDeltas)assert.equal(d.reduce((a,b)=>a+b,0),0);
    assert.equal(view.chiDeltas.reduce((a,d)=>a+d[0],0),g.deltas[seat]);
    assert.ok(RoomRules.valid(view,4));
    view.chiDeltas[1][0]+=100;
    assert.equal(RoomRules.valid(view,4),false);
  }
});
test('Cát Tê persists each resolved trick with a winning seat and hides folded card values',()=>{
  const g=new RoomRules.Table('catte',100,3);
  g.hands=[[0,8,12,16,20,24],[5,9,13,17,21,25],[4,6,10,14,18,22]];
  assert.ok(g.move(0,{action:'play',c:0}));
  assert.ok(g.move(1,{action:'discard',c:5}));
  assert.ok(g.move(2,{action:'play',c:4}));
  assert.equal(g.round,2);
  const view=g.view(1);
  assert.deepEqual(view.history,[{round:1,winner:1,plays:[{i:2,c:0},{i:0,c:null},{i:1,c:4}]}]);
  assert.deepEqual(view.trick,[]);
  assert.equal(view.taken[1],1);
  assert.ok(RoomRules.valid(view,3));
});
test('Ba Lá opens only seats which explicitly revealed, with correct visible score',()=>{
  const g=new RoomRules.Table('bala',100,3);
  assert.ok(g.move(0,{action:'reveal'}));
  const v=g.view(1);
  assert.equal(v.revealed[2],true);assert.deepEqual(v.hands[2],g.hands[0]);
  assert.ok(v.hands[1].every(x=>x===null));assert.equal(v.scores[1],null);
  assert.ok(RoomRules.valid(v,3));
});
test('Phỏm public discard ledger records the source and when a card is eaten',()=>{
  const g=new RoomRules.Table('phom',100,2);
  g.hands=[[0,20,24,28,32,36,40,44,48,51],[1,2,6,10,14,18,22,26,30]];
  assert.ok(g.move(0,{action:'discard',c:0}));
  assert.equal(g.view(1).discardOwner,1);
  assert.ok(g.move(1,{action:'eat'}));
  assert.deepEqual(g.view(1).discardHistory[1],[{c:0,eaten:0}]);
  assert.equal(g.view(1).discardOwner,null);
});

function samTable(n=3,first=0){return new RoomRules.Table('sam',100,n,first);}
function samNormal(g){for(let i=0;i<g.count;i++)assert.ok(g.move(g.turn,{action:'decline'}));return g;}
function checkSam(g){for(let i=0;i<g.count;i++)assert.ok(RoomRules.valid(g.view(i,g.turn<0?g.deltas[i]:undefined),g.count));assert.equal(g.deltas.reduce((a,b)=>a+b,0),0);}
test('Sâm declaration is before play, first reporter leads; final combination must survive all responses',()=>{
  const g=samTable();
  assert.equal(g.move(0,{action:'play',hand:[g.hands[0][0]]}),false);
  assert.ok(g.move(0,{action:'decline'}));
  assert.equal(g.move(0,{action:'report'}),false);
  assert.ok(g.move(1,{action:'report'}));assert.equal(g.turn,1);
  g.hands=[[0,1],[44],[4,5]];
  assert.ok(g.move(1,{action:'play',hand:[44]}));assert.equal(g.turn,2);
  assert.ok(g.move(2,{action:'pass'}));assert.ok(g.move(0,{action:'pass'}));
  assert.equal(g.turn,-1);assert.equal(g.samReportResult,'win');
  assert.deepEqual(g.samReport,[-2000,4000,-2000]);assert.deepEqual(g.deltas,g.samReport);
  checkSam(g);
});
test('Sâm report fails even when the reporter played the final card; independent heo chop is charged once',()=>{
  const g=samTable();assert.ok(g.move(0,{action:'report'}));
  g.hands=[[50],[0,1,2,3,4],[8,9]];
  assert.ok(g.move(0,{action:'play',hand:[50]}));
  assert.ok(g.move(1,{action:'play',hand:[0,1,2,3]}));
  assert.equal(g.samReportResult,'fail');assert.equal(g.turn,-1);
  assert.deepEqual(g.samReport,[-4000,2000,2000]);
  assert.deepEqual(g.samChopDeltas,[-500,500,0]);
  assert.deepEqual(g.deltas,[-4500,2500,2000]);checkSam(g);
  assert.equal(g.move(2,{action:'pass'}),false);
});
test('Sâm đền làng pays all remaining-card losses, thối heo remains personal',()=>{
  const g=samNormal(samTable());
  g.hands=[[4,40,48],[20],[8,12,50]];
  assert.ok(g.move(0,{action:'play',hand:[4]}));
  assert.ok(g.move(1,{action:'play',hand:[20]}));
  assert.equal(g.samDen,0);assert.deepEqual(g.samBase,[-200,500,-300]);
  assert.deepEqual(g.samDenDeltas,[-300,0,300]);assert.deepEqual(g.samRotDeltas,[-500,1000,-500]);
  assert.deepEqual(g.deltas,[-1000,1500,-500]);checkSam(g);
  const v=g.view(2,g.deltas[2]);assert.equal(v.den,1);assert.equal(v.samRots.length,2);
  v.samDenDeltas[0]+=100;assert.equal(RoomRules.valid(v,3),false);
});
test('Sâm no đền when prior single was strongest or no legal blocker, detects a voluntary pass',()=>{
  const g=samNormal(samTable());g.hands=[[4,8],[20],[12,16]];
  g.move(0,{action:'play',hand:[8]});g.move(1,{action:'play',hand:[20]});
  assert.equal(g.samDen,null);checkSam(g);
  const p=samNormal(samTable(3,2));p.hands=[[40,44],[20],[0,4,8]];
  p.move(2,{action:'play',hand:[0]});p.move(0,{action:'pass'});p.move(1,{action:'play',hand:[20]});
  assert.equal(p.samDen,0);checkSam(p);
});
test('Sâm regular chop ledger rotates publicly without revealing remaining hidden cards',()=>{
  const g=samNormal(samTable());g.hands=[[48,8],[0,1,2,3,12],[16,50]];
  g.move(0,{action:'play',hand:[48]});g.move(1,{action:'play',hand:[0,1,2,3]});
  assert.deepEqual(g.samChopDeltas,[-500,500,0]);assert.equal(g.turn,2);
  const v=g.view(2);assert.deepEqual(v.samChops,[{from:1,to:2,c:48,amount:500}]);
  assert.ok(v.hands.slice(1).every(h=>h.every(c=>c===null)));checkSam(g);
  g.move(2,{action:'pass'});g.move(0,{action:'pass'});g.move(1,{action:'play',hand:[12]});
  assert.equal(g.turn,-1);assert.deepEqual(g.samRotDeltas,[0,500,-500]);checkSam(g);
});
test('Đền làng also detects an avoidable pass that leaves a one-card leader to open and finish',()=>{
  const g=samNormal(samTable(3,1));g.hands=[[44,36],[8,20],[0,4]];
  assert.ok(g.move(1,{action:'play',hand:[8]}));
  assert.ok(g.move(2,{action:'pass'}));
  assert.ok(g.move(0,{action:'pass'}));
  assert.equal(g.turn,1);assert.equal(g.table,null);
  assert.ok(g.move(1,{action:'play',hand:[20]}));assert.equal(g.samDen,0);checkSam(g);
});
