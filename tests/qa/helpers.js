import { expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import JSZip from "jszip";
export const act = (page, a) => page.locator('[data-a="' + a + '"]:visible').last().click();
export const readerErrors = [];
export async function fresh(page) {
  const errors = [];
  page.on("pageerror", (e) => {
    if (process.env.QA_STACKS) console.log("PAGEERROR", e.stack);
    // The embedded reader is a separate app; its errors are tracked apart (see the QA report).
    if (/\/reader\//.test(e.stack || "")) { readerErrors.push(e.message); return; }
    errors.push(e.message);
  });
  page.on("console", (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) errors.push("CSP: " + m.text().slice(0, 200)); });
  await page.goto("/writer/");
  await expect(page.locator("[data-a=new]").first()).toBeVisible();
  return errors;
}
export async function importDocx(page, path, name) {
  const chooser = page.waitForEvent("filechooser");
  await act(page, "import");
  await (await chooser).setFiles(path);
  await expect(page.locator(".tiptap")).toBeVisible({ timeout: 30000 });
}
/** Reads the open book and its chapters straight from IndexedDB, in order. */
export const readBook = (page) =>
  page.evaluate(async () => {
    const db = await new Promise((ok, no) => { const r = indexedDB.open("epubcoil.writer.v1"); r.onsuccess = () => ok(r.result); r.onerror = no; });
    const all = (s) => new Promise((ok) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result); });
    const books = (await all("books")).sort((a, b) => b.updated - a.updated), chapters = await all("chapters");
    const book = books[0];
    db.close();
    return { book, chapters: book.order.map((id) => chapters.find((c) => c.id === id)) };
  });
export async function exportEpub(page, path) {
  await act(page, "publish");
  const download = page.waitForEvent("download");
  await act(page, "export");
  await (await download).saveAs(path);
  await act(page, "close");
}
export function epubcheck(path) {
  let out;
  try { out = execFileSync("java", ["-jar", "/usr/bin/epubcheck", path], { encoding: "utf8", stdio: "pipe" }); }
  catch (e) { out = (e.stdout || "") + (e.stderr || ""); }
  const m = out.match(/(\d+) fatals? \/ (\d+) errors? \/ (\d+) warnings?/) || out.match(/(\d+) errors? \/ (\d+) warnings?/);
  const ok = /No errors or warnings detected/.test(out);
  return { ok, out };
}
export async function unzip(path) {
  const { readFileSync } = await import("node:fs");
  const zip = await JSZip.loadAsync(readFileSync(path));
  const files = {};
  for (const name of Object.keys(zip.files)) if (!zip.files[name].dir) files[name] = /\.(xhtml|opf|ncx|css|xml|svg)$/.test(name) ? await zip.file(name).async("string") : await zip.file(name).async("uint8array");
  return files;
}
