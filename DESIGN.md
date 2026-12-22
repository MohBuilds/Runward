# Design system

## Idea
The name is a question, so the mark is one: a question mark drawn as two running-track lanes. Its dot takes the colour of whoever holds a place. Grey dot: nobody holds it. This is the one brand device; do not add crowns, pins or runner icons.

## Mark
- Source: `src/app/play/mark.tsx` (`Mark`, `lanePath`). App icon: `public/whorunshere-mark.svg`.
- Brand orange dot by default. On a place, a takeover or a share picture, the dot is the holder's colour.
- Never stretch it, outline it or recolour the stroke. The stroke is the text colour.

## Colour (light by default, dark by choice)
Tokens live in `src/app/globals.css`. Light: page `#fff`, text `#0d0f12`, muted `#565d67`, brand `#f45d1e`, focus `#1d6fe0`, error `#b3261e`. Dark (`data-theme=dark`): page `#07080a`, text `#f4f5f6`, brand `#ff6a2b`. The switch is the half-moon button in the header; the choice is remembered.

Seats, in join order: `#f45d1e`, `#2f86ea`, `#9b5de5`, `#d19a00`. Unheld: `var(--unheld)`. Colour never carries meaning alone: a name or status text sits beside it.

Actions are filled with the text colour (black in light, white in dark), so a button is never mistaken for a player.

## Type
Geist, bundled with the build through `next/font`. Headlines are 700 with tight tracking; hero is `clamp(52px, 8.4vw, 104px)`. Numbers in rankings are tabular.

## Shape and space
Radius 10px for controls, 16px for cards. 1px lines, no drop shadows except the glow on a map pin. Controls are at least 44px tall.

## Signature pieces
- **Globe** (`src/components/ui/globe.tsx`, Aceternity UI, set up in `src/app/play/hero-globe.tsx`): an obsidian globe in both themes, centred on Lagos, Nigeria lit orange, lines running from Lagos to other cities in player colours. Home only. Lines and ripples stop under reduced motion.
- **Map:** our own drawing of central Lagos (lagoon, main roads, bridges) from OpenStreetMap data, pins in holder colour, "?" when unheld. Places the captain typed have no position, so they get markers in a strip along the top of the map. Keep the attribution.
- **Home example** (`hero-demo.tsx`): one place card built from the real board parts, hanging just south of Lagos on the globe. Log a sample walk or run and watch the lead change. Labelled as an example; nothing is saved.
- **Invitation** (`invite-view.tsx`): leads with who invited you, the league name, its players and the three places with this week's holders, beside the map.
- **Takeover:** the dot drops into the mark. The only celebratory motion.
- **Share picture** (`share-card.ts`): 1080×1080, mark, holder, place.

## Words
"Holds" is for owning a place. A tie earns nothing, so always say "more than X km" to take one, never "X km". "Runs" stays in the name. Say "walk or run". Say "place", not "territory". Never show invented people: examples say "You" and "Your friend", and say they are examples.
