/**
 * Validates a redirect target so only safe same-origin relative paths are used.
 * Prevents open-redirect vulnerabilities from query parameters like `?next=`.
 */
export function getSafeRedirectPath(
  candidate: string | null | undefined,
  fallback = "/"
): string {
  if (!candidate || typeof candidate !== "string") return fallback;
  const trimmed = candidate.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  return trimmed;
}
