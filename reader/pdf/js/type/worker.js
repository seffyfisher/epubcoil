// Folio, Copyright (C) 2026 proclus381, GPL-3.0-only.
// Adapted for epub.co.il 2026-12-26 and 2026-12-28. One isolated conversion per worker.
import { Pdf } from './pdf.js';

// Only fixed comic archives are processed here. HTML uses the browser layout engine.
// Decode only embedded images. Never fetch URLs supplied by a document.
async function picture(bytes, type) {
  const bitmap = await createImageBitmap(new Blob([bytes], { type }));
  try {
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.91 });
    return { w, h, comps: 3, jpeg: new Uint8Array(await blob.arrayBuffer()) };
  } finally {
    bitmap.close();
  }
}

async function comic(file, title) {
  const { ZipReader, BlobReader, BlobWriter } = await import('../../../vendor/foliate-js/vendor/zip.js');
  const archive = new ZipReader(new BlobReader(file), { useWebWorkers: false });
  try {
    const entries = (await archive.getEntries())
      .filter(e => !e.directory && /\.(?:png|jpe?g|webp|gif)$/i.test(e.filename) && !e.filename.startsWith('__MACOSX/'))
      .sort((a, b) => a.filename.localeCompare(b.filename, 'en', { numeric: true }));
    if (!entries.length || entries.reduce((n, e) => n + e.uncompressedSize, 0) > 256 * 1024 * 1024) {
      throw new Error('Invalid comic archive size');
    }
    let pdf;
    for (const entry of entries) {
      const im = await picture(await entry.getData(new BlobWriter()));
      if (!pdf) pdf = new Pdf({ w: im.w, h: im.h, title });
      const scale = Math.min(pdf.w / im.w, pdf.h / im.h);
      const w = im.w * scale, h = im.h * scale;
      pdf.page();
      pdf.image({ ...im, key: entry.filename }, (pdf.w - w) / 2, (pdf.h - h) / 2, w, h);
    }
    return { pdf: await pdf.save(), title, rtl: false };
  } finally {
    await archive.close();
  }
}

self.onmessage = async ({ data }) => {
  try {
    const result = await comic(data.file, data.title);
    self.postMessage(result, [result.pdf.buffer]);
  } catch (error) {
    self.postMessage({ error: error.message || 'Conversion failed' });
  }
};
