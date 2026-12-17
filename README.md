# Praxis 1.0

**Learn it. Build it. Ship it.**

Website for Praxis 1.0, a four-week online bootcamp by BUCC R&D where teams of three beginners take one idea to a live product.

**Live preview:** https://bucc-praxis-1.vercel.app/

## Status

The landing page is built (first draft). Accounts, dashboard, week pages and the other routes are not built yet, so their links show a "Still growing" page. See [PROGRESS.md](PROGRESS.md).

## Tech stack

- [Astro](https://astro.build) with plain CSS
- [GSAP ScrollTrigger](https://gsap.com) for scroll animations
- Hand-coded SVG illustrations and self-hosted fonts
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
| Animations | `src/scripts/motion.ts` |
| Illustrations | `src/components/Kit.astro`, `src/components/Plant.astro` |
