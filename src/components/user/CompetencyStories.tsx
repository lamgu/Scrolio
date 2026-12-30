"use client";

import { useState } from "react";
import Link from "next/link";
import { Shuffle } from "lucide-react";
import { COMPETENCIES } from "@/lib/competencies";
import type { LearningMapId } from "@/lib/progression";
import {
  isOfficialMascotSvg,
  resolveMascotAvatar,
  type MascotKey,
} from "@/components/shared/ScrolioMascot";
import { MascotIdle } from "@/components/shared/AnimatedMascot";
import { RandomCaseRouletteModal } from "./RandomCaseRouletteModal";
import { useLanguage } from "@/components/shared/LanguageProvider";

interface CompetencyStoriesProps {
  profileAvatar?: string;
  xpByMap?: Record<LearningMapId, number>;
  isOutOfEnergy?: boolean;
  activeChallengeContentId?: string | null;
  onOutOfEnergy?: () => void;
}

/**
 * Cute zoomed-in peek-a-boo framing:
 * Each official mascot SVG is magnified and anchored low inside an overflow-hidden stage
 * so ONLY the top of its head and big expressive eyes peek right above the title!
 */
function getStoryVisual(slug: string) {
  switch (slug) {
    case "understanding-problems":
      // Tilo (48x94, eyes at y=29..43) peeking from bottom edge below top title
      return {
        cardBg: "bg-warm-cream border-soft-yellow/80 hover:border-soft-yellow",
        mascotPositionClass: "top-[38px] sm:top-[44px]",
        imgClass: "h-[146px] sm:h-[168px] w-auto max-w-none",
      };
    case "analyzing-perspectives":
      // Bibi (73x47, eyes at y=15..29) peeking from bottom edge below top title
      return {
        cardBg:
          "bg-secondary-soft border-secondary-coral/35 hover:border-secondary-coral",
        mascotPositionClass: "top-[48px] sm:top-[54px]",
        imgClass: "w-[138px] sm:w-[158px] h-auto max-w-none",
      };
    default:
      // Jupi (52x61, eyes at y=22..36) peeking from bottom edge below top title
      return {
        cardBg:
          "bg-primary-soft border-primary-indigo/25 hover:border-primary-indigo",
        mascotPositionClass: "top-[40px] sm:top-[46px]",
        imgClass: "h-[120px] sm:h-[136px] w-auto max-w-none",
      };
  }
}

export function CompetencyStories({
  profileAvatar,
  isOutOfEnergy = false,
  activeChallengeContentId = null,
  onOutOfEnergy,
}: CompetencyStoriesProps) {
  const { t } = useLanguage();
  const [rouletteOpen, setRouletteOpen] = useState(false);

  const avatarSrc = resolveMascotAvatar(profileAvatar);
  const isSvg = isOfficialMascotSvg(avatarSrc);

  return (
    <>
      <section
        aria-label="Story Navigation"
        className="w-full flex flex-col gap-1.5"
      >
        <div className="flex sm:grid sm:grid-cols-4 gap-2 sm:gap-2.5 overflow-x-auto no-scrollbar pb-0.5 snap-x snap-mandatory">
          {/* First Card: Cari Kasus (opens Random Rolling Feed Roulette) */}
          <button
            type="button"
            onClick={() => setRouletteOpen(true)}
            className="group snap-start shrink-0 w-[90px] sm:w-auto h-[120px] sm:h-[136px] rounded-[16px] sm:rounded-[18px] border border-border-gray bg-pure-white shadow-card p-2 sm:p-2.5 flex flex-col items-center justify-center gap-2 sm:gap-2.5 hover:border-primary-indigo/45 transition-all active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-primary-indigo"
          >
            <div className="relative">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 border-primary-soft bg-pure-white flex items-center justify-center overflow-hidden p-1.5">
                <img
                  src={avatarSrc}
                  alt="Cari Kasus"
                  width={44}
                  height={44}
                  className={`w-full h-full group-hover:scale-105 transition-transform duration-200 ${
                    isSvg ? "object-contain" : "rounded-full object-cover"
                  }`}
                />
              </div>
              <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-primary-indigo text-pure-white border-2 border-pure-white flex items-center justify-center shadow-sm">
                <Shuffle className="w-2.5 h-2.5" strokeWidth={2.75} />
              </span>
            </div>

            <span className="font-headline font-bold text-[11px] text-deep-charcoal text-center leading-tight pt-0.5">
              {t.stories.findCase}
            </span>
          </button>

          {/* 3 Official Mascot Competency Cards (Zoomed Peek-a-Boo Head & Eyes, No XP Badge) */}
          {COMPETENCIES.map((comp, idx) => {
            const visual = getStoryVisual(comp.slug);
            const mascotKey: MascotKey =
              comp.slug === "understanding-problems"
                ? "tilo"
                : comp.slug === "analyzing-perspectives"
                ? "bibi"
                : "jupi";

            return (
              <Link
                key={comp.slug}
                href={`/learning-maps/${comp.slug}`}
                className={`group relative snap-start shrink-0 w-[90px] sm:w-auto h-[120px] sm:h-[136px] rounded-[16px] sm:rounded-[18px] border shadow-card overflow-hidden flex flex-col transition-all duration-200 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-primary-indigo ${visual.cardBg}`}
              >
                {/* Top Title — readable on mobile touchscreens; subtle at rest & reveals on hover on desktop */}
                <div className="relative z-10 w-full px-1.5 sm:px-2 pt-2 sm:pt-2.5 flex items-center justify-center">
                  <span className="font-headline font-extrabold text-[10px] sm:text-[10.5px] text-deep-charcoal text-center leading-tight line-clamp-2 w-full opacity-80 lg:opacity-30 lg:group-hover:opacity-100 lg:group-focus-visible:opacity-100 transition-opacity duration-200">
                    {comp.shortName}
                  </span>
                </div>

                {/* Zoomed Peek-a-Boo Mascot anchored low at bottom edge of card */}
                <div
                  className={`pointer-events-none absolute left-1/2 -translate-x-1/2 transition-transform duration-200 group-hover:-translate-y-1.5 ${visual.mascotPositionClass}`}
                >
                  <MascotIdle
                    name={mascotKey}
                    delayMs={idx * 240}
                    alt={`${comp.mascotName} — ${comp.name}`}
                    className={visual.imgClass}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <RandomCaseRouletteModal
        open={rouletteOpen}
        onClose={() => setRouletteOpen(false)}
        isOutOfEnergy={isOutOfEnergy}
        activeChallengeContentId={activeChallengeContentId}
        onOutOfEnergy={onOutOfEnergy}
      />
    </>
  );
}
