/**
 * Format detection (magic bytes), routing between /reader/ (EPUB) and /reader/pdf/ (PDF),
 * IndexedDB file handoff, and read-only listing of saved PDFs from folio-library.
 *
 * Kept strictly independent of folio's code so /reader/ never loads any PDF-reader assets
 * on the EPUB path, and so the PDF engine can be swapped if needed.
 */

const HANDOFF_DB = 'epubcoil.pdf.handoff';
const HANDOFF_STORE = 'pending';
const FOLIO_DB = 'folio-library';

const extensions = new Map([
  ['doc', 'doc'], ['dot', 'doc'], ['docx', 'docx'], ['docm', 'docx'], ['dotx', 'docx'],
  ['odt', 'odt'], ['rtf', 'rtf'], ['md', 'md'], ['markdown', 'md'], ['mdown', 'md'],
  ['txt', 'txt'], ['text', 'txt'], ['html', 'html'], ['htm', 'html'],
  ['epub', 'epub'], ['fb2', 'fb2'], ['cbz', 'cbz'],
]);

// Prefer container signatures. Browsers and OS file associations can report
// different MIME types for the same bytes.
export async function detectFileFormat(file) {
  if (!file || typeof file.slice !== 'function') return 'unknown';
  const ext = file.name?.split('.').pop()?.toLowerCase();
  const hint = extensions.get(ext);
  const bytes = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const head = new TextDecoder('latin1').decode(bytes);
  if (head.startsWith('PK\x03\x04')) {
    if (head.includes('application/epub+zip') || head.includes('META-INF/container.xml')) return 'epub';
    if (head.includes('application/vnd.oasis.opendocument.text')) return 'odt';
    if (hint === 'cbz') return 'cbz';
    const { ZipReader, BlobReader } = await import('../vendor/foliate-js/vendor/zip.js');
    const zip = new ZipReader(new BlobReader(file));
    try {
      const entries = await zip.getEntries();
      if (entries.some(e => e.filename === 'META-INF/container.xml')) return 'epub';
      if (entries.some(e => e.filename === 'word/document.xml')) return 'docx';
    } catch {
      // Let the relevant reader explain a damaged archive.
    } finally {
      await zip.close();
    }
    return ['epub', 'docx', 'odt'].includes(hint) ? hint : 'unknown';
  }
  if (head.startsWith('\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1')) {
    return hint === 'docx' ? 'locked-document' : 'doc';
  }
  if (head.startsWith('{\\rtf')) return 'rtf';
  if (head.startsWith('%PDF-') || (!hint && head.slice(0, 1029).includes('%PDF-'))) return 'pdf';
  if (hint === 'doc' && /^\s*<(?:!doctype html|html|head|body)\b/i.test(head)) return 'html';
  if (hint) return hint;
  if (ext === 'pdf') return 'invalid-pdf';
  if (file.type === 'text/markdown') return 'md';
  if (file.type === 'text/plain') return 'txt';
  return 'unknown';
}

function openHandoffDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(HANDOFF_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(HANDOFF_STORE)) {
        db.createObjectStore(HANDOFF_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Transfer the selected file between readers locally, never in a URL.
export async function stagePdfHandoff(file) {
  const record = { bytes: await file.arrayBuffer(), name: file.name, type: file.type, stagedAt: Date.now() };
  const db = await openHandoffDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(HANDOFF_STORE, 'readwrite');
      const store = tx.objectStore(HANDOFF_STORE);
      store.put(record, 'latest');
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function takeHandoff(key) {
  const db = await openHandoffDb();
  try {
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction(HANDOFF_STORE, 'readwrite');
      const store = tx.objectStore(HANDOFF_STORE);
      const get = store.get(key);
      store.delete(key);
      tx.oncomplete = () => resolve(get.result);
      tx.onabort = () => reject(tx.error);
    });
    if (!record) return null;
    return new File([record.bytes || record.file], record.name || 'document.pdf', { type: record.type || '' });
  } finally {
    db.close();
  }
}

export const isReadingDocument = file => extensions.has(file.name.split('.').pop().toLowerCase());

/**
 * Read-only list of PDF books already saved in Folio's IndexedDB ('folio-library').
 * Never creates or upgrades the database if the user has not opened the PDF reader yet.
 */
export async function listSavedPdfBooks() {
  if (typeof indexedDB === 'undefined') return [];
  try {
    if (typeof indexedDB.databases === 'function') {
      const dbs = await indexedDB.databases();
      if (!dbs.some(d => d && d.name === FOLIO_DB)) return [];
    }
  } catch {
    // Fallback to guarded open below
  }

  let db = null;
  try {
    db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(FOLIO_DB);
      let aborted = false;
      req.onupgradeneeded = () => {
        // DB did not exist yet — abort so we never create a schema-less database.
        aborted = true;
        try {
          req.transaction.abort();
        } catch {}
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => (aborted ? resolve(null) : reject(req.error));
    });
  } catch {
    return [];
  }

  if (!db) return [];
  try {
    if (!db.objectStoreNames.contains('books')) return [];
    const hasCovers = db.objectStoreNames.contains('covers');
    const stores = hasCovers ? ['books', 'covers'] : ['books'];
    const result = await new Promise((resolve, reject) => {
      const tx = db.transaction(stores, 'readonly');
      const booksReq = tx.objectStore('books').getAll();
      const coversReq = hasCovers ? tx.objectStore('covers').getAll() : null;
      tx.oncomplete = () => {
        const books = Array.isArray(booksReq.result) ? booksReq.result : [];
        const coverMap = new Map();
        if (coversReq && Array.isArray(coversReq.result)) {
          for (const c of coversReq.result) {
            if (c && c.id) {
              if (c.blob) coverMap.set(c.id, c.blob);
              else if (c.bytes) coverMap.set(c.id, new Blob([c.bytes], { type: c.type || 'image/jpeg' }));
            }
          }
        }
        resolve(
          books
            .filter(b => !b.gone)
            .map(b => ({
              id: b.id,
              format: String(b.sourceFormat || 'pdf').toUpperCase(),
              title: b.title || b.fileName || 'מסמך PDF',
              author: b.author || '',
              pages: b.pages || 0,
              rtl: b.rtl !== false && b.dir !== 'ltr' ? b.rtl ?? null : false,
              openedAt: b.openedAt || b.addedAt || 0,
              look: b.look,
              artBlob: b.look?.coverArt ? coverMap.get(`${b.id}|art`) : null,
              coverBlob: (b.look?.coverMode === 'own' && coverMap.get(`${b.id}|own`)) || coverMap.get(b.id) || null,
            }))
            .sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0)),
        );
      };
      tx.onerror = () => reject(tx.error);
    });
    return result;
  } catch {
    return [];
  } finally {
    db.close();
  }
}

export function navigateToPdfReader(params = {}) {
  const url = new URL('./pdf/', globalThis.location.href);
  for (const [k, v] of Object.entries(params)) {
    if (v != null && v !== '') url.searchParams.set(k, String(v));
  }
  globalThis.location.href = url.href;
}
