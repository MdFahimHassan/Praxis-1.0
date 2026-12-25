/* /mentor: review queue, stuck list and admin tools. Words live in src/data/mentor.json, data in src/lib/mentor.ts. */
import t from '../data/mentor.json';
import d from '../data/dashboard.json';
import { auth, previewStaff, type Staff } from '../lib/auth';
import { mentor, type MentorData, type MentorTeam, type Result } from '../lib/mentor';
import { $, $$, fill, showView, showPreviewNote } from './auth-ui';

type Tab = keyof typeof t.tabs;
let db: MentorData;
let tab: Tab = 'review';
const openTeams = new Set<string>(); // team editors stay open across a repaint
const drafts = new Map<string, string>(); // unsent notes survive a repaint

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const when = (iso: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Dhaka' }).format(new Date(iso));
/* <input type="datetime-local"> shows Dhaka time (UTC+6, no daylight saving) */
const toLocal = (iso: string) => new Date(+new Date(iso) + 6 * 36e5).toISOString().slice(0, 16);
const fromLocal = (v: string) => (v ? `${v}:00+06:00` : '');
const members = (team: MentorTeam) => team.members.map((m) => m.name).join(', ');
const roleName = (r: string) => (d.roles as Record<string, { name: string }>)[r]?.name ?? 'Any role';
const proofs = d.gate.proofs as Record<string, { id: string; label: string }[]>;
/** first gate not passed, or 0 when all four are */
const currentWeek = (team: MentorTeam) => (team.forced.filter((n) => team.gates[n - 1].status !== 'passed').pop() ?? team.gates.findIndex((g) => g.status !== 'passed') + 1);
const queue = () => db.teams.flatMap((team) => team.gates.map((gate, i) => ({ team, gate, week: i + 1 })))
  .filter((x) => x.gate.status === 'in-review').sort((a, b) => (a.gate.sentAt ?? '').localeCompare(b.gate.sentAt ?? ''));
const stuck = () => db.teams.map((team) => ({ team, week: currentWeek(team) }))
  .filter((x) => x.week && ['not-sent', 'needs-fixes'].includes(x.team.gates[x.week - 1].status));

/** Show a value as a link only when it is a web address. */
const value = (v: string) => v.split('\n').map((line) => (/^https:\/\//i.test(line)
  ? `<a href="${esc(line)}" target="_blank" rel="noopener noreferrer">${esc(line.replace(/^https:\/\//i, ''))}<span class="vh"> (opens in a new tab)</span></a>`
  : `<span>${esc(line === 'true' ? 'Yes' : line)}</span>`)).join('');

function reviewView() {
  const R = t.review, list = queue();
  if (!list.length) return `<div class="card"><p>${esc(R.empty)}</p></div>`;
  return list.map(({ team, gate, week }, i) => {
    const key = `${team.name}|${week}`;
    return `<article class="card" aria-labelledby="q-${i}">
      <div class="chead"><div><h2 id="q-${i}">${esc(team.name)}</h2><p class="sub">${esc(d.weeks[week - 1].title)}. ${esc(members(team))}</p></div>${gate.sentAt ? `<p class="sub">${esc(fill(R.sent, { date: when(gate.sentAt) }))}</p>` : ''}</div>
      <dl class="sum">${proofs[week].map((p) => `<div><dt>${esc(p.label)}</dt><dd>${value(gate.values[p.id] ?? '')}</dd></div>`).join('')}</dl>
      <form data-review="${esc(key)}" novalidate>
        <div class="field"><label class="lab" for="n-${i}">${esc(R.note)}</label><p class="hint" id="h-${i}">${esc(R.noteHint)}</p><textarea class="input" id="n-${i}" name="note" rows="3" maxlength="600" aria-describedby="h-${i}">${esc(drafts.get(key) ?? '')}</textarea><p class="err" aria-live="polite"></p></div>
        <div class="row"><button class="btn-quiet primary" type="submit" value="passed">${esc(R.approve)}</button><button class="btn-quiet" type="submit" value="needs-fixes">${esc(R.back)}</button></div>
      </form></article>`;
  }).join('');
}

function stuckView() {
  const S = t.stuck, list = stuck();
  if (!list.length) return `<div class="card"><p>${esc(S.empty)}</p></div>`;
  return `<div class="card"><ul class="rows">${list.map(({ team, week }) => {
    const gate = team.gates[week - 1];
    const opens = +new Date(db.unlock[week - 1]), closes = opens + d.weekLengthDays * 864e5 - 6e4, now = Date.now();
    const open = now >= opens || team.forced.includes(week);
    const reason = gate.status === 'needs-fixes' ? S.fixes : !open ? S.notOpen : now > closes ? S.overdue : closes - now < 2 * 864e5 ? S.soon : S.notSent;
    const urgent = gate.status === 'needs-fixes' || (open && closes - now < 2 * 864e5);
    return `<li><div class="chead"><h2>${esc(team.name)}</h2><span class="pill ${urgent ? 's-needs-fixes' : 's-not-sent'}">${esc(reason)}</span></div>
      <p class="sub">${esc(d.weeks[week - 1].title)}. ${esc(fill(S.closes, { date: when(new Date(closes).toISOString()) }))}</p>
      <p class="sub">${esc(S.email)}: ${esc(members(team))}</p>
      ${gate.note ? `<p>${esc(fill(S.note, { note: gate.note }))}</p>` : ''}</li>`;
  }).join('')}</ul></div>`;
}

const options = (list: [string, string][], first = '') => (first ? `<option value="">${esc(first)}</option>` : '') + list.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
const field = (id: string, label: string, control: string) => `<div class="field"><label class="lab" for="${id}">${esc(label)}</label>${control}</div>`;

/** what an admin needs to check someone against the member list */
function contact(p: MentorData['applicants'][number]) {
  const A = t.admin;
  const rows: [string, string | undefined][] = [[A.email, p.email], [A.studentId, p.studentId], [A.dept, [p.department, p.batch].filter(Boolean).join(', ')], [A.github, p.github]];
  return `<dl class="sum">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd><span>${esc(v || A.missing)}</span></dd></div>`).join('')}</dl>`;
}

function teamsView(people: [string, string][]) {
  const A = t.admin;
  if (!db.teams.length) return `<p class="sub">${esc(A.noTeams)}</p>`;
  return db.teams.map((team, i) => `<details data-team-edit="${esc(team.name)}"${openTeams.has(team.name) ? ' open' : ''}>
    <summary><b>${esc(team.name)}</b> <span class="sub">${esc(team.mentor)}</span></summary>
    <ul class="rows">${team.members.map((m) => `<li><b>${esc(m.name)}</b> <span class="sub">${esc([roleName(m.role), m.email, m.studentId].filter(Boolean).join(' · '))}</span></li>`).join('')}</ul>
    <form data-edit-form="${esc(team.name)}" novalidate>
      ${field(`ed-name-${i}`, A.teamName, `<input class="input" id="ed-name-${i}" name="name" maxlength="40" autocomplete="off" value="${esc(team.name)}">`)}
      ${field(`ed-mentor-${i}`, A.mentor, `<select class="input" id="ed-mentor-${i}" name="mentor">${db.mentors.map((m) => `<option${m === team.mentor ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select>`)}
      <div class="row"><button class="btn-quiet primary" type="submit">${esc(A.save)}</button></div></form>
    ${people.length ? `<form data-swap-form="${esc(team.name)}" novalidate>
      ${field(`sw-out-${i}`, A.leaves, `<select class="input" id="sw-out-${i}" name="out">${options(team.members.map((m) => [m.id, m.name]), A.pick)}</select>`)}
      ${field(`sw-in-${i}`, A.joins, `<select class="input" id="sw-in-${i}" name="in">${options(people, A.pick)}</select>`)}
      <div class="row"><button class="btn-quiet" type="submit">${esc(A.replace)}</button></div></form>` : `<p class="sub">${esc(A.noSpare)}</p>`}
    <div class="row"><button class="textbtn" type="button" data-disband="${esc(team.name)}">${esc(A.disband)}<span class="vh"> ${esc(team.name)}</span></button></div>
  </details>`).join('');
}

function adminView() {
  const A = t.admin;
  const people = db.unassigned.map((p): [string, string] => [p.id, `${p.name} (${roleName(p.role)})`]);
  const opened = db.teams.flatMap((team) => team.forced.map((week) => ({ team: team.name, week })));
  return `<section class="card" aria-labelledby="a-reg"><h2 id="a-reg">${esc(A.registrations)}</h2>
      ${db.applicants.length ? `<ul class="rows">${db.applicants.map((p) => `<li><p><b>${esc(p.name)}</b> <span class="sub">${esc(roleName(p.role))}</span></p>${contact(p)}<span class="row"><button class="btn-quiet primary" type="button" data-approve="${esc(p.id)}">${esc(A.approve)}<span class="vh"> ${esc(p.name)}</span></button><button class="btn-quiet" type="button" data-decline="${esc(p.id)}">${esc(A.decline)}<span class="vh"> ${esc(p.name)}</span></button></span></li>`).join('')}</ul>` : `<p class="sub">${esc(A.noRegistrations)}</p>`}
    </section>
    <section class="card" aria-labelledby="a-team"><h2 id="a-team">${esc(A.teams)}</h2>
      ${people.length < 3 ? `<p class="sub">${esc(A.need)}</p>` : `<form data-team-form novalidate>
        ${field('tm-name', A.teamName, '<input class="input" id="tm-name" name="name" maxlength="40" autocomplete="off">')}
        ${field('tm-mentor', A.mentor, `<select class="input" id="tm-mentor" name="mentor">${options(db.mentors.map((m) => [m, m]))}</select>`)}
        ${[1, 2, 3].map((n) => field(`tm-${n}`, fill(A.member, { n }), `<select class="input" id="tm-${n}" name="m${n}">${options(people, A.pick)}</select>`)).join('')}
        <div class="row"><button class="btn-quiet primary" type="submit">${esc(A.create)}</button></div></form>`}
    </section>
    <section class="card" aria-labelledby="a-edit"><h2 id="a-edit">${esc(A.current)}</h2>${teamsView(people)}</section>
    <section class="card" aria-labelledby="a-date"><h2 id="a-date">${esc(A.dates)}</h2><p class="sub">${esc(A.datesHint)}</p>
      <form data-dates-form novalidate>${db.unlock.map((iso, i) => field(`dt-${i}`, fill(A.week, { n: i + 1 }), `<input class="input" id="dt-${i}" name="d${i}" type="datetime-local" value="${toLocal(iso)}">`)).join('')}
        <div class="row"><button class="btn-quiet primary" type="submit">${esc(A.saveDates)}</button></div></form>
    </section>
    <section class="card" aria-labelledby="a-open"><h2 id="a-open">${esc(A.manual)}</h2><p class="sub">${esc(A.manualHint)}</p>
      <form data-open-form novalidate>
        ${field('op-team', A.team, `<select class="input" id="op-team" name="team">${options(db.teams.map((x) => [x.name, x.name]))}</select>`)}
        ${field('op-week', A.weekPick, `<select class="input" id="op-week" name="week">${options(d.weeks.map((w) => [String(w.n), w.title]))}</select>`)}
        <div class="row"><button class="btn-quiet primary" type="submit">${esc(A.open)}</button></div></form>
      ${opened.length ? `<ul class="rows">${opened.map((o) => `<li class="chead"><span>${esc(fill(A.openList, o))}</span><button class="textbtn" type="button" data-close-week="${o.week}" data-team="${esc(o.team)}">${esc(A.close)}</button></li>`).join('')}</ul>` : ''}
    </section>`;
}

function paint() {
  const tabs: Tab[] = db.me.staff === 'admin' ? ['review', 'stuck', 'admin'] : ['review', 'stuck'];
  if (!tabs.includes(tab)) tab = 'review';
  const counts: Partial<Record<Tab, number>> = { review: queue().length, stuck: stuck().length };
  $('[data-who]')!.textContent = fill(t.hello, { name: db.me.name, staff: db.me.staff });
  $('[data-tabs]')!.innerHTML = tabs.map((id) => `<button type="button" role="tab" id="tab-${id}" data-tab="${id}" aria-controls="desk-panel" aria-selected="${id === tab}" tabindex="${id === tab ? 0 : -1}">${esc(t.tabs[id])}${counts[id] !== undefined ? ` (${counts[id]})` : ''}</button>`).join('');
  const panel = $('[data-panel]')!;
  panel.setAttribute('aria-labelledby', `tab-${tab}`);
  panel.innerHTML = tab === 'review' ? reviewView() : tab === 'stuck' ? stuckView() : adminView();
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
  const el = e.target as HTMLTextAreaElement, key = el.closest<HTMLElement>('[data-review]')?.dataset.review;
  if (key) drafts.set(key, el.value);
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
    act(() => mentor.updateTeam(old, next, get('mentor')), t.admin.saved);
  }
  if (form.dataset.swapForm) act(() => mentor.replaceMember(form.dataset.swapForm!, get('out'), get('in')), t.admin.replaced);
  if (form.matches('[data-team-form]')) act(() => mentor.createTeam(get('name'), get('mentor'), [get('m1'), get('m2'), get('m3')]), t.admin.created);
  if (form.matches('[data-dates-form]')) act(() => mentor.setUnlock([0, 1, 2, 3].map((i) => fromLocal(get(`d${i}`)))), t.admin.savedDates);
  if (form.matches('[data-open-form]')) act(() => mentor.setWeekOpen(get('team'), Number(get('week')), true), t.admin.opened);
});
document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('button');
  if (!el) return;
  const s = el.dataset;
  if (s.tab) select(s.tab as Tab);
  if (s.approve) act(() => mentor.approve(s.approve!, true), t.admin.approved);
  if (s.decline) act(() => mentor.approve(s.decline!, false), t.admin.declined);
  if (s.disband && confirm(fill(t.admin.confirmDisband, { team: s.disband }))) act(() => mentor.disbandTeam(s.disband!), t.admin.disbanded);
  if (s.closeWeek) act(() => mentor.setWeekOpen(s.team!, Number(s.closeWeek), false), t.admin.closed);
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
    if (!s.staff) {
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
boot();