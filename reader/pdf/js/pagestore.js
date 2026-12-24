// Pages that take long to prepare (a scan's: unpacking one can take a second), kept as pictures once they are done, so
// that a book you know opens at once. In a store of its own: nothing here that couldn't be made again, so when anything
// goes wrong it just isn't there.

const NAME = 'folio-pages';
const LIMIT = 500e6; // all of them together (bytes): the ones longest unused go first
let dbp = null;

function open() {
  return (dbp ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('pages', { keyPath: 'key' }).createIndex('at', 'at');
    req.onsuccess = () => resolve(req.result);
    req.onerror = req.onblocked = () => reject(req.error || new Error('blocked'));
  }));
}
// settled by the request, or by its transaction ending without it (an abort that never reached the request)
const done = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    const tx = req.transaction;
    if (tx) {
      tx.addEventListener('abort', () => reject(tx.error || new Error('aborted')));
      tx.addEventListener('complete', () => resolve(req.result));
    }
  });
const finished = (tx) =>
  new Promise((resolve, reject) => {
    tx.addEventListener('complete', () => resolve(true));
    tx.addEventListener('abort', () => reject(tx.error || new Error('aborted')));
    tx.addEventListener('error', () => {});
  });
const pages = async (mode) => (await open()).transaction('pages', mode).objectStore('pages');
const of = (book, page = '') => IDBKeyRange.bound(`${book}|${page}`, `${book}|${page}\uffff`);

/** What there is of a book: Map(page → how many pixels high). */
export async function list(book) {
  try {
    const keys = await done((await pages('readonly')).getAllKeys(of(book)));
    return new Map(keys.map((k) => k.split('|').slice(1).map(Number)));
  } catch {
    return new Map();
  }
}

/** One page's picture (Blob), or null. */
export async function get(book, page, h) {
  try {
    const s = await pages('readwrite');
    const rec = await done(s.get(`${book}|${page}|${h}`));
    if (!rec) return null;
    if (Date.now() - rec.at > 864e5) s.put({ ...rec, at: Date.now() });
    // kept as a Blob before, as its bytes since (a Blob can't be stored in some WebKit contexts)
    return rec.blob || (rec.buf ? new Blob([rec.buf], { type: rec.type || 'image/jpeg' }) : null);
  } catch {
    return null;
  }
}

/** Keep a page's picture, instead of a smaller one there may be. */
export async function put(book, page, h, blob) {
  try {
    // the bytes, read before the transaction is opened (a transaction can't wait on anything outside itself)
    const buf = await blob.arrayBuffer();
    const s = await pages('readwrite');
    const tx = s.transaction;
    s.delete(of(book, page + '|'));
    s.put({ key: `${book}|${page}|${h}`, at: Date.now(), size: blob.size, buf, type: blob.type });
    return await finished(tx);
  } catch {
    return false;
  }
}

/** A book is gone, and its pages with it. */
export async function drop(book) {
  try {
    await done((await pages('readwrite')).delete(of(book)));
  } catch {}
}

/** Down to the limit again. */
export async function trim() {
  try {
    const s = await pages('readonly');
    const all = await new Promise((resolve, reject) => {
      const out = [];
      const req = s.index('at').openCursor(null, 'prev');
      req.onsuccess = () => {
        const c = req.result;
        if (!c) return resolve(out);
        out.push([c.primaryKey, c.value.size]);
        c.continue();
      };
      req.onerror = () => reject(req.error);
    });
    let sum = 0;
    const over = all.filter(([, size]) => (sum += size) > LIMIT);
    if (!over.length) return;
    const w = await pages('readwrite');
    for (const [key] of over) w.delete(key);
  } catch {}
}
