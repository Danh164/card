'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {Poker, estimateEquity} = require('../games');
const Rooms = require('../rooms');

const deck = () => Array.from({length:52}, (_,i) => i);
const sum = values => values.reduce((a,b) => a+b, 0);

test('Poker practice reaches settlement at every dealer position from 3 to 6 seats', () => {
  for (let n=3; n<=6; n++) {
    for (let button=0; button<n; button++) {
      const game = new Poker(100,1387,button,deck(),n);
      assert.equal(game.stack,1387);
      assert.equal(game.turn,(button+3)%n);
      assert.deepEqual(game.log.map(row => row.seat),[(button+1)%n,(button+2)%n]);
      const acted = new Set();
      for (let i=0; game.turn>=0 && i<220; i++) {
        const before = game.log.length;
        const seat = game.turn;
        if (seat===0) game.play('call');
        else game.bot();
        if (seat===n) continue;
        assert.equal(game.log.length,before+1);
        assert.equal(game.log.at(-1).seat,seat);
        acted.add(seat);
      }
      assert.equal(game.turn,-1);
      // Everyone can fold to the big blind before it ever has to act.
      assert.ok(acted.size===n || (acted.size===n-1 && !acted.has((button+2)%n)));
      assert.equal(sum(game.deltas),0);
      assert.equal(game.delta,game.deltas[0]);
      assert.equal(sum(game.log.map(row=>row.amount)),game.pot);
      assert.ok(game.paid.every(paid => paid>=0 && paid<=game.stack));
      const result = structuredClone(game.deltas);
      game.bot();
      assert.deepEqual(game.deltas,result);
    }
  }
});

test('Poker bot uses only its own cards and public information at every non-human seat', () => {
  for (let seat=1; seat<6; seat++) {
    const game = new Poker(100,2000,(seat+3)%6,deck(),6);
    assert.equal(game.turn,seat);
    for (let i=0;i<6;i++) {
      if (i!==seat) Object.defineProperty(game.hands,i,{get(){throw Error('Read hidden hand');}});
    }
    Object.defineProperty(game,'deck',{get(){throw Error('Read undealt cards');}});
    game.bot();
    assert.equal(game.log.at(-1).seat,seat);
    assert.notEqual(game.turn,seat);
  }
  // The royal flush on the board awards equal shares to all six contenders.
  assert.ok(Math.abs(estimateEquity([1,2],[28,32,36,40,44],5)-1/6)<1e-9);
});

test('Poker journal rotates seats, keeps folds private and records fresh chips per street', t => {
  const room = new Rooms.Room('poker','AAA222',100);
  const views = [];
  const people = Array.from({length:6},(_,i) => room.join({name:'Player '+i,avatar:i%4},packet=>{
    if (packet.type !== 'state') return;
    assert.ok(Rooms.validState(packet));
    views[i]=structuredClone(packet);
  }));
  t.after(()=>room.leave(people[0]));
  room.start();
  function move(action, amount) {
    const seat=room.game.turn;
    room.handle(people[seat],{type:'move',revision:room.revision,action,amount});
  }
  move('call');
  move('fold');
  move('raise',300);
  for (let k=0;k<4;k++) move('call');
  assert.equal(room.game.round,1);
  assert.equal(room.game.pot,1500);
  move('raise',400);
  move('fold');
  for (let i=0;room.game.turn>=0 && i<30;i++) move('call');
  assert.equal(room.game.turn,-1);
  for (let me=0; me<6; me++) {
    const {game}=views[me];
    assert.deepEqual(game.log,room.game.log.map(({round,seat,action,amount})=>({
      round,seat:(seat-me+6)%6,action,amount
    })));
    for (const folded of [2,4]) {
      if (me!==folded) assert.deepEqual(game.hands[(folded-me+6)%6],[null,null]);
    }
    assert.deepEqual([0,1,2,3].map(round=>sum(game.log.filter(row=>row.round===round).map(row=>row.amount))),[1500,1600,0,0]);
    assert.equal(sum(game.deltas),0);
  }
  for (const edit of [
    g=>g.log[0].amount++,
    g=>g.log[1].round=2,
    g=>g.log[2].seat=99,
    g=>g.log[2].action='bogus',
    g=>g.hands[2]=room.game.hands[2]
  ]) {
    const altered=structuredClone(views[0]);
    edit(altered.game);
    assert.equal(Rooms.validState(altered),false);
  }
});

test('Invalid bets do not enter the log, and a fold-only win reveals no rival hand', t => {
  const room = new Rooms.Room('poker','AAA222',100);
  const views=[];
  const players=Array.from({length:4},(_,i)=>room.join({name:'P'+i,avatar:i},packet=>{
    if (packet.type==='state') views[i]=packet.game;
  }));
  t.after(()=>room.leave(players[0]));
  room.start();
  room.game.play('raise',120);
  assert.equal(room.game.log.length,2);
  for (let n=0;n<3;n++) room.handle(players[room.game.turn],{type:'move',revision:room.revision,action:'fold'});
  for (const game of views) {
    assert.equal(game.turn,-1);
    assert.ok(game.hands.slice(1).flat().every(card=>card===null));
    assert.equal(game.log.length,5);
    assert.equal(game.log.at(-1).action,'fold');
    assert.equal(sum(game.deltas),0);
  }
});

test('The journal can be opened using public bets and community cards alone', () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const source = fs.readFileSync(require.resolve('../poker-practice'),'utf8');
  const {journal} = vm.runInNewContext(source + '\nPokerPractice', {
    Cards:require('../games'), safe:String, money:String, player:i=>'P'+i, online:null,
  });
  const game = new Poker(100,2000,0,deck(),4);
  game.play('raise',300);
  for (let i=0;i<3;i++) game.play('call');
  game.advance();
  game.play('raise',400);
  const before = JSON.stringify(game);
  const {paid,log,board,round,button,turn,pot,stack} = game;
  const html = journal({paid,log,board,round,button,turn,pot,stack});
  assert.match(html,/Pre-flop.*<b>\+1200<\/b>/);
  assert.match(html,/Flop.*<b>\+400<\/b>/);
  assert.match(html,/1600 xu/);
  assert.equal((html.match(/<i class=/g)||[]).length,3);
  assert.equal(JSON.stringify(game),before);
});
