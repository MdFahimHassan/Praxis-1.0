// Shared helpers for drawn-by-hand looking plants: a wobbly centre line, and a tapered ribbon around it.
// Runs at build time (Astro frontmatter) for the finished plant and in the browser while a limb grows,
// so a stem looks the same whether it is static or growing with the scroll.

export type Pt = { x: number; y: number };

/** The five numbers that describe a limb: cubic bezier (8 numbers), then widths and wobble. */
export type Limb = {
  b: [number, number, number, number, number, number, number, number];
  w0: number; // width at the base
  w1: number; // width at the tip
  wobble?: number; // sideways drift in px
  seed?: number;
};

const STEPS = 44;

/** Points along the bezier with a gentle, seeded wobble (same maths as the root system under Roles). */
export function sample(l: Limb, steps = STEPS): Pt[] {
  const [ax, ay, bx, by, cx, cy, dx, dy] = l.b;
  const wob = l.wobble ?? 0, phase = (l.seed ?? 1) * 1.7;
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    const k0 = u * u * u, k1 = 3 * u * u * t, k2 = 3 * u * t * t, k3 = t * t * t;
    const n = Math.sin(Math.PI * t) * wob * (Math.sin(t * 11 + phase) + .5 * Math.sin(t * 27 + phase * 2));
    out.push({ x: k0 * ax + k1 * bx + k2 * cx + k3 * dx + n * .6, y: k0 * ay + k1 * by + k2 * cy + k3 * dy + n });
  }
  return out;
}

const f = (n: number) => (Math.round(n * 10) / 10).toString();

/** A smooth open curve through points, using the midpoints as anchors (no kinks). */
function smooth(p: Pt[]): string {
  let d = '';
  for (let i = 1; i < p.length - 1; i++) {
    d += `Q${f(p[i].x)} ${f(p[i].y)} ${f((p[i].x + p[i + 1].x) / 2)} ${f((p[i].y + p[i + 1].y) / 2)}`;
  }
  return d + `L${f(p[p.length - 1].x)} ${f(p[p.length - 1].y)}`;
}

/**
 * Tapered ribbon for the first `p` (0 to 1) of a limb.
 * While it is still growing the tip stays hair-fine and swells behind it, like a real shoot.
 * `off` shifts the ribbon sideways (in widths) and `k` scales its width: used for the light streak on a stem.
 */
export function ribbon(l: Limb, p = 1, off = 0, k = 1, pts: Pt[] = sample(l)): string {
  if (p <= 0) return '';
  const n = pts.length - 1, head = Math.min(1, p) * n;
  const last = Math.floor(head), frac = head - last;
  const use: Pt[] = pts.slice(0, last + 1);
  if (frac > 1e-3 && last < n) use.push({ x: pts[last].x + (pts[last + 1].x - pts[last].x) * frac, y: pts[last].y + (pts[last + 1].y - pts[last].y) * frac });
  if (use.length < 2) return '';
  const grown = p >= 1;
  const left: Pt[] = [], right: Pt[] = [];
  use.forEach((a, i) => {
    const prev = use[Math.max(0, i - 1)], next = use[Math.min(use.length - 1, i + 1)];
    let tx = next.x - prev.x, ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len; ty /= len;
    const nx = -ty, ny = tx;
    const t = Math.min(1, i / n);
    let w = l.w0 + (l.w1 - l.w0) * Math.pow(t, .7);
    if (!grown) w *= Math.min(1, .22 + (use.length - 1 - i) / 10);
    // ease the very end to a point so the tip is never blunt
    const endIn = use.length - 1 - i;
    if (grown && endIn < 3) w *= .45 + .18 * endIn;
    w *= k;
    const c = off * (l.w0 + (l.w1 - l.w0) * Math.pow(t, .7));
    left.push({ x: a.x + nx * (c + w / 2), y: a.y + ny * (c + w / 2) });
    right.push({ x: a.x + nx * (c - w / 2), y: a.y + ny * (c - w / 2) });
  });
  const tip = use[use.length - 1];
  const r = right.reverse();
  return `M${f(left[0].x)} ${f(left[0].y)}${smooth(left)}L${f(tip.x)} ${f(tip.y)}L${f(r[0].x)} ${f(r[0].y)}${smooth(r)}Z`;
}

/** The light streak down one side of a limb, which turns a flat shape into a round stem. */
export const streak = (l: Limb, p = 1, pts?: Pt[]) => ribbon(l, p, -.2, .28, pts);

/** `data-limb` text for a limb, so the browser can redraw it while it grows. */
export const pack = (l: Limb) => [...l.b, l.w0, l.w1, l.wobble ?? 0, l.seed ?? 1].join(' ');
export const unpack = (s: string): Limb => {
  const v = s.split(' ').map(Number);
  return { b: v.slice(0, 8) as Limb['b'], w0: v[8], w1: v[9], wobble: v[10], seed: v[11] };
};

/** Browser side: grow the limb `el` (a path with data-limb) to p. Its streak is the next sibling path. */
export function paint(el: SVGPathElement, p: number, cache = new WeakMap<Element, { l: Limb; pts: Pt[] }>()) {
  let c = cache.get(el);
  if (!c) { const l = unpack(el.dataset.limb!); c = { l, pts: sample(l) }; cache.set(el, c); }
  el.setAttribute('d', ribbon(c.l, p, 0, 1, c.pts));
  const hi = el.nextElementSibling as SVGPathElement | null;
  if (hi?.classList.contains('limb-hi')) hi.setAttribute('d', streak(c.l, p, c.pts));
}

/** A small seeded random generator, so forks and leaves come out the same on every build. */
export function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** Point and heading on a sampled limb, `t` from 0 to 1. */
export function at(pts: Pt[], t: number) {
  const i = Math.min(pts.length - 2, Math.max(0, Math.round(t * (pts.length - 1))));
  const a = pts[i], b = pts[i + 1];
  return { x: a.x, y: a.y, heading: Math.atan2(b.y - a.y, b.x - a.x) };
}