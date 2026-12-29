# Runward

**Who owns your usual route this week?** Pick three places with friends, then compete on distance. A walk to work can win the same street as a Sunday run.

[**Open Who Runs Here ↗**](https://who-runs-here.vercel.app/) · [GPS rules](src/server/league/rules.ts) · [Architecture](docs/architecture.md) · [Quick start](#quick-start)

![Who Runs Here showing a four-week season with three places and up to ten players](preview.jpg)

Runward is the repository behind **Who Runs Here**, the name players see. Leagues run for four weeks with 2–10 players. Try a solo walk or invite a friend to start a league.

## What counts as distance?

The browser or Android recorder collects location fixes. The scoring rules check the route against each place. A manual distance carries an unverified label, and captains can require GPS.

Run **npm test** to replay [synthetic walks](scripts/test-rules.ts). One route crosses a park for 600 metres. The test expects more than 430 and at most 500 metres to count inside the park. Other cases check that standing still, engine vibration and potholes don't register as steps.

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
`recorder/` is the Expo app for recording with the screen locked (see `docs/architecture.md`). From `recorder/`: `npm install`, then `npx expo run:android` or `npx expo run:ios` for a device build, and `npm run bundle` to check the JavaScript compiles. It talks to `https://who-runs-here.vercel.app` unless `EXPO_PUBLIC_LEAGUE_ORIGIN` is set at build time. `NEXT_PUBLIC_RECORDER_URL` on Vercel is the download link shown on league boards (Android only for now).

Releasing a new Android version:
1. Raise `expo.android.versionCode` in `recorder/app.json`.
2. From `recorder/`: `npx expo prebuild --platform android --no-install`, then in `recorder/android`: `./gradlew assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`.
3. Upload `recorder/android/app/build/outputs/apk/release/app-release.apk` to the `who-runs-here-downloads` Blob store: `vercel blob put <apk> --rw-token <BLOB_READ_WRITE_TOKEN from .env.local> --access public --pathname recorder/who-runs-here.apk --content-type application/vnd.android.package-archive`.
4. Set `NEXT_PUBLIC_RECORDER_URL` to the new URL and redeploy, then delete the old file.

Release builds are signed with the app's own key (`recorder/plugins/release-signing.js`), kept outside the repo and named in `~/.gradle/gradle.properties` (`WRH_UPLOAD_*`). Back up the key file and its password: Android only installs updates signed with the same key.

## Site settings
On Vercel: `CONTACT_EMAIL` is the address shown on `/privacy` and `/terms`; `GOOGLE_SITE_VERIFICATION` is the code from Google Search Console's HTML-tag method.

## Docs

- [Setup, phones and deployment](docs/setup.md)
- [Architecture](docs/architecture.md)
- [Product](PRODUCT.md)
- [Design system](DESIGN.md)

## Status

A pilot for friends, live on Vercel. Players track outings with GPS in the browser (screen on), or type a distance, which is marked unverified (a captain can make a league GPS only). Push alerts tell players when a place is taken and when a week is about to close. Guests can play, and signing in keeps leagues across devices.

## Licence

[MIT](LICENSE)

---

[**Explore MohBuilds**](https://github.com/MohBuilds) · [Muhammad Yekini](https://myekini.vercel.app/)
