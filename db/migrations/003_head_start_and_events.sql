-- Head start: distance the captain logs before a friend joins has no season yet.
-- It moves into week 1 of season 1 the moment the second player joins.
alter table entries alter column season_id drop not null;
create index entries_head_start on entries (league_id) where season_id is null;

-- Product event counts. Random IDs only: no nicknames, places, distances or addresses.
-- No foreign keys, so counts survive a deleted league; cleanup drops rows after 400 days.
create table events (
  name text not null,
  league_id uuid,
  member_id uuid,
  week smallint,
  at timestamptz not null
);
create index events_at on events (at);
create index events_name on events (name, at);
