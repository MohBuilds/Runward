-- A player's photo, small and square (the browser shrinks it before upload). Keyed like the rest of a player: by session.
create table avatars (
  session_id uuid primary key references sessions on delete cascade,
  image bytea not null,
  updated_at timestamptz not null
);
