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

function PlaceholderRankSvg({
  variant,
}: {
  variant: "beginner" | "developing" | "intermediate" | "advanced" | "expert";
}) {
  switch (variant) {
    case "beginner":
      // Level 1: Mint & Indigo Starter Shield with 1 crisp star
      return (
        <svg viewBox="0 0 120 120" fill="none" className="w-full h-full">
          <path
            d="M60 10L100 24V58C100 84 82.5 103 60 111C37.5 103 20 84 20 58V24L60 10Z"
            fill="#AEE5CE"
            stroke="#29283D"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path
            d="M60 20L90 30.5V57C90 77.5 76.5 92.5 60 99.5C43.5 92.5 30 77.5 30 57V30.5L60 20Z"
            fill="#FFF8EF"
          />
          <path
            d="M60 40L65.4 52.2L78.6 53.6L68.7 62.4L71.5 75.4L60 68.7L48.5 75.4L51.3 62.4L41.4 53.6L54.6 52.2L60 40Z"
            fill="#6258D9"
            stroke="#29283D"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "developing":
      // Level 2: Soft Yellow & Charcoal Chevron Crest with dual chevrons
      return (
        <svg viewBox="0 0 120 120" fill="none" className="w-full h-full">
          <path
            d="M60 8L103 25V58C103 85 84 104 60 112C36 104 17 85 17 58V25L60 8Z"
            fill="#F5D66E"
            stroke="#29283D"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path
            d="M60 19L92 31.5V57C92 78.5 77.5 93.5 60 100.5C42.5 93.5 28 78.5 28 57V31.5L60 19Z"
            fill="#29283D"
          />
          <path
            d="M42 54L60 40L78 54"
            stroke="#F5D66E"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M42 73L60 59L78 73"
            stroke="#AEE5CE"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "intermediate":
      // Level 3: Primary Indigo Hexagonal Gem Crest with Mint core
      return (
        <svg viewBox="0 0 120 120" fill="none" className="w-full h-full">
          <path
            d="M60 7L105 31V77L60 113L15 77V31L60 7Z"
            fill="#6258D9"
            stroke="#29283D"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path
            d="M60 19L94 37.5V71.5L60 99L26 71.5V37.5L60 19Z"
            fill="#FFF8EF"
          />
          <path
            d="M60 32L81 56L60 84L39 56L60 32Z"
            fill="#6258D9"
            stroke="#29283D"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M60 44L70 56L60 70L50 56L60 44Z"
            fill="#AEE5CE"
          />
        </svg>
      );

    case "advanced":
      // Level 4: Coral & Charcoal Winged Star Emblem
      return (
        <svg viewBox="0 0 120 120" fill="none" className="w-full h-full">
          <path
            d="M14 40L32 34L36 68L18 62L14 40Z"
            fill="#F5D66E"
            stroke="#29283D"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            d="M106 40L88 34L84 68L102 62L106 40Z"
            fill="#F5D66E"
            stroke="#29283D"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            d="M60 10L98 28V62C98 86 81 103 60 111C39 103 22 86 22 62V28L60 10Z"
            fill="#FF826E"
            stroke="#29283D"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path
            d="M60 22L86 34.5V60C86 78 74 91 60 97.5C46 91 34 78 34 60V34.5L60 22Z"
            fill="#29283D"
          />
          <path
            d="M60 36L66.2 50L81.4 51.6L70 61.8L73.2 76.6L60 69L46.8 76.6L50 61.8L38.6 51.6L53.8 50L60 36Z"
            fill="#F5D66E"
            stroke="#FFF8EF"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "expert":
      // Level 5: Royal Deep Charcoal, Gold & Indigo Crowned Emblem
      return (
        <svg viewBox="0 0 120 120" fill="none" className="w-full h-full">
          <path
            d="M36 28L45 13L60 22L75 13L84 28H36Z"
            fill="#F5D66E"
            stroke="#29283D"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            d="M60 24L102 36V66C102 90 84 106 60 113C36 106 18 90 18 66V36L60 24Z"
            fill="#29283D"
            stroke="#F5D66E"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path
            d="M60 35L90 43.5V65C90 82.5 77 95 60 101C43 95 30 82.5 30 65V43.5L60 35Z"
            fill="#6258D9"
          />
          <path
            d="M60 45L66.8 59.5L82.5 61.2L70.8 71.8L74 87L60 79.2L46 87L49.2 71.8L37.5 61.2L53.2 59.5L60 45Z"
            fill="#F5D66E"
            stroke="#29283D"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="60" cy="67" r="4.5" fill="#AEE5CE" />
        </svg>
      );
  }
}

/**
 * Centralized Rank Badge renderer.
 * Automatically renders official badge asset when `badgeAssetUrl` is configured
 * in `src/lib/rank-config.ts`, or falls back to Scrolio's bespoke vector emblem.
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
      {config.badgeAssetUrl ? (
        <img
          src={config.badgeAssetUrl}
          alt={`Badge ${config.name}`}
          draggable={false}
          className="w-full h-full object-contain"
        />
      ) : (
        <PlaceholderRankSvg variant={config.placeholderVariant} />
      )}
    </div>
  );
}
