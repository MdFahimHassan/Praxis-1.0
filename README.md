# Praxis 1.0

**Learn it. Build it. Ship it.**

Website for Praxis 1.0, a four-week online bootcamp by BUCC R&D where teams of three beginners take one idea to a live product.

**Live site:** https://bucc-praxis-1.vercel.app

## Status

The landing page is built (first draft), with a cinematic intro that opens into it. The account screens (`/login`, `/register`, `/waiting`) are built as frontend with a simulated sign-in; see [ACCOUNTS.md](ACCOUNTS.md). Dashboard, week pages and the other routes are not built yet, so their links show a "Still growing" page. See [PROGRESS.md](PROGRESS.md).

## Tech stack

- [Astro](https://astro.build) with plain CSS
- [GSAP ScrollTrigger](https://gsap.com) for scroll animations
- Hand-coded SVG illustrations and self-hosted fonts
- The logo is traced vector art, animated with GSAP in the intro
- Hosted on [Vercel](https://vercel.com)

## Run locally

Needs Node 20+.

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # static site in dist/
npm run preview  # serve the built site
```

## Where to edit

| I want to change | Edit |
|---|---|
| Text, launch date, nav links | `src/data/landing.json` |
| Account page copy, form choices, error messages | `src/data/accounts.json` |
| Sign-in and saving (backend seam) | `src/lib/auth.ts` |
| Form and card styles | `src/styles/auth.css` |
| Colours, fonts, spacing tokens | `src/styles/global.css` |
| A section's layout | `src/components/<Section>.astro` |
| Scroll animations | `src/scripts/motion.ts` |
| The intro (words, timing, look) | `src/components/Intro.astro` (markup, styles), `src/scripts/intro.ts` (timeline) |
| Logo artwork | `src/data/logo.json` |
| Favicon, touch icon, share image | `public/` (`favicon.svg`, `apple-touch-icon.png`, `og-image.png`, `icon-512.png`) |
| Illustrations | `src/components/Kit.astro`, `src/components/Plant.astro` |

## Page transition (gust)

Moving between the public site, the account pages and the portal plays a ~1.9 s "gust": a leaf leads a wall of sakura petals across the screen, a blossom mist covers the page while it loads, then lifts. Code: `src/scripts/gust.ts` (animation and click handling), the small script in `src/layouts/Base.astro` plus `.gust` / `gust-in` rules in `src/styles/global.css` (no flash on the new page), `src/scripts/petal-sprites.ts` (shared petal and leaf sprites).

- Which routes gust: `groupOf` in `gust.ts`. Login, register and waiting do not gust between themselves; sign-out always does.
- A link's cover title comes from `data-gust-title`, otherwise its text. Add `data-no-gust` to a link (or its parent) to skip the effect.
- In scripts, use `go(url, title, { replace, force })` from `gust.ts` instead of `location.assign`.
- Reduced motion turns it off. Back/forward never plays it.

## The intro

When the site opens, a ~7.5 second intro plays: "BUCC R&D presents" in a dark forest, dawn breaks, the Praxis logo grows itself, then the golden seed opens like a sunrise into the landing page.

- Plays once per browser session. Open the site with `?intro` (for example `http://localhost:4321/?intro`) to replay it.
- Skip with the Skip button, a tap, or any key. People with reduced motion set never see it.
- The words come from `hero.presents` and `hero.tagline` in `landing.json`.
- To make it faster or slower, change the `SLOW` value at the top of `run()` in `src/scripts/intro.ts` (1 is normal, 1.3 is 30% slower).
- It uses only transforms, opacity and one clip-path, so it stays light on cheap phones.

## Share image

`public/og-image.png` (1200x630) is the link preview. Its address is built from `site` in `astro.config.mjs` (currently `https://bucc-praxis-1.vercel.app`). If the domain ever changes, update `site` there.