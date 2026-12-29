"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  PartyPopper,
  SkipForward,
  Sparkles,
} from "lucide-react";
import { INTERACTIVE_TUTORIAL_STEPS } from "@/lib/tutorial";
import {
  computeSpotlightRect,
  computeTooltipPosition,
  type RectBox,
} from "@/lib/tutorial-positioning";
import {
  emitTutorialSyncPhase,
  TUTORIAL_CHALLENGE_STATE_EVENT,
  type TutorialChallengeSnapshot,
} from "@/lib/tutorial-events";
import type { UserRole, UserTutorialState } from "@/lib/types";

interface InteractiveTutorialOverlayProps {
  userRole: UserRole;
  isAuthenticated: boolean;
  onboardingCompleted: boolean;
  initialTutorial: UserTutorialState | null;
  sampleChallengeId?: string | null;
}

async function persistTutorialAction(payload: {
  action: "start" | "restart" | "progress" | "skip" | "complete";
  current_step?: number;
}): Promise<UserTutorialState | null> {
  try {
    const res = await fetch("/api/tutorial", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { tutorial?: UserTutorialState };
    return data.tutorial ?? null;
  } catch {
    return null;
  }
}

export function InteractiveTutorialOverlay({
  userRole,
  isAuthenticated,
  onboardingCompleted,
  initialTutorial,
  sampleChallengeId = null,
}: InteractiveTutorialOverlayProps) {
  const router = useRouter();
  const pathname = usePathname();

  const isEligible =
    isAuthenticated && userRole === "user" && onboardingCompleted;

  const shouldAutoOpen =
    isEligible &&
    initialTutorial !== null &&
    (initialTutorial.status === "not_started" ||
      initialTutorial.status === "in_progress");

  const [active, setActive] = useState<boolean>(shouldAutoOpen);
  const [completedScreen, setCompletedScreen] = useState<boolean>(false);
  const [stepIndex, setStepIndex] = useState<number>(() => {
    const saved = initialTutorial?.current_step ?? 0;
    return Math.min(Math.max(saved, 0), INTERACTIVE_TUTORIAL_STEPS.length - 1);
  });
  const [rect, setRect] = useState<RectBox | null>(null);
  const [waitingTarget, setWaitingTarget] = useState<boolean>(false);
  const [targetMissing, setTargetMissing] = useState<boolean>(false);
  const [stepValidated, setStepValidated] = useState<boolean>(false);
  const [challengeSnapshot, setChallengeSnapshot] =
    useState<TutorialChallengeSnapshot | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: 1280,
    h: 800,
  });

  const startedNotifiedRef = useRef<boolean>(false);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [tooltipHeight, setTooltipHeight] = useState<number>(280);
  const rawStep = INTERACTIVE_TUTORIAL_STEPS[stepIndex] ?? INTERACTIVE_TUTORIAL_STEPS[0];
  const step = useMemo(() => {
    const isChallengeStep = rawStep.route === "/challenge";
    return {
      ...rawStep,
      route: isChallengeStep
        ? sampleChallengeId
          ? `/challenge/${sampleChallengeId}`
          : "/"
        : rawStep.route,
      routeUrl: isChallengeStep
        ? sampleChallengeId
          ? `/challenge/${sampleChallengeId}?tutorial=1`
          : "/"
        : rawStep.route,
    };
  }, [rawStep, sampleChallengeId]);
  const totalSteps = INTERACTIVE_TUTORIAL_STEPS.length;

  useEffect(() => {
    if (!shouldAutoOpen || startedNotifiedRef.current) return;
    startedNotifiedRef.current = true;
    if (initialTutorial?.status === "not_started") {
      persistTutorialAction({ action: "start", current_step: 0 });
    }
  }, [initialTutorial?.status, shouldAutoOpen]);

  // Listen for manual restart from Settings
  useEffect(() => {
    if (!isEligible) return;

    function handleRestartEvent() {
      setCompletedScreen(false);
      setStepIndex(0);
      setStepValidated(false);
      setChallengeSnapshot(null);
      setTargetMissing(false);
      setRect(null);
      setActive(true);
      persistTutorialAction({ action: "restart", current_step: 0 });
      if (pathname !== "/") {
        router.push("/");
      }
    }

    window.addEventListener("scrolio:start-tutorial", handleRestartEvent);
    return () => {
      window.removeEventListener("scrolio:start-tutorial", handleRestartEvent);
    };
  }, [isEligible, pathname, router]);

  useEffect(() => {
    if (!active) return;
    function updateSize() {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      if (tooltipRef.current) {
        setTooltipHeight(tooltipRef.current.offsetHeight);
      }
    }
    updateSize();
    window.addEventListener("resize", updateSize);

    let tooltipObserver: ResizeObserver | null = null;
    if (tooltipRef.current && typeof ResizeObserver !== "undefined") {
      tooltipObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) {
          setTooltipHeight(entry.contentRect.height + 40);
        } else if (tooltipRef.current) {
          setTooltipHeight(tooltipRef.current.offsetHeight);
        }
      });
      tooltipObserver.observe(tooltipRef.current);
    }

    return () => {
      window.removeEventListener("resize", updateSize);
      tooltipObserver?.disconnect();
    };
  }, [active, stepIndex, stepValidated, waitingTarget, targetMissing]);

  // Keep user on the active step's route (prevent leaving tutorial flow)
  useEffect(() => {
    if (!active || completedScreen || !step) return;
    if (pathname !== step.route) {
      setWaitingTarget(true);
      setTargetMissing(false);
      setRect(null);
      router.push(step.routeUrl || step.route);
    }
  }, [active, completedScreen, pathname, router, step]);

  // Reset per-step validation state when changing steps
  useEffect(() => {
    setStepValidated(false);
  }, [stepIndex]);

  // Listen to real-time challenge state updates from ChallengeReadyClient (tutorialMode)
  useEffect(() => {
    if (!active || completedScreen) return;
    function handleChallengeState(e: Event) {
      const snap = (e as CustomEvent<TutorialChallengeSnapshot>).detail;
      if (snap) setChallengeSnapshot(snap);
    }
    window.addEventListener(TUTORIAL_CHALLENGE_STATE_EVENT, handleChallengeState);
    return () =>
      window.removeEventListener(
        TUTORIAL_CHALLENGE_STATE_EVENT,
        handleChallengeState
      );
  }, [active, completedScreen]);

  // Evaluate live challenge state against the current hands-on step
  useEffect(() => {
    if (!active || completedScreen || !step || !challengeSnapshot) return;
    if (step.id === "challenge-level-duration" && challengeSnapshot.levelChanged) {
      setStepValidated(true);
    } else if (
      step.id === "challenge-start" &&
      challengeSnapshot.phase === "stage1"
    ) {
      setStepValidated(true);
    } else if (
      step.id === "stage1-fill-answer" &&
      challengeSnapshot.phase === "stage2"
    ) {
      setStepValidated(true);
    } else if (
      step.id === "stage2-fill-answer" &&
      challengeSnapshot.phase === "stage3"
    ) {
      setStepValidated(true);
    } else if (
      step.id === "stage3-mic-prep" &&
      challengeSnapshot.micMenuOpen
    ) {
      setStepValidated(true);
    } else if (
      step.id === "stage3-start-record" &&
      challengeSnapshot.recorderState === "recording"
    ) {
      setStepValidated(true);
    } else if (
      step.id === "stage3-stop-record" &&
      challengeSnapshot.hasRecording
    ) {
      setStepValidated(true);
    } else if (
      step.id === "stage3-preview" &&
      challengeSnapshot.previewInteracted
    ) {
      setStepValidated(true);
    }
  }, [active, completedScreen, step, challengeSnapshot]);

  // Find target element & track its bounding rect
  useEffect(() => {
    if (!active || completedScreen || !step || pathname !== step.route) return;

    let cancelled = false;
    setWaitingTarget(true);
    setTargetMissing(false);

    function findTarget(): HTMLElement | null {
      // If CommentsModal is open during Step 2 (discover-feed), spotlight the modal itself
      if (step.id === "discover-feed") {
        const modalEl = document.querySelector('[data-tour="comments-modal"]');
        if (modalEl instanceof HTMLElement) {
          const b = modalEl.getBoundingClientRect();
          if (b.width > 0 && b.height > 0) return modalEl;
        }
      }

      const primary = document.querySelector(step.targetSelector);
      if (primary instanceof HTMLElement) {
        const b = primary.getBoundingClientRect();
        if (b.width > 0 && b.height > 0) return primary;
      }
      if (step.mobileTargetSelector) {
        const mobileEl = document.querySelector(step.mobileTargetSelector);
        if (mobileEl instanceof HTMLElement) {
          const b = mobileEl.getBoundingClientRect();
          if (b.width > 0 && b.height > 0) return mobileEl;
        }
      }
      return null;
    }

    function measureTarget(el: HTMLElement) {
      if (cancelled) return;
      const b = el.getBoundingClientRect();
      setRect(
        computeSpotlightRect(b, {
          w: window.innerWidth,
          h: window.innerHeight,
        })
      );
      setWaitingTarget(false);
      setTargetMissing(false);
    }

    let currentEl: HTMLElement | null = findTarget();
    let resizeObserver: ResizeObserver | null = null;
    let mutationObserver: MutationObserver | null = null;
    let timeoutId: number | null = null;
    let rafId: number | null = null;

    function attachTarget(el: HTMLElement) {
      currentEl = el;
      const b = el.getBoundingClientRect();
      el.scrollIntoView({
        behavior: "smooth",
        block: b.height > window.innerHeight * 0.75 ? "nearest" : "center",
      });
      measureTarget(el);
      resizeObserver = new ResizeObserver(() => measureTarget(el));
      resizeObserver.observe(el);
    }

    if (currentEl) {
      attachTarget(currentEl);
    } else {
      mutationObserver = new MutationObserver(() => {
        const found = findTarget();
        if (found) {
          mutationObserver?.disconnect();
          attachTarget(found);
        }
      });
      mutationObserver.observe(document.body, {
        childList: true,
        subtree: true,
      });

      timeoutId = window.setTimeout(() => {
        if (!cancelled && !currentEl) {
          setWaitingTarget(false);
          setTargetMissing(true);
          setRect(null);
        }
      }, 2800);
    }

    function handleReposition() {
      if (!currentEl || rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        if (currentEl) measureTarget(currentEl);
      });
    }

    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [active, completedScreen, pathname, step, stepValidated]);

  // Real interaction validation per step (no fake timers!)
  useEffect(() => {
    if (
      !active ||
      completedScreen ||
      !step ||
      pathname !== step.route ||
      waitingTarget
    ) {
      return;
    }

    function matchesTarget(node: HTMLElement): boolean {
      if (node.closest(step.targetSelector)) return true;
      if (step.mobileTargetSelector && node.closest(step.mobileTargetSelector)) {
        return true;
      }
      return false;
    }

    function handleCaptureClick(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      // Ignore clicks inside the tutorial tooltip itself
      if (target.closest("[data-tutorial-tooltip='true']")) return;

      if (!matchesTarget(target)) return;

      if (step.id === "dashboard") {
        // Intercept sidebar navigation click so user stays on Step 1 and sees validation
        event.preventDefault();
        event.stopPropagation();
        setStepValidated(true);
      } else if (step.id === "discover-feed") {
        // Allow opening CommentsModal, and validate when comment/detail button is clicked
        if (target.closest("[data-tour-practice='open-content']")) {
          setStepValidated(true);
        }
      } else if (step.id === "stage1-read-prompt") {
        setStepValidated(true);
      } else if (step.id === "stage3-mic-prep") {
        setStepValidated(true);
      } else if (step.id === "stage3-preview") {
        setStepValidated(true);
      } else if (step.id === "evaluation-results") {
        setStepValidated(true);
      } else if (step.id === "profile") {
        // Prevent actual form submit during tutorial, allow inspecting profile/avatar/level
        if (target.closest("button[type='submit']")) {
          event.preventDefault();
          event.stopPropagation();
        }
        setStepValidated(true);
      } else if (step.id === "settings") {
        // Intercept RestartTutorialCard click so it doesn't restart mid-step
        event.preventDefault();
        event.stopPropagation();
        setStepValidated(true);
      }
    }

    document.addEventListener("click", handleCaptureClick, true);
    return () => {
      document.removeEventListener("click", handleCaptureClick, true);
    };
  }, [active, completedScreen, pathname, step, waitingTarget]);

  const handleGoToStep = useCallback(
    async (nextIndex: number) => {
      if (submitting) return;
      window.dispatchEvent(new CustomEvent("scrolio:close-modals"));
      const clamped = Math.min(Math.max(nextIndex, 0), totalSteps - 1);
      const targetStep = INTERACTIVE_TUTORIAL_STEPS[clamped];

      // Keep ChallengeReadyClient phase synchronized when stepping backward
      if (clamped < stepIndex && targetStep) {
        if (targetStep.id.startsWith("challenge-")) {
          emitTutorialSyncPhase({ phase: "ready", clearRecording: true });
        } else if (targetStep.id.startsWith("stage1-")) {
          emitTutorialSyncPhase({
            phase: "stage1",
            question: targetStep.id === "stage1-fill-answer" ? 2 : 1,
          });
        } else if (targetStep.id.startsWith("stage2-")) {
          emitTutorialSyncPhase({
            phase: "stage2",
            question: targetStep.id === "stage2-fill-answer" ? 2 : 1,
          });
        } else if (
          targetStep.id === "stage3-intro" ||
          targetStep.id === "stage3-mic-prep" ||
          targetStep.id === "stage3-start-record" ||
          targetStep.id === "stage3-recording-controls" ||
          targetStep.id === "stage3-stop-record"
        ) {
          emitTutorialSyncPhase({ phase: "stage3", clearRecording: true });
        } else if (
          targetStep.id === "stage3-preview" ||
          targetStep.id === "stage3-finish"
        ) {
          emitTutorialSyncPhase({ phase: "stage3" });
        }
      }

      setStepIndex(clamped);
      setStepValidated(false);
      await persistTutorialAction({
        action: "progress",
        current_step: clamped,
      });
    },
    [stepIndex, submitting, totalSteps]
  );

  const handleSkip = useCallback(async () => {
    if (submitting) return;
    window.dispatchEvent(new CustomEvent("scrolio:close-modals"));
    setSubmitting(true);
    await persistTutorialAction({ action: "skip", current_step: stepIndex });
    setActive(false);
    setCompletedScreen(false);
    setSubmitting(false);
  }, [stepIndex, submitting]);

  const handleFinishTour = useCallback(async () => {
    if (submitting) return;
    window.dispatchEvent(new CustomEvent("scrolio:close-modals"));
    setSubmitting(true);
    await persistTutorialAction({
      action: "complete",
      current_step: totalSteps - 1,
    });
    setCompletedScreen(true);
    setSubmitting(false);
  }, [submitting, totalSteps]);

  const handleCloseCompletion = useCallback(() => {
    setCompletedScreen(false);
    setActive(false);
    if (pathname !== "/") {
      router.push("/");
    }
  }, [pathname, router]);

  if (!isEligible || !active || !step) {
    return null;
  }

  // Completion Screen after Step 6
  if (completedScreen) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tutorial Selesai"
        className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-deep-charcoal/55"
      >
        <div className="w-full max-w-md rounded-[24px] border border-border-gray bg-pure-white shadow-xl p-7 text-center flex flex-col items-center gap-4">
          <span className="w-14 h-14 rounded-full bg-tertiary-soft text-mint-dark flex items-center justify-center">
            <PartyPopper className="w-7 h-7" />
          </span>
          <div className="text-left w-full">
            <h2 className="font-headline font-extrabold text-xl text-deep-charcoal text-center">
              Selamat! Kamu sudah memahami cara menggunakan fitur Tantangan di Scrolio.
            </h2>
            <p className="text-xs sm:text-sm text-muted-ink mt-2 leading-relaxed text-center">
              Ringkasan keterampilan yang sudah kamu praktikkan:
            </p>
            <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-deep-charcoal bg-warm-cream/70 border border-border-gray rounded-[16px] p-3.5">
              {[
                "Memilih level dan durasi",
                "Memulai tantangan",
                "Memahami permasalahan",
                "Menganalisis perspektif",
                "Mengisi jawaban",
                "Menggunakan fitur speaking",
                "Memulai dan menghentikan rekaman",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-mint-dark shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            onClick={handleCloseCompletion}
            className="w-full py-3 px-5 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-sm border-b-2 border-primary-indigo-dark transition-colors"
          >
            Mulai Jelajahi Scrolio
          </button>
        </div>
      </div>
    );
  }

  const canProceed =
    step.validationType === "informative" || stepValidated || targetMissing;
  const isLastStep = stepIndex === totalSteps - 1;

  const tooltipPos = computeTooltipPosition({
    spotlight: rect,
    tooltipHeight,
    viewport,
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Interactive Onboarding Tutorial"
      className="fixed inset-0 z-[80] pointer-events-none"
    >
      {/* 4-Quadrant Overlay Blocking All Outside Elements */}
      {rect ? (
        <>
          <div
            className="fixed top-0 left-0 right-0 bg-deep-charcoal/55 pointer-events-auto transition-all duration-300"
            style={{ height: Math.max(0, rect.top) }}
          />
          <div
            className="fixed left-0 right-0 bottom-0 bg-deep-charcoal/55 pointer-events-auto transition-all duration-300"
            style={{ top: Math.max(0, rect.top + rect.height) }}
          />
          <div
            className="fixed left-0 bg-deep-charcoal/55 pointer-events-auto transition-all duration-300"
            style={{
              top: Math.max(0, rect.top),
              height: rect.height,
              width: Math.max(0, rect.left),
            }}
          />
          <div
            className="fixed right-0 bg-deep-charcoal/55 pointer-events-auto transition-all duration-300"
            style={{
              top: Math.max(0, rect.top),
              height: rect.height,
              left: Math.max(0, rect.left + rect.width),
            }}
          />

          {/* Spotlight Ring */}
          <div
            className="fixed rounded-[18px] border-2 border-primary-indigo shadow-[0_0_0_4px_rgba(98,88,217,0.2)] transition-all duration-300 pointer-events-none"
            style={{
              top: rect.top,
              left: rect.left,
              width: rect.width,
              height: rect.height,
            }}
          />
        </>
      ) : (
        <div className="fixed inset-0 bg-deep-charcoal/55 pointer-events-auto" />
      )}

      {/* Tutorial Tooltip Card (always above overlay, never clipped) */}
      <div
        ref={tooltipRef}
        data-tutorial-tooltip="true"
        className="fixed z-[90] pointer-events-auto rounded-[20px] border border-border-gray bg-pure-white shadow-xl p-5 flex flex-col gap-3.5 overflow-y-auto transition-all duration-300"
        style={{
          width: tooltipPos.width,
          maxHeight: tooltipPos.maxHeight,
          top: tooltipPos.top,
          left: tooltipPos.left,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo font-mono text-[11px] font-bold">
            <Sparkles className="w-3 h-3" />
            <span>
              Langkah {stepIndex + 1}/{totalSteps}
            </span>
          </span>

          <button
            type="button"
            disabled={submitting}
            onClick={handleSkip}
            className="inline-flex items-center gap-1 text-xs font-headline font-bold text-muted-ink hover:text-deep-charcoal transition-colors disabled:opacity-50"
          >
            <span>Skip Tutorial</span>
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center gap-1">
          {INTERACTIVE_TUTORIAL_STEPS.map((s, idx) => (
            <span
              key={s.id}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                idx === stepIndex
                  ? "bg-primary-indigo"
                  : idx < stepIndex
                  ? "bg-mint-accent"
                  : "bg-light-gray"
              }`}
            />
          ))}
        </div>

        {waitingTarget ? (
          <div className="py-4 flex items-center gap-2.5 text-xs text-muted-ink">
            <Loader2 className="w-4 h-4 animate-spin text-primary-indigo" />
            <span>Memuat halaman &amp; elemen target...</span>
          </div>
        ) : (
          <>
            <div>
              <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
                {step.title}
              </h2>
              <p className="text-xs text-muted-ink leading-relaxed mt-1">
                {step.description}
              </p>
            </div>

            {step.exampleAnswer && !targetMissing && (
              <div className="rounded-[12px] border border-border-gray bg-warm-cream/75 p-2.5 text-[11px] text-deep-charcoal leading-relaxed">
                <span className="block font-headline font-extrabold text-primary-indigo mb-1">
                  Contoh Referensi (jangan disalin langsung):
                </span>
                <span className="italic text-muted-ink">{step.exampleAnswer}</span>
              </div>
            )}

            {!targetMissing ? (
              <div
                className={`rounded-[12px] border px-3 py-2.5 text-[11px] flex items-start gap-2 ${
                  stepValidated
                    ? "border-mint-dark/30 bg-tertiary-soft text-deep-charcoal"
                    : "border-primary-indigo/25 bg-primary-soft/60 text-deep-charcoal"
                }`}
              >
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    stepValidated ? "text-mint-dark" : "text-primary-indigo"
                  }`}
                />
                <span>
                  {stepValidated ? step.successMessage : step.instruction}
                </span>
              </div>
            ) : (
              <div className="rounded-[12px] border border-border-gray bg-warm-cream px-3 py-2.5 text-[11px] text-muted-ink">
                {step.fallbackNote ||
                  "Elemen target belum tersedia saat ini. Kamu tetap dapat melanjutkan."}
              </div>
            )}
          </>
        )}

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border-gray">
          <button
            type="button"
            disabled={stepIndex === 0 || submitting}
            onClick={() => handleGoToStep(stepIndex - 1)}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-[10px] border border-border-gray bg-pure-white hover:bg-light-gray text-xs font-headline font-bold text-deep-charcoal transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>

          {!isLastStep ? (
            <button
              type="button"
              disabled={!canProceed || waitingTarget || submitting}
              onClick={() => handleGoToStep(stepIndex + 1)}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-[10px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white text-xs font-headline font-bold border-b-2 border-primary-indigo-dark transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!canProceed || waitingTarget || submitting}
              onClick={handleFinishTour}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white text-xs font-headline font-bold border-b-2 border-primary-indigo-dark transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <span>Selesai</span>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
