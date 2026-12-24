import type { UserRole } from "./types";

export const VALID_USER_ROLES: readonly UserRole[] = [
  "user",
  "admin",
  "super_admin",
] as const;

/**
 * Normalizes an unknown role value from DB or token into a valid UserRole.
 */
export function normalizeUserRole(raw: unknown): UserRole {
  if (raw === "super_admin") return "super_admin";
  if (raw === "admin") return "admin";
  return "user";
}

/**
 * Returns true if the role has administrative privileges (Admin or Super Admin).
 */
export function isAdminRole(role: UserRole | string | null | undefined): boolean {
  return role === "admin" || role === "super_admin";
}

/**
 * Returns true if the role is Super Admin (highest authority).
 */
export function isSuperAdminRole(
  role: UserRole | string | null | undefined
): boolean {
  return role === "super_admin";
}

/**
 * Authorization helper for UI and route guards controlling Admin Dashboard access.
 */
export function canAccessAdmin(
  role: UserRole | string | null | undefined
): boolean {
  return isAdminRole(role);
}
