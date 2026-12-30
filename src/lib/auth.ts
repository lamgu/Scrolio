import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, signSessionToken, verifySessionToken, type SessionPayload } from "./session-token";
import { getUserById, isSessionRevoked, revokeSession } from "./db";
import { canAccessAdmin, isSuperAdminRole } from "./rbac";
import { LANGUAGE_COOKIE_NAME } from "./i18n";
import type { PublicUser, UserRole } from "./types";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, "hex");
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export async function setSessionCookie(user: PublicUser): Promise<string> {
  const cookieStore = await cookies();
  const previousToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (previousToken) {
    const previousSession = await verifySessionToken(previousToken);
    if (previousSession?.jti) {
      await revokeSession(previousSession.jti, previousSession.exp);
    }
  }

  const token = await signSessionToken({
    sub: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
    jti: crypto.randomUUID(),
  });

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  cookieStore.set(LANGUAGE_COOKIE_NAME, user.preferred_language || "id", {
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return token;
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const session = await verifySessionToken(token);
    if (session?.jti) {
      await revokeSession(session.jti, session.exp);
    }
  }
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) return null;
  if (await isSessionRevoked(session.jti)) return null;
  return session;
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const session = await getCurrentSession();
  if (!session) return null;
  const user = await getUserById(session.sub);
  if (!user || user.is_active === false) return null;
  return user;
}

async function requireAuthorizedApi(
  predicate: (role: UserRole) => boolean,
  unauthMessage: string,
  forbiddenMessage: string
): Promise<{ ok: true; user: PublicUser } | { ok: false; response: NextResponse }> {
  const session = await getCurrentSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: unauthMessage }, { status: 401 }),
    };
  }

  const user = await getUserById(session.sub);
  if (!user || user.is_active === false || !predicate(user.role)) {
    return {
      ok: false,
      response: NextResponse.json({ error: forbiddenMessage }, { status: 403 }),
    };
  }

  return { ok: true, user };
}

export async function requireAdminApi(): Promise<
  { ok: true; user: PublicUser } | { ok: false; response: NextResponse }
> {
  return requireAuthorizedApi(
    canAccessAdmin,
    "Autentikasi diperlukan. Silakan login sebagai admin.",
    "Akses ditolak. Halaman ini hanya untuk administrator."
  );
}

export async function requireSuperAdminApi(): Promise<
  { ok: true; user: PublicUser } | { ok: false; response: NextResponse }
> {
  return requireAuthorizedApi(
    isSuperAdminRole,
    "Autentikasi diperlukan. Silakan login sebagai Super Admin.",
    "Akses ditolak. Fitur ini hanya untuk Super Admin."
  );
}
