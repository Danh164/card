'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { WebSocketServer, WebSocket } = require('ws');
const Rooms = require('./rooms');

const marker = '<meta name="bai-vui-socket" content="/play">';
function attach(server) {
  const rooms = new Map();
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 2048 });
  server.on('upgrade', (req, socket, head) => {
    if (req.url !== '/play') return;
    if (
      req.headers.origin &&
      !['http://', 'https://'].some((p) => req.headers.origin === p + req.headers.host)
    )
      return socket.destroy();
    sockets.handleUpgrade(req, socket, head, (ws) => sockets.emit('connection', ws));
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
    for (const ws of sockets.clients) ws.terminate();
    sockets.close();
  });

  sockets.on('connection', (ws) => {
    let room,
      member,
      count = 0,
      since = Date.now();
    const initTimer = setTimeout(() => ws.close(), 10000);
    ws.alive = true;
    ws.on('pong', () => {
      ws.alive = true;
    });
    ws.on('error', () => ws.terminate());
    function send(packet) {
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
      if (member) return room.handle(member, msg);
      if (msg?.type === 'create' && Rooms.validGame(msg.id)) {
        let code;
        do {
          code = Rooms.code();
        } while (rooms.has(code));
        room = new Rooms.Room(msg.id, code);
      } else if (msg?.type === 'join' && Rooms.validCode(msg.code)) room = rooms.get(msg.code);
      if (!room) return send({ type: 'end', text: 'Không tìm thấy phòng. Hãy kiểm tra mã mời.' });
      clearTimeout(initTimer);
      member = room.join(msg.person, send);
      if (member) rooms.set(room.code, room);
    });
    ws.on('close', () => {
      clearTimeout(initTimer);
      if (!member) return;
      room.leave(member);
      if (!room.members.length && rooms.get(room.code) === room) rooms.delete(room.code);
    });
  });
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
  const server = http.createServer((req, res) => {
    if (!['/', '/index.html', '/Bai-Vui.html'].includes(req.url.split('?')[0])) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    // An invitation copied on localhost needs the address visible to other devices.
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    res.end(local && /^(localhost|127\.0\.0\.1|\[::1\]):/.test(req.headers.host) ? localPage : page);
  });
  attach(server);
  server.listen(port, () => {
    console.log('Bài Vui · http://localhost:' + port);
    if (invite) console.log('Chơi cùng mạng Wi-Fi · ' + invite);
  });
}

module.exports = { attach, marker };
