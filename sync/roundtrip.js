// Run against a local Wrangler instance, or pass --production for the live smoke test.
import assert from "node:assert/strict";
import {
  createVaultKey,
  encryptRecord,
  decryptRecord,
} from "../src/sync/crypto.js";
import { chromium } from "@playwright/test";
const prod = process.argv.includes("--production");
const origin = prod ? "https://epub.co.il" : "http://localhost:4173";
const endpoint = prod ? "https://sync.epub.co.il" : "http://localhost:8787";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
let token;
async function request(path, method = "GET", body) {
  const res = await fetch(endpoint + "/v1/" + path, {
    method,
    headers: {
      Origin: origin,
      ...(token &&
        !path.startsWith("auth/passkey/login") && {
          Authorization: "Bearer " + token,
        }),
      "Content-Type": "application/json",
    },
    body: body && JSON.stringify(body),
  });
  assert.equal(res.status, 200, path + " " + res.status);
  return res.json();
}
try {
  const page = await browser.newPage();
  await page.route(origin + "/smoke", (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>דיו</title>" }),
  );
  await page.goto(origin + "/smoke");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  for (const action of ["register", "login"]) {
    const path = "auth/passkey/" + action;
    const options = await request(path + "/options", "POST");
    const response = await page.evaluate(
      async ({ action, options }) => {
        const register = action === "register";
        const publicKey = register
          ? PublicKeyCredential.parseCreationOptionsFromJSON(options)
          : PublicKeyCredential.parseRequestOptionsFromJSON(options);
        return (
          await navigator.credentials[register ? "create" : "get"]({
            publicKey,
          })
        ).toJSON();
      },
      { action, options },
    );
    const result = await request(path + "/verify", "POST", {
      challenge: options.challenge,
      response,
    });
    token = result.token;
  }
  const { key, envelope } = await createVaultKey();
  await request("keys", "PUT", envelope);
  const payload = { title: "פרק בדיקה", html: "<p>בדיקה</p>" };
  const record = {
    id: "roundtrip",
    kind: "chapter",
    deviceId: "test",
    bookId: "book",
    baseRev: 0,
    updatedAt: Date.now(),
    deleted: false,
    ...(await encryptRecord(key, "roundtrip", "chapter", payload)),
  };
  const push = (record) => request("push", "POST", { records: [record] });
  const first = (await push(record)).results[0];
  assert.equal(first.status, "ok");
  assert.equal((await push(record)).results[0].status, "conflict");
  const pulled = (await request("pull?since=0")).records[0];
  assert.equal(pulled.rev, first.rev);
  assert.deepEqual(
    await decryptRecord(key, pulled.id, pulled.kind, pulled),
    payload,
  );
  assert.equal(
    (
      await push({
        ...record,
        baseRev: first.rev,
        deleted: true,
        ...(await encryptRecord(key, "roundtrip", "chapter", null)),
      })
    ).results[0].status,
    "ok",
  );
  assert.equal((await request("history/roundtrip")).records.length, 2);
  assert.equal(
    (await request("pull?since=" + first.rev)).records[0].deleted,
    true,
  );
  assert.equal(
    (
      await fetch(endpoint + "/health", {
        headers: { Origin: "https://invalid.example" },
      })
    ).status,
    403,
  );
} finally {
  try {
    if (token) await request("account", "DELETE");
  } finally {
    await browser.close();
  }
}
