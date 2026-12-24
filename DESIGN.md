# Design system

## Idea
The name is a question, so the mark is one: a question mark drawn as two running-track lanes. Its dot takes the colour of whoever holds a place. Grey dot: nobody holds it. This is the one brand device; do not add crowns, pins or runner icons.

## Mark
- Source: `src/app/play/mark.tsx` (`Mark`, `lanePath`). App icon: `public/whorunshere-mark.svg`.
- Brand orange dot by default. On a place, a takeover or a share picture, the dot is the holder's colour.
- Never stretch it, outline it or recolour the stroke. The stroke is the text colour.
- Files (logos, app icons, favicon, social card) are in `docs/brand/`, rebuilt by `scripts/brand.mjs`.
- **App opening** (`splash.tsx`): only in the installed app, once per launch. The lanes draw, the dot drops, "Who Runs *Here*" rises, then it fades. CSS only; reduced motion gets a still frame. The one animation besides the takeover; never in a browser tab.
- **Theme switch**: a sun and moon pill in the header.

## Colour (light by default, dark by choice)
Tokens live in `src/app/globals.css`. Light: page `#fff`, text `#0d0f12`, muted `#565d67`, brand `#f45d1e`, focus `#1d6fe0`, error `#b3261e`. Dark (`data-theme=dark`): page `#07080a`, text `#f4f5f6`, brand `#ff6a2b`. The sun and moon switch is in the header menu and in Settings; the choice is remembered.

Seats, in join order (ten players at most): `#f45d1e`, `#2f86ea`, `#9b5de5`, `#d19a00`, `#1f9d6b`, `#e0457b`, `#0f9bb0`, `#7a8a1f`, `#8a5a44`, `#5b63d3`. Unheld: `var(--unheld)`. Colour never carries meaning alone: a name or status text sits beside it.

Actions are filled with the text colour (black in light, white in dark), so a button is never mistaken for a player.

## Style: the season look (keep this going forward)
The house style is a printed race-day programme: editorial headlines, small monospace labels, and an orange race bib. New screens, the phone recorder and share pictures follow it.
- **Headline with a serif turn:** a heavy Geist line, then the payoff in Georgia italic at weight 400 (`Who runs` / *`your side of Lagos?`*). Use the turn once per screen, on the words that matter.
- **Monospace labels:** `ui-monospace`, 600, about .76rem, uppercase, tracking .09em, muted. For kickers ("A walking & running league for friends"), step counters ("Step 1 of 2"), timeline labels and small tags ("phone app").
- **The race bib** (`.season-bib`): orange `#ff7137` card with ink `#191813`, radius 8px, turned 2°, a solid offset shadow `4px 6px 0 var(--raised)` (the one shadow allowed besides map pins). A solid rule under its top row, a dashed rule above its foot, one huge number in the middle (900 weight) with an italic serif unit ("04 *weeks*"). Use it for the one number that defines a screen: the season length, an outing's timer in the recorder.
- **Timelines** (`.season-guide`): a 2px rule in the text colour above the section, then rows with a monospace "when" label on the left and a headline plus muted sentence on the right. Stacks on phones.
- Still plain: no animation on the landing, no gradients, no illustrations of people.

## Type
Geist, bundled with the build through `next/font`, for everything but the serif turn and the monospace labels above. Headlines are 700–800 with tight tracking; the home headline is `clamp(60px, 8vw, 98px)`. Numbers in rankings are tabular.

## Shape and space
Radius 10px for controls, 16px for cards. 1px lines, no drop shadows except the glow on a map pin. Controls are at least 44px tall.

## Signature pieces
- **Home** (`home.tsx`): the season cover (kicker, serif-turn headline, one Start button, the "Season pass · 04 weeks" bib) and the "How a season unfolds" timeline. Nothing moves.
- **Header** (`account-chip.tsx`): guests see a filled "Sign in" pill; signed-in players see an orange initial and their first name, which opens their profile.
- **Your leagues** (`home.tsx`): a returning player lands on "Your *leagues*", one card per league (monospace stage line, name, what you hold and your distance); the most recent card is the orange bib. Guests get a note that the leagues live in this browser only.
- **Profile** (`account-form.tsx`): "Hi, *name*", a stats rule (total distance as the lead number, then GPS, typed, outings, places held), eight weekly bars in the text colour with this week in orange, and your league cards.
- **Guest save prompt** (`save-league.tsx`): an orange-edged note on the board, "Saved in this browser only… Sign in to keep it".
- **Setup** (`setup-form.tsx`): two steps with a monospace step counter. Step 1 is group name, nickname and city; step 2 is "Where will {league} play?" with suggested places for the city, GPS only, and the terms.
- **Phone recorder** (`recorder/App.js`): the same look in React Native: monospace brand line, serif-turn title ("On your *walk.*"), and the outing as an orange bib with the timer as its big number.
- **Real map** (`real-map.tsx`, MapLibre with OpenFreeMap tiles: positron in light, dark in dark): each place's area is a circle in its holder's colour, pins show the holder's initials, "?" when unheld. During a GPS outing it shows your own blue dot, its accuracy ring and your route; afterwards, your trace inside a place. Never anyone else's position or route.
- **Live outing** (`outing.tsx`): the distance inside your places in huge tabular numbers, GPS accuracy, which place you are in, and Finish / Discard. Typed distance is a secondary option, always labelled unverified.
- **Invitation** (`invite-view.tsx`): leads with who invited you, the league name, its players and the three places with this week's holders, beside the map.
- **Takeover:** the dot drops into the mark. The only celebratory motion.
- **Share picture** (`share-card.ts`): 1080×1080, mark, holder, place. The home page shows a static copy of it.

- **Faces**: a round photo ringed in the player's colour, their initial when there is none. On the map the holder's face is the pin and the others chasing that place sit small beside it. A face marks a place someone holds or contests, never where they are.
- **League page**: name and Settings, one headline, the map beside the place card (map first and alone on phones), then the players with who is active this week. Anything set once lives in league settings, not here.
- **Lagos areas**: West, Mainland and Island are drawn shapes. A crowded pin shows three chasers and a count.
- **Back bar**: every inner page has one, top left, naming the parent page and always going there. **Tab bar**: on phones, app pages have Leagues, Map (the last league) and Me. Pages slide the way you are going.
- **Map**: tap an area or face; "Full screen" moves with one finger and keeps the leader, gap and Start underneath. "Find me" shows only your own position.
- **Header menu**: the brand always opens the introduction. One menu holds My leagues, Profile, Settings, light or dark and Sign out; guests also see a Sign in pill.
- **Settings**: one row per thing (photo, name, password, appearance, alerts, your data), label on the left, stacked on phones.

## Words
"Holds" is for owning a place. A tie earns nothing, so always say "more than X km" to take one, never "X km". "Runs" stays in the name. Say "walk or run". Say "place", not "territory". Never show invented people: examples say "You" and "Your friend", and say they are examples.
