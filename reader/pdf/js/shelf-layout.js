// The row still has one continuous book index, even when several spines share a column.
import { clamp, lerp, hash01 } from './anim.js';
import { SHELF_SCALE as S } from './book3d.js';

const MAX_HEIGHT = 18.7;
const SECTION_GAP = 2.6;
const PILE_GAP = 1.45;

function towerShape(id) {
  // Sample once per book. The same books settle the same way after scrolling or reloading.
  return {
    offset: (hash01(id, 1) - 0.5) * 2.1,
    turn: (hash01(id, 2) - 0.5) * 0.13,
    length: 0.87 + hash01(id, 3) * 0.21,
    depth: hash01(id, 4) * 0.55,
  };
}

function at(entries, p) {
  const i = Math.floor(p);
  return lerp(entries[i].x, entries[Math.min(i + 1, entries.length - 1)].x, p - i);
}

// Avoid an empty half-screen at either end of a short shelf.
function frame(center, width, span) {
  const half = Math.min(width / 2, span * 0.47);
  return clamp(center, half, width - half);
}

export function layoutRow(row, p, view, span) {
  const { entries } = row;
  const sections = new Set(row.sections?.slice(1).map(s => s.from));
  const covers = view === 'covers';
  const tower = view === 'tower';
  const stacked = tower || view === 'stack';
  const scale = covers ? Math.min(S, (span * 0.95 - 1.4) / 37) : S;
  let width = 0;
  let center = 0;
  row.floor = 0;
  row.pitch = 3.06;
  if (stacked) {
    // Count the turned book in its original pile, so taking it out never reshuffles later piles.
    let pile;
    const piles = row.piles = [];
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const shape = tower ? (e.shape ??= towerShape(e.meta.id)) : null;
      const thick = Math.max(e.d.T * S, tower ? 2.55 : 1.75);
      const length = e.d.Hc * S * (shape?.length ?? 1);
      if (!pile || (!tower && (sections.has(i) || pile.full + thick > MAX_HEIGHT))) {
        pile = { index: piles.length, start: i, full: 0, height: 0, width: 0, raised: null };
        piles.push(pile);
      }
      pile.full += thick + 0.05;
      e.pile = pile;
      if (!e.flat) {
        pile.raised = e;
        e.slot.scale.setScalar(S);
        e.y = e.d.Hc * S / 2;
        continue;
      }
      e.slot.scale.set(S, length / e.d.Hc, thick / e.d.T);
      e.y = pile.height + thick / 2;
      pile.height += thick + 0.05;
      pile.width = Math.max(pile.width, length);
    }
    for (const col of piles) {
      if (width) width += sections.has(col.start) ? SECTION_GAP : PILE_GAP;
      col.x = width + col.width / 2;
      width += col.width;
      const e = col.raised;
      if (e) {
        e.footprint = e.d.closedW * S;
        if (tower) e.x = 0;
        else {
          if (col.width) width += PILE_GAP;
          e.x = width + e.footprint / 2;
          width += e.footprint;
        }
      }
    }
    for (const e of entries) {
      if (!e.flat) continue;
      e.footprint = e.pile.width;
      e.x = tower ? e.shape.offset : e.pile.x;
      e.y = e.pile.height - e.y - 0.05;
    }
    if (tower) {
      // Follow the column vertically. Its plank is visible only at the bottom.
      const { raised, height, width: pileWidth } = piles[0];
      const travel = Math.max(0, height - MAX_HEIGHT);
      row.pitch = travel / Math.max(1, entries.length - 1);
      row.floor = -travel + row.pitch * p;
      const beside = raised && pileWidth && span > pileWidth + raised.footprint + 7;
      for (const e of entries) {
        if (e.flat) e.y += row.floor;
        if (beside) e.x += e.flat ? -raised.footprint / 2 - 1.6 : pileWidth / 2 + 1.6;
      }
    } else {
      row.pitch = width / piles.length;
      center = frame(at(entries, p) - (row.swipe || 0), width, span);
    }
  } else {
    row.piles = null;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      e.pile = null;
      if (sections.has(i)) width += SECTION_GAP;
      const face = Math.abs(Math.cos(e.yaw));
      const gap = view === 'spines' ? 0.12 : 0.36;
      const w = (face * e.d.closedW + Math.abs(Math.sin(e.yaw)) * e.d.T) * scale + lerp(gap, 0.7, face);
      e.slot.scale.setScalar(scale);
      e.footprint = w;
      e.x = width + w / 2;
      e.y = e.d.Hc * scale / 2;
      width += w;
    }
    center = at(entries, p);
    if (view !== 'classic') {
      // On a narrow phone show a pair of complete covers instead of clipping both neighbours.
      if (covers && span < 34) center = (center + at(entries, Math.min(p + 1, entries.length - 1))) / 2;
      center = frame(center, width, span);
      row.pitch = width / entries.length;
    }
  }
  for (const e of entries) e.x -= center;
}
