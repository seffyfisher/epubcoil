import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
const screens = process.env.WRITER_SCREENS || "artifacts/screens";
test("recover on a second device, reconcile offline edits and restore an encrypted revision", async ({
  browser,
}) => {
  mkdirSync(screens, { recursive: true });
  async function device(credential) {
    const context = await browser.newContext(),
      page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("WebAuthn.enable");
    const { authenticatorId } = await cdp.send(
      "WebAuthn.addVirtualAuthenticator",
      {
        options: {
          protocol: "ctap2",
          transport: "internal",
          hasResidentKey: true,
          hasUserVerification: true,
          isUserVerified: true,
          automaticPresenceSimulation: true,
        },
      },
    );
    if (credential)
      await cdp.send("WebAuthn.addCredential", { authenticatorId, credential });
    await page.goto("http://localhost:4183/writer/");
    return { page, context, cdp, authenticatorId };
  }
  const a = await device(),
    p = a.page;
  await p.locator("[data-a=account]").click();
  await p.locator("#register").click();
  const code = await p.locator("#recovery-code").innerText();
  await p.locator("#confirmed").check();
  await p.locator("#confirm-code").click();
  await expect(p.locator("#backup")).toBeVisible();
  await p.screenshot({ path: screens + "/desktop-account.png" });
  await p.locator("[data-a=close]").click();
  await p.locator("[data-a=new]").first().click();
  await p.locator(".tiptap").fill("פרק משותף");
  await expect(p.locator("#cloud-status")).toHaveText("מגובה", {
    timeout: 15000,
  });
  const { credentials } = await a.cdp.send("WebAuthn.getCredentials", {
    authenticatorId: a.authenticatorId,
  });
  const b = await device(credentials[0]),
    q = b.page;
  await q.locator("[data-a=account]").click();
  await q.locator("#login").click();
  await q.locator("#recovery-input").fill(code);
  await q.locator("#unlock").click();
  await expect(q.locator("#backup")).toBeVisible();
  await q.locator("[data-a=close]").click();
  await q.locator("[data-open]").first().click();
  await expect(q.locator(".tiptap")).toHaveText("פרק משותף");
  await Promise.all([a.context.setOffline(true), b.context.setOffline(true)]);
  await p.locator(".tiptap").fill("טיוטה ממכשיר ראשון");
  await q.locator(".tiptap").fill("טיוטה ממכשיר שני");
  await expect(q.locator("#saved")).toContainText("נשמר");
  await q.evaluate(() => navigator.serviceWorker.ready);
  await q.reload();
  await expect(q.locator(".tiptap")).toHaveText("טיוטה ממכשיר שני");
  await a.context.setOffline(false);
  await expect(p.locator("#cloud-status")).toHaveText("מגובה", {
    timeout: 15000,
  });
  await b.context.setOffline(false);
  await expect(q.locator("#cloud-status")).toHaveText("מגובה", {
    timeout: 15000,
  });
  await q.keyboard.press("Control+k");
  await q.locator("#command-search").fill("גרסאות");
  await q.locator("#command-search").press("Enter");
  await expect(q.locator(".versions")).toContainText("עותק מתנגש");
  await q
    .locator("[data-version]")
    .filter({ hasText: "עותק מתנגש" })
    .first()
    .click();
  await expect(q.locator(".word-diff")).toContainText("ראשון");
  await expect(q.locator(".word-diff")).toContainText("שני");
  await q.locator("#history-cloud").click();
  await expect(q.locator(".versions")).toContainText("גרסת ענן");
  const previous = q
    .locator("[data-version]")
    .filter({ hasText: "פרק משותף" })
    .last();
  await previous.click();
  await expect(previous).toHaveAttribute("aria-pressed", "true");
  await expect(q.locator(".word-diff")).toContainText("משותף");
  await q.locator("#restore").click();
  await expect(q.locator(".tiptap")).toHaveText("פרק משותף");
  await expect(q.locator("#cloud-status")).toHaveText("מגובה", {
    timeout: 15000,
  });
  await q.screenshot({ path: screens + "/desktop-sync.png" });
  await q.setViewportSize({ width: 390, height: 844 });
  await q.screenshot({ path: screens + "/mobile-sync.png" });
  await a.context.close();
  await b.context.close();
});

test("local Worker validates access, size limits and email availability", async ({
  request,
}) => {
  const base = "http://localhost:8793";
  expect((await request.get(base + "/v1/me")).status()).toBe(401);
  expect((await request.post(base + "/v1/auth/email")).status()).toBe(501);
  expect(
    (
      await request.get(base + "/v1/config", {
        headers: { Origin: "https://invalid.example" },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post(base + "/v1/push", { data: "a".repeat(4000001) })
    ).status(),
  ).toBe(413);
});
