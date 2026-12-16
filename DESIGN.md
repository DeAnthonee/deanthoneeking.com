# DESIGN.md: how the site is put together, and how to change it

The site is round five of the 2026 redesign: one full-screen scene deck (seven scenes on home, a short deck for each
project) in two skins, **Brutalism** and **Neo-Swiss**. Every visitor gets one of them. The design is parked: this
round ships as it stands, and the next pass combines the best of each skin. Everything that pass needs to touch is
plain config, listed below. There is no build step: Cloudflare Pages serves the files as they are.

## Where things live

| Path | What it is | Shared or per skin |
|---|---|---|
| `index.html` | The whole site: the skin picker in `<head>`, every scene of every deck, the scripts. | shared |
| `css/fonts.css`, `assets/fonts/` | Self-hosted font subsets (Anton, Archivo, Space Mono). | shared |
| `css/base.css` | The deck's structure: chrome, scenes, staging, phones, **reduced motion**, `@view-transition`. | shared |
| `css/tricks.css` | Round four's tricks (grain, cursor, split type, marquees, stamps, glitch, synthwave floor, CRT...). | shared |
| `css/arrive.css` | Round five's arriving half: how a scene settles as the cover opens. | shared |
| `skins/<name>/skin.css` | The one stylesheet the picker loads. It imports the layers in cascade order. | per skin |
| `skins/<name>/look.css` | The skin's tokens (OKLCH colour, type scale, motion) and its look, scene by scene. | per skin |
| `skins/<name>/tricks.css` | The skin's take on the tricks. | per skin |
| `skins/<name>/painters.js` | Canvas painters: the project posters, the chapter card, the bowling lane. | per skin |
| `skins/transitions.js` | **The transitions map**: which trick covers each scene change, per skin and page. | both, one file |
| `js/deck.js` | The engine: scenes, wheel/touch/keys, the rail, the router, view transitions. | shared |
| `js/v5.js` | The WebGL transition covers and round four/five's tricks over the engine. | shared |
| `js/motifs.js`, `js/site.js` | Line drawings the painters use; the project list the posters read. | shared |
| `js/skin.js` | Hands the engine the picked skin (see "Markup for one skin" below). | shared |
| `projects/inplay/`, `projects/bowling/` | The old project addresses. They forward to `/#/projects/<name>`, keeping `?skin=`. | shared |

Addresses: home scenes are `#top`, `#games`, `#workshop`, `#projects`, `#system`, `#contact`, `#end`; the old `#how`
still lands on the System scene. Project pages are `#/projects/inplay` and `#/projects/bowling` (their scenes add
`/anatomy`, `/raw`, `/story`).

## The skin picker

A few lines at the top of `<head>` in `index.html`, before any stylesheet. In order, the skin is:

1. `?skin=brutalism` or `?skin=neo-swiss` in the address (always wins, and works even when storage is blocked; it is also stored, unless a `PIN` is set);
2. else `PIN`, when it names a skin;
3. else the skin this browser was given before (`localStorage`, key `deanthoneeking.skin`);
4. else a weighted draw from `WEIGHTS` (50/50 today), which is stored.

It sets `<html data-skin="...">` and writes that skin's one `<link rel="stylesheet">` before the page paints, so there
is never a flash of the other skin and the other skin's CSS is never fetched (both skins' `painters.js` are always
loaded; each only registers its painters). `?skin=reset` forgets the stored pick and
draws again. The pick holds across the project pages (they are part of the same page, and the old addresses forward
with `?skin=` kept).

- **Re-weight:** change `WEIGHTS`, e.g. `{ 'brutalism': 1, 'neo-swiss': 3 }` sends three in four new visitors to
  Neo-Swiss. People who already have a skin keep it.
- **Pin a skin for everyone:** `var PIN = 'neo-swiss';`. Stored picks are ignored while a pin is set (and not
  overwritten, so clearing the pin gives people their old skin back). `?skin=` still previews the other one.
- **Retire a skin:** remove it from `WEIGHTS`. Anyone who had it stored is drawn again.

Preview links: `https://deanthoneeking.com/?skin=brutalism`, `https://deanthoneeking.com/?skin=neo-swiss`.

## Change a scene's transition

Edit `skins/transitions.js`. Each page has one entry per boundary between two scenes, in order (home: hero→games,
games→workshop, workshop→projects, projects→system, system→contact, contact→end). An entry is one of the tricks
`js/v5.js` draws (`dither`, `melt`, `ascii`, `shards`, `glitch`, `halftone`, `shapes`, `grid`, `torn`) or `null` for the
plain move with no cover. Any skin can use any trick: the trick takes its colours from the skin's `--tx-*` tokens.
`gridlines: true` draws the twelve hairlines that drop in on each landing.

Example: give Brutalism Neo-Swiss's Bauhaus shapes on the first boundary:

```js
'brutalism': { tx: { 'home': ['shapes', 'shards', null, 'ascii', 'melt', 'glitch'], ... } }
```

A new trick is a new `KINDS` entry and shader branch in `js/v5.js`, then its name in the map.

## Add a skin

1. Copy `skins/neo-swiss/` to `skins/<new>/`. Change `look.css` and `tricks.css`; keep the `--tx-*`, `--ink`, `--paper`
   tokens the tricks and painters read. In `skin.css`, change the name in the last rule to `<new>`.
2. In `painters.js`, change the key in `(window.PAINTERS = window.PAINTERS || {})['neo-swiss']` to `'<new>'`.
3. Add `'<new>': { tx: {...}, gridlines: ... }` to `skins/transitions.js`.
4. Add `<script src="/skins/<new>/painters.js"></script>` with the other painters at the end of `index.html`.
5. Add `'<new>': 1` to `WEIGHTS` in the picker (or leave it out and preview it with `?skin=<new>`).
6. Run the checks below with `?skin=<new>`.

## Markup for one skin

Most markup is shared. Where a skin needs its own piece (the hero's prints and shapes, a stamp's wording, a heading
with fit-to-width settings), the element carries `data-skin-only="<name>"`, and the other skin's copy sits beside it.
The skin's `skin.css` hides the other skin's pieces from the first paint, and `js/skin.js` removes them before the
engine starts, so ids and the scene order are the same as in the mocks. Give a new piece the attribute when it belongs
to one skin only.

## What must not change by accident

- **Reduced motion:** with `prefers-reduced-motion: reduce` (or the Reduce motion toggle) the deck becomes a plain
  scroll-snapped page with every effect on its still frame (`html[data-motion=reduce]` in `css/base.css`).
- **Without JavaScript:** `index.html` ships `data-motion="reduce"`, the still scroll-snapped page, and a `<noscript>`
  Neo-Swiss stylesheet; the picker switches to `full` before first paint unless the system asks for less.
- **Small red text in Neo-Swiss:** `--red` is for large type. Small text uses `--red-ink` on paper, `--red-lit` on ink
  or photos, `--red-deep` over busy light ground; each keeps 4.5:1.
- **`@view-transition { navigation: auto }`** in `css/base.css`, and the poster-to-page view transition in the router.
- **The keyboard:** arrow keys, Page Up/Down, Space, Home and End move between scenes; Tab reaches every link, tile and
  card in order (`js/deck.js`, the `keydown` handlers).
- **Every live link:** the eleven game subdomains, GitHub, and the two project addresses.

## Checks before a change ships

At 1280 and 390 wide, for both skins (`?skin=`), on home and both project pages, in Chromium and WebKit: axe clean,
text contrast 4.5:1, targets at least 24 px, keyboard reaches every scene and tile, reduced motion shows every scene,
no console errors, and the page never scrolls sideways. Plus a link check over the tree.
