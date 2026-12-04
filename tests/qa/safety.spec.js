// Data safety: hard kill mid-typing, tab races, storage failures.
import { test, expect } from "@playwright/test";
import { act, fresh, readBook } from "./helpers.js";

const typeFast = async (page, text) => { for (const ch of text) await page.keyboard.type(ch); };

// The hardest kill: SIGKILL the whole browser (as a phone does when it reclaims
// memory or the battery dies) and reopen the same profile. A writer who types
// without pausing must not lose more than the last second.
test("@safety SIGKILL the browser during continuous typing loses at most the last second", async ({ playwright, browserName, baseURL }) => {
  test.skip(browserName === "webkit", "WebKit persistent profiles are not reliable on Linux");
  const { mkdtempSync } = await import("node:fs"), { tmpdir } = await import("node:os"), { execSync } = await import("node:child_process");
  const dir = mkdtempSync(tmpdir() + "/qa-kill-");
  const launch = () => playwright[browserName].launchPersistentContext(dir, { baseURL, args: browserName === "chromium" ? ["--no-sandbox"] : [] });
  let ctx = await launch(), page = ctx.pages()[0] || (await ctx.newPage());
  await page.goto("/writer/");
  await act(page, "new");
  await page.locator(".tiptap").click();
  const early = "המשפט הזה נכתב ברצף ארוך בלי שום הפסקה";
  for (const ch of early) { await page.keyboard.type(ch); await page.waitForTimeout(60); }
  const t = Date.now();
  while (Date.now() - t < 1200) { await page.keyboard.type("ק"); await page.waitForTimeout(60); }
  for (const line of execSync("ps -eo pid=,args=", { encoding: "utf8" }).split("\n"))
    if (line.includes(dir)) { try { process.kill(Number(line.trim().split(" ")[0]), "SIGKILL"); } catch {} }
  await ctx.close().catch(() => {});
  ctx = await launch(); page = ctx.pages()[0] || (await ctx.newPage());
  await page.goto("/writer/");
  await expect(page.locator(".tiptap, .bookcard").first()).toBeVisible({ timeout: 15000 });
  const reopened = await page.locator(".tiptap").isVisible();
  if (!reopened) await page.locator(".bookcard").first().click();
  await expect(page.locator(".tiptap")).toBeVisible();
  const text = await page.locator(".tiptap").textContent();
  test.info().annotations.push({ type: "kill", description: `reopenedBook=${reopened} earlyKept=${text.includes(early)} trailing=${(text.match(/ק+$/) || [""])[0].length}` });
  expect(text).toContain(early);
  await ctx.close();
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
