const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const utf8 = new TextEncoder();
const random = (length) => crypto.getRandomValues(new Uint8Array(length));
function encode(bytes) {
  const view = new Uint8Array(bytes);
  let binary = "";
  for (let i = 0; i < view.length; i += 8192)
    binary += String.fromCharCode(...view.subarray(i, i + 8192));
  return btoa(binary);
}
const decode = (value) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
const usage = ["encrypt", "decrypt"];

async function wrappingKey(code, salt) {
  const clean = code.toUpperCase().replace(/[-\s]/g, "");
  if (clean.length !== 24 || [...clean].some((c) => !alphabet.includes(c)))
    throw new Error("קוד השחזור אינו תקין");
  const material = await crypto.subtle.importKey(
    "raw",
    utf8.encode(clean),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt },
    material,
    { name: "AES-KW", length: 256 },
    false,
    ["wrapKey", "unwrapKey"],
  );
}

export async function createVaultKey(prf, credentialId) {
  const code = Array.from(random(24), (byte) => alphabet[byte & 31])
    .join("")
    .match(/.{4}/g)
    .join("-");
  const salt = random(16);
  const wrapper = await wrappingKey(code, salt);
  const temporary = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    usage,
  );
  const wrapped = await crypto.subtle.wrapKey(
    "raw",
    temporary,
    wrapper,
    "AES-KW",
  );
  const key = await crypto.subtle.unwrapKey(
    "raw",
    wrapped,
    wrapper,
    "AES-KW",
    "AES-GCM",
    false,
    usage,
  );
  const prfKeys = prf
    ? {
        [credentialId]: encode(
          await crypto.subtle.wrapKey(
            "raw",
            temporary,
            await prfKey(prf),
            "AES-KW",
          ),
        ),
      }
    : {};
  return {
    code,
    key,
    envelope: { wrapped: encode(wrapped), salt: encode(salt), prfKeys },
  };
}

export async function recoverVaultKey(code, envelope, savePasskeyWrap, prf) {
  const wrapper = await wrappingKey(code, decode(envelope.salt));
  if (prf && savePasskeyWrap) {
    const transient = await crypto.subtle.unwrapKey(
      "raw",
      decode(envelope.wrapped),
      wrapper,
      "AES-KW",
      "AES-GCM",
      true,
      usage,
    );
    const wrapped = await crypto.subtle.wrapKey(
      "raw",
      transient,
      await prfKey(prf),
      "AES-KW",
    );
    await savePasskeyWrap(encode(wrapped));
  }
  return crypto.subtle.unwrapKey(
    "raw",
    decode(envelope.wrapped),
    wrapper,
    "AES-KW",
    "AES-GCM",
    false,
    usage,
  );
}

function algorithm(id, kind, iv) {
  return {
    name: "AES-GCM",
    iv,
    additionalData: utf8.encode(JSON.stringify([id, kind])),
  };
}

export async function encryptRecord(key, id, kind, value) {
  const iv = random(12);
  const sealed = await crypto.subtle.encrypt(
    algorithm(id, kind, iv),
    key,
    utf8.encode(JSON.stringify(value)),
  );
  return { iv: encode(iv), ciphertext: encode(sealed) };
}

export async function decryptRecord(key, id, kind, { iv, ciphertext }) {
  const plain = await crypto.subtle.decrypt(
    algorithm(id, kind, decode(iv)),
    key,
    decode(ciphertext),
  );
  return JSON.parse(new TextDecoder().decode(plain));
}

async function prfKey(bytes) {
  return crypto.subtle.importKey("raw", bytes, "AES-KW", false, [
    "wrapKey",
    "unwrapKey",
  ]);
}
export async function recoverWithPasskey(prf, wrapped) {
  return crypto.subtle.unwrapKey(
    "raw",
    decode(wrapped),
    await prfKey(prf),
    "AES-KW",
    "AES-GCM",
    false,
    usage,
  );
}
