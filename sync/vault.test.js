import { test } from "node:test";
import assert from "node:assert/strict";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { build } from "esbuild";
test("enforces the vault quota atomically and bounds revision retention", async () => {
  const bundle = await build({
    entryPoints: ["vault.js"],
    bundle: true,
    format: "esm",
    platform: "browser",
    external: ["cloudflare:workers"],
    write: false,
  });
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      workers: [
        {
          modules: true,
          script:
            bundle.outputFiles[0].text +
            '\nexport default {fetch(req,env){return env.VAULT.getByName("test").fetch(req)}}',
          compatibilityDate: "2026-11-01",
          durableObjects: {
            VAULT: { className: "UserVault", useSQLite: true },
          },
          bindings: { DEV: "1", TEST_QUOTA: 180000 },
        },
      ],
    }),
  );
  try {
    const keys = (body) =>
      mf.dispatchFetch("http://local/v1/keys", {
        method: "PUT",
        body: JSON.stringify(body),
      });
    const envelope = {
      wrapped: "a".repeat(54) + "==",
      salt: "a".repeat(22) + "==",
    };
    assert.equal((await keys(envelope)).status, 200);
    const extra = { credentialId: "second", prfWrapped: envelope.wrapped };
    assert.equal((await keys(extra)).status, 200);
    assert.equal((await keys(extra)).status, 409);
    const saved = await (await mf.dispatchFetch("http://local/v1/keys")).json();
    assert.equal(saved.prfKeys.second, extra.prfWrapped);
    assert.equal(saved.wrapped, envelope.wrapped);
    const push = (records) =>
      mf.dispatchFetch("http://local/v1/push", {
        method: "POST",
        body: JSON.stringify({ records }),
      });
    const rec = {
      kind: "chapter",
      id: "chapter",
      bookId: "book",
      deviceId: "device",
      baseRev: 0,
      updatedAt: 1,
      deleted: false,
      ciphertext: "x",
      iv: "nonce",
    };
    for (let i = 0; i < 24; i++) {
      const res = await push([rec]);
      assert.equal(res.status, 200);
      rec.baseRev = (await res.json()).results[0].rev;
    }
    const hist = await (
      await mf.dispatchFetch("http://local/v1/history/chapter")
    ).json();
    assert.equal(hist.records.length, 20);
    const resp = await push([
      { ...rec, id: "new", baseRev: 0 },
      { ...rec, id: "large", baseRev: 0, ciphertext: "a".repeat(220000) },
    ]);
    assert.equal(resp.status, 507);
    const pulled = await (
      await mf.dispatchFetch("http://local/v1/pull")
    ).json();
    assert.equal(pulled.records.length, 1);
    assert.equal(
      (await push([{ ...rec, ciphertext: "x".repeat(1500001) }])).status,
      413,
    );
  } finally {
    await mf.dispose();
  }
});
