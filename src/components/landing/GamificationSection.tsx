import { StreakIcon } from "@/components/shared/StreakIcon";
import { QuestIcon } from "@/components/shared/QuestIcon";
import { EnergyIcon } from "@/components/shared/EnergyIcon";
import { XpIcon } from "@/components/shared/XpIcon";

/**
 * Dedicated Gamification showcase section (separated from Rank System)
 * with official SVG icons and concise single-sentence explanations.
 */
export function GamificationSection() {
  return (
    <section
      aria-label="Gamification"
      className="py-12 sm:py-20 lg:py-28 bg-pure-white border-b border-border-gray"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 flex flex-col gap-7 sm:gap-10 lg:gap-14">
        <div className="max-w-xl mx-auto text-center flex flex-col gap-2 lg:gap-3">
          <h2 className="font-headline font-extrabold text-2xl sm:text-4xl lg:text-5xl text-deep-charcoal tracking-tight">
            Play. Stay Consistent.
          </h2>
          <p className="text-xs sm:text-sm lg:text-base text-muted-ink">
            Sistem gamifikasi ringan yang menjaga ritme belajarmu setiap hari.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
          <div className="rounded-[20px] lg:rounded-[28px] border border-secondary-coral/30 bg-warm-cream p-4 sm:p-5 lg:p-7 flex flex-col items-center justify-start gap-2.5 sm:gap-3.5 lg:gap-4 text-center transition-transform duration-300 hover:-translate-y-1">
            <StreakIcon className="w-10 h-11 sm:w-12 sm:h-14 lg:w-14 lg:h-16" />
            <div className="flex flex-col gap-1 lg:gap-1.5">
              <h3 className="font-headline font-extrabold text-sm sm:text-base lg:text-lg text-deep-charcoal">
                Daily Streak
              </h3>
              <p className="text-[11px] sm:text-xs lg:text-sm text-muted-ink leading-snug lg:leading-relaxed">
                Jaga konsistensi latihan harian dengan menyelesaikan tantangan
                tiap hari.
              </p>
            </div>
          </div>

          <div className="rounded-[20px] lg:rounded-[28px] border border-primary-indigo/25 bg-primary-soft/65 p-4 sm:p-5 lg:p-7 flex flex-col items-center justify-start gap-2.5 sm:gap-3.5 lg:gap-4 text-center transition-transform duration-300 hover:-translate-y-1">
            <QuestIcon className="w-11 h-11 sm:w-14 sm:h-14 lg:w-16 lg:h-16" />
            <div className="flex flex-col gap-1 lg:gap-1.5">
              <h3 className="font-headline font-extrabold text-sm sm:text-base lg:text-lg text-deep-charcoal">
                Daily Quest
              </h3>
              <p className="text-[11px] sm:text-xs lg:text-sm text-muted-ink leading-snug lg:leading-relaxed">
                Selesaikan misi harian sederhana untuk bonus EXP ke ketiga peta
                belajar.
              </p>
            </div>
          </div>

          <div className="rounded-[20px] lg:rounded-[28px] border border-soft-yellow/80 bg-warning-soft/55 p-4 sm:p-5 lg:p-7 flex flex-col items-center justify-start gap-2.5 sm:gap-3.5 lg:gap-4 text-center transition-transform duration-300 hover:-translate-y-1">
            <EnergyIcon className="w-10 h-11 sm:w-12 sm:h-14 lg:w-14 lg:h-16" />
            <div className="flex flex-col gap-1 lg:gap-1.5">
              <h3 className="font-headline font-extrabold text-sm sm:text-base lg:text-lg text-deep-charcoal">
                Energy
              </h3>
              <p className="text-[11px] sm:text-xs lg:text-sm text-muted-ink leading-snug lg:leading-relaxed">
                Energi terisi otomatis berkala agar ritme belajarmu tetap fokus
                dan seimbang.
              </p>
            </div>
          </div>

          <div className="rounded-[20px] lg:rounded-[28px] border border-[#6AC9FF]/35 bg-[#EFF9FF] p-4 sm:p-5 lg:p-7 flex flex-col items-center justify-start gap-2.5 sm:gap-3.5 lg:gap-4 text-center transition-transform duration-300 hover:-translate-y-1">
            <XpIcon className="w-11 h-11 sm:w-14 sm:h-14 lg:w-16 lg:h-16" />
            <div className="flex flex-col gap-1 lg:gap-1.5">
              <h3 className="font-headline font-extrabold text-sm sm:text-base lg:text-lg text-deep-charcoal">
                XP Rewards
              </h3>
              <p className="text-[11px] sm:text-xs lg:text-sm text-muted-ink leading-snug lg:leading-relaxed">
                Raih EXP dari setiap evaluasi AI untuk membuka tahap baru di
                Learning Maps.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
