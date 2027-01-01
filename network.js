'use strict';

// A tab can reclaim its own seat. No hands, scores or pending moves go into storage.
const roomSession = (() => {
  const slot = 'baivui.guest';
  function transport() {
    if (document.querySelector('meta[name="bai-vui-socket"]')?.content) return 'socket';
    if (location.protocol !== 'file:' && document.querySelector('meta[name=bai-vui-cloud]')) return 'cloud';
  }
  function write(data) {
    try {
      if (data) sessionStorage.setItem(slot, JSON.stringify(data));
      else sessionStorage.removeItem(slot);
    } catch { /* Reconnect in memory when storage is unavailable. */ }
  }
  function restore(account) {
    let data;
    try { data = JSON.parse(sessionStorage.getItem(slot)); } catch { return; }
    if (!data) return;
    // New tabs may inherit their opener's sessionStorage. Only restore this tab.
    const navigation = globalThis.performance?.getEntriesByType?.('navigation')[0]?.type;
    if (navigation === 'navigate' || !Number.isSafeInteger(data.expires) || !data.transport || data.transport !== transport() ||
        data.account !== account || !Rooms.validCode(data.code) ||
        !/^[a-f0-9]{32}$/.test(data.resumeKey) || !Number.isSafeInteger(data.epoch) ||
        data.epoch < 0 || Date.now() > data.expires) return write(null);
    data.epoch++;
    write(data);
    return { type: 'resume', code: data.code, resumeKey: data.resumeKey, epoch: data.epoch };
  }
  const key = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),
    x => x.toString(16).padStart(2, '0')).join('');
  return { write, restore, key, transport };
})();

function connectRoom(request, receive, account = null) {
  const transport = roomSession.transport();
  const guest = transport && request.type !== 'create';
  if (request.type !== 'resume') roomSession.write(null);
  const resumeKey = guest && (request.resumeKey || roomSession.key());
  let disposed = false, opened = false, send, cleanup, reconnectUntil = 0, roomCode = request.code;
  let epoch = guest ? request.epoch || 0 : undefined;
  let timeout = setTimeout(() => end('Kết nối quá lâu. Kiểm tra mạng hoặc mã phòng.'), 16000);
  function remember() {
    if (!guest || !opened) return;
    roomSession.write({ transport, account, code: roomCode, resumeKey, epoch,
      expires: Date.now() + 40000 });
  }
  function pageHide() {
    if (!opened && request.type !== 'resume') return;
    remember();
    close(false, true);
    globalThis.addEventListener('pageshow', e => {
      if (e.persisted) location.reload();
    }, { once: true });
  }
  if (guest) globalThis.addEventListener?.('pagehide', pageHide);
  function close(leave = true, suspend = false) {
    if (disposed) return;
    disposed = true;
    clearTimeout(timeout);
    globalThis.removeEventListener?.('pagehide', pageHide);
    if (guest && !suspend) roomSession.write(null);
    cleanup?.(leave);
  }
  function end(text = 'Đã mất kết nối với phòng.') {
    if (disposed) return;
    close(false);
    receive({ type: 'end', text });
  }
  function reconnect() {
    if (reconnectUntil || disposed) return;
    reconnectUntil = Date.now() + 30000;
    clearTimeout(timeout);
    timeout = setTimeout(() => end('Không thể kết nối lại với phòng.'), 30000);
    receive({ type: 'link', until: reconnectUntil });
  }
  function restored() {
    if (!reconnectUntil || disposed) return;
    clearTimeout(timeout);
    reconnectUntil = 0;
    receive({ type: 'link', until: 0 });
  }
  function incoming(packet) {
    if (disposed || !packet) return;
    if (packet.type === 'end') return end(packet.text);
    if (packet.type === 'state') {
      if (packet.stake === undefined) packet.stake = 100;
      if (!Rooms.validState(packet) || (roomCode && roomCode !== packet.code))
        return end('Dữ liệu phòng không hợp lệ.');
      roomCode = packet.code;
      opened = true;
      clearTimeout(timeout);
      remember();
      if (reconnectUntil) packet.resumed = true;
      restored();
    }
    if (opened && packet.type !== 'link') receive(packet);
  }

  function socketRoom() {
    const url = new URL(document.querySelector('meta[name="bai-vui-socket"]').content, location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    let socket, timer, retry = 0;
    function dial() {
      if (disposed) return;
      clearTimeout(timer);
      const ws = socket = new WebSocket(url);
      ws.onopen = () => {
        if (disposed || ws !== socket) return;
        const handshake = opened || request.type === 'resume' ? { type: 'resume', code: roomCode }
          : request;
        ws.send(JSON.stringify(guest ? { ...handshake, resumeKey } : handshake));
      };
      ws.onmessage = event => {
        if (ws !== socket || disposed) return;
        const packet = JSON.parse(event.data);
        if (packet.type === 'state') retry = 0;
        incoming(packet);
      };
      ws.onclose = () => {
        if (disposed || ws !== socket) return;
        if (!guest || (!opened && request.type !== 'resume')) return end();
        reconnect();
        timer = setTimeout(dial, Math.min(2500, 350 * 2 ** retry++));
      };
    }
    function offline() {
      if (!guest || !opened || disposed) return;
      reconnect();
      socket.close();
    }
    function onlineAgain() {
      if (reconnectUntil && socket.readyState >= WebSocket.CLOSING) dial();
    }
    globalThis.addEventListener?.('offline', offline);
    globalThis.addEventListener?.('online', onlineAgain);
    cleanup = leave => {
      clearTimeout(timer);
      globalThis.removeEventListener?.('offline', offline);
      globalThis.removeEventListener?.('online', onlineAgain);
      if (leave && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'leave' }));
      socket.close();
    };
    send = packet => {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(packet));
    };
    dial();
  }

  function cloudRoom() {
    const host = request.type === 'create';
    const code = host ? Rooms.code() : request.code;
    const key = resumeKey || roomSession.key();
    let refreshAfterRetry = false;
    let resume = request.type === 'resume';
    const guests = new Map();
    const queue = [];
    let room, owner, timer, busy = false, create = !resume, seq = 1, ack = 0;
    let last = Date.now(), retry = 0, pending;

    function post(body, keepalive = false) {
      return fetch('/api/room', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, key, host, epoch, ...body }),
        keepalive, signal: AbortSignal.timeout(8000),
      });
    }
    function leaveTable() {
      post({ leave: true, seq, ack, batch: [] }, true).catch(() => {});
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
      if (!host) {
        if (packet.type === 'end') leaveTable();
        return incoming(packet);
      }
      const { id, join, person, left, message } = packet;
      let channel = guests.get(id);
      if (join && !channel) {
        channel = { id };
        channel.member = room.join(person, reply => push({ id: channel.id, packet: reply }));
        if (channel.member) guests.set(id, channel);
      } else if (channel && left) {
        guests.delete(id);
        room.leave(channel.member);
      } else if (channel && packet.resume) {
        guests.delete(id);
        channel.id = packet.resume;
        guests.set(channel.id, channel);
        room.away(channel.member, 0);
      } else if (channel && packet.awayUntil !== undefined) {
        room.away(channel.member, packet.awayUntil);
      } else if (channel) room.handle(channel.member, message);
    }
    async function poll() {
      if (disposed || busy) return;
      busy = true;
      // Freeze the batch across retries, including when a response was lost after commit.
      pending ??= { seq, ack, create, resume, person: create ? request.person : undefined,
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
        if (disposed) return;
        if (opened && guest) {
          if (!reconnectUntil) refreshAfterRetry = true;
          reconnect();
        } else if (!guest && Date.now() - last > 24000) return end('Mất kết nối với máy chủ phòng.');
        schedule(Math.min(3000, 400 * 2 ** retry++));
        return;
      }
      if (disposed) return;
      last = Date.now();
      retry = 0;
      if (pending.batch.length) seq++;
      pending = null;
      // Commit the frozen batch exactly once, then request one fresh view. A backlog
      // of earlier snapshots would briefly enable actions for turns that have ended.
      if (refreshAfterRetry) {
        refreshAfterRetry = false;
        queue.length = 0;
        epoch++;
        remember();
        seq = 1;
        ack = 0;
        resume = true;
        busy = false;
        return schedule(0);
      }
      if (create && host) {
        room = new Rooms.Room(request.id, code, request.stake, request.mode);
        owner = room.join(request.person, incoming);
      }
      create = resume = false;
      for (const item of reply.inbox) {
        if (disposed || item.n <= ack) continue;
        ack = item.n;
        deliver(item.packet);
      }
      busy = false;
      schedule(queue.length ? 0 : 650);
    }
    send = host ? msg => room.handle(owner, msg) : push;
    cleanup = leave => {
      clearTimeout(timer);
      if (owner) room.leave(owner);
      if (leave || host) leaveTable();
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
    if (request.type === 'resume') reconnect();
    if (transport === 'socket') return socketRoom();
    if (transport === 'cloud') return cloudRoom();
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
      if (!disposed && opened && !reconnectUntil) send(msg);
    },
  };
}
