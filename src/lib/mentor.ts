import { DATES } from './dates';
/*
 * Data seam for /mentor. Today it is a MOCK kept in this browser; swap the last line for a real client.
 *
 * What the real backend MUST do (the page's own check is only for a friendly message, it protects nothing):
 * - refuse every call unless the signed-in email is on the mentor list (row-level security);
 * - keep every team at 3 or 4 people, each with an assigned role (two may share one);
 * - limit feedback to 280 characters, and stop a mentor removing their own entry.
 */
import { auth, MOCK_EMAIL, readMockAuth, writeMockAuth, type RoleId } from './auth';
import { MOCK_TEAM, MOCK_GROUP_LINK, readMockPortal, writeMockPortal, type Gate, type Role } from './portal';
import { HOURS_48, noRules, ROLES, TEAM_MAX, TEAM_MIN, type TeamRules } from './rules';
import d from '../data/dashboard.json';
import landing from '../data/landing.json';

export interface Person { id: string; name: string; role: RoleId; email?: string; studentId?: string; department?: string; batch?: string; github?: string }
export interface Applicant extends Person { declined?: string }
export interface MentorTeam { name: string; members: Person[]; gates: Gate[]; rules?: TeamRules }
/** one line of the R&D member list or of the mentor list */
export interface Entry { id: string; name: string; email: string; studentId?: string }
export type ListName = 'members' | 'mentors';
export const FEEDBACK_MAX = 280;
export interface MentorData {
  me: { name: string; email: string };
  /** every mentor sees every team */
  teams: MentorTeam[];
  /** ISO opening time of weeks 1 to 4 */
  unlock: string[];
  /** waiting and declined registrations */
  applicants: Applicant[];
  unassigned: Person[];
  members: Entry[];
  mentors: Entry[];
  groupLink: string;
}
export type Result = { ok: true } | { ok: false; message: string };
export interface MentorClient {
  readonly mode: 'mock' | 'live';
  load(): Promise<MentorData>;
  review(team: string, week: number, verdict: 'passed' | 'needs-fixes', note: string): Promise<Result>;
  /** change the feedback on a submission that was already reviewed */
  setFeedback(team: string, week: number, note: string): Promise<Result>;
  approve(id: string): Promise<Result>;
  /** the applicant sees the message until the decline is undone */
  decline(id: string, message: string): Promise<Result>;
  undoDecline(id: string): Promise<Result>;
  /** adds the entry when it has no id, otherwise edits it */
  saveEntry(list: ListName, entry: Partial<Entry>): Promise<Result>;
  removeEntry(list: ListName, id: string): Promise<Result>;
  /** 3 or 4 people */
  createTeam(name: string, memberIds: string[]): Promise<Result>;
  /** a fourth member for a team of 3 */
  addMember(team: string, id: string): Promise<Result>;
  /** the assigned role; two members may share one */
  setRole(team: string, memberId: string, role: Role): Promise<Result>;
  /** stop (or start again) a member's core tasks blocking the team */
  waive(team: string, memberId: string, on: boolean): Promise<Result>;
  /** date is yyyy-mm-dd in Dhaka; the new deadline is the end of that day */
  extend(team: string, week: number, date: string, reason: string): Promise<Result>;
  disqualify(team: string, week: number, reason: string): Promise<Result>;
  reinstate(team: string): Promise<Result>;
  renameTeam(team: string, name: string): Promise<Result>;
  /** the member who leaves goes back to the unassigned list */
  replaceMember(team: string, outId: string, inId: string): Promise<Result>;
  /** removes the team and its gate history; members go back to the unassigned list */
  disbandTeam(team: string): Promise<Result>;
}

/* ------------------------------------------------------------------ mock */

const KEY = 'praxis.mock.mentor.v3';
const SELF = 'this-browser';
const DAY = 864e5;
/** used until the signed-in email is added to the mentor list */
const PREVIEW_NAME = 'Preview mentor';

/** `linked` marks the team whose gates live in the student dashboard's store, so it survives a rename */
interface Store { teams: (MentorTeam & { linked?: boolean })[]; applicants: Applicant[]; unassigned: Person[]; members: Entry[]; mentors: Entry[] }
const p = (id: string, name: string, role: RoleId): Person => ({ id, name, role });
/** made-up contact details for people who are not yet in a team */
const detail = (id: string, name: string, role: RoleId, n: number): Person => ({
  ...p(id, name, role), email: `${name.split(' ')[0].toLowerCase()}@example.com`, studentId: `000000${n}`,
  department: 'CSE', batch: 'Spring 2025', github: 'octocat',
});
const none = (): Gate => ({ status: 'not-sent', values: {} });
const sent = (values: Record<string, string>): Gate => ({ status: 'in-review', values, sentAt: new Date(Date.now() - 5 * 36e5).toISOString() });
const prs = (repo: string) => [1, 2, 3].map((n) => `https://github.com/${repo}/pull/${n}`).join('\n');

function seed(): Store {
  const trio = (k: string, a: string, b: string, c: string) => [p(`${k}1`, a, 'leaf'), p(`${k}2`, b, 'root'), p(`${k}3`, c, 'vine')];
  return {
    members: [],
    mentors: [],
    teams: [
      { name: MOCK_TEAM, linked: true, members: trio('s', 'Nusrat Jahan', 'Tahmid Rahman', 'Aritra Das').map((m, i) => ({ ...m, github: ['nusrat-j', 'tahmid-r', 'aritra-d'][i] })), gates: [none(), none(), none(), none()] },
      { name: 'Team Palash', members: trio('p', 'Farhan Kabir', 'Maliha Noor', 'Sadia Islam'), gates: [sent({ live: 'https://palash.vercel.app', health: 'https://palash-api.onrender.com/health', prs: prs('team-palash/app'), pitch: 'Helps students split shared mess bills without arguments.' }), none(), none(), none()] },
      { name: 'Team Jarul', members: trio('j', 'Rayan Chowdhury', 'Tasnim Alam', 'Imran Hossain'), gates: [none(), none(), none(), none()] },
      { name: 'Team Krishnachura', members: trio('k', 'Anika Sultana', 'Sakib Hasan', 'Mehedi Karim'), gates: [{ status: 'passed', values: {} }, { status: 'needs-fixes', values: {}, note: 'The recording does not show the server reply.', reviewer: PREVIEW_NAME, reviewedAt: new Date(Date.now() - DAY).toISOString() }, none(), none()] },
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

const unlockDates = () => [1, 2, 3, 4].map((n) => new Date(new Date(DATES.week1).getTime() + (n - 1) * DATES.gateDays * DAY).toISOString());
const fail = (message: string): Result => ({ ok: false, message });
function setRules(team: string, change: (r: TeamRules) => void, to = team) {
  const portal = readMockPortal(), rules = { ...portal.rules }, r = rules[team] ?? noRules();
  change(r);
  delete rules[team];
  rules[to] = r;
  writeMockPortal({ ...portal, rules });
}
const OK: Result = { ok: true };
/** someone with no preference gets the role the team has least of; a mentor can change it */
const withRole = (team: Person[], x: Person): Person => (x.role !== 'any' ? x
  : { ...x, role: [...ROLES].sort((a, b) => team.filter((m) => m.role === a).length - team.filter((m) => m.role === b).length)[0] });
/** the dashboard reads its team from the portal store */
function syncRoster(t: Store['teams'][number]) {
  if (!t.linked) return;
  writeMockPortal({ ...readMockPortal(), roster: t.members.map((m) => ({ id: m.id, name: m.name, github: m.github ?? 'octocat', role: m.role as Role })) });
}

async function who() {
  const s = await auth.getState();
  if (!s.staff) throw new Error('not allowed');
  const email = s.profile?.email ?? MOCK_EMAIL;
  return { email, name: read().mentors.find((x) => x.email === email)?.name ?? PREVIEW_NAME };
}

/** This browser's student, if their form is waiting for an admin. */
function selfApplicant(): Applicant[] {
  const a = readMockAuth();
  const r = a.registration;
  return r && !a.approved ? [{ id: SELF, name: `${r.name} (this browser)`, role: r.role, email: MOCK_EMAIL, studentId: r.studentId, department: r.department, batch: r.batch, github: r.github, declined: a.declined }] : [];
}

const mock: MentorClient = {
  mode: 'mock',

  async load() {
    await wait();
    const me = await who(), s = read(), portal = readMockPortal();
    // Team Shimul is the student dashboard's team: its gates live in the portal store
    const teams = s.teams.map((t) => ({ ...t, gates: t.linked ? [1, 2, 3, 4].map((n) => portal.gates[n] ?? none()) : t.gates, rules: portal.rules?.[t.name] ?? noRules() }));
    return { me, teams, unlock: unlockDates(), applicants: [...selfApplicant(), ...s.applicants], unassigned: s.unassigned, members: s.members, mentors: s.mentors, groupLink: MOCK_GROUP_LINK };
  },

  async review(team, week, verdict, note) {
    await wait();
    const me = await who(), s = read(), t = s.teams.find((x) => x.name === team);
    if (!t) return fail('That team no longer exists. Reload the page.');
    if (note.trim().length > FEEDBACK_MAX) return fail(`Keep feedback to ${FEEDBACK_MAX} characters.`);
    if (verdict === 'needs-fixes' && !note.trim()) return fail('Write a note so the team knows what to fix.');
    const portal = readMockPortal();
    const gate = t.linked ? portal.gates[week] : t.gates[week - 1];
    if (gate?.status !== 'in-review') return fail('This gate is no longer waiting for review. Reload the page.');
    const next: Gate = { ...gate, status: verdict, note: note.trim() || undefined, reviewer: me.name, reviewedAt: new Date().toISOString() };
    if (t.linked) writeMockPortal({ ...portal, gates: { ...portal.gates, [week]: next } });
    else { t.gates[week - 1] = next; write(s); }
    return OK;
  },

  async setFeedback(team, week, note) {
    await wait();
    const me = await who(), s = read(), t = s.teams.find((x) => x.name === team), portal = readMockPortal();
    const gate = t?.linked ? portal.gates[week] : t?.gates[week - 1];
    const clean = note.trim();
    if (!t || !gate || !['passed', 'needs-fixes'].includes(gate.status)) return fail('This submission changed. Reload the page.');
    if (clean.length > FEEDBACK_MAX) return fail(`Keep feedback to ${FEEDBACK_MAX} characters.`);
    if (!clean && gate.status === 'needs-fixes') return fail('A submission sent back needs feedback.');
    const next: Gate = { ...gate, note: clean || undefined, reviewer: me.name, reviewedAt: new Date().toISOString() };
    if (t.linked) writeMockPortal({ ...portal, gates: { ...portal.gates, [week]: next } });
    else { t.gates[week - 1] = next; write(s); }
    return OK;
  },

  async approve(id) {
    await wait(); await who();
    const s = read();
    if (id === SELF) { writeMockAuth({ ...readMockAuth(), approved: true, declined: undefined }); return OK; }
    const person = s.applicants.find((x) => x.id === id && !x.declined);
    if (!person) return fail('That registration was already handled.');
    s.applicants = s.applicants.filter((x) => x !== person);
    s.unassigned.push(person);
    write(s);
    return OK;
  },

  async decline(id, message) {
    await wait(); await who();
    const clean = message.trim();
    if (!clean) return fail('Write a message for the applicant.');
    if (id === SELF) { writeMockAuth({ ...readMockAuth(), declined: clean }); return OK; }
    const s = read(), person = s.applicants.find((x) => x.id === id && !x.declined);
    if (!person) return fail('That registration was already handled.');
    person.declined = clean;
    write(s);
    return OK;
  },

  async undoDecline(id) {
    await wait(); await who();
    if (id === SELF) { writeMockAuth({ ...readMockAuth(), declined: undefined }); return OK; }
    const s = read(), person = s.applicants.find((x) => x.id === id);
    if (!person) return fail('That registration no longer exists. Reload the page.');
    delete person.declined;
    write(s);
    return OK;
  },

  async saveEntry(list, entry) {
    await wait();
    const me = await who(), s = read();
    const name = entry.name?.trim() ?? '', email = entry.email?.trim().toLowerCase() ?? '', studentId = entry.studentId?.trim() || undefined;
    if (name.length < 2) return fail('Enter a name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Enter a valid email address.');
    if (s[list].some((x) => x.id !== entry.id && x.email === email)) return fail('That email is already on the list.');
    const old = s[list].find((x) => x.id === entry.id);
    if (entry.id && !old) return fail('That entry no longer exists. Reload the page.');
    if (list === 'mentors' && old?.email === me.email && email !== me.email) return fail('You cannot change your own email.');
    if (old) Object.assign(old, { name, email, studentId });
    else s[list].push({ id: `e${Date.now()}`, name, email, studentId });
    write(s);
    return OK;
  },

  async removeEntry(list, id) {
    await wait();
    const me = await who(), s = read();
    if (list === 'mentors' && s.mentors.find((x) => x.id === id)?.email === me.email) return fail('You cannot remove yourself.');
    s[list] = s[list].filter((x) => x.id !== id);
    write(s);
    return OK;
  },

  async createTeam(name, ids) {
    await wait(); await who();
    const s = read(), clean = name.trim();
    if (!clean) return fail('Give the team a name.');
    if (s.teams.some((t) => t.name.toLowerCase() === clean.toLowerCase())) return fail('A team with that name already exists.');
    const picked = ids.filter(Boolean);
    const people = picked.map((id) => s.unassigned.find((x) => x.id === id)).filter((x): x is Person => !!x);
    if (people.length !== picked.length || new Set(picked).size !== picked.length || picked.length < TEAM_MIN || picked.length > TEAM_MAX) return fail('Pick three or four different people.');
    // people with a preferred role are placed first, so "no preference" fills the gaps
    const members = [...people].sort((a, b) => Number(a.role === 'any') - Number(b.role === 'any')).reduce<Person[]>((list, x) => [...list, withRole(list, x)], []);
    s.teams.push({ name: clean, members, gates: [none(), none(), none(), none()] });
    s.unassigned = s.unassigned.filter((x) => !picked.includes(x.id));
    write(s);
    return OK;
  },

  async addMember(team, id) {
    await wait(); await who();
    const s = read(), t = s.teams.find((x) => x.name === team), next = s.unassigned.find((x) => x.id === id);
    if (!t) return fail('That team no longer exists. Reload the page.');
    if (!next) return fail('Pick who joins.');
    if (t.members.length >= TEAM_MAX) return fail('That team already has four members.');
    t.members = [...t.members, withRole(t.members, next)];
    s.unassigned = s.unassigned.filter((x) => x !== next);
    syncRoster(t);
    write(s);
    return OK;
  },

  async setRole(team, memberId, role) {
    await wait(); await who();
    const s = read(), t = s.teams.find((x) => x.name === team);
    if (!t?.members.some((m) => m.id === memberId) || !ROLES.includes(role)) return fail('Pick a role.');
    t.members = t.members.map((m) => (m.id === memberId ? { ...m, role } : m));
    syncRoster(t);
    write(s);
    return OK;
  },

  async waive(team, memberId, on) {
    await wait(); await who();
    setRules(team, (r) => { r.waived = [...r.waived.filter((x) => x !== memberId), ...(on ? [memberId] : [])]; });
    return OK;
  },

  async extend(team, week, date, reason) {
    await wait();
    const me = await who(), clean = reason.trim(), until = new Date(`${date}T23:59:00+06:00`);
    if (!clean) return fail('Record the reason.');
    if (Number.isNaN(+until) || +until <= Date.now() || +until <= new Date(unlockDates()[week - 1]).getTime() + DATES.gateDays * DAY) return fail('Pick a date after today and after the usual deadline.');
    setRules(team, (r) => { r.ext[week] = { until: until.toISOString(), reason: clean, by: me.name, at: new Date().toISOString() }; });
    return OK;
  },

  async disqualify(team, week, reason) {
    await wait();
    const me = await who(), clean = reason.trim(), t = read().teams.find((x) => x.name === team);
    if (!t) return fail('That team no longer exists. Reload the page.');
    const gate = t.linked ? readMockPortal().gates[week] : t.gates[week - 1];
    const ext = readMockPortal().rules?.[team]?.ext[week];
    const deadline = ext ? +new Date(ext.until) : +new Date(unlockDates()[week - 1]) + DATES.gateDays * DAY - 60_000;
    if ((gate && gate.status !== 'not-sent') || Date.now() < deadline + HOURS_48) return fail('Only a team with nothing sent, 48 hours past the deadline, can be disqualified.');
    if (!clean) return fail('Record the reason.');
    setRules(team, (r) => { r.out = { reason: clean, by: me.name, at: new Date().toISOString() }; });
    return OK;
  },

  async reinstate(team) {
    await wait(); await who();
    setRules(team, (r) => { delete r.out; });
    return OK;
  },

  async renameTeam(team, name) {
    await wait(); await who();
    const s = read(), t = s.teams.find((x) => x.name === team), clean = name.trim();
    if (!t) return fail('That team no longer exists. Reload the page.');
    if (!clean) return fail('Give the team a name.');
    if (s.teams.some((x) => x !== t && x.name.toLowerCase() === clean.toLowerCase())) return fail('A team with that name already exists.');
    setRules(team, () => {}, clean);
    t.name = clean;
    write(s);
    return OK;
  },

  async replaceMember(team, outId, inId) {
    await wait(); await who();
    const s = read(), t = s.teams.find((x) => x.name === team);
    const at = t ? t.members.findIndex((x) => x.id === outId) : -1;
    const next = s.unassigned.find((x) => x.id === inId);
    if (!t || at < 0 || !next) return fail('Pick who leaves and who joins.');
    s.unassigned = [...s.unassigned.filter((x) => x.id !== inId), t.members[at]];
    t.members = t.members.map((x, i) => (i === at ? withRole(t.members.filter((m) => m !== x), next) : x));
    syncRoster(t);
    setRules(team, (r) => { r.waived = r.waived.filter((x) => x !== outId); });
    write(s);
    return OK;
  },

  async disbandTeam(team) {
    await wait(); await who();
    const s = read(), t = s.teams.find((x) => x.name === team);
    if (!t) return fail('That team no longer exists. Reload the page.');
    s.teams = s.teams.filter((x) => x !== t);
    s.unassigned.push(...t.members);
    if (t.linked) writeMockPortal({ ...readMockPortal(), gates: {}, roster: undefined });
    setRules(team, (r) => Object.assign(r, noRules(), { out: undefined }));
    write(s);
    return OK;
  },
};

export const mentor: MentorClient = mock;