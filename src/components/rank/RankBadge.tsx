"use client";

import { getRankConfig, type RankId } from "@/lib/rank-config";

export type RankBadgeSize = "xs" | "sm" | "md" | "lg" | "hero";

interface RankBadgeProps {
  rank: RankId | string;
  size?: RankBadgeSize;
  locked?: boolean;
  className?: string;
}

const SIZE_MAP: Record<RankBadgeSize, string> = {
  xs: "w-7 h-7",
  sm: "w-11 h-11",
  md: "w-16 h-16",
  lg: "w-24 h-24",
  hero: "w-36 h-36 sm:w-44 sm:h-44",
};

/**
 * Centralized Official Rank Badge renderer.
 * Reads the official SVG medal path from `src/lib/rank-config.ts`.
 */
export function RankBadge({
  rank,
  size = "md",
  locked = false,
  className = "",
}: RankBadgeProps) {
  const config = getRankConfig(rank);

  return (
    <div
      aria-label={`Rank ${config.name} Level ${config.level}`}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${SIZE_MAP[size]} ${
        locked ? "grayscale opacity-45" : ""
      } ${className}`}
    >
      <img
        src={config.badgeAssetUrl}
        alt={`Badge ${config.name}`}
        draggable={false}
        className="w-full h-full object-contain"
      />
    </div>
  );
}
