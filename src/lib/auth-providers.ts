import type { PublicUser } from "./types";

export type AuthProvider = "email" | "google";

export interface AuthProviderInfo {
  id: Exclude<AuthProvider, "email">;
  label: string;
  enabled: boolean;
  statusMessage: string;
}

export type AuthOperationResult =
  | { ok: true; user: PublicUser; message?: string }
  | { ok: false; status: number; error: string };

/**
 * Public metadata for social OAuth providers.
 * Keep enabled=false until the provider's OAuth client credentials and
 * callback route are configured on the server.
 */
export const SOCIAL_AUTH_PROVIDERS: readonly AuthProviderInfo[] = [
  {
    id: "google",
    label: "Lanjutkan dengan Google",
    enabled: false,
    statusMessage: "Integrasi Google Login belum diaktifkan.",
  },
] as const;

export function getSocialProviderInfo(
  id: Exclude<AuthProvider, "email">
): AuthProviderInfo | undefined {
  return SOCIAL_AUTH_PROVIDERS.find((provider) => provider.id === id);
}
