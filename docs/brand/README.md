# Who Runs Here: brand kit

The name is a question, so the mark is one: a question mark drawn as two running-track lanes. Its dot takes the colour of whoever holds a place. `DESIGN.md` covers how the product uses it; this folder holds the files.

## Which file to use
| Need | File |
|---|---|
| Logo on light | `logo.svg`, `png/logo.png` |
| Logo on dark | `logo-on-dark.svg`, `png/logo-on-dark.png` |
| Mark alone | `mark.svg`, `mark-on-dark.svg` |
| One-colour print or engraving | `mark-one-colour.svg` |
| App icon | `app-icon.svg`, `png/app-icon-{180,192,512,1024}.png` |
| Android maskable icon | `png/app-icon-maskable-512.png` |
| Browser tab | `favicon.ico`, `png/favicon-{16,32,48}.png` |
| Google sign-in branding | `png/google-sign-in-logo-120.png` |
| Link previews and posts | `social-card.svg`, `png/social-card.png` |

`node scripts/brand.mjs <tools folder>` rebuilds all of them, and the site's tab icons, from the mark.

## Colour
| Name | Hex | Use |
|---|---|---|
| Ink | `#0d0f12` | Text, the mark's lanes, actions |
| Paper | `#ffffff` | Background |
| Night | `#07080a` | Dark background |
| Brand orange | `#ff6a2b` | The mark's dot |
| Bib orange | `#ff7137` with ink `#191813` | The race bib card and lead highlights |
| Player seats | `#f45d1e` `#2f86ea` `#9b5de5` `#d19a00` | Players, in join order |

## Type
- **Geist** 700–800, tight tracking, for headlines and the wordmark.
- **Georgia italic** for the one serif turn in a headline: Who runs *your park?*
- **System monospace**, uppercase with wide tracking, for small labels.

## Rules
- Keep clear space around the mark of at least the dot's width.
- Smallest size: 16px for the mark, 110px wide for the logo.
- Do not stretch, outline or recolour the lanes. Only the dot changes colour.
- Name in text: **Who Runs Here**. Places are "places", not territories; players "walk or run".
