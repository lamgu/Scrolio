import { RANK_TIERS } from "@/lib/rank-config";
import { RankBadge } from "@/components/rank/RankBadge";

/**
 * Dedicated Rank Progression showcase section (separate from Gamification icons)
 * displaying all 5 official Scrolio Rank medals with a brief explanation.
 */
export function RankShowcaseSection() {
  return (
    <section
      aria-label="Rank System"
      className="py-24 sm:py-28 bg-warm-cream/45"
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 lg:px-12 flex flex-col gap-12 sm:gap-14">
        <div className="max-w-xl mx-auto text-center flex flex-col gap-3">
          <h2 className="font-headline font-extrabold text-3xl sm:text-5xl text-deep-charcoal tracking-tight">
            Naikkan Rank Kamu
          </h2>
          <p className="text-sm sm:text-base text-muted-ink">
            Penuhi target EXP di ketiga kompetensi untuk membuka 5 tingkatan
            Rank resmi Scrolio.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
          {RANK_TIERS.map((tier) => (
            <div
              key={tier.id}
              className="rounded-[26px] border border-border-gray bg-pure-white p-6 flex flex-col items-center justify-center gap-3.5 text-center shadow-xs transition-transform duration-300 hover:-translate-y-1"
            >
              <RankBadge rank={tier.id} size="lg" />
              <div className="flex flex-col items-center gap-1">
                <span className="font-headline font-extrabold text-base text-deep-charcoal">
                  {tier.name}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold ${tier.theme.pillBg} ${tier.theme.pillText}`}
                >
                  Level {tier.level}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
