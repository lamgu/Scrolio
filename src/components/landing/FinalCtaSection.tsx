import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function FinalCtaSection() {
  return (
    <section className="py-16 sm:py-20 bg-pure-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-[28px] bg-primary-indigo text-pure-white p-8 sm:p-12 border-b-4 border-secondary-coral shadow-soft flex flex-col items-center text-center gap-5">
          <div className="w-14 h-14 rounded-full bg-pure-white border-2 border-mint-accent p-2 flex items-center justify-center">
            <img
              src="/images/Jupi.svg"
              alt="Scrolio Mascot"
              className="w-full h-full object-contain"
            />
          </div>

          <h2 className="font-headline font-extrabold text-2xl sm:text-4xl tracking-tight max-w-xl">
            Your Ideas Deserve to Be Heard.
          </h2>

          <p className="text-sm sm:text-base text-pure-white/85 leading-relaxed max-w-xl">
            Mulai perjalananmu untuk berpikir lebih kritis, menyampaikan ide
            dengan percaya diri, dan terus berkembang bersama Scrolio.
          </p>

          <Link
            href="/register"
            className="mt-1 px-7 py-3.5 rounded-[16px] bg-pure-white hover:bg-warm-cream text-primary-indigo font-headline font-extrabold text-sm inline-flex items-center gap-2 transition-colors shadow-sm"
          >
            <span>Get Started</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
