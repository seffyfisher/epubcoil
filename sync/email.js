import {
  randomBytes,
  randomInt,
  createHash,
  timingSafeEqual,
} from "node:crypto";
import { json, requireThat } from "./common.js";

const ttl = 15 * 60_000,
  day = 86400_000;
const digest = (value) => createHash("sha256").update(value).digest("hex");
const same = (left, right) =>
  timingSafeEqual(Buffer.from(left, "hex"), Buffer.from(right, "hex"));
function address(value) {
  requireThat(typeof value === "string");
  const email = value.trim().toLowerCase();
  requireThat(
    email.length <= 254 && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email),
  );
  return email;
}

export function initializeEmail(sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS addresses(email TEXT PRIMARY KEY,user TEXT UNIQUE);
    CREATE TABLE IF NOT EXISTS email_requests(hash TEXT PRIMARY KEY,email TEXT,created INTEGER,expires INTEGER,used INTEGER,code TEXT,attempts INTEGER,user TEXT);
    CREATE INDEX IF NOT EXISTS email_lookup ON email_requests(email,created);
    CREATE TABLE IF NOT EXISTS email_limits(email TEXT,ip TEXT,time INTEGER);
    CREATE INDEX IF NOT EXISTS limit_email ON email_limits(email,time);
    CREATE INDEX IF NOT EXISTS limit_ip ON email_limits(ip,time);`);
}
function message(email, token, code) {
  const url = "https://epub.co.il/writer/#signin=" + token;
  const notice = "הקישור תקף ל־15 דקות ולשימוש אחד";
  const footer = "אם לא ביקשת, אפשר להתעלם";
  return {
    from: { email: "noreply@epub.co.il", name: "דיו · epub.co.il" },
    to: email,
    subject: "קישור כניסה לדיו",
    text: `כניסה לדיו\n${url}\nקוד כניסה: ${code}\n${notice}\n${footer}`,
    html: `<html lang="he" dir="rtl"><body style="background:#f6f3eb;color:#21352a;font-family:Arial,sans-serif"><table role="presentation" dir="rtl" width="100%" cellpadding="24"><tr><td><h1>כניסה לדיו</h1><p>כדי להיכנס למרחב הכתיבה שלך, אפשר לפתוח את הקישור.</p><a style="display:inline-block;background:#244934;color:white;padding:14px 24px;border-radius:6px" href="${url}">כניסה לדיו</a><p>לכניסה ממכשיר אחר, הקלידו את הקוד</p><span dir="ltr" style="display:inline-block;font-size:30px;letter-spacing:5px">${code}</span><p>${notice}</p><small>${footer}</small></td></tr></table></body></html>`,
  };
}
export async function emailRoute(directory, action, req, user) {
  const { sql, env } = directory;
  if (env.EMAIL_ENABLED !== "1") return json({ error: "email-disabled" }, 503);
  const input = await req.json(),
    now = Date.now();
  sql.exec("DELETE FROM email_requests WHERE expires<=?", now);
  if (action === "start" || action === "link") {
    if (action === "link") requireThat(user, 401);
    const email = address(input.email),
      ip = req.headers.get("CF-Connecting-IP") || "local";
    sql.exec("DELETE FROM email_limits WHERE time<=?", now - day);
    let retry = 0;
    for (const [field, key, window, max] of [
      ["email", email, ttl, 3],
      ["email", email, day, 10],
      ["ip", ip, ttl, 10],
    ]) {
      const row = sql
        .exec(
          `SELECT time FROM email_limits WHERE ${field}=? AND time>? ORDER BY time DESC LIMIT 1 OFFSET ?`,
          key,
          now - window,
          max - 1,
        )
        .toArray()[0];
      if (row) retry = Math.max(retry, row.time + window - now);
    }
    if (retry)
      return Response.json(
        { error: "rate-limited" },
        {
          status: 429,
          headers: { "Retry-After": String(Math.ceil(retry / 1000)) },
        },
      );
    sql.exec("INSERT INTO email_limits VALUES(?,?,?)", email, ip, now);
    const token = randomBytes(32).toString("base64url"),
      hash = digest(token),
      code = String(randomInt(1000000)).padStart(6, "0");
    sql.exec(
      "INSERT INTO email_requests VALUES(?,?,?,?,0,?,0,?)",
      hash,
      email,
      now,
      now + ttl,
      digest(hash + code),
      action === "link" ? user : null,
    );
    try {
      await env.EMAIL.send(message(email, token, code));
    } catch (e) {
      sql.exec("DELETE FROM email_requests WHERE hash=?", hash);
      console.error(
        "Email delivery",
        /^E_[A-Z_]+$/.test(e.code) ? e.code : "failed",
      );
      return json({ error: "delivery-failed" }, 502);
    }
    return json({ ok: true }, 202);
  }
  requireThat(action === "verify", 404);
  let row;
  if (typeof input.token === "string") {
    requireThat(/^[\w-]{43}$/.test(input.token), 401);
    const hash = digest(input.token);
    row = sql
      .exec("SELECT * FROM email_requests WHERE hash=?", hash)
      .toArray()[0];
    requireThat(row && same(row.hash, hash), 401);
  } else {
    requireThat(
      typeof input.code === "string" && /^\d{6}$/.test(input.code),
      401,
    );
    row = sql
      .exec(
        "SELECT * FROM email_requests WHERE email=? ORDER BY created DESC,rowid DESC LIMIT 1",
        address(input.email),
      )
      .toArray()[0];
    requireThat(row && !row.used && row.attempts < 5, 401);
    sql.exec(
      "UPDATE email_requests SET attempts=attempts+1 WHERE hash=?",
      row.hash,
    );
    requireThat(same(row.code, digest(row.hash + input.code)), 401);
  }
  requireThat(!row.used && (!row.user || row.user === user), 401);
  const owner = directory.ctx.storage.transactionSync(() => {
    sql.exec("UPDATE email_requests SET used=1 WHERE hash=?", row.hash);
    const existing = sql
      .exec("SELECT user FROM addresses WHERE email=?", row.email)
      .toArray()[0]?.user;
    if (row.user && existing && existing !== row.user) return null;
    const id = existing || row.user || crypto.randomUUID();
    if (!existing) {
      if (!row.user) sql.exec("INSERT INTO users(id) VALUES(?)", id);
      sql.exec(
        "INSERT INTO addresses VALUES(?,?) ON CONFLICT(user) DO UPDATE SET email=excluded.email",
        row.email,
        id,
      );
    }
    return { id, created: !existing && !row.user };
  });
  requireThat(owner, 409);
  return directory.session(owner.id, { created: owner.created });
}
