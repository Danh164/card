'use strict';

// Tables are prefixed to coexist with other apps in a connected Neon database.
const schema = [
  `CREATE TABLE IF NOT EXISTS bv_tables (
    code text PRIMARY KEY, version bigint NOT NULL DEFAULT 0,
    state jsonb NOT NULL, expires timestamptz NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS bv_tables_expiry ON bv_tables(expires)',
  `CREATE TABLE IF NOT EXISTS bv_players (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username varchar(18) UNIQUE NOT NULL, name varchar(18) NOT NULL,
    avatar integer NOT NULL CHECK (avatar BETWEEN 0 AND 3),
    salt text NOT NULL, hash text NOT NULL,
    progress jsonb, version integer NOT NULL DEFAULT 0
  )`,
  'ALTER TABLE bv_players ADD COLUMN IF NOT EXISTS shelf_id uuid',
  'CREATE UNIQUE INDEX IF NOT EXISTS bv_shelf_id ON bv_players(shelf_id)',
  `CREATE TABLE IF NOT EXISTS bv_sessions (
    token text PRIMARY KEY, player integer NOT NULL REFERENCES bv_players ON DELETE CASCADE,
    expires timestamptz NOT NULL, seen timestamptz NOT NULL DEFAULT now(),
    busy boolean NOT NULL DEFAULT false, room text, game text
  )`,
  'CREATE INDEX IF NOT EXISTS bv_seen ON bv_sessions(seen)',
  `CREATE TABLE IF NOT EXISTS bv_friends (
    a integer REFERENCES bv_players ON DELETE CASCADE, b integer REFERENCES bv_players ON DELETE CASCADE,
    sender integer NOT NULL REFERENCES bv_players ON DELETE CASCADE,
    accepted boolean NOT NULL DEFAULT false, PRIMARY KEY(a,b), CHECK(a<b)
  )`,
  `CREATE TABLE IF NOT EXISTS bv_invites (
    id uuid PRIMARY KEY, sender integer NOT NULL REFERENCES bv_players ON DELETE CASCADE,
    recipient integer NOT NULL REFERENCES bv_players ON DELETE CASCADE,
    session text NOT NULL REFERENCES bv_sessions ON DELETE CASCADE,
    game text NOT NULL, room text NOT NULL, expires timestamptz NOT NULL,
    UNIQUE(sender,recipient)
  )`,
  `CREATE TABLE IF NOT EXISTS bv_limits (
    bucket text PRIMARY KEY, attempts integer NOT NULL, expires timestamptz NOT NULL
  )`,
];

function connect(url) {
  const { neon } = require('@neondatabase/serverless');
  const sql = neon(url);
  // Usually no schema work is required. Concurrent cold starts serialize first setup.
  let setup;
  return async (text, params = []) => {
    try {
      return await sql.query(text, params);
    } catch (error) {
      if (error.code !== '42P01' && !(error.code === '42703' && text.includes('shelf_id'))) throw error;
      setup ??= sql
        .transaction([
          sql.query('SELECT pg_advisory_xact_lock(204567183)'),
          ...schema.map((q) => sql.query(q)),
        ])
        .finally(() => {
          setup = null;
        });
      await setup;
      return sql.query(text, params);
    }
  };
}
module.exports = { schema, connect };
