import type { ChallengeUserLevel } from "./challenge-config";
import type { MascotKey } from "@/components/shared/ScrolioMascot";

export type LearningMapId =
  | "understanding-problems"
  | "analyzing-perspectives"
  | "speaking";

export const LEARNING_MAP_IDS: LearningMapId[] = [
  "understanding-problems",
  "analyzing-perspectives",
  "speaking",
];

// ============================================================================
// 5-LEVEL PROGRESSION SYSTEM (Section 6)
// ============================================================================

export interface LevelThreshold {
  rank: number;
  name: ChallengeUserLevel;
  minXpPerMap: number;
  minQualityAvg: number; // Required avg of last 3 challenges per map (0 for Beginner)
  requiredRecentChallenges: number;
}

export const LEVEL_THRESHOLDS: LevelThreshold[] = [
  {
    rank: 1,
    name: "Beginner",
    minXpPerMap: 0,
    minQualityAvg: 0,
    requiredRecentChallenges: 0,
  },
  {
    rank: 2,
    name: "Developing",
    minXpPerMap: 300,
    minQualityAvg: 75,
    requiredRecentChallenges: 3,
  },
  {
    rank: 3,
    name: "Intermediate",
    minXpPerMap: 600,
    minQualityAvg: 78,
    requiredRecentChallenges: 3,
  },
  {
    rank: 4,
    name: "Advanced",
    minXpPerMap: 1000,
    minQualityAvg: 82,
    requiredRecentChallenges: 3,
  },
  {
    rank: 5,
    name: "Expert",
    minXpPerMap: 1500,
    minQualityAvg: 85,
    requiredRecentChallenges: 3,
  },
];

export function getLevelThreshold(level: ChallengeUserLevel): LevelThreshold {
  return (
    LEVEL_THRESHOLDS.find((l) => l.name === level) || LEVEL_THRESHOLDS[0]
  );
}

export function getNextLevelThreshold(
  level: ChallengeUserLevel
): LevelThreshold | null {
  const idx = LEVEL_THRESHOLDS.findIndex((l) => l.name === level);
  if (idx < 0 || idx >= LEVEL_THRESHOLDS.length - 1) return null;
  return LEVEL_THRESHOLDS[idx + 1];
}

export interface MapXpProgressInfo {
  mapId: LearningMapId;
  currentXp: number;
  currentLevelFloorXp: number;
  nextLevelTargetXp: number;
  xpProgressPercent: number; // 0..100 toward next level threshold
  xpMetForNextLevel: boolean;
  recentScoresCount: number;
  recentQualityAvg: number | null;
  qualityMetForNextLevel: boolean;
}

export interface LevelEvaluationSummary {
  currentLevel: ChallengeUserLevel;
  nextLevel: ChallengeUserLevel | null;
  targetXpPerMap: number;
  targetQualityAvg: number;
  perMap: Record<LearningMapId, MapXpProgressInfo>;
  allXpMet: boolean;
  allQualityMet: boolean;
  eligibleForLevelUp: boolean;
  statusMessage: string;
}

/**
 * Pure progression evaluator:
 * - Evaluates all 3 Learning Maps independently (surplus XP in one map NEVER covers another).
 * - Checks both cumulative XP threshold AND average score of the last 3 challenges per map.
 */
export function evaluateLevelProgression(input: {
  currentLevel: ChallengeUserLevel;
  xpByMap: Record<LearningMapId, number>;
  recentScoresByMap: Record<LearningMapId, number[]>;
}): LevelEvaluationSummary {
  const currentThreshold = getLevelThreshold(input.currentLevel);
  const nextThreshold = getNextLevelThreshold(input.currentLevel);

  const targetXp = nextThreshold
    ? nextThreshold.minXpPerMap
    : currentThreshold.minXpPerMap;
  const targetQuality = nextThreshold ? nextThreshold.minQualityAvg : 0;
  const requiredRecent = nextThreshold
    ? nextThreshold.requiredRecentChallenges
    : 0;

  const perMap = {} as Record<LearningMapId, MapXpProgressInfo>;

  for (const mapId of LEARNING_MAP_IDS) {
    const xp = Math.max(0, Math.round(input.xpByMap[mapId] || 0));
    const scores = (input.recentScoresByMap[mapId] || []).slice(0, 3);
    const avg =
      scores.length > 0
        ? Math.round(
            (scores.reduce((acc, s) => acc + s, 0) / scores.length) * 10
          ) / 10
        : null;

    const xpProgressPercent = nextThreshold
      ? Math.min(100, Math.max(0, Math.round((xp / nextThreshold.minXpPerMap) * 100)))
      : 100;

    const xpMet = nextThreshold ? xp >= nextThreshold.minXpPerMap : true;
    const qualityMet = nextThreshold
      ? scores.length >= requiredRecent && (avg ?? 0) >= targetQuality
      : true;

    perMap[mapId] = {
      mapId,
      currentXp: xp,
      currentLevelFloorXp: currentThreshold.minXpPerMap,
      nextLevelTargetXp: targetXp,
      xpProgressPercent,
      xpMetForNextLevel: xpMet,
      recentScoresCount: scores.length,
      recentQualityAvg: avg,
      qualityMetForNextLevel: qualityMet,
    };
  }

  const allXpMet = LEARNING_MAP_IDS.every((id) => perMap[id].xpMetForNextLevel);
  const allQualityMet = LEARNING_MAP_IDS.every(
    (id) => perMap[id].qualityMetForNextLevel
  );
  const eligibleForLevelUp = Boolean(nextThreshold && allXpMet && allQualityMet);

  let statusMessage = "You've reached the highest Scrolio level: Expert!";
  if (nextThreshold) {
    if (eligibleForLevelUp) {
      statusMessage = `All requirements met! Welcome to ${nextThreshold.name}.`;
    } else if (allXpMet && !allQualityMet) {
      statusMessage =
        "Your XP goal is complete. Keep improving your consistency to unlock the next level.";
    } else {
      statusMessage =
        "Keep going! Complete your remaining progress to unlock the next level.";
    }
  }

  return {
    currentLevel: input.currentLevel,
    nextLevel: nextThreshold ? nextThreshold.name : null,
    targetXpPerMap: targetXp,
    targetQualityAvg: targetQuality,
    perMap,
    allXpMet,
    allQualityMet,
    eligibleForLevelUp,
    statusMessage,
  };
}

// ============================================================================
// THREE LEARNING MAPS & DUOLINGO-INSPIRED PATH DEFINITIONS (Sections 8 & 9)
// ============================================================================

export type LearningNodeIcon =
  | "target"
  | "compass"
  | "search"
  | "trophy"
  | "users"
  | "layers"
  | "sparkles"
  | "crown"
  | "scale"
  | "git-compare"
  | "shield"
  | "file-check"
  | "brain"
  | "check-circle"
  | "layout"
  | "mic"
  | "wind"
  | "volume"
  | "activity"
  | "message";

export interface LearningNodeDefinition {
  id: string;
  order: number;
  title: string;
  focusTag: string;
  kind: "lesson" | "milestone";
  icon: LearningNodeIcon;
  requiredXp: number;
  /** Offset along X axis (-1 = left, 0 = center, 1 = right) for smooth S-curve winding path */
  curveOffset: number;
}

export interface LearningMapDefinition {
  id: LearningMapId;
  name: string;
  mascotKey: MascotKey;
  mascotName: "Tilo" | "Bibi" | "Jupi";
  mascotSrc: string;
  keyword: string;
  accentHex: string;
  accentDarkHex: string;
  /** Harmonious UI classes following Part F (Indigo for Tilo, Coral for Bibi, Yellow for Jupi) */
  theme: {
    pillBg: string;
    pillText: string;
    nodeActiveBg: string;
    nodeActiveBorder: string;
    nodeActiveText: string;
    ringStroke: string;
    barFill: string;
    softSurface: string;
    softBorder: string;
    mascotBadgeBg: string;
  };
  infoTooltip: string;
  nodes: LearningNodeDefinition[];
}

export const LEARNING_MAPS: Record<LearningMapId, LearningMapDefinition> = {
  "understanding-problems": {
    id: "understanding-problems",
    name: "Understanding Problems",
    mascotKey: "tilo",
    mascotName: "Tilo",
    mascotSrc: "/images/Tilo.svg",
    keyword: "Understand",
    accentHex: "#6258D9",
    accentDarkHex: "#4F46BA",
    theme: {
      pillBg: "bg-primary-indigo",
      pillText: "text-pure-white",
      nodeActiveBg: "bg-primary-indigo",
      nodeActiveBorder: "border-primary-indigo-dark",
      nodeActiveText: "text-pure-white",
      ringStroke: "#6258D9",
      barFill: "bg-primary-indigo",
      softSurface: "bg-primary-soft",
      softBorder: "border-primary-indigo/25",
      // Tilo is yellow (#F5D66E) — keep Warm Cream / White behind Tilo SVG for crisp contrast!
      mascotBadgeBg: "bg-warm-cream border-soft-yellow/80",
    },
    infoTooltip:
      "Mengembangkan kemampuan memahami inti masalah, konteks, penyebab, pihak terdampak, dan dampak suatu isu.",
    nodes: [
      {
        id: "up-1",
        order: 1,
        title: "Identifikasi Masalah",
        focusTag: "Core Issue",
        kind: "lesson",
        icon: "target",
        requiredXp: 0,
        curveOffset: 0,
      },
      {
        id: "up-2",
        order: 2,
        title: "Pemahaman Konteks",
        focusTag: "Context",
        kind: "lesson",
        icon: "compass",
        requiredXp: 75,
        curveOffset: 0.72,
      },
      {
        id: "up-3",
        order: 3,
        title: "Analisis Penyebab",
        focusTag: "Root Cause",
        kind: "lesson",
        icon: "search",
        requiredXp: 150,
        curveOffset: 0.92,
      },
      {
        id: "up-m1",
        order: 4,
        title: "Milestone: Problem Mapper",
        focusTag: "Milestone 1",
        kind: "milestone",
        icon: "trophy",
        requiredXp: 300,
        curveOffset: 0.15,
      },
      {
        id: "up-4",
        order: 5,
        title: "Pihak Terdampak",
        focusTag: "Stakeholders",
        kind: "lesson",
        icon: "users",
        requiredXp: 450,
        curveOffset: -0.75,
      },
      {
        id: "up-5",
        order: 6,
        title: "Pemahaman Dampak",
        focusTag: "Impact",
        kind: "lesson",
        icon: "layers",
        requiredXp: 650,
        curveOffset: -0.88,
      },
      {
        id: "up-6",
        order: 7,
        title: "Relevansi Masalah",
        focusTag: "Significance",
        kind: "lesson",
        icon: "sparkles",
        requiredXp: 900,
        curveOffset: -0.1,
      },
      {
        id: "up-m2",
        order: 8,
        title: "Milestone: Deep Analyst",
        focusTag: "Milestone 2",
        kind: "milestone",
        icon: "crown",
        requiredXp: 1200,
        curveOffset: 0,
      },
    ],
  },

  "analyzing-perspectives": {
    id: "analyzing-perspectives",
    name: "Analyzing Perspectives",
    mascotKey: "bibi",
    mascotName: "Bibi",
    mascotSrc: "/images/Bibi.svg",
    keyword: "Analyze",
    accentHex: "#FF826E",
    accentDarkHex: "#E66A56",
    theme: {
      pillBg: "bg-secondary-coral",
      pillText: "text-deep-charcoal",
      nodeActiveBg: "bg-secondary-coral",
      nodeActiveBorder: "border-secondary-coral-dark",
      nodeActiveText: "text-pure-white",
      ringStroke: "#FF826E",
      barFill: "bg-secondary-coral",
      softSurface: "bg-secondary-soft",
      softBorder: "border-secondary-coral/35",
      mascotBadgeBg: "bg-secondary-soft border-secondary-coral/35",
    },
    infoTooltip:
      "Mengembangkan kemampuan melihat berbagai sudut pandang, mengevaluasi bukti, dan membentuk argumen yang logis.",
    nodes: [
      {
        id: "ap-1",
        order: 1,
        title: "Perspektif Berbeda",
        focusTag: "Multi-View",
        kind: "lesson",
        icon: "scale",
        requiredXp: 0,
        curveOffset: 0,
      },
      {
        id: "ap-2",
        order: 2,
        title: "Perbandingan Sudut Pandang",
        focusTag: "Compare",
        kind: "lesson",
        icon: "git-compare",
        requiredXp: 75,
        curveOffset: -0.72,
      },
      {
        id: "ap-3",
        order: 3,
        title: "Kualitas Argumentasi",
        focusTag: "Logic",
        kind: "lesson",
        icon: "shield",
        requiredXp: 150,
        curveOffset: -0.92,
      },
      {
        id: "ap-m1",
        order: 4,
        title: "Milestone: Perspective Finder",
        focusTag: "Milestone 1",
        kind: "milestone",
        icon: "trophy",
        requiredXp: 300,
        curveOffset: -0.15,
      },
      {
        id: "ap-4",
        order: 5,
        title: "Evaluasi Bukti",
        focusTag: "Evidence",
        kind: "lesson",
        icon: "file-check",
        requiredXp: 450,
        curveOffset: 0.75,
      },
      {
        id: "ap-5",
        order: 6,
        title: "Pertimbangan Kritis",
        focusTag: "Critical Lens",
        kind: "lesson",
        icon: "brain",
        requiredXp: 650,
        curveOffset: 0.88,
      },
      {
        id: "ap-6",
        order: 7,
        title: "Pembentukan Kesimpulan",
        focusTag: "Synthesis",
        kind: "lesson",
        icon: "check-circle",
        requiredXp: 900,
        curveOffset: 0.1,
      },
      {
        id: "ap-m2",
        order: 8,
        title: "Milestone: Fair Evaluator",
        focusTag: "Milestone 2",
        kind: "milestone",
        icon: "crown",
        requiredXp: 1200,
        curveOffset: 0,
      },
    ],
  },

  speaking: {
    id: "speaking",
    name: "Speaking",
    mascotKey: "jupi",
    mascotName: "Jupi",
    mascotSrc: "/images/Jupi.svg",
    keyword: "Express",
    accentHex: "#F5D66E",
    accentDarkHex: "#D4B143",
    theme: {
      pillBg: "bg-soft-yellow",
      pillText: "text-deep-charcoal",
      nodeActiveBg: "bg-soft-yellow",
      nodeActiveBorder: "border-[#D4B143]",
      nodeActiveText: "text-deep-charcoal",
      ringStroke: "#F5D66E",
      barFill: "bg-soft-yellow",
      softSurface: "bg-warm-cream",
      softBorder: "border-soft-yellow/80",
      // Jupi is purple (#6258D9) — soft lavender / white keeps Jupi crisp!
      mascotBadgeBg: "bg-primary-soft border-primary-indigo/25",
    },
    infoTooltip:
      "Mengembangkan kemampuan menyampaikan pemikiran secara lisan dengan terstruktur, jelas, lancar, dan meyakinkan.",
    nodes: [
      {
        id: "sp-1",
        order: 1,
        title: "Struktur Presentasi",
        focusTag: "Structure",
        kind: "lesson",
        icon: "layout",
        requiredXp: 0,
        curveOffset: 0,
      },
      {
        id: "sp-2",
        order: 2,
        title: "Kejelasan Penyampaian",
        focusTag: "Clarity",
        kind: "lesson",
        icon: "mic",
        requiredXp: 75,
        curveOffset: 0.72,
      },
      {
        id: "sp-3",
        order: 3,
        title: "Kelancaran Berbicara",
        focusTag: "Fluency",
        kind: "lesson",
        icon: "wind",
        requiredXp: 150,
        curveOffset: 0.92,
      },
      {
        id: "sp-m1",
        order: 4,
        title: "Milestone: Clear Speaker",
        focusTag: "Milestone 1",
        kind: "milestone",
        icon: "trophy",
        requiredXp: 300,
        curveOffset: 0.15,
      },
      {
        id: "sp-4",
        order: 5,
        title: "Artikulasi",
        focusTag: "Articulation",
        kind: "lesson",
        icon: "volume",
        requiredXp: 450,
        curveOffset: -0.75,
      },
      {
        id: "sp-5",
        order: 6,
        title: "Intonasi",
        focusTag: "Intonation",
        kind: "lesson",
        icon: "activity",
        requiredXp: 650,
        curveOffset: -0.88,
      },
      {
        id: "sp-6",
        order: 7,
        title: "Penyampaian Argumentasi",
        focusTag: "Persuasion",
        kind: "lesson",
        icon: "message",
        requiredXp: 900,
        curveOffset: -0.1,
      },
      {
        id: "sp-m2",
        order: 8,
        title: "Milestone: Confident Speaker",
        focusTag: "Milestone 2",
        kind: "milestone",
        icon: "crown",
        requiredXp: 1200,
        curveOffset: 0,
      },
    ],
  },
};

export type LearningNodeStatus = "completed" | "current" | "locked";

export interface ResolvedLearningNode extends LearningNodeDefinition {
  status: LearningNodeStatus;
  unlockRequirementText: string | null;
}

/**
 * Resolves exact node states (completed / current / locked) and Learning Path Completion %
 * completely independently from XP progress toward the next main level.
 */
export function resolveLearningMapNodes(
  mapId: LearningMapId,
  completedNodeIds: string[],
  mapXp: number
): {
  nodes: ResolvedLearningNode[];
  currentNodeId: string;
  completedCount: number;
  totalCount: number;
  pathCompletionPercent: number;
} {
  const def = LEARNING_MAPS[mapId];
  const completedSet = new Set(completedNodeIds);

  let foundCurrent = false;
  let currentNodeId = def.nodes[def.nodes.length - 1].id;

  const resolved: ResolvedLearningNode[] = def.nodes.map((node, index) => {
    if (completedSet.has(node.id)) {
      return {
        ...node,
        status: "completed",
        unlockRequirementText: null,
      };
    }

    const prevNode = index > 0 ? def.nodes[index - 1] : null;
    const prevCompleted = !prevNode || completedSet.has(prevNode.id);
    const hasXp = mapXp >= node.requiredXp;

    if (!foundCurrent && prevCompleted && hasXp) {
      foundCurrent = true;
      currentNodeId = node.id;
      return {
        ...node,
        status: "current",
        unlockRequirementText: null,
      };
    }

    let reqText = "";
    if (!prevCompleted && prevNode) {
      reqText = `Selesaikan "${prevNode.title}" terlebih dahulu.`;
    } else if (!hasXp) {
      reqText = `Kumpulkan minimal ${node.requiredXp} XP di ${def.name} untuk membuka node ini.`;
    } else {
      reqText = `Selesaikan node sebelumnya untuk membuka tantangan ini.`;
    }

    return {
      ...node,
      status: "locked",
      unlockRequirementText: reqText,
    };
  });

  // If no node was unlocked because XP hasn't reached the next node yet, point currentNodeId to the first locked node
  if (!foundCurrent) {
    const firstPending = resolved.find((n) => n.status !== "completed");
    if (firstPending) {
      currentNodeId = firstPending.id;
    }
  }

  const completedCount = resolved.filter((n) => n.status === "completed").length;
  const totalCount = resolved.length;
  const pathCompletionPercent =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return {
    nodes: resolved,
    currentNodeId,
    completedCount,
    totalCount,
    pathCompletionPercent,
  };
}

export function formatDurationMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
