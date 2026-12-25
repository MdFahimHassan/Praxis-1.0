# Praxis 1.0: project breakdown (updated plan)

**Date:** 25 December 2026. This describes the project **after** the agreed changes. They are not built yet; see the checklist.

## 1. Overview

| Item | Detail |
|---|---|
| What | A free, 4-week online bootcamp by BUCC R&D: a team takes one idea to a live product |
| Teams | 3 people (4 when numbers don’t divide) |
| Time | No limit. Each person finishes their part each week, at their own pace |
| Help | One Messenger group with all participants and mentors; first mentor to see a question replies |
| Tech | Astro, TypeScript, plain CSS, GSAP, Vercel; backend planned on Supabase |
| Contact | rnd.bucc@gmail.com |

## 2. How it works

**Participant**
1. Signs in with Google and registers.
2. Gets approved (or declined) by a mentor.
3. Joins a team on announcement day and joins the group chat.
4. Each week: does tasks, ticks them off, then one teammate sends the gate links.
5. A mentor clears the gate or asks for changes; feedback shows on the dashboard.
6. After four weeks, presents at Demo Day.

**Mentor:** approves registrations, manages members and teams, reads and clears submissions, leaves short feedback, answers in the group chat.

## 3. Dates (Bangladesh time)

| Date | Event |
|---|---|
| 19 Jan 2027, 12:00 AM | Registration opens |
| 23 Jan, 11:59 PM | Registration closes |
| 24 Jan, 10:00 PM | Teams announced |
| 26 Jan | Week 1 opens |
| 2 Feb / 9 Feb / 16 Feb | Weeks 2, 3, 4 open |
| 22 Feb, 11:59 PM | Week 4 deadline |
| To be announced | Demo Day |

All dates live in one file.

## 4. Pages

| Route | Purpose | Who |
|---|---|---|
| `/` | Landing page | Anyone |
| `/login` | Google sign-in, plus Mentor button | Anyone |
| `/register` | Registration | Signed in, not registered |
| `/waiting` | Pending, declined or not listed | Applicants |
| `/dashboard` | Weekly workspace | Approved participants |
| `/account` | Profile | Approved participants |
| `/mentor` | Mentor page | Mentors |
| 404 | Not found | Anyone |

## 5. Features

### Landing
Intro, hero with countdown, dates, what Praxis is, three roles (Frontend, Backend, Integration & Pitch), four-week journey, how it works, Demo Day, how to join, what you’ll need (laptop, GitHub, free to join), example projects (coming), mentors, FAQ, closing.

### Sign-in and registration

| Field | Rule |
|---|---|
| Full name | 2+ characters |
| Student ID | Digits only, 8 or 10 |
| Department | 2+ characters, such as CS |
| Batch or intake | 3+ characters, spaces allowed |
| GitHub | Filled by “Connect GitHub” |
| Preferred role | Frontend, Backend, Integration & Pitch, No preference |
| Skill level | Brand new, Learning the basics, Built small things, Confident |
| Consent | Required |

### Dashboard
- Greeting, week tabs, deadline and days left, next task, tasks done.
- Task cards: why, resource, starter file, beginner trap, proof of done, copy link, tick.
- Stack choice: Web + AI API, Full-stack CRUD, Automation / Bot.
- Cut Line, “Get ready” list, gate form, team progress.
- Lily pond: one pad per task, one lotus per gate cleared.
- Mentor feedback card.
- Team panel: members, roles, GitHub, project links, group chat button.

### Profile

| Field | Who can change it |
|---|---|
| Email, Student ID | Mentors only |
| Name, department, batch, preferred role, skill | Participant until registration closes, then mentors |
| GitHub | Participant, any time |
| Team, assigned role | Mentors |

### Mentor page

| Section | What it does |
|---|---|
| Submissions | All teams’ links, “Clear” or “Needs changes”, feedback (280 characters), “Late” label |
| Not sent | Teams yet to send this week |
| Registrations | Approve, decline, undo |
| Members | The approved email list |
| Mentors | Add and remove mentors |
| Teams | Create, rename, move members, disband |

### Shared
Phone layouts, keyboard support, bee cursor, page transitions, “Reduce animations” switch (the device setting is also respected).

## 6. Rules

| Area | Rule |
|---|---|
| Access | Only listed emails, after approval. Mentor page is for listed mentors |
| Teams | 3 or 4, never 2; preferred roles first, experience spread out |
| Opening | A week opens when its date has come and the previous gate is cleared |
| Sending | Every member’s core tasks must be ticked; any teammate sends for the team |
| Links | Must start with `https://`; can be updated after sending |
| Late | Accepted and marked. After 48 hours without a valid reason, the team is disqualified |
| Clearing | A mentor must clear the gate to unlock the next week’s tasks; mentors respond within 48 hours |
| Feedback | Short advice shown on the dashboard |
| Rulebook | To be added; participants accept it when registering |
| Ranking | None |
| Cost | Free |
| Certificate | Digital, for every participant |

## 7. Weekly tasks

### Week 1: Setup
**Goal:** Agree on a small idea, set up Git, write the data contract and deploy something on day one. *(Still to be discussed.)*

**Gate proof:** Live frontend URL (bot teams: bot link), Server /health URL, Three merged pull requests, One-sentence pitch

| Who | Task | Type | Proof of done |
|---|---|---|---|
| Team | Pick one small idea and write the one-sentence pitch | Core | The sentence is in the README and all three of you agree. |
| Team | Create the repo and agree on branch rules | Core | All three are collaborators and the rules are in the repo. |
| Team | Write the one-page data contract | Core | The contract is committed, with one example request and reply. |
| Frontend | Run the frontend starter on your laptop (bot or AI variant: Run the bot starter on your laptop) | Core | The page opens in your browser. |
| Frontend | Deploy the first page to Vercel (bot or AI variant: Deploy the bot to Render) | Core | The URL opens on a phone. |
| Frontend | Add a loading state to the first page (bot or AI variant: Send a “working on it” reply) | Stretch | A slow click shows that something is happening. |
| Backend | Start the server with a /health route | Core | /health returns an OK message on your laptop. |
| Backend | Deploy the server | Core | The live /health URL opens in a browser. |
| Backend | Add a .env.example file | Stretch | .env.example is in the repo and .env is in .gitignore. |
| Integration | Open the GitHub project board | Core | Every week 1 task has a card with an owner. |
| Integration | Review and merge three pull requests | Core | Three merged pull request links. |
| Integration | Draft the pitch outline | Stretch | Four headings are filled with one line each. |

**Safe to skip:** The loading state on the first page; The .env.example file (still keep .env out of Git); The pitch outline. **Never skip:** A live link and the data contract.

### Week 2: Core Loop
**Goal:** Make one feature work end to end: a click on the screen reaches the server and comes back.

**Gate proof:** 45-second recording, Three merged pull requests

| Who | Task | Type | Proof of done |
|---|---|---|---|
| Team | Choose the one loop you will make work | Core | One sentence: the user does X and sees Y. |
| Team | Walk through the loop together on a call | Core | Each person can explain their step. |
| Frontend | Build the screen for the loop (bot or AI variant: Add the command for the loop) | Core | The input and button are on screen. |
| Frontend | Call the server from the screen (bot or AI variant: Call the server from the bot) | Core | A click shows the server’s reply. |
| Frontend | Show an error message when the call fails | Stretch | With the server off, a clear message appears. |
| Backend | Build the route for the loop | Core | A test request returns the agreed shape. |
| Backend | Save and return real data (bot or AI variant: Return a real AI reply) | Core | The data is still there after a restart. |
| Backend | Return clear error codes | Stretch | Empty input returns 400 with a message. |
| Integration | Test the loop end to end | Core | The checklist passes on the live link. |
| Integration | Record the 45-second demo | Core | A shareable video link that opens without signing in. |
| Integration | Write down three bugs you found | Stretch | Three rows with steps to repeat each bug. |

**Safe to skip:** Detailed error messages and codes; The written bug list; Any second feature. **Never skip:** One loop that works on the live link.

### Week 3: Polish
**Goal:** Add one plug-in, fix the rough edges, then freeze features.

**Gate proof:** Live URL (bot teams: bot link), Draft deck, Critical bugs left

| Who | Task | Type | Proof of done |
|---|---|---|---|
| Team | Agree on the one plug-in to add | Core | The choice and its owner are written down. |
| Team | Hold the feature freeze meeting | Core | A list of what is in and what is out. |
| Frontend | Polish the main screen on a phone (bot or AI variant: Make the bot’s replies easy to read) | Core | No sideways scroll on a real phone. |
| Frontend | Fix the three ugliest details | Core | Before and after screenshots for three fixes. |
| Backend | Add the plug-in or API call | Core | It works live and fails politely. |
| Backend | Check the server on a slow connection | Stretch | The loop still finishes with slow throttling on. |
| Integration | Build the draft deck | Core | A shareable slide link. |
| Integration | Log and rank every bug | Core | Three or fewer critical bugs are left. |

**Safe to skip:** The slow-connection check; The plug-in, if the main loop is still shaky; Animations and extra pages. **Never skip:** A stable live product and a draft deck.

### Week 4: Demo
**Goal:** Squash the last bugs, rehearse the pitch and record a backup video.

**Gate proof:** Working demo URL, Final deck, Backup video, We did one full rehearsal

| Who | Task | Type | Proof of done |
|---|---|---|---|
| Team | Run a full rehearsal with a timer | Core | One full run finishes under three minutes. |
| Team | Agree who says what in the three minutes | Core | The script has a name on every line. |
| Frontend | Fix the last visual bugs | Core | No open visual bug marked critical. |
| Frontend | Prepare the demo account and data | Core | Sensible sample data is ready. |
| Backend | Fix the last server bugs | Core | No open server bug marked critical. |
| Backend | Check every link works from a fresh browser | Core | All links open in a private window. |
| Integration | Finish the final deck | Core | The final slide link is shared. |
| Integration | Record the backup video | Core | The video link opens on another device. |

**Safe to skip:** New features of any kind; Cosmetic bugs nobody will see in three minutes. **Never skip:** A rehearsal and a backup video.

## 8. Behind the scenes

**Backend needs:** Google sign-in, GitHub connect, member and mentor lists, registrations, teams, task ticks, gate submissions, clearances, deadline extensions, team status, feedback. Access rules must be enforced on the server, not only in the page.

## 9. Assumptions I made
- Every listed mentor can use every section of the mentor page.
- Links can be updated after sending; “Late” depends on the first send.
- Feedback is one-way; replies happen in the group chat.
- A team of 4 still sends three pull request links where a gate asks for them.
- A week needs both its date and a mentor’s clearance.

## 10. Still needed
The rulebook (linked from the landing page, registration and dashboard). Details of the 48-hour late rule, certificate wording and delivery, the Messenger group link, example projects, Demo Day date and format.

## 11. Suggested order

| When | Work |
|---|---|
| 25 to 31 Dec | Supabase, Google sign-in, GitHub connect |
| 1 to 7 Jan | Member list, registration, approval |
| 8 to 14 Jan | Dashboard, ticks, gates, mentor page |
| 15 to 18 Jan | Testing, font fix, remove forced-open flag, deploy |
| 19 Jan | Registration opens |
