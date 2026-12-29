export function ConceptSection() {
  return (
    <section
      aria-label="Tentang Scrolio"
      className="py-12 sm:py-20 lg:py-32 bg-pure-white border-b border-border-gray"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-10 lg:gap-16 items-center">
        {/* Visual: Official Icon_Handphone.svg */}
        <div className="lg:col-span-5 flex items-center justify-center">
          <div className="relative w-44 h-44 sm:w-56 sm:h-56 lg:w-72 lg:h-72 rounded-[28px] lg:rounded-[40px] bg-primary-soft/60 border border-primary-indigo/15 flex items-center justify-center">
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
              className="relative z-10 h-32 sm:h-40 lg:h-52 w-auto object-contain select-none drop-shadow-sm animate-mascot-jupi-idle"
            />
          </div>
        </div>

        {/* Copy: Curate Distractions & Train Critical Thinking + Speaking */}
        <div className="lg:col-span-7 flex flex-col items-center text-center lg:items-start lg:text-left gap-3 sm:gap-4 lg:gap-5">
          <h2 className="font-headline font-extrabold text-2xl sm:text-4xl lg:text-5xl text-deep-charcoal tracking-tight leading-[1.1]">
            Kurasi Distraksi.{" "}
            <span className="text-primary-indigo">Latih Cara Berpikir.</span>
          </h2>

          <p className="text-sm sm:text-base lg:text-lg text-muted-ink leading-relaxed max-w-xl">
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
