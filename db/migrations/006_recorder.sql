-- The phone recorder: one per seat. A short-lived pairing code from the board, then a token for the app.
-- Only hashes are stored.
create table recorder_connections (
  session_id uuid not null references sessions on delete cascade,
  league_id uuid not null references leagues on delete cascade,
  pair_hash text unique,
  pair_until timestamptz,
  token_hash text unique,
  primary key (session_id, league_id)
);
