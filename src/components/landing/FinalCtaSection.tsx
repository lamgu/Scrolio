import Link from "next/link";
import { ArrowRight } from "lucide-react";

/**
 * Clean closing CTA section right above the footer:
 * - Left: Crisp square `Background_Newyear.svg` illustration.
 * - Right: Bold short headline + primary "Mulai" CTA button.
 */
export function FinalCtaSection() {
  return (
    <section
      aria-label="Mulai Bersama Scrolio"
      className="py-12 sm:py-20 lg:py-28 bg-pure-white border-t border-border-gray"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-14 items-center">
        {/* LEFT: Background_Newyear.svg */}
        <div className="lg:col-span-6 flex items-center justify-center lg:justify-start">
          <div className="w-full max-w-[220px] sm:max-w-[320px] lg:max-w-[420px] aspect-square rounded-[24px] lg:rounded-[32px] overflow-hidden shadow-card">
            <img
              src="/images/background-newyear.svg"
              alt="Have you ever heard New Year New Me — Scrolio"
              width={393}
              height={393}
              draggable={false}
              className="w-full h-full object-cover select-none"
            />
          </div>
        </div>

        {/* RIGHT: Clean Headline + Mulai CTA */}
        <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left gap-4 sm:gap-6 lg:gap-7">
          <h2 className="font-headline font-extrabold text-2xl sm:text-4xl lg:text-5xl text-deep-charcoal tracking-tight leading-[1.08]">
            Siap Mulai{" "}
            <span className="text-primary-indigo">Bersama Scrolio?</span>
          </h2>

          <Link
            href="/login"
            className="inline-flex items-center gap-2.5 lg:gap-3 px-6 py-3 lg:px-9 lg:py-4 rounded-[16px] lg:rounded-[20px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-sm sm:text-base lg:text-lg border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft transition-all group"
          >
            <span>Mulai</span>
            <ArrowRight className="w-4 h-4 lg:w-5 lg:h-5 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </div>
    </section>
  );
}
