import {
  DEFAULT_DAILY_QUEST_TIMEZONE,
  getDailyPeriodInfo,
} from "./daily-quests";

export interface StreakWeekDay {
  dateKey: string; // YYYY-MM-DD in server timezone
  label: string; // S, S, R, K, J, S, M (Senin -> Minggu)
  isToday: boolean;
  isCompleted: boolean;
  isFuture: boolean;
}

export interface UserStreakState {
  currentStreak: number;
  longestStreak: number;
  activeToday: boolean; // true = flame is lit today; false = waiting for today's feed
  lastActiveDate: string | null;
  todayKey: string;
  timezone: string;
  nextResetAt: string;
  weekDays: StreakWeekDay[];
}

export interface StreakUpdateResult {
  litNow: boolean; // true ONLY on the first completed feed of a new day (triggers dedicated Streak ignition page!)
  previousStreak: number;
  currentStreak: number;
  longestStreak: number;
  activityDate: string;
  weekDays: StreakWeekDay[];
}

const WEEKDAY_LABELS = ["S", "S", "R", "K", "J", "S", "M"] as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function parseDateKeyToUtc(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map((v) => Number(v));
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function formatUtcDateKey(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(
    d.getUTCDate()
  )}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseDateKeyToUtc(dateKey);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatUtcDateKey(dt);
}

/**
 * Computes exact consecutive streak count from a set of distinct YYYY-MM-DD completion dates.
 * - If user completed today -> activeToday = true, streak counts consecutive days ending today.
 * - If user did NOT complete today, but completed yesterday -> activeToday = false, streak is still alive (counts consecutive days ending yesterday).
 * - If last completion is older than yesterday -> streak expired (currentStreak = 0, activeToday = false).
 */
export function computeStreakFromDates(
  completedDateSet: Set<string>,
  todayKey: string
): {
  currentStreak: number;
  longestStreak: number;
  activeToday: boolean;
  lastActiveDate: string | null;
} {
  const sortedDates = Array.from(completedDateSet).sort();
  const lastActiveDate =
    sortedDates.length > 0 ? sortedDates[sortedDates.length - 1] : null;

  // Compute longest historical consecutive run
  let longestStreak = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sortedDates) {
    if (prev && shiftDateKey(prev, 1) === d) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prev = d;
  }

  const activeToday = completedDateSet.has(todayKey);
  const yesterdayKey = shiftDateKey(todayKey, -1);

  let currentStreak = 0;
  let cursor = activeToday
    ? todayKey
    : completedDateSet.has(yesterdayKey)
    ? yesterdayKey
    : null;

  while (cursor && completedDateSet.has(cursor)) {
    currentStreak += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  return {
    currentStreak,
    longestStreak,
    activeToday,
    lastActiveDate,
  };
}

/**
 * Builds Monday -> Sunday calendar days for the week containing `todayKey`.
 */
export function buildCurrentWeekDays(
  completedDateSet: Set<string>,
  todayKey: string
): StreakWeekDay[] {
  const todayUtc = parseDateKeyToUtc(todayKey);
  // getUTCDay(): Sun=0, Mon=1..Sat=6 -> convert to Monday=0..Sunday=6
  const mondayOffset = (todayUtc.getUTCDay() + 6) % 7;
  const mondayKey = shiftDateKey(todayKey, -mondayOffset);

  return WEEKDAY_LABELS.map((label, idx) => {
    const dateKey = shiftDateKey(mondayKey, idx);
    return {
      dateKey,
      label,
      isToday: dateKey === todayKey,
      isCompleted: completedDateSet.has(dateKey),
      isFuture: dateKey > todayKey,
    };
  });
}

export function buildGuestStreakState(
  nowDate: Date = new Date(),
  timezone: string = DEFAULT_DAILY_QUEST_TIMEZONE
): UserStreakState {
  const period = getDailyPeriodInfo(nowDate, timezone);
  return {
    currentStreak: 0,
    longestStreak: 0,
    activeToday: false,
    lastActiveDate: null,
    todayKey: period.periodKey,
    timezone: period.timezone,
    nextResetAt: period.nextResetAt,
    weekDays: buildCurrentWeekDays(new Set(), period.periodKey),
  };
}
