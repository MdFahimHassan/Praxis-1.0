/* Tapering bark branches for the account scenes.
 * A branch is a cubic curve with a width at each end. It is cut into short quads along the curve and each quad is filled
 * with the same bark image the sprint branch uses (public/wood-h.svg), turned to follow the curve, so the grain bends with it
 * and the wood thins out toward the tip. */
export type Pts = [number, number, number, number, number, number, number, number];

export const bez = (p: Pts, t: number): [number, number] => {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p[0] + b * p[2] + c * p[4] + d * p[6], a * p[1] + b * p[3] + c * p[5] + d * p[7]];
};
export const tangent = (p: Pts, t: number): [number, number] => {
  const u = 1 - t;
  const x = 3 * u * u * (p[2] - p[0]) + 6 * u * t * (p[4] - p[2]) + 3 * t * t * (p[6] - p[4]);
  const y = 3 * u * u * (p[3] - p[1]) + 6 * u * t * (p[5] - p[3]) + 3 * t * t * (p[7] - p[5]);
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
};
export const widthAt = (w: [number, number], t: number, pw = 1) => w[0] + (w[1] - w[0]) * Math.pow(t, pw);

/** Parameter where the curve passes a given x (curve must run one way in x). */
export function tAtX(p: Pts, x: number): number {
  let lo = 0, hi = 1;
  const dir = p[6] > p[0] ? 1 : -1;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if ((bez(p, m)[0] - x) * dir < 0) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}

/** A small twig growing from a parent branch at t, pointing at `deg` (screen degrees, -90 is straight up). */
export function twigAt(parent: Pts, w: [number, number], t: number, deg: number, len: number, pw = 1) {
  const [x, y] = bez(parent, t);
  const wp = widthAt(w, t, pw);
  const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const bend = deg < -90 ? 5 : -5; // lean slightly toward the vertical like a real shoot
  const p: Pts = [x, y, x + c * len * .35 + bend * .3, y + s * len * .35, x + c * len * .7 + bend, y + s * len * .7, x + c * len, y + s * len];
  return { p, w: [Math.min(7, Math.max(3.2, wp * .5)), 2] as [number, number], deg, at: (f: number) => bez(p, f), end: [p[6], p[7]] as [number, number] };
}

export interface Seg { tf: string; d: string; q: number; caps: { cx: number; cy: number; r: number; q: number }[] }

export function ribbon(p: Pts, w: [number, number], pw = 1, n = 18, capStart = false, capEnd = true): Seg[] {
  const P: [number, number][] = [], W: number[] = [], L: [number, number][] = [], R: [number, number][] = [], S: number[] = [];
  let s = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n, pt = bez(p, t), [tx, ty] = tangent(p, t), wd = widthAt(w, t, pw);
    P.push(pt); W.push(wd);
    L.push([pt[0] - ty * wd / 2, pt[1] + tx * wd / 2]);
    R.push([pt[0] + ty * wd / 2, pt[1] - tx * wd / 2]);
    if (i) s += Math.hypot(pt[0] - P[i - 1][0], pt[1] - P[i - 1][1]);
    S.push(s);
  }
  const f = (v: number) => +v.toFixed(2);
  const out: Seg[] = [];
  for (let i = 0; i < n; i++) {
    const [x0, y0] = P[i], a = Math.atan2(P[i + 1][1] - y0, P[i + 1][0] - x0), cs = Math.cos(a), sn = Math.sin(a);
    const flip = cs < 0; // heading left: mirror so the light side of the bark stays on top
    const loc = (X: number, Y: number): [number, number] => {
      const dx = X - x0, dy = Y - y0, ly = -dx * sn + dy * cs;
      return [f(dx * cs + dy * sn + S[i]), f(flip ? -ly : ly)];
    };
    const c = [L[i], L[i + 1], R[i + 1], R[i]].map(([X, Y]) => loc(X, Y));
    const d = `M${c[0]}L${c[1]}L${c[2]}L${c[3]}Z`;
    const q = Math.min(32, Math.max(2, Math.ceil(Math.max(W[i], W[i + 1]))));
    const caps: Seg['caps'] = [];
    if (i === 0 && capStart) { const [cx, cy] = loc(P[0][0], P[0][1]); caps.push({ cx, cy, r: f(W[0] / 2), q: Math.min(32, Math.max(2, Math.ceil(W[0]))) }); }
    if (i === n - 1 && capEnd) { const [cx, cy] = loc(P[n][0], P[n][1]); caps.push({ cx, cy, r: f(W[n] / 2), q: Math.min(32, Math.max(2, Math.ceil(W[n]))) }); }
    out.push({ tf: `translate(${f(x0)} ${f(y0)}) rotate(${f((a * 180) / Math.PI)})${flip ? ' scale(1 -1)' : ''} translate(${-f(S[i])} 0)`, d, q, caps });
  }
  return out;
}