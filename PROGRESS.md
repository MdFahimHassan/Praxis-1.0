# Praxis 1.0: progress

**Last updated:** 26 December 2026
**Status:** Screens are built and run on sample data. No backend is connected.

**Key dates:** registration 19 to 23 January 2027, teams announced 24 January, Week 1 starts 26 January.

## Done

| Area | Includes |
|---|---|
| Landing `/` | All sections, intro, scroll animations, countdown, FAQ, BUCC logo |
| Accounts `/login` `/register` `/waiting` `/account` | Google sign-in and GitHub connect (simulated), registration form, waiting and declined states, profile editing |
| Dashboard `/dashboard` | Lily pond, week tabs, task cards with resources and starter files, stack selector, Cut Line, gate form, progress, mentor feedback, team |
| Mentor page `/mentor` | Submissions, not sent, registrations, members, mentors, teams, extensions, disqualification |
| Shared | Mentor nav link, page transitions, reduce-animations switch, font loading, 404 page, favicon and share image |

## Remaining

### Backend
- [ ] Supabase project, Google sign-in and GitHub connect
- [ ] Database tables and row-level security
- [ ] Live clients for `src/lib/auth.ts`, `src/lib/portal.ts` and `src/lib/mentor.ts`
- [ ] Server-side rules: access, task ticks, gate clearing, late handling, unique Student ID
- [ ] Switch on the keep-awake workflow (steps in `README.md`)

### Content and decisions
- [ ] Certificates: wording and delivery (mentioned on the landing page and FAQ)
- [ ] Rulebook: add it, link it and require acceptance
- [ ] 48-hour rule: start time, who confirms, extra time after "Needs changes"
- [ ] Week 1 goal and tasks
- [ ] Messenger group link, and headcount against the group limit
- [ ] Example projects
- [ ] Mentors review task text, resources, starter files and `Praxis-common-fixes.md`
- [ ] Demo Day date (`src/data/dates.json`)
- [ ] Footer social links

### Launch checks
- [ ] Test the full flow: register, approve, send a gate, clear it
- [ ] Test access rules as participant and mentor
- [ ] Test on a real low-cost Android phone on mobile data
- [ ] Try the bot starter on a real Render account