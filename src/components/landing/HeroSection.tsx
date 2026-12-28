import Link from "next/link";
import { ArrowRight, CheckCircle2, Compass, Flame, Mic, Sparkles } from "lucide-react";

export function HeroSection() {
  return (
    <section
      id="home"
      className="relative overflow-hidden bg-pure-white pt-10 pb-16 sm:pt-14 sm:pb-20 lg:pt-16 lg:pb-24"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
        {/* Copy Column */}
        <div className="lg:col-span-6 flex flex-col items-start gap-6">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-soft border border-primary-indigo/20 text-primary-indigo font-headline font-bold text-xs">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Don&apos;t Just Scroll. Think.</span>
          </span>

          <h1 className="font-headline font-extrabold text-3xl sm:text-5xl lg:text-[52px] text-deep-charcoal tracking-tight leading-[1.12]">
            Think Sharper.{" "}
            <span className="text-primary-indigo">Speak Better.</span> Grow
            Further.
          </h1>

          <p className="text-base sm:text-lg text-muted-ink leading-relaxed max-w-xl">
            Bangun kemampuan berpikir kritis dan komunikasi melalui pengalaman
            belajar yang interaktif, terarah, dan berkelanjutan bersama Scrolio.
          </p>

          <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            <Link
              href="/register"
              className="px-6 py-3.5 rounded-[16px] bg-primary-indigo hover:bg-primary-indigo-dark active:translate-y-[1px] text-pure-white font-headline font-extrabold text-sm border-b-4 border-primary-indigo-dark inline-flex items-center justify-center gap-2 shadow-soft transition-all"
            >
              <span>Mulai Belajar</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <a
              href="#about"
              className="px-6 py-3.5 rounded-[16px] border border-border-gray bg-pure-white hover:bg-warm-cream text-deep-charcoal font-headline font-bold text-sm inline-flex items-center justify-center transition-colors"
            >
              Pelajari Lebih Lanjut
            </a>
          </div>
        </div>

        {/* Visual Mockup Column (Reflects real Scrolio 3-Stage Learning & Discover UI) */}
        <div className="lg:col-span-6">
          <div className="rounded-[24px] border border-border-gray bg-warm-cream/65 p-4 sm:p-6 shadow-card flex flex-col gap-4">
            {/* Mock Top Status Strip */}
            <div className="flex items-center justify-between gap-2 rounded-[16px] bg-pure-white border border-border-gray px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-full bg-primary-soft flex items-center justify-center p-1 shrink-0">
                  <img
                    src="/images/Jupi.svg"
                    alt="Maskot Jupi"
                    className="w-full h-full object-contain"
                  />
                </span>
                <div className="min-w-0">
                  <p className="font-headline font-extrabold text-xs text-deep-charcoal truncate">
                    Discover Feed &amp; Challenge
                  </p>
                  <p className="text-[11px] text-muted-ink truncate">
                    3 Tahap Latihan Terstruktur
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-tertiary-soft text-mint-dark font-mono text-[11px] font-bold shrink-0">
                <Flame className="w-3 h-3 text-secondary-coral" />
                Daily Streak
              </span>
            </div>

            {/* 3 Real Competency Mascot Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-[18px] border border-soft-yellow/80 bg-pure-white p-3.5 flex sm:flex-col items-center sm:items-start gap-3">
                <div className="w-11 h-11 rounded-[12px] bg-warm-cream flex items-center justify-center p-2 shrink-0">
                  <img
                    src="/images/Tilo.svg"
                    alt="Tilo — Understanding Problems"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold text-muted-ink">
                    Stage 1
                  </span>
                  <p className="font-headline font-extrabold text-xs text-deep-charcoal">
                    Understanding Problems
                  </p>
                </div>
              </div>

              <div className="rounded-[18px] border border-secondary-coral/35 bg-pure-white p-3.5 flex sm:flex-col items-center sm:items-start gap-3">
                <div className="w-11 h-11 rounded-[12px] bg-secondary-soft flex items-center justify-center p-2 shrink-0">
                  <img
                    src="/images/Bibi.svg"
                    alt="Bibi — Analyzing Perspectives"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold text-secondary-coral-dark">
                    Stage 2
                  </span>
                  <p className="font-headline font-extrabold text-xs text-deep-charcoal">
                    Analyzing Perspectives
                  </p>
                </div>
              </div>

              <div className="rounded-[18px] border border-primary-indigo/25 bg-pure-white p-3.5 flex sm:flex-col items-center sm:items-start gap-3">
                <div className="w-11 h-11 rounded-[12px] bg-primary-soft flex items-center justify-center p-2 shrink-0">
                  <img
                    src="/images/Jupi.svg"
                    alt="Jupi — Speaking"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold text-primary-indigo">
                    Stage 3
                  </span>
                  <p className="font-headline font-extrabold text-xs text-deep-charcoal">
                    Public Speaking
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Preview Bar */}
            <div className="rounded-[16px] bg-pure-white border border-border-gray p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-deep-charcoal">
                <Compass className="w-4 h-4 text-primary-indigo" />
                Konten Kurasi Nyata
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-deep-charcoal">
                <Mic className="w-4 h-4 text-secondary-coral-dark" />
                Rekaman Suara
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-mint-dark">
                <CheckCircle2 className="w-4 h-4" />
                Evaluasi &amp; XP
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
