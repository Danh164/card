'use strict';
const { connect } = require('../cloud-db');
const { createCloudAccounts } = require('../cloud-accounts');
const { UserError, sessionSeconds } = require('../account-core');

let service;
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  try {
    const { origin, host } = req.headers;
    if (
      req.method !== 'POST' ||
      (origin &&
        origin !== 'https://' + host &&
        (process.env.VERCEL_ENV === 'production' || origin !== 'http://' + host))
    )
      throw new UserError('Yêu cầu không hợp lệ.', 403);
    if (req.headers['content-type']?.split(';')[0] !== 'application/json')
      throw new UserError('Dữ liệu không hợp lệ.', 415);
    const data = req.body;
    if (!data || typeof data.action !== 'string' || Buffer.byteLength(JSON.stringify(data)) > 16384)
      throw new UserError('Yêu cầu không hợp lệ.', 400);
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new UserError('Máy chủ chưa kết nối cơ sở dữ liệu tài khoản.', 503);
    service ??= createCloudAccounts(connect(url));
    const reply = await service(req, data, (token) => {
      const secure = process.env.VERCEL || origin?.startsWith('https://');
      res.setHeader(
        'Set-Cookie',
        `bv_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${token ? sessionSeconds : 0}${secure ? '; Secure' : ''}`
      );
    });
    res.end(JSON.stringify(reply));
  } catch (err) {
    const known = err instanceof UserError;
    if (!known) console.error('Account service', err.code || err.name);
    res.statusCode = known ? err.status : 500;
    res.end(
      JSON.stringify({ error: known ? err.message : 'Không thể kết nối tài khoản. Vui lòng thử lại.' })
    );
  }
};
