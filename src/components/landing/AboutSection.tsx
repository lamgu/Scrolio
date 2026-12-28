import { Lightbulb, MessageSquareQuote, Target } from "lucide-react";

const ABOUT_PILLARS = [
  {
    icon: Target,
    title: "Masalah yang Diselesaikan",
    description:
      "Kebiasaan scrolling media sosial sering membuat kita cepat bereaksi tanpa memahami konteks utuh atau melatih cara menyusun argumen.",
    tone: "bg-secondary-soft text-secondary-coral-dark",
  },
  {
    icon: Lightbulb,
    title: "Tujuan Platform",
    description:
      "Scrolio mengubah konsumsi konten harian menjadi latihan berpikir kritis dan komunikasi lisan yang terstruktur dan bertahap.",
    tone: "bg-warm-cream text-deep-charcoal",
  },
  {
    icon: MessageSquareQuote,
    title: "Nilai Utama",
    description:
      "Pengguna diajak memahami inti masalah, menimbang beragam sudut pandang, lalu menyampaikan pendapatnya secara jelas dan percaya diri.",
    tone: "bg-primary-soft text-primary-indigo",
  },
] as const;

export function AboutSection() {
  return (
    <section
      id="about"
      className="py-16 sm:py-20 bg-light-gray/60 border-y border-border-gray"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
        <div className="max-w-2xl">
          <span className="inline-block px-3 py-1 rounded-full bg-pure-white border border-border-gray text-primary-indigo font-headline font-bold text-xs mb-3">
            Tentang Scrolio
          </span>
          <h2 className="font-headline font-extrabold text-2xl sm:text-3xl lg:text-4xl text-deep-charcoal tracking-tight">
            Kenali Scrolio Lebih Dekat
          </h2>
          <p className="text-sm sm:text-base text-muted-ink leading-relaxed mt-3">
            Scrolio adalah platform pembelajaran Critical Thinking dan Public
            Speaking yang dirancang agar aktivitas membaca isu aktual berlanjut
            menjadi latihan analisis dan penyampaian ide yang bermakna.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {ABOUT_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article
                key={pillar.title}
                className="rounded-[20px] border border-border-gray bg-pure-white p-6 shadow-card flex flex-col gap-4 hover:border-primary-indigo/35 transition-colors"
              >
                <span
                  className={`w-11 h-11 rounded-[14px] flex items-center justify-center ${pillar.tone}`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <div className="flex flex-col gap-1.5">
                  <h3 className="font-headline font-extrabold text-lg text-deep-charcoal">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-muted-ink leading-relaxed">
                    {pillar.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
