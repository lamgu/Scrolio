"use client";

import { useEffect, useRef, useState } from "react";
import { Zap } from "lucide-react";
import {
  formatCountdownHHMMSS,
  type UserEnergyState,
} from "@/lib/energy";

interface EnergyIndicatorProps {
  initialEnergy: UserEnergyState;
  variant?: "card" | "pill" | "rail";
  onEnergyUpdated?: (next: UserEnergyState) => void;
  onClick?: () => void;
}

/**
 * Live server-synced Energy Indicator.
 * Counts down smoothly on the client for display, then re-syncs from GET /api/energy
 * when the timer reaches 00:00:00 (server time remains single source of truth).
 */
export function EnergyIndicator({
  initialEnergy,
  variant = "card",
  onEnergyUpdated,
  onClick,
}: EnergyIndicatorProps) {
  const [energy, setEnergy] = useState<UserEnergyState>(initialEnergy);
  const [secondsLeft, setSecondsLeft] = useState<number>(
    initialEnergy.secondsUntilNextRecovery
  );
  const resyncingRef = useRef(false);

  // Sync whenever parent supplies fresh server energy state
  useEffect(() => {
    setEnergy(initialEnergy);
    setSecondsLeft(initialEnergy.secondsUntilNextRecovery);
  }, [initialEnergy]);

  useEffect(() => {
    if (energy.currentEnergy >= energy.maxEnergy || !energy.nextRecoveryAt) {
      setSecondsLeft(0);
      return;
    }

    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (!resyncingRef.current) {
            resyncingRef.current = true;
            fetch("/api/energy", { cache: "no-store" })
              .then((r) => (r.ok ? r.json() : null))
              .then((data) => {
                if (data?.energy) {
                  setEnergy(data.energy);
                  setSecondsLeft(data.energy.secondsUntilNextRecovery);
                  onEnergyUpdated?.(data.energy);
                }
              })
              .catch(() => {})
              .finally(() => {
                resyncingRef.current = false;
              });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [energy.currentEnergy, energy.maxEnergy, energy.nextRecoveryAt, onEnergyUpdated]);

  const isEmpty = energy.currentEnergy <= 0;
  const isFull = energy.currentEnergy >= energy.maxEnergy;

  if (variant === "rail") {
    return (
      <button
        type="button"
        onClick={onClick}
        title={
          isFull
            ? `Energy: ${energy.currentEnergy}/${energy.maxEnergy}`
            : `Energy: ${energy.currentEnergy}/${energy.maxEnergy} • Next in ${formatCountdownHHMMSS(secondsLeft)}`
        }
        className={`w-12 py-2.5 rounded-[14px] border flex flex-col items-center gap-1 transition-colors ${
          isEmpty
            ? "bg-secondary-soft border-secondary-coral/40"
            : "bg-warning-soft/80 border-soft-yellow/80 hover:border-soft-yellow"
        }`}
      >
        <Zap
          className={`w-5 h-5 ${
            isEmpty
              ? "text-secondary-coral-dark"
              : "text-deep-charcoal fill-soft-yellow"
          }`}
        />
        <span className="font-mono text-xs font-bold text-deep-charcoal tabular-nums">
          {energy.currentEnergy}/{energy.maxEnergy}
        </span>
      </button>
    );
  }

  if (variant === "pill") {
    return (
      <div
        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border shadow-card ${
          isEmpty
            ? "bg-secondary-soft border-secondary-coral/40 text-secondary-coral-dark"
            : "bg-pure-white border-border-gray text-deep-charcoal"
        }`}
      >
        <Zap
          className={`w-4 h-4 shrink-0 ${
            isEmpty
              ? "text-secondary-coral-dark"
              : "text-deep-charcoal fill-soft-yellow"
          }`}
        />
        <span className="font-mono text-xs sm:text-sm font-extrabold tabular-nums">
          {energy.currentEnergy} / {energy.maxEnergy}
        </span>
        {!isFull && secondsLeft > 0 && (
          <span className="hidden sm:inline font-mono text-[11px] text-muted-ink tabular-nums border-l border-border-gray pl-2">
            {formatCountdownHHMMSS(secondsLeft)}
          </span>
        )}
      </div>
    );
  }

  // Default: compact clean card for RightSidebar
  return (
    <section
      aria-label="Energy"
      className={`rounded-[18px] border px-4 py-3.5 flex flex-col gap-2.5 ${
        isEmpty
          ? "bg-secondary-soft/75 border-secondary-coral/35"
          : "bg-pure-white border-border-gray"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className={`w-9 h-9 rounded-[12px] border flex items-center justify-center shrink-0 ${
              isEmpty
                ? "bg-pure-white border-secondary-coral/35"
                : "bg-warning-soft border-soft-yellow/80"
            }`}
          >
            <Zap
              className={`w-5 h-5 ${
                isEmpty
                  ? "text-secondary-coral-dark"
                  : "text-deep-charcoal fill-soft-yellow"
              }`}
            />
          </span>
          <div>
            <span className="font-headline font-extrabold text-[11px] uppercase tracking-wider text-subtle-ink block">
              Energy
            </span>
            <span className="font-mono text-sm font-extrabold text-deep-charcoal tabular-nums">
              {energy.currentEnergy} / {energy.maxEnergy}
            </span>
          </div>
        </div>

        {/* Visual energy bars */}
        <div className="flex items-center gap-1" aria-hidden="true">
          {Array.from({ length: energy.maxEnergy }).map((_, i) => (
            <span
              key={i}
              className={`w-2 h-4 rounded-full transition-colors ${
                i < energy.currentEnergy ? "bg-soft-yellow border border-[#D4B143]" : "bg-light-gray border border-border-gray"
              }`}
            />
          ))}
        </div>
      </div>

      {!isFull && secondsLeft > 0 && (
        <p className="font-mono text-[11px] font-semibold text-muted-ink tabular-nums">
          Next energy in {formatCountdownHHMMSS(secondsLeft)}
        </p>
      )}
    </section>
  );
}
