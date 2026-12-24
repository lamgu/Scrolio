"use client";

import { useState } from "react";
import Link from "next/link";
import { Award, Info, Sparkles } from "lucide-react";
import type { UserProgressSnapshot } from "@/lib/db";
import {
  LEARNING_MAPS,
  LEARNING_MAP_IDS,
  type LearningMapId,
} from "@/lib/progression";
import { LearningPathCanvas } from "./LearningPathCanvas";
import { MapVerticalProgressBar } from "./MapVerticalProgressBar";
import { Mascot } from "@/components/shared/AnimatedMascot";

interface LearningMapsWorkspaceProps {
  activeMapId: LearningMapId;
  snapshot: UserProgressSnapshot;
}

export function LearningMapsWorkspace({
  activeMapId,
  snapshot,
}: LearningMapsWorkspaceProps) {
  const [headerInfoOpen, setHeaderInfoOpen] = useState(false);

  const def = LEARNING_MAPS[activeMapId];
  const mapSnap = snapshot.maps[activeMapId];
  const levelEval = snapshot.levelEvaluation;
  const mapLevelEval = levelEval.perMap[activeMapId];

  const headerMascotClass =
    activeMapId === "understanding-problems"
      ? "h-12 w-auto"
      : activeMapId === "analyzing-perspectives"
      ? "w-12 h-auto"
      : "h-11 w-auto";

  return (
    <div className="w-full max-w-[640px] mx-auto flex flex-col gap-5 pb-24 lg:pb-12">
      {/* Subnavigation: 3 Independent Learning Maps (never stacked on one page) */}
      <nav
        aria-label="Learning Maps Subnavigation"
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-[18px] bg-light-gray border border-border-gray"
      >
        {LEARNING_MAP_IDS.map((id) => {
          const item = LEARNING_MAPS[id];
          const isActive = id === activeMapId;
          const tabMascotClass =
            id === "understanding-problems"
              ? "h-5 w-auto"
              : id === "analyzing-perspectives"
              ? "w-5 h-auto"
              : "h-5 w-auto";

          return (
            <Link
              key={id}
              href={`/learning-maps/${id}`}
              aria-current={isActive ? "page" : undefined}
              className={`rounded-[13px] px-2.5 py-2.5 flex items-center justify-center gap-2 transition-all ${
                isActive
                  ? "bg-pure-white shadow-card border border-border-gray text-deep-charcoal"
                  : "text-muted-ink hover:text-deep-charcoal hover:bg-pure-white/60 border border-transparent"
              }`}
            >
              <img
                src={item.mascotSrc}
                alt={item.mascotName}
                className={`object-contain shrink-0 ${tabMascotClass}`}
              />
              <span className="font-headline font-extrabold text-[11px] sm:text-xs truncate">
                {item.id === "understanding-problems"
                  ? "Understanding"
                  : item.id === "analyzing-perspectives"
                  ? "Analyzing"
                  : "Speaking"}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Clean Minimal Learning Map Header (Section 7.1 — Title + Mascot + XP + Info "i") */}
      <section className="rounded-[22px] border border-border-gray bg-pure-white shadow-card p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 flex items-center justify-center p-2 shrink-0 ${def.theme.mascotBadgeBg}`}
            >
              <Mascot
                key={activeMapId}
                name={def.mascotKey}
                motion="progress"
                alt={`${def.mascotName} — ${def.name}`}
                className={headerMascotClass}
              />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-headline font-extrabold text-[11px] uppercase tracking-wider text-subtle-ink">
                  {def.mascotName}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-gray text-[10.5px] font-headline font-bold text-deep-charcoal">
                  <Award className="w-3 h-3 text-primary-indigo" />
                  {snapshot.currentLevel}
                </span>
              </div>

              <div className="flex items-center gap-2 mt-0.5">
                <h1 className="font-headline font-extrabold text-xl sm:text-2xl text-deep-charcoal leading-tight truncate">
                  {def.name}
                </h1>

                <div
                  className="relative shrink-0"
                  onMouseEnter={() => setHeaderInfoOpen(true)}
                  onMouseLeave={() => setHeaderInfoOpen(false)}
                >
                  <button
                    type="button"
                    onClick={() => setHeaderInfoOpen((v) => !v)}
                    aria-label={`Tentang ${def.name}`}
                    className="w-6 h-6 rounded-full border border-border-gray bg-pure-white hover:bg-primary-soft text-muted-ink hover:text-primary-indigo flex items-center justify-center transition-colors"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>

                  {headerInfoOpen && (
                    <div
                      role="tooltip"
                      className="absolute right-0 sm:left-0 top-8 z-40 w-64 rounded-[14px] bg-deep-charcoal text-pure-white px-3.5 py-2.5 text-xs leading-relaxed shadow-lg"
                    >
                      {def.infoTooltip}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Independent Map XP Pill */}
          <div
            className={`shrink-0 px-3.5 py-2 rounded-[14px] border flex flex-col items-end ${def.theme.softSurface} ${def.theme.softBorder}`}
          >
            <span className="inline-flex items-center gap-1 font-mono text-sm sm:text-base font-extrabold text-deep-charcoal tabular-nums">
              <Sparkles className="w-3.5 h-3.5" />
              {mapSnap.totalXp.toLocaleString("id-ID")} XP
            </span>
            <span className="font-mono text-[10px] font-semibold text-muted-ink tabular-nums">
              {levelEval.nextLevel
                ? `${mapLevelEval.xpProgressPercent}% → ${levelEval.nextLevel}`
                : "Max Level"}
            </span>
          </div>
        </div>

        {/* XP Progress Bar toward Next Main Level (distinct from Path Completion %) */}
        <div className="flex items-center gap-3">
          <div className="flex-1 h-2.5 rounded-full bg-light-gray overflow-hidden">
            <div
              className={`h-full rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${def.theme.barFill}`}
              style={{ width: `${mapLevelEval.xpProgressPercent}%` }}
            />
          </div>
          <span className="font-mono text-xs font-bold text-deep-charcoal tabular-nums shrink-0">
            {mapSnap.totalXp.toLocaleString("id-ID")}
            {levelEval.nextLevel
              ? ` / ${mapLevelEval.nextLevelTargetXp.toLocaleString("id-ID")} XP`
              : " XP"}
          </span>
        </div>
      </section>

      {/* Main Learning Path Area + Vertical Map Progress Rail */}
      <section className="rounded-[24px] border border-border-gray bg-pure-white shadow-card px-3 sm:px-6 py-6 flex items-start gap-2 sm:gap-5">
        <LearningPathCanvas
          mapId={activeMapId}
          nodes={mapSnap.nodes}
          availableChallengeIds={snapshot.availableChallengeIds}
        />

        <MapVerticalProgressBar
          mapId={activeMapId}
          pathCompletionPercent={mapSnap.pathCompletionPercent}
          completedCount={mapSnap.completedCount}
          totalCount={mapSnap.totalCount}
          xpProgressPercent={mapLevelEval.xpProgressPercent}
          currentXp={mapSnap.totalXp}
          nextLevelTargetXp={mapLevelEval.nextLevelTargetXp}
          nextLevelName={levelEval.nextLevel}
        />
      </section>
    </div>
  );
}
