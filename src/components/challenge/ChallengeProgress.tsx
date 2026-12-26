"use client";

import { Fragment } from "react";
import { Lightbulb, Mic, Scale } from "lucide-react";
import { Mascot } from "@/components/shared/AnimatedMascot";
import type { MascotKey } from "@/components/shared/ScrolioMascot";

interface ChallengeProgressProps {
  /** 0 = Ready resting, 1 = Stage 1 lit, 2 = Stage 2 lit, 3 = Stage 3 lit */
  litStep: 0 | 1 | 2 | 3;
  /** "ready" renders big official SVG mascot circles with titles; "stage" renders prominent icon circles at top of page */
  variant: "ready" | "stage";
  maxReachedStep: 0 | 1 | 2 | 3;
  onSelectStep?: (step: 1 | 2 | 3) => void;
}

const NODES = [
  {
    step: 1 as const,
    title: "Understanding Problems",
    mascotKey: "tilo" as MascotKey,
    mascotName: "Tilo",
    mascotSrc: "/images/Tilo.svg",
    mascotClass: "h-12 sm:h-14 w-auto",
    icon: Lightbulb,
    // Ready surface: Warm Cream behind Yellow Tilo; when starting fills Indigo behind Yellow Tilo for crisp contrast!
    readyIdleBg: "bg-warm-cream border-soft-yellow/80",
    readyFillColor: "bg-primary-indigo",
    // Stage icon fill: Tilo's signature Soft Yellow with Deep Charcoal icon
    stageFillColor: "bg-soft-yellow",
    stageRingLit: "border-soft-yellow",
    stageIconLit: "text-deep-charcoal",
    connectorFill: "bg-soft-yellow",
  },
  {
    step: 2 as const,
    title: "Analyzing Perspectives",
    mascotKey: "bibi" as MascotKey,
    mascotName: "Bibi",
    mascotSrc: "/images/Bibi.svg",
    mascotClass: "w-12 sm:w-14 h-auto",
    icon: Scale,
    // Ready surface: Soft Peach behind Coral Bibi
    readyIdleBg: "bg-secondary-soft border-secondary-coral/40",
    readyFillColor: "bg-secondary-coral",
    // Stage icon fill: Bibi's signature Coral with Deep Charcoal icon
    stageFillColor: "bg-secondary-coral",
    stageRingLit: "border-secondary-coral",
    stageIconLit: "text-deep-charcoal",
    connectorFill: "bg-secondary-coral",
  },
  {
    step: 3 as const,
    title: "Speaking",
    mascotKey: "jupi" as MascotKey,
    mascotName: "Jupi",
    mascotSrc: "/images/Jupi.svg",
    mascotClass: "h-11 sm:h-12 w-auto",
    icon: Mic,
    // Ready surface: Soft Lavender behind Purple Jupi
    readyIdleBg: "bg-primary-soft border-primary-indigo/30",
    readyFillColor: "bg-primary-indigo",
    // Stage icon fill: Jupi's signature Purple Indigo with White icon
    stageFillColor: "bg-primary-indigo",
    stageRingLit: "border-primary-indigo",
    stageIconLit: "text-pure-white",
    connectorFill: "bg-primary-indigo",
  },
];

export function ChallengeProgress({
  litStep,
  variant,
  maxReachedStep,
  onSelectStep,
}: ChallengeProgressProps) {
  const isReady = variant === "ready";

  return (
    <div
      aria-label="Tahapan Tantangan"
      className="w-full flex items-start justify-center"
    >
      {NODES.map((node, idx) => {
        const Icon = node.icon;
        const isLit = litStep >= node.step;
        const isCurrent = litStep === node.step;
        const isClickable = Boolean(
          !isReady && onSelectStep && node.step <= maxReachedStep
        );
        const connectorLit = litStep > node.step;

        return (
          <Fragment key={node.step}>
            <div
              className={`flex flex-col items-center text-center shrink-0 transition-all duration-500 ${
                isReady ? "gap-3 w-28 sm:w-36" : "gap-0 w-auto"
              }`}
            >
              <button
                type="button"
                disabled={!isClickable}
                onClick={() => isClickable && onSelectStep?.(node.step)}
                title={node.title}
                aria-label={node.title}
                aria-current={isCurrent ? "step" : undefined}
                className={`relative rounded-full border-2 overflow-hidden flex items-center justify-center transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isReady
                    ? `w-20 h-20 sm:w-24 sm:h-24 border-b-4 shadow-card ${
                        isLit ? "border-primary-indigo" : node.readyIdleBg
                      }`
                    : `w-9 h-9 sm:w-10 sm:h-10 shadow-sm ${
                        isLit
                          ? node.stageRingLit
                          : "border-border-gray bg-pure-white"
                      }`
                } ${isCurrent && !isReady ? "scale-105" : "scale-100"} ${
                  isClickable ? "cursor-pointer" : "cursor-default"
                }`}
              >
                {/* Radial center-outward fill layer */}
                <span
                  aria-hidden="true"
                  className={`absolute inset-0 rounded-full ${
                    isReady ? node.readyFillColor : node.stageFillColor
                  } transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isLit ? "scale-100" : "scale-0"
                  }`}
                />

                {isReady ? (
                  <Mascot
                    name={node.mascotKey}
                    motion={isLit ? "start" : "none"}
                    alt={`${node.mascotName} — ${node.title}`}
                    wrapperClassName="relative z-10"
                    className={node.mascotClass}
                  />
                ) : (
                  <Icon
                    className={`relative z-10 w-4 h-4 transition-colors duration-300 ${
                      isLit ? node.stageIconLit : "text-subtle-ink"
                    }`}
                    strokeWidth={2.3}
                  />
                )}
              </button>

              {isReady && (
                <span className="font-headline font-extrabold text-xs sm:text-sm text-deep-charcoal leading-tight">
                  {node.title}
                </span>
              )}
            </div>

            {/* Connecting bar between circles */}
            {idx < NODES.length - 1 && (
              <div
                aria-hidden="true"
                className={`bg-border-gray rounded-full overflow-hidden transition-all duration-500 ${
                  isReady
                    ? "h-1.5 flex-1 max-w-[72px] mt-10 sm:mt-12 mx-1 sm:mx-2"
                    : "h-1 w-10 sm:w-16 mt-[16px] sm:mt-[18px] mx-1.5 sm:mx-2"
                }`}
              >
                <div
                  className={`h-full rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    node.connectorFill
                  } ${connectorLit ? "w-full" : "w-0"}`}
                />
              </div>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
