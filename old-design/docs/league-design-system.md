# Who Runs Here design system

## Idea
The name is a question, so the mark is one: a question mark drawn as two running-track lanes. Its dot takes the colour of whoever holds a place. Grey dot: nobody holds it. This is the one brand device; do not add crowns, pins or runner icons.

## Mark
- Source: `src/app/play/mark.tsx` (`Mark`, `lanePath`). App icon: `public/whorunshere-mark.svg`.
- Brand orange dot by default. On a place, a takeover or a share picture, the dot is the holder's colour.
- Never stretch it, outline it or recolour the stroke. The stroke is the text colour.

## Colour (dark only)
| Token | Value | Use |
|---|---|---|
| `--bg` | `#07080a` | Page |
| `--surface` / `--raised` | `#0e1013` / `#15181d` | Cards, inputs / selected, target |
| `--line` / `--edge` | `#23272e` / `#5b626c` | Dividers / control borders |
| `--text` / `--muted` | `#f4f5f6` / `#9aa0a8` | Body / secondary |
| `--brand` | `#ff6a2b` | Mark, the "?", leading state, checkbox |
| `--focus` | `#5aa9ff` | Keyboard focus |
| `--error` | `#ff8f7a` | Field and form errors |

Seats, in join order: `#ff6a2b`, `#5aa9ff`, `#c58cff`, `#ffd45c`. Unheld: `#3a3f47`. Colour never carries meaning alone: a name or status text sits beside it.

Actions are white with dark text, so a button is never mistaken for a player.

## Type
Geist, bundled with the build through `next/font`. Headlines are 700 with tight tracking; hero is `clamp(52px, 8.4vw, 104px)`. Numbers in rankings are tabular.

## Shape and space
Radius 10px for controls, 16px for cards. 1px lines, no drop shadows except the glow on a map pin. Controls are at least 44px tall.

## Signature pieces
- **Globe** (`globe.tsx`): dotted globe facing Lagos with three runners in seat colours. Home only. Still under reduced motion.
- **Map:** OpenStreetMap tiles darkened in the browser, pins in holder colour, "?" when unheld. Keep the attribution.
- **Takeover:** the dot drops into the mark. The only celebratory motion.
- **Share picture** (`share-card.ts`): 1080×1080, mark, holder, place.

## Words
"Holds" is for owning a place. "Runs" stays in the name. Say "walk or run". Say "place", not "territory". Never show invented scores or people.
