import { reduced } from '../lib/calm';
/* The bee cursor.
 *
 * A small bee flies after the pointer on a spring and replaces the arrow. A marigold dot sits exactly under the pointer so aiming
 * stays precise (it turns into a ring over links and buttons). The bee also drives three other things:
 *   - the breeze (breeze.ts): its wings push drifting petals,
 *   - scene touches: hero parallax, wobbling and tappable eggs on the register page, a perch on the waiting vine,
 *     a key for the login gate,
 *   - a little pollen puff on every click.
 * On the landing page it starts inside the hero's hive (Hive.astro): it peeks out, crawls out, takes off, then follows.
 * Only for a mouse (hover + fine pointer) and never with prefers-reduced-motion. Text fields keep the real cursor. */
import { bee as wind } from './breeze';

const fine = matchMedia('(hover: hover) and (pointer: fine)');
if (fine.matches && !reduced()) boot();

function boot() {
  const html = document.documentElement;
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

  /* ------------------------------------------------------------ elements */
  const BEE = `<svg viewBox="-20 -16 40 42" width="40" height="42" focusable="false">
    <defs>
      <linearGradient id="bzb-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD36A"/><stop offset=".5" stop-color="#F2A51F"/><stop offset="1" stop-color="#B8650C"/></linearGradient>
      <radialGradient id="bzb-head" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#5A4632"/><stop offset=".6" stop-color="#2A2218"/><stop offset="1" stop-color="#17351F"/></radialGradient>
      <linearGradient id="bzb-wing" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#D3E7F0" stop-opacity=".7"/></linearGradient>
      <clipPath id="bzb-clip"><ellipse cx="-2" cy="1.5" rx="10" ry="7"/></clipPath>
    </defs>
    <g class="bz-key"><path d="M-1 8.5V11" stroke="#4A3A2A" stroke-width="1"/><g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="#4A3A2A" stroke-width="3.6"><circle cx="-1" cy="13.6" r="3"/><path d="M-1 16.6V23.5M-1 20.2h3.6M-1 22.6h2.6"/></g><g fill="none" stroke-linecap="round" stroke="#F6C945" stroke-width="1.7"><circle cx="-1" cy="13.6" r="3"/><path d="M-1 16.6V23.5M-1 20.2h3.6M-1 22.6h2.6"/></g></g>
    <g class="bz-drip"><path d="M-1 10C.8 12.6 1.8 14 -1 16C-3.8 14 -2.8 12.6 -1 10Z" fill="#7EC8E3" stroke="#4FA3C4" stroke-width=".4"/></g>
    <g class="wings">
      <g class="wg w1"><ellipse cx="-3" cy="-6" rx="5.5" ry="5" fill="url(#bzb-wing)" stroke="#5E9248" stroke-opacity=".7" stroke-width=".6"/><ellipse cx="-4.8" cy="-7.8" rx="1.5" ry="2.6" fill="#fff" fill-opacity=".75"/></g>
      <g class="wg w2"><ellipse cx="3.5" cy="-6.5" rx="5" ry="4.5" fill="url(#bzb-wing)" stroke="#5E9248" stroke-opacity=".7" stroke-width=".6"/><ellipse cx="2" cy="-8" rx="1.4" ry="2.4" fill="#fff" fill-opacity=".75"/></g>
    </g>
    <path d="M-6 7.6-7.2 10.6M-2 8.4-2.6 11.6M2.4 7.8 3.8 10.6" stroke="#17351F" stroke-width=".8" stroke-linecap="round" fill="none"/>
    <path d="M-12 1-16 0-12-2Z" fill="#17351F"/>
    <g clip-path="url(#bzb-clip)"><ellipse cx="-2" cy="1.5" rx="10" ry="7" fill="url(#bzb-body)"/><path d="M-6.2-6V9M-.2-6V9.5" stroke="#2A1A0E" stroke-width="3"/><path d="M-12 4.5C-6 8.5 4 8.5 8 3" fill="none" stroke="#5A2E08" stroke-opacity=".28" stroke-width="2"/></g>
    <ellipse cx="-2" cy="1.5" rx="10" ry="7" fill="none" stroke="#7A3B0A" stroke-opacity=".5" stroke-width=".5"/>
    <path d="M-9.4-.6C-6.6-4.2-1.4-4.9 3.2-3.6" fill="none" stroke="#FFF2C0" stroke-opacity=".7" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M12.2-2.6C13.4-5 14.8-5.8 16.6-5.4M13-1C15.2-2.4 17-2.2 18-1.2" fill="none" stroke="#17351F" stroke-width=".6" stroke-linecap="round"/>
    <circle cx="9" cy="1" r="4.6" fill="url(#bzb-head)"/><circle cx="10.4" cy="-.2" r="1.2" fill="#FBFCF5" fill-opacity=".9"/>
  </svg>`;
  const beeEl = document.createElement('div');
  beeEl.className = 'bz-bee';
  beeEl.setAttribute('aria-hidden', 'true');
  beeEl.innerHTML = `<div class="bz-flip">${BEE}</div>`;
  const flip = beeEl.firstElementChild as HTMLElement;
  const dotEl = document.createElement('div');
  dotEl.className = 'bz-dot';
  dotEl.setAttribute('aria-hidden', 'true');
  dotEl.innerHTML = '<i></i>';
  document.body.append(dotEl, beeEl);

  /* ------------------------------------------------------------ pointer state */
  const LINKS = 'a[href], button, [role="button"], summary, label, select, [data-perch], input:is([type="checkbox"], [type="radio"], [type="submit"], [type="button"], [type="range"], [type="file"])';
  const NATIVE = 'input:not([type="checkbox"], [type="radio"], [type="submit"], [type="button"], [type="range"], [type="file"], [type="color"]), textarea, select, [contenteditable=""], [contenteditable="true"]';
  let px = -999, py = -999, seen = false, out = true;
  let over: Element | null = null, link = false, native = false;
  let perch: HTMLElement | null = null;

  const setOut = (v: boolean) => { out = v; html.classList.toggle('bz-out', v); if (!v) kick(); };

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') { html.classList.remove('bz-on'); seen = false; return; }
    px = e.clientX; py = e.clientY;
    dotEl.style.transform = `translate3d(${px}px,${py}px,0)`;
    if (!seen) { seen = true; if (!hatched) { wind.x = px + 16; wind.y = py - 20; } html.classList.add('bz-on'); beeEl.classList.remove('free'); }
    if (out) setOut(false);
    const t = e.target instanceof Element ? e.target : null;
    if (t !== over) {
      over = t;
      native = !!t?.closest(NATIVE);
      link = !native && !!t?.closest(LINKS);
      perch = (t?.closest('[data-perch]') as HTMLElement | null) ?? null;
      html.classList.toggle('bz-native', native);
      dotEl.classList.toggle('is-link', link);
      beeEl.classList.toggle('drip', !!perch?.classList.contains('now'));
    }
    sceneMove(e);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { setOut(true); sceneLeave(); });
  html.addEventListener('pointerleave', () => { setOut(true); sceneLeave(); });
  addEventListener('blur', () => setOut(true));

  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    dotEl.classList.add('is-down');
    wind.vy += 90; // the bee dips, then springs back up
    if (!native) puff(e.clientX, e.clientY);
    sceneDown(e);
  }, { passive: true });
  addEventListener('pointerup', () => dotEl.classList.remove('is-down'), { passive: true });

  function puff(x: number, y: number) {
    for (let i = 0; i < 6; i++) {
      const p = document.createElement('i');
      const a = (i / 6) * Math.PI * 2 + Math.random() * .8, r = 14 + Math.random() * 16;
      p.className = 'bz-puff';
      p.style.cssText = `left:${x}px;top:${y}px;--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r - 6}px`;
      p.addEventListener('animationend', () => p.remove(), { once: true });
      document.body.appendChild(p);
    }
  }

  /* ------------------------------------------------------------ the flight */
  const SPRING = 7, DRAG = 4.2; // lower SPRING = slower to catch up (it was 60 / 10)
  let dir = 1, flapFast = false, hasKey = false;
  let raf = 0, last = 0, t0 = performance.now();
  const hold = () => html.classList.contains('intro-on') || html.classList.contains('gust-in') || !!document.querySelector('.gust');

  /* ------------------------------------------------------------ leaving the hive (landing page only) */
  const hole = document.querySelector<SVGElement>('.hero [data-hive-hole]');
  let hatching = !!hole, hatched = false; // hatching: still in the hive. hatched: it has flown from the hive
  let age = -1, flown = 0; // seconds spent coming out, and seconds in the air since
  // [time, distance of the bee's middle from the middle of the entrance, in bee units, towards the way it faces]
  const STEPS = [[0, -36], [.5, -36], [1.4, -15], [2.3, -15], [2.7, -25], [3.2, -25], [3.9, -11], [4.5, -11], [6.2, 14], [7, 14]];
  const holeBox = () => {
    const r = hole!.getBoundingClientRect();
    return r.width && r.top > 70 && r.bottom < innerHeight && r.left > 0 && r.right < innerWidth ? r : null;
  };

  function release() {
    hatching = false;
    beeEl.classList.remove('in-hive', 'resting');
    beeEl.style.clipPath = '';
    if (age < 0) { beeEl.classList.remove('free'); if (seen) { wind.x = px + 16; wind.y = py - 20; } return; } // never started: behave as usual
    hatched = true;
    wind.vx = dir * 35; wind.vy = -55; // a little hop into the air
    beeEl.classList.add('take-off');
    if (!seen) beeEl.classList.add('free'); // no pointer yet: stay in view and hover by the hive
  }

  function hatchFrame(dt: number) {
    const r = holeBox();
    if (!r) { release(); return; }
    if (age < 0) {
      if (hold()) return; // wait for the intro or page transition to finish
      age = 0;
      beeEl.classList.add('in-hive', 'resting');
    }
    age += dt;
    const start = 1.1; // let the packet land first
    const a = Math.max(0, age - start);
    if (a < 3.9 && seen) dir = px < r.left ? -1 : 1; // come out facing the pointer
    let i = 1;
    while (i < STEPS.length - 1 && STEPS[i][0] < a) i++;
    const [t1, u1] = STEPS[i - 1], [t2, u2] = STEPS[i];
    let e = clamp((a - t1) / (t2 - t1), 0, 1);
    e = e * e * (3 - 2 * e);
    const k = clamp(r.width / 28, .6, 1); // bee size against the entrance
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const crawling = a > 4.5 && a < 6.2;
    wind.x = cx + dir * (u1 + (u2 - u1) * e) * k;
    wind.y = cy + (crawling ? Math.sin(a * 22) * .7 : 0);
    wind.vx = wind.vy = 0;
    beeEl.classList.toggle('resting', a < 6.2); // wings stay folded until it is outside
    beeEl.style.transform = `translate3d(${(wind.x - 20).toFixed(1)}px,${(wind.y - 16).toFixed(1)}px,0) scale(${k.toFixed(3)})`;
    flip.style.transform = dir < 0 ? 'scaleX(-1)' : '';
    // hide whatever is still inside: first only the entrance shows, later everything on the way out does too
    const hx = 20 + (cx - wind.x) / k, hy = 16 + (cy - wind.y) / k, rx = r.width / 2 / k, ry = r.height / 2 / k;
    const n = (v: number) => v.toFixed(1);
    const half = `M${n(hx)} ${n(hy - ry)}A${n(rx)} ${n(ry)} 0 0 ${dir > 0 ? 0 : 1} ${n(hx)} ${n(hy + ry)}`;
    beeEl.style.clipPath = a < 4.5
      ? `path("${half}A${n(rx)} ${n(ry)} 0 0 ${dir > 0 ? 0 : 1} ${n(hx)} ${n(hy - ry)}Z")`
      : `path("${half}V90H${dir > 0 ? 140 : -100}V-70H${n(hx)}Z")`;
    if (a >= 7) release();
  }

  function frame(now: number) {
    raf = 0;
    const dt = Math.min(1 / 30, (now - last) / 1000) || 1 / 60;
    last = now;
    const t = (now - t0) / 1000;

    if (hatching) {
      hatchFrame(dt);
      wind.on = false;
      if (hatching) { sceneFrame(dt); if (!document.hidden) raf = requestAnimationFrame(frame); return; }
    }
    if (hatched) flown += dt;
    // fresh out of the hive it flies gently, and reaches its usual pace over a few seconds
    const pace = hatched ? clamp(flown / 3.5, 0, 1) : 1;
    const spring = 1.2 + (SPRING - 1.2) * pace * pace, drag = 2.2 + (DRAG - 2.2) * pace;
    const home = !seen && hatched ? hole!.getBoundingClientRect() : null;

    // where the bee wants to be
    let tx: number, ty: number;
    if (native) { tx = px + 30; ty = py - 34 + Math.sin(t * 2) * 3; }
    else if (perch && perchNode(perch)) {
      const c = perchNode(perch)!;
      tx = c.x + 17 + Math.cos(t * 3) * 6; ty = c.y - 15 + Math.sin(t * 3.7) * 5;
    } else if (link) { tx = px + 12 + Math.cos(t * 5.2) * 9; ty = py - 17 + Math.sin(t * 5.2) * 6; }
    else { tx = px + 16 + Math.sin(t * 2.1) * 5; ty = py - 20 + Math.sin(t * 4.2) * 3.5; }
    if (home) {
      tx = home.left + home.width / 2 + Math.sin(t * .9) * 46; ty = home.top - 18 + Math.sin(t * 1.8) * 14;
      beeEl.classList.toggle('free', home.bottom > 70 && home.top < innerHeight);
    } else if (!seen) { tx = wind.x; ty = wind.y; }

    // a soft spring: the bee drifts after the pointer and takes a moment to catch up, with a little float at the end
    wind.vx += ((tx - wind.x) * spring - wind.vx * drag) * dt;
    wind.vy += ((ty - wind.y) * spring - wind.vy * drag) * dt;
    wind.x += wind.vx * dt; wind.y += wind.vy * dt;
    wind.on = seen && !out && !native && !hold();

    if (wind.vx > 25) dir = 1; else if (wind.vx < -25) dir = -1;
    const tilt = clamp(wind.vy * .05, -28, 28) * dir;
    beeEl.style.transform = `translate3d(${(wind.x - 20).toFixed(1)}px,${(wind.y - 16).toFixed(1)}px,0) rotate(${tilt.toFixed(1)}deg) scale(${(.92 + .08 * pace).toFixed(3)})`;
    flip.style.transform = dir < 0 ? 'scaleX(-1)' : '';
    const fast = Math.hypot(wind.vx, wind.vy) > 140;
    if (fast !== flapFast) { flapFast = fast; beeEl.style.setProperty('--flap', fast ? '.08s' : '.14s'); }

    sceneFrame(dt);

    // keep running while visible; sleep once the pointer has left and the bee has settled
    if (!document.hidden && (!out || beeEl.classList.contains('free') || Math.hypot(wind.vx, wind.vy) > 4)) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  document.addEventListener('visibilitychange', kick);

  /** The numbered node of a vine step, as a screen point. */
  function perchNode(li: HTMLElement) {
    const n = li.querySelector('.node') ?? li, r = n.getBoundingClientRect();
    return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  }

  /* ------------------------------------------------------------ scene: hero parallax */
  const hero = document.querySelector<HTMLElement>('.hero');
  const layers = hero ? [
    { el: hero.querySelector<HTMLElement>('.sun'), x: -.012, y: .012, scale: 1 },
    { el: hero.querySelector<HTMLElement>('.hill.h1'), x: .008, y: 0, scale: 1.06 },
    { el: hero.querySelector<HTMLElement>('.hill.h2'), x: .014, y: 0, scale: 1.06 },
    { el: hero.querySelector<HTMLElement>('.hill.h3'), x: .022, y: 0, scale: 1.06 },
  ].filter((l) => l.el) : [];
  let gx = 0, gy = 0, sx = 0, sy = 0; // goal and shown pointer position, -1 to 1
  layers.forEach((l) => { if (l.scale !== 1) { l.el!.style.transformOrigin = '50% 100%'; l.el!.style.scale = String(l.scale); } });

  /* ------------------------------------------------------------ scene: eggs on the register page */
  const eggs = Array.from(document.querySelectorAll<SVGGElement>('.nest .egg'));
  const cool = new WeakMap<Element, number>();
  const eggVisible = (g: Element) => parseFloat(getComputedStyle(g).opacity) > .6;
  const eggRect = (g: Element) => g.getBoundingClientRect();

  /* ------------------------------------------------------------ scene: the login gate */
  const gates = Array.from(document.querySelectorAll<SVGElement>('.gate'));

  function sceneMove(e: PointerEvent) {
    if (hero) {
      const r = hero.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) { gx = (e.clientX / innerWidth) * 2 - 1; gy = (e.clientY / innerHeight) * 2 - 1; }
    }
    if (eggs.length) {
      const now = performance.now();
      for (const g of eggs) {
        if (!eggVisible(g) || now < (cool.get(g) ?? 0)) continue;
        const r = eggRect(g);
        if (Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) < Math.max(r.width, 44) * .95) {
          cool.set(g, now + 1700);
          g.classList.add('go');
          setTimeout(() => g.classList.remove('go'), 950);
        }
      }
    }
    if (gates.length) {
      let near = false;
      for (const s of gates) {
        if (s.getAttribute('data-stage') !== '0') continue;
        const r = s.getBoundingClientRect();
        if (!r.width) continue;
        if (e.clientX > r.left + r.width * .25 && e.clientX < r.left + r.width * .75 && e.clientY > r.top + r.height * .38 && e.clientY < r.bottom) near = true;
      }
      if (near !== hasKey) { hasKey = near; beeEl.classList.toggle('key', near); }
    }
  }
  function sceneLeave() { gx = 0; gy = 0; if (hasKey) { hasKey = false; beeEl.classList.remove('key'); } }
  function sceneDown(e: PointerEvent) {
    for (const g of eggs) {
      if (!eggVisible(g)) continue;
      const r = eggRect(g), pad = 8;
      if (e.clientX > r.left - pad && e.clientX < r.right + pad && e.clientY > r.top - pad && e.clientY < r.bottom + pad) {
        g.classList.remove('go', 'tap');
        void (g as unknown as SVGGraphicsElement & { getBBox(): DOMRect }).getBBox(); // restart the animation
        g.classList.add('tap');
        setTimeout(() => g.classList.remove('tap'), 800);
        break;
      }
    }
  }
  function sceneFrame(dt: number) {
    if (!layers.length) return;
    const k = 1 - Math.exp(-dt * 4);
    sx += (gx - sx) * k; sy += (gy - sy) * k;
    if (Math.abs(gx - sx) < .001 && Math.abs(gy - sy) < .001 && !gx && !gy) { sx = sy = 0; }
    const W = innerWidth;
    for (const l of layers) l.el!.style.translate = `${(sx * l.x * W).toFixed(1)}px ${(sy * l.y * W).toFixed(1)}px`;
  }

  if (hatching) kick(); // it comes out on its own, mouse moved or not

  // a page can be restored from the back/forward cache with the pointer somewhere else
  addEventListener('pageshow', (e) => { if (e.persisted) setOut(true); });
}