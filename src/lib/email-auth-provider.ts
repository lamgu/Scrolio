import { createUser, getUserByEmail, getUserWithPasswordByEmail } from "./db";
import { hashPassword, verifyPassword } from "./auth";
import { canAccessAdmin } from "./rbac";
import type { AuthOperationResult } from "./auth-providers";

/**
 * Email & Password authentication provider.
 * Future OAuth providers (e.g., google-oauth.ts)
 * should follow the same AuthOperationResult contract and reuse setSessionCookie().
 */
export async function authenticateWithEmail(input: {
  email: string;
  password: string;
  requireAdmin?: boolean;
}): Promise<AuthOperationResult> {
  const record = await getUserWithPasswordByEmail(input.email);

  if (!record || !verifyPassword(input.password, record.password_hash)) {
    return {
      ok: false,
      status: 401,
      error: "Email atau password salah.",
    };
  }

  if (record.user.is_active === false) {
    return {
      ok: false,
      status: 403,
      error: "Akun Anda sedang dinonaktifkan oleh administrator.",
    };
  }

  if (input.requireAdmin && !canAccessAdmin(record.user.role)) {
    return {
      ok: false,
      status: 403,
      error: "Akses ditolak. Akun ini tidak memiliki role administrator.",
    };
  }

  return { ok: true, user: record.user };
}

export async function registerWithEmail(input: {
  email: string;
  password: string;
  display_name?: string;
  gender?: "male" | "female" | "other";
  birth_year?: number;
}): Promise<AuthOperationResult> {
  const existing = await getUserByEmail(input.email);
  if (existing) {
    return {
      ok: false,
      status: 409,
      error: "Email sudah terdaftar. Silakan masuk atau gunakan email lain.",
    };
  }

  const passwordHash = hashPassword(input.password);
  const user = await createUser({
    email: input.email,
    password_hash: passwordHash,
    display_name: input.display_name,
    gender: input.gender,
    birth_year: input.birth_year,
  });

  return {
    ok: true,
    user,
    message: "Registrasi berhasil. Selamat datang di Scrolio!",
  };
}
