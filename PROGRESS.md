# Praxis 1.0 website: progress checklist

Plan: `praxis-1.0-website-plan.md`. Tick items as they are finished and tested.

**Current:** Landing page and the account screens (frontend only, mock sign-in) are built. Next up: connect the backend (see `ACCOUNTS.md`), then the Dashboard.
**Last updated:** 19 December 2026

## 5.1 Landing `/` (built)

### Setup
- [x] Astro project, plain CSS, GSAP ScrollTrigger
- [x] Colour tokens from the plan
- [x] Self-hosted fonts: Young Serif (headings), Figtree (body), Shantell Sans (handwritten accents)
- [x] SVG illustration kit: seed, leaf, bud, shimul, palash, fruit, umbrella (roots, stem, hills, sun drawn in scenes)
- [x] Reusable 5-stage `Plant` component (can be reused on Dashboard and Garden)
- [x] All copy, dates and links in one file: `src/data/landing.json`

### Sections
- [x] Navbar + phone menu + Shelter button
- [x] Hero: dawn sky, seed packet, launch countdown, "Plant your seed", "Skip the story"
- [x] What is Praxis: first shoot + three lines
- [x] Roles: roots spread into Leaf, Root, Vine cards
- [x] The journey: pinned vine, Week 1-4, goal + gate proof
- [x] How it works: three sprints, weekly gate, safety net (Cut Line, Shelter, mentors)
- [x] Demo Day: sunset, 7-minute format, judging areas
- [x] FAQ (added, 6 questions)
- [x] Closing: full-grown plant, main button, Help link, footer
- [x] "Still growing" 404 page for routes that are not built yet

### Effects
- [x] SVG line draw + pinned timeline (Must)
- [x] Sunset scroll (Must)
- [x] Spring physics on leaves and blooms (Must)
- [x] Parallax hills (Should)
- [x] Odometer countdown (Should)
- [x] Pond ripple on main button (Could)
- [x] 3D tilt on role cards, desktop only (Could)
- [x] Cursor-repel petals, desktop only (Could)
- [x] Cinematic intro (~7.5 s, once per session, `?intro` replays): "BUCC R&D presents" in the forest, dawn breaks, the traced Praxis logo grows itself, the golden seed opens into the landing page. Skip button, tap/key skip, reduced motion skips it. Logo paths in `src/data/logo.json`.

### Quality
- [x] Works at 360px, 768px and desktop, no sideways scroll
- [x] Phones get a normal vertical vine instead of the pinned one
- [x] Pinned vine fits from 1024x640 to 1920x1080
- [x] Reduced motion: no pinning or scroll animation, finished plants shown
- [x] Automated WCAG 2 A/AA check (axe): 0 violations at desktop and 360px
- [x] Page weight far below the 1 MB target
- [x] Button switches to "Enter the journey" on launch date (tested with a faked clock)

### Needs the team
- [ ] Confirm launch date (assumed 1 Feb 2027, change in `landing.json`)
- [ ] Review copy, especially FAQ answers and role descriptions
- [ ] Add official BUCC / R&D logo
- [ ] Add social links and contact email to the footer
- [ ] Test on a real cheap Android phone on mobile data

## Accounts `/login`, `/register`, `/waiting`
Frontend is built and clickable. Google sign-in and saving are simulated by `src/lib/auth.ts` until the backend is connected. See `ACCOUNTS.md`.
- [x] Sign-in page (Google button, returning users sent to where they belong)
- [x] Registration form: name, university ID, department, batch, GitHub, role, skill, availability, consent line
- [x] Plant grows as each of the 4 form parts is finished
- [x] Registration window states: not open yet, open, closed (dates from `landing.json`)
- [x] Waiting screen: pending, not on the member list, approved
- [x] Loading, empty and error states, keyboard and screen reader labels, works at 360px
- [x] Landing "How to join" step 1 now says Google sign-in (it said email and password)
- [ ] Decide which email members sign in with, and who approves them
- [ ] Supabase project + Google sign-in (replace the mock in `src/lib/auth.ts`)
- [ ] Tables + row-level security
- [ ] Review the consent wording and the "who can see what" claims with the team
- [ ] Check the university ID rule (5 to 16 letters, numbers, hyphen) against real IDs
- [ ] Check the GitHub username on the server (does the account exist?)
- [ ] `/dashboard` for approved members (login already sends them there)

## Dashboard `/dashboard`
- [ ] Growing plant tied to gates passed
- [ ] This week: next task, deadline, Continue
- [ ] Personal and team progress
- [ ] Gate submission + status
- [ ] Mentor note, team panel

## Page transitions: gust
A giant leaf leads a wall of sakura petals across the screen, a blossom mist covers the page, the next page loads underneath, then the mist wipes away and the petals carry on off the right edge (about 1.9 s: 0.9 s cover, 1.0 s reveal). The destination title ("Join Praxis", "Your garden") is shown in Young Serif while covered. Every page is still a full page load, so this is a cover and reveal handoff through `sessionStorage` (no router, GSAP / Ambient / intro are not re-initialised).
- [x] `src/scripts/gust.ts` (imported once from `Base.astro`, so `Auth.astro` is covered too): click interception, phase A on the old page, phase B on the new page
- [x] `src/scripts/petal-sprites.ts`: petal sprite moved here from `scene-petals.ts` (shared), plus the leaf path (also used by `Kit.astro`) and small green leaf sprites
- [x] No flash: tiny inline script in `Base.astro` `<head>` + `html.gust-in body::before` in `global.css`; 3 s safety timer, so a page can never stay covered
- [x] Skipped: modifier keys, `target=_blank`, `download`, mailto/tel, other origins, hash-only links on the same page, the current URL, anything inside `data-no-gust`
- [x] Link title: `data-gust-title`, else the link text. Scripts use `go(url, title, { replace?, force? })` from `gust.ts` instead of `location.assign`
- [x] prefers-reduced-motion: no gust at all. Escape cancels. Back/forward (also bfcache) never plays a reveal. If the intro is playing, no reveal
- [x] Checked in Chrome at 1280x760 and 360x740: landing to register, waiting (approved) to dashboard, sign-out, back/forward, ctrl-click, reduced motion, Escape, Slow 3G, no console errors, no sideways scroll, axe 0 violations while the overlay is up

Routes (`groupOf` in `gust.ts`): public = landing and anything else not listed, auth = `/login` `/register` `/waiting`, portal = `/dashboard` `/journey` `/week/*` `/library` `/shelter` `/garden` `/mentor` `/demo-day`.
- Gust: public to auth, public to portal, auth to portal (for example "Go to dashboard", approved users sent on from login or register), and sign-out (always, even from waiting to login)
- No gust: between login, register and waiting (they share the scene panel), and inside the portal once those pages exist
- To change which routes gust, edit `groupOf` (one place)
- [ ] Check on a real cheap Android phone

## Mentor `/mentor`
- [ ] Review queue
- [ ] Approve / send back with note
- [ ] Stuck or not-submitted overview
- [ ] Admin: approvals, teams, unlock dates

## 5.2 Journey `/journey`
- [ ] Vertical vine with week states (bud, open, passed)
- [ ] "This week" button

## 5.3 Week pages `/week/n`
- [ ] Shared template
- [ ] Team Sync, stack selector, role tabs
- [ ] Task cards with copy-link
- [ ] Survival Cut Line, gate checklist
- [ ] Content for weeks 1-4
- [ ] Unlock logic (date + previous gate, admin override)

## 5.4 Library `/library`
- [ ] Resources and templates
- [ ] Filters: week, role, stack, type

## 5.5 Shelter `/shelter`
- [ ] I'm behind / code broken / deploy failed / teammate missing / ask a gardener

## 5.6 Garden `/garden`
- [ ] One plant per team, signed-in only, no ranking

## 5.7 Demo Day `/demo-day`
- [ ] Format, rubric, running order, submission checklist
- [ ] Post-event gallery and winners

## 5.8 Help `/help`
- [ ] FAQ, mentor contacts, code of conduct

## Before launch
- [ ] Choose domain, deploy to Vercel
- [ ] Test access rules as student, mentor and admin
- [ ] Check free-tier limits of every service recommended to students
- [x] Favicon, touch icon and 1200x630 share image rebuilt from the new logo (`site` is set in astro.config.mjs so the share image URL is absolute)
## Dashboard and account pages (frontend, mock data)

Done: `/dashboard` (plant, this week, gate form, progress, mentor note, team, all states), `/account`, portal shell and nav, data seam in `src/lib/portal.ts`. See `DASHBOARD.md` for the file list and how to connect the backend.
Checked: ticks save and survive reload, gate validation and send, account save, sign-out, route guard, 360 px width with no sideways scroll, keyboard focus kept after re-render.
Next: `/mentor`, `/week/n`, `/journey`, then Library, Shelter, Garden, Demo Day, Help.

## Dashboard: task cards and weeks (frontend, mock data)
- [x] Expandable task cards (why, resource, starter file, beginner trap, proof of done), content in `src/data/tasks.json`
- [x] Copy-link per task (`/dashboard#task-w2-leaf-3`), kept through sign-in in the same tab
- [x] Week tabs, Cut Line per week, stack selector (saved in this browser), mentor contact in the team card
- [ ] Team to review task text, links and starter files
- [ ] Backend: `setStack`, `allTasks`

## Mentor desk `/mentor` (frontend, mock data)
- [x] Review queue (assigned teams), approve or send back with a note
- [x] Stuck / not submitted list
- [x] Admin: approve registrations, create teams, unlock dates, open a week by hand
- [x] Students see a "for mentors" screen
- [ ] Backend: real client for `src/lib/mentor.ts`, and row-level security that enforces mentor/admin access (the page check alone protects nothing)

## Shelter `/shelter`
- [x] I'm behind, code broken, deploy failed, teammate missing, how to ask a mentor (`src/data/shelter.json`)
- [ ] Mentors to review the advice