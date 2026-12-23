-- A place's area: a circle around its pin. GPS distance counts only inside it.
-- Places without a pin (typed by a captain before maps) keep typed distance only.
alter table places add column radius_m int check (radius_m between 100 and 2000);
update places set radius_m = case label
    when 'National Stadium' then 500
    when 'UNILAG' then 1000
    when 'Freedom Park' then 250
    when 'Muri Okunola Park' then 250
    when 'Lekki Phase 1' then 1000
    else 500 end
  where lat is not null;

-- GPS outings. Typed entries stay, marked unverified.
-- The track holds only the points inside the place's area, and only its owner is shown it.
alter table entries add column verified boolean not null default false;
alter table entries add column track jsonb;

-- Web push: one row per browser that turned alerts on.
create table push_subscriptions (
  endpoint text primary key,
  session_id uuid not null references sessions on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null
);
create index push_subscriptions_session on push_subscriptions (session_id);

-- One "week closes soon" alert per league week, so the hourly job can run any number of times.
create table nudges (
  season_id uuid not null references seasons on delete cascade,
  week smallint not null,
  sent_at timestamptz not null,
  primary key (season_id, week)
);
