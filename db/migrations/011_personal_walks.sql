-- One private total per GPS submission, independent of league credits and routes.
create table personal_walks (
  session_id uuid not null references sessions on delete cascade,
  member_id uuid not null,
  submission_id text not null,
  finished_at timestamptz not null,
  metres integer not null check (metres >= 0),
  original text not null,
  primary key (member_id, submission_id)
);
create index personal_walks_history on personal_walks(session_id, finished_at desc);

-- Older GPS entries only retained the portions inside league places.
insert into personal_walks (session_id, member_id, submission_id, finished_at, metres, original)
select m.session_id, e.member_id, regexp_replace(e.submission_id, '-[0-2]$', ''),
       min(e.created_at), sum(e.metres), min(e.original)
from entries e join members m on m.id = e.member_id
where m.session_id is not null and e.deleted_at is null and e.track is not null
  and e.submission_id ~ '-[0-2]$'
group by m.session_id, e.member_id, regexp_replace(e.submission_id, '-[0-2]$', '');
