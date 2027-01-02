'use strict';

const { createHash, randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const derive = promisify(scrypt);
const sessionSeconds = 7 * 86400;
const digest = (token) => createHash('sha256').update(token).digest('hex');
const handle = (text) => (typeof text === 'string' ? text.trim().toLowerCase() : '');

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
  if (!name || name.length > 18 || /[\u0000-\u001f]/.test(name) || ![0, 1, 2, 3].includes(data.avatar))
    throw new UserError('Kiểm tra tên hiển thị và ảnh đại diện.');
  return { name, avatar: data.avatar };
}

function credentials(data) {
  const username = handle(data.username);
  const create = data.action === 'register';
  if (!/^[a-z0-9_]{3,18}$/.test(username))
    throw new UserError('Tên đăng nhập gồm 3–18 chữ cái không dấu, số hoặc dấu gạch dưới.');
  if (typeof data.password !== 'string' || data.password.length < 8 || data.password.length > 128)
    throw new UserError('Mật khẩu cần từ 8 đến 128 ký tự.');
  const player = create ? profile({ name: data.name || username, avatar: data.avatar ?? 0 }) : null;
  return { username, create, player };
}

let pending = 0;
async function passwordHash(password, salt = randomBytes(16), expected) {
  if (pending >= 6) throw new UserError('Máy chủ đang bận, hãy thử lại sau.', 429);
  pending++;
  try {
    const hash = await derive(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
    if (expected !== undefined && (!expected || !timingSafeEqual(expected, hash)))
      throw new UserError('Tên đăng nhập hoặc mật khẩu chưa đúng.', 401);
    return { salt, hash };
  } finally {
    pending--;
  }
}
function sessionKey(req) {
  if (req.headers.authorization) {
    const bearer = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization);
    return bearer ? digest(bearer[1]) : null;
  }
  const token = /(?:^|;\s*)bv_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
  return token && digest(token);
}
module.exports = {
  UserError,
  identity,
  credentials,
  profile,
  handle,
  digest,
  sessionKey,
  sessionSeconds,
  passwordHash,
};
