"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  Brain,
  Check,
  CheckCircle2,
  Compass,
  Crown,
  FileCheck2,
  GitCompare,
  Layers,
  Layout,
  Lock,
  MessageSquare,
  Mic,
  Play,
  Scale,
  Search,
  Shield,
  Sparkles,
  Target,
  Trophy,
  Users,
  Volume2,
  Wind,
  X,
} from "lucide-react";
import {
  LEARNING_MAPS,
  type LearningMapId,
  type LearningNodeIcon,
  type ResolvedLearningNode,
} from "@/lib/progression";
import { MascotIdle } from "@/components/shared/AnimatedMascot";

interface LearningPathCanvasProps {
  mapId: LearningMapId;
  nodes: ResolvedLearningNode[];
  availableChallengeIds: string[];
}

function renderNodeIcon(icon: LearningNodeIcon, className: string) {
  switch (icon) {
    case "target":
      return <Target className={className} strokeWidth={2.4} />;
    case "compass":
      return <Compass className={className} strokeWidth={2.4} />;
    case "search":
      return <Search className={className} strokeWidth={2.4} />;
    case "trophy":
      return <Trophy className={className} strokeWidth={2.4} />;
    case "users":
      return <Users className={className} strokeWidth={2.4} />;
    case "layers":
      return <Layers className={className} strokeWidth={2.4} />;
    case "sparkles":
      return <Sparkles className={className} strokeWidth={2.4} />;
    case "crown":
      return <Crown className={className} strokeWidth={2.4} />;
    case "scale":
      return <Scale className={className} strokeWidth={2.4} />;
    case "git-compare":
      return <GitCompare className={className} strokeWidth={2.4} />;
    case "shield":
      return <Shield className={className} strokeWidth={2.4} />;
    case "file-check":
      return <FileCheck2 className={className} strokeWidth={2.4} />;
    case "brain":
      return <Brain className={className} strokeWidth={2.4} />;
    case "check-circle":
      return <CheckCircle2 className={className} strokeWidth={2.4} />;
    case "layout":
      return <Layout className={className} strokeWidth={2.4} />;
    case "mic":
      return <Mic className={className} strokeWidth={2.4} />;
    case "wind":
      return <Wind className={className} strokeWidth={2.4} />;
    case "volume":
      return <Volume2 className={className} strokeWidth={2.4} />;
    case "activity":
      return <Activity className={className} strokeWidth={2.4} />;
    case "message":
      return <MessageSquare className={className} strokeWidth={2.4} />;
  }
}

/**
 * Duolingo-inspired Winding Vertical Learning Path adapted cleanly to Scrolio's visual system.
 */
export function LearningPathCanvas({
  mapId,
  nodes,
  availableChallengeIds,
}: LearningPathCanvasProps) {
  const def = LEARNING_MAPS[mapId];
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Pick a deterministic published admin challenge for each node so START always launches a real challenge
  function getChallengeHrefForNode(node: ResolvedLearningNode): string | null {
    if (availableChallengeIds.length === 0) return null;
    const mapShift =
      mapId === "understanding-problems"
        ? 0
        : mapId === "analyzing-perspectives"
        ? 3
        : 6;
    const idx = (node.order - 1 + mapShift) % availableChallengeIds.length;
    const contentId = availableChallengeIds[idx];
    return `/challenge/${contentId}?map=${mapId}&node=${node.id}`;
  }

  // Geometry constants for smooth SVG connector curve behind the nodes
  const rowHeight = 114;
  const centerX = 160;
  const amplitude = 68;
  const svgHeight = nodes.length * rowHeight;

  const coords = nodes.map((n, i) => ({
    x: centerX + n.curveOffset * amplitude,
    y: i * rowHeight + rowHeight / 2,
  }));

  // Build smooth cubic Bezier curve connecting consecutive nodes
  let pathD = "";
  for (let i = 0; i < coords.length; i++) {
    const p = coords[i];
    if (i === 0) {
      pathD += `M ${p.x} ${p.y}`;
    } else {
      const prev = coords[i - 1];
      const midY = (prev.y + p.y) / 2;
      pathD += ` C ${prev.x} ${midY}, ${p.x} ${midY}, ${p.x} ${p.y}`;
    }
  }

  // Find index of current node to anchor the friendly mascot companion neatly on the opposite side
  const currentIdx = Math.max(
    0,
    nodes.findIndex((n) => n.status === "current")
  );
  const mascotSideRight = (nodes[currentIdx]?.curveOffset ?? 0) <= 0;

  const mascotCompanionClass =
    mapId === "understanding-problems"
      ? "h-24 sm:h-28 w-auto"
      : mapId === "analyzing-perspectives"
      ? "w-24 sm:w-28 h-auto"
      : "h-20 sm:h-24 w-auto";

  return (
    <div className="relative flex-1 min-w-0 flex justify-center py-4">
      <div
        className="relative w-[320px] max-w-full"
        style={{ height: `${svgHeight}px` }}
      >
        {/* Subtle Winding Connector Trail */}
        <svg
          aria-hidden="true"
          viewBox={`0 0 320 ${svgHeight}`}
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <path
            d={pathD}
            fill="none"
            stroke="#EAEAF0"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray="2 14"
          />
        </svg>

        {/* Companion Official Mascot sitting naturally alongside the winding path (like Duolingo) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute z-10 flex flex-col items-center transition-all duration-500 ${
            mascotSideRight ? "right-1 sm:right-0" : "left-1 sm:left-0"
          }`}
          style={{
            top: `${Math.max(32, currentIdx * rowHeight + 18)}px`,
          }}
        >
          <MascotIdle
            name={def.mascotKey}
            alt={def.mascotName}
            className={mascotCompanionClass}
          />
        </div>

        {/* Winding Circular & Milestone Nodes */}
        {nodes.map((node, index) => {
          const pos = coords[index];
          const isCompleted = node.status === "completed";
          const isCurrent = node.status === "current";
          const isLocked = node.status === "locked";
          const isMilestone = node.kind === "milestone";
          const isSelected = selectedNodeId === node.id;
          const challengeHref = getChallengeHrefForNode(node);

          const shapeClass = isMilestone
            ? "w-[74px] h-[68px] rounded-[22px]"
            : isCurrent
            ? "w-[74px] h-[74px] rounded-full"
            : "w-[68px] h-[68px] rounded-full";

          const colorClass = isLocked
            ? "bg-[#ECECF2] border-b-[6px] border-[#D5D5E0] text-[#9A98A8] hover:bg-[#E4E4EE]"
            : `${def.theme.nodeActiveBg} border-b-[6px] ${def.theme.nodeActiveBorder} ${def.theme.nodeActiveText} shadow-soft hover:brightness-[1.03]`;

          return (
            <div
              key={node.id}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center"
              style={{
                left: `${(pos.x / 320) * 100}%`,
                top: `${pos.y}px`,
              }}
            >
              {/* Floating "START" Speech Bubble above the Current Node */}
              {isCurrent && !isSelected && (
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className="animate-float-bob mb-2.5 relative px-3.5 py-1.5 rounded-[12px] bg-pure-white border-2 border-border-gray shadow-soft font-headline font-extrabold text-xs tracking-wide uppercase"
                  style={{ color: def.accentHex === "#F5D66E" ? "#29283D" : def.accentHex }}
                >
                  START
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-pure-white border-r-2 border-b-2 border-border-gray rotate-45"
                  />
                </button>
              )}

              {/* Tactile 3D Node Button */}
              <div className="relative flex items-center justify-center">
                {/* Outer Ring Halo for Current Node */}
                {isCurrent && (
                  <span
                    aria-hidden="true"
                    className="animate-node-halo absolute -inset-3 rounded-full border-[4px]"
                    style={{ borderColor: def.accentHex }}
                  />
                )}

                <button
                  type="button"
                  onClick={() =>
                    setSelectedNodeId((prev) =>
                      prev === node.id ? null : node.id
                    )
                  }
                  aria-label={`${node.title} — ${node.status}`}
                  aria-expanded={isSelected}
                  className={`relative flex items-center justify-center transition-transform duration-150 active:translate-y-1 active:border-b-[2px] focus:outline-none focus:ring-2 focus:ring-primary-indigo focus:ring-offset-2 ${shapeClass} ${colorClass}`}
                >
                  {isLocked ? (
                    <Lock className="w-6 h-6" strokeWidth={2.3} />
                  ) : (
                    renderNodeIcon(
                      node.icon,
                      isCurrent ? "w-7 h-7" : "w-6 h-6"
                    )
                  )}

                  {/* Crisp Check Badge on Completed Nodes */}
                  {isCompleted && (
                    <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-mint-accent border-2 border-pure-white text-mint-dark flex items-center justify-center shadow-sm">
                      <Check className="w-3.5 h-3.5" strokeWidth={3} />
                    </span>
                  )}
                </button>
              </div>

              {/* Clean Minimal Node Popover Modal on Selection */}
              {isSelected && (
                <div
                  role="dialog"
                  aria-label={node.title}
                  className="animate-question-in absolute top-[calc(100%+12px)] left-1/2 -translate-x-1/2 z-40 w-[236px] rounded-[20px] border-2 border-border-gray bg-pure-white shadow-soft p-4 flex flex-col gap-3 text-center"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedNodeId(null)}
                    aria-label="Tutup"
                    className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full hover:bg-light-gray text-subtle-ink flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex flex-col items-center gap-1.5 pt-1">
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-headline font-bold text-[10.5px] uppercase tracking-wider ${
                        isCompleted
                          ? "bg-tertiary-soft text-mint-dark"
                          : isCurrent
                          ? `${def.theme.pillBg} ${def.theme.pillText}`
                          : "bg-light-gray text-muted-ink"
                      }`}
                    >
                      {isCompleted
                        ? "Completed"
                        : isCurrent
                        ? "Current"
                        : "Locked"}
                    </span>

                    <h3 className="font-headline font-extrabold text-sm text-deep-charcoal leading-snug">
                      {node.title}
                    </h3>
                  </div>

                  {isLocked ? (
                    <p className="text-[11px] text-muted-ink leading-relaxed bg-light-gray/70 rounded-[12px] px-3 py-2">
                      {node.unlockRequirementText}
                    </p>
                  ) : challengeHref ? (
                    <Link
                      href={challengeHref}
                      className={`w-full py-2.5 px-4 rounded-[14px] font-headline font-extrabold text-xs uppercase tracking-wide border-b-[3px] active:translate-y-0.5 inline-flex items-center justify-center gap-1.5 transition-all ${def.theme.nodeActiveBg} ${def.theme.nodeActiveBorder} ${def.theme.nodeActiveText}`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{isCompleted ? "Practice" : "START"}</span>
                    </Link>
                  ) : (
                    <Link
                      href="/"
                      className="w-full py-2 px-3 rounded-[12px] bg-light-gray text-muted-ink font-headline font-bold text-xs text-center hover:bg-warm-cream"
                    >
                      Pilih konten di Discover
                    </Link>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
