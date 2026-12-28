// Repaginate from the original, never from the text layer of a previous PDF.
import { getFile, getOwnCover, getCover, getMarks, addBook } from './store.js';
import { prepareFile } from './typeset.js';
import { openPdf, readMeta, readOutline } from './pdfdoc.js';
import { pageOf, spreadOf, onRight } from './leaves.js';
import { drop as dropPages } from './pagestore.js';
import { drop as dropText } from './textstore.js';

function nearestPage(old, starts, n) {
  // Source offsets stay stable across fonts and line breaks.
  const pos = old.starts?.[n - 1];
  if (pos != null) {
    const after = starts.findIndex(start => start > pos);
    return Math.max(1, after < 0 ? starts.length : after);
  }
  // Books converted before source offsets were stored.
  return 1 + Math.round((n - 1) * (starts.length - 1) / Math.max(1, old.pages - 1));
}

function relocate(meta, made, info, outline, current) {
  const page = n => nearestPage(meta, made.starts, n);
  const spread = s => spreadOf(1, page(pageOf(1, meta.pages, s)));
  const at = page(current);
  const next = {
    ...meta, layout: made.layout, starts: made.starts, outline,
    pages: info.pages, pageW: info.pageW, pageH: info.pageH, aspect: info.aspect,
    spread: spreadOf(1, at), side: +onRight(1, at, meta.rtl),
    bookmarks: [...new Set((meta.bookmarks || []).map(spread))],
  };
  for (const k of ['near','back','nums','inner','pageTone','toneV']) delete next[k];
  for (const k of ['flagNames', 'flagColors']) {
    if (meta[k]) next[k] = Object.fromEntries(Object.entries(meta[k]).map(([s, v]) => [spread(+s), v]));
  }
  return next;
}

export async function reflow(app, layout, progress, signal) {
  const { reader, ui } = app;
  const { meta, visit } = reader;
  const source = await getFile(meta.id + '|source');
  if (!source) throw new Error('missing-source');
  const file = new File([source], meta.fileName, { type: source.type });
  const made = await prepareFile(file, meta.sourceFormat, layout, progress, signal);
  const doc = await openPdf(made.pdf);
  let info, outline;
  try {
    info = await readMeta(doc, meta.fileName);
    outline = await readOutline(doc);
  } finally {
    await doc.destroy();
  }
  await reader.referenceReady;
  if (reader.visit !== visit || reader.phase !== 'reading') throw new Error('changed-book');
  reader.saveNow();
  const marked = [...reader.ink.marks.values()].some(a => a.length) || (await getMarks(meta.id)).size;
  const next = relocate(meta, made, info, outline, reader.pageHere());
  const pin = ui.reference.page && nearestPage(meta, made.starts, ui.reference.page);
  // Ink is tied to coordinates, so an annotated edition stays intact on the shelf.
  const originalCover = marked ? await getCover(meta.id) : null;
  const own = marked ? await getOwnCover(meta.id) : null;
  if (marked) {
    next.id = 'b' + crypto.randomUUID();
    next.fingerprint = meta.fingerprint + '|' + next.id;
    next.addedAt = Date.now();
  }
  signal.throwIfAborted();
  if (reader.visit !== visit) throw new Error('changed-book');
  progress('פתיחת העימוד החדש', 1);
  ui.closePanel();
  reader.close();
  reader.finishClose(true);
  let id = meta.id;
  try {
    // One transaction replaces metadata and pages. Never delete the source.
    await addBook(next, new Blob([made.pdf], { type: 'application/pdf' }), originalCover, marked ? source : null, own);
    id = next.id;
    if (!marked) await Promise.all([dropPages(id), dropText(id)]);
    if (pin) {
      try { sessionStorage.setItem('epubcoil.reference.' + id, String(pin)); } catch {}
    }
  } finally {
    await app.loadLibrary(id);
    app.openBookById(id);
  }
  if (marked) ui.toast('העותק עם הסימונים נשמר בנפרד על המדף', 5500);
}
