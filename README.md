# deanthoneeking.com

Personal site + live game room, served at deanthoneeking.com via Cloudflare Pages (from `main`, no build step).

The site is a full-screen scene deck in two skins, Brutalism and Neo-Swiss; each visitor is given one. Preview a skin
with `?skin=brutalism` or `?skin=neo-swiss`. How the pieces fit, how to pin or re-weight a skin, change a scene's
transition or add a skin: [DESIGN.md](DESIGN.md).

Search basics (`robots.txt`, `sitemap.xml`, a title and description per page): a new page goes into `sitemap.xml`,
unless it carries `<meta name="robots" content="noindex">`.
Check the tree with `node scripts/check-search-basics.mjs`, or the live site by adding
`https://deanthoneeking.com`. Tests: `node --test tests/check-search-basics.test.mjs`.
