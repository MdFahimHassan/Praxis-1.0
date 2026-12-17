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
  const q = gsap.utils.selector(root);
  const mist = root.querySelector<HTMLElement>('.shb-mist')!;
  const rim = root.querySelector<HTMLElement>('.shb-rim')!;
  const fly = root.querySelector<HTMLElement>('.shb-fly')!;
  const bloom = root.querySelector<SVGSVGElement>('.shb-bloom')!;
  const bud = q('.shb-bud-g');
  const pts = q('.shb-pt') as SVGGElement[];
  const inner = q('.shb-in') as SVGGElement[];
  const ctr = q('.shb-ctr');
  const dots = q('.shb-dots');
  const line = q('.shb-line p');

  /* a petal's angle, wrapped so it unfurls the short way round */
  const ang = (el: Element) => { const a = Number((el as SVGElement).dataset.a); return a > 180 ? a - 360 : a; };
  const ease = 'back.out(1.8)'; // soft spring

  /* start states */
  gsap.set(bud, { svgOrigin: '0 12' });
  gsap.set(pts, { svgOrigin: '0 0', rotation: 0, scale: .2 });
  gsap.set(inner, { svgOrigin: '0 0', rotation: (_i, el) => ang(el) - 40, scale: 0 });
  gsap.set([ctr, dots], { svgOrigin: '0 0', scale: 0 });
  gsap.set(line, { y: 12 });

  let ended = false;
  let flyTl: gsap.core.Timeline | undefined;
  const ac = new AbortController();
  const finish = () => {
    if (ended) return;
    ended = true;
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

  /* 2-3 loose petals blow off the bloom and settle onto the hero's own petals */
  const blow = () => {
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

    flyTl = gsap.timeline({ onComplete: finish });
    [0, 1, 2].forEach((i) => {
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
      const one = gsap.timeline();
      one.set(pts[i], { opacity: 0 }, 0)
        .set(s, { opacity: 1 }, 0)
        .to(s, { x: dx * .3, y: dy * .3 - H * .1, rotation: spin[i] * .35, scale: 1.08, duration: .3, ease: 'power2.out' })
        .to(s, { x: dx, y: dy, rotation: spin[i], scale: sEnd, duration: .5, ease: 'sine.inOut' })
        .to(s, { opacity: 0, duration: .2, ease: 'none' }, '>-.2');
      flyTl!.add(one, i * .05);
    });
  };

  const tl = gsap.timeline({ onComplete: () => { if (!flyTl) finish(); } }); // the petals' timeline ends the intro
  tl.to(bud, { opacity: 0, scale: 1.18, duration: .22, ease: 'power1.in' }, .2)
    .to(pts, { rotation: (_i, el) => ang(el), scale: 1, duration: .46, ease, stagger: .07 }, .14)
    .to(pts, { opacity: 1, duration: .1, ease: 'none', stagger: .07 }, .14)
    .to(inner, { rotation: (_i, el) => ang(el), scale: .62, duration: .4, ease, stagger: .05 }, .42)
    .to(inner, { opacity: 1, duration: .1, ease: 'none', stagger: .05 }, .42)
    .to(ctr, { scale: 1, opacity: 1, duration: .32, ease: 'back.out(2.4)' }, .5)
    .to(dots, { scale: 1, opacity: 1, duration: .3, ease: 'back.out(2)' }, .56)
    .to(line, { opacity: 1, y: 0, duration: .36, ease: 'power2.out' }, .42);

  /* the orange centre opens like a sunrise and the hero shows through */
  const t = .85;
  tl.call(open, undefined, t);
  if (canClip) {
    tl.set(rim, { opacity: .95 }, t)
      .to(iris, { r: rMax, duration: .8, ease: 'power2.in', onUpdate: draw }, t);
  } else {
    tl.to(mist, { opacity: 0, duration: .6, ease: 'power1.in' }, t); // no clip-path path(): plain fade
  }
  tl.call(blow, undefined, t);
}
