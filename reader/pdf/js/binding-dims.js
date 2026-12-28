// Shared by the WebGL model and the full-size flat jacket exporter.
import { clamp } from './anim.js';
import { leavesOf } from './leaves.js';

/** calRel: the paper's thickness relative to Folio's own book wove (1), see paper.js; from: the page its leaves begin with (leaves.js). */
export function bindingDims(pages, aspect, calRel = 1, from = 1) {
  aspect = clamp(aspect || 0.7, 0.42, 2.2);
  let Hp = 22.6;
  let Wp = Hp * aspect;
  if (Wp > 17.4) {
    Wp = 17.4;
    Hp = Wp / aspect;
  }
  const ov = 0.36; // board overhang beyond the leaves
  const bt = 0.2; // board thickness
  const jb = 0.3; // half the joint gap between boards at the spine
  const tp = clamp(0.55 + pages * 0.0082 * calRel, 0.7, 5.6); // text block thickness
  const leaves = leavesOf(pages, from);
  const Hc = Hp + 2 * ov;
  const Wc = Wp + ov - jb;
  const T = tp + 2 * bt;
  // the block is rounded and backed: its spine bulges out and its fore-edge is hollow by as much (as modelled
  // in tools/blender/old/folio_book.py), more for a thicker book
  const rd = clamp(0.11 * tp + 0.1, 0.1, 0.5);
  const d = { pages, from, aspect, calRel, Hp, Wp, ov, bt, jb, tp, leaves, Hc, Wc, T, rd };
  // the shut spine: its outer extent and its arc (the spine's artwork is laid out for that width)
  const c = spineCurve(d, Math.PI, 0);
  d.arc = c.outerArc;
  // closed-book bounding box (book frame) → centre used as the rotation pivot on the shelf
  const minX = Math.min(-0.42, c.minX);
  const maxX = jb + Wc;
  d.center = { x: (minX + maxX) / 2, y: 0, z: tp / 2 };
  d.closedW = maxX - minX;
  return d;
}

// ------------------------------------------------------------------------------------------- the spine's curve
// The case spine runs from the back board's spine edge round to the front board's. Shut, it must clear the
// block's round with a little hollow behind it; open, it lies nearly flat under the gutter. Between the
// board and the spine's round the cloth dips into a French groove (the joint).
export const SPINE_NS = 26;
const SPINE_CLEAR = 0.05; // the hollow between the block's round and the spine
const SPINE_TUCK = 0.08; // the spine's ends run this far into the boards' edges (no chink at the corners)
export const GROOVE = { depth: 0.12, at: 0.32 + SPINE_TUCK, width: 0.17 }; // cm: how deep, how far from the board, how wide

/** The spine's centre line for a cover angle (0 open … π shut) and openness: points, unit tangents, arc. */
export function spineCurve(d, angle, o) {
  const { jb, bt, tp, rd } = d;
  const zc = tp / 2;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const rot = (x, z) => [x * ca + (z - zc) * sa, -x * sa + (z - zc) * ca + zc];
  const x0 = jb + SPINE_TUCK;
  const A = [x0, -bt / 2];
  const dA = [-1, 0];
  const B = rot(-x0, -bt / 2);
  const dB = [-ca, sa];
  const dist = Math.hypot(B[0] - A[0], B[1] - A[1]) - 2 * SPINE_TUCK;
  // shut, the handles reach far enough for the curve to clear the round (x at mid-curve = x0 − ¾k)
  const kRound = (x0 + rd + SPINE_CLEAR + bt / 2) / 0.75;
  const k = Math.max(Math.min(0.9, dist * 0.36), kRound * (1 - o));
  const sag = 0.28 * o;
  const P1 = [A[0] + dA[0] * k, A[1] + dA[1] * k - sag];
  const P2 = [B[0] - dB[0] * k, B[1] - dB[1] * k - sag];
  const pts = [];
  const tans = [];
  for (let i = 0; i <= SPINE_NS; i++) {
    const t = i / SPINE_NS;
    const it = 1 - t;
    const x = it * it * it * A[0] + 3 * it * it * t * P1[0] + 3 * it * t * t * P2[0] + t * t * t * B[0];
    const z = it * it * it * A[1] + 3 * it * it * t * P1[1] + 3 * it * t * t * P2[1] + t * t * t * B[1];
    const dx = 3 * it * it * (P1[0] - A[0]) + 6 * it * t * (P2[0] - P1[0]) + 3 * t * t * (B[0] - P2[0]);
    const dz = 3 * it * it * (P1[1] - A[1]) + 6 * it * t * (P2[1] - P1[1]) + 3 * t * t * (B[1] - P2[1]);
    const l = Math.hypot(dx, dz) || 1;
    pts.push([x, z]);
    tans.push([dx / l, dz / l]);
  }
  const arc = [0];
  for (let i = 1; i <= SPINE_NS; i++) arc.push(arc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = arc[SPINE_NS] || 1;
  // the outer surface: half the spine's thickness out, less the groove near each end
  const half = bt / 2;
  const dips = arc.map((a) => grooveDip(a) + grooveDip(L - a));
  let outerArc = 0;
  let minX = Infinity;
  let prev = null;
  for (let i = 0; i <= SPINE_NS; i++) {
    const ho = half - dips[i];
    const q = [pts[i][0] - tans[i][1] * ho, pts[i][1] + tans[i][0] * ho];
    if (prev) outerArc += Math.hypot(q[0] - prev[0], q[1] - prev[1]);
    prev = q;
    minX = Math.min(minX, q[0]);
  }
  return { pts, tans, arc, L, dips, outerArc, minX };
}

/** How far the cloth dips into the French groove at arc distance a from a board. */
function grooveDip(a) {
  const t = (a - GROOVE.at) / GROOVE.width;
  return GROOVE.depth * Math.exp(-t * t);
}
