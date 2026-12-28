// The new plates share a 100-unit coordinate system. Use 'fit' for medallions
// and 'bleed' for edge-to-edge scenes. No device-pixel noise or network assets.
import { prints, voyages } from './cover-posters.js';
import { depth, maps } from './cover-space.js';
import { crafts } from './cover-crafts.js';

export const ATELIER = [
  ['סדנה', prints],
  ['מסעות', voyages],
  ['ממדים', depth],
  ['אטלס', maps],
  ['מלאכות', crafts],
];

const tau = 2 * Math.PI;
const { sin, cos } = Math;
export function paintPlate(ctx, w, h, inks, random, draw, mode) {
  const [paper, ink, spot, gold] = inks;
  const s = Math.min(w, h) / 100;
  if (mode === 'fit') {
    ctx.translate((w - 100 * s) / 2, (h - 100 * s) / 2);
    ctx.scale(s, s);
  } else {
    ctx.scale(w / 100, h / 100);
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const rand = (a, b) => a + (b - a) * random();
  const pick = (list) => list[Math.floor(random() * list.length)];
  const polar = (x, y, r, t) => [x + r * cos(t), y + r * sin(t)];
  const points = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, i / n, (i * tau) / n));
  function layer(fn) {
    ctx.save();
    fn();
    ctx.restore();
  }
  function place(x, y, angle, scale, fn) {
    layer(() => {
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      fn();
    });
  }
  function fade(opacity, fn) {
    layer(() => {
      ctx.globalAlpha *= opacity;
      fn();
    });
  }
  function clip(shape, fn) {
    layer(() => {
      ctx.clip(shape);
      fn();
    });
  }
  function curve(ps, closed = false) {
    const p = new Path2D();
    for (const [x, y] of ps) p.lineTo(x, y);
    if (closed) p.closePath();
    return p;
  }
  function path(color, shape, width = 0) {
    const p = typeof shape === 'string' ? new Path2D(shape) : shape;
    if (width) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke(p);
    } else {
      ctx.fillStyle = color;
      ctx.fill(p);
    }
    return p;
  }
  const line = (c, width, ps) => path(c, curve(ps), width);
  const poly = (c, ps) => path(c, curve(ps, true));
  function rect(c, x, y, width, height) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, width, height);
  }
  function oval(c, x, y, rx, ry = rx, angle = 0, stroke = 0) {
    const p = new Path2D();
    p.ellipse(x, y, rx, ry, angle, 0, tau);
    return path(c, p, stroke);
  }
  const ring = (c, x, y, r, width) => oval(c, x, y, r, r, 0, width);
  function stops(g, colors) {
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
    return g;
  }
  const gradient = (colors, x = 0, y = 0, u = 0, v = 100) => stops(ctx.createLinearGradient(x, y, u, v), colors);
  const glow = (colors, x, y, radius) => stops(ctx.createRadialGradient(x, y, 0, x, y, radius), colors);
  // A reusable ink screen, clipped in print coordinates.
  function hatch(shape, color, angle, pitch, width) {
    clip(shape, () =>
      place(50, 50, angle, 1, () => {
        const p = new Path2D();
        for (let y = -75; y <= 75; y += pitch) {
          p.moveTo(-75, y);
          p.lineTo(75, y);
        }
        path(color, p, width);
      }),
    );
  }
  function stars(n, yMax = 100) {
    for (let i = 0; i < n; i++) {
      const x = rand(0, 100),
        y = rand(0, yMax),
        r = rand(0.12, 0.64);
      oval(paper, x, y, r);
      if (i % 11 === 0) {
        oval(gold, x, y, r * 4, r / 2);
        oval(gold, x, y, r / 2, r * 5);
      }
    }
  }
  draw({
    ctx,
    paper,
    ink,
    spot,
    gold,
    inks,
    rand,
    pick,
    points,
    polar,
    layer,
    place,
    fade,
    clip,
    curve,
    path,
    line,
    poly,
    rect,
    oval,
    ring,
    gradient,
    glow,
    hatch,
    stars,
  });
}
