"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Flame,
  PanelRightClose,
  PanelRightOpen,
  Trophy,
} from "lucide-react";
import type { PublicUser } from "@/lib/types";
import type { DailyQuestPeriodPayload } from "@/lib/daily-quests";
import type { UserEnergyState } from "@/lib/energy";
import type { UserStreakState } from "@/lib/streak";
import { EnergyIndicator } from "@/components/shared/EnergyIndicator";
import { DailyQuestPanel } from "@/components/quests/DailyQuestPanel";
import { soundManager } from "@/lib/sound";
import { useLanguage } from "@/components/shared/LanguageProvider";

interface RightSidebarProps {
  user: PublicUser;
  dailyQuests: DailyQuestPeriodPayload;
  energy: UserEnergyState;
  streak: UserStreakState;
  collapsed?: boolean;
  onRequestExpand?: () => void;
}

export function getStreakPendingAnimationKey(dateKey: string): string {
  return `scrolio_streak_lit_pending:${dateKey}`;
}

export function RightSidebar({
  dailyQuests,
  energy,
  streak: initialStreak,
  collapsed = false,
  onRequestExpand,
}: RightSidebarProps) {
  const { t, tr } = useLanguage();
  const [manualCompact, setManualCompact] = useState(false);
  const [streakOpen, setStreakOpen] = useState(true);
  const [streak, setStreak] = useState<UserStreakState>(initialStreak);
  const [igniting, setIgniting] = useState(false);

  const prevActiveTodayRef = useRef<boolean>(initialStreak.activeToday);
  const fetchingStreakRef = useRef(false);

  const isCompact = collapsed || manualCompact;
  const claimedQuests = dailyQuests.quests.filter((q) => q.rewardGranted).length;
  const hasClaimableQuest = dailyQuests.quests.some(
    (q) => q.status === "completed" && !q.rewardGranted
  );

  const triggerIgnitionAnimation = useCallback(() => {
    setStreakOpen(true);
    setIgniting(true);
    soundManager.play("stageComplete");
    const timer = window.setTimeout(() => {
      setIgniting(false);
    }, 1700);
    return () => window.clearTimeout(timer);
  }, []);

  // Sync when server prop changes + detect live ignition transition (false -> true)
  useEffect(() => {
    const justLitLive =
      !prevActiveTodayRef.current && initialStreak.activeToday;
    prevActiveTodayRef.current = initialStreak.activeToday;
    setStreak(initialStreak);

    if (justLitLive) {
      return triggerIgnitionAnimation();
    }
  }, [initialStreak, triggerIgnitionAnimation]);

  // Check if ChallengeCompleted queued a one-time streak ignition animation for today
  useEffect(() => {
    if (!streak.activeToday || typeof window === "undefined") return;
    const key = getStreakPendingAnimationKey(streak.todayKey);
    try {
      if (window.localStorage.getItem(key) === "1") {
        window.localStorage.removeItem(key);
        return triggerIgnitionAnimation();
      }
    } catch {
      // ignore storage errors
    }
  }, [streak.activeToday, streak.todayKey, triggerIgnitionAnimation]);

  const refreshStreakFromServer = useCallback(async () => {
    if (fetchingStreakRef.current) return;
    fetchingStreakRef.current = true;
    try {
      const res = await fetch("/api/streak", { cache: "no-store" });
      if (!res.ok) return;
      const fresh = (await res.json()) as UserStreakState;
      const justLit = !prevActiveTodayRef.current && fresh.activeToday;
      prevActiveTodayRef.current = fresh.activeToday;
      setStreak(fresh);
      if (justLit) {
        triggerIgnitionAnimation();
      }
    } catch {
      // ignore transient error
    } finally {
      fetchingStreakRef.current = false;
    }
  }, [triggerIgnitionAnimation]);

  // Auto-refresh at 00:00 WIB rollover and on tab refocus so new day automatically dims flame until next feed
  useEffect(() => {
    const resetAtMs = Date.parse(streak.nextResetAt);
    if (!Number.isFinite(resetAtMs)) return;

    const msUntilRollover = Math.max(1500, resetAtMs - Date.now() + 1500);
    const rolloverTimer =
      msUntilRollover <= 2_147_000_000
        ? window.setTimeout(() => {
            void refreshStreakFromServer();
          }, msUntilRollover)
        : null;

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        if (Date.now() >= resetAtMs) {
          void refreshStreakFromServer();
        }
      }
    }

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      if (rolloverTimer !== null) window.clearTimeout(rolloverTimer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [streak.nextResetAt, refreshStreakFromServer]);

  function expandSidebar(openSection?: "streak") {
    setManualCompact(false);
    onRequestExpand?.();
    if (openSection === "streak") setStreakOpen(true);
  }

  return (
    <aside
      aria-label="Daily Progress"
      className={`hidden lg:block relative shrink-0 border-l border-border-gray bg-pure-white sticky top-0 h-screen overflow-hidden transition-[width] duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[width] ${
        isCompact ? "w-[78px]" : "w-[272px] xl:w-[288px]"
      }`}
    >
      {/* LAYER 1: Full Expanded Sidebar */}
      <div
        aria-hidden={isCompact}
        className={`w-[272px] xl:w-[288px] h-full p-5 flex flex-col justify-between overflow-y-auto no-scrollbar transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isCompact
            ? "opacity-0 translate-x-3 pointer-events-none"
            : "opacity-100 translate-x-0 delay-100"
        }`}
      >
        <div className="flex flex-col gap-5 w-full">
          <div className="flex items-center justify-between">
            <h2 className="font-headline font-extrabold text-sm text-deep-charcoal whitespace-nowrap">
              Daily Progress
            </h2>
            <button
              type="button"
              onClick={() => setManualCompact(true)}
              aria-label="Perkecil sidebar"
              className="w-8 h-8 rounded-[10px] border border-border-gray bg-pure-white hover:bg-light-gray text-muted-ink hover:text-deep-charcoal flex items-center justify-center transition-colors shrink-0"
            >
              <PanelRightClose className="w-4 h-4" />
            </button>
          </div>

          {/* Server-Synced Energy Indicator */}
          <EnergyIndicator initialEnergy={energy} variant="card" />

          {/* Real Server-Backed Daily Streak (WIB Calendar + Ignition Animation) */}
          <section
            className={`rounded-[18px] border overflow-hidden transition-all duration-500 ${
              igniting
                ? "border-secondary-coral bg-warm-cream ring-2 ring-secondary-coral/40 shadow-soft"
                : streak.activeToday
                ? "border-secondary-coral/40 bg-warm-cream"
                : "border-border-gray bg-pure-white"
            }`}
          >
            <button
              type="button"
              onClick={() => setStreakOpen((prev) => !prev)}
              aria-expanded={streakOpen}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-pure-white/40 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`relative w-9 h-9 rounded-[12px] border flex items-center justify-center shrink-0 transition-colors duration-500 ${
                    streak.activeToday
                      ? "bg-secondary-soft border-secondary-coral/35"
                      : "bg-light-gray border-border-gray"
                  }`}
                >
                  {igniting && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[12px] border-2 border-secondary-coral animate-streak-ring"
                    />
                  )}
                  <Flame
                    className={`w-5 h-5 transition-colors duration-500 ${
                      igniting ? "animate-streak-ignite" : ""
                    } ${
                      streak.activeToday
                        ? "text-secondary-coral fill-secondary-coral/40"
                        : "text-subtle-ink"
                    }`}
                  />
                </span>
                <div className="min-w-0">
                  <h3 className="font-headline font-bold text-sm text-deep-charcoal leading-tight truncate">
                    Daily Streak
                  </h3>
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums transition-colors ${
                      streak.activeToday
                        ? "text-secondary-coral-dark"
                        : "text-muted-ink"
                    }`}
                  >
                    {streak.currentStreak} {t.rightSidebar.daysSuffix}
                  </span>
                </div>
              </div>
              <span className="w-7 h-7 rounded-full bg-pure-white border border-border-gray flex items-center justify-center text-muted-ink shrink-0">
                {streakOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </button>

            {streakOpen && (
              <div className="px-4 pb-4 pt-1 flex flex-col gap-2">
                <div className="grid grid-cols-7 gap-1.5 text-center">
                  {streak.weekDays.map((day) => {
                    const tileClass =
                      day.isToday && day.isCompleted
                        ? `bg-secondary-coral text-deep-charcoal shadow-xs ${
                            igniting ? "animate-reward-pop" : ""
                          }`
                        : day.isCompleted
                        ? "bg-primary-indigo text-pure-white"
                        : day.isToday
                        ? "bg-pure-white border-2 border-dashed border-secondary-coral/70 text-deep-charcoal"
                        : "bg-pure-white border border-border-gray text-subtle-ink";

                    return (
                      <div
                        key={day.dateKey}
                        title={`${day.dateKey}${
                          day.isCompleted
                            ? tr(" · Selesai", " · Done")
                            : day.isToday
                            ? tr(" · Hari ini", " · Today")
                            : ""
                        }`}
                        className={`py-1.5 rounded-[10px] font-headline text-xs font-bold transition-all duration-300 ${tileClass}`}
                      >
                        {day.label}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Real Database-Backed Daily Quest */}
          <DailyQuestPanel initialData={dailyQuests} variant="sidebar" />
        </div>
      </div>

      {/* LAYER 2: Smooth Compact Rail */}
      <div
        aria-hidden={!isCompact}
        className={`absolute inset-0 w-[78px] py-5 px-3 flex flex-col items-center justify-between transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isCompact
            ? "opacity-100 scale-100 delay-150 pointer-events-auto"
            : "opacity-0 scale-95 pointer-events-none"
        }`}
      >
        <div className="flex flex-col items-center gap-3.5 w-full">
          <button
            type="button"
            onClick={() => expandSidebar()}
            title="Buka Daily Progress"
            aria-label="Buka sidebar Daily Progress"
            className="w-10 h-10 rounded-[12px] border border-border-gray bg-pure-white text-muted-ink hover:text-primary-indigo hover:bg-primary-soft flex items-center justify-center transition-colors"
          >
            <PanelRightOpen className="w-4 h-4" />
          </button>

          <EnergyIndicator
            initialEnergy={energy}
            variant="rail"
            onClick={() => expandSidebar()}
          />

          <button
            type="button"
            onClick={() => expandSidebar("streak")}
            title={`Daily Streak: ${streak.currentStreak} hari${
              streak.activeToday ? " (Aktif hari ini)" : " (Belum menyala hari ini)"
            }`}
            className={`relative w-12 py-2.5 rounded-[14px] border flex flex-col items-center gap-1 transition-colors ${
              streak.activeToday
                ? "bg-warm-cream border-secondary-coral/45 hover:border-secondary-coral"
                : "bg-pure-white border-border-gray hover:border-secondary-coral"
            }`}
          >
            <Flame
              className={`w-5 h-5 ${
                igniting ? "animate-streak-ignite" : ""
              } ${
                streak.activeToday
                  ? "text-secondary-coral fill-secondary-coral/40"
                  : "text-subtle-ink"
              }`}
            />
            <span className="font-mono text-xs font-semibold text-deep-charcoal tabular-nums">
              {streak.currentStreak}d
            </span>
          </button>

          <button
            type="button"
            onClick={() => expandSidebar()}
            title={`Daily Quest: ${claimedQuests}/${dailyQuests.quests.length}`}
            className="relative w-12 py-2.5 rounded-[14px] bg-primary-soft border border-border-gray flex flex-col items-center gap-1 hover:border-primary-indigo transition-colors"
          >
            {hasClaimableQuest && (
              <span
                aria-label="Ada reward Daily Quest siap diklaim"
                className="absolute -top-0.5 -left-0.5 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-pure-white"
              />
            )}
            <Trophy className="w-5 h-5 text-primary-indigo" />
            <span className="font-mono text-xs font-semibold text-primary-indigo tabular-nums">
              {claimedQuests}/{dailyQuests.quests.length}
            </span>
          </button>
        </div>
      </div>
    </aside>
  );
}
