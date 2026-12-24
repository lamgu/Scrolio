"use client";

import { useState } from "react";
import { Info, type LucideIcon } from "lucide-react";
import {
  OFFICIAL_MASCOTS,
  type MascotKey,
} from "@/components/shared/ScrolioMascot";
import { Mascot } from "@/components/shared/AnimatedMascot";

interface StageHeaderProps {
  title: string;
  infoTooltip: string;
  icon: LucideIcon;
  accent: "yellow" | "indigo" | "coral" | "mint";
  mascot?: MascotKey;
}

const ACCENT_MAP = {
  yellow: "bg-warm-cream text-deep-charcoal border-soft-yellow/80",
  indigo: "bg-primary-soft text-primary-indigo border-primary-indigo/25",
  coral: "bg-secondary-soft text-secondary-coral-dark border-secondary-coral/35",
  mint: "bg-tertiary-soft text-mint-dark border-mint-accent",
};

/**
 * Minimal clean Stage Header: Official Mascot (or Icon) + Title ONLY + hover "i" info icon for description.
 */
export function StageHeader({
  title,
  infoTooltip,
  icon: Icon,
  accent,
  mascot,
}: StageHeaderProps) {
  const [open, setOpen] = useState(false);
  const mascotMeta = mascot ? OFFICIAL_MASCOTS[mascot] : null;

  return (
    <div className="flex items-center gap-3">
      <span
        className={`w-12 h-12 rounded-full border flex items-center justify-center shrink-0 p-1.5 ${ACCENT_MAP[accent]}`}
      >
        {mascot && mascotMeta ? (
          <Mascot
            name={mascot}
            motion="progress"
            alt={mascotMeta.name}
            wrapperClassName="w-full h-full"
            className="w-full h-full"
          />
        ) : (
          <Icon className="w-5 h-5" strokeWidth={2.3} />
        )}
      </span>

      <h1 className="font-headline font-extrabold text-2xl sm:text-[26px] text-deep-charcoal leading-tight">
        {title}
      </h1>

      {/* Hover / Focus Info Icon Tooltip */}
      <div
        className="relative"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
      >
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          aria-label={`Info ${title}`}
          className="w-7 h-7 rounded-full border border-border-gray bg-pure-white hover:bg-primary-soft hover:text-primary-indigo text-muted-ink flex items-center justify-center transition-colors"
        >
          <Info className="w-3.5 h-3.5" />
        </button>

        {open && (
          <div
            role="tooltip"
            className="absolute left-1/2 sm:left-0 -translate-x-1/2 sm:translate-x-0 top-9 z-40 w-64 sm:w-72 rounded-[14px] border border-border-gray bg-deep-charcoal text-pure-white px-3.5 py-2.5 text-xs leading-relaxed shadow-lg"
          >
            {infoTooltip}
          </div>
        )}
      </div>
    </div>
  );
}
