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
} from "lucide-react";
import type { ChallengeCompletionResult } from "@/lib/db";
import type { CompetencyAssessmentResult } from "@/lib/types";
import {
  LEARNING_MAPS,
  LEARNING_MAP_IDS,
  formatDurationMMSS,
  type LearningMapId,
} from "@/lib/progression";
import {
  AnimatedMascotTrio,
  Mascot,
} from "@/components/shared/AnimatedMascot";
import { soundManager } from "@/lib/sound";

interface ChallengeCompletedProps {
  result: ChallengeCompletionResult & {
    assessmentResults?: CompetencyAssessmentResult[];
    transcript?: string;
  };
}

type CompletionStep = "welldone" | "durations" | "rewards";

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
      onAnimationDone();
    }, 860);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(barTimer);
      window.clearTimeout(doneTimer);
    };
  }, [active, xpEarned, targetPercent, onAnimationDone]);

  const mascotImgClass =
    mapId === "understanding-problems"
      ? "h-10 w-auto"
      : mapId === "analyzing-perspectives"
      ? "w-10 h-auto"
      : "h-9 w-auto";

  return (
    <div className="rounded-[20px] border border-border-gray bg-pure-white shadow-card p-4 flex flex-col gap-3 animate-reward-pop">
      <div className="flex items-center gap-4">
        <div
          className={`w-14 h-14 rounded-full border-2 flex items-center justify-center p-2 shrink-0 ${def.theme.mascotBadgeBg}`}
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

export function ChallengeCompleted({ result }: ChallengeCompletedProps) {
  const router = useRouter();
  const [step, setStep] = useState<CompletionStep>("welldone");
  const [showWellDoneCta, setShowWellDoneCta] = useState(false);
  const [showDurationCta, setShowDurationCta] = useState(false);

  // Controls strictly sequential reveal of the 3 XP rewards (0 -> 1 -> 2 -> 3 done)
  const [unlockedRewardCount, setUnlockedRewardCount] = useState<number>(0);
  const [completedRewardCount, setCompletedRewardCount] = useState<number>(0);
  const [showInfoTip, setShowInfoTip] = useState(false);
  const [showLevelInfo, setShowLevelInfo] = useState(false);

  // Guard refs ensure celebration chimes play strictly once and never loop on re-renders
  const wellDonePlayedRef = useRef(false);
  const levelUpPlayedRef = useRef(false);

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

  function handleRewardCardDone(idx: number) {
    setCompletedRewardCount((prev) => Math.max(prev, idx + 1));
    if (idx < 2) {
      setUnlockedRewardCount((prev) => Math.max(prev, idx + 2));
    }
  }

  function handleBackToDiscover() {
    soundManager.play("buttonTap");
    router.push("/");
    router.refresh();
  }

  function handleOpenLearningMaps() {
    soundManager.play("buttonTap");
    router.push("/learning-maps");
    router.refresh();
  }

  const allRewardsDone = completedRewardCount >= 3;

  // Play elegant ascending Level Up chime once when Level Up banner reveals
  useEffect(() => {
    if (
      step === "rewards" &&
      allRewardsDone &&
      result.leveledUp &&
      !levelUpPlayedRef.current
    ) {
      levelUpPlayedRef.current = true;
      soundManager.play("levelUp");
    }
  }, [step, allRewardsDone, result.leveledUp]);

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
  // STEP 1: WELL DONE CELEBRATION
  // ============================================================================
  if (step === "welldone") {
    return (
      <div className="min-h-screen bg-pure-white flex items-center justify-center px-5 py-10 overflow-hidden">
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
      <div className="min-h-screen bg-pure-white flex items-center justify-center px-5 py-10">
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
    <div className="min-h-screen bg-pure-white flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-lg flex flex-col gap-6">
        {/* Minimal Clean Header + Info Tooltip */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-full bg-primary-soft text-primary-indigo flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </span>
            <h1 className="font-headline font-extrabold text-2xl sm:text-3xl text-deep-charcoal tracking-tight">
              XP Rewards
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
                  {result.isAiEvaluated
                    ? "XP dihitung langsung dari skor evaluasi AI pada masing-masing Learning Map."
                    : "XP sementara dihitung dari kelengkapan penyelesaian challenge. Evaluasi AI akan terhubung pada fase berikutnya."}
                </div>
              )}
            </div>
          </div>

          {result.alreadyAwarded && (
            <span className="px-2.5 py-1 rounded-full bg-warm-cream border border-border-gray text-[11px] font-bold text-muted-ink">
              Tercatat
            </span>
          )}
        </div>

        {/* Sequential XP Reward Cards (appear strictly one after another) */}
        <div className="flex flex-col gap-3">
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

        {/* Progress Toward Next Level + Level-Up Celebration */}
        {allRewardsDone && (
          <section className="animate-reward-pop rounded-[22px] border border-border-gray bg-warm-cream/70 p-5 flex flex-col gap-4">
            {result.leveledUp && (
              <div className="animate-celebrate-bounce rounded-[16px] bg-primary-indigo text-pure-white px-4 py-3.5 flex items-center justify-between gap-3 border-b-4 border-primary-indigo-dark">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-full bg-pure-white border-2 border-soft-yellow p-1.5 flex items-center justify-center shrink-0">
                    <Mascot
                      name="jupi"
                      motion="achievement"
                      className="h-7 w-auto"
                    />
                  </span>
                  <div>
                    <span className="font-headline font-extrabold text-xs uppercase tracking-wider text-mint-accent block">
                      Level Up!
                    </span>
                    <span className="font-headline font-extrabold text-lg leading-tight">
                      {result.levelBefore} → {result.levelAfter}
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-pure-white/15 font-mono text-xs font-bold">
                  <Award className="w-3.5 h-3.5 text-soft-yellow" />
                  Unlocked
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="font-headline font-extrabold text-base sm:text-lg text-deep-charcoal">
                  {levelEval.nextLevel
                    ? `Next Level: ${levelEval.nextLevel}`
                    : "Expert Level Unlocked"}
                </h2>

                <div
                  className="relative"
                  onMouseEnter={() => setShowLevelInfo(true)}
                  onMouseLeave={() => setShowLevelInfo(false)}
                >
                  <button
                    type="button"
                    onClick={() => setShowLevelInfo((v) => !v)}
                    aria-label="Syarat naik level"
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
                        ? `Butuh minimal ${levelEval.targetXpPerMap} XP dan rata-rata 3 challenge terakhir ≥ ${levelEval.targetQualityAvg} pada ketiga Learning Map secara terpisah.`
                        : "Kamu sudah mencapai level tertinggi di Scrolio."}
                    </div>
                  )}
                </div>
              </div>

              <span className="px-2.5 py-0.5 rounded-full bg-pure-white border border-border-gray font-headline font-bold text-xs text-deep-charcoal">
                {levelEval.currentLevel}
              </span>
            </div>

            {/* Per-map progress bars toward next level */}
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

            {/* Concise status notice (XP remaining vs consistency remaining) */}
            {!result.leveledUp && levelEval.nextLevel && (
              <p className="text-xs font-medium text-muted-ink leading-relaxed pt-1 border-t border-border-gray/70">
                {levelEval.statusMessage}
              </p>
            )}
          </section>
        )}

        {/* Final Actions */}
        {allRewardsDone && (
          <div className="animate-reward-pop flex flex-col sm:flex-row items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleBackToDiscover}
              className="w-full sm:flex-1 py-4 px-6 rounded-[18px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-base border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft inline-flex items-center justify-center gap-2.5 transition-all"
            >
              <Compass className="w-5 h-5" />
              <span>Back to Discover</span>
            </button>

            <button
              type="button"
              onClick={handleOpenLearningMaps}
              className="w-full sm:w-auto py-4 px-5 rounded-[18px] border-2 border-border-gray bg-pure-white hover:bg-warm-cream text-deep-charcoal font-headline font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Map className="w-4 h-4 text-primary-indigo" />
              <span>Learning Maps</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
