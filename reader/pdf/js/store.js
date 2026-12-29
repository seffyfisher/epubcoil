// IndexedDB persistence. Everything stays on the device: PDF bytes, covers, reading position, annotations.
//
// stores
//   books  { id, title, author, pages, aspect, size, fileName, addedAt, openedAt, spread (leaves on the left), from, cut (leaves.js), bookmarks[], look{}, outline?,
//            shelf?, shelfName? (one of your shelves), order? (your own order) }
//   files  { id, bytes, type }          — PDF under id, converted document's original under id + "|source"
//   covers { id, bytes, type }          — first page or embedded cover, custom picture under "<id>|own"
//   marks  { key:"<id>|<page>", bookId, page, strokes[] }

import { drop } from './pagestore.js';
import { drop as dropText } from './textstore.js';

const DB_NAME = 'folio-library';
const DB_VERSION = 1;
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('books')) db.createObjectStore('books', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('covers')) db.createObjectStore('covers', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('marks')) {
        const s = db.createObjectStore('marks', { keyPath: 'key' });
        s.createIndex('bookId', 'bookId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      // a newer version of the database (from a newer Folio) still opens, at its own version
      if (req.error && req.error.name === 'VersionError') {
        const again = indexedDB.open(DB_NAME);
        again.onsuccess = () => resolve(again.result);
        again.onerror = () => reject(again.error);
      } else reject(req.error);
    };
  });
  return dbp;
}

function tx(storeNames, mode, fn) {
  return open().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(storeNames, mode);
        let result;
        Promise.resolve(fn(t)).then((r) => (result = r));
        t.oncomplete = () => resolve(result);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error || new Error('transaction aborted'));
      }),
  );
}

const reqP = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

export async function persist() {
  try {
    if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
  } catch {}
  return false;
}

const allBooks = () => tx(['books'], 'readonly', (t) => reqP(t.objectStore('books').getAll()));

export const listBooks = () => allBooks().then((all) => all.filter((m) => !m.gone));

/** Books that were removed (meta.gone: when), and are kept for as long as that can be taken back. */
export const goneBooks = () => allBooks().then((all) => all.filter((m) => m.gone));

// (`commit`: written even if the app is closed the next moment)
const commit = (t) => t.commit && t.commit();

export function putBook(book, artwork) {
  return tx(artwork !== undefined ? ['books', 'covers'] : ['books'], 'readwrite', (t) => {
    t.objectStore('books').put(book);
    if (artwork) t.objectStore('covers').put({ id: book.id + '|art', ...artwork });
    else if (artwork === null) t.objectStore('covers').delete(book.id + '|art');
    commit(t);
  });
}

/** Save several books in one transaction. */
export function putBooks(books) {
  if (!books.length) return Promise.resolve();
  return tx(['books'], 'readwrite', (t) => {
    const s = t.objectStore('books');
    for (const b of books) s.put(b);
  });
}

export async function addBook(book, fileBlob, coverBlob, source = null, ownCover = null, artwork = null) {
  // Store ArrayBuffers rather than Blob objects so WebKit/Safari IndexedDB never rejects with DataClone/null errors.
  const ownBytes = ownCover ? await ownCover.arrayBuffer() : null;
  const sourceBytes = source ? await source.arrayBuffer() : null;
  const fileBytes = fileBlob ? await fileBlob.arrayBuffer() : null;
  const coverBytes = coverBlob ? await coverBlob.arrayBuffer() : null;
  const fileType = (fileBlob && fileBlob.type) || 'application/pdf';
  const coverType = (coverBlob && coverBlob.type) || 'image/jpeg';
  return tx(['books', 'files', 'covers'], 'readwrite', (t) => {
    t.objectStore('books').put(book);
    if (sourceBytes) t.objectStore('files').put({ id: book.id + '|source', bytes: sourceBytes, type: book.sourceType || 'application/octet-stream' });
    if (fileBytes) t.objectStore('files').put({ id: book.id, bytes: fileBytes, type: fileType });
    if (artwork) t.objectStore('covers').put({ id: book.id + '|art', ...artwork });
    if (ownBytes) t.objectStore('covers').put({ id: book.id + '|own', bytes: ownBytes, type: ownCover.type });
    if (coverBytes) t.objectStore('covers').put({ id: book.id, bytes: coverBytes, type: coverType });
  });
}

export function getFile(id) {
  return tx(['files'], 'readonly', (t) => reqP(t.objectStore('files').get(id))).then((r) => {
    if (!r) return null;
    if (r.blob) return r.blob;
    return r.bytes ? new Blob([r.bytes], { type: r.type || 'application/pdf' }) : null;
  });
}

export function getCover(id) {
  return tx(['covers'], 'readonly', (t) => reqP(t.objectStore('covers').get(id))).then((r) => {
    if (!r) return null;
    if (r.blob) return r.blob;
    return r.bytes ? new Blob([r.bytes], { type: r.type || 'image/jpeg' }) : null;
  });
}

// Studio artwork is separate from the original cover and from a personal upload.
export const getArtwork = (id) => getCover(`${id}|art`);

/** The picture you put on a book yourself. */
export const getOwnCover = (id) => getCover(`${id}|own`);
export async function putOwnCover(id, blob) {
  const bytes = await blob.arrayBuffer();
  return tx(['covers'], 'readwrite', (t) => {
    t.objectStore('covers').put({ id: `${id}|own`, bytes, type: blob.type });
    commit(t);
  });
}

export async function deleteBook(id, removedAt) {
  let deleted = false;
  await tx(['books', 'files', 'covers', 'marks'], 'readwrite', (t) => {
    const books = t.objectStore('books');
    const current = books.get(id);
    current.onsuccess = () => {
      // Undo or a restore in another tab may have won the race with this timer.
      if (removedAt != null && current.result?.gone !== removedAt) return;
      books.delete(id);
      t.objectStore('files').delete(id);
      t.objectStore('files').delete(id + '|source');
      t.objectStore('covers').delete(id);
      t.objectStore('covers').delete(`${id}|own`);
      t.objectStore('covers').delete(`${id}|art`);
      const marks = t.objectStore('marks');
      const keys = marks.index('bookId').getAllKeys(IDBKeyRange.only(id));
      keys.onsuccess = () => { for (const k of keys.result) marks.delete(k); };
      deleted = true;
    };
  });
  if (deleted) {
    drop(id);
    dropText(id);
  }
}

export async function getMarks(bookId) {
  const rows = await tx(['marks'], 'readonly', (t) =>
    reqP(t.objectStore('marks').index('bookId').getAll(IDBKeyRange.only(bookId))),
  );
  const map = new Map();
  for (const r of rows) if (r.strokes && r.strokes.length) map.set(r.page, r.strokes);
  return map;
}

export function putMarks(bookId, page, strokes) {
  const key = `${bookId}|${page}`;
  return tx(['marks'], 'readwrite', (t) => {
    const s = t.objectStore('marks');
    if (!strokes || !strokes.length) s.delete(key);
    else s.put({ key, bookId, page, strokes });
    commit(t);
  });
}

/** How many pages of each book carry marks: Map(bookId → count). Keys only, so it stays cheap. */
export async function countMarks() {
  const keys = await tx(['marks'], 'readonly', (t) => reqP(t.objectStore('marks').getAllKeys()));
  const out = new Map();
  for (const k of keys) {
    const id = String(k).split('|')[0];
    out.set(id, (out.get(id) || 0) + 1);
  }
  return out;
}
