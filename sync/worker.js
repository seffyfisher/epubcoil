import { DurableObject } from "cloudflare:workers";
import {
  generateRegistrationOptions,
  generateAuthenticationOptions,
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { emailRoute, initializeEmail } from "./email.js";
import { verifyGoogle } from "./google.js";
import { json, limited, requireThat } from "./common.js";
export { UserVault } from "./vault.js";
const day = 86400000;
function allowed(origin, env) {
  return (
    origin === "https://epub.co.il" ||
    (env.DEV === "1" && /^http:\/\/localhost(:\d+)?$/.test(origin))
  );
}
async function body(req) {
  const reader = req.body?.getReader(),
    chunks = [];
  let size = 0;
  if (reader)
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      requireThat(size <= 4000000, 413);
      chunks.push(value);
    }
  return new Blob(chunks);
}
export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin"),
      path = new URL(req.url).pathname;
    if (origin && !allowed(origin, env)) return json({}, 403);
    const headers = {
      "Access-Control-Allow-Origin": origin || "https://epub.co.il",
      "Access-Control-Allow-Headers": "Authorization,Content-Type",
      "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
      Vary: "Origin",
      "Cache-Control": "no-store",
    };
    if (req.method === "OPTIONS") return new Response(null, { headers });
    let result;
    try {
      if (path === "/health") result = json({ ok: true });
      else if (path === "/v1/auth/methods" && req.method === "GET")
        result = json({
          passkey: true,
          google: !!env.GOOGLE_CLIENT_ID,
          email: env.EMAIL_ENABLED === "1",
        });
      else if (path === "/v1/config")
        result = json({ googleClientId: env.GOOGLE_CLIENT_ID || "" });
      else {
        const data = ["POST", "PUT"].includes(req.method)
          ? await body(req)
          : undefined;
        const request = new Request(req.url, {
          method: req.method,
          headers: req.headers,
          body: data,
        });
        result = await env.DIRECTORY.getByName("directory").fetch(request);
      }
    } catch (e) {
      result = e instanceof Response ? e : json({}, 500);
    }
    if (result.status === 101) return result;
    const response = new Response(result.body, result);
    for (const [k, v] of Object.entries(headers)) response.headers.set(k, v);
    return response;
  },
};
const hash = async (token) =>
  Buffer.from(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)),
  ).toString("hex");
export class Directory extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    initializeEmail(this.sql);
    this.sql
      .exec(`CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,google TEXT UNIQUE);
    CREATE TABLE IF NOT EXISTS credentials(id TEXT PRIMARY KEY,user TEXT,key BLOB,counter INTEGER,created INTEGER);
    CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,user TEXT,expires INTEGER);
    CREATE TABLE IF NOT EXISTS challenges(id TEXT PRIMARY KEY,user TEXT,session TEXT,action TEXT,origin TEXT,expires INTEGER);`);
  }
  async session(user, extras = {}) {
    const token = Buffer.from(
      crypto.getRandomValues(new Uint8Array(32)),
    ).toString("base64url");
    this.sql.exec(
      "INSERT INTO sessions VALUES(?,?,?)",
      await hash(token),
      user,
      Date.now() + 30 * day,
    );
    return json({ user, token, ...extras });
  }
  async fetch(req) {
    try {
      return await this.route(req);
    } catch (e) {
      return e instanceof Response ? e : json({ error: "request_failed" }, 400);
    }
  }
  async route(req) {
    const path = new URL(req.url).pathname,
      origin = req.headers.get("Origin") || "https://epub.co.il",
      rpID = new URL(origin).hostname;
    limited(
      this.ctx.storage,
      req.headers.get("CF-Connecting-IP") || "local",
      300,
    );
    const now = Date.now();
    this.sql.exec("DELETE FROM sessions WHERE expires<?", now);
    this.sql.exec("DELETE FROM challenges WHERE expires<?", now);
    const protocol =
      path === "/v1/ws" && req.headers.get("Sec-WebSocket-Protocol");
    const bearer =
      req.headers.get("Authorization") ||
      (protocol && "Bearer " + protocol.replace(/^bearer\./, ""));
    let user = null,
      session = null;
    if (bearer) {
      requireThat(/^Bearer [\w-]{43}$/.test(bearer), 401);
      session = await hash(bearer.slice(7));
      user = this.sql
        .exec(
          "UPDATE sessions SET expires=? WHERE hash=? RETURNING user",
          now + 30 * day,
          session,
        )
        .toArray()[0]?.user;
      requireThat(user, 401);
    }
    if (req.method === "POST" && path.startsWith("/v1/auth/")) {
      if (path.startsWith("/v1/auth/email/"))
        return emailRoute(this, path.slice(15), req, user);
      if (path.endsWith("/email"))
        return json({ note: "כניסה בדוא״ל עדיין אינה זמינה" }, 501);
      if (path.endsWith("/logout")) {
        requireThat(user, 401);
        this.sql.exec("DELETE FROM sessions WHERE hash=?", session);
        return json({ ok: true });
      }
      if (path.endsWith("/google")) {
        requireThat(this.env.GOOGLE_CLIENT_ID, 501);
        const subject = await verifyGoogle(
          (await req.json()).credential,
          this.env.GOOGLE_CLIENT_ID,
        );
        this.sql.exec(
          "INSERT OR IGNORE INTO users VALUES(?,?)",
          crypto.randomUUID(),
          subject,
        );
        return this.session(
          this.sql.exec("SELECT id FROM users WHERE google=?", subject).one()
            .id,
        );
      }
      const match = path.match(
        /^\/v1\/auth\/passkey\/(register|login)\/(options|verify)$/,
      );
      requireThat(match, 404);
      const [, action, step] = match,
        register = action === "register";
      if (step === "options") {
        const id = user || crypto.randomUUID();
        const options = register
          ? await generateRegistrationOptions({
              rpName: "דיו",
              rpID,
              userName: id,
              userID: new TextEncoder().encode(id),
              supportedAlgorithmIDs: [-7, -257],
              attestationType: "none",
              authenticatorSelection: {
                residentKey: "required",
                userVerification: "required",
              },
            })
          : await generateAuthenticationOptions({
              rpID,
              userVerification: "required",
            });
        this.sql.exec(
          "INSERT INTO challenges VALUES(?,?,?,?,?,?)",
          options.challenge,
          id,
          session,
          action,
          origin,
          now + 300000,
        );
        return json(options);
      }
      const { challenge, response } = await req.json();
      const entry = this.sql
        .exec("DELETE FROM challenges WHERE id=? RETURNING *", challenge)
        .toArray()[0];
      requireThat(
        entry &&
          entry.session === session &&
          entry.origin === origin &&
          entry.action === action,
        401,
      );
      const expected = {
        response,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: true,
      };
      if (register) {
        const { verified, registrationInfo } = await verifyRegistrationResponse(
          { ...expected, supportedAlgorithmIDs: [-7, -257] },
        );
        requireThat(verified && registrationInfo.fmt === "none", 401);
        const cred = registrationInfo.credential;
        this.ctx.storage.transactionSync(() => {
          if (!user)
            this.sql.exec("INSERT INTO users VALUES(?,NULL)", entry.user);
          this.sql.exec(
            "INSERT INTO credentials VALUES(?,?,?,?,?)",
            cred.id,
            entry.user,
            cred.publicKey,
            cred.counter,
            now,
          );
        });
        return this.session(entry.user);
      }
      const cred = this.sql
        .exec("SELECT * FROM credentials WHERE id=?", response.id)
        .toArray()[0];
      requireThat(cred, 401);
      const { verified, authenticationInfo } =
        await verifyAuthenticationResponse({
          ...expected,
          credential: {
            id: cred.id,
            publicKey: new Uint8Array(cred.key),
            counter: cred.counter,
          },
        });
      requireThat(verified, 401);
      this.sql.exec(
        "UPDATE credentials SET counter=MAX(counter,?) WHERE id=?",
        authenticationInfo.newCounter,
        cred.id,
      );
      return this.session(cred.user);
    }
    requireThat(user, 401);
    if (path === "/v1/me" && req.method === "GET")
      return json({
        user,
        google: !!this.sql
          .exec("SELECT google FROM users WHERE id=?", user)
          .one().google,
        email: this.sql
          .exec("SELECT email FROM addresses WHERE user=?", user)
          .toArray()[0]?.email,
      });
    if (path === "/v1/devices" && req.method === "GET")
      return json(
        this.sql
          .exec("SELECT id,created FROM credentials WHERE user=?", user)
          .toArray(),
      );
    const method =
      {
        "/v1/account": ["DELETE"],
        "/v1/push": ["POST"],
        "/v1/pull": ["GET"],
        "/v1/ws": ["GET"],
        "/v1/keys": ["GET", "PUT"],
      }[path] ?? (path.startsWith("/v1/history/") ? ["GET"] : []);
    requireThat(method.includes(req.method), 404);
    const result = await this.env.VAULT.getByName(user).fetch(req);
    if (path === "/v1/account" && result.ok)
      this.ctx.storage.transactionSync(() => {
        for (const table of [
          "sessions",
          "credentials",
          "challenges",
          "addresses",
          "email_requests",
        ])
          this.sql.exec("DELETE FROM " + table + " WHERE user=?", user);
        this.sql.exec("DELETE FROM users WHERE id=?", user);
      });
    return result;
  }
}
