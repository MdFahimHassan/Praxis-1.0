import { gsap } from 'gsap';

/* Shimul Bloom intro. Markup and the "show once" check live in components/Intro.astro.
   The page loads underneath; nothing here waits for assets. */

const html = document.documentElement;
const root = document.querySelector<HTMLElement>('[data-intro]');
const win = window as unknown as { __shbFs?: number };

let opened = false;
const open = () => {
  if (opened) return;
  opened = true;
  html.classList.add('intro-open');
  window.dispatchEvent(new Event('intro:open')); // motion.ts holds the hero entrance until this
};

if (root && html.classList.contains('intro-on')) {
  window.clearTimeout(win.__shbFs);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    open();
    html.classList.remove('intro-on');
    root.remove();
  } else {
    run(root);
  }
}

function run(root: HTMLElement) {
  const SLOW = 1.05; // one knob for the whole intro: higher is slower
  const q = gsap.utils.selector(root);
  const mist = root.querySelector<HTMLElement>('.shb-mist')!;
  const canvas = root.querySelector<HTMLCanvasElement>('.shb-cotton')!;
  const bloom = root.querySelector<SVGSVGElement>('.shb-bloom')!;
  const bud = q('.shb-bud-g');
  const seeds = q('.shb-seed');
  const stems = q('.shb-stem');
  const [leafL, leafR] = [q('.shb-lf1'), q('.shb-lf2')];
  const flower = q('.shb-flower');
  const pts = q('.shb-pt') as unknown as SVGGElement[];
  const inner = q('.shb-in') as unknown as SVGGElement[];
  const ctr = q('.shb-ctr');
  const dots = q('.shb-dots');
  const pod = q('.shb-pod');
  const [halfL, halfR] = [q('.shb-hl'), q('.shb-hr')];
  const lint = q('.shb-lint');

  /* a petal's angle, wrapped so it unfurls the short way round */
  const ang = (el: Element) => { const a = Number((el as SVGElement).dataset.a); return a > 180 ? a - 360 : a; };
  const ease = 'back.out(1.8)'; // soft spring

  /* start states */
  gsap.set(bud, { svgOrigin: '0 14', scale: .12 });
  gsap.set(leafL, { svgOrigin: '-3 46', scale: 0 });
  gsap.set(leafR, { svgOrigin: '3 40', scale: 0 });
  gsap.set(flower, { svgOrigin: '0 0' });
  gsap.set(pts, { svgOrigin: '0 0', rotation: 0, scale: .2 });
  gsap.set(inner, { svgOrigin: '0 0', rotation: (_i, el) => ang(el) - 40, scale: 0 });
  gsap.set([ctr, dots], { svgOrigin: '0 0', scale: 0 });
  gsap.set(pod, { svgOrigin: '0 14', scale: .2 });
  gsap.set([halfL, halfR], { svgOrigin: '0 14' });
  gsap.set(lint, { svgOrigin: '0 -10', scale: .7 });

  let ended = false;
  const ac = new AbortController();
  const bail = window.setTimeout(() => finish(), 10000); // never leave the page covered
  const finish = () => {
    if (ended) return;
    ended = true;
    window.clearTimeout(bail);
    open();
    ac.abort();
    tl.kill();
    html.classList.remove('intro-on');
    root.remove();
  };
  /* tap, click or key press: show the page now */
  const skip = () => {
    if (ended) return;
    open();
    tl.kill();
    gsap.to(root, { opacity: 0, duration: .2, ease: 'none', onComplete: finish });
  };
  const hold = { signal: ac.signal };
  root.addEventListener('click', skip, hold);
  root.addEventListener('wheel', (e) => e.preventDefault(), { passive: false, signal: ac.signal });
  root.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false, signal: ac.signal });
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
    if ([' ', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) e.preventDefault();
    skip();
  }, hold);

  /* The cotton. One puff is drawn once, then stamped on a canvas, which stays cheap even when the
     whole screen is covered. The puffs fly out of the pod to a grid that hides everything, the mist
     is dropped behind them, and they blow away to show the hero. */
  const COVER = .65; // clock time at which every puff has landed
  const END = 1.6;
  const prepareCotton = () => {
    const W = root.clientWidth, H = root.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5); // soft shapes don't need more
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);

    const css = getComputedStyle(html);
    const colour = (name: string) => css.getPropertyValue(name).trim();
    const puff = document.createElement('canvas');
    puff.width = puff.height = 256;
    const pc = puff.getContext('2d')!;
    const lobes = [[0, 0, 82], ...[0, 1, 2, 3, 4, 5, 6].map((n) => {
      const a = (n / 7) * Math.PI * 2;
      return [Math.cos(a) * 72, Math.sin(a) * 72, 48];
    })];
    ([[colour('--leaf-pale'), 5], [colour('--paper'), 0]] as [string, number][]).forEach(([fill, edge]) => {
      pc.fillStyle = fill;
      lobes.forEach(([x, y, r]) => {
        pc.beginPath();
        pc.arc(128 + x, 128 + y, r + edge, 0, Math.PI * 2);
        pc.fill();
      });
    });

    const box = bloom.getBoundingClientRect();
    const ox = box.left + box.width / 2, oy = box.top + box.height * (50 / 120); // middle of the pod
    const cell = Math.max(W, H) / 7;
    const cols = Math.ceil(W / cell) + 1, rows = Math.ceil(H / cell) + 1;
    const far = Math.hypot(W, H);
    const puffs = Array.from({ length: cols * rows }, (_, i) => {
      const jitter = () => gsap.utils.random(-.15, .15) * cell;
      const x = (i % cols) * (W / (cols - 1)) + jitter();
      const y = Math.floor(i / cols) * (H / (rows - 1)) + jitter();
      return {
        x, y,
        r: cell * gsap.utils.random(1.15, 1.35),
        turn: gsap.utils.random(-1.2, 1.2),
        wait: (Math.hypot(x - ox, y - oy) / far) * .1, // near puffs land first
        leave: COVER + ((x / W) * .5 + (1 - y / H) * .5) * .36, // swept off from bottom left
      };
    });

    const out = gsap.parseEase('sine.out');
    const away = gsap.parseEase('power1.in');
    const unit = gsap.utils.clamp(0, 1);
    return (t: number) => {
      ctx.clearRect(0, 0, W, H);
      for (const p of puffs) {
        const a = unit((t - p.wait) / .55);
        const b = unit((t - p.leave) / .55);
        if (!a || b === 1) continue;
        const go = out(a), off = away(b);
        const x = ox + (p.x - ox) * go + off * W * .5;
        const y = oy + (p.y - oy) * go - off * (H * .7 + p.r);
        const r = p.r * (.06 + .94 * go) * (1 - .45 * off);
        ctx.save();
        ctx.globalAlpha = Math.min(1, a * 5) * (1 - off);
        ctx.translate(x, y);
        ctx.rotate(p.turn * (go + off + t * .15)); // never quite still
        ctx.drawImage(puff, -r, -r, r * 2, r * 2);
        ctx.restore();
      }
    };
  };
  let cotton: (t: number) => void = () => {};
  const clock = { p: 0 };

  const tl = gsap.timeline({ paused: true, onComplete: finish });

  /* Order of growth: seeds, stems, bud, leaves, flower, pod, cotton. */

  /* 1. three seeds land, their stems twist together, the bud forms at the tip, then the leaves unfold */
  tl.fromTo(seeds, { y: -110 }, { y: 0, duration: .5, ease: 'power2.in', stagger: .08, immediateRender: false }, 0)
    .to(seeds, { opacity: 1, duration: .15, ease: 'none', stagger: .08 }, 0)
    .to(stems, { strokeDashoffset: 0, duration: .8, ease: 'sine.inOut', stagger: .06 }, .55)
    .to(seeds, { opacity: 0, duration: .45, ease: 'sine.inOut' }, .95)
    .to(bud, { opacity: 1, duration: .12, ease: 'none' }, 1.35) // the stems have met
    .to(bud, { scale: 1, duration: .45, ease: 'back.out(1.4)' }, 1.35)
    .to(leafL, { opacity: 1, duration: .12, ease: 'none' }, 1.65)
    .to(leafL, { scale: 1, duration: .45, ease: 'back.out(1.5)' }, 1.65)
    .to(leafR, { opacity: 1, duration: .12, ease: 'none' }, 1.75)
    .to(leafR, { scale: 1, duration: .45, ease: 'back.out(1.5)' }, 1.75)

  /* 2. the bud lets go and five petals unfurl */
    .to(bud, { opacity: 0, scale: 1.18, duration: .25, ease: 'sine.inOut' }, 2.15)
    .to(pts, { rotation: (_i, el) => ang(el), scale: 1, duration: .5, ease, stagger: .07 }, 2.13)
    .to(pts, { opacity: 1, duration: .12, ease: 'none', stagger: .07 }, 2.13)
    .to(inner, { rotation: (_i, el) => ang(el), scale: .62, duration: .45, ease, stagger: .05 }, 2.45)
    .to(inner, { opacity: 1, duration: .12, ease: 'none', stagger: .05 }, 2.45)
    .to(ctr, { scale: 1, opacity: 1, duration: .35, ease: 'back.out(2)' }, 2.6)
    .to(dots, { scale: 1, opacity: 1, duration: .32, ease: 'back.out(1.7)' }, 2.7)
    .to(dots, { rotation: 60, duration: .6, ease: 'sine.inOut' }, 2.9)

  /* 3. the petals fold away and the seed pod swells in their place */
    .to([...pts, ...inner], { rotation: 0, scale: .2, opacity: 0, duration: .45, ease: 'sine.inOut' }, 3.45)
    .to([ctr, dots], { scale: 0, opacity: 0, duration: .3, ease: 'sine.inOut' }, 3.45)
    .to(pod, { opacity: 1, duration: .15, ease: 'none' }, 3.6)
    .to(pod, { scale: 1, duration: .5, ease: 'back.out(1.6)' }, 3.6)

  /* 4. the pod splits and the cotton bursts out */
    .to(halfL, { rotation: -48, duration: .35, ease: 'back.out(2)' }, 4.25)
    .to(halfR, { rotation: 48, duration: .35, ease: 'back.out(2)' }, 4.25)
    .to(lint, { scale: 1.25, duration: .35, ease: 'back.out(2)' }, 4.25);

  const burst = 4.45;
  tl.to(clock, { p: END, duration: END, ease: 'none', onUpdate: () => cotton(clock.p) }, burst)
    .call(() => { mist.style.visibility = 'hidden'; open(); }, undefined, burst + COVER);
  tl.timeScale(1 / SLOW);

  /* Start only once fonts and the page underneath have settled, so their work can't drop frames
     mid-animation. Never waits more than 0.9s. */
  const loaded = new Promise<void>((done) => {
    if (document.readyState === 'complete') done();
    else window.addEventListener('load', () => done(), { once: true });
  });
  const cap = new Promise<void>((done) => window.setTimeout(done, 900));
  Promise.race([Promise.all([loaded, document.fonts?.ready]), cap]).then(() =>
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (ended || opened) return; // skipped while waiting
      cotton = prepareCotton();
      tl.play();
    })),
  );
}