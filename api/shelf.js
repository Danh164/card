'use strict';
const {connect} = require('../cloud-db');
const {digest,UserError} = require('../account-core');
const {randomBytes} = require('node:crypto');
const allowed = new Set(['https://game-shelf-brown.vercel.app','https://localhost','capacitor://localhost']);
let db;

async function exchange(query, authorization) {
  if (!/^Bearer [^ ]{1,8192}$/.test(authorization || '')) throw new UserError('Login required',401);
  const response = await fetch('https://rzutjlayqwkkswtfxzzl.supabase.co/auth/v1/user', {
    headers: {authorization, apikey:'sb_publishable_MckQwlZO0AZl_iNvuXGESQ_oiLZ4loM'},
    redirect:'error', signal:AbortSignal.timeout(7000)
  });
  if (!response.ok) throw new UserError('Session expired',401);
  const user = await response.json();
  if (!user.email_confirmed_at || !/^[a-f0-9-]{36}$/i.test(user.id)) throw new UserError('Invalid account',401);
  const value = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0];
  const name = String(value || '').replace(/[^\p{L}\p{N}\p{M} ._-]/gu,'').trim().slice(0,16) || 'Người chơi';
  // A separate unique column prevents linking an existing password account by display name.
  const [player] = await query(`INSERT INTO bv_players(shelf_id,username,name,avatar,salt,hash)
    VALUES($1,$2,$3,0,$4,$5) ON CONFLICT(shelf_id) DO UPDATE SET name=excluded.name RETURNING id`,
    [user.id,'gs_'+randomBytes(7).toString('hex'),name,randomBytes(16).toString('hex'),randomBytes(64).toString('hex')]);
  const token = randomBytes(32).toString('hex');
  await query(`WITH expired AS (DELETE FROM bv_sessions WHERE expires<=now())
    INSERT INTO bv_sessions(token,player,expires) VALUES($1,$2,now()+interval '1 hour')`,[digest(token),player.id]);
  return {token,subject:user.id};
}

module.exports = async (req,res) => {
  const {origin,authorization} = req.headers;
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Vary','Origin');
  if (!allowed.has(origin)) return res.status(403).end();
  res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Access-Control-Allow-Headers','Authorization');
  res.setHeader('Access-Control-Allow-Methods','POST, DELETE');
  if (req.method==='OPTIONS') return res.status(204).end();
  if (!['POST','DELETE'].includes(req.method)) return res.status(405).end();
  try {
    db ??= connect(process.env.DATABASE_URL || process.env.POSTGRES_URL);
    if (req.method==='DELETE') {
      const match=/^Bearer ([a-f0-9]{64})$/.exec(authorization || '');
      if (!match) return res.status(400).end();
      await db('DELETE FROM bv_sessions WHERE token=$1',[digest(match[1])]);
      return res.status(204).end();
    }
    res.json(await exchange(db,authorization));
  } catch (error) {
    res.status(error instanceof UserError ? error.status : 503).end();
  }
};
module.exports.exchange=exchange;
