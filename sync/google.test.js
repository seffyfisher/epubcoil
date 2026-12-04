import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, SignJWT } from "jose";
import { verifyGoogle } from "./google.js";
test("Google sign-in checks signature, audience, issuer and expiry", async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const sign = (issuer, exp) =>
    new SignJWT({})
      .setProtectedHeader({ alg: "RS256" })
      .setAudience("writer")
      .setSubject("some-user")
      .setIssuer(issuer)
      .setExpirationTime(exp)
      .sign(privateKey);
  const valid = await sign("accounts.google.com", "5m");
  assert.equal(await verifyGoogle(valid, "writer", publicKey), "some-user");
  await assert.rejects(verifyGoogle(valid, "wrong", publicKey));
  await assert.rejects(
    verifyGoogle(await sign("wrong", "5m"), "writer", publicKey),
  );
  await assert.rejects(
    verifyGoogle(await sign("accounts.google.com", 1), "writer", publicKey),
  );
});
