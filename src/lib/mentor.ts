/*
 * Data seam for /mentor. Today it is a MOCK kept in this browser; swap the last line for a real client.
 *
 * What the real backend MUST do (the page's own check is only for a friendly message, it protects nothing):
 * - refuse every call unless the signed-in user is a mentor or an admin (row-level security);
 * - give mentors only their assigned teams, and refuse review() for any other team;
 * - refuse the admin calls (approve, createTeam, updateTeam, replaceMember, disbandTeam, setUnlock, setWeekOpen) unless the user is an admin.
 */
import { auth, MOCK_EMAIL, readMockAuth, writeMockAuth, type RoleId, type Staff } from './auth';
import { MOCK_TEAM, readMockPortal, writeMockPortal, type Gate } from './portal';
import d from '../data/dashboard.json';
import landing from '../data/landing.json';

export interface Person { id: string; name: string; role: RoleId; email?: string; studentId?: string; department?: string; batch?: string; github?: string }
export interface MentorTeam { name: string; mentor: string; members: Person[]; gates: Gate[]; forced: number[] }
export interface MentorData {
  me: { name: string; staff: Staff };
  /** already filtered: a mentor gets assigned teams, an admin gets all */
  teams: MentorTeam[];
  /** ISO opening time of weeks 1 to 4 */
  unlock: string[];
  /** admin only, empty for mentors */
  applicants: Person[];
  unassigned: Person[];
  mentors: string[];
}
export type Result = { ok: true } | { ok: false; message: string };
export interface MentorClient {
  readonly mode: 'mock' | 'live';
  load(): Promise<MentorData>;
  review(team: string, week: number, verdict: 'passed' | 'needs-fixes', note: string): Promise<Result>;
  approve(id: string, accept: boolean): Promise<Result>;
  createTeam(name: string, mentor: string, memberIds: string[]): Promise<Result>;
  setUnlock(dates: string[]): Promise<Result>;
  setWeekOpen(team: string, week: number, open: boolean): Promise<Result>;
  updateTeam(team: string, name: string, mentor: string): Promise<Result>;
  /** the member who leaves goes back to the unassigned list */
  replaceMember(team: string, outId: string, inId: string): Promise<Result>;
  /** removes the team and its gate history; members go back to the unassigned list */
  disbandTeam(team: string): Promise<Result>;
}

/* ------------------------------------------------------------------ mock */

const KEY = 'praxis.mock.mentor.v2';
const MENTORS = ['Samia Karim', 'Rafi Ahmed']; // the mock mentor you preview as is the first one
const SELF = 'this-browser';
const DAY = 864e5;

/** `linked` marks the team whose gates live in the student dashboard's store, so it survives a rename */
interface Store { teams: (Omit<MentorTeam, 'forced'> & { linked?: boolean })[]; applicants: Person[]; unassigned: Person[] }
const p = (id: string, name: string, role: RoleId): Person => ({ id, name, role });
/** made-up contact details for people who are not yet in a team */
const detail = (id: string, name: string, role: RoleId, n: number): Person => ({
  ...p(id, name, role), email: `${name.split(' ')[0].toLowerCase()}@example.com`, studentId: `TEST00${n}`,
  department: 'CSE', batch: 'Spring 2025', github: 'octocat',
});
const none = (): Gate => ({ status: 'not-sent', values: {} });
const sent = (values: Record<string, string>): Gate => ({ status: 'in-review', values, sentAt: new Date(Date.now() - 5 * 36e5).toISOString() });
const prs = (repo: string) => [1, 2, 3].map((n) => `https://github.com/${repo}/pull/${n}`).join('\n');

function seed(): Store {
  const trio = (k: string, a: string, b: string, c: string) => [p(`${k}1`, a, 'leaf'), p(`${k}2`, b, 'root'), p(`${k}3`, c, 'vine')];
  return {
    teams: [
      { name: MOCK_TEAM, linked: true, mentor: MENTORS[0], members: trio('s', 'Nusrat Jahan', 'Tahmid Rahman', 'Aritra Das'), gates: [none(), none(), none(), none()] },
      { name: 'Team Palash', mentor: MENTORS[0], members: trio('p', 'Farhan Kabir', 'Maliha Noor', 'Sadia Islam'), gates: [sent({ live: 'https://palash.vercel.app', health: 'https://palash-api.onrender.com/health', prs: prs('team-palash/app'), pitch: 'Helps students split shared mess bills without arguments.' }), none(), none(), none()] },
      { name: 'Team Jarul', mentor: MENTORS[0], members: trio('j', 'Rayan Chowdhury', 'Tasnim Alam', 'Imran Hossain'), gates: [none(), none(), none(), none()] },
      { name: 'Team Krishnachura', mentor: MENTORS[1], members: trio('k', 'Anika Sultana', 'Sakib Hasan', 'Mehedi Karim'), gates: [{ status: 'passed', values: {} }, { status: 'needs-fixes', values: {}, note: 'The recording does not show the server reply.', reviewer: MENTORS[1], reviewedAt: new Date(Date.now() - DAY).toISOString() }, none(), none()] },
    ],
    applicants: [detail('a1', 'Zarin Tasnim', 'leaf', 11), detail('a2', 'Nafis Iqbal', 'any', 12)],
    unassigned: [detail('u1', 'Lamia Haque', 'leaf', 21), detail('u2', 'Shafin Ahmed', 'root', 22), detail('u3', 'Orpa Saha', 'vine', 23)],
  };
}

let memory: Store | null = null;
function read(): Store {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch { /* storage blocked */ }
  return (memory ??= seed());
}
function write(s: Store) { memory = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }
const wait = () => new Promise((r) => setTimeout(r, 200));

const unlockDates = () => {
  const saved = readMockPortal().unlock;
  return [1, 2, 3, 4].map((n) => saved?.[n] ?? new Date(new Date(landing.launch.date).getTime() + (n - 1) * d.weekLengthDays * DAY).toISOString());
};
const fail = (message: string): Result => ({ ok: false, message });
const OK: Result = { ok: true };

async function who() {
  const s = await auth.getState();
  if (!s.staff) throw new Error('not allowed');
  return { name: MENTORS[0], staff: s.staff };
}
async function adminOnly() { if ((await who()).staff !== 'admin') throw new Error('not allowed'); }

/** This browser's student, if their form is waiting for an admin. */
function selfApplicant(): Person[] {
  const a = readMockAuth();
  const r = a.registration;
  return r && !a.approved ? [{ id: SELF, name: `${r.name} (this browser)`, role: r.role, email: MOCK_EMAIL, studentId: r.studentId, department: r.department, batch: r.batch, github: r.github }] : [];
}

const mock: MentorClient = {
  mode: 'mock',

  async load() {
    await wait();
    const me = await who(), s = read(), portal = readMockPortal(), admin = me.staff === 'admin';
    // Team Shimul is the student dashboard's team: its gates live in the portal store
    const teams = s.teams.map((t) => ({
      ...t,
      gates: t.linked ? [1, 2, 3, 4].map((n) => portal.gates[n] ?? none()) : t.gates,
      forced: portal.forced?.[t.name] ?? [],
    })).filter((t) => admin || t.mentor === me.name);
    return { me, teams, unlock: unlockDates(), applicants: admin ? [...selfApplicant(), ...s.applicants] : [], unassigned: admin ? s.unassigned : [], mentors: MENTORS };
  },

  async review(team, week, verdict, note) {
    await wait();
    const me = await who(), s = read(), t = s.teams.find((x) => x.name === team);
    if (!t || (me.staff !== 'admin' && t.mentor !== me.name)) return fail('That team is not assigned to you.');
    if (verdict === 'needs-fixes' && !note.trim()) return fail('Write a note so the team knows what to fix.');
    const portal = readMockPortal();
    const gate = t.linked ? portal.gates[week] : t.gates[week - 1];
    if (gate?.status !== 'in-review') return fail('This gate is no longer waiting for review. Reload the page.');
    const next: Gate = { ...gate, status: verdict, note: note.trim() || undefined, reviewer: me.name, reviewedAt: new Date().toISOString() };
    if (t.linked) writeMockPortal({ ...portal, gates: { ...portal.gates, [week]: next } });
    else { t.gates[week - 1] = next; write(s); }
    return OK;
  },

  async approve(id, accept) {
    await wait(); await adminOnly();
    const s = read();
    if (id === SELF) {
      // declining leaves this browser's student waiting
      if (accept) writeMockAuth({ ...readMockAuth(), approved: true });
      return OK;
    }
    const person = s.applicants.find((x) => x.id === id);
    if (!person) return fail('That registration was already handled.');
    s.applicants = s.applicants.filter((x) => x.id !== id);
    if (accept) s.unassigned.push(person);
    write(s);
    return OK;
  },

  async createTeam(name, mentor, ids) {
    await wait(); await adminOnly();
    const s = read(), clean = name.trim();
    if (!clean) return fail('Give the team a name.');
    if (s.teams.some((t) => t.name.toLowerCase() === clean.toLowerCase())) return fail('A team with that name already exists.');
    const members = ids.map((id) => s.unassigned.find((x) => x.id === id)).filter((x): x is Person => !!x);
    if (members.length !== 3 || new Set(ids).size !== 3) return fail('Pick three different people.');
    s.teams.push({ name: clean, mentor, members, gates: [none(), none(), none(), none()] });
    s.unassigned = s.unassigned.filter((x) => !ids.includes(x.id));
    write(s);
    return OK;
  },

  async setUnlock(dates) {
    await wait(); await adminOnly();
    const t = dates.map((x) => new Date(x).getTime());
    if (t.length !== 4 || t.some(Number.isNaN)) return fail('Fill in all four dates.');
    if (t.some((x, i) => i > 0 && x <= t[i - 1])) return fail('Each week must open after the one before it.');
    writeMockPortal({ ...readMockPortal(), unlock: Object.fromEntries(t.map((x, i) => [i + 1, new Date(x).toISOString()])) });
    return OK;
  },

  async setWeekOpen(team, week, open) {
    await wait(); await adminOnly();
    const portal = readMockPortal(), list = new Set(portal.forced?.[team] ?? []);
    if (open) list.add(week); else list.delete(week);
    writeMockPortal({ ...portal, forced: { ...portal.forced, [team]: [...list].sort() } });
    return OK;
  },

  async updateTeam(team, name, mentorName) {
    await wait(); await adminOnly();
    const s = read(), t = s.teams.find((x) => x.name === team), clean = name.trim();
    if (!t) return fail('That team no longer exists. Reload the page.');
    if (!clean) return fail('Give the team a name.');
    if (s.teams.some((x) => x !== t && x.name.toLowerCase() === clean.toLowerCase())) return fail('A team with that name already exists.');
    if (!MENTORS.includes(mentorName)) return fail('Pick a mentor.');
    const portal = readMockPortal(), forced = { ...portal.forced };
    if (clean !== team && forced[team]) { forced[clean] = forced[team]; delete forced[team]; writeMockPortal({ ...portal, forced }); }
    t.name = clean; t.mentor = mentorName;
    write(s);
    return OK;
  },

  async replaceMember(team, outId, inId) {
    await wait(); await adminOnly();
    const s = read(), t = s.teams.find((x) => x.name === team);
    const at = t ? t.members.findIndex((x) => x.id === outId) : -1;
    const next = s.unassigned.find((x) => x.id === inId);
    if (!t || at < 0 || !next) return fail('Pick who leaves and who joins.');
    s.unassigned = [...s.unassigned.filter((x) => x.id !== inId), t.members[at]];
    t.members = t.members.map((x, i) => (i === at ? next : x));
    write(s);
    return OK;
  },

  async disbandTeam(team) {
    await wait(); await adminOnly();
    const s = read(), t = s.teams.find((x) => x.name === team);
    if (!t) return fail('That team no longer exists. Reload the page.');
    s.teams = s.teams.filter((x) => x !== t);
    s.unassigned.push(...t.members);
    const portal = readMockPortal(), forced = { ...portal.forced };
    delete forced[team];
    writeMockPortal({ ...portal, forced, ...(t.linked ? { gates: {} } : {}) });
    write(s);
    return OK;
  },
};

export const mentor: MentorClient = mock;