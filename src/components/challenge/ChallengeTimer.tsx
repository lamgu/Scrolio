"use client";

import { Clock } from "lucide-react";

interface ChallengeTimerProps {
  /** Remaining continuous total challenge time in seconds */
  secondsLeft: number;
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Displays the single continuous timer shared across all stages.
 */
export function ChallengeTimer({ secondsLeft }: ChallengeTimerProps) {
  const isTimeUp = secondsLeft <= 0;
  const isLow = secondsLeft > 0 && secondsLeft <= 45;

  return (
    <div
      role="timer"
      aria-live="off"
      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border font-mono text-sm font-semibold tabular-nums transition-colors ${
        isTimeUp
          ? "bg-warning-soft border-soft-yellow text-deep-charcoal"
          : isLow
          ? "bg-secondary-soft border-secondary-coral/40 text-secondary-coral-dark"
          : "bg-warm-cream border-border-gray text-deep-charcoal"
      }`}
    >
      <Clock
        className={`w-4 h-4 shrink-0 ${
          isLow ? "text-secondary-coral" : "text-primary-indigo"
        }`}
      />
      <span>{formatClock(secondsLeft)}</span>
    </div>
  );
}
