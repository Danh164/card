'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Table, valid } = require('../classic-room');
const Rooms = require('../rooms');

const hands = [
  [0,1,2], [4,5,44], [8,9,10], [12,13,14], [16,17,18],
  [20,21,22], [24,25,26], [28,29,30], [48,49,50], [3,6,11],
];

function views(table) {
  return table.hands.map((_, i) => {
    const state = table.view(i, table.turn < 0 ? table.deltas[i] : undefined);
    assert.ok(valid(state, table.count), 'Invalid state for seat ' + i);
    return state;
  });
}

function rejectEdits(state, edits) {
  for (const edit of edits) {
    const changed = structuredClone(state);
    edit(changed);
    assert.equal(valid(changed, state.hands.length), false, String(edit));
  }
}

test('Ba lá at ten seats shares two 9s, until a revealed Ba tây wins outright', () => {
  for (const royal of [false,true]) {
    const t = new Table('bala',100,10,0,hands.flat());
    if (royal) t.hands[9] = [32,36,40];
    for (let i=0;i<9;i++) assert.ok(t.move(i,{action:'reveal'}));
    const before = views(t);
    assert.deepEqual(before[0].scores,[9,9,5,8,1,4,7,0,6,null]);
    assert.deepEqual(before[9].hands[0],t.hands[9]);
    for (let i=0;i<9;i++) {
      assert.deepEqual(before[i].hands[9-i],[null,null,null]);
      assert.equal(before[i].scores[9-i],null);
    }
    rejectEdits(before[0], [
      g=>g.hands[0].pop(), g=>g.hands[9].push(null), g=>g.scores[9]=10,
      g=>g.scores[0]=7, g=>g.hands[1]=g.hands[0], g=>g.turn=2,
    ]);
    assert.ok(t.expire());
    const final = views(t);
    assert.deepEqual(final[1].winners,royal?[8]:[9,0]);
    assert.deepEqual(final[9].scores[0],royal?10:2);
    assert.deepEqual(t.deltas,royal?[...Array(9).fill(-100),900]:[400,400,...Array(8).fill(-100)]);
    rejectEdits(final[0],[g=>g.winners=[2],g=>g.winners.push(g.winners[0]),
      g=>g.deltas[3]+=10,g=>g.delta+=10,g=>g.hands[0].pop()]);
  }
});

test('Ba lá accepts a final reveal or the deadline once, even with duplicate packets', t => {
  for (const expired of [true,false]) {
    const room = new Rooms.Room('bala','ABCDEF',100);
    const members = Array.from({length:10},(_,i)=>room.join({name:'P'+i,avatar:i%4},()=>{}));
    t.after(()=>room.leave(members[0]));
    room.start();
    room.game.hands = structuredClone(hands);
    for(let i=0;i<9;i++) room.timeout();
    const msg = {type:'move',revision:room.revision,action:'reveal'};
    if (expired) room.deadline=Date.now()-1;
    room.handle(members[9],msg);
    room.handle(members[9],msg);
    room.timeout();
    assert.equal(room.revision,msg.revision+1);
    assert.ok(members.every(m=>m.played===1));
    assert.deepEqual(members.map(m=>m.score),[400,400,...Array(8).fill(-100)]);
  }
});

test('Cát tê replays keep early discards hidden for every seat and distinguish final discards', () => {
  const t = new Table('catte',100,3);
  t.hands=[[0,4,8,12,16,24],[1,5,20,9,13,2],[3,7,11,15,19,23]];
  function act(c,action='play') {
    assert.ok(t.move(t.turn,{action,c}));
    for(const state of views(t)) {
      for(const {round,plays} of [...state.history,{round:state.round,plays:state.trick}]) {
        for(const p of plays) if(p.c===null) {
          if(round<=4) assert.deepEqual(p,{i:p.i,c:null});
          else assert.ok(Number.isInteger(p.shown));
        }
      }
    }
  }
  const drop=c=>act(c,'discard');
  act(0); drop(1);
  rejectEdits(t.view(0),[g=>g.trick[1].shown=1,g=>g.best.shown=1,g=>g.trick[1].i=0]);
  // Even if metadata is added to the internal trick, it must never reach a viewer.
  t.trick[1].shown=1;
  drop(3);
  act(4);drop(5);drop(7);
  act(8);act(20);drop(11);
  act(9);drop(15);drop(12);
  act(13);drop(16);
  act(2);drop(24);
  const publicView = t.view(2);
  assert.deepEqual(publicView.history[0].plays[1],{i:2,c:null});
  assert.deepEqual(publicView.history[4].plays[1],{i:1,c:null,shown:16});
  assert.deepEqual(publicView.history[5].plays[1],{i:1,c:null,shown:24});
  assert.deepEqual(publicView.winners,[2]);
  rejectEdits(publicView,[g=>g.history[0].plays[1].shown=1,g=>g.history[4].plays[1].shown=undefined,
    g=>g.history[2].winner=1,g=>g.history.pop(),g=>g.hands[0].pop(),g=>g.active.push(0)]);
});

test('Cát tê ends with four rounds if only one seat has a tùng',()=>{
  const t = new Table('catte',100,3,2,Array.from({length:18},(_,i)=>i));
  for(let i=0;i<4;i++) {
    assert.ok(t.move(2,{action:'play',c:12+i}));
    assert.ok(t.move(0,{action:'discard',c:i}));
    assert.ok(t.move(1,{action:'discard',c:6+i}));
  }
  for(const state of views(t)){
    assert.equal(state.history.length,4);
    assert.equal(state.turn,-1);
    assert.deepEqual(state.active,state.winners);
    assert.ok(state.history.every(r=>r.plays.slice(1).every(p=>p.c===null&&!('shown' in p))));
  }
});
