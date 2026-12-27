import Link from "next/link";
import { redirect } from "next/navigation";
import { LogIn, ShieldCheck, Sparkles, Flame, User } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { canAccessAdmin } from "@/lib/rbac";
import { UI_TEXT, getLocaleCode, normalizeLanguage } from "@/lib/i18n";
import { LogoutButton } from "@/components/shared/LogoutButton";
import {
  isOfficialMascotSvg,
  resolveMascotAvatar,
} from "@/components/shared/ScrolioMascot";
import { ProfileSettingsForm } from "@/components/user/ProfileSettingsForm";
import { LanguageSettingsCard } from "@/components/user/LanguageSettingsCard";
import { SoundSettingsCard } from "@/components/user/SoundSettingsCard";

export const dynamic = "force-dynamic";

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

  return (
    <div className="w-full max-w-[600px] mx-auto flex flex-col gap-6 pb-20 lg:pb-12">
      <div>
        <h1 className="font-headline font-extrabold text-2xl text-deep-charcoal">
          {t.settings.title}
        </h1>
        <p className="text-sm text-muted-ink mt-1">{t.settings.subtitle}</p>
      </div>

      {/* App Language Switcher */}
      <LanguageSettingsCard initialLanguage={lang} />

      {/* Account Summary Header */}
      <section className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src={avatarSrc}
            alt={user.display_name}
            className={`w-14 h-14 rounded-full border-2 border-primary-soft shrink-0 ${
              isMascotAvatar
                ? "object-contain p-2 bg-pure-white"
                : "object-cover bg-warm-cream"
            }`}
          />
          <div className="min-w-0">
            <h2 className="font-headline font-extrabold text-lg text-deep-charcoal truncate">
              {user.display_name}
            </h2>
            <p className="text-xs text-muted-ink truncate">
              @{user.username} • {user.email}
            </p>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-tertiary-soft text-mint-dark text-[11px] font-bold">
                Level: {user.skill_level}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-soft text-primary-indigo text-[11px] font-bold">
                <Sparkles className="w-3 h-3" />
                {user.total_xp.toLocaleString(locale)} XP
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-warm-cream text-secondary-coral-dark text-[11px] font-bold">
                <Flame className="w-3 h-3" />
                {user.current_streak}d Streak
              </span>
            </div>
          </div>
        </div>

        <ProfileSettingsForm initialUser={user} />

        <div
          className={`grid gap-3 pt-3 border-t border-border-gray ${
            isAdmin ? "sm:grid-cols-3" : "sm:grid-cols-2"
          }`}
        >
          <Link
            href="/login"
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-[14px] border border-border-gray bg-light-gray/60 hover:bg-warm-cream font-headline font-bold text-xs text-deep-charcoal transition-colors"
          >
            <LogIn className="w-4 h-4 text-primary-indigo" />
            <span>{t.settings.switchAccount}</span>
          </Link>

          {isAdmin && (
            <Link
              href="/admin"
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-[14px] bg-primary-indigo hover:bg-primary-indigo-dark text-pure-white font-headline font-bold text-xs transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{t.settings.adminPanel}</span>
            </Link>
          )}

          <LogoutButton redirectTo="/login" />
        </div>
      </section>

      <SoundSettingsCard />

      <section className="rounded-[20px] border border-border-gray bg-warm-cream p-5 flex items-start gap-3">
        <User className="w-5 h-5 text-primary-indigo shrink-0 mt-0.5" />
        <div className="text-xs text-muted-ink leading-relaxed">
          <p className="font-headline font-bold text-sm text-deep-charcoal mb-1">
            {t.settings.privacyTitle}
          </p>
          {t.settings.privacyDesc}
        </div>
      </section>
    </div>
  );
}
