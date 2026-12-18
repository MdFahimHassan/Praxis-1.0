import { gsap } from 'gsap';

/* Shimul Bloom intro: a seed drops, a stem grows, the flower opens, and the orange centre widens into the page.
   Markup and the "show once" check live in components/Intro.astro. The page loads underneath; nothing here waits for assets. */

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
  const SLOW = 1; // one knob for the whole intro: higher is slower
  const q = gsap.utils.selector(root);
  const mist = root.querySelector<HTMLElement>('.shb-mist')!;
  const rim = root.querySelector<HTMLElement>('.shb-rim')!;
  const fly = root.querySelector<HTMLElement>('.shb-fly')!;
  const stage = root.querySelector<HTMLElement>('.shb-stage')!;
  const bloom = root.querySelector<SVGSVGElement>('.shb-bloom')!;
  const skipBtn = root.querySelector<HTMLButtonElement>('.shb-skip')!;

  const halo = q('.shb-halo'), mound = q('.shb-mound, .shb-mound-hi'), ring = q('.shb-ring');
  const seed = q('.shb-seedg'), stem = q('.shb-stem'), leaves = q('.shb-leafg'), bud = q('.shb-budg');
  const flower = root.querySelector<SVGGElement>('.shb-flower')!;
  const bl = gsap.utils.selector(flower);
  const pts = Array.from(flower.querySelectorAll<SVGGElement>('.bl-pt'));
  const ANGLES = [0, 72, 144, 216, 288]; // the outer petals, in the order Bloom.astro draws them

  /* start states */
  gsap.set(mound, { svgOrigin: '0 78', scale: .2 });
  gsap.set(halo, { svgOrigin: '0 0', scale: .3 });
  gsap.set(leaves, { opacity: 1 });
  gsap.set(q('.shb-leaf'), { scale: 0, rotation: -30, transformOrigin: '0% 50%' });
  gsap.set(bud, { svgOrigin: '0 8', scale: .1 });
  gsap.set(flower, { opacity: 1 });
  gsap.set([...bl('.bl-in'), ...bl('.bl-pt'), ...bl('.bl-heart'), ...bl('.bl-st')], { opacity: 0 });

  let ended = false;
  let flyTl: gsap.core.Timeline | undefined;
  const ac = new AbortController();
  const bail = window.setTimeout(() => finish(), 9000); // never leave the page covered
  const finish = () => {
    if (ended) return;
    ended = true;
    window.clearTimeout(bail);
    open();
    ac.abort();
    tl.kill();
    flyTl?.kill();
    html.classList.remove('intro-on');
    root.remove();
  };
  /* tap, click, key press or the Skip button: show the page now */
  const skip = () => {
    if (ended) return;
    open();
    tl.kill();
    flyTl?.kill();
    gsap.to(root, { opacity: 0, duration: .2, ease: 'none', onComplete: finish });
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

  /* the growing circle: a hole in the cover, with an orange sunrise ring on its edge */
  const canClip = typeof CSS !== 'undefined' && CSS.supports('clip-path', 'path("M0 0H1V1Z")');
  const iris = { r: 0 };
  const k = stage.clientWidth / 120; // px per bloom unit
  const circle = (cx: number, cy: number, r: number) =>
    `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const draw = () => {
    const W = root.clientWidth, H = root.clientHeight, cx = W / 2, cy = H / 2, r = iris.r;
    const ro = r + 9.5 * k + r * .08; // at r = 0 the ring is exactly the bloom's orange centre
    mist.style.clipPath = `path(evenodd,"M0 0H${W}V${H}H0Z${circle(cx, cy, r)}")`;
    rim.style.clipPath = `path(evenodd,"${circle(cx, cy, ro)}${circle(cx, cy, r)}")`;
  };
  const rMax = Math.hypot(root.clientWidth, root.clientHeight) / 2 + 4;
  if (canClip) draw();

  /* 3 loose petals blow off the bloom and settle onto the hero's own petals.
     Built and measured before the timeline starts, so the reveal frame has no layout work to do. */
  const prepareBlow = () => {
    const NS = 'http://www.w3.org/2000/svg';
    const d = pts[0].querySelector('path')!.getAttribute('d')!;
    const br = bloom.getBoundingClientRect();
    const W = root.clientWidth, H = root.clientHeight;
    const heroPetals = Array.from(document.querySelectorAll<HTMLElement>('.hero .petals i'));
    const onScreen = heroPetals.length > 8 && heroPetals[0].offsetParent !== null; // hidden on phones
    const clamp = gsap.utils.clamp;
    const targets = onScreen
      ? [2, 5, 8].map((n) => {
          const r = heroPetals[n].getBoundingClientRect();
          return [clamp(24, W - 24, r.left + r.width / 2), clamp(24, H - 24, r.top + r.height / 2)];
        })
      : [[W * .86, H * .16], [W * .7, H * .08], [W * .94, H * .3]];
    const spin = [200, -160, 250];
    const sEnd = clamp(.14, .5, 26 / (56 * k)); // lands about as big as a hero petal

    const loose = [0, 1, 2].map((i) => {
      const a = ANGLES[i] * Math.PI / 180;
      const ox = Math.sin(a) * 30 * k, oy = -Math.cos(a) * 30 * k; // petal centre from bloom centre
      const s = document.createElementNS(NS, 'svg');
      s.setAttribute('viewBox', '-60 -60 120 120');
      s.setAttribute('class', 'shb-loose');
      s.style.cssText = `left:${br.left}px;top:${br.top}px;width:${br.width}px;height:${br.height}px;transform-origin:${br.width / 2 + ox}px ${br.height / 2 + oy}px`;
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      p.setAttribute('transform', `rotate(${ANGLES[i]})`);
      s.appendChild(p);
      fly.appendChild(s);
      const dx = targets[i][0] - (br.left + br.width / 2 + ox);
      const dy = targets[i][1] - (br.top + br.height / 2 + oy);
      return { s, dx, dy, spin: spin[i] };
    });

    return () => {
      flyTl = gsap.timeline({ onComplete: finish });
      flyTl.timeScale(1 / SLOW);
      loose.forEach(({ s, dx, dy, spin }, i) => {
        /* one unbroken curve (quadratic bezier), so a petal never slows down half way */
        const cx = dx * .3, cy = dy * .3 - H * .2;
        const at = { p: 0 };
        const move = () => {
          const p = at.p, m = 2 * (1 - p) * p, e = p * p;
          gsap.set(s, { x: m * cx + e * dx, y: m * cy + e * dy, rotation: spin * p, scale: 1 + (sEnd - 1) * p });
        };
        const one = gsap.timeline();
        one.set(pts[i], { opacity: 0 }, 0)
          .set(s, { opacity: 1 }, 0)
          .to(at, { p: 1, duration: .85, ease: 'sine.inOut', onUpdate: move }, 0)
          .to(s, { opacity: 0, duration: .25, ease: 'none' }, .6);
        flyTl!.add(one, i * .06);
      });
    };
  };
  let blow = () => {};

  const tl = gsap.timeline({ paused: true, onComplete: () => { if (!flyTl) finish(); } }); // the petals' timeline ends the intro

  /* 1. a little mound appears and a seed drops onto it, squashes, and is planted */
  tl.to(mound, { opacity: 1, scale: 1, duration: .45, ease: 'back.out(1.6)', stagger: .05 }, 0)
    .fromTo(seed, { y: -150, opacity: 1 }, { y: 49, duration: .55, ease: 'power2.in', immediateRender: false }, .2)
    .to(seed, { scaleY: .78, scaleX: 1.18, svgOrigin: '0 59', duration: .1, ease: 'sine.out' }, .75)
    .to(seed, { scaleY: 1, scaleX: 1, duration: .22, ease: 'back.out(3)' }, .85)
    .fromTo(ring, { opacity: .8, scale: .3, svgOrigin: '0 57' }, { opacity: 0, scale: 3, duration: .55, ease: 'sine.out', immediateRender: false }, .78)
    .to(seed, { y: 58, opacity: 0, scale: .6, duration: .3, ease: 'sine.in' }, 1.1)

  /* 2. a stem grows with two leaves, then a bud */
    .to(stem, { strokeDashoffset: 0, duration: .8, ease: 'sine.inOut' }, 1.15)
    .to(q('.shb-leaf'), { scale: 1, rotation: 0, duration: .5, ease: 'back.out(1.6)', stagger: .14 }, 1.55)
    .to(bud, { opacity: 1, scale: 1, duration: .4, ease: 'back.out(1.5)' }, 1.9)

  /* 3. the bud opens: inner petals, outer petals, then the golden centre; a warm halo glows behind */
    .to(bud, { opacity: 0, scale: 1.2, duration: .25, ease: 'sine.inOut' }, 2.25)
    .to(halo, { opacity: 1, scale: 1, duration: .8, ease: 'power2.out' }, 2.25)
    .fromTo(flower, { scale: .35, transformOrigin: '50% 50%' }, { scale: 1, duration: .7, ease: 'power2.out', svgOrigin: '0 0' }, 2.25)
    .fromTo(bl('.bl-in'), { scale: .08, opacity: 0, svgOrigin: '0 0' }, { scale: 1, opacity: 1, duration: .55, stagger: .04, ease: 'power3.out' }, 2.25)
    .fromTo(bl('.bl-pt'), { scale: .06, rotation: -26, opacity: 0, svgOrigin: '0 0' }, { scale: 1, rotation: 0, opacity: 1, duration: .6, stagger: .05, ease: 'power3.out' }, 2.33)
    .fromTo(bl('.bl-heart, .bl-st'), { scale: .15, opacity: 0, svgOrigin: '0 0' }, { scale: 1, opacity: 1, duration: .45, ease: 'power2.out' }, 2.6);

  /* 4. the orange centre opens like a sunrise and the hero shows through */
  const t = 3.25;
  tl.call(open, undefined, t)
    .to(skipBtn, { opacity: 0, duration: .15, ease: 'none', onComplete: () => { skipBtn.style.pointerEvents = 'none'; } }, t - .05);
  if (canClip) {
    tl.to(rim, { opacity: .95, duration: .12, ease: 'none' }, t)
      .to(iris, { r: rMax, duration: .9, ease: 'power2.inOut', onUpdate: draw }, t);
  } else {
    tl.to(mist, { opacity: 0, duration: .6, ease: 'power1.in' }, t); // no clip-path path(): plain fade
  }
  tl.call(() => blow(), undefined, t);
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
      blow = prepareBlow();
      tl.play();
    })),
  );
}