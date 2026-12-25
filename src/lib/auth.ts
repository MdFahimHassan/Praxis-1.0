import { DATES } from './dates';
/*
 * Auth seam for the account pages.
 *
 * The pages (/login, /register, /waiting) only talk to `auth` below. Today `auth` is a MOCK that keeps
 * everything in this browser (localStorage), so the whole flow can be clicked through without a backend.
 * To connect the real backend, write another object that satisfies `AuthClient` (see ACCOUNTS.md) and
 * change the last line of this file. No page needs to change.
 *
 * Rules the real client must follow:
 * - signInWithGoogle(returnTo) starts the Google flow and comes back to `returnTo` with a session.
 *   It never resolves in the page: the browser is leaving. Pages call getState() on load instead.
 * - getState() is the single source of truth for "who is this and where are they in the flow".
 * - submitRegistration() may reject one field (for example a duplicate university ID) by returning
 *   { ok: false, field, message }. The register page shows it under that field.
 */

import landing from '../data/landing.json';
export type Status = 'signed-out' | 'new' | 'pending' | 'declined' | 'not-listed' | 'approved';
export type RoleId = 'leaf' | 'root' | 'vine' | 'any';

export interface Profile { name: string; email: string }

export interface Registration {
  name: string;
  studentId: string;
  department: string;
  batch: string;
  github: string;
  role: RoleId;
  skill: 1 | 2 | 3 | 4;
}

export interface AuthState {
  /** signed-out: no session. new: signed in, no form yet. pending: form sent, waiting for an admin.
   *  not-listed: email is not on the approved member list. approved: can use the portal. */
  status: Status;
  profile: Profile | null;
  registration: Registration | null;
  /** set for mentors and admins only. The backend decides this, never the page. */
  staff?: Staff | null;
  /** the mentor's message, when status is declined */
  declineMessage?: string;
}

export type Staff = 'mentor' | 'admin';

export type SubmitResult = { ok: true } | { ok: false; field?: keyof Registration; message: string };

export interface AuthClient {
  readonly mode: 'mock' | 'live';
  getState(): Promise<AuthState>;
  signInWithGoogle(returnTo: string): Promise<void>;
  /** Links GitHub to the signed-in Google account and returns the username. GitHub is never a way to sign in.
   *  A live client may leave the page here; the form keeps a draft and should fill the username on return. */
  connectGithub(): Promise<string>;
  signOut(): Promise<void>;
  submitRegistration(r: Registration): Promise<SubmitResult>;
  /** Account page: GitHub can always change; name, department, batch, role and skill only until registration closes.
   *  Email and university ID never change here. The backend must enforce all of this. */
  updateRegistration(patch: Partial<Pick<Registration, 'name' | 'department' | 'batch' | 'role' | 'skill' | 'github'>>): Promise<SubmitResult>;
}

/** Where each status belongs. Approved goes to the dashboard once /dashboard exists. */
export function pathFor(status: Status, staff?: Staff | null): string {
  // mentors and admins start at their desk, whether or not they filled in the student form
  if (staff && status !== 'signed-out') return '/mentor';
  switch (status) {
    case 'signed-out': return '/login';
    case 'new': return '/register';
    case 'pending':
    case 'declined':
    case 'not-listed': return '/waiting';
    case 'approved': return '/dashboard';
  }
}

/* ------------------------------------------------------------------ mock */

const KEY = 'praxis.mock.v1';
interface Saved { signedIn: boolean; registration: Registration | null; approved?: boolean; declined?: string; staff?: Staff | null }
let memory: Saved = { signedIn: false, registration: null };

function read(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...memory, ...JSON.parse(raw) };
  } catch { /* storage blocked: fall back to memory */ }
  return memory;
}
function write(next: Saved) {
  memory = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
}
/** Mock only: lets the mock admin screens see and approve this browser's applicant. */
export const readMockAuth = read;
export const writeMockAuth = write;
/** Mock only: look at /mentor as a mentor or admin. Delete along with the mock. */
export function previewStaff(staff: Staff) { write({ ...read(), signedIn: true, staff }); }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Mock only */
export const MOCK_EMAIL = 'test.student@example.com';
const fakeProfile: Profile = { name: 'Test Student', email: MOCK_EMAIL };
const fakeReg: Registration = {
  name: 'Test Student', studentId: '00000001', department: 'CSE', batch: 'Spring 2025',
  github: 'octocat', role: 'any', skill: 2,
};

async function mockState(): Promise<AuthState> {
  await wait(120);
  // Dev server only. Preview any screen: /waiting?state=pending | not-listed | approved, /register?state=new
  const forced = new URLSearchParams(import.meta.env.DEV ? location.search : '').get('state') as Status | null;
  if (forced && ['new', 'pending', 'not-listed', 'approved'].includes(forced)) {
    // viewing ?state=approved once keeps you approved in this browser, so "Go to dashboard" and the portal pages work afterwards
    if (forced === 'approved' && !read().approved) write({ signedIn: true, registration: read().registration ?? fakeReg, approved: true });
    return { status: forced, profile: fakeProfile, registration: forced === 'new' ? null : { ...fakeReg, ...(read().registration ?? {}) } };
  }
  const s = read();
  if (!s.signedIn) return { status: 'signed-out', profile: null, registration: null };
  if (s.approved && s.registration) return { status: 'approved', profile: fakeProfile, registration: s.registration };
  if (s.declined && s.registration) return { status: 'declined', profile: fakeProfile, registration: s.registration, declineMessage: s.declined };
  return { status: s.registration ? 'pending' : 'new', profile: fakeProfile, registration: s.registration };
}

const mock: AuthClient = {
  mode: 'mock',

  async getState() {
    return { ...(await mockState()), staff: read().signedIn ? read().staff ?? null : null };
  },
  async signInWithGoogle(returnTo) {
    await wait(1500); // long enough for the login gate to finish opening before the page changes
    write({ ...read(), signedIn: true });
    location.assign(returnTo);
    return new Promise<void>(() => {}); // the page is leaving, like the real redirect
  },

  async connectGithub() {
    await wait(900);
    return 'test-student'; // sample name: nothing is sent to GitHub in preview mode
  },
  async signOut() {
    await wait(150);
    write({ signedIn: false, registration: null });
  },

  async submitRegistration(r) {
    await wait(900);
    write({ ...read(), registration: r });
    return { ok: true };
  },

  async updateRegistration(patch) {
    await wait(500);
    if (Date.now() > Date.parse(DATES.regClose) && Object.keys(patch).some((k) => k !== 'github')) return { ok: false, message: 'Registration has closed.' };
    write({ ...read(), registration: { ...fakeReg, ...(read().registration ?? {}), ...patch } });
    return { ok: true };
  },
};

/** Swap this line when the backend is ready: `export const auth: AuthClient = liveClient;` */
export const auth: AuthClient = mock;