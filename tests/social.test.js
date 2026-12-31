'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const http = require('node:http');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { WebSocket } = require('ws');
const { attach } = require('../server');

async function service(t, database) {
  const server = http.createServer((req,res) => api(req,res,()=>res.writeHead(404).end()));
  const api = attach(server,database);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const address='127.0.0.1:'+server.address().port;
  const sockets=[];
  async function close() {
    for (const ws of sockets) ws.terminate();
    if (server.listening) await new Promise(resolve=>server.close(resolve));
  }
  t.after(close);
  function player(username) {
    let cookie='';
    async function post(action,fields={},status=200) {
      const response=await fetch('http://'+address+'/api/account',{
        method:'POST',headers:{'Content-Type':'application/json',cookie},
        body:JSON.stringify({username,action,...fields})
      });
      const body=await response.json();
      assert.equal(response.status,status,action+' '+JSON.stringify(body));
      const set=response.headers.get('set-cookie');
      if (set) {
        assert.match(set,/HttpOnly/);
        assert.match(set,/SameSite=Lax/);
        cookie=set.split(';')[0];
      }
      return body;
    }
    async function socket(path='/social') {
      const ws=new WebSocket('ws://'+address+path,{headers:{cookie}});
      sockets.push(ws);
      const messages=[];
      ws.on('message',event=>messages.push(JSON.parse(event)));
      await once(ws,'open');
      async function take(predicate=()=>true) {
        const deadline=Date.now()+4000;
        while(Date.now()<deadline) {
          while(messages.length){
            const msg=messages.shift();
            if(predicate(msg)) return msg;
          }
          await new Promise(resolve=>setTimeout(resolve,10));
        }
        throw Error('No matching '+path+' packet for '+username);
      }
      return {take,ws,send:msg=>ws.send(JSON.stringify(msg))};
    }
    return { post,socket,register:()=>post('register',{password:'test passphrase 123'}),get cookie(){return cookie},set cookie(value){cookie=value} };
  }
  const list = async () => (await fetch('http://' + address + '/api/room')).json();
  return {player,close,list};
}

test('Accounts persist, isolate private fields and revoke the current session on logout',async t=>{
  const folder=mkdtempSync(join(tmpdir(),'baivui-test-'));
  const filename=join(folder,'test.sqlite');
  const first=await service(t,filename);
  const a=first.player('Test_One'), b=first.player('player2');
  await a.post('register',{password:'test'},400);
  const {me}=await a.register();
  assert.deepEqual(Object.keys(me).sort(),['avatar','id','name','username']);
  assert.equal(me.username,'test_one');
  await b.register();
  await b.post('register',{username:'TEST_ONE',password:'test passphrase 123'},409);
  await a.post('profile',{name:'Thỏ Trắng',avatar:3});
  await a.post('request',{username:'player2'});
  const old=a.cookie;
  const {ws}=await a.socket();
  const closed=once(ws,'close');
  await a.post('logout');
  assert.equal((await closed)[0],4001);
  a.cookie=old;
  assert.equal((await a.post('session')).me,null);
  await a.post('request',{username:'player2'},401);
  await first.close();
  const second=await service(t,filename);
  const user=second.player('test_one');
  await user.post('login',{password:'incorrect password'},401);
  const logged=await user.post('login',{password:'test passphrase 123'});
  assert.equal(logged.me.name,'Thỏ Trắng');
  assert.equal(logged.me.avatar,3);
  const feed=await user.socket();
  const view=await feed.take();
  assert.equal(view.contacts[0].relation,'sent');
  assert.equal(view.contacts[0].status,'offline');
  assert.doesNotMatch(JSON.stringify(view),/password|salt|hash|token/);
  await second.close();
  rmSync(folder,{recursive:true,force:true});
});

test('Friend requests work both ways and online status survives closing one tab',async t=>{
  const {player}=await service(t);
  const a=player('alice'),b=player('bob');
  await a.register();await b.register();
  const sa=await a.socket(),sb=await b.socket(), extra=await b.socket();
  await a.post('request',{},400);
  await a.post('request',{username:'missing'},400);
  await a.post('request',{username:'bob'});
  await b.post('request',{username:'alice'},400);
  await a.post('accept',{username:'bob'},400);
  await b.post('cancel',{username:'alice'},400);
  const pending=await sb.take(m=>m.contacts?.[0]?.relation==='received');
  assert.equal(pending.contacts[0].username,'alice');
  await b.post('decline',{username:'alice'});
  await b.post('request',{username:'alice'});
  await b.post('cancel',{username:'alice'});
  await b.post('request',{username:'alice'});
  await a.post('accept',{username:'bob'});
  await sa.take(m=>m.contacts?.[0]?.relation==='friend');
  extra.ws.close();
  await sa.take(m=>m.contacts?.[0]?.status==='online');
  sb.ws.send('busy');
  await sa.take(m=>m.contacts?.[0]?.status==='busy');
  sb.ws.close();
  await sa.take(m=>m.contacts?.[0]?.status==='offline');
  await a.post('remove',{username:'bob'});
  await sa.take(m=>m.contacts?.length===0);
});

test('Only a seated sender can invite, only the recipient can join, stale invites cannot be used',async t=>{
  const {player}=await service(t);
  const a=player('host'), b=player('guest'), c=player('other');
  await a.register();await b.register();await c.register();
  const sa=await a.socket(),sb=await b.socket(),sc=await c.socket();
  await sc.take();
  const lobby=await a.socket('/play');
  lobby.send({type:'create',id:'poker',person:{name:'fake',avatar:0}});
  const {code,members}=await lobby.take();
  assert.equal(members[0].name,'host');
  await b.post('invite',{username:'other',code},400);
  await a.post('invite',{username:'guest',code});
  await a.post('invite',{username:'guest',code},400);
  const {invites:[invite]}=await sb.take(m=>m.invites?.length);
  assert.equal(invite.from.username,'host');
  assert.equal(invite.game,'poker');
  const wrong=await c.socket('/play');
  wrong.send({type:'acceptInvite',invite:invite.id});
  assert.equal((await wrong.take()).type,'end');
  await a.post('invite',{username:'other',code});
  const second=await sc.take(m=>m.invites?.length);
  const right=await b.socket('/play');
  right.send({type:'acceptInvite',invite:invite.id});
  const joined=await right.take();
  assert.equal(joined.code,code);
  assert.equal(joined.members[1].name,'guest');
  lobby.send({type:'start',revision:joined.revision});
  await sc.take(m=>m.invites?.length===0);
  await sa.take(m=>m.sent?.length===0 && m.others?.some(p=>p.username==='guest' && p.status==='busy'));
  const stale=await c.socket('/play');
  stale.send({type:'acceptInvite',invite:second.invites[0].id});
  assert.equal((await stale.take()).type,'end');
  const duplicate=await a.socket('/play');
  duplicate.send({type:'create',id:'poker'});
  assert.equal((await duplicate.take()).type,'end');
  assert.equal((await right.take()).game.id,'poker');
});

test('public lobby shows only open listed tables and removes a table on start', async t => {
  const { player, list } = await service(t);
  const host = await player('host').socket('/play');
  const guest = await player('guest').socket('/play');
  const other = await player('other').socket('/play');
  const person = { name: 'Local', avatar: 1 };
  other.send({type:'create', id:'poker', person, listed:false});
  await other.take();
  host.send({type:'create', id:'poker', person, listed:true});
  const {code} = await host.take();
  assert.deepEqual(await list(), {rooms:[{code, id:'poker', stake:100, count:1}]});
  guest.send({type:'join', code, person});
  const lobby = await host.take();
  await guest.take();
  assert.equal((await list()).rooms[0].count, 2);
  host.send({type:'start', revision:lobby.revision});
  await host.take();
  assert.deepEqual(await list(), {rooms:[]});
});
