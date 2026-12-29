import type { ChallengeUserLevel } from "./challenge-config";
import type { LearningMapId } from "./progression";

export type RankId = ChallengeUserLevel;

export interface RankTierConfig {
  id: RankId;
  level: 1 | 2 | 3 | 4 | 5;
  name: string;
  minXpPerMap: number;
  /**
   * Optional official badge asset path (e.g., "/badges/beginner.svg").
   * Keep null to render the built-in placeholder vector badge; swap this field
   * later in one place when official badge assets are ready.
   */
  badgeAssetUrl: string | null;
  placeholderVariant:
    | "beginner"
    | "developing"
    | "intermediate"
    | "advanced"
    | "expert";
  theme: {
    pillBg: string;
    pillText: string;
    ringBorder: string;
    softSurface: string;
    barFill: string;
    glowHex: string;
  };
}

/**
 * Single centralized Rank configuration for Scrolio.
 * Updating `badgeAssetUrl` here automatically updates badges across the Level page,
 * Rank Progression strip, Upgrade animation, Challenge results, and Leaderboard.
 */
export const RANK_TIERS: RankTierConfig[] = [
  {
    id: "Beginner",
    level: 1,
    name: "Rookie",
    minXpPerMap: 0,
    badgeAssetUrl: "/images/Rank/Rookie.svg",
    placeholderVariant: "beginner",
    theme: {
      pillBg: "bg-tertiary-soft",
      pillText: "text-mint-dark",
      ringBorder: "border-mint-accent",
      softSurface: "bg-tertiary-soft/60",
      barFill: "bg-mint-accent",
      glowHex: "#C2986E",
    },
  },
  {
    id: "Developing",
    level: 2,
    name: "Explorer",
    minXpPerMap: 300,
    badgeAssetUrl: "/images/Rank/Explorer.svg",
    placeholderVariant: "developing",
    theme: {
      pillBg: "bg-warning-soft",
      pillText: "text-deep-charcoal",
      ringBorder: "border-soft-yellow",
      softSurface: "bg-warm-cream",
      barFill: "bg-soft-yellow",
      glowHex: "#A7B5B8",
    },
  },
  {
    id: "Intermediate",
    level: 3,
    name: "Thinking",
    minXpPerMap: 600,
    badgeAssetUrl: "/images/Rank/Thinking.svg",
    placeholderVariant: "intermediate",
    theme: {
      pillBg: "bg-primary-soft",
      pillText: "text-primary-indigo",
      ringBorder: "border-primary-indigo",
      softSurface: "bg-primary-soft/65",
      barFill: "bg-primary-indigo",
      glowHex: "#6258D9",
    },
  },
  {
    id: "Advanced",
    level: 4,
    name: "Analyst",
    minXpPerMap: 1000,
    badgeAssetUrl: "/images/Rank/Analyst.svg",
    placeholderVariant: "advanced",
    theme: {
      pillBg: "bg-secondary-soft",
      pillText: "text-secondary-coral-dark",
      ringBorder: "border-secondary-coral",
      softSurface: "bg-secondary-soft/70",
      barFill: "bg-secondary-coral",
      glowHex: "#F5D66E",
    },
  },
  {
    id: "Expert",
    level: 5,
    name: "Luminary",
    minXpPerMap: 1500,
    badgeAssetUrl: "/images/Rank/Luminary.svg",
    placeholderVariant: "expert",
    theme: {
      pillBg: "bg-deep-charcoal",
      pillText: "text-soft-yellow",
      ringBorder: "border-deep-charcoal",
      softSurface: "bg-warm-cream",
      barFill: "bg-primary-indigo",
      glowHex: "#FF826E",
    },
  },
];

export const RANK_CONFIG_MAP: Record<RankId, RankTierConfig> = {
  Beginner: RANK_TIERS[0],
  Developing: RANK_TIERS[1],
  Intermediate: RANK_TIERS[2],
  Advanced: RANK_TIERS[3],
  Expert: RANK_TIERS[4],
};

export function getRankConfig(rank: RankId | string): RankTierConfig {
  if (rank in RANK_CONFIG_MAP) {
    return RANK_CONFIG_MAP[rank as RankId];
  }
  return RANK_CONFIG_MAP.Beginner;
}

export function getNextRankConfig(rank: RankId | string): RankTierConfig | null {
  const current = getRankConfig(rank);
  const nextIdx = RANK_TIERS.findIndex((r) => r.id === current.id) + 1;
  if (nextIdx <= 0 || nextIdx >= RANK_TIERS.length) return null;
  return RANK_TIERS[nextIdx];
}

export interface RankReadinessSnapshot {
  currentRank: RankTierConfig;
  nextRank: RankTierConfig | null;
  /** Independent XP per Learning Map (never pooled across maps for Rank checks) */
  xpByMap: Record<LearningMapId, number>;
  /** Sum of all 3 Learning Maps' XP (used strictly for Leaderboard ranking) */
  totalExp: number;
  /** Minimum XP across the 3 Learning Maps — represents true bottleneck toward next Rank */
  rankProgressXp: number;
  /** Target XP per Learning Map required for the next Rank (or current max threshold if Expert) */
  targetExp: number;
  /** 0..100 completion percentage toward the next Rank */
  progressPercent: number;
  /** True ONLY when ALL THREE Learning Maps independently reach nextRank.minXpPerMap */
  canUpgradeRank: boolean;
  /** Per-map boolean readiness against nextRank.minXpPerMap */
  mapReady: Record<LearningMapId, boolean>;
}

/**
 * Pure Rank readiness calculator:
 * - Evaluates all 3 Learning Maps independently against the SINGLE next Rank tier.
 * - Never sums XP across maps to qualify for a Rank upgrade.
 * - Guarantees at most 1 Rank step per upgrade.
 */
export function computeRankReadiness(
  currentLevel: RankId | string,
  xpByMap: Record<LearningMapId, number>
): RankReadinessSnapshot {
  const currentRank = getRankConfig(currentLevel);
  const nextRank = getNextRankConfig(currentRank.id);

  const upXp = Math.max(0, Math.round(xpByMap["understanding-problems"] || 0));
  const apXp = Math.max(0, Math.round(xpByMap["analyzing-perspectives"] || 0));
  const spXp = Math.max(0, Math.round(xpByMap.speaking || 0));

  const normalizedXp: Record<LearningMapId, number> = {
    "understanding-problems": upXp,
    "analyzing-perspectives": apXp,
    speaking: spXp,
  };

  const totalExp = upXp + apXp + spXp;
  const bottleneckXp = Math.min(upXp, apXp, spXp);

  if (!nextRank) {
    return {
      currentRank,
      nextRank: null,
      xpByMap: normalizedXp,
      totalExp,
      rankProgressXp: bottleneckXp,
      targetExp: currentRank.minXpPerMap,
      progressPercent: 100,
      canUpgradeRank: false,
      mapReady: {
        "understanding-problems": true,
        "analyzing-perspectives": true,
        speaking: true,
      },
    };
  }

  const targetExp = nextRank.minXpPerMap;
  const mapReady: Record<LearningMapId, boolean> = {
    "understanding-problems": upXp >= targetExp,
    "analyzing-perspectives": apXp >= targetExp,
    speaking: spXp >= targetExp,
  };

  const canUpgradeRank =
    mapReady["understanding-problems"] &&
    mapReady["analyzing-perspectives"] &&
    mapReady.speaking;

  const progressPercent =
    targetExp > 0
      ? Math.min(100, Math.max(0, Math.round((bottleneckXp / targetExp) * 100)))
      : 100;

  return {
    currentRank,
    nextRank,
    xpByMap: normalizedXp,
    totalExp,
    rankProgressXp: Math.min(bottleneckXp, targetExp),
    targetExp,
    progressPercent,
    canUpgradeRank,
    mapReady,
  };
}

export interface LeaderboardEntry {
  position: number;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  rankId: RankId;
  rankLevel: number;
  totalExp: number;
  isCurrentUser: boolean;
}
