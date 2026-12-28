import { Award, Brain, Flame, Map, Mic } from "lucide-react";

const CORE_FEATURES = [
  {
    icon: Brain,
    title: "Critical Thinking",
    description:
      "Latih kemampuan mengidentifikasi inti masalah dan membandingkan berbagai sudut pandang dari topik nyata di Discover Feed.",
    badge: "Understanding & Analyzing",
    tone: "bg-warm-cream text-deep-charcoal",
  },
  {
    icon: Mic,
    title: "Public Speaking",
    description:
      "Sampaikan kesimpulan dan argumenmu secara lisan melalui fitur rekaman suara pada tahap Speaking.",
    badge: "Voice Response",
    tone: "bg-secondary-soft text-secondary-coral-dark",
  },
  {
    icon: Flame,
    title: "Learning Challenges",
    description:
      "Ikuti tantangan 3 tahap berbatas waktu sesuai tingkat kemampuanmu, mulai dari Beginner hingga Expert.",
    badge: "3-Stage Challenge",
    tone: "bg-primary-soft text-primary-indigo",
  },
  {
    icon: Award,
    title: "Evaluation",
    description:
      "Dapatkan hasil evaluasi berbasis rubrik beserta skor kompetensi dan umpan balik terstruktur setelah menyelesaikan tantangan.",
    badge: "AI Rubric Insight",
    tone: "bg-tertiary-soft text-mint-dark",
  },
  {
    icon: Map,
    title: "Learning Progress",
    description:
      "Pantau perjalanan belajarmu lewat perolehan XP di tiap Learning Map, kenaikan Level, Daily Streak, Daily Quests, dan Activity.",
    badge: "XP, Level & Quests",
    tone: "bg-primary-soft text-primary-indigo",
  },
] as const;

export function FeaturesSection() {
  return (
    <section id="features" className="py-16 sm:py-20 bg-pure-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
        <div className="max-w-2xl">
          <span className="inline-block px-3 py-1 rounded-full bg-primary-soft text-primary-indigo font-headline font-bold text-xs mb-3">
            Fitur Utama
          </span>
          <h2 className="font-headline font-extrabold text-2xl sm:text-3xl lg:text-4xl text-deep-charcoal tracking-tight">
            Everything You Need to Grow
          </h2>
          <p className="text-sm sm:text-base text-muted-ink leading-relaxed mt-3">
            Seluruh alur belajar di Scrolio saling terhubung untuk membantu kamu
            berpikir lebih jernih dan berbicara lebih terstruktur.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {CORE_FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="rounded-[20px] border border-border-gray bg-pure-white p-6 shadow-card flex flex-col gap-4 hover:-translate-y-0.5 hover:border-primary-indigo/35 transition-all"
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0 ${feature.tone}`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-light-gray text-muted-ink font-mono text-[11px] font-semibold">
                    {feature.badge}
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <h3 className="font-headline font-extrabold text-lg text-deep-charcoal">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-muted-ink leading-relaxed">
                    {feature.description}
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
