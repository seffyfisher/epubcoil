import { createRemoteJWKSet, jwtVerify } from "jose";
const keys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);
export async function verifyGoogle(token, audience, keyset = keys) {
  const { payload } = await jwtVerify(token, keyset, {
    algorithms: ["RS256"],
    audience,
    issuer: ["accounts.google.com", "https://accounts.google.com"],
    requiredClaims: ["sub", "exp"],
  });
  return payload.sub;
}
