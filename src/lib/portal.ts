/*
 * Portal seam for the signed-in pages (/dashboard first, then /journey, /week/n ...).
 *
 * Same idea as lib/auth.ts: the pages only talk to `portal` below. Today `portal` is a MOCK that keeps its
 * state in this browser (localStorage), so the dashboard can be clicked through without a backend.
 * To connect the real backend, write another object that satisfies `PortalClient` (see DASHBOARD.md) and
 * change the last line of this file. No page needs to change.
 *
 * What the real client must do:
 * - getDashboard() returns everything the dashboard shows, already filtered for this member by row-level security.
 *   The backend decides which week is current, what is locked and what each teammate has done. The page does no date maths.
 * - setTask() saves one tick for the signed-in member only.
 * - submitGate() saves one set of proof links for the member's team. It may reject one field
 *   ({ ok: false, field, message }). A gate only counts as passed after a mentor approves it (the page never sets "passed").
 */
import { auth, type RoleId } from './auth';
import d from '../data/dashboard.json';
import landing from '../data/landing.json';

export type GateStatus = 'not-sent' | 'in-review' | 'needs-fixes' | 'passed';
export type Role = 'leaf' | 'root' | 'vine';
export type TaskRole = Role | 'team';
export type Phase = 'before-teams' | 'before-launch' | 'week' | 'finished';

export interface Gate {
  status: GateStatus;
  /** proof id -> value. PR links are one string with a link per line; a tick box is 'true'. */
  values: Record<string, string>;
  /** ISO time the team last sent it */
  sentAt?: string;
}
export interface WeekInfo {
  n: 1 | 2 | 3 | 4;
  opens: string;
  /** the gate deadline */
  closes: string;
  state: 'locked' | 'open' | 'passed';
  /** why a locked week is locked: its date has not come, or the gate before it is not passed yet */
  lockedBy?: 'date' | 'gate';
  gate: Gate;
}
export interface Task { id: string; role: TaskRole; title: string; minutes: number; kind: 'core' | 'stretch'; done: boolean }
export interface Member { name: string; github: string; role: Role; you: boolean }
export interface Team {
  name: string;
  mentor: { name: string; email: string };
  members: Member[];
  links: { live?: string; repo?: string };
}
export interface ProgressRow {
  /** 'team' is the shared Team Sync block */
  role: TaskRole;
  /** who owns the row: for a role row, the teammate with that role */
  member?: string;
  you?: boolean;
  done: number;
  total: number;
}
export interface MentorNote { week: number; mentor: string; text: string; at: string; verdict: 'passed' | 'needs-fixes' | 'comment' }

export interface Dashboard {
  me: { name: string; first: string; role: Role };
  phase: Phase;
  /** ISO times the page needs for its messages */
  dates: { teams: string; launch: string };
  now: string;
  /** number of gates a mentor has passed, 0 to 4. The plant stage equals this. */
  gatesPassed: number;
  /** the week the team is working on, or null before launch and after the last gate */
  current: 1 | 2 | 3 | 4 | null;
  weeks: WeekInfo[];
  /** this member's tasks for the current week: Team Sync plus their role */
  tasks: Task[];
  progress: ProgressRow[];
  team: Team | null;
  note: MentorNote | null;
}

export type SubmitGateResult = { ok: true; gate: Gate } | { ok: false; field?: string; message: string };

export interface PortalClient {
  readonly mode: 'mock' | 'live';
  getDashboard(): Promise<Dashboard>;
  setTask(taskId: string, done: boolean): Promise<void>;
  submitGate(week: number, values: Record<string, string>): Promise<SubmitGateResult>;
}

/* ------------------------------------------------------------------ mock */

const DAY = 864e5;
const KEY = 'praxis.mock.portal.v1';
interface Saved { ticks: string[]; gates: Record<number, Gate> }
let memory: Saved = { ticks: [], gates: {} };
function read(): Saved {
  try { const raw = localStorage.getItem(KEY); if (raw) return { ...memory, ...JSON.parse(raw) }; } catch { /* storage blocked */ }
  return memory;
}
function write(next: Saved) { memory = next; try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ } }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Sample tasks. The real ones will come from the week content files (src/data/weeks/*.json) when /week/n is built.
type T = [role: TaskRole, title: string, minutes: number, kind?: 'stretch'];
const TASKS: Record<number, T[]> = {
  1: [
    ['team', 'Pick one small idea and write the one-sentence pitch', 30], ['team', 'Create the repo and agree on branch rules', 30], ['team', 'Write the one-page data contract', 45],
    ['leaf', 'Run the frontend starter on your laptop', 40], ['leaf', 'Deploy the first page to Vercel', 30], ['leaf', 'Add a loading state to the first page', 25, 'stretch'],
    ['root', 'Start the server with a /health route', 40], ['root', 'Deploy the server', 30], ['root', 'Add a .env.example file', 15, 'stretch'],
    ['vine', 'Open the GitHub project board', 30], ['vine', 'Review and merge three pull requests', 40], ['vine', 'Draft the pitch outline', 25, 'stretch'],
  ],
  2: [
    ['team', 'Choose the one loop you will make work', 30], ['team', 'Walk through the loop together on a call', 30],
    ['leaf', 'Build the screen for the loop', 50], ['leaf', 'Call the server from the screen', 40], ['leaf', 'Show an error message when the call fails', 25, 'stretch'],
    ['root', 'Build the route for the loop', 50], ['root', 'Save and return real data', 40], ['root', 'Return clear error codes', 25, 'stretch'],
    ['vine', 'Test the loop end to end', 45], ['vine', 'Record the 45-second demo', 35], ['vine', 'Write down three bugs you found', 20, 'stretch'],
  ],
  3: [
    ['team', 'Agree on the one plug-in to add', 30], ['team', 'Hold the feature freeze meeting', 30],
    ['leaf', 'Polish the main screen on a phone', 50], ['leaf', 'Fix the three ugliest details', 40],
    ['root', 'Add the plug-in or API call', 55], ['root', 'Check the server on a slow connection', 30, 'stretch'],
    ['vine', 'Build the draft deck', 50], ['vine', 'Log and rank every bug', 35],
  ],
  4: [
    ['team', 'Run a full rehearsal with a timer', 40], ['team', 'Agree who says what in the three minutes', 25],
    ['leaf', 'Fix the last visual bugs', 45], ['leaf', 'Prepare the demo account and data', 30],
    ['root', 'Fix the last server bugs', 45], ['root', 'Check every link works from a fresh browser', 30],
    ['vine', 'Finish the final deck', 50], ['vine', 'Record the backup video', 40],
  ],
};
const taskId = (w: number, i: number) => `w${w}-${TASKS[w][i][0]}-${i + 1}`;

const SAMPLE_VALUES: Record<number, Record<string, string>> = {
  1: { live: 'https://shimul-notes.vercel.app', health: 'https://shimul-api.onrender.com/health', prs: 'https://github.com/team-shimul/notes/pull/1\nhttps://github.com/team-shimul/notes/pull/2\nhttps://github.com/team-shimul/notes/pull/3', pitch: 'Notes for students that turns a lecture photo into a checklist.' },
  2: { recording: 'https://drive.google.com/file/d/example-loop-demo', prs: 'https://github.com/team-shimul/notes/pull/5\nhttps://github.com/team-shimul/notes/pull/6\nhttps://github.com/team-shimul/notes/pull/7' },
  3: { live: 'https://shimul-notes.vercel.app', deck: 'https://docs.google.com/presentation/d/example-deck', bugs: '2' },
  4: { live: 'https://shimul-notes.vercel.app', deck: 'https://docs.google.com/presentation/d/example-final', video: 'https://drive.google.com/file/d/example-backup', rehearsal: 'true' },
};
const NOTES: Record<string, string> = {
  passed: 'Clean deploy and a clear pitch sentence. Keep the pull requests small like this.',
  'needs-fixes': 'Your /health link returns a 404. Add the route on the server, open it in a browser to check, then send again. The rest looks good.',
};

const mock: PortalClient = {
  mode: 'mock',

  async getDashboard() {
    await wait(260);
    const q = new URLSearchParams(location.search);
    const stage = q.get('stage') || '';
    const forcedGate = (q.get('gate') || '') as GateStatus | '';
    const saved = read();
    const state = await auth.getState();
    const reg = state.registration;
    const myRole: Role = reg && reg.role !== 'any' ? (reg.role as Exclude<RoleId, 'any'>) : 'leaf';
    const name = state.profile?.name ?? 'Test Student';

    const teamsAt = new Date(landing.dates.find((x) => x[1] === 'Teams announced')![3]).getTime();
    const launch = new Date(landing.launch.date).getTime();
    const open = (n: number) => launch + (n - 1) * d.weekLengthDays * DAY;
    const close = (n: number) => open(n) + d.weekLengthDays * DAY - 60_000;
    const wk = /^w([1-4])$/.exec(stage);
    const now = stage === 'before-teams' ? teamsAt - 3 * DAY
      : stage === 'before-launch' ? launch - 2 * DAY
      : wk ? open(+wk[1]) + (Math.min(7, Math.max(1, Number(q.get('day')) || 4)) - 1) * DAY + 10 * 36e5
      : stage === 'done' ? close(4) - DAY
      : Date.now();
    const previewing = !!stage;
    const lastPassed = stage === 'done' ? 4 : wk ? +wk[1] - 1 : 0;

    const gates: Gate[] = [1, 2, 3, 4].map((n) => {
      if (previewing && n <= lastPassed) return { status: 'passed', values: SAMPLE_VALUES[n], sentAt: new Date(close(n) - 2 * DAY).toISOString() };
      return saved.gates[n] ?? { status: 'not-sent', values: {} };
    });
    // Preview: force this week's status and give it sample links
    const asked = wk && forcedGate ? +wk[1] : 0;
    if (asked) {
      gates[asked - 1] = forcedGate === 'not-sent' ? { status: 'not-sent', values: saved.gates[asked]?.values ?? {} }
        : { status: forcedGate || 'in-review', values: SAMPLE_VALUES[asked], sentAt: new Date(now - 6 * 36e5).toISOString() };
    }

    const gatesPassed = gates.filter((g) => g.status === 'passed').length;
    const hasTeam = now >= teamsAt;
    const firstOpen = gates.findIndex((g) => g.status !== 'passed');
    const current = (firstOpen === -1 || !hasTeam || now < launch ? null : (firstOpen + 1)) as Dashboard['current'];
    const phase: Phase = !hasTeam ? 'before-teams' : gatesPassed === 4 ? 'finished' : now < launch ? 'before-launch' : 'week';

    const weeks: WeekInfo[] = [1, 2, 3, 4].map((n) => {
      const g = gates[n - 1];
      const prevOk = n === 1 || gates[n - 2].status === 'passed';
      const dateOk = now >= open(n);
      const state = g.status === 'passed' ? 'passed' : dateOk && prevOk ? 'open' : 'locked';
      return { n: n as WeekInfo['n'], opens: new Date(open(n)).toISOString(), closes: new Date(close(n)).toISOString(), state, lockedBy: state === 'locked' ? (dateOk ? 'gate' : 'date') : undefined, gate: g };
    });

    // tasks: this member's view of the current week
    const ticks = new Set(saved.ticks);
    const w = current ?? 0;
    const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const doneFor = (id: string, who: 'me' | 'other') => {
      if (!previewing) return who === 'me' && ticks.has(id);
      if (who === 'me') return ticks.has(id) || (!!wk && hash(id) % 3 === 0);
      return hash(id) % 3 !== 0;
    };
    const all = w ? TASKS[w].map((t, i) => ({ id: taskId(w, i), role: t[0], title: t[1], minutes: t[2], kind: (t[3] ?? 'core') as Task['kind'] })) : [];
    const tasks: Task[] = all.filter((t) => t.role === 'team' || t.role === myRole).map((t) => ({ ...t, done: doneFor(t.id, 'me') }));

    const team: Team | null = hasTeam ? {
      name: 'Team Shimul',
      mentor: { name: 'Samia Karim', email: landing.contact },
      members: [
        { name: myRole === 'leaf' ? name : 'Nusrat Jahan', github: myRole === 'leaf' ? (reg?.github ?? 'octocat') : 'nusrat-j', role: 'leaf', you: myRole === 'leaf' },
        { name: myRole === 'root' ? name : 'Tahmid Rahman', github: myRole === 'root' ? (reg?.github ?? 'octocat') : 'tahmid-r', role: 'root', you: myRole === 'root' },
        { name: myRole === 'vine' ? name : 'Aritra Das', github: myRole === 'vine' ? (reg?.github ?? 'octocat') : 'aritra-d', role: 'vine', you: myRole === 'vine' },
      ],
      links: gatesPassed >= 1 || gates[0].status === 'in-review' ? { live: 'https://shimul-notes.vercel.app', repo: 'https://github.com/team-shimul/notes' } : {},
    } : null;

    const progress: ProgressRow[] = [];
    if (team && w) {
      const mine = (role: TaskRole, you: boolean) => all.filter((t) => t.role === role).map((t) => doneFor(t.id, you ? 'me' : 'other'));
      const teamSync = all.filter((t) => t.role === 'team').map((t) => doneFor(t.id, 'me'));
      progress.push({ role: 'team', done: teamSync.filter(Boolean).length, total: teamSync.length });
      for (const m of team.members) {
        const list = mine(m.role, m.you);
        progress.push({ role: m.role, member: m.name, you: m.you, done: list.filter(Boolean).length, total: list.length });
      }
    }

    let note: MentorNote | null = null;
    const cur = w ? gates[w - 1] : null;
    if (cur && (cur.status === 'passed' || cur.status === 'needs-fixes')) note = { week: w, mentor: 'Samia Karim', text: NOTES[cur.status], at: new Date(now - 3 * 36e5).toISOString(), verdict: cur.status };
    else if (gatesPassed > 0) note = { week: gatesPassed, mentor: 'Samia Karim', text: NOTES.passed, at: new Date(close(gatesPassed) - 1 * DAY).toISOString(), verdict: 'passed' };

    return {
      me: { name, first: name.split(' ')[0], role: myRole }, phase, now: new Date(now).toISOString(),
      dates: { teams: new Date(teamsAt).toISOString(), launch: new Date(launch).toISOString() },
      gatesPassed, current, weeks, tasks, progress, team, note,
    };
  },

  async setTask(id, done) {
    await wait(120);
    const s = read();
    const ticks = new Set(s.ticks);
    if (done) ticks.add(id); else ticks.delete(id);
    write({ ...s, ticks: [...ticks] });
  },

  async submitGate(week, values) {
    await wait(900);
    const gate: Gate = { status: 'in-review', values, sentAt: new Date().toISOString() };
    const s = read();
    write({ ...s, gates: { ...s.gates, [week]: gate } });
    return { ok: true, gate };
  },
};

/** Swap this line when the backend is ready: `export const portal: PortalClient = liveClient;` */
export const portal: PortalClient = mock;