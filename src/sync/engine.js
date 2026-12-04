import { db, kinds, enqueue } from "../storage.js";
import { encryptRecord, decryptRecord } from "./crypto.js";
import { mergeChapter, mergeBook } from "./merge.js";
import { api, endpoint } from "./api.js";
const stores = Object.fromEntries(
  Object.entries(kinds).map(([k, v]) => [v, k]),
);
const channel = new BroadcastChannel("writer-cloud");
const deviceId = (localStorage["writer-device"] ||= crypto.randomUUID());

let leader = false;
const tabId = crypto.randomUUID();
function heartbeat() {
  const lease = JSON.parse(
    localStorage.getItem("writer-cloud-leader") || "null",
  );
  if (!lease || lease.until < Date.now() || lease.tab === tabId) {
    localStorage.setItem(
      "writer-cloud-leader",
      JSON.stringify({ tab: tabId, until: Date.now() + 8000 }),
    );
    if (!leader) {
      leader = true;
      schedule(0);
    }
  } else if (leader) {
    leader = false;
    socket?.close();
  }
}
if (navigator.locks) {
  navigator.locks.request("writer-cloud-leader", async () => {
    leader = true;
    schedule(0);
    await new Promise((resolve) =>
      addEventListener("pagehide", resolve, { once: true }),
    );
    leader = false;
    socket?.close();
  });
} else {
  setTimeout(heartbeat, 0);
  setInterval(heartbeat, 2000);
}
export let status = "לא מחובר",
  detail = "";
let timer,
  failures = 0,
  socket,
  running = false,
  rerun = false;
export const account = () => db.get("cloud", "account");
function state(value, reason = "", broadcast = leader) {
  if (broadcast) channel.postMessage({ status: value, reason });
  status = value;
  detail = reason;
  dispatchEvent(new Event("writer-status"));
}
function schedule(delay = 2000) {
  clearTimeout(timer);
  timer = setTimeout(sync, delay);
}
function exclusive(action) {
  return navigator.locks
    ? navigator.locks.request("writer-cloud-sync", action)
    : action();
}
export const activate = (session, key) =>
  exclusive(() => setAccount(session, key));
async function setAccount(session, key) {
  const tx = db.transaction(
    ["cloud", "revs", "outbox", ...Object.keys(kinds)],
    "readwrite",
  );
  const owner = await tx.objectStore("cloud").get("owner");
  if (owner !== session.user) {
    await tx.objectStore("revs").clear();
    await tx.objectStore("outbox").clear();
    for (const store of Object.keys(kinds))
      for (const obj of await tx.objectStore(store).getAll()) {
        if (store !== "versions" || obj.name)
          enqueue(tx, store, obj.id, obj.book || obj.id);
      }
    await tx.objectStore("cloud").put(0, "cursor");
    await tx.objectStore("cloud").put(session.user, "owner");
  }
  await tx.objectStore("cloud").put({ ...session, key }, "account");
  await tx.done;
  channel.postMessage("wake");
  schedule(0);
}
export const disconnect = () => exclusive(clearAccount);
async function clearAccount() {
  await db.delete("cloud", "account");
  socket?.close();
  state("לא מחובר");
  channel.postMessage("wake");
}
async function serialize(value, store) {
  if (store === "chapters" && value) {
    const { chapterContentJSON } = await import("../editor.js");
    const book = await db.get("books", value.book);
    return {
      ...value,
      content: chapterContentJSON(value.html),
      order: book?.order.indexOf(value.id) ?? -1,
    };
  }
  if (store !== "assets" || !value) return value;
  const image = await createImageBitmap(value.blob);
  try {
    let side = 1400;
    for (;;) {
      const scale = Math.min(1, side / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas
        .getContext("2d")
        .drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.8);
      if (data.length < 1000000) return { id: value.id, data };
      side = Math.floor(side * 0.75);
    }
  } finally {
    image.close();
  }
}
async function unpack(ac, r) {
  const value = await decryptRecord(ac.key, r.id, r.kind, r);
  if (r.kind === "chapter" && value) {
    const { content, order, ...chapter } = value;
    return chapter;
  }
  if (r.kind === "asset" && value)
    return { id: r.id, blob: await (await fetch(value.data)).blob() };
  return value;
}
async function accept(ac, r) {
  const store = stores[r.kind],
    id = r.kind + ":" + r.id;
  const remote = await unpack(ac, r);
  const saves = [];
  dispatchEvent(
    new CustomEvent("writer-before-remote", {
      detail: { book: r.bookId, saves },
    }),
  );
  await Promise.all(saves);
  const tx = db.transaction(
    [
      store,
      ...new Set(
        ["versions", "cloud", "outbox", "revs"].filter((s) => s !== store),
      ),
    ],
    "readwrite",
  );
  if ((await tx.objectStore("cloud").get("account"))?.user !== ac.user) {
    await tx.done;
    return;
  }
  const revs = tx.objectStore("revs"),
    out = tx.objectStore("outbox"),
    target = tx.objectStore(store);
  if (((await revs.get(id)) || 0) >= r.rev) return;
  const dirty = await out.get(id);
  let current = remote;
  if (dirty) {
    const local = (await target.get(r.id)) ?? null;
    if (store === "chapters") {
      const merged = mergeChapter(local, remote, dirty.updatedAt, r.updatedAt);
      current = merged.current;
      if (merged.other) {
        const time = merged.localWins ? r.updatedAt : dirty.updatedAt;
        const device = merged.localWins ? r.deviceId : deviceId;
        const copy = {
          ...merged.other,
          id: crypto.randomUUID(),
          chapter: r.id,
          time,
          reason: "conflict",
          name:
            "עותק מתנגש · " +
            device.slice(0, 8) +
            " · " +
            new Date(time).toLocaleString("he"),
        };
        tx.objectStore("versions").put(copy);
        enqueue(tx, "versions", copy.id, r.bookId);
        const conflict = { book: r.bookId, chapter: r.id, version: copy.id };
        dispatchEvent(new CustomEvent("writer-conflict", { detail: conflict }));
        channel.postMessage({ conflict });
      }
      if (!merged.localWins) await out.delete(id);
    } else if (store === "books" && local && remote) {
      current = mergeBook(local, remote, dirty.updatedAt, r.updatedAt);
      if (JSON.stringify(current) === JSON.stringify(remote))
        await out.delete(id);
    } else if (dirty.updatedAt >= r.updatedAt) current = local;
    else await out.delete(id);
  }
  if (current == null) await target.delete(r.id);
  else await target.put(current);
  await revs.put(r.rev, id);
  await tx.done;
  dispatchEvent(new CustomEvent("writer-remote", { detail: r.bookId }));
  channel.postMessage({ book: r.bookId });
}
async function exchange(ac) {
  const auth = { token: ac.token };
  let cursor = (await db.get("cloud", "cursor")) || 0;
  let page;
  do {
    page = await api("pull?since=" + cursor, auth);
    for (const r of page.records) await accept(ac, r);
    cursor = page.cursor;
    await db.put("cloud", cursor, "cursor");
  } while (page.more);
  let oversized = false;
  for (const entry of await db.getAll("outbox")) {
    const kind = kinds[entry.store],
      id = kind + ":" + entry.id;
    const value = await serialize(
      await db.get(entry.store, entry.id),
      entry.store,
    );
    if (!value && !entry.deleted) continue;
    const sealed = await encryptRecord(
      ac.key,
      entry.id,
      kind,
      entry.deleted ? null : value,
    );
    const record = {
      id: entry.id,
      kind,
      bookId: entry.bookId,
      updatedAt: entry.updatedAt,
      deviceId,
      deleted: entry.deleted,
      baseRev: (await db.get("revs", id)) || 0,
      ...sealed,
    };
    if (new TextEncoder().encode(JSON.stringify(record)).length > 1500000) {
      oversized = true;
      continue;
    }
    const {
      results: [result],
    } = await api("push", {
      ...auth,
      method: "POST",
      body: { records: [record] },
    });
    if (result.status === "conflict") {
      if (result.current) await accept(ac, result.current);
      else await db.delete("revs", id);
      rerun = true;
      continue;
    }
    const tx = db.transaction(["revs", "outbox"], "readwrite");
    await tx.objectStore("revs").put(result.rev, id);
    if ((await tx.objectStore("outbox").get(id))?.nonce === entry.nonce)
      await tx.objectStore("outbox").delete(id);
    await tx.done;
  }
  if (oversized)
    throw new Error("רשומה חורגת ממגבלת 1.5 מגה־בייט. העותק המלא נשמר במכשיר.");
}
async function run() {
  const ac = await account();
  if (!ac) {
    socket?.close();
    state("לא מחובר");

    return;
  }
  if (!navigator.onLine) {
    state("לא מקוון · יסונכרן כשתחזור");
    return;
  }
  if (!socket || socket.readyState >= 2) {
    socket = new WebSocket(
      endpoint.replace(/^http/, "ws") + "/v1/ws",
      "bearer." + ac.token,
    );
    socket.onmessage = () => schedule(200);
  }
  state("מסנכרן…");
  await exchange(ac);
  const pending = await db.count("outbox");
  state(pending ? "ממתין (" + pending + ")" : "מגובה");
  await db.put("cloud", Date.now(), "last");

  failures = 0;
}
export async function sync() {
  if (!leader) {
    channel.postMessage("wake");
    return;
  }
  if (running) {
    rerun = true;
    return;
  }
  running = true;
  rerun = false;
  try {
    if (navigator.locks)
      await navigator.locks.request(
        "writer-cloud-sync",
        { ifAvailable: true },
        async (lock) => {
          if (lock) await run();
        },
      );
    else await run();
  } catch (e) {
    failures++;
    state("שגיאת סנכרון", e.message);
  } finally {
    running = false;
    if (failures)
      schedule(
        Math.min(300000, 2000 * 2 ** Math.min(7, failures)) *
          (0.8 + Math.random() * 0.4),
      );
    else if (rerun) schedule(100);
  }
}
channel.onmessage = ({ data }) => {
  if (data.conflict)
    dispatchEvent(
      new CustomEvent("writer-conflict", { detail: data.conflict }),
    );
  else if (data.book)
    dispatchEvent(new CustomEvent("writer-remote", { detail: data.book }));
  else if (data.status) state(data.status, data.reason, false);
  else if (leader) schedule();
};
addEventListener("writer-dirty", async () => {
  if (await account()) {
    if (navigator.onLine) state("ממתין (" + (await db.count("outbox")) + ")");
    schedule();
  }
});
addEventListener("online", () => schedule(0));
addEventListener("offline", async () => {
  if (await account()) state("לא מקוון · יסונכרן כשתחזור");
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) schedule(0);
});
setInterval(() => {
  if (!failures) sync();
}, 30000);
schedule(0);
