import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/* ---------- countdown odometer + launch state (runs even with reduced motion) ---------- */
const clock = document.querySelector<HTMLElement>('[data-countdown]');
if (clock) {
  const { open, close, start } = clock.dataset;
  const [o, c, st] = [open, close, start].map((x) => new Date(x!).getTime());
  const timer = clock.querySelector<HTMLElement>('.clock')!;
  const note = clock.querySelector('[data-sow]')!;
  const tick = () => {
    const now = Date.now();
    const [text, target, label, href] =
      now < o ? ['Registration opens in', o, 'Registration opens 19 Jan', '#dates'] :
      now <= c ? ['Registration closes in', c, 'Register now', '/register'] :
      now < st ? ['Week 1 begins in', st, 'Registration closed', '#dates'] :
      ['Praxis is live.', 0, 'Enter the journey', '/journey'];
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
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
document.querySelectorAll<HTMLElement>('[data-cta]').forEach((b) =>
  b.addEventListener('pointerdown', (e) => {
    if (calm.matches) return;
    const r = b.getBoundingClientRect(), size = r.width * 2.2;
    const el = document.createElement('span');
    el.className = 'ripple';
    el.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    b.appendChild(el);
    el.addEventListener('animationend', () => el.remove());
  }),
);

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

mm.add(OK, () => {
  /* hero entrance: only the illustration moves, text is never hidden */
  const hold = !!heroGo;
  const packet = gsap.from('.hero .packet-slot', { y: 36, rotate: -5, duration: 1.1, ease: 'elastic.out(1, .7)', paused: hold });
  const sun = gsap.from('.hero .sun', { yPercent: 45, duration: 1.8, ease: 'power3.out', paused: hold });
  heroGo?.then(() => { packet.play(); sun.play(); });

  /* parallax + the sun moving as you leave dawn */
  const hero = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
  gsap.to('.hero .h1', { y: 70, ease: 'none', scrollTrigger: hero });
  gsap.to('.hero .h2', { y: 34, ease: 'none', scrollTrigger: hero });
  gsap.to('.hero .sun', { y: -150, ease: 'none', scrollTrigger: hero });

  /* first shoot */
  const shoot = gsap.timeline({ scrollTrigger: { trigger: '[data-shoot]', start: 'top 80%', once: true } });
  shoot
    .fromTo('.shoot-stem', { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1, ease: 'power2.inOut' })
    .from('.shoot-leaf', { scale: .08, opacity: 0, transformOrigin: '0% 50%', duration: 1, stagger: .14, ease: 'elastic.out(1, .55)' }, '-=.25');

  /* sunset scroll */
  gsap.fromTo('[data-sunset]', { yPercent: -22 }, { yPercent: 38, ease: 'none', scrollTrigger: { trigger: '.demo', start: 'top bottom', end: 'bottom top', scrub: true } });
  /* sunset turns to dusk: the sky cools, then the fireflies come out */
  gsap.to('[data-dusk]', { opacity: 1, ease: 'none', scrollTrigger: { trigger: '.demo', start: 'top 45%', end: 'bottom 75%', scrub: true } });
  gsap.to('[data-flies]', { opacity: 1, ease: 'none', scrollTrigger: { trigger: '.demo', start: 'center 65%', end: 'bottom 80%', scrub: true } });
  gsap.utils.toArray<Element>('[data-pop]').forEach((el) =>
    gsap.from(el, { scale: .55, rotate: -70, duration: 1.2, ease: 'elastic.out(1, .6)', scrollTrigger: { trigger: el, start: 'top 90%', once: true } }),
  );
});

mm.add(`${OK} and (min-width: 981px)`, () => {
  gsap.fromTo('[data-roots] path', { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, stagger: .06, ease: 'none', scrollTrigger: { trigger: '[data-roots]', start: 'top 88%', end: 'top 38%', scrub: .6 } });
});

/* ---------- the growing vine: pinned on desktop, plain vertical vine elsewhere ---------- */
mm.add(`${OK} and (min-width: 1000px) and (min-height: 620px)`, () => {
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

  const draw = { strokeDashoffset: 0, ease: 'none' };
  gsap.set(q('.roots path, .stem1, .stem2 path'), { strokeDasharray: '1 2', strokeDashoffset: 1.01 });
  gsap.set(q('.pop'), { scale: 0, opacity: 0 });
  const open = { scale: 1, opacity: 1, ease: 'back.out(2)' };
  const tl = gsap.timeline({ paused: true });
  tl.to(q('.roots path'), { ...draw, duration: .7, stagger: .06 }, 0)
    .to(q('.stem1'), { ...draw, duration: .55 }, 1)
    .to(q('.seed'), { opacity: 0, duration: .3 }, 1.2)
    .to(q('.leaf-2'), { ...open, duration: .4, stagger: .12 }, 1.45)
    .to(q('.stem2 path'), { ...draw, duration: .55, stagger: .08 }, 2)
    .to(q('.leaf-3'), { ...open, duration: .3, stagger: .05 }, 2.4)
    .to(q('.bud'), { ...open, duration: .3, stagger: .08 }, 2.65)
    .to(q('.bud'), { scale: 0, opacity: 0, duration: .25, stagger: .08, ease: 'none' }, 3.15)
    .to(q('.bloom'), { ...open, duration: .45, stagger: .09 }, 3.25)
    .to({}, { duration: .1 }, 3.9);

  const st = ScrollTrigger.create({
    trigger: root, start: 'top top', end: '+=2600', pin: true, scrub: .5, animation: tl,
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
  return () => { ac.abort(); root.classList.remove('is-pinned'); };
});

/* ---------- desktop pointer extras ---------- */
mm.add(`${OK} and (hover: hover) and (pointer: fine)`, () => {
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