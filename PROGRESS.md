# Praxis 1.0: progress

**Last updated:** 25 December 2026
**Status:** Frontend screens are built and run on sample data. No backend is connected.

**Key dates:** registration 19 to 23 January 2027, teams announced 24 January, Week 1 starts 26 January.

## Done

| Area | Includes |
|---|---|
| Landing `/` | All sections, intro, scroll animations, countdown, FAQ, BUCC logo |
| Accounts `/login` `/register` `/waiting` `/account` | Sign-in screen (simulated), registration form, waiting states, profile editing |
| Dashboard `/dashboard` | Plant and pond, week tabs, task cards with resources and starter files, task links, stack selector, Cut Line, gate form, progress, mentor note, team |
| Mentor desk `/mentor` | Review queue, stuck teams, applicant details, registrations, team creation and editing, unlock dates, manual week opening |
| Shelter `/shelter` | Behind, broken code, failed deploy, missing teammate, asking a mentor |
| Shared | Mentor nav link and sign-in redirect, preview tools limited to the dev server, page transitions, 404 page, favicon and share image |

## Remaining

### Fix before launch
- [ ] Remove `launch.forceOpen` from `landing.json` (registration is currently forced open)

### Backend
- [ ] Decide which email members sign in with, and who approves them
- [ ] Supabase project and Google sign-in
- [ ] Database tables and row-level security (student, mentor, admin)
- [ ] Live clients for `src/lib/auth.ts`, `src/lib/portal.ts` and `src/lib/mentor.ts`
- [ ] Server-side checks: unlock rules, gate submissions, unique university ID, GitHub username

### Content and decisions
- [ ] Mentors review task text, resource links, starter files and Shelter advice
- [ ] Review landing copy, FAQ and consent wording
- [ ] Check the university ID rule against real IDs
- [ ] Demo Day date (put it in `src/data/dates.json`)
- [ ] Footer social links

### Launch checks
- [ ] Test the full flow: register, approve, submit a gate, review
- [ ] Test access rules as student, mentor and admin
- [ ] Test on a low-cost Android phone on mobile data
- [ ] Check free-tier limits of the services recommended to students
- [ ] Decide on a custom domain

## Out of scope for 1.0

| Dropped page | Covered by |
|---|---|
| `/journey`, `/week/n` | Dashboard week tabs and task cards |
| `/library` | Resources inside each task |
| `/demo-day` | Demo Day section on the landing page |
| `/help` | Landing page FAQ, Shelter, mentor contact |
| `/garden` | Plant and pond on the dashboard |