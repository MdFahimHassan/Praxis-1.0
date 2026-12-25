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
 * - setStack() saves the stack for the whole team.
 * - submitGate() saves one set of proof links for the member's team. It may reject one field
 *   ({ ok: false, field, message }). A gate only counts as passed after a mentor approves it (the page never sets "passed").
 */
import { auth, type RoleId } from './auth';
import { noRules, type TeamRules } from './rules';
import d from '../data/dashboard.json';
import landing from '../data/landing.json';
import content from '../data/tasks.json';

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
  /** ISO time of the first send; decides "Late" */
  firstSentAt?: string;
  /** the mentor's answer */
  note?: string;
  reviewer?: string;
  reviewedAt?: string;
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
  /** true when a mentor moved this deadline */
  extended: boolean;
  /** core tasks still unticked, per person. Sending is blocked until this is empty. */
  missing: { who: string; count: number }[];
}
export type Stack = 'web-ai' | 'crud' | 'bot';
export interface Task {
  id: string; week: number; role: TaskRole; title: string; kind: 'core' | 'stretch'; done: boolean;
  why: string; trap: string; proof: string;
  /** keys into `resources` and `files` in src/data/tasks.json */
  resource: string; file: string;
  /** fields that replace the ones above for a given stack */
  byStack?: Partial<Record<Stack, Partial<Pick<Task, 'title' | 'why' | 'trap' | 'proof' | 'resource' | 'file'>>>>;
}
/** one person in a team, as stored */
export interface Slot { id: string; name: string; github: string; role: Role }
export interface Member extends Slot { you: boolean }
export interface Team {
  name: string;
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
  /** every task of all four weeks, all roles: used by the week tabs and shared task links */
  allTasks: Task[];
  stack: Stack;
  progress: ProgressRow[];
  team: Team | null;
  note: MentorNote | null;
  /** Messenger invite link. A live client returns it only to approved members and mentors. */
  groupLink: string;
  /** set when a mentor disqualified the team */
  out: TeamRules['out'] | null;
}

export type SubmitGateResult = { ok: true; gate: Gate } | { ok: false; field?: string; message: string };

export interface PortalClient {
  readonly mode: 'mock' | 'live';
  getDashboard(): Promise<Dashboard>;
  setTask(taskId: string, done: boolean): Promise<void>;
  setStack(stack: Stack): Promise<void>;
  submitGate(week: number, values: Record<string, string>): Promise<SubmitGateResult>;
}

/* ------------------------------------------------------------------ mock */

const DAY = 864e5;
const KEY = 'praxis.mock.portal.v1';
interface Saved {
  ticks: string[];
  /** mentors' decisions per team name */
  rules?: Record<string, TeamRules>; gates: Record<number, Gate>; stack?: Stack;
  /** set once a mentor changes the dashboard team's members or roles */
  roster?: Slot[];
}
let memory: Saved = { ticks: [], gates: {} };
function read(): Saved {
  try { const raw = localStorage.getItem(KEY); if (raw) return { ...memory, ...JSON.parse(raw) }; } catch { /* storage blocked */ }
  return memory;
}
function write(next: Saved) { memory = next; try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ } }
/** Mock only: the mentor mock (lib/mentor.ts) reads and writes the same store, so its decisions show here. */
export const readMockPortal = read;
export const writeMockPortal = write;
export const MOCK_TEAM = 'Team Shimul';
/** Empty until the group exists. Do not put the real link here: this file is public. The backend should serve it. */
export const MOCK_GROUP_LINK = '';
const SAMPLE_ROSTER: Slot[] = [
  { id: 's1', name: 'Nusrat Jahan', github: 'nusrat-j', role: 'leaf' },
  { id: 's2', name: 'Tahmid Rahman', github: 'tahmid-r', role: 'root' },
  { id: 's3', name: 'Aritra Das', github: 'aritra-d', role: 'vine' },
];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const SAMPLE_VALUES: Record<number, Record<string, string>> = {
  1: { live: 'https://shimul-notes.vercel.app', health: 'https://shimul-api.onrender.com/health', prs: 'https://github.com/team-shimul/notes/pull/1\nhttps://github.com/team-shimul/notes/pull/2\nhttps://github.com/team-shimul/notes/pull/3', pitch: 'Notes for students that turns a lecture photo into a checklist.' },
  2: { recording: 'https://drive.google.com/file/d/example-loop-demo', prs: 'https://github.com/team-shimul/notes/pull/5\nhttps://github.com/team-shimul/notes/pull/6\nhttps://github.com/team-shimul/notes/pull/7' },
  3: { live: 'https://shimul-notes.vercel.app', deck: 'https://docs.google.com/presentation/d/example-deck', bugs: '2' },
  4: { live: 'https://shimul-notes.vercel.app', deck: 'https://docs.google.com/presentation/d/example-final', video: 'https://drive.google.com/file/d/example-backup', rehearsal: 'true' },
};
const SAMPLE_BOT = { bot: 'https://t.me/shimul_notes_bot', health: 'https://shimul-bot.onrender.com/health' };
/** the sample links as this stack would have sent them */
const sample = (n: number, stack?: Stack): Record<string, string> => {
  const { live, ...rest } = SAMPLE_VALUES[n];
  return stack === 'bot' && live ? { ...SAMPLE_BOT, ...rest } : SAMPLE_VALUES[n];
};
const NOTES: Record<string, string> = {
  passed: 'Clean deploy and a clear pitch sentence. Keep the pull requests small like this.',
  'needs-fixes': 'Your /health link returns a 404. Add the route on the server, open it in a browser to check, then send again. The rest looks good.',
};

const mock: PortalClient = {
  mode: 'mock',

  async getDashboard() {
    await wait(260);
    // ?stage= / ?gate= / ?day= / ?mix= work on the dev server only
    const q = new URLSearchParams(import.meta.env.DEV ? location.search : '');
    const stage = q.get('stage') || '';
    const forcedGate = (q.get('gate') || '') as GateStatus | '';
    const saved = read();
    const state = await auth.getState();
    const reg = state.registration;
    const wanted: Role = reg && reg.role !== 'any' ? (reg.role as Exclude<RoleId, 'any'>) : 'leaf';
    const name = reg?.name ?? state.profile?.name ?? 'Test Student';
    // the signed-in student takes the place with their role; the assigned role wins over the preferred one
    const roster = [...(saved.roster ?? SAMPLE_ROSTER)];
    const at = Math.max(0, roster.findIndex((x) => x.role === wanted));
    const myRole = roster[at].role;
    // Preview: a fourth member, or a team of 3, where a teammate shares your role
    const mix = q.get('mix');
    if (mix === 'four' && roster.length === 3) roster.push({ id: 's4', name: 'Samira Khan', github: 'samira-k', role: myRole });
    if (mix === 'shared' && roster.length === 3) roster[(at + 1) % 3] = { ...roster[(at + 1) % 3], role: myRole };

    const teamsAt = new Date(landing.dates.find((x) => x[1] === 'Teams announced')![3]).getTime();
    const open = (n: number) => new Date(landing.launch.date).getTime() + (n - 1) * d.weekLengthDays * DAY;
    const launch = open(1);
    const rules = saved.rules?.[MOCK_TEAM] ?? noRules();
    const usual = (n: number) => open(n) + d.weekLengthDays * DAY - 60_000;
    const close = (n: number) => rules.ext[n] ? +new Date(rules.ext[n].until) : usual(n);
    const wk = /^w([1-4])$/.exec(stage);
    const now = stage === 'before-teams' ? teamsAt - 3 * DAY
      : stage === 'before-launch' ? launch - 2 * DAY
      : wk ? open(+wk[1]) + (Math.min(7, Math.max(1, Number(q.get('day')) || 4)) - 1) * DAY + 10 * 36e5
      : stage === 'done' ? close(4) - DAY
      : Date.now();
    const previewing = !!stage;
    const lastPassed = stage === 'done' ? 4 : wk ? +wk[1] - 1 : 0;

    const gates: Gate[] = [1, 2, 3, 4].map((n) => {
      if (previewing && n <= lastPassed) return { status: 'passed', values: sample(n, saved.stack), sentAt: new Date(close(n) - 2 * DAY).toISOString() };
      return saved.gates[n] ?? { status: 'not-sent', values: {} };
    });
    // Preview: force this week's status and give it sample links
    const asked = wk && forcedGate ? +wk[1] : 0;
    if (asked) {
      gates[asked - 1] = forcedGate === 'not-sent' ? { status: 'not-sent', values: saved.gates[asked]?.values ?? {} }
        : { status: forcedGate || 'in-review', values: sample(asked, saved.stack), sentAt: new Date(now - 6 * 36e5).toISOString(),
          ...(NOTES[forcedGate] ? { note: NOTES[forcedGate], reviewer: 'Preview mentor', reviewedAt: new Date(now - 3 * 36e5).toISOString() } : {}) };
    }

    const gatesPassed = gates.filter((g) => g.status === 'passed').length;
    const hasTeam = now >= teamsAt;
    const firstOpen = gates.findIndex((g) => g.status !== 'passed');
    const current = (firstOpen === -1 || !hasTeam || now < launch ? null : firstOpen + 1) as Dashboard['current'];
    const phase: Phase = !hasTeam ? 'before-teams' : gatesPassed === 4 ? 'finished' : current === null ? 'before-launch' : 'week';

    const weeks: WeekInfo[] = [1, 2, 3, 4].map((n) => {
      const g = gates[n - 1];
      const prevOk = n === 1 || gates[n - 2].status === 'passed';
      const dateOk = now >= open(n);
      const state = g.status === 'passed' ? 'passed' : dateOk && prevOk ? 'open' : 'locked';
      return { n: n as WeekInfo['n'], opens: new Date(open(n)).toISOString(), closes: new Date(close(n)).toISOString(), state, lockedBy: state === 'locked' ? (dateOk ? 'gate' : 'date') : undefined, gate: g, extended: !!rules.ext[n], missing: [] };
    });

    // tasks: this member's view of the current week
    const ticks = new Set(saved.ticks);
    const w = current ?? 0;
    const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const doneFor = (id: string, who: 'me' | 'other') => {
      // sample teammates have no browser of their own, so their core tasks count as ticked (?behind=1 on the dev server unticks them)
      if (!previewing) return who === 'me' ? ticks.has(id) : !q.get('behind') && content.weeks.some((x) => x.tasks.some((t) => t.id === id && t.kind === 'core'));
      if (who === 'me') return ticks.has(id) || (!!wk && hash(id) % 3 === 0);
      return !q.get('behind') && (hash(id) % 3 !== 0 || content.weeks.some((x) => x.tasks.some((t) => t.id === id && t.kind === 'core')));
    };
    // preview mode treats passed weeks as fully done; otherwise a tick is whatever this member saved
    const allTasks = content.weeks.flatMap((x) => x.tasks.map((t) => ({
      ...t, week: x.n,
      done: previewing && x.n <= lastPassed ? true : x.n === w && (t.role === 'team' || t.role === myRole) ? doneFor(t.id, 'me') : ticks.has(t.id),
    }))) as Task[];
    const all = allTasks.filter((t) => t.week === w);
    const tasks = all.filter((t) => t.role === 'team' || t.role === myRole);

    const team: Team | null = hasTeam ? {
      name: MOCK_TEAM,
      members: roster.map((x, i) => (i === at ? { ...x, name, github: reg?.github ?? 'octocat', you: true } : { ...x, you: false })),
      links: gatesPassed >= 1 || gates[0].status === 'in-review' ? { live: saved.stack === 'bot' ? SAMPLE_BOT.bot : 'https://shimul-notes.vercel.app', repo: 'https://github.com/team-shimul/notes' } : {},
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

    // every member's core tasks must be ticked, unless a mentor waived someone who left
    for (const week of weeks) {
      if (!team) break;
      const core = content.weeks[week.n - 1].tasks.filter((t) => t.kind === 'core');
      const left = (role: string, mine: boolean) => core.filter((t) => t.role === role && !(previewing && week.n <= lastPassed) && !(mine ? ticks.has(t.id) || (week.n === w && doneFor(t.id, 'me')) : week.n === w ? doneFor(t.id, 'other') : ticks.has(t.id))).length;
      week.missing = [{ who: 'Team Sync', count: left('team', true) }, ...team.members.filter((m) => !rules.waived.includes(m.id)).map((m) => ({ who: m.you ? 'You' : m.name, count: left(m.role, m.you) }))].filter((x) => x.count);
    }

    let note: MentorNote | null = null;
    // the newest feedback a mentor wrote on any gate
    const answered = gates.map((g, i) => ({ g, week: i + 1 })).filter((x) => x.g.note && x.g.reviewedAt).sort((a, b) => b.g.reviewedAt!.localeCompare(a.g.reviewedAt!))[0];
    if (answered) note = { week: answered.week, mentor: answered.g.reviewer!, text: answered.g.note!, at: answered.g.reviewedAt!, verdict: answered.g.status === 'passed' ? 'passed' : 'needs-fixes' };

    return {
      me: { name, first: name.split(' ')[0], role: myRole }, phase, now: new Date(now).toISOString(),
      dates: { teams: new Date(teamsAt).toISOString(), launch: new Date(launch).toISOString() },
      gatesPassed, current, weeks, tasks, allTasks, stack: saved.stack ?? 'web-ai', progress, team, note, groupLink: MOCK_GROUP_LINK, out: rules.out ?? null,
    };
  },

  async setTask(id, done) {
    await wait(120);
    const s = read();
    const ticks = new Set(s.ticks);
    if (done) ticks.add(id); else ticks.delete(id);
    write({ ...s, ticks: [...ticks] });
  },

  async setStack(stack) {
    await wait(120);
    write({ ...read(), stack });
  },

  async submitGate(week, values) {
    await wait(900);
    const db = await this.getDashboard();
    if (db.out) return { ok: false, message: 'Your team is disqualified. Talk to a mentor.' };
    if (db.weeks[week - 1].missing.length) return { ok: false, message: 'Every core task has to be ticked before you send.' };
    const s = read(), old = s.gates[week], now = new Date().toISOString();
    // editing while a mentor is still looking keeps the 48-hour clock running
    const gate: Gate = { status: 'in-review', values, sentAt: old?.status === 'in-review' ? old.sentAt : now, firstSentAt: old?.firstSentAt ?? old?.sentAt ?? now };
    write({ ...s, gates: { ...s.gates, [week]: gate } });
    return { ok: true, gate };
  },
};

/** Swap this line when the backend is ready: `export const portal: PortalClient = liveClient;` */
export const portal: PortalClient = mock;