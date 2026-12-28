"use client";

import { useState } from "react";
import { BookOpen, Loader2, Play } from "lucide-react";

export function RestartTutorialCard() {
  const [starting, setStarting] = useState(false);

  async function handleStartTutorial() {
    if (starting) return;
    setStarting(true);
    try {
      window.dispatchEvent(new CustomEvent("scrolio:start-tutorial"));
    } finally {
      window.setTimeout(() => setStarting(false), 600);
    }
  }

  return (
    <section
      data-tour="settings-preferences"
      className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-[12px] bg-primary-soft text-primary-indigo flex items-center justify-center shrink-0">
          <BookOpen className="w-5 h-5" />
        </span>
        <div>
          <h2 className="font-headline font-extrabold text-sm text-deep-charcoal">
            Panduan Penggunaan Scrolio
          </h2>
          <p className="text-xs text-muted-ink mt-0.5">
            Pelajari kembali cara menggunakan fitur-fitur Scrolio.
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={starting}
        onClick={handleStartTutorial}
        className="w-full sm:w-auto px-4 py-2.5 rounded-[12px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs border-b-2 border-primary-indigo-dark inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 disabled:opacity-60"
      >
        {starting ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Memulai...</span>
          </>
        ) : (
          <>
            <Play className="w-3.5 h-3.5" />
            <span>Mulai Tutorial</span>
          </>
        )}
      </button>
    </section>
  );
}
