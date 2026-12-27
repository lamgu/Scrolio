"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LottieSvg, type LottieHandle } from "lottie-react";

export type ChallengeMascotName = "jupi" | "tilo" | "bibi";
export type ChallengeMascotState = "idle" | "interacting" | "success";
export type ChallengeMascotSize = "sm" | "md" | "lg" | "xl";

export interface ChallengeMascotProps {
  mascot: ChallengeMascotName;
  animationState: ChallengeMascotState;
  size?: ChallengeMascotSize;
  className?: string;
  onSuccessComplete?: () => void;
}

type LottieJsonData = Record<string, unknown>;

/**
 * Tight per-mascot SVG viewBox inside the 512x512 Lottie canvas so each mascot
 * renders large, crisp, and centered with full headroom for its success jump & sparkles.
 */
const MASCOT_META: Record<
  ChallengeMascotName,
  { label: string; fallbackSrc: string; viewBoxSize: string }
> = {
  jupi: {
    label: "Jupi",
    fallbackSrc: "/images/Jupi.svg",
    viewBoxSize: "86 80 340 340",
  },
  tilo: {
    label: "Tilo",
    fallbackSrc: "/images/Tilo.svg",
    viewBoxSize: "56 26 400 400",
  },
  bibi: {
    label: "Bibi",
    fallbackSrc: "/images/Bibi.svg",
    viewBoxSize: "86 112 340 340",
  },
};

const SIZE_CLASSES: Record<ChallengeMascotSize, string> = {
  sm: "w-16 h-16 sm:w-20 sm:h-20",
  md: "w-20 h-20 sm:w-24 sm:h-24",
  lg: "w-24 h-24 sm:w-28 sm:h-28",
  xl: "w-28 h-28 sm:w-36 sm:h-36",
};

const STATE_MOTION_CLASSES: Record<ChallengeMascotState, string> = {
  idle: "scale-100 translate-y-0",
  interacting: "scale-[1.06] -translate-y-0.5",
  success: "scale-[1.08] -translate-y-1",
};

const ALL_STATES: ChallengeMascotState[] = ["idle", "interacting", "success"];
const SUCCESS_SETTLE_DELAY_MS = 450;

// Module-level cache so state transitions (idle <-> interacting -> success) are instant & flicker-free
const lottieCache = new Map<string, LottieJsonData>();
const inFlightRequests = new Map<string, Promise<LottieJsonData>>();

function getCacheKey(
  mascot: ChallengeMascotName,
  state: ChallengeMascotState
): string {
  return `${mascot}-${state}`;
}

function getAnimationPath(
  mascot: ChallengeMascotName,
  state: ChallengeMascotState
): string {
  return `/animations/${mascot}-${state}.json`;
}

function cloneAnimationData(data: LottieJsonData): LottieJsonData {
  // lottie-web mutates animationData internally; always pass a fresh clone per playback instance
  if (typeof structuredClone === "function") {
    return structuredClone(data);
  }
  return JSON.parse(JSON.stringify(data)) as LottieJsonData;
}

function isValidLottieJson(data: unknown): data is LottieJsonData {
  if (!data || typeof data !== "object") return false;
  const candidate = data as Record<string, unknown>;
  return (
    Array.isArray(candidate.layers) &&
    candidate.layers.length > 0 &&
    typeof candidate.fr === "number" &&
    typeof candidate.op === "number"
  );
}

async function loadLottieJson(
  mascot: ChallengeMascotName,
  state: ChallengeMascotState
): Promise<LottieJsonData> {
  const key = getCacheKey(mascot, state);
  const cached = lottieCache.get(key);
  if (cached) return cached;

  const existing = inFlightRequests.get(key);
  if (existing) return existing;

  const promise = fetch(getAnimationPath(mascot, state), {
    cache: "force-cache",
  })
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} loading ${key}.json`);
      }
      const json: unknown = await res.json();
      if (!isValidLottieJson(json)) {
        throw new Error(`Invalid Lottie JSON structure for ${key}.json`);
      }
      lottieCache.set(key, json);
      return json;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, promise);
  return promise;
}

/**
 * Reusable ChallengeMascot powered by lottie-react (SVG renderer).
 * - Preloads idle, interacting, and success states for the active mascot for zero-flicker switching.
 * - Tight per-mascot viewBoxSize renders each mascot large, crisp, and centered with zero clipping.
 * - Explicitly starts playback on DOM ready so animations never freeze silently on Windows.
 * - Loops idle & interacting; plays success once + brief settle beat before firing onSuccessComplete.
 * - Provides an official SVG fallback if JSON fails to load and cleans up cleanly on unmount.
 */
export function ChallengeMascot({
  mascot,
  animationState,
  size = "lg",
  className = "",
  onSuccessComplete,
}: ChallengeMascotProps) {
  const activeKey = getCacheKey(mascot, animationState);
  const meta = MASCOT_META[mascot];

  const [rendered, setRendered] = useState<{
    key: string;
    data: LottieJsonData;
  } | null>(() => {
    const initial = lottieCache.get(activeKey);
    return initial ? { key: activeKey, data: cloneAnimationData(initial) } : null;
  });
  const [hasError, setHasError] = useState(false);

  const lottieRef = useRef<LottieHandle | null>(null);
  const onSuccessCompleteRef = useRef(onSuccessComplete);
  const successCompletedRef = useRef(false);
  const settleTimeoutRef = useRef<number | null>(null);
  const safetyTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    onSuccessCompleteRef.current = onSuccessComplete;
  }, [onSuccessComplete]);

  const clearTimers = useCallback(() => {
    if (settleTimeoutRef.current !== null) {
      window.clearTimeout(settleTimeoutRef.current);
      settleTimeoutRef.current = null;
    }
    if (safetyTimeoutRef.current !== null) {
      window.clearTimeout(safetyTimeoutRef.current);
      safetyTimeoutRef.current = null;
    }
  }, []);

  // Preload all 3 states for the active mascot so transitions are instant & flicker-free
  useEffect(() => {
    ALL_STATES.forEach((st) => {
      loadLottieJson(mascot, st).catch(() => {
        // Handled per-active-state below if actually needed
      });
    });
  }, [mascot]);

  // Load the requested animation state
  useEffect(() => {
    let cancelled = false;
    setHasError(false);

    const cached = lottieCache.get(activeKey);
    if (cached) {
      setRendered({ key: activeKey, data: cloneAnimationData(cached) });
      return () => {
        cancelled = true;
      };
    }

    loadLottieJson(mascot, animationState)
      .then((json) => {
        if (cancelled) return;
        setRendered({ key: activeKey, data: cloneAnimationData(json) });
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("[ChallengeMascot] Failed to load Lottie JSON:", err);
        setHasError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [mascot, animationState, activeKey]);

  // Clean up Lottie instance and timers on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      clearTimers();
      try {
        lottieRef.current?.stop();
        lottieRef.current?.animationItem?.destroy();
      } catch {
        // Ignore cleanup errors if already destroyed
      }
    };
  }, [clearTimers]);

  const fireSuccessOnce = useCallback(() => {
    if (successCompletedRef.current) return;
    successCompletedRef.current = true;
    clearTimers();
    onSuccessCompleteRef.current?.();
  }, [clearTimers]);

  const scheduleSuccessCompleteAfterSettle = useCallback(() => {
    if (successCompletedRef.current || settleTimeoutRef.current !== null) return;
    settleTimeoutRef.current = window.setTimeout(() => {
      settleTimeoutRef.current = null;
      fireSuccessOnce();
    }, SUCCESS_SETTLE_DELAY_MS);
  }, [fireSuccessOnce]);

  // Manage one-shot success fallback safety timer so stage transitions never stall
  useEffect(() => {
    clearTimers();

    if (animationState !== "success") {
      successCompletedRef.current = false;
      return;
    }

    successCompletedRef.current = false;

    if (hasError) {
      safetyTimeoutRef.current = window.setTimeout(() => {
        fireSuccessOnce();
      }, 600);
      return clearTimers;
    }

    if (rendered?.key === activeKey) {
      const fr = typeof rendered.data.fr === "number" ? rendered.data.fr : 60;
      const ip = typeof rendered.data.ip === "number" ? rendered.data.ip : 0;
      const op = typeof rendered.data.op === "number" ? rendered.data.op : 54;
      const durationMs = Math.max(600, Math.round(((op - ip) / fr) * 1000));

      safetyTimeoutRef.current = window.setTimeout(() => {
        fireSuccessOnce();
      }, durationMs + SUCCESS_SETTLE_DELAY_MS + 450);
    }

    return clearTimers;
  }, [
    animationState,
    activeKey,
    hasError,
    rendered,
    clearTimers,
    fireSuccessOnce,
  ]);

  const isSuccess = animationState === "success";
  const shouldLoop = !isSuccess;
  const isActiveRendered = rendered?.key === activeKey;

  const rendererSettings = useMemo(
    () => ({
      viewBoxSize: meta.viewBoxSize,
      preserveAspectRatio: "xMidYMid meet",
    }),
    [meta.viewBoxSize]
  );

  const subscriptions = useMemo(
    () => ({
      ready: () => {
        // Explicitly kick off playback so lottie-react v3 never freezes on Windows
        // when OS reduced-motion is enabled in system visual settings
        try {
          const handle = lottieRef.current;
          if (!handle) return;
          if (isSuccess) {
            handle.seek(0);
          }
          handle.play();
        } catch {}
      },
      complete: () => {
        if (isSuccess && isActiveRendered) {
          scheduleSuccessCompleteAfterSettle();
        }
      },
      error: ({ error }: { error: Error }) => {
        console.error("[ChallengeMascot] Lottie runtime error:", error);
        setHasError(true);
      },
    }),
    [isSuccess, isActiveRendered, scheduleSuccessCompleteAfterSettle]
  );

  return (
    <div
      data-mascot={mascot}
      data-mascot-state={animationState}
      aria-label={`${meta.label} — ${animationState}`}
      className={`relative aspect-square shrink-0 flex items-center justify-center select-none pointer-events-none bg-transparent transition-transform duration-300 ease-out will-change-transform ${SIZE_CLASSES[size]} ${STATE_MOTION_CLASSES[animationState]} ${className}`}
    >
      {hasError ? (
        <img
          src={meta.fallbackSrc}
          alt={meta.label}
          draggable={false}
          className="w-[82%] h-[82%] object-contain"
        />
      ) : rendered ? (
        <LottieSvg
          key={rendered.key}
          lottieRef={lottieRef}
          src={rendered.data}
          loop={shouldLoop}
          autoplay
          subscriptions={subscriptions}
          rendererSettings={rendererSettings}
          className="w-full h-full bg-transparent"
        />
      ) : (
        <img
          src={meta.fallbackSrc}
          alt={meta.label}
          draggable={false}
          className="w-[78%] h-[78%] object-contain opacity-85"
        />
      )}
    </div>
  );
}
