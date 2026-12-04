import { test, expect } from "@playwright/test";
import { globSync, readFileSync, mkdirSync } from "node:fs";
const screens = process.env.WRITER_SCREENS || "artifacts/screens";
test("sign in from the local simulator email and unlock backup", async ({
  page,
  browser,
}) => {
  mkdirSync(screens, { recursive: true });
  const base = "http://localhost:4183/writer/";
  const files = () =>
    globSync("sync/.wrangler/tmp/email/miniflare-*/email-text/*.txt");
  const email = "reader-" + crypto.randomUUID().slice(0, 6) + "@example.test";
  await page.goto(base);
  await page.locator("[data-a=account]").click();
  await expect(page.locator("#send-link")).toBeVisible();
  await page.screenshot({ path: screens + "/desktop-account-signedout.png" });
  const before = new Set(files());
  await page.locator("#email-address").fill(email);
  await page.locator("#send-link").click();
  await expect(page.locator("#email-code")).toBeVisible();
  await page.screenshot({ path: screens + "/desktop-email-sent.png" });
  const mail = readFileSync(
    files().find((f) => !before.has(f)),
    "utf8",
  );
  const url = new URL(
    mail.match(/https:\/\/epub\.co\.il\/writer\/#signin=[\w-]+/)[0],
  );
  await page.goto("about:blank");
  await page.goto(base + url.hash);
  await expect(page.locator("#recovery-code")).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
  const recovery = await page.locator("#recovery-code").innerText();
  await page.locator("#confirmed").check();
  await page.locator("#confirm-code").click();
  await expect(page.locator("#backup")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: screens + "/mobile-account.png" });
  await page.locator("[data-a=close]").click();
  await expect(page.locator("#cloud-status")).toHaveText("מגובה");
  await expect(page.locator(".cloud-status")).toHaveAttribute("data-state", "cloud-check");
  await page.screenshot({ path: screens + "/mobile-backed-up.png" });
  const next = await browser.newPage();
  await next.goto(base);
  await next.locator("[data-a=account]").click();
  await next.locator("#email-address").fill(email);
  const old = new Set(files());
  await next.locator("#send-link").click();
  await expect(next.locator("#email-code")).toBeVisible();
  const second = readFileSync(
    files().find((f) => !old.has(f)),
    "utf8",
  );
  await next.locator("#email-code").fill(second.match(/קוד כניסה: (\d{6})/)[1]);
  await next.locator("#verify-code").click();
  await next.locator("#recovery-input").fill(recovery);
  await next.locator("#unlock").click();
  await expect(next.locator("#backup")).toBeVisible();
  await next.close();
});
