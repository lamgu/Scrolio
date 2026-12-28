"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQ_ITEMS = [
  {
    id: "what-is-scrolio",
    question: "Apa itu Scrolio?",
    answer:
      "Scrolio adalah platform pembelajaran Critical Thinking dan Public Speaking yang menggabungkan konten terkurasi di Discover Feed dengan tantangan latihan 3 tahap dan evaluasi perkembangan.",
  },
  {
    id: "who-can-use",
    question: "Siapa yang dapat menggunakan Scrolio?",
    answer:
      "Siapa saja yang ingin melatih cara berpikir kritis, memahami beragam sudut pandang, dan menyampaikan ide secara lisan—mulai dari pelajar, mahasiswa, hingga pembelajar mandiri.",
  },
  {
    id: "skills-developed",
    question: "Apa saja kemampuan yang dapat dikembangkan?",
    answer:
      "Tiga kompetensi utama di Scrolio adalah Understanding Problems (memahami inti isu), Analyzing Perspectives (menimbang berbagai sudut pandang), dan Speaking (menyampaikan argumen secara lisan).",
  },
  {
    id: "how-to-start",
    question: "Bagaimana cara memulai pembelajaran?",
    answer:
      "Buat akun melalui halaman Daftar atau masuk dengan Google, selesaikan onboarding singkat untuk memilih tingkat kemampuan awal, lalu pilih konten di Discover Feed untuk memulai tantangan.",
  },
  {
    id: "has-evaluation",
    question: "Apakah Scrolio menyediakan evaluasi pembelajaran?",
    answer:
      "Ya. Setelah menyelesaikan 3 tahap tantangan, sistem memberikan hasil evaluasi berbasis rubrik, umpan balik tiap kompetensi, perolehan XP di Learning Maps, serta riwayat progres di halaman Activity.",
  },
] as const;

export function FaqSection() {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  return (
    <section
      id="faq"
      className="py-16 sm:py-20 bg-light-gray/60 border-t border-border-gray"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
        <div className="text-center flex flex-col items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-pure-white border border-border-gray text-primary-indigo font-headline font-bold text-xs">
            FAQ
          </span>
          <h2 className="font-headline font-extrabold text-2xl sm:text-3xl lg:text-4xl text-deep-charcoal tracking-tight">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="flex flex-col gap-3">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            const panelId = `faq-panel-${item.id}`;
            const buttonId = `faq-btn-${item.id}`;

            return (
              <div
                key={item.id}
                className="rounded-[18px] border border-border-gray bg-pure-white overflow-hidden transition-colors"
              >
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-headline font-bold text-sm sm:text-base text-deep-charcoal hover:bg-warm-cream/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/35"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`w-4 h-4 text-primary-indigo shrink-0 transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </h3>

                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className="px-5 pb-4 text-sm text-muted-ink leading-relaxed border-t border-border-gray/60 pt-3"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
