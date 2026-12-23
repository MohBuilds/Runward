-- A league rule the captain picks at setup: only GPS outings count, typed distance is refused.
alter table leagues add column gps_only boolean not null default false;
