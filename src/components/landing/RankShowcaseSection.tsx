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
      className="py-12 sm:py-20 lg:py-28 bg-warm-cream/45"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 flex flex-col gap-7 sm:gap-10 lg:gap-14">
        <div className="max-w-xl mx-auto text-center flex flex-col gap-2 lg:gap-3">
          <h2 className="font-headline font-extrabold text-2xl sm:text-4xl lg:text-5xl text-deep-charcoal tracking-tight">
            Naikkan Rank Kamu
          </h2>
          <p className="text-xs sm:text-sm lg:text-base text-muted-ink">
            Penuhi target EXP di ketiga kompetensi untuk membuka 5 tingkatan
            Rank resmi Scrolio.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 lg:gap-5">
          {RANK_TIERS.map((tier) => (
            <div
              key={tier.id}
              className="rounded-[20px] lg:rounded-[26px] border border-border-gray bg-pure-white p-4 sm:p-5 lg:p-6 flex flex-col items-center justify-center gap-2.5 lg:gap-3.5 text-center shadow-xs transition-transform duration-300 hover:-translate-y-1 last:col-span-2 sm:last:col-span-1"
            >
              <RankBadge
                rank={tier.id}
                size="lg"
                className="!w-14 !h-14 sm:!w-20 sm:!h-20 lg:!w-24 lg:!h-24"
              />
              <div className="flex flex-col items-center gap-1">
                <span className="font-headline font-extrabold text-sm lg:text-base text-deep-charcoal">
                  {tier.name}
                </span>
                <span
                  className={`px-2 py-0.5 lg:px-2.5 rounded-full font-mono text-[10px] lg:text-[11px] font-bold ${tier.theme.pillBg} ${tier.theme.pillText}`}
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
