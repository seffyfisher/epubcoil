// Scale: a 150k-word, 40-chapter book. Chromium only (uses CDP for CPU throttling and heap).
import { test, expect } from "@playwright/test";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { act, fresh, readBook, epubcheck } from "./helpers.js";
const out = process.env.QA_OUT || "artifacts/qa";
mkdirSync(out + "/scale", { recursive: true });
// Budgets (fail the run when exceeded). Desktop numbers; "slow" = 4x CPU throttle.
export const budgets = {
  importMs: 8000, ttfwMs: 2000, chapterOpenMs: 400, typingP95Ms: 50, typingP95SlowMs: 120,
  // One 60k-word chapter: the 400 ms safety save serializes the whole chapter,
  // about 100-200 ms at 4x CPU depending on the machine. Splitting into chapters avoids it
  // (see the 40-chapter run, held to typingP95SlowMs).
  typingP95SlowLongChapterMs: 250,
  saveMs: 150, exportMs: 6000, heapMB: 200, idbMB: 60,
};
function makeBook() {
  const words = readFileSync("tests/corpus/src/benyehuda-1360.html", "utf8").replace(/<[^>]+>/g, " ").split(/\s+/).filter((w) => /[\u05d0-\u05ea]/.test(w));
  let seed = 7, md = "", n = 0;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let c = 1; c <= 40; c++) {
    md += `# פרק ${c}\n`;
    for (let p = 0; p < 75; p++) {
      const len = 50;
      md += Array.from({ length: len }, () => words[Math.floor(rnd() * words.length)]).join(" ") + "\n";
      n += len;
    }
  }
  return { md, words: n };
}
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]; };
async function typingLatency(page, chars = 60) {
  await page.evaluate(() => {
    if (window.__hooked) { window.__frame = []; return; }
    window.__hooked = true;
    window.__lat = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (["keydown", "keypress", "beforeinput", "input", "keyup"].includes(e.name)) window.__lat.push(e.duration); }).observe({ type: "event", durationThreshold: 16, buffered: false });
    // Event Timing only reports >=16ms entries; measure every keystroke ourselves too.
    window.__frame = [];
    // Hebrew characters arrive as text input (no keydown), so time beforeinput -> next paint.
    document.addEventListener("beforeinput", () => { const t = performance.now(); requestAnimationFrame(() => setTimeout(() => window.__frame.push(performance.now() - t), 0)); }, { capture: true });
  });
  await page.locator(".tiptap").press("Control+End");
  for (let i = 0; i < chars; i++) { await page.keyboard.type(i % 6 === 5 ? " " : "ש"); await page.waitForTimeout(20); }
  await page.waitForTimeout(300);
  const frame = await page.evaluate(() => window.__frame);
  return { p50: pct(frame, 50), p95: pct(frame, 95), max: Math.max(...frame), samples: frame.length };
}
test("scale: one 60k-word chapter (a manuscript imported without headings)", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "CDP metrics");
  test.setTimeout(300000);
  const { md } = makeBook();
  const flat = md.split("\n").filter((l) => !l.startsWith("#")).slice(0, 1200).join("\n");
  const errors = await fresh(page);
  const chooser = page.waitForEvent("filechooser");
  await act(page, "import");
  let t = Date.now();
  await (await chooser).setFiles({ name: "כתב יד.txt", mimeType: "text/plain", buffer: Buffer.from(flat) });
  await expect(page.locator(".tiptap")).toHaveAttribute("contenteditable", "true", { timeout: 60000 });
  const m = { words: flat.split(/\s+/).length, openMs: Date.now() - t };
  m.typing = await typingLatency(page, 40);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  m.typingSlow = await typingLatency(page, 30);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await expect(page.locator("#saved")).toContainText("נשמר");
  m.localStorageJournalKB = Math.round(new Blob([flat]).size / 1024);
  writeFileSync(`${out}/scale/one-chapter.json`, JSON.stringify(m, null, 1));
  console.log(JSON.stringify(m, null, 1));
  expect(errors).toEqual([]);
  expect.soft(m.typing.p95).toBeLessThan(budgets.typingP95Ms);
  expect.soft(m.typingSlow.p95).toBeLessThan(budgets.typingP95SlowLongChapterMs);
});
test("scale: 150k words in 40 chapters", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "CDP metrics");
  test.setTimeout(600000);
  const m = {};
  const { md, words } = makeBook();
  m.words = words; m.chapters = 40; m.sourceKB = Math.round(Buffer.byteLength(md) / 1024);
  const errors = await fresh(page);
  const chooser = page.waitForEvent("filechooser");
  await act(page, "import");
  let t = Date.now();
  await (await chooser).setFiles({ name: "ספר גדול.md", mimeType: "text/markdown", buffer: Buffer.from(md) });
  await expect(page.locator(".tiptap")).toBeVisible({ timeout: 60000 });
  await expect(page.locator(".tiptap")).toHaveAttribute("contenteditable", "true");
  m.importMs = Date.now() - t;
  const { chapters } = await readBook(page);
  expect(chapters.length).toBe(40);
  m.storedWords = chapters.reduce((s, c) => s + c.html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length, 0);
  // Time to first word with the big book: navigation to an editable, focused chapter.
  const ttfw = [];
  for (let i = 0; i < 3; i++) {
    await page.reload();
    await expect(page.locator(".tiptap")).toHaveAttribute("contenteditable", "true");
    ttfw.push(await page.evaluate(() => performance.now()));
  }
  m.ttfwMs = Math.round(pct(ttfw, 50));
  // Chapter switching
  if (!(await page.locator(".chapter").first().isVisible())) await act(page, "sidebar");
  const opens = [];
  for (const i of [10, 20, 39, 0, 25]) {
    t = await page.evaluate(() => performance.now());
    await page.locator(".chapter").nth(i).click();
    await expect(page.locator(".chapter").nth(i)).toHaveClass(/active/);
    await expect(page.locator(".tiptap")).toHaveAttribute("contenteditable", "true");
    opens.push((await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(performance.now()))))) - t);
  }
  m.chapterOpenMs = Math.round(pct(opens, 50)); m.chapterOpenMaxMs = Math.round(Math.max(...opens));
  m.typing = await typingLatency(page);
  // Save: from the debounce firing ("שומר…" -> flush) to "נשמר", measured in the page.
  const saveRuns = [];
  for (let k = 0; k < 5; k++) {
    await page.evaluate(() => {
      const el = document.querySelector("#saved");
      window.__save = new Promise((done) => {
        let typed = 0;
        new MutationObserver((_, obs) => {
          if (el.textContent.includes("שומר")) typed = performance.now();
          else if (typed && el.textContent.includes("נשמר")) { obs.disconnect(); done(performance.now() - typed); }
        }).observe(el, { childList: true, characterData: true, subtree: true });
      });
    });
    await page.keyboard.type("א");
    saveRuns.push(await page.evaluate(() => window.__save));
  }
  m.saveEndToEndMs = Math.round(pct(saveRuns, 50));
  m.saveMs = Math.round(Math.max(0, m.saveEndToEndMs - 400));
  // CPU-throttled typing (approximates a mid-range phone)
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  m.typingSlow = await typingLatency(page, 40);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  // Export
  await act(page, "publish");
  const download = page.waitForEvent("download", { timeout: 120000 });
  t = Date.now();
  await act(page, "export");
  const path = `${out}/scale/big.epub`;
  await (await download).saveAs(path);
  m.exportMs = Date.now() - t;
  await act(page, "close");
  m.epubKB = Math.round(readFileSync(path).length / 1024);
  const check = epubcheck(path);
  m.epubcheck = check.ok ? "0/0" : check.out.split("\n").filter((l) => /ERROR|FATAL/.test(l)).slice(0, 3);
  // Memory and storage
  await cdp.send("HeapProfiler.collectGarbage");
  const metrics = Object.fromEntries((await cdp.send("Performance.enable"), await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  m.heapMB = Math.round(metrics.JSHeapUsedSize / 1048576);
  m.domNodes = metrics.Nodes;
  m.idbMB = +((await page.evaluate(async () => (await navigator.storage.estimate()).usage)) / 1048576).toFixed(1);
  m.localStorageKB = await page.evaluate(() => Math.round(JSON.stringify(localStorage).length / 1024));
  writeFileSync(`${out}/scale/metrics.json`, JSON.stringify({ metrics: m, budgets }, null, 1));
  console.log(JSON.stringify(m, null, 1));
  expect(errors).toEqual([]);
  expect.soft(m.importMs).toBeLessThan(budgets.importMs);
  expect.soft(m.ttfwMs).toBeLessThan(budgets.ttfwMs);
  expect.soft(m.chapterOpenMs).toBeLessThan(budgets.chapterOpenMs);
  expect.soft(m.typing.p95).toBeLessThan(budgets.typingP95Ms);
  expect.soft(m.typingSlow.p95).toBeLessThan(budgets.typingP95SlowMs);
  expect.soft(m.saveMs).toBeLessThan(budgets.saveMs);
  expect.soft(m.exportMs).toBeLessThan(budgets.exportMs);
  expect.soft(m.heapMB).toBeLessThan(budgets.heapMB);
  expect.soft(m.idbMB).toBeLessThan(budgets.idbMB);
  expect(m.epubcheck).toBe("0/0");
});
