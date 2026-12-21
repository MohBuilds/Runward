# Setup, phones and deployment

## Run it on your computer

Needs Node 22.18+ and PostgreSQL 17 (installed, or `docker compose up -d`).

```sh
npm install
cp .env.example .env.local    # set DATABASE_URL
npm run db:migrate
npm run dev                   # http://localhost:5055/play
```

## Two phones on the same Wi-Fi (development only)

1. Put your computer's Wi-Fi IP in `.env.local` as `DEV_LAN_HOST`.
2. Run `npm run dev -- --hostname 0.0.0.0`.
3. Both phones open `http://<that IP>:5055/play`. Allow Node.js through Windows Firewall if asked.
4. Phone A creates a league and taps **Send on WhatsApp**. Phone B opens the link, agrees and joins.
5. Log at the same place on both, overtake, correct the entry, refresh.

The link only works on that Wi-Fi and while your computer is on. Production builds keep secure cookies, so `npm start` over plain HTTP will not work from a phone.

## Neon (database, sign-in, live updates, daily job)

The project is linked in `.neon` and declared in `neon.ts`. After cloning:

```sh
neon login
neon env pull                 # writes .env.local (Postgres, Auth, Realtime, Storage, AI Gateway)
# add NEON_AUTH_COOKIE_SECRET=<32+ random characters> to .env.local yourself
npm run db:migrate
npm run dev
```

| Service | Used for |
|---|---|
| Postgres | All league data (`DATABASE_URL`, pooled) |
| Auth | Google or email sign-in; guests still play. Signing in moves this browser's leagues to the account |
| Realtime | The board updates when a friend logs distance |
| Function `daily` + bucket `uploads` | Nightly cleanup at 02:00 UTC and a count-only report in `uploads/reports/` |
| AI Gateway | Optional takeover message. Needs credits and `AI_MODEL`; without them a fixed message is used |

Changing `neon.ts` (for example `allowedOrigins`) is applied with `neon deploy --env .env.local --update-existing`.

## Public HTTPS deployment (Vercel)

The live site is the Vercel project `who-runs-here`.

1. Environment variables live in Vercel (never commit them): everything in `.env.local` except `DATABASE_URL_UNPOOLED`, `DEV_LAN_HOST`, `AWS_*` and `TEST_ACCOUNT_*`, plus `APP_ORIGIN=https://<site>`. Add one with `vercel env add NAME production`.
2. Every site address must be in Realtime's `allowedOrigins` in `neon.ts` (then `neon deploy --env .env.local --update-existing`) and be a trusted sign-in domain: `neon neon-auth domain add https://<site>`.
3. For Google sign-in on a real site, replace Neon's shared Google credentials with your own OAuth app.
4. Deploy with `vercel deploy --prod`, or connect the GitHub repo in Vercel so pushes to `main` deploy.
5. Open the site on two phones and play a round on mobile data.

**Backup:** `pg_dump "$DATABASE_URL_UNPOOLED" -Fc -f backup.dump`. Backups hold nicknames and distances; delete them within 90 days.

## Watching the pilot

No analytics are collected. Count activity directly, leaving out your own test leagues:

```sql
select l.name, s.seq, e.week, count(distinct e.member_id) as active_players
from entries e join seasons s on s.id = e.season_id join leagues l on l.id = e.league_id
where e.deleted_at is null group by 1, 2, 3 order by 1, 2, 3;
```

## Known limits

- Distances are self-reported. Fine among friends, unfit for prizes.
- One browser is the only key. Clearing its data loses the seat.
- WhatsApp's in-app browser can keep separate data from Chrome or Safari. Pick one browser and stay in it.
- Anyone with an unused invite link can take a seat. The captain can replace the link.
- OpenStreetMap's public tiles are for light use. Change provider before a public launch.
