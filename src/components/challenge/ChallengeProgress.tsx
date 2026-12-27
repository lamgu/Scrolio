"use client";

import { Fragment } from "react";
import { Mascot } from "@/components/shared/AnimatedMascot";
import type { MascotKey } from "@/components/shared/ScrolioMascot";

interface ChallengeProgressProps {
  /** 0 = Ready resting, 1 = Stage 1 filling on Start */
  litStep: 0 | 1 | 2 | 3;
}

/**
 * 3 Connected Circles shown ONLY on the Challenge Ready preparation screen.
 * Each official mascot is zoomed-in inside the circular frame so only its
 * cute head top & big expressive eyes peek up!
 */
const NODES = [
  {
    step: 1 as const,
    title: "Understanding Problems",
    mascotKey: "tilo" as MascotKey,
    mascotName: "Tilo",
    // Tilo (48x94, eyes at y=29..43) zoomed inside 96px circle -> only head top + eyes visible!
    zoomPositionClass: "top-[16px] sm:top-[20px]",
    mascotClass: "h-[146px] sm:h-[168px] w-auto max-w-none",
    readyIdleBg: "bg-warm-cream border-soft-yellow/80",
    readyFillColor: "bg-primary-indigo",
    connectorFill: "bg-soft-yellow",
  },
  {
    step: 2 as const,
    title: "Analyzing Perspectives",
    mascotKey: "bibi" as MascotKey,
    mascotName: "Bibi",
    // Bibi (73x47, eyes at y=15..29) zoomed wide inside 96px circle -> top coral ruffles + big eyes!
    zoomPositionClass: "top-[24px] sm:top-[28px]",
    mascotClass: "w-[138px] sm:w-[158px] h-auto max-w-none",
    readyIdleBg: "bg-secondary-soft border-secondary-coral/40",
    readyFillColor: "bg-secondary-coral",
    connectorFill: "bg-secondary-coral",
  },
  {
    step: 3 as const,
    title: "Speaking",
    mascotKey: "jupi" as MascotKey,
    mascotName: "Jupi",
    // Jupi (52x61, eyes at y=22..36) zoomed dome inside 96px circle -> rounded purple head + big eyes!
    zoomPositionClass: "top-[14px] sm:top-[18px]",
    mascotClass: "h-[120px] sm:h-[138px] w-auto max-w-none",
    readyIdleBg: "bg-primary-soft border-primary-indigo/30",
    readyFillColor: "bg-primary-indigo",
    connectorFill: "bg-primary-indigo",
  },
];

export function ChallengeProgress({ litStep }: ChallengeProgressProps) {
  return (
    <div
      aria-label="Tahapan Tantangan"
      className="w-full flex items-start justify-center"
    >
      {NODES.map((node, idx) => {
        const isLit = litStep >= node.step;
        const connectorLit = litStep > node.step;

        return (
          <Fragment key={node.step}>
            <div className="flex flex-col items-center text-center shrink-0 gap-3 w-28 sm:w-36">
              <div
                title={node.title}
                className={`relative rounded-full border-2 border-b-4 overflow-hidden w-20 h-20 sm:w-24 sm:h-24 shadow-card transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isLit ? "border-primary-indigo" : node.readyIdleBg
                }`}
              >
                {/* Radial center-outward fill layer on Start */}
                <span
                  aria-hidden="true"
                  className={`absolute inset-0 rounded-full ${
                    node.readyFillColor
                  } transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isLit ? "scale-100" : "scale-0"
                  }`}
                />

                {/* Zoomed Peek-a-Boo Eyes & Head Top */}
                <div
                  className={`absolute left-1/2 -translate-x-1/2 z-10 ${node.zoomPositionClass}`}
                >
                  <Mascot
                    name={node.mascotKey}
                    motion={isLit ? "start" : "idle"}
                    alt={`${node.mascotName} — ${node.title}`}
                    className={node.mascotClass}
                  />
                </div>
              </div>

              <span className="font-headline font-extrabold text-xs sm:text-sm text-deep-charcoal leading-tight">
                {node.title}
              </span>
            </div>

            {idx < NODES.length - 1 && (
              <div
                aria-hidden="true"
                className="bg-border-gray rounded-full overflow-hidden h-1.5 flex-1 max-w-[72px] mt-10 sm:mt-12 mx-1 sm:mx-2"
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
