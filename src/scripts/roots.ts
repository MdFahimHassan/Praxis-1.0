// The root system under "Three of you. One plant.": tapered roots that fork and grow with scroll.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

type Pt = { x: number; y: number };
type Root = { pts: Pt[]; w0: number; w1: number; t0: number; dur: number };

const canvas = document.querySelector<HTMLCanvasElement>('[data-roots]');
if (canvas) start(canvas);

function start(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const state = { p: 0 };
  let W = 0, H = 0, roots: Root[] = [];

  const build = () => {
    // fixed seed: the same plant on every visit and every resize
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const STEPS = 48, top = 30, cx = W / 2;

    const curve = (a: Pt, b: Pt, c: Pt, d: Pt, wobble: number): Pt[] => {
      const phase = rnd() * 6.3;
      return Array.from({ length: STEPS + 1 }, (_, i) => {
        const t = i / STEPS, u = 1 - t;
        const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
        const n = Math.sin(Math.PI * t) * wobble * (Math.sin(t * 11 + phase) + .5 * Math.sin(t * 27 + phase * 2));
        return {
          x: k[0] * a.x + k[1] * b.x + k[2] * c.x + k[3] * d.x + n * .6,
          y: k[0] * a.y + k[1] * b.y + k[2] * c.y + k[3] * d.y + n,
        };
      });
    };

    // one main root per card (card centres: three columns with 20px gaps)
    const col = (W - 40) / 3, O = { x: cx, y: top }, drop = H - top;
    const main = [col / 2, cx, W - col / 2].map((x, i): Root => ({
      pts: i === 1
        ? curve(O, { x: cx - 14, y: top + drop * .35 }, { x: cx + 16, y: top + drop * .65 }, { x, y: H }, 2.5)
        : curve(O, { x: cx + (x - cx) * .04, y: top + drop * .62 }, { x, y: top + drop * .2 }, { x, y: H }, 3),
      w0: 10, w1: 4, t0: i === 1 ? 0 : .04, dur: .6,
    }));
    roots = [...main];

    // side roots start on their parent, lean downward and begin once the parent's tip has passed
    const fork = (parent: Root, f: number, side: number, len: number, depth: number) => {
      const i = Math.round(f * STEPS), a = parent.pts[i], next = parent.pts[Math.min(STEPS, i + 1)];
      const heading = Math.atan2(next.y - a.y, next.x - a.x);
      const angle = heading + side * (.6 + rnd() * .5);
      const reach = Math.min(len, Math.max(8, (H - 8 - a.y) * 1.5));
      const end = {
        x: a.x + Math.cos(angle) * reach,
        y: Math.min(H - 4, a.y + Math.sin(angle) * reach * .7 + reach * .35),
      };
      const c1 = { x: a.x + Math.cos(angle) * reach * .4, y: a.y + Math.sin(angle) * reach * .4 };
      const c2 = { x: end.x - (end.x - a.x) * .15, y: end.y - reach * .25 };
      const width = (parent.w0 + (parent.w1 - parent.w0) * f) * .5;
      const child: Root = {
        pts: curve(a, c1, c2, end, 1.8), w0: width, w1: .6,
        t0: parent.t0 + parent.dur * f, dur: depth ? .16 : .26,
      };
      roots.push(child);
      if (!depth) {
        fork(child, .3 + rnd() * .15, -side, reach * .45, 1);
        fork(child, .62 + rnd() * .15, side, reach * .35, 1);
      }
    };
    main.forEach((m, n) => {
      [.22, .4, .57, .74].forEach((f, i) => {
        const side = (i + n) % 2 ? 1 : -1;
        fork(m, f + (rnd() - .5) * .08, side, (W * .035 + 18) * (.7 + rnd() * .6), 0);
      });
    });

    const last = Math.max(...roots.map((r) => r.t0 + r.dur));
    roots.forEach((r) => { r.t0 /= last; r.dur /= last; });
  };

  const leaf = (angle: number, len: number, color: string) => {
    ctx.save();
    ctx.translate(W / 2, 20);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * .2, -len * .34, len * .68, -len * .34, len, 0);
    ctx.bezierCurveTo(len * .68, len * .34, len * .2, len * .34, 0, 0);
    ctx.fill();
    ctx.restore();
  };

  const draw = () => {
    const P = state.p;
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';

    for (const r of roots) {
      const local = Math.min(1, Math.max(0, (P - r.t0) / r.dur));
      if (!local) continue;
      const head = local * (r.pts.length - 1);
      for (let i = 0; i < head; i++) {
        const a = r.pts[i], b = r.pts[i + 1], part = Math.min(1, head - i);
        const t = i / (r.pts.length - 1);
        // the growing tip stays fine, then thickens as it moves on
        const tip = local < 1 ? Math.min(1, .3 + (head - i) / 9) : 1;
        ctx.strokeStyle = r.w0 > 6 ? '#7A5634' : '#8A6540';
        ctx.lineWidth = Math.max(.5, (r.w0 + (r.w1 - r.w0) * Math.pow(t, .7)) * tip);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(a.x + (b.x - a.x) * part, a.y + (b.y - a.y) * part);
        ctx.stroke();
      }
    }

    // a seedling on top, so the roots belong to something
    const s = Math.min(1, P / .25);
    if (s > 0) {
      ctx.strokeStyle = '#4C8C3F';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(W / 2, 31);
      ctx.lineTo(W / 2, 31 - 11 * s);
      ctx.stroke();
      leaf(-Math.PI + .45, 26 * s, '#4C8C3F');
      leaf(-.45, 26 * s, '#6FA354');
    }
  };

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return; // hidden on narrow screens
    W = w; H = h;
    const r = Math.min(devicePixelRatio || 1, 2);
    canvas.width = W * r; canvas.height = H * r;
    ctx.setTransform(r, 0, 0, r, 0, 0);
    build();
    draw();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference) and (min-width: 981px)', () => {
    // a long scrub lets the growth glide between scroll steps
    gsap.fromTo(state, { p: 0 }, { p: 1, ease: 'none', onUpdate: draw, scrollTrigger: { trigger: canvas, start: 'top 92%', end: 'top 36%', scrub: 1.4 } });
  });
  mm.add('(prefers-reduced-motion: reduce)', () => { state.p = 1; draw(); });
}