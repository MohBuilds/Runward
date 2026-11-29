# Running App: clickable prototype

A clickable mobile web prototype of a territory-based running app for runners in Nigeria. Runs claim zones on a map, and people compete as clubs, as individuals, or with friends in other cities.

The design is a white and orange interface sized for iPhone 17 Pro Max (440x956). It is a prototype: nothing is saved and it does not record real GPS. All data is sample data.

## What is in this repo

| Path | What it is |
|---|---|
| `public/index.html` | The prototype. Self-contained, with drawn maps. |
| `public/real-map.html` | Same prototype with real OpenStreetMap maps (Leaflet). Needs internet. |
| `docs/competitor-comparison.xlsx` | Comparison of this idea with INTVL. |
| `docs/product-brand-architecture.md` | Product, brand and low-fidelity architecture document. |
| `docs/pre-build-review.md` | What to fix or decide before writing production code. |
| `docs/design-tokens.json` | Colours, font, sizes and radii used in the designs. |
| `docs/figma-structure.md` | Map of the Figma file (all 32 screens, flows, sample content). |
| `docs/LINKS.md` | Links to the Figma file, prototype and docs. |
| `scripts/publish-to-github.sh` | Helper that creates the GitHub repo and adds a collaborator. |

Figma designs (mobile web screens, iPhone Duo screens, click-through prototype): https://www.figma.com/design/zkZ9KwI1YkuorJvZZvlerd

## Requirements

- Node.js 18 or newer (only to run the local server)
- A modern browser
- Internet access for `real-map.html` (it loads Leaflet from cdnjs and map tiles from OpenStreetMap)

## Install

```bash
git clone <your-repo-url>
cd running-app
npm install
```

## Run

```bash
npm start
```

Then open http://localhost:5055 (drawn maps) or http://localhost:5055/real-map.html (real maps).

You can also open `public/index.html` directly in a browser without installing anything.

## Usage example

1. Open the app and tap **Get started**, then step through the intro slides.
2. Create an account, pick **Join a club**, and tap **Join** on a club.
3. On Home, tap **Start run**. The live run screen simulates a run: distance and time count up and a dot moves along the route.
4. Tap **Stop** to see the run summary with the zones you took.
5. Use the tab bar to explore the territory map, leaderboards, competitions and privacy settings.

## Notes and known gaps

- The prototype still shows Tokyo sample content. The Figma designs have been updated to Lagos, Abuja and Ogun State.
- Route and zone coordinates in `real-map.html` are approximate and not matched to real roads.
- OpenStreetMap's public tile server is for light use only. Use a paid or self-hosted map provider for production.
- A web app can lose GPS tracking when the screen locks. Test this on real Android and iPhone devices before building further.

## Publish to GitHub

```bash
gh auth login
COLLABORATOR=<github-username> ./scripts/publish-to-github.sh running-app
```

## License

MIT. See [LICENSE](LICENSE).
