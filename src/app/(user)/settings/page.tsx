import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BookOpen } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { canAccessAdmin } from "@/lib/rbac";
import { UI_TEXT, getLocaleCode, normalizeLanguage } from "@/lib/i18n";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { AccountSettingsCard } from "@/components/user/AccountSettingsCard";
import { LanguageSettingsCard } from "@/components/user/LanguageSettingsCard";
import { SoundSettingsCard } from "@/components/user/SoundSettingsCard";

export const dynamic = "force-dynamic";

function formatJoinedDate(iso: string | undefined, locale: string): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/settings");
  }

  const lang = normalizeLanguage(user.preferred_language);
  const t = UI_TEXT[lang];
  const locale = getLocaleCode(lang);
  const isEn = lang === "en";
  const isAdmin = canAccessAdmin(user.role);

  const accountInfoText = isEn
    ? `${user.email_verified ? "Verified email" : "Registered email"} · Joined ${formatJoinedDate(user.created_at, locale)}. ${t.settings.privacyDesc}`
    : `${user.email_verified ? "Email terverifikasi" : "Email terdaftar"} · Bergabung ${formatJoinedDate(user.created_at, locale)}. ${t.settings.privacyDesc}`;

  return (
    <div className="w-full max-w-[640px] mx-auto flex flex-col gap-5 pb-24 lg:pb-12">
      {/* Clean Page Title Only */}
      <h1 className="font-headline font-extrabold text-2xl text-deep-charcoal">
        {t.settings.title}
      </h1>

      {/* 1. ACCOUNT (Active Email + Change Password + Switch / Admin / Sign Out) */}
      <AccountSettingsCard
        email={user.email}
        isAdmin={isAdmin}
        accountInfoText={accountInfoText}
      />

      {/* 2. LANGUAGE */}
      <LanguageSettingsCard initialLanguage={lang} />

      {/* 3. SOUND EFFECTS */}
      <SoundSettingsCard />

      {/* 4. HOW TO PLAY */}
      <section
        aria-label="How to Play"
        className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-[12px] border border-soft-yellow/60 bg-warm-cream text-primary-indigo flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </span>
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-headline font-extrabold text-base text-deep-charcoal truncate">
              How to Play
            </h2>
            <InfoTooltip
              label="How to Play"
              text={
                isEn
                  ? "Learn the 3-stage challenge flow, AI rubric criteria, EXP system, and Rank progression."
                  : "Pelajari alur tantangan 3 tahap, kriteria penilaian AI, sistem EXP, dan progres Rank Scrolio."
              }
            />
          </div>
        </div>

        <Link
          href="/how-to-play"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[12px] bg-primary-soft hover:bg-primary-indigo text-primary-indigo hover:text-pure-white font-headline font-bold text-xs transition-colors shrink-0"
        >
          <span>{isEn ? "Open" : "Buka"}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </section>
    </div>
  );
}
