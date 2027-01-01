'use strict';

const { randomUUID } = require('node:crypto');
const { Accounts, UserError, sessionSeconds } = require('./accounts');
const Rooms = require('./rooms');

function sameOrigin(req) {
  const { origin, host } = req.headers;
  return !origin || origin === 'https://' + host || origin === 'http://' + host;
}

async function readJson(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json')
    throw new UserError('Dữ liệu không hợp lệ.',415);
  let size=0;
  const parts=[];
  for await (const part of req) {
    size += part.length;
    if (size > 4096) throw new UserError('Yêu cầu quá dài.',413);
    parts.push(part);
  }
  let data;
  try { data = JSON.parse(Buffer.concat(parts).toString()); } catch {}
  if (!data || typeof data.action !== 'string') throw new UserError('Dữ liệu không hợp lệ.');
  return data;
}

// Accounts and friendships persist. Presence, invitations and seats share the
// lifetime of the room process. Never accept a sender identity from the client.
function createSocial(filename) {
  const accounts = new Accounts(filename);
  const clients = new Map();
  const seats = new Map();
  const invitations = new Map();
  const limits = new Map();
  function limit(key, max, windowMs) {
    let bucket=limits.get(key);
    if (!bucket || bucket.until<=Date.now()) {
      bucket={count:0, until: Date.now()+windowMs};
      limits.set(key,bucket);
    }
    if (++bucket.count > max) throw new UserError('Bạn thao tác quá nhanh. Hãy thử lại sau.',429);
  }
  function presence() {
    const people=new Map();
    for (const {me,busy} of clients.values()) {
      const playing = busy || seats.has(me.id) || people.get(me.id)?.status === 'busy';
      people.set(me.id,{...me,status:playing?'busy':'online'});
    }
    return people;
  }
  function open(invite) {
    const {room,from,to,expires} = invite;
    return expires>Date.now() && seats.get(from.id)?.room===room && !room.game &&
      room.members.length < Rooms.capacity(room.id) && !seats.has(to);
  }
  function sync() {
    const people = presence();
    for(const [id,invite] of invitations) if(!open(invite)) invitations.delete(id);
    const packets = new Map();
    for (const [ws,{me}] of clients) {
      if (ws.readyState !== 1) continue;
      if (!packets.has(me.id)) {
        const contacts=accounts.contacts(me.id).map(p=>({...p,status:people.get(p.id)?.status || 'offline'}));
        const others=[...people.values()].filter(p=>p.id!==me.id);
        const invites=[], sent=[];
        for(const [id,inv] of invitations) {
          if(inv.to===me.id) invites.push({id,from:inv.from,game:inv.room.id,expires:inv.expires});
          if(inv.from.id===me.id) sent.push(inv.to);
        }
        packets.set(me.id,JSON.stringify({type:'social',me,contacts,others,invites,sent}));
      }
      ws.send(packets.get(me.id));
    }
  }
  function tell(id,message) {
    for (const [ws,{me}] of clients)
      if (me.id===id && ws.readyState===1) ws.send(JSON.stringify({type:'notice',message}));
  }
  function revoke(key) {
    accounts.revoke(key);
    for(const [ws,session] of clients) if(session.key===key) {
      clients.delete(ws);
      ws.close(4001,'session ended');
    }
    for(const [id,seat] of seats) if(seat.key===key) {
      seats.delete(id);
      seat.release?.();
      seat.ws.close(4001,'session ended');
    }
    sync();
  }
  const timer=setInterval(()=>{
    const now=Date.now();
    for(const [key,item] of limits) if(item.until<=now) limits.delete(key);
    const expired = new Set();
    for (const item of [...clients.values(),...seats.values()]) if(item.expires<=now) expired.add(item.key);
    for (const key of expired) revoke(key);
    if ([...invitations.values()].some(inv=>inv.expires<=now)) sync();
  },2000);
  timer.unref();

  function connect(ws,session) {
    if (!session) return ws.close(4001,'sign in');
    clients.set(ws,session);
    ws.on('message',data=>{
      const status=data.toString();
      if (!['busy','online'].includes(status)) return ws.close();
      const busy=status==='busy';
      if (!!session.busy===busy) return;
      try { limit('status:'+session.me.id,45,60000); } catch { return ws.close(); }
      session.busy=busy;
      sync();
    });
    ws.on('close',()=>{ if(clients.delete(ws)) sync(); });
    sync();
  }

  function inviteRoom(id,session) {
    const invite=invitations.get(id);
    if(!invite || !session || invite.to!==session.me.id || !open(invite)) return;
    return invite.room;
  }
  function join(ws,session,room,release) {
    if (session) seats.set(session.me.id, {...session,room,ws,release});
    sync();
  }
  function leave(ws,session) {
    if(session && seats.get(session.me.id)?.ws===ws) seats.delete(session.me.id);
    sync();
  }
  function act(me,data) {
    const {action}=data;
    if (action==='profile') {
      const next=accounts.update(me.id,data);
      for (const s of clients.values()) if(s.me.id===me.id) s.me=next;
      sync();
      return {me:next};
    }
    if(action==='dismiss') {
      const invite=invitations.get(data.invite);
      if(invite?.to!==me.id) throw new UserError('Lời mời đã hết hạn.');
      invitations.delete(data.invite);
      tell(invite.from.id,me.name+' đã từ chối lời mời vào phòng.');
      sync();
      return {};
    }
    const target=accounts.find(data.username);
    if (action==='invite') {
      const room=seats.get(me.id)?.room;
      if (!room || room.code!==data.code || room.game || room.members.length>=Rooms.capacity(room.id))
        throw new UserError('Phòng đã đầy hoặc không còn chờ người chơi.');
      if (me.id===target.id || presence().get(target.id)?.status!=='online')
        throw new UserError('Người chơi đang bận hoặc đã ngoại tuyến.');
      for (const inv of invitations.values()) if(inv.from.id===me.id && inv.to===target.id && open(inv))
        throw new UserError('Bạn đã gửi lời mời rồi.');
      limit('pair:'+me.id+':'+target.id,1,15000);
      limit('invite:'+me.id,12,60000);
      invitations.set(randomUUID(), {from:me, to:target.id, room, expires:Date.now()+90000});
    } else {
      if (action==='request') limit('add:'+me.id,20,60000);
      accounts.friendship(me.id,target.id,action);
      if (action==='request') tell(target.id,me.name+' muốn kết bạn với bạn.');
      if (action==='accept') tell(target.id,me.name+' đã đồng ý kết bạn.');
    }
    sync();
    return {};
  }
  async function api(req,res,next) {
    if (req.url!=='/api/account') return next();
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Cache-Control','no-store');
    function cookie(token='') {
      const secure = req.socket.encrypted || req.headers.origin?.startsWith('https://');
      res.setHeader('Set-Cookie',`bv_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${token?sessionSeconds:0}${secure?'; Secure':''}`);
    }
    try {
      if(req.method!=='POST' || !sameOrigin(req)) throw new UserError('Yêu cầu không hợp lệ.',403);
      const data=await readJson(req);
      const session=accounts.session(req);
      const ip=req.socket.remoteAddress;
      let reply;
      if(data.action==='session') reply={me:session?.me || null};
      else if(['login','register'].includes(data.action)) {
        limit('login:'+ip,24,60000);
        const {token,me}=await accounts.signIn(data);
        if(session) revoke(session.key);
        cookie(token);
        accounts.cleanup();
        reply={me};
      } else if(data.action==='logout'){
        if(session) revoke(session.key);
        cookie();
        reply={me:null};
      } else {
        if (!session) throw new UserError('Hãy đăng nhập lại.',401);
        limit('user:'+session.me.id,90,60000);
        reply=act(session.me,data);
      }
      res.end(JSON.stringify(reply));
    } catch(err) {
      const known=err instanceof UserError;
      if(!known) console.error('Account service',err.code || err.name);
      res.statusCode=known?err.status:500;
      res.end(JSON.stringify({error:known?err.message:'Máy chủ gặp lỗi. Hãy thử lại.'}));
    }
  }
  return {
    api, connect, join, leave, sync, inviteRoom,
    session: req=>accounts.session(req),
    seated: id=>seats.has(id),
    close() {
      clearInterval(timer);
      clients.clear();
      accounts.db.close();
    }
  };
}
module.exports={createSocial,sameOrigin};
