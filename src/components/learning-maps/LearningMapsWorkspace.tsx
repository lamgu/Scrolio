"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Info } from "lucide-react";
import type { UserProgressSnapshot } from "@/lib/db";
import {
  LEARNING_MAPS,
  LEARNING_MAP_IDS,
  resolveLearningMapNodes,
  type LearningMapId,
} from "@/lib/progression";
import { getRankConfig } from "@/lib/rank-config";
import {
  getPendingMapXpGain,
  readSeenMapXp,
  writeSeenMapXp,
} from "@/lib/map-xp-sync";
import { LearningPathCanvas } from "./LearningPathCanvas";
import { MapVerticalProgressBar } from "./MapVerticalProgressBar";
import { Mascot } from "@/components/shared/AnimatedMascot";
import { useLanguage } from "@/components/shared/LanguageProvider";
import { getLocaleCode } from "@/lib/i18n";
import { soundManager } from "@/lib/sound";

interface LearningMapsWorkspaceProps {
  activeMapId: LearningMapId;
  snapshot: UserProgressSnapshot;
}

export function LearningMapsWorkspace({
  activeMapId,
  snapshot,
}: LearningMapsWorkspaceProps) {
  const [headerInfoOpen, setHeaderInfoOpen] = useState(false);
  const { lang, tr } = useLanguage();
  const locale = getLocaleCode(lang);

  const def = LEARNING_MAPS[activeMapId];
  const mapSnap = snapshot.maps[activeMapId];
  const levelEval = snapshot.levelEvaluation;
  const mapLevelEval = levelEval.perMap[activeMapId];

  const actualXp = mapSnap.totalXp;

  // Live animated XP state — starts at last seen XP if unseen challenge gains exist,
  // then smoothly counts up while unlocking stages and moving the companion mascot!
  const [displayedXp, setDisplayedXp] = useState<number>(actualXp);
  const [xpGainBadge, setXpGainBadge] = useState<number | null>(null);
  const [isAnimatingGain, setIsAnimatingGain] = useState(false);
  const [newlyUnlockedIds, setNewlyUnlockedIds] = useState<Set<string>>(
    () => new Set()
  );
  const [pendingByTab, setPendingByTab] = useState<
    Record<LearningMapId, number>
  >({
    "understanding-problems": 0,
    "analyzing-perspectives": 0,
    speaking: 0,
  });

  const unlockedTrackerRef = useRef<Set<string>>(new Set());

  // Check unseen XP gains for all 3 maps on mount / map switch / XP update
  useEffect(() => {
    const userId = snapshot.userId;

    // Update pending dot indicators on sibling map tabs
    setPendingByTab({
      "understanding-problems":
        activeMapId === "understanding-problems"
          ? 0
          : getPendingMapXpGain(
              userId,
              "understanding-problems",
              snapshot.maps["understanding-problems"].totalXp
            ),
      "analyzing-perspectives":
        activeMapId === "analyzing-perspectives"
          ? 0
          : getPendingMapXpGain(
              userId,
              "analyzing-perspectives",
              snapshot.maps["analyzing-perspectives"].totalXp
            ),
      speaking:
        activeMapId === "speaking"
          ? 0
          : getPendingMapXpGain(userId, "speaking", snapshot.maps.speaking.totalXp),
    });

    const seenXp = readSeenMapXp(userId, activeMapId);

    // First-ever visit with no prior challenge baseline recorded -> just persist current XP cleanly
    if (seenXp === null || seenXp >= actualXp) {
      writeSeenMapXp(userId, activeMapId, actualXp);
      setDisplayedXp(actualXp);
      setXpGainBadge(null);
      setIsAnimatingGain(false);
      setNewlyUnlockedIds(new Set());
      return;
    }

    // Pending XP gain detected from challenges completed before opening this map!
    const startXp = Math.max(0, seenXp);
    const delta = actualXp - startXp;

    // Record which nodes were ALREADY unlocked at startXp so we highlight newly unlocked nodes live
    const initialResolved = resolveLearningMapNodes(
      activeMapId,
      mapSnap.completedNodeIds,
      startXp
    );
    unlockedTrackerRef.current = new Set(
      initialResolved.nodes
        .filter((n) => n.status !== "locked")
        .map((n) => n.id)
    );

    setDisplayedXp(startXp);
    setXpGainBadge(delta);
    setIsAnimatingGain(true);
    setNewlyUnlockedIds(new Set());

    let rafId = 0;
    let badgeFadeTimer = 0;

    // Brief beat so user registers starting XP & mascot position before count-up sweeps forward
    const startDelayTimer = window.setTimeout(() => {
      soundManager.play("stageComplete");

      const durationMs = Math.min(2200, Math.max(1150, 850 + delta * 3.5));
      const t0 = performance.now();

      function tick(now: number) {
        const progress = Math.min(1, (now - t0) / durationMs);
        // Smooth ease-out cubic
        const eased = 1 - Math.pow(1 - progress, 3);
        const currentVal = Math.round(startXp + delta * eased);
        setDisplayedXp(currentVal);

        // Detect any stage node crossing its XP threshold live during the sweep
        const newlyHit: string[] = [];
        for (const node of def.nodes) {
          if (
            currentVal >= node.requiredXp &&
            !unlockedTrackerRef.current.has(node.id)
          ) {
            unlockedTrackerRef.current.add(node.id);
            newlyHit.push(node.id);
          }
        }
        if (newlyHit.length > 0) {
          soundManager.play("buttonTap");
          setNewlyUnlockedIds((prev) => {
            const next = new Set(prev);
            newlyHit.forEach((id) => next.add(id));
            return next;
          });
        }

        if (progress < 1) {
          rafId = window.requestAnimationFrame(tick);
        } else {
          setDisplayedXp(actualXp);
          setIsAnimatingGain(false);
          writeSeenMapXp(userId, activeMapId, actualXp);

          badgeFadeTimer = window.setTimeout(() => {
            setXpGainBadge(null);
            setNewlyUnlockedIds(new Set());
          }, 1800);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    }, 340);

    return () => {
      window.clearTimeout(startDelayTimer);
      window.clearTimeout(badgeFadeTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [
    activeMapId,
    actualXp,
    def.nodes,
    mapSnap.completedNodeIds,
    snapshot.maps,
    snapshot.userId,
  ]);

  // Live resolved path nodes & progress synced with displayedXp during catch-up animation
  const livePath = useMemo(
    () =>
      resolveLearningMapNodes(
        activeMapId,
        mapSnap.completedNodeIds,
        displayedXp
      ),
    [activeMapId, mapSnap.completedNodeIds, displayedXp]
  );

  const liveXpProgressPercent = levelEval.nextLevel
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round((displayedXp / mapLevelEval.nextLevelTargetXp) * 100)
        )
      )
    : 100;

  const headerMascotClass =
    activeMapId === "understanding-problems"
      ? "h-12 w-auto"
      : activeMapId === "analyzing-perspectives"
      ? "w-12 h-auto"
      : "h-11 w-auto";

  const infoTooltipText =
    activeMapId === "understanding-problems"
      ? tr(
          def.infoTooltip,
          "Develop your ability to understand core issues, context, root causes, stakeholders, and impact."
        )
      : activeMapId === "analyzing-perspectives"
      ? tr(
          def.infoTooltip,
          "Develop your ability to see multiple viewpoints, evaluate evidence, and build logical arguments."
        )
      : tr(
          def.infoTooltip,
          "Develop your ability to express ideas aloud with clear structure, fluency, and confidence."
        );

  return (
    <div className="w-full max-w-[640px] mx-auto flex flex-col gap-5 pb-24 lg:pb-12">
      {/* Subnavigation: 3 Independent Learning Maps */}
      <nav
        aria-label="Learning Maps Subnavigation"
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-[18px] bg-light-gray border border-border-gray"
      >
        {LEARNING_MAP_IDS.map((id) => {
          const item = LEARNING_MAPS[id];
          const isActive = id === activeMapId;
          const pendingGain = pendingByTab[id] || 0;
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
              className={`relative rounded-[13px] px-2.5 py-2.5 flex items-center justify-center gap-2 transition-all ${
                isActive
                  ? `${item.theme.softSurface} ${item.theme.softBorder} border shadow-card text-deep-charcoal`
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

              {/* Subtle dot indicator when another map has unseen challenge XP waiting to animate */}
              {!isActive && pendingGain > 0 && (
                <span
                  title={`+${pendingGain} XP`}
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-pure-white animate-pulse"
                  style={{ backgroundColor: item.accentHex }}
                />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Clean Minimal Learning Map Header */}
      <section className="rounded-[22px] border border-border-gray bg-pure-white shadow-card p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 flex items-center justify-center p-2 shrink-0 ${def.theme.mascotBadgeBg}`}
            >
              <Mascot
                key={`${activeMapId}-${isAnimatingGain ? "gain" : "steady"}`}
                name={def.mascotKey}
                motion={isAnimatingGain ? "welldone" : "progress"}
                alt={`${def.mascotName} — ${def.name}`}
                className={headerMascotClass}
              />
            </div>

            <div className="min-w-0">
              <span className="font-headline font-extrabold text-[11px] uppercase tracking-wider text-subtle-ink block">
                {def.mascotName}
              </span>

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
                    aria-label={tr(`Tentang ${def.name}`, `About ${def.name}`)}
                    className="w-6 h-6 rounded-full border border-border-gray bg-pure-white hover:bg-light-gray text-muted-ink hover:text-deep-charcoal flex items-center justify-center transition-colors"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>

                  {headerInfoOpen && (
                    <div
                      role="tooltip"
                      className="absolute right-0 sm:left-0 top-8 z-40 w-64 rounded-[14px] bg-deep-charcoal text-pure-white px-3.5 py-2.5 text-xs leading-relaxed shadow-lg"
                    >
                      {infoTooltipText}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Info popover stays right next to title; removed top-right 0 XP / 0% -> Developing card */}
        </div>

        {/* Live Animated XP Progress Bar toward Next Main Level */}
        <div className="flex items-center gap-3">
          <div className="flex-1 h-2.5 rounded-full bg-light-gray overflow-hidden">
            <div
              className={`h-full rounded-full transition-[width] duration-150 ease-out ${def.theme.barFill}`}
              style={{ width: `${liveXpProgressPercent}%` }}
            />
          </div>
          <div className="relative flex items-center gap-1.5 shrink-0">
            {xpGainBadge !== null && (
              <span
                className={`animate-reward-pop px-2 py-0.5 rounded-full font-mono text-[10.5px] font-extrabold shadow-xs ${def.theme.pillBg} ${def.theme.pillText}`}
              >
                +{xpGainBadge.toLocaleString(locale)} XP
              </span>
            )}
            <span className="font-mono text-xs font-bold text-deep-charcoal tabular-nums">
              {displayedXp.toLocaleString(locale)}
              {levelEval.nextLevel
                ? ` / ${mapLevelEval.nextLevelTargetXp.toLocaleString(locale)} XP`
                : " XP"}
            </span>
          </div>
        </div>
      </section>

      {/* Main Learning Path Area + Vertical Map Progress Rail (synced live with catch-up XP) */}
      <section className="rounded-[24px] border border-border-gray bg-pure-white shadow-card px-3 sm:px-6 py-6 flex items-start gap-2 sm:gap-5">
        <LearningPathCanvas
          mapId={activeMapId}
          nodes={livePath.nodes}
          currentMapXp={displayedXp}
          newlyUnlockedNodeIds={newlyUnlockedIds}
          availableChallengeIds={snapshot.availableChallengeIds}
        />

        <MapVerticalProgressBar
          mapId={activeMapId}
          pathCompletionPercent={livePath.pathCompletionPercent}
          completedCount={livePath.completedCount}
          totalCount={livePath.totalCount}
          xpProgressPercent={liveXpProgressPercent}
          currentXp={displayedXp}
          nextLevelTargetXp={mapLevelEval.nextLevelTargetXp}
          nextLevelName={
            levelEval.nextLevel ? getRankConfig(levelEval.nextLevel).name : null
          }
        />
      </section>
    </div>
  );
}
