import type { PublicUser } from "./types";

interface ClientAuthResponse {
  user?: PublicUser;
  message?: string;
  redirectTo?: string;
  error?: string;
}

export type ClientAuthResult =
  | { ok: true; user: PublicUser; message?: string; redirectTo?: string }
  | { ok: false; error: string };

async function postAuthJson(
  endpoint: string,
  payload: Record<string, unknown>,
  fallbackError: string
): Promise<ClientAuthResult> {
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = (await res.json()) as ClientAuthResponse;
    if (!res.ok || !data.user) {
      return { ok: false, error: data.error || fallbackError };
    }

    return {
      ok: true,
      user: data.user,
      message: data.message,
      redirectTo: data.redirectTo,
    };
  } catch {
    return { ok: false, error: "Tidak dapat terhubung ke server." };
  }
}

export function loginWithPassword(input: {
  email: string;
  password: string;
  requireAdmin?: boolean;
}): Promise<ClientAuthResult> {
  return postAuthJson(
    "/api/auth/login",
    {
      email: input.email,
      password: input.password,
      requireAdmin: Boolean(input.requireAdmin),
    },
    "Login gagal. Periksa kembali kredensial Anda."
  );
}

export function registerWithPassword(input: {
  email: string;
  password: string;
  display_name?: string;
}): Promise<ClientAuthResult> {
  const payload: Record<string, unknown> = {
    email: input.email,
    password: input.password,
  };
  if (input.display_name && input.display_name.trim().length > 0) {
    payload.display_name = input.display_name.trim();
  }
  return postAuthJson(
    "/api/auth/register",
    payload,
    "Registrasi gagal. Periksa kembali data Anda."
  );
}

export async function logoutSession(): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/logout", { method: "POST" });
    return res.ok;
  } catch {
    return false;
  }
}
