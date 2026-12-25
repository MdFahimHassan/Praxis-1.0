/* /dashboard: loads everything from `portal`, paints six cards, handles ticks and the gate form.
   All words live in src/data/dashboard.json. All data comes from src/lib/portal.ts (mock until the backend is connected). */
import d from '../data/dashboard.json';
import content from '../data/tasks.json';
import { auth, pathFor } from '../lib/auth';
import { portal, type Dashboard, type GateStatus, type Stack, type Task, type TaskRole, type WeekInfo } from '../lib/portal';
import { $, $$, fill, showView, reduced, groupButton } from './auth-ui';
import { HOURS_48, isLate, proofsFor, ROLES, waited, type Proof } from '../lib/rules';
import { go } from './gust';
import * as garden from './garden';

const roleName = (r: TaskRole) => d.roles[r as keyof typeof d.roles].name;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const tz = 'Asia/Dhaka';
const dayTime = (iso: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: tz }).format(new Date(iso)).replace(/\s?([ap])m$/, (_, x) => ' ' + x.toUpperCase() + 'M');
const dayOnly = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: tz }).format(new Date(iso));
const shortDay = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: tz }).format(new Date(iso));
const when = (iso: string, now: string) => {
  const mins = Math.round((+new Date(now) - +new Date(iso)) / 6e4);
  if (mins < 2) return 'just now';
  if (mins < 60) return `${mins} minutes ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)} hours ago`;
  return dayTime(iso);
};
// whole calendar days in Bangladesh, so the count changes at midnight
const dayNumber = (iso: string) => Date.parse(new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date(iso))) / 864e5;
const left = (closes: string, now: string) => {
  if (+new Date(now) > +new Date(closes)) return { text: d.week.left.over, over: true };
  const n = dayNumber(closes) - dayNumber(now);
  return { text: n === 0 ? d.week.left.today : n === 1 ? d.week.left.day : fill(d.week.left.days, { n }), over: false };
};

const glyph = (role: TaskRole) => ($<HTMLTemplateElement>('#role-glyphs')!.content.querySelector(`[data-role="${role}"]`) as Element).outerHTML;
const budSvg = '<svg viewBox="0 0 48 64" aria-hidden="true"><use href="#k-bud" x="0" y="0" width="48" height="64"/></svg>';
const tickSvg = '<svg viewBox="0 0 15 11" aria-hidden="true"><path d="M1.5 5.5l4 4 8-8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const arrow = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const leafBtn = '<svg viewBox="0 -30 100 60" aria-hidden="true"><path d="M0 0C20 -34 68 -34 100 0C68 34 20 34 0 0Z" fill="#8DBA6E"/></svg>';
const statusIcon: Record<GateStatus, string> = {
  'not-sent': '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3 2.6"/></svg>',
  'in-review': '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 4.5V8l2.4 1.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  'needs-fixes': '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8l6.6 11.6H1.4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 6.4v3.2M8 11.3v.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  passed: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.4l3.3 3.2L13 4.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
const statusPill = (s: GateStatus) => {
  const statuses = d.gate.statuses as Record<GateStatus, { name: string; text: string }>;
  return `<span class="pill s-${s}">${statusIcon[s]}${esc(statuses[s].name)}</span>`;
};
const bar = (done: number, total: number, you = false) => `<span class="leafbar${you ? ' you' : ''}" aria-hidden="true"><i style="--p:${total ? (done / total).toFixed(3) : 0}"></i></span>`;

let db: Dashboard;
let formOpen = false;
let sel = 1; // week shown in the tabs
const openCards = new Set<string>();
let shared = ''; // a linked task that is not one of this member's own

/* ------------------------------------------------------------------ cards */

function hello() {
  $('[data-hi]')!.textContent = fill(d.greeting.hello, { first: db.me.first });
  const g = d.greeting;
  const team = db.team?.name ?? '';
  const wkTitle = db.current ? d.weeks[db.current - 1].title : '';
  $('[data-lede]')!.textContent = db.phase === 'before-teams' ? fill(g.beforeTeams, { teams: dayOnly(db.dates.teams) })
    : db.phase === 'before-launch' ? fill(g.beforeLaunch, { team, launch: dayOnly(db.dates.launch) })
    : db.phase === 'finished' ? g.finished : fill(g.week, { team, weekTitle: wkTitle });
}

function lockedBlock(title: string, text: string) {
  return `<div class="locked-note">${budSvg}<h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;
}

type Res = { label: string; url: string };
type Starter = { name: string; body: string };
const resources = content.resources as Record<string, Res>;
const files = content.files as Record<string, Starter>;
/** the task as this team's stack sees it */
const forStack = (t: Task): Task => ({ ...t, ...t.byStack?.[db.stack] });
const nowWeek = () => db.current ?? (db.phase === 'finished' ? 4 : 1);
const mineIn = (n: number) => db.allTasks.filter((t) => t.week === n && (t.role === 'team' || t.role === db.me.role));
const roleLabel = (r: TaskRole) => (r === 'team' ? d.roles.team.name : roleName(r));

/** One expandable card. The tick sits outside <details> so ticking never opens or closes it. */
function taskCard(raw: Task, tickable: boolean) {
  const t = forStack(raw), C = d.card, res = resources[t.resource], file = files[t.file];
  const box = tickable
    ? `<label class="tick"><input type="checkbox" id="t-${t.id}" data-task="${t.id}"${t.done ? ' checked' : ''} aria-label="${esc(fill(C.done, { title: t.title }))}"><span class="sq">${tickSvg}</span></label>`
    : '<span class="nobox" aria-hidden="true"></span>';
  return `<li class="tcard${tickable && t.done ? ' is-done' : ''}" id="task-${t.id}">${box}
    <details data-card="${t.id}"${openCards.has(t.id) ? ' open' : ''}>
      <summary id="s-${t.id}"><b>${esc(t.title)}</b><small class="nums">${esc(roleLabel(t.role))} · ${t.kind === 'core' ? 'Core' : 'Stretch'}</small></summary>
      <div class="tbody">
        <dl>
          <div><dt>${esc(C.why)}</dt><dd>${esc(t.why)}</dd></div>
          <div><dt>${esc(C.resource)}</dt><dd><a class="link" href="${esc(res.url)}" target="_blank" rel="noopener noreferrer">${esc(res.label)}<span class="vh"> (opens in a new tab)</span></a></dd></div>
          <div><dt>${esc(C.file)}</dt><dd><button class="textbtn" type="button" data-starter="${t.file}">${esc(fill(C.download, { name: file.name }))}</button></dd></div>
          <div><dt>${esc(C.trap)}</dt><dd>${esc(t.trap)}</dd></div>
          <div><dt>${esc(C.proof)}</dt><dd>${esc(t.proof)}</dd></div>
        </dl>
        <div class="row"><button class="btn-quiet small" type="button" id="c-${t.id}" data-copy-task="${t.id}">${esc(C.copy)}</button><span class="sub" role="status" data-copy-out></span></div>
      </div>
    </details></li>`;
}

function tabs() {
  const W = d.week;
  return `<div class="wtabs" role="tablist" aria-label="${esc(W.tabs)}">${db.weeks.map((w) => {
    const on = w.n === sel;
    const mark = w.state === 'passed' ? statusIcon.passed : '';
    const extra = w.state === 'passed' ? ', cleared' : w.n === db.current ? `, ${W.nowTab}` : w.state === 'locked' ? ', not open yet' : '';
    return `<button type="button" role="tab" id="wk-${w.n}" data-week-tab="${w.n}" aria-selected="${on}" aria-controls="wk-panel" tabindex="${on ? 0 : -1}" class="${w.n === db.current ? 'now' : ''}">${mark}<span>${esc(fill(W.tab, { n: w.n }))}</span><span class="vh">${esc(extra)}</span></button>`;
  }).join('')}</div>`;
}

function cutLine(n: number) {
  const c = content.weeks[n - 1].cut, C = d.cut;
  return `<section class="cut" aria-labelledby="cut-h"><h3 id="cut-h">${esc(C.title)}</h3><p>${esc(C.lead)}</p><ul>${c.skip.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p><strong>${esc(fill(C.keep, { keep: c.keep }))}</strong></p></section>`;
}

function stackPicker() {
  const S = d.stack;
  return `<fieldset class="stack"><legend>${esc(S.label)}</legend><div class="opts">${S.options.map(([v, l]) => `<label class="chip"><input class="sr" type="radio" name="stack" id="st-${v}" value="${v}"${db.stack === v ? ' checked' : ''}><span class="box">${esc(l)}</span></label>`).join('')}</div><p class="sub">${esc(S.hint)}</p><p class="alert" data-stack-error role="alert" hidden></p></fieldset>`;
}

/** two people with the same role both get its tasks, so say how that works */
function roleNote() {
  const mates = db.team?.members.filter((m) => !m.you && m.role === db.me.role) ?? [];
  return mates.length ? `<p class="pnote">${esc(fill(d.week.sharedRole, { role: roleName(db.me.role), names: mates.map((m) => m.name).join(', ') }))}</p>` : '';
}

function week() {
  const el = $('[data-week]')!;
  const focus = (document.activeElement as HTMLElement | null)?.id || '';
  const W = d.week, n = sel, info = d.weeks[n - 1], wk = db.weeks[n - 1];
  const isNow = n === db.current;
  const tickable = !!db.team && wk.state !== 'locked';
  const list = mineIn(n);

  const pill = wk.state === 'locked'
    ? `<span class="pill s-locked">${esc(wk.lockedBy === 'gate' ? W.locked.gate : fill(W.locked.date, { date: shortDay(wk.opens) }))}</span>`
    : statusPill(wk.gate.status);
  let top = '';
  if (db.phase === 'before-teams') top = lockedBlock(W.noTeam, fill(W.noTeamText, { teams: dayOnly(db.dates.teams) }));
  else if (db.phase === 'finished') top = `<p>${esc(W.finishedText)}</p><div class="row"><a class="btn" href="/#demo-day"><span>Demo Day</span>${leafBtn}</a></div>`;

  let mid = '';
  if (isNow && wk.state === 'open') {
    const lf = left(wk.closes, db.now);
    const done = list.filter((t) => t.done).length, total = list.length;
    const next = [...list].sort((a, b) => Number(a.kind === 'stretch') - Number(b.kind === 'stretch')).find((t) => !t.done);
    mid = `<p class="when"><span>${esc(fill(W.deadline, { date: '' }).trim())} <strong class="nums">${esc(dayOnly(wk.closes))}</strong></span><span class="left${lf.over ? ' over' : ''}">${esc(lf.text)}</span></p>
      ${next ? `<div class="next">
          <p class="k">${esc(W.next)}</p>
          <h3 id="next-title">${esc(forStack(next).title)}</h3>
          <div class="meta"><span class="tag">${esc(roleLabel(next.role))}</span><span class="tag ${next.kind}">${next.kind === 'core' ? 'Core' : 'Stretch'}</span></div>
          <div class="row"><button class="btn" type="button" data-open-task="${next.id}" aria-describedby="next-title"><span>${esc(W.continue)}</span>${leafBtn}</button></div>
        </div>`
        : `<div class="next"><h3>${esc(W.allDone)}</h3><p>${esc(W.allDoneText)}</p></div>`}
      <div class="nums-row">
        <div class="line"><span class="nums">${esc(fill(W.tasksDone, { done, total }))}</span></div>
        ${bar(done, total)}
      </div>`;
  } else {
    const note = wk.state === 'passed' ? W.revisit : wk.lockedBy === 'gate' ? W.previewGate : fill(W.preview, { date: dayOnly(wk.opens) });
    mid = `<p class="sub">${esc(info.goal)}</p><p class="pnote">${esc(note)}</p>${db.current && !isNow ? `<div class="row"><button class="textbtn" type="button" data-week-tab="${db.current}">${esc(W.back)}</button></div>` : ''}`;
  }

  const other = db.allTasks.find((t) => t.id === shared && t.week === n);
  const sharedBlock = other ? `<div class="shared"><h3>${esc(d.card.shared)}</h3><p class="sub">${esc(fill(d.card.sharedText, { role: roleLabel(other.role), week: n }))}</p><ul class="tcards">${taskCard(other, false)}</ul></div>` : '';

  el.innerHTML = `<div class="chead"><h2 id="week-h">${esc(info.title)}</h2>${pill}</div>${tabs()}
    <div class="wpanel" id="wk-panel" role="tabpanel" aria-labelledby="wk-${n}">
      ${top}${mid}${sharedBlock}${stackPicker()}${roleNote()}
      <h3 class="tasks-h">${esc(fill(W.tasks, { n: list.length }))}</h3>
      <p class="alert" data-task-error role="alert" hidden></p>
      <ul class="tcards">${list.map((t) => taskCard(t, tickable)).join('')}</ul>
      ${cutLine(n)}
    </div>`;
  if (focus) $<HTMLElement>(`#${CSS.escape(focus)}`, el)?.focus({ preventScroll: true });
}

/* ---- task links: /dashboard#task-w2-leaf-3 opens that week and that card ---- */
const PENDING = 'praxis.task'; // remembers a task link across the sign-in redirect
function openTask(id: string) {
  const t = db.allTasks.find((x) => x.id === id);
  if (!t) {
    const e = $('[data-task-error]')!; e.hidden = false; e.textContent = d.card.missing;
    return;
  }
  sel = t.week;
  shared = t.role === 'team' || t.role === db.me.role ? '' : t.id;
  openCards.add(t.id);
  week(); gateCard();
  const li = $(`#task-${CSS.escape(t.id)}`)!;
  $<HTMLElement>('summary', li)!.focus({ preventScroll: true });
  li.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
}
const fromHash = () => /^#task-([\w-]+)$/.exec(location.hash)?.[1];

async function copy(text: string, out: HTMLElement, ok: string) {
  try { await navigator.clipboard.writeText(text); out.textContent = ok; }
  catch { out.textContent = `${d.card.copyFail}: ${text}`; }
}

function download(f: Starter) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([f.body], { type: 'text/plain' }));
  a.download = f.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---- gate ---- */
function field(p: Proof, v: string) {
  const id = `g-${p.id}`;
  const base = `id="${id}" name="${p.id}" aria-describedby="h-${p.id} e-${p.id}" required`;
  let ctl = '';
  if (p.type === 'url') ctl = `<input class="input" type="url" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="https://" value="${esc(v)}" ${base}>`;
  if (p.type === 'prs') ctl = `<textarea class="input" rows="4" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="https://github.com/..." ${base}>${esc(v)}</textarea>`;
  if (p.type === 'text') ctl = `<textarea class="input" rows="2" maxlength="${(p.max ?? 160) + 40}" ${base}>${esc(v)}</textarea>`;
  if (p.type === 'number') ctl = `<input class="input" style="max-width:140px" type="number" inputmode="numeric" min="0" step="1" value="${esc(v)}" ${base}>`;
  if (p.type === 'check') {
    return `<div class="field is-check" data-field="${p.id}"><label class="tick"><input type="checkbox" ${base.replace(' required', '')}${v === 'true' ? ' checked' : ''}><span class="sq">${tickSvg}</span><span><b class="lab">${esc(p.label)}</b></span></label><p class="hint" id="h-${p.id}">${esc(p.hint)}</p><p class="err" id="e-${p.id}" aria-live="polite"></p></div>`;
  }
  const count = p.type === 'prs' || p.type === 'text' ? `<span class="count" data-count="${p.id}" aria-hidden="true"></span>` : '';
  return `<div class="field" data-field="${p.id}"><label class="lab" for="${id}"><span>${esc(p.label)}</span>${count}</label><p class="hint" id="h-${p.id}">${esc(p.hint)}</p>${ctl}<p class="err" id="e-${p.id}" aria-live="polite"></p></div>`;
}

const prLines = (v: string) => v.split(/\s*\n\s*/).map((x) => x.trim()).filter(Boolean);
const PR = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+\/?$/i;
function check(p: Proof, raw: string, checked: boolean): string {
  const E = d.gate.errors, v = raw.trim();
  if (p.type === 'url') { try { const u = new URL(v); return u.protocol === 'https:' && u.hostname.includes('.') ? '' : E.url; } catch { return E.url; } }
  if (p.type === 'prs') { const l = prLines(v); return new Set(l).size >= (p.count ?? 3) && l.every((x) => PR.test(x)) ? '' : fill(E.prs, { n: p.count ?? 3 }); }
  if (p.type === 'text') return !v ? E.text : v.length > (p.max ?? 160) ? fill(E.textLong, { n: p.max ?? 160 }) : '';
  if (p.type === 'number') { const n = Number(v); return v !== '' && Number.isInteger(n) && n >= 0 && n <= (p.max ?? 99) ? '' : fill(E.number, { n: p.max ?? 3 }); }
  return checked ? '' : E.check;
}

function summary(w: WeekInfo) {
  const rows = proofsFor(w.n, 'bot' in w.gate.values).map((p) => {
    const v = w.gate.values[p.id] ?? '';
    let dd = '';
    if (p.type === 'url') dd = `<a href="${esc(v)}" target="_blank" rel="noopener noreferrer">${esc(v.replace(/^https:\/\//, ''))}<span class="vh"> (opens in a new tab)</span></a>`;
    else if (p.type === 'prs') dd = prLines(v).map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u.replace(/^https:\/\/github\.com\//, ''))}<span class="vh"> (opens in a new tab)</span></a>`).join('');
    else if (p.type === 'check') dd = v === 'true' ? 'Yes' : 'No';
    else dd = esc(v);
    return `<div><dt>${esc(p.label)}</dt><dd>${dd}</dd></div>`;
  }).join('');
  return `<dl class="sum">${rows}</dl>${w.gate.sentAt ? `<p class="when sub">${esc(fill(d.gate.edited, { when: when(w.gate.sentAt, db.now) }))}</p>` : ''}`;
}

function gateCard() {
  const el = $('[data-gate]')!;
  const G = d.gate;
  const n = db.weeks[sel - 1].state !== 'locked' ? sel : db.current ?? nowWeek();
  const info = d.weeks[n - 1], w = db.weeks[n - 1];
  const head = (pill: string) => `<div class="chead"><div><h2 id="gate-h">${esc(G.label)}</h2><p class="sub">${esc(info.title)}</p></div>${pill}</div>`;
  if (!db.team) {
    el.innerHTML = `<div class="chead"><h2 id="gate-h">${esc(G.label)}</h2></div><div class="empty">${budSvg}<b>${esc(G.noTeamTitle)}</b><p>${esc(G.noTeamText)}</p></div>`;
    return;
  }
  if (w.state === 'locked') {
    el.innerHTML = `${head(`<span class="pill s-locked">${esc(d.week.locked.date.replace('{date}', shortDay(w.opens)))}</span>`)}<div class="empty">${budSvg}<b>${esc(G.lockedTitle)}</b><p>${esc(G.lockedText)}</p></div>`;
    return;
  }
  const st = w.gate.status;
  if (db.out) {
    el.innerHTML = `${head(`<span class="pill s-needs-fixes">${esc(G.outPill)}</span>`)}<div class="status-line"><p>${esc(G.outText)}</p><p>${esc(db.out.reason)}</p></div>`;
    return;
  }
  const late = isLate(w.gate, w.closes), overdue = st === 'not-sent' && +new Date(db.now) > +new Date(w.closes);
  const showForm = st === 'not-sent' || st === 'needs-fixes' || (st === 'in-review' && formOpen);
  const teamNote = `<p class="team-note">${esc(fill(G.teamNote, { team: db.team.name }))}</p>`;
  let body = `<div class="status-line"><p>${esc(G.statuses[st].text)}</p>${st === 'needs-fixes' ? `<p><a class="link" href="#note">Read the mentor feedback</a></p>` : ''}</div>`;
  if (st === 'in-review' && w.gate.sentAt) body += `<p class="sub">${esc(fill(G.waiting, { time: waited(w.gate.sentAt, +new Date(db.now)) }))}</p>`;
  if (w.extended) body += `<p class="sub">${esc(G.extended)}</p>`;
  if (late) body += `<p><span class="pill s-needs-fixes">${esc(G.late)}</span></p>`;
  if (st !== 'passed') body += `<p class="${overdue ? 'alert' : 'sub'}">${esc(overdue ? G.overdue : G.rule)}</p>`;
  if (showForm) {
    body += '<div data-missing></div>';
    const vals = w.gate.values;
    body += `<form novalidate data-gate-form autocomplete="off">${proofsFor(n, db.stack === 'bot').map((p) => field(p, vals[p.id] ?? '')).join('')}
      <div class="send"><p class="alert" data-form-error role="alert" hidden></p><div class="row"><button class="btn" type="submit"><span>${esc(st === 'needs-fixes' || formOpen ? G.resend : G.send)}</span>${leafBtn}</button>${formOpen ? `<button class="textbtn" type="button" data-cancel-edit>Cancel</button>` : ''}</div>${teamNote}</div></form>`;
  } else {
    body += summary(w);
    if (st === 'in-review') body += `<div class="row"><button class="btn-quiet" type="button" data-edit-gate>${esc(G.edit)}</button></div>`;
  }
  el.innerHTML = head(statusPill(st)) + body;
  wireForm(n);
  paintMissing(n);
}

/** lists who still has core tasks, and holds the send button until nobody does */
function paintMissing(n: number) {
  const box = $('[data-missing]'), btn = $<HTMLButtonElement>('[data-gate-form] button[type="submit"]');
  if (!box || !btn) return;
  const list = db.weeks[n - 1].missing;
  btn.disabled = !!list.length;
  box.innerHTML = list.length ? `<p><b>${esc(d.gate.missing)}</b></p><ul>${list.map((m) => `<li>${esc(m.who)}: ${m.count} core ${m.count === 1 ? 'task' : 'tasks'} left</li>`).join('')}</ul>` : '';
}

function wireForm(n: number) {
  const form = $<HTMLFormElement>('[data-gate-form]');
  if (!form) return;
  const list = proofsFor(n, db.stack === 'bot');
  const read = (p: Proof) => {
    const c = form.elements.namedItem(p.id) as HTMLInputElement;
    return { v: p.type === 'check' ? String(c.checked) : c.value, checked: c.checked };
  };
  const counts = () => list.forEach((p) => {
    const out = $(`[data-count="${p.id}"]`, form);
    if (!out) return;
    const v = read(p).v;
    out.textContent = p.type === 'prs' ? `${Math.min(prLines(v).length, 99)} of ${p.count} links` : `${v.trim().length} of ${p.max}`;
  });
  const show = (p: Proof, msg: string) => {
    const c = form.elements.namedItem(p.id) as HTMLElement;
    $(`#e-${p.id}`, form)!.textContent = msg;
    if (msg) c.setAttribute('aria-invalid', 'true'); else c.removeAttribute('aria-invalid');
    return !msg;
  };
  counts();
  form.addEventListener('input', (e) => {
    counts();
    // clear a shown error the moment the value becomes valid, so nothing shifts later when the person reaches for the button
    const t = e.target as HTMLInputElement, p = list.find((x) => x.id === t.name);
    if (p && t.getAttribute('aria-invalid') === 'true' && !check(p, t.value, t.checked)) show(p, '');
  });
  form.addEventListener('change', (e) => { const p = list.find((x) => x.id === (e.target as HTMLInputElement).name); if (p?.type === 'check') show(p, check(p, '', (e.target as HTMLInputElement).checked)); });
  form.addEventListener('focusout', (e) => {
    const t = e.target as HTMLInputElement;
    const p = list.find((x) => x.id === t.name);
    if ((e as FocusEvent).relatedTarget instanceof HTMLButtonElement) return; // heading for a button: let submit do the judging
    if (p && p.type !== 'check' && t.value.trim()) show(p, check(p, t.value, false)); // only judge what has been typed, never scold an empty field on blur
  });
  $('[data-cancel-edit]', form)?.addEventListener('click', () => { formOpen = false; gateCard(); $<HTMLElement>('[data-edit-gate]')?.focus(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $<HTMLButtonElement>('button[type="submit"]', form)!;
    if (btn.getAttribute('aria-busy') === 'true') return;
    const bad = list.filter((p) => { const r = read(p); return !show(p, check(p, r.v, r.checked)); });
    const box = $('[data-form-error]', form)!;
    if (bad.length) {
      box.hidden = false;
      box.textContent = fill(bad.length === 1 ? d.gate.fix : d.gate.fixMany, { n: bad.length });
      ($(`#g-${bad[0].id}`, form) as HTMLElement).focus();
      return;
    }
    box.hidden = true;
    const label = $('span', btn)!, before = label.textContent;
    btn.setAttribute('aria-busy', 'true'); label.textContent = d.gate.sending;
    const values: Record<string, string> = {};
    list.forEach((p) => { const v = read(p).v; values[p.id] = p.type === 'prs' ? prLines(v).join('\n') : v.trim(); });
    try {
      const r = await portal.submitGate(n, values);
      if (r.ok === false) {
        btn.removeAttribute('aria-busy'); label.textContent = before;
        const p = list.find((x) => x.id === r.field);
        if (p) { show(p, r.message); ($(`#g-${p.id}`, form) as HTMLElement).focus(); } else { box.hidden = false; box.textContent = r.message; }
        return;
      }
      db.weeks[n - 1].gate = r.gate;
      formOpen = false;
      week(); gateCard();
      const line = document.createElement('p');
      line.className = 'sent-ok'; line.setAttribute('role', 'status'); line.tabIndex = -1;
      line.innerHTML = `${statusIcon.passed}<span>${esc(d.gate.sent)}</span>`;
      $('[data-gate] .status-line')!.before(line);
      line.focus({ preventScroll: false });
    } catch {
      btn.removeAttribute('aria-busy'); label.textContent = before;
      box.hidden = false; box.textContent = d.gate.failed;
    }
  });
}

/* ---- progress, plant, note, team ---- */
function progress() {
  const el = $('[data-progress]')!;
  const n = db.current;
  $('[data-prog-sub]')!.textContent = n ? fill(d.progress.weekNote, { weekTitle: d.weeks[n - 1].title }) : '';
  if (!db.progress.length) { el.innerHTML = `<p class="sub">${esc(d.progress.empty)}</p>`; return; }
  const rows = db.progress.map((r) => {
    const label = r.role === 'team'
      ? `<b>Team Sync</b> <em>everyone</em>`
      : `<b>${esc(roleName(r.role))}</b> <em>${esc(r.member ?? '')}${r.you ? ` (${esc(d.team.you)})` : ''}</em>`;
    return `<li><span class="gl" aria-hidden="true">${glyph(r.role)}</span><span class="who">${label}</span><span class="n nums">${esc(fill(d.progress.of, { done: r.done, total: r.total }))}</span>${bar(r.done, r.total, !!r.you)}</li>`;
  }).join('');
  const done = db.progress.reduce((s, r) => s + r.done, 0), total = db.progress.reduce((s, r) => s + r.total, 0);
  el.innerHTML = `<ul class="prog">${rows}<li class="total"><span>${esc(d.progress.teamTotal)}</span><span class="nums">${esc(fill(d.progress.of, { done, total }))}</span></li></ul>`;
}

function plant() {
  const n = db.gatesPassed;
  $('[data-cap]')!.textContent = d.plant.captions[n];
  $('[data-stage-line]')!.textContent = `${n} of 4 gates cleared.`;
  $('[data-pips]')!.innerHTML = db.weeks.map((w) => {
    const cls = w.state === 'passed' ? 'done' : w.n === db.current ? 'now' : '';
    const state = w.state === 'passed' ? 'cleared' : w.n === db.current ? 'this week' : 'not open yet';
    return `<li class="${cls}"><span class="dotp">${tickSvg}</span><span aria-hidden="true">W${w.n}</span><span class="vh">Week ${w.n}, ${state}</span></li>`;
  }).join('');
}

function note() {
  const el = $('[data-note]')!, N = d.note;
  if (!db.note) { el.innerHTML = `<div class="empty">${budSvg}<b>${esc(N.empty)}</b><p>${esc(N.emptyText)}</p></div>`; return; }
  const n = db.note;
  el.innerHTML = `<div class="notebox"><div class="chead"><span class="pill s-${n.verdict === 'comment' ? 'in-review' : n.verdict}">${n.verdict === 'comment' ? '' : statusIcon[n.verdict]}${esc(N.verdicts[n.verdict])}</span><span class="sub">${esc(d.weeks[n.week - 1].title)}</span></div>
    <p class="say">${esc(n.text)}</p><p class="by">${esc(fill(N.from, { mentor: '' }).trim())} <strong>${esc(n.mentor)}</strong>, ${esc(when(n.at, db.now))}</p></div>`;
}

function team() {
  const el = $('[data-team]')!, T = d.team;
  const h = $('[data-team-h]')!;
  const help = `<div><p class="sub" style="margin-bottom:8px">${esc(T.stuck)}</p><p class="sub" style="margin-bottom:8px"><a href="/rulebook.pdf" target="_blank">Read the rulebook (PDF)</a></p>${groupButton(db.groupLink)}</div>`;
  if (!db.team) {
    h.textContent = T.label;
    el.innerHTML = `<div class="empty">${budSvg}<b>${esc(T.emptyTitle)}</b><p>${esc(fill(T.emptyText, { teams: dayOnly(db.dates.teams) }))}</p></div>${help}`;
    return;
  }
  const t = db.team;
  h.textContent = t.name;
  const gaps = ROLES.filter((r) => !t.members.some((m) => m.role === r)).map((r) => `<p class="pnote">${esc(fill(T.noRole, { role: roleName(r) }))}</p>`).join('');
  const liveLabel = db.stack === 'bot' ? T.bot : T.live;
  const links = [t.links.live && `<a class="btn-quiet" href="${esc(t.links.live)}" target="_blank" rel="noopener noreferrer">${esc(liveLabel)}<span class="vh"> (opens in a new tab)</span></a>`, t.links.repo && `<a class="btn-quiet" href="${esc(t.links.repo)}" target="_blank" rel="noopener noreferrer">${esc(T.repo)}<span class="vh"> (opens in a new tab)</span></a>`].filter(Boolean).join('');
  el.innerHTML = `<ul class="mem">${t.members.map((m) => `<li><span class="gl" aria-hidden="true">${glyph(m.role)}</span><span class="nm">${esc(m.name)}${m.you ? `<em>${esc(T.you)}</em>` : ''}</span><span class="rl">${esc(roleName(m.role))}, <a href="https://github.com/${encodeURIComponent(m.github)}" target="_blank" rel="noopener noreferrer">@${esc(m.github)}<span class="vh"> (opens in a new tab)</span></a></span></li>`).join('')}</ul>
    ${gaps}${help}
    <div><p class="sub" style="margin-bottom:8px">${esc(T.links)}</p>${links ? `<div class="plinks">${links}</div>` : `<p class="sub">${esc(T.noLinks)}</p>`}</div>`;
}

function paint() { sel = nowWeek(); hello(); week(); gateCard(); progress(); plant(); note(); team(); garden.ready(db); }
/* runs after the page is visible, so the sun, plants and bee animate in from their resting state */
function arrive() { setTimeout(() => { garden.sky(db); garden.pond(db); garden.ripple(db); }, reduced() ? 0 : 380); }

/* ---- ticks: save one, update at once, undo if the save fails ---- */
document.addEventListener('change', async (e) => {
  const box = e.target as HTMLInputElement;
  const id = box.dataset?.task;
  if (!id) return;
  const set = (v: boolean) => {
    // the current week's list and the all-weeks list may be separate objects with a live backend
    for (const x of [...db.tasks, ...db.allTasks]) if (x.id === id) x.done = v;
    recount(); week(); progress(); garden.pond(db); team();
  };
  const v = box.checked;
  set(v);
  try {
    await portal.setTask(id, v);
    // only the send block is redrawn, so links already typed into the gate form stay
    const fresh = await portal.getDashboard();
    db.weeks.forEach((w, i) => { w.missing = fresh.weeks[i].missing; });
    paintMissing(db.current ?? sel);
  } catch {
    set(!v);
    const e2 = $('[data-task-error]')!; e2.hidden = false; e2.textContent = 'We could not save that tick. Check your connection and try again.';
  }
});
function recount() {
  // keep the numbers on screen right until the next load: Team Sync row and your own row follow your ticks
  for (const r of db.progress) {
    if (r.role !== 'team' && !r.you) continue;
    const mine = db.tasks.filter((t) => t.role === r.role);
    r.done = mine.filter((t) => t.done).length; r.total = mine.length;
  }
}
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const tab = t.closest<HTMLElement>('[data-week-tab]');
  if (tab) { sel = Number(tab.dataset.weekTab); shared = ''; formOpen = false; week(); gateCard(); $(`#wk-${sel}`)?.focus({ preventScroll: true }); }
  const open = t.closest<HTMLElement>('[data-open-task]');
  if (open) openTask(open.dataset.openTask!);
  const link = t.closest<HTMLElement>('[data-copy-task]');
  if (link) copy(`${location.origin}${location.pathname}#task-${link.dataset.copyTask}`, $('[data-copy-out]', link.parentElement!)!, d.card.copied);
  const starter = t.closest<HTMLElement>('[data-starter]');
  if (starter) download(files[starter.dataset.starter!]);
  if (t.closest('[data-edit-gate]')) { formOpen = true; gateCard(); ($('[data-gate-form] .input') as HTMLElement | null)?.focus(); }
});

// `toggle` does not bubble, so listen in the capture phase to remember which cards are open across repaints
document.addEventListener('toggle', (e) => {
  const c = e.target as HTMLDetailsElement;
  if (!c.dataset?.card) return;
  if (c.open) openCards.add(c.dataset.card); else openCards.delete(c.dataset.card);
}, true);
document.addEventListener('keydown', (e) => {
  const tab = (e.target as HTMLElement).closest?.('[role="tab"]');
  if (!tab) return;
  const to = e.key === 'ArrowRight' ? (sel % 4) + 1 : e.key === 'ArrowLeft' ? ((sel + 2) % 4) + 1 : e.key === 'Home' ? 1 : e.key === 'End' ? 4 : 0;
  if (!to) return;
  e.preventDefault();
  sel = to; shared = ''; formOpen = false; week(); gateCard(); $(`#wk-${to}`)?.focus();
});
document.addEventListener('change', async (e) => {
  const r = e.target as HTMLInputElement;
  if (r.name !== 'stack') return;
  const before = db.stack;
  // the gate's fields depend on the stack, so redraw them and keep what was already typed
  const set = (v: Stack) => {
    db.stack = v;
    const typed = $$<HTMLInputElement>('[data-gate-form] .input').map((x) => [x.name, x.value] as const);
    week(); gateCard(); team();
    for (const [name, value] of typed) {
      const box = $<HTMLInputElement>(`[data-gate-form] .input[name="${name}"]`);
      if (box && value) { box.value = value; box.dispatchEvent(new Event('input', { bubbles: true })); }
    }
  };
  set(r.value as Stack);
  try { await portal.setStack(db.stack); } catch {
    set(before);
    const err = $('[data-stack-error]')!; err.hidden = false; err.textContent = d.stack.failed;
  }
});
window.addEventListener('hashchange', () => { const id = fromHash(); if (id && db) openTask(id); });

/* ------------------------------------------------------------------ boot */
async function boot() {
  showView('loading');
  try {
    const s = await auth.getState();
    if (s.status !== 'approved') {
      try { const id = fromHash(); if (id) sessionStorage.setItem(PENDING, id); } catch { /* storage blocked */ }
      const to = pathFor(s.status, s.staff); return go(to, to === '/login' ? 'Welcome back' : 'Almost there', { replace: true });
    }
    db = await portal.getDashboard();
  } catch { return showView('error'); }
  paint();
  showView('ready');
  arrive();
  let linked = fromHash();
  try { linked ??= sessionStorage.getItem(PENDING) ?? undefined; sessionStorage.removeItem(PENDING); } catch { /* storage blocked */ }
  if (linked) openTask(linked);
  if (import.meta.env.DEV && portal.mode === 'mock') previewPanel();
  if (!document.activeElement || document.activeElement === document.body) $('#main')?.focus({ preventScroll: true });
}
$('[data-retry]')?.addEventListener('click', boot);

/* ------------------------------------------------------------------ preview controls (mock only) */
function previewPanel() {
  if ($('.pv')) return;
  const q = new URLSearchParams(location.search), P = d.preview;
  const opt = (list: string[][], cur: string) => list.map(([v, l]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`).join('');
  const el = document.createElement('details');
  el.className = 'pv';
  el.innerHTML = `<summary>${esc(P.open)}</summary><form class="box2"><div class="field"><label class="lab" for="pv-stage">${esc(P.stage)}</label><select class="input" id="pv-stage">${opt([['', 'Real date (today)'], ...P.stages], q.get('stage') || '')}</select></div>
    <div class="field"><label class="lab" for="pv-gate">${esc(P.gate)}</label><select class="input" id="pv-gate">${opt(P.gates, q.get('gate') || '')}</select><p class="hint">Needs a week selected above.</p></div>
    <div class="field"><label class="lab" for="pv-day">${esc(P.day)}</label><select class="input" id="pv-day">${opt([1, 2, 3, 4, 5, 6, 7].map((i) => [String(i), `Day ${i}`]), q.get('day') || '4')}</select></div>
    <div class="field"><label class="lab" for="pv-mix">${esc(P.mix)}</label><select class="input" id="pv-mix">${opt(P.mixes, q.get('mix') || '')}</select></div>
    <button class="btn" type="submit"><span>${esc(P.apply)}</span>${leafBtn}</button><p class="small">${esc(P.note)}</p></form>`;
  document.body.append(el);
  $('form', el)!.addEventListener('submit', (e) => {
    e.preventDefault();
    const n = new URLSearchParams(location.search);
    const stage = ($('#pv-stage', el) as HTMLSelectElement).value, gate = ($('#pv-gate', el) as HTMLSelectElement).value;
    stage ? n.set('stage', stage) : n.delete('stage');
    gate ? n.set('gate', gate) : n.delete('gate');
    n.set('day', ($('#pv-day', el) as HTMLSelectElement).value);
    const mix = ($('#pv-mix', el) as HTMLSelectElement).value;
    mix ? n.set('mix', mix) : n.delete('mix');
    location.search = n.toString();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.open) { el.open = false; ($('summary', el) as HTMLElement).focus(); } });
}

boot();