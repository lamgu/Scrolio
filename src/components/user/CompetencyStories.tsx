"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Shuffle } from "lucide-react";
import { COMPETENCIES } from "@/lib/competencies";
import type { LearningMapId } from "@/lib/progression";
import {
  isOfficialMascotSvg,
  resolveMascotAvatar,
  type MascotKey,
} from "@/components/shared/ScrolioMascot";
import { MascotIdle } from "@/components/shared/AnimatedMascot";

interface CompetencyStoriesProps {
  profileAvatar?: string;
  xpByMap?: Record<LearningMapId, number>;
}

function getStoryVisual(slug: string) {
  switch (slug) {
    case "understanding-problems":
      // Tilo — Yellow (#F5D66E) on Warm Cream (#FFF8EF) for crisp contrast
      return {
        cardBg: "bg-warm-cream border-soft-yellow/80 hover:border-soft-yellow",
        imgClass: "h-[68px] w-auto",
      };
    case "analyzing-perspectives":
      // Bibi — Coral (#FF826E) on Soft Peach (#FFEDEA)
      return {
        cardBg: "bg-secondary-soft border-secondary-coral/35 hover:border-secondary-coral",
        imgClass: "w-[62px] h-auto",
      };
    default:
      // Jupi — Purple (#6258D9) on Soft Lavender (#F3EEFF)
      return {
        cardBg: "bg-primary-soft border-primary-indigo/25 hover:border-primary-indigo",
        imgClass: "h-[56px] w-auto",
      };
  }
}

export function CompetencyStories({
  profileAvatar,
  xpByMap,
}: CompetencyStoriesProps) {
  const router = useRouter();
  const [findingCase, setFindingCase] = useState(false);
  const [emptyNotice, setEmptyNotice] = useState(false);

  const avatarSrc = resolveMascotAvatar(profileAvatar);
  const isSvg = isOfficialMascotSvg(avatarSrc);

  async function handleFindRandomCase() {
    if (findingCase) return;
    setFindingCase(true);
    setEmptyNotice(false);

    try {
      const res = await fetch("/api/contents/random", { cache: "no-store" });
      if (!res.ok) {
        setEmptyNotice(true);
        window.setTimeout(() => setEmptyNotice(false), 2400);
        return;
      }
      const data = await res.json();
      if (data?.id) {
        router.push(`/challenge/${data.id}`);
      }
    } catch {
      setEmptyNotice(true);
      window.setTimeout(() => setEmptyNotice(false), 2400);
    } finally {
      setFindingCase(false);
    }
  }

  return (
    <section aria-label="Story Navigation" className="w-full flex flex-col gap-1.5">
      <div className="flex sm:grid sm:grid-cols-4 gap-2.5 overflow-x-auto no-scrollbar pb-0.5 snap-x snap-mandatory">
        {/* First Card: Find Random Case Study */}
        <button
          type="button"
          onClick={handleFindRandomCase}
          disabled={findingCase}
          className="group snap-start shrink-0 w-[98px] sm:w-auto h-[132px] sm:h-[136px] rounded-[18px] border border-border-gray bg-pure-white shadow-card p-2.5 flex flex-col items-center justify-center gap-2.5 hover:border-primary-indigo/45 transition-all active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-primary-indigo disabled:opacity-75"
        >
          <div className="relative">
            <div className="w-12 h-12 rounded-full border-2 border-primary-soft bg-pure-white flex items-center justify-center overflow-hidden p-1.5">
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
              {findingCase ? (
                <Loader2 className="w-2.5 h-2.5 animate-spin" />
              ) : (
                <Shuffle className="w-2.5 h-2.5" strokeWidth={2.75} />
              )}
            </span>
          </div>

          <span className="font-headline font-bold text-[11px] text-deep-charcoal text-center leading-tight pt-0.5">
            {findingCase ? "Mencari..." : "Cari Kasus"}
          </span>
        </button>

        {/* 3 Official Mascot Competency Cards (Tilo, Bibi, Jupi on harmonious pastel tints) */}
        {COMPETENCIES.map((comp, idx) => {
          const visual = getStoryVisual(comp.slug);
          const liveXp = xpByMap?.[comp.slug as LearningMapId];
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
              className={`group relative snap-start shrink-0 w-[98px] sm:w-auto h-[132px] sm:h-[136px] rounded-[18px] border shadow-card p-2.5 flex flex-col items-center justify-between transition-all duration-150 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-primary-indigo ${visual.cardBg}`}
            >
              {typeof liveXp === "number" && (
                <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-pure-white/90 border border-border-gray/70 font-mono text-[9.5px] font-bold text-deep-charcoal tabular-nums">
                  {liveXp} XP
                </span>
              )}

              <div className="flex-1 w-full flex items-center justify-center pt-1">
                <MascotIdle
                  name={mascotKey}
                  delayMs={idx * 240}
                  alt={`${comp.mascotName} — ${comp.name}`}
                  className={`group-hover:scale-105 transition-transform duration-200 ${visual.imgClass}`}
                />
              </div>

              <span className="font-headline font-extrabold text-[10.5px] text-deep-charcoal text-center leading-tight line-clamp-2 w-full">
                {comp.shortName}
              </span>
            </Link>
          );
        })}
      </div>

      {emptyNotice && (
        <p className="text-[11px] font-medium text-secondary-coral-dark text-center">
          Belum ada studi kasus yang dipublikasikan.
        </p>
      )}
    </section>
  );
}
