import { openDB } from "idb";
const db = await openDB("epubcoil.writer.v1", 1, {
  upgrade(db) {
    for (const name of ["books", "chapters", "assets", "stats"])
      db.createObjectStore(name, { keyPath: "id" });
  },
});
export const all = (name) => db.getAll(name);
export const get = (name, id) => db.get(name, id);
export const save = (name, obj) => db.put(name, obj);
export async function persist(book, chapters, stat) {
  const tx = db.transaction(["books", "chapters", "stats"], "readwrite");
  tx.objectStore("books").put(book);
  for (const c of chapters) tx.objectStore("chapters").put(c);
  if (stat) tx.objectStore("stats").put(stat);
  await tx.done;
}
export async function removeBook(b) {
  const tx = db.transaction(["books", "assets", "chapters"], "readwrite");
  tx.objectStore("books").delete(b.id);
  tx.objectStore("assets").delete(b.id);
  b.order.forEach((id) => tx.objectStore("chapters").delete(id));
  await tx.done;
}
export const removeChapter = (id) => db.delete("chapters", id);
