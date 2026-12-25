/* Team and gate rules shared by the dashboard and the mentor page. A live backend must enforce these itself. */
import d from '../data/dashboard.json';

/** a team is 3 or 4 people, never 2 */
export const TEAM_MIN = 3;
export const TEAM_MAX = 4;
export const ROLES = ['leaf', 'root', 'vine'] as const;
/** how `n` unassigned people split: one left over makes one team of 4, two left over make two */
export const splitTeams = (n: number) => {
  const teams = Math.floor(n / TEAM_MIN), over = n % TEAM_MIN;
  // too few new teams to absorb the leftovers: they join existing teams of 3
  return over > teams ? { threes: teams, fours: 0, over } : { threes: teams - over, fours: over, over: 0 };
};

export type Proof = { id: string; label: string; hint: string; type: 'url' | 'prs' | 'text' | 'number' | 'check'; count?: number; max?: number };
/** a gate's proof fields. Bot teams send a bot link and /health URL wherever others send a frontend URL. */
export const proofsFor = (week: number, bot: boolean): Proof[] => {
  const base = (d.gate.proofs as Record<string, Proof[]>)[week];
  if (!bot) return base;
  const extra = d.gate.botProofs as Record<'bot' | 'health', Proof>;
  const hasHealth = base.some((p) => p.id === 'health');
  return base.flatMap((p) => (p.id !== 'live' ? [p] : hasHealth ? [extra.bot] : [extra.bot, extra.health]));
};
export const HOURS_48 = 48 * 36e5;

export interface Note { reason: string; by: string; at: string }
/** what mentors have decided about one team */
export interface TeamRules {
  /** member ids whose core tasks no longer block sending (someone who left) */
  waived: string[];
  /** week number -> new deadline, with the reason */
  ext: Record<number, Note & { until: string }>;
  out?: Note;
}
export const noRules = (): TeamRules => ({ waived: [], ext: {} });
/** late is worked out from the first send, so an extension lifts it and a resend does not add it */
export const isLate = (g: { firstSentAt?: string; sentAt?: string }, deadline: string | number) => {
  const first = g.firstSentAt ?? g.sentAt;
  return !!first && +new Date(first) > +new Date(deadline);
};
export const waited = (since: string, now: number) => {
  const h = Math.max(0, Math.floor((now - +new Date(since)) / 36e5));
  return h < 1 ? 'under an hour' : h === 1 ? '1 hour' : `${h} hours`;
};