import { reduced } from '../lib/calm';
import { fontsReady } from '../lib/fonts';
import { gsap } from 'gsap';

/* Cinematic intro: "BUCC R&D presents" -> forest warms through marigold into cream -> the logo grows itself -> the golden seed opens into the page.
   Markup and the "show once" check live in components/Intro.astro. The page loads underneath; nothing here waits for assets.
   Only transforms, opacity and one clip-path are animated, so it stays light on cheap phones. */

const html = document.documentElement;
const root = document.querySelector<HTMLElement>('[data-intro]');
const win = window as unknown as { __cxFs?: number };

let opened = false;
const open = () => {
  if (opened) return;
  opened = true;
  html.classList.add('intro-open');
  window.dispatchEvent(new Event('intro:open')); // motion.ts holds the hero entrance until this
};

if (root && html.classList.contains('intro-on')) {
  window.clearTimeout(win.__cxFs);
  if (reduced()) {
    open();
    html.classList.remove('intro-on');
    root.remove();
  } else {
    run(root);
  }
}

function run(root: HTMLElement) {
  const SLOW = 1; // one knob for the whole intro: higher is slower
  const q = gsap.utils.selector(root);
  const one = <T extends Element>(s: string) => root.querySelector<T>(s)!;
  const cover = one<HTMLElement>('.cx-cover');
  const rim = one<HTMLElement>('.cx-rim');
  const skipBtn = one<HTMLButtonElement>('.cx-skip');
  const dawn = one<HTMLElement>('.cx-dawn');
  const wash = one<HTMLElement>('.cx-wash');
  const grain = one<HTMLElement>('.cx-grain');
  const title = one<HTMLElement>('.cx-title');

  /* film grain: one small noise tile, painted once */
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const g = c.getContext('2d')!;
    const img = g.createImageData(96, 96);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    grain.style.backgroundImage = `url(${c.toDataURL()})`;
  } catch { /* no grain, nothing else changes */ }

  const W = root.clientWidth, H = root.clientHeight;
  const D = Math.hypot(W, H) * 1.25; // the dawn disc is big enough to cover the screen from the middle
  dawn.style.width = dawn.style.height = `${D}px`;

  /* pieces of the logo, in the order they grow */
  const P = (n: string) => one<SVGGElement>(`.cx-p-${n}`);
  const drop = P('drop'), seed = P('seed'), stem = P('stem'), small = P('small'), leaf = P('leaf');
  const arm = P('arm'), bowlD = P('bowld'), bowlG = P('bowlg'), t1 = P('t1'), t2 = P('t2');
  const full = one<SVGGElement>('.cx-full');
  const pieces = [drop, stem, small, leaf, arm, bowlD, bowlG, t1, t2];
  const grow = one<SVGRectElement>('.cx-grow');
  const sweep = one<SVGPathElement>('.cx-sweep');
  const sparks = q('.cx-sparks .sp');

  /* start states */
  gsap.set(pieces, { opacity: 0 });
  gsap.set(seed, { opacity: 0 });
  gsap.set(sweep, { strokeDasharray: '1 2', strokeDashoffset: 1.01 });
  gsap.set(q('.cx-wi'), { yPercent: 115 });
  gsap.set(bowlD, { scaleX: .001, svgOrigin: '505 700' });
  gsap.set(q('.cx-ch'), { opacity: 0, y: 22, filter: 'blur(8px)' });

  let ended = false;
  const ac = new AbortController();
  const bail = window.setTimeout(() => finish(), 16000); // never leave the page covered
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
  /* tap, click, key press or the Skip button: show the page now */
  const skip = () => {
    if (ended) return;
    open();
    tl.kill();
    gsap.to(root, { opacity: 0, duration: .25, ease: 'none', onComplete: finish });
  };
  const hold = { signal: ac.signal };
  root.addEventListener('click', skip, hold);
  skipBtn.addEventListener('click', (e) => { e.stopPropagation(); skip(); }, hold);
  root.addEventListener('wheel', (e) => e.preventDefault(), { passive: false, signal: ac.signal });
  root.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false, signal: ac.signal });
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
    if ([' ', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) e.preventDefault();
    skip();
  }, hold);

  /* the ending: a growing circle cut out of the cover, centred on the golden seed, with an orange sunrise ring on its edge */
  const canClip = typeof CSS !== 'undefined' && CSS.supports('clip-path', 'path("M0 0H1V1Z")');
  const iris = { r: 0 };
  let cx = W / 2, cy = H / 2, s0 = 40;
  const circle = (x: number, y: number, r: number) =>
    `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const draw = () => {
    const r = iris.r, ro = r + s0 + r * .08; // at r = 0 the ring is the size of the seed
    cover.style.clipPath = `path(evenodd,"M0 0H${W}V${H}H0Z${circle(cx, cy, r)}")`;
    rim.style.clipPath = `path(evenodd,"${circle(cx, cy, ro)}${circle(cx, cy, r)}")`;
  };
  const measureSeed = () => {
    const b = seed.getBoundingClientRect();
    cx = b.left + b.width / 2;
    cy = b.top + b.height / 2;
    s0 = Math.max(b.width, b.height) / 2;
  };
  const rMax = () => Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy)) + s0 + 8;

  /* seam-free finish: once everything has grown, one whole copy of the art replaces the clipped pieces */
  const settle = () => {
    gsap.set(full, { opacity: 1 });
    gsap.set(pieces, { display: 'none' });
  };

  const tl = gsap.timeline({ paused: true, onComplete: finish });

  /* 1. forest, low sun, pollen drifting: "BUCC R&D", a gold rule, "presents" */
  tl.to(q('.cx-light'), { opacity: 1, duration: 1.4, ease: 'sine.out' }, 0)
    .to(title, { scale: 1.07, duration: 3.6, ease: 'none' }, .3)
    .to(q('.cx-ch'), { opacity: 1, y: 0, filter: 'blur(0px)', duration: .9, stagger: .075, ease: 'power3.out' }, .35)
    .to(q('.cx-rule'), { scaleX: 1, duration: .9, ease: 'power2.inOut' }, 1)
    .to(q('.cx-pres'), { opacity: 1, duration: .8, ease: 'sine.out' }, 1.3)
    .to(title, { opacity: 0, filter: 'blur(5px)', duration: .6, ease: 'power1.in' }, 2.85);

  /* 2. dawn breaks as a cross-fade: the dark forest warms to marigold, then the marigold lifts to morning cream.
        The logo starts growing while the cream is still arriving, so there is no empty cream screen in between. */
  tl.to(wash, { opacity: 1, duration: .75, ease: 'sine.inOut' }, 2.9)
    .to(q('.cx-motes, .cx-light, .cx-vig, .cx-hills'), { opacity: 0, duration: .7, ease: 'none' }, 3.1)
    .to(dawn, { opacity: 1, duration: .8, ease: 'sine.inOut' }, 3.5)
    .call(() => skipBtn.classList.add('on-light'), undefined, 3.95);

  /* 3. the logo grows itself, the way the sample shows it */
  const T = 3.55;
  tl.fromTo(drop, { opacity: 1, scale: 0, y: -60, svgOrigin: '350 1110' }, { opacity: 1, scale: 1, y: 0, duration: .6, ease: 'back.out(1.7)', immediateRender: false }, T)
    .fromTo(seed, { opacity: 1, scale: 0, svgOrigin: '373 1110' }, { opacity: 1, scale: 1, duration: .5, ease: 'back.out(2.6)', immediateRender: false }, T + .4)
    .set(stem, { opacity: 1 }, T + .7)
    .to(grow, { attr: { y: 505, height: 770 }, duration: .8, ease: 'sine.inOut' }, T + .7)
    .fromTo(small, { opacity: 1, scale: 0, rotation: -28, svgOrigin: '300 800' }, { opacity: 1, scale: 1, rotation: 0, duration: .55, ease: 'back.out(1.8)', immediateRender: false }, T + 1.0)
    .fromTo(arm, { opacity: 1, scale: 0, rotation: 14, svgOrigin: '410 650' }, { opacity: 1, scale: 1, rotation: 0, duration: .6, ease: 'back.out(1.5)', immediateRender: false }, T + 1.1)
    .fromTo(leaf, { opacity: 1, scale: 0, rotation: 20, svgOrigin: '345 548' }, { opacity: 1, scale: 1, rotation: 0, duration: .7, ease: 'back.out(1.4)', immediateRender: false }, T + 1.2)
    .set(bowlG, { opacity: 1 }, T + 1.45)
    .set(bowlD, { opacity: 1 }, T + 1.7)
    .to(sweep, { strokeDashoffset: 0, duration: .85, ease: 'sine.inOut' }, T + 1.45)
    .fromTo(bowlD, { scaleX: .001 }, { scaleX: 1, duration: .75, ease: 'power3.out', immediateRender: false }, T + 1.7)
    .fromTo(t1, { opacity: 1, scale: 0, rotation: -16, svgOrigin: '460 320' }, { opacity: 1, scale: 1, rotation: 0, duration: .75, ease: 'back.out(2.2)', immediateRender: false }, T + 2.05)
    .fromTo(t2, { opacity: 1, scale: 0, rotation: 18, svgOrigin: '548 162' }, { opacity: 1, scale: 1, rotation: 0, duration: .6, ease: 'back.out(2.4)', immediateRender: false }, T + 2.2);

  /* a few petals-worth of colour burst off the bloom as it opens */
  sparks.forEach((el, i) => {
    const a = (i / sparks.length) * Math.PI * 2 + .4, far = 150 + (i % 3) * 36;
    tl.fromTo(el, { opacity: 0, scale: .2, x: 0, y: 0 },
      { opacity: 1, scale: 1, x: Math.cos(a) * far, y: Math.sin(a) * far - 30, duration: .35, ease: 'power2.out', immediateRender: false }, T + 2.2)
      .to(el, { opacity: 0, scale: .1, y: `+=${40 + (i % 2) * 24}`, duration: .5, ease: 'sine.in' }, T + 2.5);
  });

  tl.call(settle, undefined, T + 3.0)
    .fromTo(q('.cx-wi'), { yPercent: 115, opacity: 1 }, { yPercent: 0, duration: .8, stagger: .12, ease: 'power3.out', immediateRender: false }, T + 2.1)
    .to(q('.cx-tag'), { opacity: 1, duration: .6, ease: 'sine.out' }, T + 2.6);

  /* 4. a beat of stillness, then the golden seed opens like a sunrise and the landing page shows through */
  const t = T + 3.55;
  tl.call(() => { measureSeed(); }, undefined, t - .02)
    .call(open, undefined, t)
    .to(skipBtn, { opacity: 0, duration: .15, ease: 'none', onComplete: () => { skipBtn.style.pointerEvents = 'none'; } }, t - .05);
  if (canClip) {
    tl.to(rim, { opacity: .95, duration: .14, ease: 'none' }, t)
      .to(iris, { r: () => rMax(), duration: 1, ease: 'power2.inOut', onUpdate: draw }, t);
  } else {
    tl.to(cover, { opacity: 0, duration: .7, ease: 'power1.in' }, t); // no clip-path path(): plain fade
  }
  tl.timeScale(1 / SLOW);

  /* Start only once the three fonts and the page underneath have settled, so no fallback font is seen and their
     work can't drop frames mid-animation. The page load is waited for up to 0.9 s, the fonts up to 3 s. */
  const loaded = new Promise<void>((done) => {
    if (document.readyState === 'complete') done();
    else window.addEventListener('load', () => done(), { once: true });
  });
  const cap = new Promise<void>((done) => window.setTimeout(done, 900));
  const fontCap = new Promise<void>((done) => window.setTimeout(done, 3000));
  Promise.all([Promise.race([loaded, cap]), Promise.race([fontsReady(), fontCap])]).then(() =>
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (ended || opened) return; // skipped while waiting
      tl.play();
    })),
  );
}