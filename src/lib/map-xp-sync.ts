import { LEARNING_MAP_IDS, type LearningMapId } from "@/lib/progression";

function getSeenXpStorageKey(userId: string, mapId: LearningMapId): string {
  return `scrolio_map_seen_xp:v1:${userId}:${mapId}`;
}

export function readSeenMapXp(
  userId: string,
  mapId: LearningMapId
): number | null {
  if (typeof window === "undefined" || !userId) return null;
  try {
    const raw = window.localStorage.getItem(getSeenXpStorageKey(userId, mapId));
    if (raw === null) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : null;
  } catch {
    return null;
  }
}

export function writeSeenMapXp(
  userId: string,
  mapId: LearningMapId,
  xp: number
): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    const safeXp = Math.max(0, Math.round(xp || 0));
    window.localStorage.setItem(
      getSeenXpStorageKey(userId, mapId),
      String(safeXp)
    );
  } catch {
    // ignore storage errors
  }
}

/**
 * Called right after a Challenge finishes.
 * Preserves the user's earliest unseen XP baseline across multiple consecutive challenges
 * until the user actually opens each Learning Map page!
 */
export function seedUnseenMapXpBeforeGain(
  userId: string,
  xpBeforeByMap: Record<LearningMapId, number>
): void {
  if (typeof window === "undefined" || !userId) return;
  for (const mapId of LEARNING_MAP_IDS) {
    const existing = readSeenMapXp(userId, mapId);
    const beforeXp = Math.max(0, Math.round(xpBeforeByMap[mapId] || 0));
    if (existing === null || existing > beforeXp) {
      writeSeenMapXp(userId, mapId, beforeXp);
    }
  }
}

/**
 * Returns how much unseen XP gain is waiting to animate on a given map (0 if none).
 */
export function getPendingMapXpGain(
  userId: string,
  mapId: LearningMapId,
  currentXp: number
): number {
  const seen = readSeenMapXp(userId, mapId);
  if (seen === null) return 0;
  return Math.max(0, Math.round(currentXp) - seen);
}
