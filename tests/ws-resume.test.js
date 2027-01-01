'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { once, on } = require('node:events');
const http = require('node:http');
const { WebSocket } = require('ws');
const { attach } = require('../server');
const Rooms = require('../rooms');

const resumeKey = '0123456789abcdef'.repeat(2);
const person = { name: 'Guest', avatar: 1 };

async function table(t) {
  const server = http.createServer((req,res) => api(req,res,()=>res.writeHead(404).end()));
  const api = attach(server);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const address = '127.0.0.1:' + server.address().port;
  const sockets = [];
  t.after(async () => {
    for (const ws of sockets) ws.terminate();
    await new Promise(resolve => server.close(resolve));
  });

  async function connect(message, cookie = '') {
    const ws = new WebSocket('ws://' + address + '/play', {headers:{cookie}});
    sockets.push(ws);
    const packets = on(ws,'message',{signal:AbortSignal.timeout(5000)});
    const send = msg => ws.send(JSON.stringify(msg));
    const take = async (type = 'state') => {
      const text = String((await packets.next()).value[0]);
      assert.ok(!text.includes(resumeKey));
      const packet = JSON.parse(text);
      assert.equal(packet.type, type, text);
      if (type === 'state') assert.ok(Rooms.validState(packet));
      return packet;
    };
    await once(ws, 'open');
    send(message);
    return {ws,send,take};
  }

  async function account(action, cookie = '') {
    const res = await fetch('http://' + address + '/api/account', {
      method: 'POST', headers:{'Content-Type':'application/json',cookie},
      body: JSON.stringify({action, username:'guest123',password:'test passphrase 123'})
    });
    assert.equal(res.status, 200, await res.text());
    return res.headers.get('set-cookie').split(';')[0];
  }

  const host = await connect({type:'create', id:'poker', person:{name:'Host',avatar:0}, resumeKey});
  const {code} = await host.take();
  const join = {type:'join', code, person, resumeKey};
  const resume = {type:'resume', code, resumeKey};
  return {host,connect,account,join,resume};
}

test('guest resumes the same hand privately, without refreshing the turn or accepting stale moves', async t => {
  const {host,connect,join,resume} = await table(t);
  const guest = await connect(join);
  await guest.take();
  await (await connect(join)).take('end');
  host.send({type:'start', revision:(await host.take()).revision});
  const initial = await guest.take();
  await host.take();
  guest.ws.terminate();
  const offline = await host.take();
  assert.equal(offline.presenceOnly, true);
  assert.equal(offline.revision, initial.revision);
  assert.ok(offline.members[1].awayUntil > Date.now());
  assert.equal(Rooms.validState({...offline, presenceOnly:'yes'}),false);
  assert.equal(Rooms.validState({...offline, members:offline.members.map(m => ({...m,awayUntil:-1}))}),false);
  assert.deepEqual(offline.game.hands[1], [null,null]);
  await (await connect({...resume,resumeKey:'0'.repeat(32)})).take('end');
  const next = await connect(resume);
  const back = await next.take();
  assert.deepEqual(back.game, initial.game);
  assert.deepEqual(back.members, initial.members);
  assert.equal(back.presenceOnly, undefined);
  assert.equal(back.me, 1);
  assert.equal(back.revision, initial.revision);
  assert.ok(back.remaining <= offline.remaining);
  assert.equal((await host.take()).presenceOnly, true);
  host.send({type:'move',action:'call',revision:initial.revision});
  const moved = await next.take();
  await host.take();
  next.send({type:'move',action:'fold',revision:initial.revision});
  await next.take('error');
  next.send({type:'move',action:'fold',revision:moved.revision});
  assert.equal((await host.take()).game.turn, -1);
  next.send({type:'leave'});
  assert.equal((await host.take()).members.length, 1);
  await (await connect(resume)).take('end');
});

test('an immediate reload replaces the old socket, host departure releases held seats', async t => {
  const {host,connect,join,resume,account} = await table(t);
  const cookie = await account('register');
  const guest = await connect(join, cookie);
  const joined = await guest.take();
  await host.take();
  const next = await connect(resume, cookie);
  await guest.take('end');
  assert.deepEqual((await next.take()).members, joined.members);
  assert.equal((await host.take()).presenceOnly, true);
  next.ws.terminate();
  const waiting = await host.take();
  assert.equal(waiting.members.length, 2);
  host.send({type:'start',revision:waiting.revision});
  await host.take('error');
  host.ws.close();
  await once(host.ws, 'close');
  await (await connect(resume, cookie)).take('end');
  const fresh = await connect({type:'create',id:'poker'}, cookie);
  assert.equal((await fresh.take()).members.length, 1);
});

test('held accounts cannot be impersonated or seated twice, logout releases the seat', async t => {
  const {host,connect,join,resume,account} = await table(t);
  const cookie = await account('register');
  const guest = await connect(join, cookie);
  await guest.take();
  await host.take();
  guest.ws.terminate();
  await host.take();
  await (await connect(resume)).take('end');
  await (await connect({type:'create',id:'poker'}, cookie)).take('end');
  const next = await connect(resume, cookie);
  assert.equal((await next.take()).members[1].name, 'guest123');
  await host.take();
  next.ws.terminate();
  await host.take();
  await account('logout', cookie);
  assert.equal((await host.take()).members.length, 1);
  await (await connect(resume, cookie)).take('end');
});

test('invalid keys keep legacy leave behavior, a valid hold expires after 30s', async t => {
  const {host,connect,join,resume} = await table(t);
  const legacy = await connect({...join,resumeKey:'abc'});
  await legacy.take();
  await host.take();
  legacy.ws.terminate();
  const empty = await host.take();
  assert.equal(empty.members.length, 1);
  const guest = await connect(join);
  await guest.take();
  await host.take();
  t.mock.timers.enable({apis:['setTimeout','Date'],now:Date.now()});
  guest.ws.terminate();
  const away = await host.take();
  assert.equal(away.members[1].awayUntil, Date.now()+30000);
  t.mock.timers.tick(30000);
  t.mock.timers.reset();
  const expired = await host.take();
  assert.equal(expired.members.length, 1);
  assert.equal(expired.revision, empty.revision+1);
  await (await connect(resume)).take('end');
});

test('a ready player keeps their repeat bet and the next deal waits for reconnection', t => {
  const room = new Rooms.Room('taixiu',Rooms.code());
  const host = room.join(person,()=>{});
  const guest = room.join(person,()=>{});
  t.after(()=>room.leave(host));
  room.start();
  const send = (seat, type, fields) => room.handle(seat,{type,revision:room.revision,...fields});
  const {timer,deadline,revision} = room;
  room.away(guest, Date.now()+30000);
  assert.equal(room.timer,timer);
  assert.equal(room.deadline,deadline);
  assert.equal(room.revision,revision);
  const bet = {action:'bet',bet:[2,0]};
  send(guest,'move',bet);
  assert.equal(room.game.bets[1],null);
  room.away(guest,0);
  for (const seat of [host,guest]) send(seat,'move',bet);
  send(guest,'ready',{repeat:true});
  room.away(guest,Date.now()+30000);
  send(host,'ready');
  assert.equal(room.round,1);
  room.away(guest,0);
  assert.equal(room.round,2);
  assert.deepEqual(room.game.bets[1],bet.bet);
});

test('all twelve tables restore the original private seat and the current referee turn', () => {
  for (const id of ['xidach','poker','tienlen','taixiu','baucua','bass','duangua',
      'sam','bala','catte','maubinh','phom']) {
    const room = new Rooms.Room(id, Rooms.code());
    const host = room.join({name:'Host',avatar:0},()=>{});
    let view;
    const guest = room.join(person,p=>{view=structuredClone(p);});
    try {
      room.join({name:'Lan',avatar:2},()=>{});
      room.start();
      const original = view;
      const {deadline,timer} = room;
      room.away(guest,Date.now()+30000);
      room.away(guest,0);
      assert.ok(Rooms.validState(view),id);
      assert.deepEqual(view.game,original.game,id);
      assert.deepEqual(view.members,original.members,id);
      assert.equal(view.revision,original.revision,id);
      assert.equal(room.timer,timer,id);
      assert.equal(room.deadline,deadline,id);
      if (room.game.turn < 0) continue;
      room.away(guest,Date.now()+30000);
      room.timeout();
      assert.equal(view.revision,original.revision,id);
      room.away(guest,0);
      assert.equal(view.revision,room.revision,id);
      assert.ok(view.revision > original.revision,id);
      assert.equal(view.me,1,id);
      assert.equal(view.members.length,3,id);
      assert.ok(Rooms.validState(view),id);
    } finally {
      room.leave(host);
    }
  }
});
