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
import type { UserRole, UserTutorialState } from "@/lib/types";

interface InteractiveTutorialOverlayProps {
  userRole: UserRole;
  isAuthenticated: boolean;
  onboardingCompleted: boolean;
  initialTutorial: UserTutorialState | null;
  sampleChallengeId?: string | null;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PADDING = 8;

const CHALLENGE_SIMULATION_STAGES = [
  {
    stage: 1,
    name: "Understanding Problems",
    mascot: "Tilo",
    question: "Apa masalah utama & siapa yang terdampak?",
    sampleAnswer:
      "Masalah utamanya adalah judul clickbait yang memotong konteks berita, sehingga pembaca cepat mengambil kesimpulan keliru.",
    ctaLabel: "Lanjut ke Tahap 2",
  },
  {
    stage: 2,
    name: "Analyzing Perspectives",
    mascot: "Bibi",
    question: "Bagaimana sudut pandang lain & pendapatmu?",
    sampleAnswer:
      "Kreator mengejar perhatian cepat, sementara audiens butuh informasi utuh. Menurut saya, verifikasi sumber sebelum berkomentar sangat penting.",
    ctaLabel: "Lanjut ke Tahap 3",
  },
  {
    stage: 3,
    name: "Speaking",
    mascot: "Jupi",
    question: "Sampaikan kesimpulanmu secara lisan (1–3 menit):",
    sampleAnswer:
      "\"Singkatnya, framing visual bisa menyesatkan. Mari biasakan cek konteks asli sebelum menyimpulkan atau membagikan informasi.\"",
    ctaLabel: "Selesaikan Simulasi",
  },
] as const;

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
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [waitingTarget, setWaitingTarget] = useState<boolean>(false);
  const [targetMissing, setTargetMissing] = useState<boolean>(false);
  const [stepValidated, setStepValidated] = useState<boolean>(false);
  const [simStage, setSimStage] = useState<number>(0);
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
    return {
      ...rawStep,
      route:
        rawStep.id === "challenge"
          ? sampleChallengeId
            ? `/challenge/${sampleChallengeId}`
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
      setSimStage(0);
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
    return () => window.removeEventListener("resize", updateSize);
  }, [active, stepIndex, stepValidated, waitingTarget, targetMissing, simStage]);

  // Keep user on the active step's route (prevent leaving tutorial flow)
  useEffect(() => {
    if (!active || completedScreen || !step) return;
    if (pathname !== step.route) {
      setWaitingTarget(true);
      setTargetMissing(false);
      setRect(null);
      router.push(step.route);
    }
  }, [active, completedScreen, pathname, router, step]);

  // Find target element & track its bounding rect
  useEffect(() => {
    if (!active || completedScreen || !step || pathname !== step.route) return;

    let cancelled = false;
    setWaitingTarget(true);
    setTargetMissing(false);
    setStepValidated(false);
    setSimStage(0);

    function findTarget(): HTMLElement | null {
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
      const rawTop = Math.max(8, b.top - PADDING);
      const rawLeft = Math.max(8, b.left - PADDING);
      const maxBottom = Math.min(window.innerHeight - 8, b.bottom + PADDING);
      const maxRight = Math.min(window.innerWidth - 8, b.right + PADDING);
      setRect({
        top: rawTop,
        left: rawLeft,
        width: Math.max(40, maxRight - rawLeft),
        height: Math.max(40, maxBottom - rawTop),
      });
      setWaitingTarget(false);
      setTargetMissing(false);
    }

    let currentEl: HTMLElement | null = findTarget();
    let resizeObserver: ResizeObserver | null = null;
    let mutationObserver: MutationObserver | null = null;
    let timeoutId: number | null = null;

    function attachTarget(el: HTMLElement) {
      currentEl = el;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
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
      if (currentEl) measureTarget(currentEl);
    }

    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [active, completedScreen, pathname, step]);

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
      } else if (step.id === "challenge") {
        // Intercept challenge navigation/card action so user doesn't leave tour or spend energy
        const isChallengeAction =
          target.closest("button") || target.closest("a") || target.closest("article");
        if (isChallengeAction) {
          event.preventDefault();
          event.stopPropagation();
          setStepValidated(true);
        }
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
      setStepIndex(clamped);
      setStepValidated(false);
      setSimStage(0);
      await persistTutorialAction({
        action: "progress",
        current_step: clamped,
      });
    },
    [submitting, totalSteps]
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
          <div>
            <h2 className="font-headline font-extrabold text-xl text-deep-charcoal">
              Tutorial Selesai!
            </h2>
            <p className="text-xs sm:text-sm text-muted-ink mt-1.5 leading-relaxed">
              Kamu sudah mengenal Dashboard, Discover Feed, Tantangan, Hasil Evaluasi,
              Profil, dan Settings. Sekarang kamu siap berlatih berpikir kritis di Scrolio.
            </p>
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

  const canProceed = stepValidated || targetMissing;
  const isLastStep = stepIndex === totalSteps - 1;

  // Responsive tooltip coordinates that NEVER overlap the spotlight target when space exists
  const tooltipWidth = Math.min(340, viewport.w - 24);
  const maxTooltipHeight = Math.min(440, viewport.h - 32);
  const actualH = Math.min(tooltipHeight, maxTooltipHeight);
  let tooltipTop = Math.max(16, (viewport.h - actualH) / 2);
  let tooltipLeft = Math.max(12, (viewport.w - tooltipWidth) / 2);

  if (rect) {
    const spaceRight = viewport.w - (rect.left + rect.width);
    const spaceLeft = rect.left;
    const spaceBelow = viewport.h - (rect.top + rect.height);
    const spaceAbove = rect.top;

    if (spaceRight >= tooltipWidth + 16) {
      // Place cleanly in the right area beside the spotlight
      tooltipLeft = rect.left + rect.width + 12;
      tooltipTop = Math.min(
        Math.max(16, rect.top),
        Math.max(16, viewport.h - actualH - 16)
      );
    } else if (spaceLeft >= tooltipWidth + 16) {
      // Place cleanly in the left area beside the spotlight
      tooltipLeft = rect.left - tooltipWidth - 12;
      tooltipTop = Math.min(
        Math.max(16, rect.top),
        Math.max(16, viewport.h - actualH - 16)
      );
    } else if (spaceBelow >= actualH + 16) {
      tooltipTop = rect.top + rect.height + 12;
      tooltipLeft = Math.min(
        Math.max(12, rect.left + (rect.width - tooltipWidth) / 2),
        Math.max(12, viewport.w - tooltipWidth - 12)
      );
    } else if (spaceAbove >= actualH + 16) {
      tooltipTop = rect.top - actualH - 12;
      tooltipLeft = Math.min(
        Math.max(12, rect.left + (rect.width - tooltipWidth) / 2),
        Math.max(12, viewport.w - tooltipWidth - 12)
      );
    } else if (spaceBelow >= spaceAbove) {
      tooltipTop = Math.min(
        rect.top + rect.height + 12,
        Math.max(16, viewport.h - actualH - 16)
      );
      tooltipLeft = Math.max(12, (viewport.w - tooltipWidth) / 2);
    } else {
      tooltipTop = 16;
      tooltipLeft = Math.max(12, (viewport.w - tooltipWidth) / 2);
    }
  }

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
          width: tooltipWidth,
          maxHeight: maxTooltipHeight,
          top: tooltipTop,
          left: tooltipLeft,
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

            {step.id === "challenge" && !stepValidated ? (
              <div className="rounded-[14px] border border-primary-indigo/25 bg-primary-soft/50 p-3.5 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-headline font-extrabold text-primary-indigo">
                    Contoh Tahap {CHALLENGE_SIMULATION_STAGES[simStage].stage}/3:{" "}
                    {CHALLENGE_SIMULATION_STAGES[simStage].name} (
                    {CHALLENGE_SIMULATION_STAGES[simStage].mascot})
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-deep-charcoal">
                  {CHALLENGE_SIMULATION_STAGES[simStage].question}
                </p>
                <div className="rounded-[10px] bg-pure-white border border-border-gray p-2.5 text-[11px] text-muted-ink italic leading-relaxed">
                  {CHALLENGE_SIMULATION_STAGES[simStage].sampleAnswer}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (simStage < CHALLENGE_SIMULATION_STAGES.length - 1) {
                      setSimStage((s) => s + 1);
                    } else {
                      setStepValidated(true);
                    }
                  }}
                  className="w-full py-2 px-3 rounded-[10px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white text-[11px] font-headline font-bold transition-colors"
                >
                  {CHALLENGE_SIMULATION_STAGES[simStage].ctaLabel}
                </button>
              </div>
            ) : !targetMissing ? (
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
