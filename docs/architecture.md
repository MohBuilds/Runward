# Architecture

Next.js App Router with React and TypeScript, hosted on Vercel. Every backend service is Neon, declared in `neon.ts`.

| Path | Holds |
|---|---|
| `src/app/` | Pages, global styles, icons and link preview |
| `src/app/play/` | Screens and components (home, board, Lagos map, globe, account form) |
| `src/app/api/play/` | League route handlers; thin, they call the service |
| `src/app/api/auth/` | Neon Auth handler (sign-in, sign-up, Google callback) |
| `src/components/ui/globe.tsx` | Aceternity globe (three.js), lightly adapted |
| `src/server/league/` | Rules (`rules.ts`), data access (`service.ts`, `db.ts`), request safety and identity (`http.ts`) |
| `src/server/auth.ts`, `realtime.ts`, `taunt.ts` | Neon Auth, Realtime sealing, AI Gateway message |
| `src/proxy.ts` | Protects `/account/*` and finishes the Google redirect |
| `functions/daily.ts` | Neon Function: nightly cleanup and a count-only report to the `uploads` bucket |
| `db/migrations/` | SQL, applied by `scripts/migrate.mjs` |

## Rules
2 to 4 players, 3 places, four weeks of 168 hours. The sole distance leader holds a place. Each place held when a week closes is 1 point.

## Before a league starts
An invite link opens a preview (`POST /api/play/join/preview`, token in the body) showing the league, its players and places. The captain can change the three places (`PUT /api/play/leagues/[id]/places`) until a second player joins and the season starts; after that they are fixed. Old `/play#join=…` links redirect to `/`.

## Head start
While a captain waits for a friend they can log distance. Those entries have no season (`season_id` is null); when the second player joins and season 1 starts, they move into week 1. The invite preview shows them, so the friend sees what they have to beat. Changing the places clears them.

## Event counts
`events` holds one row per product moment (visitor, league created, friend joined, outing logged, takeover, shares and so on) with random IDs only. The server records most of them where they happen; the browser reports taps the server cannot see through `POST /api/play/events`, limited to a fixed list of names. A walk begun outside a league is counted as `home_walk_started` and, once stored, `home_walk_saved`; resuming or resending one is not counted again. `npm run stats` prints the funnel and week-2 return; the nightly report includes the last 28 days. Erasing your data removes your events; cleanup drops them after 400 days.

## GPS outings
The browser records readings (`watchPosition`, screen kept on with the Wake Lock API) and keeps them in `localStorage` until you finish, so a reload loses nothing. `POST /api/play/leagues/[id]/outings` sends the raw readings; the server measures them itself with `zoneDistances` in `rules.ts`: imprecise readings (over ±40 m) and spikes are dropped, positions are averaged over ±10 s to cancel drift, and steps faster than 25 km/h count for nothing. A step counts for a place when it starts and ends inside its area (a circle around the pin, 250 m to 1 km). One outing can credit several places. The clock starts at the first good reading, and a refused location shows the steps to turn it on and asks again when you return. A hidden page (screen off, another app) records nothing, so GPS is asked for again when it comes back and the first reading after the pause is marked: that stretch counts in a straight line only if it lasted at most 15 minutes, at walking pace (7 km/h), between two moves made on foot. Only the points inside an area are stored, and only their owner is shown them. GPS entries can be deleted, not edited. `npm test` runs the rules against synthetic walks, drift, cars and spikes.

A captain can tick **GPS only** at setup (`leagues.gps_only`, fixed after creation so friends join knowing the rule). Then every place must be pinned and `addEntry` refuses typed distance; the board hides the typed form and the invite says so.

## Phone recorder
Browsers stop GPS when the screen locks, so `recorder/` is a small Expo (React Native) app that keeps recording in your pocket: `expo-location` background updates (iOS background mode with the blue indicator; an Android foreground service with an ongoing notification), readings kept in SQLite until they save. It never measures anything itself: Finish sends the raw readings to `POST /api/play/recorder` (`finish`), which calls the same `addOuting` as the browser.

Pairing: the board's "Connect it to this league" asks `PUT /api/play/recorder` for a 12-character code (10 minutes, single use, only its hash stored in `recorder_connections`) and opens `whorunshere://pair?code=…&origin=…`. The app trades the code for a token tied to that seat's session and league; pairing again replaces the old token, and Disconnect or erasing yourself deletes it. The board shows the recorder section only when `NEXT_PUBLIC_RECORDER_URL` (where to install the app) is set.

## City setup
A captain names their city first. Lagos and London have built-in suggestions (`cityPlaces` in `places.ts`); any other city asks `/api/play/city`, which finds the city's box and named parks inside it with Nominatim (cached a day, 20 lookups an hour per visitor). Suggestions can be swapped for any pinned place.

## Maps
MapLibre with OpenFreeMap's free OpenStreetMap tiles (no key). MapLibre's worker file is copied into `public/` by `scripts/copy-map-worker.mjs` before every dev and build, because the bundler does not emit it. A captain pins their own places by tapping the map or searching with OpenStreetMap Nominatim, which allows one request a second for the whole app and no search-as-you-type, so search runs only on a tap.

## Alerts
Web push with VAPID keys (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`). `public/sw.js` shows alerts; `src/app/manifest.ts` makes the app installable, which iPhones need for push. Alerts go out after the response (`after()`): to the players passed when a place is taken, and to the league when a friend joins. The hourly Neon Function `functions/hourly.ts` sends "week closes in under 24 h" once per league week (claimed in `nudges`). The board also offers a one-tap WhatsApp nudge in a week's last 24 hours.

## Identity
A random token in an HTTP-only cookie (`wrh_session`) identifies one browser, so guests can play without an account. Signing in with Neon Auth (Google or email) links that browser to the account and moves its leagues there, so they appear on every device where you sign in. Invite links carry their token in the URL fragment, and only its hash is stored.

Returning players see summaries of their leagues (`leagueSummaries`) on the home page; signed-in players get a profile (`POST /api/play/profile`: total, GPS and typed distance, outings, places held, the last eight weeks). Guests are told on the home page and the board that their leagues live in one browser, with a sign-in link that returns to the board (`/account?next=…`, only league paths are accepted). "Forgot password" uses Neon Auth's `requestPasswordReset`, and the emailed link lands on `/account?token=…`.

## Photos

A photo is optional. The browser crops it to a 256px square JPEG, and the server accepts only a JPEG up to 120 KB and stores it in a private Neon Storage bucket (`whorunhere`), with the key in `avatars` (one per session). Without a bucket, as in local Docker, the bytes stay in Postgres. A stored photo is deleted when no row points at it. It is served privately to its owner and to people who share a league with them, never publicly. A guest's photo follows them into an account on first sign-in.

## Areas and league admin

A Lagos league plays for three built-in shapes (`src/app/play/areas.ts`); `places.area` names the shape and distance counts anywhere inside it. Other cities keep three circles around pins. A league holds up to ten players. The captain renames it, removes players, sends invite links (optionally naming who it is for) and, before the season, changes places.

## Live updates
The board asks `/api/play/leagues/[id]/live` for a sealed query on its league's `last_action_at`. Only members get one. When it changes, Neon Realtime tells the browser, which reloads the board.

## Services and what happens without them
| Service | Missing or failing |
|---|---|
| Postgres | Nothing works |
| Auth | Guests still play; `/account` says sign-in is unavailable |
| Realtime | Boards update on refresh only |
| AI Gateway | A fixed takeover message is used |
| Function and bucket | Expired data is not cleaned up |
