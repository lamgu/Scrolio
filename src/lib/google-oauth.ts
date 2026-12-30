import crypto from "node:crypto";
import { findOrCreateOAuthUser } from "./db";
import type { AuthOperationResult } from "./auth-providers";

export const OAUTH_STATE_COOKIE_NAME = "scrolio_oauth_state";

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
}

interface GoogleUserInfo {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

export function getGoogleOAuthConfig(): {
  clientId: string;
  clientSecret: string;
} | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function isGoogleOAuthConfigured(): boolean {
  return getGoogleOAuthConfig() !== null;
}

export function getGoogleCallbackUrl(requestUrl: string): string {
  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "") ||
    new URL(requestUrl).origin;
  return `${origin}/api/auth/oauth/google/callback`;
}

export function createOAuthStateValue(nextPath: string): {
  state: string;
  cookieValue: string;
} {
  const state = crypto.randomBytes(32).toString("hex");
  const cookieValue = Buffer.from(
    JSON.stringify({ state, next: nextPath }),
    "utf8"
  ).toString("base64url");
  return { state, cookieValue };
}

export function verifyOAuthStateCookie(
  cookieValue: string | undefined,
  incomingState: string | null
): { ok: true; next: string } | { ok: false } {
  if (!cookieValue || !incomingState) return { ok: false };
  try {
    const parsed = JSON.parse(
      Buffer.from(cookieValue, "base64url").toString("utf8")
    ) as { state?: string; next?: string };

    if (!parsed.state || typeof parsed.state !== "string") return { ok: false };

    const a = Buffer.from(parsed.state, "utf8");
    const b = Buffer.from(incomingState, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { ok: false };
    }

    return { ok: true, next: typeof parsed.next === "string" ? parsed.next : "/" };
  } catch {
    return { ok: false };
  }
}

export function buildGoogleAuthorizationUrl(
  state: string,
  redirectUri: string
): string | null {
  const config = getGoogleOAuthConfig();
  if (!config) return null;

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export async function authenticateWithGoogleCode(
  code: string,
  redirectUri: string
): Promise<AuthOperationResult> {
  const config = getGoogleOAuthConfig();
  if (!config) {
    return {
      ok: false,
      status: 503,
      error: "Integrasi Google Login belum dikonfigurasi di server.",
    };
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => "");
    console.error("[Google OAuth] token exchange failed:", tokenRes.status, errText);
    return {
      ok: false,
      status: 401,
      error: "Gagal memverifikasi otorisasi Google. Silakan coba lagi.",
    };
  }

  const tokenData = (await tokenRes.json()) as GoogleTokenResponse;
  if (!tokenData.access_token) {
    return {
      ok: false,
      status: 401,
      error: "Token akses Google tidak ditemukan.",
    };
  }

  const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  if (!profileRes.ok) {
    return {
      ok: false,
      status: 401,
      error: "Gagal mengambil informasi profil dari Google.",
    };
  }

  const profile = (await profileRes.json()) as GoogleUserInfo;
  if (!profile.email) {
    return {
      ok: false,
      status: 400,
      error: "Akun Google tidak memberikan alamat email.",
    };
  }

  if (!profile.email_verified) {
    return {
      ok: false,
      status: 403,
      error: "Email akun Google Anda belum terverifikasi.",
    };
  }

  const user = await findOrCreateOAuthUser({
    provider: "google",
    email: profile.email,
    display_name: profile.name,
    avatar_url: profile.picture,
  });

  return { ok: true, user };
}
