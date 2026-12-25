/* Every date on the site comes from data/dates.json. Change it there: text, buttons, the countdown and gate opening follow. */
import d from '../data/dates.json';

export const DATES = d;
const at = (iso: string) => +new Date(iso);
if (!(at(d.regOpen) < at(d.regClose) && at(d.regClose) < at(d.teams) && at(d.teams) < at(d.week1)))
  throw new Error('data/dates.json: the order must be regOpen, regClose, teams, week1.');

const parts = (iso: string, month: 'short' | 'long') => Object.fromEntries(
  new Intl.DateTimeFormat('en-US', { day: 'numeric', month, year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Dhaka' })
    .formatToParts(new Date(iso)).map((p) => [p.type, p.value]),
);
/** "19 Jan" */
export const shortDay = (iso: string) => { const p = parts(iso, 'short'); return `${p.day} ${p.month}`; };
/** "19 January" */
export const longDay = (iso: string) => { const p = parts(iso, 'long'); return `${p.day} ${p.month}`; };
const time = (iso: string) => { const p = parts(iso, 'short'); return `${p.hour}:${p.minute} ${p.dayPeriod}`; };
/** "19 to 23 January 2027", spelling out the month and year only where they differ */
const range = (from: string, to: string) => {
  const a = parts(from, 'long'), b = parts(to, 'long');
  const start = a.year !== b.year ? `${a.day} ${a.month} ${a.year}` : a.month !== b.month ? `${a.day} ${a.month}` : a.day;
  return `${start} to ${b.day} ${b.month} ${b.year}`;
};
/** "19–23 Jan" */
export const regWindow = () => {
  const a = parts(d.regOpen, 'short'), b = parts(d.regClose, 'short');
  return a.month === b.month ? `${a.day}–${b.day} ${b.month}` : `${a.day} ${a.month} – ${b.day} ${b.month}`;
};

/** fills {teamsDay} and {regRange} in the landing page copy */
export const withDates = (text: string) => text.replace('{teamsDay}', longDay(d.teams)).replace('{regRange}', range(d.regOpen, d.regClose));

const row = (what: string, iso: string) => (iso ? [shortDay(iso), what, time(iso), iso] : ['TBA', what, 'To be announced', '']);
/** the landing page calendar */
export const calendar = () => [
  row('Registration opens', d.regOpen), row('Registration closes', d.regClose), row('Teams announced', d.teams),
  row('Week 1 begins', d.week1), row('Demo Day', d.demoDay),
];