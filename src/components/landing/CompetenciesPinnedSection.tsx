"use client";

import { useEffect, useRef, useState } from "react";
import { Mascot } from "@/components/shared/AnimatedMascot";
import type { MascotKey } from "@/components/shared/ScrolioMascot";

interface CompetencySlide {
  step: string;
  title: string;
  description: string;
  keyword: string;
  mascotKey: MascotKey;
  mascotName: string;
  accentText: string;
  pillBg: string;
  sectionBgHex: string;
  dotColor: string;
  mascotSizeClass: string;
}

const COMPETENCY_SLIDES: CompetencySlide[] = [
  {
    step: "01",
    title: "Understanding Problems",
    description:
      "Melatihmu menangkap inti persoalan, mengenali penyebab utama, dan memahami dampak dari sebuah isu.",
    keyword: "Understand",
    mascotKey: "tilo",
    mascotName: "Tilo",
    accentText: "text-[#9A7400]",
    pillBg: "bg-soft-yellow/60 text-deep-charcoal",
    sectionBgHex: "#FFF6DB",
    dotColor: "#E0B422",
    mascotSizeClass: "h-36 sm:h-52 lg:h-80 w-auto",
  },
  {
    step: "02",
    title: "Analyzing Perspectives",
    description:
      "Melatihmu menimbang berbagai sudut pandang, mengevaluasi argumen, dan menyusun pendapat sendiri.",
    keyword: "Analyze",
    mascotKey: "bibi",
    mascotName: "Bibi",
    accentText: "text-secondary-coral-dark",
    pillBg: "bg-secondary-coral/25 text-secondary-coral-dark",
    sectionBgHex: "#FFEAE6",
    dotColor: "#FF826E",
    mascotSizeClass: "w-36 sm:w-52 lg:w-80 h-auto",
  },
  {
    step: "03",
    title: "Speaking",
    description:
      "Melatihmu menyampaikan hasil pemikiran secara lisan dengan runtut, jelas, dan percaya diri.",
    keyword: "Express",
    mascotKey: "jupi",
    mascotName: "Jupi",
    accentText: "text-primary-indigo",
    pillBg: "bg-primary-indigo/15 text-primary-indigo",
    sectionBgHex: "#ECEAFF",
    dotColor: "#6258D9",
    mascotSizeClass: "h-32 sm:h-48 lg:h-72 w-auto",
  },
];

/**
 * Full-bleed color-shifting Scroll-Pinned 3-Competency showcase:
 * The entire section background smoothly transitions to match the active mascot's color
 * (Tilo warm yellow -> Bibi soft coral -> Jupi soft indigo) as the user scrolls.
 */
export function CompetenciesPinnedSection() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    let rafId = 0;

    function updateScroll() {
      rafId = 0;
      const el = trackRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const traveled = Math.min(Math.max(-rect.top, 0), scrollable);
      const progress = traveled / scrollable;

      setScrollProgress(progress);

      const nextIndex = progress < 0.34 ? 0 : progress < 0.68 ? 1 : 2;
      setActiveIndex(nextIndex);
    }

    function onScroll() {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateScroll);
    }

    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  function jumpToSlide(idx: number) {
    const el = trackRef.current;
    if (!el) return;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetFraction = idx === 0 ? 0.05 : idx === 1 ? 0.5 : 0.92;
    const top =
      window.scrollY +
      el.getBoundingClientRect().top +
      scrollable * targetFraction;
    window.scrollTo({ top, behavior: "smooth" });
  }

  const activeSlide = COMPETENCY_SLIDES[activeIndex];

  return (
    <section
      ref={trackRef}
      aria-label="Kompetensi Scrolio"
      style={{ backgroundColor: activeSlide.sectionBgHex }}
      className="relative h-[230vh] sm:h-[260vh] lg:h-[300vh] border-b border-border-gray/70 transition-colors duration-700 ease-out"
    >
      {/* Pinned Full-Viewport Stage */}
      <div className="sticky top-0 h-[100svh] w-full flex items-center justify-center overflow-hidden">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-12 items-center">
          {/* LEFT: Step Indicators + Display Title + Short Training Explanation */}
          <div className="lg:col-span-6 flex flex-col items-start gap-3.5 sm:gap-5 lg:gap-6 order-2 lg:order-1">
            {/* Step switcher pills */}
            <div className="flex items-center gap-1.5 lg:gap-2">
              {COMPETENCY_SLIDES.map((slide, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={slide.step}
                    type="button"
                    onClick={() => jumpToSlide(idx)}
                    aria-current={isActive ? "step" : undefined}
                    className={`px-3 py-1 lg:px-3.5 lg:py-1.5 rounded-full font-mono text-[11px] lg:text-xs font-extrabold transition-all duration-300 ${
                      isActive
                        ? `${slide.pillBg} scale-105`
                        : "bg-pure-white/75 text-muted-ink hover:bg-pure-white hover:text-deep-charcoal"
                    }`}
                  >
                    {slide.step}
                  </button>
                );
              })}
            </div>

            {/* Animated Title & Short Description Stack */}
            <div className="relative w-full min-h-[136px] sm:min-h-[168px] lg:min-h-[205px] flex items-center">
              {COMPETENCY_SLIDES.map((slide, idx) => {
                const isActive = idx === activeIndex;
                const isPast = idx < activeIndex;
                return (
                  <div
                    key={slide.step}
                    aria-hidden={!isActive}
                    className={`absolute inset-0 flex flex-col justify-center gap-2 sm:gap-3 lg:gap-3.5 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isActive
                        ? "opacity-100 translate-y-0 pointer-events-auto"
                        : isPast
                        ? "opacity-0 -translate-y-7 pointer-events-none"
                        : "opacity-0 translate-y-7 pointer-events-none"
                    }`}
                  >
                    <span
                      className={`font-headline font-extrabold text-xs sm:text-sm lg:text-base ${slide.accentText}`}
                    >
                      {slide.mascotName} · {slide.keyword}
                    </span>
                    <h2 className="font-headline font-extrabold text-2xl sm:text-4xl lg:text-[52px] text-deep-charcoal tracking-tight leading-[1.08]">
                      {slide.title}
                    </h2>
                    <p className="text-xs sm:text-base lg:text-lg text-deep-charcoal/75 leading-relaxed max-w-lg">
                      {slide.description}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Minimal Scroll Progress Track */}
            <div className="w-36 lg:w-48 h-1.5 rounded-full bg-pure-white/80 overflow-hidden">
              <div
                className="h-full rounded-full transition-[background-color] duration-500"
                style={{
                  width: `${Math.max(8, Math.round(scrollProgress * 100))}%`,
                  backgroundColor: activeSlide.dotColor,
                }}
              />
            </div>
          </div>

          {/* RIGHT: Large Free-Floating Mascot directly on the color-shifting canvas */}
          <div className="lg:col-span-6 flex items-center justify-center order-1 lg:order-2">
            <div className="relative w-full max-w-[185px] sm:max-w-[270px] lg:max-w-[400px] aspect-square flex items-center justify-center">
              {/* Soft white halo behind mascot so its shape always pops cleanly */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-4 lg:inset-6 rounded-full bg-pure-white/65 blur-2xl"
              />

              {COMPETENCY_SLIDES.map((slide, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <div
                    key={slide.step}
                    aria-hidden={!isActive}
                    className={`absolute inset-0 flex items-center justify-center p-3 sm:p-4 lg:p-6 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isActive
                        ? "opacity-100 scale-100 translate-y-0"
                        : "opacity-0 scale-90 translate-y-6 pointer-events-none"
                    }`}
                  >
                    <Mascot
                      name={slide.mascotKey}
                      motion="idle"
                      alt={slide.mascotName}
                      className={`${slide.mascotSizeClass} drop-shadow-sm`}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
