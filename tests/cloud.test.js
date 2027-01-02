'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { PGlite } = require('@electric-sql/pglite');
const { createCloudAccounts, progressOf } = require('../cloud-accounts');
const { schema } = require('../cloud-db');
const { randomBytes } = require('node:crypto');

const progress = {
  coins: 13100,
  stake: 100,
  played: 1,
  wins: { tienlen: 1 },
  history: [{ id: 'tienlen', mode: 'count', delta: 3100, at: Date.now() }],
  lastDiceBets: { taixiu: { stake: 100, bet: [1, 0] } },
};

test('Cloud backups only persist known fields and bounded game data', () => {
  const state = progressOf({ ...progress, foo: 'secret', name: 'untrusted', password: 'untrusted' });
  assert.equal(state.name, undefined);
  assert.doesNotMatch(JSON.stringify(state), /secret|untrusted/);
  for (const invalid of [
    { coins: -1 },
    { history: [null] },
    { history: [{ id: 'bad' }] },
    { stake: 1 },
    { played: '1' },
  ])
    assert.throws(() => progressOf({ ...progress, ...invalid }), { status: 400 });
});

test('Postgres accounts survive function recycling and isolate sessions, saves, friends and invitations', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  for (const statement of schema) await db.exec(statement);
  const query = async (text, args) => (await db.query(text, args)).rows;
  const create = () => createCloudAccounts(query);
  let request = create();
  const password = randomBytes(18).toString('hex');
  function client(username) {
    const state = { cookie: '', id: null };
    state.post = async (action, fields = {}) => {
      const reply = await request(
        { headers: { cookie: state.cookie } },
        { username, password, action, player: state.id, ...fields },
        (token) => {
          state.cookie = 'bv_session=' + token;
        }
      );
      if (reply.me) state.id = reply.me.id;
      return reply;
    };
    return state;
  }
  const a = client('ruby'),
    b = client('jade'),
    a2 = client('Ruby');
  const first = await a.post('register');
  assert.equal(first.version, 0);
  await b.post('register');
  await assert.rejects(a2.post('register'), { status: 409 });
  await assert.rejects(a2.post('login', { password: 'incorrect!' }), { status: 401 });
  const { version } = await a.post('progress', { version: 0, progress });
  assert.equal(version, 1);
  request = create();
  const login = await a2.post('login');
  assert.equal(login.me.id, a.id);
  assert.equal(login.progress.coins, 13100);
  await assert.rejects(a2.post('progress', { version: 0, progress }), { status: 409 });
  await assert.rejects(b.post('progress', { player: a.id, version: 1, progress }), { status: 401 });
  await a.post('profile', { name: 'Hồng', avatar: 3 });
  assert.equal((await a2.post('session')).me.name, 'Hồng');
  await a.post('request', { username: 'jade' });
  await b.post('sync');
  await b.post('accept', { username: 'ruby' });
  const snapshot = await a.post('sync');
  assert.equal(snapshot.contacts[0].relation, 'friend');
  assert.equal(snapshot.others[0].status, 'online');
  assert.doesNotMatch(JSON.stringify(snapshot), /progress|hash|password|salt|token/);
  const room = { code: 'ABCDEF', game: 'baucua', username: 'jade' };
  await a.post('invite', room);
  const { invites } = await b.post('sync');
  const invite = invites[0].id;
  await assert.rejects(a.post('join', { invite }), { status: 400 });
  assert.equal((await b.post('join', { invite })).code, room.code);
  await assert.rejects(b.post('join', { invite }), { status: 400 });
  await a.post('invite', room);
  await a.post('sync', { busy: true });
  assert.equal((await b.post('sync')).invites.length, 0);
  await a.post('sync', room);
  assert.equal((await b.post('sync')).invites.length, 0);
  const cookie = a.cookie;
  await a.post('logout');
  a.cookie = cookie;
  assert.equal((await a.post('session')).me, null);
  assert.equal((await a2.post('session')).me.id, a.id);
});

test('Cloud saves support every betting table and legacy Tài xỉu tickets', () => {
  const ids = ['taixiu', 'bass', 'duangua', 'baucua'];
  const results = [[5, 5, 5], [23], [3, 4, 6, 1, 5, 2], [1, 2, 3]];
  const { spots } = require('../games');
  const lastDiceBets = Object.fromEntries(
    ids.map((id) => [id, { stake: 500, bet: spots[id].map((_, i, a) => (i === a.length - 1 ? 3 : 0)) }])
  );
  const history = ids.map((id, i) => ({ id, at: Date.now(), delta: 100, dice: results[i] }));
  const state = progressOf({
    ...progress,
    played: 4,
    wins: { bass: 1, duangua: 1 },
    history,
    lastDiceBets,
  });
  assert.deepEqual(state.history, history);
  assert.deepEqual(state.lastDiceBets, lastDiceBets);
  assert.equal(state.wins.bass, 1);
  assert.equal(state.wins.duangua, 1);
  assert.deepEqual(progressOf(progress).lastDiceBets, progress.lastDiceBets);
});

test('Classic Bass history, tickets and bonus lamps survive saves alongside old history', () => {
  const current = {
    id: 'bass',
    at: 1234,
    delta: 800,
    bassVersion: 2,
    dice: [9, 3, 5],
    guess: { side: 'small', number: 2 },
  };
  const legacy = { id: 'bass', at: 1233, delta: 500, dice: [9] };
  const last = { bassVersion: 2, stake: 100, bet: [1, 0, 0, 0, 0, 0, 0, 0] };
  const saved = progressOf({ ...progress, lastDiceBets: { bass: last }, history: [current, legacy] });
  assert.deepEqual(saved.lastDiceBets.bass, last);
  assert.deepEqual(saved.history, [current, legacy]);
  const { bass } = require('../games');
  assert.match(bass.history(current), /Cơ hội.*BAR ×120.*Táo ×3.*Nhỏ 2/);
  assert.equal(bass.history(legacy), 'Chuông');
});

test('Sâm accounting survives cloud progress serialization only when the ledger sums correctly',()=>{
  const row={id:'sam',at:Date.now(),delta:-1000,baseDelta:-200,reportDelta:0,denDelta:-300,chopDelta:0,rotDelta:-500};
  assert.deepEqual(progressOf({...progress,history:[row]}).history[0],row);
  const invalid=progressOf({...progress,history:[{...row,denDelta:-200}]}).history[0];
  assert.equal(invalid.denDelta,undefined);
});

test('Shelf sessions use verified subjects, not names or existing browser cookies', async t=>{
  const {exchange}=require('../api/shelf');
  const db=new PGlite();
  t.after(()=>db.close());
  for(const statement of schema)await db.exec(statement);
  const query=async(text,args)=>(await db.query(text,args)).rows;
  const service=createCloudAccounts(query);
  const subject='12345678-1234-1234-1234-123456789abc';
  t.mock.method(globalThis,'fetch',async(url,{headers})=>{
    assert.equal(new URL(url).pathname,'/auth/v1/user');
    return {ok:headers.authorization!=='Bearer expired',json:async()=>({
      id:headers.authorization==='Bearer b'?subject.replace('abc','def'):subject,
      email_confirmed_at:'2026-01-01',user_metadata:{name:'Tay đua'}})};
  });
  await assert.rejects(exchange(query,'Bearer expired'),{status:401});
  const a=await exchange(query,'Bearer a'), b=await exchange(query,'Bearer b');
  const get=token=>service({headers:{authorization:'Bearer '+token,cookie:'bv_session='+b.token}},{action:'session'});
  const user=await get(a.token);
  assert.equal(user.me.name,'Tay đua');
  assert.notEqual(user.me.id,(await get(b.token)).me.id);
  assert.equal(user.me.id,(await get((await exchange(query,'Bearer a')).token)).me.id);
  assert.equal((await get('bad')).me,null);
});
