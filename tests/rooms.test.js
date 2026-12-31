'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { WebSocket } = require('ws');
const { attach } = require('../server');
const Rooms = require('../rooms');
const Cards=require('../games');
const { Duel, points, combination, spots, validResult } = Cards;
const OriginalTien=Cards.TienLen;

function table(t, id, count = 2, stake, mode, deck) {
  if(id==='tienlen')t.mock.method(Cards,'TienLen',function(...args){
    if(deck)args[2]=deck.slice();
    let g;do{g=new OriginalTien(...args);}while(!deck&&g.white);
    return g;
  });
  const room = new Rooms.Room(id, Rooms.code(), stake, mode);
  const inbox = Array.from({ length: count }, () => []);
  const people = inbox.map((messages, i) =>
    room.join({ name: 'Player ' + i, avatar: i % 4 }, (packet) => {
      if (packet.type === 'state') assert.ok(Rooms.validState(packet));
      messages.push(JSON.parse(JSON.stringify(packet)));
    })
  );
  t.after(() => room.leave(people[0]));
  const send = (i, type, props = {}) => room.handle(people[i], { revision: room.revision, type, ...props });
  const state = (i) => inbox[i].at(-1);
  return { room, people, send, state };
}

test('a selected stake is shared by every seat and cannot be replaced by a move', (t) => {
  for (const id of ['poker', 'tienlen', 'xidach', 'taixiu', 'baucua', 'bass', 'duangua']) {
    for (const stake of Rooms.stakes) {
      const { room, send, state } = table(t, id, 3, stake, 'count');
      assert.equal(state(2).stake, stake);
      send(0, 'start', { stake: 9999 });
      assert.equal(room.game.stake, stake);
      assert.equal(state(1).game.stake, stake);
      assert.equal(Rooms.validState({ ...state(1), stake: 9999 }), false);
      assert.equal(Rooms.validState({ ...state(1), stake: stake === 50 ? 500 : 50 }), false);
      if (id === 'tienlen') assert.equal(room.game.mode, 'count');
      if (id === 'poker') {
        assert.deepEqual(room.game.bets, [0, stake / 2, stake]);
        assert.equal(room.game.stack, 20 * stake);
      }
    }
  }
  for (const stake of [-1, 0, 123, '100', null, 7777]) {
    assert.throws(() => new Rooms.Room('xidach', Rooms.code(), stake), RangeError);
  }
});

test('dice use the room chip value for scoring and keep it through rematches', (t) => {
  const { send, state } = table(t, 'taixiu', 2, 500);
  send(0, 'start');
  for (const i of [0, 1]) send(i, 'move', { action: 'bet', bet: [2, 0] });
  assert.equal(Math.abs(state(1).game.delta), 1000);
  for (const i of [0, 1]) send(i, 'ready');
  assert.equal(state(1).game.stake, 500);
  assert.equal(state(0).round, 2);
});

test('only the host starts, extra seats are refused, and closing the host ends the room', (t) => {
  const { room, people, send, state } = table(t, 'poker', 10);
  assert.ok(Rooms.validCode(room.code));
  let rejected;
  room.join({ name: 'Eleventh', avatar: 0 }, (msg) => {
    rejected = msg;
  });
  assert.equal(rejected.type, 'end');
  send(1, 'start');
  assert.equal(state(1).type, 'error');
  assert.equal(room.game, null);
  send(0, 'start');
  room.leave(people[0]);
  assert.equal(state(1).type, 'end');
  assert.equal(room.members.length, 0);
});

test('poker protects hole cards, checks turn, raise size and revision, and rotates the button on rematch', (t) => {
  const { room, send, state } = table(t, 'poker');
  send(0, 'start');
  const first = state(0);
  for (const i of [0, 1]) {
    const g = Rooms.restore(state(i).game);
    assert.equal(g.turn, i);
    assert.equal(g.deck, undefined);
    assert.deepEqual(g.hands[0], room.game.hands[i]);
    assert.deepEqual(g.hands[1], [null, null]);
    assert.equal(g.pot, 150);
  }
  send(1, 'move', { action: 'fold' });
  send(0, 'move', { action: 'raise', amount: 999999 });
  assert.equal(room.revision, first.revision);
  send(0, 'move', { action: 'raise', amount: 300 });
  send(1, 'move', { action: 'fold', revision: first.revision });
  assert.equal(room.game.turn, 1);
  send(1, 'move', { action: 'fold' });
  assert.deepEqual(state(0).game.hands[1], [null, null]);
  assert.equal(state(0).game.delta, 100);
  assert.equal(state(1).game.delta, -100);
  send(0, 'ready');
  send(0, 'ready');
  assert.equal(room.round, 1);
  send(1, 'ready');
  assert.equal(room.round, 2);
  assert.equal(state(1).game.button, 0);
  assert.equal(state(0).members[0].score, 100);
  assert.equal(state(0).game.delta, undefined);
  room.timeout();
  assert.equal(room.game.turn, -1);
  assert.equal(state(1).game.folded, 0);
});

test('poker automatically runs out the board on an all-in and reveals the hands', (t) => {
  const { send, state } = table(t, 'poker');
  send(0, 'start');
  send(0, 'move', { action: 'raise', amount: 2000 });
  send(1, 'move', { action: 'call' });
  assert.equal(state(0).game.board.length, 5);
  assert.equal(state(1).game.turn, -1);
  assert.deepEqual(state(1).game.hands[1], state(0).game.hands[0]);
  assert.equal(state(0).game.delta + state(1).game.delta, 0);
});

test('both Xì dách seats draw, stand, and handle special hands', () => {
  // 8♠, 9♠ against 3♠, 4♠. Player two draws a ten for a tie.
  const duel = new Duel(100, 1, [28, 4, 0, 24, 20]);
  duel.play('stand');
  assert.equal(duel.turn, 1);
  duel.play('hit');
  assert.equal(points(duel.hands[1]).total, 17);
  duel.play('stand');
  assert.equal(duel.turn, 0);
  duel.play('stand');
  assert.equal(duel.turn, -1);
  assert.equal(duel.delta, 0);
  assert.equal(duel.hidden, false);
  assert.equal(new Duel(100, 0, [28, 40, 44, 45]).delta, 100);
});

test('Xì dách keeps the second turn private after the first player busts, even on timeout', (t) => {
  for (const first of [0, 1]) {
    const { room, send, state } = table(t, 'xidach');
    // Each seat starts with 15 and draws a ten.
    room.game = new Duel(100, first, [30, 31, 12, 24, 8, 28]);
    room.advance();
    send(first, 'move', { action: 'hit' });
    assert.equal(room.game.turn, 1 - first);
    assert.equal(state(first).game.delta, undefined);
    assert.deepEqual(state(1 - first).game.hands[1], [null, null, null]);
    send(1 - first, 'move', { action: 'stand' });
    assert.equal(state(1 - first).type, 'error');
    if (first) room.timeout();
    else send(1, 'move', { action: 'hit' });
    assert.equal(room.game.turn, -1);
    for (const i of [0, 1]) {
      assert.equal(state(i).game.delta, 0);
      assert.equal(state(i).members[i].score, 0);
      assert.equal(points(state(i).game.hands[1]).total, 25);
    }
  }
});

test('Xì dách auto-plays timed-out turns to completion and points are zero sum', (t) => {
  const { room, send, state } = table(t, 'xidach');
  send(0, 'start');
  for (let i = 0; i < 2 && room.game.turn !== -1; i++) {
    assert.ok(state(i).game.hands[1].every((c) => c === null));
    room.timeout();
  }
  assert.equal(state(0).game.turn, -1);
  assert.equal(state(1).game.delta + state(0).game.delta, 0);
  assert.deepEqual(state(0).game.hands[1], state(1).game.hands[0]);
});

for (const count of [2, 3, 4]) {
  test('Tiến lên plays a complete ' + count + '-person table using hints from the private views', (t) => {
    const { room, send, state, people } = table(t, 'tienlen', count);
    send(0, 'start');
    const first = room.game.turn;
    assert.ok(state(first).game.hands[0].includes(0));
    assert.equal(new Set(room.game.hands.flat()).size, count * 13);
    const revision = room.revision;
    for (const hand of [[0, 0], ['0'], [999], [0, 4], undefined]) {
      send(first, 'move', { action: 'play', hand });
      assert.equal(room.revision, revision);
    }
    room.timeout();
    assert.deepEqual(room.game.table.cards, [0]);
    for (let i = 0; i < 220 && room.game.turn >= 0; i++) {
      const seat = room.game.turn;
      const local = Rooms.restore(state(seat).game);
      assert.equal(local.turn, 0);
      assert.ok(
        local.hands
          .slice(1)
          .flat()
          .every((x) => x === null)
      );
      const hand = local.options()[0]?.cards;
      send(seat, 'move', { action: hand ? 'play' : 'pass', hand });
    }
    assert.equal(room.game.turn, -1);
    const winner = room.game.owner;
    assert.equal(state(winner).game.owner, 0);
    assert.equal(state(winner).game.baseDeltas[0], 100 * (count - 1));
    assert.equal(state(winner).game.delta, state(winner).game.baseDeltas[0]+state(winner).game.chopDeltas[0]+state(winner).game.rotDeltas[0]);
    assert.equal(
      people.reduce((total, p) => total + p.score, 0),
      0
    );
    people.forEach((_, i) => send(i, 'ready'));
    assert.equal(room.game.turn, winner);
    room.leave(people[1]);
    assert.equal(state(0).game, null);
  });
}

test(
  'two WebSocket clients create, join, play, and leave an isolated room',
  { timeout: 5000 },
  async (t) => {
    const server = http.createServer();
    attach(server);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const url = 'ws://127.0.0.1:' + server.address().port + '/play';
    const host = new WebSocket(url),
      guest = new WebSocket(url);
    t.after(() => {
      host.terminate();
      guest.terminate();
      server.close();
    });
    await Promise.all([once(host, 'open'), once(guest, 'open')]);
    async function next(socket) {
      const [msg] = await once(socket, 'message');
      return JSON.parse(msg);
    }
    const person = { name: 'Test', avatar: 0 };
    host.send(JSON.stringify({ type: 'create', id: 'poker', person, stake: 200 }));
    const { code } = await next(host);
    guest.send(JSON.stringify({ type: 'join', code, person, stake: 500 }));
    const [lobby, joined] = await Promise.all([next(host), next(guest)]);
    assert.equal(joined.members.length, 2);
    assert.equal(joined.stake, 200);
    host.send(JSON.stringify({ type: 'start', revision: lobby.revision }));
    const [a, b] = await Promise.all([next(host), next(guest)]);
    assert.deepEqual(b.game.hands[1], [null, null]);
    assert.equal(a.game.turn, 0);
    host.send(JSON.stringify({ type: 'move', revision: a.revision, action: 'fold' }));
    assert.equal((await next(guest)).game.delta, 100);
    host.close();
    assert.equal((await next(guest)).type, 'end');
  }
);

test('six-handed poker rotates blinds, reopens action and keeps folds private even at showdown', (t) => {
  const { room, state, send, people } = table(t, 'poker', 6);
  send(0, 'start');
  assert.deepEqual(room.game.bets, [0, 50, 100, 0, 0, 0]);
  const move = (i, action, amount) => {
    assert.equal(room.game.turn, i);
    assert.equal(state(i).game.turn, 0);
    send(i, 'move', { action, amount });
  };
  move(3, 'call');
  move(4, 'fold');
  move(5, 'raise', 301);
  move(0, 'call');
  move(1, 'fold');
  move(2, 'call');
  assert.equal(Rooms.restore(state(3).game).cost, 201);
  move(3, 'call');
  assert.equal(room.game.round, 1);
  assert.equal(room.game.pot, 1254);
  move(2, 'raise', 1699);
  move(3, 'call');
  move(5, 'fold');
  move(0, 'call');
  const view = state(0).game;
  assert.equal(view.turn, -1);
  assert.equal(view.board.length, 5);
  assert.deepEqual(view.out, [false, true, false, false, true, true]);
  for (const i of [1, 4, 5]) assert.deepEqual(view.hands[i], [null, null]);
  assert.equal(view.deltas[5], -301);
  assert.equal(view.deltas[1], -50);
  assert.equal(
    view.deltas.reduce((a, b) => a + b),
    0
  );
  for (const i of [0, 2, 3]) assert.deepEqual(view.hands[i], state(i).game.hands[0]);
  people.forEach((m, i) => {
    assert.equal(m.score, view.deltas[i]);
    send(i, 'ready');
  });
  assert.equal(room.game.button, 1);
  assert.equal(room.game.turn, 4);
  assert.deepEqual(state(4).game.bets, [0, 0, 0, 0, 50, 100]);
});

test('a board-only poker split distributes odd chips in position and accounts for folded blinds', (t) => {
  const { room, send, state } = table(t, 'poker', 4);
  send(0, 'start');
  // The five spades on the board form a royal flush.
  room.game.deck = [28, 32, 36, 40, 44];
  room.game.hands = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
  ];
  send(3, 'move', { action: 'call' });
  send(0, 'move', { action: 'call' });
  send(1, 'move', { action: 'fold' });
  for (let n = 0; n < 10; n++) room.timeout();
  assert.equal(room.game.turn, -1);
  assert.deepEqual(state(0).game.winners, [2, 3, 0]);
  assert.deepEqual(state(0).game.deltas, [16, -50, 17, 17]);
  assert.deepEqual(state(3).game.deltas, [17, 16, -50, 17]);
});

test('multi-seat Xì dách compares every hand with the banker, including after busts', (t) => {
  const { room, state, send } = table(t, 'xidach', 6);
  // 17, 19, 15, 18, natural, then a banker at 16. Third player busts.
  const deck = [20, 24, 25, 28, 8, 29, 21, 30, 44, 31, 22, 23, 32, 48].reverse();
  room.game = new Duel(100, 0, deck, 6);
  room.advance();
  send(0, 'move', { action: 'stand' });
  send(1, 'move', { action: 'stand' });
  send(2, 'move', { action: 'hit' });
  send(3, 'move', { action: 'stand' });
  assert.equal(room.game.turn, 5);
  assert.equal(state(5).game.banker, 0);
  assert.equal(Rooms.restore(state(5).game).canStand, true);
  assert.deepEqual(state(5).game.hands[3], [null, null, null]);
  send(5, 'move', { action: 'hit' });
  room.timeout();
  assert.equal(room.game.turn, -1);
  assert.deepEqual(state(0).game.deltas, [-100, 100, -100, 0, 100, 0]);
  assert.equal(points(state(5).game.hands[0]).total, 18);
  assert.equal(state(5).members[4].wins, 1);
});

test('only a waiting Tiến lên host can choose per-card scoring and it persists across deals', (t) => {
  const { room, send, state, people } = table(t, 'tienlen', 4);
  send(1, 'mode', { mode: 'count' });
  assert.equal(state(1).type, 'error');
  assert.equal(room.mode, 'round');
  send(0, 'mode', { mode: 'count' });
  send(0, 'start');
  send(0, 'mode', { mode: 'round' });
  assert.equal(state(0).type, 'error');
  const g = room.game;
  g.hands = [[1, 2, 3], [0], [4, 5], Array.from({ length: 13 }, (_, i) => i + 6)];
  g.turn = 1;
  send(1, 'move', { action: 'play', hand: [0] });
  assert.deepEqual(state(0).game.baseDeltas, [-300, 1800, -200, -1300]);
  assert.deepEqual(state(0).game.rotDeltas,[0,400,0,-400]);
  assert.equal(state(1).game.delta, 2200);
  assert.equal(state(0).members[1].wins, 1);
  people.forEach((_, i) => send(i, 'ready'));
  assert.equal(room.game.mode, 'count');
  assert.equal(state(1).game.turn, 0);
  assert.equal(state(1).members[1].score, 2200);
});

for (const id of ['taixiu', 'baucua', 'bass', 'duangua']) {
  test(id + ' repeats each seat’s last bet once, preserving privacy for mixed rematches', (t) => {
    const { room, send, state } = table(t, id, 2, 200);
    const a = id === 'taixiu' ? [2, 1] : [2, 1, 0, 3, ...Array(spots[id].length - 4).fill(0)];
    const b = a.slice().reverse();
    send(0, 'start');
    send(0, 'move', { action: 'bet', bet: a });
    send(1, 'move', { action: 'bet', bet: b });
    const first = room.game;
    send(1, 'ready', { repeat: true, bet: a });
    send(1, 'ready');
    send(0, 'ready', { repeat: true });
    assert.equal(room.round, 2);
    assert.equal(room.game.turn, -1);
    assert.deepEqual(room.game.bets, [a, b]);
    assert.notEqual(room.game.bets[0], first.bets[0]);
    assert.equal(room.members[0].score, first.delta + room.game.delta);
    send(0, 'ready', { repeat: true });
    send(1, 'ready');
    assert.equal(room.round, 3);
    assert.deepEqual(state(0).game.bets, [a, null]);
    assert.deepEqual(state(1).game.bets, [null, null]);
    assert.deepEqual(state(1).game.locked, [false, true]);
    room.timeout();
    send(0, 'ready');
    send(1, 'ready', { repeat: true });
    assert.deepEqual(room.game.bets, [null, null]);
  });
  test(id + ' accepts simultaneous sealed bets once, rolls once, and skips unconfirmed players', (t) => {
    const { room, state, send, people } = table(t, id, 6);
    send(0, 'start');
    const revision = room.revision;
    const deadline = room.deadline;
    const bet = spots[id].map((_, i) => (i === 1 ? 2 : 0));
    for (const n of [-1, id === 'bass' ? Number.MAX_SAFE_INTEGER : 11, 1.25, '1', null]) {
      send(0, 'move', { action: 'bet', bet: [n, ...bet.slice(1)] });
      assert.equal(state(0).type, 'error');
    }
    const place = (i) => send(i, 'move', { action: 'bet', bet, revision });
    place(0);
    assert.equal(state(1).game.dice, undefined);
    assert.equal(state(1).game.locked[5], true);
    assert.equal(state(1).game.bets[5], null);
    assert.deepEqual(state(0).game.bets[0], bet);
    place(0);
    assert.equal(state(0).type, 'error');
    assert.equal(room.deadline, deadline);
    for (let i = 1; i < 6; i++) place(i);
    assert.equal(room.game.turn, -1);
    const roll = state(0).game.dice;
    assert.ok(validResult(id, roll));
    const packet = state(0);
    assert.equal(Rooms.validState({ ...packet, game: { ...packet.game, dice: [99] } }), false);
    people.forEach((m, i) => {
      assert.deepEqual(state(i).game.dice, roll);
      assert.equal(m.score, room.game.delta);
    });
    place(0);
    assert.equal(state(0).type, 'error');
    people.forEach((_, i) => send(i, 'ready'));
    place(0);
    assert.equal(state(0).type, 'error');
    send(1, 'move', { action: 'bet', bet });
    room.timeout();
    assert.equal(state(0).game.turn, -1);
    assert.equal(state(0).game.delta, 0);
    assert.equal(state(1).game.bets[0].length, bet.length);
  });
}

test('room quickly skips a blocked hand but gives the next playable seat the full turn', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 5000 });
  const { room, send, state } = table(t, 'tienlen', 3);
  send(0, 'start');
  const g = room.game;
  g.opening = false;
  g.hands = [
    [0, 1],
    [2, 4],
    [40, 41, 42, 43],
  ];
  g.turn = 1;
  g.owner = 0;
  g.table = combination([51]);
  room.advance();
  assert.equal(state(1).remaining, Rooms.passTime);
  t.mock.timers.tick(Rooms.passTime);
  assert.equal(g.turn, 2);
  assert.equal(g.passed.has(1), true);
  assert.equal(state(2).remaining, 30000);
  t.mock.timers.tick(29999);
  assert.equal(g.turn, 2);
  t.mock.timers.tick(1);
  assert.equal(g.turn, 0);
  assert.equal(g.table, null);
});

test('Bass guesses are private to their seat and cannot overwrite or replay the shared spin', (t) => {
  t.mock.method(crypto, 'getRandomValues', (a) => a.fill(0));
  const { room, send, state, people } = table(t, 'bass', 3, 100);
  const bet = [0, 0, 1, 0, 0, 0, 0, 0];
  send(0, 'start');
  for (const i of [0, 1, 2]) send(i, 'move', { action: 'bet', bet });
  const revision = room.revision;
  send(0, 'bass-choice', { side: 'small', number: 10 });
  assert.equal(state(0).game.delta, 1800);
  assert.equal(state(0).game.guess.number, 1);
  assert.equal(state(1).game.guess, null);
  assert.equal(state(1).game.delta, 900);
  send(0, 'bass-choice', { side: 'small' });
  assert.equal(state(0).type, 'error');
  send(1, 'bass-choice', { side: 'big' });
  assert.equal(people[1].score, 0);
  assert.equal(people[1].wins, 0);
  send(2, 'ready');
  send(2, 'bass-choice', { side: 'big' });
  assert.equal(state(2).type, 'error');
  assert.equal(people[2].score, 900);
  assert.equal(room.revision, revision);
  assert.deepEqual(room.game.dice, [0]);
  send(0, 'ready', { repeat: true });
  send(1, 'ready');
  assert.equal(room.round, 2);
  assert.deepEqual(room.game.bets, [bet, null, null]);
  send(0, 'bass-choice', { side: 'small', revision });
  assert.equal(state(0).type, 'error');
  assert.equal(people[0].score, 1800);
});

test('Tiến lên room rotates chop events and settles base and chop scores exactly once', t=>{
  const {room,send,state}=table(t,'tienlen',3,100,'round');
  send(0,'start');
  const g=room.game;
  g.turn=0;g.opening=false;g.table=null;g.owner=null;g.passed.clear();
  g.hands=[[51,44],[0,1,4,5,8,9,40],[20,21,22,23]];
  send(0,'move',{action:'play',hand:[51]});
  send(1,'move',{action:'play',hand:[0,1,4,5,8,9]});
  send(2,'move',{action:'play',hand:[20,21,22,23]});
  assert.equal(g.turn,-1);
  assert.deepEqual(g.chopDeltas,[-100,-100,200]);
  assert.deepEqual(g.deltas,[-200,-200,400]);
  assert.deepEqual(state(1).game.chopDeltas,[-100,200,-100]);
  assert.deepEqual(state(1).game.chops.map(({from,to,amount})=>[from,to,amount]),[[2,0,100],[0,1,200]]);
  assert.equal(state(2).members[2].wins,1);
  assert.equal(state(2).members[2].score,400);
  send(2,'move',{action:'play',hand:[20,21,22,23]});
  assert.equal(room.members[2].score,400);
});

test('White win authoritatively settles in room before any play; rotates proof and points',t=>{
  const h=[0,5,10,15,16,21,26,31,32,37,42,47,48];
  const h2=[3,7,11,13,18,22,24,29,34,36,43,44,51];
  const {room,send,state}=table(t,'tienlen',2,100,'count',h.concat(h2));
  send(0,'start');
  assert.equal(room.game.turn,-1);
  assert.equal(state(0).game.white.label,'Sảnh rồng');
  assert.equal(state(1).game.owner,1);
  assert.deepEqual(state(0).game.whiteDeltas,[500,-500]);
  assert.deepEqual(state(1).game.whiteDeltas,[-500,500]);
  assert.equal(state(0).members[0].wins,1);
  const forged=JSON.parse(JSON.stringify(state(0)));forged.game.white.cards[0]=forged.game.white.cards[1];
  assert.equal(Rooms.validState(forged),false);
});
test('Room rot proof is rotated, auditable and rejects a double charged card',t=>{
  const {room,send,state}=table(t,'tienlen',2,100,'round');
  send(0,'start');const g=room.game;
  g.hands=[[44],[48,51,0,1,4,5,8,9]];g.opening=false;g.turn=0;
  send(0,'move',{action:'play',hand:[44]});
  assert.deepEqual(state(1).game.rotDeltas,[-350,350]);
  assert.deepEqual(state(1).game.rots.map(x=>x.from),[0,0,0]);
  assert.deepEqual(state(0).game.deltas,[450,-450]);assert.equal(room.members[0].score,450);
  const forged=JSON.parse(JSON.stringify(state(1)));forged.game.rots.push(forged.game.rots[0]);
  assert.equal(Rooms.validState(forged),false);
});

for (const id of ['poker', 'xidach', 'bala', 'taixiu', 'baucua', 'bass', 'duangua']) {
  test(id + ' accepts ten seats, keeps scores on rematch and refuses seat eleven', t => {
    const {room, send, state} = table(t, id, 10);
    let rejected;
    room.join({name:'Extra', avatar:0}, packet => { rejected = packet; });
    assert.equal(rejected.type, 'end');
    send(0, 'start');
    for (let step = 0; step < 100 && room.game.turn !== -1; step++) room.timeout();
    assert.equal(room.game.turn, -1);
    const totals = [...room.game.deltas];
    for (let i = 0; i < 10; i++) {
      const member = state(9).members[i];
      assert.equal(member.played, 1);
      assert.equal(member.lastDelta, totals[i]);
      assert.equal(member.score, totals[i]);
      assert.equal(member.wins, Number(totals[i] > 0));
      send(i, 'ready');
    }
    assert.equal(room.round, 2);
    for (let step = 0; step < 100 && room.game.turn !== -1; step++) room.timeout();
    state(0).members.forEach((m, i) => {
      assert.equal(m.played, 2);
      assert.equal(m.score, totals[i] + room.game.deltas[i]);
    });
  });
}

test('Xì dách banker settles at 15, draws, then settles the remaining seat at 18', t => {
  const {room, send, state} = table(t, 'xidach', 3);
  // Seat 1 banks at 15. Both opponents have 17.
  room.game = new Duel(100, 2, [20,24, 21,16, 22,25, 0].reverse(), 3);
  room.advance();
  send(2, 'move', {action:'settle', seat:1});
  assert.equal(state(2).type, 'error');
  send(2, 'move', {action:'stand'});
  send(0, 'move', {action:'stand'});
  assert.equal(Rooms.restore(state(1).game).canStand, true);
  for (const seat of [0,3,-1,1.5]) {
    send(1, 'move', {action:'settle', seat});
    assert.equal(state(1).type, 'error');
  }
  send(1, 'move', {action:'settle', seat:1});
  assert.deepEqual(state(1).game.hands[1], [22,25]);
  assert.deepEqual(state(1).game.hands[2], [null,null]);
  assert.deepEqual(state(2).game.settled[0], {total:15, delta:100});
  assert.equal(state(2).members[2].score, 0);
  send(1, 'move', {action:'settle', seat:1});
  assert.equal(state(1).type, 'error');
  send(1, 'move', {action:'hit'});
  assert.equal(room.game.turn, 1);
  send(1, 'move', {action:'settle', seat:2});
  assert.equal(room.game.turn, -1);
  assert.deepEqual(state(0).game.deltas, [-100,0,100]);
  assert.deepEqual(state(0).members.map(m=>m.score), [-100,0,100]);
  assert.equal(state(0).game.settled[0].total, 18);
});

test('banker cannot settle below 15 and keeps earlier outcomes on bust or timeout', t => {
  for (const bust of [true,false]) {
    const {room, send, state} = table(t, 'xidach', 3);
    room.game = new Duel(100, 0, [20,24, 21,25, 12,16, 4,28].reverse(), 3);
    room.advance();
    send(0, 'move', {action:'stand'});
    send(1, 'move', {action:'stand'});
    send(2, 'move', {action:'settle', seat:1});
    assert.equal(state(2).type, 'error');
    send(2, 'move', {action:'hit'});
    send(2, 'move', {action:'settle', seat:1});
    if (bust) send(2, 'move', {action:'hit'});
    else room.timeout();
    assert.equal(room.game.turn, -1);
    assert.deepEqual(state(0).game.deltas, bust ? [0,100,-100] : [0,0,0]);
  }
});
