"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function HeroSection() {
  return (
    <section
      id="home"
      className="relative min-h-[calc(100svh-5rem)] w-full bg-pure-white border-b border-border-gray overflow-hidden flex items-center"
    >
      {/* Main Content */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pb-52 sm:pb-56 lg:pb-16 pt-8 sm:pt-12">
        <div className="max-w-2xl flex flex-col items-start gap-8 sm:gap-10">
          <h1 className="font-headline font-extrabold text-[44px] sm:text-6xl lg:text-[74px] text-deep-charcoal tracking-tight leading-[1.06]">
            Don&apos;t Just Scroll.{" "}
            <span className="text-primary-indigo block sm:inline">Think.</span>
          </h1>

          <Link
            href="/login"
            className="inline-flex items-center gap-3 px-8 py-4 rounded-[20px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-base sm:text-lg border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft transition-all group"
          >
            <span>Mulai</span>
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </div>

      {/* Bottom-Right Mascot Peek Element (flush on bottom divider & right edge) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 z-0 w-[260px] sm:w-[360px] md:w-[440px] lg:w-[500px] xl:w-[560px] max-w-[78vw] select-none"
      >
        <img
          src="/images/Background_Home.png"
          alt=""
          width={766}
          height={854}
          draggable={false}
          className="w-full h-auto block object-contain object-bottom"
        />
      </div>
    </section>
  );
}
