# Praxis 1.0

**Learn it. Build it. Ship it.**

The web portal for Praxis 1.0, a four-week online bootcamp by BUCC R&D in which teams of 3 or 4 beginners take one idea to a live product.

**Live site:** https://bucc-praxis-1.vercel.app

> **Project status (26 December 2026):** the screens are built and run on sample data. Sign-in, GitHub connect, saving and mentor actions are simulated in the browser; no backend is connected. Do not collect real registrations yet. Registration follows the dates in `src/data/dates.json` and opens on 19 January 2027. Certificates are announced on the landing page but not made yet, and the rulebook (`public/rulebook.pdf`) is a temporary draft: rebuild it with `npm run build && python3 tools/rulebook-pdf.py`. See [PROGRESS.md](PROGRESS.md).

## Features

**For students**
- Registration with Google sign-in and GitHub connect (both simulated), then an approval waiting screen
- Weekly tasks with no time limits: why it matters, resource, starter file, common mistake and proof of done
- A week opens when its date has come and a mentor has cleared the previous gate
- Gate submission, mentor feedback, team progress and a lotus for each cleared gate
- Shareable task links, a team stack selector and a "Cut Line" of what is safe to skip

**For mentors**
- Submissions: clear or ask for changes, with short feedback; late labels and deadline extensions
- Teams yet to send, registrations (approve or decline, with undo) and disqualification (with undo)
- Member and mentor lists
- Teams of 3 or 4: create, rename, set roles, replace members, waive and disband

## Routes

| Route | Purpose | Intended access |
|---|---|---|
| `/` | Landing page | Public |
| `/login`, `/register`, `/waiting` | Sign-in and registration | Public |
| `/dashboard`, `/account` | Student portal | Approved members |
| `/mentor` | Mentor page | Listed mentors |

Access is currently checked only in the browser. It must be enforced by the backend before launch.

## Tech stack

- [Astro 7](https://astro.build), static output
- TypeScript and plain CSS
- [GSAP](https://gsap.com) for animation
- Hand-coded SVG illustrations and self-hosted fonts
- Hosted on [Vercel](https://vercel.com)

## Getting started

Requires Node.js 22.23.4 or later.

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
| Mentor page | Open `/mentor`, then choose “Preview as mentor” |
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
| Landing text, FAQ, contact email | `landing.json` |
| Every date and the length of a gate week | `dates.json` |
| Tasks, resources, starter files, Cut Line | `tasks.json` |
| Dashboard and account text, gate proofs | `dashboard.json` |
| Sign-in and registration text | `accounts.json` |
| Mentor desk text | `mentor.json` |

## Connecting a backend

Pages get their data through three interfaces. Write a live implementation of each and replace the mock at its export.

| File | Interface | Covers |
|---|---|---|
| `src/lib/auth.ts` | `AuthClient` | Sign-in, registration, account updates |
| `src/lib/portal.ts` | `PortalClient` | Dashboard data, task ticks, stack, gate submission |
| `src/lib/mentor.ts` | `MentorClient` | Reviews, approvals, member and mentor lists, teams, extensions |

The planned backend is Supabase with Google sign-in and row-level security. The rules it must enforce are written in the comments of each file. Some mock-only helpers are shared between these files and should be removed with the mocks.

## Keeping Supabase awake

Free Supabase projects pause after about a week of low database activity. `.github/workflows/keep-supabase-awake.yml` calls the database every day. To switch it on:

1. Run `supabase/keepalive.sql` once in the Supabase SQL editor.
2. In the GitHub repository, add the Actions secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
3. In the Actions tab, run "Keep Supabase awake" once by hand and check that it succeeds.

Until both secrets exist, the workflow does nothing. GitHub can switch off scheduled workflows in a public repository after 60 days without activity, so check the Actions tab now and then.

## Page transitions and intro

- Moving between the public site, account pages and portal plays a petal transition (`src/scripts/gust.ts`). Add `data-no-gust` to a link to skip it.
- The intro plays once per browser session and can be skipped (`src/scripts/intro.ts`).
- Both are turned off for visitors who prefer reduced motion.

## Contact

BUCC Research & Development: rnd.bucc@gmail.com