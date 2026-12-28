'use strict';

const { DatabaseSync } = require('node:sqlite');
const { randomBytes } = require('node:crypto');
const { UserError, identity, credentials, profile, handle, digest, sessionKey, sessionSeconds, passwordHash } = require('./account-core');
const { mkdirSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const accountFile = () => process.env.BAIVUI_DB || path.join(os.homedir(), '.bai-vui', 'accounts.sqlite');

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
    this.cleanup();
  }
  cleanup() {
    this.db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
  }
  session(req) {
    const key = sessionKey(req);
    if (!key) return null;
    const row = this.db.prepare(`SELECT id, username, name, avatar, expires FROM sessions
      JOIN players ON sessions.player=players.id WHERE token=? AND expires>?`).get(key,Date.now());
    return row && { key, expires: row.expires, me: identity(row) };
  }
  revoke(key) {
    this.db.prepare('DELETE FROM sessions WHERE token=?').run(key);
  }
  async signIn(data) {
    const {username, create, player} = credentials(data);
    const user = !create && this.db.prepare('SELECT * FROM players WHERE username=?').get(username);
    const {salt,hash}=await passwordHash(data.password,user?.salt,create ? undefined : user?.hash || null);
    let me;
    if (create) {
      const row = this.db.prepare(`INSERT INTO players(username,name,avatar,salt,hash) VALUES (?,?,?,?,?)
        ON CONFLICT(username) DO NOTHING RETURNING id, username, name, avatar`)
        .get(username,player.name,player.avatar,salt,hash);
      if (!row) throw new UserError('Tên đăng nhập này đã được sử dụng.',409);
      me = identity(row);
    } else {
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
