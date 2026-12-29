/**
 * HMAC-SHA256 request signing, used in both directions between Convex and n8n.
 *
 *   Convex -> n8n:  HMAC(secret, `${timestamp}.${body}`)
 *   n8n -> Convex:  HMAC(secret, `${timestamp}.${method}.${path}.${body}`)
 *
 * The timestamp limits how long a captured request can be replayed. Inbound
 * requests also sign the method and path, because Convex exposes several
 * endpoints and a signature for one must not be valid for another.
 */

export const TIMESTAMP_HEADER = "x-lendloop-timestamp";
export const SIGNATURE_HEADER = "x-lendloop-signature";
export const MAX_CLOCK_SKEW_SECONDS = 5 * 60;

const encoder = new TextEncoder();

async function importKey(secret: string, usage: "sign" | "verify") {
  // An empty key is a valid HMAC key, so a blank secret would "work" silently.
  if (secret.length < 32) {
    throw new Error("Signing secrets must be at least 32 characters long.");
  }
  return await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage],
  );
}

export async function sign(secret: string, message: string): Promise<string> {
  const key = await importKey(secret, "sign");
  const digest = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/** `crypto.subtle.verify` compares in constant time. */
async function verify(secret: string, message: string, signature: string) {
  if (!/^[0-9a-f]{64}$/.test(signature)) return false;
  const bytes = Uint8Array.from(signature.match(/../g)!, (hex) =>
    parseInt(hex, 16),
  );
  const key = await importKey(secret, "verify");
  return await crypto.subtle.verify(
    "HMAC",
    key,
    bytes,
    encoder.encode(message),
  );
}

export async function isAuthenticRequest(
  secret: string,
  request: Request,
  body: string,
  now: number,
): Promise<boolean> {
  const timestamp = request.headers.get(TIMESTAMP_HEADER) ?? "";
  const signature = request.headers.get(SIGNATURE_HEADER) ?? "";
  if (!/^\d{10}$/.test(timestamp)) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > MAX_CLOCK_SKEW_SECONDS) {
    return false;
  }
  const path = new URL(request.url).pathname;
  return await verify(
    secret,
    `${timestamp}.${request.method}.${path}.${body}`,
    signature,
  );
}
