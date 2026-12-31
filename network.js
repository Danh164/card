'use strict';

// The server advertises its endpoint in the HTML. A static copy uses WebRTC
// data channels via PeerJS, with only the owner running the referee.
function connectRoom(request, receive) {
  const endpoint = document.querySelector('meta[name="bai-vui-socket"]')?.content;
  let disposed = false,
    opened = false,
    send,
    cleanup;
  const timeout = setTimeout(() => end('Kết nối quá lâu. Kiểm tra mạng hoặc mã phòng.'), 16000);
  function close() {
    if (disposed) return;
    disposed = true;
    clearTimeout(timeout);
    cleanup?.();
  }
  function end(text = 'Đã mất kết nối với phòng.') {
    if (disposed) return;
    close();
    receive({ type: 'end', text });
  }
  function incoming(packet) {
    if (disposed || !packet) return;
    if (packet.type === 'end') return end(packet.text);
    if (packet.type === 'state') {
      if (packet.stake === undefined) packet.stake = 100;
      if (!Rooms.validState(packet) || (request.code && request.code !== packet.code))
        return end('Dữ liệu phòng không hợp lệ.');
      opened = true;
      clearTimeout(timeout);
    }
    if (opened) receive(packet);
  }

  function socketRoom() {
    const url = new URL(endpoint, location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(url);
    cleanup = () => socket.close();
    send = (packet) => {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(packet));
      else end();
    };
    socket.onopen = () => send(request);
    socket.onmessage = (event) => incoming(JSON.parse(event.data));
    socket.onclose = () => end();
  }

  function cloudRoom() {
    const host = request.type === 'create';
    const code = host ? Rooms.code() : request.code;
    const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join('');
    const guests = new Map();
    const queue = [];
    let room, owner, timer, busy = false, create = true, seq = 1, ack = 0;
    let last = Date.now(), retry = 0, pending;

    function post(body, keepalive = false) {
      return fetch('/api/room', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, key, host, ...body }),
        keepalive, signal: AbortSignal.timeout(8000),
      });
    }
    function schedule(delay) {
      if (disposed || busy) return;
      clearTimeout(timer);
      timer = setTimeout(poll, delay);
    }
    function push(item) {
      if (disposed) return;
      queue.push(item);
      schedule(0);
    }
    function deliver(packet) {
      if (!host) return incoming(packet);
      const { id, join, person, left, message } = packet;
      const member = guests.get(id);
      if (join && !member) {
        const guest = room.join(person, reply => push({ id, packet: reply }));
        if (guest) guests.set(id, guest);
      } else if (member && left) {
        guests.delete(id);
        room.leave(member);
      } else if (member) room.handle(member, message);
    }
    async function poll() {
      if (disposed || busy) return;
      busy = true;
      // Freeze the batch across retries, including when a response was lost after commit.
      pending ??= { seq, ack, create, person: create ? request.person : undefined,
        batch: queue.splice(0, host ? 12 : 2) };
      let reply;
      try {
        // Presence reflects the current table even when retrying an older message batch.
        const listing = host && request.listed && room ? room.listing() : undefined;
        const response = await post({ ...pending, listing });
        reply = await response.json();
        if (!response.ok && response.status < 500 && response.status !== 429)
          return end(reply.error);
        if (!response.ok || !Array.isArray(reply.inbox)) throw new Error();
      } catch {
        busy = false;
        if (Date.now() - last > 24000) return end('Mất kết nối với máy chủ phòng.');
        schedule(Math.min(3000, 400 * 2 ** retry++));
        return;
      }
      if (disposed) return;
      last = Date.now();
      retry = 0;
      if (pending.batch.length) seq++;
      pending = null;
      if (create && host) {
        room = new Rooms.Room(request.id, code, request.stake, request.mode);
        owner = room.join(request.person, incoming);
      }
      create = false;
      for (const item of reply.inbox) {
        if (disposed || item.n <= ack) continue;
        ack = item.n;
        deliver(item.packet);
      }
      busy = false;
      schedule(queue.length ? 0 : 650);
    }
    send = host ? msg => room.handle(owner, msg) : push;
    cleanup = () => {
      clearTimeout(timer);
      if (owner) room.leave(owner);
      post({ leave: true, seq, ack, batch: [] }, true).catch(() => {});
    };
    poll();
  }

  function peerRoom() {
    if (disposed) return;
    const host = request.type === 'create';
    const prefix = 'baivui-v3-';
    const code = host ? Rooms.code() : request.code;
    const peer = new Peer(prefix + (host ? code : 'guest-' + Rooms.code() + Rooms.code()), { secure: true });
    let room, owner;
    cleanup = () => {
      if (owner) room.leave(owner);
      peer.destroy();
    };
    peer.on('error', (error) => {
      if (error.type === 'peer-unavailable') return end('Không tìm thấy phòng. Hãy kiểm tra mã mời.');
      if (!opened || !host) end('Không thể kết nối với phòng online.');
    });
    peer.on('disconnected', () => {
      if (!disposed && !peer.destroyed) peer.reconnect();
    });
    peer.on('open', () => {
      if (disposed || opened) return;
      if (host) {
        room = new Rooms.Room(request.id, code, request.stake, request.mode);
        owner = room.join(request.person, incoming);
        send = (msg) => room.handle(owner, msg);
      } else {
        const channel = peer.connect(prefix + code, { reliable: true, serialization: 'json' });
        send = (msg) => (channel.open ? channel.send(msg) : end());
        channel.on('open', () => send(request));
        channel.on('data', incoming);
        channel.on('close', () => end('Chủ phòng đã rời bàn hoặc mất kết nối.'));
        channel.on('error', () => end());
      }
    });
    peer.on('connection', (channel) => {
      if (!room || disposed) return channel.close();
      let member;
      const drop = () => {
        if (member) room.leave(member);
        member = null;
      };
      channel.on('data', (msg) => {
        if (disposed || !channel.open) return;
        if (member) return room.handle(member, msg);
        if (msg?.type !== 'join' || msg.code !== code) return channel.close();
        member = room.join(msg.person, (packet) => {
          if (channel.open) channel.send(packet);
        });
      });
      channel.on('close', drop);
      channel.on('error', drop);
    });
  }

  // Defer callbacks until the caller has its cancellation handle.
  queueMicrotask(() => {
    if (disposed) return;
    if (endpoint) return socketRoom();
    if (location.protocol !== 'file:' && document.querySelector('meta[name=bai-vui-cloud]'))
      return cloudRoom();
    if (window.Peer) return peerRoom();
    const script = document.createElement('script');
    script.src = 'node_modules/peerjs/dist/peerjs.min.js';
    script.onload = peerRoom;
    script.onerror = () => end('Thiếu PeerJS. Hãy mở bản Casino TechNews đã đóng gói hoặc chạy npm ci.');
    document.head.append(script);
  });
  return {
    close,
    send: (msg) => {
      if (!disposed && opened) send(msg);
    },
  };
}
