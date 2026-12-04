import { DurableObject } from "cloudflare:workers";
import { json, limited, requireThat } from "./common.js";
const day = 86400000;
export class UserVault extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql
      .exec(`CREATE TABLE IF NOT EXISTS records(rev INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT, kind TEXT, data TEXT, current INTEGER, expires INTEGER);
    CREATE UNIQUE INDEX IF NOT EXISTS head ON records(kind,id) WHERE current=1;
    CREATE INDEX IF NOT EXISTS versions ON records(kind,id,rev);`);
  }
  async alarm() {
    this.sql.exec(
      "DELETE FROM records WHERE (kind,id) IN (SELECT kind,id FROM records WHERE current=1 AND expires>0 AND expires<=?)",
      Date.now(),
    );
    const next = this.sql
      .exec(
        "SELECT MIN(expires) AS time FROM records WHERE current=1 AND expires>0",
      )
      .one().time;
    if (next) await this.ctx.storage.setAlarm(next);
  }
  async fetch(req) {
    try {
      return await this.route(req);
    } catch (e) {
      if (e instanceof Response) return e;
      throw e;
    }
  }
  async route(req) {
    limited(this.ctx.storage, "account", 180);
    const url = new URL(req.url),
      path = url.pathname;
    if (path === "/v1/account" && req.method === "DELETE") {
      for (const ws of this.ctx.getWebSockets()) ws.close(1000);
      await this.ctx.storage.deleteAll();
      return json({ ok: true });
    }
    if (path === "/v1/keys") {
      if (req.method === "PUT") {
        const env = await req.json();
        if (env.prfWrapped) {
          requireThat(
            typeof env.credentialId === "string" &&
              /^[A-Za-z0-9_-]{1,2048}$/.test(env.credentialId) &&
              /^[A-Za-z0-9+/]{54}==$/.test(env.prfWrapped),
          );
          const envelope = await this.ctx.storage.get("keys");
          requireThat(envelope, 404);
          const wraps = envelope.prfKeys || {};
          requireThat(
            Object.keys(wraps).length < 64 &&
              !Object.hasOwn(wraps, env.credentialId),
            409,
          );
          envelope.prfKeys = { ...wraps, [env.credentialId]: env.prfWrapped };
          await this.ctx.storage.put("keys", envelope);
          return json({ ok: true });
        }
        requireThat(JSON.stringify(env).length < 16000, 413);
        requireThat(
          typeof env.wrapped === "string" &&
            env.wrapped.length === 56 &&
            typeof env.salt === "string" &&
            env.salt.length === 24,
        );
        if (await this.ctx.storage.get("keys"))
          return json({ error: "exists" }, 409);
        await this.ctx.storage.put("keys", env);
      }
      return json((await this.ctx.storage.get("keys")) ?? null);
    }
    if (path === "/v1/ws") {
      requireThat(req.headers.get("Upgrade") === "websocket", 426);
      const [client, server] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server);
      return new Response(null, {
        status: 101,
        webSocket: client,
        headers: {
          "Sec-WebSocket-Protocol": req.headers.get("Sec-WebSocket-Protocol"),
        },
      });
    }
    if (path === "/v1/push" && req.method === "POST") {
      const { records } = await req.json();
      requireThat(Array.isArray(records) && records.length <= 100);
      const results = this.ctx.storage.transactionSync(() =>
        records.map((r) => this.push(r)),
      );
      if (
        records.some((r) => r.deleted) &&
        !(await this.ctx.storage.getAlarm())
      )
        await this.ctx.storage.setAlarm(Date.now() + 30 * day);
      for (const ws of this.ctx.getWebSockets()) {
        try {
          ws.send("pull");
        } catch {}
      }
      return json({ results });
    }
    const unpack = (row) => ({ ...JSON.parse(row.data), rev: row.rev });
    if (path === "/v1/pull") {
      const since = Number(url.searchParams.get("since") || 0);
      requireThat(Number.isSafeInteger(since) && since >= 0);
      const rows = this.sql
        .exec(
          "SELECT rev,data FROM records WHERE current=1 AND rev>? ORDER BY rev LIMIT 3",
          since,
        )
        .toArray();
      return json({
        records: rows.map(unpack),
        cursor: rows.at(-1)?.rev ?? since,
        more: rows.length === 3,
      });
    }
    if (path.startsWith("/v1/history/")) {
      const id = decodeURIComponent(path.slice(12));
      const rows = this.sql.exec(
        "SELECT rev,data FROM records WHERE id=? AND kind='chapter' ORDER BY rev DESC LIMIT 20",
        id,
      );
      return json({ records: Array.from(rows, unpack) });
    }
    return json({}, 404);
  }
  push(r) {
    requireThat(r && ["book", "chapter", "asset", "version"].includes(r.kind));
    for (const k of ["id", "bookId", "deviceId"])
      requireThat(
        typeof r[k] === "string" && r[k].length > 0 && r[k].length <= 128,
      );
    requireThat(
      Number.isSafeInteger(r.updatedAt) &&
        Number.isSafeInteger(r.baseRev) &&
        typeof r.deleted === "boolean",
    );
    requireThat(typeof r.ciphertext === "string" && typeof r.iv === "string");
    const data = JSON.stringify(r);
    requireThat(new TextEncoder().encode(data).length <= 1500000, 413);
    const head = this.sql
      .exec(
        "SELECT rev,data FROM records WHERE id=? AND kind=? AND current=1",
        r.id,
        r.kind,
      )
      .toArray()[0];
    if ((head?.rev ?? 0) !== r.baseRev)
      return {
        status: "conflict",
        current: head ? { ...JSON.parse(head.data), rev: head.rev } : null,
      };
    this.sql.exec(
      "UPDATE records SET current=0 WHERE id=? AND kind=? AND current=1",
      r.id,
      r.kind,
    );
    const { rev } = this.sql
      .exec(
        "INSERT INTO records(id,kind,data,current,expires) VALUES(?,?,?,1,?) RETURNING rev",
        r.id,
        r.kind,
        data,
        r.deleted ? Date.now() + 30 * day : 0,
      )
      .one();
    this.sql.exec(
      "DELETE FROM records WHERE kind=? AND id=? AND rev NOT IN (SELECT rev FROM records WHERE kind=? AND id=? ORDER BY rev DESC LIMIT ?)",
      r.kind,
      r.id,
      r.kind,
      r.id,
      r.kind === "chapter" ? 20 : 1,
    );

    requireThat(
      this.sql.databaseSize <=
        (this.env.DEV === "1" && this.env.TEST_QUOTA
          ? Number(this.env.TEST_QUOTA)
          : 200000000),
      507,
    );
    return { status: "ok", rev };
  }
}
