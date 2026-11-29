# Pre-Build Review: What to Improve Before We Code

Running App (working name: [App Name])  |  Review notes after the Figma designs and clickable prototype

## Summary

The designs and the clickable prototype show what the app could feel like, but several important questions are still open. This lists what to fix or decide before writing production code, most important first.

## 1. Test the idea with real runners

- Nothing has been put in front of a Nigerian run club yet. Everything so far comes from assumptions.
- INTVL was only reviewed through text descriptions, not its actual screens. Use it for a week, and compare it with Strava, before claiming a difference.
- Talk to 5 to 10 clubs in Lagos and Abuja. Ask what would make them switch, then show them the clickable prototype.
- The designs now use Lagos, Abuja and Ogun State routes. Check them with real runners from each place.

## 2. Write the territory rules

- What a zone is (a road segment or a grid square), when it resets, and how ties work.
- How a beginner competes against a fast runner, for example with divisions or leagues by distance or pace.
- What happens in a quiet city where few people have run. An empty map is not fun, so seed it with clubs first.
- How to catch cheating, such as okada rides or GPS spoofing.

## 3. Check that a web app can record a run

The biggest technical risk. Browsers can stop tracking when the screen locks, and iPhone is stricter than Android.

- Record about 10 real runs in a browser on both Android and iPhone.
- Measure dropped signal, location accuracy and battery use.
- If it fails, plan for a native app or a wrapper sooner than expected.

## 4. Do a proper safety and privacy review

- Hiding the start point and home area helps, but routes near home can still reveal where someone lives.
- Think through stalking, women running at dawn, and live location sharing.
- Many areas do not have clear bus stops, so the start-point rule needs a fallback.
- Check the Nigeria Data Protection Act (NDPA) and decide how to handle users under 18.

## 5. Decide how it makes money

Sponsors and prizes cost real money and carry legal responsibility. Decide who pays, what the prizes are, and how entries are verified before promising prizes in the app.

## Design gaps

| Area | What is missing or weak |
|---|---|
| Missing screens | Added since: sign in, password reset, profile, settings, club page and admin, create run, notifications, run history, empty board, location blocked, offline. Still missing: run flagged for review, delete account |
| Developer readiness | The Figma file was built with scripts, so it has no reusable components or colour and text styles |
| Accessibility | Some text is 10 to 11px, and the dark theme exists only in the web prototype |
| Visual identity | The layout is common to most running apps. It needs a name, a logo and a signature visual element |
| Photos | The images are AI-generated placeholders. Real, licensed photos are needed |
| Maps | OpenStreetMap's free tiles are not meant for production traffic. Snapping routes to real roads needs its own service |

## Suggested order of work

1. Two weeks of interviews with clubs, plus a test with the prototype.
2. A one-page territory rules document.
3. A small GPS recording test in the browser.
4. Cut the first version down to clubs, boards, run recording and one territory type.
