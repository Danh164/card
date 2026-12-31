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
    setTimeout: (fn, ms) => setTimeout(fn, ms === 16000 ? ms : Math.min(ms, 30)),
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
