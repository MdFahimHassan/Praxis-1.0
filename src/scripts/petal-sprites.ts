/* Shared canvas sprites: the notched sakura petal (scene-petals.ts, gust.ts) and the leaf outline (Kit.astro, gust.ts).
 * Sprites are painted once into small canvases and then stamped with drawImage. */

/** The leaf outline used everywhere. viewBox "0 -30 100 60", base at 0,0, tip points right at 100,-1. */
export const LEAF_PATH = 'M0 0C5 -17 24 -31 50 -29C72 -27 90 -15 100 -1C89 8 70 23 47 28C23 32 5 17 0 0Z';

const PETAL = 'M0 -1C.78 -.96 .96 .15 .13 .94L0 .74L-.13 .94C-.96 .15 -.78 -.96 0 -1Z';

/** True when canvas2d supports ctx.filter (Safari does not). */
export const canBlur = (): boolean => typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;

/**
 * Two petal sprites (light and deep tip). `size` is the nominal square size in px (72 = the original sprite).
 * With `blur`, the canvas grows by a margin so the soft edge is not cut off; compare canvas.width with `size` to know the margin.
 */
export function petalSprites(size = 72, blur = 0): HTMLCanvasElement[] {
  const margin = blur ? Math.ceil(blur * 3) : 0;
  return ['#FFC9D6', '#F7A8BD'].map((tip) => {
    const c = document.createElement('canvas');
    c.width = c.height = size + margin * 2;
    const g = c.getContext('2d')!;
    if (blur && canBlur()) g.filter = `blur(${blur}px)`;
    g.translate(c.width / 2, c.height / 2);
    g.scale(size * 32 / 72, size * 32 / 72);
    const body = new Path2D(PETAL);
    const fill = g.createLinearGradient(0, -1, 0, 1);
    fill.addColorStop(0, tip);
    fill.addColorStop(.7, '#F28BA6');
    fill.addColorStop(1, '#D9577D');
    g.fillStyle = fill;
    g.fill(body);
    g.strokeStyle = 'rgba(160,40,80,.3)';
    g.lineWidth = .05;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, .66); g.quadraticCurveTo(-.04, 0, 0, -.55);
    g.moveTo(0, .5); g.quadraticCurveTo(.3, 0, .38, -.45);
    g.moveTo(0, .5); g.quadraticCurveTo(-.3, 0, -.38, -.45);
    g.stroke();
    return c;
  });
}

/** Small green leaves as 72px sprites (same canvas size as the petals so both can share one draw path). */
export function leafSprites(colors: string[], size = 72): HTMLCanvasElement[] {
  return colors.map((col) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d')!;
    const k = size * .0085; // 100 units of leaf = .85 of the sprite
    g.translate(size / 2 - 50 * k, size / 2);
    g.scale(k, k);
    const p = new Path2D(LEAF_PATH);
    g.fillStyle = col;
    g.fill(p);
    g.strokeStyle = 'rgba(243,246,234,.45)'; // --mist
    g.lineWidth = 2.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(4, 0); g.quadraticCurveTo(50, -3, 94, -1);
    g.stroke();
    return c;
  });
}