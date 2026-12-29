"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowDown,
  CheckCircle2,
  CornerDownLeft,
  MoveRight,
  RefreshCw,
  X,
} from "lucide-react";
import { INTERACTIVE_TUTORIAL_STEPS } from "@/lib/tutorial";
import { computeSpotlightRect, type RectBox } from "@/lib/tutorial-positioning";
import {
  setTutorialOverlayActive,
  TUTORIAL_CARD_FLIPPED_EVENT,
  TUTORIAL_CHALLENGE_STATE_EVENT,
  TUTORIAL_FEED_SWIPED_EVENT,
  type TutorialChallengeSnapshot,
} from "@/lib/tutorial-events";
import { useLanguage } from "@/components/shared/LanguageProvider";
import { soundManager } from "@/lib/sound";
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

/**
 * Super-clean, hands-on 4-action tutorial with command-only text:
 * 1. Scroll down briefly on Discover
 * 2. Hold & swipe a feed card to the right
 * 3. Press Enter to start Challenge
 * 4. Swipe the card to see the post -> Done -> Return to Discover
 */
export function InteractiveTutorialOverlay({
  userRole,
  isAuthenticated,
  onboardingCompleted,
  initialTutorial,
  sampleChallengeId = null,
}: InteractiveTutorialOverlayProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { lang, tr } = useLanguage();

  const isEligible =
    isAuthenticated && userRole === "user" && onboardingCompleted;

  const shouldAutoOpen =
    isEligible &&
    initialTutorial !== null &&
    (initialTutorial.status === "not_started" ||
      initialTutorial.status === "in_progress");

  const [active, setActive] = useState<boolean>(shouldAutoOpen);
  const [stepIndex, setStepIndex] = useState<number>(() => {
    const saved = initialTutorial?.current_step ?? 0;
    // Always clamp cleanly to the simplified 4-step range (0..3)
    return Math.min(Math.max(saved, 0), INTERACTIVE_TUTORIAL_STEPS.length - 1);
  });
  const [stepDone, setStepDone] = useState<boolean>(false);
  const [rect, setRect] = useState<RectBox | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const startedNotifiedRef = useRef(false);
  const advancingRef = useRef(false);
  const scrollBaselineRef = useRef(0);

  const totalSteps = INTERACTIVE_TUTORIAL_STEPS.length;
  const step = INTERACTIVE_TUTORIAL_STEPS[stepIndex] ?? INTERACTIVE_TUTORIAL_STEPS[0];

  // Keep global tutorial flag in sync so FeedCard appends `?tutorial=1` safely
  useEffect(() => {
    setTutorialOverlayActive(isEligible && active);
    return () => {
      setTutorialOverlayActive(false);
    };
  }, [isEligible, active]);

  // Mark started once on first auto-open
  useEffect(() => {
    if (!shouldAutoOpen || startedNotifiedRef.current) return;
    startedNotifiedRef.current = true;
    if (initialTutorial?.status === "not_started") {
      void persistTutorialAction({ action: "start", current_step: 0 });
    }
  }, [initialTutorial?.status, shouldAutoOpen]);

  // Allow manual restart via custom event
  useEffect(() => {
    if (!isEligible) return;
    function handleRestart() {
      advancingRef.current = false;
      setStepIndex(0);
      setStepDone(false);
      setRect(null);
      setActive(true);
      void persistTutorialAction({ action: "restart", current_step: 0 });
      if (pathname !== "/") {
        router.push("/");
      }
    }
    window.addEventListener("scrolio:start-tutorial", handleRestart);
    return () =>
      window.removeEventListener("scrolio:start-tutorial", handleRestart);
  }, [isEligible, pathname, router]);

  // Ensure user is on the right page for Steps 1 & 2 (Discover) or Step 3/4 (Challenge)
  useEffect(() => {
    if (!isEligible || !active) return;
    if (step.route === "/" && pathname !== "/") {
      router.push("/");
    } else if (
      step.route === "/challenge" &&
      !pathname.startsWith("/challenge/") &&
      sampleChallengeId
    ) {
      router.push(`/challenge/${sampleChallengeId}?tutorial=1`);
    }
  }, [isEligible, active, step.route, pathname, router, sampleChallengeId]);

  const advanceToStep = useCallback(
    (nextIdx: number, delayMs = 420) => {
      if (advancingRef.current) return;
      advancingRef.current = true;
      setStepDone(true);
      soundManager.play("stageComplete");

      window.setTimeout(() => {
        if (nextIdx >= totalSteps) {
          // Final step complete -> persist & return to Discover!
          void persistTutorialAction({
            action: "complete",
            current_step: totalSteps - 1,
          });
          setTutorialOverlayActive(false);
          setActive(false);
          setStepDone(false);
          advancingRef.current = false;
          router.push("/");
          router.refresh();
          return;
        }

        setStepIndex(nextIdx);
        setStepDone(false);
        advancingRef.current = false;
        void persistTutorialAction({
          action: "progress",
          current_step: nextIdx,
        });
      }, delayMs);
    },
    [router, totalSteps]
  );

  // STEP 1: Scroll down briefly on Discover
  useEffect(() => {
    if (!isEligible || !active || step.id !== "scroll-feed" || pathname !== "/") {
      return;
    }

    scrollBaselineRef.current = window.scrollY;

    function handleScroll() {
      const traveled = window.scrollY - scrollBaselineRef.current;
      if (window.scrollY >= 120 || traveled >= 100) {
        advanceToStep(1, 450);
      }
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isEligible, active, step.id, pathname, advanceToStep]);

  // STEP 2: Swipe feed card right -> enters /challenge/[id]?tutorial=1
  useEffect(() => {
    if (!isEligible || !active || step.id !== "swipe-feed") return;

    // If user already arrived on /challenge/*, immediately advance to Step 3
    if (pathname.startsWith("/challenge/")) {
      advanceToStep(2, 120);
      return;
    }

    function handleSwiped() {
      advanceToStep(2, 300);
    }

    window.addEventListener(TUTORIAL_FEED_SWIPED_EVENT, handleSwiped);
    return () =>
      window.removeEventListener(TUTORIAL_FEED_SWIPED_EVENT, handleSwiped);
  }, [isEligible, active, step.id, pathname, advanceToStep]);

  // STEP 3: Press Enter (or click Start) on Challenge Ready screen
  useEffect(() => {
    if (!isEligible || !active || step.id !== "press-enter") return;

    function handleChallengeState(e: Event) {
      const snap = (e as CustomEvent<TutorialChallengeSnapshot>).detail;
      if (snap && (snap.phase === "starting" || snap.phase === "stage1")) {
        advanceToStep(3, 350);
      }
    }

    window.addEventListener(TUTORIAL_CHALLENGE_STATE_EVENT, handleChallengeState);
    return () =>
      window.removeEventListener(
        TUTORIAL_CHALLENGE_STATE_EVENT,
        handleChallengeState
      );
  }, [isEligible, active, step.id, advanceToStep]);

  // STEP 4: Swipe/flip the question card to view the post -> Done -> Return to Discover
  useEffect(() => {
    if (!isEligible || !active || step.id !== "flip-card") return;

    function handleFlipped() {
      // Give user ~1.1s to admire the flipped post + comments card before returning to Discover
      advanceToStep(totalSteps, 1150);
    }

    window.addEventListener(TUTORIAL_CARD_FLIPPED_EVENT, handleFlipped);
    return () =>
      window.removeEventListener(TUTORIAL_CARD_FLIPPED_EVENT, handleFlipped);
  }, [isEligible, active, step.id, totalSteps, advanceToStep]);

  // Track subtle non-blocking spotlight ring around the target element (Steps 2, 3, 4)
  useEffect(() => {
    if (!isEligible || !active || !step.targetSelector) {
      setRect(null);
      return;
    }

    let cancelled = false;
    let rafId = 0;

    function pickBestTarget(): HTMLElement | null {
      if (!step.targetSelector) return null;
      // On swipe-feed, prefer the feed card currently closest to viewport center
      if (step.id === "swipe-feed") {
        const cards = Array.from(
          document.querySelectorAll('[data-tour="discover-feed"]')
        ).filter((el): el is HTMLElement => el instanceof HTMLElement);
        if (cards.length > 0) {
          const midY = window.innerHeight / 2;
          let best = cards[0];
          let bestDist = Infinity;
          for (const card of cards) {
            const b = card.getBoundingClientRect();
            const d = Math.abs(b.top + b.height / 2 - midY);
            if (b.height > 0 && d < bestDist) {
              best = card;
              bestDist = d;
            }
          }
          return best;
        }
      }

      const el = document.querySelector(step.targetSelector);
      if (el instanceof HTMLElement) {
        const b = el.getBoundingClientRect();
        if (b.width > 0 && b.height > 0) return el;
      }
      return null;
    }

    function measure() {
      rafId = 0;
      if (cancelled) return;
      const el = pickBestTarget();
      if (!el) {
        setRect(null);
        return;
      }
      const b = el.getBoundingClientRect();
      setRect(
        computeSpotlightRect(b, {
          w: window.innerWidth,
          h: window.innerHeight,
        })
      );
    }

    function scheduleMeasure() {
      if (rafId) return;
      rafId = window.requestAnimationFrame(measure);
    }

    measure();
    const observer = new MutationObserver(scheduleMeasure);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", scheduleMeasure, true);
    window.addEventListener("resize", scheduleMeasure);

    return () => {
      cancelled = true;
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleMeasure, true);
      window.removeEventListener("resize", scheduleMeasure);
    };
  }, [isEligible, active, step.id, step.targetSelector, pathname]);

  const handleSkip = useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);
    setTutorialOverlayActive(false);
    await persistTutorialAction({ action: "skip", current_step: stepIndex });
    setActive(false);
    setSubmitting(false);
    if (pathname.startsWith("/challenge/")) {
      router.push("/");
    }
  }, [pathname, router, stepIndex, submitting]);

  if (!isEligible || !active) {
    return null;
  }

  const commandText = stepDone
    ? lang === "en"
      ? step.doneEn
      : step.doneId
    : lang === "en"
    ? step.commandEn
    : step.commandId;

  const StepIcon = stepDone
    ? CheckCircle2
    : step.id === "scroll-feed"
    ? ArrowDown
    : step.id === "swipe-feed"
    ? MoveRight
    : step.id === "press-enter"
    ? CornerDownLeft
    : RefreshCw;

  return (
    <div
      aria-live="polite"
      className="fixed inset-0 z-[80] pointer-events-none"
    >
      {/* Non-blocking Spotlight Ring (never interferes with scroll, drag, or keyboard) */}
      {rect && !stepDone && (
        <div
          aria-hidden="true"
          className="fixed rounded-[22px] border-2 border-primary-indigo shadow-[0_0_0_5px_rgba(98,88,217,0.18)] transition-all duration-300 pointer-events-none"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          }}
        />
      )}

      {/* Minimal Floating Command Pill — Instruction Text Only */}
      <div
        data-tutorial-tooltip="true"
        className="fixed bottom-20 lg:bottom-7 left-1/2 -translate-x-1/2 z-[90] pointer-events-auto w-[calc(100%-2rem)] max-w-md"
      >
        <div
          className={`rounded-full border px-4 py-3 shadow-xl backdrop-blur-md flex items-center justify-between gap-3 transition-all duration-300 ${
            stepDone
              ? "border-mint-accent bg-tertiary-soft/95 text-deep-charcoal"
              : "border-primary-indigo/25 bg-pure-white/95 text-deep-charcoal"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                stepDone
                  ? "bg-mint-accent text-mint-dark"
                  : "bg-primary-indigo text-pure-white"
              }`}
            >
              <StepIcon
                className={`w-4 h-4 ${
                  !stepDone && step.id === "scroll-feed"
                    ? "animate-bounce"
                    : ""
                }`}
                strokeWidth={2.5}
              />
            </span>

            <div className="min-w-0 flex flex-col gap-1">
              <p className="font-headline font-extrabold text-sm text-deep-charcoal truncate">
                {commandText}
              </p>
              <div className="flex items-center gap-1">
                {INTERACTIVE_TUTORIAL_STEPS.map((s, idx) => (
                  <span
                    key={s.id}
                    className={`h-1 rounded-full transition-all duration-300 ${
                      idx === stepIndex
                        ? "w-6 bg-primary-indigo"
                        : idx < stepIndex
                        ? "w-3 bg-mint-dark"
                        : "w-3 bg-border-gray"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleSkip}
            aria-label={tr("Lewati tutorial", "Skip tutorial")}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full hover:bg-light-gray text-[11px] font-headline font-bold text-muted-ink hover:text-deep-charcoal transition-colors shrink-0 disabled:opacity-50"
          >
            <span>{tr("Lewati", "Skip")}</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
