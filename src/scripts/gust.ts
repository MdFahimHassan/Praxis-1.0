import { reduced } from '../lib/calm';
import { fontsReady } from '../lib/fonts';
/* "Gust" page transition.
 *
 * A giant leaf leads a wall of sakura petals across the screen, a blossom-pink mist follows it and covers the page,
 * the next page loads under the cover, then the mist wipes away and the petals carry on off the right edge.
 * Every page is a full page load, so this is a cover-and-reveal handoff and not a router:
 *   phase A (old page, 0.9 s)  u 0 -> 1.3   cover; at u = 1.3 the title is stored in sessionStorage and we navigate
 *   phase B (new page, 1.0 s)  u 1.3 -> 3.25 held cover is redrawn at once (the <head> script already painted a plain pink cover), then it lifts
 * Everything on screen is placed from one wind coordinate `u` (see Stage.draw). No dependencies, canvas + 3 SVG leaves.
 * The inline script in Base.astro's <head> and the `gust-in` rules in global.css are the "no flash" half of this file.
 */
import { petalSprites, leafSprites, canBlur, LEAF_PATH } from './petal-sprites';

const KEY = 'gust';
const A_MS = 900, B_MS = 1000;
const U_COVER = 1.3, U_END = 3.25;
const FONT_WAIT = 3000, FONT_DEADLINE = 4500; // longest the cover waits for fonts; the second is from page start, inside the 5 s timer in Base.astro
const F_FRAC = .3; // mist feather, as a share of the screen width
const PEAK = 1; // mist alpha when fully covered: opaque, so nothing of the page shows through
const html = document.documentElement;

/* ---------------------------------------------------------------- helpers */
const calm = () => reduced();
const ease = (p: number) => -(Math.cos(Math.PI * Math.min(1, Math.max(0, p))) - 1) / 2; // easeInOutSine
const smooth = (p: number) => { const t = Math.min(1, Math.max(0, p)); return t * t * (3 - 2 * t); };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const store = {
  get: () => { try { return sessionStorage.getItem(KEY); } catch { return null; } },
  set: (v: string) => { try { sessionStorage.setItem(KEY, v); } catch { /* storage blocked: the reveal just will not play */ } },
  del: () => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } },
};
const cssVar = (name: string): [number, number, number] => {
  const raw = getComputedStyle(html).getPropertyValue(name).trim().replace('#', '');
  const h = raw.length === 3 ? raw.replace(/./g, '$&$&') : raw;
  const n = parseInt(h, 16);
  return Number.isNaN(n) ? [250, 222, 229] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/* ---------------------------------------------------------------- routes */
export type Group = 'public' | 'auth' | 'portal';
/** login, register and waiting share the scene panel; the portal is everything behind sign-in; the rest is the public site. */
export const groupOf = (path: string): Group => {
  const p = path.replace(/\/+$/, '') || '/';
  if (/^\/(login|register|waiting)$/.test(p)) return 'auth';
  if (/^\/(dashboard|account|help|journey|week|library|garden|mentor|demo-day)(\/|$)/.test(p)) return 'portal';
  return 'public';
};
/** Gust only when the page crosses between public, auth and portal. Inside a group the page just loads. */
export const wantsGust = (from: string, to: string) => groupOf(from) !== groupOf(to);

/* ---------------------------------------------------------------- sprites (built once, on idle) */
const LEAF_COLORS = ['#2F6B2F', '#6FA354', '#4C8C3F'];
const NEAR_PX = 160, NEAR_BLUR = 5;
type Art = { img: HTMLCanvasElement; m: number }; // m: how much bigger than its nominal size the canvas is (blur margin)
let art: { far: Art[]; near: Art[] } | null = null;
const getArt = () => {
  if (art) return art;
  const wrap = (cs: HTMLCanvasElement[], size: number): Art[] => cs.map((img) => ({ img, m: img.width / size }));
  art = {
    far: [...wrap(petalSprites(72), 72), ...wrap(leafSprites(LEAF_COLORS), 72)], // 0-1 petals, 2-4 leaves
    near: wrap(petalSprites(NEAR_PX, canBlur() ? NEAR_BLUR : 0), NEAR_PX),
  };
  return art;
};
let fontReady = false;
const fontP = (): Promise<unknown> => fontsReady().then((ok) => { if (ok) fontReady = true; });
const idle = (fn: () => void) => ('requestIdleCallback' in window ? (window as any).requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 200));

/* ---------------------------------------------------------------- the stage */
type Layer = { k: number; amp: number; alpha: number; mix: number; size: [number, number] };
const LAYERS: Layer[] = [
  { k: .9, amp: 14, alpha: .8, mix: .5, size: [8, 13] },
  { k: 1.05, amp: 26, alpha: .92, mix: .4, size: [15, 24] },
  { k: 1.3, amp: 70, alpha: .88, mix: .1, size: [46, 86] },
];
type Petal = { img: HTMLCanvasElement; h: number; k: number; off: number; y0: number; ph: number; fq: number; amp: number; r: number; spin: number; ph2: number; al: number };
const LEAVES = [ // tip x = u*W*k + dx*W; the big one leads
  { k: 1.62, dx: -.04, rot: -16, y: .5, w: 1, color: 'var(--leaf)' },
  { k: 1.9, dx: -.06, rot: 14, y: .2, w: .5, color: '#6FA354' },
  { k: 1.45, dx: -.12, rot: -30, y: .82, w: .62, color: '#2F6B2F' },
];

class Stage {
  root = document.createElement('div');
  canvas = document.createElement('canvas');
  ctx = this.canvas.getContext('2d')!;
  leaves: SVGSVGElement[] = [];
  W = 0; H = 0; R = 1;
  groups: Petal[][] = [[], [], []];
  mist = cssVar('--gust-mist'); glow = cssVar('--marigold'); ink = cssVar('--forest');
  private onResize = () => this.resize();

  constructor(public title: string) {
    this.root.className = 'gust';
    this.root.setAttribute('aria-hidden', 'true');
    this.root.appendChild(this.canvas);
    const ns = 'http://www.w3.org/2000/svg';
    for (const l of LEAVES) {
      const s = document.createElementNS(ns, 'svg');
      s.setAttribute('viewBox', '0 -30 100 60');
      s.setAttribute('focusable', 'false');
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', LEAF_PATH);
      p.setAttribute('style', `fill:${l.color}`);
      const rib = document.createElementNS(ns, 'path');
      rib.setAttribute('d', 'M4 0Q50 -3 94 -1');
      rib.setAttribute('style', 'fill:none;stroke:var(--mist);stroke-opacity:.4;stroke-width:1.6;stroke-linecap:round');
      s.append(p, rib);
      this.root.appendChild(s);
      this.leaves.push(s);
    }
    document.body.appendChild(this.root);
    this.resize();
    addEventListener('resize', this.onResize);
  }

  resize() {
    this.W = this.root.clientWidth || innerWidth; this.H = this.root.clientHeight || innerHeight;
    this.R = Math.min(devicePixelRatio || 1, this.W < 700 ? 1.5 : 2);
    this.canvas.width = Math.round(this.W * this.R); this.canvas.height = Math.round(this.H * this.R);
    const big = Math.max(this.W, .9 * this.H) * 1.05;
    this.leaves.forEach((s, i) => { const w = big * LEAVES[i].w; s.style.width = `${w}px`; s.style.height = `${w * .6}px`; });
  }

  /** New random petals, all starting off-screen left. */
  scatter() {
    const { W, H } = this, a = getArt(), n = W < 700 ? 48 : 120, scale = Math.min(1.2, Math.max(.55, W / 1100));
    this.groups = [[], [], []];
    for (let i = 0; i < n; i++) {
      const roll = Math.random(), li = roll < .5 ? 0 : roll < .9 ? 1 : 2, L = LAYERS[li];
      const near = li === 2;
      const sp = near ? a.near[Math.floor(Math.random() * 2)] : a.far[Math.random() < .16 ? 2 + Math.floor(Math.random() * 3) : Math.floor(Math.random() * 2)];
      const h = rnd(L.size[0], L.size[1]) * (near ? scale : 1);
      this.groups[li].push({
        img: sp.img, h: h * sp.m, k: L.k, al: L.alpha, amp: L.amp * (near ? scale : 1),
        off: Math.pow(Math.random(), 1.15) * 1.4 * W + h * sp.m + 24,
        y0: rnd(-.05, 1.05) * H, ph: rnd(0, 6.28), fq: rnd(3, 8), r: rnd(0, 6.28), spin: rnd(-8, 8) * (near ? .45 : 1), ph2: rnd(0, 6.28),
      });
    }
  }

  pf = 1; // petal opacity, so petals are gone at the page swap and fade back in after it (see draw)
  pulse = 1; // slow breathing of the glow while waiting for a slow page

  private petals(list: Petal[], u: number) {
    const { ctx, W, R } = this;
    if (this.pf <= .01) return;
    for (const p of list) {
      const x = u * W * p.k - p.off;
      if (x < -p.h * 1.5 || x > W + p.h * 1.5) continue;
      const y = p.y0 + Math.sin(p.ph + u * p.fq) * p.amp;
      const rot = p.r + u * p.spin, c = Math.cos(rot), s = Math.sin(rot);
      const sx = .35 + .65 * Math.abs(Math.cos(p.ph2 + u * p.spin * 1.7)); // turning edge-on
      ctx.setTransform(c * sx * R, s * sx * R, -s * R, c * R, x * R, y * R);
      ctx.globalAlpha = p.al * this.pf;
      ctx.drawImage(p.img, -p.h, -p.h, p.h * 2, p.h * 2);
    }
    ctx.globalAlpha = 1;
  }

  /** Mist opacity at x as a share of the peak (0 to 1). */
  private cover(x: number, xT: number, xL: number, F: number) {
    return Math.max(0, Math.min(1, (x - xT) / F, (xL - x) / F));
  }

  /** Draw everything for wind position u. `reveal` is phase B (the trailing edge of the mist moves). */
  draw(u: number, reveal: boolean) {
    const { ctx, W, H, R } = this, F = F_FRAC * W;
    ctx.setTransform(R, 0, 0, R, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const xL = u * W, xT = reveal ? (u - U_COVER) * W - F : -F;
    // The page swap is a blank moment we cannot paint through, so no petal may be on screen across it: they thin out over the
    // last stretch of phase A and come back over the first stretch of phase B. Title and glow are identical on both sides (see the gust-in CSS).
    this.pf = reveal ? smooth((u - U_COVER) / .2) : 1 - smooth((u - 1.1) / .2);
    this.petals(this.groups[0], u);

    // mist: transparent at both edges, peak between; if the band is narrower than two feathers it never reaches the peak
    const w = xL - xT;
    const mid = this.cover(W / 2, xT, xL, F);
    if (w > 0) {
      ctx.setTransform(R, 0, 0, R, 0, 0);
      const g = ctx.createLinearGradient(xT, 0, xL, 0), [r, gr, b] = this.mist, c = (a: number) => `rgba(${r},${gr},${b},${a})`;
      if (w >= 2 * F) { g.addColorStop(0, c(0)); g.addColorStop(F / w, c(PEAK)); g.addColorStop(1 - F / w, c(PEAK)); g.addColorStop(1, c(0)); }
      else { g.addColorStop(0, c(0)); g.addColorStop(.5, c(PEAK * w / (2 * F))); g.addColorStop(1, c(0)); }
      ctx.fillStyle = g;
      ctx.fillRect(Math.max(0, xT), 0, Math.min(W, xL) - Math.max(0, xT), H);
      if (mid > 0) { // warm marigold glow in the middle while covered
        const [gr0, gg, gb] = this.glow, rad = Math.max(W, H) * .5;
        const rg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, rad);
        rg.addColorStop(0, `rgba(${gr0},${gg},${gb},${.34 * mid * this.pulse})`); rg.addColorStop(1, `rgba(${gr0},${gg},${gb},0)`);
        ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
      }
    }
    this.petals(this.groups[1], u);

    const ta = reveal ? 1 - smooth((u - 1.45) / .5) : mid; // title: fades in with the cover, out between u 1.45 and 1.95
    if (ta > .01 && fontReady && this.title) this.drawTitle(ta);
    this.petals(this.groups[2], u);

    // leaves: transform only. translate3d puts the tip at u*W*k + dx*W, rotate pivots on the tip (transform-origin 100% 50%)
    const big = Math.max(W, .9 * H) * 1.05;
    this.leaves.forEach((s, i) => {
      const l = LEAVES[i], lw = big * l.w, tip = u * W * l.k + l.dx * W;
      s.style.transform = `translate3d(${tip - lw}px,${l.y * H - lw * .3}px,0) rotate(${l.rot + Math.sin(u * 7 + i) * 2.5}deg)`;
    });
    if (reveal && this.leaves[0].style.visibility !== 'hidden') this.leaves.forEach((s) => (s.style.visibility = 'hidden')); // they left for good in phase A
  }

  private drawTitle(alpha: number) {
    const { ctx, W, H, R } = this, fs = Math.min(84, Math.max(34, W * .06));
    ctx.setTransform(R, 0, 0, R, 0, 0);
    ctx.font = `400 ${fs}px "Young Serif", Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lines: string[] = []; let cur = '';
    for (const word of this.title.split(' ')) {
      const t = cur ? `${cur} ${word}` : word;
      if (cur && ctx.measureText(t).width > W * .84) { lines.push(cur); cur = word; } else cur = t;
    }
    lines.push(cur);
    const [r, g, b] = this.ink, lh = fs * 1.15, y0 = H / 2 - ((lines.length - 1) * lh) / 2;
    ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
    lines.forEach((t, i) => ctx.fillText(t, W / 2, y0 + i * lh));
  }

  destroy() { removeEventListener('resize', this.onResize); this.root.remove(); }
}

/* ---------------------------------------------------------------- the run */
let stage: Stage | null = null;
let raf = 0, last = 0, busy = false, leaving = false;
let loop: ((dt: number) => boolean) | null = null; // returns false when finished
let hardStop = 0;
let runId = 0; // bumped by teardown, so a reveal that is still waiting knows it was cancelled

const frame = (now: number) => {
  raf = 0;
  if (!loop) return;
  const dt = Math.min(100, now - last); // a long stall (hidden tab, slow device) cannot jump the animation
  last = now;
  if (loop(dt)) raf = requestAnimationFrame(frame);
};
const play = (fn: (dt: number) => boolean) => { loop = fn; last = performance.now(); if (!raf && !document.hidden) raf = requestAnimationFrame(frame); };

/** Remove everything and forget the handoff. Safe to call any time. */
function teardown() {
  cancelAnimationFrame(raf); raf = 0; loop = null;
  clearTimeout(hardStop);
  runId++;
  stage?.destroy(); stage = null;
  busy = false; leaving = false;
  html.classList.remove('gust-in', 'gust-held');
  store.del();
}

function focusPage() {
  const t = document.querySelector<HTMLElement>('#panel') ?? document.querySelector<HTMLElement>('h1');
  const a = document.activeElement;
  if (!t || (a && a !== document.body && a !== html)) return; // somebody already has focus, leave it
  if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
  t.focus({ preventScroll: true });
}

/** Phase A: cover the old page, then load the new one. */
function start(url: string, title: string, replace: boolean) {
  let s: Stage;
  try { s = new Stage(title); s.scatter(); } catch { return void (replace ? location.replace(url) : location.assign(url)); }
  stage = s; busy = true;
  fontP();
  try { fetch(url, { credentials: 'same-origin' }).catch(() => {}); } catch { /* the load overlaps the animation when it can */ }
  let el = 0, sent = false;
  s.draw(0, false);
  play((dt) => {
    el += dt;
    let u: number;
    if (el < A_MS) u = U_COVER * ease(el / A_MS);
    else { u = U_COVER + (el - A_MS) / 1000 * .07; s.pulse = 1 + .06 * Math.sin((el - A_MS) / 400); } // waiting for a slow load: keep drifting, the glow breathes
    s.draw(u, false);
    if (el >= A_MS && !sent) {
      sent = true; leaving = true;
      store.set(JSON.stringify({ title, t: Date.now() }));
      replace ? location.replace(url) : location.assign(url);
    }
    return true;
  });
}

/** Phase B: runs on the new page as soon as the script is up. */
async function reveal(title: string) {
  busy = true;
  const run = runId;
  // Hold the plain cover from <head> until all three fonts are ready. The stage is only built afterwards, so its leaves never sit on the cover.
  const limit = Math.max(0, Math.min(FONT_WAIT, FONT_DEADLINE - performance.now()));
  await Promise.race([fontP(), new Promise((r) => setTimeout(r, limit))]);
  if (run !== runId) return; // cancelled while waiting
  const s = (stage = new Stage(title));
  hardStop = window.setTimeout(teardown, 4000);
  s.scatter();
  s.draw(U_COVER, true); // the held state: the pink cover from <head> is already up, so this joins it seamlessly
  html.classList.add('gust-held'); // same frame: the CSS title steps aside for the one on the canvas
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  if (stage !== s) return;
  html.classList.remove('gust-in', 'gust-held'); // our canvas now carries the cover
  let el = 0;
  play((dt) => {
    el += dt;
    s.draw(U_COVER + (U_END - U_COVER) * ease(el / B_MS), true);
    if (el < B_MS) return true;
    teardown();
    focusPage();
    return false;
  });
}

/* ---------------------------------------------------------------- public API */
const introPlaying = () => html.classList.contains('intro-on');
const canGust = () => !calm() && !busy && !introPlaying() && !!document.body;

/**
 * Navigate with the gust when the route change deserves it (see groupOf). `force` gusts anyway (sign-out).
 * Use this from scripts instead of location.assign / location.replace.
 */
export function go(url: string, title: string, opts: { replace?: boolean; force?: boolean } = {}) {
  const to = new URL(url, location.href);
  const plain = () => (opts.replace ? location.replace(to.href) : location.assign(to.href));
  if (calm() || introPlaying()) return plain();
  if (busy) teardown(); // a reveal is still playing (fast redirect): drop it and cover again
  if (!opts.force && !wantsGust(location.pathname, to.pathname)) return plain();
  start(to.href, title, !!opts.replace);
}

/* ---------------------------------------------------------------- wiring */
const linkTitle = (a: HTMLAnchorElement) => (a.dataset.gustTitle || a.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Praxis';

document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!a || a.closest('[data-no-gust]') || a.hasAttribute('download')) return;
  if (a.target && a.target !== '_self') return;
  if (!/^https?:$/.test(a.protocol) || a.origin !== location.origin) return; // mailto, tel, other sites
  if (a.pathname === location.pathname && a.search === location.search) return; // #hash links and the current page
  if (calm() || introPlaying() || !wantsGust(location.pathname, a.pathname)) return;
  e.preventDefault();
  if (busy) return; // already on its way
  start(a.href, linkTitle(a), false);
});

addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !busy) return;
  if (leaving) window.stop(); // abort the page that is still loading
  teardown();
});
addEventListener('pagehide', () => { if (!leaving) teardown(); }); // navigated away by other means; our own exit keeps the cover up until the new page takes over
addEventListener('pageshow', (e) => { if (e.persisted) teardown(); }); // back/forward from the bfcache: never a cover, never a reveal
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (loop && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
});

/* ---------------------------------------------------------------- boot */
(function boot() {
  const raw = store.get();
  const covered = html.classList.contains('gust-in');
  if (!raw && !covered) { idle(() => { getArt(); fontP(); }); return; } // ordinary load: warm up the sprites and the font
  let d: { title?: string; t?: number } | null = null;
  try { d = raw ? JSON.parse(raw) : null; } catch { /* treated as no handoff */ }
  const nav = performance.getEntriesByType?.('navigation')?.[0] as PerformanceNavigationTiming | undefined;
  const fresh = !!d && typeof d.t === 'number' && Date.now() - d.t < 8000 && Date.now() - d.t >= 0;
  if (!fresh || !covered || calm() || introPlaying() || nav?.type === 'back_forward') { // the intro already covers the page; back/forward never plays a reveal
    html.classList.remove('gust-in', 'gust-held'); store.del(); return;
  }
  reveal(d!.title || '').catch(() => teardown());
})();