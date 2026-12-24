# Who Runs Here

Walk or run with friends and take over places. Pick three places; whoever covers the most distance there this week holds them.

## Quick start

Needs Node 22.18+ and the [Neon CLI](https://neon.com/docs/reference/neon-cli), with access to the Neon project.

```sh
npm install
neon login
neon env pull            # writes .env.local
# add NEON_AUTH_COOKIE_SECRET=<32+ random characters> to .env.local
npm run db:migrate
npm run dev
```

Open http://localhost:5055. To work offline, `docker compose up -d` starts a local Postgres instead; put its URL in `DATABASE_URL` (sign-in and live updates then stay off).

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Development server |
| `npm run check` | Lint, type check, GPS rule tests and production build |
| `npm test` | GPS rule tests only |
| `npm run db:migrate` | Apply database migrations |
| `npm run db:cleanup` | Delete expired data |
| `npm run stats -- 28` | Funnel and week-2 return for the last N days |

## Phone recorder
`recorder/` is the Expo app for recording with the screen locked (see `docs/architecture.md`). From `recorder/`: `npm install`, then `npx expo run:android` or `npx expo run:ios` for a device build, and `npm run bundle` to check the JavaScript compiles. It talks to `https://who-runs-here.vercel.app` unless `EXPO_PUBLIC_LEAGUE_ORIGIN` is set at build time. Set `NEXT_PUBLIC_RECORDER_URL` on Vercel to the install link (TestFlight, Play testing or an APK) to show it on league boards.

## Docs

- [Setup, phones and deployment](docs/setup.md)
- [Architecture](docs/architecture.md)
- [Product](PRODUCT.md)
- [Design system](DESIGN.md)

## Status

A pilot for friends, live on Vercel. Players track outings with GPS in the browser (screen on), or type a distance, which is marked unverified (a captain can make a league GPS only). Push alerts tell players when a place is taken and when a week is about to close. Guests can play, and signing in keeps leagues across devices.

## Licence

[MIT](LICENSE)
