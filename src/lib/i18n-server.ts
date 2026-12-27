import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import {
  LANGUAGE_COOKIE_NAME,
  normalizeLanguage,
  type AppLanguage,
} from "@/lib/i18n";

/**
 * Resolves the active user's language on the server:
 * 1) Authenticated user's saved `preferred_language` in DB
 * 2) `scrolio_lang` cookie (for guests / pre-auth / instant updates)
 * 3) Default "id"
 */
export async function getServerLanguage(): Promise<AppLanguage> {
  try {
    const user = await getCurrentUser();
    if (user?.preferred_language) {
      return normalizeLanguage(user.preferred_language);
    }
  } catch {
    // Fallback to cookie if auth lookup fails in static contexts
  }

  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(LANGUAGE_COOKIE_NAME)?.value;
    if (raw) {
      return normalizeLanguage(raw);
    }
  } catch {
    // Ignore when cookies() is unavailable
  }

  return "id";
}
