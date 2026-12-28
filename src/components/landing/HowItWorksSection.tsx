const STEPS = [
  {
    number: "01",
    title: "Create Your Account",
    description: "Buat akun untuk mulai menggunakan Scrolio.",
    accent: "bg-primary-soft text-primary-indigo border-primary-indigo/25",
  },
  {
    number: "02",
    title: "Discover Your Learning Path",
    description: "Kenali materi dan pengalaman belajar yang tersedia.",
    accent: "bg-warm-cream text-deep-charcoal border-soft-yellow/80",
  },
  {
    number: "03",
    title: "Take on Challenges",
    description: "Ikuti aktivitas dan tantangan pembelajaran.",
    accent: "bg-secondary-soft text-secondary-coral-dark border-secondary-coral/35",
  },
  {
    number: "04",
    title: "Evaluate Your Progress",
    description: "Lihat hasil evaluasi dan perkembangan kemampuan.",
    accent: "bg-tertiary-soft text-mint-dark border-mint-accent",
  },
] as const;

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="py-16 sm:py-20 bg-warm-cream/55 border-y border-border-gray"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
        <div className="max-w-2xl">
          <span className="inline-block px-3 py-1 rounded-full bg-pure-white border border-border-gray text-primary-indigo font-headline font-bold text-xs mb-3">
            Cara Kerja
          </span>
          <h2 className="font-headline font-extrabold text-2xl sm:text-3xl lg:text-4xl text-deep-charcoal tracking-tight">
            Start Your Learning Journey
          </h2>
          <p className="text-sm sm:text-base text-muted-ink leading-relaxed mt-3">
            Empat langkah sederhana untuk mulai mengubah waktu scrolling menjadi
            sesi latihan berpikir kritis yang terukur.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {STEPS.map((step) => (
            <div
              key={step.number}
              className="rounded-[20px] border border-border-gray bg-pure-white p-6 shadow-card flex flex-col gap-4"
            >
              <span
                className={`w-11 h-11 rounded-[14px] border font-mono font-bold text-sm flex items-center justify-center ${step.accent}`}
              >
                {step.number}
              </span>
              <div className="flex flex-col gap-1.5">
                <h3 className="font-headline font-extrabold text-base text-deep-charcoal">
                  {step.title}
                </h3>
                <p className="text-sm text-muted-ink leading-relaxed">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
