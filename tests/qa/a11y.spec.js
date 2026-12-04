// Accessibility: axe-core on every main screen and panel, plus a keyboard-only flow.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { writeFileSync, mkdirSync } from "node:fs";
import { act, fresh } from "./helpers.js";
const out = process.env.QA_OUT || "artifacts/qa";
mkdirSync(out + "/a11y", { recursive: true });
const report = {};
async function scan(page, name) {
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]).analyze();
  const issues = r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) }));
  report[name] = issues;
  writeFileSync(`${out}/a11y/axe-${test.info().project.name}-${name.split(":")[0]}.json`, JSON.stringify(Object.fromEntries(Object.entries(report).filter(([k]) => k.startsWith(name.split(":")[0] + ":"))), null, 1));
  return issues.filter((v) => v.impact === "serious" || v.impact === "critical");
}
for (const theme of ["light", "dark", "sepia"]) {
  test(`@a11y axe: no serious issues on main screens (${theme})`, async ({ page }) => {
    await fresh(page);
    await page.evaluate((t) => { const p = JSON.parse(localStorage.getItem("writer-prefs") || "{}"); p.theme = t; localStorage.setItem("writer-prefs", JSON.stringify(p)); }, theme);
    await page.reload();
    const serious = {};
    const take = async (name) => { const s = await scan(page, theme + ":" + name); if (s.length) serious[name] = s; };
    await take("library");
    await act(page, "new");
    await page.locator(".tiptap").pressSequentially("טקסט לבדיקה עם הערה");
    // While typing the chrome fades by design (focus); Escape or moving the pointer restores it.
    await page.keyboard.press("Escape");
    await page.mouse.move(10, 10);
    await take("editor");
    for (const panel of ["settings", "appearance", "publish", "account"]) {
      await act(page, panel);
      await page.waitForTimeout(300);
      await take(panel);
      await act(page, "close");
    }
    await page.keyboard.press("Control+k");
    await take("command palette");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+Shift+f");
    await take("find");
    await page.keyboard.press("Escape");
    expect(serious).toEqual({});
  });
}
test("@a11y keyboard only: create, write, add a chapter, publish and close", async ({ page }) => {
  await fresh(page);
  // From the library, Tab to the "new manuscript" card.
  let found = false;
  for (let i = 0; i < 25 && !found; i++) {
    await page.keyboard.press("Tab");
    found = await page.evaluate(() => document.activeElement?.dataset?.a === "new");
  }
  expect(found, "new-book card reachable by Tab").toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.locator(".tiptap")).toBeFocused();
  await page.keyboard.type("כתוב במקלדת בלבד");
  // Focus is visible on interactive controls.
  await page.keyboard.press("Shift+Tab");
  const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== "none" || s.boxShadow !== "none"; });
  expect(ring, "visible focus indicator").toBe(true);
  // Command palette is the keyboard path to everything.
  await page.locator(".tiptap").focus();
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("combobox")).toBeFocused();
  await page.keyboard.type("פרק חדש");
  await page.keyboard.press("Enter");
  await expect(page.locator(".chapter")).toHaveCount(2);
  await expect(page.locator(".tiptap")).toBeFocused();
  await page.keyboard.type("פרק שני במקלדת");
  await page.keyboard.press("Control+k");
  await page.keyboard.type("פרסום");
  await page.keyboard.press("Enter");
  await expect(page.locator("dialog[open]")).toBeVisible();
  // Focus moves into the dialog and Escape closes it, returning to the page.
  expect(await page.evaluate(() => !!document.activeElement.closest("dialog"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});
