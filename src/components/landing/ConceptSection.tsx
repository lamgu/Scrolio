export function ConceptSection() {
  return (
    <section
      aria-label="Tentang Scrolio"
      className="py-24 sm:py-32 bg-pure-white border-b border-border-gray"
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
        {/* Visual: Official Icon_Handphone.svg */}
        <div className="lg:col-span-5 flex items-center justify-center">
          <div className="relative w-64 h-64 sm:w-72 sm:h-72 rounded-[40px] bg-primary-soft/60 border border-primary-indigo/15 flex items-center justify-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-6 rounded-full bg-primary-indigo/15 blur-2xl"
            />
            <img
              src="/images/Icon_Handphone.svg"
              alt="Kurasi Scroll Media Sosial — Scrolio"
              width={118}
              height={170}
              draggable={false}
              className="relative z-10 h-44 sm:h-52 w-auto object-contain select-none drop-shadow-sm animate-mascot-jupi-idle"
            />
          </div>
        </div>

        {/* Copy: Curate Distractions & Train Critical Thinking + Speaking */}
        <div className="lg:col-span-7 flex flex-col items-start gap-5">
          <h2 className="font-headline font-extrabold text-3xl sm:text-5xl text-deep-charcoal tracking-tight leading-[1.1]">
            Kurasi Distraksi.{" "}
            <span className="text-primary-indigo">Latih Cara Berpikir.</span>
          </h2>

          <p className="text-base sm:text-lg text-muted-ink leading-relaxed max-w-xl">
            Scrolio menyaring kebiasaan scrolling media sosial dari sekadar
            distraksi menjadi latihan{" "}
            <strong className="font-bold text-deep-charcoal">
              Critical Thinking
            </strong>{" "}
            dan{" "}
            <strong className="font-bold text-deep-charcoal">
              Public Speaking
            </strong>{" "}
            melalui isu nyata yang terkurasi.
          </p>
        </div>
      </div>
    </section>
  );
}
