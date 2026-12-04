# Dinner Party design system: Pocket on Material 3

Status: **built in the app, 3 Dec 2026 (not committed, not yet on the live server).** On 3 Dec 2026 the family picked the Pocket direction (calm, phone-native), asked that it follow Google's latest Material Design (**Material 3 Expressive**, the May 2025 update to M3), approved folding Shortcuts into a **Dinners** tab where Shortcuts keeps its weight (name confirmed: "Dinners"; it opens on Shortcuts), and chose the **Blueberry** palette.

Where it lives in the app: tokens and type in `app/globals.css`; fonts in `app/layout.tsx`; the kit in `components/ui.tsx` (Icon, button classes, FilterChip, ListGroup, RecipeCard, Notice, Fab, PageTitle, segmented buttons) plus `LoadingIndicator` and the search bars in `components/Pending.tsx`; nav in `components/BottomNav.tsx`; Dinners tabs in `components/DinnersTabs.tsx`. Icons are a self-hosted subset of Material Symbols Rounded: add a name to `lib/icons.ts` (TypeScript rejects names not in the list), then run `node scripts/fetch-icons.mjs`. Differences from the plan below: icons are a ~45 KB subset instead of the full `material-symbols` npm package (about 4 MB); Repeat / Tweak / Never labels use the green / orange / red containers so they read at a glance.

- Tokens, Blueberry (draft, ready to paste into `app/globals.css`): [`m3-tokens.css`](m3-tokens.css)
- Blueberry scheme, every role: [`m3-scheme.json`](m3-scheme.json); all compared palettes: [`m3-palettes.json`](m3-palettes.json)
- Visual spec and mockups: the private artifact "Dinner Party design system" (https://claude.ai/artifact/7JUsWVikds3YwhcV1cc1iH)

Where Pocket's iPhone habits and Material disagree, **Material wins**. Pocket keeps its spirit: one accent, quiet surfaces, grouped lists, real icons, no decoration.

## What Material 3 changes for us

| Today / Pocket draft | Material 3 rule | What we do |
|---|---|---|
| 6 bottom tabs | Navigation bar holds **3 to 5** destinations; more needs tabs or a rail | **5 tabs:** Home, Plan, **Dinners**, Lists, Shop. Dinners is split evenly into Shortcuts and Recipes (see "Dinners tab" below). The family agreed to fold, on condition Shortcuts keeps its weight. |
| Emoji tab icons | Icons with labels; **filled icon when active**, outlined when not; active indicator pill; flexible (shorter) nav bar replaces the baseline one | Material Symbols Rounded (`home`, `calendar_month`, `dinner_dining`, `favorite`, `shopping_cart`), FILL 1 when active, pill on `secondary-container` |
| Fredoka + Nunito, Inter in Pocket | Roboto by default; brand typeface for Display/Headline, plain for Body/Label; Roboto Flex recommended variable font | **Google Sans Flex** (open source since Nov 2025, in `next/font`): roundness axis ROND 100 on Display/Headline keeps a party feel, ROND 0 for text. Fallback Roboto, then Noto Sans. |
| Hand-picked hex colours | Colour **roles** generated from a source colour; static scheme for brand apps | **Blueberry**: seed `#2f5fb3`, tonal spot, true-grey neutrals, gold tertiary. Light and dark generated. |
| Tailwind emerald/sky/amber/rose GF badge | Semantic colours = **custom colour roles**, harmonised to the seed; red uses built-in `error` | `gf-ok`, `gf-check` (violet), `gf-swap` custom roles; "hard to make GF" uses `error-container` |
| Grouped inset lists (iOS) | Expressive lists: **segmented** style with rounded corners; items 56/72/88dp | Segmented list groups for recipes, shop items, plan days |
| Pill chips | Chips are **32dp tall, 8dp corners**; filter chips show a check when selected | Filter chips for recipe filters and buckets |
| Spinner in every pending button | Expressive **loading indicator** replaces indeterminate circular progress for waits under 5 s | Loading indicator for whole-screen waits (Shop, Walmart lookups). Inside buttons: keep width, 20dp circular indicator + "Saving…" (Material has no in-button spec). |
| Walmart blue buttons | One colour system; no fourth accent | "Pick at Walmart" is a tonal button; external link is a text button with `open_in_new` |
| 44px targets | **48 × 48dp** minimum target | All tappable rows, chips, icon buttons |

Web note: Google ships Expressive components for Android (Compose, MDC-Android) only; **Web: Expressive is "Unavailable"** on m3.material.io. So we implement the specs ourselves in Tailwind + our own `components/ui.tsx` kit, using the tokens. No `@material/web` dependency.

## Dinners tab: Shortcuts keeps its weight

The family (3 Dec 2026) agreed to fold Shortcuts into Recipes only if it keeps the prominence it has as its own tab. Options compared on the artifact: (A) a third tab inside Recipes, too buried; (B) a shortcut shelf (carousel) above Recipes, a preview only; (C) **recommended**:

- Bottom tab **Dinners** (`dinner_dining` icon) with two **primary tabs**: **Shortcuts** (`bolt`) first, then **Recipes** (`menu_book`).
- Opens on **Shortcuts** by default (open question: always, or remember the last half used).
- Shortcuts half: one-line intro, two 56dp action tiles at the top, **Build one** (tertiary-fixed, `auto_awesome`) and **Suggested** (with a count badge), filter chips, then the shortcut list. Extended FAB "Add shortcut".
- Shortcut list items get their own identity: a 56dp gold tile (tertiary-fixed) with a filled `bolt` instead of a photo, and the parts as supporting text ("Rotisserie chicken · corn tortillas · bagged slaw"), GF label and time.
- Recipes half: **secondary tabs** Our box | Discover new (today's two Recipes tabs), filter chips, list; extended FAB "Import".
- A red number **badge on the Dinners nav icon** when the Suggested inbox has new ideas.
- Home keeps "Easy dinner ideas" (shortcuts) as its first list.
- Routes: keep `/combos` and `/recipes` working and treat them as the two halves, so links and bookmarks still land.

Open questions: the tab name ("Dinners", or "Meals" / "Cook"), and the default half.

## Colour: Blueberry (chosen 3 Dec 2026)

The family found the first draft (tomato tinted into every surface) too pink, compared five cleaner palettes on the artifact, and picked **Blueberry**. Generated with `@material/material-color-utilities` 0.4.0: **tonal spot** on the **2021 colour spec** (the library default; the 2025 spec pushes containers to loud tones), seed `#2f5fb3`, **true-grey neutrals** (chroma 0) for clean white and grey surfaces, and a fixed **gold tertiary** (from `#f2b630`) as the Shortcuts and Tonight identity. Every text pairing passes WCAG AA in light and dark. Full roles: [`m3-scheme.json`](m3-scheme.json); tokens: [`m3-tokens.css`](m3-tokens.css); the other palettes stay in [`m3-palettes.json`](m3-palettes.json) and the artifact's picker.

| Role | Light | Dark | Used for |
|---|---|---|---|
| primary / on-primary | `#2b5cb0` / `#ffffff` | `#aec6ff` / `#002e6b` | Filled buttons, checked boxes, links, active tab text |
| primary-container / on- | `#d8e2ff` / `#004396` | `#004396` / `#d8e2ff` | Add button (FAB), extended FAB |
| secondary-container / on- | `#e1e2ec` / `#44474f` | `#44474f` / `#e1e2ec` | Nav active pill, selected filter chip, tonal button |
| tertiary-fixed / on-tertiary-fixed | `#ffdea5` / `#261900` | `#ffdea5` / `#261900` | **Gold**: Tonight card, Shortcut tiles, Build one |
| surface / on-surface | `#f9f9f9` / `#1b1b1b` | `#131313` / `#e2e2e2` | Screen background and text |
| surface-container-lowest | `#ffffff` | `#0e0e0e` | List segments, cards |
| surface-container | `#eeeeee` | `#1f1f1f` | Navigation bar |
| surface-container-high | `#e8e8e8` | `#2a2a2a` | Shop summary, Suggested tile, search field |
| on-surface-variant | `#474648` | `#c8c6c7` | Secondary text and icons |
| outline / outline-variant | `#787778` / `#c8c6c7` | `#929092` / `#474648` | Text field and chip borders / dividers |
| error-container / on- | `#ffdad6` / `#93000a` | `#93000a` / `#ffdad6` | GF: hard to make; red number badges use `error` |
| gf-ok-container / on- | `#92f7bc` / `#002111` | `#005231` / `#92f7bc` | GF: as written; In stock |
| gf-check-container / on- | `#e7deff` / `#1e0060` | `#4c2da8` / `#e7deff` | GF: check labels (violet, unharmonised, so it never reads as a blue button) |
| gf-swap-container / on- | `#ffdbc8` / `#321300` | `#743400` / `#ffdbc8` | GF: easy swap; Low stock |

Notes:
- Tomato leaves the brand colours. Red now means only "attention": error, "hard to make GF", and number badges.
- Blue sits near Walmart's own blue, so the Walmart actions look at home; they still use our tonal and text buttons rather than Walmart's colour.

## Type (M3 baseline scale, rem = sp / 16)

| Style | Size / line | Weight | Dinner Party use |
|---|---|---|---|
| Headline medium | 28 / 36 | 400 (emph. 500), ROND 100 | Screen title in the top app bar ("Hi Sam") |
| Headline small | 24 / 32 | 400, ROND 100 | Recipe title on recipe page |
| Title large | 22 / 28 | 400 | Small top app bar, Tonight dish name |
| Title medium | 16 / 24 | 500 (emph. 700) | Section headers, list item headline |
| Body large / medium | 16 / 24, 14 / 20 | 400 | Ingredients, steps / supporting text |
| Label large | 14 / 20 | 500 | Buttons, chips |
| Label medium | 12 / 16 | 500 | Nav labels, GF labels, stock |

Emphasized styles (Expressive) are the same size one weight step up: use them for selected states, the active tab label, and the Tonight card.

## Shape, elevation, states, motion

- Corner scale: none 0, xs 4, sm 8, md 12, lg 16, lg-increased 20, xl 28, xl-increased 32, 2xl 48, full.
  - Buttons: full (morph toward sm on press, Expressive). Chips, GF labels, thumbnails: sm 8. Cards: md 12. List segments: lg 16 outer corners, xs 4 inner. FAB: lg 16. Bottom sheets: xl 28 top. Text fields: xs 4 top.
- Elevation: mostly tonal (surface-container roles), shadows only on FAB (level 3) and menus/sheets (level 2). Levels 4 and 5 only while dragging/hovering.
- State layers: hover 8%, focus 10%, pressed 10%, dragged 16% of the content colour. Visible focus ring for keyboard.
- Motion: Expressive uses springs. On the web: short `transform`/`border-radius` transitions with a springy `linear()` easing, off under `prefers-reduced-motion`. Confetti stays for one moment only: finishing a review.

## Component map (current → Material 3)

| Current (`components/ui.tsx` etc.) | Material 3 component | Spec |
|---|---|---|
| `BottomNav` (6 emoji tabs) | Flexible navigation bar | 5 items, vertical items on phones, Label medium, filled active icon, `secondary-container` pill, `surface-container` fill |
| App header "🎉 Dinner Party" + person pill | Small top app bar / medium flexible on Home | Title large; avatar as 48dp icon button at the end |
| `RecipeCard` | Segmented list item (72dp) | 56dp leading image (sm 8), headline Title medium, supporting Body medium, trailing wish-list avatars |
| Shortcut supper cards | Outlined card (md 12) | Parts as assist chips, GF label |
| `GfBadge` | Custom label using GF roles (assist chip when it opens swap tips) | 24dp, sm 8, leading 16dp symbol: `check_circle`, `search`, `swap_horiz`, `warning` |
| `BucketBadge`, `Stars` | Label on `surface-container-high`; filled `star` symbols in `tertiary` | |
| `btn` / `btnGhost` | Filled / outlined (or tonal) button | Small 40dp default, Medium 56dp for the main CTA; round |
| `SubmitButton`, `LinkSpinner` (pending) | Button pending state; loading indicator | Keep width, disable, 20dp indicator + verb ("Saving…") |
| Add recipe / Add combo links | FAB (primary-container) / extended FAB | Right-aligned above the nav bar |
| `input` | Outlined text field | 56dp, xs 4 corners, floating label |
| Shop list row | Segmented list item, multi-action | Leading checkbox (48dp target), 56dp product image, trailing price (Title medium) + stock label; "Change" opens a bottom sheet |
| Filters on Recipes | Filter chips | 32dp, sm 8, check icon when selected |
| `Empty` | Empty state on `surface-container-low` | Outlined symbol, Body medium, one text button |
| Confirmations | Snackbar | "Added 12 items to your Walmart cart" + Undo |

## Build plan (when the family says go)

1. **Tokens and fonts**: `m3-tokens.css` into `app/globals.css`; `Google_Sans_Flex` from `next/font/google` with axes `ROND` and `opsz`; Material Symbols Rounded (self-host via the `material-symbols` npm package so it works offline on the home network). Delete the old cream/sand/tomato tokens (Blueberry replaces them).
2. **Kit**: rebuild `components/ui.tsx` as Icon, Button (variant, size, pending), Fab, Chip, GfLabel, ListGroup + ListItem, Card, TopAppBar, NavBar, Snackbar.
3. **Navigation**: 6 → 5 tabs; Shortcuts and Recipes become the Dinners tab (approved by the family; name and default half still open).
4. **Screens**, in order: Home, Dinners (Shortcuts + Recipes), Shop, Plan, Lists, recipe page, Add/Import, Review, Family, Discover.
5. Dark mode comes from the dark scheme; check every screen in both.

Rough effort: two to three working sessions. It touches nearly every screen, so it should not run while another session is editing app screens.

## Sources

- Material 3: navigation bar guidelines and specs, chips, shape corner scale, type scale tokens, fonts, lists (Expressive), buttons, loading indicator, color roles, custom colour roles, choosing a scheme, FAB, cards, app bars, elevation, icons, all on https://m3.material.io (read 3 Dec 2026).
- Colour maths: `@material/material-color-utilities` 0.4.0 (tonal spot with custom palettes, 2021 colour spec).
- Google Sans Flex release (Nov 2025, SIL OFL): https://design.google/library/google-sans-flex-font
