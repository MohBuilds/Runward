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

## Docs

- [Setup, phones and deployment](docs/setup.md)
- [Architecture](docs/architecture.md)
- [Product](PRODUCT.md)
- [Design system](DESIGN.md)

## Status

A pilot for friends, live on Vercel. Players track outings with GPS in the browser (screen on), or type a distance, which is marked unverified (a captain can make a league GPS only). Push alerts tell players when a place is taken and when a week is about to close. Guests can play, and signing in keeps leagues across devices.

## Licence

[MIT](LICENSE)
