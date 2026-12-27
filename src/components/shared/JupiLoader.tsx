"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LottieSvg, type LottieHandle } from "lottie-react";
import jupiLoadingAnimation from "../../../public/animations/jupi-loading.json";

export type JupiLoaderSize = "xs" | "sm" | "md" | "lg" | "xl";

export interface JupiLoaderProps {
  size?: JupiLoaderSize;
  label?: string;
  sublabel?: string;
  fullScreen?: boolean;
  className?: string;
}

type LottieJsonData = Record<string, unknown>;

const SIZE_CLASSES: Record<JupiLoaderSize, string> = {
  xs: "w-11 h-11",
  sm: "w-16 h-16",
  md: "w-24 h-24",
  lg: "w-32 h-32 sm:w-36 sm:h-36",
  xl: "w-40 h-40 sm:w-44 sm:h-44",
};

function cloneLottieData(data: unknown): LottieJsonData {
  if (typeof structuredClone === "function") {
    return structuredClone(data) as LottieJsonData;
  }
  return JSON.parse(JSON.stringify(data)) as LottieJsonData;
}

/**
 * Reusable global Scrolio loading indicator powered by the official Jupi Loading Lottie JSON.
 * Uses a static JSON import for instant zero-network-delay rendering during page transitions.
 */
export function JupiLoader({
  size = "md",
  label,
  sublabel,
  fullScreen = false,
  className = "",
}: JupiLoaderProps) {
  const lottieRef = useRef<LottieHandle | null>(null);
  const [hasError, setHasError] = useState(false);

  // Clone per instance so lottie-web internal mutations never leak across concurrent loaders
  const animationData = useMemo(
    () => cloneLottieData(jupiLoadingAnimation),
    []
  );

  useEffect(() => {
    return () => {
      try {
        lottieRef.current?.stop();
        lottieRef.current?.animationItem?.destroy();
      } catch {
        // Ignore cleanup errors if already destroyed
      }
    };
  }, []);

  const rendererSettings = useMemo(
    () => ({
      preserveAspectRatio: "xMidYMid meet",
    }),
    []
  );

  const subscriptions = useMemo(
    () => ({
      ready: () => {
        try {
          lottieRef.current?.play();
        } catch {
          // Ignore playback kick errors
        }
      },
      error: () => {
        setHasError(true);
      },
    }),
    []
  );

  const content = (
    <div
      role="status"
      aria-live="polite"
      aria-label={label || "Memuat..."}
      className={`flex flex-col items-center justify-center text-center select-none ${className}`}
    >
      <div
        className={`relative shrink-0 flex items-center justify-center bg-transparent pointer-events-none ${SIZE_CLASSES[size]}`}
      >
        {hasError ? (
          <img
            src="/images/Jupi.svg"
            alt="Jupi memuat"
            draggable={false}
            className="w-[70%] h-[70%] object-contain animate-bounce"
          />
        ) : (
          <LottieSvg
            lottieRef={lottieRef}
            src={animationData}
            loop
            autoplay
            subscriptions={subscriptions}
            rendererSettings={rendererSettings}
            className="w-full h-full bg-transparent"
          />
        )}
      </div>

      {label && (
        <p className="mt-1 font-headline font-extrabold text-base sm:text-lg text-deep-charcoal">
          {label}
        </p>
      )}
      {sublabel && (
        <p className="mt-0.5 text-xs text-muted-ink max-w-xs">{sublabel}</p>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-screen w-full bg-pure-white flex items-center justify-center px-5">
        {content}
      </div>
    );
  }

  return content;
}
