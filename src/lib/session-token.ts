import type { UserRole } from "./types";

export const SESSION_COOKIE_NAME = "scrolio_session";

export interface SessionPayload {
  sub: string;
  email: string;
  username: string;
  role: UserRole;
  jti: string;
  exp: number;
}

const DEFAULT_DEV_SECRET = "scrolio-dev-secret-change-in-production-32chars";

function getSecret(): string {
  return process.env.SESSION_SECRET || DEFAULT_DEV_SECRET;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signSessionToken(
  payload: Omit<SessionPayload, "exp" | "jti"> & { jti?: string },
  ttlSeconds = 60 * 60 * 24 * 7
): Promise<string> {
  const fullPayload: SessionPayload = {
    ...payload,
    jti: payload.jti || crypto.randomUUID(),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoder = new TextEncoder();
  const body = toBase64Url(encoder.encode(JSON.stringify(fullPayload)));
  const key = await importHmacKey();
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(body));
  return `${body}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifySessionToken(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  try {
    const [body, sig] = parts;
    const key = await importHmacKey();
    const encoder = new TextEncoder();
    const sigBytes = fromBase64Url(sig);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes.buffer as ArrayBuffer,
      encoder.encode(body)
    );
    if (!valid) return null;

    const json = new TextDecoder().decode(fromBase64Url(body));
    const parsed = JSON.parse(json) as SessionPayload;
    if (!parsed.sub || !parsed.role || !parsed.exp) return null;
    if (
      parsed.role !== "user" &&
      parsed.role !== "admin" &&
      parsed.role !== "super_admin"
    ) {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}
