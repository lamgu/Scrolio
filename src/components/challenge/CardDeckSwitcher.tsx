"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { emitTutorialCardFlipped } from "@/lib/tutorial-events";

interface CardDeckSwitcherProps {
  /** Front card initially (Stage 1 / Stage 2 Question workspace) */
  questionCard: React.ReactNode;
  /** Back card initially (Instagram Post + Admin-curated comments) */
  postCard: React.ReactNode;
  /** Reset deck back to question-on-top when stage changes */
  resetKey?: string | number;
}

type DeckFace = "question" | "post";
type SwapPhase = "idle" | "peeling" | "settling";

const DRAG_THRESHOLD_PX = 95;
const TOUCH_DRAG_THRESHOLD_PX = 60;
const MAX_DRAG_PX = 180;

/**
 * Interactive 2-card physical deck switcher:
 * - Dragging the top card horizontally OR clicking the faint rotate icon beside the card
 *   smoothly slides the front card out and tucks it underneath while bringing the back card
 *   to the top — keeping both cards mounted so typed answers & Instagram embed never reset.
 */
export function CardDeckSwitcher({
  questionCard,
  postCard,
  resetKey,
}: CardDeckSwitcherProps) {
  const [activeFace, setActiveFace] = useState<DeckFace>("question");
  const [swapPhase, setSwapPhase] = useState<SwapPhase>("idle");
  const [peelDir, setPeelDir] = useState<-1 | 1>(-1);
  const [isDragging, setIsDragging] = useState(false);
  const [iconSpinCount, setIconSpinCount] = useState(0);

  const frontCardRef = useRef<HTMLDivElement>(null);
  const backCardRef = useRef<HTMLDivElement>(null);

  const dragActiveRef = useRef(false);
  const isTouchDragRef = useRef(false);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const lockedAxisRef = useRef<"x" | "y" | null>(null);
  const dragXRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  // Reset to question card when moving between Stage 1 and Stage 2
  useEffect(() => {
    clearTimers();
    setActiveFace("question");
    setSwapPhase("idle");
    setIsDragging(false);
  }, [resetKey, clearTimers]);

  useEffect(() => {
    return () => {
      clearTimers();
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [clearTimers]);

  // Execute smooth 2-phase deck swap: peel out -> z-index flip -> settle into stack
  const triggerDeckSwap = useCallback(
    (direction: -1 | 1 = -1) => {
      if (swapPhase !== "idle") return;
      clearTimers();
      setPeelDir(direction);
      setIconSpinCount((c) => c + 1);
      setSwapPhase("peeling");

      // Phase 1 -> Midpoint z-index swap
      const t1 = window.setTimeout(() => {
        setActiveFace((prev) => {
          const next = prev === "question" ? "post" : "question";
          if (next === "post") {
            emitTutorialCardFlipped();
          }
          return next;
        });
        setSwapPhase("settling");

        // Phase 2 -> Rest cleanly in stacked positions
        const t2 = window.setTimeout(() => {
          setSwapPhase("idle");
        }, 380);
        timersRef.current.push(t2);
      }, 240);

      timersRef.current.push(t1);
    },
    [swapPhase, clearTimers]
  );

  // Direct GPU drag handling for both Desktop mouse (pointer) & Mobile touch (dedicated touchmove with passive:false)
  useEffect(() => {
    function applyDragTransforms(dx: number, thresholdPx = DRAG_THRESHOLD_PX) {
      if (frontCardRef.current) {
        const rot = (dx / MAX_DRAG_PX) * 3.5;
        frontCardRef.current.style.transform = `translate3d(${dx}px, ${Math.abs(dx) * -0.04}px, 0) rotate(${rot.toFixed(2)}deg)`;
      }
      if (backCardRef.current) {
        const progress = Math.min(1, Math.abs(dx) / thresholdPx);
        const y = 16 - progress * 10;
        const scale = 0.955 + progress * 0.035;
        backCardRef.current.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
      }
    }

    function clearInlineTransforms() {
      if (frontCardRef.current) {
        frontCardRef.current.style.transform = "";
      }
      if (backCardRef.current) {
        backCardRef.current.style.transform = "";
      }
    }

    function handlePointerMove(e: PointerEvent) {
      if (!dragActiveRef.current || isTouchDragRef.current) return;

      const dx = e.clientX - startXRef.current;
      const dy = e.clientY - startYRef.current;

      if (!lockedAxisRef.current) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          lockedAxisRef.current = "x";
          setIsDragging(true);
        } else if (Math.abs(dy) > 10) {
          lockedAxisRef.current = "y";
          dragActiveRef.current = false;
          return;
        } else {
          return;
        }
      }

      if (lockedAxisRef.current === "x") {
        const clamped = Math.max(-MAX_DRAG_PX, Math.min(MAX_DRAG_PX, dx));
        dragXRef.current = clamped;

        if (rafRef.current === null) {
          rafRef.current = window.requestAnimationFrame(() => {
            rafRef.current = null;
            applyDragTransforms(dragXRef.current, DRAG_THRESHOLD_PX);
          });
        }
      }
    }

    function handlePointerUp() {
      if (!dragActiveRef.current || isTouchDragRef.current) return;
      dragActiveRef.current = false;

      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      const wasHorizontal = lockedAxisRef.current === "x";
      const finalDx = dragXRef.current;

      lockedAxisRef.current = null;
      dragXRef.current = 0;
      setIsDragging(false);

      clearInlineTransforms();

      if (wasHorizontal && Math.abs(finalDx) >= DRAG_THRESHOLD_PX) {
        triggerDeckSwap(finalDx < 0 ? -1 : 1);
      }
    }

    function handleTouchMove(e: TouchEvent) {
      if (!dragActiveRef.current || !isTouchDragRef.current) return;
      if (e.touches.length !== 1) return;

      const touch = e.touches[0];
      const dx = touch.clientX - startXRef.current;
      const dy = touch.clientY - startYRef.current;

      if (!lockedAxisRef.current) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          lockedAxisRef.current = "x";
          setIsDragging(true);
        } else if (Math.abs(dy) > 10) {
          lockedAxisRef.current = "y";
          dragActiveRef.current = false;
          isTouchDragRef.current = false;
          return;
        } else {
          return;
        }
      }

      if (lockedAxisRef.current === "x") {
        if (e.cancelable) {
          e.preventDefault();
        }
        const clamped = Math.max(-MAX_DRAG_PX, Math.min(MAX_DRAG_PX, dx));
        dragXRef.current = clamped;

        if (rafRef.current === null) {
          rafRef.current = window.requestAnimationFrame(() => {
            rafRef.current = null;
            applyDragTransforms(dragXRef.current, TOUCH_DRAG_THRESHOLD_PX);
          });
        }
      }
    }

    function handleTouchEnd(e: TouchEvent) {
      if (!dragActiveRef.current || !isTouchDragRef.current) return;
      dragActiveRef.current = false;
      isTouchDragRef.current = false;

      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      const wasHorizontal = lockedAxisRef.current === "x";
      const finalDx = dragXRef.current;
      const isCancelled = e.type === "touchcancel";

      lockedAxisRef.current = null;
      dragXRef.current = 0;
      setIsDragging(false);

      clearInlineTransforms();

      if (
        !isCancelled &&
        wasHorizontal &&
        Math.abs(finalDx) >= TOUCH_DRAG_THRESHOLD_PX
      ) {
        triggerDeckSwap(finalDx < 0 ? -1 : 1);
      }
    }

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    window.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("touchend", handleTouchEnd);
    window.addEventListener("touchcancel", handleTouchEnd);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
      window.removeEventListener("touchcancel", handleTouchEnd);
    };
  }, [triggerDeckSwap]);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "touch") return; // Handled cleanly by dedicated touchstart/touchmove
    if (swapPhase !== "idle") return;
    if (e.button !== 0 && e.button !== 2) return;

    // Never hijack typing inside textarea or clicking buttons/links
    const target = e.target as HTMLElement | null;
    if (target?.closest("textarea, input, select, button, a")) {
      return;
    }

    dragActiveRef.current = true;
    isTouchDragRef.current = false;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    lockedAxisRef.current = null;
    dragXRef.current = 0;
  }

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if (swapPhase !== "idle") return;
    if (e.touches.length !== 1) return;

    // Never hijack typing inside textarea or tapping interactive controls
    const target = e.target as HTMLElement | null;
    if (target?.closest("textarea, input, select, button, a")) {
      return;
    }

    const touch = e.touches[0];
    dragActiveRef.current = true;
    isTouchDragRef.current = true;
    startXRef.current = touch.clientX;
    startYRef.current = touch.clientY;
    lockedAxisRef.current = null;
    dragXRef.current = 0;
  }

  function getCardTransform(face: DeckFace): string {
    const isFront = face === activeFace;

    if (swapPhase === "peeling") {
      if (isFront) {
        return `translate3d(${peelDir * 140}px, -12px, 0) rotate(${peelDir * 4}deg) scale(0.97)`;
      }
      // Back card begins rising
      return "translate3d(0, 6px, 0) scale(0.985)";
    }

    if (swapPhase === "settling") {
      if (isFront) {
        // Newly promoted front card rises cleanly to 0,0
        return "translate3d(0, 0, 0) scale(1)";
      }
      // Newly demoted back card tucks smoothly underneath
      return "translate3d(0, 16px, 0) scale(0.955)";
    }

    // Idle resting deck
    return isFront
      ? "translate3d(0, 0, 0) scale(1)"
      : "translate3d(0, 16px, 0) scale(0.955)";
  }

  const questionOnTop = activeFace === "question";

  return (
    <div
      data-tour="card-deck-switcher"
      className="relative w-full max-w-[760px] mx-auto flex-1 min-h-0 flex flex-col sm:flex-none sm:block mt-0 pb-3 sm:pb-8"
    >
      {/* Faint Swap / Flip Icon Button (compact inside top-right corner on mobile, right edge on desktop) */}
      <button
        type="button"
        onClick={() => triggerDeckSwap(-1)}
        aria-label={
          questionOnTop ? "Balik ke postingan" : "Balik ke pertanyaan"
        }
        title={questionOnTop ? "Lihat postingan" : "Kembali ke pertanyaan"}
        className="group absolute top-3 right-3 sm:top-1/2 sm:-right-14 sm:-translate-y-1/2 z-30 w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-border-gray/80 bg-pure-white/90 hover:bg-primary-soft hover:border-primary-indigo/35 text-subtle-ink hover:text-primary-indigo opacity-75 sm:opacity-55 hover:opacity-100 shadow-card flex items-center justify-center transition-all duration-300 active:scale-90"
      >
        <RefreshCw
          className="w-4 h-4 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `rotate(${iconSpinCount * 180}deg)` }}
          strokeWidth={2.3}
        />
      </button>

      {/* 2-Card Physical Stack */}
      <div
        className="relative flex-1 min-h-0 flex flex-col sm:block"
        style={{ touchAction: "pan-y" }}
        onPointerDown={handlePointerDown}
        onTouchStart={handleTouchStart}
        onContextMenu={(e) => {
          if (isDragging) e.preventDefault();
        }}
      >
        {/* CARD 1: QUESTION CARD */}
        <div
          ref={questionOnTop ? frontCardRef : backCardRef}
          onClick={() => {
            // Clicking the peeking edge of the back card smoothly brings it to top
            if (!questionOnTop && swapPhase === "idle") {
              triggerDeckSwap(1);
            }
          }}
          className={`${
            questionOnTop
              ? "relative z-20 flex-1 min-h-0 flex flex-col sm:block"
              : "absolute inset-x-0 top-0 bottom-0 sm:bottom-auto z-10 sm:max-h-[540px] overflow-hidden rounded-[22px] sm:rounded-[24px] cursor-pointer"
          } will-change-transform ${
            isDragging
              ? "transition-none select-none cursor-grabbing"
              : "transition-[transform,opacity,filter] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          } ${
            questionOnTop
              ? "opacity-100"
              : "opacity-65 hover:opacity-80 brightness-[0.97]"
          }`}
          style={{
            transform: getCardTransform("question"),
          }}
        >
          {/* Prevent accidental clicks inside inactive back card */}
          {!questionOnTop && (
            <div className="absolute inset-0 z-30 cursor-pointer" />
          )}
          {questionCard}
        </div>

        {/* CARD 2: POST + COMMENTS CARD */}
        <div
          ref={!questionOnTop ? frontCardRef : backCardRef}
          onClick={() => {
            if (questionOnTop && swapPhase === "idle") {
              triggerDeckSwap(-1);
            }
          }}
          className={`${
            !questionOnTop
              ? "relative z-20 flex-1 min-h-0 flex flex-col sm:block"
              : "absolute inset-x-0 top-0 bottom-0 sm:bottom-auto z-10 sm:max-h-[420px] overflow-hidden rounded-[22px] sm:rounded-[24px] cursor-pointer"
          } will-change-transform ${
            isDragging
              ? "transition-none select-none cursor-grabbing"
              : "transition-[transform,opacity,filter] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          } ${
            !questionOnTop
              ? "opacity-100"
              : "opacity-65 hover:opacity-80 brightness-[0.97]"
          }`}
          style={{
            transform: getCardTransform("post"),
          }}
        >
          {/* Shield over Instagram iframe while dragging OR while tucked behind */}
          {(questionOnTop || isDragging) && (
            <div
              className={`absolute inset-0 z-30 ${
                isDragging ? "cursor-grabbing" : "cursor-pointer"
              }`}
            />
          )}
          {postCard}
        </div>
      </div>
    </div>
  );
}
