// Data safety: hard kill mid-typing, tab races, storage failures.
import { test, expect } from "@playwright/test";
import { act, fresh, readBook } from "./helpers.js";

const typeFast = async (page, text) => { for (const ch of text) await page.keyboard.type(ch); };

test("@safety renderer crash mid-typing loses nothing that was on screen", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "Page.crash is Chromium-only; other engines use the close test below");
  await fresh(page);
  await act(page, "new");
  await page.locator(".tiptap").click();
  await typeFast(page, "שורה ראשונה. ");
  await expect(page.locator("#saved")).toContainText("נשמר");
  // Type and crash well inside the 400 ms save debounce.
  await typeFast(page, "מילים אחרונות לפני הקריסה");
  const cdp = await context.newCDPSession(page);
  await cdp.send("Page.crash").catch(() => {});
  const next = await context.newPage();
  await next.goto("/writer/");
  await expect(next.locator(".tiptap")).toContainText("מילים אחרונות לפני הקריסה", { timeout: 15000 });
  const { chapters } = await readBook(next);
  expect(chapters[0].html).toContain("מילים אחרונות לפני הקריסה");
});

test("@safety closing the tab mid-typing keeps the last words", async ({ page, context }) => {
  await fresh(page);
  await act(page, "new");
  await page.locator(".tiptap").click();
  await typeFast(page, "עד הרגע האחרון");
  await page.close({ runBeforeUnload: false });
  const next = await context.newPage();
  await next.goto("/writer/");
  await expect(next.locator(".tiptap")).toContainText("עד הרגע האחרון", { timeout: 15000 });
});

test("@safety taking over a tab inside the save debounce keeps the other tab's words", async ({ page, context }) => {
  await fresh(page);
  await act(page, "new");
  await page.locator(".tiptap").click();
  await typeFast(page, "טקסט בסיס");
  await expect(page.locator("#saved")).toContainText("נשמר");
  const second = await context.newPage();
  await second.goto("/writer/");
  await expect(second.locator("#lease-banner")).toBeVisible();
  await page.locator(".tiptap").press("End");
  await typeFast(page, " ועוד שלוש מילים");
  await second.locator("[data-a=take]").click(); // immediately, before the 400 ms debounce
  await expect(second.locator(".tiptap")).toHaveAttribute("contenteditable", "true");
  await expect(second.locator(".tiptap")).toContainText("ועוד שלוש מילים");
  await expect(page.locator("#lease-banner")).toBeVisible();
  // The first tab is read-only now: its typing must not reach the book.
  expect(await page.locator(".tiptap").getAttribute("contenteditable")).toBe("false");
  await second.locator(".tiptap").press("End");
  await typeFast(second, " מהלשונית השנייה");
  await expect(page.locator(".tiptap")).toContainText("מהלשונית השנייה");
});

test("@safety IndexedDB quota error: warns, keeps the journal, recovers on reload", async ({ page }) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (localStorage.getItem("qa-quota") === "1" && this.name === "chapters") throw new DOMException("Quota exceeded", "QuotaExceededError");
      return put.apply(this, args);
    };
  });
  await fresh(page);
  await act(page, "new");
  await page.locator(".tiptap").click();
  await typeFast(page, "לפני");
  await expect(page.locator("#saved")).toContainText("נשמר");
  await page.evaluate(() => localStorage.setItem("qa-quota", "1"));
  await typeFast(page, " ואחרי שהדיסק התמלא");
  await expect(page.locator("#toast")).toContainText("השמירה נכשלה");
  await expect(page.locator("#saved")).not.toContainText("נשמר");
  const journal = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("writer-journal") || k.includes("journal")).length);
  expect(journal).toBeGreaterThan(0);
  await page.evaluate(() => localStorage.removeItem("qa-quota"));
  await page.reload();
  await expect(page.locator(".tiptap")).toContainText("ואחרי שהדיסק התמלא");
  const { chapters } = await readBook(page);
  expect(chapters[0].html).toContain("ואחרי שהדיסק התמלא");
});

test("@safety localStorage full: saving still reaches IndexedDB", async ({ page }) => {
  await fresh(page);
  await act(page, "new");
  await page.evaluate(() => {
    try { for (let i = 0; ; i++) localStorage.setItem("qa-fill-" + i, "x".repeat(500000)); } catch {}
  });
  await page.locator(".tiptap").click();
  await typeFast(page, "גם כשהאחסון המקומי מלא");
  await expect(page.locator("#saved")).toContainText("נשמר");
  await page.reload();
  await expect(page.locator(".tiptap")).toContainText("גם כשהאחסון המקומי מלא");
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("qa-fill-")) localStorage.removeItem(k); });
});
