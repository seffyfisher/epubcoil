import { test, expect } from "@playwright/test";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { fresh, importDocx, readBook, exportEpub, epubcheck, unzip } from "./helpers.js";
const expectations = JSON.parse(readFileSync("tests/corpus/expect.json", "utf8"));
const out = process.env.QA_OUT || "artifacts/qa";
mkdirSync(out + "/corpus", { recursive: true });
const results = {};
for (const [file, want] of Object.entries(expectations)) {
  test(`corpus: ${file}`, async ({ page }) => {
    const errors = await fresh(page);
    await importDocx(page, "tests/corpus/" + file);
    const { book, chapters } = await readBook(page);
    const html = chapters.map((c) => c.html).join("\n");
    const got = {
      title: book.title,
      chapters: chapters.map((c) => c.title),
      notes: (html.match(/data-note=/g) || []).length,
      images: (html.match(/<img/g) || []).length,
      tables: (html.match(/<table/g) || []).length,
    };
    // Editing every chapter must not drop anything the importer kept.
    if (!(await page.locator(".chapter").first().isVisible())) await page.locator("[data-a=sidebar]:visible").first().click();
    for (let i = 0; i < chapters.length; i++) {
      await page.locator(".chapter").nth(i).click({ timeout: 10000 });
      await page.locator(".tiptap").press("Control+End");
      await page.locator(".tiptap").pressSequentially(" ק");
    }
    await expect(page.locator("#saved")).toContainText("נשמר");
    const edited = (await readBook(page)).chapters.map((c) => c.html).join("\n");
    got.afterEdit = { notes: (edited.match(/data-note=/g) || []).length, images: (edited.match(/<img/g) || []).length, tables: (edited.match(/<table/g) || []).length, li: (edited.match(/<li/g) || []).length };
    expect(got.afterEdit).toEqual({ notes: got.notes, images: got.images, tables: got.tables, li: (html.match(/<li/g) || []).length });
    const epub = `${out}/corpus/${file.replace(/\.docx$/, ".epub")}`;
    await exportEpub(page, epub);
    const check = epubcheck(epub);
    const files = await unzip(epub);
    const xhtml = Object.entries(files).filter(([n]) => /chapter\d+\.xhtml$/.test(n)).map(([, s]) => s);
    got.epub = {
      epubcheck: check.ok ? "0 errors / 0 warnings" : check.out.split("\n").filter((l) => /ERROR|WARNING|FATAL/.test(l)).slice(0, 5),
      rtl: xhtml.every((s) => /dir="rtl"/.test(s)) && /page-progression-direction="rtl"/.test(files["OEBPS/content.opf"]),
      notes: xhtml.join("").split('epub:type="footnote"').length - 1,
      images: Object.keys(files).filter((n) => /^OEBPS\/images\//.test(n)).length,
      tables: (xhtml.join("").match(/<table/g) || []).length,
    };
    results[file] = got;
    writeFileSync(`${out}/corpus/${file}.json`, JSON.stringify(got, null, 1));
    // Expectations
    if (Array.isArray(want.chapters)) expect(got.chapters).toEqual(want.chapters);
    else expect(got.chapters.length).toBe(want.chapters);
    if (want.title) expect(got.title).toBe(want.title);
    expect(got.notes).toBe(want.notes);
    expect(got.epub.notes).toBe(want.notes);
    for (const s of want.contains) expect(html.normalize("NFC")).toContain(s.normalize("NFC"));
    if (want.images) { expect(got.images).toBe(want.images); expect(got.epub.images).toBe(want.images); }
    if (want.tables) { expect(got.tables).toBe(want.tables); expect(got.epub.tables).toBe(want.tables); }
    if (want.lists) {
      expect((html.match(/<ul/g) || []).length).toBeGreaterThanOrEqual(want.lists.ul);
      expect((html.match(/<ol/g) || []).length).toBeGreaterThanOrEqual(want.lists.ol);
      expect((html.match(/<li/g) || []).length).toBeGreaterThanOrEqual(want.lists.li_min);
    }
    expect(got.epub.rtl).toBe(true);
    expect(check.ok, check.out).toBe(true);
    expect(errors).toEqual([]);
  });
}
