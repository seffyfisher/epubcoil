export const endpoint =
  import.meta.env.VITE_SYNC_URL || "https://sync.epub.co.il";
export async function api(path, { token, method = "GET", body } = {}) {
  const headers = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (body) headers["Content-Type"] = "application/json";
  const res = await fetch(endpoint + "/v1/" + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const message =
      {
        401: "הכניסה פגה. אפשר להיכנס שוב עם מפתח הגישה.",
        429: "הגיבוי יתחדש לאחר הפוגה קצרה.",
        507: "מכסת הגיבוי בענן מלאה. העותק נשמר במכשיר.",
      }[res.status] || "בקשת הסנכרון נכשלה (" + res.status + ")";
    throw Object.assign(new Error(message), { status: res.status });
  }
  return res.json();
}
export async function passkey(register, token) {
  const route = "auth/passkey/" + (register ? "register" : "login");
  const options = await api(route + "/options", { method: "POST", token });
  const publicKey = register
    ? PublicKeyCredential.parseCreationOptionsFromJSON(options)
    : PublicKeyCredential.parseRequestOptionsFromJSON(options);
  publicKey.extensions = {
    prf: {
      eval: {
        first: await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode("epubcoil.writer.prf.v1"),
        ),
      },
    },
  };
  const cred = await navigator.credentials[register ? "create" : "get"]({
    publicKey,
  });
  const response = cred.toJSON();
  delete response.clientExtensionResults.prf;
  const session = await api(route + "/verify", {
    method: "POST",
    token,
    body: { challenge: options.challenge, response },
  });
  return {
    ...session,
    prf: cred.getClientExtensionResults().prf?.results?.first,
    credentialId: cred.id,
  };
}

export function requestEmailLink(email) {
  return api("auth/email", { method: "POST", body: { email } });
}
