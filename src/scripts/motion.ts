import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { paint } from '../lib/organic';
import { shortDay } from '../lib/dates';
import { reduced } from '../lib/calm';

gsap.registerPlugin(ScrollTrigger);

/* ---------- countdown odometer + launch state (runs even with reduced motion) ---------- */
const clock = document.querySelector<HTMLElement>('[data-countdown]');
if (clock) {
  const { open, close, start } = clock.dataset;
  const forceOpen = 'forceOpen' in clock.dataset; // TEMP: registration forced open, remove launch.forceOpen in landing.json to restore the dates
  const [o, c, st] = [open, close, start].map((x) => new Date(x!).getTime());
  const timer = clock.querySelector<HTMLElement>('.clock')!;
  const note = clock.querySelector('[data-sow]')!;
  const tick = () => {
    const now = Date.now();
    const [text, target, label, href] =
      forceOpen ? ['Registration is open', 0, 'Register now', '/register'] :
      now < o ? ['Registration opens in', o, `Registration opens ${shortDay(open!)}`, '#dates'] :
      now <= c ? ['Registration closes in', c, 'Register now', '/register'] :
      now < st ? ['Week 1 begins in', st, 'Registration closed', '#dates'] :
      ['Praxis is live.', 0, 'Enter the journey', '/dashboard'];
    note.textContent = text as string;
    document.querySelectorAll<HTMLAnchorElement>('[data-cta]').forEach((a) => {
      a.setAttribute('href', href as string);
      const span = a.querySelector('[data-cta-label]');
      if (span) span.textContent = label as string;
      else if (now >= st) a.textContent = 'Enter';
    });
    timer.style.display = target ? '' : 'none';
    const s = Math.max(0, Math.floor(((target as number) - now) / 1000));
    const v: Record<string, number> = { d: Math.min(99, Math.floor(s / 86400)), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
    for (const k in v) {
      const str = String(v[k]).padStart(2, '0');
      clock.querySelectorAll<HTMLElement>(`[data-unit="${k}"] .reel`).forEach((r, i) => {
        r.style.transform = `translateY(-${+str[i] * 1.3}em)`;
      });
    }
    timer.setAttribute('aria-label', `${text} ${v.d} days, ${v.h} hours and ${v.m} minutes`);
  };
  tick();
  window.setInterval(tick, 1000);
}

/* ---------- pond ripple, main buttons only ---------- */
document.querySelectorAll<HTMLElement>('[data-cta]').forEach((b) =>
  b.addEventListener('pointerdown', (e) => {
    if (reduced()) return;
    const r = b.getBoundingClientRect(), size = r.width * 2.2;
    const el = document.createElement('span');
    el.className = 'ripple';
    el.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    b.appendChild(el);
    el.addEventListener('animationend', () => el.remove());
  }),
);


/* ---------- shared growing helpers ---------- */
/** Grow a limb (a path with data-limb) from nothing to full length, as part of a timeline. */
function growLimb(tl: gsap.core.Timeline, el: SVGPathElement, at: number, dur: number, ease = 'power1.inOut') {
  const o = { p: 0 };
  paint(el, 0);
  tl.to(o, { p: 1, duration: dur, ease, onUpdate: () => paint(el, o.p) }, at);
}
/** A leaf unfurls: it starts small and folded toward its stem, then opens and settles without bouncing. */
function unfurl(tl: gsap.core.Timeline, els: Element | Element[] | NodeListOf<Element>, at: number, dur = .9, stagger = .12) {
  tl.fromTo(els, { scale: .04, rotation: -34, opacity: 0, transformOrigin: '0% 50%' },
    { scale: 1, rotation: 0, opacity: 1, transformOrigin: '0% 50%', duration: dur, ease: 'power3.out', stagger }, at);
}
/** A Shimul bloom opens: inner petals first, then the outer ring one by one, then the stamens fan out. */
function openBloom(tl: gsap.core.Timeline, bloom: Element, at: number, k = 1) {
  const q = gsap.utils.selector(bloom);
  tl.fromTo(bloom, { scale: .35, opacity: 0, transformOrigin: '50% 50%' }, { scale: 1, opacity: 1, duration: .7 * k, ease: 'power2.out' }, at)
    .fromTo(q('.bl-in'), { scale: .08, opacity: 0, transformOrigin: '50% 100%' }, { scale: 1, opacity: 1, duration: .8 * k, stagger: .06 * k, ease: 'power3.out' }, at)
    .fromTo(q('.bl-pt'), { scale: .06, rotation: -26, opacity: 0, transformOrigin: '50% 100%' }, { scale: 1, rotation: 0, opacity: 1, duration: .95 * k, stagger: .08 * k, ease: 'power3.out' }, at + .12 * k)
    .fromTo(q('.bl-heart, .bl-st'), { scale: .15, opacity: 0, transformOrigin: '50% 50%' }, { scale: 1, opacity: 1, duration: .7 * k, ease: 'power2.out' }, at + .5 * k);
}

const mm = gsap.matchMedia();
const OK = '(prefers-reduced-motion: no-preference)';

/* the Shimul Bloom intro (intro.ts) fires `intro:open` as it starts to open; the hero entrance waits for it */
const html = document.documentElement;
const heroGo = html.classList.contains('intro-on') && !html.classList.contains('intro-open')
  ? new Promise<void>((go) => {
      window.addEventListener('intro:open', () => go(), { once: true });
      window.setTimeout(go, 10000); // never leave the hero waiting
    })
  : null;

if (!reduced()) mm.add(OK, () => {
  /* hero entrance: only the illustration moves, text is never hidden */
  const hold = !!heroGo;
  const packet = gsap.from('.hero .packet-slot', { y: 36, rotate: -5, duration: 1.1, ease: 'elastic.out(1, .7)', paused: hold });
  const sun = gsap.from('.hero .sun', { yPercent: 45, duration: 1.8, ease: 'power3.out', paused: hold });
  heroGo?.then(() => { packet.play(); sun.play(); });

  /* parallax + the sun moving as you leave dawn */
  const hero = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
  gsap.to('.hero .h1', { y: 70, ease: 'none', scrollTrigger: hero });
  gsap.to('.hero .h2', { y: 34, ease: 'none', scrollTrigger: hero });
  gsap.to('.hero .sun', { y: -40, ease: 'none', scrollTrigger: hero });

  /* first shoot: tied to the scroll, so it grows at the pace you scroll and never finishes before you reach it */
  const stemEl = document.querySelector<SVGPathElement>('.shoot-stem .limb');
  const shoot = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '[data-shoot]', start: 'top 92%', end: 'bottom 48%', scrub: 1 } });
  if (stemEl) {
    shoot.to('.lip-l', { rotation: 8, duration: .5, ease: 'power2.out' }, 0).to('.lip-r', { rotation: -8, duration: .5, ease: 'power2.out' }, 0);
    growLimb(shoot, stemEl, 0, 2, 'sine.inOut');
  }
  unfurl(shoot, gsap.utils.toArray('.shoot-leaf'), 1.5, 1.6, .25);

  /* role cards: each icon grows as you scroll it into view */
  gsap.utils.toArray<HTMLElement>('.cards .card').forEach((card) => {
    const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: card.querySelector('.icon'), start: 'top 94%', end: 'top 48%', scrub: 1 } });
    card.querySelectorAll<SVGPathElement>('.icon path.limb').forEach((l, k) => growLimb(tl, l, l.dataset.at ? +l.dataset.at : k * .12, l.dataset.dur ? +l.dataset.dur : 1.1, 'sine.inOut'));
    unfurl(tl, card.querySelectorAll('.ic-pop'), .5, 1.1);
    const b = card.querySelector('.ic-bloom');
    if (b) { gsap.set(b, { transformOrigin: '50% 50%' }); openBloom(tl, b, 1.0, 1.2); }
  });

  /* sunset scroll */
  gsap.fromTo('[data-sunset]', { yPercent: -22 }, { yPercent: 38, ease: 'none', scrollTrigger: { trigger: '.demo', start: 'top bottom', end: 'bottom top', scrub: true } });
  /* sunset turns to dusk: the sky cools, then the fireflies come out */
  gsap.to('[data-dusk]', { opacity: 1, ease: 'none', scrollTrigger: { trigger: '.demo', start: 'top 45%', end: 'bottom 75%', scrub: true } });
  gsap.to('[data-flies]', { opacity: 1, ease: 'none', scrollTrigger: { trigger: '.demo', start: 'center 65%', end: 'bottom 80%', scrub: true } });
  gsap.utils.toArray<Element>('[data-pop]').forEach((el) =>
    gsap.from(el, { scale: .5, rotate: -22, opacity: 0, transformOrigin: '50% 60%', ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 94%', end: 'top 55%', scrub: 1 } }),
  );
});

/* ---------- the growing vine: pinned on desktop, plain vertical vine elsewhere ---------- */
if (!reduced()) mm.add(`${OK} and (min-width: 1000px) and (min-height: 620px)`, () => {
  const root = document.querySelector<HTMLElement>('[data-journey]')!;
  root.classList.add('is-pinned');
  const weeks = Array.from(root.querySelectorAll<HTMLElement>('.week'));
  const grow = root.querySelector<HTMLElement>('.grow')!;
  const q = gsap.utils.selector(root.querySelector('.live-plant'));
  let on = -1;
  const select = (i: number) => {
    if (i === on) return;
    on = i;
    weeks.forEach((w, n) => w.classList.toggle('on', n === i));
  };
  select(0);

  /* camera: weeks 1-2 start close on the seed and soil, then pull back as the plant grows */
  const svg = root.querySelector<SVGSVGElement>('.live-plant')!;
  const FULL = [-12, -24, 424, 648], CLOSE = [100, 300, 200, 300];
  const cam = { x: CLOSE[0], y: CLOSE[1], w: CLOSE[2], h: CLOSE[3] };
  const setCam = () => svg.setAttribute('viewBox', `${cam.x} ${cam.y} ${cam.w} ${cam.h}`);
  setCam();

  const tl = gsap.timeline({ paused: true });
  tl.to(cam, { x: FULL[0], y: FULL[1], w: FULL[2], h: FULL[3], duration: 2.3, ease: 'power1.inOut', onUpdate: setCam }, .15);
  // every stem and root grows by its own schedule (data-at / data-dur, set in Plant.astro)
  root.querySelectorAll<SVGPathElement>('.live-plant .limb').forEach((l) => growLimb(tl, l, +l.dataset.at!, +l.dataset.dur!));
  gsap.set(q('.leaf-2, .leaf-3, .bud, .bloom'), { opacity: 0 });
  tl.to(q('.seed'), { opacity: 0, scale: .8, transformOrigin: '50% 50%', duration: .4, ease: 'power1.out' }, 1.15);
  unfurl(tl, q('.leaf-2'), 1.45, .9, .14);
  unfurl(tl, q('.leaf-3'), 2.4, .8, .07);
  tl.fromTo(q('.bud'), { scale: .1, opacity: 0, transformOrigin: '50% 100%' }, { scale: 1, opacity: 1, duration: .55, stagger: .1, ease: 'power2.out' }, 2.65)
    .to(q('.bud'), { scale: 1.18, opacity: 0, duration: .4, stagger: .1, ease: 'power1.in' }, 3.1);
  q('.bloom').forEach((b, i) => openBloom(tl, b, 3.15 + i * .14));
  tl.to({}, { duration: .1 }, 4.3);

  const st = ScrollTrigger.create({
    trigger: root, start: 'top top', end: '+=2600', pin: true, scrub: 1, animation: tl,
    onUpdate: (s) => {
      select(Math.min(3, Math.floor(s.progress * 4)));
      grow.style.setProperty('--p', String(s.progress));
    },
  });
  const ac = new AbortController();
  weeks.forEach((w, i) =>
    w.querySelector('.node')!.addEventListener('click', () => {
      window.scrollTo({ top: st.start + (st.end - st.start) * ((i + .82) / 4), behavior: 'smooth' });
    }, { signal: ac.signal }),
  );
  return () => { ac.abort(); root.classList.remove('is-pinned'); svg.setAttribute('viewBox', FULL.join(' ')); };
});

/* ---------- desktop pointer extras ---------- */
if (!reduced()) mm.add(`${OK} and (hover: hover) and (pointer: fine)`, () => {
  const ac = new AbortController(), o = { signal: ac.signal };
  document.querySelectorAll<HTMLElement>('[data-tilt]').forEach((c) => {
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      c.style.transform = `rotateX(${-y * 7}deg) rotateY(${x * 9}deg)`;
    }, o);
    c.addEventListener('pointerleave', () => (c.style.transform = ''), o);
  });

  const hero = document.querySelector<HTMLElement>('.hero')!;
  const petals = Array.from(hero.querySelectorAll<HTMLElement>('.petals i'));
  let raf = 0, px = 0, py = 0;
  hero.addEventListener('pointermove', (e) => {
    px = e.clientX; py = e.clientY;
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const h = hero.getBoundingClientRect();
      for (const p of petals) {
        const dx = h.left + p.offsetLeft - px, dy = h.top + p.offsetTop - py, d = Math.hypot(dx, dy);
        const f = d < 170 ? (1 - d / 170) * 70 : 0;
        p.style.translate = f ? `${(dx / d) * f}px ${(dy / d) * f}px` : '';
      }
    });
  }, o);
  hero.addEventListener('pointerleave', () => petals.forEach((p) => (p.style.translate = '')), o);
  return () => { ac.abort(); cancelAnimationFrame(raf); };
});