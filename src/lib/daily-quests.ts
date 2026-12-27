import { z } from "zod";
import { LEARNING_MAP_IDS, type LearningMapId } from "./progression";

export const DEFAULT_DAILY_QUEST_TIMEZONE = "Asia/Jakarta";

export const SUPPORTED_QUEST_TIMEZONES = [
  { id: "Asia/Jakarta", label: "Asia/Jakarta (WIB · UTC+7)" },
  { id: "Asia/Makassar", label: "Asia/Makassar (WITA · UTC+8)" },
  { id: "Asia/Jayapura", label: "Asia/Jayapura (WIT · UTC+9)" },
  { id: "Asia/Singapore", label: "Asia/Singapore (SGT · UTC+8)" },
  { id: "UTC", label: "UTC (Coordinated Universal Time)" },
] as const;

export type QuestActivityType = "complete_challenges" | "earn_random_map_xp";
export type QuestTemplateStatus = "draft" | "published" | "disabled";
export type QuestAccentColor = "indigo" | "coral" | "yellow" | "mint";
export type UserQuestProgressState = "not_started" | "in_progress" | "completed";

export interface DailyQuestSettings {
  timezone: string;
  updatedAt: string;
}

export interface DailyQuestTemplate {
  id: string;
  title: string;
  description: string;
  activityType: QuestActivityType;
  targetCount: number;
  rewardXpPerMap: number;
  accent: QuestAccentColor;
  sortOrder: number;
  status: QuestTemplateStatus;
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserDailyQuestStatus {
  questId: string;
  periodKey: string;
  title: string;
  description: string;
  activityType: QuestActivityType;
  targetMap: LearningMapId | null;
  targetCount: number;
  currentProgress: number;
  rewardXpPerMap: number;
  totalRewardXp: number;
  accent: QuestAccentColor;
  sortOrder: number;
  status: UserQuestProgressState;
  rewardGranted: boolean;
  rewardIdempotencyKey: string | null;
  completedAt: string | null;
  rewardGrantedAt: string | null;
}

export interface DailyQuestRewardGrant {
  questId: string;
  periodKey: string;
  title: string;
  rewardXpPerMap: number;
  totalRewardXp: number;
  idempotencyKey: string;
  grantedAt: string;
  xpByMap: Record<LearningMapId, number>;
}

export interface DailyQuestPeriodPayload {
  periodKey: string;
  timezone: string;
  serverTime: string;
  nextResetAt: string;
  secondsUntilReset: number;
  quests: UserDailyQuestStatus[];
}

export interface DailyPeriodComputation {
  periodKey: string;
  timezone: string;
  serverTime: string;
  nextResetAt: string;
  secondsUntilReset: number;
}

const MAP_SHORT_TITLE: Record<LearningMapId, string> = {
  "understanding-problems": "Understanding",
  "analyzing-perspectives": "Analyzing",
  speaking: "Speaking",
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministically rolls a random Learning Map + random rounded EXP target for a user & daily period.
 * - Stable across refreshes/devices within the same day (same user + periodKey + questId).
 * - Fresh random map & target every new daily period after 00:00 WIB reset.
 */
export function rollRandomMapXpQuest(
  seedKey: string,
  baseTargetXp = 70
): {
  targetMap: LearningMapId;
  targetXp: number;
  title: string;
  description: string;
} {
  const h1 = hashSeed(`${seedKey}:map`);
  const h2 = hashSeed(`${seedKey}:xp`);

  const targetMap = LEARNING_MAP_IDS[h1 % LEARNING_MAP_IDS.length];

  // Pick a clean multiple of 10 around baseTargetXp (e.g. 50, 60, 70, 80, 90, 100)
  const safeBase = Math.max(40, Math.min(300, Math.round(baseTargetXp / 10) * 10));
  const offsets = [-20, -10, 0, 10, 20, 30];
  const rawTarget = safeBase + offsets[h2 % offsets.length];
  const targetXp = Math.max(30, Math.min(300, rawTarget));

  const mapLabel = MAP_SHORT_TITLE[targetMap];
  return {
    targetMap,
    targetXp,
    title: `Earn ${targetXp} EXP in ${mapLabel}`,
    description: `Get ${targetXp} EXP from ${mapLabel}`,
  };
}

export function isValidTimeZone(tz: string): boolean {
  if (!tz || typeof tz !== "string") return false;
  try {
    Intl.DateTimeFormat("en-US", { timeZone: tz }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

function getZonedDateParts(
  date: Date,
  timeZone: string
): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== "literal") {
      map[p.type] = Number(p.value);
    }
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
    second: map.second,
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function zonedMidnightToUtcMs(
  year: number,
  month: number,
  day: number,
  timeZone: string
): number {
  const targetAsUtc = Date.UTC(year, month - 1, day, 0, 0, 0);
  let guess = targetAsUtc;

  for (let i = 0; i < 3; i++) {
    const z = getZonedDateParts(new Date(guess), timeZone);
    const zonedAsUtc = Date.UTC(
      z.year,
      z.month - 1,
      z.day,
      z.hour,
      z.minute,
      z.second
    );
    const diff = targetAsUtc - zonedAsUtc;
    guess += diff;
    if (diff === 0) break;
  }

  return guess;
}

export function getDailyPeriodInfo(
  nowDate: Date = new Date(),
  rawTimeZone: string = DEFAULT_DAILY_QUEST_TIMEZONE
): DailyPeriodComputation {
  const timezone = isValidTimeZone(rawTimeZone)
    ? rawTimeZone
    : DEFAULT_DAILY_QUEST_TIMEZONE;

  const local = getZonedDateParts(nowDate, timezone);
  const periodKey = `${local.year}-${pad2(local.month)}-${pad2(local.day)}`;

  const nextLocalCalendar = new Date(
    Date.UTC(local.year, local.month - 1, local.day + 1)
  );
  const nextMidnightUtcMs = zonedMidnightToUtcMs(
    nextLocalCalendar.getUTCFullYear(),
    nextLocalCalendar.getUTCMonth() + 1,
    nextLocalCalendar.getUTCDate(),
    timezone
  );

  const secondsUntilReset = Math.max(
    1,
    Math.ceil((nextMidnightUtcMs - nowDate.getTime()) / 1000)
  );

  return {
    periodKey,
    timezone,
    serverTime: nowDate.toISOString(),
    nextResetAt: new Date(nextMidnightUtcMs).toISOString(),
    secondsUntilReset,
  };
}

export function isTemplateActiveForPeriod(
  template: Pick<DailyQuestTemplate, "status" | "startDate" | "endDate">,
  periodKey: string
): boolean {
  if (template.status !== "published") return false;
  if (template.startDate && periodKey < template.startDate) return false;
  if (template.endDate && periodKey > template.endDate) return false;
  return true;
}

export function buildEqualXpForAllDistribution(
  rewardXpPerMap: number
): Record<LearningMapId, number> {
  const safe = Math.max(0, Math.round(rewardXpPerMap));
  return {
    "understanding-problems": safe,
    "analyzing-perspectives": safe,
    speaking: safe,
  };
}

export function getTotalXpForAllReward(rewardXpPerMap: number): number {
  return Math.max(0, Math.round(rewardXpPerMap)) * LEARNING_MAP_IDS.length;
}

export function formatResetCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (hrs > 0) {
    return `${hrs}j ${pad2(mins)}m`;
  }
  const remSec = s % 60;
  return `${mins}m ${pad2(remSec)}d`;
}

// ============================================================================
// DEFAULT SEED TEMPLATES
// Quest 1: Complete 2 Feeds | Quest 2: Random EXP Target on Random Learning Map
// ============================================================================

export const DEFAULT_DAILY_QUEST_TEMPLATES: Omit<
  DailyQuestTemplate,
  "createdAt" | "updatedAt"
>[] = [
  {
    id: "dq_complete_2_feeds",
    title: "Complete 2 Feeds",
    description: "Finish 2 different challenges",
    activityType: "complete_challenges",
    targetCount: 2,
    rewardXpPerMap: 30,
    accent: "indigo",
    sortOrder: 1,
    status: "published",
    startDate: null,
    endDate: null,
  },
  {
    id: "dq_random_map_xp",
    title: "Earn Random Map EXP",
    description: "Earn random EXP in a random Learning Map",
    activityType: "earn_random_map_xp",
    targetCount: 70,
    rewardXpPerMap: 40,
    accent: "coral",
    sortOrder: 2,
    status: "published",
    startDate: null,
    endDate: null,
  },
];

// ============================================================================
// ZOD SCHEMAS (Admin Daily Quest Configuration)
// ============================================================================

const optionalIsoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
  .nullable()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null));

export const dailyQuestTemplateInputSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Nama quest minimal 3 karakter")
      .max(80, "Nama quest maksimal 80 karakter"),
    description: z
      .string()
      .trim()
      .min(3, "Deskripsi singkat minimal 3 karakter")
      .max(140, "Deskripsi maksimal 140 karakter"),
    activityType: z
      .enum(["complete_challenges", "earn_random_map_xp"])
      .default("complete_challenges"),
    targetCount: z.coerce
      .number()
      .int()
      .min(1, "Target minimal 1")
      .max(500, "Target maksimal 500"),
    rewardXpPerMap: z.coerce
      .number()
      .int()
      .min(5, "Reward minimal 5 EXP per Learning Map")
      .max(500, "Reward maksimal 500 EXP per Learning Map"),
    accent: z.enum(["indigo", "coral", "yellow", "mint"]).default("indigo"),
    sortOrder: z.coerce.number().int().min(1).max(100).optional(),
    status: z.enum(["draft", "published", "disabled"]).default("draft"),
    startDate: optionalIsoDateSchema,
    endDate: optionalIsoDateSchema,
  })
  .refine(
    (d) => !d.startDate || !d.endDate || d.startDate <= d.endDate,
    {
      path: ["endDate"],
      message: "Tanggal berakhir harus sama atau setelah tanggal mulai.",
    }
  );

export const dailyQuestTemplatePatchSchema = z
  .object({
    title: z.string().trim().min(3).max(80).optional(),
    description: z.string().trim().min(3).max(140).optional(),
    activityType: z
      .enum(["complete_challenges", "earn_random_map_xp"])
      .optional(),
    targetCount: z.coerce.number().int().min(1).max(500).optional(),
    rewardXpPerMap: z.coerce.number().int().min(5).max(500).optional(),
    accent: z.enum(["indigo", "coral", "yellow", "mint"]).optional(),
    sortOrder: z.coerce.number().int().min(1).max(100).optional(),
    status: z.enum(["draft", "published", "disabled"]).optional(),
    startDate: optionalIsoDateSchema,
    endDate: optionalIsoDateSchema,
  })
  .refine(
    (d) => !d.startDate || !d.endDate || d.startDate <= d.endDate,
    {
      path: ["endDate"],
      message: "Tanggal berakhir harus sama atau setelah tanggal mulai.",
    }
  );

export const dailyQuestSettingsSchema = z.object({
  timezone: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .refine((tz) => isValidTimeZone(tz), {
      message: "Zona waktu IANA tidak valid (contoh: Asia/Jakarta).",
    }),
});
