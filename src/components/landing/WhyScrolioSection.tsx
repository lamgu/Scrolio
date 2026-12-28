import { CheckCircle2 } from "lucide-react";

const REASONS = [
  {
    title: "Pembelajaran lebih terarah",
    description:
      "Setiap konten di Discover Feed dipasangkan dengan konteks singkat dan pertanyaan pemantik yang jelas, bukan sekadar informasi acak.",
  },
  {
    title: "Pengalaman belajar interaktif",
    description:
      "Pengguna berlatih langsung melalui jawaban analisis tertulis serta rekaman suara pada tahap Public Speaking.",
  },
  {
    title: "Pengembangan kemampuan secara bertahap",
    description:
      "Tantangan menyesuaikan tingkat kemampuan dari Beginner, Developing, Intermediate, Advanced, hingga Expert.",
  },
  {
    title: "Evaluasi perkembangan pembelajaran",
    description:
      "Hasil evaluasi, perolehan XP di tiap Learning Map, Daily Streak, dan riwayat tantangan tercatat rapi di akunmu.",
  },
] as const;

export function WhyScrolioSection() {
  return (
    <section className="py-16 sm:py-20 bg-pure-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 flex flex-col gap-3">
          <span className="w-fit px-3 py-1 rounded-full bg-tertiary-soft text-mint-dark font-headline font-bold text-xs">
            Keunggulan Platform
          </span>
          <h2 className="font-headline font-extrabold text-2xl sm:text-3xl lg:text-4xl text-deep-charcoal tracking-tight">
            Why Choose Scrolio?
          </h2>
          <p className="text-sm sm:text-base text-muted-ink leading-relaxed">
            Dirancang untuk membantu kamu membangun kebiasaan berpikir kritis dan
            berani menyampaikan ide secara konsisten.
          </p>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {REASONS.map((reason) => (
            <div
              key={reason.title}
              className="rounded-[20px] border border-border-gray bg-light-gray/45 p-5 flex items-start gap-3"
            >
              <CheckCircle2 className="w-5 h-5 text-mint-dark shrink-0 mt-0.5" />
              <div className="flex flex-col gap-1">
                <h3 className="font-headline font-extrabold text-sm sm:text-base text-deep-charcoal">
                  {reason.title}
                </h3>
                <p className="text-xs sm:text-sm text-muted-ink leading-relaxed">
                  {reason.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
