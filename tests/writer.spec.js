import { test, expect } from "@playwright/test";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const screens = process.env.WRITER_SCREENS || "artifacts/screens";
test("write, recover, import, reorder, publish, and work offline", async ({
  page,
  context,
}) => {
  const errors = [];
  page.on("pageerror", (err) => {
    errors.push(err.message);
    console.error(err);
  });
  mkdirSync("artifacts", { recursive: true });
  mkdirSync(screens, { recursive: true });
  const act = (a) =>
    page
      .locator('[data-a="' + a + '"]:visible')
      .last()
      .click();
  const editor = page.locator(".tiptap"),
    close = () => act("close");
  await page.goto("/writer/");
  await act("new");
  await editor.pressSequentially('שָׁלוֹם צה"ל');
  await expect(editor).toContainText("צה״ל");
  await page.reload();
  await expect(editor).toContainText("שָׁלוֹם צה״ל");
  await editor.press("End");
  await editor.pressSequentially(" --");
  await expect(editor).toContainText("–");
  await editor.press("Control+z");
  await expect(editor).toContainText("--");
  await act("settings");
  await page.locator("[data-field=title]").fill("מחברת הדרך");
  await close();
  await act("library");
  const chooser = page.waitForEvent("filechooser");
  await act("import");
  await (
    await chooser
  ).setFiles({
    name: "קו המים.docx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: readFileSync("tests/fixture.docx"),
  });
  await expect(page.locator(".chapter")).toHaveCount(3);
  await expect(editor.locator("[data-note]")).toHaveCount(1);
  await editor.locator("[data-note]").click();
  await expect(page.locator("#notetext")).toHaveValue(
    "הפתק נשמר בין דפי המחברת.",
  );
  await page.locator("#notetext").fill("הפתק נשמר בין דפי המחברת הכחולה.");
  await act("savenote");
  await expect(editor.locator("[data-note]")).toHaveAttribute(
    "data-note",
    /הכחולה/,
  );
  await act("sidebar");
  await page.locator(".chapter").nth(1).click();
  await page.keyboard.press("Alt+ArrowDown");
  await expect(page.locator(".chapter").last()).toContainText("מפת הרוח");
  await page.keyboard.press("Alt+ArrowUp");
  await editor.press("Control+End");
  await act("formats");
  await act("hr");
  await act("settings");
  await page
    .locator("[data-field=description]")
    .fill("רשימות מן החוף ומן הדרך הביתה.");
  await page.locator("[data-field=publisher]").fill("מחברת החוף");
  await page.locator("[data-field=font]").selectOption("דוד");
  const upload = page.waitForEvent("filechooser");
  await act("cover");
  await (await upload).setFiles("tests/cover.png");
  await expect(page.locator("dialog .cover")).toHaveAttribute("style", /blob:/);
  await close();
  await act("publish");
  const download = page.waitForEvent("download");
  await act("export");
  await (await download).saveAs("artifacts/sample.epub");
  const result = execFileSync(
    "java",
    ["-jar", "/usr/bin/epubcheck", "artifacts/sample.epub"],
    { encoding: "utf8" },
  );
  console.log(result);
  expect(result).toContain("0 errors");
  await close();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(editor).toContainText("הגשר");
  await editor.press("Control+End");
  await editor.pressSequentially(" מחר.");
  await page.reload();
  await expect(editor).toContainText("מחר.");
  await context.setOffline(false);
  await page.locator(".chapter").first().click();
  await act("sidebar");
  for (const [device, width, height] of [
    ["desktop", 1440, 900],
    ["mobile", 390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    const shot = async (n) => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(240);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: screens + "/" + device + "-" + n + ".png",
      });
    };
    await act("library");
    await shot("library");
    await page.locator(".bookcard").filter({ hasText: "קו המים" }).click();
    await shot("editor");
    await act("settings");
    await shot("settings");
    await close();
    await act("publish");
    await shot("publish");
    await close();
    for (const theme of ["dark", "sepia", "light"]) {
      await act("appearance");
      await page.locator("[data-theme-choice=" + theme + "]").click();
      await expect(page.locator("body")).toHaveAttribute("data-theme", theme);
      if (theme === "light") await page.locator("[data-pref=focus]").check();
      await close();
      if (theme !== "light") await shot(theme);
    }
    await act("zen");
    await shot("zen-focus");
    await act("zen");
    await act("appearance");
    await page.locator("[data-pref=focus]").uncheck();
    await close();
  }
  expect(errors).toEqual([]);
});
test("preview keeps the book alive in the reader until the overlay closes", async ({
  page,
}) => {
  const { existsSync } = await import("node:fs"),
    root = (process.env.QA_READER_DIR || "/workspace/epubcoil/reader").replace(/\/?$/, "/");
  test.skip(
    !existsSync(root + "index.html"),
    "Same-origin reader reference is unavailable",
  );
  await page.route("**/reader/**", async (route) => {
    const pathname =
      new URL(route.request().url()).pathname.slice("/reader/".length) ||
      "index.html";
    await route.fulfill({ path: root + pathname });
  });
  await page.goto("/writer/");
  await page.locator("[data-a=new]").first().click();
  await page.locator(".tiptap").pressSequentially("מילים לקריאה");
  await page.locator("[data-a=publish]").click();
  await page.locator("[data-a=preview]").click();
  const frame = page.frameLocator("dialog iframe");
  await expect(frame.locator("#reader")).toBeVisible({ timeout: 20000 });
  await expect(frame.locator("#book-title")).toHaveText("ספר ללא שם");
  await expect(frame.locator("#error-banner")).toBeHidden();
  const bytes = await page.locator("dialog iframe").evaluate(async (iframe) => {
    const url = new URL(iframe.src).searchParams.get("book");
    return Array.from(new Uint8Array(await (await fetch(url)).arrayBuffer()));
  });
  mkdirSync("artifacts", { recursive: true });
  writeFileSync("artifacts/preview.epub", Buffer.from(bytes));
  expect(
    execFileSync(
      "java",
      ["-jar", "/usr/bin/epubcheck", "artifacts/preview.epub"],
      { encoding: "utf8" },
    ),
  ).toContain("0 errors / 0 warnings");
  await page.locator("dialog [data-a=close]").click();
  await expect(page.locator(".tiptap")).toContainText("מילים לקריאה");
});
test("publication validation and download fallback when the reader is unavailable", async ({
  page,
}) => {
  await page.route("**/reader/", (route) =>
    route.fulfill({ status: 404, body: "" }),
  );
  await page.goto("/writer/");
  await page.locator("[data-a=new]").first().click();
  await page.locator("[data-a=publish]").click();
  await page.locator("[data-a=export]").click();
  await expect(page.locator("dialog [role=status]")).toContainText(
    "פרק עם תוכן",
  );
  await page.locator("dialog [data-a=close]").click();
  await page.locator(".tiptap").pressSequentially("מסע");
  await page.locator(".tiptap").press("Alt+-");
  await page.locator(".tiptap").pressSequentially("חורף");
  await expect(page.locator(".tiptap")).toHaveText("מסע־חורף");
  await page.locator("[data-a=publish]").click();
  const download = page.waitForEvent("download");
  await page.locator("[data-a=preview]").click();
  mkdirSync("artifacts", { recursive: true });
  await (await download).saveAs("artifacts/fallback.epub");
  expect(
    execFileSync(
      "java",
      ["-jar", "/usr/bin/epubcheck", "artifacts/fallback.epub"],
      { encoding: "utf8" },
    ),
  ).toContain("0 errors / 0 warnings");
});

test("selection tools, command search and live typography", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/writer/");
  await page.locator("[data-a=new]").first().click();
  const editor = page.locator(".tiptap"),
    pill = page.locator(".selection-pill");
  await editor.pressSequentially("דפים על השולחן");
  await expect(page.locator("body")).toHaveClass(/typing/);
  await editor.press("Escape");
  await expect(page.locator("body")).not.toHaveClass(/typing/);
  await editor.press("Control+a");
  await expect(pill).toBeVisible();
  const box = await pill.boundingBox(),
    paragraph = await editor.locator("p").boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(box.y + box.height).toBeLessThanOrEqual(paragraph.y + 6);
  await pill.locator("[data-a=bold]").click();
  await expect(editor.locator("strong")).toHaveText("דפים על השולחן");
  await pill.locator("[data-a=note]").click();
  await page.locator("#notetext").fill("מן המחברת");
  await page.locator("[data-a=savenote]").click();
  await expect(editor.locator("strong")).toHaveText("דפים על השולחן");
  await editor.press("End");
  await expect(pill).toBeHidden();
  await editor.press("Control+k");
  const search = page.getByRole("combobox");
  await search.fill("פר");
  await expect(page.getByRole("option")).toHaveCount(4);
  await search.press("ArrowDown");
  await expect(search).toHaveAttribute("aria-activedescendant", "cmd-settings");
  await search.fill("פרס");
  await search.press("Enter");
  await expect(page.locator(".bookpage strong")).toHaveText("דפים על השולחן");
  await page.locator("[data-field=preset]").selectOption("מינימלי");
  await expect(page.locator(".bookpage p")).toHaveCSS("margin-bottom", "13px");
  await page.locator("[data-field=font]").selectOption("דוד");
  await expect(page.locator(".bookpage")).toHaveCSS("font-family", "David");
});

test("replace repeated matches as one undo step", async ({page})=>{
  await page.goto("/writer/");
  await page.locator('[data-a=new]').first().click();
  const body=page.locator(".tiptap");
  await body.fill("שלום שלום");
  await body.press("Control+Shift+f");
  await page.locator("#query").fill("שלום");
  await page.locator("#replacement").fill("אור");
  await capturePanel(page,"find");
  await page.locator("#replace-all").click();
  await expect(body).toHaveText("אור אור");
  await page.locator('[data-a=close]').click();
  await body.press("Control+z");
  await expect(body).toHaveText("שלום שלום");
});
async function capturePanel(page,name){
  await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));
  await page.screenshot({path:screens+"/desktop-"+name+".png"});
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:screens+"/mobile-"+name+".png"});
  await page.setViewportSize({width:1440,height:900});
}
async function command(page, label){
 await expect(page.locator(".tiptap")).toHaveAttribute("contenteditable","true");
 await page.keyboard.press("Control+k");
 await page.locator("#command-search").fill(label);
 await page.locator("#command-search").press("Enter");
}
test("save and restore a named version",async({page})=>{
 await page.goto("/writer/");await page.locator("[data-a=new]").first().click();
 await page.locator(".tiptap").fill("נוסח ראשון");
 await command(page,"גרסאות");await page.locator("#version-name").fill("טיוטה");await page.locator("#snapshot").click();
 await expect(page.locator(".versions")).toContainText("טיוטה");
 await page.locator("[data-a=close]").click();await page.locator(".tiptap").fill("נוסח אחר");
 await command(page,"גרסאות");await page.locator("[data-version]").filter({hasText:"טיוטה"}).click();
 await page.screenshot({path:screens+"/desktop-history.png"});
 await page.locator("#restore").click();await expect(page.locator(".tiptap")).toHaveText("נוסח ראשון");
});
test("two tabs follow saves and hand off editing",async({page,context})=>{
 await page.goto("/writer/");await page.locator("[data-a=new]").first().click();
 await page.locator(".tiptap").fill("כתב יד");
 await expect(page.locator("#saved")).toContainText("נשמר");
 const second=await context.newPage();await second.goto("/writer/");
 await expect(second.locator("#lease-banner")).toBeVisible();
 await page.locator(".tiptap").fill("דף חדש");
 await expect(second.locator(".tiptap")).toHaveText("דף חדש");
 await second.screenshot({path:screens+"/desktop-two-tabs.png"});
 await second.locator("[data-a=take]").click();
 await expect(page.locator("#lease-banner")).toBeVisible();
 await expect(second.locator(".tiptap")).toHaveAttribute("contenteditable","true");
 await second.locator(".tiptap").fill("נוסח שני");
 await expect(page.locator(".tiptap")).toHaveText("נוסח שני");
});
test("publication report links to a tip in the manuscript",async({page})=>{
 await page.goto("/writer/");await page.locator("[data-a=new]").first().click();
 await page.locator(".tiptap").fill("שתי  מילים");
 await page.locator("[data-a=publish]").click();await page.locator("[data-a=validation]").click();
 const issue=page.locator(".issue-list div").filter({hasText:"רווחים כפולים"});
  await expect(issue).toBeVisible();
  await capturePanel(page,"validation");
 await issue.locator("button").click();
 await expect.poll(()=>page.evaluate(()=>getSelection()?.rangeCount ? getSelection().getRangeAt(0).cloneContents().textContent : "")).toBe("  ");
});
test("semantic letter formatting survives reload and appears in proof",async({page})=>{
 await page.goto("/writer/");await page.locator("[data-a=new]").first().click();
 await page.locator(".tiptap").fill("מוקדש לדרך");await command(page,"מכתב");
 await page.reload();await expect(page.locator(".tiptap p")).toHaveAttribute("data-role","letter");
 await page.locator("[data-a=publish]").click();await page.locator("[data-field=preset]").selectOption("שירה");
 await expect(page.locator(".bookpage .letter")).toHaveCSS("font-style","italic");
 await page.screenshot({path:screens+"/desktop-styles.png"});
});
test("inspect publication source and save validated custom CSS",async({page})=>{
  await page.goto("/writer/");await page.locator("[data-a=new]").first().click();
  await page.locator(".tiptap").fill("בין דפי הספר");
  await command(page,"תצוגת קוד");
  await page.locator("#source-file").selectOption("OEBPS/chapter1.xhtml");
  await expect(page.locator("#source-code")).toContainText("בין דפי הספר");
  await page.locator("#custom-css").fill("p { color: #345448; }");
  await expect(page.locator("#custom-css")).toHaveAttribute("aria-invalid","false");
  await page.locator("#source-file").selectOption("OEBPS/book.css");
  await expect(page.locator("#source-code")).toContainText("#345448");
  await page.locator("#custom-css").fill("p { color:");
  await expect(page.locator("#custom-css")).toHaveAttribute("aria-invalid","true");
  await page.reload();await expect(page.locator(".tiptap")).toBeVisible();await command(page,"תצוגת קוד");
  await expect(page.locator("#custom-css")).toHaveValue("p { color: #345448; }");
  await page.screenshot({path:screens+"/desktop-code.png"});
});
test("word sprint protects forward writing and records its summary",async({page})=>{
  await page.goto("/writer/");await page.locator("[data-a=new]").first().click();
  await command(page,"ספרינט");await page.locator("#sprint-mode").selectOption("words");
  await page.locator("#word-target input").fill("3");await page.locator("#forward").check();

  await page.locator("#sprint-start").click();const editor=page.locator(".tiptap");
  await editor.pressSequentially("מילה");await editor.press("Backspace");await expect(editor).toHaveText("מילה");
  await expect(page.locator("#sprint-clock")).toBeVisible();await page.screenshot({path:screens+"/desktop-sprint.png"});
  await editor.pressSequentially(" ועוד מילה");await expect(page.locator("#panel")).toContainText("3 מילים");
  await page.locator("[data-a=close]").click();await editor.press("Control+a");await editor.press("Backspace");await expect(editor).toHaveText("");
});
