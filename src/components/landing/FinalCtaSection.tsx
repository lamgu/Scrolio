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
      className="py-24 sm:py-28 bg-pure-white border-t border-border-gray"
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* LEFT: Background_Newyear.svg */}
        <div className="lg:col-span-6 flex items-center justify-center lg:justify-start">
          <div className="w-full max-w-[380px] sm:max-w-[420px] aspect-square rounded-[32px] overflow-hidden shadow-card">
            <img
              src="/images/Background_Newyear.svg"
              alt="Have you ever heard New Year New Me — Scrolio"
              width={393}
              height={393}
              draggable={false}
              className="w-full h-full object-cover select-none"
            />
          </div>
        </div>

        {/* RIGHT: Clean Headline + Mulai CTA */}
        <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left gap-7">
          <h2 className="font-headline font-extrabold text-3xl sm:text-5xl text-deep-charcoal tracking-tight leading-[1.08]">
            Siap Mulai{" "}
            <span className="text-primary-indigo">Bersama Scrolio?</span>
          </h2>

          <Link
            href="/login"
            className="inline-flex items-center gap-3 px-9 py-4 rounded-[20px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-extrabold text-base sm:text-lg border-b-4 border-primary-indigo-dark active:translate-y-0.5 shadow-soft transition-all group"
          >
            <span>Mulai</span>
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </div>
    </section>
  );
}
