"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  Target,
  Trophy,
  X,
} from "lucide-react";
import { XpIcon } from "@/components/shared/XpIcon";
import {
  formatResetCountdown,
  type DailyQuestPeriodPayload,
  type DailyQuestRewardGrant,
  type QuestAccentColor,
} from "@/lib/daily-quests";
import { soundManager } from "@/lib/sound";
import { useLanguage } from "@/components/shared/LanguageProvider";

interface DailyQuestPanelProps {
  initialData: DailyQuestPeriodPayload;
  variant?: "sidebar" | "mobile";
  collapsible?: boolean;
  defaultOpen?: boolean;
}

const ACCENT_STYLES: Record<
  QuestAccentColor,
  {
    iconBg: string;
    iconText: string;
    barBg: string;
  }
> = {
  indigo: {
    iconBg: "bg-primary-soft border-primary-indigo/20",
    iconText: "text-primary-indigo",
    barBg: "bg-primary-indigo",
  },
  coral: {
    iconBg: "bg-secondary-soft/75 border-secondary-coral/30",
    iconText: "text-secondary-coral-dark",
    barBg: "bg-secondary-coral",
  },
  yellow: {
    iconBg: "bg-warning-soft border-soft-yellow/60",
    iconText: "text-deep-charcoal",
    barBg: "bg-soft-yellow",
  },
  mint: {
    iconBg: "bg-tertiary-soft border-mint-accent",
    iconText: "text-mint-dark",
    barBg: "bg-mint-dark",
  },
};

function getCelebratedKey(idempotencyKey: string): string {
  return `scrolio_dq_celebrated:${idempotencyKey}`;
}

export function markDailyQuestCelebrated(idempotencyKey: string | null): void {
  if (!idempotencyKey || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getCelebratedKey(idempotencyKey), "1");
  } catch {
    // ignore storage errors
  }
}

export function DailyQuestPanel({
  initialData,
  variant = "sidebar",
  collapsible = true,
  defaultOpen = true,
}: DailyQuestPanelProps) {
  const router = useRouter();
  const { t, tr } = useLanguage();
  const [data, setData] = useState<DailyQuestPeriodPayload>(initialData);
  const [open, setOpen] = useState(defaultOpen);
  const [secondsLeft, setSecondsLeft] = useState<number>(
    initialData.secondsUntilReset
  );
  const [claimingQuestId, setClaimingQuestId] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [celebratingGrant, setCelebratingGrant] =
    useState<DailyQuestRewardGrant | null>(null);

  const fetchingRef = useRef(false);

  // Sync if server prop updates
  useEffect(() => {
    setData(initialData);
    setSecondsLeft(initialData.secondsUntilReset);
  }, [initialData]);

  const refreshFromServer = useCallback(async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    try {
      const res = await fetch("/api/daily-quests", { cache: "no-store" });
      if (!res.ok) return;
      const fresh = (await res.json()) as DailyQuestPeriodPayload;
      setData(fresh);
      setSecondsLeft(fresh.secondsUntilReset);
    } catch {
      // silent retry on next focus/tick
    } finally {
      fetchingRef.current = false;
    }
  }, []);

  // Silent server-authoritative 24h midnight reset timer + tab focus sync
  useEffect(() => {
    const resetAtMs = Date.parse(data.nextResetAt);
    if (!Number.isFinite(resetAtMs)) return;

    const tickInterval = window.setInterval(() => {
      const remaining = Math.max(
        0,
        Math.ceil((resetAtMs - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        void refreshFromServer();
      }
    }, 30_000);

    const msUntilRollover = Math.max(1500, resetAtMs - Date.now() + 1500);
    const rolloverTimer =
      msUntilRollover <= 2_147_000_000
        ? window.setTimeout(() => {
            void refreshFromServer();
          }, msUntilRollover)
        : null;

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        const remaining = Math.ceil((resetAtMs - Date.now()) / 1000);
        if (remaining <= 0) {
          void refreshFromServer();
        } else {
          setSecondsLeft(remaining);
        }
      }
    }

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.clearInterval(tickInterval);
      if (rolloverTimer !== null) window.clearTimeout(rolloverTimer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [data.nextResetAt, refreshFromServer]);

  async function handleClaim(
    questId: string,
    periodKey: string,
    sourceEl?: HTMLElement | null
  ) {
    if (claimingQuestId) return;
    const fromRect = sourceEl ? sourceEl.getBoundingClientRect() : null;
    setClaimingQuestId(questId);
    setClaimError(null);
    soundManager.unlockFromGesture();

    try {
      const res = await fetch("/api/daily-quests/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questId, periodKey }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        grant?: DailyQuestRewardGrant;
        dailyQuests?: DailyQuestPeriodPayload;
      };

      if (json.dailyQuests) {
        setData(json.dailyQuests);
        setSecondsLeft(json.dailyQuests.secondsUntilReset);
      }

      if (!res.ok || !json.ok || !json.grant) {
        setClaimError(
          json.error || tr("Gagal mengklaim EXP.", "Failed to claim EXP.")
        );
        return;
      }

      markDailyQuestCelebrated(json.grant.idempotencyKey);
      setCelebratingGrant(json.grant);
      soundManager.play("stageComplete");

      // Trigger flying EXP orbs + smooth profile EXP bar animation in LeftSidebar
      window.dispatchEvent(
        new CustomEvent("scrolio:xp-gained", {
          detail: {
            xpAdded: json.grant.totalRewardXp,
            fromRect: fromRect
              ? {
                  left: fromRect.left,
                  top: fromRect.top,
                  width: fromRect.width,
                  height: fromRect.height,
                }
              : null,
          },
        })
      );

      // Delay server refresh slightly so flying EXP orb + count-up bar animation plays smoothly
      window.setTimeout(() => {
        router.refresh();
      }, 1150);

      window.setTimeout(() => {
        setCelebratingGrant((curr) =>
          curr?.idempotencyKey === json.grant?.idempotencyKey ? null : curr
        );
      }, 6000);
    } catch {
      setClaimError("Gagal terhubung ke server.");
    } finally {
      setClaimingQuestId(null);
    }
  }

  const claimedCount = data.quests.filter((q) => q.rewardGranted).length;
  const hasClaimableQuest = data.quests.some(
    (q) => q.status === "completed" && !q.rewardGranted
  );
  // Only show reset countdown when ALL quests today have been finished & claimed (habis)
  const allQuestsExhausted =
    data.quests.length > 0 && data.quests.every((q) => q.rewardGranted);
  const tzShort = data.timezone === "Asia/Jakarta" ? "WIB" : data.timezone;

  const questCards = (
    <div className="flex flex-col gap-2.5">
      {claimError && (
        <div className="rounded-[10px] bg-secondary-soft px-2.5 py-1.5 text-[11px] font-semibold text-secondary-coral-dark">
          {claimError}
        </div>
      )}

      {data.quests.length === 0 ? (
        <div className="rounded-[14px] border border-border-gray bg-light-gray/40 px-3 py-4 text-center text-xs text-muted-ink">
          {t.rightSidebar.noActiveQuests}
        </div>
      ) : (
        data.quests.map((quest) => {
          const pct = Math.min(
            100,
            Math.round((quest.currentProgress / quest.targetCount) * 100)
          );
          const isCompleted = quest.status === "completed";
          const isClaimable = isCompleted && !quest.rewardGranted;
          const isClaimed = quest.rewardGranted;
          const isClaiming = claimingQuestId === quest.questId;
          const accent = ACCENT_STYLES[quest.accent] || ACCENT_STYLES.indigo;

          return (
            <div
              key={`${quest.periodKey}_${quest.questId}`}
              className={`rounded-[15px] border p-3 flex flex-col gap-2.5 transition-all duration-300 ${
                isClaimed
                  ? "border-mint-accent/80 bg-tertiary-soft/25"
                  : isClaimable
                  ? "border-primary-indigo/45 bg-primary-soft/25"
                  : "border-border-gray bg-light-gray/35"
              }`}
            >
              {/* Title Only */}
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-7 h-7 rounded-[9px] border flex items-center justify-center shrink-0 ${
                    isClaimed
                      ? "bg-mint-accent/60 border-mint-accent text-mint-dark"
                      : `${accent.iconBg} ${accent.iconText}`
                  }`}
                >
                  {isClaimed ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <Target className="w-3.5 h-3.5" />
                  )}
                </span>
                <p className="font-headline font-bold text-[13px] text-deep-charcoal leading-tight truncate">
                  {quest.title}
                </p>
              </div>

              {/* Progress Bar + Count */}
              <div className="flex items-center gap-2">
                <div className="flex-1 h-2 rounded-full bg-pure-white border border-border-gray/80 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isClaimed || isClaimable ? "bg-mint-dark" : accent.barBg
                    }`}
                    style={{
                      width: `${Math.max(
                        pct,
                        quest.currentProgress > 0 ? 8 : 0
                      )}%`,
                    }}
                  />
                </div>
                <span className="font-mono text-[11px] font-bold text-deep-charcoal tabular-nums shrink-0">
                  {quest.currentProgress}/{quest.targetCount}
                </span>
              </div>

              {/* Claim EXP Button */}
              {isClaimed ? (
                <div className="w-full py-1.5 px-3 rounded-[10px] bg-tertiary-soft border border-mint-accent/70 text-mint-dark font-headline font-bold text-xs flex items-center justify-center gap-1.5">
                  <Check className="w-3.5 h-3.5" strokeWidth={3} />
                  <span>Claimed +{quest.totalRewardXp} EXP</span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!isClaimable || isClaiming}
                  onClick={(e) =>
                    void handleClaim(
                      quest.questId,
                      quest.periodKey,
                      e.currentTarget
                    )
                  }
                  className={`w-full py-2 px-3 rounded-[10px] font-headline font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                    isClaimable
                      ? "bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white border-b-2 border-primary-indigo-dark active:translate-y-0.5 shadow-xs cursor-pointer"
                      : "bg-light-gray border border-border-gray text-subtle-ink cursor-not-allowed"
                  }`}
                >
                  {isClaiming ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Claiming...</span>
                    </>
                  ) : (
                    <>
                      <XpIcon
                        className={`w-4 h-4 ${isClaimable ? "" : "grayscale opacity-60"}`}
                      />
                      <span>Claim +{quest.totalRewardXp} EXP</span>
                    </>
                  )}
                </button>
              )}
            </div>
          );
        })
      )}

      {/* Reset countdown appears ONLY when all quests for today are completed & claimed */}
      {allQuestsExhausted && (
        <div className="flex items-center justify-between px-1 pt-0.5 text-[10px] font-mono text-muted-ink">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3" />
            Reset 00:00 {tzShort}
          </span>
          <span className="font-semibold tabular-nums">
            {formatResetCountdown(secondsLeft)}
          </span>
        </div>
      )}
    </div>
  );

  // Non-blocking floating XP for All Celebration Toast (plays once when claimed)
  const celebrationToast = celebratingGrant ? (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-6 right-4 z-50 w-[min(340px,calc(100vw-2rem))] rounded-[22px] border-2 border-primary-indigo bg-pure-white shadow-2xl p-4 flex flex-col gap-3 animate-reward-pop"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-full bg-tertiary-soft text-mint-dark flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </span>
          <div>
            <p className="font-mono text-[10px] font-extrabold uppercase tracking-widest text-primary-indigo">
              {t.rightSidebar.questCompleted}
            </p>
            <p className="font-headline font-extrabold text-sm text-deep-charcoal leading-tight">
              {celebratingGrant.title}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCelebratingGrant(null)}
          aria-label="Tutup notifikasi"
          className="text-muted-ink hover:text-deep-charcoal"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 3 Learning Maps XP for All Row */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-[12px] bg-warm-cream border border-soft-yellow/70 p-2 flex flex-col items-center text-center gap-1">
          <img
            src="/images/Tilo.svg"
            alt="Tilo"
            className="w-7 h-7 object-contain"
          />
          <span className="font-mono text-xs font-extrabold text-deep-charcoal">
            +{celebratingGrant.xpByMap["understanding-problems"]} EXP
          </span>
          <span className="text-[9px] font-bold text-muted-ink leading-none">
            Understanding
          </span>
        </div>

        <div className="rounded-[12px] bg-secondary-soft/50 border border-secondary-coral/40 p-2 flex flex-col items-center text-center gap-1">
          <img
            src="/images/Bibi.svg"
            alt="Bibi"
            className="w-7 h-7 object-contain"
          />
          <span className="font-mono text-xs font-extrabold text-secondary-coral-dark">
            +{celebratingGrant.xpByMap["analyzing-perspectives"]} EXP
          </span>
          <span className="text-[9px] font-bold text-muted-ink leading-none">
            Analyzing
          </span>
        </div>

        <div className="rounded-[12px] bg-primary-soft/60 border border-primary-indigo/30 p-2 flex flex-col items-center text-center gap-1">
          <img
            src="/images/Jupi.svg"
            alt="Jupi"
            className="w-7 h-7 object-contain"
          />
          <span className="font-mono text-xs font-extrabold text-primary-indigo">
            +{celebratingGrant.xpByMap.speaking} EXP
          </span>
          <span className="text-[9px] font-bold text-muted-ink leading-none">
            Speaking
          </span>
        </div>
      </div>
    </div>
  ) : null;

  if (variant === "mobile") {
    return (
      <>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="relative inline-flex items-center gap-1.5 font-headline font-extrabold text-xs uppercase tracking-wider text-deep-charcoal">
              <span className="relative inline-flex">
                <Trophy className="w-3.5 h-3.5 text-primary-indigo" />
                {hasClaimableQuest && (
                  <span
                    aria-label="Ada reward siap diklaim"
                    className="absolute -top-1 -left-1 w-2 h-2 rounded-full bg-red-500 ring-2 ring-pure-white"
                  />
                )}
              </span>
              Daily Quest
            </span>
            <span className="font-mono text-[11px] font-bold text-primary-indigo tabular-nums">
              {claimedCount}/{data.quests.length}
            </span>
          </div>
          {questCards}
        </div>
        {celebrationToast}
      </>
    );
  }

  return (
    <>
      <section className="rounded-[18px] border border-border-gray bg-pure-white overflow-hidden">
        {collapsible ? (
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-light-gray/60 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="relative w-9 h-9 rounded-[12px] bg-primary-soft border border-primary-indigo/15 flex items-center justify-center shrink-0">
                <Trophy className="w-4 h-4 text-primary-indigo" />
                {/* Red dot at top-left of icon when claimable while collapsed */}
                {hasClaimableQuest && !open && (
                  <span
                    aria-label="Ada reward siap diklaim"
                    className="absolute -top-0.5 -left-0.5 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-pure-white"
                  />
                )}
              </span>
              <div className="min-w-0">
                <h3 className="font-headline font-extrabold text-sm text-deep-charcoal leading-tight truncate">
                  Daily Quest
                </h3>
                <span className="font-mono text-xs font-semibold text-primary-indigo tabular-nums">
                  {claimedCount}/{data.quests.length} {t.rightSidebar.completedSuffix}
                </span>
              </div>
            </div>
            <span className="w-7 h-7 rounded-full bg-light-gray border border-border-gray flex items-center justify-center text-muted-ink shrink-0">
              {open ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>
        ) : (
          <div className="px-4 py-3.5 flex items-center justify-between">
            <h3 className="font-headline font-extrabold text-sm text-deep-charcoal">
              Daily Quest
            </h3>
            <span className="font-mono text-xs font-semibold text-primary-indigo tabular-nums">
              {claimedCount}/{data.quests.length}
            </span>
          </div>
        )}

        {(!collapsible || open) && (
          <div className="px-3.5 pb-3.5 pt-1">{questCards}</div>
        )}
      </section>
      {celebrationToast}
    </>
  );
}
