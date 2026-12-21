-- A signed-in player has one durable session row, so their seats follow them to any device.
alter table sessions add column user_id text unique;
