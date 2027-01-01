'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { WebSocketServer, WebSocket } = require('ws');
const Rooms = require('./rooms');
const { accountFile } = require('./accounts');
const { createSocial, sameOrigin } = require('./social-server');

const marker = '<meta name="bai-vui-socket" content="/play">';
const holdTime = 30000;
const validKey = key => typeof key === 'string' && /^[a-f0-9]{32}$/.test(key);
function attach(server, filename) {
  const social = createSocial(filename);
  const rooms = new Map();
  // Keep bearer keys and socket handles outside the public room model.
  const resumable = new WeakMap();
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 2048 });
  server.on('upgrade', (req, socket, head) => {
    if (!['/play','/social'].includes(req.url)) return;
    if (!sameOrigin(req)) return socket.destroy();
    sockets.handleUpgrade(req, socket, head, (ws) => sockets.emit('connection', ws, req));
  });
  const ping = setInterval(() => {
    for (const ws of sockets.clients) {
      if (!ws.alive) ws.terminate();
      else {
        ws.alive = false;
        ws.ping();
      }
    }
  }, 15000);
  ping.unref();
  server.on('close', () => {
    clearInterval(ping);
    for (const room of rooms.values()) room.leave(room.members[0]);
    for (const ws of sockets.clients) ws.terminate();
    social.close();
    sockets.close();
  });

  sockets.on('connection', (ws,req) => {
    let room,
      member,
      session,
      count = 0,
      since = Date.now();
    ws.alive = true;
    ws.on('pong', () => {
      ws.alive = true;
    });
    ws.on('error', () => ws.terminate());
    if (req.url === '/social') return social.connect(ws,social.session(req));
    const initTimer = setTimeout(() => ws.close(), 10000);
    function release() {
      if (!member || member.send !== send) return;
      const seat = member;
      member = undefined;
      clearTimeout(resumable.get(seat)?.timer);
      resumable.delete(seat);
      room.leave(seat);
      if (!room.members.length && rooms.get(room.code) === room) rooms.delete(room.code);
      social.leave(ws,session);
    }
    function send(packet) {
      // Host departure also releases disconnected guests and their account seats.
      if (packet.type === 'end') release();
      if (ws.readyState !== WebSocket.OPEN) return;
      ws.send(JSON.stringify(packet));
      if (packet.type === 'end') ws.close();
    }
    ws.on('message', (data) => {
      if (ws.readyState !== WebSocket.OPEN) return;
      if (Date.now() - since > 1000) {
        count = 0;
        since = Date.now();
      }
      if (++count > 30) return ws.close();
      let msg;
      try {
        msg = JSON.parse(data);
      } catch {
        return ws.close();
      }
      if (member) {
        if (member.send !== send) return;
        if (msg?.type === 'leave') {
          release();
          return ws.close();
        }
        const waiting = !room.game;
        room.handle(member, msg);
        if (waiting && room.game) social.sync();
        return;
      }
      session=social.session(req);
      const key = validKey(msg?.resumeKey) ? msg.resumeKey : null;
      const accountId = session?.me.id;
      if (msg?.type === 'resume') {
        room = Rooms.validCode(msg.code) && rooms.get(msg.code);
        const seat = key && room && room.members.find(m => resumable.get(m)?.key === key);
        const saved = resumable.get(seat);
        if (!saved || saved.accountId !== accountId || (seat.awayUntil && seat.awayUntil <= Date.now()))
          return send({type:'end',text:'Không thể kết nối lại. Ghế đã hết hạn hoặc thông tin không khớp.'});
        clearTimeout(initTimer);
        clearTimeout(saved.timer);
        // Replace the old transport before closing it. A refresh can race its close event.
        const old = saved.ws;
        member = seat;
        member.send = send;
        saved.ws = ws;
        saved.timer = null;
        if (old.readyState === WebSocket.OPEN) {
          old.send(JSON.stringify({type:'end',text:'Bạn đã mở bàn chơi ở cửa sổ khác.'}));
          old.close();
        }
        social.join(ws,session,room,release);
        return room.away(member,0);
      }
      if (session && social.seated(session.me.id))
        return send({type:'end',text:'Tài khoản này đang ở một phòng khác.'});
      if (msg?.type === 'create' && Rooms.validGame(msg.id)) {
        if (msg.stake !== undefined && !Rooms.stakes.includes(msg.stake))
          return send({type:'end',text:'Mức cược không hợp lệ.'});
        let code;
        do {
          code = Rooms.code();
        } while (rooms.has(code));
        room = new Rooms.Room(msg.id, code, msg.stake, msg.mode);
        room.listed = msg.listed === true;
      } else if (msg?.type === 'join' && Rooms.validCode(msg.code)) room = rooms.get(msg.code);
      else if (msg?.type === 'acceptInvite') {
        room = social.inviteRoom(msg.invite,session);
        if (!room) return send({type:'end',text:'Lời mời đã hết hạn hoặc phòng không còn trống.'});
      }
      if (!room) return send({ type: 'end', text: 'Không tìm thấy phòng. Hãy kiểm tra mã mời.' });
      if (key && room.members.some(m => resumable.get(m)?.key === key))
        return send({type:'end',text:'Ghế này đã được sử dụng.'});
      clearTimeout(initTimer);
      member = room.join(session?.me || msg.person, send);
      if (member) {
        rooms.set(room.code, room);
        if (key && member !== room.members[0]) resumable.set(member,{key,accountId,ws,timer:null});
        social.join(ws,session,room,release);
      }
    });
    ws.on('close', () => {
      clearTimeout(initTimer);
      if (!member || member.send !== send) return;
      const saved = resumable.get(member);
      if (!saved) return release();
      saved.timer = setTimeout(release, holdTime);
      saved.timer.unref();
      room.away(member, Date.now() + holdTime);
    });
  });
  return (req, res, next) => {
    if (req.url !== '/api/room' || req.method !== 'GET') return social.api(req, res, next);
    const entries = Array.from(rooms.values(), room => room.listed && room.listing()).filter(Boolean);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ rooms: entries.reverse().slice(0, 100) }));
  };
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const lan = Object.values(os.networkInterfaces())
    .flat()
    .find(
      (nic) =>
        !nic.internal &&
        nic.family === 'IPv4' &&
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(nic.address)
    );
  const invite = lan ? 'http://' + lan.address + ':' + port + '/' : null;
  const page = fs
    .readFileSync(path.join(__dirname, 'dist/index.html'), 'utf8')
    .replace('<head>', '<head>' + marker);
  const localPage = invite
    ? page.replace(marker, marker + '<meta name="bai-vui-invite" content="' + invite + '">')
    : page;
  const server = http.createServer((req, res) => api(req,res,()=> {
    if (!['/', '/index.html', '/Casino-TechNews.html', '/Bai-Vui.html'].includes(req.url.split('?')[0])) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    // An invitation copied on localhost needs the address visible to other devices.
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    res.end(local && /^(localhost|127\.0\.0\.1|\[::1\]):/.test(req.headers.host) ? localPage : page);
  }));
  const api=attach(server,accountFile());
  server.listen(port, () => {
    console.log('Casino TechNews · http://localhost:' + port);
    if (invite) console.log('Chơi cùng mạng Wi-Fi · ' + invite);
  });
}

module.exports = { attach, marker };
