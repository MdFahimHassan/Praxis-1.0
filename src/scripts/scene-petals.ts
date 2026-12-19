/* Drifting sakura petals for the left scene box on the login, register and waiting pages.
 * Same sprite and motion as the landing page (see Ambient.astro): notched heart-shaped petals that drift left to right,
 * sway, tumble and turn edge-on. They live in a canvas that is clipped by the scene's rounded corners. */
type Petal = { x: number; y: number; s: number; v: number; a: number; c: number };

const sprites = (): HTMLCanvasElement[] =>
  ['#FFC9D6', '#F7A8BD'].map((tip) => {
    const c = document.createElement('canvas');
    c.width = c.height = 72;
    const g = c.getContext('2d')!;
    g.translate(36, 36);
    g.scale(32, 32);
    const body = new Path2D('M0 -1C.78 -.96 .96 .15 .13 .94L0 .74L-.13 .94C-.96 .15 -.78 -.96 0 -1Z');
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

export function scenePetals(scene: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; // calm mode: no moving petals, like the landing page

  const canvas = document.createElement('canvas');
  canvas.className = 'scene-petals';
  canvas.setAttribute('aria-hidden', 'true');
  scene.insertBefore(canvas, scene.querySelector('[data-caption]')); // under the handwritten caption, over the picture
  const ctx = canvas.getContext('2d')!;
  const art = sprites();
  let w = 0, h = 0, petals: Petal[] = [], raf = 0, last = 0, visible = true;

  const spawn = (x: number): Petal => ({
    x, y: Math.random() * h,
    s: 4.5 + Math.random() * 4.5, v: 22 + Math.random() * 30,
    a: Math.random() * 6.3, c: Math.random() < .25 ? 0 : 1,
  });

  const resize = () => {
    w = scene.clientWidth; h = scene.clientHeight;
    const r = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * r); canvas.height = Math.round(h * r);
    ctx.setTransform(r, 0, 0, r, 0, 0);
    const want = Math.max(5, Math.round((w * h) / 20000)); // about 17 in the tall box, 5 in the short phone strip
    while (petals.length < want) petals.push(spawn(Math.random() * w));
    petals.length = Math.min(petals.length, want);
  };

  const frame = (now: number) => {
    raf = 0;
    if (!visible) return;
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, w, h);
    for (const p of petals) {
      p.a += dt * .9;
      p.x += (p.v + Math.sin(p.a) * 10) * dt; // flows left to right
      p.y += Math.cos(p.a * .7) * 12 * dt; // gentle vertical sway
      if (p.x > w + 20) { p.x = -20; p.y = Math.random() * h; }
      if (p.y < -20) p.y = h + 10; else if (p.y > h + 20) p.y = -10;
      const tilt = Math.cos(p.a * 1.4), sz = p.s * 1.15;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.sin(p.a * .8) * .9 + p.a * .15); // tumbles slowly as it drifts
      ctx.scale(.35 + Math.abs(tilt) * .65, 1); // turning edge-on, like a real petal
      ctx.globalAlpha = .55 + Math.abs(tilt) * .3;
      ctx.drawImage(art[p.c], -sz, -sz, sz * 2, sz * 2);
      ctx.restore();
    }
    raf = requestAnimationFrame(frame);
  };
  const start = () => { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  resize();
  new ResizeObserver(resize).observe(scene);
  // pause while the box is off screen or the tab is hidden
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(scene);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else start(); });
  start();
}