"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ScrolioLogo } from "@/components/shared/ScrolioLogo";

export function LandingNavbar() {
  return (
    <header className="sticky top-0 z-40 bg-pure-white/90 backdrop-blur-md">
      <nav
        aria-label="Navigasi Utama"
        className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 h-14 sm:h-16 lg:h-20 flex items-center justify-between gap-4"
      >
        <Link
          href="/"
          aria-label="Scrolio Home"
          className="inline-flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/40 rounded-[12px]"
        >
          <ScrolioLogo className="h-6 sm:h-8 lg:h-9 w-auto" />
        </Link>

        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 lg:gap-2 px-4 py-2 lg:px-5 lg:py-2.5 rounded-full bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-xs sm:text-sm border-b-2 border-primary-indigo-dark active:translate-y-0.5 transition-all shrink-0"
        >
          <span>Mulai</span>
          <ArrowRight className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
        </Link>
      </nav>
    </header>
  );
}
