// Undo history per chapter survives switching chapters (it used to be dropped to
// avoid the "mismatched transaction" crash; see src/undo-carry.js).
import { test, expect } from "@playwright/test";
import { act, fresh, importDocx } from "./helpers.js";

const editor = (page) => page.locator(".tiptap");
const sidebar = async (page) => {
  if (!(await page.locator(".chapter").first().isVisible())) await act(page, "sidebar");
  await expect(page.locator(".chapter").first()).toBeVisible();
};
async function open(page, i) {
  await sidebar(page);
  await page.locator(".chapter").nth(i).click();
  await expect(page.locator(".chapter").nth(i)).toHaveClass(/active/);
  await expect(editor(page)).toHaveAttribute("contenteditable", "true");
}
// Two undo groups: ProseMirror closes a group after 500 ms without input.
async function typeTwoGroups(page, first, second) {
  await editor(page).click();
  await page.keyboard.press("ControlOrMeta+End");
  await editor(page).pressSequentially(first);
  await page.waitForTimeout(700);
  await editor(page).pressSequentially(second);
}
async function bookWithChapters(page, names) {
  await act(page, "new");
  await expect(editor(page)).toHaveAttribute("contenteditable", "true");
  await page.locator("#chaptertitle").fill(names[0]);
  for (const name of names.slice(1)) {
    await sidebar(page);
    await act(page, "add");
    await page.locator("#chaptertitle").fill(name);
  }
}
const undo = (page) => page.keyboard.press("ControlOrMeta+z");
const redo = (page) => page.keyboard.press("ControlOrMeta+Shift+z");

test("@matrix @undo undo and redo after switching away and back", async ({ page }) => {
  const errors = await fresh(page);
  await bookWithChapters(page, ["אחד", "שניים"]);
  await open(page, 0);
  await typeTwoGroups(page, "שורה ראשונה", " ועוד המשך");
  await open(page, 1);
  await typeTwoGroups(page, "פרק שני", " סוף");
  await open(page, 0);
  await expect(editor(page)).toHaveText("שורה ראשונה ועוד המשך");
  await undo(page);
  await expect(editor(page)).toHaveText("שורה ראשונה");
  await undo(page);
  await expect(editor(page)).toHaveText("");
  await redo(page);
  await expect(editor(page)).toHaveText("שורה ראשונה");
  // Typing after restoring starts a fresh group on top of the carried history.
  await editor(page).pressSequentially(" חדש");
  await undo(page);
  await expect(editor(page)).toHaveText("שורה ראשונה");
  // The other chapter kept its own history.
  await open(page, 1);
  await undo(page);
  await expect(editor(page)).toHaveText("פרק שני");
  expect(errors).toEqual([]);
});

test("@matrix @undo rapid chapter switching keeps text and history, no crash", async ({ page }) => {
  const errors = await fresh(page);
  const names = ["א", "ב", "ג", "ד"];
  await bookWithChapters(page, names);
  for (let i = 0; i < names.length; i++) {
    await open(page, i);
    await typeTwoGroups(page, "טקסט " + names[i], " סוף");
  }
  // Switch as fast as the UI allows, including clicks that land mid-switch.
  // dispatchEvent: on phones the chapter sheet closes after each pick, and the
  // point is to switch faster than a person could reopen it.
  await sidebar(page);
  for (let round = 0; round < 6; round++)
    for (const i of [2, 0, 3, 1, 0, 2]) await page.locator(".chapter").nth(i).dispatchEvent("click");
  for (let i = 0; i < names.length; i++) {
    await open(page, i);
    await expect(editor(page)).toHaveText("טקסט " + names[i] + " סוף");
    await undo(page);
    await expect(editor(page)).toHaveText("טקסט " + names[i]);
    await redo(page);
    await expect(editor(page)).toHaveText("טקסט " + names[i] + " סוף");
  }
  expect(errors).toEqual([]);
});

test("@matrix @undo imported book: undo survives switching (the old crash path)", async ({ page }) => {
  const errors = await fresh(page);
  await importDocx(page, "tests/corpus/gdocs-export.docx");
  await open(page, 0);
  const before = await editor(page).innerText();
  await editor(page).click();
  await page.keyboard.press("ControlOrMeta+End");
  await editor(page).pressSequentially(" תוספת");
  await open(page, 1);
  await editor(page).click();
  await editor(page).pressSequentially("x");
  await open(page, 0);
  await expect(editor(page)).toContainText("תוספת");
  await undo(page);
  await expect(editor(page)).not.toContainText("תוספת");
  expect((await editor(page).innerText()).trim()).toBe(before.trim());
  expect(errors).toEqual([]);
});
