'use strict';
const { connect } = require('../cloud-db');
const { exchange, listRooms } = require('../cloud-room');
const { UserError } = require('../account-core');

let query;
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  try {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (req.method === 'GET') {
      if (!url) throw new UserError('Máy chủ chưa kết nối cơ sở dữ liệu.', 503);
      query ??= connect(url);
      return res.end(JSON.stringify(await listRooms(query)));
    }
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
    if (!data || Buffer.byteLength(JSON.stringify(data)) > (data.host ? 131072 : 4096))
      throw new UserError('Yêu cầu không hợp lệ.', 400);
    if (!url) throw new UserError('Máy chủ chưa kết nối cơ sở dữ liệu.', 503);
    query ??= connect(url);
    const reply = await exchange(query, data);
    res.end(JSON.stringify(reply));
  } catch (err) {
    const known = err instanceof UserError;
    if (!known) console.error('Room service', err.code || err.name);
    res.statusCode = known ? err.status : 500;
    res.end(
      JSON.stringify({ error: known ? err.message : 'Không thể kết nối phòng. Vui lòng thử lại.' })
    );
  }
};
