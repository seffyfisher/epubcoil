import { openDB } from "idb";
export const db = await openDB("epubcoil.writer.v1", 3, {
  upgrade(db) {
    for (const name of ["books", "chapters", "assets", "stats"])
      if (!db.objectStoreNames.contains(name))
        db.createObjectStore(name, { keyPath: "id" });
    if (!db.objectStoreNames.contains("versions"))
      db.createObjectStore("versions", { keyPath: "id" }).createIndex(
        "chapter",
        "chapter",
      );
    for (const store of ["outbox", "revs", "cloud"])
      if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
  },
});
export const all = (name) => db.getAll(name);
export const get = (name, id) => db.get(name, id);
export const kinds = {
  books: "book",
  chapters: "chapter",
  assets: "asset",
  versions: "version",
};
export function enqueue(tx, store, id, bookId, deleted = false) {
  const key = kinds[store] + ":" + id;
  return tx.objectStore("outbox").put(
    {
      id,
      store,
      bookId,
      deleted,
      updatedAt: Date.now(),
      nonce: crypto.randomUUID(),
    },
    key,
  );
}
function written() {
  dispatchEvent(new Event("writer-dirty"));
}
export async function save(store, obj) {
  if (!kinds[store]) return db.put(store, obj);
  const tx = db.transaction([store, "outbox"], "readwrite");
  tx.objectStore(store).put(obj);
  enqueue(tx, store, obj.id, obj.book || obj.id);
  await tx.done;
  written();
}
export async function persist(book, chapters, stat) {
  const tx = db.transaction(
    ["books", "chapters", "stats", "outbox"],
    "readwrite",
  );
  const previous = await tx.objectStore("books").get(book.id);
  if (previous && previous.order.join() !== book.order.join()) {
    const oldOrder = new Map(previous.order.map((id, i) => [id, i]));
    for (const [index, id] of book.order.entries()) {
      if (oldOrder.get(id) !== index) enqueue(tx, "chapters", id, book.id);
    }
  }
  tx.objectStore("books").put(book);
  enqueue(tx, "books", book.id, book.id);
  for (const c of chapters) {
    tx.objectStore("chapters").put(c);
    enqueue(tx, "chapters", c.id, book.id);
  }
  if (stat) tx.objectStore("stats").put(stat);
  await tx.done;
  written();
}
export async function removeBook(b) {
  const tx = db.transaction(
    ["books", "assets", "chapters", "versions", "outbox"],
    "readwrite",
  );
  function drop(store, id) {
    tx.objectStore(store).delete(id);
    enqueue(tx, store, id, b.id, true);
  }
  drop("books", b.id);
  drop("assets", b.id);
  for (const id of b.order) {
    drop("chapters", id);
    for (const v of await tx
      .objectStore("versions")
      .index("chapter")
      .getAll(id))
      drop("versions", v.id);
  }
  await tx.done;
  written();
}
export async function removeChapter(id) {
  const tx = db.transaction(["chapters", "outbox"], "readwrite");
  const chapter = await tx.objectStore("chapters").get(id);
  if (chapter) {
    tx.objectStore("chapters").delete(id);
    enqueue(tx, "chapters", id, chapter.book, true);
  }
  await tx.done;
  written();
}
export const versions = (id) => db.getAllFromIndex("versions", "chapter", id);
const lastAuto = new Map();
export async function snapshot(ch, reason, name = "") {
  if (reason === "auto") {
    if (Date.now() - (lastAuto.get(ch.id) || 0) < 600000) return;
    lastAuto.set(ch.id, Date.now());
  }
  const entry = {
    ...ch,
    id: crypto.randomUUID(),
    chapter: ch.id,
    time: Date.now(),
    reason,
    name,
  };
  const tx = db.transaction(["versions", "outbox"], "readwrite"),
    store = tx.objectStore("versions");
  const previous = (await store.index("chapter").getAll(ch.id)).sort(
    (a, b) => b.time - a.time,
  );
  if (
    reason === "auto" &&
    previous.some((v) => v.reason === "auto" && entry.time - v.time < 600000)
  )
    return;
  await store.put(entry);
  if (name) enqueue(tx, "versions", entry.id, ch.book);
  for (const old of previous.filter((v) => !v.name).slice(name ? 50 : 49))
    await store.delete(old.id);
  await tx.done;
  written();
}
