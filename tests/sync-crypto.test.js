import { expect, it } from "vitest";
import {
  createVaultKey,
  recoverVaultKey,
  encryptRecord,
  decryptRecord,
} from "../src/sync/crypto.js";

it("recovers a non-extractable device key and authenticates the record identity", async () => {
  const { code, key, envelope } = await createVaultKey();
  expect(code).toMatch(/^([A-Z0-9]{4}-){5}[A-Z0-9]{4}$/);
  expect(key.extractable).toBe(false);
  const recovered = await recoverVaultKey(code.toLowerCase(), envelope);
  expect(recovered.extractable).toBe(false);
  const value = { title: "ספר", html: "<p>טיוטה</p>" };
  const encrypted = await encryptRecord(key, "1", "chapter", value);
  expect(await decryptRecord(recovered, "1", "chapter", encrypted)).toEqual(
    value,
  );
  expect(await encryptRecord(key, "1", "chapter", value)).not.toEqual(
    encrypted,
  );
  await expect(decryptRecord(key, "2", "chapter", encrypted)).rejects.toThrow();
  await expect(decryptRecord(key, "1", "book", encrypted)).rejects.toThrow();
  await expect(
    recoverVaultKey((code[0] === "A" ? "B" : "A") + code.slice(1), envelope),
  ).rejects.toThrow();
});

import { mergeChapter } from "../src/sync/merge.js";
it("preserves both differing edits and adopts identical drafts", () => {
  const a = { title: "א", html: "טיוטה" },
    b = { ...a, html: "שינוי" };
  expect(mergeChapter(a, b, 1, 2)).toEqual({
    current: b,
    other: a,
    localWins: false,
  });
  expect(mergeChapter(a, b, 3, 2)).toEqual({
    current: a,
    other: b,
    localWins: true,
  });
  expect(mergeChapter(a, { ...a }, 3, 2)).toEqual({ current: a });
});

it("wraps an additional copy for a passkey that returns PRF material", async () => {
  const { recoverWithPasskey } = await import("../src/sync/crypto.js");
  const prf = crypto.getRandomValues(new Uint8Array(32));
  const { key, envelope } = await createVaultKey(prf, "credential");
  const deviceKey = await recoverWithPasskey(prf, envelope.prfKeys.credential);
  const sealed = await encryptRecord(key, "1", "book", { title: "ספר" });
  expect(await decryptRecord(deviceKey, "1", "book", sealed)).toEqual({
    title: "ספר",
  });
});

it("enrolls a passkey wrapper while recovering on an additional device", async () => {
  const { recoverWithPasskey } = await import("../src/sync/crypto.js");
  const { code, key, envelope } = await createVaultKey();
  const prf = crypto.getRandomValues(new Uint8Array(32));
  let wrapped;
  const deviceKey = await recoverVaultKey(
    code,
    envelope,
    (value) => {
      wrapped = value;
    },
    prf,
  );
  expect(deviceKey.extractable).toBe(false);
  const reopened = await recoverWithPasskey(prf, wrapped);
  expect(
    await decryptRecord(
      reopened,
      "2",
      "book",
      await encryptRecord(key, "2", "book", "ענן"),
    ),
  ).toBe("ענן");
});

it("keeps both new chapters visible after concurrent book reorders", async () => {
  const { mergeBook } = await import("../src/sync/merge.js");
  const a = { title: "א", order: ["one", "two"] },
    b = { title: "ב", order: ["three", "one"] };
  expect(mergeBook(a, b, 1, 2)).toEqual({
    title: "ב",
    order: ["three", "one", "two"],
  });
  expect(mergeBook(a, b, 2, 1)).toEqual({
    title: "א",
    order: ["one", "two", "three"],
  });
});
