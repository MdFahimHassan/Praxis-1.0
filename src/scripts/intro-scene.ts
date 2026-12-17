/* The landscape behind the intro. Painted once on a canvas (and again on resize), so detail costs
   nothing while the plant animates. Seeded random: it looks the same on every visit. */

export function paintScene(canvas: HTMLCanvasElement, W: number, H: number, gy: number, u: number) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const g = canvas.getContext('2d')!;
  g.scale(dpr, dpr);

  let seed = 11;
  const rnd = (a = 0, b = 1) => {
    seed = (seed * 16807) % 2147483647;
    return a + (seed / 2147483647) * (b - a);
  };
  const bed = gy - 17 * u; // where the field ends and the dug soil begins

  const fade = (y0: number, y1: number, top: string, bottom: string) => {
    const f = g.createLinearGradient(0, y0, 0, y1);
    f.addColorStop(0, top);
    f.addColorStop(1, bottom);
    return f;
  };
  const oval = (x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, turn = 0) => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
  };

  /* thin clouds */
  for (let c = 0; c < 4; c++) {
    const cx = rnd(0, W), cy = rnd(H * .08, H * .3), w = rnd(70, 140);
    for (let i = 0; i < 14; i++) {
      const x = cx + rnd(-w, w), y = cy + rnd(-9, 9), r = rnd(22, 48);
      const f = g.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, 'rgba(255,255,255,.34)');
      f.addColorStop(1, 'rgba(255,255,255,0)');
      g.save();
      g.translate(x, y);
      g.scale(1.9, .55);
      g.translate(-x, -y);
      oval(x, y, r, r, f);
      g.restore();
    }
  }

  /* a ridge line: a few broad summits, roughened by repeated midpoint displacement */
  const ridge = (base: number, height: number, rough: number, summits: number) => {
    let pts = Array.from({ length: summits + 1 }, (_, i) =>
      [(i / summits) * (W + 80) - 40, base - height * (i % 2 ? rnd(.7, 1) : rnd(.15, .5))]);
    let amp = height * rough;
    for (let pass = 0; pass < 6; pass++) {
      const next = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        next.push([(pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2 + rnd(-amp, amp)], pts[i]);
      }
      pts = next;
      amp *= .52;
    }
    return pts;
  };
  const range = (pts: number[][], fill: CanvasGradient, shade: string) => {
    g.beginPath();
    g.moveTo(-40, H);
    pts.forEach(([x, y]) => g.lineTo(x, y));
    g.lineTo(W + 40, H);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    /* spurs and gullies running down from the crest give the slopes volume */
    g.save();
    g.clip();
    g.strokeStyle = shade;
    g.lineCap = 'round';
    for (let i = 6; i < pts.length - 6; i += 7) {
      let [x, y] = pts[i];
      const lean = rnd(.25, .9);
      for (let s = 0; s < 8; s++) {
        g.lineWidth = 2 + s * 2.4;
        g.globalAlpha = .1 * (1 - s / 8);
        g.beginPath();
        g.moveTo(x, y);
        x += lean * 9 + rnd(-5, 5);
        y += 9;
        g.lineTo(x, y);
        g.stroke();
      }
    }
    g.restore();
  };

  const far = Math.min(H * .25, W * .5);
  range(ridge(bed - far * .3, far * .85, .2, 6), fade(bed - far * 1.2, bed, '#96adc2', '#e3e1d8'), '#5d7894');
  range(ridge(bed - far * .16, far * .62, .2, 5), fade(bed - far * .8, bed, '#6f8f93', '#cbd3c2'), '#3d5f66');
  const wood = ridge(bed - far * .07, far * .36, .16, 4);
  range(wood, fade(bed - far * .45, bed, '#4d7356', '#93a877'), '#2c4a35');
  /* tree line */
  for (let i = 0; i < wood.length; i++) {
    const [x, y] = wood[i];
    for (let k = 0; k < 3; k++) {
      const r = rnd(1.8, 4.6);
      oval(x + rnd(-5, 5), y + rnd(0, 13) + k * 3, r * .75, r, ['#3f6446', '#4a7150', '#37593f'][k]);
    }
  }

  /* meadow */
  const meadow = bed - far * .09;
  g.beginPath();
  g.moveTo(0, meadow + 8);
  g.bezierCurveTo(W * .3, meadow - 10, W * .65, meadow + 14, W, meadow - 2);
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.fillStyle = fade(meadow, bed, '#a3b866', '#718f3d');
  g.fill();
  for (let i = 0; i < W * .9; i++) {
    const x = rnd(0, W), y = rnd(meadow + 6, bed + 4);
    g.strokeStyle = rnd() > .5 ? 'rgba(62,92,38,.45)' : 'rgba(196,208,122,.45)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + rnd(-2, 2), y - rnd(2, 6));
    g.stroke();
  }

  /* dug soil: crumbs grow larger towards the viewer */
  g.beginPath();
  g.moveTo(0, bed);
  for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, bed + rnd(-3, 3));
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.fillStyle = fade(bed, H, '#8c6440', '#4a3020');
  g.fill();
  const depth = Math.max(1, H - bed);
  const crumbs = Math.min(2600, Math.round((W * depth) / 110));
  for (let i = 0; i < crumbs; i++) {
    const d = i / crumbs; // drawn far to near
    const x = rnd(0, W), y = bed + d * depth + rnd(-4, 4);
    const r = rnd(.8, 2.4) + d * rnd(0, 5);
    const turn = rnd(-.5, .5);
    oval(x + r * .25, y + r * .45, r * 1.25, r * .7, 'rgba(36,20,10,.38)', turn);
    oval(x, y, r * 1.15, r * .72, ['#8a623f', '#765035', '#9a7049', '#644129'][Math.floor(rnd(0, 4))], turn);
    if (r > 3) oval(x - r * .25, y - r * .25, r * .55, r * .25, 'rgba(214,174,128,.35)', turn);
  }

  /* grass fringe along the far edge of the bed */
  for (let x = 0; x < W; x += 3) {
    g.strokeStyle = ['#5d7d31', '#769640', '#4c6a2a'][Math.floor(rnd(0, 3))];
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x, bed + rnd(0, 4));
    g.quadraticCurveTo(x + rnd(-2, 3), bed - 4, x + rnd(-5, 7), bed - rnd(4, 12));
    g.stroke();
  }
}