"use client";

import { useEffect, useState } from "react";
import { Clock, Play, Trash2, X } from "lucide-react";
import type { ActiveChallengeHomeSummary } from "@/lib/db";
import { useWaveTransition } from "@/components/shared/WaveTransitionProvider";
import { useLanguage } from "@/components/shared/LanguageProvider";
import { soundManager } from "@/lib/sound";

interface ResumeChallengeModalProps {
  initialActiveChallenge: ActiveChallengeHomeSummary | null;
}

function formatMMSS(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ResumeChallengeModal({
  initialActiveChallenge,
}: ResumeChallengeModalProps) {
  const { triggerWaveNavigate } = useWaveTransition();
  const { tr } = useLanguage();

  const [active, setActive] = useState<ActiveChallengeHomeSummary | null>(
    initialActiveChallenge
  );
  const [dismissed, setDismissed] = useState(false);
  const [abandoning, setAbandoning] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    initialActiveChallenge?.remainingSeconds ?? 0
  );

  // Sync live countdown every second strictly against server expiresAt timestamp
  useEffect(() => {
    if (!active || dismissed) return;

    const expiresAtMs = Date.parse(active.expiresAt);
    if (Number.isNaN(expiresAtMs)) return;

    function tick() {
      const next = Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000));
      setRemainingSeconds(next);
      if (next <= 0) {
        setActive(null);
      }
    }

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [active, dismissed]);

  if (!active || dismissed || remainingSeconds <= 0) return null;

  const progressPct = Math.min(
    100,
    Math.max(0, Math.round((remainingSeconds / active.totalDurationSec) * 100))
  );
  const isLowTime = remainingSeconds <= 60;

  function handleResume() {
    if (!active) return;
    soundManager.unlockFromGesture();
    soundManager.play("buttonTap");
    setDismissed(true);
    triggerWaveNavigate(`/challenge/${active.challengeId}?resume=1`);
  }

  async function handleAbandon() {
    if (!active || abandoning) return;
    setAbandoning(true);
    soundManager.play("buttonTap");
    try {
      await fetch("/api/challenges/session/abandon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: active.sessionId }),
      });
    } catch {
      // Non-fatal: still hide modal cleanly
    } finally {
      setAbandoning(false);
      setActive(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="resume-challenge-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-deep-charcoal/55 backdrop-blur-[2px]"
      onClick={() => setDismissed(true)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[24px] border border-border-gray bg-pure-white shadow-2xl p-5 sm:p-6 flex flex-col gap-4 animate-reward-pop"
      >
        {/* Top Row: Live Countdown Badge + Close */}
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-xs font-extrabold tabular-nums border ${
              isLowTime
                ? "bg-secondary-soft border-secondary-coral/50 text-secondary-coral-dark"
                : "bg-primary-soft border-primary-indigo/25 text-primary-indigo"
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{formatMMSS(remainingSeconds)}</span>
          </span>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label={tr("Tutup sementara", "Dismiss")}
            className="w-8 h-8 rounded-full bg-light-gray hover:bg-warm-cream text-muted-ink hover:text-deep-charcoal flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Heading & Active Challenge Info */}
        <div className="flex flex-col gap-1.5">
          <h2
            id="resume-challenge-title"
            className="font-headline font-extrabold text-lg sm:text-xl text-deep-charcoal leading-snug"
          >
            {tr(
              "Lanjutkan Tantangan yang Berlangsung?",
              "Continue Ongoing Challenge?"
            )}
          </h2>
          <p className="text-xs sm:text-sm text-muted-ink leading-relaxed">
            {tr(
              "Kamu masih memiliki tantangan aktif. Waktunya terus berjalan — lanjutkan sekarang sebelum habis.",
              "You still have an active challenge running. The timer is counting down — jump back in before time runs out."
            )}
          </p>
        </div>

        {/* Challenge Summary Strip + Live Time Bar */}
        <div className="rounded-[16px] border border-border-gray bg-warm-cream/65 p-3.5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-headline font-bold text-deep-charcoal truncate">
              {active.creatorName}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-pure-white border border-border-gray font-mono font-bold text-[10px] text-primary-indigo shrink-0">
              Stage {active.stageProgress}/3
            </span>
          </div>

          <p className="font-headline font-extrabold text-sm text-deep-charcoal leading-snug line-clamp-2">
            {active.title}
          </p>

          <div className="w-full h-1.5 rounded-full bg-pure-white overflow-hidden">
            <div
              className={`h-full rounded-full transition-[width] duration-1000 ease-linear ${
                isLowTime ? "bg-secondary-coral" : "bg-primary-indigo"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleResume}
            className="flex-1 py-3.5 px-5 rounded-[16px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-sm border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft inline-flex items-center justify-center gap-2 transition-all"
          >
            <Play className="w-4 h-4 fill-pure-white" />
            <span>{tr("Lanjutkan", "Continue")}</span>
          </button>

          <button
            type="button"
            disabled={abandoning}
            onClick={() => void handleAbandon()}
            className="py-3.5 px-4 rounded-[16px] border border-border-gray bg-pure-white hover:bg-secondary-soft hover:border-secondary-coral/40 text-muted-ink hover:text-secondary-coral-dark font-headline font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>
              {abandoning
                ? tr("Mengakhiri...", "Ending...")
                : tr("Akhiri", "End Challenge")}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
