"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Clock,
  CornerDownLeft,
  Info,
  Play,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { JupiLoader } from "@/components/shared/JupiLoader";
import { EnergyIcon } from "@/components/shared/EnergyIcon";
import { XpIcon } from "@/components/shared/XpIcon";
import { useLanguage } from "@/components/shared/LanguageProvider";
import type {
  ChallengeSessionRecord,
  CompetencyAssessmentResult,
  ContentItem,
} from "@/lib/types";
import type {
  ChallengeCompletionResult,
  PreviousChallengeCompletionSummary,
} from "@/lib/db";
import type { ContentAssessmentConfig } from "@/lib/assessment-config";
import type { UserEnergyState } from "@/lib/energy";
import type { LearningMapId } from "@/lib/progression";
import {
  CHALLENGE_DURATION_BY_LEVEL,
  CHALLENGE_LEVELS,
  DEFAULT_CHALLENGE_LEVEL,
  getSelectableLevels,
  type ChallengeAnswers,
  type ChallengeRecordingData,
  type ChallengeUserLevel,
} from "@/lib/challenge-config";
import { getRankConfig } from "@/lib/rank-config";
import { ChallengeLayout } from "./ChallengeLayout";
import { ChallengeProgress } from "./ChallengeProgress";
import { StageUnderstanding } from "./StageUnderstanding";
import { StagePerspectives } from "./StagePerspectives";
import { StageSpeaking } from "./StageSpeaking";
import { ChallengeCompleted } from "./ChallengeCompleted";
import type { ChallengeMascotState } from "./ChallengeMascot";
import { EnergyIndicator } from "@/components/shared/EnergyIndicator";
import { OutOfEnergyModal } from "@/components/shared/OutOfEnergyModal";
import { soundManager } from "@/lib/sound";
import {
  emitTutorialChallengeState,
  TUTORIAL_SYNC_PHASE_EVENT,
  type TutorialRecorderState,
  type TutorialSyncCommand,
} from "@/lib/tutorial-events";

interface ChallengeReadyClientProps {
  content: ContentItem;
  initialLevel?: ChallengeUserLevel;
  initialEnergy: UserEnergyState;
  initialSession?: ChallengeSessionRecord | null;
  previousCompletion?: PreviousChallengeCompletionSummary | null;
  autoResume?: boolean;
  assessmentConfig: ContentAssessmentConfig;
  mapId?: LearningMapId;
  nodeId?: string;
  tutorialMode?: boolean;
}

type ChallengePhase =
  | "ready"
  | "starting" // Beat 1: Stage 1 circle fills full Indigo on Ready screen before gliding up
  | "stage1"
  | "stage2"
  | "stage3"
  | "submitting"
  | "completed";

type ActiveStageKey = "stage1" | "stage2" | "stage3";

type EvaluationFailure = {
  code: string;
  message: string;
  canRetry: boolean;
  canRefund: boolean;
};

type CompletedWithAiResult = ChallengeCompletionResult & {
  assessmentResults?: CompetencyAssessmentResult[];
  transcript?: string;
};

const TYPING_IDLE_DEBOUNCE_MS = 1800;
const MIN_ANSWER_CHARS = 5;

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Keeps Stage 1 & 2 question prompts clean by referring to "postingan tersebut"
 * rather than repeating the full feed title inside every question.
 */
function normalizeQuestionPrompt(rawPrompt: string, contentTitle: string): string {
  let out = rawPrompt.trim();
  const title = contentTitle.trim();
  if (title.length > 0) {
    const quotedRe = new RegExp(`["“”'‘’]?${escapeRegex(title)}["“”'‘’]?`, "gi");
    out = out.replace(quotedRe, "postingan tersebut");
  }
  // Clean up any leftover quoted generic titles or "konten ini"
  out = out.replace(/\bkonten ini\b/gi, "postingan tersebut");
  out = out.replace(/\s{2,}/g, " ").trim();
  return out;
}

function computeValidatedMaxStep(ans: ChallengeAnswers): 1 | 2 | 3 {
  const s1Complete =
    ans.stage1Q1.trim().length >= MIN_ANSWER_CHARS &&
    ans.stage1Q2.trim().length >= MIN_ANSWER_CHARS;
  if (!s1Complete) return 1;
  const s2Complete =
    ans.stage2Q1.trim().length >= MIN_ANSWER_CHARS &&
    ans.stage2Q2.trim().length >= MIN_ANSWER_CHARS;
  return s2Complete ? 3 : 2;
}

function createIdempotencyKey(sessionId: string): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `eval_${sessionId}_${rand}`;
}

function computeRemainingSecondsFromSession(
  session: ChallengeSessionRecord | null,
  fallbackLevel: ChallengeUserLevel
): number {
  const level =
    (session?.selected_level as ChallengeUserLevel) || fallbackLevel;
  const totalSec =
    (CHALLENGE_DURATION_BY_LEVEL[level]?.total ??
      CHALLENGE_DURATION_BY_LEVEL[DEFAULT_CHALLENGE_LEVEL].total) * 60;
  if (!session?.started_at) return totalSec;
  const startMs = Date.parse(session.started_at);
  if (Number.isNaN(startMs)) return totalSec;
  return Math.max(0, Math.floor((startMs + totalSec * 1000 - Date.now()) / 1000));
}

export function ChallengeReadyClient({
  content,
  initialLevel = DEFAULT_CHALLENGE_LEVEL,
  initialEnergy,
  initialSession = null,
  previousCompletion = null,
  autoResume = false,
  assessmentConfig,
  mapId,
  nodeId,
  tutorialMode = false,
}: ChallengeReadyClientProps) {
  const router = useRouter();
  const selectableLevels = tutorialMode
    ? CHALLENGE_LEVELS
    : getSelectableLevels(initialLevel);

  const [selectedLevel, setSelectedLevel] = useState<ChallengeUserLevel>(
    (initialSession?.selected_level as ChallengeUserLevel) || initialLevel
  );
  const [energy, setEnergy] = useState<UserEnergyState>(initialEnergy);
  const { tr } = useLanguage();
  const [outOfEnergyOpen, setOutOfEnergyOpen] = useState(false);

  const [sessionId, setSessionId] = useState<string | null>(
    initialSession?.id || null
  );
  const [isResumableSession, setIsResumableSession] = useState<boolean>(
    Boolean(initialSession)
  );
  const [retryConfirmed, setRetryConfirmed] = useState<boolean>(false);

  const initialAutoStage: ChallengePhase = (() => {
    if (!autoResume || !initialSession) return "ready";
    const validatedMax = computeValidatedMaxStep(initialSession.answers);
    const desired = Math.min(initialSession.stage_progress || 1, validatedMax);
    return desired === 3 ? "stage3" : desired === 2 ? "stage2" : "stage1";
  })();

  const [phase, setPhase] = useState<ChallengePhase>(initialAutoStage);
  const [maxReachedStep, setMaxReachedStep] = useState<0 | 1 | 2 | 3>(
    initialSession ? computeValidatedMaxStep(initialSession.answers) : 0
  );

  const [stage1Question, setStage1Question] = useState<1 | 2>(1);
  const [stage2Question, setStage2Question] = useState<1 | 2>(1);

  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    computeRemainingSecondsFromSession(initialSession, selectedLevel)
  );

  const [answers, setAnswers] = useState<ChallengeAnswers>(
    initialSession?.answers || {
      stage1Q1: "",
      stage1Q2: "",
      stage2Q1: "",
      stage2Q2: "",
    }
  );

  const [recording, setRecording] = useState<ChallengeRecordingData | null>(null);
  const [completionResult, setCompletionResult] =
    useState<CompletedWithAiResult | null>(null);
  const [evalFailure, setEvalFailure] = useState<EvaluationFailure | null>(null);
  const [refunding, setRefunding] = useState(false);

  // Reusable ChallengeMascot state machine (always starts idle — never plays success on mount/refresh)
  const [mascotState, setMascotState] = useState<ChallengeMascotState>("idle");
  const [stageError, setStageError] = useState<string | null>(null);
  const [isSavingStage, setIsSavingStage] = useState(false);

  // Tutorial-only sandbox tracking (zero impact on regular XP, stats, or DB)
  const [tutorialLevelChanged, setTutorialLevelChanged] = useState(false);
  const [tutorialRecorderState, setTutorialRecorderState] =
    useState<TutorialRecorderState>("idle");
  const [tutorialMicMenuOpen, setTutorialMicMenuOpen] = useState(false);
  const [tutorialPreviewInteracted, setTutorialPreviewInteracted] =
    useState(false);
  const [tutorialContinueAttempted, setTutorialContinueAttempted] =
    useState(false);
  const [tutorialNotice, setTutorialNotice] = useState<string | null>(null);

  const evalIdempotencyKeyRef = useRef<string>("");
  const startingLockRef = useRef<boolean>(false);
  const stageSoundPlayedRef = useRef<Set<1 | 2>>(new Set());
  const typingDebounceRef = useRef<number | null>(null);
  const stageTransitionLockRef = useRef<boolean>(false);
  const pendingTransitionRef = useRef<(() => void) | null>(null);

  // Precise, non-overlapping actual elapsed time tracker per stage (milliseconds)
  const stageElapsedMsRef = useRef<Record<ActiveStageKey, number>>({
    stage1: (initialSession?.stage1_duration_sec || 0) * 1000,
    stage2: (initialSession?.stage2_duration_sec || 0) * 1000,
    stage3: (initialSession?.stage3_duration_sec || 0) * 1000,
  });
  const activeStageTrackerRef = useRef<{
    stage: ActiveStageKey;
    startedAt: number;
  } | null>(null);

  const stepperContainerRef = useRef<HTMLDivElement>(null);
  const previousStepperRectRef = useRef<DOMRect | null>(null);
  const startTimerRef = useRef<number | null>(null);

  // Extract Admin-configured questions for Stage 1 & Stage 2 (cleanly referencing "postingan tersebut")
  const stage1CustomQuestions = [
    assessmentConfig.questions.find((q) => q.id === "s1_q1"),
    assessmentConfig.questions.find((q) => q.id === "s1_q2"),
  ].map((q, idx) => ({
    prompt: normalizeQuestionPrompt(
      q?.question ||
        (idx === 0
          ? "Apa masalah utama dalam postingan tersebut?"
          : "Mengapa masalah pada postingan tersebut terjadi dan siapa yang terdampak?"),
      content.title
    ),
    placeholder:
      q?.placeholder ||
      (idx === 0
        ? "I think the main problem is..."
        : "I think this problem happens because..."),
  }));

  const stage2CustomQuestions = [
    assessmentConfig.questions.find((q) => q.id === "s2_q1"),
    assessmentConfig.questions.find((q) => q.id === "s2_q2"),
  ].map((q, idx) => ({
    prompt: normalizeQuestionPrompt(
      q?.question ||
        (idx === 0
          ? "Bagaimana sudut pandang lain menanggapi postingan tersebut?"
          : "Bagaimana pendapatmu sendiri terhadap postingan tersebut dan apa alasannya?"),
      content.title
    ),
    placeholder:
      q?.placeholder ||
      (idx === 0 ? "From another perspective..." : "In my opinion..."),
  }));

  const transitionStageClock = useCallback((nextStage: ActiveStageKey | null) => {
    const now = Date.now();
    const current = activeStageTrackerRef.current;
    if (current) {
      const delta = Math.max(0, now - current.startedAt);
      stageElapsedMsRef.current[current.stage] += delta;
    }
    if (nextStage) {
      activeStageTrackerRef.current = { stage: nextStage, startedAt: now };
    } else {
      activeStageTrackerRef.current = null;
    }
  }, []);

  const clearTypingDebounce = useCallback(() => {
    if (typingDebounceRef.current !== null) {
      window.clearTimeout(typingDebounceRef.current);
      typingDebounceRef.current = null;
    }
  }, []);

  const handleMascotSuccessComplete = useCallback(() => {
    const nextAction = pendingTransitionRef.current;
    pendingTransitionRef.current = null;
    if (nextAction) {
      nextAction();
    } else {
      setMascotState("idle");
      setIsSavingStage(false);
      stageTransitionLockRef.current = false;
    }
  }, []);

  // Quietly persist draft answers & stage durations to active challenge session
  const persistDraftQuietly = useCallback(
    (
      activeSid: string | null,
      stageProgress: 1 | 2 | 3,
      currentAnswers: ChallengeAnswers
    ) => {
      if (tutorialMode || !activeSid) return;
      fetch("/api/challenges/session/draft", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSid,
          stageProgress,
          stageDurations: {
            stage1Sec: Math.round(stageElapsedMsRef.current.stage1 / 1000),
            stage2Sec: Math.round(stageElapsedMsRef.current.stage2 / 1000),
            stage3Sec: Math.round(stageElapsedMsRef.current.stage3 / 1000),
          },
          answers: currentAnswers,
        }),
      }).catch(() => {});
    },
    [tutorialMode]
  );

  // Strict DB save used before triggering mascot success & advancing stages
  const persistDraftStrict = useCallback(
    async (
      activeSid: string | null,
      stageProgress: 1 | 2 | 3,
      currentAnswers: ChallengeAnswers
    ): Promise<{ ok: boolean; error?: string }> => {
      if (tutorialMode) {
        return { ok: true };
      }
      if (!activeSid) {
        return {
          ok: false,
          error:
            "Sesi challenge belum aktif. Kembali ke halaman persiapan lalu mulai ulang.",
        };
      }
      try {
        const res = await fetch("/api/challenges/session/draft", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: activeSid,
            stageProgress,
            stageDurations: {
              stage1Sec: Math.round(stageElapsedMsRef.current.stage1 / 1000),
              stage2Sec: Math.round(stageElapsedMsRef.current.stage2 / 1000),
              stage3Sec: Math.round(stageElapsedMsRef.current.stage3 / 1000),
            },
            answers: currentAnswers,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          return {
            ok: false,
            error:
              data?.error ||
              "Gagal menyimpan jawaban ke database. Silakan coba lagi.",
          };
        }
        return { ok: true };
      } catch {
        return {
          ok: false,
          error:
            "Koneksi terputus saat menyimpan jawaban. Periksa internet lalu coba lagi.",
        };
      }
    },
    [tutorialMode]
  );

  const isLowerLevel =
    CHALLENGE_LEVELS.indexOf(selectedLevel) <
    CHALLENGE_LEVELS.indexOf(initialLevel);

  const isInActiveStages =
    phase === "stage1" || phase === "stage2" || phase === "stage3";
  const isReadyLayout = phase === "ready" || phase === "starting";

  // FLIP animation whenever the 3-circle container moves between Ready center and Stage page top
  useLayoutEffect(() => {
    const prevRect = previousStepperRectRef.current;
    const el = stepperContainerRef.current;
    if (!prevRect || !el) return;

    previousStepperRectRef.current = null;
    const nextRect = el.getBoundingClientRect();

    const dx =
      prevRect.left + prevRect.width / 2 - (nextRect.left + nextRect.width / 2);
    const dy =
      prevRect.top + prevRect.height / 2 - (nextRect.top + nextRect.height / 2);

    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;

    el.style.transition = "none";
    el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;

    el.getBoundingClientRect();
    el.style.transition = "transform 620ms cubic-bezier(0.22, 1, 0.36, 1)";
    el.style.transform = "translate3d(0, 0, 0)";

    const cleanup = window.setTimeout(() => {
      if (stepperContainerRef.current) {
        stepperContainerRef.current.style.transition = "";
        stepperContainerRef.current.style.transform = "";
      }
    }, 660);

    return () => window.clearTimeout(cleanup);
  }, [isReadyLayout]);

  // Continuous countdown timer across Stage 1 -> Stage 2 -> Stage 3
  useEffect(() => {
    if (!isInActiveStages || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isInActiveStages, secondsLeft]);

  // Keepalive auto-save draft when user accidentally navigates away during an active challenge
  useEffect(() => {
    if (tutorialMode || !isInActiveStages || !sessionId) return;
    const activeStageNum: 1 | 2 | 3 =
      phase === "stage3" ? 3 : phase === "stage2" ? 2 : 1;

    function flushKeepaliveDraft() {
      if (!sessionId) return;
      const payload = JSON.stringify({
        sessionId,
        stageProgress: activeStageNum,
        stageDurations: {
          stage1Sec: Math.round(stageElapsedMsRef.current.stage1 / 1000),
          stage2Sec: Math.round(stageElapsedMsRef.current.stage2 / 1000),
          stage3Sec: Math.round(stageElapsedMsRef.current.stage3 / 1000),
        },
        answers,
      });
      fetch("/api/challenges/session/draft", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }

    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushKeepaliveDraft();
    };
    window.addEventListener("pagehide", flushKeepaliveDraft);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flushKeepaliveDraft);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [tutorialMode, isInActiveStages, sessionId, phase, answers]);

  // Start stage clock immediately if auto-resumed from the Home pop-up
  useEffect(() => {
    if (
      autoResume &&
      (initialAutoStage === "stage1" ||
        initialAutoStage === "stage2" ||
        initialAutoStage === "stage3") &&
      !activeStageTrackerRef.current
    ) {
      activeStageTrackerRef.current = {
        stage: initialAutoStage,
        startedAt: Date.now(),
      };
    }
  }, [autoResume, initialAutoStage]);

  // Cleanup timers & recording object URL
  useEffect(() => {
    return () => {
      if (startTimerRef.current !== null) {
        window.clearTimeout(startTimerRef.current);
      }
      if (typingDebounceRef.current !== null) {
        window.clearTimeout(typingDebounceRef.current);
      }
      if (recording?.mediaUrl) {
        URL.revokeObjectURL(recording.mediaUrl);
      }
    };
  }, [recording]);

  // Emit live challenge state for InteractiveTutorialOverlay validation
  useEffect(() => {
    if (!tutorialMode) return;
    emitTutorialChallengeState({
      tutorialMode: true,
      phase,
      selectedLevel,
      levelChanged: tutorialLevelChanged,
      stage1Question,
      stage2Question,
      answers,
      recorderState: tutorialRecorderState,
      hasRecording: Boolean(recording),
      micMenuOpen: tutorialMicMenuOpen,
      previewInteracted: tutorialPreviewInteracted,
      continueAttemptedInTutorial: tutorialContinueAttempted,
    });
  }, [
    tutorialMode,
    phase,
    selectedLevel,
    tutorialLevelChanged,
    stage1Question,
    stage2Question,
    answers,
    tutorialRecorderState,
    recording,
    tutorialMicMenuOpen,
    tutorialPreviewInteracted,
    tutorialContinueAttempted,
  ]);

  // Listen for Previous-step sync commands from InteractiveTutorialOverlay
  useEffect(() => {
    if (!tutorialMode) return;
    function handleSync(e: Event) {
      const cmd = (e as CustomEvent<TutorialSyncCommand>).detail;
      if (!cmd) return;
      if (cmd.clearRecording) {
        setRecording((prev) => {
          if (prev?.mediaUrl) URL.revokeObjectURL(prev.mediaUrl);
          return null;
        });
        setTutorialRecorderState("idle");
        setTutorialPreviewInteracted(false);
        setTutorialNotice(null);
      }
      if (cmd.phase === "ready") {
        setPhase("ready");
      } else if (cmd.phase === "stage1") {
        setPhase("stage1");
        if (cmd.question) setStage1Question(cmd.question);
      } else if (cmd.phase === "stage2") {
        setPhase("stage2");
        if (cmd.question) setStage2Question(cmd.question);
      } else if (cmd.phase === "stage3") {
        setPhase("stage3");
      }
    }
    window.addEventListener(TUTORIAL_SYNC_PHASE_EVENT, handleSync);
    return () =>
      window.removeEventListener(TUTORIAL_SYNC_PHASE_EVENT, handleSync);
  }, [tutorialMode]);

  // Atomic Start / Resume Challenge Session (validates & deducts 1 energy ONLY once on server!)
  const handleStart = useCallback(
    async (options?: { restartFresh?: boolean }) => {
      if (phase !== "ready" || startingLockRef.current) return;
      startingLockRef.current = true;
      soundManager.unlockFromGesture();
      setEvalFailure(null);

      if (tutorialMode) {
        setSessionId("tutorial_demo_session");
        setIsResumableSession(false);
        setSecondsLeft(CHALLENGE_DURATION_BY_LEVEL[selectedLevel].total * 60);
        setStage1Question(1);
        setStage2Question(1);
        soundManager.play("challengeStart");
        setPhase("starting");

        startTimerRef.current = window.setTimeout(() => {
          startTimerRef.current = null;
          if (stepperContainerRef.current) {
            previousStepperRectRef.current =
              stepperContainerRef.current.getBoundingClientRect();
          }
          transitionStageClock("stage1");
          setMaxReachedStep(1);
          setMascotState("idle");
          setStageError(null);
          setIsSavingStage(false);
          stageTransitionLockRef.current = false;
          setPhase("stage1");
          startingLockRef.current = false;
        }, 520);
        return;
      }

      try {
        const res = await fetch("/api/challenges/session/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            challengeId: content.id,
            mapId,
            nodeId,
            selectedLevel,
          }),
        });

        const data = await res.json();
        if (data?.energy) {
          setEnergy(data.energy);
        }

        if (res.status === 402 || data?.code === "OUT_OF_ENERGY") {
          setOutOfEnergyOpen(true);
          startingLockRef.current = false;
          return;
        }

        if (!res.ok || !data?.session?.id) {
          setEvalFailure({
            code: "START_ERROR",
            message: data?.error || "Gagal memulai sesi challenge.",
            canRetry: true,
            canRefund: false,
          });
          startingLockRef.current = false;
          return;
        }

        const activeSession = data.session as ChallengeSessionRecord;
        setSessionId(activeSession.id);
        setIsResumableSession(true);
        if (!evalIdempotencyKeyRef.current) {
          evalIdempotencyKeyRef.current = createIdempotencyKey(activeSession.id);
        }

        const emptyAnswers: ChallengeAnswers = {
          stage1Q1: "",
          stage1Q2: "",
          stage2Q1: "",
          stage2Q2: "",
        };

        let resolvedAnswers: ChallengeAnswers = answers;

        if (options?.restartFresh) {
          resolvedAnswers = emptyAnswers;
          setAnswers(emptyAnswers);
          if (recording?.mediaUrl) {
            URL.revokeObjectURL(recording.mediaUrl);
          }
          setRecording(null);
          stageElapsedMsRef.current = { stage1: 0, stage2: 0, stage3: 0 };
          stageSoundPlayedRef.current.clear();
          // Reset draft progress on server back to Stage 1 with 0 extra energy cost
          await persistDraftStrict(activeSession.id, 1, emptyAnswers);
        } else if (data.resumed && activeSession.answers) {
          resolvedAnswers = {
            stage1Q1: answers.stage1Q1 || activeSession.answers.stage1Q1 || "",
            stage1Q2: answers.stage1Q2 || activeSession.answers.stage1Q2 || "",
            stage2Q1: answers.stage2Q1 || activeSession.answers.stage2Q1 || "",
            stage2Q2: answers.stage2Q2 || activeSession.answers.stage2Q2 || "",
          };
          setAnswers(resolvedAnswers);
        }

        setSecondsLeft(
          computeRemainingSecondsFromSession(activeSession, selectedLevel)
        );
        setStage1Question(1);
        setStage2Question(1);
        // Play soft Challenge Start chime ONLY when a fresh challenge session actually begins
        if (!data.resumed) {
          soundManager.play("challengeStart");
        } else {
          soundManager.play("buttonTap");
        }
        setPhase("starting");

        const nextMaxStep: 1 | 2 | 3 = options?.restartFresh
          ? 1
          : computeValidatedMaxStep(resolvedAnswers);

        startTimerRef.current = window.setTimeout(() => {
          startTimerRef.current = null;
          if (stepperContainerRef.current) {
            previousStepperRectRef.current =
              stepperContainerRef.current.getBoundingClientRect();
          }
          // Always enter Stage 1 cleanly so returning to a previously attempted post
          // never unexpectedly jumps straight to Stage 3.
          transitionStageClock("stage1");
          setMaxReachedStep(nextMaxStep);
          setMascotState("idle");
          setStageError(null);
          setIsSavingStage(false);
          stageTransitionLockRef.current = false;
          setPhase("stage1");
          startingLockRef.current = false;
        }, 520);
      } catch {
        setEvalFailure({
          code: "NETWORK_ERROR",
          message: "Tidak dapat terhubung ke server untuk memeriksa energi.",
          canRetry: true,
          canRefund: false,
        });
        startingLockRef.current = false;
      }
    },
    [
      phase,
      content.id,
      mapId,
      nodeId,
      selectedLevel,
      answers,
      recording,
      tutorialMode,
      persistDraftStrict,
      transitionStageClock,
    ]
  );

  function handleBackToReady() {
    if (stageTransitionLockRef.current) return;
    clearTypingDebounce();
    setStageError(null);
    setMascotState("idle");
    transitionStageClock(null);
    persistDraftQuietly(sessionId, Math.max(1, maxReachedStep) as 1 | 2 | 3, answers);
    if (stepperContainerRef.current) {
      previousStepperRectRef.current =
        stepperContainerRef.current.getBoundingClientRect();
    }
    setPhase("ready");
  }

  const showAlreadyCompletedGate =
    !tutorialMode &&
    Boolean(previousCompletion) &&
    !isResumableSession &&
    !retryConfirmed;

  // Keyboard shortcut: press Enter on Ready screen to start (disabled while viewing the Previous Completion warning gate)
  useEffect(() => {
    if (phase !== "ready" || outOfEnergyOpen || showAlreadyCompletedGate) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Enter") return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        ["INPUT", "TEXTAREA", "SELECT", "A", "BUTTON"].includes(target.tagName)
      ) {
        return;
      }

      e.preventDefault();
      handleStart();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, outOfEnergyOpen, showAlreadyCompletedGate, handleStart]);

  function handleAnswerChange(key: keyof ChallengeAnswers, value: string) {
    setAnswers((prev) => ({ ...prev, [key]: value }));
    if (stageError) setStageError(null);

    if (stageTransitionLockRef.current) return;

    // Transition idle -> interacting once when typing starts (never reset per keystroke)
    setMascotState((prev) => (prev === "idle" ? "interacting" : prev));
    clearTypingDebounce();
    typingDebounceRef.current = window.setTimeout(() => {
      typingDebounceRef.current = null;
      setMascotState((prev) => (prev === "interacting" ? "idle" : prev));
    }, TYPING_IDLE_DEBOUNCE_MS);
  }

  const handleSpeakingInteractionChange = useCallback(
    (interacting: boolean) => {
      if (stageTransitionLockRef.current) return;
      clearTypingDebounce();
      setMascotState((prev) => {
        if (prev === "success") return prev;
        return interacting ? "interacting" : "idle";
      });
    },
    [clearTypingDebounce]
  );

  function handleSelectStep(step: 1 | 2 | 3) {
    if (stageTransitionLockRef.current) return;
    if (step > maxReachedStep) return;
    clearTypingDebounce();
    setStageError(null);
    setMascotState("idle");
    if (step === 1) {
      transitionStageClock("stage1");
      setPhase("stage1");
    }
    if (step === 2) {
      transitionStageClock("stage2");
      setPhase("stage2");
    }
    if (step === 3) {
      transitionStageClock("stage3");
      setPhase("stage3");
    }
  }

  function handleStage1QuestionChange(nextQ: 1 | 2) {
    if (stageTransitionLockRef.current) return;
    if (nextQ === 2 && answers.stage1Q1.trim().length < MIN_ANSWER_CHARS) {
      setStageError(
        "Tuliskan jawaban minimal 5 karakter sebelum melanjutkan ke pertanyaan berikutnya."
      );
      return;
    }
    setStageError(null);
    clearTypingDebounce();
    setMascotState("idle");
    persistDraftQuietly(sessionId, Math.max(1, maxReachedStep) as 1 | 2 | 3, answers);
    setStage1Question(nextQ);
  }

  async function handleCompleteStage1() {
    if (stageTransitionLockRef.current) return;

    if (
      answers.stage1Q1.trim().length < MIN_ANSWER_CHARS ||
      answers.stage1Q2.trim().length < MIN_ANSWER_CHARS
    ) {
      setStageError(
        "Lengkapi jawaban Stage 1 (minimal 5 karakter pada setiap pertanyaan) sebelum melanjutkan."
      );
      return;
    }

    stageTransitionLockRef.current = true;
    setIsSavingStage(true);
    setStageError(null);
    clearTypingDebounce();

    // Flush elapsed Stage 1 time into ref before saving
    transitionStageClock("stage1");
    const saved = await persistDraftStrict(sessionId, 2, answers);
    if (!saved.ok) {
      setStageError(
        saved.error || "Gagal menyimpan jawaban Stage 1. Silakan coba lagi."
      );
      setIsSavingStage(false);
      setMascotState("idle");
      stageTransitionLockRef.current = false;
      return;
    }

    if (!stageSoundPlayedRef.current.has(1)) {
      stageSoundPlayedRef.current.add(1);
      soundManager.play("stageComplete");
    }

    pendingTransitionRef.current = () => {
      transitionStageClock("stage2");
      setStage2Question(1);
      setMaxReachedStep((prev) => (prev < 2 ? 2 : prev));
      setMascotState("idle");
      setIsSavingStage(false);
      stageTransitionLockRef.current = false;
      setPhase("stage2");
    };

    // Play Jupi one-shot success animation; Stage 2 opens only after animation finishes
    setMascotState("success");
  }

  function handleStage2QuestionChange(nextQ: 1 | 2) {
    if (stageTransitionLockRef.current) return;
    if (nextQ === 2 && answers.stage2Q1.trim().length < MIN_ANSWER_CHARS) {
      setStageError(
        "Tuliskan jawaban minimal 5 karakter sebelum melanjutkan ke pertanyaan berikutnya."
      );
      return;
    }
    setStageError(null);
    clearTypingDebounce();
    setMascotState("idle");
    persistDraftQuietly(sessionId, Math.max(2, maxReachedStep) as 1 | 2 | 3, answers);
    setStage2Question(nextQ);
  }

  async function handleCompleteStage2() {
    if (stageTransitionLockRef.current) return;

    if (
      answers.stage2Q1.trim().length < MIN_ANSWER_CHARS ||
      answers.stage2Q2.trim().length < MIN_ANSWER_CHARS
    ) {
      setStageError(
        "Lengkapi jawaban Stage 2 (minimal 5 karakter pada setiap pertanyaan) sebelum melanjutkan."
      );
      return;
    }

    stageTransitionLockRef.current = true;
    setIsSavingStage(true);
    setStageError(null);
    clearTypingDebounce();

    transitionStageClock("stage2");
    const saved = await persistDraftStrict(sessionId, 3, answers);
    if (!saved.ok) {
      setStageError(
        saved.error || "Gagal menyimpan jawaban Stage 2. Silakan coba lagi."
      );
      setIsSavingStage(false);
      setMascotState("idle");
      stageTransitionLockRef.current = false;
      return;
    }

    if (!stageSoundPlayedRef.current.has(2)) {
      stageSoundPlayedRef.current.add(2);
      soundManager.play("stageComplete");
    }

    pendingTransitionRef.current = () => {
      transitionStageClock("stage3");
      setMaxReachedStep(3);
      setMascotState("idle");
      setIsSavingStage(false);
      stageTransitionLockRef.current = false;
      setPhase("stage3");
    };

    // Play Tilo one-shot success animation; Stage 3 opens only after animation finishes
    setMascotState("success");
  }

  function handleRecordAgain() {
    if (stageTransitionLockRef.current) return;
    if (recording?.mediaUrl) {
      URL.revokeObjectURL(recording.mediaUrl);
    }
    setRecording(null);
    setMascotState("idle");
  }

  async function handleEvaluateChallenge() {
    if (stageTransitionLockRef.current) return;
    clearTypingDebounce();
    transitionStageClock(null);
    setEvalFailure(null);

    if (tutorialMode) {
      setTutorialContinueAttempted(true);
      setTutorialNotice(
        "Mode Tutorial: Rekaman latihanmu aman dan tidak dikirim ke evaluasi reguler atau memengaruhi XP."
      );
      return;
    }

    if (!sessionId) {
      setEvalFailure({
        code: "NO_SESSION",
        message: "Sesi challenge belum aktif. Kembali ke halaman persiapan.",
        canRetry: false,
        canRefund: false,
      });
      return;
    }

    stageTransitionLockRef.current = true;
    setIsSavingStage(true);
    setMascotState("idle");

    const stage1Sec = Math.max(
      1,
      Math.round(stageElapsedMsRef.current.stage1 / 1000)
    );
    const stage2Sec = Math.max(
      1,
      Math.round(stageElapsedMsRef.current.stage2 / 1000)
    );
    const stage3RawSec = Math.round(stageElapsedMsRef.current.stage3 / 1000);
    const recSec = Math.max(0, Math.round(recording?.durationSeconds || 0));
    const stage3Sec = Math.max(1, stage3RawSec, recSec);

    if (!evalIdempotencyKeyRef.current) {
      evalIdempotencyKeyRef.current = createIdempotencyKey(sessionId);
    }

    try {
      const form = new FormData();
      form.append(
        "meta",
        JSON.stringify({
          sessionId,
          challengeId: content.id,
          idempotencyKey: evalIdempotencyKeyRef.current,
          mapId,
          nodeId,
          selectedLevel,
          stageDurations: {
            stage1Sec,
            stage2Sec,
            stage3Sec,
          },
          answers,
          recordingDurationSec: recSec,
        })
      );

      const uploadBlob = recording?.audioBlob || recording?.blob;
      const uploadMime =
        recording?.audioMimeType || recording?.mimeType || "audio/webm";
      if (uploadBlob && !recording?.isMock) {
        const ext = uploadMime.includes("mp4")
          ? "mp4"
          : uploadMime.includes("ogg")
          ? "ogg"
          : uploadMime.includes("wav")
          ? "wav"
          : "webm";
        form.append("audio", uploadBlob, `speaking.${ext}`);
      }

      const res = await fetch("/api/challenges/evaluate", {
        method: "POST",
        body: form,
      });

      const data = await res.json();
      if (data?.energy) {
        setEnergy(data.energy);
      }

      if (!res.ok) {
        setEvalFailure({
          code: data?.code || "EVAL_FAILED",
          message:
            data?.error ||
            "Evaluasi AI gagal diproses. Kamu dapat mencoba lagi tanpa memotong energi tambahan.",
          canRetry: data?.canRetry ?? true,
          canRefund: Boolean(data?.canRefund),
        });
        setIsSavingStage(false);
        setMascotState("idle");
        stageTransitionLockRef.current = false;
        return;
      }

      setCompletionResult(data as CompletedWithAiResult);
      pendingTransitionRef.current = () => {
        setMascotState("idle");
        setIsSavingStage(false);
        stageTransitionLockRef.current = false;
        setPhase("completed");
      };

      // Play Bibi one-shot success animation before redirecting to Challenge Completed screen
      setMascotState("success");
    } catch {
      setEvalFailure({
        code: "NETWORK_ERROR",
        message:
          "Koneksi terputus saat menghubungi server evaluasi. Coba lagi tanpa biaya energi tambahan.",
        canRetry: true,
        canRefund: false,
      });
      setIsSavingStage(false);
      setMascotState("idle");
      stageTransitionLockRef.current = false;
    }
  }

  async function handleTechnicalRefund() {
    if (!sessionId || refunding) return;
    setRefunding(true);
    try {
      const res = await fetch("/api/challenges/session/refund", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          reason: evalFailure?.message || "Technical AI evaluation failure",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        if (data?.energy) setEnergy(data.energy);
        router.push("/");
        router.refresh();
      } else {
        setEvalFailure((prev) =>
          prev
            ? { ...prev, message: data?.error || prev.message, canRefund: false }
            : null
        );
      }
    } finally {
      setRefunding(false);
    }
  }

  // ============================================================================
  // AI EVALUATING STATE (Clear, calm loading before showing rewards)
  // ============================================================================
  if (phase === "submitting") {
    return (
      <div className="h-[100dvh] overflow-hidden sm:h-auto sm:min-h-screen bg-pure-white flex items-center justify-center px-5">
        <JupiLoader
          size="xl"
          label={tr("AI sedang menilai jawabanmu", "AI is evaluating your answers")}
          sublabel={tr(
            "Stage 1 & 2 + Transkrip & Speaking",
            "Stage 1 & 2 + Transcript & Speaking"
          )}
        />
      </div>
    );
  }

  // ============================================================================
  // COMPLETED SCREEN (Well Done -> Duration Summary -> Sequential XP -> Next Level)
  // ============================================================================
  if (phase === "completed" && completionResult) {
    return <ChallengeCompleted result={completionResult} />;
  }

  // ============================================================================
  // ACTIVE STAGES (1 -> 2 -> 3)
  // ============================================================================
  if (isInActiveStages) {
    const currentStep: 1 | 2 | 3 =
      phase === "stage1" ? 1 : phase === "stage2" ? 2 : 3;

    return (
      <ChallengeLayout
        content={content}
        currentStep={currentStep}
        secondsLeft={secondsLeft}
      >
        {phase === "stage1" && (
          <StageUnderstanding
            questionIndex={stage1Question}
            answers={answers}
            customQuestions={stage1CustomQuestions}
            mascotState={mascotState}
            onMascotSuccessComplete={handleMascotSuccessComplete}
            errorMessage={stageError}
            isSubmitting={isSavingStage}
            onChangeAnswer={(key, val) => handleAnswerChange(key, val)}
            onChangeQuestion={handleStage1QuestionChange}
            onBackToReady={handleBackToReady}
            onContinueToStage2={handleCompleteStage1}
          />
        )}

        {phase === "stage2" && (
          <StagePerspectives
            questionIndex={stage2Question}
            answers={answers}
            customQuestions={stage2CustomQuestions}
            mascotState={mascotState}
            onMascotSuccessComplete={handleMascotSuccessComplete}
            errorMessage={stageError}
            isSubmitting={isSavingStage}
            onChangeAnswer={(key, val) => handleAnswerChange(key, val)}
            onChangeQuestion={handleStage2QuestionChange}
            onBackToStage1={() => {
              if (stageTransitionLockRef.current) return;
              clearTypingDebounce();
              setStageError(null);
              setMascotState("idle");
              transitionStageClock("stage1");
              setStage1Question(2);
              setPhase("stage1");
            }}
            onContinueToStage3={handleCompleteStage2}
          />
        )}

        {phase === "stage3" && (
          <div className="flex-1 min-h-0 flex flex-col gap-2.5 sm:gap-4">
            {isSavingStage && mascotState !== "success" && (
              <div className="rounded-[18px] border border-primary-indigo/25 bg-primary-soft/65 px-4 py-2.5 flex items-center gap-3">
                <JupiLoader size="xs" className="shrink-0" />
                <div className="flex flex-col">
                  <span className="font-headline font-extrabold text-sm text-deep-charcoal">
                    {tr("AI sedang menilai jawabanmu", "AI is evaluating your answers")}
                  </span>
                  <span className="text-xs text-muted-ink">
                    {tr(
                      "Stage 1 & 2 + Transkrip & Speaking",
                      "Stage 1 & 2 + Transcript & Speaking"
                    )}
                  </span>
                </div>
              </div>
            )}

            {evalFailure && (
              <div className="rounded-[18px] border border-secondary-coral/40 bg-secondary-soft p-4 flex flex-col gap-3">
                <div className="flex items-start gap-2.5 text-xs text-deep-charcoal leading-relaxed">
                  <AlertCircle className="w-4 h-4 text-secondary-coral-dark shrink-0 mt-0.5" />
                  <span>{evalFailure.message}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {evalFailure.canRetry && (
                    <button
                      type="button"
                      onClick={handleEvaluateChallenge}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Coba Evaluasi Lagi</span>
                    </button>
                  )}

                  {evalFailure.code === "INVALID_INPUT" && (
                    <button
                      type="button"
                      onClick={() => {
                        setEvalFailure(null);
                        clearTypingDebounce();
                        setMascotState("idle");
                        transitionStageClock("stage1");
                        setPhase("stage1");
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] bg-pure-white border border-border-gray text-deep-charcoal font-headline font-bold text-xs hover:bg-warm-cream"
                    >
                      <span>Lengkapi Jawaban</span>
                    </button>
                  )}

                  {evalFailure.canRefund && (
                    <button
                      type="button"
                      disabled={refunding}
                      onClick={handleTechnicalRefund}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] bg-pure-white border border-border-gray text-secondary-coral-dark font-headline font-bold text-xs hover:bg-warm-cream disabled:opacity-60"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>
                        {refunding ? "Memproses..." : "Refund Energi & Kembali"}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {tutorialNotice && (
              <div className="rounded-[16px] border border-primary-indigo/25 bg-primary-soft/70 px-4 py-3 text-xs font-medium text-deep-charcoal">
                {tutorialNotice}
              </div>
            )}

            <div
              className="flex-1 min-h-0 flex flex-col"
              onClick={() => {
                if (tutorialMode && recording) {
                  setTutorialPreviewInteracted(true);
                }
              }}
            >
              <StageSpeaking
                recording={recording}
                mascotState={mascotState}
                onMascotSuccessComplete={handleMascotSuccessComplete}
                onInteractionStateChange={handleSpeakingInteractionChange}
                onRecorderStateChange={setTutorialRecorderState}
                onMicMenuOpenChange={setTutorialMicMenuOpen}
                isSubmitting={isSavingStage}
                onRecordingComplete={(data) => setRecording(data)}
                onRecordAgain={handleRecordAgain}
                onBackToStage2={() => {
                  if (stageTransitionLockRef.current) return;
                  clearTypingDebounce();
                  setStageError(null);
                  setMascotState("idle");
                  transitionStageClock("stage2");
                  setStage2Question(2);
                  setPhase("stage2");
                }}
                onFinishChallenge={handleEvaluateChallenge}
              />
            </div>
          </div>
        )}
      </ChallengeLayout>
    );
  }

  // ============================================================================
  // PREVIOUSLY COMPLETED CHALLENGE GATE (Shows earned EXP + AI scores + No-EXP Retry warning)
  // ============================================================================
  if (phase === "ready" && showAlreadyCompletedGate && previousCompletion) {
    return (
      <div className="h-[100dvh] overflow-hidden sm:h-auto sm:min-h-screen sm:overflow-visible bg-pure-white flex flex-col justify-between px-4 sm:px-8 py-4 sm:py-8">
        <div className="w-full max-w-3xl mx-auto flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-border-gray bg-pure-white hover:bg-warm-cream text-sm font-headline font-bold text-deep-charcoal shadow-card transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-primary-indigo" />
            <span>Discover</span>
          </Link>

          <EnergyIndicator
            initialEnergy={energy}
            variant="pill"
            onEnergyUpdated={setEnergy}
          />
        </div>

        <main className="w-full max-w-md mx-auto my-auto py-6 flex flex-col items-center">
          <div className="w-full rounded-[24px] border border-border-gray bg-pure-white shadow-soft p-5 sm:p-6 flex flex-col gap-4">
            {/* Compact Status Header */}
            <div className="flex flex-col items-center text-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary-soft text-mint-dark font-headline font-bold text-xs">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{tr("Sudah Selesai", "Completed")}</span>
              </span>
              <h1 className="font-headline font-extrabold text-base sm:text-lg text-deep-charcoal tracking-tight leading-snug line-clamp-2">
                {content.title}
              </h1>
            </div>

            {/* Summary: EXP & AI Score */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-[18px] border border-primary-indigo/20 bg-primary-soft/45 py-3.5 px-3 flex flex-col items-center text-center gap-1">
                <span className="text-[10.5px] font-headline font-bold text-primary-indigo uppercase tracking-wider">
                  EXP
                </span>
                <div className="inline-flex items-center gap-1.5">
                  <XpIcon className="w-5 h-5" />
                  <span className="font-mono font-extrabold text-2xl text-deep-charcoal tabular-nums">
                    +{previousCompletion.xpEarned.total}
                  </span>
                </div>
              </div>

              <div className="rounded-[18px] border border-border-gray bg-warm-cream/75 py-3.5 px-3 flex flex-col items-center text-center gap-1">
                <span className="text-[10.5px] font-headline font-bold text-muted-ink uppercase tracking-wider">
                  {tr("Nilai AI", "AI Score")}
                </span>
                <span className="font-mono font-extrabold text-2xl text-deep-charcoal tabular-nums">
                  {previousCompletion.latestScores.overall}
                  <span className="text-xs font-bold text-muted-ink">/100</span>
                </span>
              </div>
            </div>

            {/* Compact 3-Competency Scores */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-[14px] border border-soft-yellow/70 bg-warm-cream/60 py-2.5 px-2 text-center">
                <p className="text-[10px] font-headline font-bold text-muted-ink truncate">
                  Understanding
                </p>
                <p className="font-mono font-extrabold text-base text-deep-charcoal mt-0.5 tabular-nums">
                  {previousCompletion.latestScores.understanding}
                </p>
              </div>
              <div className="rounded-[14px] border border-secondary-coral/35 bg-secondary-soft/40 py-2.5 px-2 text-center">
                <p className="text-[10px] font-headline font-bold text-muted-ink truncate">
                  Analyzing
                </p>
                <p className="font-mono font-extrabold text-base text-deep-charcoal mt-0.5 tabular-nums">
                  {previousCompletion.latestScores.analyzing}
                </p>
              </div>
              <div className="rounded-[14px] border border-primary-indigo/25 bg-primary-soft/40 py-2.5 px-2 text-center">
                <p className="text-[10px] font-headline font-bold text-muted-ink truncate">
                  Speaking
                </p>
                <p className="font-mono font-extrabold text-base text-deep-charcoal mt-0.5 tabular-nums">
                  {previousCompletion.latestScores.speaking}
                </p>
              </div>
            </div>

            {/* Compact One-Line No-EXP Indicator (No paragraph description) */}
            <div className="rounded-[14px] border border-soft-yellow bg-warning-soft/70 px-3.5 py-2.5 flex items-center justify-center gap-2 text-xs font-headline font-bold text-deep-charcoal">
              <Info className="w-4 h-4 shrink-0" />
              <span>
                {tr("Retry tidak menambah EXP (+0 XP)", "Retry gives no extra EXP (+0 XP)")}
              </span>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  soundManager.play("buttonTap");
                  setRetryConfirmed(true);
                }}
                className="flex-1 py-3.5 px-5 rounded-[16px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-sm border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft inline-flex items-center justify-center gap-2 transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{tr("Retry", "Retry")}</span>
              </button>

              <Link
                href="/"
                className="py-3.5 px-5 rounded-[16px] border border-border-gray bg-pure-white hover:bg-warm-cream text-deep-charcoal font-headline font-bold text-sm inline-flex items-center justify-center transition-colors"
              >
                {tr("Kembali", "Back")}
              </Link>
            </div>
          </div>
        </main>

        <div className="h-4" aria-hidden="true" />
      </div>
    );
  }

  // ============================================================================
  // READY SCREEN ("ready" & "starting" Beat 1 fill animation)
  // ============================================================================
  const isStarting = phase === "starting";
  const isRetrySession = !tutorialMode && Boolean(previousCompletion);

  return (
    <div className="h-[100dvh] overflow-hidden sm:h-auto sm:min-h-screen sm:overflow-visible bg-pure-white flex flex-col justify-between px-4 sm:px-8 py-4 sm:py-8">
      {/* Top Bar: Back to Discover + Clean Server-Synced Energy Pill */}
      <div className="w-full max-w-3xl mx-auto flex items-center justify-between gap-3 shrink-0">
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-full border border-border-gray bg-pure-white hover:bg-warm-cream text-sm font-headline font-bold text-deep-charcoal shadow-card transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-primary-indigo" />
          <span>Discover</span>
        </Link>

        <EnergyIndicator
          initialEnergy={energy}
          variant="pill"
          onEnergyUpdated={setEnergy}
        />
      </div>

      {/* Centered Readiness Focus */}
      <main
        data-tour="challenge-ready-guide"
        className="w-full max-w-2xl mx-auto my-auto py-3 sm:py-8 flex flex-col items-center gap-5 sm:gap-9"
      >
        <div
          className={`flex flex-col items-center text-center gap-3 sm:gap-4 transition-all duration-[400ms] ${
            isStarting ? "opacity-0 -translate-y-2" : "opacity-100 translate-y-0"
          }`}
        >
          <h1 className="font-headline font-extrabold text-2xl sm:text-4xl text-deep-charcoal tracking-tight leading-tight max-w-lg">
            {tr(
              "Apakah kamu siap memulai tantangan?",
              "Are you ready to start the challenge?"
            )}
          </h1>
          {isRetrySession && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-warning-soft border border-soft-yellow font-headline font-bold text-xs text-deep-charcoal">
              <Info className="w-3.5 h-3.5" />
              <span>
                {tr(
                  "Mode Retry · Penilaian AI Saja (+0 XP)",
                  "Retry Mode · AI Score Only (+0 XP)"
                )}
              </span>
            </span>
          )}
        </div>

        {/* 3 Connected Circles (ONLY on Ready screen, with zoomed peek-a-boo mascot eyes) */}
        <div ref={stepperContainerRef} className="w-full will-change-transform">
          <ChallengeProgress litStep={isStarting ? 1 : 0} />
        </div>

        {/* Dropdown + Start CTA */}
        <div
          className={`w-full max-w-sm flex flex-col items-center gap-5 transition-all duration-[400ms] ${
            isStarting
              ? "opacity-0 translate-y-2 pointer-events-none"
              : "opacity-100 translate-y-0"
          }`}
        >
          {evalFailure && (
            <div className="w-full rounded-[14px] border border-secondary-coral/40 bg-secondary-soft px-3.5 py-2.5 flex items-center gap-2 text-xs text-deep-charcoal">
              <AlertCircle className="w-4 h-4 text-secondary-coral-dark shrink-0" />
              <span>{evalFailure.message}</span>
            </div>
          )}

          <div className="w-full flex flex-col items-center gap-2.5">
            <div className="relative w-full">
              <Clock className="w-4 h-4 text-primary-indigo absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                data-tour="challenge-level-select"
                aria-label="Pilih level dan durasi tantangan"
                value={selectedLevel}
                disabled={!tutorialMode && isResumableSession}
                onChange={(e) => {
                  setSelectedLevel(e.target.value as ChallengeUserLevel);
                  if (tutorialMode) setTutorialLevelChanged(true);
                }}
                className="w-full appearance-none pl-11 pr-10 py-3.5 rounded-full border-2 border-border-gray bg-warm-cream hover:border-primary-indigo/40 font-headline font-bold text-sm text-deep-charcoal focus:outline-none focus:border-primary-indigo cursor-pointer transition-colors disabled:opacity-75"
              >
                {selectableLevels.map((lvl) => {
                  const cfg = CHALLENGE_DURATION_BY_LEVEL[lvl];
                  return (
                    <option key={lvl} value={lvl}>
                      {getRankConfig(lvl).name} — {cfg.total} {tr("menit", "min")}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-ink absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {isLowerLevel && (
              <span className="px-3 py-1 rounded-full bg-warning-soft text-deep-charcoal font-headline font-bold text-xs">
                {tr("Skor lebih rendah", "Lower XP score")}
              </span>
            )}
          </div>

          <button
            type="button"
            data-tour="challenge-start-btn"
            onClick={() => handleStart()}
            disabled={isStarting}
            className="w-full py-4 px-6 rounded-[20px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-lg border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft flex items-center justify-center gap-3 transition-all"
          >
            <Play className="w-6 h-6 fill-pure-white" />
            <span>
              {isResumableSession
                ? tr("Mulai dari Stage 1", "Start from Stage 1")
                : tr("Mulai Tantangan", "Start Challenge")}
            </span>
            {!isResumableSession && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[10px] bg-pure-white/20 font-mono text-xs font-semibold">
                <EnergyIcon className="w-3.5 h-3.5" />
                -{energy.challengeCost}
              </span>
            )}
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-[10px] bg-pure-white/15 font-mono text-[11px] font-semibold">
              <CornerDownLeft className="w-3 h-3" />
              Enter
            </span>
          </button>

          {isResumableSession && (
            <button
              type="button"
              onClick={() => handleStart({ restartFresh: true })}
              disabled={isStarting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border-gray bg-pure-white hover:bg-warm-cream text-xs font-headline font-bold text-muted-ink hover:text-deep-charcoal transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                {tr("Reset Jawaban & Mulai Ulang", "Reset Answers & Restart")}
              </span>
            </button>
          )}
        </div>
      </main>

      <div className="h-4" aria-hidden="true" />

      {/* Out of Energy Modal */}
      <OutOfEnergyModal
        open={outOfEnergyOpen}
        energy={energy}
        onClose={() => setOutOfEnergyOpen(false)}
      />
    </div>
  );
}
