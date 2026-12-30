"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Compass, X } from "lucide-react";
import { EnergyIcon } from "@/components/shared/EnergyIcon";
import { useLanguage } from "@/components/shared/LanguageProvider";
import {
  formatCountdownHHMMSS,
  type UserEnergyState,
} from "@/lib/energy";

interface OutOfEnergyModalProps {
  open: boolean;
  energy: UserEnergyState;
  onClose: () => void;
  /** When opened directly on Discover, close modal instead of navigating */
  closeOnly?: boolean;
}

export function OutOfEnergyModal({
  open,
  energy,
  onClose,
  closeOnly = false,
}: OutOfEnergyModalProps) {
  const { tr } = useLanguage();
  const [secondsLeft, setSecondsLeft] = useState(
    energy.secondsUntilNextRecovery
  );

  useEffect(() => {
    setSecondsLeft(energy.secondsUntilNextRecovery);
  }, [energy.secondsUntilNextRecovery, open]);

  useEffect(() => {
    if (!open || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, secondsLeft]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="out-of-energy-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-deep-charcoal/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-reward-pop relative w-full max-w-sm rounded-[26px] border border-border-gray bg-pure-white shadow-xl p-6 sm:p-7 flex flex-col items-center text-center gap-5"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-light-gray hover:bg-primary-soft text-muted-ink flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-16 h-16 rounded-full bg-secondary-soft border-2 border-secondary-coral/40 flex items-center justify-center">
          <EnergyIcon className="w-9 h-9" inactive />
        </div>

        <div className="flex flex-col gap-1.5">
          <h2
            id="out-of-energy-title"
            className="font-headline font-extrabold text-2xl text-deep-charcoal"
          >
            {tr("Energi Habis", "Out of Energy")}
          </h2>
          <p className="text-sm text-muted-ink">
            {tr(
              "Energimu sedang diisi ulang. Tunggu sebentar sebelum memulai tantangan baru!",
              "Your energy is recharging. Wait a bit before starting a new challenge!"
            )}
          </p>
        </div>

        <div className="w-full rounded-[16px] bg-warm-cream border border-border-gray px-4 py-3 flex items-center justify-between text-xs">
          <span className="font-headline font-bold text-muted-ink">
            {tr("Energi berikutnya dalam", "Next energy in")}
          </span>
          <span className="font-mono font-extrabold text-sm text-deep-charcoal tabular-nums">
            {formatCountdownHHMMSS(secondsLeft)}
          </span>
        </div>

        {closeOnly ? (
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3.5 px-5 rounded-[16px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-sm border-b-4 border-primary-indigo-dark active:translate-y-0.5 inline-flex items-center justify-center gap-2 transition-all"
          >
            <span>{tr("Mengerti", "Got It")}</span>
          </button>
        ) : (
          <Link
            href="/"
            onClick={onClose}
            className="w-full py-3.5 px-5 rounded-[16px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-sm border-b-4 border-primary-indigo-dark active:translate-y-0.5 inline-flex items-center justify-center gap-2 transition-all"
          >
            <Compass className="w-4 h-4" />
            <span>{tr("Kembali ke Discover", "Back to Discover")}</span>
          </Link>
        )}
      </div>
    </div>
  );
}
