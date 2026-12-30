"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function HeroSection() {
  return (
    <section
      id="home"
      className="relative min-h-[calc(100svh-3.5rem)] sm:min-h-[calc(100svh-4rem)] lg:min-h-[calc(100svh-5rem)] w-full bg-pure-white border-b border-border-gray overflow-hidden flex items-center"
    >
      {/* Main Content */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 pb-40 sm:pb-52 lg:pb-16 pt-6 sm:pt-10 lg:pt-12">
        <div className="max-w-2xl flex flex-col items-start gap-5 sm:gap-8 lg:gap-10">
          <h1 className="font-headline font-extrabold text-[36px] sm:text-5xl lg:text-[74px] text-deep-charcoal tracking-tight leading-[1.06]">
            Don&apos;t Just Scroll.{" "}
            <span className="text-primary-indigo block sm:inline">Think.</span>
          </h1>

          <Link
            href="/login"
            className="inline-flex items-center gap-2.5 lg:gap-3 px-6 py-3 lg:px-8 lg:py-4 rounded-[16px] lg:rounded-[20px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-sm sm:text-base lg:text-lg border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft transition-all group"
          >
            <span>Mulai</span>
            <ArrowRight className="w-4 h-4 lg:w-5 lg:h-5 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </div>

      {/* Bottom-Right Mascot Peek Element (flush on bottom divider & right edge) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 z-0 w-[210px] sm:w-[320px] md:w-[400px] lg:w-[500px] xl:w-[560px] max-w-[65vw] lg:max-w-[78vw] select-none"
      >
        <img
          src="/images/background-home.png"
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
