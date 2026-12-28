'use strict';

const { DatabaseSync } = require('node:sqlite');
const { createHash, randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const { mkdirSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const derive = promisify(scrypt);
const sessionSeconds = 7 * 86400;
const digest = (token) => createHash('sha256').update(token).digest('hex');
const accountFile = () => process.env.BAIVUI_DB || path.join(os.homedir(), '.bai-vui', 'accounts.sqlite');
const handle = (text) => typeof text === 'string' ? text.trim().toLowerCase() : '';

class UserError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
function identity(row) {
  return { id: row.id, username: row.username, name: row.name, avatar: row.avatar };
}
function profile(data) {
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  if (!name || name.length > 18 || /[\u0000-\u001f]/.test(name) || ![0,1,2,3].includes(data.avatar))
    throw new UserError('Kiểm tra tên hiển thị và ảnh đại diện.');
  return { name, avatar: data.avatar };
}

class Accounts {
  constructor(filename = ':memory:') {
    if (filename !== ':memory:') mkdirSync(path.dirname(filename), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(filename);
    this.db.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 3000;
      CREATE TABLE IF NOT EXISTS players (
        id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL, avatar INTEGER NOT NULL, salt BLOB NOT NULL, hash BLOB NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY, player INTEGER NOT NULL REFERENCES players(id), expires INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS friendships (
        a INTEGER NOT NULL REFERENCES players(id), b INTEGER NOT NULL REFERENCES players(id),
        sender INTEGER NOT NULL REFERENCES players(id), accepted INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY(a,b), CHECK (a < b)
      );
      CREATE INDEX IF NOT EXISTS friends_b ON friendships(b);
    `);
    this.pending = 0;
    this.cleanup();
  }
  cleanup() {
    this.db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
  }
  session(req) {
    const token = /(?:^|;\s*)bv_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
    if (!token) return null;
    const key = digest(token);
    const row = this.db.prepare(`SELECT id, username, name, avatar, expires FROM sessions
      JOIN players ON sessions.player=players.id WHERE token=? AND expires>?`).get(key,Date.now());
    return row && { key, expires: row.expires, me: identity(row) };
  }
  revoke(key) {
    this.db.prepare('DELETE FROM sessions WHERE token=?').run(key);
  }
  async signIn(data) {
    const username = handle(data.username);
    const create = data.action === 'register';
    if (!/^[a-z0-9_]{3,18}$/.test(username))
      throw new UserError('Tên đăng nhập gồm 3–18 chữ cái không dấu, số hoặc dấu gạch dưới.');
    if (typeof data.password !== 'string' || data.password.length < 8 || data.password.length > 128)
      throw new UserError('Mật khẩu cần từ 8 đến 128 ký tự.');
    const player = create ? profile({name: data.name || username, avatar: data.avatar ?? 0}) : null;
    const user = this.db.prepare('SELECT * FROM players WHERE username=?').get(username);
    if (this.pending >= 6) throw new UserError('Máy chủ đang bận, hãy thử lại sau.',429);
    const salt = !create && user ? user.salt : randomBytes(16);
    let hash;
    this.pending++;
    try {
      hash = await derive(data.password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
    } finally {
      this.pending--;
    }
    let me;
    if (create) {
      const row = this.db.prepare(`INSERT INTO players(username,name,avatar,salt,hash) VALUES (?,?,?,?,?)
        ON CONFLICT(username) DO NOTHING RETURNING id, username, name, avatar`)
        .get(username,player.name,player.avatar,salt,hash);
      if (!row) throw new UserError('Tên đăng nhập này đã được sử dụng.',409);
      me = identity(row);
    } else {
      if (!user || !timingSafeEqual(user.hash,hash)) throw new UserError('Tên đăng nhập hoặc mật khẩu chưa đúng.',401);
      me = identity(user);
    }
    const token = randomBytes(32).toString('hex');
    this.db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(token),me.id,Date.now()+sessionSeconds*1000);
    return {token,me};
  }
  update(id,data) {
    const {name,avatar} = profile(data);
    return identity(this.db.prepare('UPDATE players SET name=?, avatar=? WHERE id=? RETURNING id,username,name,avatar').get(name,avatar,id));
  }
  find(username) {
    const row = this.db.prepare('SELECT id, username, name, avatar FROM players WHERE username=?').get(handle(username));
    if (!row) throw new UserError('Không tìm thấy người chơi. Kiểm tra tên đăng nhập.');
    return identity(row);
  }
  contacts(id) {
    return this.db.prepare(`SELECT id,username,name,avatar,
      CASE WHEN accepted THEN 'friend' WHEN sender=? THEN 'sent' ELSE 'received' END AS relation
      FROM friendships JOIN players ON players.id=CASE WHEN a=? THEN b ELSE a END
      WHERE a=? OR b=? ORDER BY username`).all(id,id,id,id);
  }
  friendship(id,other,action) {
    if (id === other) throw new UserError('Đây là tài khoản của bạn.');
    const pair = [Math.min(id,other), Math.max(id,other)];
    let result;
    switch (action) {
      case 'request':
        result = this.db.prepare('INSERT OR IGNORE INTO friendships(a,b,sender) VALUES (?,?,?)').run(...pair,id);
        if (!result.changes) throw new UserError('Hai bạn đã kết bạn hoặc đang có lời mời chờ trả lời.');
        break;
      case 'accept':
        result = this.db.prepare('UPDATE friendships SET accepted=1 WHERE a=? AND b=? AND sender=? AND accepted=0').run(...pair,other);
        break;
      case 'decline':
      case 'cancel':
        result = this.db.prepare('DELETE FROM friendships WHERE a=? AND b=? AND sender=? AND accepted=0')
          .run(...pair, action === 'cancel' ? id : other);
        break;
      case 'remove':
        result = this.db.prepare('DELETE FROM friendships WHERE a=? AND b=? AND accepted=1').run(...pair);
        break;
      default:
        throw new UserError('Yêu cầu không hợp lệ.');
    }
    if (!result.changes) throw new UserError('Lời mời hoặc quan hệ bạn bè đã thay đổi.');
  }
}

module.exports = { Accounts, accountFile, sessionSeconds, UserError };
