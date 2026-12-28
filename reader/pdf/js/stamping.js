// Upload the same die impressions used for the studio's print exports.
import { bindingTexture } from './textures.js';
import { coverStamp, spineStamp } from '../../js/dies.js';
export { SPINES, capitals, titleParts } from '../../js/dies.js';

export function coverArt(meta, look, W, H, aniso, res = 72, back = false) {
  return bindingTexture(coverStamp(meta, look, W, H, Math.min(res, 1024 / W), back), aniso);
}

export function spineArt(meta, look, arc, H, face, aniso, res = 66) {
  return bindingTexture(spineStamp(meta, look, arc, H, face, Math.min(res, 1536 / H)), aniso);
}
