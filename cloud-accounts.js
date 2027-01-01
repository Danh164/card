'use strict';

const { randomBytes, randomUUID } = require('node:crypto');
const {
  UserError,
  identity,
  credentials,
  profile,
  handle,
  digest,
  sessionKey,
  sessionSeconds,
  passwordHash,
} = require('./account-core');
const Rooms = require('./rooms');
const Cards = require('./games');
const ClassicRules = require('./classic-games');

function progressOf(input) {
  const whole = (n) => Number.isSafeInteger(n) && n >= 0;
  const invalid = () => {
    throw new UserError('Dữ liệu ván chơi không hợp lệ.');
  };
  if (
    !input ||
    !whole(input.coins) ||
    !whole(input.played) ||
    !Array.isArray(input.history) ||
    input.history.length > 50 ||
    !Rooms.stakes.includes(input.stake)
  )
    invalid();
  const saved = {
    coins: input.coins,
    played: input.played,
    stake: input.stake,
    wins: {},
    lastDiceBets: {},
  };
  for (const key of ['sound', 'music', 'effects', 'fast', 'manualReveal', 'motion', 'coach'])
    if (typeof input[key] === 'boolean') saved[key] = input[key];
  if (['rank', 'suit', 'descending', 'pairs', 'runs'].includes(input.handOrder))
    saved.handOrder = input.handOrder;
  if (typeof input.gift === 'string' && /^\d{4}-\d\d-\d\d$/.test(input.gift)) saved.gift = input.gift;
  for (const id of ['xidach', 'poker', 'tienlen', ...Object.keys(Cards.spots), ...ClassicRules.ids]) {
    const count = input.wins?.[id] ?? 0;
    if (!whole(count) || count > input.played) invalid();
    saved.wins[id] = count;
    const last = input.lastDiceBets?.[id];
    if (
      Cards.isBetting(id) &&
      last &&
      Rooms.stakes.includes(last.stake) &&
      Cards.BettingGame.validBet(id, last.bet)
    ) {
      saved.lastDiceBets[id] = { stake: last.stake, bet: last.bet };
      if (id === 'bass' && last.bassVersion === Cards.bass.version)
        saved.lastDiceBets[id].bassVersion = Cards.bass.version;
    }
  }
  saved.history = input.history.map((item) => {
    if (!item || typeof item !== 'object') invalid();
    const { id, at, delta, mode, dice } = item;
    if (!Rooms.validGame(id) || !whole(at) || at > 8640000000000000 || !Number.isSafeInteger(delta))
      invalid();
    const entry = { id, at, delta };
    if ((id === 'xidach' || id === 'poker') && Number.isInteger(item.seats) && item.seats >= 2 && item.seats <= 6)
      entry.seats = item.seats;
    if (id === 'tienlen' && mode === 'count') entry.mode = mode;
    if(id==='tienlen'&&[item.baseDelta,item.chopDelta,item.rotDelta??0,item.whiteDelta??0].every(Number.isSafeInteger)&&item.baseDelta+item.chopDelta+(item.rotDelta??0)+(item.whiteDelta??0)===delta){
      entry.baseDelta=item.baseDelta;entry.chopDelta=item.chopDelta;entry.rotDelta=item.rotDelta??0;entry.whiteDelta=item.whiteDelta??0;
      if(Cards.whiteLabels.includes(item.white))entry.white=item.white;
    }
    if(id==='sam'&&[item.baseDelta,item.reportDelta,item.denDelta,item.chopDelta,item.rotDelta].every(Number.isSafeInteger)&&item.baseDelta+item.reportDelta+item.denDelta+item.chopDelta+item.rotDelta===delta){
      Object.assign(entry,{baseDelta:item.baseDelta,reportDelta:item.reportDelta,denDelta:item.denDelta,chopDelta:item.chopDelta,rotDelta:item.rotDelta});
    }
    if (id === 'bass' && item.bassVersion !== Cards.bass.version) {
      if (
        Array.isArray(dice) &&
        dice.length === 1 &&
        Number.isInteger(dice[0]) &&
        dice[0] >= 0 &&
        dice[0] < 24
      )
        entry.dice = dice;
    } else if (Cards.validResult(id, dice)) {
      entry.dice = dice;
      if (id === 'bass') {
        entry.bassVersion = Cards.bass.version;
        if (Cards.bass.validGuess(item.guess))
          entry.guess = { side: item.guess.side, number: item.guess.number };
      }
    }
    return entry;
  });
  return saved;
}
const lookback = "now() - interval '50 seconds'";
const activeInvite = `i.expires>now() AND s.expires>now() AND s.room=i.room AND s.game=i.game AND s.seen>${lookback}`;
const authReply = (row) => ({ me: identity(row), progress: row.progress, version: row.version });
const fields = 'id,username,name,avatar,progress,version';
function createCloudAccounts(query) {
  const one = async (sql, args) => (await query(sql, args))[0];
  async function limit(bucket, max) {
    const row = await one(
      `INSERT INTO bv_limits VALUES ($1,1,now()+interval '1 minute')
      ON CONFLICT(bucket) DO UPDATE SET
        attempts=CASE WHEN bv_limits.expires<=now() THEN 1 ELSE bv_limits.attempts+1 END,
        expires=CASE WHEN bv_limits.expires<=now() THEN EXCLUDED.expires ELSE bv_limits.expires END
      RETURNING attempts`,
      [bucket]
    );
    if (row.attempts > max) throw new UserError('Bạn thao tác quá nhanh. Thử lại sau một phút.', 429);
  }

  async function signIn(data, ip, key, cookie) {
    const { create, username, player } = credentials(data);
    await limit('auth:' + digest(ip), 24);
    const user =
      !create && (await one(`SELECT ${fields},salt,hash FROM bv_players WHERE username=$1`, [username]));
    const { salt, hash } = await passwordHash(
      data.password,
      user ? Buffer.from(user.salt, 'hex') : undefined,
      create ? undefined : user ? Buffer.from(user.hash, 'hex') : null
    );
    const row = create
      ? await one(
          `INSERT INTO bv_players(username,name,avatar,salt,hash)
      VALUES($1,$2,$3,$4,$5) ON CONFLICT(username) DO NOTHING RETURNING ${fields}`,
          [username, player.name, player.avatar, salt.toString('hex'), hash.toString('hex')]
        )
      : user;
    if (!row) throw new UserError('Tên đăng nhập này đã được sử dụng.', 409);
    const token = randomBytes(32).toString('hex');
    await query(
      `WITH old AS (DELETE FROM bv_sessions WHERE token=$1 OR expires<=now()),
      limits AS (DELETE FROM bv_limits WHERE expires<=now()), invites AS (DELETE FROM bv_invites WHERE expires<=now())
      INSERT INTO bv_sessions(token,player,expires) VALUES ($2,$3,now()+$4*interval '1 second')`,
      [key || null, digest(token), row.id, sessionSeconds]
    );
    cookie(token);
    return authReply(row);
  }

  async function friends(me, action, data) {
    const other = await one('SELECT id FROM bv_players WHERE username=$1', [handle(data.username)]);
    if (!other) throw new UserError('Không tìm thấy người chơi.');
    if (other.id === me.id) throw new UserError('Đây là tài khoản của bạn.');
    const pair = [Math.min(me.id, other.id), Math.max(me.id, other.id)];
    let result;
    if (action === 'request') {
      await limit('add:' + me.id, 20);
      result = await one(
        'INSERT INTO bv_friends(a,b,sender) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING a',
        [...pair, me.id]
      );
    } else if (action === 'accept') {
      result = await one(
        'UPDATE bv_friends SET accepted=true WHERE a=$1 AND b=$2 AND sender=$3 AND NOT accepted RETURNING a',
        [...pair, other.id]
      );
    } else if (action === 'remove') {
      result = await one('DELETE FROM bv_friends WHERE a=$1 AND b=$2 AND accepted RETURNING a', pair);
    } else if (action === 'cancel' || action === 'decline') {
      result = await one(
        'DELETE FROM bv_friends WHERE a=$1 AND b=$2 AND sender=$3 AND NOT accepted RETURNING a',
        [...pair, action === 'cancel' ? me.id : other.id]
      );
    }
    if (!result) throw new UserError('Lời mời hoặc quan hệ bạn bè đã thay đổi.');
    return {};
  }

  // Presence is a short lease, shared between instances. Room messages use a separate endpoint.
  async function presence(key, data) {
    const waiting = Rooms.validCode(data.code) && Rooms.validGame(data.game);
    await query(
      `WITH stale AS (
      DELETE FROM bv_invites WHERE session=$1 AND (room IS DISTINCT FROM $3 OR game IS DISTINCT FROM $4)
    ) UPDATE bv_sessions SET seen=now(),busy=$2,room=$3,game=$4 WHERE token=$1 AND expires>now()`,
      [key, waiting || data.busy === true, waiting ? data.code : null, waiting ? data.game : null]
    );
  }
  async function snapshot(me) {
    const rows = await query(
      `WITH live AS (
       SELECT player, bool_or(busy) AS busy FROM bv_sessions WHERE expires>now() AND seen>${lookback} GROUP BY player
      ), linked AS (
       SELECT CASE WHEN a=$1 THEN b ELSE a END AS player,
        CASE WHEN accepted THEN 'friend' WHEN sender=$1 THEN 'sent' ELSE 'received' END AS relation
       FROM bv_friends WHERE a=$1 OR b=$1
      )
      SELECT p.id,p.name,p.username,p.avatar,linked.relation,
       CASE WHEN live.busy THEN 'busy' WHEN live.player IS NULL THEN 'offline' ELSE 'online' END AS status
      FROM live FULL JOIN linked USING (player) JOIN bv_players p ON p.id=COALESCE(live.player,linked.player)
      WHERE p.id<>$1 ORDER BY linked.relation NULLS LAST,p.username LIMIT 500`,
      [me.id]
    );
    const invitations = await query(
      `SELECT i.id,i.sender,i.recipient,i.game,extract(epoch FROM i.expires)*1000 AS expires,
      p.username,p.name,p.avatar FROM bv_invites i JOIN bv_sessions s ON s.token=i.session
      JOIN bv_players p ON p.id=i.sender WHERE (i.recipient=$1 OR i.sender=$1) AND ${activeInvite}`,
      [me.id]
    );
    const invites = [],
      sent = [];
    for (const item of invitations) {
      if (item.sender === me.id) sent.push(item.recipient);
      else
        invites.push({
          id: item.id,
          from: identity({ ...item, id: item.sender }),
          game: item.game,
          expires: Number(item.expires),
        });
    }
    return {
      me: identity(me),
      others: rows.filter((p) => p.status !== 'offline'),
      contacts: rows.filter((p) => p.relation),
      invites,
      sent,
    };
  }
  async function invite(key, me, data) {
    await limit('invite:' + me.id, 12);
    const row = await one(
      `INSERT INTO bv_invites(id,sender,recipient,session,game,room,expires)
      SELECT $1,$2,p.id,s.token,s.game,s.room,now()+interval '90 seconds'
      FROM bv_players p JOIN bv_sessions s ON s.token=$3
      WHERE p.username=$4 AND p.id<>$2 AND s.room=$5 AND s.seen>${lookback} AND s.expires>now()
      AND (SELECT bool_or(busy) FROM bv_sessions WHERE player=p.id AND seen>${lookback} AND expires>now()) IS FALSE
      ON CONFLICT(sender,recipient) DO UPDATE SET id=EXCLUDED.id,session=EXCLUDED.session,room=EXCLUDED.room,game=EXCLUDED.game,expires=EXCLUDED.expires
      WHERE bv_invites.expires<=now() OR bv_invites.room<>EXCLUDED.room
      RETURNING id`,
      [randomUUID(), me.id, key, handle(data.username), data.code]
    );
    if (!row) throw new UserError('Người chơi đang bận, đã nhận lời mời hoặc đã ngoại tuyến.');
    return {};
  }
  async function request(req, data, cookie) {
    const key = sessionKey(req),
      action = data.action;
    if (action === 'login' || action === 'register') {
      const ip = (
        req.headers['x-vercel-forwarded-for'] ||
        req.headers['x-forwarded-for'] ||
        req.socket?.remoteAddress ||
        'local'
      )
        .split(',')[0]
        .trim();
      return signIn(data, ip, key, cookie);
    }
    if (action === 'logout') {
      if (key) await query('DELETE FROM bv_sessions WHERE token=$1', [key]);
      cookie('');
      return { me: null };
    }
    const me =
      key &&
      (await one(
        `SELECT id,username,name,avatar,version ${action === 'session' ? ',progress' : ''}
      FROM bv_sessions s JOIN bv_players p ON p.id=s.player WHERE s.token=$1 AND expires>now()`,
        [key]
      ));
    if (action === 'session') return me ? authReply(me) : { me: null };
    if (!me || data.player !== me.id) throw new UserError('Hãy đăng nhập lại.', 401);
    if (action === 'sync') {
      await presence(key, data);
      return snapshot(me);
    }
    if (action === 'progress') {
      if (!Number.isInteger(data.version) || data.version < 0) throw new UserError('Thiếu phiên bản lưu.');
      const row = await one(
        `UPDATE bv_players SET progress=$2::jsonb,version=version+1 WHERE id=$1 AND version=$3 RETURNING version`,
        [me.id, JSON.stringify(progressOf(data.progress)), data.version]
      );
      if (!row)
        throw new UserError('Tiến độ đã thay đổi trên thiết bị khác. Hãy tải lại để nhận bản mới.', 409);
      return row;
    }
    if (action === 'profile') {
      const next = profile(data);
      return {
        me: await one(
          'UPDATE bv_players SET name=$2,avatar=$3 WHERE id=$1 RETURNING id,username,name,avatar',
          [me.id, next.name, next.avatar]
        ),
      };
    }
    if (action === 'invite') {
      if (!Rooms.validGame(data.game) || !Rooms.validCode(data.code))
        throw new UserError('Phòng không còn chờ.');
      await presence(key, data);
      return invite(key, me, data);
    }
    if (action === 'dismiss' || action === 'join') {
      if (
        typeof data.invite !== 'string' ||
        !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(data.invite)
      )
        throw new UserError('Lời mời không hợp lệ.');
      const row = await one(
        `DELETE FROM bv_invites i USING bv_sessions s WHERE s.token=i.session
        AND i.recipient=$1 AND i.id=$2 AND ${activeInvite} RETURNING i.room AS code`,
        [me.id, data.invite]
      );
      if (!row) throw new UserError('Lời mời đã hết hạn.');
      return action === 'join' ? row : {};
    }
    return friends(me, action, data);
  }
  return request;
}

module.exports = { createCloudAccounts, progressOf };
