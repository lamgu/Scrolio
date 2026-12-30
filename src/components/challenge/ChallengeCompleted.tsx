"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Info,
  Map,
  Sparkles,
  X,
} from "lucide-react";
import type { ChallengeCompletionResult } from "@/lib/db";
import type { CompetencyAssessmentResult } from "@/lib/types";
import {
  LEARNING_MAPS,
  LEARNING_MAP_IDS,
  formatDurationMMSS,
  type LearningMapId,
} from "@/lib/progression";
import { getRankConfig } from "@/lib/rank-config";
import { RankBadge } from "@/components/rank/RankBadge";
import { XpIcon } from "@/components/shared/XpIcon";
import { StreakIcon } from "@/components/shared/StreakIcon";
import {
  AnimatedMascotTrio,
  Mascot,
} from "@/components/shared/AnimatedMascot";
import { soundManager } from "@/lib/sound";
import { markDailyQuestCelebrated } from "@/components/quests/DailyQuestPanel";
import { getStreakPendingAnimationKey } from "@/components/user/RightSidebar";
import { seedUnseenMapXpBeforeGain } from "@/lib/map-xp-sync";

export type ChallengeCompletionStep =
  | "welldone"
  | "durations"
  | "rewards"
  | "streak";

interface ChallengeCompletedProps {
  result: ChallengeCompletionResult & {
    assessmentResults?: CompetencyAssessmentResult[];
    transcript?: string;
  };
  previewMode?: {
    initialStep?: ChallengeCompletionStep;
    onClose: () => void;
  };
}

type CompletionStep = ChallengeCompletionStep;

const CONFETTI_PIECES = [
  { color: "#6258D9", left: "16%", top: "34%", tx: "-38px", ty: "-68px", rot: "-95deg", delay: "0ms", size: "w-2.5 h-2.5 rounded-full" },
  { color: "#FF826E", left: "28%", top: "24%", tx: "-22px", ty: "-84px", rot: "110deg", delay: "70ms", size: "w-3 h-1.5 rounded-sm" },
  { color: "#F5D66E", left: "42%", top: "18%", tx: "-10px", ty: "-72px", rot: "145deg", delay: "120ms", size: "w-2.5 h-2.5 rounded-full" },
  { color: "#AEE5CE", left: "58%", top: "18%", tx: "14px", ty: "-78px", rot: "-130deg", delay: "90ms", size: "w-3 h-1.5 rounded-sm" },
  { color: "#6258D9", left: "72%", top: "26%", tx: "28px", ty: "-76px", rot: "95deg", delay: "40ms", size: "w-2.5 h-2.5 rounded-full" },
  { color: "#FF826E", left: "84%", top: "36%", tx: "42px", ty: "-62px", rot: "-115deg", delay: "140ms", size: "w-2.5 h-2.5 rounded-sm" },
  { color: "#F5D66E", left: "22%", top: "52%", tx: "-48px", ty: "-44px", rot: "160deg", delay: "160ms", size: "w-2 h-2 rounded-full" },
  { color: "#AEE5CE", left: "78%", top: "50%", tx: "46px", ty: "-48px", rot: "-150deg", delay: "180ms", size: "w-2 h-2 rounded-full" },
];

/**
 * Single sequential XP Reward row with count-up XP animation & 0% -> target% progress bar fill.
 */
function SequentialXpRewardCard({
  mapId,
  xpEarned,
  targetPercent,
  currentXp,
  nextTargetXp,
  assessmentDetail,
  active,
  onAnimationDone,
}: {
  mapId: LearningMapId;
  xpEarned: number;
  targetPercent: number;
  currentXp: number;
  nextTargetXp: number;
  assessmentDetail?: CompetencyAssessmentResult;
  active: boolean;
  onAnimationDone: () => void;
}) {
  const def = LEARNING_MAPS[mapId];
  const [displayXp, setDisplayXp] = useState(0);
  const [barPercent, setBarPercent] = useState(0);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const onDoneRef = useRef(onAnimationDone);

  useEffect(() => {
    onDoneRef.current = onAnimationDone;
  }, [onAnimationDone]);

  useEffect(() => {
    if (!active) return;

    let rafId = 0;
    const durationMs = 620;
    const startTime = performance.now();

    function tick(now: number) {
      const t = Math.min(1, (now - startTime) / durationMs);
      // Ease-out cubic for smooth count-up
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayXp(Math.round(xpEarned * eased));
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setDisplayXp(xpEarned);
      }
    }

    rafId = window.requestAnimationFrame(tick);

    // Trigger CSS bar transition from 0% -> latest % right after mount
    const barTimer = window.setTimeout(() => {
      setBarPercent(targetPercent);
    }, 80);

    // Signal next reward card after count-up + bar fill completes
    const doneTimer = window.setTimeout(() => {
      onDoneRef.current();
    }, 860);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(barTimer);
      window.clearTimeout(doneTimer);
    };
  }, [active, xpEarned, targetPercent]);

  const mascotImgClass =
    mapId === "understanding-problems"
      ? "h-10 w-auto"
      : mapId === "analyzing-perspectives"
      ? "w-10 h-auto"
      : "h-9 w-auto";

  return (
    <div className="rounded-[18px] sm:rounded-[20px] border border-border-gray bg-pure-white shadow-card p-3 sm:p-4 flex flex-col gap-2 sm:gap-3 animate-reward-pop">
      <div className="flex items-center gap-3 sm:gap-4">
        <div
          className={`w-11 h-11 sm:w-14 sm:h-14 rounded-full border-2 flex items-center justify-center p-1.5 sm:p-2 shrink-0 ${def.theme.mascotBadgeBg}`}
        >
          <Mascot
            name={def.mascotKey}
            motion="progress"
            alt={`${def.mascotName} — ${def.name}`}
            className={mascotImgClass}
          />
        </div>

        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="font-headline font-extrabold text-sm sm:text-base text-deep-charcoal truncate block">
                {def.mascotName} — {def.name}
              </span>
            </div>

            <span
              className={`shrink-0 px-3 py-1 rounded-full font-mono text-xs sm:text-sm font-bold tabular-nums ${def.theme.pillBg} ${def.theme.pillText}`}
            >
              +{displayXp} XP
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex-1 h-2.5 rounded-full bg-light-gray overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${def.theme.barFill}`}
                style={{ width: `${barPercent}%` }}
              />
            </div>
            <span className="font-mono text-xs font-bold text-deep-charcoal tabular-nums w-10 text-right">
              {barPercent}%
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-muted-ink tabular-nums">
            <span>{currentXp.toLocaleString("id-ID")} XP</span>
            <div className="flex items-center gap-2">
              {nextTargetXp > 0 && (
                <span>Target {nextTargetXp.toLocaleString("id-ID")} XP</span>
              )}
              {assessmentDetail && assessmentDetail.criteria.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDetailsOpen((v) => !v)}
                  className="inline-flex items-center gap-0.5 font-headline font-bold text-primary-indigo hover:underline"
                >
                  <span>Rubrik</span>
                  {detailsOpen ? (
                    <ChevronUp className="w-3 h-3" />
                  ) : (
                    <ChevronDown className="w-3 h-3" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Expandable Structured AI Rubric Evidence & Feedback (collapsed by default for clean UI) */}
      {detailsOpen && assessmentDetail && (
        <div className="pt-3 border-t border-border-gray/80 flex flex-col gap-2 text-xs">
          {assessmentDetail.feedback && (
            <p className="text-deep-charcoal font-medium leading-relaxed">
              {assessmentDetail.feedback}
            </p>
          )}
          <div className="flex flex-col gap-1.5">
            {assessmentDetail.criteria.map((c, idx) => (
              <div
                key={idx}
                className="rounded-[12px] bg-light-gray/70 px-3 py-2 flex flex-col gap-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-headline font-bold text-deep-charcoal">
                    {c.name} ({c.weight}%)
                  </span>
                  <span className="font-mono font-bold text-primary-indigo tabular-nums">
                    {c.score}/100
                  </span>
                </div>
                <p className="text-[11px] text-muted-ink">{c.reason}</p>
                {c.evidence && (
                  <p className="text-[11px] text-subtle-ink italic">
                    &ldquo;{c.evidence}&rdquo;
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function ChallengeCompleted({
  result,
  previewMode,
}: ChallengeCompletedProps) {
  const router = useRouter();
  const [step, setStep] = useState<CompletionStep>(
    previewMode?.initialStep ?? "welldone"
  );
  const [showWellDoneCta, setShowWellDoneCta] = useState(false);
  const [showDurationCta, setShowDurationCta] = useState(false);

  // Controls strictly sequential reveal of the 3 XP rewards (0 -> 1 -> 2 -> 3 done)
  const [unlockedRewardCount, setUnlockedRewardCount] = useState<number>(0);
  const [completedRewardCount, setCompletedRewardCount] = useState<number>(0);
  const [showInfoTip, setShowInfoTip] = useState(false);
  const [showLevelInfo, setShowLevelInfo] = useState(false);
  const [streakIgnited, setStreakIgnited] = useState(false);
  const [showStreakCta, setShowStreakCta] = useState(false);

  // Guard refs ensure celebration chimes play strictly once and never loop on re-renders
  const wellDonePlayedRef = useRef(false);
  const levelUpPlayedRef = useRef(false);
  const streakSoundPlayedRef = useRef(false);

  // Record each map's pre-challenge XP baseline so opening any Learning Map later
  // smoothly animates the accumulated XP gains from all completed challenges!
  useEffect(() => {
    if (previewMode) return;
    if (!result.alreadyAwarded && result.snapshot?.userId && result.xpBefore) {
      seedUnseenMapXpBeforeGain(result.snapshot.userId, result.xpBefore);
    }
  }, [previewMode, result.alreadyAwarded, result.snapshot?.userId, result.xpBefore]);

  // Beat 1: Well Done celebration -> play celebration chime once + reveal Continue
  useEffect(() => {
    if (step !== "welldone") return;
    if (!wellDonePlayedRef.current) {
      wellDonePlayedRef.current = true;
      soundManager.play("wellDone");
    }
    const t = window.setTimeout(() => setShowWellDoneCta(true), 820);
    return () => window.clearTimeout(t);
  }, [step]);

  // Beat 2: 3 Duration cards slide in sequentially -> reveal Continue button
  useEffect(() => {
    if (step !== "durations") return;
    setShowDurationCta(false);
    const t = window.setTimeout(() => setShowDurationCta(true), 1080);
    return () => window.clearTimeout(t);
  }, [step]);

  // Beat 3: Kick off first XP reward card
  useEffect(() => {
    if (step !== "rewards") return;
    setUnlockedRewardCount(1);
    setCompletedRewardCount(0);
  }, [step]);

  // Beat 4: Dedicated Full-Screen Daily Streak Ignition Page choreography
  useEffect(() => {
    if (step !== "streak") return;
    setStreakIgnited(false);
    setShowStreakCta(false);

    if (
      !previewMode &&
      result.streakUpdate?.activityDate &&
      typeof window !== "undefined"
    ) {
      try {
        window.localStorage.setItem(
          getStreakPendingAnimationKey(result.streakUpdate.activityDate),
          "1"
        );
      } catch {
        // ignore storage errors
      }
    }

    const tIgnite = window.setTimeout(() => {
      setStreakIgnited(true);
      if (!streakSoundPlayedRef.current) {
        streakSoundPlayedRef.current = true;
        soundManager.play("levelUp");
      }
    }, 440);

    const tCta = window.setTimeout(() => {
      setShowStreakCta(true);
    }, 1150);

    return () => {
      window.clearTimeout(tIgnite);
      window.clearTimeout(tCta);
    };
  }, [step, result.streakUpdate?.activityDate]);

  function handleRewardCardDone(idx: number) {
    setCompletedRewardCount((prev) => Math.max(prev, idx + 1));
    if (idx < 2) {
      setUnlockedRewardCount((prev) => Math.max(prev, idx + 2));
    }
  }

  function handleBackToDiscover() {
    soundManager.play("buttonTap");
    if (previewMode) {
      previewMode.onClose();
      return;
    }
    router.push("/");
    router.refresh();
  }

  function handleOpenLearningMaps() {
    soundManager.play("buttonTap");
    if (previewMode) {
      previewMode.onClose();
      return;
    }
    router.push("/learning-maps");
    router.refresh();
  }

  function handleGoToRankUpgrade() {
    soundManager.play("buttonTap");
    if (previewMode) {
      previewMode.onClose();
      return;
    }
    router.push("/level");
    router.refresh();
  }

  const previewBanner = previewMode ? (
    <div className="fixed top-4 right-4 z-[90] flex items-center gap-2">
      <span className="px-3 py-1.5 rounded-full bg-deep-charcoal/90 text-soft-yellow font-mono text-[11px] font-bold shadow-md">
        ADMIN PREVIEW
      </span>
      <button
        type="button"
        onClick={previewMode.onClose}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-pure-white border border-border-gray hover:bg-secondary-soft text-deep-charcoal font-headline font-bold text-xs shadow-md transition-colors"
      >
        <X className="w-3.5 h-3.5" />
        <span>Tutup Preview</span>
      </button>
    </div>
  ) : null;

  const allRewardsDone = completedRewardCount >= 3;
  const hasStreakIgnitionStep = Boolean(result.streakUpdate?.litNow);
  const canUpgradeRank = Boolean(
    result.levelEvaluation.eligibleForLevelUp && result.levelEvaluation.nextLevel
  );

  // Play gentle celebratory cue once when Rank Upgrade becomes unlocked
  useEffect(() => {
    if (
      step === "rewards" &&
      allRewardsDone &&
      canUpgradeRank &&
      !levelUpPlayedRef.current
    ) {
      levelUpPlayedRef.current = true;
      soundManager.play("levelUp");
    }
  }, [step, allRewardsDone, canUpgradeRank]);

  const durationItems: {
    mapId: LearningMapId;
    seconds: number;
  }[] = [
    {
      mapId: "understanding-problems",
      seconds: result.stageDurations.stage1Sec,
    },
    {
      mapId: "analyzing-perspectives",
      seconds: result.stageDurations.stage2Sec,
    },
    {
      mapId: "speaking",
      seconds: result.stageDurations.stage3Sec,
    },
  ];

  const levelEval = result.levelEvaluation;

  // ============================================================================
  // STEP 4: DEDICATED FULL-SCREEN DAILY STREAK IGNITION PAGE
  // ============================================================================
  if (step === "streak" && result.streakUpdate) {
    const su = result.streakUpdate;
    const shownCount = streakIgnited ? su.currentStreak : su.previousStreak;

    return (
      <div className="h-[100dvh] sm:h-auto sm:min-h-screen w-full bg-pure-white flex flex-col items-center justify-center px-4 sm:px-5 py-5 sm:py-10 overflow-hidden">
        {previewBanner}
        <div className="w-full max-w-[440px] flex flex-col items-center text-center gap-5 sm:gap-7">
          {/* Giant Center Flame Emblem with Ignition Burst */}
          <div className="relative flex items-center justify-center w-36 h-36 sm:w-44 sm:h-44">
            {/* Ambient radial glow that blooms on ignition */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 rounded-full blur-3xl transition-all duration-700 ${
                streakIgnited
                  ? "bg-secondary-coral/40 scale-110 opacity-100"
                  : "bg-border-gray/30 scale-75 opacity-40"
              }`}
            />

            {/* Expanding ring burst on ignition */}
            {streakIgnited && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-4 rounded-full border-4 border-secondary-coral/70 animate-streak-ring"
              />
            )}

            {/* Subtle celebration confetti when ignited */}
            {streakIgnited &&
              CONFETTI_PIECES.map((c, idx) => (
                <span
                  key={idx}
                  aria-hidden="true"
                  className={`pointer-events-none absolute ${c.size} animate-confetti-burst`}
                  style={
                    {
                      backgroundColor:
                        idx % 2 === 0 ? "#FF826E" : "#F5D66E",
                      left: c.left,
                      top: c.top,
                      animationDelay: c.delay,
                      "--tx": c.tx,
                      "--ty": c.ty,
                      "--rot": c.rot,
                    } as CSSProperties
                  }
                />
              ))}

            {/* Flame Container */}
            <div
              className={`relative z-10 w-32 h-32 rounded-full border-4 flex items-center justify-center transition-all duration-500 ${
                streakIgnited
                  ? "bg-warm-cream border-secondary-coral shadow-soft"
                  : "bg-light-gray/80 border-border-gray"
              }`}
            >
              <StreakIcon
                inactive={!streakIgnited}
                className={`w-16 h-20 ${
                  streakIgnited ? "animate-streak-ignite" : ""
                }`}
              />
            </div>
          </div>

          {/* Streak Counter & Title */}
          <div className="flex flex-col items-center gap-1.5">
            <span
              className={`font-headline font-extrabold text-6xl sm:text-7xl tabular-nums leading-none transition-all duration-500 ${
                streakIgnited
                  ? "text-secondary-coral-dark scale-105"
                  : "text-muted-ink scale-95"
              }`}
            >
              {shownCount}
            </span>
            <h1 className="font-headline font-extrabold text-2xl sm:text-3xl text-deep-charcoal tracking-tight">
              Hari Streak!
            </h1>
          </div>

          {/* 7-Day Weekly Calendar Strip (Today's tile ignites live!) */}
          <div className="w-full rounded-[22px] border border-border-gray bg-warm-cream/65 p-4">
            <div className="grid grid-cols-7 gap-2 text-center">
              {su.weekDays.map((day) => {
                const isLitToday = day.isToday && streakIgnited;
                const isPastDone = !day.isToday && day.isCompleted;

                return (
                  <div
                    key={day.dateKey}
                    className="flex flex-col items-center gap-1.5"
                  >
                    <span className="font-headline font-bold text-[11px] text-muted-ink">
                      {day.label}
                    </span>
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center font-headline text-xs font-bold transition-all duration-500 ${
                        isLitToday
                          ? "bg-secondary-coral text-deep-charcoal ring-4 ring-secondary-coral/25 animate-reward-pop"
                          : isPastDone
                          ? "bg-primary-indigo text-pure-white"
                          : day.isToday
                          ? "bg-pure-white border-2 border-dashed border-secondary-coral/60 text-muted-ink"
                          : "bg-pure-white border border-border-gray text-subtle-ink"
                      }`}
                    >
                      {isLitToday || isPastDone ? (
                        <Check className="w-4 h-4" strokeWidth={3} />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-border-gray" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Actions */}
          <div
            className={`w-full flex flex-col gap-2.5 transition-all duration-500 ${
              showStreakCta
                ? "opacity-100 translate-y-0"
                : "opacity-0 translate-y-3 pointer-events-none"
            }`}
          >
            {canUpgradeRank && levelEval.nextLevel && (
              <button
                type="button"
                onClick={handleGoToRankUpgrade}
                className="w-full py-3.5 px-6 rounded-[18px] bg-soft-yellow hover:brightness-95 text-deep-charcoal font-headline font-extrabold text-sm border-b-4 border-deep-charcoal/20 inline-flex items-center justify-center gap-2 transition-all"
              >
                <Award className="w-4 h-4" />
                <span>Tingkatkan Rank</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={handleBackToDiscover}
              className="w-full py-4 px-6 rounded-[18px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-base border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft inline-flex items-center justify-center gap-2.5 transition-all"
            >
              <Compass className="w-5 h-5" />
              <span>Back to Discover</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // STEP 1: WELL DONE CELEBRATION
  // ============================================================================
  if (step === "welldone") {
    return (
      <div className="h-[100dvh] sm:h-auto sm:min-h-screen bg-pure-white flex items-center justify-center px-5 py-6 sm:py-10 overflow-hidden">
        {previewBanner}
        <div className="relative w-full max-w-md flex flex-col items-center text-center gap-8">
          {/* Lightweight Scrolio Confetti Burst */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-visible"
          >
            {CONFETTI_PIECES.map((c, i) => (
              <span
                key={i}
                className={`absolute animate-confetti-piece ${c.size}`}
                style={
                  {
                    backgroundColor: c.color,
                    left: c.left,
                    top: c.top,
                    animationDelay: c.delay,
                    "--tx": c.tx,
                    "--ty": c.ty,
                    "--rot": c.rot,
                  } as CSSProperties
                }
              />
            ))}
          </div>

          <div className="flex flex-col items-center gap-6">
            <AnimatedMascotTrio size="lg" motion="welldone" />

            <h1 className="font-headline font-extrabold text-4xl sm:text-5xl text-deep-charcoal tracking-tight animate-question-in">
              Well Done!
            </h1>
          </div>

          <div
            className={`w-full max-w-xs transition-all duration-400 ${
              showWellDoneCta
                ? "opacity-100 translate-y-0"
                : "opacity-0 translate-y-3 pointer-events-none"
            }`}
          >
            <button
              type="button"
              onClick={() => {
                soundManager.play("buttonTap");
                setStep("durations");
              }}
              className="w-full py-4 px-6 rounded-[18px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-base border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft inline-flex items-center justify-center gap-2.5 transition-all"
            >
              <span>Continue</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // STEP 2: CHALLENGE DURATION SUMMARY (3 cards sliding left -> right sequentially)
  // ============================================================================
  if (step === "durations") {
    return (
      <div className="h-[100dvh] overflow-hidden sm:h-auto sm:min-h-screen bg-pure-white flex items-center justify-center px-4 sm:px-5 py-6 sm:py-10">
        {previewBanner}
        <div className="w-full max-w-md flex flex-col items-center gap-7">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-full bg-primary-soft text-primary-indigo flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </span>
            <h1 className="font-headline font-extrabold text-2xl sm:text-3xl text-deep-charcoal tracking-tight">
              Challenge Duration
            </h1>
          </div>

          <div className="w-full flex flex-col gap-3.5">
            {durationItems.map((item, idx) => {
              const def = LEARNING_MAPS[item.mapId];
              const mascotImgClass =
                item.mapId === "understanding-problems"
                  ? "h-10 w-auto"
                  : item.mapId === "analyzing-perspectives"
                  ? "w-10 h-auto"
                  : "h-9 w-auto";

              return (
                <div
                  key={item.mapId}
                  style={{ animationDelay: `${idx * 280}ms` }}
                  className={`animate-slide-in-left rounded-[18px] border-2 ${def.theme.softBorder} ${def.theme.softSurface} px-4 py-3.5 flex items-center justify-between gap-3.5`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-12 h-12 rounded-full border bg-pure-white flex items-center justify-center p-1.5 shrink-0 ${def.theme.softBorder}`}
                    >
                      <img
                        src={def.mascotSrc}
                        alt={`${def.mascotName} — ${def.name}`}
                        className={`object-contain select-none ${mascotImgClass}`}
                      />
                    </div>

                    <span className="font-headline font-extrabold text-sm sm:text-base text-deep-charcoal truncate">
                      {def.name}
                    </span>
                  </div>

                  <span
                    className={`shrink-0 px-3.5 py-1.5 rounded-full font-mono text-sm font-bold tabular-nums ${def.theme.pillBg} ${def.theme.pillText}`}
                  >
                    {formatDurationMMSS(item.seconds)}
                  </span>
                </div>
              );
            })}
          </div>

          <div
            className={`w-full max-w-xs pt-1 transition-all duration-400 ${
              showDurationCta
                ? "opacity-100 translate-y-0"
                : "opacity-0 translate-y-3 pointer-events-none"
            }`}
          >
            <button
              type="button"
              onClick={() => {
                soundManager.play("buttonTap");
                setStep("rewards");
              }}
              className="w-full py-4 px-6 rounded-[18px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-base border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft inline-flex items-center justify-center gap-2.5 transition-all"
            >
              <span>Continue</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // STEP 3: SEQUENTIAL XP REWARDS + NEXT LEVEL PROGRESS + RETURN TO DISCOVER
  // ============================================================================
  return (
    <div className="h-[100dvh] overflow-hidden sm:h-auto sm:min-h-screen sm:overflow-visible bg-pure-white flex items-center justify-center px-4 sm:px-5 py-4 sm:py-10">
      {previewBanner}
      <div className="w-full max-w-lg h-full sm:h-auto flex flex-col justify-between sm:justify-start gap-3 sm:gap-6">
        {/* Minimal Clean Header + Info Tooltip */}
        <div className="shrink-0 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <XpIcon className="w-9 h-9" />
            <h1 className="font-headline font-extrabold text-2xl sm:text-3xl text-deep-charcoal tracking-tight">
              {result.isRetry ? "Penilaian AI" : "XP Rewards"}
            </h1>

            <div
              className="relative"
              onMouseEnter={() => setShowInfoTip(true)}
              onMouseLeave={() => setShowInfoTip(false)}
            >
              <button
                type="button"
                onClick={() => setShowInfoTip((v) => !v)}
                aria-label="Informasi perhitungan XP"
                className="w-7 h-7 rounded-full border border-border-gray bg-pure-white hover:bg-primary-soft text-muted-ink hover:text-primary-indigo flex items-center justify-center transition-colors"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
              {showInfoTip && (
                <div
                  role="tooltip"
                  className="absolute left-0 top-9 z-40 w-64 rounded-[14px] bg-deep-charcoal text-pure-white px-3.5 py-2.5 text-xs leading-relaxed shadow-lg"
                >
                  {result.isRetry
                    ? "Mode Retry tidak menambah EXP karena tantangan ini sudah pernah diselesaikan. Kamu tetap mendapatkan skor dan evaluasi AI lengkap."
                    : result.isAiEvaluated
                    ? "XP dihitung langsung dari skor evaluasi AI pada masing-masing Learning Map."
                    : "XP sementara dihitung dari kelengkapan penyelesaian challenge. Evaluasi AI akan terhubung pada fase berikutnya."}
                </div>
              )}
            </div>
          </div>

          {result.isRetry ? (
            <span className="px-2.5 py-1 rounded-full bg-warning-soft border border-soft-yellow text-[11px] font-headline font-bold text-deep-charcoal">
              Retry · +0 XP
            </span>
          ) : (
            result.alreadyAwarded && (
              <span className="px-2.5 py-1 rounded-full bg-warm-cream border border-border-gray text-[11px] font-bold text-muted-ink">
                Tercatat
              </span>
            )
          )}
        </div>

        {/* Scroll-safe middle content on mobile when rubric accordion opens; fits cleanly without scroll by default */}
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar sm:overflow-visible flex flex-col justify-center gap-2.5 sm:gap-6">
        {result.isRetry && (
          <div className="rounded-[14px] border border-soft-yellow bg-warning-soft/65 px-3.5 py-2 flex items-center gap-2 text-xs font-headline font-bold text-deep-charcoal">
            <Info className="w-4 h-4 shrink-0" />
            <span>Retry · Penilaian AI saja (+0 XP)</span>
          </div>
        )}

        {/* Sequential XP Reward Cards (appear strictly one after another) */}
        <div className="flex flex-col gap-2 sm:gap-3">
          {LEARNING_MAP_IDS.map((mapId, idx) => {
            if (unlockedRewardCount < idx + 1) return null;
            const mapInfo = levelEval.perMap[mapId];
            const detail = result.assessmentResults?.find(
              (r) => r.competency === mapId
            );
            return (
              <SequentialXpRewardCard
                key={mapId}
                mapId={mapId}
                xpEarned={result.xpEarned[mapId]}
                targetPercent={mapInfo.xpProgressPercent}
                currentXp={result.xpAfter[mapId]}
                nextTargetXp={mapInfo.nextLevelTargetXp}
                assessmentDetail={detail}
                active={unlockedRewardCount >= idx + 1}
                onAnimationDone={() => handleRewardCardDone(idx)}
              />
            );
          })}
        </div>

        {/* Newly Completed Daily Quest — XP for All Celebration Card */}
        {allRewardsDone &&
          result.completedDailyQuests &&
          result.completedDailyQuests.length > 0 && (
            <div className="flex flex-col gap-3">
              {result.completedDailyQuests.map((grant) => {
                markDailyQuestCelebrated(grant.idempotencyKey);
                return (
                  <section
                    key={grant.idempotencyKey}
                    className="animate-reward-pop rounded-[22px] border-2 border-mint-accent bg-tertiary-soft/45 p-4 sm:p-5 flex flex-col items-center text-center gap-3.5"
                  >
                    <div className="flex flex-col items-center gap-1">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-pure-white border border-mint-accent font-mono text-[10px] font-extrabold uppercase tracking-widest text-mint-dark">
                        <Sparkles className="w-3 h-3" />
                        Quest Completed!
                      </span>
                      <h3 className="font-headline font-extrabold text-base text-deep-charcoal">
                        {grant.title}
                      </h3>
                    </div>

                    <div className="w-full grid grid-cols-3 gap-2">
                      <div className="rounded-[14px] bg-warm-cream border border-soft-yellow/70 p-2.5 flex flex-col items-center gap-1">
                        <img
                          src="/images/tilo.svg"
                          alt="Tilo"
                          className="w-8 h-8 object-contain"
                        />
                        <span className="font-mono text-xs sm:text-sm font-extrabold text-deep-charcoal">
                          +{grant.xpByMap["understanding-problems"]} EXP
                        </span>
                        <span className="text-[10px] font-bold text-muted-ink">
                          Understanding
                        </span>
                      </div>

                      <div className="rounded-[14px] bg-secondary-soft/50 border border-secondary-coral/40 p-2.5 flex flex-col items-center gap-1">
                        <img
                          src="/images/bibi.svg"
                          alt="Bibi"
                          className="w-8 h-8 object-contain"
                        />
                        <span className="font-mono text-xs sm:text-sm font-extrabold text-secondary-coral-dark">
                          +{grant.xpByMap["analyzing-perspectives"]} EXP
                        </span>
                        <span className="text-[10px] font-bold text-muted-ink">
                          Analyzing
                        </span>
                      </div>

                      <div className="rounded-[14px] bg-primary-soft/60 border border-primary-indigo/30 p-2.5 flex flex-col items-center gap-1">
                        <img
                          src="/images/jupi.svg"
                          alt="Jupi"
                          className="w-8 h-8 object-contain"
                        />
                        <span className="font-mono text-xs sm:text-sm font-extrabold text-primary-indigo">
                          +{grant.xpByMap.speaking} EXP
                        </span>
                        <span className="text-[10px] font-bold text-muted-ink">
                          Speaking
                        </span>
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>
          )}

        {/* Progress Toward Next Rank — only shows Rank Ready redirect here if Streak Page isn't next */}
        {allRewardsDone && canUpgradeRank && levelEval.nextLevel && !hasStreakIgnitionStep ? (
          <section className="animate-celebrate-bounce rounded-[24px] border-2 border-primary-indigo bg-primary-soft/60 p-5 flex flex-col items-center text-center gap-4 shadow-soft">
            <div className="flex items-center gap-3">
              <RankBadge rank={levelEval.currentLevel} size="sm" />
              <ArrowRight className="w-4 h-4 text-primary-indigo" />
              <RankBadge rank={levelEval.nextLevel} size="md" />
            </div>

            <div className="flex flex-col gap-0.5">
              <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-primary-indigo">
                Rank Ready
              </span>
              <h2 className="font-headline font-extrabold text-xl text-deep-charcoal">
                {getRankConfig(levelEval.nextLevel).name} — Level{" "}
                {getRankConfig(levelEval.nextLevel).level}
              </h2>
            </div>

            <button
              type="button"
              onClick={handleGoToRankUpgrade}
              className="w-full py-4 px-6 rounded-[18px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-base border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft inline-flex items-center justify-center gap-2.5 transition-all"
            >
              <Award className="w-5 h-5 text-soft-yellow" />
              <span>Tingkatkan Rank</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </section>
        ) : (
          allRewardsDone && (
            <section className="animate-reward-pop rounded-[20px] sm:rounded-[22px] border border-border-gray bg-warm-cream/70 p-3.5 sm:p-5 flex flex-col gap-2.5 sm:gap-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="font-headline font-extrabold text-base sm:text-lg text-deep-charcoal">
                    {levelEval.nextLevel
                      ? `Next Rank: ${getRankConfig(levelEval.nextLevel).name}`
                      : "Luminary Rank Unlocked"}
                  </h2>

                  <div
                    className="relative"
                    onMouseEnter={() => setShowLevelInfo(true)}
                    onMouseLeave={() => setShowLevelInfo(false)}
                  >
                    <button
                      type="button"
                      onClick={() => setShowLevelInfo((v) => !v)}
                      aria-label="Syarat naik rank"
                      className="w-6 h-6 rounded-full border border-border-gray bg-pure-white hover:bg-primary-soft text-muted-ink hover:text-primary-indigo flex items-center justify-center transition-colors"
                    >
                      <Info className="w-3 h-3" />
                    </button>
                    {showLevelInfo && (
                      <div
                        role="tooltip"
                        className="absolute right-0 sm:left-0 top-8 z-40 w-64 rounded-[14px] bg-deep-charcoal text-pure-white px-3.5 py-2.5 text-xs leading-relaxed shadow-lg"
                      >
                        {levelEval.nextLevel
                          ? `Setiap Learning Map membutuhkan minimal ${levelEval.targetXpPerMap} XP untuk naik ke ${getRankConfig(levelEval.nextLevel).name}.`
                          : "Kamu sudah mencapai Rank tertinggi di Scrolio."}
                      </div>
                    )}
                  </div>
                </div>

                <span className="px-2.5 py-0.5 rounded-full bg-pure-white border border-border-gray font-headline font-bold text-xs text-deep-charcoal">
                  {getRankConfig(levelEval.currentLevel).name}
                </span>
              </div>

              {/* Per-map progress bars toward next Rank */}
              <div className="flex flex-col gap-3">
                {LEARNING_MAP_IDS.map((mapId) => {
                  const def = LEARNING_MAPS[mapId];
                  const info = levelEval.perMap[mapId];
                  return (
                    <div key={mapId} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-headline font-bold text-deep-charcoal flex items-center gap-1.5">
                          {info.xpMetForNextLevel && (
                            <span className="w-4 h-4 rounded-full bg-mint-accent text-mint-dark inline-flex items-center justify-center">
                              <Check className="w-2.5 h-2.5" strokeWidth={3} />
                            </span>
                          )}
                          {def.name}
                        </span>
                        <span className="font-mono font-semibold text-muted-ink tabular-nums">
                          {info.currentXp.toLocaleString("id-ID")}
                          {levelEval.nextLevel
                            ? ` / ${info.nextLevelTargetXp.toLocaleString("id-ID")} XP`
                            : " XP"}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-pure-white border border-border-gray/60 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-[width] duration-700 ${def.theme.barFill}`}
                          style={{ width: `${info.xpProgressPercent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {levelEval.nextLevel && (
                <p className="hidden sm:block text-xs font-medium text-muted-ink leading-relaxed pt-1 border-t border-border-gray/70">
                  {levelEval.statusMessage}
                </p>
              )}
            </section>
          )
        )}
        </div>

        {/* Final Actions on Rewards Step: advance to dedicated Streak Ignition Page if streak lit today! */}
        {allRewardsDone && (
          <div className="shrink-0 animate-reward-pop flex flex-row items-center gap-2 sm:gap-3 pt-1">
            {hasStreakIgnitionStep ? (
              <button
                type="button"
                onClick={() => {
                  soundManager.play("buttonTap");
                  setStep("streak");
                }}
                className="w-full py-3.5 sm:py-4 px-5 sm:px-6 rounded-[16px] sm:rounded-[18px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-sm sm:text-base border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft inline-flex items-center justify-center gap-2.5 transition-all"
              >
                <StreakIcon className="w-5 h-5" />
                <span>Continue</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleBackToDiscover}
                  className="flex-1 py-3 sm:py-4 px-4 sm:px-6 rounded-[16px] sm:rounded-[18px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-sm sm:text-base border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft inline-flex items-center justify-center gap-2 transition-all"
                >
                  <Compass className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                  <span className="truncate">Back to Discover</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenLearningMaps}
                  className="py-3 sm:py-4 px-3.5 sm:px-5 rounded-[16px] sm:rounded-[18px] border-2 border-border-gray bg-pure-white hover:bg-warm-cream text-deep-charcoal font-headline font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 sm:gap-2 shrink-0 transition-colors"
                >
                  <Map className="w-4 h-4 text-primary-indigo shrink-0" />
                  <span>Maps</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
