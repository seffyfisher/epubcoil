// Right-to-left books: the spine on the right of the front cover.
//
// Folio's shut book is bound on the left: its spine at x ≈ 0, its boards running to +x. A Hebrew book is bound on the
// right. On the shelf the shut book is mirrored across x (scale.x = −1 on its model group), which puts the spine on the
// right of the front cover and keeps the front cover facing whoever looks; the cover, back and spine artwork would be mirrored
// too, so their u is flipped back (1 − u) and the text stays readable. Turned spine-out, a mirrored book would show its
// fore-edge, so its shelf turn goes the other way (yaw −π/2 instead of +π/2), which brings the spine to the front again.
//
// In the reader's hands the open book is not mirrored (its pages must stay as they are); instead the block hinges on the
// right (block.js, d.hingeRight), the mirror image of the left hinge, so the shut book there is the mirror image too.

const flipped = new WeakMap(); // geometry → its u values as built (unflipped)

function flipU(geo, on) {
  if (!geo || !geo.attributes.uv) return;
  const uv = geo.attributes.uv;
  let base = flipped.get(geo);
  if (!base) {
    if (!on) return;
    base = Float32Array.from(uv.array);
    flipped.set(geo, base);
  }
  for (let i = 0; i < uv.count; i++) uv.array[i * 2] = on ? 1 - base[i * 2] : base[i * 2];
  uv.needsUpdate = true;
}

/** Put a shelf book's model the way its direction asks: mirrored for a right-to-left book, as built otherwise. */
export function applyShelfDirection(e) {
  if (!e || !e.model) return;
  const on = Boolean(e.meta && e.meta.rtl);
  const g = e.model.group;
  const cx = e.d.center.x;
  g.scale.x = on ? -1 : 1;
  g.position.x = on ? cx : -cx;
  const m = e.model;
  flipU(m.front.geometry, on);
  flipU(m.back.geometry, on);
  flipU(m.spine.mesh.geometry, on);
  m.spine.heFlip = on;
}

/** After SpineMesh.update rewrote its uvs: keep them flipped for a mirrored book. */
export function reflipSpine(spine) {
  if (!spine || !spine.heFlip) return;
  const geo = spine.mesh.geometry;
  flipped.delete(geo); // rewritten from scratch by update
  flipU(geo, true);
}

/** The shelf turn of a book: spine-out books face their spine forward, mirrored ones by turning the other way. */
export function shelfYaw(e, yaw) {
  return e && e.meta && e.meta.rtl ? -yaw : yaw;
}
