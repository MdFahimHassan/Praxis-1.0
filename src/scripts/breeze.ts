/* The breeze: the cursor bee beats its wings and pushes nearby petals.
 * cursor.ts keeps `bee` up to date every frame; the petal canvases (Ambient.astro, scene-petals.ts) call `blow` for each petal
 * and then move the petal by its own extra velocity (bx, by), which fades out with `settle`. */
export const bee = { x: -999, y: -999, vx: 0, vy: 0, on: false };

export interface Pushed { bx: number; by: number; a: number }

const RADIUS = 125;
const MAX = 380;

/** Add the bee's wing wash to a petal at screen position (px, py). Call once per petal per frame, before `settle`. */
export function blow(p: Pushed, px: number, py: number, dt: number) {
  if (!bee.on) return;
  const dx = px - bee.x, dy = py - bee.y, d2 = dx * dx + dy * dy;
  if (d2 > RADIUS * RADIUS) return;
  const d = Math.sqrt(d2) || 1, f = 1 - d / RADIUS, k = f * f;
  const sp = Math.hypot(bee.vx, bee.vy);
  const radial = 9 + Math.min(sp, 900) * .02; // even a hovering bee stirs the air a little
  p.bx += (bee.vx * .094 + (dx / d) * radial) * k * dt * 9;
  p.by += (bee.vy * .094 + (dy / d) * radial) * k * dt * 9;
  p.a += k * dt * (1.5 + sp * .004) * (dx >= 0 ? 1 : -1); // and the petal tumbles
  const m = Math.hypot(p.bx, p.by);
  if (m > MAX) { p.bx *= MAX / m; p.by *= MAX / m; }
}

/** Let the push die away. Returns nothing; the caller adds (bx, by) * dt to the petal's position. */
export function settle(p: Pushed, dt: number) {
  const k = Math.exp(-dt * 1.7);
  p.bx *= k; p.by *= k;
  if (Math.abs(p.bx) < .05) p.bx = 0;
  if (Math.abs(p.by) < .05) p.by = 0;
}