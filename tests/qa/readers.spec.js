// Open every QA export in two independent reading engines:
//  1. the production reader (foliate-js) at epub.co.il/reader/
//  2. epub.js (the engine behind many web/hybrid readers)
import { test, expect } from "@playwright/test";
import { readdirSync, readFileSync, existsSync } from "node:fs";
const dir = (process.env.QA_OUT || "artifacts/qa") + "/corpus";
const reader = process.env.QA_READER || "https://epub.co.il/reader/";
const books = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".epub")) : [];
const expectations = JSON.parse(readFileSync("tests/corpus/expect.json", "utf8"));
const chaptersFor = (f) => { const e = expectations[f.replace(/\.epub$/, ".docx")]; return Array.isArray(e?.chapters) ? e.chapters.length : e?.chapters || 1; };

for (const file of books) {
  test(`@readers foliate (epub.co.il/reader): ${file}`, async ({ page, browserName }) => {
    test.skip(browserName !== "chromium");
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(reader);
    await page.locator("#file-input").setInputFiles(dir + "/" + file);
    await expect(page.locator("#reader")).toBeVisible({ timeout: 30000 });
    await expect(page.locator("#error-banner")).toBeHidden();
    await expect(page.locator("#book-title")).not.toHaveText("");
    await page.locator("#toc-btn").click();
    await expect(page.locator("#drawer-content a, #drawer-content button, #drawer-content li").first()).toBeVisible();
    const toc = await page.locator("#drawer-content").innerText();
    test.info().annotations.push({ type: "toc", description: toc.split("\n").filter(Boolean).slice(0, 8).join(" | ") });
    await page.screenshot({ path: `${dir}/reader-${file}.png` });
    // Known reader-side race (foliate paginator columnize before the section loads):
    // logged, rendering unaffected; tracked in the QA report.
    const known = /Cannot destructure property 'style' of 'el'|reading 'element'/;
    if (errors.some((e) => known.test(e))) test.info().annotations.push({ type: "reader-known-race", description: errors.join("; ") });
    expect(errors.filter((e) => !known.test(e))).toEqual([]);
  });

  test(`@readers epub.js: ${file}`, async ({ page, browserName }) => {
    test.skip(browserName !== "chromium");
    await page.setContent(`<html dir="rtl"><body><div id="v" style="width:600px;height:800px"></div>
      <script src="https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js"></script>
      <script src="https://cdn.jsdelivr.net/npm/epubjs@0.3.93/dist/epub.min.js"></script></body></html>`);
    await page.waitForFunction(() => window.ePub);
    const b64 = readFileSync(dir + "/" + file).toString("base64");
    const r = await page.evaluate(async (b64) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
      const book = ePub(bytes);
      await book.ready;
      const nav = await book.loaded.navigation;
      const rendition = book.renderTo("v", { width: 600, height: 800 });
      await rendition.display(book.spine.get(1).href);
      const doc = rendition.getContents()[0].document;
      return { spine: book.spine.length, toc: nav.toc.length, dir: book.package.metadata.direction || book.packaging?.metadata?.direction, ppd: book.package.metadata.spread, text: doc.body.innerText.slice(0, 80), bodyDir: doc.documentElement.getAttribute("dir"), lang: book.package.metadata.language };
    }, b64);
    test.info().annotations.push({ type: "epubjs", description: JSON.stringify(r) });
    expect(r.toc).toBe(chaptersFor(file));
    expect(r.spine).toBe(chaptersFor(file) + 1);
    expect(r.bodyDir).toBe("rtl");
    expect(r.lang).toBe("he");
    expect(r.text.length).toBeGreaterThan(0);
  });
}
