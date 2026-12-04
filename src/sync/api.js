const endpoint = import.meta.env.VITE_SYNC_URL || "https://sync.epub.co.il";
export async function api(path, { token, method = "GET", body } = {}) {
  const headers = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (body) headers["Content-Type"] = "application/json";
  const res = await fetch(endpoint + "/v1/" + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error("בקשת הסנכרון נכשלה (" + res.status + ")");
  return res.json();
}
export async function passkey(register, token) {
  const route = "auth/passkey/" + (register ? "register" : "login");
  const options = await api(route + "/options", { method: "POST", token });
  const publicKey = register
    ? PublicKeyCredential.parseCreationOptionsFromJSON(options)
    : PublicKeyCredential.parseRequestOptionsFromJSON(options);
  const cred = await navigator.credentials[register ? "create" : "get"]({
    publicKey,
  });
  return api(route + "/verify", {
    method: "POST",
    token,
    body: { challenge: options.challenge, response: cred.toJSON() },
  });
}
