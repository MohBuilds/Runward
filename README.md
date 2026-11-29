# Runward

Run together. Move your club forward.

A Nigeria-first, club-led running concept. **Runward is a working name, not a cleared trademark.** This repository is an implementation starter and discovery prototype, not a production fitness tracker.

## Run locally

Built with Next.js App Router, React and TypeScript. Use Node.js 22.12+ and npm.

```sh
npm install
npm run dev
```

Open http://localhost:5055. Run `npm run check` for tests, ESLint, TypeScript and a production build. After building, `npm start` runs the production server on port 5055 (stop the dev server first).

## What works

The existing mobile flows, sample club selection, boards, territory illustrations, simulated run/pause/stop, and local saved demo run history. Demo history stays in this browser and is capped at 100 runs. Clearing browser data removes it. No account or server is required.

## What is illustrative

GPS, sign-in, club membership, privacy switches, map ownership, rewards, integrations, notifications, installation and sharing. Never use this prototype for location safety. The map is a concept illustration, not route guidance. Some legacy screens still describe future capabilities.

## Project layout

- `src/app/`: Next.js App Router page, root layout, metadata, error and 404 boundaries.
- `src/components/`: typed React client shell.
- `src/features/prototype/`: isolated compatibility renderer with effect cleanup; its hash-based screens remain to be converted individually to React.
- `src/features/runs/`: local demo run storage.
- `src/domain/`: pure, tested proposed scoring rules, not yet connected to maps.
- `src/styles/`: incumbent orange/white visual system.
- `tests/`: scoring, storage and prototype mount/unmount regression tests.
- `public/real-map.html`: clearly labelled archived map experiment; needs internet.
- `docs/product/`: MVP, validation plan, proposed game rules and candid assessment.
- `docs/engineering/`: architecture and implementation sequence.
- `docs/archive/`: untouched original clickable prototype.
- Existing `docs/` files: original discovery evidence; the newer product plan supersedes conflicting scope.

Start with [PRODUCT.md](PRODUCT.md), [MVP](docs/product/mvp.md), [assessment](docs/product/startup-assessment.md), and [architecture](docs/engineering/architecture.md).

## First implementation milestone

Validate three club pilots, decide the scoring rules, and test recording on physical phones before building production tracking. No payment credentials or production services are needed for this starter.

## Migration boundary

The app is served and built by Next.js; Vite is removed. The existing screen renderer runs only after the React client shell mounts. It removes listeners and timers on unmount, including React Strict Mode remounts. Existing `#home`, `#territory` and other screen links still work. Screen-by-screen React rewrites and backend implementation remain future work; no new production GPS or authentication capability is implied.

## Deploy to Netlify

1. Import `MohBuilds/Runward` from GitHub in Netlify.
2. Deploy branch: `main`. Base directory: leave empty (the Git repository root is the application).
3. The committed `netlify.toml` sets build command `npm run build`, publish directory `.next`, and Node.js 22.
4. Deploy. Netlify automatically installs its Next.js/OpenNext adapter. No environment variables are required for this demo.

Use the Netlify site URL to view the concept. Do not drag the `.next` folder into Netlify Drop: this project uses the Next.js runtime. Local browser demo history is specific to each origin, so localhost history does not transfer to the deployed site.

Official deployment reference: https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/
