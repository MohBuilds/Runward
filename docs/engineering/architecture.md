# Implementation architecture

## Now

Next.js App Router, React, TypeScript, ESLint, separate styles, browser-local demo persistence, pure domain rules and Node's test runner. This keeps the working prototype intact without imposing a large framework rewrite on an unvalidated idea. The screen renderer is still the legacy monolith, clearly isolated in src/features/prototype behind a typed React client component; modularisation is started, not finished. No backend, real authentication or GPS recorder is shipped.

## Proposed production shape

Use a modular monolith: one API, PostgreSQL/PostGIS, private object storage and a background job worker only when required. Modules: identity, clubs, challenges, activities and scoring. Do not start with microservices or Redis. Use managed auth and enforce authorisation server-side. Choose providers after team, budget and hosting requirements are known.

Store activities separately from public aggregate results. Raw coordinates require restricted access, retention limits and explicit consent; public APIs must never serialize them. Recompute scores idempotently from accepted activities. Keep immutable review records and transactionally reject duplicate uploads. Use server-side season boundaries in Africa/Lagos.

For production recording, evaluate a native mobile client with a supported background location stack. Test Android and iOS across screen lock, denied/revoked permissions, battery saver, poor signal, offline recovery, process termination and interrupted uploads. A web demo does not establish reliability.

## Build order

1. Pilot and settle scoring; validate willingness to pay.
2. Extract remaining screens into feature modules as each real flow is implemented.
3. Add auth, clubs, membership and server authorisation; test cross-club data access.
4. Add activities with pending/reviewed states, deduplication and deletion.
5. Add season scoring and privacy-filtered boards, with integration tests.
6. Run physical-device recorder spike; choose client platform from results.
7. Add monitoring, backup restore drills, security/privacy review and a limited pilot deployment.

## Deliberate exclusions

No fake API server, placeholder credentials, speculative payment integration or unused framework scaffolding. The Next.js development server binds to loopback. Publish production assets only after implementing real privacy and identity controls.

## Next.js migration

The server root layout owns metadata and CSS. A client component owns the DOM container and mounts the legacy renderer in an effect. All event listeners, run intervals and pending UI timers are disposed on unmount. This boundary deliberately preserves existing hash-based flows; do not add global side effects at module scope. Convert screens incrementally into typed React feature components, then replace hash routing with dedicated App Router routes when each flow is ready.

`npm run check` runs domain/storage/DOM lifecycle tests, ESLint, TypeScript and a Next.js production build. `npm start` runs the built production server; use `npm run dev` during development.
