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

/**
 * Inspect actual file bytes (not only extension) to identify PDF vs EPUB.
 * Returns 'pdf' | 'epub' | 'unknown'.
 */
export async function detectFileFormat(file) {
  if (!file || typeof file.slice !== 'function') return 'unknown';
  try {
    const headBuf = await file.slice(0, 4096).arrayBuffer();
    const bytes = new Uint8Array(headBuf);
    if (bytes.length < 4) return 'unknown';

    // PDF: "%PDF-" anywhere in the first 1024 bytes (per PDF spec, leading bytes/BOM allowed)
    const pdfLimit = Math.min(bytes.length - 4, 1024);
    for (let i = 0; i <= pdfLimit; i++) {
      if (
        bytes[i] === 0x25 && // %
        bytes[i + 1] === 0x50 && // P
        bytes[i + 2] === 0x44 && // D
        bytes[i + 3] === 0x46 && // F
        bytes[i + 4] === 0x2d // -
      ) {
        return 'pdf';
      }
    }

    // EPUB: ZIP magic (PK) containing "application/epub+zip" or "META-INF/container.xml" or "mimetype"
    if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
      const ascii = new TextDecoder('latin1').decode(bytes);
      if (
        ascii.includes('application/epub+zip') ||
        ascii.includes('META-INF/container.xml') ||
        ascii.includes('mimetype')
      ) {
        return 'epub';
      }
    }
  } catch {
    return 'unknown';
  }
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

/**
 * Stage a PDF File in IndexedDB so /reader/pdf/?handoff=1 can immediately import & open it.
 */
export async function stagePdfHandoff(file) {
  const bytes = await file.arrayBuffer();
  const db = await openHandoffDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction([HANDOFF_STORE], 'readwrite');
      tx.objectStore(HANDOFF_STORE).put(
        {
          bytes,
          name: file.name || 'document.pdf',
          type: file.type || 'application/pdf',
          stagedAt: Date.now(),
        },
        'latest',
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('handoff aborted'));
    });
  } finally {
    db.close();
  }
}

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
              title: b.title || b.fileName || 'מסמך PDF',
              author: b.author || '',
              pages: b.pages || 0,
              rtl: b.rtl !== false && b.dir !== 'ltr' ? b.rtl ?? null : false,
              openedAt: b.openedAt || b.addedAt || 0,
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
