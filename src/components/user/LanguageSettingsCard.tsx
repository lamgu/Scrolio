"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Globe, Loader2 } from "lucide-react";
import { LANGUAGE_OPTIONS } from "@/lib/onboarding";
import { LanguageFlagCircle } from "@/components/shared/LanguageFlags";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { useLanguage } from "@/components/shared/LanguageProvider";
import type { AppLanguage } from "@/lib/types";

interface LanguageSettingsCardProps {
  initialLanguage: AppLanguage;
}

export function LanguageSettingsCard({
  initialLanguage,
}: LanguageSettingsCardProps) {
  const router = useRouter();
  const { lang, setLang, t, tr } = useLanguage();
  const [selected, setSelected] = useState<AppLanguage>(
    initialLanguage || lang
  );
  const [savingLang, setSavingLang] = useState<AppLanguage | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleChangeLanguage(nextLang: AppLanguage) {
    if (savingLang || nextLang === selected) return;

    const prevLang = selected;
    setSelected(nextLang);
    setLang(nextLang);
    setSavingLang(nextLang);
    setNotice(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferred_language: nextLang }),
      });

      if (!res.ok) {
        setSelected(prevLang);
        setLang(prevLang);
        setNotice({ type: "error", text: t.settings.languageFailed });
        return;
      }

      setNotice({
        type: "success",
        text:
          nextLang === "en"
            ? "Language updated to English."
            : "Bahasa diperbarui ke Bahasa Indonesia.",
      });
      router.refresh();
    } catch {
      setSelected(prevLang);
      setLang(prevLang);
      setNotice({ type: "error", text: t.settings.languageFailed });
    } finally {
      setSavingLang(null);
    }
  }

  return (
    <section
      aria-label={t.settings.languageTitle}
      className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col gap-4"
    >
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-[12px] border border-primary-indigo/20 bg-primary-soft text-primary-indigo flex items-center justify-center shrink-0">
          <Globe className="w-5 h-5" />
        </span>
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
            {t.settings.languageTitle}
          </h2>
          <InfoTooltip
            label={t.settings.languageTitle}
            text={tr(
              "Pilih bahasa antarmuka utama yang digunakan di seluruh aplikasi Scrolio.",
              "Choose the primary interface language used across Scrolio."
            )}
          />
        </div>
      </div>

      <div
        role="radiogroup"
        aria-label={t.settings.languageTitle}
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        {LANGUAGE_OPTIONS.map((option) => {
          const isSelected = selected === option.value;
          const isSavingThis = savingLang === option.value;

          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={savingLang !== null}
              onClick={() => void handleChangeLanguage(option.value)}
              className={`relative rounded-[16px] border-2 px-4 py-4 flex items-center gap-3 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-indigo/40 disabled:opacity-70 ${
                isSelected
                  ? "border-primary-indigo bg-primary-soft/55"
                  : "border-border-gray bg-pure-white hover:border-primary-indigo/40 hover:bg-light-gray/40"
              }`}
            >
              <LanguageFlagCircle lang={option.value} size={24} />
              <span
                className={`font-headline font-bold text-xs sm:text-sm truncate ${
                  isSelected ? "text-primary-indigo" : "text-deep-charcoal"
                }`}
              >
                {option.label}
              </span>
              <span className="ml-auto shrink-0">
                {isSavingThis ? (
                  <Loader2 className="w-4 h-4 text-primary-indigo animate-spin" />
                ) : isSelected ? (
                  <span className="w-5 h-5 rounded-full bg-primary-indigo text-pure-white flex items-center justify-center">
                    <Check className="w-3 h-3" strokeWidth={3} />
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      {notice && (
        <p
          className={`text-xs font-semibold ${
            notice.type === "error"
              ? "text-secondary-coral-dark"
              : "text-mint-dark"
          }`}
        >
          {notice.text}
        </p>
      )}
    </section>
  );
}
