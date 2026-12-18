# Praxis 1.0

**Learn it. Build it. Ship it.**

Website for Praxis 1.0, a four-week online bootcamp by BUCC R&D where teams of three beginners take one idea to a live product.

**Live preview:** https://bucc-praxis-1.vercel.app

## Status

The landing page is built (first draft), with a cinematic intro that opens into it. Accounts, dashboard, week pages and the other routes are not built yet, so their links show a "Still growing" page. See [PROGRESS.md](PROGRESS.md).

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
| Colours, fonts, spacing tokens | `src/styles/global.css` |
| A section's layout | `src/components/<Section>.astro` |
| Scroll animations | `src/scripts/motion.ts` |
| The intro (words, timing, look) | `src/components/Intro.astro` (markup, styles), `src/scripts/intro.ts` (timeline) |
| Logo artwork | `src/data/logo.json` |
| Favicon, touch icon, share image | `public/` (`favicon.svg`, `apple-touch-icon.png`, `og-image.png`, `icon-512.png`) |
| Illustrations | `src/components/Kit.astro`, `src/components/Plant.astro` |

## The intro

When the site opens, a ~7.5 second intro plays: "BUCC R&D presents" in a dark forest, dawn breaks, the Praxis logo grows itself, then the golden seed opens like a sunrise into the landing page.

- Plays once per browser session. Open the site with `?intro` (for example `http://localhost:4321/?intro`) to replay it.
- Skip with the Skip button, a tap, or any key. People with reduced motion set never see it.
- The words come from `hero.presents` and `hero.tagline` in `landing.json`.
- To make it faster or slower, change the `SLOW` value at the top of `run()` in `src/scripts/intro.ts` (1 is normal, 1.3 is 30% slower).
- It uses only transforms, opacity and one clip-path, so it stays light on cheap phones.

## Share image

`public/og-image.png` (1200x630) is the link preview. Once the final domain is chosen, add `site: 'https://your-domain'` to `astro.config.mjs` so the share-image address becomes absolute, which social platforms need.