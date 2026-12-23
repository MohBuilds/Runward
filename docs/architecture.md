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
`events` holds one row per product moment (visitor, league created, friend joined, outing logged, takeover, shares and so on) with random IDs only. The server records most of them where they happen; the browser reports taps the server cannot see through `POST /api/play/events`, limited to a fixed list of names. `npm run stats` prints the funnel and week-2 return; the nightly report includes the last 28 days. Erasing your data removes your events; cleanup drops them after 400 days.

## Identity
A random token in an HTTP-only cookie (`wrh_session`) identifies one browser, so guests can play without an account. Signing in with Neon Auth (Google or email) links that browser to the account and moves its leagues there, so they appear on every device where you sign in. Invite links carry their token in the URL fragment, and only its hash is stored.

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
