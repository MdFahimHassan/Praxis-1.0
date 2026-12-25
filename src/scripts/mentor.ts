import { DATES } from '../lib/dates';
/* /mentor: review queue, stuck list and admin tools. Words live in src/data/mentor.json, data in src/lib/mentor.ts. */
import t from '../data/mentor.json';
import d from '../data/dashboard.json';
import { auth, pathFor, previewStaff, type Staff } from '../lib/auth';
import { mentor, FEEDBACK_MAX, type Entry, type ListName, type MentorData, type MentorTeam, type Result } from '../lib/mentor';
import { $, $$, fill, showView, showPreviewNote, signOutAndGo, groupButton } from './auth-ui';
import { HOURS_48, isLate, proofsFor, ROLES, splitTeams, TEAM_MAX, TEAM_MIN, waited } from '../lib/rules';
import type { Role } from '../lib/portal';

type Tab = keyof typeof t.tabs;
let db: MentorData;
let tab: Tab = 'submissions';
const openTeams = new Set<string>(); // team editors stay open across a repaint
const drafts = new Map<string, string>(); // unsent notes survive a repaint

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const day = (t: number) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Dhaka' }).format(t);
const dayNumber = (t: number) => Date.parse(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(t)) / 864e5;
const daysLeft = (closes: number, now: number) => {
  const n = dayNumber(closes) - dayNumber(now);
  return n === 0 ? 'Closes today.' : n === 1 ? '1 day left.' : `${n} days left.`;
};
const when = (iso: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Dhaka' }).format(new Date(iso));
const deadline = (team: MentorTeam, week: number) => {
  const ext = team.rules?.ext[week];
  return ext ? +new Date(ext.until) : +new Date(db.unlock[week - 1]) + DATES.gateDays * 864e5 - 6e4;
};
const pill = (text: string, bad = true) => `<span class="pill ${bad ? 's-needs-fixes' : 's-not-sent'}">${esc(text)}</span>`;
const members = (team: MentorTeam) => team.members.map((m) => m.name).join(', ');
const roleName = (r: string) => (d.roles as Record<string, { name: string }>)[r]?.name ?? 'Any role';
/** first gate not passed, or 0 when all four are */
const currentWeek = (team: MentorTeam) => team.gates.findIndex((g) => g.status !== 'passed') + 1;
const all = () => db.teams.flatMap((team) => team.gates.map((gate, i) => ({ team, gate, week: i + 1 })));
const queue = () => all()
  .filter((x) => x.gate.status === 'in-review').sort((a, b) => (a.gate.sentAt ?? '').localeCompare(b.gate.sentAt ?? ''));
const stuck = () => db.teams.map((team) => ({ team, week: currentWeek(team) }))
  .filter((x) => x.week && !x.team.rules?.out && ['not-sent', 'needs-fixes'].includes(x.team.gates[x.week - 1].status));

/** Show a value as a link only when it is a web address. */
const value = (v: string) => v.split('\n').map((line) => (/^https:\/\//i.test(line)
  ? `<a href="${esc(line)}" target="_blank" rel="noopener noreferrer">${esc(line.replace(/^https:\/\//i, ''))}<span class="vh"> (opens in a new tab)</span></a>`
  : `<span>${esc(line === 'true' ? 'Yes' : line)}</span>`)).join('');

const proofList = (week: number, values: Record<string, string>) => `<dl class="sum">${proofsFor(week, 'bot' in values).map((p) => `<div><dt>${esc(p.label)}</dt><dd>${value(values[p.id] ?? '')}</dd></div>`).join('')}</dl>`;
const noteBox = (id: string, key: string, label: string, hint: string, saved = '') => `<div class="field"><label class="lab" for="${id}">${esc(label)}</label><p class="hint" id="h-${id}">${esc(hint)}</p><textarea class="input" id="${id}" name="note" rows="3" maxlength="${FEEDBACK_MAX}" aria-describedby="h-${id}">${esc(drafts.get(key) ?? saved)}</textarea><p class="err" aria-live="polite"></p></div>`;

function submissionsView() {
  const R = t.review, waiting = queue();
  const reviewed = all().filter((x) => ['passed', 'needs-fixes'].includes(x.gate.status)).sort((a, b) => (b.gate.reviewedAt ?? '').localeCompare(a.gate.reviewedAt ?? ''));
  const head = ({ team, week }: { team: MentorTeam; week: number }) => `<h2>${esc(team.name)}</h2><p class="sub">${esc(d.weeks[week - 1].title)}. ${esc(members(team))}</p>`;
  const open = waiting.map((x, i) => {
    const key = `${x.team.name}|${x.week}`;
    return `<article class="card">
      <div class="chead"><div>${head(x)}</div>${x.gate.sentAt ? `<p class="sub">${esc(fill(R.sent, { date: when(x.gate.sentAt) }))}</p>` : ''}</div>
      <p>${pill(fill(R.waiting, { time: waited(x.gate.sentAt ?? '', Date.now()) }), Date.now() - +new Date(x.gate.sentAt ?? 0) > HOURS_48)} ${isLate(x.gate, deadline(x.team, x.week)) ? pill(R.late) : ''} ${x.team.rules?.out ? pill(R.out) : ''}</p>
      ${proofList(x.week, x.gate.values)}
      <form data-review="${esc(key)}" novalidate>
        ${noteBox(`n-${i}`, key, R.note, R.noteHint)}
        <div class="row"><button class="btn-quiet primary" type="submit" value="passed">${esc(R.approve)}</button><button class="btn-quiet" type="submit" value="needs-fixes">${esc(R.back)}</button></div>
      </form></article>`;
  }).join('');
  const done = reviewed.map((x, i) => {
    const key = `${x.team.name}|${x.week}`;
    return `<article class="card">
      <div class="chead"><div>${head(x)}</div><span class="pill ${x.gate.status === 'passed' ? 's-passed' : 's-needs-fixes'}">${esc(x.gate.status === 'passed' ? R.passed : R.sentBack)}</span></div>
      ${isLate(x.gate, deadline(x.team, x.week)) ? `<p>${pill(R.late)}</p>` : ''}
      ${x.gate.note ? `<p>${esc(x.gate.note)}</p><p class="sub">${esc(fill(R.by, { mentor: x.gate.reviewer ?? '' }))}</p>` : ''}
      <details><summary>${esc(R.details)}</summary>${proofList(x.week, x.gate.values)}
        <form data-feedback="${esc(key)}" novalidate>${noteBox(`f-${i}`, key, R.note, R.editHint, x.gate.note)}
          <div class="row"><button class="btn-quiet" type="submit">${esc(R.save)}</button></div></form></details></article>`;
  }).join('');
  return (open || `<div class="card"><p>${esc(R.empty)}</p></div>`) + done;
}

function stuckView() {
  const S = t.stuck, list = stuck(), now = Date.now();
  const out = db.teams.filter((x) => x.rules?.out);
  const rows = list.map(({ team, week }, i) => {
    const gate = team.gates[week - 1], closes = deadline(team, week), open = now >= +new Date(db.unlock[week - 1]);
    const late = open && now > closes, over = gate.status === 'not-sent' && now > closes + HOURS_48;
    const reason = over ? S.over : gate.status === 'needs-fixes' ? S.fixes : !open ? S.notOpen : late ? fill(S.overdue, { time: waited(new Date(closes).toISOString(), now) }) : S.notSent;
    const ext = team.rules?.ext[week];
    return `<li><div class="chead"><h2>${esc(team.name)}</h2>${pill(reason, late || gate.status === 'needs-fixes')}</div>
      <p class="sub">${esc(d.weeks[week - 1].title)}. ${esc(fill(S.closes, { date: day(closes) }))}${open && !late ? `. ${esc(daysLeft(closes, now))}` : ''}</p>
      <p class="sub">${esc(S.email)}: ${esc(members(team))}</p>
      ${gate.note ? `<p>${esc(fill(S.note, { note: gate.note }))}</p>` : ''}
      ${ext ? `<p class="sub">${esc(fill(S.extended, { mentor: ext.by, reason: ext.reason }))}</p>` : ''}
      ${open ? `<details><summary>${esc(S.extend)}</summary><form data-extend="${esc(team.name)}" data-week="${week}" novalidate>
        ${field(`ex-d-${i}`, S.until, `<input class="input" type="date" id="ex-d-${i}" name="date">`)}
        ${field(`ex-r-${i}`, S.reason, `<textarea class="input" id="ex-r-${i}" name="reason" rows="2" maxlength="280"></textarea>`)}
        <div class="row"><button class="btn-quiet" type="submit">${esc(S.saveExtend)}</button></div></form></details>` : ''}
      ${over ? `<details><summary>${esc(S.disqualify)}</summary><form data-disqualify="${esc(team.name)}" data-week="${week}" novalidate>
        ${field(`dq-${i}`, S.reason, `<textarea class="input" id="dq-${i}" name="reason" rows="2" maxlength="280"></textarea>`)}
        <div class="row"><button class="btn-quiet" type="submit">${esc(S.disqualify)}</button></div></form></details>` : ''}</li>`;
  }).join('');
  return `<div class="card">${list.length ? `<ul class="rows">${rows}</ul>` : `<p>${esc(S.empty)}</p>`}</div>
    ${out.length ? `<section class="card"><h2>${esc(S.outTitle)}</h2><ul class="rows">${out.map((x) => `<li><p><b>${esc(x.name)}</b></p><p class="sub">${esc(fill(S.extended, { mentor: x.rules!.out!.by, reason: x.rules!.out!.reason }))}</p><div class="row"><button class="textbtn" type="button" data-reinstate="${esc(x.name)}">${esc(S.reinstate)}<span class="vh"> ${esc(x.name)}</span></button></div></li>`).join('')}</ul></section>` : ''}`;
}

const options = (list: [string, string][], first = '') => (first ? `<option value="">${esc(first)}</option>` : '') + list.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
const field = (id: string, label: string, control: string) => `<div class="field"><label class="lab" for="${id}">${esc(label)}</label>${control}</div>`;

/** what a mentor needs to check someone against the member list */
function contact(p: MentorData['applicants'][number]) {
  const A = t.admin;
  const rows: [string, string | undefined][] = [[A.email, p.email], [A.studentId, p.studentId], [A.dept, [p.department, p.batch].filter(Boolean).join(', ')], [A.github, p.github]];
  if (db.members.length) rows.push([A.listCheck, db.members.some((m) => m.email === p.email?.toLowerCase()) ? A.listed : A.unlisted]);
  return `<dl class="sum">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd><span>${esc(v || A.missing)}</span></dd></div>`).join('')}</dl>`;
}

function registrationsView() {
  const A = t.admin;
  const waiting = db.applicants.filter((p) => !p.declined), declined = db.applicants.filter((p) => p.declined);
  const who = (p: MentorData['applicants'][number]) => `<p><b>${esc(p.name)}</b> <span class="sub">${esc(roleName(p.role))}</span></p>`;
  return `<section class="card"><h2>${esc(A.registrations)}</h2>
      ${waiting.length ? `<ul class="rows">${waiting.map((p, i) => `<li>${who(p)}${contact(p)}
        <div class="row"><button class="btn-quiet primary" type="button" data-approve="${esc(p.id)}">${esc(A.approve)}<span class="vh"> ${esc(p.name)}</span></button></div>
        <details><summary>${esc(A.decline)}<span class="vh"> ${esc(p.name)}</span></summary><form data-decline-form="${esc(p.id)}" novalidate>
          ${field(`dc-${i}`, A.message, `<textarea class="input" id="dc-${i}" name="message" rows="3" maxlength="${FEEDBACK_MAX}"></textarea>`)}
          <div class="row"><button class="btn-quiet" type="submit">${esc(A.decline)}</button></div></form></details></li>`).join('')}</ul>` : `<p class="sub">${esc(A.noRegistrations)}</p>`}
    </section>
    ${declined.length ? `<section class="card"><h2>${esc(A.declinedTitle)}</h2><ul class="rows">${declined.map((p) => `<li>${who(p)}<p>${esc(p.declined!)}</p><div class="row"><button class="textbtn" type="button" data-undo="${esc(p.id)}">${esc(A.undo)}<span class="vh"> ${esc(p.name)}</span></button></div></li>`).join('')}</ul></section>` : ''}`;
}

/** the member list and the mentor list share one screen layout */
function listView(list: ListName) {
  const A = t.admin, C = t.lists[list];
  const form = (e: Partial<Entry>, key: string) => `<form data-entry="${list}" data-id="${esc(e.id ?? '')}" novalidate>
    ${field(`${key}-n`, A.name, `<input class="input" id="${key}-n" name="name" maxlength="60" autocomplete="off" value="${esc(e.name ?? '')}">`)}
    ${field(`${key}-e`, A.email, `<input class="input" id="${key}-e" name="email" type="email" autocomplete="off" value="${esc(e.email ?? '')}">`)}
    ${list === 'members' ? field(`${key}-s`, A.studentId, `<input class="input" id="${key}-s" name="studentId" maxlength="16" autocomplete="off" value="${esc(e.studentId ?? '')}">`) : ''}
    <div class="row"><button class="btn-quiet primary" type="submit">${esc(e.id ? A.save : C.add)}</button></div></form>`;
  return `<section class="card"><h2>${esc(C.add)}</h2>${form({}, 'new')}</section>
    <section class="card"><h2>${esc(C.title)} (${db[list].length})</h2>
    ${db[list].length ? `<ul class="rows">${db[list].map((e) => `<li><details><summary><b>${esc(e.name)}</b> <span class="sub">${esc(e.email)}</span></summary>${form(e, e.id)}
      ${list === 'mentors' && e.email === db.me.email ? '' : `<div class="row"><button class="textbtn" type="button" data-remove="${esc(e.id)}" data-list="${list}" data-name="${esc(e.name)}">${esc(A.remove)}<span class="vh"> ${esc(e.name)}</span></button></div>`}</details></li>`).join('')}</ul>` : `<p class="sub">${esc(C.empty)}</p>`}</section>`;
}

/** what the unassigned people make, in words */
function splitHint(n: number) {
  const A = t.admin, { threes, fours, over } = splitTeams(n);
  if (!n) return '';
  const made = [threes && fill(A.threes, { n: threes }), fours && fill(A.fours, { n: fours })].filter(Boolean).join(A.and);
  const rest = over ? fill(made ? A.restToo : A.rest, { n: over }) : '';
  return `<p class="sub">${esc([made && fill(A.split, { n, made }), rest].filter(Boolean).join(' '))}</p>`;
}
const uncovered = (team: MentorTeam) => ROLES.filter((r) => !team.members.some((m) => m.role === r));

function teamsView() {
  const A = t.admin;
  const people = db.unassigned.map((p): [string, string] => [p.id, `${p.name} (${roleName(p.role)})`]);
  const current = db.teams.map((team, i) => `<details data-team-edit="${esc(team.name)}"${openTeams.has(team.name) ? ' open' : ''}>
    <summary><b>${esc(team.name)}</b> <span class="sub">${esc(fill(A.size, { n: team.members.length }))}</span> ${team.rules?.out ? pill(t.review.out) : ''}</summary>
    ${uncovered(team).map((r) => `<p class="alert">${esc(fill(A.noRole, { role: roleName(r) }))}</p>`).join('')}
    <ul class="rows">${team.members.map((m) => `<li><b>${esc(m.name)}</b> <span class="sub">${esc([roleName(m.role), m.email, m.studentId].filter(Boolean).join(' · '))}</span>
      <form data-role-form="${esc(team.name)}" data-member="${esc(m.id)}" novalidate>
        ${field(`rl-${i}-${esc(m.id)}`, fill(A.roleOf, { name: m.name }), `<select class="input" id="rl-${i}-${esc(m.id)}" name="role">${ROLES.map((r) => `<option value="${r}"${m.role === r ? ' selected' : ''}>${esc(roleName(r))}</option>`).join('')}</select>`)}
        <div class="row"><button class="btn-quiet" type="submit">${esc(A.setRole)}<span class="vh"> ${esc(m.name)}</span></button></div></form>
      <div class="row"><button class="textbtn" type="button" data-waive="${esc(m.id)}" data-team="${esc(team.name)}" data-on="${team.rules?.waived.includes(m.id) ? '' : '1'}">${esc(team.rules?.waived.includes(m.id) ? A.unwaive : A.waive)}<span class="vh"> ${esc(m.name)}</span></button></div></li>`).join('')}</ul>
    <form data-edit-form="${esc(team.name)}" novalidate>
      ${field(`ed-name-${i}`, A.teamName, `<input class="input" id="ed-name-${i}" name="name" maxlength="40" autocomplete="off" value="${esc(team.name)}">`)}
      <div class="row"><button class="btn-quiet primary" type="submit">${esc(A.save)}</button></div></form>
    ${people.length && team.members.length < TEAM_MAX ? `<form data-add-form="${esc(team.name)}" novalidate>
      ${field(`ad-${i}`, A.fourth, `<select class="input" id="ad-${i}" name="id">${options(people, A.pick)}</select>`)}
      <div class="row"><button class="btn-quiet" type="submit">${esc(A.addMember)}</button></div></form>` : ''}
    ${people.length ? `<form data-swap-form="${esc(team.name)}" novalidate>
      ${field(`sw-out-${i}`, A.leaves, `<select class="input" id="sw-out-${i}" name="out">${options(team.members.map((m) => [m.id, m.name]), A.pick)}</select>`)}
      ${field(`sw-in-${i}`, A.joins, `<select class="input" id="sw-in-${i}" name="in">${options(people, A.pick)}</select>`)}
      <div class="row"><button class="btn-quiet" type="submit">${esc(A.replace)}</button></div></form>` : `<p class="sub">${esc(A.noSpare)}</p>`}
    <div class="row"><button class="textbtn" type="button" data-disband="${esc(team.name)}">${esc(A.disband)}<span class="vh"> ${esc(team.name)}</span></button></div>
  </details>`).join('');
  return `<section class="card"><h2>${esc(A.teams)}</h2>
      ${splitHint(people.length)}
      ${people.length < TEAM_MIN ? `<p class="sub">${esc(A.need)}</p>` : `<form data-team-form novalidate>
        ${field('tm-name', A.teamName, '<input class="input" id="tm-name" name="name" maxlength="40" autocomplete="off">')}
        ${[1, 2, 3, 4].slice(0, Math.min(people.length, TEAM_MAX)).map((n) => field(`tm-${n}`, fill(n > TEAM_MIN ? A.memberOptional : A.member, { n }), `<select class="input" id="tm-${n}" name="m${n}">${options(people, n > TEAM_MIN ? A.nobody : A.pick)}</select>`)).join('')}
        <div class="row"><button class="btn-quiet primary" type="submit">${esc(A.create)}</button></div></form>`}
    </section>
    <section class="card"><h2>${esc(A.current)}</h2>${current || `<p class="sub">${esc(A.noTeams)}</p>`}</section>`;
}

function paint() {
  const tabs = Object.keys(t.tabs) as Tab[];
  const counts: Partial<Record<Tab, number>> = { submissions: queue().length, notSent: stuck().length, registrations: db.applicants.filter((p) => !p.declined).length };
  $('[data-who]')!.textContent = fill(t.hello, { name: db.me.name });
  $('[data-group]')!.innerHTML = groupButton(db.groupLink);
  $('[data-tabs]')!.innerHTML = tabs.map((id) => `<button type="button" role="tab" id="tab-${id}" data-tab="${id}" aria-controls="desk-panel" aria-selected="${id === tab}" tabindex="${id === tab ? 0 : -1}">${esc(t.tabs[id])}${counts[id] !== undefined ? ` (${counts[id]})` : ''}</button>`).join('');
  const panel = $('[data-panel]')!;
  panel.setAttribute('aria-labelledby', `tab-${tab}`);
  const views: Record<Tab, () => string> = { submissions: submissionsView, notSent: stuckView, registrations: registrationsView, members: () => listView('members'), mentors: () => listView('mentors'), teams: teamsView };
  panel.innerHTML = views[tab]();
}

const message = (ok: string, bad: string) => {
  const done = $('[data-done]')!, fail = $('[data-fail]')!;
  done.textContent = ok; done.hidden = !ok; fail.textContent = bad; fail.hidden = !bad;
  const shown = ok ? done : bad ? fail : null;
  if (shown) { shown.tabIndex = -1; shown.focus(); }
};

let busy = false;
/** Run one change, reload, and say what happened. */
async function act(run: () => Promise<Result>, ok: string) {
  if (busy) return false;
  busy = true;
  try {
    const r = await run();
    if (r.ok === false) { message('', r.message); return false; }
    db = await mentor.load(); paint(); message(ok, '');
    return true;
  } catch { message('', t.error.action); return false; } finally { busy = false; }
}

function select(next: Tab) { tab = next; message('', ''); paint(); $(`#tab-${next}`)?.focus(); }

document.addEventListener('toggle', (e) => {
  const el = e.target as HTMLDetailsElement, name = el.dataset?.teamEdit;
  if (name) el.open ? openTeams.add(name) : openTeams.delete(name);
}, true);
document.addEventListener('input', (e) => {
  const el = e.target as HTMLTextAreaElement, key = el.closest<HTMLElement>('[data-review], [data-feedback]');
  const id = key?.dataset.review ?? key?.dataset.feedback;
  if (id) drafts.set(id, el.value);
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target as HTMLFormElement, data = new FormData(form);
  const get = (k: string) => String(data.get(k) ?? '');
  if (form.dataset.review) {
    const [team, week] = form.dataset.review.split('|');
    const verdict = (e.submitter as HTMLButtonElement).value as 'passed' | 'needs-fixes';
    const note = get('note');
    if (verdict === 'needs-fixes' && !note.trim()) {
      $('.err', form)!.textContent = t.review.needNote; const box = $<HTMLTextAreaElement>('textarea', form)!; box.setAttribute('aria-invalid', 'true'); box.focus(); return;
    }
    const key = form.dataset.review;
    if (await act(() => mentor.review(team, Number(week), verdict, note), fill(verdict === 'passed' ? t.review.approved : t.review.returned, { team, week }))) drafts.delete(key);
  }
  if (form.dataset.editForm) {
    const old = form.dataset.editForm, next = get('name').trim();
    openTeams.add(next); // keep it open under its new name
    act(() => mentor.renameTeam(old, next), t.admin.saved);
  }
  if (form.dataset.swapForm) act(() => mentor.replaceMember(form.dataset.swapForm!, get('out'), get('in')), t.admin.replaced);
  if (form.matches('[data-team-form]')) act(() => mentor.createTeam(get('name'), [get('m1'), get('m2'), get('m3'), get('m4')]), t.admin.created);
  if (form.dataset.addForm) act(() => mentor.addMember(form.dataset.addForm!, get('id')), t.admin.added);
  if (form.dataset.roleForm) act(() => mentor.setRole(form.dataset.roleForm!, form.dataset.member!, get('role') as Role), t.admin.saved);
  if (form.dataset.feedback) {
    const key = form.dataset.feedback, [team, week] = key.split('|');
    if (await act(() => mentor.setFeedback(team, Number(week), get('note')), t.review.saved)) drafts.delete(key);
  }
  if (form.dataset.extend) act(() => mentor.extend(form.dataset.extend!, Number(form.dataset.week), get('date'), get('reason')), t.stuck.extendSaved);
  if (form.dataset.disqualify) act(() => mentor.disqualify(form.dataset.disqualify!, Number(form.dataset.week), get('reason')), t.stuck.disqualified);
  if (form.dataset.declineForm) act(() => mentor.decline(form.dataset.declineForm!, get('message')), t.admin.declined);
  if (form.dataset.entry) act(() => mentor.saveEntry(form.dataset.entry as ListName, { id: form.dataset.id || undefined, name: get('name'), email: get('email'), studentId: get('studentId') }), t.admin.entrySaved);
});
document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('button');
  if (!el) return;
  const s = el.dataset;
  if (s.tab) select(s.tab as Tab);
  if (s.approve) act(() => mentor.approve(s.approve!), t.admin.approved);
  if (s.reinstate) act(() => mentor.reinstate(s.reinstate!), t.stuck.reinstated);
  if (s.waive) act(() => mentor.waive(s.team!, s.waive!, !!s.on), t.admin.saved);
  if (s.undo) act(() => mentor.undoDecline(s.undo!), t.admin.undone);
  if (s.remove && confirm(fill(t.admin.confirmRemove, { name: s.name! }))) act(() => mentor.removeEntry(s.list as ListName, s.remove!), t.admin.removed);
  if (s.disband && confirm(fill(t.admin.confirmDisband, { team: s.disband }))) act(() => mentor.disbandTeam(s.disband!), t.admin.disbanded);
  if (import.meta.env.DEV && s.as) { previewStaff(s.as as Staff); location.reload(); }
});
document.addEventListener('keydown', (e) => {
  if (!(e.target as HTMLElement).closest?.('[data-tabs]') || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  const ids = $$('[data-tab]').map((x) => x.dataset.tab as Tab);
  e.preventDefault();
  select(ids[(ids.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length]);
});

async function boot() {
  showView('loading');
  try {
    const s = await auth.getState();
    // nothing is loaded or drawn for students
    if (s.status === 'signed-out') return location.replace('/login');
    if (!s.staff) {
      $<HTMLAnchorElement>('[data-home]')!.href = pathFor(s.status);
      const tools = $('[data-preview-staff]'); // only in the dev build
      if (tools) tools.hidden = auth.mode !== 'mock';
      return showView('blocked');
    }
    db = await mentor.load();
  } catch { return showView('error'); }
  paint();
  showView('ready');
  showPreviewNote(t.preview);
}
$('[data-retry]')?.addEventListener('click', boot);
$('[data-signout]')?.addEventListener('click', () => signOutAndGo('/login'));
boot();