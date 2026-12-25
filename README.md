# Praxis 1.0

**Learn it. Build it. Ship it.**

The web portal for Praxis 1.0, a four-week online bootcamp by BUCC R&D in which teams of three beginners take one idea to a live product.

**Live site:** https://bucc-praxis-1.vercel.app

> **Project status:** the frontend runs on sample data. Sign-in, saving and mentor actions are simulated in the browser until the backend is connected. Do not collect real registrations yet. See [PROGRESS.md](PROGRESS.md).

## Features

**For students**
- Registration with Google sign-in (simulated) and an approval waiting screen
- Dashboard with a plant that grows as the team passes each weekly gate
- Week-by-week task cards: why it matters, resource, starter file, common mistake and proof of done
- Shareable task links, a team stack selector and a "Cut Line" of what is safe to skip
- Gate submission, mentor feedback and team progress
- The Shelter: practical help for common problems

**For mentors and admins**
- Gate review queue with approve and send-back
- List of teams that are stuck or have not submitted
- Registration approval with applicant details
- Team creation, editing, member replacement and disbanding
- Week unlock controls

## Routes

| Route | Purpose | Intended access |
|---|---|---|
| `/` | Landing page | Public |
| `/login`, `/register`, `/waiting` | Sign-in and registration | Public |
| `/shelter` | Troubleshooting help | Public |
| `/dashboard`, `/account` | Student portal | Approved members |
| `/mentor` | Mentor desk | Mentors and admins |

Access is currently checked only in the browser. It must be enforced by the backend before launch.

## Tech stack

- [Astro 5](https://astro.build), static output
- TypeScript and plain CSS
- [GSAP](https://gsap.com) for animation
- Hand-coded SVG illustrations and self-hosted fonts
- Hosted on [Vercel](https://vercel.com)

## Getting started

Requires Node.js 20 or later.

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # output in dist/
npm run preview  # serve the build
```

No environment variables are needed while the app uses sample data.

## Previewing screens

These tools work on the development server (`npm run dev`) only. Production builds ignore them.

| Screen | How |
|---|---|
| Registration window | `/register?preview=soon`, `open` or `closed` |
| Registration form outside its dates | `/register?preview=open&state=new` |
| Approval states | `/waiting?state=pending`, `not-listed` or `approved` |
| Dashboard at a point in the programme | `/dashboard?stage=` with `before-teams`, `before-launch`, `w1` to `w4`, or `done` |
| Gate status (with a week stage) | `/dashboard?stage=w2&gate=needs-fixes` |
| Mentor desk | Open `/mentor`, then choose mentor or admin |
| Replay the intro | `/?intro` |

Visit `/waiting?state=approved` once to enter the student portal. While sign-in is simulated, the portal and mentor desk cannot be reached on a production build.

## Project structure

```
src/
  pages/        One file per route
  layouts/      Page shells: public, auth, portal
  components/   Landing sections and SVG illustrations
  scripts/      Page behaviour and animation
  lib/          Data layer (auth, portal, mentor)
  data/         Copy and content in JSON
  styles/       Global and page styles
public/         Images and icons
```

## Editing content

| To change | Edit in `src/data/` |
|---|---|
| Landing text, dates, FAQ, contact email | `landing.json` |
| Tasks, resources, starter files, Cut Line | `tasks.json` |
| Dashboard and account text, gate proofs | `dashboard.json` |
| Sign-in and registration text | `accounts.json` |
| Mentor desk text | `mentor.json` |
| Shelter advice | `shelter.json` |

## Connecting a backend

Pages get their data through three interfaces. Write a live implementation of each and replace the mock at its export.

| File | Interface | Covers |
|---|---|---|
| `src/lib/auth.ts` | `AuthClient` | Sign-in, registration, account updates |
| `src/lib/portal.ts` | `PortalClient` | Dashboard data, task ticks, stack, gate submission |
| `src/lib/mentor.ts` | `MentorClient` | Reviews, approvals, teams, unlock dates |

The planned backend is Supabase with Google sign-in and row-level security. The rules it must enforce are written in the comments of each file. Some mock-only helpers are shared between these files and should be removed with the mocks.

## Page transitions and intro

- Moving between the public site, account pages and portal plays a petal transition (`src/scripts/gust.ts`). Add `data-no-gust` to a link to skip it.
- The intro plays once per browser session and can be skipped (`src/scripts/intro.ts`).
- Both are turned off for visitors who prefer reduced motion.

## Contact

BUCC Research & Development: rnd.bucc@gmail.com