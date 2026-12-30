"use client";

import type React from "react";

interface ShinyStrokeGlowProps {
  active: boolean;
  ready?: boolean;
  className?: string;
}

/**
 * Clean static glowing stroke around the card when drag-to-challenge is armed.
 * Transitions smoothly from Primary Indigo (#6258D9) to Soft Yellow (#F5D66E) when ready.
 */
export function ShinyStrokeGlow({
  active,
  ready = false,
  className = "",
}: ShinyStrokeGlowProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute -inset-[3px] rounded-[23px] border-[2.5px] transition-all duration-300 ease-out ${
        active ? "opacity-100" : "opacity-0"
      } ${
        ready
          ? "border-soft-yellow"
          : "border-primary-indigo"
      } ${className}`}
      style={{
        boxShadow: active
          ? ready
            ? "0 0 22px 3px rgba(245, 214, 110, 0.55), 0 0 44px -6px rgba(245, 214, 110, 0.45)"
            : "0 0 22px 3px rgba(98, 88, 217, 0.36), 0 0 44px -6px rgba(132, 132, 255, 0.42)"
          : "none",
      }}
    />
  );
}
