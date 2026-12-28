// Import PDFs into the library and export them back out with annotations flattened in.

import { openPdf, readMeta, readOutline, renderPageToCanvas, canvasToBlob } from './pdfdoc.js';
import { chooseLook } from './textures.js';
import { bookDims } from './book3d.js';
import { strokePolygons, strokeLook } from './ink.js';
import { NUMS, pdfNames } from './text.js';
import { fromFor } from './leaves.js';
import * as store from './store.js';
import { COVER_V, analyseCover, coverCut, judgeCover } from './cover.js';
import { detectPdfDirection } from './he-rtl.js';
import { detectFileFormat, isReadingDocument } from '../../js/format-router.js';
import { idFor } from '../../js/storage.js';
import { prepareFile } from './typeset.js';

function newId() {
  return 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/**
 * Import files one at a time (keeps memory low on iPad).
 *   shelf, shelfName  put the new books on one of your shelves
 *   sectionFor(file)  their section on it (a folder's subfolder), or null
 *   onAdded(meta)     after each book is stored
 * @returns {Promise<{added: object[], skipped: string[], failed: string[], known: {meta, file}[]}>}
 *   known: files that were already in the library, with the book they are
 */
export async function importFiles(files, existing, onProgress, { shelf = null, shelfName = null, order = null, sectionFor = null, onAdded = null } = {}) {
  const added = [];
  const skipped = [];
  const failed = [];
  const already = [];
  const byPrint = new Map(existing.filter((m) => m.fingerprint).map((m) => [m.fingerprint, m]));
  const list = [...files];
  for (let i = 0; i < list.length; i++) {
    const file = list[i];
    onProgress && onProgress(i, list.length, file.name);
    let doc = null;
    try {
      // Match the original file before running the typesetter again. The
      // existing PDF and its annotations remain valid across layout changes.
      const format = await detectFileFormat(file);
      const sourceId = format === 'pdf' ? null : format + ':' + await idFor(file);
      if (sourceId && byPrint.has(sourceId)) {
        skipped.push(file.name);
        already.push({ meta: byPrint.get(sourceId), file });
        continue;
      }
      const { pdf: buf, sourceFormat, title, author, rtl, cover: embedded, layout, starts } = await prepareFile(file, format, undefined,
        (stage, fraction) => onProgress?.(i, list.length, stage, fraction));
      doc = await openPdf(buf);
      const fp = sourceId || `${(doc.fingerprints && doc.fingerprints[0]) || ''}:${file.size}`;
      if (!sourceId && byPrint.has(fp)) {
        skipped.push(file.name);
        already.push({ meta: byPrint.get(fp), file });
        continue;
      }
      const m = await readMeta(doc, file.name);
      if (title) m.title = title;
      if (author) m.author = author;
      const dirInfo = sourceFormat ? { rtl, source: 'typeset' } : await detectPdfDirection(doc, { ...m, fileName: file.name });
      const outline = await readOutline(doc);
      const labels = await pdfNames(doc);
      const image = embedded && await createImageBitmap(embedded).catch(() => null);
      let analysis, coverBlob;
      if (image) {
        const sample = document.createElement('canvas');
        sample.width = sample.height = 96;
        sample.getContext('2d').drawImage(image, 0, 0, 96, 96);
        image.close();
        analysis = { ...analyseCover(sample), designed: true };
        coverBlob = embedded;
      } else {
        const cover = await renderPageToCanvas(doc, 1, 1024, Math.round(1024 / m.coverAspect));
        analysis = await judgeCover(cover, doc);
        coverBlob = await canvasToBlob(cover, 'image/jpeg', 0.86);
        cover.width = cover.height = 1;
      }
      const id = newId();
      const look = chooseLook(id, m.title, analysis);
      const meta = {
        id,
        title: m.title,
        author: m.author,
        pages: m.pages,
        rtl: dirInfo.rtl,
        rtlSource: dirInfo.source,
        aspect: m.aspect,
        pageW: m.pageW,
        pageH: m.pageH,
        size: file.size,
        fileName: file.name,
        ...(sourceFormat && { sourceFormat, sourceType: file.type }),
        ...(layout && { layout, starts }),
        addedAt: Date.now() + i,
        openedAt: 0,
        spread: 0,
        bookmarks: [],
        outline: outline.slice(0, 400),
        ...(labels && { nums: { v: NUMS, labels } }),
        fingerprint: fp,
        look,
        coverV: COVER_V,
        ...(image && { embeddedCover: true }),
        shelf,
        shelfName,
        section: (shelf && sectionFor && sectionFor(file)) || null,
        ...(order != null ? { order: order + i } : {}),
      };
      if (sourceFormat || analysis.text) meta.cut = 1; // (should you want it on the outside, it is still there to read)
      else if (look.coverMode === 'image') meta.cut = await coverCut(doc).catch(() => undefined);
      if (fromFor(meta) > 1) meta.from = fromFor(meta);
      await store.addBook(meta, new Blob([buf], { type: 'application/pdf' }), coverBlob, sourceFormat ? file : null);
      byPrint.set(fp, meta);
      added.push(meta);
      onAdded && onAdded(meta);
    } catch (err) {
      console.error('import failed', file.name, err);
      failed.push(err?.name === 'ReaderError' ? `${file.name} — ${err.message}` : file.name);
    } finally {
      if (doc) doc.destroy();
    }
  }
  return { added, skipped, failed, known: already };
}

// ------------------------------------------------------------------ folders
const HIDDEN = (seg) => seg.startsWith('.') || seg === '__MACOSX';

/**
 * Sort a folder's files into shelves: the folder itself becomes a shelf (several dropped folders, several
 * shelves) and each subfolder a section on it ("Ancient / Greek" for a folder inside a folder). Hidden files
 * and macOS's "._" companions are left out. `pathOf(file)` gives "Folder/Sub/file.pdf".
 * @returns {{ name: string, files: File[], sectionOf: Map<File, string|null> }[]}
 */
export function folderShelves(files, pathOf = (f) => f.webkitRelativePath || f.name) {
  const out = new Map();
  const supported = (f) => isReadingDocument(f) || /pdf/i.test(f.type) || /\.pdf$/i.test(f.name);
  const list = [...files]
    .map((f) => ({ f, parts: pathOf(f).split('/').filter(Boolean) }))
    .filter(({ f, parts }) => supported(f) && !parts.some(HIDDEN))
    .sort((a, b) => collator.compare(a.parts.join('/'), b.parts.join('/')));
  for (const { f, parts } of list) {
    const name = parts.length > 1 ? parts[0] : '';
    if (!out.has(name)) out.set(name, { name, files: [], sectionOf: new Map() });
    const g = out.get(name);
    g.files.push(f);
    const sub = parts.slice(1, -1);
    g.sectionOf.set(f, sub.length ? sub.join(' / ') : null);
  }
  return [...out.values()];
}
const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

/** Every file under the folders dropped on the page (desktop browsers), as [File, "Folder/Sub/file.pdf"]. */
export async function filesFromDrop(items) {
  const entries = [...items].map((it) => (it.webkitGetAsEntry ? it.webkitGetAsEntry() : null)).filter(Boolean);
  const out = [];
  const readAll = (dir) =>
    new Promise((resolve) => {
      const reader = dir.createReader();
      const all = [];
      const more = () =>
        reader.readEntries(
          (batch) => {
            if (!batch.length) return resolve(all);
            all.push(...batch);
            more();
          },
          () => resolve(all),
        );
      more();
    });
  const walk = async (entry, path) => {
    if (entry.isFile) {
      const file = await new Promise((res) => entry.file(res, () => res(null)));
      if (file) out.push([file, path + entry.name]);
    } else if (entry.isDirectory && !HIDDEN(entry.name)) {
      for (const child of await readAll(entry)) await walk(child, `${path}${entry.name}/`);
    }
  };
  for (const e of entries) await walk(e, '');
  return { pairs: out, hasFolder: entries.some((e) => e.isDirectory) };
}

/** Map a point in the book's page box (u across, v down) to PDF user space for this page. */
function boxToPdf(u, v, page, boxAspect) {
  const crop = page.getCropBox();
  const rot = ((page.getRotation().angle % 360) + 360) % 360;
  // size of the page as displayed (rotation applied)
  const vw = rot % 180 === 0 ? crop.width : crop.height;
  const vh = rot % 180 === 0 ? crop.height : crop.width;
  // the page was fitted (letterboxed) into the box when rendered
  const pageAspect = vw / vh;
  let fw = 1;
  let fh = 1;
  if (pageAspect > boxAspect) fh = boxAspect / pageAspect;
  else fw = pageAspect / boxAspect;
  const pu = (u - (1 - fw) / 2) / fw;
  const pv = (v - (1 - fh) / 2) / fh;
  let X;
  let Y;
  switch (rot) {
    case 90:
      X = crop.x + pv * crop.width;
      Y = crop.y + pu * crop.height;
      break;
    case 180:
      X = crop.x + crop.width - pu * crop.width;
      Y = crop.y + pv * crop.height;
      break;
    case 270:
      X = crop.x + crop.width - pv * crop.width;
      Y = crop.y + crop.height - pu * crop.height;
      break;
    default:
      X = crop.x + pu * crop.width;
      Y = crop.y + crop.height - pv * crop.height;
  }
  return { X, Y, boxW: vw / fw };
}

export async function exportAnnotated(meta) {
  const { PDFDocument, rgb, BlendMode } = await import('../vendor/pdf-lib/pdf-lib.esm.min.js');
  const blob = await store.getFile(meta.id);
  if (!blob) throw new Error('The PDF file is missing.');
  const bytes = await blob.arrayBuffer();
  const marks = await store.getMarks(meta.id);
  const d = bookDims(meta.pages, meta.aspect);
  const boxAspect = d.Wp / d.Hp;
  const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  let count = 0;
  for (const [pageNum, strokes] of marks) {
    if (pageNum < 1 || pageNum > pdf.getPageCount()) continue;
    const page = pdf.getPage(pageNum - 1);
    // page box (u across, v down) → PDF user space is a similarity: fix it from three points
    const o = boxToPdf(0, 0, page, boxAspect);
    const ex = boxToPdf(1, 0, page, boxAspect);
    const ey = boxToPdf(0, 1, page, boxAspect);
    const W = o.boxW; // the stroke outlines are built in points, so their curves keep their detail
    const H = W / boxAspect;
    for (const s of strokes) {
      if (!s.pts || s.pts.length < 2) continue;
      const look = strokeLook(s);
      let path = '';
      for (const poly of strokePolygons(s, W, H)) {
        for (let i = 0; i < poly.length; i += 2) {
          const u = poly[i] / W;
          const v = poly[i + 1] / H;
          const X = o.X + (ex.X - o.X) * u + (ey.X - o.X) * v;
          const Y = o.Y + (ex.Y - o.Y) * u + (ey.Y - o.Y) * v;
          // drawSvgPath draws relative to (0,0) with y pointing down → negate Y
          path += `${i ? 'L' : 'M'}${X.toFixed(2)} ${(-Y).toFixed(2)}`;
        }
        path += 'Z';
      }
      // one nonzero fill per stroke: like on screen, a stroke never darkens where it crosses itself
      page.drawSvgPath(path, {
        x: 0,
        y: 0,
        color: rgb(look.rgb[0] / 255, look.rgb[1] / 255, look.rgb[2] / 255),
        // a pencil's grain stays on screen; in the PDF it is an even grey of the same weight
        opacity: look.alpha * look.cover,
        blendMode: look.kind === 'pen' ? BlendMode.Normal : BlendMode.Multiply,
      });
      count++;
    }
  }
  const out = await pdf.save();
  const base = (meta.fileName || meta.title || 'book').replace(/\.[^.]+$/, '');
  return { blob: new Blob([out], { type: 'application/pdf' }), name: `${base} (annotated).pdf`, count };
}
