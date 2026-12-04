import { createInterface } from "node:readline/promises";
const email = process.argv[2];
if (!email)
  throw Error("Usage: node magiclink-live.mjs <dedicated-test-email>");
async function call(path, method, body, token) {
  const res = await fetch("https://sync.epub.co.il/v1/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw Error(path + " returned " + res.status);
  return res.json();
}
await call("auth/email/start", "POST", { email });
const input = createInterface({ input: process.stdin, output: process.stdout });
let link;
try {
  link = new URL(await input.question("Paste the link from the test inbox: "));
} finally {
  input.close();
}
if (link.origin !== "https://epub.co.il" || link.pathname !== "/writer/")
  throw Error("Unexpected link");
const session = await call("auth/email/verify", "POST", {
  token: new URLSearchParams(link.hash.slice(1)).get("signin"),
});
if (!session.created) {
  await call("auth/logout", "POST", {}, session.token);
  throw Error("Existing account preserved. Use a fresh test address.");
}
try {
  const me = await call("me", "GET", undefined, session.token);
  if (me.user !== session.user || me.email !== email.trim().toLowerCase())
    throw Error("Identity mismatch");
} finally {
  await call("account", "DELETE", undefined, session.token);
}
console.log("Production sign-in verified and test account deleted.");
