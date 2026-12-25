/* The right column of /dashboard: the team's lily pond, the mentor's ripple, and the "Get ready" list.
   Uses only what portal.getDashboard() already returns. All words live in src/data/dashboard.json. */
import d from '../data/dashboard.json';
import type { Dashboard, TaskRole } from '../lib/portal';
import { $, $$, fill, reduced } from './auth-ui';

const DAY = 864e5;
const store = {
  get(k: string) { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } },
};

/** 0 is dawn (the week just opened), 1 is golden evening (the deadline). */
export function sky(db: Dashboard) {
  const w = db.current ? db.weeks[db.current - 1] : null;
  const t = db.phase === 'finished' ? 1 : w ? Math.min(1, Math.max(0, (+new Date(db.now) - +new Date(w.opens)) / (+new Date(w.closes) - +new Date(w.opens)))) : 0;
  $('.pscene')!.style.setProperty('--dusk', t.toFixed(3));
  // the koi hurry as the deadline gets close
  $$('.pond animateMotion').forEach((m) => m.setAttribute('dur', `${Math.round(24 - t * 15)}s`));
  if (reduced()) $<HTMLElement & SVGSVGElement>('.pond')!.pauseAnimations();
  const line = $('[data-sky-line]')!;
  line.hidden = !w;
  if (!w) return;
  const days = Math.ceil((+new Date(w.closes) - +new Date(db.now)) / DAY);
  const S = d.plot.sky;
  const name = t < 0.3 ? S.dawn : t < 0.65 ? S.noon : S.evening;
  line.textContent = fill(days < 0 ? S.over : days <= 1 ? S.last : S.left, { sky: name, n: days });
}

// where each owner's pads float: Leaf left, Root bottom, Vine right, whole team at the top
const SPOTS: Record<TaskRole, [number, number][]> = {
  leaf: [[66, 112], [96, 160], [68, 202]],
  root: [[124, 226], [178, 236], [232, 224]],
  vine: [[294, 112], [264, 160], [292, 202]],
  team: [[128, 66], [180, 92], [232, 66]],
};
const LOTUS: [number, number][] = [[150, 140], [212, 148], [160, 192], [210, 198]];
// when two people share a role, each gets their own pads: six smaller ones in the same patch
const PAIR: Partial<Record<TaskRole, [number, number][]>> = {
  leaf: [[58, 108], [102, 130], [60, 160], [104, 180], [58, 208], [100, 228]],
  root: [[112, 232], [140, 252], [164, 230], [196, 252], [220, 230], [250, 248]],
  vine: [[302, 108], [258, 130], [300, 160], [256, 180], [302, 208], [260, 228]],
};
const open = new Set<string>();

/** One pad per task this week, open once ticked. One lotus per passed gate, kept for good. */
export function pond(db: Dashboard) {
  const first = open.size === 0;
  $('[data-pads]')!.innerHTML = (['leaf', 'root', 'vine', 'team'] as TaskRole[]).flatMap((role) => {
    const rows = db.progress.filter((r) => r.role === role);
    // three or more on one role is unusual: they then share three pads, opened by the team's average
    if (rows.length > 2) rows.splice(0, rows.length, { ...rows[0], done: Math.floor(rows.reduce((s, r) => s + r.done, 0) / rows.length) });
    const pair = rows.length > 1;
    const spots = (pair && PAIR[role]) || SPOTS[role];
    const pads = rows.flatMap((r, who) => Array.from({ length: r.total }, (_, i) => ({ id: `${role}${who}-${i}`, done: i < r.done })));
    return pads.slice(0, spots.length).map(({ id, done }, i) => {
      const [x, y] = spots[i];
      const fresh = done && !open.has(id);
      done ? open.add(id) : open.delete(id);
      return `<g transform="translate(${x} ${y}) scale(${pair ? '.7 .6' : '.95 .8'}) rotate(${(x * 7 + y * 3) % 360})"><g class="bob" style="--b:${-((x + y) % 50) / 10}s">${done ? '<circle class="lap" r="31"/>' : ''}<g class="pad ${role}${done ? ' on' : ''}${fresh ? ' fresh' : ''}" style="--d:${first ? i * .15 : 0}s"><use href="#pd-${done ? 'pad' : 'ghost'}"/></g></g></g>`;
    });
  }).join('');
  $('[data-lotuses]')!.innerHTML = LOTUS.slice(0, db.gatesPassed).map(([x, y], i) => `<g transform="translate(${x} ${y})"><g class="lotus" style="--d:${.5 + i * .25}s"><use href="#pd-lotus"/></g></g>`).join('');

  const items = (['leaf', 'root', 'vine', 'team'] as TaskRole[]).map((role) => {
    const rows = db.progress.filter((r) => r.role === role);
    const row = rows.length ? { you: rows.some((r) => r.you), done: rows.reduce((s, r) => s + r.done, 0), total: rows.reduce((s, r) => s + r.total, 0) } : null;
    const li = document.createElement('li');
    li.className = `${role}${row?.you ? ' you' : ''}`;
    const who = role === 'team' ? 'all' : rows.map((r) => (r.you ? d.team.you : r.member?.split(' ')[0] ?? '')).join(' + ');
    for (const [tag, text] of [['b', d.roles[role].metaphor], ['span', who], ['span', row ? fill(d.progress.of, { done: row.done, total: row.total }) : db.progress.length ? d.plot.nobody : d.plot.waiting]]) li.appendChild(document.createElement(tag)).textContent = text;
    return li;
  });
  $('[data-plot-key]')!.replaceChildren(...items);
}

/** A ripple spreads on the pond while there is an unread mentor note. */
export function ripple(db: Dashboard) {
  const btn = $<HTMLButtonElement>('[data-ripple]')!, card = $('#note')!;
  const n = db.note;
  const key = n ? `${n.week}:${n.verdict}:${n.text}` : '';
  const unread = !!n && store.get('praxis.note.read') !== key;
  btn.hidden = !unread;
  card.classList.toggle('fresh', unread);
  const read = () => { store.set('praxis.note.read', key); btn.hidden = true; card.classList.remove('fresh'); };
  btn.onclick = () => { read(); card.setAttribute('tabindex', '-1'); card.focus({ preventScroll: true }); card.scrollIntoView({ block: 'center' }); };
  card.onclick = unread ? read : null;
}

/** Things to do before week 1. Ticks stay on this device. */
export function ready(db: Dashboard) {
  const card = $('[data-ready]')!;
  card.hidden = !(db.phase === 'before-teams' || db.phase === 'before-launch');
  if (card.hidden) return;
  const R = d.ready, key = 'praxis.ready';
  const done = new Set(store.get(key).split(',').filter(Boolean));
  const count = () => { $('[data-ready-count]', card)!.textContent = fill(d.progress.of, { done: R.items.filter((i) => done.has(i.id)).length, total: R.items.length }); };
  $('[data-ready-list]', card)!.innerHTML = R.items.map((i) => `<li><label class="tick"><input type="checkbox" data-ready-id="${i.id}"${done.has(i.id) ? ' checked' : ''}><span class="sq"><svg viewBox="0 0 15 11" aria-hidden="true"><path d="M1.5 5.5l4 4 8-8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></span><span class="tt"><b>${i.title}</b><small>${i.hint}</small></span></label>${i.href ? `<a class="link" href="${i.href}"${i.href.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : ''}>${i.link}</a>` : ''}</li>`).join('');
  count();
  $$<HTMLInputElement>('[data-ready-id]', card).forEach((box) => box.addEventListener('change', () => {
    const id = box.dataset.readyId!;
    box.checked ? done.add(id) : done.delete(id);
    store.set(key, [...done].join(','));
    count();
  }));
}