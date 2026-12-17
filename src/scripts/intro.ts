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
  const rim = root.querySelector<HTMLElement>('.shb-rim')!;
  const fly = root.querySelector<HTMLElement>('.shb-fly')!;
  const bloom = root.querySelector<SVGSVGElement>('.shb-bloom')!;
  const bud = q('.shb-bud-g');
  const seed = q('.shb-seed');
  const stem = q('.shb-stem');
  const [leafL, leafR] = [q('.shb-lf1'), q('.shb-lf2')];
  const flower = q('.shb-flower');
  const pts = Array.from(root.querySelectorAll<SVGGElement>('.shb-pt'));
  const inner = Array.from(root.querySelectorAll<SVGGElement>('.shb-in'));
  const ctr = q('.shb-ctr');
  const dots = q('.shb-dots');
  const sun = q('.shb-sun');
  const mound = q('.shb-mound');
  const wet = q('.shb-wet');
  const sprout = q('.shb-sprout');
  const canMove = q('.shb-can-move');
  const can = q('.shb-can');
  const drops = q('.shb-drop');

  /* a petal's angle, wrapped so it unfurls the short way round */
  const ang = (el: Element) => { const a = Number((el as SVGElement).dataset.a); return a > 180 ? a - 360 : a; };
  const ease = 'back.out(1.8)'; // soft spring

  /* start states */
  gsap.set(bud, { svgOrigin: '0 14', scale: .12 });
  gsap.set(leafL, { svgOrigin: '-3 46', scale: 0 });
  gsap.set(leafR, { svgOrigin: '3 40', scale: 0 });
  gsap.set(mound, { svgOrigin: '0 72', scale: 0 });
  gsap.set(sprout, { svgOrigin: '0 63', scale: 0 });
  gsap.set(can, { svgOrigin: '40 42' });
  gsap.set(flower, { svgOrigin: '0 0' });
  gsap.set(pts, { svgOrigin: '0 0', rotation: 0, scale: .2 });
  gsap.set(inner, { svgOrigin: '0 0', rotation: (_i, el) => ang(el) - 40, scale: 0 });
  gsap.set([ctr, dots], { svgOrigin: '0 0', scale: 0 });

  let ended = false;
  let flyTl: gsap.core.Timeline | undefined;
  const ac = new AbortController();
  const bail = window.setTimeout(() => finish(), 12000); // never leave the page covered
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
  /* tap, click or key press: show the page now */
  const skip = () => {
    if (ended) return;
    open();
    tl.kill();
    flyTl?.kill();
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

  /* the growing circle: a hole in the mist layer, with an orange sunrise ring on its edge */
  const canClip = typeof CSS !== 'undefined' && CSS.supports('clip-path', 'path("M0 0H1V1Z")');
  const iris = { r: 0 };
  const k = root.querySelector<HTMLElement>('.shb-stage')!.clientWidth / 120; // px per bloom unit (layout size, ignores the pop-in scale)
  const circle = (cx: number, cy: number, r: number) =>
    `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const draw = () => {
    const W = root.clientWidth, H = root.clientHeight, cx = W / 2, cy = H / 2, r = iris.r;
    const ro = r + 12 * k + r * .08; // at r = 0 the ring is exactly the bloom's orange centre
    mist.style.clipPath = `path(evenodd,"M0 0H${W}V${H}H0Z${circle(cx, cy, r)}")`;
    rim.style.clipPath = `path(evenodd,"${circle(cx, cy, ro)}${circle(cx, cy, r)}")`;
  };
  const rMax = Math.hypot(root.clientWidth, root.clientHeight) / 2 + 4;
  if (canClip) draw(); // start with the ring hidden at the centre

  /* 3 loose petals blow off the bloom and settle onto the hero's own petals.
     Built and measured before the timeline starts, so the reveal frame has no layout work to do. */
  const prepareBlow = () => {
    const NS = 'http://www.w3.org/2000/svg';
    const d = root.querySelector('.shb-pt path')!.getAttribute('d')!;
    const br = bloom.getBoundingClientRect();
    const W = root.clientWidth, H = root.clientHeight;
    const heroPetals = Array.from(document.querySelectorAll<HTMLElement>('.hero .petals i'));
    const onScreen = heroPetals.length > 8 && heroPetals[0].offsetParent !== null; // hidden on phones
    const clamp = gsap.utils.clamp;
    const targets = onScreen
      ? [2, 5, 8].map((n) => { // the red ones, so the hand-off is seamless
          const r = heroPetals[n].getBoundingClientRect();
          return [clamp(24, W - 24, r.left + r.width / 2), clamp(24, H - 24, r.top + r.height / 2)];
        })
      : [[W * .86, H * .16], [W * .7, H * .08], [W * .94, H * .3]];
    const spin = [200, -160, 250];
    const sEnd = clamp(.14, .5, 26 / (56 * k)); // lands about as big as a hero petal

    const loose = [0, 1, 2].map((i) => {
      const a = ang(pts[i]) * Math.PI / 180;
      const ox = Math.sin(a) * 28 * k, oy = -Math.cos(a) * 28 * k; // petal centre from bloom centre
      const s = document.createElementNS(NS, 'svg');
      s.setAttribute('viewBox', '-60 -60 120 120');
      s.setAttribute('class', 'shb-loose');
      s.style.cssText = `left:${br.left}px;top:${br.top}px;width:${br.width}px;height:${br.height}px;transform-origin:${br.width / 2 + ox}px ${br.height / 2 + oy}px`;
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      p.setAttribute('transform', `rotate(${a * 180 / Math.PI})`);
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

  /* cotton fluff drifting up and across, toward the hero */
  const fluffTufts = [[.06, .72], [.2, .4], [.3, .86], [.1, .18], [.46, .9], [.04, .52]];
  const fluffAt = [.2, 1.0, 1.9, 2.8, 3.6, 4.3]; // the breeze lasts the whole story
  const tufts = fluffTufts.map(([fx, fy], i) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const pf = [[-4, -7, 4.5], [4, -7, 4.5], [0, -11, 5], [-2, -3, 4], [3, -3, 4]];
    el.setAttribute('viewBox', '-12 -16 24 28');
    el.setAttribute('class', 'shb-fluff');
    el.style.cssText = `left:${fx * root.clientWidth}px;top:${fy * root.clientHeight}px;width:${24 + (i % 3) * 8}px`;
    el.innerHTML =
      pf.map(([x, y, r]) => `<circle class="o" cx="${x}" cy="${y}" r="${r + .8}"/>`).join('') +
      pf.map(([x, y, r]) => `<circle class="f" cx="${x}" cy="${y}" r="${r}"/>`).join('') +
      '<circle class="sd" cx="0" cy="6" r="2"/>';
    fly.appendChild(el);
    return el;
  });

  const tl = gsap.timeline({ paused: true, onComplete: () => { if (!flyTl) finish(); } }); // the petals' timeline ends the intro

  /* The story: sow, water, sprout, grow, flower. */

  /* 1. the sun comes up, three seeds drop into the hole and the soil closes over them */
  tl.fromTo(sun, { y: 70 }, { y: 0, duration: 5, ease: 'sine.out' }, 0)
    .fromTo(seed, { y: -120 }, { y: 4, duration: .55, ease: 'power1.in', stagger: .12, immediateRender: false }, .1)
    .to(seed, { opacity: 1, duration: .15, ease: 'none', stagger: .12 }, .1)
    .to(mound, { scale: 1, duration: .35, ease: 'back.out(1.5)' }, .95)

  /* 2. the watering can arrives, tips, waters the soil and leaves */
    .fromTo(canMove, { x: 45, y: -12 }, { x: 0, y: 0, duration: .45, ease: 'sine.out', immediateRender: false }, 1.0)
    .to(canMove, { opacity: 1, duration: .25, ease: 'none' }, 1.0)
    .to(can, { rotation: -30, duration: .35, ease: 'sine.inOut' }, 1.4)
    .to(drops, { opacity: 1, duration: .04, ease: 'none', stagger: .065 }, 1.65)
    .to(drops, { x: (i) => -9 - (i % 3) * 3, duration: .38, ease: 'none', stagger: .065 }, 1.65)
    .to(drops, { y: 24, duration: .38, ease: 'power2.in', stagger: .065 }, 1.65)
    .to(drops, { opacity: 0, duration: .08, ease: 'none', stagger: .065 }, 1.95)
    .to(wet, { opacity: .8, duration: .8, ease: 'sine.inOut' }, 1.95)
    .to(can, { rotation: 0, duration: .3, ease: 'sine.inOut' }, 2.65)
    .to(canMove, { x: 45, y: -12, opacity: 0, duration: .4, ease: 'sine.in' }, 2.8)

  /* 3. a sprout breaks the soil, then three stems rise and twist into one */
    .to(sprout, { opacity: 1, duration: .1, ease: 'none' }, 2.75)
    .to(sprout, { scale: 1, duration: .4, ease: 'back.out(2)' }, 2.75)
    .to(sprout, { opacity: 0, duration: .3, ease: 'sine.inOut' }, 3.3)
    .to(stem, { strokeDashoffset: 0, duration: .8, ease: 'sine.inOut', stagger: .06 }, 3.1)
    .to(bud, { opacity: 1, duration: .12, ease: 'none' }, 3.9) // the stems have met
    .to(bud, { scale: 1, duration: .45, ease: 'back.out(1.4)' }, 3.9)
    .to(leafL, { opacity: 1, duration: .12, ease: 'none' }, 4.15)
    .to(leafL, { scale: 1, duration: .45, ease: 'back.out(1.5)' }, 4.15)
    .to(leafR, { opacity: 1, duration: .12, ease: 'none' }, 4.25)
    .to(leafR, { scale: 1, duration: .45, ease: 'back.out(1.5)' }, 4.25)

  /* 4. the bud opens */
    .to(bud, { opacity: 0, scale: 1.18, duration: .25, ease: 'sine.inOut' }, 4.65)
    .to(pts, { rotation: (_i, el) => ang(el), scale: 1, duration: .5, ease, stagger: .07 }, 4.63)
    .to(pts, { opacity: 1, duration: .12, ease: 'none', stagger: .07 }, 4.63)
    .to(inner, { rotation: (_i, el) => ang(el), scale: .62, duration: .45, ease, stagger: .05 }, 4.95)
    .to(inner, { opacity: 1, duration: .12, ease: 'none', stagger: .05 }, 4.95)
    .to(ctr, { scale: 1, opacity: 1, duration: .35, ease: 'back.out(2)' }, 5.1)
    .to(dots, { scale: 1, opacity: 1, duration: .32, ease: 'back.out(1.7)' }, 5.2)
    .to(flower, { scale: 1.06, duration: .28, ease: 'sine.inOut' }, 5.4)
    .to(flower, { scale: 1, duration: .28, ease: 'sine.inOut' }, 5.68)
    .to(dots, { rotation: 60, duration: .56, ease: 'sine.inOut' }, 5.4);

  tufts.forEach((el, i) => {
    const st = fluffAt[i], dur = 1.05;
    const r0 = (i * 53) % 90 - 45;
    tl.fromTo(el, { x: 0, y: 0, rotation: r0 }, { x: root.clientWidth * (.32 + (i % 3) * .06), duration: dur, ease: 'none' }, st)
      .to(el, { y: -root.clientHeight * (.14 + (i % 2) * .1), rotation: r0 + 70, duration: dur, ease: 'sine.inOut' }, st)
      .to(el, { opacity: .95, duration: .25, ease: 'none' }, st)
      .to(el, { opacity: 0, duration: .3, ease: 'none' }, st + dur - .3);
  });

  /* 4. the orange centre opens like a sunrise and the hero shows through */
  const t = 5.9;
  tl.call(open, undefined, t);
  if (canClip) {
    tl.to(rim, { opacity: .95, duration: .12, ease: 'none' }, t)
      .to(iris, { r: rMax, duration: .95, ease: 'power2.inOut', onUpdate: draw }, t);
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