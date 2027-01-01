'use strict';
const { randomUUID } = require('node:crypto');
const { UserError } = require('./account-core');

const Rooms = require('./rooms');

async function listRooms(query) {
  const rows = await query(`SELECT code, state->'listing' AS info FROM bv_tables
    WHERE expires > now() + interval '20 seconds' AND state->'listing' IS NOT NULL
    ORDER BY expires DESC LIMIT 100`);
  return { rooms: rows.map(row => Rooms.listing(row.code, row.info)).filter(Boolean) };
}

const seat = () => ({ id: randomUUID(), seen: Date.now(), sent: 0, received: 0, inbox: [] });
function enqueue(target, packet) {
  // A slow guest should never block broadcasts to the rest of the table.
  if (target.inbox.length >= 64 && packet.type) target.inbox.shift();
  if (target.inbox.length >= 64) throw new UserError('Phòng quá tải.', 429);
  target.inbox.push({ n: ++target.received, packet });
}

// Only the owner knows the mapping from public seat IDs to game members.
// Each browser reads its own inbox and acknowledges a contiguous prefix.
const detectAfter = 10000;
const holdFor = 30000;
function expiresAt(guest) {
  // Legacy guests do not support reconnects or presence messages.
  return guest.seen + (guest.epoch === undefined ? 0 : detectAfter) + holdFor;
}
async function exchange(query, data) {
  const { code, key, host, seq, ack, batch, leave } = data;
  if (typeof code !== 'string' || !/^[A-Z2-9]{6}$/.test(code) || typeof key !== 'string' || !/^[a-f0-9]{32}$/.test(key) ||
      typeof host !== 'boolean' || (!host && Buffer.byteLength(JSON.stringify(data)) > 4096) ||
      (data.epoch !== undefined && (host || !Number.isSafeInteger(data.epoch) || data.epoch < 0)) ||
      (data.resume && (data.create || host || leave || !data.epoch || ack || seq !== 1 || batch?.length)) ||
      !Number.isSafeInteger(seq) || seq < 1 ||
      !Number.isSafeInteger(ack) || ack < 0 || !Array.isArray(batch) || batch.length > 32)
    throw new UserError('Yêu cầu phòng không hợp lệ.');
  if (batch.some(item => !item || typeof item !== 'object' || (host && !item.packet?.type)))
    throw new UserError('Gói tin không hợp lệ.');
  if (host && data.create && !leave) {
    await query('DELETE FROM bv_tables WHERE expires <= now()');
    await query(`INSERT INTO bv_tables(code,state,expires) VALUES ($1,$2,now()+interval '40 seconds')
      ON CONFLICT DO NOTHING`, [code, JSON.stringify({ owner: key, seats: { [key]: seat() } })]);
  }
  // Concurrent polls may read the same version. Never overwrite another player's move.
  for (let attempt = 0; attempt < 6; attempt++) {
    const [row] = await query('SELECT version,state FROM bv_tables WHERE code=$1 AND expires>now()', [code]);
    if (!row) throw new UserError('Không tìm thấy phòng hoặc chủ phòng đã mất kết nối.', 404);
    const { owner, seats } = row.state;
    if (host !== (key === owner)) throw new UserError('Mã phòng đã được sử dụng.', 409);
    let dirty = false;
    const now = Date.now();
    if (host) {
      const entry = Rooms.listing(code, data.listing);
      const previous = row.state.listing;
      if (entry && (entry.count !== previous?.count || entry.id !== previous?.id || entry.stake !== previous?.stake)) {
        row.state.listing = entry;
        dirty = true;
      } else if (!entry && previous) {
        delete row.state.listing;
        dirty = true;
      }
      for (const [token, guest] of Object.entries(seats)) {
        if (token === owner) continue;
        if (now >= expiresAt(guest)) {
          enqueue(seats[owner], { id: guest.id, left: true });
          delete seats[token];
          dirty = true;
        } else if (guest.epoch !== undefined && !guest.awayUntil && now - guest.seen >= detectAfter) {
          guest.awayUntil = expiresAt(guest);
          enqueue(seats[owner], { id: guest.id, awayUntil: guest.awayUntil });
          dirty = true;
        }
      }
    }
    if (!seats[key]) {
      if (leave) return {};
      if (!data.create || host || data.epoch) throw new UserError('Phiên chơi đã hết hạn.', 410);
      if (Object.keys(seats).length >= 10) throw new UserError('Phòng đã đủ người.');
      seats[key] = seat();
      if (data.epoch === 0) seats[key].epoch = 0;
      enqueue(seats[owner], { id: seats[key].id, join: true, person: data.person });
      dirty = true;
    }
    const me = seats[key];
    if (!host) {
      if (now >= expiresAt(me)) throw new UserError('Hết thời gian giữ ghế.', 410);
      // A reload starts a new sequence. Reroute the referee's existing member
      // instead of rejoining. Old replies and old-page requests cannot cross epochs.
      if (data.resume && data.epoch > me.epoch) {
        const id = randomUUID();
        enqueue(seats[owner], { id: me.id, resume: id });
        Object.assign(me, { id, epoch: data.epoch, seen: now, sent: 0, received: 0, inbox: [] });
        delete me.awayUntil;
        dirty = true;
      }
      if (data.epoch !== me.epoch) throw new UserError('Ghế đã được mở ở trang khác.', 409);
      if (me.awayUntil && !leave) {
        delete me.awayUntil;
        enqueue(seats[owner], { id: me.id, awayUntil: 0 });
        dirty = true;
      }
    }
    if (leave && host) {
      await query('DELETE FROM bv_tables WHERE code=$1 AND state->>\'owner\'=$2', [code,key]);
      return {};
    }
    if (leave) {
      enqueue(seats[owner], { id: me.id, left: true });
      delete seats[key];
      dirty = true;
    } else {
      if (now - me.seen > 6000) {
        me.seen = now;
        dirty = true;
      }
      if (me.inbox.length && me.inbox[0].n <= ack) {
        me.inbox = me.inbox.filter(item => item.n > ack);
        dirty = true;
      }
      if (batch.length && seq > me.sent) {
        if (seq !== me.sent + 1) throw new UserError('Sai thứ tự gói tin.');
        for (const item of batch) {
          if (host) {
            const guest = Object.values(seats).find(s => s !== me && s.id === item.id);
            if (guest) enqueue(guest, item.packet);
          } else enqueue(seats[owner], { id: me.id, message: item });
        }
        me.sent = seq;
        dirty = true;
      }
    }
    if (dirty) {
      const updated = await query(`UPDATE bv_tables SET state=$1, version=version+1,
        expires=CASE WHEN $4 THEN now()+interval '40 seconds' ELSE expires END
        WHERE code=$2 AND version=$3 AND expires>now() RETURNING code`,
        [JSON.stringify(row.state), code, row.version, host]);
      if (!updated.length) continue;
    }
    return { inbox: me.inbox };
  }
  throw new UserError('Phòng đang bận.', 503);
}
module.exports = { exchange, listRooms };
