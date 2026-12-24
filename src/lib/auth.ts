import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, signSessionToken, verifySessionToken, type SessionPayload } from "./session-token";
import { getUserById, isSessionRevoked, revokeSession } from "./db";
import type { PublicUser } from "./types";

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
  const token = await signSessionToken({
    sub: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
    jti: crypto.randomUUID(),
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return token;
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const session = await verifySessionToken(token);
    if (session?.jti) {
      revokeSession(session.jti, session.exp);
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
  if (isSessionRevoked(session.jti)) return null;
  return session;
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const session = await getCurrentSession();
  if (!session) return null;
  return getUserById(session.sub);
}

export async function requireAdminApi(): Promise<
  { ok: true; user: PublicUser } | { ok: false; response: NextResponse }
> {
  const session = await getCurrentSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Autentikasi diperlukan. Silakan login sebagai admin." },
        { status: 401 }
      ),
    };
  }

  const user = getUserById(session.sub);
  if (!user || user.role !== "admin") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Akses ditolak. Halaman ini hanya untuk administrator." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user };
}
