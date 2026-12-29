"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Layers,
  Map,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  Wand2,
  X,
} from "lucide-react";
import {
  RANK_TIERS,
  getRankConfig,
  type RankId,
} from "@/lib/rank-config";
import {
  LEARNING_MAPS,
  LEARNING_MAP_IDS,
  evaluateLevelProgression,
  resolveLearningMapNodes,
  type LearningMapId,
} from "@/lib/progression";
import type { ChallengeCompletionResult } from "@/lib/db";
import type { CompetencyAssessmentResult } from "@/lib/types";
import { RankBadge } from "@/components/rank/RankBadge";
import { XpIcon } from "@/components/shared/XpIcon";
import { JupiLoader } from "@/components/shared/JupiLoader";
import { useWaveTransition } from "@/components/shared/WaveTransitionProvider";
import {
  Mascot,
  type MascotMotionState,
} from "@/components/shared/AnimatedMascot";
import type { MascotKey } from "@/components/shared/ScrolioMascot";
import {
  ChallengeMascot,
  type ChallengeMascotName,
  type ChallengeMascotState,
} from "@/components/challenge/ChallengeMascot";
import {
  ChallengeCompleted,
  type ChallengeCompletionStep,
} from "@/components/challenge/ChallengeCompleted";
import { LearningPathCanvas } from "@/components/learning-maps/LearningPathCanvas";
import { MapVerticalProgressBar } from "@/components/learning-maps/MapVerticalProgressBar";
import { soundManager, type SoundEffectId } from "@/lib/sound";

type LabTab =
  | "rank"
  | "maps"
  | "challenge"
  | "transitions"
  | "mascots"
  | "sounds";

type FlipStage = "idle" | "flip-out" | "flip-in-prep" | "flip-in";

interface AdminAnimationLabModalProps {
  open: boolean;
  onClose: () => void;
}

const RANK_TRANSITIONS: { from: RankId; to: RankId }[] = [
  { from: "Beginner", to: "Developing" },
  { from: "Developing", to: "Intermediate" },
  { from: "Intermediate", to: "Advanced" },
  { from: "Advanced", to: "Expert" },
];

const SOUND_LIST: { id: SoundEffectId; label: string; desc: string }[] = [
  {
    id: "challengeStart",
    label: "Challenge Start",
    desc: "Soft activation chime saat mulai tantangan",
  },
  {
    id: "stageComplete",
    label: "Stage Complete",
    desc: "Success chime saat tahap / map unlock / claim quest",
  },
  {
    id: "wellDone",
    label: "Well Done!",
    desc: "Celebration triad chime saat selesai 3 tahap",
  },
  {
    id: "levelUp",
    label: "Level Up / Streak",
    desc: "Ascending chime saat Naik Rank & Daily Streak menyala",
  },
  {
    id: "buttonTap",
    label: "Button Tap",
    desc: "Tactile click halus pada CTA utama",
  },
];

function buildDummyCompletionResult(): ChallengeCompletionResult & {
  assessmentResults: CompetencyAssessmentResult[];
} {
  const xpAfter: Record<LearningMapId, number> = {
    "understanding-problems": 315,
    "analyzing-perspectives": 318,
    speaking: 315,
  };

  const levelEvaluation = evaluateLevelProgression({
    currentLevel: "Beginner",
    xpByMap: xpAfter,
    recentScoresByMap: {
      "understanding-problems": [85, 82, 80],
      "analyzing-perspectives": [78, 80, 79],
      speaking: [90, 84, 82],
    },
  });

  const buildMapSnap = (mapId: LearningMapId) => {
    const resolved = resolveLearningMapNodes(mapId, [], xpAfter[mapId]);
    return {
      mapId,
      totalXp: xpAfter[mapId],
      completedNodeIds: [],
      nodes: resolved.nodes,
      currentNodeId: resolved.currentNodeId,
      pathCompletionPercent: resolved.pathCompletionPercent,
      completedCount: resolved.completedCount,
      totalCount: resolved.totalCount,
      xpProgressPercent: levelEvaluation.perMap[mapId].xpProgressPercent,
      nextLevelTargetXp: levelEvaluation.perMap[mapId].nextLevelTargetXp,
    };
  };

  const today = new Date().toISOString().slice(0, 10);
  const weekLabels = ["S", "S", "R", "K", "J", "S", "M"];

  return {
    alreadyAwarded: false,
    historyId: "preview_history_admin",
    challengeId: "preview_challenge_admin",
    isAiEvaluated: true,
    evaluationSource: "ai_assessment",
    stageDurations: {
      stage1Sec: 135,
      stage2Sec: 192,
      stage3Sec: 94,
    },
    scores: {
      "understanding-problems": 85,
      "analyzing-perspectives": 78,
      speaking: 90,
    },
    xpBefore: {
      "understanding-problems": 230,
      "analyzing-perspectives": 240,
      speaking: 225,
    },
    xpEarned: {
      "understanding-problems": 85,
      "analyzing-perspectives": 78,
      speaking: 90,
    },
    xpAfter,
    levelBefore: "Beginner",
    levelAfter: "Beginner",
    leveledUp: false,
    levelEvaluation,
    streakUpdate: {
      currentStreak: 5,
      previousStreak: 4,
      longestStreak: 7,
      litNow: true,
      activityDate: today,
      weekDays: weekLabels.map((label, i) => ({
        dateKey: `2026-12-2${i + 1}`,
        label,
        isToday: i === 4,
        isCompleted: i <= 4,
        isFuture: i > 4,
      })),
    },
    completedDailyQuests: [
      {
        questId: "preview_dq_1",
        title: "Complete 2 Feeds",
        rewardXpPerMap: 30,
        totalRewardXp: 90,
        periodKey: "preview",
        idempotencyKey: "preview_dq_key",
        grantedAt: new Date().toISOString(),
        xpByMap: {
          "understanding-problems": 30,
          "analyzing-perspectives": 30,
          speaking: 30,
        },
      },
    ],
    snapshot: {
      userId: "admin_preview",
      currentLevel: "Beginner",
      totalXp: 948,
      xpByMap: xpAfter,
      completedChallengeCount: 6,
      availableChallengeIds: [],
      maps: {
        "understanding-problems": buildMapSnap("understanding-problems"),
        "analyzing-perspectives": buildMapSnap("analyzing-perspectives"),
        speaking: buildMapSnap("speaking"),
      },
      levelEvaluation,
    },
    assessmentResults: [
      {
        competency: "understanding-problems",
        score: 85,
        feedback:
          "Berhasil mengidentifikasi inti masalah dan penyebab utama secara jelas dan runtut.",
        criteria: [
          {
            name: "Problem Identification",
            weight: 30,
            score: 90,
            reason: "Inti persoalan dipaparkan akurat.",
            evidence: "Masalah utama terletak pada ketimpangan akses informasi.",
            missing: "",
          },
          {
            name: "Causes & Impact",
            weight: 70,
            score: 83,
            reason: "Penyebab dan dampak ke masyarakat dijelaskan cukup mendalam.",
            evidence: "Dampaknya dirasakan oleh konsumen dan pelaku usaha kecil.",
            missing: "Bisa menambahkan dampak jangka panjang.",
          },
        ],
      },
      {
        competency: "analyzing-perspectives",
        score: 78,
        feedback:
          "Sudah melihat dua sudut pandang berbeda dengan argumen yang logis.",
        criteria: [
          {
            name: "Diversity of Perspectives",
            weight: 50,
            score: 80,
            reason: "Mempertimbangkan sudut pandang publik dan pembuat kebijakan.",
            evidence: "Dari sisi regulator, pengawasan dibutuhkan untuk menjaga stabilitas.",
            missing: "",
          },
          {
            name: "Argument & Conclusion",
            weight: 50,
            score: 76,
            reason: "Kesimpulan selaras dengan alasan yang diberikan.",
            evidence: "Oleh karena itu, transparansi harga menjadi solusi paling realistis.",
            missing: "Tambahkan contoh data pendukung.",
          },
        ],
      },
      {
        competency: "speaking",
        score: 90,
        feedback:
          "Penyampaian lisan terstruktur, percaya diri, dan konsisten dengan analisis tertulis.",
        criteria: [
          {
            name: "Structure & Clarity",
            weight: 50,
            score: 92,
            reason: "Alur pembuka, isi, dan penutup sangat mudah diikuti.",
            evidence: "Pertama saya soroti masalah utamanya, lalu sudut pandang lain.",
            missing: "",
          },
          {
            name: "Consistency",
            weight: 50,
            score: 88,
            reason: "Poin utama selaras dengan jawaban tahap 1 dan 2.",
            evidence: "Kesimpulan saya tetap menekankan transparansi akses pasar.",
            missing: "",
          },
        ],
      },
    ],
  };
}

export function AdminAnimationLabModal({
  open,
  onClose,
}: AdminAnimationLabModalProps) {
  const { triggerWavePreview } = useWaveTransition();
  const [activeTab, setActiveTab] = useState<LabTab>("rank");

  // ── TAB 1: RANK 3D FLIP SANDBOX ────────────────────────────────────────────
  const [transitionIdx, setTransitionIdx] = useState(0);
  const selectedTransition = RANK_TRANSITIONS[transitionIdx];
  const [displayedRank, setDisplayedRank] = useState<RankId>(
    selectedTransition.from
  );
  const [flipStage, setFlipStage] = useState<FlipStage>("idle");
  const [rankUpgraded, setRankUpgraded] = useState(false);
  const [rankBarPct, setRankBarPct] = useState(100);
  const rankTimersRef = useRef<number[]>([]);

  // ── TAB 2: LEARNING MAPS LIVE CATCH-UP SANDBOX ─────────────────────────────
  const [simMapId, setSimMapId] = useState<LearningMapId>(
    "understanding-problems"
  );
  const [simMapXp, setSimMapXp] = useState(0);
  const [simAnimating, setSimAnimating] = useState(false);
  const [simGainBadge, setSimGainBadge] = useState<number | null>(null);
  const [simNewlyUnlocked, setSimNewlyUnlocked] = useState<Set<string>>(
    () => new Set()
  );
  const mapRafRef = useRef<number>(0);
  const mapBadgeTimerRef = useRef<number>(0);

  // ── TAB 3: FULLSCREEN CHALLENGE COMPLETED PREVIEW ──────────────────────────
  const [challengePreviewStep, setChallengePreviewStep] =
    useState<ChallengeCompletionStep | null>(null);
  const [challengePreviewKey, setChallengePreviewKey] = useState(0);
  const dummyCompletion = useMemo(() => buildDummyCompletionResult(), []);

  // ── TAB 4: QUEST TOAST & FLYING ORB ────────────────────────────────────────
  const [questToastOpen, setQuestToastOpen] = useState(false);

  // ── TAB 5: MASCOT LOTTIE & MOTION STAGE ────────────────────────────────────
  const [lottieMascot, setLottieMascot] = useState<ChallengeMascotName>("jupi");
  const [lottieState, setLottieState] = useState<ChallengeMascotState>("idle");
  const [lottieReplayKey, setLottieReplayKey] = useState(0);
  const [cssMascot, setCssMascot] = useState<MascotKey>("tilo");
  const [cssMotion, setCssMotion] = useState<MascotMotionState>("welldone");
  const [cssReplayKey, setCssReplayKey] = useState(0);

  // Close on Escape (unless fullscreen preview is open, in which case close preview first)
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (challengePreviewStep) {
          setChallengePreviewStep(null);
        } else {
          onClose();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, challengePreviewStep, onClose]);

  // Cleanup timers on unmount or close
  useEffect(() => {
    if (open) return;
    rankTimersRef.current.forEach((id) => window.clearTimeout(id));
    rankTimersRef.current = [];
    if (mapRafRef.current) window.cancelAnimationFrame(mapRafRef.current);
    if (mapBadgeTimerRef.current) window.clearTimeout(mapBadgeTimerRef.current);
    setChallengePreviewStep(null);
    setQuestToastOpen(false);
  }, [open]);

  function selectRankPair(idx: number) {
    rankTimersRef.current.forEach((id) => window.clearTimeout(id));
    rankTimersRef.current = [];
    setTransitionIdx(idx);
    setDisplayedRank(RANK_TRANSITIONS[idx].from);
    setFlipStage("idle");
    setRankUpgraded(false);
    setRankBarPct(100);
  }

  function playRankUpAnimation() {
    soundManager.unlockFromGesture();
    rankTimersRef.current.forEach((id) => window.clearTimeout(id));
    rankTimersRef.current = [];

    const pair = RANK_TRANSITIONS[transitionIdx];
    setDisplayedRank(pair.from);
    setRankUpgraded(false);
    setRankBarPct(100);
    setFlipStage("flip-out");

    const t1 = window.setTimeout(() => {
      setDisplayedRank(pair.to);
      setFlipStage("flip-in-prep");
      setRankUpgraded(true);
      setRankBarPct(18);
      soundManager.play("levelUp");

      const t2 = window.setTimeout(() => {
        setFlipStage("flip-in");
      }, 28);
      rankTimersRef.current.push(t2);

      const t3 = window.setTimeout(() => {
        setFlipStage("idle");
      }, 540);
      rankTimersRef.current.push(t3);
    }, 340);

    rankTimersRef.current.push(t1);
  }

  function getBadgeFlipStyle(): React.CSSProperties {
    if (flipStage === "flip-out") {
      return {
        transform: "rotateY(90deg) scale(1.06)",
        transition: "transform 330ms cubic-bezier(0.55, 0.05, 0.68, 0.53)",
      };
    }
    if (flipStage === "flip-in-prep") {
      return {
        transform: "rotateY(-90deg) scale(1.08)",
        transition: "none",
      };
    }
    if (flipStage === "flip-in") {
      return {
        transform: "rotateY(0deg) scale(1)",
        transition: "transform 480ms cubic-bezier(0.22, 1, 0.36, 1)",
      };
    }
    return {
      transform: "rotateY(0deg) scale(1)",
      transition: "transform 300ms ease-out",
    };
  }

  function simulateMapXpGain(delta: number) {
    if (simAnimating) return;
    soundManager.unlockFromGesture();
    if (mapRafRef.current) window.cancelAnimationFrame(mapRafRef.current);
    if (mapBadgeTimerRef.current) window.clearTimeout(mapBadgeTimerRef.current);

    const startXp = simMapXp;
    const targetXp = Math.min(1800, startXp + delta);
    if (targetXp <= startXp) return;

    const initialResolved = resolveLearningMapNodes(simMapId, [], startXp);
    const alreadyUnlocked = new Set(
      initialResolved.nodes
        .filter((n) => n.status !== "locked")
        .map((n) => n.id)
    );

    setSimAnimating(true);
    setSimGainBadge(targetXp - startXp);
    setSimNewlyUnlocked(new Set());
    soundManager.play("stageComplete");

    const durationMs = Math.min(2000, Math.max(1050, 750 + delta * 3));
    const t0 = performance.now();

    function tick(now: number) {
      const p = Math.min(1, (now - t0) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(startXp + (targetXp - startXp) * eased);
      setSimMapXp(val);

      const resolved = resolveLearningMapNodes(simMapId, [], val);
      const freshUnlocked: string[] = [];
      for (const node of resolved.nodes) {
        if (node.status !== "locked" && !alreadyUnlocked.has(node.id)) {
          alreadyUnlocked.add(node.id);
          freshUnlocked.push(node.id);
        }
      }
      if (freshUnlocked.length > 0) {
        setSimNewlyUnlocked((prev) => {
          const next = new Set(prev);
          freshUnlocked.forEach((id) => next.add(id));
          return next;
        });
      }

      if (p < 1) {
        mapRafRef.current = window.requestAnimationFrame(tick);
      } else {
        setSimMapXp(targetXp);
        setSimAnimating(false);
        mapBadgeTimerRef.current = window.setTimeout(() => {
          setSimGainBadge(null);
          setSimNewlyUnlocked(new Set());
        }, 2200);
      }
    }

    mapRafRef.current = window.requestAnimationFrame(tick);
  }

  function resetSimMap(nextMap?: LearningMapId) {
    if (mapRafRef.current) window.cancelAnimationFrame(mapRafRef.current);
    if (mapBadgeTimerRef.current) window.clearTimeout(mapBadgeTimerRef.current);
    if (nextMap) setSimMapId(nextMap);
    setSimMapXp(0);
    setSimAnimating(false);
    setSimGainBadge(null);
    setSimNewlyUnlocked(new Set());
  }

  function launchChallengePreview(step: ChallengeCompletionStep) {
    soundManager.unlockFromGesture();
    setChallengePreviewKey((k) => k + 1);
    setChallengePreviewStep(step);
  }

  function triggerFlyingOrbTest(btnEl: HTMLButtonElement) {
    soundManager.unlockFromGesture();
    const rect = btnEl.getBoundingClientRect();
    soundManager.play("stageComplete");

    // Dispatch preview-only event (LeftSidebar animates orbs & restores real XP automatically)
    window.dispatchEvent(
      new CustomEvent("scrolio:xp-gained", {
        detail: {
          xpAdded: 90,
          preview: true,
          fromRect: {
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
          },
        },
      })
    );

    setQuestToastOpen(true);
    window.setTimeout(() => {
      setQuestToastOpen(false);
    }, 3800);
  }

  const liveSimMap = useMemo(
    () => resolveLearningMapNodes(simMapId, [], simMapXp),
    [simMapId, simMapXp]
  );
  const simNextTier = useMemo(
    () => RANK_TIERS.find((t) => t.minXpPerMap > simMapXp) ?? null,
    [simMapXp]
  );
  const simXpPct = simNextTier
    ? Math.min(100, Math.round((simMapXp / simNextTier.minXpPerMap) * 100))
    : 100;

  if (!open) return null;

  const activeRankCfg = getRankConfig(displayedRank);

  const tabs: { id: LabTab; label: string; icon: typeof Award }[] = [
    { id: "rank", label: "Naik Rank", icon: Award },
    { id: "maps", label: "Naik Maps", icon: Map },
    { id: "challenge", label: "Challenge & Streak", icon: Flame },
    { id: "transitions", label: "Quest & Wave", icon: Layers },
    { id: "mascots", label: "Maskot Lottie", icon: Sparkles },
    { id: "sounds", label: "Sound FX", icon: Volume2 },
  ];

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Admin Animation Testing Lab"
        className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 bg-deep-charcoal/55 backdrop-blur-[2px]"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-4xl max-h-[90vh] rounded-[26px] border border-border-gray bg-pure-white shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-border-gray bg-warm-cream/60 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-[14px] bg-deep-charcoal text-soft-yellow flex items-center justify-center shrink-0">
                <Wand2 className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-headline font-extrabold text-base sm:text-lg text-deep-charcoal truncate">
                    Admin Animation Test Lab
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-primary-soft text-primary-indigo font-mono text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                    Sandbox Only
                  </span>
                </div>
                <p className="text-xs text-muted-ink truncate">
                  Uji seluruh animasi Scrolio secara aman tanpa mengubah data XP,
                  Rank, atau Streak akun.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Animation Lab"
              className="w-9 h-9 rounded-[12px] border border-border-gray bg-pure-white hover:bg-light-gray flex items-center justify-center text-muted-ink hover:text-deep-charcoal transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tabs */}
          <div className="px-5 py-2.5 border-b border-border-gray bg-pure-white flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] font-headline font-bold text-xs whitespace-nowrap transition-all ${
                    active
                      ? "bg-primary-indigo text-pure-white shadow-xs"
                      : "bg-light-gray/60 text-muted-ink hover:bg-primary-soft hover:text-primary-indigo"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6">
            {/* ── TAB 1: NAIK RANK (3D FLIP) ───────────────────────────────── */}
            {activeTab === "rank" && (
              <div className="flex flex-col items-center gap-6">
                {/* Tier transition selector */}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {RANK_TRANSITIONS.map((pair, idx) => {
                    const fromCfg = getRankConfig(pair.from);
                    const toCfg = getRankConfig(pair.to);
                    const isSelected = transitionIdx === idx;
                    return (
                      <button
                        key={pair.from}
                        type="button"
                        onClick={() => selectRankPair(idx)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-headline font-bold transition-all ${
                          isSelected
                            ? "border-primary-indigo bg-primary-soft text-primary-indigo"
                            : "border-border-gray bg-pure-white hover:bg-warm-cream text-deep-charcoal"
                        }`}
                      >
                        <span>{fromCfg.name}</span>
                        <ArrowRight className="w-3 h-3" />
                        <span>{toCfg.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Live 3D Flip Stage */}
                <div className="relative w-full max-w-md rounded-[24px] border border-border-gray bg-pure-white py-8 px-6 flex flex-col items-center text-center overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 w-52 h-52 rounded-full opacity-25 blur-3xl transition-colors duration-500"
                    style={{ backgroundColor: activeRankCfg.theme.glowHex }}
                  />

                  <div
                    className="relative z-10 flex items-center justify-center my-1"
                    style={{ perspective: "1000px" }}
                  >
                    <div
                      style={getBadgeFlipStyle()}
                      className="relative flex items-center justify-center will-change-transform"
                    >
                      <RankBadge
                        rank={displayedRank}
                        size="hero"
                        className="drop-shadow-sm"
                      />
                    </div>

                    {rankUpgraded && flipStage !== "flip-out" && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-2 -right-2 w-8 h-8 rounded-full bg-soft-yellow border-2 border-deep-charcoal text-deep-charcoal flex items-center justify-center animate-celebrate-bounce"
                      >
                        <Sparkles className="w-4 h-4" />
                      </span>
                    )}
                  </div>

                  <div className="relative z-10 mt-5 flex flex-col items-center gap-1.5">
                    <h3 className="font-headline font-extrabold text-2xl uppercase tracking-[0.12em] text-deep-charcoal leading-none">
                      {activeRankCfg.name}
                    </h3>
                    <span
                      className={`px-3 py-0.5 rounded-full font-mono text-xs font-bold uppercase tracking-widest ${activeRankCfg.theme.pillBg} ${activeRankCfg.theme.pillText}`}
                    >
                      Level {activeRankCfg.level}
                    </span>
                  </div>

                  <div className="relative z-10 w-full max-w-xs mt-5">
                    <div className="w-full h-3 rounded-full bg-light-gray border border-border-gray/80 overflow-hidden p-0.5">
                      <div
                        className={`h-full rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${activeRankCfg.theme.barFill}`}
                        style={{ width: `${rankBarPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Controls */}
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={playRankUpAnimation}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-[16px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-sm border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft transition-all"
                  >
                    <Play className="w-4 h-4 fill-pure-white" />
                    <span>Putar Animasi Naik Rank</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => selectRankPair(transitionIdx)}
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-[16px] border border-border-gray bg-pure-white hover:bg-light-gray font-headline font-bold text-xs text-deep-charcoal transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>
            )}

            {/* ── TAB 2: NAIK LEARNING MAPS ────────────────────────────────── */}
            {activeTab === "maps" && (
              <div className="flex flex-col gap-5">
                {/* Map Picker + Simulation Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-border-gray bg-warm-cream/60 p-3.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {LEARNING_MAP_IDS.map((id) => {
                      const def = LEARNING_MAPS[id];
                      const active = simMapId === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => resetSimMap(id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[12px] border text-xs font-headline font-bold transition-all ${
                            active
                              ? "border-primary-indigo bg-pure-white text-primary-indigo shadow-xs"
                              : "border-transparent bg-pure-white/60 text-muted-ink hover:text-deep-charcoal"
                          }`}
                        >
                          <img
                            src={def.mascotSrc}
                            alt={def.mascotName}
                            className="w-5 h-5 object-contain"
                          />
                          <span>{def.mascotName}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-pure-white border border-border-gray font-mono text-xs font-bold text-deep-charcoal tabular-nums">
                      <XpIcon className="w-3.5 h-3.5" />
                      <span>{simMapXp} XP</span>
                      {simGainBadge !== null && (
                        <span className="ml-1 text-primary-indigo animate-reward-pop">
                          +{simGainBadge}
                        </span>
                      )}
                    </span>

                    <button
                      type="button"
                      disabled={simAnimating || simMapXp >= 1800}
                      onClick={() => simulateMapXpGain(120)}
                      className="px-3 py-1.5 rounded-[10px] border border-border-gray bg-pure-white hover:bg-primary-soft text-xs font-headline font-bold text-deep-charcoal disabled:opacity-50 transition-colors"
                    >
                      +120 XP
                    </button>
                    <button
                      type="button"
                      disabled={simAnimating || simMapXp >= 1800}
                      onClick={() => simulateMapXpGain(350)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[10px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white text-xs font-headline font-bold border-b-2 border-primary-indigo-dark disabled:opacity-50 transition-all"
                    >
                      <Play className="w-3 h-3 fill-pure-white" />
                      <span>+350 XP (Naik Tahap)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => resetSimMap()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] border border-border-gray bg-pure-white hover:bg-light-gray text-xs font-headline font-bold text-muted-ink hover:text-deep-charcoal"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>

                {/* Real LearningPathCanvas + MapVerticalProgressBar */}
                <div className="grid grid-cols-1 md:grid-cols-[1fr_110px] gap-4 items-start rounded-[22px] border border-border-gray bg-pure-white p-4 max-h-[52vh] overflow-y-auto">
                  <LearningPathCanvas
                    mapId={simMapId}
                    nodes={liveSimMap.nodes}
                    currentMapXp={simMapXp}
                    newlyUnlockedNodeIds={simNewlyUnlocked}
                    availableChallengeIds={[]}
                  />
                  <div className="hidden md:block sticky top-2">
                    <MapVerticalProgressBar
                      mapId={simMapId}
                      pathCompletionPercent={liveSimMap.pathCompletionPercent}
                      completedCount={liveSimMap.completedCount}
                      totalCount={liveSimMap.totalCount}
                      xpProgressPercent={simXpPct}
                      currentXp={simMapXp}
                      nextLevelTargetXp={simNextTier?.minXpPerMap ?? 1500}
                      nextLevelName={simNextTier?.name ?? null}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 3: CHALLENGE COMPLETED & DAILY STREAK ────────────────── */}
            {activeTab === "challenge" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => launchChallengePreview("welldone")}
                  className="sm:col-span-2 rounded-[20px] border-2 border-primary-indigo/30 bg-primary-soft/45 hover:bg-primary-soft/75 p-5 flex items-center justify-between gap-4 text-left transition-all group"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="w-12 h-12 rounded-[16px] bg-primary-indigo text-pure-white flex items-center justify-center shrink-0">
                      <Play className="w-5 h-5 fill-pure-white" />
                    </span>
                    <div>
                      <p className="font-headline font-extrabold text-base text-deep-charcoal">
                        Jalankan Full Flow Selesai Challenge
                      </p>
                      <p className="text-xs text-muted-ink mt-0.5">
                        Well Done! + Confetti → Slide-In Durasi → Sequential XP
                        Rewards → Daily Streak Menyala
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-primary-indigo group-hover:translate-x-1 transition-transform shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => launchChallengePreview("welldone")}
                  className="rounded-[18px] border border-border-gray bg-pure-white hover:border-primary-indigo/40 hover:bg-warm-cream/40 p-4 flex items-center gap-3 text-left transition-all"
                >
                  <span className="w-10 h-10 rounded-[12px] bg-warning-soft text-deep-charcoal flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="font-headline font-extrabold text-sm text-deep-charcoal">
                      1. Well Done! + Confetti
                    </p>
                    <p className="text-[11px] text-muted-ink">
                      Animasi 3 maskot merayakan + burst confetti
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => launchChallengePreview("durations")}
                  className="rounded-[18px] border border-border-gray bg-pure-white hover:border-primary-indigo/40 hover:bg-warm-cream/40 p-4 flex items-center gap-3 text-left transition-all"
                >
                  <span className="w-10 h-10 rounded-[12px] bg-primary-soft text-primary-indigo flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="font-headline font-extrabold text-sm text-deep-charcoal">
                      2. Ringkasan Durasi
                    </p>
                    <p className="text-[11px] text-muted-ink">
                      3 card durasi masuk slide kiri ke kanan bergantian
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => launchChallengePreview("rewards")}
                  className="rounded-[18px] border border-border-gray bg-pure-white hover:border-primary-indigo/40 hover:bg-warm-cream/40 p-4 flex items-center gap-3 text-left transition-all"
                >
                  <span className="w-10 h-10 rounded-[12px] bg-tertiary-soft flex items-center justify-center shrink-0">
                    <XpIcon className="w-6 h-6" />
                  </span>
                  <div>
                    <p className="font-headline font-extrabold text-sm text-deep-charcoal">
                      3. Sequential XP Rewards
                    </p>
                    <p className="text-[11px] text-muted-ink">
                      Count-up XP Tilo → Bibi → Jupi + kartu Rank Ready
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => launchChallengePreview("streak")}
                  className="rounded-[18px] border border-border-gray bg-pure-white hover:border-secondary-coral/60 hover:bg-secondary-soft/30 p-4 flex items-center gap-3 text-left transition-all"
                >
                  <span className="w-10 h-10 rounded-[12px] bg-secondary-soft text-secondary-coral-dark flex items-center justify-center shrink-0">
                    <Flame className="w-5 h-5 fill-secondary-coral/40" />
                  </span>
                  <div>
                    <p className="font-headline font-extrabold text-sm text-deep-charcoal">
                      4. Daily Streak Menyala
                    </p>
                    <p className="text-[11px] text-muted-ink">
                      Halaman api menyala Day 4 → Day 5 + burst ring
                    </p>
                  </div>
                </button>
              </div>
            )}

            {/* ── TAB 4: QUEST ORB & WAVE TRANSITION ──────────────────────── */}
            {activeTab === "transitions" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col justify-between gap-4">
                  <div className="flex flex-col gap-1.5">
                    <span className="w-10 h-10 rounded-[12px] bg-primary-soft flex items-center justify-center">
                      <XpIcon className="w-6 h-6" />
                    </span>
                    <h3 className="font-headline font-extrabold text-base text-deep-charcoal mt-1">
                      Daily Quest Flying EXP Orb
                    </h3>
                    <p className="text-xs text-muted-ink leading-relaxed">
                      Memicu 3 orb bercahaya (Kuning, Coral, Indigo) terbang ke
                      bar XP sidebar profil + toast perayaan &ldquo;Quest
                      Completed! +30 EXP × 3 Maps&rdquo;.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => triggerFlyingOrbTest(e.currentTarget)}
                    className="w-full py-3 px-4 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs border-b-2 border-primary-indigo-dark inline-flex items-center justify-center gap-2 transition-all"
                  >
                    <Play className="w-3.5 h-3.5 fill-pure-white" />
                    <span>Test Flying EXP Orb (+90 EXP)</span>
                  </button>
                </div>

                <div className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col justify-between gap-4">
                  <div className="flex flex-col gap-1.5">
                    <span className="w-10 h-10 rounded-[12px] bg-secondary-soft text-secondary-coral-dark flex items-center justify-center">
                      <Layers className="w-5 h-5" />
                    </span>
                    <h3 className="font-headline font-extrabold text-base text-deep-charcoal mt-1">
                      Wave Transition + Jupi Loader
                    </h3>
                    <p className="text-xs text-muted-ink leading-relaxed">
                      Memicu transisi gelombang melingkar Coral & Kuning
                      menutup layar, menampilkan Jupi Lottie loading di tengah,
                      lalu membuka kembali dengan mulus.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundManager.unlockFromGesture();
                      soundManager.play("challengeStart");
                      triggerWavePreview(1250);
                    }}
                    className="w-full py-3 px-4 rounded-[14px] bg-secondary-coral hover:bg-secondary-coral-dark text-pure-white font-headline font-bold text-xs border-b-2 border-secondary-coral-dark inline-flex items-center justify-center gap-2 transition-all"
                  >
                    <Play className="w-3.5 h-3.5 fill-pure-white" />
                    <span>Test Wave & Jupi Loader</span>
                  </button>
                </div>

                <div className="md:col-span-2 rounded-[20px] border border-border-gray bg-warm-cream/55 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div>
                    <h3 className="font-headline font-extrabold text-sm text-deep-charcoal">
                      Preview Jupi Loading Lottie
                    </h3>
                    <p className="text-xs text-muted-ink mt-0.5">
                      Animasi loading default saat pindah halaman & evaluasi AI.
                    </p>
                  </div>
                  <div className="flex items-center gap-6">
                    <JupiLoader size="sm" />
                    <JupiLoader size="md" />
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 5: MASCOT LOTTIE & MOTION PRESETS ───────────────────── */}
            {activeTab === "mascots" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Lottie ChallengeMascot Stage */}
                <div className="rounded-[22px] border border-border-gray bg-pure-white p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-headline font-extrabold text-sm text-deep-charcoal">
                      Lottie Challenge Mascot (JSON)
                    </h3>
                    <span className="font-mono text-[10px] font-bold uppercase text-primary-indigo bg-primary-soft px-2 py-0.5 rounded-full">
                      {lottieMascot} · {lottieState}
                    </span>
                  </div>

                  <div className="flex items-center justify-center h-44 rounded-[18px] bg-warm-cream/65 border border-border-gray/70">
                    <ChallengeMascot
                      key={`${lottieMascot}-${lottieState}-${lottieReplayKey}`}
                      mascot={lottieMascot}
                      animationState={lottieState}
                      size="xl"
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="grid grid-cols-3 gap-1.5">
                      {(["jupi", "tilo", "bibi"] as ChallengeMascotName[]).map(
                        (m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setLottieMascot(m)}
                            className={`py-2 rounded-[10px] border font-headline font-bold text-xs capitalize transition-all ${
                              lottieMascot === m
                                ? "border-primary-indigo bg-primary-soft text-primary-indigo"
                                : "border-border-gray bg-pure-white text-muted-ink hover:text-deep-charcoal"
                            }`}
                          >
                            {m}
                          </button>
                        )
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          "idle",
                          "interacting",
                          "success",
                        ] as ChallengeMascotState[]
                      ).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            setLottieState(st);
                            setLottieReplayKey((k) => k + 1);
                            if (st === "success") {
                              soundManager.unlockFromGesture();
                              soundManager.play("stageComplete");
                            }
                          }}
                          className={`py-2 rounded-[10px] font-headline font-bold text-xs capitalize transition-all ${
                            lottieState === st
                              ? "bg-deep-charcoal text-pure-white"
                              : "bg-light-gray text-deep-charcoal hover:bg-border-gray/60"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* SVG Motion Presets Stage */}
                <div className="rounded-[22px] border border-border-gray bg-pure-white p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-headline font-extrabold text-sm text-deep-charcoal">
                      Mascot Motion Presets (SVG)
                    </h3>
                    <span className="font-mono text-[10px] font-bold uppercase text-secondary-coral-dark bg-secondary-soft px-2 py-0.5 rounded-full">
                      {cssMascot} · {cssMotion}
                    </span>
                  </div>

                  <div className="flex items-center justify-center h-44 rounded-[18px] bg-warm-cream/65 border border-border-gray/70">
                    <Mascot
                      key={`${cssMascot}-${cssMotion}-${cssReplayKey}`}
                      name={cssMascot}
                      motion={cssMotion}
                      alt={cssMascot}
                      className={
                        cssMascot === "bibi" ? "w-28 h-auto" : "h-28 w-auto"
                      }
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="grid grid-cols-3 gap-1.5">
                      {(["tilo", "bibi", "jupi"] as MascotKey[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setCssMascot(m)}
                          className={`py-2 rounded-[10px] border font-headline font-bold text-xs capitalize transition-all ${
                            cssMascot === m
                              ? "border-primary-indigo bg-primary-soft text-primary-indigo"
                              : "border-border-gray bg-pure-white text-muted-ink hover:text-deep-charcoal"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          "idle",
                          "start",
                          "progress",
                          "welldone",
                          "achievement",
                        ] as MascotMotionState[]
                      ).map((mo) => (
                        <button
                          key={mo}
                          type="button"
                          onClick={() => {
                            setCssMotion(mo);
                            setCssReplayKey((k) => k + 1);
                          }}
                          className={`flex-1 min-w-[82px] py-2 px-2 rounded-[10px] font-headline font-bold text-xs capitalize transition-all ${
                            cssMotion === mo
                              ? "bg-deep-charcoal text-pure-white"
                              : "bg-light-gray text-deep-charcoal hover:bg-border-gray/60"
                          }`}
                        >
                          {mo}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 6: SOUND EFFECTS ────────────────────────────────────── */}
            {activeTab === "sounds" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SOUND_LIST.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      soundManager.unlockFromGesture();
                      soundManager.play(item.id);
                    }}
                    className="rounded-[18px] border border-border-gray bg-pure-white hover:border-primary-indigo/50 hover:bg-primary-soft/35 p-4 flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99]"
                  >
                    <div className="min-w-0">
                      <p className="font-headline font-extrabold text-sm text-deep-charcoal">
                        {item.label}
                      </p>
                      <p className="text-xs text-muted-ink mt-0.5">
                        {item.desc}
                      </p>
                    </div>
                    <span className="w-9 h-9 rounded-full bg-primary-soft text-primary-indigo flex items-center justify-center shrink-0">
                      <Volume2 className="w-4 h-4" />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Preview Daily Quest Toast (when testing Flying EXP Orb) */}
      {questToastOpen && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[80] w-[calc(100%-2rem)] max-w-sm rounded-[22px] border-2 border-mint-accent bg-pure-white shadow-xl p-4 flex flex-col items-center text-center gap-2.5 animate-celebrate-bounce"
        >
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-tertiary-soft text-mint-dark font-mono text-[10px] font-extrabold uppercase tracking-wider">
            <Trophy className="w-3 h-3" />
            Quest Completed! (Preview)
          </span>
          <div className="grid grid-cols-3 gap-2 w-full">
            <div className="rounded-[12px] bg-warm-cream border border-soft-yellow/60 py-2 px-1.5 flex flex-col items-center">
              <span className="font-mono text-xs font-extrabold text-deep-charcoal">
                +30 EXP
              </span>
              <span className="text-[10px] font-bold text-muted-ink">Tilo</span>
            </div>
            <div className="rounded-[12px] bg-secondary-soft/70 border border-secondary-coral/40 py-2 px-1.5 flex flex-col items-center">
              <span className="font-mono text-xs font-extrabold text-secondary-coral-dark">
                +30 EXP
              </span>
              <span className="text-[10px] font-bold text-muted-ink">Bibi</span>
            </div>
            <div className="rounded-[12px] bg-primary-soft border border-primary-indigo/30 py-2 px-1.5 flex flex-col items-center">
              <span className="font-mono text-xs font-extrabold text-primary-indigo">
                +30 EXP
              </span>
              <span className="text-[10px] font-bold text-muted-ink">Jupi</span>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-mint-dark">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Preview selesai — XP asli tidak diubah
          </span>
        </div>
      )}

      {/* Fullscreen ChallengeCompleted Preview Overlay */}
      {challengePreviewStep && (
        <div className="fixed inset-0 z-[85] bg-pure-white overflow-y-auto">
          <ChallengeCompleted
            key={challengePreviewKey}
            result={dummyCompletion}
            previewMode={{
              initialStep: challengePreviewStep,
              onClose: () => setChallengePreviewStep(null),
            }}
          />
        </div>
      )}
    </>
  );
}
