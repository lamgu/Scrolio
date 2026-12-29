import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  LogIn,
  ShieldCheck,
  User,
} from "lucide-react";
import { XpIcon } from "@/components/shared/XpIcon";
import { getCurrentUser } from "@/lib/auth";
import { getUserProgressSnapshot, getUserStreakState } from "@/lib/db";
import { getRankConfig } from "@/lib/rank-config";
import { canAccessAdmin } from "@/lib/rbac";
import { UI_TEXT, getLocaleCode, normalizeLanguage } from "@/lib/i18n";
import { LogoutButton } from "@/components/shared/LogoutButton";
import {
  isOfficialMascotSvg,
  resolveMascotAvatar,
} from "@/components/shared/ScrolioMascot";
import { ProfileEditPanel } from "@/components/user/ProfileEditPanel";
import { LanguageSettingsCard } from "@/components/user/LanguageSettingsCard";
import { SoundSettingsCard } from "@/components/user/SoundSettingsCard";
import { RestartTutorialCard } from "@/components/user/RestartTutorialCard";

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

  const avatarSrc = resolveMascotAvatar(user.avatar_url);
  const isMascotAvatar = isOfficialMascotSvg(avatarSrc);
  const isAdmin = canAccessAdmin(user.role);

  const progress = getUserProgressSnapshot(user.id);
  const streak = getUserStreakState(user.id);

  return (
    <div className="w-full max-w-[640px] mx-auto flex flex-col gap-6 pb-24 lg:pb-12">
      {/* Page Header */}
      <div>
        <h1 className="font-headline font-extrabold text-2xl text-deep-charcoal">
          {t.settings.title}
        </h1>
        <p className="text-sm text-muted-ink mt-1">{t.settings.subtitle}</p>
      </div>

      {/* 1. PROFILE & LEARNING PROGRESS */}
      <div className="flex flex-col gap-3">
        <span className="text-[11px] font-headline font-extrabold uppercase tracking-wider text-subtle-ink px-1">
          Profile &amp; Learning Progress
        </span>

        <section
          data-tour="profile-card"
          className="rounded-[20px] border border-border-gray bg-pure-white p-4 sm:p-5 flex flex-col gap-4 shadow-card"
        >
          {/* User Identity */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <img
              src={avatarSrc}
              alt={user.display_name}
              className={`w-16 h-16 rounded-full border-2 border-primary-soft shrink-0 ${
                isMascotAvatar
                  ? "object-contain p-2 bg-pure-white"
                  : "object-cover bg-warm-cream"
              }`}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-headline font-extrabold text-lg text-deep-charcoal truncate">
                  {user.display_name}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-tertiary-soft text-mint-dark text-[11px] font-bold">
                  {getRankConfig(user.skill_level).name}
                </span>
              </div>
              <p className="text-xs text-muted-ink break-all mt-0.5">
                @{user.username} • {user.email}
              </p>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[11px] font-bold">
                  <XpIcon className="w-3.5 h-3.5" />
                  {user.total_xp.toLocaleString(locale)} XP
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-warm-cream text-secondary-coral-dark text-[11px] font-bold">
                  <Flame className="w-3 h-3" />
                  {streak.currentStreak}d Streak
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-gray text-deep-charcoal text-[11px] font-semibold">
                  <Award className="w-3 h-3 text-primary-indigo" />
                  {progress.completedChallengeCount} Tantangan
                </span>
              </div>
            </div>
          </div>

          {/* Learning Progress Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-border-gray">
            <div className="rounded-[14px] bg-warm-cream border border-border-gray px-3.5 py-2.5 flex sm:flex-col items-center sm:items-start justify-between gap-1">
              <span className="text-[11px] font-semibold text-muted-ink">
                Understanding (Tilo)
              </span>
              <span className="font-mono font-bold text-sm text-deep-charcoal tabular-nums">
                {progress.xpByMap["understanding-problems"].toLocaleString(locale)} XP
              </span>
            </div>
            <div className="rounded-[14px] bg-secondary-soft/60 border border-border-gray px-3.5 py-2.5 flex sm:flex-col items-center sm:items-start justify-between gap-1">
              <span className="text-[11px] font-semibold text-muted-ink">
                Analyzing (Bibi)
              </span>
              <span className="font-mono font-bold text-sm text-secondary-coral-dark tabular-nums">
                {progress.xpByMap["analyzing-perspectives"].toLocaleString(locale)} XP
              </span>
            </div>
            <div className="rounded-[14px] bg-primary-soft/70 border border-border-gray px-3.5 py-2.5 flex sm:flex-col items-center sm:items-start justify-between gap-1">
              <span className="text-[11px] font-semibold text-muted-ink">
                Speaking (Jupi)
              </span>
              <span className="font-mono font-bold text-sm text-primary-indigo tabular-nums">
                {progress.xpByMap.speaking.toLocaleString(locale)} XP
              </span>
            </div>
          </div>

          {/* Quick Links to Activity & Level */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              href="/activity"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-border-gray bg-light-gray/60 hover:bg-warm-cream font-semibold text-deep-charcoal transition-colors"
            >
              <Clock className="w-3.5 h-3.5 text-primary-indigo" />
              <span>Riwayat Aktivitas &amp; Evaluasi</span>
            </Link>
            <Link
              href="/level"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-border-gray bg-light-gray/60 hover:bg-warm-cream font-semibold text-deep-charcoal transition-colors"
            >
              <Award className="w-3.5 h-3.5 text-primary-indigo" />
              <span>Progres Level ({streak.longestStreak}d rekor streak)</span>
            </Link>
          </div>

          {/* Collapsible Edit Profile Form */}
          <ProfileEditPanel initialUser={user} />
        </section>
      </div>

      {/* 2. ACCOUNT & SECURITY */}
      <div className="flex flex-col gap-3">
        <span className="text-[11px] font-headline font-extrabold uppercase tracking-wider text-subtle-ink px-1">
          Account &amp; Security
        </span>

        <section className="rounded-[20px] border border-border-gray bg-pure-white p-4 sm:p-5 flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-[14px] border border-border-gray bg-light-gray/50 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-muted-ink">
                <CheckCircle2 className="w-3.5 h-3.5 text-mint-dark" />
                Status Email
              </span>
              <span className="font-bold text-deep-charcoal">
                {user.email_verified ? "Terverifikasi" : "Terdaftar"}
              </span>
            </div>

            <div className="rounded-[14px] border border-border-gray bg-light-gray/50 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-muted-ink">
                <Calendar className="w-3.5 h-3.5 text-primary-indigo" />
                Bergabung
              </span>
              <span className="font-mono font-semibold text-deep-charcoal">
                {formatJoinedDate(user.created_at, locale)}
              </span>
            </div>
          </div>

          <div
            className={`grid gap-3 pt-2 border-t border-border-gray ${
              isAdmin ? "sm:grid-cols-3" : "sm:grid-cols-2"
            }`}
          >
            <Link
              href="/login"
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-[14px] border border-border-gray bg-light-gray/60 hover:bg-warm-cream font-headline font-bold text-xs text-deep-charcoal transition-colors min-h-[42px]"
            >
              <LogIn className="w-4 h-4 text-primary-indigo" />
              <span>{t.settings.switchAccount}</span>
            </Link>

            {isAdmin && (
              <Link
                href="/admin"
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs transition-colors min-h-[42px]"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{t.settings.adminPanel}</span>
              </Link>
            )}

            <LogoutButton redirectTo="/login" />
          </div>

          <div className="rounded-[14px] border border-border-gray bg-warm-cream p-3.5 flex items-start gap-2.5">
            <User className="w-4 h-4 text-primary-indigo shrink-0 mt-0.5" />
            <div className="text-xs text-muted-ink leading-relaxed">
              <p className="font-headline font-bold text-deep-charcoal mb-0.5">
                {t.settings.privacyTitle}
              </p>
              {t.settings.privacyDesc}
            </div>
          </div>
        </section>
      </div>

      {/* 3. APP PREFERENCES */}
      <div className="flex flex-col gap-3">
        <span className="text-[11px] font-headline font-extrabold uppercase tracking-wider text-subtle-ink px-1">
          App Preferences
        </span>

        <LanguageSettingsCard initialLanguage={lang} />
        <SoundSettingsCard />
      </div>

      {/* 4. HELP & SUPPORT */}
      <div className="flex flex-col gap-3">
        <span className="text-[11px] font-headline font-extrabold uppercase tracking-wider text-subtle-ink px-1">
          Help &amp; Support
        </span>

        {!isAdmin && <RestartTutorialCard />}

        <Link
          href="/how-to-play"
          className="rounded-[20px] border border-border-gray bg-pure-white p-4 sm:p-5 flex items-center justify-between gap-3 hover:border-primary-indigo/40 hover:bg-light-gray/40 transition-colors"
        >
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-[12px] bg-warm-cream text-primary-indigo flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-headline font-extrabold text-sm text-deep-charcoal">
                Cara Bermain &amp; Rubrik Penilaian
              </h2>
              <p className="text-xs text-muted-ink mt-0.5">
                Pelajari alur tantangan 3 tahap dan kriteria penilaian Scrolio.
              </p>
            </div>
          </div>
          <span className="text-xs font-headline font-bold text-primary-indigo shrink-0">
            Buka →
          </span>
        </Link>
      </div>
    </div>
  );
}
