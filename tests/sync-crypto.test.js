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
