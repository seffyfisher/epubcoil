import { openDB } from "idb";
const db = await openDB("epubcoil.writer.v1", 2, {
  upgrade(db) {
    for (const name of ["books", "chapters", "assets", "stats"])
      if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: "id" });
    db.createObjectStore("versions",{keyPath:"id"}).createIndex("chapter","chapter");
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
export const versions = id => db.getAllFromIndex("versions","chapter",id);
const lastAuto=new Map();
export async function snapshot(ch, reason, name="") {
  if(reason==="auto"){
    if(Date.now()-(lastAuto.get(ch.id)||0)<600000)return;
    lastAuto.set(ch.id,Date.now());
  }
  const entry={...ch,id:crypto.randomUUID(),chapter:ch.id,time:Date.now(),reason,name};
  const tx=db.transaction("versions","readwrite"), store=tx.store;
  const previous=(await store.index("chapter").getAll(ch.id)).sort((a,b)=>b.time-a.time);
  if(reason==="auto" && previous.some(v=>v.reason==="auto" && entry.time-v.time<600000)) return;
  await store.put(entry);
  for(const old of previous.filter(v=>!v.name).slice(name?50:49)) await store.delete(old.id);
  await tx.done;
}
