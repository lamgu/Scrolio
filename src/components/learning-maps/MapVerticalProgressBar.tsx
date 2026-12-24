"use client";

import { useState } from "react";
import { Info, Sparkles } from "lucide-react";
import { LEARNING_MAPS, type LearningMapId } from "@/lib/progression";

interface MapVerticalProgressBarProps {
  mapId: LearningMapId;
  pathCompletionPercent: number;
  completedCount: number;
  totalCount: number;
  xpProgressPercent: number;
  currentXp: number;
  nextLevelTargetXp: number;
  nextLevelName: string | null;
}

/**
 * Vertical Map Progress Rail (Section 8.4):
 * Clearly separates:
 *  1) Learning Path Completion (% of completed nodes along the path)
 *  2) XP Progress (% of XP toward next main level threshold)
 */
export function MapVerticalProgressBar({
  mapId,
  pathCompletionPercent,
  completedCount,
  totalCount,
  xpProgressPercent,
  currentXp,
  nextLevelTargetXp,
  nextLevelName,
}: MapVerticalProgressBarProps) {
  const def = LEARNING_MAPS[mapId];
  const [infoOpen, setInfoOpen] = useState(false);

  const clampedPath = Math.min(100, Math.max(0, pathCompletionPercent));
  const clampedXp = Math.min(100, Math.max(0, xpProgressPercent));

  return (
    <aside
      aria-label={`Progress ${def.name}`}
      className="sticky top-8 self-start flex flex-col items-center gap-3 w-[68px] sm:w-[82px] shrink-0"
    >
      {/* Path Completion % Pill */}
      <div className="flex flex-col items-center gap-1">
        <span className="font-mono text-xs sm:text-sm font-extrabold text-deep-charcoal tabular-nums">
          {clampedPath}%
        </span>
        <span className="text-[10px] font-headline font-bold uppercase tracking-wider text-subtle-ink">
          Path
        </span>
      </div>

      {/* Vertical Track showing Path Completion (top -> bottom matching vertical journey) */}
      <div className="relative h-[280px] sm:h-[340px] w-3.5 rounded-full bg-light-gray border border-border-gray overflow-visible flex justify-center">
        {/* Fill */}
        <div
          className={`absolute top-0 inset-x-0 rounded-full transition-[height] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${def.theme.barFill}`}
          style={{ height: `${Math.max(clampedPath, clampedPath > 0 ? 8 : 0)}%` }}
        />

        {/* Current Position Marker */}
        <div
          className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-pure-white border-[3px] shadow-soft flex items-center justify-center transition-[top] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            top: `${Math.min(96, Math.max(4, clampedPath))}%`,
            borderColor: def.accentHex,
          }}
          title={`${completedCount}/${totalCount} node selesai`}
        >
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: def.accentHex }}
          />
        </div>
      </div>

      {/* Node Counter */}
      <span className="font-mono text-[11px] font-semibold text-muted-ink tabular-nums">
        {completedCount}/{totalCount}
      </span>

      {/* Distinct XP Progress Mini Pill */}
      <div
        className={`w-full rounded-[14px] border p-2 flex flex-col items-center gap-1 ${def.theme.softSurface} ${def.theme.softBorder}`}
      >
        <Sparkles className="w-3.5 h-3.5 text-deep-charcoal/80" />
        <span className="font-mono text-[11px] font-extrabold text-deep-charcoal tabular-nums">
          {clampedXp}%
        </span>
        <span className="text-[9px] font-headline font-bold uppercase tracking-wider text-muted-ink">
          XP
        </span>
      </div>

      {/* Info Popover distinguishing Path Completion vs XP Progress */}
      <div
        className="relative"
        onMouseEnter={() => setInfoOpen(true)}
        onMouseLeave={() => setInfoOpen(false)}
      >
        <button
          type="button"
          onClick={() => setInfoOpen((v) => !v)}
          aria-label="Penjelasan Path vs XP Progress"
          className="w-6 h-6 rounded-full border border-border-gray bg-pure-white hover:bg-primary-soft text-muted-ink hover:text-primary-indigo flex items-center justify-center transition-colors"
        >
          <Info className="w-3 h-3" />
        </button>

        {infoOpen && (
          <div
            role="tooltip"
            className="absolute right-0 bottom-8 z-40 w-60 rounded-[14px] bg-deep-charcoal text-pure-white px-3.5 py-2.5 text-[11px] leading-relaxed shadow-lg"
          >
            <p className="font-bold mb-1">Dua indikator terpisah:</p>
            <p>
              • <strong>Path ({clampedPath}%)</strong>: {completedCount} dari{" "}
              {totalCount} node selesai.
            </p>
            <p className="mt-1">
              • <strong>XP ({clampedXp}%)</strong>:{" "}
              {currentXp.toLocaleString("id-ID")}
              {nextLevelName
                ? ` / ${nextLevelTargetXp.toLocaleString("id-ID")} XP menuju ${nextLevelName}.`
                : " XP (Level Expert)."}
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
