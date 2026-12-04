// Core flows, run on every project: Chromium, Firefox, WebKit, iPhone 14, Pixel 7.
import { test, expect } from "@playwright/test";
import { mkdirSync, existsSync } from "node:fs";
import { act, fresh, importDocx, readBook, exportEpub, epubcheck, unzip } from "./helpers.js";
const out = process.env.QA_OUT || "artifacts/qa";
mkdirSync(out + "/matrix", { recursive: true });
const local = !process.env.QA_BASE;

async function newBook(page) {
  const errors = await fresh(page);
  await act(page, "new");
  await expect(page.locator(".tiptap")).toHaveAttribute("contenteditable", "true");
  return errors;
}
const sidebar = async (page) => {
  if (!(await page.locator(".chapter").first().isVisible())) await act(page, "sidebar");
  await expect(page.locator(".chapter").first()).toBeVisible();
};
const saved = (page) => expect(page.locator("#saved")).toContainText("נשמר");

test("@matrix new book, write Hebrew with niqqud, survives reload", async ({ page }) => {
  const errors = await newBook(page);
  const editor = page.locator(".tiptap");
  await editor.pressSequentially('בְּרֵאשִׁית כתבתי שורה, ו־"צה"ל" באמצע. English too.');
  await saved(page);
  await page.reload();
  await expect(editor).toContainText("בְּרֵאשִׁית כתבתי שורה");
  await expect(editor).toContainText("English too.");
  expect(await editor.locator("p").first().evaluate((p) => getComputedStyle(p).direction)).toBe("rtl");
  expect(errors).toEqual([]);
});

test("@matrix chapters: add, rename and reorder persist", async ({ page }, info) => {
  const errors = await newBook(page);
  await page.locator("#chaptertitle").fill("אחד");
  await page.locator(".tiptap").pressSequentially("טקסט אחד");
  await sidebar(page);
  for (const name of ["שניים", "שלושה"]) {
    await act(page, "add");
    await page.locator("#chaptertitle").fill(name);
    await page.locator(".tiptap").click();
    await page.locator(".tiptap").pressSequentially("טקסט " + name);
    await sidebar(page);
  }
  await expect(page.locator(".chapter")).toHaveCount(3);
  if (info.project.name === "pixel") {
    // Touch layouts reorder by dragging the handle: real touch events via CDP.
    const a = await page.locator(".chapter").nth(2).locator(".handle").boundingBox(), b = await page.locator(".chapter").nth(0).boundingBox();
    const cdp = await page.context().newCDPSession(page), x = a.x + a.width / 2, y = a.y + a.height / 2;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] });
    await page.waitForTimeout(250);
    for (let i = 1; i <= 20; i++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + ((b.y + 4 - y) * i) / 20, id: 1 }] });
      await page.waitForTimeout(40);
    }
    await page.waitForTimeout(250);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } else {
    // Desktop, and iPhone with a hardware keyboard (WebKit has no touch injection here;
    // touch dragging on iOS is on the on-device checklist).
    if (info.project.name === "iphone") info.annotations.push({ type: "device-only", description: "touch drag on iOS Safari" });
    await page.locator(".chapter").nth(2).click();
    await page.keyboard.press("Alt+ArrowUp");
    await page.keyboard.press("Alt+ArrowUp");
  }
  await expect(page.locator(".chapter").first()).toContainText("שלושה");
  await saved(page);
  await page.reload();
  const { chapters } = await readBook(page);
  expect(chapters.map((c) => c.title)).toEqual(["שלושה", "אחד", "שניים"]);
  expect(errors).toEqual([]);
});

test("@matrix footnote: add, edit and export as an EPUB note", async ({ page }) => {
  const errors = await newBook(page);
  const editor = page.locator(".tiptap");
  await editor.pressSequentially("משפט עם הערה");
  await editor.press("Control+Alt+f").catch(() => {});
  if (!(await page.locator("#notetext").isVisible())) await act(page, "note");
  await page.locator("#notetext").fill("זו ההערה");
  await act(page, "savenote");
  await expect(editor.locator("[data-note]")).toHaveCount(1);
  await saved(page);
  await page.reload();
  await expect(editor.locator("[data-note]")).toHaveAttribute("data-note", "זו ההערה");
  const path = `${out}/matrix/footnote-${test.info().project.name}.epub`;
  await exportEpub(page, path);
  const files = await unzip(path);
  expect(files["OEBPS/chapter1.xhtml"]).toContain('epub:type="footnote"');
  expect(files["OEBPS/chapter1.xhtml"]).toContain("זו ההערה");
  expect(errors).toEqual([]);
});

test("@matrix import a Google Docs style DOCX", async ({ page }) => {
  const errors = await fresh(page);
  await importDocx(page, "tests/corpus/gdocs-export.docx");
  const { book, chapters } = await readBook(page);
  expect(book.title).toBe("יומן הקיץ");
  expect(chapters.map((c) => c.title)).toEqual(["יוני", "יולי", "אוגוסט"]);
  await sidebar(page);
  await expect(page.locator(".chapter")).toHaveCount(3);
  expect(errors).toEqual([]);
});

test("@matrix export a valid EPUB (epubcheck)", async ({ page }) => {
  const errors = await fresh(page);
  await importDocx(page, "tests/corpus/mixed-bidi.docx");
  const path = `${out}/matrix/export-${test.info().project.name}.epub`;
  await exportEpub(page, path);
  const r = epubcheck(path);
  expect(r.ok, r.out).toBe(true);
  expect(errors).toEqual([]);
});

// Locally the reader is served by page.route; the writer's service worker would
// answer /reader/ first in WebKit, so it is blocked for this test only.
test.describe(() => { test.use({ serviceWorkers: local ? "block" : "allow" });
test("@matrix preview opens the book in the reader", async ({ page }) => {
  // The reader being shipped (site.sh points this at its reader checkout), else the deployed tree.
  const root = (process.env.QA_READER_DIR || "/workspace/epubcoil/reader").replace(/\/?$/, "/");
  if (local) {
    test.skip(!existsSync(root + "index.html"), "reader checkout missing");
    await page.route("**/reader/**", (route) => {
      const p = new URL(route.request().url()).pathname.slice("/reader/".length) || "index.html";
      return route.fulfill({ path: root + p });
    });
  }
  const errors = await newBook(page);
  const consoleErrors = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  await page.locator(".tiptap").pressSequentially("מילים לקריאה בתצוגה");
  await act(page, "publish");
  await act(page, "preview");
  const frame = page.frameLocator("dialog iframe");
  await expect(frame.locator("#reader")).toBeVisible({ timeout: 30000 });
  await expect(frame.locator("#error-banner")).toBeHidden();
  await page.screenshot({ path: `${out}/matrix/preview-${test.info().project.name}.png` });
  // Let late layout and font events land, then close while the reader may still be working.
  await page.waitForTimeout(1200);
  await act(page, "close");
  await page.waitForTimeout(300);
  expect(errors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
});

test("@matrix offline: reload without network keeps the app and the text", async ({ page, context }, info) => {
  const errors = await newBook(page);
  await page.locator(".tiptap").pressSequentially("נכתב לפני הניתוק");
  await saved(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 20000 }).toBe(true);
  // Give the worker time to finish precaching the lazy chunks.
  await page.waitForTimeout(1500);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator(".tiptap")).toContainText("נכתב לפני הניתוק", { timeout: 20000 });
  await page.locator(".tiptap").press("Control+End");
  await page.locator(".tiptap").pressSequentially(" ואחריו");
  await saved(page);
  await page.reload();
  await expect(page.locator(".tiptap")).toContainText("ואחריו");
  await context.setOffline(false);
  expect(errors.filter((e) => !/Failed to fetch|NetworkError|Load failed|network/i.test(e))).toEqual([]);
});

test("@matrix themes switch and persist", async ({ page }) => {
  const errors = await newBook(page);
  for (const theme of ["dark", "sepia", "light"]) {
    await act(page, "appearance");
    await page.locator("[data-theme-choice=" + theme + "]").click();
    await expect(page.locator("body")).toHaveAttribute("data-theme", theme);
    await act(page, "close");
    await page.screenshot({ path: `${out}/matrix/theme-${theme}-${test.info().project.name}.png` });
  }
  await act(page, "appearance");
  await page.locator("[data-theme-choice=dark]").click();
  await act(page, "close");
  await page.reload();
  await expect(page.locator("body")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test("@matrix head: Hebrew meta description for search", async ({ page }) => {
  await fresh(page);
  const d = await page.locator('meta[name="description"]').getAttribute("content");
  expect(d).toMatch(/[\u0590-\u05FF]/);
  expect(d.length).toBeGreaterThan(50);
  expect(d.length).toBeLessThan(160);
});
