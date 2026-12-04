import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { emailRoute, initializeEmail } from "./email.js";

function fixture() {
  const db = new DatabaseSync(":memory:");
  const sql = {
    exec(query, ...args) {
      if (!args.length && query.includes(";")) {
        db.exec(query);
        return;
      }
      const rows = db.prepare(query).all(...args);
      return { toArray: () => rows };
    },
  };
  initializeEmail(sql);
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY)");
  let message;
  const directory = {
    sql,
    ctx: { storage: { transactionSync: (fn) => fn() } },
    env: {
      EMAIL_ENABLED: "1",
      EMAIL: {
        send: (m) => {
          message = m;
        },
      },
    },
    session: (user, extra) => Response.json({ user, ...extra }),
  };
  async function call(action, body, ip = "local", user = null) {
    try {
      return await emailRoute(
        directory,
        action,
        new Request("http://local", {
          method: "POST",
          headers: { "CF-Connecting-IP": ip },
          body: JSON.stringify(body),
        }),
        user,
      );
    } catch (e) {
      if (e instanceof Response) return e;
      throw e;
    }
  }
  return {
    call,
    directory,
    token: () => message.text.match(/signin=([\w-]+)/)[1],
    code: () => message.text.match(/קוד כניסה: (\d+)/)[1],
  };
}
const email = "reader@example.test";
test("normalized email, identical start responses and single-use credentials", async () => {
  const f = fixture(),
    first = await f.call("start", { email: " Reader@Example.Test " });
  assert.equal(first.status, 202);
  const results = await Promise.all([
    f.call("verify", { token: f.token() }),
    f.call("verify", { email, code: f.code() }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 401]);
  const again = await f.call("start", { email });
  assert.equal(again.status, 202);
  assert.deepEqual(await again.json(), await first.json());
  assert.equal(
    (await (await f.call("verify", { email, code: f.code() })).json()).created,
    false,
  );
});
test("expiry boundary, five code attempts and disabled service", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 100000000 });
  const f = fixture();
  await f.call("start", { email });
  t.mock.timers.tick(900000);
  assert.equal((await f.call("verify", { token: f.token() })).status, 401);
  await f.call("start", { email });
  const wrong = f.code() === "000000" ? "111111" : "000000";
  for (let i = 0; i < 5; i++)
    assert.equal((await f.call("verify", { email, code: wrong })).status, 401);
  assert.equal((await f.call("verify", { email, code: f.code() })).status, 401);
  f.directory.env.EMAIL_ENABLED = "0";
  for (const action of ["start", "verify", "link"])
    assert.equal((await f.call(action, { email })).status, 503);
});
test("sliding per-address and IP quotas return retry times", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 100000000 });
  const f = fixture();
  for (let i = 0; i < 10; i++) {
    assert.equal((await f.call("start", { email })).status, 202);
    if (i % 3 === 2) {
      const res = await f.call("start", { email });
      assert.equal(res.status, 429);
      assert.equal(res.headers.get("Retry-After"), "900");
      t.mock.timers.tick(900000);
    }
  }
  assert.equal((await f.call("start", { email })).status, 429);
  t.mock.timers.tick(86400000);
  for (let i = 0; i < 10; i++)
    assert.equal((await f.call("start", { email: i + email })).status, 202);
  assert.equal((await f.call("start", { email: "next" + email })).status, 429);
});
test("linking requires the initiating account and preserves existing ownership", async () => {
  const f = fixture();
  assert.equal((await f.call("link", { email })).status, 401);
  await f.call("link", { email }, "local", "first");
  assert.equal((await f.call("verify", { token: f.token() })).status, 401);
  assert.equal(
    (
      await (
        await f.call("verify", { token: f.token() }, "local", "first")
      ).json()
    ).user,
    "first",
  );
  await f.call("link", { email }, "local", "second");
  assert.equal(
    (await f.call("verify", { token: f.token() }, "local", "second")).status,
    409,
  );
});
