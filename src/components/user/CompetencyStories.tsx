"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lightbulb, Loader2, Mic, Scale, Shuffle } from "lucide-react";
import { COMPETENCIES } from "@/lib/competencies";

interface CompetencyStoriesProps {
  profileAvatar?: string;
}

function getCompetencyBadge(slug: string) {
  switch (slug) {
    case "understanding-problems":
      return {
        icon: Lightbulb,
        bg: "bg-primary-indigo text-pure-white",
        ring: "border-primary-indigo/25",
      };
    case "analyzing-perspectives":
      return {
        icon: Scale,
        bg: "bg-secondary-coral text-deep-charcoal",
        ring: "border-secondary-coral/35",
      };
    default:
      return {
        icon: Mic,
        bg: "bg-mint-accent text-deep-charcoal",
        ring: "border-mint-accent/80",
      };
  }
}

export function CompetencyStories({
  profileAvatar = "/images/scrolio-mascot.png",
}: CompetencyStoriesProps) {
  const router = useRouter();
  const [findingCase, setFindingCase] = useState(false);
  const [emptyNotice, setEmptyNotice] = useState(false);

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
        {/* First Card: Find Random Case Study (circular Scrolio icon + action) */}
        <button
          type="button"
          onClick={handleFindRandomCase}
          disabled={findingCase}
          className="group snap-start shrink-0 w-[98px] sm:w-auto h-[132px] sm:h-[136px] rounded-[18px] border border-border-gray bg-pure-white shadow-card p-2.5 flex flex-col items-center justify-center gap-2.5 hover:border-primary-indigo/45 transition-all active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-primary-indigo disabled:opacity-75"
        >
          <div className="relative">
            <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-primary-soft bg-warm-cream p-0.5">
              <img
                src={profileAvatar}
                alt="Cari Kasus"
                width={48}
                height={48}
                className="w-full h-full rounded-full object-cover group-hover:scale-105 transition-transform duration-200"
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

        {/* 3 Compact Rounded-Rectangle Competency Navigation Cards */}
        {COMPETENCIES.map((comp) => {
          const badge = getCompetencyBadge(comp.slug);
          const BadgeIcon = badge.icon;

          return (
            <Link
              key={comp.slug}
              href={`/learning-maps/${comp.slug}`}
              className={`group relative snap-start shrink-0 w-[98px] sm:w-auto h-[132px] sm:h-[136px] rounded-[18px] overflow-hidden border ${badge.ring} shadow-card bg-pure-white transition-transform duration-150 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-primary-indigo`}
            >
              <img
                src={comp.mascotSrc}
                alt={comp.name}
                width={180}
                height={220}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />

              <span
                className={`absolute top-2 left-2 w-7 h-7 rounded-full border-2 border-pure-white shadow-sm flex items-center justify-center ${badge.bg}`}
              >
                <BadgeIcon className="w-3.5 h-3.5" strokeWidth={2.3} />
              </span>

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-deep-charcoal/85 via-deep-charcoal/45 to-transparent pt-6 pb-2 px-2">
                <span className="font-headline font-extrabold text-[10.5px] text-pure-white leading-tight line-clamp-2 block">
                  {comp.shortName}
                </span>
              </div>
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
