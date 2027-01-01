'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { setTimeout: sleep } = require('node:timers/promises');
const { PGlite } = require('@electric-sql/pglite');
const { schema } = require('../cloud-db');
const { exchange } = require('../cloud-room');
const Rooms = require('../rooms');

test('cloud room handles lost responses without duplicating a guest move', { timeout: 15000 }, async t => {
  const db = new PGlite();
  await db.exec(schema.join(';'));
  const query = async (sql, args) => (await db.query(sql, args)).rows;
  let lost = false;
  const fetch = async (_, options) => {
    const data = JSON.parse(options.body);
    const result = await exchange(query, data);
    if (!data.host && data.batch.length && !lost) {
      lost = true;
      throw new Error('response dropped');
    }
    return { ok: true, json: async () => result };
  };
  const connect = runInNewContext(readFileSync(require.resolve('../network'), 'utf8') + '\nconnectRoom', {
    Rooms, crypto, fetch, AbortSignal, queueMicrotask, clearTimeout,
    setTimeout: (fn, ms) => setTimeout(fn, ms >= 16000 ? ms : Math.min(ms, 30)),
    document: { querySelector: selector => selector.includes('cloud') ? {} : null },
    location: { protocol: 'https:' },
  });
  const a = [], b = [];
  const person = { name: 'Test', avatar: 0 };
  const host = connect({ type: 'create', id: 'poker', person }, msg => a.push(msg));
  let guest;
  t.after(async () => {
    guest?.close();
    host.close();
    await sleep(100);
    await db.close();
  });
  async function until(check) {
    for (let i = 0; i < 200; i++) {
      if (check()) return;
      await sleep(20);
    }
    assert.fail(JSON.stringify([a.at(-1), b.at(-1)]));
  }
  await until(() => a.length);
  guest = connect({ type: 'join', code: a[0].code, person }, msg => b.push(msg));
  await until(() => b.length);
  host.send({ type: 'start', revision: a.at(-1).revision });
  await until(() => b.at(-1)?.game);
  assert.deepEqual(b.at(-1).game.hands[1], [null, null]);
  host.send({ type: 'move', action: 'call', revision: a.at(-1).revision });
  await until(() => b.at(-1).game.turn === 0);
  guest.send({ type: 'move', action: 'call', revision: b.at(-1).revision });
  await until(() => b.at(-1).game?.board?.length === 3);
  assert.ok(lost);
  await sleep(150);
  assert.equal(b.filter(p => p.type === 'error').length, 0);
  guest.close();
  await until(() => a.at(-1).members.length === 1);
});

test('HTTPS room admits the owner and nine guests and delivers to the tenth seat', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(schema.join(';'));
  const query = async (sql, args) => (await db.query(sql, args)).rows;
  const poll = (i, extra = {}) => exchange(query, {
    code: 'ABCDEF', key: String(i).padStart(32, '0'), host: i === 0,
    seq: 1, ack: 0, batch: [], ...extra,
  });
  await poll(0, {create: true});
  for (let i = 1; i < 10; i++) await poll(i, {create: true, person: {name: 'P' + i, avatar: 0}});
  await assert.rejects(poll(10, {create: true}), /đủ người/);
  const {inbox} = await poll(0);
  assert.equal(inbox.length, 9);
  await poll(0, {ack: 9, batch: inbox.map(({packet}, i) => ({
    id: packet.id, packet: {type: 'state', me: i + 1},
  }))});
  assert.deepEqual((await poll(9)).inbox.map(item => item.packet.me), [9]);
});

test('cloud lobby exposes only public room fields while the owner is active', async t => {
  const {listRooms} = require('../cloud-room');
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(schema.join(';'));
  const query = async (sql,args) => (await db.query(sql,args)).rows;
  const host = {code:'ABCDEF', host:true, key:'a'.repeat(32), seq:1, ack:0, batch:[]};
  const listing = {id:'tienlen', count:3, stake:200};
  await exchange(query, {...host, create:true});
  assert.deepEqual(await listRooms(query), {rooms:[]});
  const guest = {...host, host:false, key:'b'.repeat(32), create:true, listing};
  await exchange(query, guest);
  assert.deepEqual(await listRooms(query), {rooms:[]});
  await exchange(query, {...host, listing:{...listing, name:'Private'}});
  assert.deepEqual(await listRooms(query), {rooms:[{code:host.code,...listing}]});
  await exchange(query, {...host, listing:{...listing, count:4}});
  assert.deepEqual(await listRooms(query), {rooms:[]});
  await exchange(query, {...host, listing});
  await exchange(query, host);
  assert.deepEqual(await listRooms(query), {rooms:[]});
  await exchange(query, {...host, listing});
  await query("UPDATE bv_tables SET expires=now()+interval '5 seconds'");
  assert.deepEqual(await listRooms(query), {rooms:[]});
});

test('HTTPS seat survives a reload, ignores delayed requests, then expires after the grace window', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(schema.join(';'));
  const query = async (sql, args) => (await db.query(sql, args)).rows;
  const code = 'GUEST2';
  const host = { code, host:true, key:'a'.repeat(32), seq:1, ack:0, batch:[] };
  const guest = { ...host, host:false, key:'b'.repeat(32), epoch:0 };
  const reload = { ...guest, epoch:1, resume:true };
  const poll = body => exchange(query, body);
  const backdate = async ms => {
    const [{state}] = await query('SELECT state FROM bv_tables WHERE code=$1', [code]);
    state.seats[guest.key].seen = Date.now() - ms;
    await query('UPDATE bv_tables SET state=$1 WHERE code=$2', [JSON.stringify(state), code]);
  };
  await poll({...host,create:true});
  await poll({...guest,create:true,person:{name:'Lan',avatar:1}});
  const [{packet:{id}}] = (await poll(host)).inbox;
  await poll({...host,ack:1,batch:[{id,packet:{type:'state',round:1}}]});
  await poll({...guest,batch:[{type:'reaction',emoji:'👏'}]});
  await backdate(11000);
  const away = (await poll({...host,ack:2})).inbox;
  assert.equal(away.length,1);
  assert.ok(away[0].packet.awayUntil > Date.now()+26000);
  await assert.rejects(poll({...reload,key:'c'.repeat(32)}),/hết hạn/);
  assert.deepEqual((await poll(reload)).inbox,[]);
  assert.deepEqual((await poll(reload)).inbox,[]); // response dropped after commit
  await assert.rejects(poll({...guest,leave:true}),/trang khác/);
  await assert.rejects(poll({...guest,seq:2,batch:[{type:'ready'}]}),/trang khác/);
  const refresh = (await poll({...host,ack:3})).inbox;
  assert.equal(refresh.length,1);
  const target = refresh[0].packet.resume;
  assert.notEqual(id,target);
  assert.equal(refresh[0].packet.id,id);
  assert.ok(!JSON.stringify(refresh).includes(guest.key));
  await poll({...host,seq:2,ack:4,batch:[{id,packet:{type:'state',round:1}},
    {id:target,packet:{type:'state',round:2}}]});
  const current = {...guest,epoch:1};
  assert.deepEqual((await poll({...current,batch:[{type:'ready'}]})).inbox,
    [{n:1,packet:{type:'state',round:2}}]);
  await backdate(41000);
  await assert.rejects(poll({...reload,epoch:2}),/giữ ghế/);
  assert.deepEqual((await poll({...host,ack:5})).inbox[0].packet,{id:target,left:true});
  await assert.rejects(poll(reload),/hết hạn/);
});

test('a reloaded cloud tab sees the same private hand, one seat and one live timer', async t => {
  const db = new PGlite();
  await db.exec(schema.join(';'));
  const query = async (sql, args) => (await db.query(sql, args)).rows;
  const storage = new Map();
  const person = {name:'Lan',avatar:0};
  const code = readFileSync(require.resolve('../network'),'utf8');
  let dropped = false;
  const freshTab = () => {
    const events = {};
    const ctx = {
      Rooms, crypto, AbortSignal, queueMicrotask, clearTimeout,
      setTimeout:(fn,ms) => setTimeout(fn, ms >= 16000 ? ms : Math.min(ms,30)),
      document:{querySelector:s=>s.includes('cloud') ? {} : null},
      location:{protocol:'https:'},
      addEventListener:(type,fn)=>{events[type]=fn;},
      removeEventListener:type=>{delete events[type];},
      sessionStorage:{setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k),getItem:k=>storage.get(k)},
      fetch:async (_,opt)=>{
        const body=JSON.parse(opt.body);
        const result=await exchange(query,body);
        if(body.resume && !dropped){dropped=true;throw new Error('dropped after committing resume');}
        return {ok:true,json:async()=>result};
      }
    };
    return {events,...runInNewContext(code+'\n;({connectRoom,roomSession})',ctx)};
  };
  const states = [];
  const last = () => states.at(-1);
  const wait = async check => {
    for (let i=0;i<180;i++) {
      if (check()) return;
      await sleep(20);
    }
    assert.fail('No matching room state');
  };
  const host = freshTab().connectRoom({type:'create',id:'phom',person},p=>states.push(p));
  let guest;
  t.after(async()=>{guest?.close();host.close();await sleep(100);await db.close();});
  await wait(last);
  const tab = freshTab();
  let previous;
  guest = tab.connectRoom({type:'join',person,code:last().code},p=>{previous=p;});
  await wait(()=>previous);
  host.send({type:'start',revision:last().revision});
  await wait(()=>previous?.game);
  assert.ok(previous.game.hands[1].every(c=>c===null));
  tab.events.pagehide();
  const saved=JSON.parse(storage.get('baivui.guest'));
  assert.deepEqual(Object.keys(saved).sort(),['account','code','epoch','expires','resumeKey','transport']);
  const next=freshTab();
  const resumed=next.roomSession.restore(null);
  assert.equal(resumed.type,'resume');
  let recovered;
  guest=next.connectRoom(resumed,p=>{if(p.type==='state')recovered=p;});
  await wait(()=>recovered);
  assert.equal(dropped,true);
  assert.equal(recovered.resumed,true);
  assert.deepEqual(recovered.game.hands,previous.game.hands);
  assert.equal(recovered.me,previous.me);
  assert.equal(recovered.revision,previous.revision);
  assert.equal(recovered.round,previous.round);
  assert.ok(recovered.remaining<previous.remaining);
  assert.equal(last().members.length,2);
  guest.close();
  await wait(()=>last().members.length===1);
  assert.equal(storage.size,0);
});
