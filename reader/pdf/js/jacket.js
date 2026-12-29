// Flat print views of a complete case. The model and the studio share dimensions,
// plate generators and the original Folio dies. No WebGL is needed to export.
import { drawModernCover, drawModernBack, drawModernSpine } from '../../js/modern-cover.js';
import { bindingDims } from './binding-dims.js';
import { coverStamp, spineStamp, emboss } from '../../js/dies.js';

let grain;
export async function loadBindings(files) {
  const fonts = [
    ['Folio Serif', 'folio-serif'], ['Folio Serif', 'folio-serif-italic', 'italic'],
    ['Folio Caps', 'folio-caps'], ['Frank Ruhl Libre', 'frank-ruhl-libre-hebrew-400-normal'],
  ];
  const image = new Image();
  image.src = files ? files.bindings : new URL('../assets/ui/bindings.webp', import.meta.url);
  return Promise.allSettled([
    image.decode().then(() => { grain = image; }),
    ...fonts.map(async ([name, key, style = 'normal']) => {
      const root = key.startsWith('folio') ? '../fonts/' : '../../fonts/';
      const url = files ? files[key] : new URL(root + key + '.woff2', import.meta.url);
      const face = new FontFace(name, 'url("' + url + '")', { style });
      document.fonts.add(face);
      await face.load();
    }),
  ]);
}

export function jacketSize(book, side, height) {
  const d = bindingDims(book.pages, book.aspect || 2 / 3, book.paper);
  // Standalone covers are exactly 2:3. From a shelf book use its actual boards.
  if (!book.aspect) {
    const extra = d.Hc * 2 / 3 - d.Wc;
    d.Wc += extra;
    d.Wp += extra;
    d.closedW += extra;
    d.center.x += extra / 2;
  }
  const board = Math.round(height * d.Wc / d.Hc);
  const spine = Math.round(height * d.arc / d.Hc);
  const width = side === '3d' ? Math.round(height * Math.max(0.8, d.closedW / d.Hc)) : side === 'wrap' ? board * 2 + spine : side === 'spine' ? spine : board;
  return { d, width, board, spine };
}

export function paintJacket(canvas, book, look, side, height) {
  const { d, width, board, spine } = jacketSize(book, side, height);
  canvas.height = height;
  canvas.width = width;
  const face = d.T + 0.35;
  function paint(target, part) {
    if (look.coverMode === 'cloth') {
      const res = height / d.Hc;
      const impression = part === 'spine'
        ? spineStamp(book, look, d.arc, d.Hc, face, res)
        : coverStamp(book, look, d.Wc, d.Hc, res, part === 'back');
      emboss(target, impression, look.material, grain);
    } else if (part === 'spine') drawModernSpine(target, book, look, face / d.arc);
    else if (part === 'back') drawModernBack(target, book, look);
    else drawModernCover(target, book, look);
  }
  if (side !== 'wrap') return paint(canvas, side);
  const x = canvas.getContext('2d', { willReadFrequently: true });
  const scratch = document.createElement('canvas');
  scratch.height = height;
  let at = 0;
  const order = book.rtl ? ['front', 'spine', 'back'] : ['back', 'spine', 'front'];
  for (const part of order) {
    scratch.width = part === 'spine' ? spine : board;
    paint(scratch, part);
    x.drawImage(scratch, at, 0);
    at += scratch.width;
  }
  scratch.width = 0;
}
