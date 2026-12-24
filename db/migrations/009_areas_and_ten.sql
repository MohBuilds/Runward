-- A place can be one of the built-in city areas: a drawn shape instead of a circle around a pin.
alter table places add column area text;

-- Leagues hold up to ten players.
alter table members drop constraint members_seat_check;
alter table members add constraint members_seat_check check (seat between 1 and 10);
